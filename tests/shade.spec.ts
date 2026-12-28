// The section shade (src/apple/Page.astro, apple.css): one band behind the chapter that holds the
// middle of the screen, on a phone (390 x 844) and a desktop (1440 x 900). One layer only, so one
// chapter shaded at a time; it follows the scroll from chapter to chapter with its edges on the
// chapter's edges; none on the hero; the bar paints over it; it travels with a transform
// transition and jumps with reduced motion; a chapter that changes size (late web fonts on a deep
// link, a chapter growing) puts it back on the current chapter at once; no shade in print or
// without JavaScript.
// Headless WebKit runs transitions and observers only when a frame is asked for, so waits ask for
// frames (pump).
import { test, expect, type Page } from '@playwright/test';
import { CHAPTERS } from './layout-helpers';

const screens = [
  { name: 'phone', viewport: { width: 390, height: 844 } },
  { name: 'desktop', viewport: { width: 1440, height: 900 } },
] as const;

/** Waits ms while asking for frames. */
const pump = (page: Page, ms: number) =>
  page.evaluate(
    (t) =>
      new Promise<void>((done) => {
        const t0 = performance.now();
        const f = () => (performance.now() - t0 > t ? done() : requestAnimationFrame(f));
        requestAnimationFrame(f);
      }),
    ms,
  );

/** Scrolls at once so the top of a chapter sits at 30% of the screen (it then holds the middle line). */
const bring = (page: Page, id: string) =>
  page.evaluate((i) => {
    document.documentElement.style.scrollBehavior = 'auto';
    scrollTo(0, document.getElementById(i)!.getBoundingClientRect().top + scrollY - innerHeight * 0.3);
  }, id);

/** The shade layers, the marked chapter and both boxes. */
const state = (page: Page) =>
  page.evaluate(() => {
    const all = document.querySelectorAll<HTMLElement>('.shade');
    const s = all[0];
    const cur = document.querySelector<HTMLElement>('.chapnav a[aria-current]')?.dataset.chap ?? null;
    const r = s.getBoundingClientRect();
    const c = cur ? document.getElementById(cur)!.getBoundingClientRect() : null;
    const cs = getComputedStyle(s);
    return {
      layers: all.length,
      cur,
      opacity: cs.opacity,
      display: cs.display,
      transition: cs.transitionDuration,
      top: Math.round(r.top),
      bottom: Math.round(r.bottom),
      left: Math.round(r.left),
      right: Math.round(r.right),
      chTop: c && Math.round(c.top),
      chBottom: c && Math.round(c.bottom),
      width: document.documentElement.clientWidth,
    };
  });

/** True when the shade is shown on chapter id, edge to edge, its edges within 1 px of the chapter's. */
const onChapter = (g: Awaited<ReturnType<typeof state>>, id: string) =>
  g.layers === 1 &&
  g.cur === id &&
  g.opacity === '1' &&
  Math.abs(g.top - (g.chTop ?? NaN)) <= 1 &&
  Math.abs(g.bottom - (g.chBottom ?? NaN)) <= 1 &&
  g.left === 0 &&
  g.right === g.width;

for (const s of screens) {
  test.describe(`${s.name}`, () => {
    test.use({ viewport: s.viewport });

    test('one layer; none on the hero, also while the page loads', async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __most: number };
        w.__most = 0;
        const f = () => {
          const e = document.querySelector('.shade');
          if (e && getComputedStyle(e).display !== 'none') w.__most = Math.max(w.__most, +getComputedStyle(e).opacity * e.getBoundingClientRect().height);
          if (performance.now() < 2000) requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
      await page.goto('./?theme=light');
      await pump(page, 2100);
      expect(await page.evaluate(() => (window as unknown as { __most: number }).__most), 'largest shown shade (opacity x height) on the hero').toBeLessThan(1);
      const g = await state(page);
      expect(g.layers).toBe(1);
      expect(g.opacity).toBe('0');
    });

    test('follows the scroll: one chapter shaded at a time, the current one, edge to edge', async ({ page }) => {
      await page.goto('./?theme=light');
      await pump(page, 300);
      for (const id of CHAPTERS.slice(1)) {
        await bring(page, id);
        await expect.poll(async () => (await pump(page, 100), onChapter(await state(page), id)), { message: `${id} shaded`, timeout: 4000 }).toBe(true);
      }
      // Back to the hero: the shade goes.
      await page.evaluate(() => scrollTo(0, 0));
      await expect.poll(async () => (await pump(page, 100), (await state(page)).opacity), { message: 'none on the hero again' }).toBe('0');
    });

    test('travels with a transform transition; the bar paints over it', async ({ page }) => {
      await page.goto('./?theme=dark');
      await bring(page, 'describe');
      await expect.poll(async () => (await pump(page, 100), onChapter(await state(page), 'describe'))).toBe(true);
      await pump(page, 700);
      const moving = await page.evaluate(async () => {
        const e = document.querySelector('.shade')!;
        const ch = document.getElementById('shape')!;
        scrollTo(0, ch.getBoundingClientRect().top + scrollY - innerHeight * 0.3);
        // Ask for frames until the transition starts (the observer reports on a frame).
        for (let k = 0; k < 30 && !e.getAnimations().length; k++) await new Promise(requestAnimationFrame);
        return e.getAnimations().map((a) => (a as CSSTransition).transitionProperty);
      });
      expect(moving, 'running transitions').toContain('transform');
      expect(moving.filter((p) => p !== 'transform' && p !== 'opacity'), 'only transform (and the hero fade)').toEqual([]);
      await expect.poll(async () => (await pump(page, 100), onChapter(await state(page), 'shape'))).toBe(true);
      // The shaded chapter runs under the bar: the bar is what paints there. elementFromPoint skips
      // layers with pointer-events none, so the shade takes hits for this check; otherwise it could
      // never be found above the bar.
      await page.evaluate(() => scrollTo(0, document.getElementById('shape')!.getBoundingClientRect().top + scrollY + 40));
      await pump(page, 700);
      expect(
        await page.evaluate(() => {
          const sh = document.querySelector<HTMLElement>('.shade')!;
          const bar = document.querySelector('.bar')!.getBoundingClientRect();
          const under = sh.getBoundingClientRect();
          sh.style.pointerEvents = 'auto';
          const hit = document.elementFromPoint(innerWidth / 2, bar.bottom - 4);
          sh.style.pointerEvents = '';
          return { underBar: under.top < bar.bottom - 4 && under.bottom > bar.bottom, bar: !!hit?.closest('.bar') };
        }),
        'the shade runs under the bar and the bar takes the point',
      ).toEqual({ underBar: true, bar: true });
    });

    test('a chapter that changes size: the band goes back on the current chapter at once', async ({ page }) => {
      await page.goto('./?theme=light');
      await pump(page, 300);
      await bring(page, 'workflow');
      await expect.poll(async () => (await pump(page, 100), onChapter(await state(page), 'workflow'))).toBe(true);
      await pump(page, 700);
      // A chapter above grows (the current one moves down), then the current one grows.
      for (const id of ['describe', 'workflow']) {
        const ran = await page.evaluate(async (i) => {
          document.documentElement.style.overflowAnchor = 'none';
          document.getElementById(i)!.style.paddingBottom = '120px';
          for (let k = 0; k < 3; k++) await new Promise(requestAnimationFrame);
          return document.querySelector('.shade')!.getAnimations().length;
        }, id);
        expect(ran, `${id} grew: no travel, a jump`).toBe(0);
        await bring(page, 'workflow');
        await pump(page, 100);
        expect(onChapter(await state(page), 'workflow'), `${id} grew: band on workflow`).toBe(true);
      }
    });

    // Late web fonts (a slow first visit) change the chapters' heights after the band was placed.
    for (const id of ['own', 'workflow'])
      test(`deep link #${id} with fonts 2 s late: the band ends on the current chapter`, async ({ page }) => {
        await page.route(/\.woff2$/, async (r) => (await new Promise((t) => setTimeout(t, 2000)), r.continue()));
        await page.goto(`./?theme=light#${id}`);
        await page.evaluate(() => document.fonts.ready);
        await pump(page, 800);
        const g = await state(page);
        expect(g.cur, 'a chapter is current').not.toBeNull();
        expect(onChapter(g, g.cur!), `band on ${g.cur}: ${g.top}..${g.bottom} vs ${g.chTop}..${g.chBottom}`).toBe(true);
      });

    for (const how of ['query', 'system'] as const) {
      test(`reduced motion (${how}): the shade jumps to the chapter and stays shown`, async ({ page }) => {
        if (how === 'system') await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(how === 'query' ? './?motion=reduce' : './');
        await pump(page, 300);
        for (const id of ['why', 'workflow', 'own']) {
          await bring(page, id);
          await expect.poll(async () => (await pump(page, 50), (await state(page)).cur)).toBe(id);
          const g = await state(page);
          expect(g.transition.split(',').every((t) => parseFloat(t) === 0), `${id}: no transition (${g.transition})`).toBe(true);
          expect(onChapter(g, id), `${id}: shaded at once`).toBe(true);
          expect(await page.evaluate(() => document.querySelector('.shade')!.getAnimations().length), `${id}: nothing running`).toBe(0);
        }
      });
    }

    test('print: no shade', async ({ page }) => {
      await page.goto('./?theme=light');
      await bring(page, 'why');
      await expect.poll(async () => (await pump(page, 100), (await state(page)).cur)).toBe('why');
      await page.emulateMedia({ media: 'print' });
      await expect(page.locator('.shade')).toBeHidden();
    });

    test('no JavaScript: no shade', async ({ browser }) => {
      const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: s.viewport });
      const page = await ctx.newPage();
      await page.goto('./');
      for (const id of ['top', 'describe', 'install']) {
        await page.locator(`#${id}`).scrollIntoViewIfNeeded();
        await expect(page.locator('.shade'), id).toBeHidden();
      }
      await ctx.close();
    });
  });
}
