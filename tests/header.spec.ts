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

// Keyboard in the scrolling Chapters menu (landscape phones): Tab scrolls each item into view with
// room for its focus ring, so no ring is cut by the scroll edge, and the list itself is no tab stop.
for (const size of [
  { width: 844, height: 390 },
  { width: 667, height: 375 },
]) {
  test(`Chapters menu at ${size.width}x${size.height}: every focus ring shows whole`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto('./', { waitUntil: 'networkidle' });
    await page.locator('.chapmenu summary').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.chapmenu')).toHaveAttribute('open', '');
    await expect(page.locator('.chapmenu ol')).toHaveAttribute('tabindex', '-1');
    const items = await page.locator('.chapmenu ol a, .chapmenu ol button').count();
    const cut: string[] = [];
    for (let i = 0; i < items; i++) {
      await page.keyboard.press('Tab');
      // Measured once the list has stopped scrolling (same scrollTop across two frames).
      const r = await page.evaluate(async () => {
        const ol = document.querySelector<HTMLElement>('.chapmenu ol')!;
        const frame = () => new Promise((f) => requestAnimationFrame(f));
        let last = -1;
        while (ol.scrollTop !== last) {
          last = ol.scrollTop;
          await frame();
          await frame();
        }
        const el = document.activeElement as HTMLElement;
        const s = getComputedStyle(el);
        const ring = parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
        const b = el.getBoundingClientRect();
        const o = ol.getBoundingClientRect();
        const top = o.top + ol.clientTop;
        const bottom = top + ol.clientHeight;
        return { name: el.textContent!.trim(), inside: ol.contains(el), ok: b.top - ring >= top - 0.5 && b.bottom + ring <= bottom + 0.5 };
      });
      expect(r.inside).toBe(true);
      if (!r.ok) cut.push(r.name);
    }
    expect(cut).toEqual([]);
  });
}

// A hidden video Pause button stays hidden on phones and touch screens: the touch rule that gives
// caption text buttons their 44 px height must not unhide it.
test('hidden Pause button in a caption stays hidden at 390 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./', { waitUntil: 'networkidle' });
  const display = await page.evaluate(() => {
    const b = document.createElement('button');
    b.className = 'btn btn-text btn-sm vpause';
    b.hidden = true;
    document.querySelector('.cap')!.append(b);
    return getComputedStyle(b).display;
  });
  expect(display).toBe('none');
});
