// Nothing repaints at rest. Loops on the stage (flow dashes, diagram edges, run boxes) must run on
// the compositor alone (transform and opacity): a loop that repaints keeps re-rasterising the layer
// it sits on, and on the stage that layer held the screen frame, whose edge then blinked. Reads the
// paint count of every compositor layer (Chromium DevTools protocol) before and after a second
// without input, after a scroll has stopped, at scenes where those loops are on screen.
import { test, expect, type Page } from '@playwright/test';

// Reads compositor layers through the Chromium DevTools protocol, which WebKit does not expose.
test.skip(({ browserName }) => browserName !== 'chromium', 'needs the Chromium DevTools protocol');

interface Layer {
  layerId: string;
  paintCount: number;
  backendNodeId?: number;
}

/**
 * Watches the layer tree. The browser reports the tree after each commit that changes it; a page
 * that does not repaint may not commit at all, so the last report stands for the state at rest.
 */
async function watchLayers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  let layers: Layer[] = [];
  cdp.on('LayerTree.layerTreeDidChange', (e: { layers?: Layer[] }) => {
    if (e.layers) layers = e.layers;
  });
  await cdp.send('DOM.getDocument', { depth: -1 });
  await cdp.send('LayerTree.enable');

  /** Layers whose paint count grew over `ms` with no input, named by their element. */
  return async function repaintsAtRest(ms: number) {
    const before = new Map(layers.map((l) => [l.layerId, l.paintCount]));
    await page.waitForTimeout(ms);
    const grown: string[] = [];
    for (const l of layers) {
      const d = l.paintCount - (before.get(l.layerId) ?? l.paintCount);
      if (d <= 0) continue;
      let name = '?';
      if (l.backendNodeId) {
        const { node } = await cdp.send('DOM.describeNode', { backendNodeId: l.backendNodeId });
        const attrs: string[] = node.attributes ?? [];
        const cls = attrs.indexOf('class');
        name = node.nodeName.toLowerCase() + (cls >= 0 ? `.${attrs[cls + 1]!.trim().replace(/\s+/g, '.')}` : '');
      }
      grown.push(`${name} +${d}`);
    }
    return { layers: before.size, grown };
  };
}

/** Scrolls to a scene with the wheel, like a reader, and waits for the scroll to stop. */
async function scrollTo(page: Page, id: string, into: number) {
  const target = await page.evaluate(([i, f]) => document.getElementById(i as string)!.offsetTop + (f as number) * innerHeight, [id, into] as const);
  const viewport = page.viewportSize()!;
  await page.mouse.move(viewport.width / 2, viewport.height / 2);
  let y = await page.evaluate(() => scrollY);
  while (Math.abs(target - y) > 1) {
    await page.mouse.wheel(0, Math.max(-300, Math.min(300, target - y)));
    await page.waitForTimeout(16);
    const now = await page.evaluate(() => scrollY);
    if (now === y) break;
    y = now;
  }
  await page.evaluate((t) => window.scrollTo({ top: t, behavior: 'instant' }), target);
  await page.waitForTimeout(600);
}

const sizes = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
];
// Scene and how far into it (viewport heights): the opening frame, a stage diagram with edges and
// run boxes, a capture with flow edges.
const stops = [
  ['top', 0],
  ['why', 1],
  ['workflow', 1.5],
] as const;

for (const size of sizes) {
  for (const theme of ['light', 'dark'] as const) {
    test(`no repaint at rest ${size.width}x${size.height} ${theme}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' });
      await page.goto(`./?theme=${theme}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
      const repaintsAtRest = await watchLayers(page);
      for (const [id, into] of stops) {
        // A small scroll first, so the layer tree is reported at least once at each stop.
        await page.mouse.wheel(0, 40);
        await scrollTo(page, id, into);
        const { layers, grown } = await repaintsAtRest(1000);
        expect(layers, 'layer tree read').toBeGreaterThan(5);
        expect(grown, `layers repainted at rest at #${id}`).toEqual([]);
      }
    });
  }
}

// The fallback path (?scenes=off, or no scroll-driven animations) shows stills with diagrams and
// flow edges. Their dashes move by opacity alone too: animating stroke-dashoffset there repainted
// the page layer on every frame, even with no diagram on screen.
const fallbackStops = [
  ['why', 0.3],
  ['describe', 0.3],
  ['workflow', 0.3],
  ['own', 0.3],
] as const;

for (const [size, theme] of [[sizes[0]!, 'light'], [sizes[1]!, 'dark']] as const) {
  test(`no repaint at rest, fallback path ${size.width}x${size.height} ${theme}`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' });
    await page.goto(`./?scenes=off&theme=${theme}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'fallback path').toBe(false);
    expect(await page.evaluate(() => document.getAnimations().some((a) => (a as CSSAnimation).animationName === 'dg-flow')), 'diagram dashes run').toBe(true);
    const repaintsAtRest = await watchLayers(page);
    for (const [id, into] of fallbackStops) {
      await page.mouse.wheel(0, 40);
      await scrollTo(page, id, into);
      const { layers, grown } = await repaintsAtRest(1000);
      expect(layers, 'layer tree read').toBeGreaterThan(0);
      expect(grown, `layers repainted at rest at #${id}`).toEqual([]);
    }
  });
}
