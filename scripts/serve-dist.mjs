#!/usr/bin/env node
// Minimal static server for dist/, in the foreground, for the smoke test.
// Why not `astro preview`: in Astro 7 it can detach into a background process when run without a
// terminal, which Playwright's webServer cannot manage or stop. This server behaves like a plain
// static host: the site lives under the base path (site.config.mjs, LANDING_BASE), the base
// without its trailing slash redirects, directory -> index.html, unknown path -> 404.html with
// status 404.
// Usage: node scripts/serve-dist.mjs <port>   (binds to 127.0.0.1 only)
import { createServer } from 'node:http';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { base } from '../site.config.mjs';

const port = Number(process.argv[2] ?? process.env.LANDING_PORT ?? 5294);
const dist = new URL('../dist/', import.meta.url).pathname;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.vtt': 'text/vtt; charset=utf-8',
  '.json': 'application/json',
};

const resolve = (urlPath) => {
  const safe = normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  const base = join(dist, safe);
  if (!base.startsWith(dist)) return null;
  for (const candidate of [base, join(base, 'index.html'), `${base}.html`]) {
    if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
  }
  return null;
};

createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (base !== '/' && path === base.slice(0, -1)) {
    res.writeHead(301, { location: base });
    res.end();
    return;
  }
  const file = path.startsWith(base) ? resolve(path.slice(base.length - 1)) : null;
  const status = file ? 200 : 404;
  const target = file ?? join(dist, '404.html');
  res.writeHead(status, { 'content-type': types[extname(target)] ?? 'application/octet-stream' });
  createReadStream(target).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`serving dist/ at http://127.0.0.1:${port}${base}`));
