// The header at every width: chapter names in the scrubber are never cut short (below 1200 px the
// header shows the current chapter and the Chapters menu instead), and on phones and touch screens
// every control a finger needs is at least 44 px tall (the brand link 44 px wide too).
import { test, expect, type Page } from '@playwright/test';

/** Chapter links in the scrubber whose name does not fit its slot. */
const cutNames = (page: Page) =>
  page.$$eval('.scrub a', (as) =>
    as.filter((a) => a.getBoundingClientRect().width > 0 && a.scrollWidth > a.clientWidth + 1).map((a) => a.textContent!.trim()),
  );

for (const size of [
  { width: 768, height: 1024 },
  { width: 844, height: 390 },
  { width: 1024, height: 768 },
  { width: 1199, height: 800 },
]) {
  test(`compact header at ${size.width}x${size.height}: current chapter and the Chapters menu`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('./', { waitUntil: 'networkidle' });
    await expect(page.locator('.scrub ol')).toBeHidden();
    await expect(page.locator('[data-chapnow]')).toBeVisible();
    await page.locator('.chapmenu summary').click();
    await page.locator('.chapmenu a[href="#trace"]').click();
    await expect(page.locator('.chapmenu')).not.toHaveAttribute('open', '');
    await expect(page.locator('[data-chapnow]')).toHaveText('Runs');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
}

for (const width of [1200, 1280, 1440]) {
  test(`full scrubber at ${width} px: no chapter name is cut short`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator('.scrub ol')).toBeVisible();
    expect(await cutNames(page)).toEqual([]);
  });
}

for (const size of [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
]) {
  test(`touch targets at ${size.width}x${size.height} are 44 px or more`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('./', { waitUntil: 'networkidle' });
    const small = async () =>
      page.$$eval('header a, header button, header summary, .ctas a, .cap .btn-text, .copy, .foot a, .chapmenu a', (els) =>
        els
          .filter((e) => {
            const s = getComputedStyle(e);
            const b = e.getBoundingClientRect();
            return s.visibility !== 'hidden' && b.width > 0 && b.height > 0;
          })
          .filter((e) => {
            const b = e.getBoundingClientRect();
            return b.height < 44 || b.width < 44;
          })
          .map((e) => `${e.textContent!.trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
      );
    expect(await small(), 'closed menu').toEqual([]);
    await page.locator('.chapmenu summary').click();
    expect(await small(), 'open Chapters menu').toEqual([]);
    await context.close();
  });
}
