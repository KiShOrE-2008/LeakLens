// LeakLens: the City main view (all three stages on a 25 km main) and the view switch.
// Schematic main, simulated readings.
(() => {
  "use strict";

  // ---------------------------------------------------------------- View switch
  const viewButtons = {
    main: document.getElementById("view-main-btn"),
    zone: document.getElementById("view-zone-btn")
  };

  function setView(view) {
    document.body.dataset.view = view;
    for (const [name, btn] of Object.entries(viewButtons)) btn.setAttribute("aria-pressed", String(name === view));
    const hash = view === "zone" ? "#zone" : "#main";
    if (location.hash !== hash) history.replaceState(null, "", hash);
    // Charts measure their box when drawn, and a hidden view has no size.
    window.dispatchEvent(new Event("resize"));
  }

  viewButtons.main.addEventListener("click", () => setView("main"));
  viewButtons.zone.addEventListener("click", () => setView("zone"));
  window.addEventListener("hashchange", () => setView(location.hash === "#zone" ? "zone" : "main"));
  setView(location.hash === "#zone" ? "zone" : "main");

  // ---------------------------------------------------------------- Model
  const LENGTH_M = 25000;
  const SPACING_M = 1500;
  const WAVE_MPS = 1000; // assumed pressure-wave speed in a large water main
  const WAVE_SPREAD = 0.05; // the real speed can be up to 5% off
  const ONSET_ERROR_SEC = 0.02; // how well a logger times the start of a pressure drop
  const SOUND_MPS = 1200; // assumed leak-sound speed along the main, for the kit
  const KIT_SPACING_M = 100; // kit hydrophones at air valves and hydrants
  const KIT_CLOCK_ERROR_SEC = 0.0001; // GPS-PPS timing between kit nodes
  const FLOW_LPS = 900; // normal flow along the main
  const METER_ERROR = 0.015; // the two bulk meters together, about 1.5% of the flow
  const NORMAL_GAP_LPS = 2.5; // a healthy main still shows a small, steady gap
  const STEADY_MIN = 30; // loggers wait this long after filling before they listen
  // Example pumping schedule, in minutes after midnight.
  const SUPPLY = [
    { from: 4 * 60 + 30, to: 10 * 60 },
    { from: 16 * 60, to: 20 * 60 + 30 }
  ];

  const loggers = [];
  for (let m = 0; m < LENGTH_M; m += SPACING_M) loggers.push(m);
  loggers.push(LENGTH_M);
  const SECTIONS = loggers.length - 1;

  const dom = {
    svg: document.getElementById("trunk-svg"),
    sectionWrap: document.getElementById("trunk-section-wrap"),
    sectionHeading: document.getElementById("trunk-section-heading"),
    sectionSvg: document.getElementById("trunk-section-svg"),
    traceWrap: document.getElementById("trunk-trace-wrap"),
    traceCanvas: document.getElementById("trunk-trace-canvas"),
    traceNote: document.getElementById("trunk-trace-note"),
    stages: document.getElementById("trunk-stages"),
    where: document.getElementById("trunk-where"),
    headline: document.getElementById("trunk-headline"),
    hint: document.getElementById("trunk-hint"),
    kitBtn: document.getElementById("trunk-kit-btn"),
    m1: document.getElementById("trunk-m1"),
    m2: document.getElementById("trunk-m2"),
    gap: document.getElementById("trunk-gap"),
    allowed: document.getElementById("trunk-allowed"),
    realRow: document.getElementById("trunk-real-row"),
    real: document.getElementById("trunk-real"),
    result: document.getElementById("trunk-result"),
    burstBtn: document.getElementById("trunk-burst-btn"),
    seepBtn: document.getElementById("trunk-seep-btn"),
    clearBtn: document.getElementById("trunk-clear-btn"),
    timeInput: document.getElementById("supply-time-input"),
    timeOut: document.getElementById("supply-time"),
    supplyState: document.getElementById("supply-state"),
    supplyStrip: document.getElementById("supply-strip")
  };

  const COLOR = { ink: "#14252e", muted: "#55676f", line: "#e3e9eb", water: "#0b6fa4", leak: "#c4301c", warn: "#9a5b00" };
  const CHART_FONT = '12px "Segoe UI", "Helvetica Neue", "Noto Sans", Ubuntu, Arial, sans-serif';

  const km = (m) => (m / 1000).toFixed(1);
  const hhmm = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
  const fmt = (n, digits = 1) => n.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const allowedLps = FLOW_LPS * METER_ERROR;
  // "(L m − c m/s × Δt s) ÷ 2", written with + when Δt is negative.
  const formula = (L, c, dt, digits) =>
    `(${fmt(L, 0)} m ${dt < 0 ? "+" : "−"} ${fmt(c, 0)} m/s × ${Math.abs(dt).toFixed(digits)} s) ÷ 2`;

  function gaussian() {
    return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  }

  // Browsers can restore an old slider value on reload; always start with the main full.
  dom.timeInput.value = "390";
  let minutes = 390;
  let event = null; // { kind: "burst" | "seep" | "ignored", ... }

  // ---------------------------------------------------------------- Supply
  // "empty": no supply. "filling": supply on, but not yet steady. "full": loggers listen.
  function supplyState(min) {
    const win = SUPPLY.find((w) => min >= w.from && min < w.to);
    if (!win) {
      const next = SUPPLY.find((w) => w.from > min) || SUPPLY[0];
      return { kind: "empty", next: next.from };
    }
    if (min < win.from + STEADY_MIN) return { kind: "filling", steadyAt: win.from + STEADY_MIN, until: win.to };
    return { kind: "full", until: win.to };
  }

  function drawSupplyStrip() {
    dom.supplyStrip.innerHTML = "";
    const pct = (min) => `${(min / 1440) * 100}%`;
    for (const w of SUPPLY) {
      const fill = document.createElement("span");
      fill.className = "supply-fill";
      fill.style.left = pct(w.from);
      fill.style.width = pct(STEADY_MIN);
      const full = document.createElement("span");
      full.className = "supply-full";
      full.style.left = pct(w.from + STEADY_MIN);
      full.style.width = pct(w.to - w.from - STEADY_MIN);
      dom.supplyStrip.append(fill, full);
    }
    const now = document.createElement("span");
    now.className = "supply-now";
    now.style.left = pct(minutes);
    dom.supplyStrip.append(now);
    for (const h of [0, 6, 12, 18, 24]) {
      const tick = document.createElement("span");
      tick.className = h === 0 ? "supply-tick is-start" : h === 24 ? "supply-tick is-end" : "supply-tick";
      tick.style.left = pct(h * 60);
      tick.textContent = String(h).padStart(2, "0");
      dom.supplyStrip.append(tick);
    }
  }

  function renderSupply() {
    const st = supplyState(minutes);
    dom.timeOut.textContent = hhmm(minutes);
    dom.supplyState.className = `supply-state is-${st.kind}`;
    dom.supplyState.textContent =
      st.kind === "full" ? `Main full: loggers listening until ${hhmm(st.until)}`
      : st.kind === "filling" ? `Filling: loggers start listening at ${hhmm(st.steadyAt)}`
      : `No supply: loggers asleep until ${hhmm(st.next)}`;
    dom.seepBtn.disabled = st.kind !== "full";
    dom.burstBtn.disabled = st.kind === "empty";
    drawSupplyStrip();
  }

  // ---------------------------------------------------------------- Events
  function simulateBurst() {
    const st = supplyState(minutes);
    const atM = 300 + Math.random() * (LENGTH_M - 600);
    if (st.kind === "filling") {
      // While the main fills, pressure swings look just like bursts, so they are not judged.
      event = { kind: "ignored", steadyAt: st.steadyAt };
      render();
      return;
    }
    const lossLps = 40 + Math.random() * 80;
    const trueSpeed = WAVE_MPS * (1 + (Math.random() * 2 - 1) * WAVE_SPREAD);
    const arrival = loggers.map((m) => Math.abs(atM - m) / trueSpeed + gaussian() * ONSET_ERROR_SEC);
    // The two loggers that see the pressure drop first are on either side of the burst.
    const order = arrival.map((t, i) => i).sort((x, y) => arrival[x] - arrival[y]);
    const a = Math.min(order[0], order[1]);
    const b = Math.max(order[0], order[1]);
    const L = loggers[b] - loggers[a];
    const dt = arrival[b] - arrival[a];
    const fromA = Math.min(L, Math.max(0, (L - WAVE_MPS * dt) / 2));
    const errM = Math.ceil(
      2 * Math.hypot((WAVE_MPS * ONSET_ERROR_SEC) / Math.SQRT2, Math.abs(L / 2 - fromA) * (WAVE_SPREAD / Math.sqrt(3)))
    );
    event = {
      kind: "burst", atM, lossLps, a, b, L, dt, fromA, errM,
      arrivalA: arrival[a], arrivalB: arrival[b],
      estM: loggers[a] + fromA, kit: null
    };
    render();
  }

  function simulateSlowLeak() {
    event = { kind: "seep", lossLps: 5 + Math.random() * 25 };
    render();
  }

  function clearEvent() {
    event = null;
    render();
  }

  // Stage 3 on the main: hydrophones at air valves around the Stage 2 estimate. The two
  // loudest neighbours bracket the leak; their GPS-timed recordings give the spot.
  function deployKit() {
    const ev = event;
    if (!ev || ev.kind !== "burst" || ev.kit) return;
    // Cover the Stage 2 estimate with some margin. If Stage 2 was further off than that,
    // the crew hears nothing at the edge and widens the search, so the real spot is included.
    const from = Math.max(loggers[ev.a], Math.min(ev.estM - ev.errM - 150, ev.atM - KIT_SPACING_M));
    const to = Math.min(loggers[ev.b], Math.max(ev.estM + ev.errM + 150, ev.atM + KIT_SPACING_M));
    const positions = [];
    for (let m = from; m < to - 30; m += KIT_SPACING_M) positions.push(m);
    positions.push(to);
    let i = 0;
    while (i < positions.length - 2 && positions[i + 1] < ev.atM) i += 1;
    const posA = positions[i];
    const span = positions[i + 1] - posA;
    // Δt: how much later the leak sound reaches the second node than the first.
    const trueSpeed = SOUND_MPS * (1 + (Math.random() * 2 - 1) * WAVE_SPREAD);
    const distA = ev.atM - posA;
    const distB = posA + span - ev.atM;
    const dt = (distB - distA) / trueSpeed + gaussian() * KIT_CLOCK_ERROR_SEC;
    const fromNode = Math.min(span, Math.max(0, (span - SOUND_MPS * dt) / 2));
    const spotM = posA + fromNode;
    const accuracyM = Math.max(1, Math.ceil(
      2 * Math.hypot((SOUND_MPS * KIT_CLOCK_ERROR_SEC) / 2, Math.abs(span / 2 - fromNode) * (WAVE_SPREAD / Math.sqrt(3)))
    ));
    ev.kit = { positions, i, span: Math.round(span), dt, fromNode, spotM, accuracyM };
    render();
  }

  // ---------------------------------------------------------------- Drawing
  function svgEl(parent, tag, attrs, text) {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  }

  function drawMain() {
    const svg = dom.svg;
    const X0 = 40;
    const X1 = 720;
    const Y = 78;
    const xAt = (m) => X0 + (m / LENGTH_M) * (X1 - X0);
    const st = supplyState(minutes);
    const burst = event && event.kind === "burst" ? event : null;
    svg.innerHTML = "";
    svg.classList.toggle("is-empty", st.kind === "empty");
    if (burst) {
      svgEl(svg, "rect", { class: "trunk-section", x: xAt(loggers[burst.a]), y: Y - 16, width: xAt(loggers[burst.b]) - xAt(loggers[burst.a]), height: 32, rx: 4 });
    }
    svgEl(svg, "line", { class: "trunk-pipe", x1: X0, y1: Y, x2: X1, y2: Y });
    svgEl(svg, "text", { class: "trunk-end", x: X0, y: 20, "text-anchor": "start" }, "Chembarambakkam");
    svgEl(svg, "text", { class: "trunk-end", x: X1, y: 20, "text-anchor": "end" }, "City end");
    [["M1", 0, 12, "start"], ["M2", LENGTH_M, -12, "end"]].forEach(([id, m, dx, anchor]) => {
      svgEl(svg, "line", { class: "trunk-stem", x1: xAt(m), y1: Y - 20, x2: xAt(m), y2: Y });
      svgEl(svg, "rect", { class: "trunk-meter", x: xAt(m) - 7, y: Y - 34, width: 14, height: 14, rx: 3 });
      svgEl(svg, "text", { class: "trunk-label", x: xAt(m) + dx, y: Y - 23, "text-anchor": anchor }, `Meter ${id}`);
    });
    const listening = st.kind === "full";
    loggers.forEach((m, i) => {
      const hit = burst && (i === burst.a || i === burst.b);
      const cls = hit ? "trunk-logger is-hit" : listening ? "trunk-logger" : "trunk-logger is-asleep";
      svgEl(svg, "circle", { class: cls, cx: xAt(m), cy: Y, r: 5 });
      const last = loggers.length - 1;
      if ((i % 2 === 0 && i !== last - 1) || i === last) {
        svgEl(svg, "text", { class: "trunk-km", x: xAt(m), y: Y + 22, "text-anchor": "middle" }, km(m));
      }
    });
    svgEl(svg, "text", { class: "trunk-km", x: X0, y: Y + 44, "text-anchor": "start" },
      `km · ${loggers.length} pressure loggers (circles) · 2 flow meters (squares)` +
      (listening ? "" : " · grey: not listening"));
    if (burst) {
      svgEl(svg, "circle", { class: "trunk-real", cx: xAt(burst.atM), cy: Y, r: 10 });
      svgEl(svg, "circle", { class: "trunk-est", cx: xAt(burst.kit ? burst.kit.spotM : burst.estM), cy: Y, r: 5 });
    }
  }

  // The flagged section, zoomed in: the Stage 2 estimate band, then the kit and its answer.
  function drawSection() {
    const burst = event && event.kind === "burst" ? event : null;
    dom.sectionWrap.hidden = !burst;
    if (!burst) return;
    const svg = dom.sectionSvg;
    const start = loggers[burst.a];
    const X0 = 40;
    const X1 = 720;
    const Y = 62;
    const xAt = (m) => X0 + ((m - start) / burst.L) * (X1 - X0);
    svg.innerHTML = "";
    dom.sectionHeading.textContent =
      `Section L${burst.a + 1}–L${burst.b + 1} (km ${km(start)}–${km(loggers[burst.b])}), zoomed in`;

    const bandFrom = Math.max(start, burst.estM - burst.errM);
    const bandTo = Math.min(loggers[burst.b], burst.estM + burst.errM);
    svgEl(svg, "rect", { class: "section-band", x: xAt(bandFrom), y: Y - 14, width: Math.max(2, xAt(bandTo) - xAt(bandFrom)), height: 28, rx: 3 });
    svgEl(svg, "text", { class: "trunk-km", x: xAt(burst.estM), y: Y - 20, "text-anchor": "middle" }, `Stage 2: ±${burst.errM} m`);
    svgEl(svg, "line", { class: "trunk-pipe", x1: X0, y1: Y, x2: X1, y2: Y });
    for (let m = 0; m <= burst.L; m += 250) {
      svgEl(svg, "text", { class: "trunk-km", x: xAt(start + m), y: Y + 32, "text-anchor": "middle" }, `${m} m`);
    }
    [[burst.a, X0], [burst.b, X1]].forEach(([i, x]) => {
      svgEl(svg, "circle", { class: "trunk-logger is-hit", cx: x, cy: Y, r: 6 });
      svgEl(svg, "text", { class: "trunk-label", x, y: Y - 20, "text-anchor": "middle" }, `L${i + 1}`);
    });
    svgEl(svg, "circle", { class: "trunk-real", cx: xAt(burst.atM), cy: Y, r: 10 });
    if (burst.kit) {
      burst.kit.positions.forEach((m, k) => {
        const x = xAt(m);
        const used = k === burst.kit.i || k === burst.kit.i + 1;
        svgEl(svg, "rect", { class: used ? "kit-node is-used" : "kit-node", x: x - 5, y: Y - 5, width: 10, height: 10, rx: 2 });
        svgEl(svg, "text", { class: "kit-label", x, y: Y + 18, "text-anchor": "middle" }, `K${k + 1}`);
      });
      svgEl(svg, "circle", { class: "trunk-est", cx: xAt(burst.kit.spotM), cy: Y, r: 5 });
    } else {
      svgEl(svg, "circle", { class: "trunk-est", cx: xAt(burst.estM), cy: Y, r: 5 });
    }
    svgEl(svg, "text", { class: "trunk-km", x: X0, y: 112, "text-anchor": "start" },
      burst.kit
        ? "Squares: kit hydrophones at air valves (dark: the pair that located it) · ring: real spot · dot: answer"
        : "Shaded: where Stage 2 says the burst is · ring: real spot · dot: Stage 2 estimate");
  }

  function prepareCanvas(canvas) {
    const parent = canvas.parentElement;
    const cssWidth = Math.max(240, parent.clientWidth || 440);
    const cssHeight = Math.round(Math.min(240, Math.max(170, cssWidth * 0.28)));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    canvas.style.height = `${cssHeight}px`;
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    return { ctx, w: cssWidth, h: cssHeight };
  }

  // Pressure at a logger: steady, then a sharp drop when the burst's pressure wave arrives,
  // with a small ringing afterwards. 250 samples a second, with sensor noise.
  function pressureTrace(baseBar, dropBar, arriveSec, t0, t1, seed) {
    const out = [];
    for (let t = t0; t <= t1; t += 1 / 250) {
      let p = baseBar;
      if (t >= arriveSec) {
        const s = t - arriveSec;
        p -= dropBar * (1 - Math.exp(-s / 0.012));
        p += dropBar * 0.18 * Math.exp(-s / 0.25) * Math.sin(2 * Math.PI * 3.2 * s + seed);
      }
      out.push([t, p + gaussian() * 0.008]);
    }
    return out;
  }

  function drawTrace() {
    const burst = event && event.kind === "burst" ? event : null;
    dom.traceWrap.hidden = !burst;
    if (!burst || document.body.dataset.view !== "main") return;
    const { ctx, w, h } = prepareCanvas(dom.traceCanvas);
    const pad = { left: 46, right: 18, top: 22, bottom: 28 };
    const first = Math.min(burst.arrivalA, burst.arrivalB);
    const last = Math.max(burst.arrivalA, burst.arrivalB);
    const t0 = first - 0.25;
    const t1 = last + 0.6;
    const dropBar = Math.min(1.2, 0.25 + burst.lossLps / 150);
    const series = [
      { label: `L${burst.a + 1}`, color: COLOR.water, data: pressureTrace(4.1, dropBar, burst.arrivalA, t0, t1, 0.4), at: burst.arrivalA },
      { label: `L${burst.b + 1}`, color: COLOR.warn, data: pressureTrace(3.9, dropBar * 0.95, burst.arrivalB, t0, t1, 1.9), at: burst.arrivalB }
    ];
    const pMax = 4.3;
    const pMin = 3.9 - dropBar * 1.25 - 0.1;
    const x = (t) => pad.left + ((t - t0) / (t1 - t0)) * (w - pad.left - pad.right);
    const y = (p) => pad.top + ((pMax - p) / (pMax - pMin)) * (h - pad.top - pad.bottom);

    ctx.font = CHART_FONT;
    ctx.lineWidth = 1;
    for (let p = Math.ceil(pMin * 4) / 4; p <= pMax; p += 0.25) {
      ctx.strokeStyle = COLOR.line;
      ctx.beginPath();
      ctx.moveTo(pad.left, y(p));
      ctx.lineTo(w - pad.right, y(p));
      ctx.stroke();
      ctx.fillStyle = COLOR.muted;
      ctx.textAlign = "right";
      ctx.fillText(p.toFixed(2), pad.left - 6, y(p) + 4);
    }

    for (const s of series) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(x(s.at), pad.top);
      ctx.lineTo(x(s.at), h - pad.bottom);
      ctx.stroke();
      ctx.restore();
      ctx.beginPath();
      s.data.forEach(([t, p], i) => (i === 0 ? ctx.moveTo(x(t), y(p)) : ctx.lineTo(x(t), y(p))));
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.lineWidth = 1;
      ctx.fillStyle = s.color;
      ctx.textAlign = "left";
      ctx.fillText(s.label, pad.left + 4, y(s.data[0][1]) - 6);
    }

    // Δt between the two arrivals.
    const ya = pad.top + 4;
    ctx.strokeStyle = COLOR.ink;
    ctx.beginPath();
    ctx.moveTo(x(first), ya);
    ctx.lineTo(x(last), ya);
    ctx.stroke();
    ctx.fillStyle = COLOR.ink;
    ctx.textAlign = x(last) + 90 < w ? "left" : "right";
    ctx.fillText(`Δt = ${Math.round(Math.abs(burst.dt) * 1000)} ms`, ctx.textAlign === "left" ? x(last) + 6 : x(first) - 6, ya + 4);

    ctx.fillStyle = COLOR.muted;
    ctx.textAlign = "left";
    ctx.fillText("bar · seconds after the burst", pad.left, h - 8);
    ctx.textAlign = "right";
    ctx.fillText(`${t1.toFixed(1)} s`, w - pad.right, h - 8);

    const firstId = burst.arrivalA <= burst.arrivalB ? burst.a : burst.b;
    dom.traceNote.textContent =
      `The pressure wave from the burst reaches L${firstId + 1} first. Both loggers time the drop with GPS, ` +
      `so the gap between the two drops places the burst between them.`;
  }

  // ---------------------------------------------------------------- Result panel
  const STAGE_TITLES = ["Is water missing?", "Which section?", "Exactly where?"];
  const STAGE_MARKS = { done: "✓", stop: "✕" };
  const STAGE_STATUS_TEXT = { done: "done", active: "in progress", todo: "not started", stop: "stopped here" };

  function renderStages(steps) {
    dom.stages.innerHTML = "";
    steps.forEach((step, i) => {
      const li = document.createElement("li");
      li.className = `stage is-${step.status}`;
      if (step.status === "active") li.setAttribute("aria-current", "step");
      const mark = document.createElement("span");
      mark.className = "stage-mark";
      mark.textContent = STAGE_MARKS[step.status] || String(i + 1);
      const body = document.createElement("span");
      body.className = "stage-body";
      const head = document.createElement("span");
      head.className = "stage-title";
      head.textContent = `Stage ${i + 1}: ${STAGE_TITLES[i]}`;
      const status = document.createElement("span");
      status.className = "visually-hidden";
      status.textContent = ` (${STAGE_STATUS_TEXT[step.status]}) `;
      const detail = document.createElement("span");
      detail.className = "stage-detail";
      detail.textContent = step.detail;
      body.append(head, status, detail);
      li.append(mark, body);
      dom.stages.appendChild(li);
    });
  }

  function renderMeters(lossLps) {
    if (supplyState(minutes).kind === "empty") {
      for (const el of [dom.m1, dom.m2, dom.gap]) el.textContent = "0.0 L/s";
      dom.allowed.textContent = "—";
      return 0;
    }
    const gap = NORMAL_GAP_LPS + lossLps;
    dom.m1.textContent = `${fmt(FLOW_LPS)} L/s`;
    dom.m2.textContent = `${fmt(FLOW_LPS - gap)} L/s`;
    dom.gap.textContent = `${fmt(gap)} L/s`;
    dom.allowed.textContent = `${fmt(allowedLps)} L/s`;
    return gap;
  }

  function renderPanel() {
    const st = supplyState(minutes);
    const ev = event;
    dom.kitBtn.classList.add("hidden");
    dom.realRow.classList.add("hidden");
    dom.result.textContent = "";
    const gap = renderMeters(ev && (ev.kind === "burst" || ev.kind === "seep") ? ev.lossLps : 0);

    if (!ev || ev.kind === "ignored") {
      dom.where.textContent = "25 km main, Chembarambakkam to the city";
      if (st.kind === "empty") {
        dom.headline.textContent = "No supply right now";
        dom.hint.textContent = `The main is empty, so there is nothing to measure. Loggers sleep to save battery until ${hhmm(st.next)}.`;
        renderStages([
          { status: "todo", detail: `Paused until ${hhmm(st.next)}` },
          { status: "todo", detail: "Loggers asleep" },
          { status: "todo", detail: "Kit not needed" }
        ]);
        return;
      }
      if (ev && ev.kind === "ignored") {
        dom.headline.textContent = "Surge ignored";
        dom.hint.textContent =
          `The loggers saw a big pressure swing, but the main is still filling and filling surges look just like bursts. ` +
          `They start judging pressure at ${hhmm(ev.steadyAt)}, once it has been steady for ${STEADY_MIN} minutes.`;
        renderStages([
          { status: "todo", detail: "Meters settle while the main fills" },
          { status: "stop", detail: "Ignored: main still filling" },
          { status: "todo", detail: "Kit not needed" }
        ]);
        return;
      }
      dom.headline.textContent = st.kind === "filling" ? "Main is filling" : "Main is normal";
      dom.hint.textContent = st.kind === "filling"
        ? `Loggers start listening at ${hhmm(st.steadyAt)}. Try "Simulate burst" now to see a filling surge ignored.`
        : "Simulate a burst or a slow leak to see what the meters and loggers report.";
      renderStages([
        { status: "todo", detail: `Watching: gap ${fmt(gap)} L/s is inside the meter error` },
        { status: "todo", detail: st.kind === "full" ? `${loggers.length} loggers listening` : "Waiting for steady pressure" },
        { status: "todo", detail: "Kit waits for a flagged section" }
      ]);
      return;
    }

    if (ev.kind === "seep") {
      dom.where.textContent = "25 km main, Chembarambakkam to the city";
      if (gap > allowedLps) {
        dom.headline.textContent = "Water missing somewhere on the main";
        dom.hint.textContent =
          `M1 and M2 differ by ${fmt(gap)} L/s, more than the ${fmt(allowedLps)} L/s meter error, but no logger sees a pressure drop. ` +
          "Slow leaks don't send a pressure wave, so the kit surveys the main section by section.";
        renderStages([
          { status: "done", detail: `Gap ${fmt(gap)} L/s, over the ${fmt(allowedLps)} L/s meter error` },
          { status: "stop", detail: "No pressure drop on any logger" },
          { status: "active", detail: `Kit surveys all ${SECTIONS} sections` }
        ]);
      } else {
        dom.headline.textContent = "Too small to see";
        dom.hint.textContent =
          `A ${fmt(ev.lossLps)} L/s leak keeps the gap at ${fmt(gap)} L/s, inside the ${fmt(allowedLps)} L/s meter error, and makes no pressure drop. ` +
          "This is the honest limit of the system.";
        renderStages([
          { status: "stop", detail: `Gap ${fmt(gap)} L/s is inside the meter error` },
          { status: "todo", detail: "No pressure drop" },
          { status: "todo", detail: "Nothing to send the kit to" }
        ]);
      }
      return;
    }

    // Burst
    const section = `L${ev.a + 1}–L${ev.b + 1}, km ${km(loggers[ev.a])}–${km(loggers[ev.b])}`;
    const stage1 = { status: "done", detail: `Gap ${fmt(gap)} L/s, over the ${fmt(allowedLps)} L/s meter error` };
    const stage2 = { status: "done", detail: `${section}, about ${Math.round(ev.fromA)} m from L${ev.a + 1} (±${ev.errM} m)` };
    dom.where.textContent = `Burst, section ${section}`;
    const stage2Formula =
      `Stage 2: ${formula(ev.L, WAVE_MPS, ev.dt, 3)} = ${Math.round(ev.fromA)} m from L${ev.a + 1}.`;

    if (!ev.kit) {
      dom.headline.textContent = `Suspect section: L${ev.a + 1}–L${ev.b + 1}`;
      dom.hint.textContent =
        `The pressure drop reached L${ev.b + 1} ${Math.round(Math.abs(ev.dt) * 1000)} ms ${ev.dt >= 0 ? "after" : "before"} L${ev.a + 1}. ` +
        `Send the kit to the ±${ev.errM} m stretch around ${Math.round(ev.fromA)} m from L${ev.a + 1}, not the whole ${km(ev.L)} km.`;
      dom.kitBtn.classList.remove("hidden");
      dom.result.textContent = stage2Formula;
      renderStages([stage1, stage2, { status: "active", detail: "Send the portable kit" }]);
      return;
    }

    const kit = ev.kit;
    const fromLogger = Math.round(kit.spotM - loggers[ev.a]);
    dom.headline.textContent = `Dig ${fmt(fromLogger, 0)} m from L${ev.a + 1}`;
    dom.hint.textContent =
      `${kit.positions.length} kit hydrophones at air valves, about ${KIT_SPACING_M} m apart. ` +
      `K${kit.i + 1} and K${kit.i + 2} (${kit.span} m apart) hear the leak; their recordings place it to within about ${kit.accuracyM} m.`;
    dom.realRow.classList.remove("hidden");
    const off = Math.round(Math.abs(kit.spotM - ev.atM));
    dom.real.textContent = off < 1 ? "Under 1 m" : `${off} m (Stage 2 alone: ${Math.round(Math.abs(ev.estM - ev.atM))} m)`;
    dom.result.textContent =
      `${stage2Formula} Stage 3: ${formula(kit.span, SOUND_MPS, kit.dt, 4)} = ` +
      `${Math.round(kit.fromNode)} m from K${kit.i + 1}, so ${fmt(fromLogger, 0)} m from L${ev.a + 1}.`;
    renderStages([stage1, stage2, { status: "done", detail: `Dig ${fmt(fromLogger, 0)} m from L${ev.a + 1}, within about ${kit.accuracyM} m` }]);
  }

  function render() {
    renderSupply();
    drawMain();
    drawSection();
    renderPanel();
    drawTrace();
  }

  // ---------------------------------------------------------------- Wiring
  dom.burstBtn.addEventListener("click", simulateBurst);
  dom.seepBtn.addEventListener("click", simulateSlowLeak);
  dom.clearBtn.addEventListener("click", clearEvent);
  dom.kitBtn.addEventListener("click", deployKit);
  dom.timeInput.addEventListener("input", () => {
    const before = supplyState(minutes).kind;
    minutes = Number(dom.timeInput.value);
    // A change of supply state ends whatever was being shown.
    if (supplyState(minutes).kind !== before) event = null;
    render();
  });
  let resizeRaf = null;
  window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      drawTrace();
    });
  });

  render();
})();
