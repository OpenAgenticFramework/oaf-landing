// Colour and contrast, light and dark (WCAG AA: 4.5:1 for text, 3:1 for button shapes, rings and
// the large heading). The accent is the oaf-ui ink blue (user decision 2026-12-26, option C).
// The hero card is the accent of the bar's Install button; its text, links, buttons and focus rings
// stay readable on it, phone and desktop. On the page: body, notes, eyebrows, links, the Install
// button, the key diagram node and the focus ring.
import { test, expect, type Page } from '@playwright/test';

type Rgb = [number, number, number];

/** oklab(L a b) to sRGB 0..255 (color-mix in oklab computes to this form). */
const fromOklab = ([L, a, b]: number[]): Rgb => {
  const l = (L! + 0.3963377774 * a! + 0.2158037573 * b!) ** 3;
  const m = (L! - 0.1055613458 * a! - 0.0638541728 * b!) ** 3;
  const s = (L! - 0.0894841775 * a! - 1.291485548 * b!) ** 3;
  const lin = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
  const enc = (v: number) => 255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
  return lin.map(enc) as Rgb;
};
const parse = (c: string): Rgb => {
  const n = c.match(/-?[\d.]+/g)!.map(Number);
  if (c.startsWith('oklab(')) return fromOklab(n);
  // color(srgb r g b) uses 0..1; rgb() uses 0..255.
  return (c.startsWith('color(') ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3)) as Rgb;
};
const lum = ([r, g, b]: Rgb) => {
  const ch = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(parse(a)), lum(parse(b))].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
};
/** A colour with alpha laid over an opaque one. */
const over = (top: string, under: string) => {
  const m = top.match(/[\d.]+/g)!.map(Number);
  const a = m.length > 3 ? m[3]! : 1;
  const t = parse(top);
  const u = parse(under);
  return `rgb(${t.map((v, i) => v * a + u[i]! * (1 - a)).join(' ')})`;
};

/** The card's colours at rest: the card is the nearest box behind the heading with a background. */
const colours = (page: Page) =>
  page.evaluate(() => {
    const cs = (e: Element) => getComputedStyle(e);
    let card: Element = document.querySelector('#top h1')!;
    while (cs(card).backgroundColor === 'rgba(0, 0, 0, 0)') card = card.parentElement!;
    const q = (s: string) => document.querySelector(`#top ${s}`)!;
    return {
      card: cs(card).backgroundColor,
      install: cs(document.querySelector('.bar .pill')!).backgroundColor,
      heading: cs(q('h1')).color,
      lead: cs(q('.body p')).color,
      fine: cs(q('.fine')).color,
      primaryBg: cs(q('.cta-primary')).backgroundColor,
      primaryText: cs(q('.cta-primary')).color,
      secondaryBg: cs(q('.cta-secondary')).backgroundColor,
      secondaryText: cs(q('.cta-secondary')).color,
      textLink: cs(q('.cta-text')).color,
    };
  });

/** Keyboard focus ring of a card link: Tab from a probe placed just before it. */
async function ring(page: Page, sel: string) {
  await page.evaluate((s) => {
    const el = document.querySelector<HTMLElement>(`#top ${s}`)!;
    const prev = document.createElement('button');
    prev.dataset.probe = '';
    prev.style.cssText = 'position:absolute;opacity:0';
    el.before(prev);
    prev.focus();
  }, sel);
  await page.keyboard.press('Tab');
  return page.evaluate((s) => {
    document.querySelector('[data-probe]')!.remove();
    const el = document.querySelector(`#top ${s}`)!;
    const c = getComputedStyle(el);
    return { focused: document.activeElement === el, style: c.outlineStyle, color: c.outlineColor, width: parseFloat(c.outlineWidth) };
  }, sel);
}

for (const theme of ['light', 'dark'] as const) {
  for (const v of [
    { name: 'phone', viewport: { width: 390, height: 844 } },
    { name: 'desktop', viewport: { width: 1440, height: 900 } },
  ]) {
    test(`hero card on the accent, readable: ${theme}, ${v.name}`, async ({ page }) => {
      await page.setViewportSize(v.viewport);
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`./?theme=${theme}`);
      const c = await colours(page);
      expect(c.card, 'card is the Install accent').toBe(c.install);
      expect(contrast(c.heading, c.card), 'heading').toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.lead, c.card), 'lead').toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.fine, c.card), 'fine print').toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.primaryText, c.primaryBg), 'primary button text').toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.primaryBg, c.card), 'primary button shape').toBeGreaterThanOrEqual(3);
      expect(contrast(c.secondaryText, over(c.secondaryBg, c.card)), 'secondary button text').toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.textLink, c.card), 'text link').toBeGreaterThanOrEqual(4.5);
      for (const sel of ['.cta-primary', '.cta-secondary', '.cta-text']) {
        const r = await ring(page, sel);
        expect(r.focused, `${sel} takes focus`).toBe(true);
        expect(r.style, `${sel} ring`).not.toBe('none');
        expect(r.width, `${sel} ring width`).toBeGreaterThanOrEqual(2);
        expect(contrast(r.color, c.card), `${sel} ring on the card`).toBeGreaterThanOrEqual(3);
      }
    });
  }
}

// The oaf-ui accent: --oaf-brand-accent #2c4a9e (light) and --oaf-brand-accent-dark #8ea9ee (dark).
const ACCENT = { light: 'rgb(44, 74, 158)', dark: 'rgb(142, 169, 238)' };

for (const theme of ['light', 'dark'] as const) {
  test(`page colours readable, accent is the oaf-ui blue: ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: theme });
    await page.goto(`./?theme=${theme}&motion=reduce`);
    const c = await page.evaluate(() => {
      const cs = (s: string) => getComputedStyle(document.querySelector(s)!);
      const surface = cs('.node').backgroundColor;
      return {
        page: getComputedStyle(document.body).backgroundColor,
        surface,
        accent: cs('#why .eyebrow').color,
        body: cs('#why .body p').color,
        heading: cs('#why h2').color,
        fine: cs('#local .fine').color,
        link: cs('#local .fine a').color,
        sub: cs('#why .n-sub').color,
        nodeRing: cs('#why .node.key').boxShadow,
        keyFill: cs('#why .node.key').backgroundColor,
        keyText: cs('#why .node.key .n-title').color,
        pillBg: cs('.bar .pill').backgroundColor,
        pillText: cs('.bar .pill').color,
      };
    });
    expect(c.accent, 'eyebrow is the accent').toBe(ACCENT[theme]);
    expect(c.pillBg, 'Install is the accent').toBe(ACCENT[theme]);
    expect(c.nodeRing, 'key node ring is the accent').toContain(ACCENT[theme]);
    expect(contrast(c.heading, c.page), 'heading').toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.body, c.page), 'body').toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.fine, c.page), 'notes').toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.page), 'eyebrow').toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.link, c.page), 'link').toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.sub, c.surface), 'diagram sub-label').toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.keyText, c.keyFill), 'key node text').toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.surface), 'key node ring on the node').toBeGreaterThanOrEqual(3);
    expect(contrast(c.pillText, c.pillBg), 'Install text').toBeGreaterThanOrEqual(4.5);
    // The focus ring on the page (the eyebrow link after Tab from the skip link is the bar name).
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    const ring = await page.evaluate(() => {
      const el = document.activeElement!;
      const s = getComputedStyle(el);
      return { tag: el.className, style: s.outlineStyle, color: s.outlineColor };
    });
    expect(ring.style, `ring on ${ring.tag}`).not.toBe('none');
    expect(ring.color, 'focus ring is the accent').toBe(ACCENT[theme]);
    expect(contrast(ring.color, c.page), 'focus ring on the page').toBeGreaterThanOrEqual(3);
  });
}
