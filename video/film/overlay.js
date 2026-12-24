// Script v2 text layer for the 60 s cut (SCRIPT-v2.md): title, the three-stage tracker, captions
// and the end card. Drawn in 2D over each finished frame by render.mjs, in output seconds, so
// it stays sharp and does not move with the camera. Sizes are in 1080p units and scaled.
const FONT = '"Noto Sans", "Segoe UI", Bahnschrift, Arial, sans-serif';
const C = { ink: '#e9f4ff', muted: '#a9bccb', done: '#2fbf71', active: '#38b6ff', todo: '#5d6f7d', panel: 'rgba(6,16,30,.78)', edge: 'rgba(120,200,255,.35)' };
const sm = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
// 0 outside [a, b], fading in over the first `f` seconds and out over the last `f`.
const win = (a, b, x, f = 0.45) => sm(a, a + f, x) * (1 - sm(b - f, b, x));

function pill(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// Stage tracker: one pill per stage; done = green with a tick, active = blue, waiting = grey.
const STAGES = [
  { label: 'Is water missing?', on: 10.0, done: 17.4 },
  { label: 'Which section?', on: 26.0, done: 39.0 },
  { label: 'Exactly where?', on: 39.0, done: 46.4 }
];
function tracker(g, t, alpha) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha;
  // Top-left, clear of the meter hologram (top-right) and the A–B measuring line (bottom).
  const w = 262, h = 56, gap = 16, x0 = 48, y = 40;
  STAGES.forEach((s, i) => {
    const x = x0 + i * (w + gap), state = t >= s.done ? 'done' : t >= s.on ? 'active' : 'todo', col = C[state];
    g.fillStyle = C.panel; pill(g, x, y, w, h, 32); g.fill();
    g.lineWidth = state === 'active' ? 4 : 2; g.strokeStyle = state === 'todo' ? C.edge : col; pill(g, x, y, w, h, 32); g.stroke();
    // number or tick in a circle
    const cx = x + 30, cy = y + h / 2; g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2);
    g.fillStyle = state === 'todo' ? 'rgba(93,111,125,.35)' : col; g.fill();
    g.fillStyle = '#fff'; g.font = `700 19px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(state === 'done' ? '✓' : String(i + 1), cx, cy + 1);
    g.textAlign = 'left'; g.font = `${state === 'active' ? 700 : 600} 21px ${FONT}`; g.fillStyle = state === 'todo' ? C.muted : C.ink;
    g.fillText(s.label, x + 56, cy + 1);
  });
  g.restore();
}

function caption(g, text, alpha, y = 960, size = 34, x = 960) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha; g.font = `600 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width + 64, h = size + 34;
  g.fillStyle = C.panel; pill(g, x - w / 2, y - h / 2, w, h, h / 2); g.fill();
  g.strokeStyle = C.edge; g.lineWidth = 2; pill(g, x - w / 2, y - h / 2, w, h, h / 2); g.stroke();
  g.fillStyle = C.ink; g.fillText(text, x, y + 1);
  g.restore();
}

function title(g, alpha) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.shadowColor = 'rgba(0,0,0,.65)'; g.shadowBlur = 24;
  g.font = `800 120px ${FONT}`; g.fillStyle = '#ffffff'; g.fillText('Leak', 960 - g.measureText('Lens').width / 2, 430);
  g.fillStyle = '#38b6ff'; g.fillText('Lens', 960 + g.measureText('Leak').width / 2, 430);
  g.font = `italic 500 44px ${FONT}`; g.fillStyle = C.ink; g.fillText('Find the leak, not just the loss', 960, 530);
  g.restore();
}

function endCard(g, alpha) {
  if (alpha <= 0) return;
  g.save(); g.globalAlpha = alpha; g.fillStyle = '#050b16'; g.fillRect(0, 0, 1920, 1080);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `800 132px ${FONT}`; const a = g.measureText('Leak').width, b = g.measureText('Lens').width;
  g.fillStyle = '#ffffff'; g.fillText('Leak', 960 - b / 2, 420); g.fillStyle = '#38b6ff'; g.fillText('Lens', 960 + a / 2, 420);
  g.font = `italic 500 48px ${FONT}`; g.fillStyle = C.ink; g.fillText('Find the leak, not just the loss', 960, 530);
  g.font = `600 34px ${FONT}`; g.fillStyle = C.muted;
  g.fillText('Team Tux  ·  Chennai Institute of Technology  ·  FutureX 2026', 960, 650);
  g.font = `400 24px ${FONT}`; g.fillStyle = 'rgba(169,188,203,.8)';
  g.fillText('Stylised film; results shown are from simulation. Map data © OpenStreetMap contributors.', 960, 960);
  g.restore();
}

// t = output seconds of the 60 s cut (0-64). `cut60` is false for the 40 s film, which keeps no text layer.
window.drawOverlay = (g, t, W, H, cut60) => {
  if (!cut60) return;
  g.save(); g.scale(W / 1920, H / 1080);
  title(g, win(0.5, 4.8, t, 0.6));
  tracker(g, t, win(9.6, 56.4, t, 0.5));
  caption(g, 'Loggers judge pressure only when the pipe is full: no false alarms from filling surges', win(32.2, 38.4, t), 140, 28);
  caption(g, 'Dig spot within about 1 m (simulated)', win(46.6, 50.4, t));
  caption(g, 'About 20 fixed devices watch a 23 km main', win(51.0, 56.0, t), 960, 30);
  endCard(g, sm(59.6, 60.6, t));
  g.restore();
};
