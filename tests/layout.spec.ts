// The page layout (src/apple/) on a phone (390 x 844) and a desktop (1440 x 900), light and dark:
// nothing scrolls sideways, nothing is cut or overlaps in any chapter, the hero card is there at
// first paint with no animation, diagrams run top to bottom on phones and left to right on desktops
// with edges that move in the data-flow direction, reduced motion and no JavaScript show
// everything, the theme switch (menu on phones, icon on desktops), touch targets, own JS budget,
// picture files per theme and screen, chapter links (also after the phone turns), and the 404 page.
// Projects chromium and webkit-desktop (a desktop browser at a phone width: no touch; the iPhone
// itself is tests/phone-webkit.spec.ts).
import { test, expect, type Page } from '@playwright/test';
import { CHAPTERS, chapterProblems, goTo, scrollThrough, shift } from './layout-helpers';

// Own JS (head script, theme, chapter state, copy, menu): budget 2.75 KB (user decision,
// 2026-12-26).
const JS_BUDGET = 2816;
const ORIGIN = `http://127.0.0.1:${process.env.LANDING_PORT ?? 5294}`;
const DIAGRAMS = ['why', 'workflow', 'own'];
const PICTURES = ['top', 'describe', 'shape', 'change', 'local', 'trace'];
const themes = ['light', 'dark'] as const;
const screens = [
  { name: 'phone', viewport: { width: 390, height: 844 } },
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
] as const;

/** Opens the page in a theme; records errors, other-origin requests and every request. */
async function open(page: Page, theme: string, query = '') {
  const errors: string[] = [];
  const outside: string[] = [];
  const requested: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    requested.push(r.url());
    if (!r.url().startsWith('data:') && new URL(r.url()).origin !== ORIGIN) outside.push(r.url());
  });
  await page.emulateMedia({ colorScheme: theme as 'light' | 'dark' });
  await page.goto(`./?theme=${theme}${query}`);
  await page.evaluate(() => document.fonts.ready);
  return { errors, outside, requested };
}

for (const s of screens) {
  for (const theme of themes) {
    test.describe(`${s.name} ${theme}`, () => {
      test.use({ viewport: s.viewport });

      test('no sideways scroll; nothing cut or overlapping in any chapter; no errors', async ({ page }) => {
        const { errors, outside } = await open(page, theme, '&motion=reduce');
        for (const id of CHAPTERS) {
          await goTo(page, id);
          expect(await page.evaluate(() => document.documentElement.scrollWidth), `${id}: scrollWidth`).toBe(s.viewport.width);
          expect(await chapterProblems(page, id), id).toEqual([]);
        }
        expect(errors, 'console errors').toEqual([]);
        expect(outside, 'requests to other origins').toEqual([]);
      });

      test('pictures: only this theme, phone windows at the screen density, desktop files only for desktop windows', async ({ page }) => {
        const { requested } = await open(page, theme);
        await scrollThrough(page);
        const other = theme === 'light' ? 'dark' : 'light';
        const crops = requested.filter((u) => u.includes('/media/crop/'));
        const wide = requested.filter((u) => /\/_astro\/.*\.webp/.test(u));
        expect(crops.filter((u) => u.includes(`-${other}-`)), 'other theme phone windows').toEqual([]);
        expect(wide.filter((u) => u.includes(`.${other}.`)), 'other theme desktop files').toEqual([]);
        if (s.name === 'phone') {
          expect(new Set(crops.map((u) => u.split('/').pop()!.split('-')[0])), 'a phone window per picture chapter').toEqual(new Set(PICTURES));
          expect(wide, 'no desktop file on a phone').toEqual([]);
        } else {
          // Desktop windows for Describe and Agent; phone windows for Start, Change, Local, Runs.
          expect(new Set(crops.map((u) => u.split('/').pop()!.split('-')[0]))).toEqual(new Set(['top', 'change', 'local', 'trace']));
          expect(new Set(wide.map((u) => u.split('/').pop()!.split('.')[0]))).toEqual(new Set(['assistant-describe', 'agent-model-tools']));
        }
        for (const u of crops) expect((await page.request.get(u)).headers()['content-type'], u).toBe('image/webp');
      });

      test('hero card and its picture are there at first paint, with no animation', async ({ page }) => {
        await page.addInitScript(() => {
          const seen: Record<string, unknown>[] = [];
          (window as unknown as { __hero: typeof seen }).__hero = seen;
          const look = (when: string) => {
            const t = document.querySelector<HTMLElement>('#top .ch-text');
            if (!t) return;
            const cs = getComputedStyle(t);
            // The card and its picture: neither is an entrance block, neither animates.
            const vis = document.querySelector('#top .ch-vis');
            seen.push({
              when,
              opacity: cs.opacity,
              transform: cs.transform,
              animations: t.getAnimations({ subtree: true }).length + (vis?.getAnimations({ subtree: true }).length ?? 0),
              rv: t.classList.contains('rv') || Boolean(vis?.classList.contains('rv')),
              picture: vis ? getComputedStyle(vis).opacity : 'none',
            });
          };
          document.addEventListener('DOMContentLoaded', () => look('dcl'));
          requestAnimationFrame(() => look('first frame'));
        });
        await page.emulateMedia({ colorScheme: theme, reducedMotion: 'no-preference' });
        await page.goto(`./?theme=${theme}`);
        await page.waitForLoadState('load');
        const seen = await page.evaluate(() => (window as unknown as { __hero: Record<string, unknown>[] }).__hero);
        expect(seen.length, 'hero observed').toBeGreaterThan(0);
        for (const v of seen) expect(v, String(v.when)).toMatchObject({ opacity: '1', transform: 'none', animations: 0, rv: false, picture: '1' });
        const box = await page.locator('#top h1').boundingBox();
        expect(box!.y + box!.height, 'hero heading on the first screen').toBeLessThanOrEqual(s.viewport.height);
      });

      test(`diagrams run ${s.name === 'phone' ? 'top to bottom' : 'left to right'}; edges move in the data-flow direction`, async ({ page }) => {
        await open(page, theme);
        for (const id of DIAGRAMS) {
          await goTo(page, id);
          await expect(page.locator(`#${id}`)).toHaveClass(/\bon\b/);
          await page.waitForTimeout(1200);
          const r = await page.evaluate((i) => {
            const chain = document.querySelector(`#${i} .dg > .chain`)!;
            const edges = [...document.querySelectorAll<HTMLElement>(`#${i} .edge`)].map((e) => {
              const a = e.previousElementSibling!.getBoundingClientRect();
              const b = e.nextElementSibling!.getBoundingClientRect();
              const anim = e.querySelector('.dash')!.getAnimations()[0] as CSSAnimation | undefined;
              const frames = anim?.effect && 'getKeyframes' in anim.effect ? (anim.effect as KeyframeEffect).getKeyframes() : [];
              const head = getComputedStyle(e, '::after');
              return {
                flow: anim?.animationName ?? 'none',
                running: anim?.playState === 'running',
                from: String(frames[0]?.transform ?? ''),
                to: String(frames.at(-1)?.transform ?? ''),
                down: b.top >= a.bottom - 2,
                right: b.left >= a.right - 2,
                headDown: head.borderTopStyle === 'solid' && parseFloat(head.borderTopWidth) >= 8,
                headRight: head.borderLeftStyle === 'solid' && parseFloat(head.borderLeftWidth) >= 8,
              };
            });
            return { chain: getComputedStyle(chain).flexDirection, edges };
          }, id);
          expect(r.chain, `${id}: main chain`).toBe(s.name === 'phone' ? 'column' : 'row');
          expect(r.edges.length, `${id}: edges`).toBeGreaterThan(0);
          r.edges.forEach((e, k) => {
            const tag = `${id} edge ${k}`;
            expect(e.running, `${tag} animates while on screen`).toBe(true);
            if (e.flow === 'flow-y') {
              expect(e.down, `${tag}: target below source`).toBe(true);
              expect(e.headDown, `${tag}: arrowhead points down`).toBe(true);
              expect(shift(e.from, e.to), `${tag}: dashes move down`).toEqual(['Y', 12]);
            } else {
              expect(e.flow, tag).toBe('flow-x');
              expect(e.right, `${tag}: target right of source`).toBe(true);
              expect(e.headRight, `${tag}: arrowhead points right`).toBe(true);
              expect(shift(e.from, e.to), `${tag}: dashes move right`).toEqual(['X', 12]);
            }
          });
        }
      });

      test('workflow diagram: node names and sub-labels', async ({ page }) => {
        await open(page, theme, '&motion=reduce');
        await expect(page.locator('#workflow .node .n-sub')).toHaveText(['trigger', 'agent', 'approved or rejected', 'tool']);
      });

      for (const how of ['?motion=reduce', 'system setting'] as const) {
        test(`reduced motion (${how}): no animation, everything shown, arrowheads drawn`, async ({ page }) => {
          await page.emulateMedia({ colorScheme: theme, reducedMotion: how === 'system setting' ? 'reduce' : 'no-preference' });
          await page.goto(`./?theme=${theme}${how === 'system setting' ? '' : '&motion=reduce'}`);
          await scrollThrough(page);
          const r = await page.evaluate(() => ({
            rm: document.documentElement.classList.contains('rm'),
            running: document.getAnimations().filter((a) => a.playState === 'running').length,
            hidden: [...document.querySelectorAll('.ch-text, .ch-vis, .seq')].filter((e) => Number(getComputedStyle(e).opacity) < 1).length,
            heads: [...document.querySelectorAll('.edge')].every((e) => {
              const h = getComputedStyle(e, '::after');
              return Math.max(parseFloat(h.borderTopWidth), parseFloat(h.borderLeftWidth)) >= 8;
            }),
            dashes: [...document.querySelectorAll('.dash')].every((d) => d.getBoundingClientRect().width > 0 && d.getBoundingClientRect().height > 0),
          }));
          expect(r).toEqual({ rm: true, running: 0, hidden: 0, heads: true, dashes: true });
        });
      }

      test('theme switch: the other theme, remembered, pictures follow', async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.goto('./?motion=reduce');
        const other = theme === 'light' ? 'dark' : 'light';
        const headerBtn = page.locator('.bar .theme-btn');
        const menuBtn = page.locator('.sheet-theme');
        if (s.name === 'phone') {
          await expect(headerBtn).toBeHidden();
          await page.locator('.menu summary').click();
          await expect(menuBtn).toBeVisible();
          await menuBtn.click();
          await expect(page.locator('.menu')).toHaveAttribute('open', '');
        } else {
          await expect(page.locator('.menu')).toBeHidden();
          await expect(headerBtn).toBeVisible();
          await expect(headerBtn).toHaveAttribute('aria-label', other === 'dark' ? /dark/i : /light/i);
          await headerBtn.click();
        }
        await expect(page.locator('html')).toHaveAttribute('data-theme', other);
        expect(await page.evaluate(() => localStorage.getItem('oaf-theme'))).toBe(other);
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('data-theme', other);
        await goTo(page, 'describe');
        await expect(page.locator(`#describe .${s.name === 'phone' ? 'crop-n' : 'crop-w'} img.th-${other[0]}`)).toBeVisible();
        await expect(page.locator(`#describe .${s.name === 'phone' ? 'crop-n' : 'crop-w'} img.th-${theme[0]}`)).toBeHidden();
      });

      test('targets are 44 px or more, except the link inside a sentence', async ({ page }) => {
        await open(page, theme, '&motion=reduce');
        if (s.name === 'phone') await page.locator('.menu summary').click();
        const small = await page.evaluate(() =>
          [...document.querySelectorAll('a, button, summary')]
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.skip') && !e.closest('.fine');
            })
            .map((e) => ({ t: (e.textContent ?? e.getAttribute('aria-label') ?? '').trim().slice(0, 30), r: e.getBoundingClientRect() }))
            .filter(({ r }) => r.width < 44 || r.height < 44)
            .map(({ t, r }) => `${t} ${r.width | 0}x${r.height | 0}`),
        );
        expect(small).toEqual([]);
        // The one exception: the inline link in the Local models note.
        await expect(page.locator('#local .fine a')).toHaveCount(1);
      });

      test('chapter links land each chapter with its heading under the bar and mark it', async ({ page }) => {
        await open(page, theme, '&motion=reduce');
        for (const id of CHAPTERS) {
          if (s.name === 'phone') {
            await page.locator('.menu summary').click();
            await page.locator(`.sheet a[data-chap="${id}"]`).click();
            await expect(page.locator('.menu')).not.toHaveAttribute('open', '');
          } else {
            await page.locator(`.chapnav a[data-chap="${id}"]`).click();
          }
          await expect(page).toHaveURL(new RegExp(`#${id}$`));
          await expect
            .poll(() =>
              page.evaluate((i) => {
                const bar = document.querySelector('.bar')!.getBoundingClientRect().bottom;
                const h = document.querySelector(`#${i} :is(h1, h2)`)!.getBoundingClientRect();
                return h.top >= bar && h.bottom <= innerHeight;
              }, id),
            )
            .toBe(true);
          const nav = s.name === 'phone' ? '.sheet' : '.chapnav';
          // The last chapters may not reach the middle line on a tall screen; Install is the end.
          if (id !== 'install') await expect(page.locator(`${nav} a[data-chap="${id}"]`)).toHaveAttribute('aria-current', 'location');
        }
      });

      test('no JavaScript: every chapter and picture shows', async ({ browser }) => {
        const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: s.viewport, colorScheme: theme });
        const page = await ctx.newPage();
        await page.goto('./');
        await scrollThrough(page);
        const r = await page.evaluate(() => ({
          chapters: document.querySelectorAll('.ch').length,
          hidden: [...document.querySelectorAll('.ch-text, .ch-vis, .seq, .crop')].filter((e) => getComputedStyle(e).opacity !== '1').length,
          pictures: [...document.querySelectorAll('.crop img')].filter((i) => getComputedStyle(i).display !== 'none').every((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0),
        }));
        expect(r).toEqual({ chapters: CHAPTERS.length, hidden: 0, pictures: true });
        await ctx.close();
      });
    });
  }

  test(`${s.name}: own JS within ${JS_BUDGET} B`, async ({ page }) => {
    await page.setViewportSize(s.viewport);
    const { requested } = await open(page, 'light');
    const inline = await page.evaluate(() => [...document.querySelectorAll('script:not([src])')].reduce((n, e) => n + new Blob([e.textContent ?? '']).size, 0));
    let external = 0;
    for (const url of requested.filter((u) => /\.m?js(\?|$)/.test(u) && u.startsWith(ORIGIN))) external += (await (await page.request.get(url)).body()).length;
    expect(inline + external).toBeLessThanOrEqual(JS_BUDGET);
  });
}

// The large file holds the window at the capture's own pixels (3 per CSS px of the app), the small
// one at 2. The browser takes the smallest file with enough pixels for the frame and density.
test('phone windows: enough pixels for the density, and DPR 2 phones save bytes', async ({ browser }) => {
  for (const dpr of [3, 2]) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr, colorScheme: 'light' });
    const page = await ctx.newPage();
    await page.goto('./?theme=light&motion=reduce');
    const picked: string[] = [];
    for (const id of PICTURES) {
      await goTo(page, id);
      const img = page.locator(`#${id} .crop-n img.th-l`);
      await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.complete && i.currentSrc !== ''), { message: `${id} loaded` }).toBe(true);
      const r = await img.evaluate(async (i: HTMLImageElement) => {
        const file = new Image();
        file.src = i.currentSrc;
        await file.decode();
        return { src: i.currentSrc, perCss: file.naturalWidth / i.getBoundingClientRect().width };
      });
      expect(r.perCss, `${id} at DPR ${dpr}: file px per CSS px`).toBeGreaterThanOrEqual(dpr === 3 ? 2.5 : 1.8);
      picked.push(r.src);
    }
    if (dpr === 3) expect(picked.every((u) => u.includes('-large-')), 'DPR 3 takes the large files').toBe(true);
    else expect(picked.filter((u) => u.includes('-small-')).length, 'DPR 2 takes small files where they suffice').toBeGreaterThanOrEqual(4);
    await ctx.close();
  }
});

test('menu on a phone width: Escape and a tap outside close it', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?motion=reduce');
  const menu = page.locator('.menu');
  await page.locator('.menu summary').click();
  await expect(menu).toHaveAttribute('open', '');
  await page.keyboard.press('Escape');
  await expect(menu).not.toHaveAttribute('open', '');
  await expect(page.locator('.menu summary')).toBeFocused();
  await page.locator('.menu summary').click();
  await page.mouse.click(8, 400);
  await expect(menu).not.toHaveAttribute('open', '');
});

test('after turning the phone, the current chapter keeps following the scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./?motion=reduce');
  await goTo(page, 'why');
  await expect(page.locator('.sheet a[data-chap="why"]')).toHaveAttribute('aria-current', 'location');
  await page.setViewportSize({ width: 844, height: 390 });
  for (const id of ['describe', 'shape', 'workflow', 'change', 'local', 'trace']) {
    await goTo(page, id);
    await expect(page.locator(`.sheet a[data-chap="${id}"]`), `${id} marked at 844 x 390`).toHaveAttribute('aria-current', 'location');
  }
});

test('404 page: the page shell, a way home, no errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./404.html');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('.bar .brand')).toBeVisible();
  const back = page.locator('.nf a');
  await expect(back).toBeVisible();
  await back.click();
  await expect(page.locator('#top h1')).toBeVisible();
  expect(errors).toEqual([]);
});
