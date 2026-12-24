// node capture.mjs  -> build/dash/map.png, crew.png and geo.json (run the dashboard first: npm start)
// The street map without its controls and markers, plus where every logger, pipe and meter sits and
// what it reads, so the film can point at them one at a time.
import fs from 'node:fs'; import puppeteer from 'puppeteer-core';
const OUT = 'build/dash'; fs.mkdirSync(OUT, { recursive: true }); const wait = ms => new Promise(r => setTimeout(r, ms));
const exe = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(fs.existsSync);
const b = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--force-color-profile=srgb'] }), p = await b.newPage(); await p.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 3 });
await p.goto(process.env.DASH || 'http://localhost:3000/', { waitUntil: 'networkidle0' });
// Each page load draws its own pipe sound speed, so the answer moves by about a metre (true spot
// 79.7 m). Reload until it reads 80, the figure in the narration.
for (let i = 0; i < 20; i++) {
  if (await p.evaluate(() => { LeakLensMain.setView('zone'); LeakLensZone.reset(); LeakLensZone.deployKit(); LeakLensZone.setRunning(false); return document.getElementById('metric-location').textContent.includes('Dig 80 m'); })) break;
  await p.reload({ waitUntil: 'networkidle0' });
}
await wait(1500);
const geo = await p.evaluate(async () => {
  const mid = e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, G = { nodes: {}, pipes: {}, meters: {}, formula: document.getElementById('correlation-formula').textContent };
  document.getElementById('tab-sensors').click();
  for (const n of document.querySelectorAll('.node-group')) { n.dispatchEvent(new MouseEvent('click', { bubbles: true })); G.nodes[n.dataset.nodeId] = { at: mid(n.querySelector('circle')), text: document.getElementById('score-current-readout').textContent }; }
  for (const q of document.querySelectorAll('.pipe-group')) { const e = q.querySelector('path'), m = e.getScreenCTM(), L = e.getTotalLength(); G.pipes[q.dataset.pipeId] = Array.from({ length: 61 }, (_, i) => { const a = e.getPointAtLength(L * i / 60); return [a.x * m.a + a.y * m.c + m.e, a.x * m.b + a.y * m.d + m.f].map(v => +v.toFixed(1)); }); }
  for (const q of document.querySelectorAll('.map-meter')) G.meters[q.textContent.match(/(?:^|\s)?(M|A|B)(?=[\s\d])/)?.[1] || q.textContent.trim().slice(0, 40)] = mid(q.querySelector('circle, rect'));
  const s = document.createElement('style'); s.textContent = '#nodes-layer,#markers-layer,#waves-layer,.map-tools,.map-foot,.zoom,.map-credit{display:none!important}.lake-label{visibility:hidden}'; document.head.append(s); return G;
});
await wait(300); await p.screenshot({ path: `${OUT}/map.png` });
// the same map without the marked leak
await p.evaluate(() => { LeakLensOps.clearOrders(); LeakLensZone.createOrder(); LeakLensZone.reset(); LeakLensZone.setRunning(false); if (document.getElementById('toggle-truth').checked) document.getElementById('toggle-truth').click(); }); await wait(1200); await p.screenshot({ path: `${OUT}/map.png` });
await p.evaluate(() => LeakLensMain.setView('crew')); await wait(1200); await p.screenshot({ path: `${OUT}/crew.png` });
fs.writeFileSync(`${OUT}/geo.json`, JSON.stringify(geo)); await b.close();
console.log(geo.formula, '\n', Object.entries(geo.nodes).map(([k, v]) => k + ' ' + v.text).join(' | '), '\n', JSON.stringify(geo.meters), Object.keys(geo.pipes).join(' '));
