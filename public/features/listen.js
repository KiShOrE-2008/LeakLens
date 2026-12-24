// LeakLens: "Listen to the leak". Plays the hiss each kit node hears and lets the user
// slide one recording over the other until they line up, which is what the kit's
// cross-correlation does automatically. The recordings are simulated from the located leak.
(() => {
  "use strict";

  const Zone = window.LeakLensZone;
  if (!Zone) return;

  const RATE = 16000; // samples a second for the picture and the match
  const WINDOW_S = 0.25;
  const row = document.getElementById("listen-row");
  const dialog = document.getElementById("listen-dialog");
  const canvas = document.getElementById("listen-canvas");
  const shift = document.getElementById("listen-shift");
  const result = document.getElementById("listen-result");
  const meter = document.getElementById("listen-meter-fill");
  const explain = document.getElementById("listen-explain");

  let inc = null; // the located leak (Zone.incident())
  let rec = null; // { a, b, delaySamples, gains, key }

  // ---------------------------------------------------------------- Simulated recordings
  // Small seeded random generator, so one leak always sounds and looks the same.
  function rng(seed) {
    let t = seed >>> 0;
    return () => {
      t = (t + 0x6d2b79f5) >>> 0;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  const gauss = (rand) => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

  // Hiss with a "gurgle": band-passed noise whose loudness swells in short bursts.
  function leakHiss(n, rate, rand) {
    const out = new Float32Array(n);
    // Two-pole band-pass around 700 Hz.
    const f = 700 / rate;
    const r = 0.93;
    const c1 = 2 * r * Math.cos(2 * Math.PI * f);
    const c2 = -r * r;
    let y1 = 0;
    let y2 = 0;
    const bumps = [];
    for (let t = 0; t < n; t += rate * (0.012 + rand() * 0.03)) bumps.push({ at: t, w: rate * (0.0015 + rand() * 0.004), h: 0.5 + rand() * 1.8 });
    let bi = 0;
    for (let i = 0; i < n; i++) {
      const y = gauss(rand) + c1 * y1 + c2 * y2;
      y2 = y1;
      y1 = y;
      while (bi < bumps.length - 1 && bumps[bi + 1].at < i - 3 * bumps[bi + 1].w) bi++;
      let env = 0.12;
      for (let k = Math.max(0, bi - 2); k < Math.min(bumps.length, bi + 4); k++) {
        const d = (i - bumps[k].at) / bumps[k].w;
        env += bumps[k].h * Math.exp(-d * d);
      }
      out[i] = y * env * 0.12;
    }
    return out;
  }

  function gainsFor(i) {
    const dA = i.distFromAnchorM;
    const dB = i.spanM - dA;
    const g = (d) => Math.exp(-d / (i.rangeM * 1.5));
    const top = Math.max(g(dA), g(dB));
    return [Math.max(0.3, g(dA) / top), Math.max(0.3, g(dB) / top)];
  }

  // a: node A's recording, b: node B's, the same hiss arriving delaySamples later at B.
  function makeRecordings(i) {
    const rand = rng(i.id * 7919 + Math.round(i.spanM));
    const n = Math.round(RATE * WINDOW_S);
    const delay = Math.round((i.deltaMs / 1000) * RATE);
    const pad = Math.abs(delay) + 8;
    const hiss = leakHiss(n + 2 * pad, RATE, rand);
    const [gA, gB] = gainsFor(i);
    const a = new Float32Array(n);
    const b = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      a[k] = gA * hiss[k + pad] + 0.05 * gauss(rand);
      b[k] = gB * hiss[k + pad - delay] + 0.05 * gauss(rand);
    }
    return { a, b, envA: envelope(a), envB: envelope(b), delaySamples: delay, gains: [gA, gB], key: `${i.id}:${i.spanM}:${i.deltaMs}` };
  }

  // Loudness over time (moving average of |x| over about 2 ms), for the picture.
  function envelope(x) {
    const w = Math.round(RATE * 0.002);
    const out = new Float32Array(x.length);
    let sum = 0;
    for (let k = 0; k < x.length; k++) {
      sum += Math.abs(x[k]);
      if (k >= w) sum -= Math.abs(x[k - w]);
      out[k] = sum / Math.min(k + 1, w);
    }
    let peak = 0;
    for (const v of out) if (v > peak) peak = v;
    for (let k = 0; k < out.length; k++) out[k] /= peak || 1;
    return out;
  }

  // How well b, moved back by lag samples, matches a (0 to 1).
  function match(lag) {
    const { a, b } = rec;
    let sum = 0;
    let ea = 0;
    let eb = 0;
    for (let k = 0; k < a.length; k++) {
      const j = k + lag;
      if (j < 0 || j >= b.length) continue;
      sum += a[k] * b[j];
      ea += a[k] * a[k];
      eb += b[j] * b[j];
    }
    return Math.max(0, sum / (Math.sqrt(ea * eb) || 1));
  }

  // ---------------------------------------------------------------- Picture and readout
  const fmtMs = (ms) => `${Math.abs(ms) < 10 ? Math.abs(ms).toFixed(2) : Math.abs(ms).toFixed(1)} ms`;

  // Loudness outline, mirrored around the middle line.
  function drawTrace(ctx, env, offset, y, h, w, color) {
    const n = env.length;
    ctx.fillStyle = color;
    for (let x = 0; x < w; x++) {
      const from = Math.floor((x / w) * n);
      const to = Math.max(from + 1, Math.floor(((x + 1) / w) * n));
      let hi = 0;
      for (let k = from; k < to; k++) {
        const j = k + offset;
        if (j >= 0 && j < n && env[j] > hi) hi = env[j];
      }
      const half = Math.max(0.5, hi * (h / 2 - 2));
      ctx.fillRect(x, y + h / 2 - half, 1, half * 2);
    }
  }

  function draw() {
    if (!rec) return;
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || 600;
    const h = canvas.clientHeight || 200;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const lag = Math.round((Number(shift.value) / 1000) * RATE);
    const rowH = (h - 34) / 2;
    const labelW = 46;
    ctx.font = '600 12px "Segoe UI", "Noto Sans", Arial, sans-serif';
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#14252e";
    ctx.fillText(inc.anchorNodeId, 6, 6 + rowH / 2);
    ctx.fillText(inc.partnerNodeId, 6, 22 + rowH * 1.5);
    ctx.save();
    ctx.translate(labelW, 0);
    const tw = w - labelW - 6;
    ctx.fillStyle = "#f1f4f3";
    ctx.fillRect(0, 6, tw, rowH);
    ctx.fillRect(0, 22 + rowH, tw, rowH);
    drawTrace(ctx, rec.envA, 0, 6, rowH, tw, "#0b6fa4");
    drawTrace(ctx, rec.envB, lag, 22 + rowH, rowH, tw, "#c4301c");
    ctx.restore();
    ctx.fillStyle = "#55676f";
    ctx.font = '11px "Segoe UI", "Noto Sans", Arial, sans-serif';
    ctx.fillText(`${Math.round(WINDOW_S * 1000)} ms of sound`, labelW, h - 8);
  }

  function readout() {
    if (!rec) return;
    const ms = Number(shift.value);
    const lag = Math.round((ms / 1000) * RATE);
    const m = match(lag);
    const best = match(rec.delaySamples);
    const score = Math.round((m / (best || 1)) * 100);
    meter.style.width = `${Math.min(100, score)}%`;
    const lined = Math.abs(lag - rec.delaySamples) <= 1;
    dialog.classList.toggle("is-matched", lined);
    if (lined) {
      const first = inc.deltaMs >= 0 ? inc.anchorNodeId : inc.partnerNodeId;
      const second = inc.deltaMs >= 0 ? inc.partnerNodeId : inc.anchorNodeId;
      result.textContent =
        `Lined up. ${first} heard it ${fmtMs(inc.deltaMs)} before ${second}, so the leak is ` +
        `${Math.round(inc.distFromAnchorM)} m from ${inc.anchorNodeId}: (${inc.spanM} m − ${inc.speed} m/s × ${(inc.deltaMs / 1000).toFixed(4)} s) ÷ 2.`;
    } else {
      result.textContent = `Shift ${ms >= 0 ? "+" : "−"}${fmtMs(ms)} · match ${score}%. ${score > 60 ? "Close, keep going." : "Slide until the bursts line up."}`;
    }
    draw();
  }

  // ---------------------------------------------------------------- Sound
  let actx = null;
  let playing = null; // { which, nodes, timer }

  function stop() {
    if (!playing) return;
    clearTimeout(playing.timer);
    for (const n of playing.nodes) try { n.stop(); } catch (_) { /* already stopped */ }
    playing = null;
    setPlayingUi(null);
  }

  function setPlayingUi(which) {
    document.querySelectorAll(".listen-btn").forEach((btn) => btn.classList.toggle("is-playing", btn.dataset.play === which));
  }

  function play(which) {
    if (!inc) return;
    const was = playing && playing.which;
    stop();
    if (was === which) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = actx || new AC();
    if (actx.state === "suspended") actx.resume();
    const rate = actx.sampleRate;
    const secs = 2.6;
    const rand = rng(inc.id * 104729);
    const hiss = leakHiss(Math.round(rate * secs), rate, rand);
    const buf = actx.createBuffer(1, hiss.length, rate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < hiss.length; i++) {
      const fade = Math.min(1, i / (rate * 0.15), (hiss.length - i) / (rate * 0.3));
      ch[i] = hiss[i] * fade * 1.6;
    }
    const [gA, gB] = gainsFor(inc);
    const t0 = actx.currentTime + 0.05;
    const nodes = [];
    const out = actx.createGain();
    out.gain.value = 0.9;
    out.connect(actx.destination);
    const source = (gain, delaySec, pan) => {
      const src = actx.createBufferSource();
      src.buffer = buf;
      const g = actx.createGain();
      g.gain.value = gain;
      src.connect(g);
      let last = g;
      if (actx.createStereoPanner && pan !== 0) {
        const p = actx.createStereoPanner();
        p.pan.value = pan;
        last.connect(p);
        last = p;
      }
      last.connect(out);
      src.start(t0 + delaySec);
      nodes.push(src);
    };
    if (which === "a") source(gA, 0, 0);
    if (which === "b") source(gB, 0, 0);
    if (which === "both") {
      // Left ear = first node, right ear = second; the later one starts later.
      const d = Math.abs(inc.deltaMs) / 1000;
      source(gA * 0.8, inc.deltaMs >= 0 ? 0 : d, -1);
      source(gB * 0.8, inc.deltaMs >= 0 ? d : 0, 1);
    }
    playing = { which, nodes, timer: setTimeout(stop, (secs + 0.3) * 1000) };
    setPlayingUi(which);
  }

  // ---------------------------------------------------------------- Wiring
  function refresh() {
    const next = Zone.incident();
    row.hidden = !next;
    if (!next) {
      if (inc) stop();
      inc = null;
      rec = null;
      if (dialog.open) dialog.close();
      return;
    }
    inc = next;
    document.querySelectorAll('[data-name="a"]').forEach((el) => (el.textContent = inc.anchorNodeId));
    document.querySelectorAll('[data-name="b"]').forEach((el) => (el.textContent = inc.partnerNodeId));
    const key = `${inc.id}:${inc.spanM}:${inc.deltaMs}`;
    if (!rec || rec.key !== key) {
      rec = makeRecordings(inc);
      const maxMs = Math.max(2, Math.ceil(((inc.spanM / inc.speed) * 1000) * 1.1));
      shift.min = String(-maxMs);
      shift.max = String(maxMs);
      shift.step = maxMs > 40 ? "0.1" : "0.05";
      shift.value = "0";
      explain.textContent =
        `Kit nodes ${inc.anchorNodeId} and ${inc.partnerNodeId} are ${inc.spanM} m apart on ${inc.street}. ` +
        `The leak's hiss reaches the nearer node first. Slide ${inc.partnerNodeId}'s recording until its bursts sit under ${inc.anchorNodeId}'s.`;
      if (dialog.open) readout();
    }
  }

  document.addEventListener("leaklens:zone", refresh);
  document.addEventListener("click", (e) => {
    const btn = e.target.closest && e.target.closest(".listen-btn");
    if (btn) play(btn.dataset.play);
  });
  document.getElementById("listen-open").addEventListener("click", () => {
    if (!inc) return;
    dialog.showModal();
    readout();
  });
  document.getElementById("listen-close").addEventListener("click", () => dialog.close());
  document.getElementById("listen-solve").addEventListener("click", () => {
    shift.value = String((rec.delaySamples / RATE) * 1000);
    readout();
  });
  dialog.addEventListener("close", stop);
  shift.addEventListener("input", readout);
  window.addEventListener("resize", () => dialog.open && draw());
  refresh();
})();
