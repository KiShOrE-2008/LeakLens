(() => {
  "use strict";

  // Wave speed (m/s) and reported leak-hearing range (m) for each pipe material.
  // Ranges are field-test values (IWA AQUA 2026); real pipes vary with size, soil and pressure.
  const MATERIAL = {
    "Ductile Iron": { speed: 1250, rangeM: 99 },
    "Cast Iron": { speed: 1200, rangeM: 38 },
    "HDPE / PVC": { speed: 400, rangeM: 16 }
  };
  const assumedSpeed = (pipe) => MATERIAL[pipe.material].speed;
  // Stage 3 portable kit: nodes per kit, and spacing as a multiple of the hearing range.
  const KIT_SIZE = 8;
  const KIT_SPACING_FACTOR = 1.6;
  const HISTORY_LENGTH = 24;
  // Stages 1 and 2 must both look wrong (missing water and low pressure) for this many
  // readings in a row before a leak is reported, so one odd reading cannot raise an alert.
  const CONFIRM_READINGS = 3;
  // In daytime traffic noise is louder, so the kit hears the same leak less clearly.
  const DAY_LEAK_DILUTION = 0.42;
  const CORR_SAMPLE_RATE = 4000;
  const CORR_SAMPLES = 4096;
  // Uncorrelated noise peaks near 0.06 at this length, so 0.1 is a clear match.
  const CORR_MIN_PEAK = 0.1;
  // Each node captures the PPS (pulse-per-second) edge of its GPS module in an interrupt
  // and corrects its sample clock every second. 0.1 ms is a cautious typical error.
  const CLOCK_SYNC_ERROR_SEC = 0.0001;
  // Old home meters read low, so a healthy branch always looks slightly short of water.
  const HOME_METER_ERROR = 0.02;
  // Gap allowed before a branch is flagged: 0.4 L/s, or 3% of the flow when that is more.
  const METER_ALLOWANCE_LPS = 0.4;
  const METER_ALLOWANCE_SHARE = 0.03;
  const PRESSURE_DROP_MIN_BAR = 0.1;
  const PRESSURE_SENSOR_NOISE_BAR = 0.02;
  // Below this, dirty groundwater can be pulled into the pipe through the leak.
  const LOW_PRESSURE_BAR = 2.2;
  const SIGNAL_READINGS = 3;
  const SVG_W = 760;
  // The street map's height in SVG units. 460 normally; on the one-screen layout it changes
  // so the map fills its box (fitMapToBox), showing a little more street above and below.
  let SVG_H = 460;
  // Real streets and pipe routes, from map-data.js.
  const MAP = window.LEAKLENS_MAP;
  const DEFAULT_MAP_CENTER = { lat: 13.0452, lng: 80.2331, zoom: 16.5 };
  const MIN_MAP_ZOOM = 15.9;
  const MAX_MAP_ZOOM = 18.3;

  const SEVERITY_PROFILES = {
    low: {
      label: "Small",
      baseLossLph: 2140,
      peakScore: 2.05,
      pressureDropBar: 0.21
    },
    medium: {
      label: "Medium",
      baseLossLph: 5642,
      peakScore: 3.15,
      pressureDropBar: 0.38
    },
    high: {
      label: "Large",
      baseLossLph: 11840,
      peakScore: 4.45,
      pressureDropBar: 0.74
    }
  };

  const NODES = [
    { id: "N1", lat: 13.04766, lng: 80.23038, asset: "Bazullah Rd & Mambalam High Rd", baseBar: 2.84 },
    { id: "N2", lat: 13.04741, lng: 80.23308, asset: "North Usman Rd & Bazullah Rd",   baseBar: 2.80 },
    { id: "N3", lat: 13.04700, lng: 80.23602, asset: "Bazullah Rd & Raghaviah Rd",     baseBar: 2.78 },
    { id: "N4", lat: 13.04654, lng: 80.23825, asset: "Bazullah Rd & Arulambal St",     baseBar: 2.88 },
    { id: "N5", lat: 13.04555, lng: 80.23271, asset: "North Usman Rd & Somasundaram Rd", baseBar: 2.76 },
    { id: "N6", lat: 13.04520, lng: 80.23565, asset: "Raghaviah Rd & Somasundaram Rd", baseBar: 2.75 },
    { id: "N7", lat: 13.04386, lng: 80.22960, asset: "Mambalam High Rd & Nehru St",    baseBar: 2.70 },
    { id: "N8", lat: 13.04353, lng: 80.23243, asset: "North Usman Rd & Nathamuni St",  baseBar: 2.72 },
    { id: "N9", lat: 13.04276, lng: 80.23587, asset: "G.N. Chetty Rd & Raghaviah Rd",  baseBar: 2.82 }
  ];

  // Each pipe follows its street (MAP.routes), and lengthM is measured along it.
  const PIPES = [
    { id: "N1-N2", a: "N1", b: "N2", lengthM: 295, street: "Bazullah Rd West",  branch: "A", material: "Ductile Iron", ageYears: 22, pastLeaks: 1 },
    { id: "N2-N3", a: "N2", b: "N3", lengthM: 323, street: "Bazullah Rd",       branch: "A", material: "Cast Iron",    ageYears: 34, pastLeaks: 1 },
    { id: "N3-N4", a: "N3", b: "N4", lengthM: 247, street: "Bazullah Rd East",  branch: "A", material: "Ductile Iron", ageYears: 18, pastLeaks: 0 },
    { id: "N1-N7", a: "N1", b: "N7", lengthM: 430, street: "Mambalam High Rd",  branch: "A", material: "Cast Iron",    ageYears: 31, pastLeaks: 1 },
    { id: "N2-N5", a: "N2", b: "N5", lengthM: 210, street: "North Usman Rd",    branch: "B", material: "Cast Iron",    ageYears: 38, pastLeaks: 2 },
    { id: "N3-N6", a: "N3", b: "N6", lengthM: 204, street: "Raghaviah Rd North", branch: "A", material: "HDPE / PVC",  ageYears: 11, pastLeaks: 0 },
    { id: "N4-N6", a: "N4", b: "N6", lengthM: 458, street: "Arulambal St & Sambasivam St", branch: "A", material: "HDPE / PVC", ageYears: 14, pastLeaks: 0 },
    { id: "N5-N6", a: "N5", b: "N6", lengthM: 332, street: "Somasundaram Rd",   branch: "B", material: "Ductile Iron", ageYears: 20, pastLeaks: 0 },
    { id: "N5-N8", a: "N5", b: "N8", lengthM: 226, street: "North Usman Rd South", branch: "B", material: "Cast Iron", ageYears: 36, pastLeaks: 1 },
    { id: "N6-N9", a: "N6", b: "N9", lengthM: 291, street: "Raghaviah Rd South", branch: "B", material: "Cast Iron",   ageYears: 41, pastLeaks: 2 },
    { id: "N7-N8", a: "N7", b: "N8", lengthM: 314, street: "Nehru St & Vasan St", branch: "B", material: "Cast Iron",  ageYears: 29, pastLeaks: 1 },
    { id: "N8-N9", a: "N8", b: "N9", lengthM: 418, street: "Nathamuni St",      branch: "B", material: "Ductile Iron", ageYears: 24, pastLeaks: 1 }
  ];

  // The inlet main enters the zone from the west. Chembarambakkam itself is far off the map,
  // so only an arrow and a label are drawn at the map edge, not a lake.
  const SUPPLY = {
    lake: { lat: 13.0458, lng: 80.2280 },
    junction: { lat: 13.0458, lng: 80.2293 },
    master: { lat: 13.0458, lng: 80.22885 },
    feeds: { A: "N1", B: "N7" }
  };

  // baseFlowLps is normal use at 2-4 AM, when almost nobody uses water. DAY_EXTRA_USE_LPS is
  // added in the daytime, shared between the branches.
  const DAY_EXTRA_USE_LPS = 30.0;
  const BRANCHES = [
    { id: "A", name: "Branch A, Bazullah Rd", baseFlowLps: 2.2 },
    { id: "B", name: "Branch B, Usman Rd", baseFlowLps: 1.6 }
  ];

  const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const pipeById = Object.fromEntries(PIPES.map((p) => [p.id, p]));

  // Real pipes do not carry sound at exactly the textbook speed for their material. It depends
  // on diameter and wall too, so each simulated pipe is up to 5% faster or slower. Each pipe
  // keeps its own fixed value, so the same leak gives the same dig spot every time.
  const SOUND_SPEED_SPREAD = 0.05;
  const fixedShare = (i) => { const s = Math.sin((i + 1) * 12.9898 + 156.466) * 43758.5453; return s - Math.floor(s); };
  const trueSoundSpeed = Object.fromEntries(
    PIPES.map((p, i) => [p.id, MATERIAL[p.material].speed * (1 + (fixedShare(i) * 2 - 1) * SOUND_SPEED_SPREAD)])
  );

  const state = {
    clockMinutes: 2 * 60 + 39,
    isDaytime: false,
    isRunning: true,
    showTrueSpot: true,
    showPipeRisk: false,
    showAllRisk: false,
    mapCenter: { lat: DEFAULT_MAP_CENTER.lat, lng: DEFAULT_MAP_CENTER.lng },
    mapZoom: DEFAULT_MAP_CENTER.zoom,
    selectedNodeId: "N2",
    highlightedBranch: null,
    severityKey: "medium",
    spoofBlockedCount: 0,
    leaks: [],
    selectedLeakId: null,
    theft: null,
    kit: null, // portable kit: { pipeId, positions, spacingM, moves }
    pressures: {}, // last few readings per node, newest last
    pressureHistory: {}, // longer history per node, for the Loggers chart
    mnfHistory: [],
    logs: [],
    wavePhase: 0
  };

  let nextLeakId = 1;

  // The leak shown in the alert panel.
  function selectedLeak() {
    return state.leaks.find((l) => l.id === state.selectedLeakId) || state.leaks[0] || null;
  }

  function selectLeak(leak) {
    state.selectedLeakId = leak ? leak.id : null;
    if (leak) {
      state.severityKey = leak.severityKey;
      dom.severitySelect.value = leak.severityKey;
    }
  }

  const dom = {
    simClock: document.getElementById("sim-clock"),
    headerAlertText: document.getElementById("header-alert-text"),
    nightBtn: document.getElementById("night-btn"),
    dayBtn: document.getElementById("day-btn"),
    toggleSimBtn: document.getElementById("toggle-sim-btn"),
    severitySelect: document.getElementById("severity-select"),
    simulateTheftBtn: document.getElementById("simulate-theft-btn"),
    spoofPacketBtn: document.getElementById("spoof-packet-btn"),
    toggleTruth: document.getElementById("toggle-truth"),
    toggleRisk: document.getElementById("toggle-risk"),
    markRepairedBtn: document.getElementById("mark-repaired-btn"),
    repairAllBtn: document.getElementById("repair-all-btn"),
    zoomInBtn: document.getElementById("zoom-in-btn"),
    zoomOutBtn: document.getElementById("zoom-out-btn"),
    zoomResetBtn: document.getElementById("zoom-reset-btn"),
    mapHoverReadout: document.getElementById("map-hover-readout"),
    mapStage: document.getElementById("map-stage"),
    networkSvg: document.getElementById("network-svg"),
    streetLayer: document.getElementById("street-layer"),
    supplyLayer: document.getElementById("supply-layer"),
    branchLayer: document.getElementById("branch-layer"),
    pipesLayer: document.getElementById("pipes-layer"),
    wavesLayer: document.getElementById("waves-layer"),
    markersLayer: document.getElementById("markers-layer"),
    nodesLayer: document.getElementById("nodes-layer"),
    scaleLayer: document.getElementById("scale-layer"),
    legendLow: document.getElementById("legend-low"),
    zoneWoBtn: document.getElementById("zone-wo-btn"),
    zoneSavedRow: document.getElementById("zone-saved-row"),
    zoneSaved: document.getElementById("zone-saved"),
    zoneFoundRow: document.getElementById("zone-found-row"),
    zoneFound: document.getElementById("zone-found"),
    zoneWarn: document.getElementById("zone-warn"),
    zoneHealthGrid: document.getElementById("zone-health-grid"),
    zoneHealthIssues: document.getElementById("zone-health-issues"),
    zoneHealthSummary: document.getElementById("zone-health-summary"),
    legendSuspect: document.getElementById("legend-suspect"),
    legendKit: document.getElementById("legend-kit"),
    legendReal: document.getElementById("legend-real"),
    mapsLink: document.getElementById("maps-link"),
    leakPicker: document.getElementById("leak-picker"),
    alertCardContainer: document.getElementById("alert-card-container"),
    noAlertState: document.getElementById("no-alert-state"),
    alertTitle: document.getElementById("alert-title"),
    metricLocation: document.getElementById("metric-location"),
    alertHint: document.getElementById("alert-hint"),
    deployKitBtn: document.getElementById("deploy-kit-btn"),
    metricLoss: document.getElementById("metric-loss"),
    metricDetected: document.getElementById("metric-detected"),
    gpsRow: document.getElementById("gps-row"),
    metricGps: document.getElementById("metric-gps"),
    accuracyRow: document.getElementById("accuracy-row"),
    metricAccuracy: document.getElementById("metric-accuracy"),
    stageTracker: document.getElementById("stage-tracker"),
    confidencePct: document.getElementById("confidence-pct"),
    signalList: document.getElementById("signal-list"),
    theftNote: document.getElementById("theft-note"),
    theftNoteTitle: document.getElementById("theft-note-title"),
    theftNoteDetail: document.getElementById("theft-note-detail"),
    tabs: document.getElementById("tabs"),
    gaugeRow: document.getElementById("gauge-row"),
    mnfCanvas: document.getElementById("mnf-canvas"),
    branchBalanceTbody: document.getElementById("branch-balance-tbody"),
    corrCanvas: document.getElementById("correlation-canvas"),
    corrFormula: document.getElementById("correlation-formula"),
    nodeSelector: document.getElementById("node-selector"),
    scoreHeading: document.getElementById("score-heading"),
    nodeStreetMeta: document.getElementById("node-street-meta"),
    scoreCurrentReadout: document.getElementById("score-current-readout"),
    nodePressureMeta: document.getElementById("node-pressure-meta"),
    scoreCanvas: document.getElementById("score-canvas"),
    riskPriorityTbody: document.getElementById("risk-priority-tbody"),
    spoofCounter: document.getElementById("spoof-counter"),
    packetLog: document.getElementById("packet-log")
  };

  // Chart colours, matching styles.css.
  const COLOR = {
    ink: "#14252e",
    muted: "#55676f",
    line: "#e3e9eb",
    water: "#0b6fa4",
    leak: "#c4301c",
    warn: "#9a5b00",
    ok: "#24713f"
  };
  const CHART_FONT = '12px "Segoe UI", "Helvetica Neue", "Noto Sans", Ubuntu, Arial, sans-serif';

  function worldXY(lat, lng, zoom) {
    const scale = 256 * Math.pow(2, zoom);
    const x = ((lng + 180) / 360) * scale;
    const sinLat = Math.sin((lat * Math.PI) / 180);
    const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
    return { x, y };
  }

  // The other way round: the place at a world position.
  function worldLatLng(x, y, zoom) {
    const scale = 256 * Math.pow(2, zoom);
    const n = Math.PI - (2 * Math.PI * y) / scale;
    return { lat: (180 / Math.PI) * Math.atan(Math.sinh(n)), lng: (x / scale) * 360 - 180 };
  }

  function projectLatLng(lat, lng) {
    const c = worldXY(state.mapCenter.lat, state.mapCenter.lng, state.mapZoom);
    const p = worldXY(lat, lng, state.mapZoom);
    return {
      x: SVG_W / 2 + (p.x - c.x),
      y: SVG_H / 2 + (p.y - c.y)
    };
  }

  function updateScreenCoords() {
    for (const node of NODES) Object.assign(node, projectLatLng(node.lat, node.lng));
    for (const pipe of PIPES) {
      pipe.points = MAP.routes[pipe.id].map(([lat, lng]) => ({ lat, lng, ...projectLatLng(lat, lng) }));
      let along = 0;
      pipe.points.forEach((p, i) => {
        if (i > 0) along += Math.hypot(p.x - pipe.points[i - 1].x, p.y - pipe.points[i - 1].y);
        p.along = along;
      });
    }
  }

  // The spot a given share of the way along a pipe, following its bends.
  function pointOnPipe(pipe, frac) {
    const pts = pipe.points;
    const target = clamp(frac, 0, 1) * pts[pts.length - 1].along;
    const i = Math.max(1, pts.findIndex((p) => p.along >= target));
    const from = pts[i - 1];
    const to = pts[i];
    const t = (target - from.along) / (to.along - from.along || 1);
    const mix = (key) => from[key] + (to[key] - from[key]) * t;
    return { x: mix("x"), y: mix("y"), lat: mix("lat"), lng: mix("lng"), from, to };
  }

  function pipePath(pipe) {
    return `M${pipe.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join("L")}`;
  }

  // This page plays the devices. The server gives each one its own random key when the
  // page opens, and the keys are imported so that scripts cannot read them back.
  let deviceSession = null;

  function hexToBytes(hex) {
    return Uint8Array.from(hex.match(/../g), (pair) => parseInt(pair, 16));
  }

  function postJson(url, body) {
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
  }

  async function openDeviceSession() {
    const res = await postJson("/api/devices/provision", {});
    if (!res.ok) throw new Error("Provisioning failed");
    const { sessionId, devices } = await res.json();
    const entries = await Promise.all(
      Object.entries(devices).map(async ([device, { key, keyId }]) => {
        const cryptoKey = await window.crypto.subtle.importKey(
          "raw",
          hexToBytes(key),
          { name: "HMAC", hash: "SHA-256" },
          false,
          ["sign"]
        );
        return [device, { key: cryptoKey, keyId, seq: 0 }];
      })
    );
    return { sessionId, devices: Object.fromEntries(entries), captured: null };
  }

  async function signPacket(session, device, seq, payload, signingDevice = device) {
    const message = `${session.sessionId}|${device}|${seq}|${payload}`;
    const sig = await window.crypto.subtle.sign(
      "HMAC",
      session.devices[signingDevice].key,
      new TextEncoder().encode(message)
    );
    return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
  }

  // Builds the packet for a log entry. `attack` makes a fake one for the spoof demo:
  // "forged" invents a signature, "stolen-key" signs with another node's key, and
  // "replay" resends a genuine packet captured earlier.
  async function buildPacket(session, { device, attack }, payload) {
    if (attack === "replay") return session.captured;
    const record = session.devices[device];
    const seq = record.seq + 1;
    if (!attack) record.seq = seq;
    const signature = attack === "forged"
      ? "deadbeef".repeat(8)
      : await signPacket(session, device, seq, payload, attack === "stolen-key" ? "N7" : device);
    return { device, seq, payload, signature };
  }

  async function sendPacket(source, payload, mayRetry = true) {
    if (!window.crypto || !window.crypto.subtle) return { status: "unsigned" };
    let sig = "";
    let keyId = "";
    try {
      if (!deviceSession) deviceSession = await openDeviceSession();
      const session = deviceSession;
      const packet = await buildPacket(session, source, payload);
      if (!packet) return { status: "skipped" };
      sig = packet.signature.slice(0, 12);
      keyId = session.devices[source.device].keyId;

      const res = await postJson("/api/telemetry/verify", { sessionId: session.sessionId, ...packet });
      if (res.status === 401 && mayRetry) {
        // The server restarted and forgot the keys, so the devices get new ones.
        deviceSession = null;
        return sendPacket(source, payload, false);
      }
      const data = await res.json();
      if (typeof data.verified !== "boolean") return { sig, keyId, status: "offline" };
      if (data.verified) session.captured = packet;
      return { sig, keyId, status: data.verified ? "verified" : "rejected", reason: data.reason };
    } catch (_) {
      return { sig, keyId, status: "offline" };
    }
  }

  // Packets go out one at a time so their sequence numbers arrive in order.
  let sendQueue = Promise.resolve();
  function queuePacket(source, payload) {
    sendQueue = sendQueue.then(() => sendPacket(source, payload));
    return sendQueue;
  }

  function signatureText(entry) {
    const { device, sig, keyId, reason } = entry;
    switch (entry.status) {
      case "event":
        return "Dashboard note, not signed";
      case "verified":
        return `Verified: signed by ${device} with key ${keyId} (${sig})`;
      case "rejected":
        return `Blocked: ${reason}`;
      case "offline":
        return sig ? `Signed by ${device}, but the server is offline so it was not checked` : "Not sent, the server is offline";
      case "skipped":
        return "Nothing sent, no genuine packet has been captured yet";
      case "unsigned":
        return "Not signed. Open the dashboard on localhost or HTTPS";
      default:
        return "Checking signature…";
    }
  }

  function formatTime(totalMinutes) {
    const windowStart = state.isDaytime ? 11 * 60 : 60;
    const windowEnd = state.isDaytime ? 15 * 60 : 240;
    const span = windowEnd - windowStart;
    const normalized = windowStart + (((totalMinutes - windowStart) % span + span) % span);
    const hrs = Math.floor(normalized / 60);
    const mins = normalized % 60;
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
  }

  function formatNumber(n) {
    return Math.round(n).toLocaleString("en-IN");
  }

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function computePipeRisk(pipe) {
    const matScore = pipe.material === "Cast Iron" ? 24 : pipe.material === "Ductile Iron" ? 11 : 4;
    const raw = Math.round(pipe.ageYears * 1.15 + matScore + pipe.pastLeaks * 16);
    const score = clamp(raw, 10, 99);
    let tier = "Low";
    let tierClass = "risk-low";
    if (score >= 75) {
      tier = "High";
      tierClass = "risk-high";
    } else if (score >= 45) {
      tier = "Medium";
      tierClass = "risk-medium";
    }
    return { score, tier, tierClass };
  }

  // `source` is { device, attack? } for a packet sent by a device. Without it the entry
  // is the dashboard's own event and is not signed.
  function addLogEntry(timeStr, message, kind = "info", source = null) {
    const entry = {
      timeStr,
      message,
      kind,
      device: source ? source.device : "",
      status: source ? "pending" : "event",
      reason: "",
      sig: "",
      keyId: ""
    };
    state.logs.unshift(entry);
    if (state.logs.length > 40) {
      state.logs.pop();
    }
    renderLogs();
    if (!source) return;

    queuePacket(source, `${timeStr}|${message}`).then((result) => {
      Object.assign(entry, result);
      renderLogs();
      if (source.attack && entry.status === "rejected") {
        state.spoofBlockedCount += 1;
        renderLogs();
      }
    });
  }

  function initBaselines() {
    for (const node of NODES) {
      state.pressures[node.id] = [node.baseBar];
      state.pressureHistory[node.id] = Array.from(
        { length: HISTORY_LENGTH },
        () => node.baseBar + (Math.random() - 0.5) * 2 * PRESSURE_SENSOR_NOISE_BAR
      );
    }

    state.mnfHistory = [];
    const nightUse = BRANCHES.reduce((sum, b) => sum + b.baseFlowLps, 0);
    for (let i = 0; i < 16; i++) {
      state.mnfHistory.push({
        night: true,
        baseline: nightUse,
        actual: nightUse + (Math.random() - 0.5) * 0.25
      });
    }
  }

  function seedInitialDemoScenario() {
    initBaselines();

    // A leak on a cast-iron pipe. The meters (Stage 1) and pressure loggers (Stage 2) have
    // already flagged it; click "Deploy portable kit" (Stage 3) to find the spot.
    const leak = {
      id: nextLeakId++,
      pipeId: "N2-N5",
      trueDistFromA: 79.6875,
      lossLph: 5642,
      pressureDropBar: 0.38,
      severityKey: "medium",
      detectedTime: "02:16",
      startMinutes: 2 * 60 + 10,
      alertMinutes: 2 * 60 + 16,
      readings: CONFIRM_READINGS,
      confirmed: true,
      located: false
    };
    state.leaks = [leak];
    state.selectedLeakId = leak.id;

    for (let i = 0; i < state.mnfHistory.length; i++) {
      if (i >= 5) {
        const { baseline } = state.mnfHistory[i];
        state.mnfHistory[i].actual = baseline + leak.lossLph / 3600 + (Math.random() - 0.5) * 0.2;
      }
    }

    // The leak started a few readings ago, so the newest part of each logger's history shows it.
    for (let i = 0; i < 8; i++) readPressures();

    state.logs = [];
    addLogEntry("02:10", "2 branch meters and 9 pressure loggers online", "info");
    addLogEntry("02:10", "Leak started on pipe N2–N5 (simulation)", "sim");
    addLogEntry("02:16", "Stage 1: Branch B is missing water", "alert", { device: "SUB-B" });
    const suspect = suspectPipe("B");
    addLogEntry("02:16", `Stage 2: biggest pressure drop at ${suspect.pipe.a} and ${suspect.pipe.b}. Send the kit to ${suspect.pipe.street}`, "alert", { device: suspect.pipe.a });
  }

  function isNextToPipe(nodeId, pipe) {
    return PIPES.some(
      (p) =>
        (p.a === nodeId && (p.b === pipe.a || p.b === pipe.b)) ||
        (p.b === nodeId && (p.a === pipe.a || p.a === pipe.b))
    );
  }

  function readPressures() {
    for (const node of NODES) {
      let drop = 0;
      for (const leak of state.leaks) {
        const pipe = pipeById[leak.pipeId];
        if (node.id === pipe.a || node.id === pipe.b) {
          drop += leak.pressureDropBar;
        } else if (isNextToPipe(node.id, pipe)) {
          drop += leak.pressureDropBar * 0.35;
        }
      }
      const noise = (Math.random() - 0.5) * 2 * PRESSURE_SENSOR_NOISE_BAR;
      const reading = Math.max(0.1, node.baseBar - drop + noise);
      const history = state.pressures[node.id];
      history.push(reading);
      if (history.length > SIGNAL_READINGS) history.shift();
      const long = state.pressureHistory[node.id];
      long.push(reading);
      if (long.length > HISTORY_LENGTH) long.shift();
    }
  }

  // Loudness (1 = normal quiet pipe) at distM from the leak. The sound fades with the
  // hearing range of the pipe material, so a far kit node hears almost nothing.
  function soundScore(leak, distM) {
    const range = MATERIAL[pipeById[leak.pipeId].material].rangeM;
    const gain = (SEVERITY_PROFILES[leak.severityKey].peakScore - 1.0) * Math.exp(-distM / range);
    return 1.0 + gain * (state.isDaytime ? DAY_LEAK_DILUTION : 1);
  }

  function gaussian() {
    return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  }

  // Slides recording b over recording a and returns the normalised match at every lag.
  // A positive peak lag means the sound reached a first.
  function crossCorrelate(a, b, maxLag) {
    let energyA = 0;
    let energyB = 0;
    for (let i = 0; i < a.length; i++) {
      energyA += a[i] * a[i];
      energyB += b[i] * b[i];
    }
    const norm = Math.sqrt(energyA * energyB) || 1;

    const values = new Float64Array(2 * maxLag + 1);
    let peakIdx = 0;
    for (let lag = -maxLag; lag <= maxLag; lag++) {
      const from = Math.max(0, -lag);
      const to = Math.min(a.length, b.length - lag);
      let sum = 0;
      for (let i = from; i < to; i++) sum += a[i] * b[i + lag];
      const idx = lag + maxLag;
      values[idx] = sum / norm;
      if (values[idx] > values[peakIdx]) peakIdx = idx;
    }
    return { values, maxLag, peakLag: peakIdx - maxLag, peak: values[peakIdx] };
  }

  // About 95% of located leaks are within this distance: twice the combined typical error
  // from the clock sync and from not knowing the pipe's exact sound speed.
  function expectedAccuracyM(spanM, distFromAnchor, speed) {
    const fromClock = (speed * CLOCK_SYNC_ERROR_SEC) / 2;
    const fromSpeed = Math.abs(spanM / 2 - distFromAnchor) * (SOUND_SPEED_SPREAD / Math.sqrt(3));
    return Math.max(1, Math.ceil(2 * Math.hypot(fromClock, fromSpeed)));
  }

  // Stage 2: the pipe whose two end loggers show the biggest pressure drop.
  // Pipes whose leak the kit has already found are left out.
  function suspectPipe(branchId) {
    const found = new Set(state.leaks.filter((l) => l.located).map((l) => l.pipeId));
    return PIPES.filter((p) => p.branch === branchId && !found.has(p.id))
      .map((p) => ({ pipe: p, drop: (measuredPressureDrop(p.a) + measuredPressureDrop(p.b)) / 2 }))
      .sort((x, y) => y.drop - x.drop)[0];
  }

  // Stage 3: clamp the portable kit along one pipe, closer together on pipes that carry sound poorly.
  function deployKit(pipeId) {
    const pipe = pipeById[pipeId];
    const spacing = Math.max(10, Math.round(KIT_SPACING_FACTOR * MATERIAL[pipe.material].rangeM));
    const positions = [];
    for (let m = 0; m < pipe.lengthM - spacing * 0.3; m += spacing) positions.push(m);
    positions.push(pipe.lengthM);
    const moves = Math.ceil(positions.length / KIT_SIZE);
    state.kit = { pipeId, positions, spacingM: spacing, moves };
    const nowStr = formatTime(state.clockMinutes);
    addLogEntry(
      nowStr,
      `Portable kit: ${positions.length} nodes on ${pipe.street}, about ${spacing} m apart (${moves} move${moves === 1 ? "" : "s"} of an ${KIT_SIZE}-node kit)`,
      "info"
    );
    if (!reportKitResult(nowStr)) addLogEntry(nowStr, "Kit hears no clear leak sound yet. It keeps listening", "info");
    renderAll();
  }

  function reportKitResult(nowStr) {
    const leak = locateWithKit();
    if (!leak) return false;
    leak.detectedTime = nowStr;
    leak.alertMinutes ??= state.clockMinutes;
    const pipe = pipeById[leak.pipeId];
    addLogEntry(
      nowStr,
      `Kit nodes ${leak.anchorNodeId} and ${leak.partnerNodeId} hear the leak: ${Math.round(leak.estDistFromA)} m from ${pipe.a} (Δt = ${leak.deltaMs.toFixed(2)} ms)`,
      "alert"
    );
    return true;
  }

  // Recordings for two kit nodes at posA and posB (metres from pipe.a), both timed by GPS-PPS.
  function recordKitPair(leak, pipe, posA, posB, clockOffsetSec) {
    const speed = trueSoundSpeed[pipe.id];
    const dists = [Math.abs(leak.trueDistFromA - posA), Math.abs(leak.trueDistFromA - posB)];
    const gains = dists.map((d) => Math.sqrt(Math.max(0, soundScore(leak, d) ** 2 - 1)));
    const offsetSamples = clockOffsetSec * CORR_SAMPLE_RATE;
    const maxDelay = Math.ceil((Math.max(...dists) / speed) * CORR_SAMPLE_RATE + Math.abs(offsetSamples)) + 4;
    const white = Array.from({ length: CORR_SAMPLES + maxDelay + 6 }, gaussian);
    const hiss = new Float64Array(CORR_SAMPLES + maxDelay + 4);
    for (let i = 0; i < hiss.length; i++) hiss[i] = (white[i] + 2 * white[i + 1] + white[i + 2]) / Math.sqrt(6);
    return dists.map((d, j) => {
      const out = new Float64Array(CORR_SAMPLES);
      const delay = (d / speed) * CORR_SAMPLE_RATE - (j === 1 ? offsetSamples : 0);
      const whole = Math.floor(delay);
      const frac = delay - whole;
      for (let i = 0; i < CORR_SAMPLES; i++) {
        const k = i + maxDelay - whole - 1;
        out[i] = gaussian() + gains[j] * (hiss[k] * (1 - frac) + hiss[k - 1] * frac);
      }
      return out;
    });
  }

  // The crew compares the two loudest neighbouring kit nodes: the leak lies between them.
  function locateWithKit() {
    const kit = state.kit;
    if (!kit) return null;
    const pipe = pipeById[kit.pipeId];
    const leak = state.leaks.find((l) => l.pipeId === pipe.id && !l.located);
    if (!leak) return null;

    const loud = kit.positions.map(
      (p) => soundScore(leak, Math.abs(leak.trueDistFromA - p)) + (Math.random() - 0.5) * 0.1
    );
    let i = 0;
    for (let k = 1; k < loud.length - 1; k++) {
      if (Math.min(loud[k], loud[k + 1]) > Math.min(loud[i], loud[i + 1])) i = k;
    }
    const posA = kit.positions[i];
    const span = kit.positions[i + 1] - posA;
    const speed = assumedSpeed(pipe);
    const clockOffsetSec = clamp(gaussian(), -3, 3) * CLOCK_SYNC_ERROR_SEC;
    const [recA, recB] = recordKitPair(leak, pipe, posA, posA + span, clockOffsetSec);
    const maxLag = Math.ceil(((span / speed) * (1 + SOUND_SPEED_SPREAD) + 3 * CLOCK_SYNC_ERROR_SEC) * CORR_SAMPLE_RATE);
    const correlation = crossCorrelate(recA, recB, maxLag);
    if (correlation.peak < CORR_MIN_PEAK) return null;

    const deltaSec = correlation.peakLag / CORR_SAMPLE_RATE;
    const distFromAnchor = clamp((span - speed * deltaSec) / 2, 0, span);
    Object.assign(leak, {
      anchorNodeId: `K${i + 1}`,
      partnerNodeId: `K${i + 2}`,
      spanM: span,
      distFromAnchorEst: distFromAnchor,
      estDistFromA: posA + distFromAnchor,
      accuracyM: expectedAccuracyM(span, distFromAnchor, speed),
      deltaMs: deltaSec * 1000,
      correlation,
      confirmed: true,
      located: true
    });
    return leak;
  }

  function branchLeakLps(branchId, filter = () => true) {
    return state.leaks
      .filter((l) => pipeById[l.pipeId].branch === branchId && filter(l))
      .reduce((sum, l) => sum + l.lossLph / 3600, 0);
  }

  function computeWaterBalance() {
    const dayOffset = state.isDaytime ? DAY_EXTRA_USE_LPS : 0;

    const rows = BRANCHES.map((b) => {
      const normalUse = Number((b.baseFlowLps + (b.id === "A" ? dayOffset * 0.58 : dayOffset * 0.42)).toFixed(1));
      const leakLps = branchLeakLps(b.id);
      const hasAcoustic = leakLps > 0;
      const hasTheft = Boolean(state.theft && state.theft.branchId === b.id);

      const subMeter = normalUse + leakLps + (hasTheft ? state.theft.lossLps : 0);
      const homeMeters = normalUse * (1 - HOME_METER_ERROR);
      const missing = subMeter - homeMeters;
      const allowance = Math.max(METER_ALLOWANCE_LPS, subMeter * METER_ALLOWANCE_SHARE);
      const overAllowance = missing > allowance;

      let status = "Normal";
      let statusClass = "tone-ok";
      if (overAllowance && hasTheft) {
        status = hasAcoustic ? "Leak and possible illegal tap" : "Possible illegal tap";
        statusClass = "tone-bad";
      } else if (overAllowance) {
        status = "Water missing";
        statusClass = "tone-warn";
      }

      return {
        id: b.id,
        name: b.name,
        normalUse,
        subMeter,
        homeMeters,
        allowance,
        missing,
        overAllowance,
        status,
        statusClass
      };
    });

    const sum = (key) => rows.reduce((acc, r) => acc + r[key], 0);
    const masterInlet = sum("subMeter");
    // Learned normal inflow. Comparing the inlet with its own past is not affected by
    // the home-meter error, so this gives the zone's real hidden loss.
    const expectedNormal = sum("normalUse");
    const excessLps = masterInlet - expectedNormal;

    return {
      rows,
      masterInlet,
      homeMeters: sum("homeMeters"),
      missing: sum("missing"),
      allowance: sum("allowance"),
      expectedNormal,
      excessLps,
      excessM3Day: Math.round(excessLps * 86.4)
    };
  }

  // Average drop below the node's normal pressure over its last few readings.
  function measuredPressureDrop(nodeId) {
    const history = state.pressures[nodeId];
    const mean = history.reduce((sum, p) => sum + p, 0) / history.length;
    return nodeById[nodeId].baseBar - mean;
  }

  function largestBranchDrop(branchId) {
    const ids = PIPES.filter((p) => p.branch === branchId).flatMap((p) => [p.a, p.b]);
    return Math.max(...ids.map(measuredPressureDrop));
  }

  // The confidence checks, in stage order, each decided from meter, logger or kit readings.
  function evaluateSignals(branchId, leak = null) {
    const drop = leak && leak.located
      ? (measuredPressureDrop(pipeById[leak.pipeId].a) + measuredPressureDrop(pipeById[leak.pipeId].b)) / 2
      : largestBranchDrop(branchId);

    const recent = state.mnfHistory.slice(-SIGNAL_READINGS);
    const nightOnly = recent.every((r) => r.night) && !state.isDaytime;
    const excess = recent.reduce((sum, r) => sum + r.actual - r.baseline, 0) / recent.length;

    const branch = computeWaterBalance().rows.find((r) => r.id === branchId);
    const heard = Boolean(leak && leak.located);

    return {
      drop,
      branch,
      list: [
        {
          stage: 1,
          label: "Missing water",
          active: branch.overAllowance,
          detail: `${branch.missing.toFixed(1)} L/s`
        },
        {
          stage: 1,
          label: "Night flow",
          active: nightOnly && excess > METER_ALLOWANCE_LPS,
          detail: nightOnly ? `${excess >= 0 ? "+" : "−"}${Math.abs(excess).toFixed(1)} L/s` : "night only"
        },
        {
          stage: 2,
          label: "Pressure drop",
          active: drop > PRESSURE_DROP_MIN_BAR,
          detail: `${formatDrop(drop)} bar`
        },
        {
          stage: 3,
          label: "Leak sound (kit)",
          active: heard,
          detail: heard ? `${Math.round(leak.correlation.peak * 100)}% match` : state.kit ? "listening" : "kit not deployed"
        }
      ]
    };
  }

  function formatDrop(drop) {
    const text = Math.abs(drop).toFixed(2);
    return text === "0.00" ? text : `${drop > 0 ? "−" : "+"}${text}`;
  }

  function injectLeak(pipeId, fractionFromA) {
    const pipe = pipeById[pipeId];
    if (!pipe) return;

    const clampedFrac = clamp(fractionFromA, 0.08, 0.92);
    const trueDistFromA = Math.round(pipe.lengthM * clampedFrac);
    const profile = SEVERITY_PROFILES[state.severityKey];
    const lossVariation = Math.round(profile.baseLossLph * (0.95 + Math.random() * 0.1));

    const leak = {
      id: nextLeakId++,
      pipeId,
      trueDistFromA,
      lossLph: pipeId === "N2-N5" && state.severityKey === "medium" && Math.abs(trueDistFromA - 80) <= 2
        ? 5642
        : lossVariation,
      pressureDropBar: profile.pressureDropBar,
      severityKey: state.severityKey,
      detectedTime: formatTime(state.clockMinutes),
      startMinutes: state.clockMinutes,
      readings: 0,
      confirmed: false,
      located: false
    };

    // One leak per pipe: clicking the same pipe again moves its leak.
    state.leaks = state.leaks.filter((l) => l.pipeId !== pipeId);
    state.leaks.push(leak);
    selectLeak(leak);

    // Detection needs new readings, so placing a leak restarts a paused clock.
    state.isRunning = true;
    if (state.showTrueSpot) {
      state.selectedNodeId = trueDistFromA <= pipe.lengthM / 2 ? pipe.a : pipe.b;
    }

    const nowStr = formatTime(state.clockMinutes);
    addLogEntry(nowStr, `Leak started on pipe ${pipe.a}–${pipe.b} (simulation)`, "sim");

    advanceTelemetryTick();
    renderAll();
  }

  function advanceTelemetryTick() {
    readPressures();

    const wb = computeWaterBalance();
    state.mnfHistory.push({
      night: !state.isDaytime,
      baseline: wb.expectedNormal,
      actual: wb.masterInlet + (Math.random() - 0.5) * 0.25
    });
    if (state.mnfHistory.length > 18) state.mnfHistory.shift();

    const nowStr = formatTime(state.clockMinutes);
    if (state.kit) reportKitResult(nowStr);

    // Stage 1 (missing water) and Stage 2 (low pressure) must agree for several readings.
    for (const leak of state.leaks) {
      if (leak.confirmed) continue;
      const branchId = pipeById[leak.pipeId].branch;
      const branch = wb.rows.find((r) => r.id === branchId);
      const unexplained = branch.missing - branchLeakLps(branchId, (l) => l.located);
      const bothWrong = unexplained > branch.allowance && largestBranchDrop(branchId) > PRESSURE_DROP_MIN_BAR;
      leak.readings = bothWrong ? leak.readings + 1 : 0;
      if (leak.readings < CONFIRM_READINGS) continue;
      leak.confirmed = true;
      leak.alertMinutes = state.clockMinutes;
      leak.detectedTime = nowStr;
      addLogEntry(nowStr, `Stage 1: Branch ${branchId} is missing water`, "alert", { device: `SUB-${branchId}` });
      const suspect = suspectPipe(branchId);
      addLogEntry(
        nowStr,
        `Stage 2: biggest pressure drop at ${suspect.pipe.a} and ${suspect.pipe.b}. Send the kit to ${suspect.pipe.street}`,
        "alert",
        { device: suspect.pipe.a }
      );
    }
  }

  function simulateIllegalTap() {
    state.theft = {
      branchId: "B",
      branchName: "Branch B, Usman Rd",
      lossLps: 3.0,
      detectedTime: formatTime(state.clockMinutes)
    };
    state.highlightedBranch = "B";
    selectTab("tab-water");
    const leakOnBranch = state.leaks.some((l) => pipeById[l.pipeId].branch === "B");
    addLogEntry(
      state.theft.detectedTime,
      leakOnBranch
        ? "Branch B is missing 3.0 L/s on top of the known leak. Possible illegal tap"
        : "Branch B is missing 3.0 L/s with no pressure drop. Possible illegal tap",
      "alert",
      { device: "SUB-B" }
    );
    advanceTelemetryTick();
    renderAll();
  }

  // Each click tries the next kind of attack.
  const ATTACKS = [
    { attack: "forged", text: "says N2 is normal, with a made-up signature" },
    { attack: "stolen-key", text: "says N2 is normal, signed with a key stolen from N7" },
    { attack: "replay", text: "an old genuine packet sent again" }
  ];
  let nextAttack = 0;

  function sendSpoofedPacket() {
    const { attack, text } = ATTACKS[nextAttack % ATTACKS.length];
    nextAttack += 1;
    const captured = deviceSession && deviceSession.captured;
    const device = attack === "replay" && captured ? captured.device : "N2";
    selectTab("tab-log");
    showRecords("log");
    addLogEntry(formatTime(state.clockMinutes), `Fake packet: ${text}`, "rejected", { device, attack });
  }

  function markRepaired() {
    const leak = selectedLeak();
    if (leak) {
      const pipe = pipeById[leak.pipeId];
      const nowStr = formatTime(state.clockMinutes);
      if (leak.confirmed) {
        pipe.pastLeaks += 1;
        addLogEntry(
          nowStr,
          `Repaired ${pipe.a}–${pipe.b}. It has now leaked ${pipe.pastLeaks} time${pipe.pastLeaks === 1 ? "" : "s"}`,
          "info"
        );
      } else {
        addLogEntry(nowStr, "Leak removed before it was confirmed, so no repair was recorded", "info");
      }
      state.leaks = state.leaks.filter((l) => l !== leak);
      window.LeakLensOps.closeByKey(`zone-${leak.id}`);
      if (state.kit && !state.leaks.some((l) => l.pipeId === state.kit.pipeId)) state.kit = null;
      selectLeak(selectedLeak());
      advanceTelemetryTick();
      renderAll();
      return;
    }

    if (state.theft) {
      addLogEntry(
        formatTime(state.clockMinutes),
        "Illegal tap on Branch B closed",
        "info"
      );
      state.theft = null;
      advanceTelemetryTick();
      renderAll();
    }
  }

  function repairAll() {
    let changed = false;
    if (state.leaks.length > 0) {
      for (const leak of state.leaks) {
        if (leak.confirmed) pipeById[leak.pipeId].pastLeaks += 1;
        window.LeakLensOps.closeByKey(`zone-${leak.id}`);
      }
      state.leaks = [];
      state.kit = null;
      selectLeak(null);
      changed = true;
    }
    if (state.theft) {
      state.theft = null;
      changed = true;
    }
    if (changed) {
      state.highlightedBranch = null;
      advanceTelemetryTick();
      addLogEntry(
        formatTime(state.clockMinutes),
        "Everything marked repaired",
        "info"
      );
      renderAll();
    }
  }

  function toggleDayNight() {
    state.isDaytime = !state.isDaytime;
    state.clockMinutes = state.isDaytime ? 11 * 60 + 30 : 2 * 60 + 39;

    addLogEntry(
      formatTime(state.clockMinutes),
      state.isDaytime
        ? "Switched to day. Traffic noise makes it harder for the kit to hear leaks"
        : "Switched to night. Quiet streets make leaks easier for the kit to hear",
      "info"
    );
    renderAll();
  }

  // The street shapes are drawn once. Moving and zooming only change their transform.
  let streetShapes = null;
  let streetLabels = null;
  let labelZoom = null;

  function renderStreetMap() {
    if (!streetShapes) {
      streetShapes = svgEl("g", {}, dom.streetLayer);
      streetLabels = svgEl("g", {}, dom.streetLayer);
      const shape = (name, cls) => svgEl("path", { class: cls, d: MAP.shapes[name] }, streetShapes);
      shape("parks", "map-park");
      shape("water", "map-water");
      shape("buildings", "map-building");
      shape("rail", "map-rail");
      // All the edges go under all the fills, so junctions join up.
      const roads = ["lane", "small", "mid", "main"];
      for (const road of roads) shape(road, `map-road-edge road-${road}`);
      for (const road of roads) shape(road, `map-road road-${road}`);
    }
    const origin = projectLatLng(MAP.origin.lat, MAP.origin.lng);
    const scale = Math.pow(2, state.mapZoom - MAP.zoom);
    const move = `translate(${origin.x.toFixed(1)} ${origin.y.toFixed(1)})`;
    streetShapes.setAttribute("transform", `${move} scale(${scale.toFixed(5)})`);
    streetLabels.setAttribute("transform", move);
    if (labelZoom !== state.mapZoom) {
      labelZoom = state.mapZoom;
      placeStreetLabels(origin, scale);
    }
  }

  // Names every street that has room at this zoom, main roads first. Pipes, sensors and
  // the supply drawing are kept clear, and streets with a pipe are named beside it.
  function placeStreetLabels(origin, scale) {
    streetLabels.innerHTML = "";
    // Taken spots, sorted into squares wider than any two radii together, so a name is
    // only compared with the spots around it.
    const CELL = 34;
    const taken = new Map();
    const cell = (v) => Math.floor(v / CELL);
    const take = (s) => {
      const key = `${cell(s.x)},${cell(s.y)}`;
      if (!taken.has(key)) taken.set(key, []);
      taken.get(key).push(s);
    };
    const isTaken = (s) => {
      for (let i = -1; i <= 1; i++) {
        for (let j = -1; j <= 1; j++) {
          const near = taken.get(`${cell(s.x) + i},${cell(s.y) + j}`);
          if (near && near.some((t) => Math.hypot(s.x - t.x, s.y - t.y) < s.r + t.r)) return true;
        }
      }
      return false;
    };
    const block = (x, y, r) => take({ x: x - origin.x, y: y - origin.y, r });
    for (const node of NODES) block(node.x, node.y, 17);
    for (const pipe of PIPES) {
      const steps = Math.ceil(pipe.points[pipe.points.length - 1].along / 8);
      for (let i = 0; i <= steps; i++) {
        const p = pointOnPipe(pipe, i / steps);
        block(p.x, p.y, 3);
      }
    }
    const lake = projectLatLng(SUPPLY.lake.lat, SUPPLY.lake.lng);
    const junction = projectLatLng(SUPPLY.junction.lat, SUPPLY.junction.lng);
    for (let dx = -10; dx <= 130; dx += 20) block(lake.x + dx, lake.y + 28, 26);
    for (let t = 0; t <= 1; t += 0.1) {
      block(lake.x + (junction.x - lake.x) * t, lake.y - 12, 22);
      for (const id of Object.values(SUPPLY.feeds)) {
        const node = nodeById[id];
        block(junction.x + (node.x - junction.x) * t - 14, junction.y + (node.y - junction.y) * t, 24);
      }
    }

    const placed = [];
    const addLabel = (name, x, y, angle, cls, gap) => {
      const half = name.length * 2.7;
      const rad = (angle * Math.PI) / 180;
      const spots = [];
      for (let d = -half; d <= half; d += 6) {
        spots.push({ x: x + d * Math.cos(rad), y: y + d * Math.sin(rad), r: 6 });
      }
      const isBlocked = spots.some(isTaken);
      const isRepeat = placed.some((p) => p.name === name && Math.hypot(p.x - x, p.y - y) < gap);
      if (isBlocked || isRepeat) return;
      spots.forEach(take);
      placed.push({ name, x, y });
      svgEl("text", {
        class: cls,
        transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle})`
      }, streetLabels, name);
    };

    for (const [name, x, y] of MAP.parkLabels) {
      addLabel(name, x * scale, y * scale, 0, "map-label map-label-park", 400);
    }
    const metresToPx = scale * 256 * Math.pow(2, MAP.zoom) / (40075017 * Math.cos((MAP.origin.lat * Math.PI) / 180));
    for (const [name, rank, x, y, angle, roomM, hasPipe] of MAP.roadLabels) {
      if (name.length * 5.4 > roomM * metresToPx) continue;
      // Beside the pipe: below a flat one, left of an upright one.
      const side = !hasPipe ? 0 : Math.abs(angle) > 45 ? 16 : 11;
      const rad = (angle * Math.PI) / 180;
      const dir = angle < -45 ? -1 : 1;
      addLabel(
        name,
        x * scale - Math.sin(rad) * side * dir,
        y * scale + Math.cos(rad) * side * dir,
        angle,
        rank < 2 || hasPipe ? "map-label" : "map-label map-label-small",
        330
      );
    }
  }

  function buildNetworkSvg() {
    updateScreenCoords();
    renderStreetMap();
    buildSupplyLayer();
    renderScaleBar();

    dom.pipesLayer.innerHTML = "";
    dom.nodesLayer.innerHTML = "";

    for (const pipe of PIPES) {
      const g = svgEl("g", { class: "pipe-group", "data-pipe-id": pipe.id });
      const d = pipePath(pipe);
      const coreLine = svgEl("path", { class: "pipe-core", d });
      const flowLine = svgEl("path", { class: "pipe-flow", d });
      const hitLine = svgEl("path", { class: "pipe-hit", d });

      hitLine.addEventListener("mousemove", (evt) => {
        const meters = Math.round(pipe.lengthM * getClickFractionOnPipe(evt, pipe));
        dom.mapHoverReadout.textContent = `${pipe.street}, ${pipe.lengthM} m pipe. Click to add a leak ${meters} m from ${pipe.a}.`;
      });

      hitLine.addEventListener("mouseleave", () => {
        dom.mapHoverReadout.textContent = "Click any pipe to add a leak. Scroll to zoom.";
      });

      hitLine.addEventListener("click", (evt) => {
        injectLeak(pipe.id, getClickFractionOnPipe(evt, pipe));
      });

      g.appendChild(coreLine);
      g.appendChild(flowLine);
      g.appendChild(hitLine);
      dom.pipesLayer.appendChild(g);
    }

    for (const node of NODES) {
      const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
      g.setAttribute("class", "node-group");
      g.setAttribute("data-node-id", node.id);
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-label", `Sensor ${node.id}, ${node.asset}`);

      const circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("class", "node-ring");
      circle.setAttribute("cx", node.x);
      circle.setAttribute("cy", node.y);
      circle.setAttribute("r", 15);

      const label = document.createElementNS("http://www.w3.org/2000/svg", "text");
      label.setAttribute("class", "node-label");
      label.setAttribute("x", node.x);
      label.setAttribute("y", node.y);
      label.textContent = node.id;

      const selectNode = () => {
        state.selectedNodeId = node.id;
        selectTab("tab-sensors");
        renderNodeSelector();
        renderNetworkState();
        renderScoreChart();
      };

      g.addEventListener("click", selectNode);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectNode();
        }
      });

      g.appendChild(circle);
      g.appendChild(label);
      dom.nodesLayer.appendChild(g);
    }
  }

  function svgEl(tag, attrs, parent, text) {
    const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    if (text !== undefined) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  }

  function toggleBranchHighlight(branchId) {
    state.highlightedBranch = state.highlightedBranch === branchId ? null : branchId;
    renderHeaderAndControls();
    renderNetworkState();
    renderWaterBalancePanel();
  }

  // Map icons for the flow meters, keyed "master", "A" and "B".
  const mapMeters = new Map();

  // Water source, inlet main, and the feed into each branch with its meter.
  function buildSupplyLayer() {
    dom.supplyLayer.innerHTML = "";
    mapMeters.clear();
    const at = (p) => projectLatLng(p.lat, p.lng);
    const lake = at(SUPPLY.lake);
    const junction = at(SUPPLY.junction);
    const scale = Math.pow(2, state.mapZoom - DEFAULT_MAP_CENTER.zoom);

    const drawPipe = (from, to) => {
      const line = { x1: from.x, y1: from.y, x2: to.x, y2: to.y };
      svgEl("line", { ...line, class: "supply-pipe" }, dom.supplyLayer);
      svgEl("line", { ...line, class: "supply-flow" }, dom.supplyLayer);
    };
    drawPipe(lake, junction);

    // Arrow where the inlet main comes in, pointing into the zone.
    svgEl("path", {
      class: "inlet-arrow",
      d: `M${(lake.x - 6).toFixed(1)},${(lake.y - 9).toFixed(1)} L${(lake.x + 8).toFixed(1)},${lake.y.toFixed(1)} L${(lake.x - 6).toFixed(1)},${(lake.y + 9).toFixed(1)} Z`
    }, dom.supplyLayer);
    // Zoomed out, the name would cover the meter readings.
    if (scale > 0.8) {
      // Below the inlet, where the master meter's reading is not.
      const label = { class: "lake-label", x: (lake.x - 10).toFixed(1), "text-anchor": "start" };
      svgEl("text", { ...label, y: (lake.y + 22).toFixed(1) }, dom.supplyLayer, "Inlet main from");
      svgEl("text", { ...label, y: (lake.y + 34).toFixed(1) }, dom.supplyLayer, "Chembarambakkam (~23 km)");
    }

    const meters = [];
    for (const branch of BRANCHES) {
      const node = nodeById[SUPPLY.feeds[branch.id]];
      drawPipe(junction, node);
      meters.push({
        key: branch.id,
        letter: branch.id,
        x: (junction.x + node.x) / 2,
        y: (junction.y + node.y) / 2,
        text: { dx: -14, dy: 3, anchor: "end" }
      });
    }
    meters.push({ key: "master", letter: "M", ...at(SUPPLY.master), text: { dx: 4, dy: -16, anchor: "middle" } });

    for (const m of meters) {
      const g = svgEl("g", { class: "map-meter" }, dom.supplyLayer);
      const title = svgEl("title", {}, g);
      svgEl("circle", { class: "map-meter-ring", cx: m.x, cy: m.y, r: 10 }, g);
      svgEl("text", { class: "map-meter-letter", x: m.x, y: m.y }, g, m.letter);
      const value = svgEl("text", {
        class: "map-meter-value",
        x: m.x + m.text.dx,
        y: m.y + m.text.dy,
        "text-anchor": m.text.anchor
      }, g);
      if (m.key !== "master") {
        g.classList.add("is-clickable");
        g.addEventListener("click", () => toggleBranchHighlight(m.key));
      }
      mapMeters.set(m.key, { g, title, value });
    }
  }

  // The three flow meters as shown on the map and on the dials.
  function flowMeters() {
    const wb = computeWaterBalance();
    const level = (statusClass) =>
      statusClass === "tone-bad" ? "is-theft" : statusClass === "tone-warn" ? "is-missing" : "";
    return [
      {
        key: "master",
        name: "Master meter",
        sub: "Zone 4 inlet",
        flow: wb.masterInlet,
        homes: wb.homeMeters,
        missing: wb.missing,
        level: wb.missing > wb.allowance ? "is-missing" : ""
      },
      ...wb.rows.map((r) => ({
        key: r.id,
        name: `Branch ${r.id} meter`,
        sub: r.name.split(", ")[1],
        flow: r.subMeter,
        homes: r.homeMeters,
        missing: r.missing,
        level: level(r.statusClass)
      }))
    ];
  }

  function setMeterLevel(el, level) {
    el.classList.toggle("is-missing", level === "is-missing");
    el.classList.toggle("is-theft", level === "is-theft");
  }

  function renderMapMeters() {
    dom.networkSvg.classList.toggle("is-paused", !state.isRunning);
    const wb = computeWaterBalance();
    const speedRatio = clamp(wb.masterInlet / 20, 0.75, 2.1);
    dom.networkSvg.style.setProperty("--supply-flow-dur", `${(0.92 / speedRatio).toFixed(2)}s`);
    dom.networkSvg.style.setProperty("--pipe-flow-dur", `${(1.5 / speedRatio).toFixed(2)}s`);
    for (const m of flowMeters()) {
      const icon = mapMeters.get(m.key);
      setMeterLevel(icon.g, m.level);
      icon.value.textContent = `${m.flow.toFixed(1)} L/s`;
      icon.title.textContent = `${m.name} (${m.sub}): ${m.flow.toFixed(1)} L/s in, homes use ${m.homes.toFixed(1)} L/s, ${m.missing.toFixed(1)} L/s missing`;
    }
  }

  const GAUGE = { cx: 60, cy: 58, r: 44, start: -120, sweep: 240 };

  function gaugePoint(fraction, radius) {
    const rad = ((GAUGE.start + clamp(fraction, 0, 1) * GAUGE.sweep) * Math.PI) / 180;
    return [GAUGE.cx + radius * Math.sin(rad), GAUGE.cy - radius * Math.cos(rad)].map((v) => v.toFixed(2));
  }

  function gaugeArc(from, to) {
    const large = (to - from) * GAUGE.sweep > 180 ? 1 : 0;
    return `M${gaugePoint(from, GAUGE.r)} A${GAUGE.r},${GAUGE.r} 0 ${large} 1 ${gaugePoint(to, GAUGE.r)}`;
  }

  // The smallest scale that leaves some room above the flow, so the needle sits mid-dial
  // both at night (a few L/s) and in the day.
  const GAUGE_SCALES = [5, 10, 20, 30, 40, 50, 75, 100, 150, 200];
  const gaugeMax = (flow) => GAUGE_SCALES.find((s) => s >= flow * 1.25) || Math.ceil((flow * 1.25) / 50) * 50;

  const gauges = new Map();

  function createGauge(m) {
    const card = document.createElement("div");
    card.className = "gauge";
    const svg = svgEl("svg", { viewBox: "0 0 120 98", role: "img" }, card);
    svgEl("path", { class: "gauge-track", d: gaugeArc(0, 1) }, svg);
    const gap = svgEl("path", { class: "gauge-gap" }, svg);
    const ticks = [0, 1].map((f) => {
      const [x, y] = gaugePoint(f, GAUGE.r - 12);
      return { f, el: svgEl("text", { class: "gauge-tick", x, y }, svg) };
    });
    const homes = svgEl("line", {
      class: "gauge-homes",
      x1: GAUGE.cx,
      y1: GAUGE.cy - GAUGE.r - 6,
      x2: GAUGE.cx,
      y2: GAUGE.cy - GAUGE.r + 6
    }, svg);
    const needle = svgEl("line", {
      class: "gauge-needle",
      x1: GAUGE.cx,
      y1: GAUGE.cy,
      x2: GAUGE.cx,
      y2: GAUGE.cy - (GAUGE.r - 5)
    }, svg);
    svgEl("circle", { class: "gauge-hub", cx: GAUGE.cx, cy: GAUGE.cy, r: 4 }, svg);
    const value = svgEl("text", { class: "gauge-value", x: GAUGE.cx, y: 92 }, svg);

    const name = document.createElement("strong");
    name.textContent = m.name;
    const detail = document.createElement("span");
    detail.className = "gauge-detail";
    card.append(name, detail);
    dom.gaugeRow.appendChild(card);
    return { card, svg, gap, ticks, homes, needle, value, detail };
  }

  // Needle = water flowing in, green mark = water the home meters counted,
  // coloured arc between them = missing water.
  function renderGauges() {
    for (const m of flowMeters()) {
      if (!gauges.has(m.key)) gauges.set(m.key, createGauge(m));
      const g = gauges.get(m.key);
      const max = gaugeMax(m.flow);
      const flowFrac = m.flow / max;
      const homesFrac = m.homes / max;

      setMeterLevel(g.card, m.level);
      g.gap.setAttribute("d", gaugeArc(homesFrac, flowFrac));
      for (const { f, el } of g.ticks) el.textContent = String(Number((f * max).toFixed(1)));
      const needleDeg = GAUGE.start + clamp(flowFrac, 0, 1) * GAUGE.sweep;
      const homesDeg = GAUGE.start + clamp(homesFrac, 0, 1) * GAUGE.sweep;
      g.needle.style.transform = `rotate(${needleDeg.toFixed(2)}deg)`;
      g.homes.style.transform = `rotate(${homesDeg.toFixed(2)}deg)`;
      g.value.textContent = `${m.flow.toFixed(1)} L/s`;
      g.detail.textContent = `${m.missing.toFixed(1)} L/s missing`;
      g.svg.setAttribute(
        "aria-label",
        `${m.name}: ${m.flow.toFixed(1)} litres per second in, home meters ${m.homes.toFixed(1)}, missing ${m.missing.toFixed(1)}`
      );
    }
  }

  function getClickFractionOnPipe(evt, pipe) {
    const svg = dom.networkSvg;
    const pt = svg.createSVGPoint();
    pt.x = evt.clientX;
    pt.y = evt.clientY;
    const ctm = svg.getScreenCTM();
    if (!ctm) return 0.5;
    const svgPt = pt.matrixTransform(ctm.inverse());

    // Nearest spot on any straight piece of the pipe.
    const pts = pipe.points;
    let best = { gap: Infinity, along: 0 };
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const vx = pts[i].x - a.x;
      const vy = pts[i].y - a.y;
      const t = clamp(((svgPt.x - a.x) * vx + (svgPt.y - a.y) * vy) / (vx * vx + vy * vy || 1), 0, 1);
      const gap = Math.hypot(svgPt.x - a.x - vx * t, svgPt.y - a.y - vy * t);
      if (gap < best.gap) best = { gap, along: a.along + (pts[i].along - a.along) * t };
    }
    return clamp(best.along / pts[pts.length - 1].along, 0.08, 0.92);
  }

  // "suspect": an end of the pipe Stage 2 points to. "low": pressure below normal.
  function getNodeVisualState(nodeId) {
    const leak = selectedLeak();
    if (leak && leak.confirmed && !leak.located) {
      const { pipe } = suspectPipe(pipeById[leak.pipeId].branch);
      if (nodeId === pipe.a || nodeId === pipe.b) return "suspect";
    }
    return measuredPressureDrop(nodeId) > PRESSURE_DROP_MIN_BAR ? "low" : "normal";
  }

  function renderNetworkState() {
    renderMapMeters();
    dom.branchLayer.innerHTML = "";
    if (state.highlightedBranch) {
      for (const pipe of PIPES) {
        if (pipe.branch !== state.highlightedBranch) continue;
        svgEl("path", { class: "branch-glow", d: pipePath(pipe) }, dom.branchLayer);
      }
    }

    const pipeEls = dom.pipesLayer.querySelectorAll(".pipe-group");
    pipeEls.forEach((el) => {
      const pid = el.getAttribute("data-pipe-id");
      const pipe = pipeById[pid];
      const risk = computePipeRisk(pipe);
      el.classList.toggle("is-leaking", state.leaks.some(
        (l) => l.pipeId === pid && (state.showTrueSpot || l.located)
      ));
      el.classList.remove("risk-low", "risk-medium", "risk-high");
      if (state.showPipeRisk) {
        el.classList.add(risk.tierClass);
      }
    });

    const nodeEls = dom.nodesLayer.querySelectorAll(".node-group");
    nodeEls.forEach((el) => {
      const nid = el.getAttribute("data-node-id");
      const vState = getNodeVisualState(nid);

      el.classList.toggle("is-selected", nid === state.selectedNodeId);
      el.classList.toggle("is-elevated", vState === "low");
      el.classList.toggle("is-leak-noise", vState === "suspect");
    });

    dom.markersLayer.innerHTML = "";
    for (const leak of state.leaks) renderLeakMarkers(leak);
    if (state.kit) renderKitMarkers(pipeById[state.kit.pipeId]);
    renderLegend();
    document.dispatchEvent(new CustomEvent("leaklens:zone-map"));
  }

  // The legend lists only the symbols that are on the map right now.
  function renderLegend() {
    const states = NODES.map((n) => getNodeVisualState(n.id));
    dom.legendLow.hidden = !states.includes("low");
    dom.legendSuspect.hidden = !states.includes("suspect");
    dom.legendKit.hidden = !state.kit;
    dom.legendReal.hidden = !(state.showTrueSpot && state.leaks.length > 0);
  }

  // Beside an upright pipe, above a flat one, unless a sensor or the map edge is in the way.
  function foundLabelSpot(x, y, isFlat, width) {
    const beside = width / 2 + 20;
    const right = { x: x + beside, y: y - 8 };
    const left = { x: x - beside, y: y - 8 };
    const above = { x, y: y - 24 };
    const below = { x, y: y + 34 };
    const spots = isFlat ? [above, below, right, left] : [right, left, above, below];
    const isClear = (s) =>
      s.x - width / 2 > 4 &&
      s.x + width / 2 < SVG_W - 4 &&
      s.y > 14 &&
      NODES.every((n) => Math.abs(n.x - s.x) > width / 2 + 17 || Math.abs(n.y - (s.y - 4)) > 25);
    return spots.find(isClear) || spots[0];
  }

  function renderKitMarkers(pipe) {
    state.kit.positions.forEach((m, i) => {
      const { x, y } = pointOnPipe(pipe, m / pipe.lengthM);
      svgEl("rect", { class: "kit-node", x: x - 5, y: y - 5, width: 10, height: 10, rx: 2 }, dom.markersLayer);
      svgEl("text", { class: "kit-label", x, y: y - 9, "text-anchor": "middle" }, dom.markersLayer, `K${i + 1}`);
    });
  }

  function renderLeakMarkers(leak) {
    const pipe = pipeById[leak.pipeId];
    if (state.showTrueSpot) {
      const spot = pointOnPipe(pipe, leak.trueDistFromA / pipe.lengthM);
      svgEl("circle", { class: "real-leak-ring", cx: spot.x, cy: spot.y, r: 14 }, dom.markersLayer);
    }

    if (leak.located) {
      const { x: ex, y: ey, from, to } = pointOnPipe(pipe, leak.estDistFromA / pipe.lengthM);
      svgEl("circle", { class: "leak-pulse-ring", cx: ex, cy: ey, r: 10 }, dom.markersLayer);
      svgEl("circle", { class: "found-leak-dot", cx: ex, cy: ey, r: 7 }, dom.markersLayer);
      const text = `${Math.round(leak.estDistFromA)} m from ${pipe.a}`;
      const isFlat = Math.abs(to.x - from.x) > Math.abs(to.y - from.y);
      const at = foundLabelSpot(ex, ey, isFlat, text.length * 7.6);
      svgEl("text", { class: "found-leak-label", x: at.x, y: at.y, "text-anchor": "middle" }, dom.markersLayer, text);
    }
  }

  function renderAcousticWaves() {
    dom.wavesLayer.innerHTML = "";
    if (!state.showTrueSpot) return;
    for (const leak of state.leaks) renderLeakWaves(leak);
  }

  function renderLeakWaves(leak) {
    const pipe = pipeById[leak.pipeId];
    const trueFrac = leak.trueDistFromA / pipe.lengthM;

    for (let k = 0; k < 3; k++) {
      const raw = (state.wavePhase + k / 3) % 1;
      const p = 1 - Math.pow(1 - raw, 1.35);
      const towardsA = pointOnPipe(pipe, trueFrac * (1 - p));
      const towardsB = pointOnPipe(pipe, trueFrac + (1 - trueFrac) * p);
      const opacity = (1 - raw) * 0.85;

      for (const { x: cx, y: cy } of [towardsA, towardsB]) {
        svgEl("circle", {
          class: "wave-halo",
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: (5.8 - raw * 1.6).toFixed(1),
          "fill-opacity": (opacity * 0.28).toFixed(2)
        }, dom.wavesLayer);
        svgEl("circle", {
          class: "wave",
          cx: cx.toFixed(1),
          cy: cy.toFixed(1),
          r: (3.4 - raw * 0.8).toFixed(1),
          "fill-opacity": opacity.toFixed(2)
        }, dom.wavesLayer);
      }
    }
  }

  function renderHeaderAndControls() {
    dom.simClock.textContent = formatTime(state.clockMinutes);
    dom.nightBtn.setAttribute("aria-pressed", String(!state.isDaytime));
    dom.dayBtn.setAttribute("aria-pressed", String(state.isDaytime));
    dom.toggleSimBtn.textContent = state.isRunning ? "Pause" : "Resume";

    const confirmed = state.leaks.filter((l) => l.confirmed).length;
    const isChecking = confirmed < state.leaks.length;
    const parts = [];
    if (confirmed > 0) parts.push(`${confirmed} leak${confirmed > 1 ? "s" : ""}`);
    if (state.theft) parts.push("1 illegal tap");
    if (isChecking) parts.push("checking meters and pressure");
    const text = parts.join(", ") || "No leaks";
    const status = text[0].toUpperCase() + text.slice(1);
    // Only touch the live region when it changes, so screen readers are not spammed.
    if (dom.headerAlertText.textContent !== status) dom.headerAlertText.textContent = status;
    dom.headerAlertText.classList.toggle("is-bad", confirmed > 0 || Boolean(state.theft));
    dom.headerAlertText.classList.toggle("is-checking", isChecking && confirmed === 0 && !state.theft);
  }

  function selectTab(id) {
    for (const tab of dom.tabs.children) {
      const isSelected = tab.id === id;
      tab.setAttribute("aria-selected", String(isSelected));
      tab.tabIndex = isSelected ? 0 : -1;
      document.getElementById(tab.getAttribute("aria-controls")).hidden = !isSelected;
    }
    scheduleChartResize();
  }

  // The three stages, each { title, detail, status: "done" | "active" | "todo" | "stop" }.
  const STAGE_TITLES = ["Is water missing?", "Which section?", "Exactly where?"];
  const STAGE_MARKS = { done: "✓", active: "", todo: "", stop: "✕" };
  const STAGE_STATUS_TEXT = { done: "done", active: "in progress", todo: "not started", stop: "stopped here" };
  const stageItems = [];

  function renderStages(steps) {
    if (stageItems.length === 0) {
      STAGE_TITLES.forEach((title, i) => {
        const li = document.createElement("li");
        const mark = document.createElement("span");
        mark.className = "stage-mark";
        const body = document.createElement("span");
        body.className = "stage-body";
        const head = document.createElement("span");
        head.className = "stage-title";
        const detail = document.createElement("span");
        detail.className = "stage-detail";
        const status = document.createElement("span");
        status.className = "visually-hidden";
        // The number is in the circle; screen readers still hear "Stage N".
        const sr = document.createElement("span");
        sr.className = "visually-hidden";
        sr.textContent = `Stage ${i + 1}: `;
        head.append(sr, title);
        body.append(head, status, detail);
        li.append(mark, body);
        dom.stageTracker.appendChild(li);
        stageItems.push({ li, mark, detail, status });
      });
    }
    steps.forEach((step, i) => {
      const item = stageItems[i];
      item.li.className = `stage is-${step.status}`;
      item.mark.textContent = STAGE_MARKS[step.status] || String(i + 1);
      item.status.textContent = ` (${STAGE_STATUS_TEXT[step.status]}) `;
      item.detail.textContent = step.detail;
      if (step.status === "active") item.li.setAttribute("aria-current", "step");
      else item.li.removeAttribute("aria-current");
    });
  }

  function renderConfidence(signals) {
    dom.confidencePct.textContent = `${signals.filter((s) => s.active).length} of ${signals.length} checks agree`;

    dom.signalList.innerHTML = "";
    for (const sig of signals) {
      const li = document.createElement("li");
      li.classList.toggle("is-on", sig.active);
      const mark = document.createElement("span");
      mark.className = "mark";
      mark.textContent = sig.active ? "✓" : "–";
      const label = document.createElement("span");
      label.textContent = sig.label;
      const detail = document.createElement("span");
      detail.textContent = sig.detail;
      li.append(mark, label, detail);
      dom.signalList.appendChild(li);
    }
  }

  // Shown under the leak card when a leak and a theft are active together.
  function renderTheftNote() {
    const both = Boolean(state.leaks.length > 0 && state.theft);
    dom.theftNote.classList.toggle("hidden", !both);
    if (!both) return;
    const { branchId, lossLps } = state.theft;
    const sameBranch = state.leaks.some((l) => pipeById[l.pipeId].branch === branchId);
    dom.theftNoteTitle.textContent = `Possible illegal tap in Branch ${branchId}`;
    dom.theftNoteDetail.textContent =
      `${lossLps.toFixed(1)} L/s is missing ` +
      (sameBranch ? "on top of the leak." : "with no pressure drop.");
  }

  // One button per leak when several are active. Buttons are kept between ticks so
  // clicks are not lost.
  const leakButtons = new Map();

  function renderLeakPicker() {
    dom.leakPicker.classList.toggle("hidden", state.leaks.length < 2);
    for (const [id, btn] of leakButtons) {
      if (!state.leaks.some((l) => l.id === id)) {
        btn.remove();
        leakButtons.delete(id);
      }
    }
    for (const leak of state.leaks) {
      let btn = leakButtons.get(leak.id);
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "choice";
        btn.addEventListener("click", () => {
          selectLeak(leak);
          renderAlertPanel();
        });
        leakButtons.set(leak.id, btn);
        dom.leakPicker.appendChild(btn);
      }
      const pipe = pipeById[leak.pipeId];
      btn.textContent = leak.located
        ? `${pipe.a}–${pipe.b}`
        : leak.confirmed
        ? `Branch ${pipe.branch}`
        : "Checking…";
      const isSelected = leak === selectedLeak();
      btn.classList.toggle("is-selected", isSelected);
      btn.setAttribute("aria-pressed", String(isSelected));
    }
  }

  function formatLoss(lossLph) {
    return `${formatNumber(lossLph)} litres an hour`;
  }

  // Lowest pressure at either end of the leaking pipe is below the safe level.
  function contaminationRisk(leak) {
    const pipe = pipeById[leak.pipeId];
    const low = (id) => nodeById[id].baseBar - measuredPressureDrop(id);
    return Math.min(low(pipe.a), low(pipe.b)) < LOW_PRESSURE_BAR;
  }

  const PRIORITY = { high: "P1 · urgent", medium: "P2 · today", low: "P3 · this week" };

  function createZoneOrder(leak) {
    if (!leak || !leak.located) return null;
    const pipe = pipeById[leak.pipeId];
    const spot = pointOnPipe(pipe, leak.estDistFromA / pipe.lengthM);
    const id = leak.id;
    return window.LeakLensOps.createOrder({
      key: `zone-${id}`,
      title: `${SEVERITY_PROFILES[leak.severityKey].label} leak, ${pipe.street}`,
      priority: PRIORITY[leak.severityKey],
      place: `${pipe.street}, T. Nagar (pipe ${pipe.a}–${pipe.b})`,
      digText: `Dig ${Math.round(leak.estDistFromA)} m along the pipe from ${pipe.a}`,
      lat: spot.lat,
      lng: spot.lng,
      pipe: `${pipe.material}, ${pipe.ageYears} years old, ${pipe.pastLeaks} past leak${pipe.pastLeaks === 1 ? "" : "s"}`,
      lossLps: leak.lossLph / 3600,
      contamination: contaminationRisk(leak),
      valves: `at ${pipe.a} and ${pipe.b}`,
      onRepair: () => repairLeakById(id)
    });
  }

  function repairLeakById(id) {
    const leak = state.leaks.find((l) => l.id === id);
    if (!leak) return;
    selectLeak(leak);
    markRepaired();
  }

  function renderZoneHealth() {
    const devices = [
      { id: "M", where: "Zone inlet meter" },
      ...BRANCHES.map((b) => ({ id: `SUB-${b.id}`, where: `${b.name} meter` })),
      ...NODES.map((n) => ({ id: n.id, where: n.asset, special: n.id === "N7" ? "low-battery" : n.id === "N9" ? "4g" : undefined }))
    ];
    dom.zoneHealthSummary.textContent = window.LeakLensOps.renderHealthChips(dom.zoneHealthGrid, dom.zoneHealthIssues, devices, zoneHealthTick);
  }
  let zoneHealthTick = 0;

  // From the start of the leak to the Stage 1 and 2 alert. The crew visit comes on top.
  function alertMinutes(leak) {
    return Math.max(1, (leak.alertMinutes ?? state.clockMinutes) - leak.startMinutes);
  }

  function renderAlertPanel() {
    const isClear = state.leaks.length === 0 && !state.theft;
    dom.alertCardContainer.classList.toggle("hidden", isClear);
    dom.noAlertState.classList.toggle("hidden", !isClear);
    dom.repairAllBtn.classList.toggle("hidden", state.leaks.length + (state.theft ? 1 : 0) < 2);
    renderLeakPicker();
    renderTheftNote();

    const leak = selectedLeak();
    const isLocated = Boolean(leak && leak.located);
    dom.deployKitBtn.classList.toggle("hidden", !(leak && leak.confirmed && !leak.located));
    dom.zoneWoBtn.classList.toggle("hidden", !isLocated);
    dom.zoneFoundRow.classList.toggle("hidden", !isLocated);
    const lossLps = leak ? leak.lossLph / 3600 : state.theft ? state.theft.lossLps : 0;
    dom.zoneSaved.textContent = window.LeakLensOps.savings(lossLps).short;
    const lowPressure = leak ? contaminationRisk(leak) : false;
    dom.zoneWarn.classList.toggle("hidden", !lowPressure);
    dom.zoneWarn.textContent = window.LeakLensOps.CONTAMINATION_SHORT;
    if (isLocated) dom.zoneFound.textContent = window.LeakLensOps.howFast(`${alertMinutes(leak)} min`);
    dom.gpsRow.classList.toggle("hidden", !isLocated);
    dom.accuracyRow.classList.toggle("hidden", !isLocated || !state.showTrueSpot);
    if (!isLocated) {
      dom.corrFormula.textContent = "";
      renderCorrelationChart(null, leak ? "No clear leak sound yet" : "No leak to locate");
    }

    if (!leak) {
      if (!state.theft) return;
      const signals = evaluateSignals(state.theft.branchId);
      dom.alertTitle.textContent = state.theft.branchName;
      dom.metricLocation.textContent = "Possible illegal tap";
      dom.alertHint.textContent = "Water is missing but pressure is normal, so it is not a leak in the main.";
      dom.metricLoss.textContent = formatLoss(state.theft.lossLps * 3600);
      dom.metricDetected.textContent = state.theft.detectedTime;
      renderStages([
        { status: "done", detail: `Branch ${state.theft.branchId}: ${signals.branch.missing.toFixed(1)} L/s missing` },
        { status: "stop", detail: "No pressure drop on any logger" },
        { status: "todo", detail: "Inspect house connections for suction motors" }
      ]);
      renderConfidence(signals.list);
      return;
    }

    const pipe = pipeById[leak.pipeId];
    const signals = evaluateSignals(pipe.branch, leak);
    const missingText = `Branch ${pipe.branch}: ${signals.branch.missing.toFixed(1)} L/s missing`;
    renderConfidence(signals.list);
    dom.metricLoss.textContent = formatLoss(leak.lossLph);
    dom.metricDetected.textContent = leak.confirmed ? leak.detectedTime : "Not yet";

    if (!leak.confirmed) {
      const count = Math.min(leak.readings, CONFIRM_READINGS);
      dom.alertTitle.textContent = BRANCHES.find((b) => b.id === pipe.branch).name;
      dom.metricLocation.textContent = "Checking…";
      dom.alertHint.textContent = `Meters and pressure must agree ${CONFIRM_READINGS} times in a row: ${count} of ${CONFIRM_READINGS}.`;
      renderStages([
        { status: "active", detail: `Comparing meters: ${count} of ${CONFIRM_READINGS} readings` },
        { status: "todo", detail: "Waits for Stage 1" },
        { status: "todo", detail: "Waits for Stage 2" }
      ]);
      return;
    }

    if (!leak.located) {
      dom.alertTitle.textContent = BRANCHES.find((b) => b.id === pipe.branch).name;
      const suspect = suspectPipe(pipe.branch);
      const kitHere = state.kit && state.kit.pipeId === suspect.pipe.id;
      dom.metricLocation.textContent = `Suspect section: ${suspect.pipe.street}`;
      dom.alertHint.textContent = kitHere
        ? "The kit hears no clear leak sound yet and keeps listening. Night is quieter."
        : `Pressure dropped most at ${suspect.pipe.a} and ${suspect.pipe.b} (${formatDrop(suspect.drop)} bar).`;
      dom.deployKitBtn.classList.toggle("hidden", Boolean(kitHere));
      renderStages([
        { status: "done", detail: missingText },
        { status: "done", detail: `${suspect.pipe.street} (${suspect.pipe.a}–${suspect.pipe.b})` },
        { status: "active", detail: kitHere ? "Kit is listening" : "Deploy the portable kit" }
      ]);
      return;
    }

    const spot = pointOnPipe(pipe, leak.estDistFromA / pipe.lengthM);
    const distM = Math.round(leak.distFromAnchorEst);
    const dtSec = (Math.abs(leak.deltaMs) / 1000).toFixed(4);
    const digText = `Dig ${Math.round(leak.estDistFromA)} m along the pipe from ${pipe.a}`;

    dom.alertTitle.textContent = `${SEVERITY_PROFILES[leak.severityKey].label} leak, ${pipe.street}`;
    dom.metricLocation.textContent = digText;
    dom.alertHint.textContent = `Kit nodes ${leak.anchorNodeId} and ${leak.partnerNodeId} heard it, to within about ${leak.accuracyM} m.`;
    dom.metricGps.textContent = `${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}`;
    dom.mapsLink.href = `https://www.google.com/maps/search/?api=1&query=${spot.lat.toFixed(6)},${spot.lng.toFixed(6)}`;
    const offBy = Math.round(Math.abs(leak.estDistFromA - leak.trueDistFromA));
    dom.metricAccuracy.textContent = offBy < 1 ? "Under 1 m" : `${offBy} m`;
    dom.corrFormula.textContent =
      `Distance = (${leak.spanM} m ${leak.deltaMs < 0 ? "+" : "−"} ${assumedSpeed(pipe)} m/s × ${dtSec} s) ÷ 2 = ${distM} m from ${leak.anchorNodeId}, ` +
      `so ${Math.round(leak.estDistFromA)} m from logger ${pipe.a}`;
    renderStages([
      { status: "done", detail: missingText },
      { status: "done", detail: `${pipe.street} (${pipe.a}–${pipe.b})` },
      { status: "done", detail: `Within about ${leak.accuracyM} m` }
    ]);
    renderCorrelationChart(leak.correlation);
  }

  // On the one-screen layout each chart has a fixed height (data-fit-h) so its tab fits.
  const FIT = window.matchMedia("(min-width: 1400px) and (min-height: 760px)");

  // On the one-screen layout the chart's box is sized by CSS to fill its tab; draw at that size.
  function fitChartHeight(canvas, base) {
    const h = canvas.parentElement ? canvas.parentElement.clientHeight : 0;
    return h > 20 ? h : base;
  }

  function prepareDynamicCanvas(canvas, aspectRatio, minHeight, maxHeight) {
    const parent = canvas.parentElement;
    const cssWidth = Math.max(240, (parent ? parent.clientWidth : canvas.clientWidth) || 440);
    const cssHeight = FIT.matches && canvas.dataset.fitH
      ? fitChartHeight(canvas, Number(canvas.dataset.fitH))
      : Math.round(clamp(cssWidth * aspectRatio, minHeight, maxHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);

    const targetW = Math.round(cssWidth * dpr);
    const targetH = Math.round(cssHeight * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
      canvas.style.height = `${cssHeight}px`;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssWidth, cssHeight);
    return { ctx, w: cssWidth, h: cssHeight };
  }

  function renderCorrelationChart(correlation, emptyMessage = "") {
    const { ctx, w, h } = prepareDynamicCanvas(dom.corrCanvas, 0.2, 150, 240);
    const pad = { left: 38, right: 14, top: 18, bottom: 26 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const msPerSample = 1000 / CORR_SAMPLE_RATE;
    const maxMs = correlation ? correlation.maxLag * msPerSample : 200;
    const minMs = -maxMs;
    const xForMs = (ms) => pad.left + ((ms - minMs) / (maxMs - minMs)) * plotW;

    ctx.strokeStyle = COLOR.line;
    ctx.lineWidth = 1;
    for (const msTick of [-200, -100, 0, 100, 200].filter((ms) => Math.abs(ms) <= maxMs)) {
      const gx = xForMs(msTick);
      ctx.beginPath();
      ctx.moveTo(gx, pad.top);
      ctx.lineTo(gx, h - pad.bottom);
      ctx.stroke();

      ctx.fillStyle = COLOR.muted;
      ctx.font = CHART_FONT;
      ctx.textAlign = "center";
      ctx.fillText(`${msTick} ms`, gx, h - 8);
    }

    const baseY = h - pad.bottom - 18;
    ctx.strokeStyle = COLOR.line;
    ctx.beginPath();
    ctx.moveTo(pad.left, baseY);
    ctx.lineTo(w - pad.right, baseY);
    ctx.stroke();

    ctx.fillStyle = COLOR.muted;
    ctx.font = CHART_FONT;
    ctx.textAlign = "left";
    ctx.fillText("Match", 0, pad.top + 4);

    if (!correlation) {
      ctx.fillStyle = COLOR.muted;
      ctx.font = CHART_FONT;
      ctx.textAlign = "center";
      ctx.fillText(emptyMessage, w / 2, h / 2);
      return;
    }

    const peakMs = correlation.peakLag * msPerSample;
    const peakHeight = plotH - 26;
    ctx.beginPath();
    correlation.values.forEach((val, i) => {
      const px = xForMs((i - correlation.maxLag) * msPerSample);
      const py = baseY - (val / correlation.peak) * peakHeight;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = COLOR.water;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const peakX = xForMs(peakMs);
    const peakY = baseY - peakHeight;
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = COLOR.leak;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX, baseY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = COLOR.leak;
    ctx.beginPath();
    ctx.arc(peakX, peakY, 4.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = COLOR.leak;
    ctx.font = CHART_FONT;
    ctx.textAlign = peakX > w - 170 ? "right" : "left";
    const labelX = peakX > w - 170 ? peakX - 8 : peakX + 8;
    ctx.fillText(`Best match: ${peakMs.toFixed(1)} ms`, labelX, peakY + 4);
  }

  // Rows are kept and updated in place: replacing them on every tick would drop
  // a click that is still in progress.
  const balanceRows = new Map();

  function balanceRow(id) {
    let tr = balanceRows.get(id);
    if (!tr) {
      tr = document.createElement("tr");
      if (id !== "master") {
        tr.addEventListener("click", () => toggleBranchHighlight(id));
      }
      balanceRows.set(id, tr);
      dom.branchBalanceTbody.appendChild(tr);
    }
    return tr;
  }

  const rowHtml = new WeakMap();

  function setRowHtml(tr, html) {
    if (rowHtml.get(tr) === html) return;
    rowHtml.set(tr, html);
    tr.innerHTML = html;
  }

  function renderWaterBalancePanel() {
    renderGauges();
    const wb = computeWaterBalance();
    const { ctx, w, h } = prepareDynamicCanvas(dom.mnfCanvas, 0.36, 150, 210);
    const pad = { left: 42, right: 14, top: 18, bottom: 24 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const maxVal = Math.max(6, wb.masterInlet * 1.2, ...state.mnfHistory.map((r) => r.actual * 1.2));
    const yFor = (v) => pad.top + (1 - clamp(v, 0, maxVal) / maxVal) * plotH;
    const xFor = (i) => pad.left + (i / Math.max(1, state.mnfHistory.length - 1)) * plotW;

    ctx.strokeStyle = COLOR.line;
    ctx.lineWidth = 1;
    // Three or four round values that fit the data, so low night flow is not squashed.
    const step = [1, 2, 5, 10, 20].find((st) => maxVal / st <= 4.5) || 50;
    const ticks = [];
    for (let t = step; t < maxVal; t += step) ticks.push(t);
    for (const t of ticks) {
      const gy = yFor(t);
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(w - pad.right, gy);
      ctx.stroke();
      ctx.fillStyle = COLOR.muted;
      ctx.font = CHART_FONT;
      ctx.textAlign = "right";
      ctx.fillText(`${t}`, pad.left - 6, gy + 3);
    }

    ctx.fillStyle = COLOR.muted;
    ctx.font = CHART_FONT;
    ctx.textAlign = "left";
    ctx.fillText("L/s", pad.left + 4, pad.top - 4);

    if (state.mnfHistory.length > 1) {
      ctx.beginPath();
      state.mnfHistory.forEach((pt, i) => {
        const px = xFor(i);
        const py = yFor(pt.actual);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      for (let i = state.mnfHistory.length - 1; i >= 0; i--) {
        ctx.lineTo(xFor(i), yFor(state.mnfHistory[i].baseline));
      }
      ctx.closePath();
      ctx.fillStyle = wb.excessLps > METER_ALLOWANCE_LPS ? "rgba(154, 91, 0, 0.15)" : "rgba(36, 113, 63, 0.1)";
      ctx.fill();

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      state.mnfHistory.forEach((pt, i) => {
        const px = xFor(i);
        const py = yFor(pt.baseline);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = COLOR.ok;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      state.mnfHistory.forEach((pt, i) => {
        const px = xFor(i);
        const py = yFor(pt.actual);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = wb.excessLps > METER_ALLOWANCE_LPS ? COLOR.warn : COLOR.water;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    ctx.fillStyle = COLOR.ok;
    ctx.font = CHART_FONT;
    ctx.textAlign = "left";
    ctx.fillText(`Normal: ${wb.expectedNormal.toFixed(1)} L/s`, pad.left + 6, h - 6);
    ctx.fillStyle = wb.excessLps > METER_ALLOWANCE_LPS ? COLOR.warn : COLOR.water;
    ctx.textAlign = "right";
    ctx.fillText(`Flowing in: ${wb.masterInlet.toFixed(1)} L/s`, w - pad.right, h - 6);

    const masterTr = balanceRow("master");
    // Water in (full bar) against water used by homes (dark part), on one shared scale.
    const scaleMax = Math.max(wb.masterInlet, 1);
    const bar = (inLps, usedLps) => `
      <span class="mbar" aria-hidden="true"><i style="width:${(100 * inLps / scaleMax).toFixed(1)}%"><b style="width:${(100 * usedLps / Math.max(inLps, 0.01)).toFixed(1)}%"></b></i></span>
      <span class="mbar-text">${inLps.toFixed(1)} → ${usedLps.toFixed(1)} L/s</span>`;
    setRowHtml(masterTr, `
      <td title="Master meter, whole zone">Whole zone</td>
      <td>${bar(wb.masterInlet, wb.homeMeters)}</td>
      <td>${wb.missing.toFixed(1)} (${wb.allowance.toFixed(1)})</td>
      <td class="${wb.missing > wb.allowance ? "tone-warn" : "tone-ok"}">${wb.missing > wb.allowance ? "Water missing" : "Normal"}</td>
    `);

    for (const row of wb.rows) {
      const tr = balanceRow(row.id);
      tr.className = `is-clickable ${state.highlightedBranch === row.id ? "is-highlighted" : ""}`;
      tr.title = `Show Branch ${row.id} on the map`;
      setRowHtml(tr, `
        <td title="${row.name}">Branch ${row.id}</td>
        <td>${bar(row.subMeter, row.homeMeters)}</td>
        <td>${row.missing.toFixed(1)} (${row.allowance.toFixed(1)})</td>
        <td class="${row.statusClass}">${row.status}</td>
      `);
    }
  }

  function renderRiskPriorityPanel() {
    const ranked = PIPES.map((p) => ({ pipe: p, ...computePipeRisk(p) }))
      .sort((x, y) => y.score - x.score);

    dom.riskPriorityTbody.innerHTML = "";
    // Top 6 by default; on the one-screen layout, as many more as fit in the panel.
    const tab = dom.riskPriorityTbody.closest('[role="tabpanel"]');
    const panel = dom.riskPriorityTbody.closest(".details");
    const canGrow = FIT.matches && tab && !tab.hidden && panel && panel.clientHeight > 0 &&
      !document.getElementById("rec-pipes").hidden;
    const more = document.getElementById("risk-more");
    let limit = state.showAllRisk && !canGrow ? ranked.length : 6;
    for (const [n, item] of ranked.entries()) {
      if (n >= limit && !canGrow) break;
      const tr = document.createElement("tr");
      tr.className = "is-clickable";
      tr.title = `Show Branch ${item.pipe.branch} on the map`;
      tr.innerHTML = `
        <td>${item.pipe.street}, ${item.pipe.a}–${item.pipe.b}</td>
        <td>${item.pipe.material}</td>
        <td>${item.pipe.ageYears} y</td>
        <td>${item.pipe.pastLeaks}</td>
        <td>${item.score}</td>
        <td class="${item.tier === "High" ? "tone-bad" : item.tier === "Medium" ? "tone-warn" : "tone-ok"}">${item.tier}</td>
      `;
      tr.addEventListener("click", () => {
        state.selectedNodeId = item.pipe.a;
        state.highlightedBranch = item.pipe.branch;
        renderAll();
      });
      dom.riskPriorityTbody.appendChild(tr);
      if (n >= limit) {
        if (tab.scrollHeight > tab.clientHeight + 1 || panel.scrollHeight > panel.clientHeight + 1) {
          tr.remove();
          break;
        }
        limit = n + 1;
      }
    }
    // The one-screen layout already shows as many as fit, so the toggle is only for scrolling layouts.
    more.hidden = canGrow;
    more.textContent = state.showAllRisk ? "Show top 6." : `Show all ${ranked.length} pipes.`;
  }

  const nodePills = new Map();

  function nodePill(node) {
    let btn = nodePills.get(node.id);
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice";
      btn.textContent = node.id;
      btn.addEventListener("click", () => {
        state.selectedNodeId = node.id;
        renderNodeSelector();
        renderNetworkState();
        renderScoreChart();
      });
      nodePills.set(node.id, btn);
      dom.nodeSelector.appendChild(btn);
    }
    return btn;
  }

  function renderNodeSelector() {
    for (const node of NODES) {
      const btn = nodePill(node);
      const vState = getNodeVisualState(node.id);
      const isSelected = node.id === state.selectedNodeId;
      btn.setAttribute("aria-pressed", String(isSelected));
      btn.classList.toggle("is-elevated", vState === "low");
      btn.classList.toggle("is-leak-noise", vState === "suspect");
      btn.classList.toggle("is-selected", isSelected);
    }
  }

  // Stage 2: the selected logger's pressure over time, with its normal level and alert line.
  function renderScoreChart() {
    const node = nodeById[state.selectedNodeId];
    const series = state.pressureHistory[node.id] || [node.baseBar];
    const latest = series[series.length - 1];
    const drop = measuredPressureDrop(node.id);
    const alertBar = node.baseBar - PRESSURE_DROP_MIN_BAR;

    dom.scoreHeading.textContent = `Logger ${node.id}`;
    dom.nodeStreetMeta.textContent = `at ${node.asset}`;
    dom.scoreCurrentReadout.textContent = `Pressure ${latest.toFixed(2)} bar, normal ${node.baseBar.toFixed(2)} bar:`;
    dom.nodePressureMeta.textContent = drop > PRESSURE_DROP_MIN_BAR ? `${formatDrop(drop)} bar, low` : "normal";

    const { ctx, w, h } = prepareDynamicCanvas(dom.scoreCanvas, 0.2, 150, 240);
    const pad = { left: 46, right: 16, top: 18, bottom: 24 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const top = node.baseBar + 0.15;
    const bottom = Math.min(node.baseBar - 0.9, ...series) - 0.05;
    const yFor = (bar) => pad.top + ((top - clamp(bar, bottom, top)) / (top - bottom)) * plotH;
    const xForIndex = (i) => pad.left + (i / Math.max(1, series.length - 1)) * plotW;

    ctx.font = CHART_FONT;
    ctx.lineWidth = 1;
    for (let bar = Math.ceil(bottom * 4) / 4; bar <= top; bar += 0.25) {
      const gy = yFor(bar);
      ctx.strokeStyle = COLOR.line;
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(w - pad.right, gy);
      ctx.stroke();
      ctx.fillStyle = COLOR.muted;
      ctx.textAlign = "right";
      ctx.fillText(bar.toFixed(2), pad.left - 6, gy + 4);
    }

    const lines = [
      { bar: node.baseBar, color: COLOR.ok, label: "Normal", dash: [] },
      { bar: alertBar, color: COLOR.warn, label: `Low, ${PRESSURE_DROP_MIN_BAR} bar under normal`, dash: [5, 4] }
    ];
    for (const line of lines) {
      const y = yFor(line.bar);
      ctx.save();
      ctx.setLineDash(line.dash);
      ctx.strokeStyle = line.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.restore();
      ctx.fillStyle = line.color;
      ctx.textAlign = "left";
      ctx.fillText(line.label, pad.left + 6, line === lines[0] ? y - 6 : y + 14);
    }

    if (series.length > 1) {
      ctx.beginPath();
      series.forEach((val, i) => {
        if (i === 0) ctx.moveTo(xForIndex(i), yFor(val));
        else ctx.lineTo(xForIndex(i), yFor(val));
      });
      ctx.strokeStyle = COLOR.water;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    series.forEach((val, i) => {
      const low = val < alertBar;
      ctx.beginPath();
      ctx.arc(xForIndex(i), yFor(val), low ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = low ? COLOR.leak : COLOR.water;
      ctx.fill();
    });

    ctx.fillStyle = COLOR.muted;
    ctx.textAlign = "left";
    ctx.fillText("bar · earlier", pad.left, h - 6);
    ctx.textAlign = "right";
    ctx.fillText("Now", w - pad.right, h - 6);
  }

  function renderLogs() {
    const blocked = state.spoofBlockedCount;
    dom.spoofCounter.textContent = blocked === 0
      ? "No fake packets yet."
      : `${blocked} fake packet${blocked > 1 ? "s" : ""} blocked.`;

    dom.packetLog.innerHTML = "";
    // Simulation events name the leaking pipe, so they are hidden with the true spot.
    const visible = state.logs.filter((e) => !(e.kind === "sim" && !state.showTrueSpot));
    const makeEntry = (entry) => {
      const li = document.createElement("li");
      li.className = `log-entry is-${entry.status}`;

      const time = document.createElement("span");
      time.className = "log-time";
      time.textContent = entry.timeStr;

      const msg = document.createElement("span");
      msg.textContent = entry.message;

      const sig = document.createElement("span");
      sig.className = "log-sig";
      sig.textContent = signatureText(entry);

      li.title = `${entry.timeStr} ${entry.message}: ${sig.textContent}`;
      li.append(time, msg, sig);
      return li;
    };
    // At least 5 entries; on the one-screen layout, as many more as fit in the panel.
    // The "showing N of M" line is filled first so its height is counted.
    const more = document.getElementById("log-more");
    more.textContent = visible.length > 5 ? "Showing the latest events." : "";
    let shown = 0;
    for (const entry of visible.slice(0, 5)) {
      dom.packetLog.appendChild(makeEntry(entry));
      shown += 1;
    }
    const panel = dom.packetLog.closest(".details");
    const tab = dom.packetLog.closest('[role="tabpanel"]');
    if (FIT.matches && panel && tab && !tab.hidden && panel.clientHeight) {
      while (shown < visible.length) {
        const li = makeEntry(visible[shown]);
        dom.packetLog.appendChild(li);
        if (tab.scrollHeight > tab.clientHeight + 1 || panel.scrollHeight > panel.clientHeight + 1) {
          li.remove();
          break;
        }
        shown += 1;
      }
    }
    more.textContent = visible.length > shown ? `Showing the latest ${shown} of ${visible.length} events.` : "";
  }

  function renderAll() {
    renderAllInner();
    document.dispatchEvent(new CustomEvent("leaklens:zone"));
  }
  function renderAllInner() {
    renderZoneHealth();
    renderHeaderAndControls();
    renderNetworkState();
    renderAlertPanel();
    renderWaterBalancePanel();
    renderRiskPriorityPanel();
    renderNodeSelector();
    renderScoreChart();
    renderLogs();
  }

  // Keeps the view inside the saved streets.
  function moveMapTo({ lat, lng }) {
    const { south, north, west, east } = MAP.bounds;
    const halfLng = (SVG_W / 2 / (256 * Math.pow(2, state.mapZoom))) * 360;
    const halfLat = halfLng * (SVG_H / SVG_W) * Math.cos((lat * Math.PI) / 180);
    state.mapCenter = {
      lat: clamp(lat, south + halfLat, north - halfLat),
      lng: clamp(lng, west + halfLng, east - halfLng)
    };
    rebuildMapAndRender();
  }

  function rebuildMapAndRender() {
    buildNetworkSvg();
    renderNetworkState();
  }

  // Match the map's shape to its box, then rebuild it if the shape changed.
  function fitMapToBox() {
    let target = 460;
    const box = dom.mapStage.parentElement;
    if (FIT.matches && box && box.clientWidth > 0 && box.clientHeight > 0) {
      target = clamp(Math.round((SVG_W * box.clientHeight) / box.clientWidth), 380, 900);
    }
    if (target === SVG_H) return;
    SVG_H = target;
    dom.networkSvg.setAttribute("viewBox", `0 0 ${SVG_W} ${SVG_H}`);
    dom.mapStage.style.setProperty("--map-ratio", `${SVG_W} / ${SVG_H}`);
    moveMapTo(state.mapCenter);
  }

  // Scale bar, bottom left. One SVG unit is one map pixel at the current zoom.
  function renderScaleBar() {
    const layer = dom.scaleLayer;
    layer.innerHTML = "";
    const metresPerUnit = (156543.03392 * Math.cos((state.mapCenter.lat * Math.PI) / 180)) / Math.pow(2, state.mapZoom);
    const metres = [25, 50, 100, 200, 500].find((m) => m / metresPerUnit >= 70) || 500;
    const w = metres / metresPerUnit;
    const x = 12;
    const y = SVG_H - 30;
    svgEl("rect", { class: "scale-bg", x: x - 6, y: y - 16, width: w + 12, height: 24, rx: 4 }, layer);
    svgEl("path", { class: "scale-line", d: `M${x},${y - 4} V${y} H${(x + w).toFixed(1)} V${y - 4}` }, layer);
    svgEl("text", { class: "scale-text", x: x + w / 2, y: y - 5, "text-anchor": "middle" }, layer, `${metres} m`);
  }

  dom.severitySelect.addEventListener("change", (e) => {
    state.severityKey = e.target.value;
    const leak = selectedLeak();
    if (leak) {
      const profile = SEVERITY_PROFILES[state.severityKey];
      leak.severityKey = state.severityKey;
      leak.pressureDropBar = profile.pressureDropBar;
      leak.lossLph = Math.round(profile.baseLossLph * (0.96 + Math.random() * 0.08));
      advanceTelemetryTick();
      addLogEntry(
        formatTime(state.clockMinutes),
        `Leak size changed to ${profile.label.toLowerCase()} (simulation)`,
        "sim"
      );
      renderAll();
    }
  });

  dom.nightBtn.addEventListener("click", () => {
    if (state.isDaytime) toggleDayNight();
  });
  dom.dayBtn.addEventListener("click", () => {
    if (!state.isDaytime) toggleDayNight();
  });

  dom.tabs.addEventListener("click", (e) => {
    if (e.target.id) selectTab(e.target.id);
  });
  dom.tabs.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const all = [...dom.tabs.children];
    const next = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
    selectTab(next.id);
    next.focus();
  });

  // Records tab: the event log or the pipes list, one at a time.
  const recButtons = { log: document.getElementById("rec-log-btn"), pipes: document.getElementById("rec-pipes-btn") };
  function showRecords(which) {
    for (const [k, b] of Object.entries(recButtons)) b.setAttribute("aria-pressed", String(k === which));
    document.getElementById("rec-log").hidden = which !== "log";
    document.getElementById("rec-pipes").hidden = which !== "pipes";
    renderLogs();
    renderRiskPriorityPanel();
  }
  recButtons.log.addEventListener("click", () => showRecords("log"));
  recButtons.pipes.addEventListener("click", () => showRecords("pipes"));

  document.getElementById("risk-more").addEventListener("click", () => {
    state.showAllRisk = !state.showAllRisk;
    renderRiskPriorityPanel();
  });

  dom.toggleRisk.addEventListener("change", () => {
    state.showPipeRisk = dom.toggleRisk.checked;
    renderNetworkState();
  });

  const scenarioMenu = document.getElementById("scenario-menu");
  const closeScenarioMenu = () => {
    scenarioMenu.open = false;
    scenarioMenu.querySelector("summary").focus();
  };
  dom.simulateTheftBtn.addEventListener("click", () => {
    simulateIllegalTap();
    closeScenarioMenu();
  });
  dom.spoofPacketBtn.addEventListener("click", () => {
    sendSpoofedPacket();
    closeScenarioMenu();
  });
  scenarioMenu.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && scenarioMenu.open) closeScenarioMenu();
  });
  document.addEventListener("click", (e) => {
    if (scenarioMenu.open && !scenarioMenu.contains(e.target)) scenarioMenu.open = false;
  });
  dom.markRepairedBtn.addEventListener("click", markRepaired);
  dom.zoneWoBtn.addEventListener("click", () => {
    const o = createZoneOrder(selectedLeak());
    if (o) window.LeakLensOps.openDialog(o);
  });
  dom.repairAllBtn.addEventListener("click", repairAll);
  dom.deployKitBtn.addEventListener("click", () => {
    const leak = selectedLeak();
    if (leak) deployKit(suspectPipe(pipeById[leak.pipeId].branch).pipe.id);
  });

  dom.toggleTruth.addEventListener("change", () => {
    state.showTrueSpot = dom.toggleTruth.checked;
    renderNetworkState();
    renderAlertPanel();
    renderLogs();
  });

  dom.toggleSimBtn.addEventListener("click", () => {
    state.isRunning = !state.isRunning;
    renderHeaderAndControls();
    renderMapMeters();
  });

  dom.zoomInBtn.addEventListener("click", () => {
    state.mapZoom = clamp(state.mapZoom + 0.4, MIN_MAP_ZOOM, MAX_MAP_ZOOM);
    moveMapTo(state.mapCenter);
  });

  dom.zoomOutBtn.addEventListener("click", () => {
    state.mapZoom = clamp(state.mapZoom - 0.4, MIN_MAP_ZOOM, MAX_MAP_ZOOM);
    moveMapTo(state.mapCenter);
  });

  function resetMapView() {
    state.mapCenter = { lat: DEFAULT_MAP_CENTER.lat, lng: DEFAULT_MAP_CENTER.lng };
    state.mapZoom = DEFAULT_MAP_CENTER.zoom;
    rebuildMapAndRender();
  }
  dom.zoomResetBtn.addEventListener("click", resetMapView);

  // Mouse wheel: zoom in or out, keeping the place under the pointer where it is.
  // At the closest or furthest zoom the wheel scrolls the page as usual.
  let wheelZoom = null; // { zoom, x, y }, waiting for the next frame
  dom.networkSvg.addEventListener("wheel", (e) => {
    const from = wheelZoom ? wheelZoom.zoom : state.mapZoom;
    const zoom = clamp(from + window.LeakLensOps.wheelSteps(e) * 0.3, MIN_MAP_ZOOM, MAX_MAP_ZOOM);
    if (zoom === from) return;
    e.preventDefault();
    if (dragStart) return;
    if (!wheelZoom) requestAnimationFrame(applyWheelZoom);
    wheelZoom = { zoom, x: e.clientX, y: e.clientY };
  }, { passive: false });

  function applyWheelZoom() {
    const { zoom, x, y } = wheelZoom;
    wheelZoom = null;
    const rect = dom.networkSvg.getBoundingClientRect();
    if (!rect.width) return;
    // The pointer's distance from the middle of the map, in map pixels.
    const dx = ((x - rect.left) / rect.width - 0.5) * SVG_W;
    const dy = ((y - rect.top) / rect.height - 0.5) * SVG_H;
    const before = worldXY(state.mapCenter.lat, state.mapCenter.lng, state.mapZoom);
    const place = worldLatLng(before.x + dx, before.y + dy, state.mapZoom);
    const after = worldXY(place.lat, place.lng, zoom);
    state.mapZoom = zoom;
    moveMapTo(worldLatLng(after.x - dx, after.y - dy, zoom));
  }

  let dragStart = null;
  dom.mapStage.addEventListener("pointerdown", (e) => {
    if (e.target.classList && e.target.classList.contains("pipe-hit")) return;
    if (e.target.closest && e.target.closest(".node-group, .map-meter, .zoom, .map-tools, .map-foot")) return;
    dragStart = {
      x: e.clientX,
      y: e.clientY,
      center: { ...state.mapCenter }
    };
    dom.mapStage.classList.add("is-panning");
  });

  window.addEventListener("pointermove", (e) => {
    if (!dragStart) return;
    const rect = dom.networkSvg.getBoundingClientRect();
    const scaleX = SVG_W / Math.max(1, rect.width);
    const scaleY = SVG_H / Math.max(1, rect.height);
    const dx = (e.clientX - dragStart.x) * scaleX;
    const dy = (e.clientY - dragStart.y) * scaleY;
    const c = worldXY(dragStart.center.lat, dragStart.center.lng, state.mapZoom);
    moveMapTo(worldLatLng(c.x - dx, c.y - dy, state.mapZoom));
  });

  window.addEventListener("pointerup", () => {
    if (dragStart) {
      dragStart = null;
      dom.mapStage.classList.remove("is-panning");
    }
  });

  let tickCount = 0;
  setInterval(() => {
    if (!state.isRunning) return;
    tickCount += 1;
    if (tickCount % 3 === 0) {
      state.clockMinutes += 1;
    }
    advanceTelemetryTick();
    renderHeaderAndControls();
    renderNetworkState();
    renderAlertPanel();
    renderWaterBalancePanel();
    renderNodeSelector();
    renderScoreChart();
    zoneHealthTick += 1;
    if (tickCount % 2 === 0) renderZoneHealth();
  }, 1200);

  let lastFrame = performance.now();
  function animateWaves(now) {
    const dt = (now - lastFrame) / 1000;
    lastFrame = now;
    const showWaves = state.showTrueSpot && state.leaks.length > 0;
    if (state.isRunning && showWaves) {
      state.wavePhase = (state.wavePhase + dt * 0.75) % 1;
      renderAcousticWaves();
    } else if (!showWaves && dom.wavesLayer.childElementCount > 0) {
      dom.wavesLayer.innerHTML = "";
    }
    requestAnimationFrame(animateWaves);
  }

  let resizeRaf = null;
  function scheduleChartResize() {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      fitMapToBox();
      renderLogs();
      renderRiskPriorityPanel();
      renderAlertPanel();
      renderWaterBalancePanel();
      renderScoreChart();
    });
  }

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(scheduleChartResize);
    if (dom.corrCanvas.parentElement) ro.observe(dom.corrCanvas.parentElement);
    if (dom.mnfCanvas.parentElement) ro.observe(dom.mnfCanvas.parentElement);
    if (dom.scoreCanvas.parentElement) ro.observe(dom.scoreCanvas.parentElement);
  }
  window.addEventListener("resize", scheduleChartResize);

  // Browsers can restore old form values on reload.
  dom.toggleTruth.checked = true;
  dom.toggleRisk.checked = false;
  dom.severitySelect.value = state.severityKey;

  buildNetworkSvg();
  seedInitialDemoScenario();
  renderAll();
  fitMapToBox();
  requestAnimationFrame(animateWaves);

  // Used by the guided demo (demo.js).
  window.LeakLensZone = {
    // Back to the opening scenario: the N2–N5 leak, flagged but not yet located.
    reset() {
      state.isDaytime = false;
      state.clockMinutes = 2 * 60 + 39;
      state.kit = null;
      state.theft = null;
      state.highlightedBranch = null;
      state.showTrueSpot = true;
      dom.toggleTruth.checked = true;
      state.severityKey = "medium";
      dom.severitySelect.value = "medium";
      state.selectedNodeId = "N2";
      resetMapView();
      seedInitialDemoScenario();
      selectTab("tab-water");
      renderAll();
    },
    // For the 3D story: "normal" (no leak), "leak" (started, not confirmed yet),
    // "flagged" (Stages 1 and 2 done, as reset) or "located" (the kit has found it).
    setStage(stage, tabId) {
      this.reset();
      if (stage === "located") this.deployKit();
      if (stage === "normal" || stage === "leak") {
        const leak = state.leaks[0];
        initBaselines();
        state.logs = [];
        addLogEntry("02:10", "2 branch meters and 9 pressure loggers online", "info");
        if (stage === "normal") {
          state.leaks = [];
          selectLeak(null);
        } else {
          Object.assign(leak, { confirmed: false, readings: 0, detectedTime: null });
          addLogEntry("02:10", "Leak started on pipe N2–N5 (simulation)", "sim");
        }
        renderAll();
      }
      if (tabId) selectTab(tabId);
    },
    deployKit() {
      const leak = selectedLeak();
      if (leak && leak.confirmed && !leak.located) deployKit(suspectPipe(pipeById[leak.pipeId].branch).pipe.id);
      selectTab("tab-sound");
    },
    isRunning: () => state.isRunning,
    // For the City view: the zone's status and how much water it is losing.
    summary() {
      const confirmed = state.leaks.filter((l) => l.confirmed);
      const checking = state.leaks.length > confirmed.length;
      const lostLps = state.leaks.reduce((sum, l) => sum + l.lossLph / 3600, 0) + (state.theft ? state.theft.lossLps : 0);
      const status = confirmed.length || state.theft ? "alert" : checking ? "watch" : "normal";
      return { status, lostLps };
    },
    createOrder: () => createZoneOrder(selectedLeak()),
    // For the extra features (features/*.js): read-only facts about the zone right now.
    context() {
      return {
        clock: formatTime(state.clockMinutes),
        isDaytime: state.isDaytime,
        theftBranch: state.theft ? state.theft.branchId : null,
        pipes: PIPES.map((p) => ({ id: p.id, a: p.a, b: p.b, street: p.street, branch: p.branch, lengthM: p.lengthM })),
        leaks: state.leaks.map((l) => ({
          id: l.id,
          pipeId: l.pipeId,
          branch: pipeById[l.pipeId].branch,
          confirmed: l.confirmed,
          located: l.located,
          lossLph: l.lossLph,
          lowPressure: contaminationRisk(l)
        }))
      };
    },
    // For the 3D view (features/zone-3d.js): what never changes, and what the map shows now.
    network: () => ({
      supply: SUPPLY,
      pipes: PIPES.map((p) => ({ id: p.id, a: p.a, b: p.b, branch: p.branch, lengthM: p.lengthM }))
    }),
    mapState: () => ({
      running: state.isRunning,
      nodes: NODES.map((n) => ({ id: n.id, look: getNodeVisualState(n.id), dropText: formatDrop(measuredPressureDrop(n.id)) })),
      meters: flowMeters().map((m) => ({ key: m.key, flow: m.flow, missing: m.missing, level: m.level })),
      kit: state.kit && {
        pipeId: state.kit.pipeId,
        shares: state.kit.positions.map((m) => m / pipeById[state.kit.pipeId].lengthM)
      },
      leaks: state.leaks.map((l) => {
        const pipe = pipeById[l.pipeId];
        return {
          pipeId: l.pipeId,
          severity: l.severityKey,
          realShare: state.showTrueSpot ? l.trueDistFromA / pipe.lengthM : null,
          foundShare: l.located ? l.estDistFromA / pipe.lengthM : null,
          foundText: l.located ? `${Math.round(l.estDistFromA)} m from ${pipe.a}` : ""
        };
      })
    }),
    // Screen position on the zone map a share of the way along a pipe.
    pointOn(pipeId, frac) {
      const pipe = pipeById[pipeId];
      if (!pipe) return null;
      const p = pointOnPipe(pipe, frac);
      return { x: p.x, y: p.y, lat: p.lat, lng: p.lng };
    },
    log(message, kind = "info") {
      addLogEntry(formatTime(state.clockMinutes), message, kind);
      renderLogs();
    },
    // Everything about the selected leak once the kit has located it, else null.
    incident() {
      const leak = selectedLeak();
      if (!leak || !leak.located) return null;
      const pipe = pipeById[leak.pipeId];
      const spot = pointOnPipe(pipe, leak.estDistFromA / pipe.lengthM);
      const signals = evaluateSignals(pipe.branch, leak);
      const speed = assumedSpeed(pipe);
      const anchorPos = leak.estDistFromA - leak.distFromAnchorEst;
      return {
        id: leak.id,
        title: `${SEVERITY_PROFILES[leak.severityKey].label} leak, ${pipe.street}`,
        severity: SEVERITY_PROFILES[leak.severityKey].label,
        priority: PRIORITY[leak.severityKey],
        street: pipe.street,
        pipeId: pipe.id,
        pipeText: `${pipe.material}, ${pipe.ageYears} years old, ${pipe.pastLeaks} past leak${pipe.pastLeaks === 1 ? "" : "s"}`,
        branch: BRANCHES.find((b) => b.id === pipe.branch).name,
        digText: `Dig ${Math.round(leak.estDistFromA)} m along the pipe from ${pipe.a}`,
        lat: spot.lat,
        lng: spot.lng,
        accuracyM: leak.accuracyM,
        offByM: state.showTrueSpot ? Math.round(Math.abs(leak.estDistFromA - leak.trueDistFromA)) : null,
        lossLph: leak.lossLph,
        startedAt: formatTime(leak.startMinutes),
        detectedAt: leak.detectedTime,
        alertMinutes: alertMinutes(leak),
        lowPressure: contaminationRisk(leak),
        anchorNodeId: leak.anchorNodeId,
        partnerNodeId: leak.partnerNodeId,
        spanM: leak.spanM,
        deltaMs: leak.deltaMs,
        distFromAnchorM: leak.distFromAnchorEst,
        speed,
        material: pipe.material,
        rangeM: MATERIAL[pipe.material].rangeM,
        corrPeak: leak.correlation.peak,
        anchorPosM: anchorPos,
        formula: dom.corrFormula.textContent,
        signals: signals.list.map((x) => ({ stage: x.stage, label: x.label, detail: x.detail, active: x.active })),
        missingLps: signals.branch.missing
      };
    },
    setRunning(on) {
      state.isRunning = on;
      renderHeaderAndControls();
    }
  };
})();
