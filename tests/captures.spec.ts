// Capture sharpness and weight: each screen gets a capture file with enough pixels for its density
// and width, and only one file per capture (StageStyles.astro picks it with media queries).
// - Phones at DPR 3 get at least 2.5 device px per CSS px of a phone capture; DPR 2 phones get the
//   780 px file, not the 1170 px one.
// - A 2560 px screen gets the large wide file (2880 px); a 1280 px screen at DPR 1 the base (2160 px).
import { test, expect, type Page } from '@playwright/test';

/** Natural width of the capture file an element shows, and the element's layout width in CSS px. */
async function served(page: Page, selector: string) {
  const el = page.locator(selector).first();
  await expect(el).toBeAttached();
  return el.evaluate(async (e) => {
    const m = getComputedStyle(e).backgroundImage.match(/url\("?([^")]+)"?\)/);
    if (!m) return { url: '', natural: 0, css: (e as HTMLElement).offsetWidth };
    const img = new Image();
    img.src = m[1];
    await img.decode();
    return { url: m[1], natural: img.naturalWidth, css: (e as HTMLElement).offsetWidth };
  });
}

/** Capture files requested while the whole page scrolls by, grouped by capture and theme. */
async function captureRequests(page: Page, url: string) {
  const files: string[] = [];
  page.on('request', (r) => /\/_astro\/[^/]+\.webp$/.test(r.url()) && files.push(r.url().split('/').pop()!));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(url);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 450) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(30);
  }
  await page.waitForLoadState('networkidle');
  const groups = new Map<string, Set<string>>();
  // Built names are <capture>.<theme>.<hash>_<hash>.webp; the second hash differs per width.
  for (const f of files) {
    const key = f.split('.').slice(0, 2).join('.');
    groups.set(key, (groups.get(key) ?? new Set()).add(f));
  }
  return groups;
}

test.describe('phone at DPR 3', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

  test('phone captures get at least 2.5 device px per CSS px', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./?scenes=off');
    const stills = page.locator('.sview.pm');
    const n = await stills.count();
    expect(n, 'fallback stills with a phone capture').toBeGreaterThan(3);
    for (let i = 0; i < n; i++) {
      const s = await served(page, `.sview.pm >> nth=${i}`);
      expect(s.natural / s.css, `${s.url} at ${s.css} CSS px`).toBeGreaterThanOrEqual(2.5);
    }
    await page.goto('./');
    const shot = await served(page, '.shot.pm.i-home');
    expect(shot.natural / shot.css, `${shot.url} on the stage`).toBeGreaterThanOrEqual(2.5);
  });

  test('one file per capture, and no wide file of a capture that has a phone file', async ({ page }) => {
    const groups = await captureRequests(page, './');
    for (const [key, set] of groups) expect(set.size, `${key}: ${[...set].join(', ')}`).toBe(1);
    // The hidden fallback stills (screen readers only in the cinematic path) must not pull wide files.
    for (const key of groups.keys()) {
      const [capture, theme] = key.split('.');
      if (!theme.startsWith('mobile-')) expect(groups.has(`${capture}.mobile-${theme}`), `${key} and its phone file both downloaded`).toBe(false);
    }
  });
});

test.describe('phone at DPR 2', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  test('gets the 780 px phone file, not the large one', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('./?scenes=off');
    const s = await served(page, '.sview.pm.i-home');
    expect(s.natural).toBe(780);
  });
});

test.describe('wide screens', () => {
  test.describe('2560 x 1440', () => {
    test.use({ viewport: { width: 2560, height: 1440 }, deviceScaleFactor: 1 });

    test('a wide capture gets its large file', async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await page.goto('./');
      const s = await served(page, '.shot.i-home');
      expect(s.natural, s.url).toBe(2880);
    });

    test('one file per capture', async ({ page }) => {
      for (const [key, set] of await captureRequests(page, './')) expect(set.size, `${key}: ${[...set].join(', ')}`).toBe(1);
    });
  });

  test.describe('1280 x 800', () => {
    test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });

    test('a wide capture stays at the base file', async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await page.goto('./');
      const s = await served(page, '.shot.i-home');
      expect(s.natural, s.url).toBe(2160);
    });
  });
});
