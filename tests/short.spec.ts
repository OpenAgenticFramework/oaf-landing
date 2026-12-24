// Short screens (landscape phones): the caption plate's heading never sits under the fixed header.
// At load the whole opening plate, buttons included, is on screen; halfway through each pinned
// scene the heading is below the header. Cinematic path, light and dark.
import { test, expect } from '@playwright/test';

for (const size of [
  { width: 844, height: 390 },
  { width: 932, height: 430 },
  { width: 667, height: 375 },
]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`short screen ${size.width}x${size.height} ${theme}: headings clear the header`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' });
      await page.goto(`./?theme=${theme}`, { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      expect(await page.evaluate(() => document.documentElement.classList.contains('cine')), 'cinematic path').toBe(true);
      const opening = await page.evaluate(() => {
        const header = document.querySelector('header')!.getBoundingClientRect().bottom;
        const h1 = document.querySelector('#top .cap h1')!.getBoundingClientRect();
        const plate = document.querySelector('#top .cap')!.getBoundingClientRect();
        return { headingBelowHeader: h1.top - header, plateBottomToScreen: innerHeight - plate.bottom };
      });
      expect(opening.headingBelowHeader, 'opening heading below the header').toBeGreaterThanOrEqual(0);
      expect(opening.plateBottomToScreen, 'opening plate fully on screen').toBeGreaterThanOrEqual(0);
      const ids = await page.$$eval('.scene:not(.bare)', (els) => els.map((e) => e.id));
      for (const id of ids) {
        const gap = await page.evaluate((i) => {
          const s = document.getElementById(i)!;
          window.scrollTo({ top: s.offsetTop + s.offsetHeight / 2 - innerHeight / 2, behavior: 'instant' });
          const header = document.querySelector('header')!.getBoundingClientRect().bottom;
          return document.querySelector(`#${i} .cap :is(h1, h2)`)!.getBoundingClientRect().top - header;
        }, id);
        expect(gap, `#${id} heading below the header`).toBeGreaterThanOrEqual(0);
      }
    });
  }
}
