// Short screens (landscape phones): the hero heading is on the first screen under the bar, nothing
// scrolls sideways, and every chapter's heading lands under the bar when its link is followed
// (the page's scroll padding). Light and dark.
import { test, expect } from '@playwright/test';

for (const size of [
  { width: 844, height: 390 },
  { width: 932, height: 430 },
  { width: 667, height: 375 },
]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`short screen ${size.width}x${size.height} ${theme}: headings clear the bar`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' });
      await page.goto(`./?theme=${theme}`);
      await page.evaluate(() => document.fonts.ready);
      const opening = await page.evaluate(() => {
        const bar = document.querySelector('.bar')!.getBoundingClientRect().bottom;
        const h1 = document.querySelector('#top h1')!.getBoundingClientRect();
        return { below: h1.top - bar, onScreen: h1.bottom <= innerHeight, sideways: document.documentElement.scrollWidth - innerWidth };
      });
      expect(opening.below, 'hero heading below the bar').toBeGreaterThanOrEqual(0);
      expect(opening.onScreen, 'hero heading on the first screen').toBe(true);
      expect(opening.sideways, 'no sideways scroll').toBeLessThanOrEqual(0);
      const ids = await page.$$eval('.ch', (els) => els.map((e) => e.id));
      for (const id of ids.slice(1)) {
        await page.goto(`./?theme=${theme}#${id}`);
        const gap = await page.evaluate((i) => {
          const bar = document.querySelector('.bar')!.getBoundingClientRect().bottom;
          return document.querySelector(`#${i} :is(h1, h2)`)!.getBoundingClientRect().top - bar;
        }, id);
        expect(gap, `#${id} heading below the bar`).toBeGreaterThanOrEqual(0);
      }
    });
  }
}
