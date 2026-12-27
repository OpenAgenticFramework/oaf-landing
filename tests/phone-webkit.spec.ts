// The phone in WebKit (project "webkit": Playwright's iPhone 12, touch, DPR 3, mobile Safari user
// agent). Playwright's WebKit is not iOS Safari: it has no touch scrolling, no collapsing toolbar
// and no GPU, so these tests check what it can tell: the page loads clean, nothing scrolls
// sideways or is cut in any chapter, the hero card is there at first paint, blocks enter once and
// end visible, a chapter link lands on readable text, the safety net shows everything if the page
// script fails, the Chapters menu works with taps (links, tap outside, Escape), Back and Forward,
// Copy and the theme switch answer a tap (both device schemes), and the phone windows come at the screen density.
import { test, expect, type Page } from '@playwright/test';
import { CHAPTERS, chapterProblems, goTo, scrollThrough } from './layout-helpers';

/** Heading of a chapter is on screen, under the bar. */
const headingClear = (page: Page, id: string) =>
  page.evaluate((i) => {
    const bar = document.querySelector('.bar')!.getBoundingClientRect().bottom;
    const h = document.querySelector(`#${i} :is(h1, h2)`)!.getBoundingClientRect();
    return h.top >= bar && h.bottom <= innerHeight;
  }, id);

for (const theme of ['light', 'dark'] as const) {
  test(`${theme}: loads without errors; nothing scrolls sideways, is cut or overlaps in any chapter`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`./?theme=${theme}&motion=reduce`);
    await page.evaluate(() => document.fonts.ready);
    for (const id of CHAPTERS) {
      await goTo(page, id);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${id}: sideways`).toBeLessThanOrEqual(0);
      expect(await chapterProblems(page, id), id).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

test('the hero card is there at first paint: opacity 1, no transform, no animation', async ({ page }) => {
  await page.addInitScript(() => {
    const seen: Record<string, unknown>[] = [];
    (window as unknown as { __hero: typeof seen }).__hero = seen;
    const look = () => {
      const t = document.querySelector<HTMLElement>('#top .ch-text');
      if (!t) return;
      const cs = getComputedStyle(t);
      seen.push({ opacity: cs.opacity, transform: cs.transform, animations: t.getAnimations({ subtree: true }).length });
    };
    document.addEventListener('DOMContentLoaded', look);
    requestAnimationFrame(look);
  });
  await page.goto('./');
  await page.waitForLoadState('load');
  const seen = await page.evaluate(() => (window as unknown as { __hero: Record<string, unknown>[] }).__hero);
  expect(seen.length).toBeGreaterThan(0);
  for (const v of seen) expect(v).toEqual({ opacity: '1', transform: 'none', animations: 0 });
  expect(await headingClear(page, 'top'), 'hero heading on the first screen').toBe(true);
});

test('blocks enter once when they reach the screen and end visible, in place', async ({ page }) => {
  await page.goto('./');
  expect(await page.evaluate(() => document.documentElement.className)).toMatch(/\bjs\b/);
  // Below the first screen, blocks wait.
  expect(await page.locator('#install .rv').first().evaluate((e) => getComputedStyle(e).opacity)).toBe('0');
  // Chapter by chapter, at rest on each until its blocks have entered (a fast fling can pass a
  // block before it is observed; it then enters when it comes back on screen). Emulated WebKit on
  // a busy machine can deliver the observer late, hence the generous wait.
  for (const id of CHAPTERS.slice(1)) {
    await goTo(page, id);
    await expect
      .poll(() => page.evaluate((i) => [...document.querySelectorAll(`#${i} .rv`)].every((e) => e.classList.contains('in')), id), { message: `${id} entered`, timeout: 10_000 })
      .toBe(true);
  }
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const where = (e: Element) => `${e.closest('.ch')?.id ?? 'page'} ${e.className}`;
    // No transform, or an identity matrix (WebKit reports the end of a transform animation so).
    const still = (t: string) => t === 'none' || /^matrix\(1, 0, 0, 1, 0, 0\)$/.test(t);
    return {
      notIn: [...document.querySelectorAll('.rv:not(.in)')].map(where),
      hidden: [...document.querySelectorAll('.rv, .rv .seq')].filter((e) => getComputedStyle(e).opacity !== '1').map(where),
      moved: [...document.querySelectorAll('.rv')].filter((e) => !still(getComputedStyle(e).transform)).map(where),
    };
  });
  expect(r).toEqual({ notIn: [], hidden: [], moved: [] });
});

test('a chapter link on a fresh page lands on readable text; the next chapter is already marked', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  await goTo(page, 'describe');
  // The text is never part of an entrance, so it reads at once (0.5 s at most).
  await expect
    .poll(() => page.evaluate(() => ['#describe h2', '#describe .body'].map((q) => getComputedStyle(document.querySelector(q)!).opacity)), { timeout: 500, intervals: [50] })
    .toEqual(['1', '1']);
  expect(await headingClear(page, 'describe')).toBe(true);
  // Blocks are marked one screen before they arrive, so the chapter below has entered already.
  await expect.poll(() => page.evaluate(() => document.querySelector('#shape .rv')!.classList.contains('in')), { timeout: 2000 }).toBe(true);
});

test('if the page script fails before it is ready, every block shows within 4 s', async ({ page }) => {
  // The head script still sets class js (IntersectionObserver exists), then the page script throws.
  await page.addInitScript(() => {
    const Real = window.IntersectionObserver;
    window.IntersectionObserver = function () {
      throw new Error('probe: observer broken');
    } as unknown as typeof Real;
  });
  page.on('pageerror', () => {});
  await page.goto('./');
  await scrollThrough(page);
  await page.waitForTimeout(4000);
  const r = await page.evaluate(() => ({
    ok: document.documentElement.classList.contains('ok'),
    hidden: [...document.querySelectorAll('.rv, .rv .seq')].filter((e) => getComputedStyle(e).opacity !== '1').length,
  }));
  expect(r).toEqual({ ok: false, hidden: 0 });
});

test('the Chapters menu reaches every chapter with taps; Back and Forward step through them', async ({ page }) => {
  await page.goto('./?motion=reduce');
  const menu = page.locator('.menu');
  for (const id of CHAPTERS.slice(1)) {
    await page.locator('.menu summary').tap();
    await expect(menu).toHaveAttribute('open', '');
    await page.locator(`.sheet a[data-chap="${id}"]`).tap();
    await expect(menu).not.toHaveAttribute('open', '');
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    await expect.poll(() => headingClear(page, id), { message: `${id} heading under the bar` }).toBe(true);
  }
  await page.goBack();
  await expect(page).toHaveURL(/#own$/);
  await expect.poll(() => headingClear(page, 'own')).toBe(true);
  await page.goForward();
  await expect(page).toHaveURL(/#install$/);
  await expect.poll(() => headingClear(page, 'install')).toBe(true);
});

test('the Chapters menu closes on a tap outside it and on Escape', async ({ page }) => {
  await page.goto('./?motion=reduce');
  const menu = page.locator('.menu');
  await page.locator('.menu summary').tap();
  await expect(menu).toHaveAttribute('open', '');
  await page.touchscreen.tap(8, 400);
  await expect(menu).not.toHaveAttribute('open', '');
  await page.locator('.menu summary').tap();
  await expect(menu).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
});

test('Copy in the menu answers a tap', async ({ page }) => {
  await page.goto('./?theme=light&motion=reduce#install');
  const copy = page.locator('[data-copy]');
  const label = (await copy.textContent())!.trim();
  await copy.tap();
  // No clipboard on plain http: the button then says so; either way it answers.
  await expect(copy).not.toHaveText(label);
});

// From the system the first tap goes to the opposite of the device scheme (the page changes at once),
// the second to the device scheme, the third back to the system.
for (const device of ['light', 'dark'] as const) {
  test(`the theme switch in the menu answers a tap: ${device} device`, async ({ page }) => {
    const other = device === 'light' ? 'dark' : 'light';
    const word = (x: string) => (x === 'light' ? 'Light' : x === 'dark' ? 'Dark' : 'Follow the system');
    const html = page.locator('html');
    const sw = page.locator('.sheet-theme');
    const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    const stored = () => page.evaluate(() => localStorage.getItem('oaf-theme'));
    await page.emulateMedia({ colorScheme: device });
    await page.goto('./?motion=reduce');
    const system = await bg();
    await page.locator('.menu summary').tap();
    await expect(sw).toHaveAccessibleName(`Theme: Follow the system. Switch to ${word(other)}`);
    await sw.tap();
    await expect(html).toHaveAttribute('data-theme', other);
    await expect(sw).toHaveAccessibleName(`Theme: ${word(other)}. Switch to ${word(device)}`);
    expect(await bg(), 'the first tap changes the page').not.toBe(system);
    // Without ?theme= the stored choice comes back after a reload.
    await page.reload();
    await expect(html).toHaveAttribute('data-theme', other);
    await page.locator('.menu summary').tap();
    await sw.tap();
    await expect(html).toHaveAttribute('data-theme', device);
    await expect(sw).toHaveAccessibleName(`Theme: ${word(device)}. Switch to Follow the system`);
    expect(await bg()).toBe(system);
    // System clears the stored choice and the page follows the device again.
    await sw.tap();
    await expect(html).not.toHaveAttribute('data-theme', /.*/);
    expect(await stored()).toBeNull();
    await expect(sw).toHaveAccessibleName(`Theme: Follow the system. Switch to ${word(other)}`);
  });
}

test('targets are 44 px or more, except the link inside a sentence', async ({ page }) => {
  await page.goto('./?motion=reduce');
  await page.locator('.menu summary').tap();
  const small = await page.evaluate(() =>
    [...document.querySelectorAll('a, button, summary')]
      .filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && !e.closest('.skip') && !e.closest('.fine');
      })
      .map((e) => ({ t: (e.textContent ?? '').trim().slice(0, 30), r: e.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ t, r }) => `${t} ${r.width | 0}x${r.height | 0}`),
  );
  expect(small).toEqual([]);
});

test('phone windows come at the screen density (DPR 3: the large files)', async ({ page }) => {
  await page.goto('./?theme=light&motion=reduce');
  for (const id of ['top', 'describe', 'shape', 'change', 'local', 'trace']) {
    await goTo(page, id);
    const img = page.locator(`#${id} .crop-n img.th-l`);
    await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.currentSrc), { message: id }).toContain('-large-');
  }
});
