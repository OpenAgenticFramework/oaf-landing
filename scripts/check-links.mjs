#!/usr/bin/env node
// Internal link and anchor check over the built site (dist/). Every internal href, src, srcset
// and CSS url() must sit under the base path (site.config.mjs, LANDING_BASE) and point at a file
// that exists, and every #fragment at an id on the target page. External links are listed, not
// fetched (no network in this check).
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { base } from '../site.config.mjs';

const dist = new URL('../dist/', import.meta.url).pathname;
if (!existsSync(dist)) {
  console.error('check-links: dist/ not found, run the build first');
  process.exit(1);
}
const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const files = walk(dist);
const pages = files.filter((f) => f.endsWith('.html'));
const sheets = files.filter((f) => f.endsWith('.css'));

const idsOf = new Map();
const ids = (file) => {
  if (!idsOf.has(file)) {
    const html = readFileSync(file, 'utf8');
    idsOf.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idsOf.get(file);
};

/** URL path (with the base) -> file in dist, or null. */
const fileFor = (path) => {
  if (!path.startsWith(base)) return null;
  const clean = decodeURIComponent(path.slice(base.length - 1).split('?')[0]);
  const candidates = clean.endsWith('/') ? [join(dist, clean, 'index.html')] : [join(dist, clean), join(dist, clean, 'index.html'), join(dist, `${clean}.html`)];
  return candidates.find((c) => existsSync(c) && statSync(c).isFile()) ?? null;
};

const problems = [];
const external = new Set();
let checked = 0;
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const rel = relative(dist, page);
  const urlDir = base + relative(dist, dirname(page)).replace(/\\/g, '/');
  const refs = [
    ...[...html.matchAll(/\s(?:href|src|poster|data-light|data-dark)="([^"]+)"/g)].map((m) => m[1]),
    ...[...html.matchAll(/\ssrcset="([^"]+)"/g)].flatMap((m) => m[1].split(',').map((s) => s.trim().split(/\s+/)[0])),
    // Inline styles: capture images (url("...")).
    ...[...html.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map((m) => m[1]),
  ];
  for (const ref of refs) {
    if (/^(mailto:|tel:|data:)/.test(ref)) continue;
    if (/^https?:\/\//.test(ref)) {
      external.add(ref);
      continue;
    }
    checked++;
    const [path, hash] = ref.split('#');
    const target = path === '' ? page : fileFor(path.startsWith('/') ? path : join(urlDir, path));
    if (!target) {
      problems.push(`${rel}: missing target ${ref}`);
      continue;
    }
    if (hash && target.endsWith('.html') && !ids(target).has(hash)) problems.push(`${rel}: no id "${hash}" for ${ref}`);
  }
}

// Stylesheets: fonts and images referenced with url().
for (const sheet of sheets) {
  const css = readFileSync(sheet, 'utf8');
  const sheetDir = base + relative(dist, dirname(sheet)).replace(/\\/g, '/');
  for (const m of css.matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
    const ref = m[1];
    if (/^(data:|#)/.test(ref)) continue;
    if (/^https?:\/\//.test(ref)) {
      external.add(ref);
      continue;
    }
    checked++;
    if (!fileFor(ref.startsWith('/') ? ref : join(sheetDir, ref))) problems.push(`${relative(dist, sheet)}: missing target ${ref}`);
  }
}

console.log(`check-links: base ${base}, ${pages.length} pages, ${sheets.length} stylesheets, ${checked} internal references, ${external.size} external links (not fetched)`);
for (const e of [...external].sort()) console.log(`  external: ${e}`);
if (problems.length) {
  console.error(`check-links: ${problems.length} problem(s)\n${problems.join('\n')}`);
  process.exit(1);
}
console.log('check-links: ok');
