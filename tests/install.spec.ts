// The install block: the Copy button never covers a command, nothing scrolls sideways, the
// button's focus ring is not cut off, and on phones the clone URL wraps only after a '/'. Light and
// dark, five screen sizes, with motion and with reduced motion.
import { test, expect } from '@playwright/test';

const sizes = [
  { width: 360, height: 780 },
  { width: 390, height: 844 },
  { width: 1024, height: 900 },
  { width: 1280, height: 900 },
  { width: 1920, height: 1080 },
];

for (const theme of ['light', 'dark'] as const) {
  for (const motion of ['motion', 'reduced'] as const) {
    for (const size of sizes) {
      test(`install block ${theme} ${motion} ${size.width}x${size.height}`, async ({ page }) => {
        await page.setViewportSize(size);
        await page.addInitScript((t) => localStorage.setItem('oaf-theme', t), theme);
        await page.emulateMedia({ colorScheme: theme, reducedMotion: motion === 'reduced' ? 'reduce' : 'no-preference' });
        await page.goto('./');
        await page.evaluate(() => document.fonts.ready);
        await page.evaluate(() => {
          document.documentElement.style.scrollBehavior = 'auto';
          const el = document.getElementById('install')!;
          window.scrollTo(0, el.offsetTop + 0.6 * innerHeight);
        });
        await page.waitForTimeout(300);
        await page.locator('[data-copy]').focus();

        const r = await page.evaluate(() => {
          const btn = document.querySelector<HTMLElement>('[data-copy]')!;
          const b = btn.getBoundingClientRect();
          const hits: string[] = [];
          for (const ln of document.querySelectorAll('.code .ln')) {
            for (const c of ln.getClientRects()) {
              if (c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top) hits.push(ln.textContent ?? '');
            }
          }
          const pre = document.querySelector('.code pre')!;
          const block = document.querySelector('.code')!;
          // The focus ring: the button box grown by outline width and offset.
          const cs = getComputedStyle(btn);
          const grow = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset);
          const ring = { left: b.left - grow, top: b.top - grow, right: b.right + grow, bottom: b.bottom + grow };
          const clippedBy: string[] = [];
          for (let el = btn.parentElement; el && el !== document.documentElement; el = el.parentElement) {
            const s = getComputedStyle(el);
            if (s.overflowX === 'visible' && s.overflowY === 'visible' && s.clipPath === 'none') continue;
            const a = el.getBoundingClientRect();
            if (ring.left < a.left || ring.right > a.right || ring.top < a.top || ring.bottom > a.bottom) {
              clippedBy.push(`${el.tagName.toLowerCase()}.${el.className}`);
            }
          }
          // The clone URL, one visual line at a time: the last character of every line but the
          // last must be '/' (no break inside a word). Lines are read from character boxes.
          const urlLine = [...document.querySelectorAll('.code .ln')].find((l) => /https?:\/\//.test(l.textContent ?? ''))!;
          const chars: Array<{ ch: string; top: number; inUrl: boolean }> = [];
          const text = urlLine.textContent ?? '';
          const urlStart = text.search(/https?:\/\//);
          let index = 0;
          const walker = document.createTreeWalker(urlLine, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            for (let i = 0; i < node.textContent!.length; i++, index++) {
              const range = document.createRange();
              range.setStart(node, i);
              range.setEnd(node, i + 1);
              const rect = range.getClientRects()[0];
              if (rect && rect.width > 0) chars.push({ ch: node.textContent![i]!, top: Math.round(rect.top), inUrl: index >= urlStart });
            }
          }
          const url = chars.filter((c) => c.inUrl);
          const urlLines: string[] = [];
          for (const c of url) {
            if (urlLines.length === 0 || c.top !== url[url.indexOf(c) - 1]!.top) urlLines.push('');
            urlLines[urlLines.length - 1] += c.ch;
          }
          return {
            urlLines,
            focused: document.activeElement === btn,
            outline: cs.outlineStyle,
            hits,
            lines: document.querySelectorAll('.code .ln').length,
            blockScroll: pre.scrollWidth - pre.clientWidth,
            codeScroll: block.scrollWidth - block.clientWidth,
            pageScroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
            clippedBy,
          };
        });

        expect(r.lines, 'three commands').toBe(3);
        expect(r.focused).toBe(true);
        expect(r.outline, 'visible focus ring').not.toBe('none');
        expect(r.hits, 'Copy button covers no command').toEqual([]);
        expect(r.blockScroll, 'code block does not scroll sideways').toBeLessThanOrEqual(0);
        expect(r.codeScroll).toBeLessThanOrEqual(0);
        expect(r.pageScroll, 'page does not scroll sideways').toBeLessThanOrEqual(0);
        expect(r.clippedBy, 'focus ring not clipped').toEqual([]);
        expect(r.urlLines.join(''), 'the whole URL is read').toBe('https://github.com/OpenAgenticFramework/OpenAgenticFramework');
        for (const line of r.urlLines.slice(0, -1)) {
          expect(line, `URL lines ${JSON.stringify(r.urlLines)} break only after "/"`).toMatch(/\/$/);
        }
        if (size.width <= 390) expect(r.urlLines.length, 'the URL wraps on phones').toBeGreaterThan(1);
      });
    }
  }
}

test('Copy puts the commands on the clipboard, one per line', async ({ page, context, browserName }) => {
  // Playwright grants clipboard permissions in Chromium only; tests/phone-webkit.spec.ts checks
  // that Copy answers a tap in WebKit.
  test.skip(browserName !== 'chromium', 'clipboard permissions are Chromium-only in Playwright');
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('./#install');
  const btn = page.locator('[data-copy]');
  await btn.click();
  await expect(btn).toHaveText('Copied');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toBe(
    ['git clone https://github.com/OpenAgenticFramework/OpenAgenticFramework', 'cd OpenAgenticFramework', 'docker compose up -d'].join('\n'),
  );
});
