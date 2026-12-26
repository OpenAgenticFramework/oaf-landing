#!/usr/bin/env node
// Architecture boundaries (docs/adr and README):
//  1. Components never read the content store: no value import from 'astro:content' under
//     src/components (type-only imports are allowed).
//  2. Only tokens.css reads the raw layer: no '--oaf-ref-' outside src/styles/tokens.css.
//  3. No raw colours in components, the page layout (src/apple), pages, style files other than tokens.css, or the
//     scene presets (their CSS is generated into the page): no hex or rgb()/hsl() literals.
//  4. Scene logic stays framework-free: src/scene never imports 'astro:*'.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const problems = [];
const report = (file, line, msg) => problems.push(`${relative(root, file)}:${line}: ${msg}`);
const lines = (file) => readFileSync(file, 'utf8').split('\n');
const code = (f) => /\.(astro|ts|mjs|js|css)$/.test(f);

for (const file of walk(join(root, 'src/components')).filter(code)) {
  lines(file).forEach((l, i) => {
    if (/^\s*import\b.*from\s+['"]astro:content['"]/.test(l) && !/^\s*import\s+type\b/.test(l)) {
      report(file, i + 1, "component imports a value from 'astro:content' (pass props instead)");
    }
  });
}

const styled = [
  ...walk(join(root, 'src/components')),
  ...walk(join(root, 'src/apple')),
  ...walk(join(root, 'src/pages')),
  ...walk(join(root, 'src/styles')).filter((f) => !f.endsWith('/tokens.css')),
  ...walk(join(root, 'src/scene')),
].filter(code);

for (const file of styled) {
  lines(file).forEach((l, i) => {
    if (l.includes('--oaf-ref-')) report(file, i + 1, 'reads a raw --oaf-ref-* token (use a semantic or component token)');
    // Hex colours in CSS or style attributes (skip SVG path data and the favicon).
    if (/(^|[\s:(,])#[0-9a-fA-F]{3,8}\b/.test(l) && !/\bd=["']/.test(l)) report(file, i + 1, 'raw hex colour');
    if (/\b(rgb|rgba|hsl|hsla)\(/.test(l)) report(file, i + 1, 'raw rgb()/hsl() colour');
  });
}

for (const file of walk(join(root, 'src/scene')).filter(code)) {
  lines(file).forEach((l, i) => {
    if (/^\s*import\b.*from\s+['"]astro:/.test(l)) report(file, i + 1, "src/scene must stay free of 'astro:*' modules");
  });
}

if (problems.length) {
  console.error(`check-boundaries: ${problems.length} problem(s)\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`check-boundaries: ok (${styled.length} styled files, components, src/scene)`);
