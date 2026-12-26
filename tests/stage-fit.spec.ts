// How the stage fits the screen (cinematic path):
// - Camera zooms keep captures sharp: a zoomed shot shows at least 0.88 source px per device px
//   where the source allows it at zoom 1 (2560x1440, and tablets and landscape phones at DPR 2.6),
//   and at least 0.75 on dense laptops (1440x900 at DPR 2), where the zoom keeps a floor of 1.3.
// - The push-in never vanishes: the closest zoom is at least 1.15 below DPR 2 and 1.3 from DPR 2.
// - On screens taller than 16:10 (portrait tablets) the screen frame has the captures' shape;
//   desktop and phone frames still fill the viewport.
// - On short wide screens (landscape phones) the stage diagrams sit between the header and the
//   caption plate, and node text stays inside its box.
// - At Install, after a long scroll from Yours, the device layer does not repaint at rest, even
//   when the page reads layout right after the scroll stops (any script, or a pointer move, does
//   that).
// - In the hero pose the tilted screen stays inside the viewport at every desktop width.
// - On tall screens the parts drawn under the shrunk screen in Why run it still meet it.
import { test, expect, type Page } from '@playwright/test';

/**
 * Shots of a scene over its scroll: per shot, the smallest source px per device px, that ratio at
 * zoom 1, and the largest camera zoom (layout width times the transform scale, over the device
 * width: the pose that shrinks the device does not count).
 */
async function measureShots(page: Page, scene: string) {
  return page.evaluate(async (id) => {
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const shots = [...document.querySelectorAll<HTMLElement>(`.stage .shot[class*="sh-${id}-"]`)];
    const natural = new Map<HTMLElement, number>();
    for (const s of shots) {
      const m = getComputedStyle(s).backgroundImage.match(/url\("?([^")]+)"?\)/);
      if (!m) continue;
      const img = new Image();
      img.src = m[1]!;
      await img.decode();
      natural.set(s, img.naturalWidth);
    }
    const device = document.querySelector<HTMLElement>('.device')!;
    const sec = document.getElementById(id)!;
    const worst = new Map<string, { ratio: number; atZoom1: number; zoom: number }>();
    for (let y = sec.offsetTop - innerHeight; y < sec.offsetTop + sec.offsetHeight; y += innerHeight * 0.05) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await frame();
      for (const s of shots) {
        if (+getComputedStyle(s).opacity < 0.6 || !natural.has(s)) continue;
        const r = s.getBoundingClientRect();
        if (r.right < 0 || r.left > innerWidth || r.bottom < 0 || r.top > innerHeight) continue;
        const n = natural.get(s)!;
        const ratio = n / (r.width * devicePixelRatio);
        const t = new DOMMatrixReadOnly(getComputedStyle(s).transform);
        const zoom = (s.offsetWidth * Math.hypot(t.a, t.b)) / device.offsetWidth;
        const key = s.classList[1]!;
        const atZoom1 = n / (innerWidth * devicePixelRatio);
        const w = worst.get(key) ?? { ratio, atZoom1, zoom };
        worst.set(key, { ratio: Math.min(w.ratio, ratio), atZoom1, zoom: Math.max(w.zoom, zoom) });
      }
    }
    return [...worst].map(([shot, v]) => ({ shot, ...v }));
  }, scene);
}

// floor: the smallest zoom cap on that screen (src/scene/presets.ts, sharpness.floor and
// sharpness.dense); the closest push-in of these scenes is planned above it.
const sharp = [
  { width: 2560, height: 1440, dpr: 1, min: 0.88, floor: 1.15 },
  { width: 768, height: 1024, dpr: 2.6, min: 0.88, floor: 1.3 },
  { width: 844, height: 390, dpr: 2.6, min: 0.88, floor: 1.3 },
  { width: 1440, height: 900, dpr: 2, min: 0.75, floor: 1.3 },
];

for (const s of sharp) {
  test.describe(`camera zoom ${s.width}x${s.height} at DPR ${s.dpr}`, () => {
    test.use({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr });

    test(`zoomed captures keep ${s.min} source px per device px`, async ({ page, browserName }) => {
      // WebKit renders these large, dense viewports in software, frame by frame, far slower than
      // Chromium: the walk through two scenes needs more than the default timeout there.
      test.slow(browserName === 'webkit', 'WebKit is slow at large dense viewports');
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
      await page.goto('./', { waitUntil: 'networkidle' });
      expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
      // Two scenes with the closest push-ins (zoom 1.8 on wide screens).
      for (const scene of ['describe', 'change']) {
        const shots = await measureShots(page, scene);
        // A probe that measures nothing, or never sees a zoom, passes any bound below.
        expect(shots.length, `#${scene}: shots measured`).toBeGreaterThan(0);
        expect(Math.max(...shots.map((x) => x.zoom)), `#${scene}: closest zoom`).toBeGreaterThanOrEqual(s.floor - 0.02);
        for (const shot of shots) {
          // A capture whose file is too small even at zoom 1 is a capture problem, not a zoom one:
          // it may still zoom up to the floor.
          const need = shot.atZoom1 < s.min ? shot.atZoom1 / s.floor : s.min;
          expect(shot.ratio, `${shot.shot}: source px per device px`).toBeGreaterThanOrEqual(need - 0.005);
        }
      }
    });
  });
}

// The zoom floor (presets.ts, sharpness.floor and sharpness.dense): where the sharpness cap alone
// would leave no or almost no push-in (wide or dense screens), the closest zoom still reaches the
// floor. A shot planned at zoom 1 stays at 1.
const floors = [
  { width: 3840, height: 2160, dpr: 1, floor: 1.15 },
  { width: 2560, height: 1440, dpr: 1.5, floor: 1.15 },
  { width: 1440, height: 900, dpr: 1.75, floor: 1.15 },
  { width: 1440, height: 900, dpr: 2, floor: 1.3 },
];

for (const s of floors) {
  test.describe(`zoom floor ${s.width}x${s.height} at DPR ${s.dpr}`, () => {
    test.use({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.dpr });

    test(`the closest push-in reaches ${s.floor}`, async ({ page, browserName }) => {
      // WebKit renders these large, dense viewports in software, frame by frame, far slower than
      // Chromium: the walk through two scenes needs more than the default timeout there.
      test.slow(browserName === 'webkit', 'WebKit is slow at large dense viewports');
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
      await page.goto('./', { waitUntil: 'networkidle' });
      expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
      const shots = await measureShots(page, 'describe');
      expect(shots.length, '#describe: shots measured').toBeGreaterThan(0);
      expect(Math.max(...shots.map((x) => x.zoom)), '#describe: closest zoom').toBeGreaterThanOrEqual(s.floor - 0.01);
      // Why run it is planned at zoom 1 (focus full only): the floor does not add a push-in.
      const why = await measureShots(page, 'why');
      expect(why.length, '#why: shots measured').toBeGreaterThan(0);
      for (const shot of why) expect(shot.zoom, `${shot.shot}: zoom`).toBeLessThanOrEqual(1.001);
    });
  });
}

test.describe('screen frame shape', () => {
  for (const size of [
    { width: 768, height: 1024, tall: true },
    { width: 820, height: 1180, tall: true },
    { width: 1024, height: 1366, tall: true },
    { width: 1280, height: 800, tall: false },
    { width: 1920, height: 1080, tall: false },
    { width: 390, height: 844, tall: false },
  ]) {
    test(`${size.width}x${size.height}: ${size.tall ? 'frame follows the 16:10 capture' : 'frame fills the viewport'}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
      await page.goto('./', { waitUntil: 'networkidle' });
      expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
      // Layout size of the frame (before the pose transforms) and of the opening shot at zoom 1.
      const f = await page.evaluate(() => {
        const frame = document.querySelector<HTMLElement>('.frame')!;
        return { w: frame.offsetWidth, h: frame.offsetHeight };
      });
      if (size.tall) expect(Math.abs(f.h - f.w * 0.625), `frame ${f.w}x${f.h}`).toBeLessThanOrEqual(1);
      else expect(f, 'frame').toEqual({ w: size.width, h: size.height });
    });
  }
});

test.describe('hero pose inside the viewport', () => {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 2560, height: 1440 },
    { width: 3840, height: 2160 },
  ]) {
    test(`${size.width}x${size.height}: the tilted screen keeps a margin to both edges`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
      await page.goto('./', { waitUntil: 'networkidle' });
      expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
      // The frame at rest in the hero pose (top of the page), after the perspective: the shadow is
      // outside this box and may run past the edge.
      const f = await page.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const b = document.querySelector('.frame')!.getBoundingClientRect();
        return { left: b.left, right: innerWidth - b.right };
      });
      expect(f.right, 'margin to the right edge (px)').toBeGreaterThanOrEqual(8);
      expect(f.left, 'margin to the left edge (px)').toBeGreaterThanOrEqual(8);
    });
  }
});

for (const size of [
  { width: 844, height: 390 },
  { width: 932, height: 430 },
]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`short screen ${size.width}x${size.height} ${theme}: diagrams clear header and plate, text inside the nodes`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' });
      await page.goto(`./?theme=${theme}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
      for (const id of ['why', 'own']) {
        const parts = await page.evaluate((i) => {
          const s = document.getElementById(i)!;
          window.scrollTo({ top: s.offsetTop + 0.5 * innerHeight, behavior: 'instant' });
          const header = document.querySelector('header')!.getBoundingClientRect().bottom;
          const plate = document.querySelector(`#${i} .cap`)!.getBoundingClientRect().top;
          return [...document.querySelectorAll<HTMLElement>(`.sd-${i} :is(.node, .group, .note)`)]
            .filter((e) => getComputedStyle(e).display !== 'none')
            .map((e) => {
              // Text extent, so a note that wraps past its box still counts.
              const range = document.createRange();
              range.selectNodeContents(e);
              const t = range.getBoundingClientRect();
              const b = e.getBoundingClientRect();
              // Nodes grow with their text (height auto), so scrollHeight cannot show an overflow:
              // the text box is compared with the node box instead (run marks, a fixed height or a
              // word wider than the box show past it).
              const node = e.classList.contains('node');
              return {
                name: [...e.classList].find((c) => c.startsWith('sd-'))!,
                top: Math.min(b.top, t.top) - header,
                bottom: plate - Math.max(b.bottom, t.bottom),
                outside: node ? Math.max(b.left - t.left, t.right - b.right, b.top - t.top, t.bottom - b.bottom) : 0,
              };
            });
        }, id);
        expect(parts.length, `#${id} diagram parts`).toBeGreaterThan(3);
        for (const p of parts) {
          expect(p.top, `${p.name} below the header`).toBeGreaterThanOrEqual(0);
          expect(p.bottom, `${p.name} above the caption plate`).toBeGreaterThanOrEqual(0);
          expect(p.outside, `${p.name} text inside its box (px past the edge)`).toBeLessThanOrEqual(1);
        }
      }
    });
  }
}

// On tall screens the shrunk screen is shorter than on a full-height device: the parts drawn under
// it in Why run it (the Vault edge and the web UI tag) must still meet its bottom edge.
for (const size of [
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1366, height: 1024 },
  { width: 1280, height: 800 },
]) {
  test(`${size.width}x${size.height}: the Vault edge in Why run it meets the shrunk screen`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await page.goto('./', { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
    await page.evaluate(() => {
      const s = document.getElementById('why')!;
      window.scrollTo({ top: s.offsetTop + 0.5 * innerHeight, behavior: 'instant' });
    });
    const gap = async () =>
      page.evaluate(() => {
        const frame = document.querySelector('.frame')!.getBoundingClientRect();
        const edge = document.querySelector('.sd-why-e2')!.getBoundingClientRect();
        const tag = document.querySelector('.sd-why-oaf')!.getBoundingClientRect();
        return { edge: Math.round(edge.top - frame.bottom), tag: Math.round(tag.top - frame.bottom), vh: innerHeight / 100 };
      });
    // As drawn, the arrow tip stops about 0.8vh under the screen (6 px at 1280x800).
    await expect
      .poll(
        async () => {
          const g = await gap();
          return g.edge >= -2 && g.edge <= 1.2 * g.vh;
        },
        { message: 'Vault edge top within 1.2vh under the screen bottom' },
      )
      .toBe(true);
    const g = await gap();
    expect(g.tag, 'web UI tag just under the screen (px)').toBeGreaterThanOrEqual(-4);
    expect(g.tag, 'web UI tag just under the screen (px)').toBeLessThanOrEqual(24);
  });
}

test.describe('no repaint at rest at Install after a long scroll', () => {
  test.use({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });
  // Reads a Chromium trace and layer tree (DevTools protocol), which WebKit does not expose.
  test.skip(({ browserName }) => browserName !== 'chromium', 'needs the Chromium DevTools protocol');

  // Reads a Chromium trace. Main-thread 'Paint' events name the paint root (#document, div.stage)
  // and look the same whether the device layer is re-recorded or not, so the device layer is checked
  // by its 'RasterTask' events (tiles rasterised again), named through the layer tree. Both counters
  // are shown to see a forced repaint at the end. The layer tree's paintCount alone is not used: it
  // only refreshes when the tree changes.
  test('2560x1440, from Yours to Install, layout read right after the scroll', async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await page.goto('./', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.getDocument', { depth: -1 });
    const { frameTree } = await cdp.send('Page.getFrameTree');
    let layers: Array<{ layerId: string; backendNodeId?: number }> = [];
    cdp.on('LayerTree.layerTreeDidChange', (e) => {
      if (e.layers) layers = e.layers;
    });
    await cdp.send('LayerTree.enable');

    interface TraceEvent {
      name: string;
      ts: number;
      args?: {
        data?: { frame?: string; nodeId?: number; message?: string; layerId?: number; tileData?: { layerId?: number } };
        tileData?: { layerId?: number };
        layerId?: number;
      };
    }
    let events: TraceEvent[] = [];
    cdp.on('Tracing.dataCollected', (e) => events.push(...(e.value as unknown as TraceEvent[])));
    const startTrace = async () => {
      events = [];
      await cdp.send('Tracing.start', {
        traceConfig: { includedCategories: ['devtools.timeline', 'disabled-by-default-devtools.timeline'] },
        transferMode: 'ReportEvents',
      });
    };
    const mark = (label: string) => page.evaluate((l) => console.timeStamp(l), label);
    /** An element by backend node id: its name, and whether it is on a stage rig (device, frame, bar, shots). */
    const describe = async (backendNodeId?: number): Promise<[string, boolean]> => {
      if (!backendNodeId) return ['?', false];
      const { object } = await cdp.send('DOM.resolveNode', { backendNodeId });
      const { result } = await cdp.send('Runtime.callFunctionOn', {
        objectId: object.objectId!,
        returnByValue: true,
        functionDeclaration: `function () {
          if (this.nodeType !== 1) return ['#document', false];
          return [this.tagName.toLowerCase() + [...this.classList].map((c) => '.' + c).join(''), !!this.closest('.rig')];
        }`,
      });
      return result.value as [string, boolean];
    };
    /** Paints and tile rasters of the page between two marks, on the stage rigs and elsewhere. */
    const paintsBetween = async (from: string, to: string) => {
      const done = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
      await cdp.send('Tracing.end');
      await done;
      const at = (l: string) => events.find((e) => e.name === 'TimeStamp' && e.args?.data?.message === l)?.ts;
      const t0 = at(from);
      const t1 = at(to);
      expect(t0 !== undefined && t1 !== undefined, 'trace marks found').toBe(true);
      const out = { paintRig: [] as string[], paintOther: [] as string[], rasterRig: [] as string[], rasterOther: [] as string[] };
      const rasterLayers = new Set<string>();
      for (const e of events) {
        if (e.ts < t0! || e.ts > t1!) continue;
        if (e.name === 'Paint' && e.args?.data?.frame === frameTree.frame.id) {
          const [name, onRig] = await describe(e.args.data.nodeId);
          (onRig ? out.paintRig : out.paintOther).push(name);
        }
        if (e.name === 'RasterTask') {
          const id = e.args?.tileData?.layerId ?? e.args?.data?.tileData?.layerId ?? e.args?.data?.layerId ?? e.args?.layerId;
          rasterLayers.add(String(id));
        }
      }
      for (const id of rasterLayers) {
        const [name, onRig] = await describe(layers.find((l) => String(l.layerId) === id)?.backendNodeId);
        (onRig ? out.rasterRig : out.rasterOther).push(`${name} (layer ${id})`);
      }
      return out;
    };

    /** Wheel scroll like a reader (400 px steps), then the exact spot. */
    const scrollTo = async (id: string, into: number) => {
      const target = await page.evaluate(([i, f]) => document.getElementById(i as string)!.offsetTop + (f as number) * innerHeight, [id, into] as const);
      await page.mouse.move(1280, 720);
      let y = await page.evaluate(() => scrollY);
      for (let k = 0; k < 60 && Math.abs(target - y) > 2; k++) {
        await page.mouse.wheel(0, Math.max(-400, Math.min(400, target - y)));
        await page.waitForTimeout(30);
        const now = await page.evaluate(() => scrollY);
        if (now === y) break;
        y = now;
      }
      await page.evaluate((t) => window.scrollTo({ top: t, behavior: 'instant' }), target);
    };

    // The repaint showed in some runs only (the main thread catching up with the pose), so the
    // sequence runs several times. Main-thread paints of #document and div.stage at rest show in
    // some rounds on main and on this branch alike, with no tile rastered again and no visible
    // effect: they are reported, not failed.
    const rest: string[] = [];
    for (let round = 0; round < 4; round++) {
      await scrollTo('own', 0.6);
      await page.waitForTimeout(900);
      await scrollTo('install', 0.6);
      await startTrace();
      await page.waitForTimeout(900);
      await mark('read');
      await page.evaluate(() => document.querySelector('.frame')!.getBoundingClientRect());
      await page.waitForTimeout(1000);
      await mark('end');
      const p = await paintsBetween('read', 'end');
      rest.push(...p.paintOther, ...p.rasterOther);
      expect(p.rasterRig, `round ${round + 1}: device layer rastered again at rest at #install`).toEqual([]);
      expect(p.paintRig, `round ${round + 1}: device layer painted at rest at #install`).toEqual([]);
    }
    if (rest.length) test.info().annotations.push({ type: 'paints at rest off the stage rigs', description: rest.join(', ') });

    // Positive control: both counters see a forced repaint of the device's address bar.
    await startTrace();
    await mark('read');
    await page.evaluate(async () => {
      const bar = document.querySelector<HTMLElement>('.sbar')!;
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      bar.style.backgroundColor = 'rgb(200, 0, 0)';
      await frame();
      bar.style.backgroundColor = '';
      await frame();
    });
    await page.waitForTimeout(300);
    await mark('end');
    const forced = await paintsBetween('read', 'end');
    expect(forced.paintRig.length + forced.paintOther.length, 'forced repaint: Paint events counted').toBeGreaterThan(0);
    expect(forced.rasterRig.length, 'forced repaint: device layer raster counted').toBeGreaterThan(0);
  });
});
