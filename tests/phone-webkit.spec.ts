// The phone in WebKit (project "webkit": Playwright's iPhone 12, touch, DPR 3, mobile Safari user
// agent). Playwright's WebKit is not iOS Safari: it has no touch scrolling, no collapsing toolbar
// and no GPU, so these tests check what it can tell: the page loads clean, nothing scrolls
// sideways, the Chapters menu reaches every scene with its plate readable, Back and Forward,
// Copy and the theme button work with taps. Touch WebKit gets the static path (tests/path.spec.ts).
import { test, expect, devices, type Page } from '@playwright/test';

/** Id of the scene that holds the middle of the screen (the line the chapter tracking uses). */
const sceneInView = (page: Page) =>
  page.evaluate(() => {
    const mid = innerHeight / 2;
    const s = [...document.querySelectorAll('.scene')].find((e) => {
      const r = e.getBoundingClientRect();
      return r.top <= mid && r.bottom > mid;
    });
    return s?.id ?? null;
  });

/** True once scrollY holds still across two animation frames. */
const scrollStill = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<boolean>((res) => {
        const y = scrollY;
        requestAnimationFrame(() => requestAnimationFrame(() => res(scrollY === y)));
      }),
  );

/** The scene holds the middle line at rest, its name shows in the header and its plate heading
    is at full opacity, on screen and never under the header. In the static path the plate comes
    first and the still follows it, so the still never sits under the header either. */
async function expectScene(page: Page, id: string) {
  await expect.poll(() => sceneInView(page), { message: `scene ${id} on screen` }).toBe(id);
  await expect.poll(() => scrollStill(page), { message: `scroll at rest on ${id}` }).toBe(true);
  const name = await page.locator(`.chapmenu a[data-chap="${id}"]`).textContent();
  await expect(page.locator('[data-chapnow]')).toHaveText(name!.trim());
  await expect
    .poll(
      () =>
        page.evaluate((i) => {
          const cap = document.querySelector<HTMLElement>(`#${i} .cap`)!;
          const h = cap.querySelector('h1, h2')!.getBoundingClientRect();
          const header = document.querySelector('.top')!.getBoundingClientRect().bottom;
          const still = document.querySelector(`#${i} .still`);
          const stillClear = document.documentElement.classList.contains('cine') || !still || still.getBoundingClientRect().top >= header;
          return Number(getComputedStyle(cap).opacity) > 0.9 && h.top >= header && h.bottom <= innerHeight && stillClear;
        }, id),
      { message: `plate heading of ${id} readable` },
    )
    .toBe(true);
}

test('an iPhone gets the static path: stills and plates, no stage', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  const r = await page.evaluate(() => ({
    cine: document.documentElement.classList.contains('cine'),
    stage: getComputedStyle(document.querySelector('.stage')!).display,
    still: document.querySelector('#top .still')!.getBoundingClientRect().height,
  }));
  expect(r.cine, 'cinematic path').toBe(false);
  expect(r.stage).toBe('none');
  expect(r.still, 'opening still shown').toBeGreaterThan(100);
});

test('an iPhone with reduced motion still gets the reduced-motion path', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  expect(await page.evaluate(() => [...document.documentElement.classList])).toEqual(['rm', 'ok']);
});

test('loads without errors and nothing scrolls sideways at any scene', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('./', { waitUntil: 'networkidle' });
  const ids = await page.$$eval('.scene', (els) => els.map((e) => e.id));
  for (const id of ids) {
    await page.evaluate((i) => {
      const el = document.getElementById(i)!;
      window.scrollTo({ top: el.offsetTop + el.offsetHeight / 2 - innerHeight / 2, behavior: 'instant' });
    }, id);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), `no sideways scroll at ${id}`).toBe(390);
  }
  expect(errors).toEqual([]);
});

test('the Chapters menu reaches every scene; Back and Forward step through them', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  const ids = await page.$$eval('.chapmenu a[data-chap]', (as) => as.map((a) => (a as HTMLElement).dataset.chap!));
  expect(ids.length).toBeGreaterThan(0);
  for (const id of ids) {
    await page.locator('.chapmenu summary').tap();
    const link = page.locator(`.chapmenu a[data-chap="${id}"]`);
    await link.scrollIntoViewIfNeeded();
    await link.tap();
    await expect(page.locator('.chapmenu')).not.toHaveAttribute('open', '');
    await expectScene(page, id);
  }
  await page.goBack();
  await expectScene(page, ids.at(-2)!);
  await page.goBack();
  await expectScene(page, ids.at(-3)!);
  await page.goForward();
  await expectScene(page, ids.at(-2)!);
});

test('Copy and the theme button answer a tap', async ({ page }) => {
  await page.goto('./#install', { waitUntil: 'networkidle' });
  const copy = page.locator('[data-copy]');
  await copy.tap();
  await expect(copy).toHaveText('Copied');
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme ?? 'system');
  const before = await theme();
  await page.locator('.chapmenu summary').tap();
  await page.locator('.chapmenu .theme-item button').tap();
  await expect.poll(theme).not.toBe(before);
});

/** Static-path layout problems at the current scroll: the hero heading outside the first screen,
    a plate under the header at load, and per scene a card over its plate, a capture cropped by its
    frame, diagram content outside its plate, or a plate running into the next section. */
const staticLayoutProblems = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const box = (e: Element) => e.getBoundingClientRect();
    const overlap = (a: DOMRect, b: DOMRect) =>
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5 && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5;
    const inside = (a: DOMRect, b: DOMRect) => a.top >= b.top - 0.5 && a.bottom <= b.bottom + 0.5 && a.left >= b.left - 0.5 && a.right <= b.right + 0.5;
    const header = box(document.querySelector('.top')!).bottom;
    const h1 = box(document.querySelector('#top .cap h1')!);
    if (h1.top < header || h1.bottom > innerHeight) out.push(`hero heading at ${Math.round(h1.top)}-${Math.round(h1.bottom)}, screen ${Math.round(header)}-${innerHeight}`);
    for (const p of document.querySelectorAll('.still')) {
      const r = box(p);
      if (r.height > 0 && r.top < header && r.bottom > 0) out.push(`a plate under the header at load (${p.closest('.scene')!.id})`);
    }
    for (const scene of document.querySelectorAll('.scene')) {
      const id = scene.id;
      const s = box(scene);
      const cap = box(scene.querySelector('.cap')!);
      const parts = [...scene.querySelectorAll('.still .sframe, .still.sdg, .still .inset')];
      for (const part of parts) if (overlap(cap, box(part))) out.push(`${id}: card overlaps ${part.className}`);
      for (const f of scene.querySelectorAll('.sframe')) if (!inside(box(f.querySelector('.sview')!), box(f))) out.push(`${id}: capture cropped by its frame`);
      for (const d of scene.querySelectorAll('.sdg > *')) if (!inside(box(d), box(d.parentElement!))) out.push(`${id}: diagram outside its plate`);
      for (const e of [scene.querySelector('.still'), scene.querySelector('.cap')]) if (e && box(e).bottom > s.bottom + 0.5) out.push(`${id}: ${e.className} runs into the next section`);
    }
    return out;
  });

/** Every plate and still, the hero plate included. */
const ALL = '.cap, .still';

/** Plates and stills that fade in on entering the screen (touch WebKit's static path). The hero
    plate (.cap-lead) is not one of them: it shows at once. */
const MOVERS = '.cap:not(.cap-lead), .still';

/** Scrolls every plate and still onto the screen, back to the top, and waits until every enter
    motion has ended, so the page shows its end state. */
async function revealAll(page: Page) {
  const tops = await page.$$eval(MOVERS, (els) => els.map((e) => e.getBoundingClientRect().top + scrollY));
  for (const top of tops) {
    await page.evaluate((y) => window.scrollTo({ top: y - innerHeight / 2, behavior: 'instant' }), top);
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction((sel) => [...document.querySelectorAll(sel)].every((e) => e.classList.contains('in')), MOVERS);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished)));
}

/** Page boxes (document coordinates) of every plate and still, with its opacity and transform. */
const moverBoxes = (page: Page) =>
  page.$$eval(ALL, (els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      const at = (n: number) => Math.round(n * 2) / 2;
      return { box: [at(r.left), at(r.top + scrollY), at(r.width), at(r.height)], opacity: cs.opacity, transform: cs.transform };
    }),
  );

for (const viewport of [{ width: 390, height: 664 }, { width: 390, height: 844 }]) {
  test(`static path at ${viewport.width}x${viewport.height}: the hero opens the page, each scene reads card then plate`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('./', { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => document.documentElement.classList.contains('cine'))).toBe(false);
    await revealAll(page);
    expect(await staticLayoutProblems(page)).toEqual([]);
  });

  test(`enter motion at ${viewport.width}x${viewport.height} ends on the static layout`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('./?scenes=off', { waitUntil: 'networkidle' });
    const still = await moverBoxes(page);
    await page.goto('./', { waitUntil: 'networkidle' });
    await revealAll(page);
    const moved = await moverBoxes(page);
    expect(moved.length).toBe(still.length);
    expect(moved).toEqual(still);
    for (const m of moved) expect(m).toMatchObject({ opacity: '1', transform: 'none' });
  });
}

test('an iPhone gets the enter motion: each plate and still fades in once, on a timer, when it enters', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  expect(await page.evaluate(() => [...document.documentElement.classList])).toEqual(['mo', 'ok']);
  // The last still waits off screen, faded out and shifted.
  const last = page.locator('.still').last();
  const off = await last.evaluate((e) => ({ in: e.classList.contains('in'), opacity: getComputedStyle(e).opacity, transform: getComputedStyle(e).transform }));
  expect(off).toMatchObject({ in: false, opacity: '0' });
  expect(off.transform).not.toBe('none');
  await last.evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: 'instant' }));
  await expect(last).toHaveClass(/\bin\b/);
  // Opacity and transform only, 300 to 600 ms, run once on the document timeline (time, not scroll).
  const runs = await last.evaluate((e) =>
    e.getAnimations().map((a) => ({
      property: (a as CSSTransition).transitionProperty,
      duration: Number(a.effect!.getTiming().duration),
      iterations: a.effect!.getTiming().iterations,
      timeline: a.timeline === document.timeline,
    })),
  );
  expect(runs.map((r) => r.property).sort()).toEqual(['opacity', 'transform']);
  for (const r of runs) {
    expect(r.duration).toBeGreaterThanOrEqual(300);
    expect(r.duration).toBeLessThanOrEqual(600);
    expect(r).toMatchObject({ iterations: 1, timeline: true });
  }
  expect(await last.evaluate((e) => getComputedStyle(e).willChange)).toBe('auto');
  await expect.poll(() => last.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
  expect(await last.evaluate((e) => getComputedStyle(e).transform)).toBe('none');
  // Once: leaving and coming back plays nothing.
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await last.evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: 'instant' }));
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await last.evaluate((e) => e.getAnimations().length)).toBe(0);
});

/** Computed look of the hero plate, its heading and its buttons: opacity, transform and running
    animations (the buttons keep their own 0.12 s hover transition, so only the plate's is read). */
const heroLook = (page: Page) =>
  page.evaluate(() => {
    const parts = [...document.querySelectorAll<HTMLElement>('.cap-lead, .cap-lead h1, .cap-lead .ctas a')];
    return {
      count: parts.length,
      shown: parts.map((e) => {
        const cs = getComputedStyle(e);
        return `${cs.opacity} ${cs.transform} ${e.getAnimations().length}`;
      }),
      plateTransition: getComputedStyle(document.querySelector('.cap-lead')!).transitionDuration,
    };
  });

test('the hero plate shows at first paint, before the module runs: opacity 1, no transform, no motion; other plates still wait', async ({ page }) => {
  // Serve the document without its module scripts, so the page is in its first-paint state for good.
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const res = await route.fetch();
    await route.fulfill({ response: res, body: (await res.text()).replace(/<script type="module">[\s\S]*?<\/script>/g, '') });
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  expect(await page.evaluate(() => document.documentElement.classList.contains('mo'))).toBe(true);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  const hero = await heroLook(page);
  // The plate, the h1 and at least the two buttons.
  expect(hero.count).toBeGreaterThanOrEqual(4);
  expect(new Set(hero.shown)).toEqual(new Set(['1 none 0']));
  expect(hero.plateTransition).toBe('0s');
  expect(await page.$eval('.cap-lead', (e) => e.classList.contains('in'))).toBe(false);
  // Every other plate and still starts hidden.
  const others = await page.$$eval(MOVERS, (els) => els.map((e) => getComputedStyle(e).opacity));
  expect(others.length).toBeGreaterThan(10);
  expect(new Set(others)).toEqual(new Set(['0']));
});

test('with the module running, the hero plate is never observed, animated or transitioned', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  expect(await page.evaluate(() => [...document.documentElement.classList])).toEqual(['mo', 'ok']);
  const hero = await heroLook(page);
  expect(new Set(hero.shown)).toEqual(new Set(['1 none 0']));
  expect(hero.plateTransition).toBe('0s');
  expect(await page.$eval('.cap-lead', (e) => e.classList.contains('in')), 'hero never marked in').toBe(false);
  // The next plate still enters with its motion.
  const next = page.locator('.cap').nth(1);
  await next.evaluate((e) => window.scrollTo({ top: e.getBoundingClientRect().top + scrollY - innerHeight / 2, behavior: 'instant' }));
  await expect(next).toHaveClass(/\bin\b/);
  expect(await next.evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0.45s, 0.45s');
});

test('the enter motion uses no scroll-driven timelines', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  await revealAll(page);
  const r = await page.evaluate((sel) => {
    const rules: string[] = [];
    const walk = (list: CSSRuleList) => {
      for (const rule of list) {
        if ('cssRules' in rule) walk((rule as CSSGroupingRule).cssRules);
        if (rule instanceof CSSStyleRule && /\.mo\b/.test(rule.selectorText)) rules.push(rule.cssText);
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return {
      rules,
      timelines: [...document.querySelectorAll(sel)].map((e) => getComputedStyle(e).animationTimeline),
      foreign: document.getAnimations().filter((a) => a.timeline !== document.timeline).length,
    };
  }, MOVERS);
  expect(r.rules.length, 'motion rules found').toBeGreaterThan(0);
  for (const rule of r.rules) expect(rule).not.toMatch(/animation-timeline|view-timeline|scroll-timeline|\bview\(|\bscroll\(/);
  expect(new Set(r.timelines)).toEqual(new Set(['auto']));
  expect(r.foreign, 'animations on a scroll or view timeline').toBe(0);
});

/** True once every plate and still is at full opacity and in place (a finished animation that
    ends on `transform: none` reads back as the identity matrix). */
const allShown = (page: Page) =>
  page.$$eval(
    MOVERS,
    (els) =>
      els.length > 10 &&
      els.every((e) => {
        const cs = getComputedStyle(e);
        return cs.opacity === '1' && (cs.transform === 'none' || cs.transform === 'matrix(1, 0, 0, 1, 0, 0)');
      }),
  );

/** The safety net of a page whose script did not run: every plate and still is hidden at first,
    runs the reveal animation on the document timeline (time, not scroll), is fully shown in the
    end, and the animation ends within 4 s of the navigation. The end time is read from the
    animation itself, not from the wall clock: Playwright's WebKit stalls for about 2 s painting
    19 stills at once in software, which would make a wall-clock poll fail for a reason that is
    not on a phone. */
async function expectSafetyNet(page: Page) {
  const early = await page.$$eval(MOVERS, (els) => els.map((e) => Number(getComputedStyle(e).opacity)));
  expect(early.length).toBeGreaterThan(10);
  expect(Math.max(...early), 'hidden until the safety net fires').toBeLessThan(1);
  const plan = await page.evaluate(async (sel) => {
    const els = [...document.querySelectorAll(sel)];
    const anims = els.map((e) => e.getAnimations());
    await Promise.all(anims.flat().map((a) => a.finished));
    return anims.map((list) => ({
      count: list.length,
      onDocumentTimeline: list.every((a) => a.timeline === document.timeline),
      endsAt: Math.max(...list.map((a) => Number(a.startTime) + Number(a.effect!.getComputedTiming().endTime))),
    }));
  }, MOVERS);
  for (const p of plan) {
    expect(p.count).toBe(1);
    expect(p.onDocumentTimeline).toBe(true);
    expect(p.endsAt, 'ms after navigation start').toBeLessThanOrEqual(4000);
  }
  await expect.poll(() => allShown(page), { timeout: 10_000, message: 'plates and stills shown' }).toBe(true);
}

test('if the module script never runs, every plate and still shows within 4 s', async ({ page }) => {
  // The page's own scripts are inline modules: serve the document without them, as if they had
  // failed to load or parse. The head script still sets class mo, so the page starts hidden.
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue();
    const res = await route.fetch();
    const html = (await res.text()).replace(/<script type="module">[\s\S]*?<\/script>/g, '');
    await route.fulfill({ response: res, body: html });
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  expect(await page.evaluate(() => document.documentElement.classList.contains('mo'))).toBe(true);
  expect(await page.evaluate(() => document.querySelectorAll('script[type="module"]').length), 'module scripts removed').toBe(0);
  await expectSafetyNet(page);
});

test('if the module script throws before it marks anything, every plate and still shows within 4 s', async ({ page }) => {
  await page.addInitScript(() => {
    const Real = window.IntersectionObserver;
    window.IntersectionObserver = class extends Real {
      constructor(cb: IntersectionObserverCallback, o?: IntersectionObserverInit) {
        super(cb, o);
        if (document.readyState !== 'loading') throw new Error('observer failed');
      }
    };
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  expect(await page.evaluate(() => document.documentElement.classList.contains('mo'))).toBe(true);
  await expectSafetyNet(page);
});

test('when the module runs, nothing is revealed by the safety net: plates still wait for their turn', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  await page.waitForTimeout(3800);
  const last = page.locator('.still').last();
  expect(await last.evaluate((e) => ({ in: e.classList.contains('in'), opacity: getComputedStyle(e).opacity, animations: e.getAnimations().length }))).toEqual({
    in: false,
    opacity: '0',
    animations: 0,
  });
});

test('without IntersectionObserver the page gets no enter motion and shows everything at once', async ({ page }) => {
  await page.addInitScript(() => {
    delete (window as { IntersectionObserver?: unknown }).IntersectionObserver;
  });
  await page.goto('./', { waitUntil: 'domcontentloaded' });
  expect(await page.evaluate(() => 'IntersectionObserver' in window)).toBe(false);
  expect(await page.evaluate(() => document.documentElement.className)).toBe('');
  expect(await allShown(page)).toBe(true);
});

test('Reduce Motion turned on after load shows every plate and still at once, in place', async ({ page }) => {
  await page.goto('./', { waitUntil: 'networkidle' });
  expect(await page.evaluate(() => document.documentElement.classList.contains('mo'))).toBe(true);
  // Plates and stills not yet seen wait hidden.
  expect(await page.$$eval(`${MOVERS.split(', ').map((s) => `${s}:not(.in)`).join(', ')}`, (els) => els.filter((e) => getComputedStyle(e).opacity === '0').length)).toBeGreaterThan(5);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => allShown(page), { timeout: 2000, message: 'everything shows once Reduce Motion is on' }).toBe(true);
  expect(await page.$$eval(MOVERS, (els) => els.reduce((n, e) => n + e.getAnimations().length, 0))).toBe(0);
});

for (const [name, options] of [
  ['reduced motion', { reducedMotion: 'reduce' as const }],
  ['JavaScript off', { javaScriptEnabled: false }],
] as const) {
  test(`with ${name} every plate and still shows at once, unshifted`, async ({ browser }) => {
    const context = await browser.newContext({ ...devices['iPhone 12'], ...options });
    const page = await context.newPage();
    await page.goto('./', { waitUntil: 'networkidle' });
    expect(await page.evaluate(() => document.documentElement.classList.contains('mo'))).toBe(false);
    const all = await page.$$eval(ALL, (els) => els.map((e) => [getComputedStyle(e).opacity, getComputedStyle(e).transform, e.getAnimations().length].join(' ')));
    expect(all.length).toBeGreaterThan(10);
    expect(new Set(all)).toEqual(new Set(['1 none 0']));
    await context.close();
  });
}
