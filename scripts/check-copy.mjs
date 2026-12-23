#!/usr/bin/env node
// Copy rules (user): no em-dashes and no emojis anywhere in the repository's own text; no
// marketing noise and nothing about services in the content (src/content).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const skip = new Set(['node_modules', 'dist', '.astro', '.git', 'test-results', 'playwright-report']);
const textFile = /\.(md|ya?ml|astro|ts|mjs|js|json|css|svg|html|txt)$/;
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    if (skip.has(name)) return [];
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : textFile.test(name) ? [p] : [];
  });

// Banned in content: services and sales talk, and the marketing words listed in story.md.
const banned = [
  'consulting', 'consultant', 'consultants', 'services', 'service plan', 'support plan', 'contact sales',
  'talk to us', 'get a demo', 'book a demo', 'partners', 'agencies', 'revolutionary', 'seamless',
  'seamlessly', 'effortless', 'effortlessly', 'powerful', 'robust', 'cutting-edge', 'best-in-class',
  'enterprise-grade', 'next-generation', 'game-changing', 'unleash', 'supercharge', 'magic', 'magical',
  '10x', 'in seconds', 'in minutes', 'at scale', 'the future of', 'zero lock-in', 'no lock-in',
  'fully private', 'never leaves your network',
];
const bannedRe = new RegExp(`\\b(${banned.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`, 'i');
const emojiRe = /\p{Extended_Pictographic}/u;

const problems = [];
const files = walk(root);
for (const file of files) {
  const rel = relative(root, file);
  const inContent = rel.startsWith('src/content/');
  readFileSync(file, 'utf8').split('\n').forEach((line, i) => {
    const at = `${rel}:${i + 1}`;
    if (line.includes('\u2014')) problems.push(`${at}: em-dash`);
    if (emojiRe.test(line)) problems.push(`${at}: emoji`);
    if (inContent) {
      // Comments in YAML/frontmatter are notes for editors, not copy.
      const copy = line.replace(/^\s*#.*$/, '');
      const m = copy.match(bannedRe);
      if (m) problems.push(`${at}: banned word "${m[1]}"`);
    }
  });
}

if (problems.length) {
  console.error(`check-copy: ${problems.length} problem(s)\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`check-copy: ok (${files.length} files; ${banned.length} banned terms in src/content)`);
