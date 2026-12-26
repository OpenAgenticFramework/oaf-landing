// Visitor-facing polish: no video placeholder in the build, no font preload that Firefox leaves
// unused, 44 px header targets on touch screens at every width, and Tab onto a link to another
// site brings it into view at once while a click on a chapter link keeps its smooth scroll.
import { test, expect, type Page } from '@playwright/test';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const htmlFiles = walk(dist).filter((f) => f.endsWith('.html'));

const paths = { cinematic: '', fallback: '?scenes=off', reduced: '?motion=reduce' } as const;

// Video slots: until a loop exists, its capture is a plain still. The slot mark (dashed tag and
// play sign) shows in `pnpm dev` only and never ships.
test('the build carries no video slot mark', () => {
  for (const f of htmlFiles) {
    const html = readFileSync(f, 'utf8');
    expect(html, f).not.toContain('Video slot');
    expect(html, f).not.toMatch(/class="[^"]*\b(vtag|play)\b/);
  }
});

for (const [path, query] of Object.entries(paths)) {
  for (const size of [
    { width: 1280, height: 800 },
    { width: 390, height: 844 },
  ]) {
    test(`${path} at ${size.width} px: no video slot mark on screen`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto(`./${query}`, { waitUntil: 'networkidle' });
      expect(await page.locator('.vtag, .play').count()).toBe(0);
      expect(await page.evaluate(() => document.body.innerText.includes('Video slot'))).toBe(false);
    });
  }
}

// Firefox keeps a downloaded web font in its own font cache: on a reload or a second visit the
// @font-face takes it from there, the preloaded copy is fetched again and never used, and the
// console warns that it was not used within a few seconds. Measured in Chromium, the preload did
// not make the first paint or the largest paint earlier, so the page has none.
test('no font preload', async ({ page }) => {
  await page.goto('./');
  expect(await page.locator('link[rel="preload"][as="font"]').count()).toBe(0);
});

/** Header, hero, install and footer controls smaller than 44 px (the touch target). */
const smallTargets = (page: Page) =>
  page.$$eval('header a, header button, header summary, .ctas a, .cap .btn-text, .copy, .foot a, .chapmenu a', (els) =>
    els
      .filter((e) => {
        const b = e.getBoundingClientRect();
        return getComputedStyle(e).visibility !== 'hidden' && b.width > 0 && b.height > 0;
      })
      .filter((e) => {
        const b = e.getBoundingClientRect();
        return b.height < 44 || b.width < 44;
      })
      .map((e) => `${e.textContent!.trim().slice(0, 20)} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`),
  );

// Large touch screens (tablets in landscape) are 1200 px wide and more: they get the compact
// header (current chapter and the Chapters menu, 44 px items) instead of the 28 px scrubber links.
for (const size of [
  { width: 1200, height: 800 },
  { width: 1280, height: 800 },
  { width: 1366, height: 1024 },
]) {
  test(`touch screen at ${size.width}x${size.height}: compact header, targets 44 px or more`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: size, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('./', { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
    await expect(page.locator('.scrub ol')).toBeHidden();
    await expect(page.locator('[data-chapnow]')).toBeVisible();
    expect(await smallTargets(page), 'closed menu').toEqual([]);
    await page.locator('.chapmenu summary').click();
    expect(await smallTargets(page), 'open Chapters menu').toEqual([]);
    await page.locator('.chapmenu a[href="#trace"]').click();
    await expect(page.locator('[data-chapnow]')).toHaveText('Runs');
    await context.close();
  });
}

test('mouse at 1280x800: the full scrubber stays', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./', { waitUntil: 'networkidle' });
  expect(await page.evaluate(() => matchMedia('(pointer: fine)').matches)).toBe(true);
  await expect(page.locator('.scrub ol')).toBeVisible();
  await expect(page.locator('[data-chapnow]')).toBeHidden();
  await expect(page.locator('.chapmenu')).toBeHidden();
});

/** Starts a recorder of scrollY at every animation frame. It is in place when this resolves, so an
    instant jump right after it is seen too. */
const recordScroll = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as { ys: number[] };
    w.ys = [scrollY];
    const f = () => {
      w.ys.push(scrollY);
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });

/** Frames in which the page moved since recordScroll, once it has moved and rested for 30 frames. */
async function movingFrames(page: Page) {
  const rested = () =>
    page.evaluate(() => {
      const ys = (window as unknown as { ys: number[] }).ys;
      const tail = ys.slice(-31);
      return ys.some((y) => y !== ys[0]) && tail.length === 31 && tail.every((y) => y === tail[0]);
    });
  await expect.poll(rested, { message: 'scroll moved and came to rest', timeout: 10_000 }).toBe(true);
  return page.evaluate(() => {
    const ys = (window as unknown as { ys: number[] }).ys;
    return ys.filter((y, i) => i > 0 && y !== ys[i - 1]).length;
  });
}

test.describe('keyboard focus moves', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('cinematic: Tab from the opening to a link far down lands at once', async ({ page }) => {
    await page.goto('./', { waitUntil: 'networkidle' });
    await expect(page.locator('html')).toHaveClass(/cine/);
    await page.mouse.move(1270, 790);
    await page.locator('#top .ctas a').last().focus();
    await recordScroll(page);
    await page.keyboard.press('Tab');
    expect(await movingFrames(page), 'frames with movement').toBeLessThanOrEqual(2);
    const focused = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement;
      const r = a.getBoundingClientRect();
      return { scene: a.closest('.scene')?.id, onScreen: r.top >= 0 && r.bottom <= innerHeight, ring: a.matches(':focus-visible') };
    });
    expect(focused).toEqual({ scene: 'local', onScreen: true, ring: true });
  });

  test('cinematic: Tab lands at once while the pointer rests on a chapter link', async ({ page }) => {
    await page.goto('./', { waitUntil: 'networkidle' });
    await page.locator('.scrub a[data-chap="why"]').hover();
    await page.locator('#top .ctas a').last().focus();
    await recordScroll(page);
    await page.keyboard.press('Tab');
    expect(await movingFrames(page), 'frames with movement').toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => document.activeElement!.closest('.scene')?.id)).toBe('local');
  });

  test('cinematic: a click on a chapter link right after Tab still scrolls smoothly', async ({ page, browserName }) => {
    // Playwright's WebKit on Linux runs a smooth anchor scroll in four or five frames (Chromium: about
    // 75 at this distance), also with scroll-behavior: smooth forced on, so the frame count cannot
    // tell a smooth scroll from a jump there.
    test.skip(browserName === 'webkit', 'WebKit on Linux: a smooth scroll lasts too few frames to count');
    await page.goto('./', { waitUntil: 'networkidle' });
    await page.locator('#top .ctas a').first().focus();
    await page.keyboard.press('Tab');
    await recordScroll(page);
    await page.locator('.scrub a[data-chap="local"]').click();
    expect(await movingFrames(page), 'frames with movement').toBeGreaterThan(5);
  });

  test('cinematic: a click on a chapter link still scrolls smoothly', async ({ page, browserName }) => {
    // Playwright's WebKit on Linux runs a smooth anchor scroll in four or five frames (Chromium: about
    // 75 at this distance), also with scroll-behavior: smooth forced on, so the frame count cannot
    // tell a smooth scroll from a jump there.
    test.skip(browserName === 'webkit', 'WebKit on Linux: a smooth scroll lasts too few frames to count');
    await page.goto('./', { waitUntil: 'networkidle' });
    await recordScroll(page);
    await page.locator('.scrub a[data-chap="local"]').click();
    expect(await movingFrames(page), 'frames with movement').toBeGreaterThan(5);
  });
});
