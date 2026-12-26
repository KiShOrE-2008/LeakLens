// LeakLens: the City view (all three stages on the trunk main from Chembarambakkam, drawn on
// real main roads, plus the city's street zones) and the view switch. Simulated readings.
(() => {
  "use strict";

  // ---------------------------------------------------------------- View switch
  const viewButtons = {
    main: document.getElementById("view-main-btn"),
    zone: document.getElementById("view-zone-btn"),
    crew: document.getElementById("view-crew-btn"),
    impact: document.getElementById("view-impact-btn")
  };
  const viewFromHash = () => ({ "#zone": "zone", "#crew": "crew", "#impact": "impact" })[location.hash] || "main";

  function setView(view) {
    document.body.dataset.view = view;
    for (const [name, btn] of Object.entries(viewButtons)) btn.setAttribute("aria-pressed", String(name === view));
    const hash = `#${view}`;
    if (location.hash !== hash) history.replaceState(null, "", hash);
    // Charts measure their box when drawn, and a hidden view has no size.
    window.dispatchEvent(new Event("resize"));
  }

  for (const [name, btn] of Object.entries(viewButtons)) btn.addEventListener("click", () => setView(name));
  window.addEventListener("hashchange", () => setView(viewFromHash()));
  setView(viewFromHash());

  // ---------------------------------------------------------------- Model
  // The main follows an assumed route along real main roads (city-data.js).
  const CITY = window.LEAKLENS_CITY;
  const ROUTE = CITY.route.map(([lat, lng]) => ({ lat, lng }));
  function haversine(a, b) {
    const R = 6371000;
    const t = Math.PI / 180;
    const x = Math.sin(((b.lat - a.lat) * t) / 2) ** 2 +
      Math.cos(a.lat * t) * Math.cos(b.lat * t) * Math.sin(((b.lng - a.lng) * t) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  ROUTE.forEach((p, i) => { p.m = i === 0 ? 0 : ROUTE[i - 1].m + haversine(ROUTE[i - 1], p); });
  const LENGTH_M = Math.round(ROUTE[ROUTE.length - 1].m);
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
  const loggerName = (i) => `L${i + 1}`;

  // Web Mercator into the city map's box, matching city-data.js.
  const mercX = (lng) => (lng + 180) / 360;
  const mercY = (lat) => {
    const s = Math.sin((lat * Math.PI) / 180);
    return 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI);
  };
  const cityScale = CITY.width / (mercX(CITY.bounds.east) - mercX(CITY.bounds.west));
  const cityXY = (lat, lng) => ({
    x: (mercX(lng) - mercX(CITY.bounds.west)) * cityScale,
    y: (mercY(lat) - mercY(CITY.bounds.north)) * cityScale
  });
  ROUTE.forEach((p) => Object.assign(p, cityXY(p.lat, p.lng)));

  // The point `m` metres along the main.
  function pointAt(m) {
    const target = Math.max(0, Math.min(LENGTH_M, m));
    let i = 1;
    while (i < ROUTE.length - 1 && ROUTE[i].m < target) i += 1;
    const a = ROUTE[i - 1];
    const b = ROUTE[i];
    const t = (target - a.m) / Math.max(1e-6, b.m - a.m);
    const lat = a.lat + (b.lat - a.lat) * t;
    const lng = a.lng + (b.lng - a.lng) * t;
    return { lat, lng, ...cityXY(lat, lng) };
  }

  // Street zones (DMAs) shown on the city map. T. Nagar is the live zone in this prototype;
  // the others carry sample numbers only.
  const labelAt = Object.fromEntries(CITY.labels.map((l) => [l.name, l]));
  const ZONES = [
    { name: "T. Nagar", live: true },
    { name: "Mylapore", lostKld: 410, nrw: 34 },
    { name: "Anna Nagar", lostKld: 260, nrw: 26 },
    { name: "Velachery", lostKld: 220, nrw: 27 },
    { name: "Koyambedu", lostKld: 120, nrw: 19 },
    { name: "Valasaravakkam", lostKld: 90, nrw: 18 },
    { name: "Adyar", lostKld: 70, nrw: 17 },
    { name: "Porur", lostKld: 60, nrw: 15 }
  ].map((z) => ({ ...z, ...labelAt[z.name] }));
  const zoneStatus = (nrw) => (nrw >= 30 ? "alert" : nrw >= 22 ? "watch" : "normal");

  // Devices on the main, for the Devices tab.
  const MAIN_DEVICES = [
    { id: "M1", where: "Bulk meter, Chembarambakkam end" },
    ...loggers.map((m, i) => ({
      id: loggerName(i),
      where: `Air valve, km ${(m / 1000).toFixed(1)}`,
      special: i === 11 ? "low-battery" : i === 6 ? "4g" : undefined
    })),
    { id: "M2", where: "Bulk meter, T. Nagar inlet" }
  ];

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
    supplyStrip: document.getElementById("supply-strip"),
    supplyTicks: document.getElementById("supply-ticks"),
    supplyBubble: document.getElementById("supply-bubble"),
    supplyTrack: document.querySelector(".supply-track"),
    supplyPlay: document.getElementById("supply-play"),
    supplyPlayLabel: document.getElementById("supply-play-label"),
    supplyJumps: [...document.querySelectorAll(".supply-jump")],
    lead: document.getElementById("main-lead"),
    savedRow: document.getElementById("trunk-saved-row"),
    saved: document.getElementById("trunk-saved"),
    foundRow: document.getElementById("trunk-found-row"),
    found: document.getElementById("trunk-found"),
    warn: document.getElementById("trunk-warn"),
    woBtn: document.getElementById("trunk-wo-btn"),
    tabs: document.getElementById("main-tabs"),
    burstEmpty: document.getElementById("main-burst-empty"),
    historyCanvas: document.getElementById("logger-history-canvas"),
    historyHeading: document.getElementById("logger-history-heading"),
    loggerSelect: document.getElementById("logger-select"),
    gapCanvas: document.getElementById("gap-trend-canvas"),
    gapNote: document.getElementById("gap-trend-note"),
    zonesTbody: document.getElementById("zones-tbody"),
    healthGrid: document.getElementById("main-health-grid"),
    healthIssues: document.getElementById("main-health-issues"),
    healthSummary: document.getElementById("main-health-summary")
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
  let eventCount = 0;
  let selectedLogger = 0;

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

  // Supply timeline: the schedule bands sit inside the slider track; drawn once.
  const SUPPLY_NAMES = ["Morning supply", "Evening supply"];
  const supplyBands = [];
  const pct = (min) => `${(min / 1440) * 100}%`;
  const dur = (m) => {
    const h = Math.floor(m / 60);
    const r = m % 60;
    return h && r ? `${h} h ${r} min` : h ? `${h} h` : `${r} min`;
  };
  function buildSupplyTrack() {
    dom.supplyStrip.innerHTML = "";
    SUPPLY.forEach((w, i) => {
      const fill = document.createElement("span");
      fill.className = "supply-fill";
      fill.style.left = pct(w.from);
      fill.style.width = pct(STEADY_MIN);
      const full = document.createElement("span");
      full.className = "supply-full";
      full.style.left = pct(w.from + STEADY_MIN);
      full.style.width = pct(w.to - w.from - STEADY_MIN);
      const label = document.createElement("span");
      label.className = "supply-band-label";
      label.textContent = `${SUPPLY_NAMES[i] || "Supply"} ${hhmm(w.from)}–${hhmm(w.to)}`;
      full.append(label);
      dom.supplyStrip.append(fill, full);
      supplyBands.push({ w, fill, full });
    });
    dom.supplyTicks.innerHTML = "";
    for (let h = 0; h <= 24; h += 3) {
      const tick = document.createElement("span");
      tick.className = h === 0 ? "supply-tick is-start" : h === 24 ? "supply-tick is-end" : "supply-tick";
      tick.style.left = pct(h * 60);
      tick.textContent = String(h).padStart(2, "0");
      dom.supplyTicks.append(tick);
    }
  }

  function renderSupply() {
    const st = supplyState(minutes);
    dom.timeOut.textContent = hhmm(minutes);
    dom.supplyBubble.textContent = hhmm(minutes);
    dom.supplyBubble.style.setProperty("--pos", String(minutes / 1435));
    dom.supplyState.className = `supply-pill is-${st.kind}`;
    const nextIn = st.kind === "empty" ? (st.next - minutes + 1440) % 1440 : 0;
    dom.supplyState.innerHTML = "";
    const strong = document.createElement("strong");
    const rest = document.createElement("span");
    if (st.kind === "full") {
      strong.textContent = "Listening";
      rest.textContent = ` · ${dur(st.until - minutes)} left (until ${hhmm(st.until)})`;
    } else if (st.kind === "filling") {
      strong.textContent = "Filling";
      rest.textContent = ` · steady in ${dur(st.steadyAt - minutes)} (${hhmm(st.steadyAt)})`;
    } else {
      strong.textContent = "No supply";
      rest.textContent = ` · next at ${hhmm(st.next)} (in ${dur(nextIn)})`;
    }
    dom.supplyState.append(strong, rest);
    for (const b of supplyBands) {
      const inFill = minutes >= b.w.from && minutes < b.w.from + STEADY_MIN;
      const inFull = minutes >= b.w.from + STEADY_MIN && minutes < b.w.to;
      b.fill.classList.toggle("is-now", inFill);
      b.full.classList.toggle("is-now", inFull);
    }
    // A jump chip is lit while the time is in the part of the day it jumps to.
    const part = (m) => {
      const i = SUPPLY.findIndex((w) => m >= w.from && m < w.to);
      if (i >= 0) return `supply-${i}`;
      return m < SUPPLY[0].from || m >= SUPPLY[SUPPLY.length - 1].to ? "night" : "between";
    };
    for (const j of dom.supplyJumps) j.classList.toggle("is-current", part(Number(j.dataset.jump)) === part(minutes));
    dom.seepBtn.disabled = st.kind !== "full";
    dom.burstBtn.disabled = st.kind === "empty";
  }

  // Changing the time: a change of supply state ends whatever was being shown.
  function setMinutes(min) {
    const before = supplyState(minutes).kind;
    minutes = ((Math.round(min / 5) * 5) % 1440 + 1440) % 1440;
    if (minutes > 1435) minutes = 0;
    dom.timeInput.value = String(minutes);
    if (supplyState(minutes).kind !== before) event = null;
    render();
  }

  // Play a whole day in about 24 seconds (5 simulated minutes per step).
  let playTimer = null;
  function setPlaying(on) {
    if (on === Boolean(playTimer)) return;
    if (on) {
      playTimer = setInterval(() => {
        if (document.body.dataset.view !== "main" || document.hidden) return;
        setMinutes(minutes + 5);
      }, 85);
    } else {
      clearInterval(playTimer);
      playTimer = null;
    }
    dom.supplyPlay.setAttribute("aria-pressed", String(on));
    dom.supplyPlayLabel.textContent = on ? "Pause" : "Play day";
    dom.supplyTrack.classList.toggle("is-playing", on);
  }

  // ---------------------------------------------------------------- Events
  // atM fixes where the burst is (for the guided demo); otherwise it is random.
  function simulateBurst(atMFixed) {
    const st = supplyState(minutes);
    const atM = typeof atMFixed === "number" ? atMFixed : 300 + Math.random() * (LENGTH_M - 600);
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
    eventCount += 1;
    selectedLogger = a;
    event = {
      kind: "burst", id: eventCount, minute: minutes, atM, lossLps, a, b, L, dt, fromA, errM,
      arrivalA: arrival[a], arrivalB: arrival[b],
      estM: loggers[a] + fromA, kit: null
    };
    selectMainTab("burst");
    resetCityMap(); // so the burst is in view
    startWave(event);
    render();
  }

  function simulateSlowLeak() {
    eventCount += 1;
    // A slow leak grows over several days before the meters can tell it from normal.
    event = { kind: "seep", id: eventCount, lossLps: 5 + Math.random() * 25, startedDaysAgo: 5 + Math.floor(Math.random() * 3) };
    selectMainTab("trend");
    render();
  }

  function clearEvent() {
    if (event && event.id) window.LeakLensOps.closeByKey(`main-${event.id}`);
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

  // The saved map is taller than one view. Show a slice of it, centred on the main and the
  // zones: 406 units tall normally, or as tall as the box on the one-screen layout.
  const VIEW_FIT = window.matchMedia("(min-width: 1400px) and (min-height: 760px)");
  let viewY = 0;
  let viewH = 406;
  function fitCityView() {
    let h = 406;
    const box = dom.svg.parentElement.parentElement;
    if (VIEW_FIT.matches && box && box.clientWidth > 0 && box.clientHeight > 0) {
      h = Math.round((CITY.width * box.clientHeight) / box.clientWidth);
    }
    viewH = Math.max(300, Math.min(CITY.height, h));
    const ys = [...ROUTE.map((p) => p.y), ...ZONES.map((z) => cityXY(z.lat, z.lng).y)];
    let centre = (Math.min(...ys) + Math.max(...ys)) / 2;
    // The toolbar and legend lie over the map, so centre in the space left between them.
    // On a small map the legend is beside the zones instead (styles.css), so nothing to clear.
    if (h !== 406 && box.clientWidth > 900) {
      const covered = (sel) => box.querySelector(sel).offsetHeight;
      centre += ((covered(".map-foot") - covered(".map-tools")) / 2) * (CITY.width / box.clientWidth);
    }
    viewY = Math.max(0, Math.min(CITY.height - viewH, Math.round(centre - viewH / 2)));
    dom.svg.setAttribute("viewBox", `0 ${viewY} ${CITY.width} ${viewH}`);
  }

  // ---- The pressure wave of a burst, shown in slow motion on the map ----
  // It leaves the burst both ways along the main; the two loggers it reaches first light up.
  const FLOW_CYCLE_MS = 1600; // same as the .city-flow animation in styles.css
  const WAVE_SLOWDOWN = 4;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  let wave = null;

  function startWave(ev) {
    if (wave) wave.g.remove();
    wave = null;
    if (calm.matches || document.body.dataset.view !== "main") return;
    wave = { ev, t0: performance.now(), sec: 0, g: document.createElementNS("http://www.w3.org/2000/svg", "g") };
    requestAnimationFrame(waveFrame);
  }
  const waveReached = (arrivalSec) => !wave || wave.sec >= arrivalSec;

  function routePart(from, to) {
    const pts = [pointAt(from), ...ROUTE.filter((p) => p.m > from && p.m < to), pointAt(to)].map(onMap);
    return pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("");
  }

  function waveFrame() {
    if (!wave) return;
    const { ev, g } = wave;
    const last = Math.max(ev.arrivalA, ev.arrivalB);
    const end = last + 0.8; // seconds of real time
    const before = wave.sec;
    wave.sec = (performance.now() - wave.t0) / 1000 / WAVE_SLOWDOWN;
    // Over, cleared, or the kit has already been sent.
    if (event !== ev || ev.kit || wave.sec > end) {
      g.remove();
      wave = null;
      drawMain();
      return;
    }
    // A logger lights up as the wave gets there.
    if ([ev.arrivalA, ev.arrivalB].some((t) => before < t && wave.sec >= t)) drawMain();
    const from = Math.max(0, ev.atM - WAVE_MPS * wave.sec);
    const to = Math.min(LENGTH_M, ev.atM + WAVE_MPS * wave.sec);
    g.replaceChildren();
    g.setAttribute("class", "city-wave");
    g.setAttribute("opacity", Math.min(1, (end - wave.sec) / 0.3).toFixed(2));
    svgEl(g, "path", { d: routePart(from, to) });
    for (const m of [from, to]) {
      const p = onMap(pointAt(m));
      svgEl(g, "circle", { cx: p.x, cy: p.y, r: 6 });
    }
    // One caption box under the burst, kept inside the map.
    const [first, second] = ev.arrivalA < ev.arrivalB ? [ev.a, ev.b] : [ev.b, ev.a];
    let felt = "It runs both ways along the main";
    if (wave.sec >= last) felt = `${loggerName(first)} felt it first, ${loggerName(second)} ${Math.abs(ev.dt).toFixed(2)} s later`;
    else if (wave.sec >= Math.min(ev.arrivalA, ev.arrivalB)) felt = `${loggerName(first)} feels it first`;
    const at = onMap(pointAt(ev.atM));
    const x = Math.max(112, Math.min(CITY.width - 112, at.x));
    svgEl(g, "rect", { class: "city-wave-box", x: x - 104, y: at.y + 18, width: 208, height: 38, rx: 5 });
    svgEl(g, "text", { class: "trunk-label", x, y: at.y + 33, "text-anchor": "middle" }, `Pressure wave, ${WAVE_SLOWDOWN}× slower than real`);
    svgEl(g, "text", { class: "trunk-label", x, y: at.y + 49, "text-anchor": "middle" }, felt);
    if (!g.isConnected) dom.svg.appendChild(g);
    requestAnimationFrame(waveFrame);
  }

  // ---- Zoom and drag on the city map ----
  // k is the zoom (1 = the home view); x and y shift the map, in the units of the SVG view.
  const MAX_CITY_ZOOM = 4; // closer than this there are no more roads to show
  const cityMap = { k: 1, x: 0, y: 0 };
  const onMap = (p) => ({ x: p.x * cityMap.k + cityMap.x, y: p.y * cityMap.k + cityMap.y });

  // Never past the edges of the saved map.
  function keepCityInside() {
    cityMap.x = Math.min(0, Math.max(CITY.width * (1 - cityMap.k), cityMap.x));
    cityMap.y = Math.min(viewY, Math.max(viewY + viewH - CITY.height * cityMap.k, cityMap.y));
  }

  function setCityMap(k, x, y) {
    cityMap.k = Math.max(1, Math.min(MAX_CITY_ZOOM, k));
    cityMap.x = x;
    cityMap.y = y;
    keepCityInside();
    dom.svg.classList.toggle("is-zoomed", cityMap.k > 1);
    if (!cityDrawQueued) {
      cityDrawQueued = true;
      requestAnimationFrame(() => { cityDrawQueued = false; drawMain(); });
    }
  }
  let cityDrawQueued = false;
  const resetCityMap = () => setCityMap(1, 0, 0);

  // Zoom by a factor, keeping the point at (px, py) in the SVG view where it is.
  function zoomCity(factor, px = CITY.width / 2, py = viewY + viewH / 2) {
    const k = Math.max(1, Math.min(MAX_CITY_ZOOM, cityMap.k * factor));
    if (k === 1) return resetCityMap();
    const f = k / cityMap.k;
    setCityMap(k, px - (px - cityMap.x) * f, py - (py - cityMap.y) * f);
  }

  function setUpCityMap() {
    const svg = dom.svg;
    const unitsPerPx = () => CITY.width / Math.max(1, svg.getBoundingClientRect().width);
    // Fully zoomed out or in, the wheel scrolls the page as usual.
    svg.addEventListener("wheel", (e) => {
      const steps = window.LeakLensOps.wheelSteps(e);
      if (!steps || (steps < 0 ? cityMap.k <= 1 : cityMap.k >= MAX_CITY_ZOOM)) return;
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      zoomCity(Math.pow(1.25, steps), (e.clientX - rect.left) * unitsPerPx(), viewY + (e.clientY - rect.top) * unitsPerPx());
    }, { passive: false });

    let drag = null;
    svg.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || cityMap.k === 1 || e.target.closest(".trunk-logger, .city-zone.is-live")) return;
      drag = { x: e.clientX, y: e.clientY, mapX: cityMap.x, mapY: cityMap.y };
      svg.classList.add("is-panning");
    });
    window.addEventListener("pointermove", (e) => {
      if (!drag) return;
      setCityMap(cityMap.k, drag.mapX + (e.clientX - drag.x) * unitsPerPx(), drag.mapY + (e.clientY - drag.y) * unitsPerPx());
    });
    for (const end of ["pointerup", "pointercancel"]) {
      window.addEventListener(end, () => { drag = null; svg.classList.remove("is-panning"); });
    }

    document.getElementById("city-zoom-in").addEventListener("click", () => zoomCity(1.5));
    document.getElementById("city-zoom-out").addEventListener("click", () => zoomCity(1 / 1.5));
    document.getElementById("city-zoom-reset").addEventListener("click", resetCityMap);
  }

  // The city map: real main roads and lakes, the assumed route of the main, its meters and
  // loggers, the street zones, and any flagged section.
  function drawMain() {
    const svg = dom.svg;
    fitCityView();
    keepCityInside(); // the box may have changed shape
    const st = supplyState(minutes);
    const burst = event && event.kind === "burst" ? event : null;
    const listening = st.kind === "full";
    svg.innerHTML = "";
    svg.classList.toggle("is-empty", st.kind === "empty");

    // Roads and lakes are scaled as drawn (--zoom keeps their lines from getting too thick).
    // Everything else is placed point by point, so names and dots stay the same size.
    const ground = svgEl(svg, "g", { transform: `translate(${cityMap.x.toFixed(1)} ${cityMap.y.toFixed(1)}) scale(${cityMap.k.toFixed(4)})`, style: `--zoom:${Math.pow(cityMap.k, 0.7).toFixed(4)}` });
    for (const w of CITY.water) svgEl(ground, "path", { class: "city-water", d: w.d });
    for (const cls of ["primary", "trunk", "motorway"]) svgEl(ground, "path", { class: `city-road city-${cls}`, d: CITY.roads[cls] });
    const zoneNames = new Set(ZONES.map((z) => z.name));
    for (const l of CITY.labels) {
      if (zoneNames.has(l.name)) continue;
      const p = onMap(cityXY(l.lat, l.lng));
      svgEl(svg, "text", { class: "city-place", x: p.x, y: p.y, "text-anchor": "middle" }, l.name);
    }

    const routeD = routePart(0, LENGTH_M);
    svgEl(svg, "path", { class: "city-main-casing", d: routeD });
    svgEl(svg, "path", { class: "city-main", d: routeD });
    // Moving dashes for the flow. The map is redrawn often, so each redraw picks up mid-cycle.
    if (st.kind !== "empty") {
      svgEl(svg, "path", { class: "city-flow", d: routeD, style: `animation-delay:-${Math.round(performance.now() % FLOW_CYCLE_MS)}ms` });
    }

    if (burst) {
      svgEl(svg, "path", { class: "city-section", d: routePart(loggers[burst.a], loggers[burst.b]) });
    }

    // Street zones, coloured by status.
    const tn = zoneSummary();
    for (const z of ZONES) {
      const p = onMap(cityXY(z.lat, z.lng));
      const status = z.live ? tn.status : zoneStatus(z.nrw);
      const g = svgEl(svg, "g", { class: `city-zone is-${status}${z.live ? " is-live" : ""}`, tabindex: z.live ? "0" : "-1" });
      svgEl(g, "title", {}, z.live ? "T. Nagar zone: open the street view" : `${z.name}: sample data`);
      svgEl(g, "circle", { cx: p.x, cy: p.y, r: z.live ? 10 : 7 });
      // The live zone's name goes to the right, clear of the end of the main.
      if (z.live) svgEl(g, "text", { class: "city-zone-label", x: p.x + 14, y: p.y + 4, "text-anchor": "start" }, z.name);
      else svgEl(g, "text", { class: "city-zone-label", x: p.x, y: p.y - 11, "text-anchor": "middle" }, z.name);
      if (z.live) {
        g.addEventListener("click", () => setView("zone"));
        g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setView("zone"); } });
      }
    }

    // Meters at both ends, then the loggers.
    // Labels: M1 below and right of the plant; M2 below and left, clear of the T. Nagar zone.
    [["M1", 0, "Chembarambakkam plant", 10, 22, "start"], ["M2", LENGTH_M, "T. Nagar inlet", -6, 26, "end"]].forEach(([id, m, where, dx, dy, anchor]) => {
      const p = onMap(pointAt(m));
      svgEl(svg, "rect", { class: "trunk-meter", x: p.x - 7, y: p.y - 7, width: 14, height: 14, rx: 3 });
      svgEl(svg, "text", { class: "trunk-label", x: p.x + dx, y: p.y + dy, "text-anchor": anchor }, `${id} · ${where}`);
    });
    loggers.forEach((m, i) => {
      const p = onMap(pointAt(m));
      const hit = burst && ((i === burst.a && waveReached(burst.arrivalA)) || (i === burst.b && waveReached(burst.arrivalB)));
      const cls = ["trunk-logger", hit ? "is-hit" : listening ? "" : "is-asleep", i === selectedLogger ? "is-selected" : ""].join(" ").trim();
      const c = svgEl(svg, "circle", { class: cls, cx: p.x, cy: p.y, r: 5, tabindex: "0", role: "button", "aria-label": `Logger ${loggerName(i)}, km ${km(m)}` });
      svgEl(c, "title", {}, `${loggerName(i)}, km ${km(m)}: click for its pressure history`);
      // Close up there is room for the logger names.
      if (cityMap.k >= 2.5) svgEl(svg, "text", { class: "trunk-label", x: p.x, y: p.y - 10, "text-anchor": "middle" }, loggerName(i));
      const pick = () => { selectedLogger = i; selectMainTab("history"); render(); };
      c.addEventListener("click", pick);
      c.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });
    });

    if (burst) {
      const real = onMap(pointAt(burst.atM));
      const est = onMap(pointAt(burst.kit ? burst.kit.spotM : burst.estM));
      svgEl(svg, "circle", { class: "trunk-real", cx: real.x, cy: real.y, r: 10 });
      svgEl(svg, "circle", { class: "trunk-est", cx: est.x, cy: est.y, r: 5 });
    }

    // Scale bar.
    const p0 = pointAt(LENGTH_M / 2);
    const metresPerUnit = haversine(p0, { lat: p0.lat, lng: p0.lng + 0.01 }) /
      (cityXY(p0.lat, p0.lng + 0.01).x - cityXY(p0.lat, p0.lng).x);
    // The longest round length that still fits, so home shows 5 km.
    const metres = [5000, 2000, 1000, 500].find((m) => (m * cityMap.k) / metresPerUnit <= 145) || 500;
    const w = (metres * cityMap.k) / metresPerUnit;
    const y = viewY + viewH - 14;
    svgEl(svg, "rect", { class: "scale-bg", x: 6, y: y - 16, width: w + 12, height: 24, rx: 4 });
    svgEl(svg, "path", { class: "scale-line", d: `M12,${y - 4} V${y} H${(12 + w).toFixed(1)} V${y - 4}` });
    svgEl(svg, "text", { class: "scale-text", x: 12 + w / 2, y: y - 5, "text-anchor": "middle" }, metres >= 1000 ? `${metres / 1000} km` : `${metres} m`);
  }

  // The flagged section, zoomed in: the Stage 2 estimate band, then the kit and its answer.
  function drawSection() {
    const burst = event && event.kind === "burst" ? event : null;
    dom.sectionWrap.hidden = !burst;
    dom.burstEmpty.hidden = Boolean(burst);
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

  // On the one-screen layout each chart has a fixed height (data-fit-h) so its tab fits.
  const FIT = window.matchMedia("(min-width: 1400px) and (min-height: 760px)");

  // On the one-screen layout the chart's box is sized by CSS to fill its tab; draw at that size.
  function fitChartHeight(canvas, base) {
    const h = canvas.parentElement ? canvas.parentElement.clientHeight : 0;
    return h > 20 ? h : base;
  }

  function prepareCanvas(canvas) {
    const parent = canvas.parentElement;
    const cssWidth = Math.max(240, parent.clientWidth || 440);
    const cssHeight = FIT.matches && canvas.dataset.fitH
      ? fitChartHeight(canvas, Number(canvas.dataset.fitH))
      : Math.round(Math.min(240, Math.max(170, cssWidth * 0.28)));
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
    if (!burst || document.body.dataset.view !== "main" || mainTab !== "burst") return;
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
    dom.traceNote.textContent = `The pressure wave reaches L${firstId + 1} first. The gap between the two drops places the burst.`;
  }

  // ---------------------------------------------------------------- Tabs under the map
  const mainTabs = [...dom.tabs.querySelectorAll('[role="tab"]')];
  let mainTab = "burst";

  function selectMainTab(name) {
    mainTab = name;
    for (const t of mainTabs) {
      const on = t.dataset.tab === name;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
    }
    drawTabCharts();
  }

  mainTabs.forEach((t) => t.addEventListener("click", () => selectMainTab(t.dataset.tab)));
  dom.tabs.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const i = mainTabs.findIndex((t) => t.dataset.tab === mainTab);
    const next = mainTabs[(i + step + mainTabs.length) % mainTabs.length];
    selectMainTab(next.dataset.tab);
    next.focus();
  });

  function drawTabCharts() {
    if (document.body.dataset.view !== "main") return;
    if (mainTab === "burst") drawTrace();
    if (mainTab === "history") drawLoggerHistory();
    if (mainTab === "trend") drawGapTrend();
    if (mainTab === "zones") renderZones();
    if (mainTab === "health") renderHealth();
  }

  // ---------------------------------------------------------------- Street zones (item: city overview)
  // T. Nagar's live state comes from the street-zone view (app.js).
  function zoneSummary() {
    const z = window.LeakLensZone && window.LeakLensZone.summary ? window.LeakLensZone.summary() : null;
    return z || { status: "normal", lostLps: 0 };
  }

  function renderZones() {
    const tn = zoneSummary();
    const rows = ZONES.map((z) => z.live
      ? { ...z, lostKld: tn.lostLps * 86.4, status: tn.status, nrwText: "live" }
      : { ...z, status: zoneStatus(z.nrw), nrwText: `${z.nrw}%` })
      .sort((a, b) => b.lostKld - a.lostKld);
    dom.zonesTbody.innerHTML = "";
    for (const r of rows) {
      const tr = document.createElement("tr");
      const nameTd = document.createElement("td");
      if (r.live) {
        const link = document.createElement("button");
        link.type = "button";
        link.className = "linklike";
        link.textContent = `${r.name} →`;
        link.title = "Open the T. Nagar street view";
        link.addEventListener("click", () => setView("zone"));
        nameTd.appendChild(link);
      } else {
        nameTd.textContent = r.name;
        const tag = document.createElement("span");
        tag.className = "tag";
        tag.textContent = "sample";
        nameTd.append(" ", tag);
      }
      tr.appendChild(nameTd);
      for (const c of [fmt(r.lostKld, 0), r.nrwText]) {
        const td = document.createElement("td");
        td.textContent = c;
        tr.appendChild(td);
      }
      const st = document.createElement("td");
      const chip = document.createElement("span");
      chip.className = `chip chip-${r.status}`;
      chip.textContent = { normal: "Normal", watch: "Watch", alert: "Alert" }[r.status];
      st.appendChild(chip);
      tr.appendChild(st);
      dom.zonesTbody.appendChild(tr);
    }
  }

  // ---------------------------------------------------------------- Network health
  let healthTick = 0;
  function renderHealth() {
    dom.healthSummary.textContent = window.LeakLensOps.renderHealthChips(dom.healthGrid, dom.healthIssues, MAIN_DEVICES, healthTick);
  }

  // ---------------------------------------------------------------- Logger history (24 h)
  // A stable wobble per logger and time, so the chart does not change on every redraw.
  const wobble = (i, t) => Math.sin(t * 0.21 + i * 1.7) * 0.025 + Math.sin(t * 0.047 + i) * 0.03;

  function pressureAt(i, tAbs, burst, burstAt) {
    const tod = ((tAbs % 1440) + 1440) % 1440;
    const st = supplyState(tod);
    const base = 4.4 - 0.045 * i;
    if (st.kind === "empty") return 0.15 + Math.abs(wobble(i, tAbs)) * 0.5;
    const win = SUPPLY.find((w) => tod >= w.from && tod < w.to);
    const elapsed = tod - win.from;
    let p = base + wobble(i, tAbs);
    if (st.kind === "filling") {
      // Filling: pressure climbs, with surges that look like bursts. Loggers ignore them.
      p = 0.15 + (base - 0.15) * Math.min(1, elapsed / 18) + 0.7 * Math.exp(-elapsed / 9) * Math.sin(elapsed * 1.3);
    }
    if (burst && tAbs >= burstAt) {
      const dist = Math.abs(burst.atM - loggers[i]);
      const dropBar = Math.min(1.2, 0.25 + burst.lossLps / 150);
      const share = i === burst.a || i === burst.b ? 1 : Math.exp(-dist / 3000);
      p -= dropBar * share;
    }
    return Math.max(0, p);
  }

  function drawLoggerHistory() {
    if (dom.loggerSelect.options.length === 0) {
      loggers.forEach((m, i) => dom.loggerSelect.add(new Option(`${loggerName(i)} · km ${km(m)}`, String(i))));
    }
    dom.loggerSelect.value = String(selectedLogger);
    const i = selectedLogger;
    const burst = event && event.kind === "burst" ? event : null;
    const burstAt = burst ? burst.minute - 15 : Infinity; // shown as having started 15 minutes ago
    dom.historyHeading.textContent = `${loggerName(i)} at km ${km(loggers[i])}: pressure over the last 24 hours`;

    const { ctx, w, h } = prepareCanvas(dom.historyCanvas);
    const pad = { left: 40, right: 14, top: 16, bottom: 28 };
    const t0 = minutes - 1440;
    const x = (t) => pad.left + ((t - t0) / 1440) * (w - pad.left - pad.right);
    const y = (p) => pad.top + ((5 - p) / 5) * (h - pad.top - pad.bottom);

    // Supply windows, shaded.
    ctx.fillStyle = "rgba(11, 111, 164, 0.07)";
    for (let day = -1; day <= 0; day++) {
      for (const sw of SUPPLY) {
        const a = Math.max(t0, Math.floor(minutes / 1440) * 1440 + day * 1440 + sw.from);
        const b = Math.min(minutes, Math.floor(minutes / 1440) * 1440 + day * 1440 + sw.to);
        if (b > a) ctx.fillRect(x(a), pad.top, x(b) - x(a), h - pad.top - pad.bottom);
      }
    }
    ctx.font = CHART_FONT;
    for (let p = 0; p <= 5; p++) {
      ctx.strokeStyle = COLOR.line;
      ctx.beginPath();
      ctx.moveTo(pad.left, y(p));
      ctx.lineTo(w - pad.right, y(p));
      ctx.stroke();
      ctx.fillStyle = COLOR.muted;
      ctx.textAlign = "right";
      ctx.fillText(String(p), pad.left - 6, y(p) + 4);
    }
    ctx.beginPath();
    for (let t = t0; t <= minutes; t += 3) {
      const p = pressureAt(i, t, burst, burstAt);
      if (t === t0) ctx.moveTo(x(t), y(p)); else ctx.lineTo(x(t), y(p));
    }
    ctx.strokeStyle = COLOR.water;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.lineWidth = 1;

    if (burst) {
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = COLOR.leak;
      ctx.beginPath();
      ctx.moveTo(x(burstAt), pad.top);
      ctx.lineTo(x(burstAt), h - pad.bottom);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = COLOR.leak;
      ctx.textAlign = "right";
      ctx.fillText("Burst", x(burstAt) - 4, pad.top + 12);
    }
    // Hour labels every 6 hours.
    ctx.fillStyle = COLOR.muted;
    ctx.textAlign = "center";
    for (let t = Math.ceil(t0 / 360) * 360; t <= minutes; t += 360) ctx.fillText(hhmm(((t % 1440) + 1440) % 1440), x(t), h - 8);
    ctx.textAlign = "left";
    ctx.fillText("bar", 4, pad.top + 4);
  }

  // ---------------------------------------------------------------- Meter gap over 14 days
  // Daily M1 − M2 gap for the last 14 days, and the day it was flagged (-1 if not).
  function gapSeries() {
    const days = 14;
    const ev = event;
    const values = [];
    for (let d = 0; d < days; d++) {
      const daysAgo = days - 1 - d;
      let v = NORMAL_GAP_LPS + Math.sin(d * 2.3) * 0.8 + Math.cos(d * 1.1) * 0.5;
      if (daysAgo === 9) v += 16; // one bad meter day, e.g. a calibration: one day only
      if (ev && ev.kind === "seep" && daysAgo < ev.startedDaysAgo) {
        v += ev.lossLps * Math.min(1, (ev.startedDaysAgo - daysAgo) / ev.startedDaysAgo);
      }
      if (ev && ev.kind === "burst" && daysAgo === 0) v += ev.lossLps;
      values.push(Math.max(0, v));
    }
    // Flag only when the gap stays above the meter error for 3 days in a row.
    let flagged = -1;
    for (let d = 2; d < days; d++) {
      if (values[d] > allowedLps && values[d - 1] > allowedLps && values[d - 2] > allowedLps) { flagged = d; break; }
    }
    return { days, values, flagged };
  }

  function drawGapTrend() {
    const ev = event;
    const { days, values, flagged } = gapSeries();

    const { ctx, w, h } = prepareCanvas(dom.gapCanvas);
    const pad = { left: 40, right: 14, top: 18, bottom: 28 };
    const top = Math.max(30, Math.ceil(Math.max(...values) / 10) * 10);
    const bw = (w - pad.left - pad.right) / days;
    const y = (v) => pad.top + ((top - v) / top) * (h - pad.top - pad.bottom);
    ctx.font = CHART_FONT;
    for (let v = 0; v <= top; v += 10) {
      ctx.strokeStyle = COLOR.line;
      ctx.beginPath();
      ctx.moveTo(pad.left, y(v));
      ctx.lineTo(w - pad.right, y(v));
      ctx.stroke();
      ctx.fillStyle = COLOR.muted;
      ctx.textAlign = "right";
      ctx.fillText(String(v), pad.left - 6, y(v) + 4);
    }
    values.forEach((v, d) => {
      const over = v > allowedLps;
      ctx.fillStyle = d >= flagged && flagged >= 0 && over ? COLOR.leak : over ? COLOR.warn : COLOR.water;
      const x0 = pad.left + d * bw + bw * 0.18;
      ctx.fillRect(x0, y(v), bw * 0.64, y(0) - y(v));
      ctx.fillStyle = COLOR.muted;
      ctx.textAlign = "center";
      const daysAgo = days - 1 - d;
      if (daysAgo % 2 === 0) ctx.fillText(daysAgo === 0 ? "today" : `−${daysAgo}`, x0 + bw * 0.32, h - 8);
    });
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = COLOR.warn;
    ctx.beginPath();
    ctx.moveTo(pad.left, y(allowedLps));
    ctx.lineTo(w - pad.right, y(allowedLps));
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = COLOR.warn;
    ctx.textAlign = "left";
    ctx.fillText(`Meter error, ${fmt(allowedLps)} L/s`, pad.left + 4, y(allowedLps) - 5);
    ctx.fillStyle = COLOR.muted;
    ctx.fillText("L/s", 4, pad.top + 4);
    const spike = 14 - 1 - 9;
    ctx.fillStyle = COLOR.ink;
    ctx.textAlign = "center";
    ctx.fillText("one day only: ignored", pad.left + spike * bw + bw / 2, y(values[spike]) - 6);

    dom.gapNote.textContent = flagged >= 0
      ? `Flagged ${13 - flagged === 0 ? "today" : 13 - flagged === 1 ? "yesterday" : `${13 - flagged} days ago`}: the gap stayed above the meter error for 3 days in a row. The one-day jump 9 days ago was ignored.`
      : ev && ev.kind === "burst"
        ? "A burst shows up today only; the pressure loggers flagged it within seconds, so the meters just confirm it."
        : ev && ev.kind === "seep"
          ? "The gap grew, but has not stayed above the meter error for 3 days in a row, so nothing is flagged."
          : "Normal: the gap stays under the meter error. The one-day jump 9 days ago was ignored, so it raised no false alarm.";
  }

  dom.loggerSelect.addEventListener("change", () => {
    selectedLogger = Number(dom.loggerSelect.value);
    render();
  });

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
      const sr = document.createElement("span");
      sr.className = "visually-hidden";
      sr.textContent = `Stage ${i + 1}: `;
      head.append(sr, STAGE_TITLES[i]);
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
    dom.gap.textContent = gap <= allowedLps ? `${fmt(gap)} L/s, within meter error (${fmt(allowedLps)})` : `${fmt(gap)} L/s`;
    dom.allowed.textContent = `${fmt(allowedLps)} L/s`;
    return gap;
  }

  // Nothing wrong on the main. The street zones past its end can still have leaks, so say so.
  function renderNormal(st) {
    const names = ZONES.filter((z) => (z.live ? zoneSummary().status : zoneStatus(z.nrw)) === "alert").map((z) => z.name);
    let headline = st.kind === "filling" ? "Main is filling" : "Main is normal";
    if (names.length) headline += `, ${names.length} street zone${names.length === 1 ? " is" : "s are"} losing water`;
    const wait = st.kind === "filling" ? `Loggers start listening at ${hhmm(st.steadyAt)}. ` : "";
    const hint = `${wait}${names.length ? `In red on the map: ${names.join(" and ")}. The leaks there are in the small street pipes, not in this main.` : "No leaks in the main or the street zones."}`;
    if (dom.headline.textContent !== headline) dom.headline.textContent = headline;
    if (dom.hint.textContent !== hint) dom.hint.textContent = hint;
  }

  function renderPanel() {
    const st = supplyState(minutes);
    const ev = event;
    dom.kitBtn.classList.add("hidden");
    dom.realRow.classList.add("hidden");
    dom.savedRow.classList.add("hidden");
    dom.foundRow.classList.add("hidden");
    dom.warn.classList.add("hidden");
    dom.woBtn.classList.add("hidden");
    dom.result.textContent = "";
    const gap = renderMeters(ev && (ev.kind === "burst" || ev.kind === "seep") ? ev.lossLps : 0);

    if (!ev || ev.kind === "ignored") {
      dom.where.textContent = `${km(LENGTH_M)} km main, Chembarambakkam to T. Nagar`;
      if (st.kind === "empty") {
        dom.headline.textContent = "No supply right now";
        dom.hint.textContent = `The main is empty. Loggers sleep until ${hhmm(st.next)}.`;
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
          `The main is still filling, and filling surges look like bursts. Loggers start judging pressure at ${hhmm(ev.steadyAt)}.`;
        renderStages([
          { status: "todo", detail: "Meters settle while the main fills" },
          { status: "stop", detail: "Ignored: main still filling" },
          { status: "todo", detail: "Kit not needed" }
        ]);
        return;
      }
      renderNormal(st);
      renderStages([
        { status: "todo", detail: "Meters agree" },
        { status: "todo", detail: st.kind === "full" ? `${loggers.length} loggers listening` : "Waiting for steady pressure" },
        { status: "todo", detail: "Kit waits for a flagged section" }
      ]);
      return;
    }

    if (ev.kind === "seep") {
      dom.where.textContent = `${km(LENGTH_M)} km main, Chembarambakkam to T. Nagar`;
      const trend = gapSeries();
      if (gap > allowedLps && trend.flagged < 0) {
        dom.headline.textContent = "Watching the meters";
        dom.hint.textContent = "Today's gap is over the meter error, but it must stay there 3 days in a row before it counts. See the 14-day trend.";
        renderStages([
          { status: "active", detail: `${fmt(gap)} L/s today; needs 3 days in a row` },
          { status: "todo", detail: "No pressure drop" },
          { status: "todo", detail: "Waits for Stage 1" }
        ]);
      } else if (gap > allowedLps) {
        dom.headline.textContent = "Water missing somewhere on the main";
        dom.hint.textContent = "Slow leaks send no pressure wave, so the kit surveys the main section by section.";
        dom.savedRow.classList.remove("hidden");
        dom.saved.textContent = window.LeakLensOps.savings(ev.lossLps).short;
        renderStages([
          { status: "done", detail: `${fmt(gap)} L/s missing` },
          { status: "stop", detail: "No pressure drop" },
          { status: "active", detail: `Kit surveys all ${SECTIONS} sections` }
        ]);
      } else {
        dom.headline.textContent = "Too small to see";
        dom.hint.textContent = `A ${fmt(ev.lossLps)} L/s leak is inside the meters' error and makes no pressure drop. This is the system's limit.`;
        renderStages([
          { status: "stop", detail: "Inside the meters' error" },
          { status: "todo", detail: "No pressure drop" },
          { status: "todo", detail: "Nothing to send the kit to" }
        ]);
      }
      return;
    }

    // Burst
    const stage1 = { status: "done", detail: `${fmt(gap)} L/s missing` };
    const stage2 = { status: "done", detail: `Section L${ev.a + 1}–L${ev.b + 1}` };
    dom.where.textContent = `Burst, km ${km(loggers[ev.a])}–${km(loggers[ev.b])}`;
    const stage2Formula =
      `Stage 2: ${formula(ev.L, WAVE_MPS, ev.dt, 3)} = ${Math.round(ev.fromA)} m from L${ev.a + 1}.`;

    dom.savedRow.classList.remove("hidden");
    dom.saved.textContent = window.LeakLensOps.savings(ev.lossLps).short;
    dom.warn.classList.remove("hidden");
    dom.warn.textContent = window.LeakLensOps.CONTAMINATION_SHORT;
    dom.foundRow.classList.remove("hidden");
    dom.found.textContent = window.LeakLensOps.howFast("under a minute");

    if (!ev.kit) {
      dom.headline.textContent = `Suspect section: L${ev.a + 1}–L${ev.b + 1}`;
      dom.hint.textContent = `About ${fmt(Math.round(ev.fromA), 0)} m from L${ev.a + 1} (±${ev.errM} m). The kit only needs to cover that stretch.`;
      dom.kitBtn.classList.remove("hidden");
      dom.result.textContent = stage2Formula;
      renderStages([stage1, stage2, { status: "active", detail: "Send the portable kit" }]);
      return;
    }

    const kit = ev.kit;
    const fromLogger = Math.round(kit.spotM - loggers[ev.a]);
    dom.headline.textContent = `Dig ${fmt(fromLogger, 0)} m along the main from L${ev.a + 1}`;
    dom.hint.textContent = `Kit hydrophones K${kit.i + 1} and K${kit.i + 2} heard it, to within about ${kit.accuracyM} m.`;
    dom.realRow.classList.remove("hidden");
    const off = Math.round(Math.abs(kit.spotM - ev.atM));
    dom.real.textContent = off < 1 ? "Under 1 m" : `${off} m (Stage 2 alone: ${Math.round(Math.abs(ev.estM - ev.atM))} m)`;
    dom.result.textContent =
      `${stage2Formula} Stage 3: ${formula(kit.span, SOUND_MPS, kit.dt, 4)} = ` +
      `${Math.round(kit.fromNode)} m from K${kit.i + 1}, so ${fmt(fromLogger, 0)} m from L${ev.a + 1}.`;
    renderStages([stage1, stage2, { status: "done", detail: `Within about ${kit.accuracyM} m` }]);
    dom.woBtn.classList.remove("hidden");
  }

  function render() {
    // First, because its height decides how much room the map has.
    dom.lead.textContent =
      "Leaks under the road can run for weeks before anyone notices. LeakLens finds them and tells the crew where to dig, to within about a metre. " +
      `Here, 2 flow meters and ${loggers.length} pressure loggers watch the ${km(LENGTH_M)} km main to T. Nagar.`;
    renderSupply();
    drawMain();
    drawSection();
    renderPanel();
    drawTabCharts();
  }

  // The zone's status changes in the other view, so the "main is normal" text follows it.
  function refreshNormal() {
    const st = supplyState(minutes);
    if (!event && st.kind !== "empty") renderNormal(st);
  }

  // T. Nagar's status and the device "last report" times change, so refresh them now and then.
  setInterval(() => {
    healthTick += 1;
    if (document.body.dataset.view !== "main") return;
    drawMain();
    refreshNormal();
    if (mainTab === "zones") renderZones();
    if (mainTab === "health") renderHealth();
  }, 2500);

  // ---------------------------------------------------------------- Wiring
  dom.burstBtn.addEventListener("click", () => simulateBurst());
  dom.seepBtn.addEventListener("click", simulateSlowLeak);
  dom.clearBtn.addEventListener("click", clearEvent);
  document.getElementById("intro-demo-btn").addEventListener("click", () => window.LeakLensDemo.start());
  document.getElementById("intro-zone-btn").addEventListener("click", () => setView("zone"));
  dom.kitBtn.addEventListener("click", deployKit);
  dom.woBtn.addEventListener("click", () => {
    const o = createMainOrder();
    if (o) window.LeakLensOps.openDialog(o);
  });

  // A work order for the located burst: one per burst.
  function createMainOrder() {
    const ev = event;
    if (!ev || ev.kind !== "burst" || !ev.kit) return null;
    const spot = pointAt(ev.kit.spotM);
    const fromLogger = Math.round(ev.kit.spotM - loggers[ev.a]);
    const id = ev.id;
    return window.LeakLensOps.createOrder({
      key: `main-${id}`,
      title: "Burst on the trunk main",
      priority: "P1 · urgent",
      place: `Trunk main, km ${km(ev.kit.spotM)}, between ${loggerName(ev.a)} and ${loggerName(ev.b)} (assumed route: ${CITY.routeRoads})`,
      digText: `Dig ${fmt(fromLogger, 0)} m along the main from ${loggerName(ev.a)}`,
      lat: spot.lat,
      lng: spot.lng,
      pipe: "Large mild-steel trunk main (assumed; most of Chennai's transmission mains are mild steel)",
      lossLps: ev.lossLps,
      contamination: true,
      valves: `on the main either side of ${loggerName(ev.a)}–${loggerName(ev.b)}`,
      onRepair: () => { if (event && event.id === id) { event = null; render(); } }
    });
  }
  dom.timeInput.addEventListener("input", () => {
    setPlaying(false);
    setMinutes(Number(dom.timeInput.value));
  });
  dom.supplyPlay.addEventListener("click", () => setPlaying(!playTimer));
  for (const j of dom.supplyJumps) {
    j.addEventListener("click", () => {
      setPlaying(false);
      setMinutes(Number(j.dataset.jump));
    });
  }
  // The time bubble shows while the slider is in use.
  for (const ev of ["pointerdown", "focus"]) dom.timeInput.addEventListener(ev, () => dom.supplyTrack.classList.add("is-active"));
  for (const ev of ["pointerup", "pointercancel", "blur"]) dom.timeInput.addEventListener(ev, () => dom.supplyTrack.classList.remove("is-active"));
  let resizeRaf = null;
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(() => { resizeRaf = null; drawTabCharts(); });
    });
    for (const c of [dom.traceCanvas, dom.historyCanvas, dom.gapCanvas]) ro.observe(c.parentElement);
  }
  window.addEventListener("resize", () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      drawMain();
      refreshNormal();
      drawTabCharts();
    });
  });

  setUpCityMap();
  buildSupplyTrack();
  render();

  // Used by the guided demo (demo.js).
  window.LeakLensMain = {
    setView,
    setTime(min) {
      setPlaying(false);
      resetCityMap();
      minutes = min;
      dom.timeInput.value = String(min);
      event = null;
      render();
    },
    burst: (atM) => simulateBurst(atM),
    sendKit: deployKit,
    clear: clearEvent,
    createOrder: createMainOrder,
    lengthM: LENGTH_M
  };
})();
