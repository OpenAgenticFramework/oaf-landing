// The phone in WebKit (project "webkit": Playwright's iPhone 12, touch, DPR 3, mobile Safari user
// agent). Playwright's WebKit is not iOS Safari: it has no touch scrolling, no collapsing toolbar
// and no GPU, so these tests check what it can tell: the page loads clean, nothing scrolls
// sideways, the Chapters menu reaches every scene with its plate readable, Back and Forward,
// Copy and the theme button work with taps.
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
    is on screen under the header, at full opacity. */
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
          return Number(getComputedStyle(cap).opacity) > 0.9 && h.top >= header && h.bottom <= innerHeight;
        }, id),
      { message: `plate heading of ${id} readable` },
    )
    .toBe(true);
}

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
