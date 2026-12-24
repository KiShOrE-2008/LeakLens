// Shared: static server for the repo + a GPU-backed headless Chrome.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import puppeteer from 'puppeteer-core';
export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wasm': 'application/wasm' };
export async function open(w, ms = 4, page = 'index.html') {
  const srv = http.createServer((q, s) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (!f.startsWith(ROOT + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(s); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(fs.existsSync);
  // Windows uses Direct3D; elsewhere ANGLE on Vulkan (override with ANGLE=gl if needed).
  const angle = process.platform === 'win32' ? 'd3d11' : (process.env.ANGLE || 'vulkan');
  const extra = process.platform === 'win32' ? [] : ['--enable-features=Vulkan', '--enable-unsafe-swiftshader'];
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || exe, headless: true, protocolTimeout: 600000, args: [`--use-angle=${angle}`, ...extra, '--ignore-gpu-blocklist', '--enable-gpu', '--disable-background-timer-throttling', '--force-color-profile=srgb'] });
  const p = await b.newPage(); await p.setViewport({ width: 960, height: 540 });
  const seen = new Set(); p.on('console', m => { if (seen.has(m.text()) || /404/.test(m.text())) return; seen.add(m.text()); if (m.type() === 'error' || m.type() === 'warn') console.log('[page]', m.text().slice(0, 1800)); }); p.on('pageerror', e => console.log('[error]', e.message, e.stack?.slice(0, 600)));
  await p.goto(`http://127.0.0.1:${srv.address().port}/video/film/${page}?w=${w}&ms=${ms}`); await p.waitForFunction('window.ready', { timeout: 60000 });
  return { p, close: async () => { await b.close(); srv.close(); } };
}
export async function grab(p, t, type = 'image/jpeg', q = .95) { return Buffer.from(await p.evaluate(async (t, type, q) => { await window.renderAt(t); const c = document.querySelector('canvas'); const b = await new Promise(r => c.toBlob(r, type, q)); return await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }); }, t, type, q), 'base64'); }
