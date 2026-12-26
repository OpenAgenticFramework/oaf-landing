// The hero card (the opening caption plate) on the theme green: its background is the green of
// the header Install button, and its text, links, buttons and focus rings stay readable on it in
// light and dark, on a phone and on a desktop, in the cinematic and the static path (WCAG AA:
// 4.5:1 for text, 3:1 for the large heading, button edges and focus rings).
import { test, expect, type Page } from '@playwright/test';

type Rgb = [number, number, number];

/** Colours the card shows at rest, and the outline of each card link with keyboard focus. */
async function heroColours(page: Page) {
  const rest = await page.evaluate(() => {
    const cs = (e: Element) => getComputedStyle(e);
    const card = document.querySelector('#top .cap')!;
    const q = (s: string) => card.querySelector(s)!;
    return {
      opacity: Number(cs(card).opacity),
      card: cs(card).backgroundColor,
      install: cs(document.querySelector('.top .btn-primary')!).backgroundColor,
      heading: cs(q('h1')).color,
      lead: cs(q('.body p')).color,
      fine: cs(q('.fine')).color,
      source: cs(q('.btn-text')).color,
      primaryBg: cs(q('.btn-primary')).backgroundColor,
      primaryText: cs(q('.btn-primary')).color,
      secondaryText: cs(q('.btn-secondary')).color,
      secondaryBorder: cs(q('.btn-secondary')).borderTopColor,
      secondaryBg: cs(q('.btn-secondary')).backgroundColor,
    };
  });
  const rings: Record<string, { style: string; color: string; width: number }> = {};
  for (const sel of ['.btn-primary', '.btn-secondary', '.btn-text']) {
    // Keyboard focus: Tab from a probe button placed just before it, so :focus-visible applies.
    await page.evaluate((s) => {
      const el = document.querySelector<HTMLElement>(`#top .cap ${s}`)!;
      const prev = document.createElement('button');
      prev.dataset.probe = '';
      prev.style.cssText = 'position:absolute;opacity:0';
      el.before(prev);
      prev.focus();
    }, sel);
    await page.keyboard.press('Tab');
    rings[sel] = await page.evaluate((s) => {
      document.querySelector('[data-probe]')!.remove();
      const el = document.querySelector(`#top .cap ${s}`)!;
      const c = getComputedStyle(el);
      return { style: document.activeElement === el ? c.outlineStyle : 'not focused', color: c.outlineColor, width: parseFloat(c.outlineWidth) };
    }, sel);
  }
  return { rest, rings };
}

const parse = (c: string): Rgb => {
  const n = c.match(/[\d.]+/g)!.map(Number);
  // color(srgb r g b) uses 0..1; rgb() uses 0..255.
  return (c.startsWith('color(') ? n.slice(0, 3).map((v) => v * 255) : n.slice(0, 3)) as Rgb;
};
const alpha = (c: string) => {
  const m = c.match(/[\d.]+/g)!.map(Number);
  return m.length > 3 ? m[3] : 1;
};
const lum = ([r, g, b]: Rgb) => {
  const ch = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
};
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(parse(a)), lum(parse(b))].sort((p, q) => q - p);
  return Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100;
};

const views = [
  { name: 'phone static', viewport: { width: 390, height: 844 }, query: '&scenes=off' },
  { name: 'phone cinematic', viewport: { width: 390, height: 844 }, query: '' },
  { name: 'desktop static', viewport: { width: 1440, height: 900 }, query: '&scenes=off' },
  { name: 'desktop cinematic', viewport: { width: 1440, height: 900 }, query: '' },
];

for (const theme of ['light', 'dark'] as const) {
  for (const v of views) {
    test(`hero card on green, readable: ${theme}, ${v.name}`, async ({ page }) => {
      await page.setViewportSize(v.viewport);
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(`./?theme=${theme}${v.query}`, { waitUntil: 'networkidle' });
      const { rest: r, rings } = await heroColours(page);
      expect(r.opacity, 'card shown at load').toBeGreaterThan(0.9);
      expect(alpha(r.card), 'card background opaque').toBe(1);
      expect(r.card, 'card background is the Install button green').toBe(r.install);
      const ratios = {
        heading: contrast(r.heading, r.card),
        lead: contrast(r.lead, r.card),
        fine: contrast(r.fine, r.card),
        source: contrast(r.source, r.card),
        primaryText: contrast(r.primaryText, r.primaryBg),
        primaryEdge: contrast(r.primaryBg, r.card),
        secondaryText: contrast(r.secondaryText, r.card),
        secondaryBorder: contrast(r.secondaryBorder, r.card),
      };
      console.log(`${theme} ${v.name}`, JSON.stringify(ratios));
      for (const k of ['heading', 'lead', 'fine', 'source', 'primaryText', 'secondaryText'] as const) {
        expect(ratios[k], `${k} text on its background, 4.5:1`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratios.primaryEdge, 'primary button stands out from the card, 3:1').toBeGreaterThanOrEqual(3);
      expect(ratios.secondaryBorder, 'secondary button border on the card, 3:1').toBeGreaterThanOrEqual(3);
      expect(alpha(r.secondaryBg), 'secondary button is an outline (no fill)').toBe(0);
      for (const [sel, ring] of Object.entries(rings)) {
        expect(ring.style, `${sel} focus ring shows`).not.toBe('none');
        expect(ring.width, `${sel} focus ring width`).toBeGreaterThanOrEqual(2);
        expect(contrast(ring.color, r.card), `${sel} focus ring on the card, 3:1`).toBeGreaterThanOrEqual(3);
      }
    });
  }
}
