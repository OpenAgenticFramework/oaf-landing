// Which path a visitor gets (head script in src/layouts/Base.astro). Runs in chromium and
// webkit-desktop. Touch WebKit (iPhone, iPad: WebKit with touch input) gets the static path, the
// same as ?scenes=off; every other browser with scroll-driven animations keeps the cinematic path,
// touch Chromium (Android) included. Reduced motion and ?scenes=off keep their own behaviour.
import { test, expect, type Browser } from '@playwright/test';

/** Classes on <html> for a context with these options and this query. */
async function htmlClasses(browser: Browser, options: Parameters<Browser['newContext']>[0], query = '') {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  await page.goto(`./${query}`);
  const r = await page.evaluate(() => ({
    cine: document.documentElement.classList.contains('cine'),
    rm: document.documentElement.classList.contains('rm'),
    // Enter motion of plates and stills: touch WebKit's static path only.
    mo: document.documentElement.classList.contains('mo'),
    stage: getComputedStyle(document.querySelector('.stage')!).display !== 'none',
  }));
  await context.close();
  return r;
}

test('a mouse and no touch: the cinematic path', async ({ browser }) => {
  expect(await htmlClasses(browser, { viewport: { width: 1280, height: 800 } })).toEqual({ cine: true, rm: false, mo: false, stage: true });
});

test('touch: static path in WebKit, cinematic path elsewhere', async ({ browser, browserName }) => {
  const touch = { viewport: { width: 1024, height: 768 }, hasTouch: true };
  const want = browserName === 'webkit' ? { cine: false, rm: false, mo: true, stage: false } : { cine: true, rm: false, mo: false, stage: true };
  expect(await htmlClasses(browser, touch)).toEqual(want);
});

test('?scenes=off and reduced motion keep their paths, with touch or without', async ({ browser }) => {
  for (const hasTouch of [false, true]) {
    const viewport = { width: 1024, height: 768 };
    expect(await htmlClasses(browser, { viewport, hasTouch }, '?scenes=off')).toEqual({ cine: false, rm: false, mo: false, stage: false });
    expect(await htmlClasses(browser, { viewport, hasTouch, reducedMotion: 'reduce' })).toEqual({ cine: false, rm: true, mo: false, stage: false });
  }
});
