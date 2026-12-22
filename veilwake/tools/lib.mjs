// Shared helpers: static server + headless Chromium (software GL). Each caller picks a free port, so runs can be parallel.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../game');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.txt': 'text/plain' };
export function serve(port = 0, root = ROOT, csp = '') { return new Promise(res => { const s = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', ...(csp ? { 'content-security-policy': csp } : {}) }); fs.createReadStream(f).pipe(r); }).listen(port, '127.0.0.1', () => res({ port: s.address().port, close: () => s.close() })); }); }
export async function open({ query = 'manual&dev&mute', hash = '', w = 844, h = 390, dsf = 1, touch = false, verbose = false, timeout = 240000, before = null, csp = '', root = ROOT, wait = true } = {}) {
  const srv = await serve(0, root, csp); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dsf, hasTouch: touch, isMobile: touch }); const p = await c.newPage(); if (before) await p.addInitScript(before); const logs = [];
  p.on('console', m => { const t = `${m.type()}: ${m.text()}`; logs.push(t); if (verbose || m.type() === 'error') console.log(t.slice(0, 1500)); }); p.on('pageerror', e => { logs.push('pageerror: ' + e.stack); console.log('pageerror', e.stack); });
  await p.goto(`http://127.0.0.1:${srv.port}/?${query}${hash ? '#' + hash.replace(/^#/, '') : ''}`); if (wait) await p.waitForFunction(() => window.__vw?.ready, null, { timeout });
  return { p, logs, port: srv.port, b, close: async () => { await b.close(); srv.close(); } };
}
