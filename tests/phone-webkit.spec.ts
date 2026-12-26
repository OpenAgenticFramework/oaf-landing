// The phone in WebKit (project "webkit": Playwright's iPhone 12, touch, DPR 3, mobile Safari user
// agent). Playwright's WebKit is not iOS Safari: it has no touch scrolling, no collapsing toolbar
// and no GPU, so these tests check what it can tell: the page loads clean, nothing scrolls
// sideways, the Chapters menu reaches every scene with its plate readable, Back and Forward,
// Copy and the theme button work with taps. Touch WebKit gets the static path (tests/path.spec.ts).
import { test, expect, type Page } from '@playwright/test';

/** Id of the scene that holds the middle of the screen (the line the chapter tracking uses). */
const sceneInView = (page: Page) =>
  page.evaluate(() => {
    const mid = innerHeight / 2;
    const s = [...document.querySelectorAll('.scene')].find((e) => {
      const r = e.getBoundingClientRect();
      return r.top <= mid && r.bottom > mid;
    });
    return s?.id ?? null;
  });

/** True once scrollY holds still across two animation frames. */
const scrollStill = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<boolean>((res) => {
        const y = scrollY;
        requestAnimationFrame(() => requestAnimationFrame(() => res(scrollY === y)));
      }),
  );

/** The scene holds the middle line at rest, its name shows in the header and its plate heading
    is at full opacity, on screen and never under the header. In the static path the plate comes
    first and the still follows it, so the still never sits under the header either. */
async function expectScene(page: Page, id: string) {
  await expect.poll(() => sceneInView(page), { message: `scene ${id} on screen` }).toBe(id);
  await expect.poll(() => scrollStill(page), { message: `scroll at rest on ${id}` }).toBe(true);
  const name = await page.locator(`.chapmenu a[data-chap="${id}"]`).textContent();
  await expect(page.locator('[data-chapnow]')).toHaveText(name!.trim());
  await expect
    .poll(
      () =>
        page.evaluate((i) => {
          const cap = document.querySelector<HTMLElement>(`#${i} .cap`)!;
          const h = cap.querySelector('h1, h2')!.getBoundingClientRect();
          const header = document.querySelector('.top')!.getBoundingClientRect().bottom;
          const still = document.querySelector(`#${i} .still`);
          const stillClear = document.documentElement.classList.contains('cine') || !still || still.getBoundingClientRect().top >= header;
          return Number(getComputedStyle(cap).opacity) > 0.9 && h.top >= header && h.bottom <= innerHeight && stillClear;
        }, id),
      { message: `plate heading of ${id} readable` },
    )
    .toBe(true);
}

test('an iPhone gets the static path: stills and plates, no stage', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  const r = await page.evaluate(() => ({
    cine: document.documentElement.classList.contains('cine'),
    stage: getComputedStyle(document.querySelector('.stage')!).display,
    still: document.querySelector('#top .still')!.getBoundingClientRect().height,
  }));
  expect(r.cine, 'cinematic path').toBe(false);
  expect(r.stage).toBe('none');
  expect(r.still, 'opening still shown').toBeGreaterThan(100);
});

test('an iPhone with reduced motion still gets the reduced-motion path', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  expect(await page.evaluate(() => [...document.documentElement.classList])).toEqual(['rm']);
});

test('loads without errors and nothing scrolls sideways at any scene', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./', { waitUntil: 'networkidle' });
  const ids = await page.$$eval('.scene', (els) => els.map((e) => e.id));
  for (const id of ids) {
    await page.evaluate((i) => {
      const el = document.getElementById(i)!;
      window.scrollTo({ top: el.offsetTop + el.offsetHeight / 2 - innerHeight / 2, behavior: 'instant' });
    }, id);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `no sideways scroll at ${id}`).toBe(390);
  }
  expect(errors).toEqual([]);
});

test('the Chapters menu reaches every scene; Back and Forward step through them', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  const ids = await page.$$eval('.chapmenu a[data-chap]', (as) => as.map((a) => (a as HTMLElement).dataset.chap!));
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) {
    await page.locator('.chapmenu summary').tap();
    const link = page.locator(`.chapmenu a[data-chap="${id}"]`);
    await link.scrollIntoViewIfNeeded();
    await link.tap();
    await expect(page.locator('.chapmenu')).not.toHaveAttribute('open', '');
    await expectScene(page, id);
  }
  await page.goBack();
  await expectScene(page, ids.at(-2)!);
  await page.goBack();
  await expectScene(page, ids.at(-3)!);
  await page.goForward();
  await expectScene(page, ids.at(-2)!);
});

test('Copy and the theme button answer a tap', async ({ page }) => {
  await page.goto('./#install', { waitUntil: 'networkidle' });
  const copy = page.locator('[data-copy]');
  await copy.tap();
  await expect(copy).toHaveText('Copied');
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? 'system');
  const before = await theme();
  await page.locator('.chapmenu summary').tap();
  await page.locator('.chapmenu .theme-item button').tap();
  await expect.poll(theme).not.toBe(before);
});

/** Static-path layout problems at the current scroll: the hero heading outside the first screen,
    a plate under the header at load, and per scene a card over its plate, a capture cropped by its
    frame, diagram content outside its plate, or a plate running into the next section. */
const staticLayoutProblems = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const box = (e: Element) => e.getBoundingClientRect();
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5;
    const inside = (a: DOMRect, b: DOMRect) => a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5 && a.left >= b.left - 0.5 && a.right <= b.right + 0.5;
    const header = box(document.querySelector('.top')!).bottom;
    const h1 = box(document.querySelector('#top .cap h1')!);
    if (h1.top < header || h1.bottom > innerHeight) out.push(`hero heading at ${Math.round(h1.top)}-${Math.round(h1.bottom)}, screen ${Math.round(header)}-${innerHeight}`);
    for (const p of document.querySelectorAll('.still')) {
      const r = box(p);
      if (r.height > 0 && r.top < header && r.bottom > 0) out.push(`a plate under the header at load (${p.closest('.scene')!.id})`);
    }
    for (const scene of document.querySelectorAll('.scene')) {
      const id = scene.id;
      const s = box(scene);
      const cap = box(scene.querySelector('.cap')!);
      const parts = [...scene.querySelectorAll('.still .sframe, .still.sdg, .still .inset')];
      for (const part of parts) if (overlap(cap, box(part))) out.push(`${id}: card overlaps ${part.className}`);
      for (const f of scene.querySelectorAll('.sframe')) if (!inside(box(f.querySelector('.sview')!), box(f))) out.push(`${id}: capture cropped by its frame`);
      for (const d of scene.querySelectorAll('.sdg > *')) if (!inside(box(d), box(d.parentElement!))) out.push(`${id}: diagram outside its plate`);
      for (const e of [scene.querySelector('.still'), scene.querySelector('.cap')]) if (e && box(e).bottom > s.bottom + 0.5) out.push(`${id}: ${e.className} runs into the next section`);
    }
    return out;
  });

for (const viewport of [{ width: 390, height: 664 }, { width: 390, height: 844 }]) {
  test(`static path at ${viewport.width}x${viewport.height}: the hero opens the page, each scene reads card then plate`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('./', { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => document.documentElement.classList.contains('cine'))).toBe(false);
    expect(await staticLayoutProblems(page)).toEqual([]);
  });
}
