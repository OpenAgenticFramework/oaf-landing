// Smoke test: every built page x light/dark x three motion paths (cinematic, fallback forced
// with ?scenes=off, reduced motion), plus phones, the theme toggle and the chapter scrubber.
import { test, expect, type Page } from '@playwright/test';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const dist = new URL('../dist/', import.meta.url).pathname;
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const pages = walk(dist)
  .filter((f) => f.endsWith('index.html'))
  // Relative to the base URL (playwright.config.ts): './' is the home page under the base path.
  .map((f) => './' + relative(dist, f).replace(/index\.html$/, ''));

// Own JS (head switch, chapter tracking with the enter motion of touch WebKit, theme button, copy
// button): budget 2.75 KB (user decision, 2026-12-26, for the enter motion; 2.5 KB from 2026-12-23,
// the scaffold's was 2 KB). A page with a video loop also carries the loop script
// (script[data-loop-script]), which has a budget of its own.
const JS_BUDGET = 2816;
const LOOP_JS_BUDGET = 1024;
const ORIGIN = `http://127.0.0.1:${process.env.LANDING_PORT ?? 5294}`;
const themes = ['light', 'dark'] as const;
const paths = ['cinematic', 'fallback', 'reduced'] as const;
type Path = (typeof paths)[number];

/** Opens a page with a stored theme and a motion path; records errors and outside requests. */
async function open(page: Page, url: string, theme: string, path: Path) {
  const errors: string[] = [];
  const outside: string[] = [];
  const requested: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    requested.push(r.url());
    if (!r.url().startsWith('data:') && new URL(r.url()).origin !== ORIGIN) outside.push(r.url());
  });
  await page.addInitScript((t) => localStorage.setItem('oaf-theme', t), theme);
  await page.emulateMedia({ colorScheme: theme as 'light' | 'dark', reducedMotion: path === 'reduced' ? 'reduce' : 'no-preference' });
  await page.goto(path === 'fallback' ? `${url}?scenes=off` : url);
  return { errors, outside, requested };
}

/** Scrolls the whole page in steps, so every scene plays and every capture in use loads. */
async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 450) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(30);
  }
  await page.waitForLoadState('networkidle');
}

async function scriptBytes(page: Page, requested: string[]) {
  const inline = await page.evaluate(() =>
    [...document.querySelectorAll('script:not([src]):not([data-loop-script])')].reduce((n, s) => n + new Blob([s.textContent ?? '']).size, 0),
  );
  let external = 0;
  for (const url of requested.filter((u) => /\.m?js(\?|$)/.test(u))) {
    external += (await (await page.request.get(url)).body()).length;
  }
  return inline + external;
}

/** Capture URLs of each theme, read from the page's capture variables. */
async function captureUrls(page: Page) {
  const css = await page.$eval('style[data-stage-media]', (s) => s.textContent ?? '');
  const urls = (block: string) => new Set([...block.matchAll(/url\("([^"]+)"\)/g)].map((m) => new URL(m[1]!, page.url()).href));
  const light = urls(css.slice(0, css.indexOf(":root[data-theme='dark']")));
  const dark = urls(css.slice(css.indexOf(":root[data-theme='dark']"), css.indexOf('@media')));
  return { light, dark };
}

for (const url of pages) {
  for (const theme of themes) {
    for (const path of paths) {
      test(`${url} ${theme} ${path}`, async ({ page }) => {
        await page.setViewportSize({ width: 1440, height: 900 });
        const { errors, outside, requested } = await open(page, url, theme, path);

        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.locator('h1')).toHaveCount(1);
        const cine = await page.evaluate(() => document.documentElement.classList.contains('cine'));
        expect(cine, 'cinematic path only when asked for').toBe(path === 'cinematic');
        // Chapter names only: no "Step N" left anywhere on the page.
        expect(await page.locator('body').innerText()).not.toMatch(/\bStep \d/);

        await scrollThrough(page);

        // The other theme's captures are never downloaded.
        const urls = await captureUrls(page);
        const mine = theme === 'light' ? urls.light : urls.dark;
        const other = [...(theme === 'light' ? urls.dark : urls.light)].filter((u) => !mine.has(u));
        expect(other.length).toBeGreaterThan(0);
        expect(requested.filter((r) => other.includes(r)), `no ${theme === 'light' ? 'dark' : 'light'} capture requested`).toEqual([]);
        expect(requested.filter((r) => mine.has(r)).length, 'captures of this theme load').toBeGreaterThan(0);

        expect(await scriptBytes(page, requested), 'JS budget').toBeLessThan(JS_BUDGET);
        const loopJs = await page.evaluate(() => new Blob([document.querySelector('script[data-loop-script]')?.textContent ?? '']).size);
        expect(loopJs, 'video loop script budget').toBeLessThan(LOOP_JS_BUDGET);
        expect(outside, 'no requests to other origins').toEqual([]);
        const noSideways = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
        expect(noSideways, 'no sideways scroll').toBe(true);

        await checkScenes(page, path);
        expect(errors, 'no console errors').toEqual([]);
      });
    }
  }
}

async function checkScenes(page: Page, path: Path) {
  const style = (sel: string, prop: string) => page.$eval(sel, (el, p) => getComputedStyle(el).getPropertyValue(p), prop);
  const ids = await page.$$eval('.scene', (els) => els.map((e) => e.id));
  expect(ids.length).toBeGreaterThan(5);

  // Every caption is readable once its scene reaches the top of the screen.
  for (const id of ids) {
    await page.evaluate((i) => {
      const el = document.getElementById(i)!;
      window.scrollTo({ top: el.offsetTop, behavior: 'instant' });
    }, id);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const opacity = Number(await style(`#${id} .cap`, 'opacity'));
    expect(opacity, `#${id} caption visible`).toBeGreaterThan(0.95);
    await expect(page.locator(`#${id} .cap :is(h1, h2)`)).toBeVisible();
  }

  // Diagrams and flow overlays always show the data-flow direction. In the cinematic path the
  // stage draws them and the hidden stills keep still; elsewhere the stills draw them.
  const shown = path === 'cinematic' ? '.stage' : '.still';
  const dashes = await style(`${shown} .ov-flow`, 'animation-name');
  const edge = await style('.dg-line', 'animation-name');
  expect(await page.locator(`${shown} .ov-head[marker-end]`).count(), 'flow edges keep arrowheads').toBeGreaterThan(0);
  if (path === 'reduced') {
    expect(dashes).toBe('none');
    expect(edge).toBe('none');
    expect(await style('.dg-chev-ink', 'display'), 'mid-edge chevrons in reduced motion').not.toBe('none');
  } else if (path === 'fallback') {
    expect(dashes).toBe('ov-dash');
    expect(edge).toBe('dg-flow');
  } else {
    expect(dashes).toBe('ov-dash');
    expect(edge, 'hidden stills keep still').toBe('none');
    const stageEdge = await page.$eval('.stage .eg u', (el) => getComputedStyle(el, '::before').animationName);
    expect(stageEdge, 'stage diagram dashes run').toMatch(/^sd-f[rud]$/);
  }

  if (path === 'cinematic') {
    expect(await style('.stage', 'position')).toBe('fixed');
    expect(await style('.cap', 'position')).toBe('sticky');
    const first = ids[1]!;
    const height = await page.$eval(`#${first}`, (el) => el.getBoundingClientRect().height);
    expect(height, 'a scene is longer than the screen').toBeGreaterThan(900);
    // Halfway through a camera scene, the capture is no longer at rest.
    const shot = '.shot.sh-describe-0';
    expect(await style(shot, 'animation-name')).toMatch(/^k-sh-/);
    const moved = await page.evaluate(() => {
      const el = document.getElementById('describe')!;
      window.scrollTo({ top: el.offsetTop + 0.5 * innerHeight, behavior: 'instant' });
      return new Promise<string>((r) =>
        requestAnimationFrame(() => requestAnimationFrame(() => r(getComputedStyle(document.querySelector('.sh-describe-0')!).transform))),
      );
    });
    expect(moved).not.toBe('none');
    expect(moved).not.toBe('matrix(1, 0, 0, 1, 0, 0)');
  } else {
    // No stage, no pinning, no camera: every scene is a still frame with its caption plate.
    expect(await style('.stage', 'display')).toBe('none');
    expect(await style('.cap', 'position')).not.toBe('sticky');
    expect(await style('.cap', 'transform')).toBe('none');
    const stills = await page.$$eval('.still .sview, .still .dg-root', (els) =>
      els.filter((e) => e.getBoundingClientRect().width > 100 && getComputedStyle(e).visibility !== 'hidden').length,
    );
    expect(stills, 'stills are shown').toBeGreaterThan(6);
    const rings = await page.$$eval('.sring', (els) => els.filter((e) => getComputedStyle(e).display !== 'none').length);
    expect(rings, 'static focus highlights').toBeGreaterThan(0);
  }
}

test('phone: current chapter, chapters menu, no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const theme of themes) {
    for (const path of paths) {
      const { errors, outside } = await open(page, './', theme, path);
      await scrollThrough(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      await expect(page.locator('.scrub ol')).toBeHidden();
      // The middle of the scene on the middle of the screen (phone stills are shorter than the screen).
      await page.evaluate(() => {
        const el = document.getElementById('workflow')!;
        window.scrollTo({ top: el.offsetTop + el.offsetHeight / 2 - innerHeight / 2, behavior: 'instant' });
      });
      await expect(page.locator('[data-chapnow]')).toHaveText('Workflow');
      await page.locator('.chapmenu summary').click();
      await expect(page.locator('.chapmenu a[href="#local"]')).toBeVisible();
      await page.locator('.chapmenu a[href="#local"]').click();
      await expect(page.locator('.chapmenu')).not.toHaveAttribute('open', '');
      expect(errors).toEqual([]);
      expect(outside).toEqual([]);
    }
  }
});

test('theme button: starts in the system theme, switches light and dark, remembers the choice', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const html = page.locator('html');
  const button = page.locator('.bar-actions > [data-theme-toggle]');
  const menuButton = page.locator('.chapmenu [data-theme-toggle]');
  // System light: no stored choice, the button offers the dark theme.
  await expect(html).not.toHaveAttribute('data-theme', /.+/);
  await expect(button).toHaveText('Dark theme');
  await button.click();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(button).toHaveText('Light theme');
  await expect(menuButton).toHaveText('Light theme');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', 'dark');
  await expect(button).toHaveText('Light theme');
  await button.click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(button).toHaveText('Dark theme');
});

test('theme button: a system dark preference starts dark and offers the light theme', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /.+/);
  await expect(page.locator('.bar-actions > [data-theme-toggle]')).toHaveText('Light theme');
  // The page is in dark colours: the same background as an explicit dark choice, not the light one.
  const bg = await page.evaluate(() => {
    const d = document.documentElement;
    const read = () => getComputedStyle(document.body).backgroundColor;
    const system = read();
    d.dataset.theme = 'dark';
    const dark = read();
    d.dataset.theme = 'light';
    const light = read();
    delete d.dataset.theme;
    return { system, dark, light };
  });
  expect(bg.system).toBe(bg.dark);
  expect(bg.system).not.toBe(bg.light);
});

test('chapter scrubber marks the chapter on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  const names = await page.$$eval('.scrub a', (as) => as.map((a) => a.textContent?.trim()));
  expect(names).toEqual(['Start', 'Why run it', 'Describe', 'Agent', 'Workflow', 'Change', 'Local models', 'Runs', 'Yours', 'Install']);
  await page.evaluate(() => {
    const el = document.getElementById('workflow')!;
    window.scrollTo({ top: el.offsetTop + 0.3 * innerHeight, behavior: 'instant' });
  });
  await expect(page.locator('.scrub a[href="#workflow"]')).toHaveAttribute('aria-current', 'location');
});

test('404 page renders without errors', async ({ page }) => {
  const { errors, outside } = await open(page, './404.html', 'light', 'cinematic');
  await expect(page.locator('h1')).toHaveCount(1);
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
});
