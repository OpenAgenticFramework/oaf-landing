// Helpers shared by tests/layout.spec.ts and tests/phone-webkit.spec.ts.
import type { Page } from '@playwright/test';

export const CHAPTERS = ['top', 'why', 'describe', 'shape', 'workflow', 'change', 'local', 'trace', 'own', 'install'];

/** Axis and distance a keyframe pair moves (browsers write translate(-12px) or translateX(-12px)). */
export const shift = (from: string, to: string): [string, number] => {
  const num = (t: string) => parseFloat(t.match(/-?[\d.]+/)?.[0] ?? 'NaN');
  const axis = (t: string) => (/translateY/.test(t) ? 'Y' : /translate(X)?\(/.test(t) ? 'X' : '?');
  return [axis(from), num(to) - num(from)];
};

/** Brings a chapter to the top of the screen at once (no smooth scroll). */
export const goTo = (page: Page, id: string) =>
  page.evaluate((i) => {
    document.documentElement.style.scrollBehavior = 'auto';
    document.getElementById(i)!.scrollIntoView({ block: 'start' });
  }, id);

/** Scrolls the whole page in steps, so every block enters and every picture in use loads. */
export async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 400) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
    await page.waitForTimeout(40);
  }
  await page.waitForLoadState('networkidle');
}

/** Layout problems of one chapter: anything past the screen edges, text cut by its own box,
 * text over the picture or diagram, overlapping or cut diagram nodes, a picture that does not
 * fill its frame. */
export const chapterProblems = (page: Page, id: string) =>
  page.evaluate((i) => {
    const out: string[] = [];
    const ch = document.getElementById(i)!;
    const W = document.documentElement.clientWidth;
    const shown = (e: Element) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden';
    };
    const name = (e: Element) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} "${(e.textContent ?? '').trim().slice(0, 30)}"`;
    const meet = (a: DOMRect, b: DOMRect) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
    for (const e of ch.querySelectorAll('h1, h2, p, a, button, .node, .crop, .code, .grp')) {
      if (!shown(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.left < -0.5 || r.right > W + 0.5) out.push(`past the edge: ${name(e)} ${r.left | 0}..${r.right | 0}`);
    }
    for (const e of ch.querySelectorAll('h1, h2, .body p, .eyebrow, .n-title, .n-sub, .cta')) {
      if (shown(e) && e.scrollWidth > e.clientWidth + 1) out.push(`text cut: ${name(e)}`);
    }
    const text = ch.querySelector('.ch-text');
    const vis = ch.querySelector('.ch-vis');
    if (text && vis && meet(text.getBoundingClientRect(), vis.getBoundingClientRect())) out.push('text over the picture or diagram');
    const nodes = [...ch.querySelectorAll('.node')].filter(shown);
    nodes.forEach((a, k) => {
      for (const b of nodes.slice(k + 1)) if (meet(a.getBoundingClientRect(), b.getBoundingClientRect())) out.push(`nodes overlap: ${name(a)} / ${name(b)}`);
      const fig = a.closest('.dg')!.getBoundingClientRect();
      const r = a.getBoundingClientRect();
      if (r.left < fig.left - 0.5 || r.right > fig.right + 0.5) out.push(`node outside its diagram: ${name(a)}`);
    });
    for (const frame of ch.querySelectorAll('.crop-n')) {
      if (!shown(frame)) continue;
      const img = [...frame.querySelectorAll('img')].find(shown);
      if (!img) {
        out.push('phone picture frame shows no image');
        continue;
      }
      const f = frame.getBoundingClientRect();
      const m = img.getBoundingClientRect();
      if (Math.abs(f.width - m.width) > 1.5 || Math.abs(f.height - m.height) > 1.5) out.push(`picture does not fill its frame: ${m.width | 0}x${m.height | 0} in ${f.width | 0}x${f.height | 0}`);
    }
    return out;
  }, id);
