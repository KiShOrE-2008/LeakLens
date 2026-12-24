// The explainer film. Narration cues (cut90.json, timed in build/time90.json) drive everything: each
// picture appears with the sentence that explains it. drawFrame(t) paints one finished frame.
const FONT = '"Noto Sans", "Segoe UI", Arial, sans-serif', INK = '#f2f7fb', DARK = '#14252e', BLUE = '#0b7fbd', SKY = '#4fc0ff', RED = '#e2361f', AMBER = '#ffb84d', GREEN = '#2fbf71', PANEL = 'rgba(7,17,28,.88)';
const W = +(new URLSearchParams(location.search).get('w') || 1920), H = Math.round(W * 9 / 16);
const mk = () => Object.assign(document.createElement('canvas'), { width: W, height: H }), cv = mk(); document.body.append(cv); let g = cv.getContext('2d');
const json = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null), img = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src; });
const cut = await json('cut90.json'), T = await json('/video/build/time90.json'), geo = await json('/video/build/dash/geo.json'), have = await json('/video/build/clips/index.json') || {}, credits = await json('/video/photos/credits.json');
const pic = {}; for (const k of ['street', 'tanker', 'tap', 'trench']) pic[k] = await img(`/video/photos/${k}.jpg`);
const map = await img('/video/build/dash/map.png'), crew = await img('/video/build/dash/crew.png'), DPR = map.width / 1920;
const S = id => T[id][0], E = id => T[id][1], delayMs = Math.round(+/× ([\d.]+) s/.exec(geo.formula)[1] * 1000);
let S3; const three = async () => S3 ??= await import('./story.js').then(m => ({ S1: m.S1, S2: m.S2, NEAR: m.NEAR, FAR: m.FAR, M: m.M, s: m.story(W, H, 4) }));

const cl = x => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }, win = (a, b, x, f = .35) => sm(a, a + f, x) * (1 - sm(b - f, b, x)), lerp = (a, b, k) => a + (b - a) * k;
const at = (a, fn) => { if (a > .002) { g.save(); g.globalAlpha *= a; fn(); g.restore(); } };
const text = (s, x, y, size, col = INK, wt = 600, al = 'left') => { g.font = `${wt} ${size}px ${FONT}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(s, x, y); };
const box = (x, y, w, h, r, fill, line, lw = 3) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };
const plate = (s, x, y, size = 38, col = INK, al = 'center') => { g.font = `600 ${size}px ${FONT}`; const w = g.measureText(s).width + size * 1.2, h = size * 1.7, x0 = al === 'center' ? x - w / 2 : al === 'left' ? x : x - w; box(x0, y - h / 2, w, h, 12, PANEL); text(s, x0 + w / 2, y + 1, size, col, 600, 'center'); };
const stroke = (pts, col, w) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const circle = (x, y, r, fill, line, lw = 5) => { g.beginPath(); g.arc(x, y, r, 0, 7); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = line; g.lineWidth = lw; g.stroke(); } };

// ------------------------------------------------------------------ photos, credited where they appear
function photo(k, u, len, [fx, fy] = [.5, .5]) {
  const i = pic[k], z = 1.03 + .07 * cl(u / len), s = Math.max(1920 / i.width, 1080 / i.height) * z, w = i.width * s, h = i.height * s; g.drawImage(i, (1920 - w) * fx, (1080 - h) * fy, w, h);
  const v = g.createLinearGradient(0, 720, 0, 1080); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, 720, 1920, 360);
  const tg = g.createLinearGradient(0, 0, 0, 110); tg.addColorStop(0, 'rgba(0,0,0,.6)'); tg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = tg; g.fillRect(0, 0, 1920, 110); const c = credits[k]; text(`Photo: ${c.by.replace(/ from .*/, '') || 'Unknown'}, ${c.licence}`, 1884, 38, 21, 'rgba(255,255,255,.9)', 500, 'right');
}

// ------------------------------------------------------------------ the map: one camera, never cut
const PB = ['N2-N5', 'N5-N6', 'N5-N8', 'N6-N9', 'N7-N8', 'N8-N9'], NB = ['N2', 'N5', 'N6', 'N8', 'N7', 'N9'], LEAK = geo.pipes['N2-N5'];
const drop = Object.fromEntries(NB.map(n => { const [a, b] = geo.nodes[n].text.match(/[\d.]+/g).map(Number); return [n, Math.max(0, b - a)]; }));
const CAM = [[0, [658, 606, 1220]], [S('d1') - .5, [658, 606, 1220]], [S('d1') + 1.6, [480, 610, 660]], [S('d3') - .3, [480, 610, 660]], [S('d3') + 1.6, [658, 614, 1220]], [E('e3'), [658, 614, 1220]], [S('e4') + 2.6, [690, 440, 640]], [S('f1') + 2, [650, 432, 500]], [S('f2'), [645, 425, 460]],
  [S('f6') - .6, [640, 420, 420]], [S('f6') + 2, [670, 428, 500]], [E('f6') + .4, [670, 428, 500]], [S('g2') - .5, [670, 432, 520]], [E('g2'), [670, 440, 600]], [S('h1') + 1.5, [658, 614, 1220]], [T.length, [658, 606, 1160]]];
let cam; const camAt = t => { let i = 0; while (i < CAM.length - 2 && CAM[i + 1][0] <= t) i++; const [a, p] = CAM[i], [b, q] = CAM[i + 1], k = sm(a, b, t); return p.map((v, j) => lerp(v, q[j], k)); };
const P = ([x, y]) => { const k = 1920 / cam[2]; return [(x - cam[0]) * k + 960, (y - cam[1]) * k + 540]; }, part = (pts, a, b) => pts.slice(Math.round(a * 60), Math.round(b * 60) + 1).map(P), along = (pts, f) => P(pts[Math.round(f * 60)]);
// small houses along the pipes of this branch
const HOMES = PB.flatMap(id => { const q = geo.pipes[id]; return [8, 15, 22, 29, 36, 43, 50].flatMap(i => { const [x, y] = q[i], [a, b] = q[i + 1], L = Math.hypot(a - x, b - y) || 1, nx = -(b - y) / L, ny = (a - x) / L; return [1, -1].map(s => [x + nx * 17 * s, y + ny * 17 * s]); }); });
const DOTS = Object.values(geo.pipes).flatMap(q => { let L = 0; const o = [q[0]]; for (let i = 1; i < q.length; i++) { L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (L > 32) { o.push(q[i]); L = 0; } } return o; });
const house = ([x, y], s, col) => { g.beginPath(); g.moveTo(x - s, y - s * .1); g.lineTo(x, y - s); g.lineTo(x + s, y - s * .1); g.lineTo(x + s * .75, y - s * .1); g.lineTo(x + s * .75, y + s * .8); g.lineTo(x - s * .75, y + s * .8); g.lineTo(x - s * .75, y - s * .1); g.closePath(); g.fillStyle = col; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); };
const logger = (n, r, col, line = DARK) => { const [x, y] = P(geo.nodes[n].at); circle(x, y, r, col, line, 5); text(n, x, y + 1, r * .8, col === '#fff' ? DARK : '#fff', 700, 'center'); return [x, y]; };

function drawMap(t) {
  cam = camAt(t); const [cx, cy, w] = cam, h = w * 9 / 16; g.fillStyle = '#eef1f1'; g.fillRect(0, 0, 1920, 1080);
  // the capture only covers the map card, so clamp the slice to it
  const x0 = Math.max(48, cx - w / 2), y0 = Math.max(78, cy - h / 2), x1 = Math.min(1268, cx + w / 2), y1 = Math.min(1035, cy + h / 2), [dx, dy] = P([x0, y0]), [ex, ey] = P([x1, y1]); g.drawImage(map, x0 * DPR, y0 * DPR, (x1 - x0) * DPR, (y1 - y0) * DPR, dx, dy, ex - dx, ey - dy);
  const recap = t >= S('h1') - .3, focus = Math.max(win(S('d3'), S('f2') + .4, t, .8), 0);
  // everything outside this branch steps back
  at(win(S('d1'), S('f2') + 1, t, .8) * .38 + (t > S('f6') - .6 && !recap ? .3 : 0), () => { g.fillStyle = '#f4f6f6'; g.fillRect(0, 0, 1920, 1080); });

  // a sensor every few dozen metres
  at(win(S('b3') + 1, S('c1') + .8, t, .5), () => DOTS.forEach((d, i) => { if (i < DOTS.length * cl((t - S('b3') - 1) / 3)) circle(...P(d), 9, AMBER, DARK, 2.5); }));

  // step 1: in, used, escaping
  const lit = win(S('d1') + .5, S('f2') + .6, t, .8); at(lit, () => { const [mx, my] = P(geo.meters.B); PB.forEach(id => { const k = sm(S('d1') + 1.6, S('d1') + 3.6, t); if (k > 0) stroke(part(geo.pipes[id], 0, 1), `rgba(11,127,189,${.95 * k})`, 11); }); stroke([[mx, my], P(geo.nodes.N7.at)], BLUE, 12); });
  at(Math.max(win(S('d1') + 1.2, S('e2'), t), 0), () => { const [x, y] = P(geo.meters.B), r = 46 + 5 * Math.sin(t * 4); circle(x, y, r, '#fff', BLUE, 9); stroke([[x, y], [x + 24, y - 20]], DARK, 6); circle(x, y, 7, DARK); if (t < S('d3')) plate('Water meter', x + 74, y, 40, INK, 'left'); });
  at(win(S('d3') + .4, S('e2'), t), () => HOMES.forEach((q, i) => { if (i < HOMES.length * cl((t - S('d3') - .4) / 1.6)) house(P(q), 15, SKY); }));
  // step 2: six pipes, then loggers, then how far each one dropped
  at(win(S('e1') + .3, S('e2') + .6, t), () => PB.forEach((id, i) => at(sm(S('e1') + .4 + i * .22, S('e1') + .6 + i * .22, t), () => { const [x, y] = along(geo.pipes[id], .5); circle(x, y, 30, DARK, '#fff', 4); text(String(i + 1), x, y + 2, 34, '#fff', 800, 'center'); })));
  const lk = win(S('e2') + .5, S('f2') + .6, t); at(lk, () => NB.forEach((n, i) => at(sm(S('e2') + .5 + i * .18, S('e2') + .8 + i * .18, t), () => {
    const hot = (n === 'N2' && t > S('e4') + 1.2) || (n === 'N5' && t > S('e4') + 2), [x, y] = logger(n, 33, hot ? RED : '#fff'); if (hot) circle(x, y, 46 + 5 * Math.sin(t * 5), null, RED, 7);
    const k = sm(S('e3') + .9, S('e3') + 3.2, t), left = n === 'N7' || n === 'N8', bx = x + (left ? -92 : 62), H0 = 92; if (t > S('e3') && (t < S('e4') + 1.5 || hot)) at(sm(S('e3'), S('e3') + .5, t), () => { box(bx, y - H0 / 2, 30, H0, 6, '#fff', DARK, 3); const lost = H0 * drop[n] / .42 * k; g.fillStyle = BLUE; g.fillRect(bx + 3, y - H0 / 2 + 3 + lost, 24, H0 - 6 - lost); if (lost > 2) { g.fillStyle = 'rgba(226,54,31,.85)'; g.fillRect(bx + 3, y - H0 / 2 + 3, 24, lost); } if (k > .5) { const s = drop[n] < .05 ? 'no drop' : `−${drop[n].toFixed(2)} bar`; g.font = `700 30px ${FONT}`; const tw = g.measureText(s).width, tx = left ? bx - 12 - tw : bx + 42; box(tx - 8, y - 22, tw + 16, 44, 8, 'rgba(255,255,255,.94)'); text(s, tx, y + 1, 30, drop[n] > .3 ? RED : DARK, 700); } });
  })));
  at(win(S('e2') + 1.4, S('e3') + .4, t), () => { const [x, y] = P(geo.nodes.N8.at); plate('Pressure logger', x + 50, y + 62, 38, INK, 'left'); });
  // the leaking pipe, then only one spot on it
  const found = sm(S('e4') + 3.2, S('e4') + 3.8, t); if (found > 0 && !recap) { const s = t > S('g2') - .5 ? sm(S('g2') + .7, S('g2') + 2, t) : 0, f = 80 / 210; at(found, () => { stroke(part(LEAK, lerp(0, f - .012, s), lerp(1, f + .012, s)), RED, 17); if (t < S('f2') + .6) ['N2', 'N5'].forEach(n => logger(n, 33, RED)); }); }
  at(win(S('f1') + .2, S('f2') + .6, t), () => { const [x, y] = along(LEAK, .55); plate('210 m of road', x + 60, y, 46, INK, 'left'); });
  // step 3 result, measured from the corner
  at(win(S('f6') - .2, E('f6') + 1.2, t), () => {
    logger('N2', 36, DARK); logger('N5', 30, '#fff'); for (const m of [61, 122]) { const [x, y] = along(LEAK, m / 210); box(x - 16, y - 16, 32, 32, 7, AMBER, DARK, 4); } const [x1, y1] = along(LEAK, 61 / 210); plate('First sensor', x1 - 44, y1, 34, INK, 'right');
    const [x, y] = along(LEAK, 80 / 210), k = sm(S('f6') + .8, S('f6') + 1.6, t); circle(x, y, 20, RED, '#fff', 5); circle(x, y, 32 + 6 * Math.sin(t * 5), null, RED, 6); at(k, () => { const a = P(LEAK[0]); stroke([[a[0] + 74, a[1]], [x + 74, y]], RED, 7); for (const q of [[a[0] + 74, a[1]], [x + 74, y]]) stroke([[q[0] - 15, q[1]], [q[0] + 15, q[1]]], RED, 7); plate('80 m from the corner', (a[0] + x) / 2 + 104, (a[1] + y) / 2, 46, INK, 'left'); });
  });
  at(win(S('g2') - .4, S('h1') - .2, t), () => { const [x, y] = along(LEAK, 80 / 210); logger('N2', 34, '#fff'); logger('N5', 34, '#fff'); const s = sm(S('g2') + 1.5, S('g2') + 2, t); if (s < .5) plate('The whole road: 210 m', ...along(LEAK, .6).map((v, i) => v + [70, 0][i]), 44, INK, 'left'); else { circle(x, y, 22, RED, '#fff', 5); plate('One small pit', x + 60, y, 50, INK, 'left'); } });
  // recap: the three devices, one after another
  if (recap) at(sm(S('h1') - .3, S('h1') + .3, t), () => {
    const L = E('h1') - S('h1'), a = S('h1') + .1 * L, b = S('h1') + .42 * L, c = S('h1') + .72 * L; stroke([P(geo.meters.B), P(geo.nodes.N7.at)], BLUE, 11); PB.forEach(id => stroke(part(geo.pipes[id], 0, 1), 'rgba(11,127,189,.9)', 10));
    at(sm(a, a + .3, t), () => { const [x, y] = P(geo.meters.B); circle(x, y, 40, '#fff', BLUE, 9); stroke([[x, y], [x + 20, y - 17]], DARK, 6); plate('1  Meters: water is missing', x + 62, y + 46, 38, INK, 'left'); });
    at(sm(b, b + .3, t), () => { NB.forEach(n => logger(n, 28, ['N2', 'N5'].includes(n) ? RED : '#fff')); stroke(part(LEAK, .1, .9), RED, 13); const [x, y] = P(geo.nodes.N5.at); plate('2  Loggers: this pipe', x + 60, y + 58, 38, INK, 'left'); });
    at(sm(c, c + .3, t), () => { const [x, y] = along(LEAK, 80 / 210); circle(x, y, 17, RED, '#fff', 5); circle(x, y, 28 + 5 * Math.sin(t * 5), null, RED, 6); plate('3  Sensors: dig here', x + 58, y, 38, INK, 'left'); });
  });
  text('Map © OpenStreetMap contributors. Simulated readings.', 1890, 1056, 20, '#51636c', 500, 'right');
}
// what goes in = what homes use + what escapes
function ledger(t) {
  at(win(S('d2') + .3, S('e1') + .5, t), () => {
    const x = 1130, y = 130, w = 640, k = sm(S('d3') + 1, S('d3') + 2.4, t), r = sm(S('d4') + .3, S('d4') + .9, t); box(x - 40, y - 60, w + 80, 300, 24, PANEL);
    text('Goes in', x, y - 14, 34, '#c9d6df'); text('3.2 litres a second', x + w, y - 14, 38, INK, 700, 'right'); box(x, y + 20, w, 40, 8, SKY);
    at(sm(S('d3') + .8, S('d3') + 1.2, t), () => { text('Homes use', x, y + 104, 34, '#c9d6df'); text('1.6', x + w / 2 - 14, y + 104, 38, INK, 700, 'right'); box(x, y + 138, w / 2 * k, 40, 8, SKY); });
    at(r, () => { text('Escaping', x + w / 2 + 16, y + 104, 34, '#ff9c8d'); text('1.6', x + w, y + 104, 38, '#ff9c8d', 700, 'right'); g.setLineDash([12, 9]); box(x + w / 2 + 4, y + 138, w / 2 - 4, 40, 8, 'rgba(226,54,31,.55)', '#ff9c8d', 4); g.setLineDash([]); });
  });
}
const Q = ['Is water missing?', 'Which pipe is it?', 'Exactly where?'];
function steps(t) {
  // the plan, one question at a time
  at(win(S('c1') + .3, S('d1') - .1, t, .4), () => { g.fillStyle = 'rgba(7,17,28,.62)'; g.fillRect(0, 0, 1920, 1080); text('LeakLens narrows the search in 3 steps', 960, 220, 58, INK, 700, 'center'); Q.forEach((q, i) => at(sm(S(['c2', 'c3', 'c4'][i]) - .1, S(['c2', 'c3', 'c4'][i]) + .3, t), () => { const y = 350 + i * 150; box(520, y, 880, 118, 24, PANEL, SKY, 3); circle(596, y + 59, 36, BLUE); text(String(i + 1), 596, y + 61, 42, '#fff', 800, 'center'); text(q, 664, y + 61, 50, INK, 700); })); });
  [['d1', 'e1', 0], ['e1', 'f1', 1], ['f2', 'g1', 2]].forEach(([a, b, i]) => at(win(S(a) - .1, S(b) - .1, t, .3), () => { g.font = `700 40px ${FONT}`; const w = g.measureText(Q[i]).width + 250; box(44, 36, w, 78, 39, PANEL); text(`Step ${i + 1} of 3`, 78, 76, 30, SKY, 700); text(Q[i], 246, 76, 40, INK, 700); }));
}

// ------------------------------------------------------------------ 3D
const hit = i => S('f4') + cut.hits[i];
async function d3(name, t) {
  const k = await three(), pr = k.s.project; let u = 0; const draw = o => { k.s.draw(name, o); g.drawImage(k.s.canvas, 0, 0, 1920, 1080); };
  if (name === 'under') { u = t - S('a3') + .5; draw({ u, k: sm(S('a3') + .6, S('a4') + 1.6, t) }); at(win(S('a4') + 1.4, E('a4') + .6, t), () => { const [x, y] = pr(.1, -4.05, .9); stroke([[x + 90, y - 190], [x + 16, y - 34]], INK, 4); plate('Cracked pipe', x + 96, y - 220, 44, INK, 'left'); }); }
  if (name === 'range') {
    u = t - S('b1') + .5; draw({ u }); const n = pr(k.NEAR, -2.3, 1), f = pr(k.FAR, -2.3, 1), y = pr(0, -6.4, 1)[1], l = pr(0, -6.4, 1)[0], c = pr(38 * k.M, -6.4, 1)[0];
    at(sm(S('b1') + .4, S('b1') + .8, t), () => plate('Leak', l, y + 34, 38)); at(sm(S('b1') + 2, S('b1') + 2.4, t), () => plate('This sensor hears it', n[0] + 60, n[1] - 40, 38, '#7be0a5')); at(sm(S('b2') + 1.9, S('b2') + 2.3, t), () => plate('This one hears nothing', f[0] - 40, f[1] - 40, 38, '#ff9c8d'));
    at(sm(S('b2') + 3.4, S('b2') + 3.8, t), () => { const x = lerp(l, c, sm(S('b2') + 3.4, S('b2') + 4.4, t)); stroke([[l, y - 24], [x, y - 24]], AMBER, 7); if (x > c - 2) stroke([[c, y - 44], [c, y - 4]], AMBER, 7); plate('about 40 m', (l + c) / 2 + 60, y + 34, 38, AMBER); });
  }
  if (name === 'kit') {
    const sp = (k.S2 + k.S1) / (cut.hits[1] - cut.hits[0]), leave = hit(0) + k.S1 / sp; u = t - S('f2') + .5; draw({ u, since: t - leave, speed: sp, drop: sm(S('f2') + 1.2, S('f2') + 2.6, t) });
    const a = pr(k.S1, -2.1, 1), b = pr(k.S2, -2.1, 1), y = pr(0, -6.45, 1)[1], ax = pr(k.S1, -5, 1)[0], bx = pr(k.S2, -5, 1)[0], l = pr(0, -5, 1)[0], h1 = sm(hit(0), hit(0) + .12, t), h2 = sm(hit(1), hit(1) + .12, t);
    at(sm(S('f2') + 2.4, S('f2') + 2.8, t) * (1 - h1), () => plate('First sensor', a[0], a[1] - 20, 38)); at(sm(S('f2') + 2.4, S('f2') + 2.8, t) * (1 - h2), () => plate('Second sensor', b[0], b[1] - 20, 38)); at(h1, () => plate('Hears it first', a[0], a[1] - 20, 38, '#7be0a5')); at(h2, () => plate('Hears it later', b[0], b[1] - 20, 38, AMBER));
    at(win(S('f3') + .2, S('f5'), t), () => text('Slowed down', 1884, 60, 30, 'rgba(255,255,255,.85)', 600, 'right'));
    // the stopwatch between the two arrivals
    at(sm(hit(0) - .1, hit(0) + .2, t) * (1 - sm(E('f5') + .2, E('f5') + .6, t)), () => { const ms = Math.round(delayMs * cl((t - hit(0)) / (hit(1) - hit(0)))); box(790, 250, 340, 168, 24, PANEL, h2 > .5 ? AMBER : 'rgba(255,255,255,.4)', 4); text('Delay', 960, 290, 30, '#c9d6df', 600, 'center'); text(`${ms} ms`, 960, 360, 74, h2 > .5 ? AMBER : INK, 800, 'center'); });
    at(sm(S('f5') + 1.9, S('f5') + 2.3, t), () => { const x = lerp(ax, l, sm(S('f5') + 1.9, S('f5') + 2.8, t)); stroke([[ax, y], [x, y]], '#7be0a5', 8); for (const q of [ax, x]) stroke([[q, y - 20], [q, y + 20]], '#7be0a5', 8); plate('19 m', (ax + l) / 2, y - 58, 46, '#7be0a5'); });
  }
}
function phone(t) {
  const u = t - S('g1'), y = lerp(70, 180, sm(1.8, 4.2, u)); g.fillStyle = '#e9eeef'; g.fillRect(0, 0, 1920, 1080); g.drawImage(crew, 740 * DPR, y * DPR, 440 * DPR, 495 * DPR, 960, 0, 960, 1080);
  at(sm(.7, 1.1, u), () => plate('Where to dig', 480, 360, 58)); at(sm(3.1, 3.5, u), () => plate('Which valves to close', 480, 500, 58)); text('LeakLens crew view, simulated job', 480, 640, 28, '#51636c', 500, 'center');
}
function end(t) {
  g.fillStyle = '#07111c'; g.fillRect(0, 0, 1920, 1080); g.font = `800 140px ${FONT}`; const a = g.measureText('Leak').width, b = g.measureText('Lens').width; text('Leak', 960 - (a + b) / 2, 360, 140, '#fff', 800); text('Lens', 960 - (a + b) / 2 + a, 360, 140, SKY, 800); text('Find the leak, not just the loss', 960, 480, 50, INK, 500, 'center'); text('Team Tux, Chennai Institute of Technology. FutureX 2026', 960, 590, 34, '#b9c8d3', 500, 'center');
  text('All readings and results are simulated. 3D scenes are illustrations. Maps © OpenStreetMap contributors.', 960, 800, 24, '#8fa1af', 400, 'center'); const c = Object.keys(pic).map(k => `${credits[k].by.replace(/ from .*/, '') || 'Unknown'} (${credits[k].licence})`); text(`Photos, cropped: ${c.join(', ')}`, 960, 842, 24, '#8fa1af', 400, 'center');
}

// ------------------------------------------------------------------ the running order
const mid = S('a2b') + (E('a2b') - S('a2b')) * .5;
const SCENES = [[0, t => photo('street', t, 6)], [S('a2') - .25, t => photo('tanker', t - S('a2'), 5, [.35, .75])], [S('a2b') - .25, t => photo('tap', t - S('a2b'), 8)], [S('a3') - .3, t => d3('under', t)], [S('a5') - .3, t => photo('trench', t - S('a5'), 5, [.5, .8])], [S('b1') - .4, t => d3('range', t)], [S('b3') - .3, drawMap], [S('f2') - .1, t => d3('kit', t)], [S('f6') - .4, drawMap], [S('g1') - .3, phone], [S('g2') - .4, drawMap], [T.endCard, end]];
const FADE = .55, clipImg = new Map();
async function clip(name, u) { const h = have[name], n = Math.min(h.frames, 1 + Math.max(0, Math.floor(u * 30))), src = `/video/build/clips/${name}/${String(n).padStart(4, '0')}.jpg`; if (!clipImg.has(src)) { clipImg.clear(); clipImg.set(src, await img(src)); } const i = clipImg.get(src), k = Math.max(1920 / i.width, 1080 / i.height); g.drawImage(i, (1920 - i.width * k) / 2, (1080 - i.height * k) / 2, i.width * k, i.height * k); }
function subtitle(t) {
  const c = cut.cues.find(([id]) => t >= S(id) - .05 && t < E(id) + .25); if (!c) return; const size = 42; g.font = `600 ${size}px ${FONT}`;
  // one sentence at a time, shared out by length
  const NB_ = '\u2024', parts = c[1].replace('T. Nagar', `T${NB_}\u00a0Nagar`).match(/[^.?!:]+(?:\.\d[^.?!:]*)*[.?!:]+(?=\s|$)/g).map(s => s.trim().replace(NB_, '.')), len = parts.map(s => s.length), sum = len.reduce((a, b) => a + b), at01 = cl((t - S(c[0])) / (E(c[0]) - S(c[0]))) * sum; let i = 0, acc = len[0]; while (i < parts.length - 1 && at01 >= acc) acc += len[++i];
  const lines = ['']; parts[i].split(' ').forEach(w => { const s = (lines.at(-1) + ' ' + w).trim(); if (g.measureText(s).width > 1300 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = s; });
  const w = Math.max(...lines.map(s => g.measureText(s).width)) + 56, h = lines.length * 58 + 22, y = 1018 - h; box(960 - w / 2, y, w, h, 14, 'rgba(0,0,0,.74)'); lines.forEach((s, j) => text(s, 960, y + 41 + j * 58, size, '#fff', 600, 'center'));
}
window.drawFrame = async t => {
  let i = SCENES.length - 1; while (SCENES[i][0] > t) i--; const paint = async n => { g.setTransform(W / 1920, 0, 0, H / 1080, 0, 0); await SCENES[n][1](t); }; g.globalAlpha = 1; const x = i ? cl((t - SCENES[i][0]) / FADE) : 1;
  if (x < 1) { await paint(i - 1); const main = g, tmp = (window._tmp ??= mk()); g = tmp.getContext('2d'); g.globalAlpha = 1; await paint(i); g = main; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = x * x * (3 - 2 * x); g.drawImage(tmp, 0, 0); g.globalAlpha = 1; } else await paint(i);
  g.setTransform(W / 1920, 0, 0, H / 1080, 0, 0);
  for (const [name, [a, b]] of Object.entries(cut.clips)) if (have[name] && t >= S(a) && t < E(b) + .3) await clip(name, t - S(a));
  if (t < T.endCard) { ledger(t); steps(t); subtitle(t); }
  const f = 1 - sm(0, .7, t) + sm(T.length - .8, T.length, t); if (f > 0) { g.globalAlpha = cl(f); g.fillStyle = '#000'; g.fillRect(0, 0, 1920, 1080); g.globalAlpha = 1; }
};
window.frame = async (t, q = .94) => { await drawFrame(t); return cv.toDataURL('image/jpeg', q).split(',')[1]; };
window.T = T; window.ready = true;
