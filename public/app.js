(() => {
  "use strict";

  const SOUND_SPEED_MPS = 1250;
  const SCORE_THRESHOLD = 1.5;
  const CONSECUTIVE_REQUIRED = 3;
  const HISTORY_LENGTH = 24;
  // Readings to wait for the acoustic rule before alerting on branch balance alone.
  const BALANCE_ALERT_READINGS = 6;
  // In daytime the learned baseline is louder, so the same leak raises the score less.
  const DAY_LEAK_DILUTION = 0.42;
  const CORR_SAMPLE_RATE = 4000;
  const CORR_SAMPLES = 4096;
  // Uncorrelated noise peaks near 0.06 at this length, so 0.1 is a clear match.
  const CORR_MIN_PEAK = 0.1;
  // Old home meters read low, so a healthy branch always looks slightly short of water.
  const HOME_METER_ERROR = 0.02;
  // Gap allowed before a branch is flagged: 0.4 L/s, or 3% of the flow when that is more.
  const METER_ALLOWANCE_LPS = 0.4;
  const METER_ALLOWANCE_SHARE = 0.03;
  const PRESSURE_DROP_MIN_BAR = 0.1;
  const PRESSURE_SENSOR_NOISE_BAR = 0.02;
  const SIGNAL_READINGS = 3;
  const SVG_W = 760;
  const SVG_H = 460;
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
    { id: "N1-N2", a: "N1", b: "N2", lengthM: 295, street: "Bazullah Rd West",  branch: "A", material: "Ductile Iron", ageYears: 22, pastLeaks: 0 },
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
    { id: "N8-N9", a: "N8", b: "N9", lengthM: 418, street: "Nathamuni St",      branch: "B", material: "Ductile Iron", ageYears: 24, pastLeaks: 0 }
  ];

  // Schematic supply route, drawn close to the zone. The real lake is far to the west.
  const SUPPLY = {
    lake: { lat: 13.0458, lng: 80.2280 },
    junction: { lat: 13.0458, lng: 80.2293 },
    master: { lat: 13.0458, lng: 80.22885 },
    feeds: { A: "N1", B: "N7" }
  };

  const BRANCHES = [
    { id: "A", name: "Branch A, Bazullah Rd", baseFlowLps: 11.0 },
    { id: "B", name: "Branch B, Usman Rd", baseFlowLps: 7.4 }
  ];

  const nodeById = Object.fromEntries(NODES.map((n) => [n.id, n]));
  const pipeById = Object.fromEntries(PIPES.map((p) => [p.id, p]));

  // The simulated pipes do not carry sound at exactly the assumed 1,250 m/s, as in
  // real life, so located leaks are a metre or two off. N2-N5 matches the worked example.
  const trueSoundSpeed = Object.fromEntries(
    PIPES.map((p) => [
      p.id,
      SOUND_SPEED_MPS * (p.id === "N2-N5" ? 1 : 1 + (Math.random() - 0.5) * 0.04)
    ])
  );

  const state = {
    clockMinutes: 2 * 60 + 39,
    isDaytime: false,
    isRunning: true,
    showTrueSpot: true,
    showPipeRisk: false,
    mapCenter: { lat: DEFAULT_MAP_CENTER.lat, lng: DEFAULT_MAP_CENTER.lng },
    mapZoom: DEFAULT_MAP_CENTER.zoom,
    selectedNodeId: "N2",
    highlightedBranch: null,
    severityKey: "medium",
    spoofBlockedCount: 0,
    leaks: [],
    selectedLeakId: null,
    theft: null,
    scores: {},
    pressures: {}, // last few readings per node, newest last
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
    leakPicker: document.getElementById("leak-picker"),
    alertCardContainer: document.getElementById("alert-card-container"),
    noAlertState: document.getElementById("no-alert-state"),
    alertTitle: document.getElementById("alert-title"),
    metricLocation: document.getElementById("metric-location"),
    alertHint: document.getElementById("alert-hint"),
    metricLoss: document.getElementById("metric-loss"),
    metricDetected: document.getElementById("metric-detected"),
    gpsRow: document.getElementById("gps-row"),
    metricGps: document.getElementById("metric-gps"),
    accuracyRow: document.getElementById("accuracy-row"),
    metricAccuracy: document.getElementById("metric-accuracy"),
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
    return Math.round(n).toLocaleString("en-US");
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
    if (score >= 70) {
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
      const series = [];
      for (let i = 0; i < HISTORY_LENGTH; i++) {
        series.push(0.88 + Math.random() * 0.24);
      }
      state.scores[node.id] = series;
      state.pressures[node.id] = [node.baseBar];
    }

    state.mnfHistory = [];
    for (let i = 0; i < 16; i++) {
      state.mnfHistory.push({
        night: true,
        baseline: 18.4,
        actual: 18.4 + (Math.random() - 0.5) * 0.35
      });
    }
  }

  function seedInitialDemoScenario() {
    initBaselines();

    const leak = {
      id: nextLeakId++,
      pipeId: "N2-N5",
      trueDistFromA: 79.6875,
      lossLph: 5642,
      pressureDropBar: 0.38,
      severityKey: "medium",
      detectedTime: "02:13",
      readings: CONSECUTIVE_REQUIRED,
      confirmed: false,
      located: false
    };
    state.leaks = [leak];
    state.selectedLeakId = leak.id;

    const n2Hist = [];
    const n5Hist = [];
    for (let i = 0; i < HISTORY_LENGTH; i++) {
      if (i < HISTORY_LENGTH - 9) {
        n2Hist.push(0.92 + Math.random() * 0.2);
        n5Hist.push(0.90 + Math.random() * 0.2);
      } else {
        n2Hist.push(3.05 + (Math.random() - 0.5) * 0.24);
        n5Hist.push(2.38 + (Math.random() - 0.5) * 0.2);
      }
    }
    state.scores["N2"] = n2Hist;
    state.scores["N5"] = n5Hist;

    for (let i = 0; i < state.mnfHistory.length; i++) {
      if (i >= 5) {
        state.mnfHistory[i].actual = 20.0 + (Math.random() - 0.5) * 0.2;
      }
    }

    for (let i = 0; i < SIGNAL_READINGS; i++) readPressures();
    locateLeaks();

    state.logs = [];
    addLogEntry("02:10", "Night listening started, 9 sensors online", "info");
    addLogEntry("02:10", "Leak started on pipe N2–N5 (simulation)", "sim");
    addLogEntry("02:13", leakLocatedMessage(leak), "alert", { device: leak.anchorNodeId });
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
      const history = state.pressures[node.id];
      history.push(Math.max(0.1, node.baseBar - drop + noise));
      if (history.length > SIGNAL_READINGS) history.shift();
    }
  }

  // Score this leak alone would give the node, or 1 if the node is not on its pipe.
  function leakScoreAt(leak, nodeId) {
    const pipe = pipeById[leak.pipeId];
    if (nodeId !== pipe.a && nodeId !== pipe.b) return 1;
    const dist = nodeId === pipe.a ? leak.trueDistFromA : pipe.lengthM - leak.trueDistFromA;
    const attenuation = Math.max(0.56, 1 - dist / (pipe.lengthM * 1.45));
    const gain = (SEVERITY_PROFILES[leak.severityKey].peakScore - 1.0) * attenuation;
    return 1.0 + gain * (state.isDaytime ? DAY_LEAK_DILUTION : 1);
  }

  function computePipeScore(nodeId, previousScore) {
    // One-off daytime noise such as a passing truck. It never lasts two readings,
    // so the 3-in-a-row rule filters it out.
    const passingNoise =
      state.isDaytime && previousScore < SCORE_THRESHOLD && Math.random() < 0.08
        ? 0.5 + Math.random() * 0.4
        : 0;

    // Separate sounds add up by energy, not by level.
    const leakEnergy = state.leaks.reduce((sum, l) => sum + leakScoreAt(l, nodeId) ** 2 - 1, 0);
    if (leakEnergy > 0) {
      const spread = state.isDaytime ? 0.24 : 0.16;
      const target = Math.sqrt(1 + leakEnergy) + passingNoise;
      return clamp(target + (Math.random() - 0.5) * spread, 0.75, 5.2);
    }

    const baseNoise =
      (state.isDaytime ? 0.8 + Math.random() * 0.45 : 0.85 + Math.random() * 0.28) + passingNoise;
    if (state.leaks.some((l) => isNextToPipe(nodeId, pipeById[l.pipeId]))) {
      return clamp(baseNoise + 0.38 * (state.isDaytime ? DAY_LEAK_DILUTION : 1), 0.8, 4.5);
    }
    return baseNoise;
  }

  // Readings in a row above the threshold, newest first, capped at `limit`.
  function scoreStreak(nodeId, limit) {
    const arr = state.scores[nodeId];
    let streak = 0;
    while (streak < limit && streak < arr.length && arr[arr.length - 1 - streak] >= SCORE_THRESHOLD) {
      streak += 1;
    }
    return streak;
  }

  // Median of the last 3 readings, so one loud truck cannot pick the sensor pair.
  function recentLoudness(nodeId) {
    const last = state.scores[nodeId].slice(-CONSECUTIVE_REQUIRED).sort((x, y) => x - y);
    return last[Math.floor(last.length / 2)];
  }

  function verifyingCount(leak) {
    const pipe = pipeById[leak.pipeId];
    const limit = Math.min(leak.readings, CONSECUTIVE_REQUIRED);
    return Math.max(scoreStreak(pipe.a, limit), scoreStreak(pipe.b, limit));
  }

  function gaussian() {
    return Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  }

  // Simulated vibration recordings for two nodes. A node hears the hiss of every leak on
  // its own pipes, each delayed by its distance, plus its own background noise.
  // Background has RMS 1, so extra sound of RMS sqrt(score^2 - 1) gives the node's score.
  function recordNodePair(nodeIdA, nodeIdB) {
    const records = [nodeIdA, nodeIdB].map((nodeId) => {
      const extraEnergy = Math.max(0, recentLoudness(nodeId) ** 2 - 1);
      const leakEnergy = state.leaks.reduce((sum, l) => sum + leakScoreAt(l, nodeId) ** 2 - 1, 0);
      const out = new Float64Array(CORR_SAMPLES);
      const otherGain = leakEnergy > 0 ? 0 : Math.sqrt(extraEnergy);
      for (let i = 0; i < CORR_SAMPLES; i++) out[i] = gaussian() + otherGain * gaussian();
      return { nodeId, extraEnergy, leakEnergy, out };
    });

    for (const leak of state.leaks) {
      const pipe = pipeById[leak.pipeId];
      const hearing = records.filter((r) => r.nodeId === pipe.a || r.nodeId === pipe.b);
      if (hearing.length === 0) continue;

      const speed = trueSoundSpeed[pipe.id];
      const maxDelay = Math.ceil((pipe.lengthM / speed) * CORR_SAMPLE_RATE) + 2;
      const white = Array.from({ length: CORR_SAMPLES + maxDelay + 2 }, gaussian);
      const hiss = new Float64Array(CORR_SAMPLES + maxDelay);
      for (let i = 0; i < hiss.length; i++) {
        hiss[i] = (white[i] + 2 * white[i + 1] + white[i + 2]) / Math.sqrt(6);
      }

      for (const { nodeId, extraEnergy, leakEnergy, out } of hearing) {
        const share = (leakScoreAt(leak, nodeId) ** 2 - 1) / leakEnergy;
        const gain = Math.sqrt(extraEnergy * share);
        const distM = nodeId === pipe.a ? leak.trueDistFromA : pipe.lengthM - leak.trueDistFromA;
        const delay = (distM / speed) * CORR_SAMPLE_RATE;
        const whole = Math.floor(delay);
        const frac = delay - whole;
        for (let i = 0; i < CORR_SAMPLES; i++) {
          const k = i + maxDelay - whole - 1;
          out[i] += gain * (hiss[k] * (1 - frac) + hiss[k - 1] * frac);
        }
      }
    }

    return records.map((r) => r.out);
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

  // Runs the acoustic chain: 3-in-a-row rule, pair each alerting node with its
  // neighbours (loudest first), cross-correlate, d = (L - v * dt) / 2.
  // Pipes whose leak is already located are skipped. Returns the newly located leaks.
  function locateLeaks() {
    const waiting = state.leaks.filter((l) => !l.located && l.readings >= CONSECUTIVE_REQUIRED);
    if (waiting.length === 0) return [];

    const byLoudness = (x, y) => recentLoudness(y) - recentLoudness(x);
    const alerting = NODES.map((n) => n.id)
      .filter((id) => scoreStreak(id, CONSECUTIVE_REQUIRED) === CONSECUTIVE_REQUIRED)
      .sort(byLoudness);
    const checked = new Set(state.leaks.filter((l) => l.located).map((l) => l.pipeId));
    const found = [];

    for (const anchorId of alerting) {
      const pairs = PIPES.filter((p) => p.a === anchorId || p.b === anchorId)
        .map((pipe) => ({ pipe, partnerId: pipe.a === anchorId ? pipe.b : pipe.a }))
        .sort((x, y) => byLoudness(x.partnerId, y.partnerId));

      for (const { pipe, partnerId } of pairs) {
        if (found.length === waiting.length) return found;
        if (checked.has(pipe.id)) continue;
        checked.add(pipe.id);

        const [recA, recB] = recordNodePair(anchorId, partnerId);
        const maxLag = Math.ceil((pipe.lengthM / SOUND_SPEED_MPS) * CORR_SAMPLE_RATE * 1.05);
        const correlation = crossCorrelate(recA, recB, maxLag);
        const leak = waiting.find((l) => l.pipeId === pipe.id);
        if (!leak || correlation.peak < CORR_MIN_PEAK) continue;

        const deltaSec = correlation.peakLag / CORR_SAMPLE_RATE;
        const distFromAnchor = clamp(
          (pipe.lengthM - SOUND_SPEED_MPS * deltaSec) / 2,
          0,
          pipe.lengthM
        );
        Object.assign(leak, {
          anchorNodeId: anchorId,
          partnerNodeId: partnerId,
          distFromAnchorEst: distFromAnchor,
          estDistFromA: anchorId === pipe.a ? distFromAnchor : pipe.lengthM - distFromAnchor,
          deltaMs: deltaSec * 1000,
          correlation,
          confirmed: true,
          located: true
        });
        found.push(leak);
      }
    }
    return found;
  }

  function leakLocatedMessage(leak) {
    const { anchorNodeId, partnerNodeId, deltaMs, distFromAnchorEst } = leak;
    return `${anchorNodeId} hears a leak. Compared with ${partnerNodeId}, it is ${Math.round(distFromAnchorEst)} m from ${anchorNodeId} (Δt = ${deltaMs.toFixed(1)} ms)`;
  }

  function branchLeakLps(branchId, filter = () => true) {
    return state.leaks
      .filter((l) => pipeById[l.pipeId].branch === branchId && filter(l))
      .reduce((sum, l) => sum + l.lossLph / 3600, 0);
  }

  function computeWaterBalance() {
    const dayOffset = state.isDaytime ? 15.6 : 0;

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

  // The four confidence checks, each decided from meter and sensor readings.
  function evaluateSignals(branchId, leak = null) {
    const drop = leak && leak.located
      ? (measuredPressureDrop(leak.anchorNodeId) + measuredPressureDrop(leak.partnerNodeId)) / 2
      : largestBranchDrop(branchId);

    const recent = state.mnfHistory.slice(-SIGNAL_READINGS);
    const nightOnly = recent.every((r) => r.night) && !state.isDaytime;
    const excess = recent.reduce((sum, r) => sum + r.actual - r.baseline, 0) / recent.length;

    const branch = computeWaterBalance().rows.find((r) => r.id === branchId);
    const heard = Boolean(leak && leak.located);

    return {
      drop,
      list: [
        {
          label: "Leak sound",
          weight: 40,
          active: heard,
          detail: heard ? `${Math.round(leak.correlation.peak * 100)}% match` : "not heard"
        },
        {
          label: "Pressure drop",
          weight: 20,
          active: drop > PRESSURE_DROP_MIN_BAR,
          detail: `${formatDrop(drop)} bar`
        },
        {
          label: "Night flow",
          weight: 20,
          active: nightOnly && excess > METER_ALLOWANCE_LPS,
          detail: nightOnly ? `${excess >= 0 ? "+" : "−"}${Math.abs(excess).toFixed(1)} L/s` : "night only"
        },
        {
          label: "Missing water",
          weight: 20,
          active: branch.overAllowance,
          detail: `${branch.missing.toFixed(1)} L/s`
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
    for (const node of NODES) {
      const arr = state.scores[node.id];
      arr.push(computePipeScore(node.id, arr[arr.length - 1]));
      if (arr.length > HISTORY_LENGTH) arr.shift();
    }

    readPressures();

    const wb = computeWaterBalance();
    state.mnfHistory.push({
      night: !state.isDaytime,
      baseline: wb.expectedNormal,
      actual: wb.masterInlet + (Math.random() - 0.5) * 0.25
    });
    if (state.mnfHistory.length > 18) state.mnfHistory.shift();

    const nowStr = formatTime(state.clockMinutes);
    for (const leak of state.leaks) leak.readings += 1;
    for (const leak of locateLeaks()) {
      leak.detectedTime = nowStr;
      addLogEntry(nowStr, leakLocatedMessage(leak), "alert", { device: leak.anchorNodeId });
    }

    for (const leak of state.leaks) {
      if (leak.confirmed || leak.readings < BALANCE_ALERT_READINGS) continue;
      const branchId = pipeById[leak.pipeId].branch;
      const branch = wb.rows.find((r) => r.id === branchId);
      const unexplained = branch.missing - branchLeakLps(branchId, (l) => l.located);
      if (unexplained <= branch.allowance || largestBranchDrop(branchId) <= PRESSURE_DROP_MIN_BAR) continue;
      leak.confirmed = true;
      leak.detectedTime = nowStr;
      addLogEntry(
        nowStr,
        `Branch ${branchId} is missing water and pressure is down, but noise hides the leak sound`,
        "alert",
        { device: `SUB-${branchId}` }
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
        : "Branch B is missing 3.0 L/s with no leak sound. Possible illegal tap",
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
      }
      state.leaks = [];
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

    for (const node of NODES) {
      const arr = state.scores[node.id];
      for (let i = 0; i < arr.length; i++) {
        arr[i] = computePipeScore(node.id, i > 0 ? arr[i - 1] : 1);
      }
    }

    addLogEntry(
      formatTime(state.clockMinutes),
      state.isDaytime
        ? "Switched to day. Traffic makes the pipes noisier"
        : "Switched to night. Quiet pipes make leaks easier to hear",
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
    const taken = [];
    const block = (x, y, r) => taken.push({ x: x - origin.x, y: y - origin.y, r });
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
    for (let dx = -40; dx <= 40; dx += 20) block(lake.x + dx, lake.y - 14, 42);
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
      const isBlocked = spots.some((s) => taken.some((t) => Math.hypot(s.x - t.x, s.y - t.y) < s.r + t.r));
      const isRepeat = placed.some((p) => p.name === name && Math.hypot(p.x - x, p.y - y) < gap);
      if (isBlocked || isRepeat) return;
      taken.push(...spots);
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
        dom.mapHoverReadout.textContent = "Click any pipe to add a leak.";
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

    const water = svgEl(
      "g",
      { transform: `translate(${lake.x.toFixed(1)} ${lake.y.toFixed(1)}) scale(${scale.toFixed(3)})` },
      dom.supplyLayer
    );
    const lakePath = "M-34,-4 C-36,-20 -18,-27 -4,-23 C10,-29 29,-21 32,-6 C37,9 24,22 8,20 C-6,27 -30,20 -34,-4 Z";
    svgEl("path", { class: "lake-ripple", d: lakePath }, water);
    svgEl("path", { class: "lake-shape", d: lakePath }, water);
    // Zoomed out, the name would cover the meter readings.
    if (scale > 0.8) {
      const label = { class: "lake-label", x: (lake.x + 10).toFixed(1), "text-anchor": "middle" };
      svgEl("text", { ...label, y: (lake.y - 29 * scale - 17).toFixed(1) }, dom.supplyLayer, "Chembarambakkam");
      svgEl("text", { ...label, y: (lake.y - 29 * scale - 6).toFixed(1) }, dom.supplyLayer, "Lake");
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
        baseMax: 40,
        flow: wb.masterInlet,
        homes: wb.homeMeters,
        missing: wb.missing,
        level: wb.missing > wb.allowance ? "is-missing" : ""
      },
      ...wb.rows.map((r) => ({
        key: r.id,
        name: `Branch ${r.id} meter`,
        sub: r.name.split(", ")[1],
        baseMax: 25,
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
      const max = Math.max(m.baseMax, Math.ceil((m.flow * 1.1) / 10) * 10);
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

  function getNodeVisualState(nodeId) {
    const arr = state.scores[nodeId] || [1.0];
    const latest = arr[arr.length - 1];
    if (scoreStreak(nodeId, CONSECUTIVE_REQUIRED) === CONSECUTIVE_REQUIRED) {
      return "leak-noise";
    }
    if (latest >= 1.3 || state.leaks.some((l) => l.partnerNodeId === nodeId)) {
      return "elevated";
    }
    return "normal";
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
      el.classList.toggle("is-elevated", vState === "elevated");
      el.classList.toggle("is-leak-noise", vState === "leak-noise");

    });

    dom.markersLayer.innerHTML = "";
    for (const leak of state.leaks) renderLeakMarkers(leak);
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
      const text = `${Math.round(leak.distFromAnchorEst)} m from ${leak.anchorNodeId}`;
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
    if (isChecking) parts.push("checking a new sound");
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

  function renderConfidence(signals) {
    const total = signals.reduce((acc, s) => acc + (s.active ? s.weight : 0), 0);
    dom.confidencePct.textContent = `${total}%`;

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
      (sameBranch ? "on top of the leak." : "with no leak sound.");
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

  function renderAlertPanel() {
    const isClear = state.leaks.length === 0 && !state.theft;
    dom.alertCardContainer.classList.toggle("hidden", isClear);
    dom.noAlertState.classList.toggle("hidden", !isClear);
    dom.repairAllBtn.classList.toggle("hidden", state.leaks.length + (state.theft ? 1 : 0) < 2);
    renderLeakPicker();
    renderTheftNote();

    const leak = selectedLeak();
    const isLocated = Boolean(leak && leak.located);
    dom.gpsRow.classList.toggle("hidden", !isLocated);
    dom.accuracyRow.classList.toggle("hidden", !isLocated || !state.showTrueSpot);
    if (!isLocated) {
      dom.corrFormula.textContent = "";
      renderCorrelationChart(null, leak ? "No clear leak sound yet" : "No leak to locate");
    }

    if (!leak) {
      if (!state.theft) return;
      dom.alertTitle.textContent = state.theft.branchName;
      dom.metricLocation.textContent = "Possible illegal tap";
      dom.alertHint.textContent = "Water is missing, but no sensor hears a leak.";
      dom.metricLoss.textContent = formatLoss(state.theft.lossLps * 3600);
      dom.metricDetected.textContent = state.theft.detectedTime;
      renderConfidence(evaluateSignals(state.theft.branchId).list);
      return;
    }

    const pipe = pipeById[leak.pipeId];
    renderConfidence(evaluateSignals(pipe.branch, leak).list);
    dom.metricLoss.textContent = formatLoss(leak.lossLph);
    dom.metricDetected.textContent = leak.confirmed ? leak.detectedTime : "Not yet";

    if (!leak.confirmed) {
      dom.alertTitle.textContent = "New sound";
      dom.metricLocation.textContent = "Checking…";
      dom.alertHint.textContent = `${verifyingCount(leak)} of ${CONSECUTIVE_REQUIRED} loud readings in a row.`;
      return;
    }

    if (!leak.located) {
      dom.alertTitle.textContent = BRANCHES.find((b) => b.id === pipe.branch).name;
      dom.metricLocation.textContent = `Leak somewhere in Branch ${pipe.branch}`;
      dom.alertHint.textContent = "It is too noisy to hear the exact spot. Switch to night to find it.";
      return;
    }

    const spot = pointOnPipe(pipe, leak.estDistFromA / pipe.lengthM);
    const distM = Math.round(leak.distFromAnchorEst);
    const dtSec = (leak.deltaMs / 1000).toFixed(4);

    dom.alertTitle.textContent = `${SEVERITY_PROFILES[leak.severityKey].label} leak, ${pipe.street}`;
    dom.metricLocation.textContent = `Dig ${distM} m from ${leak.anchorNodeId}`;
    dom.alertHint.textContent = `Along the ${pipe.lengthM} m pipe towards ${leak.partnerNodeId}.`;
    dom.metricGps.textContent = `${spot.lat.toFixed(5)}, ${spot.lng.toFixed(5)}`;
    dom.metricAccuracy.textContent = `${Math.abs(leak.estDistFromA - leak.trueDistFromA).toFixed(1)} m`;
    dom.corrFormula.textContent = `Distance = (${pipe.lengthM} m − ${SOUND_SPEED_MPS} m/s × ${dtSec} s) ÷ 2 = ${distM} m from ${leak.anchorNodeId}`;
    renderCorrelationChart(leak.correlation);
  }

  function prepareDynamicCanvas(canvas, aspectRatio, minHeight, maxHeight) {
    const parent = canvas.parentElement;
    const cssWidth = Math.max(240, (parent ? parent.clientWidth : canvas.clientWidth) || 440);
    const cssHeight = Math.round(clamp(cssWidth * aspectRatio, minHeight, maxHeight));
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

    const maxVal = Math.max(26, wb.masterInlet + 5, ...state.mnfHistory.map((r) => r.actual + 2));
    const yFor = (v) => pad.top + (1 - clamp(v, 0, maxVal) / maxVal) * plotH;
    const xFor = (i) => pad.left + (i / Math.max(1, state.mnfHistory.length - 1)) * plotW;

    ctx.strokeStyle = COLOR.line;
    ctx.lineWidth = 1;
    const ticks = [10, 20, Math.round(maxVal - 2)];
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
    setRowHtml(masterTr, `
      <td>Master meter, whole zone</td>
      <td>${wb.masterInlet.toFixed(1)} L/s</td>
      <td>${wb.homeMeters.toFixed(1)} L/s</td>
      <td>${wb.missing.toFixed(1)} L/s</td>
      <td>${wb.allowance.toFixed(1)} L/s</td>
      <td class="${wb.missing > wb.allowance ? "tone-warn" : "tone-ok"}">${wb.missing > wb.allowance ? "Water missing" : "Normal"}</td>
    `);

    for (const row of wb.rows) {
      const tr = balanceRow(row.id);
      tr.className = `is-clickable ${state.highlightedBranch === row.id ? "is-highlighted" : ""}`;
      tr.title = `Show Branch ${row.id} on the map`;
      setRowHtml(tr, `
        <td>${row.name}</td>
        <td>${row.subMeter.toFixed(1)} L/s</td>
        <td>${row.homeMeters.toFixed(1)} L/s</td>
        <td>${row.missing.toFixed(1)} L/s</td>
        <td>${row.allowance.toFixed(1)} L/s</td>
        <td class="${row.statusClass}">${row.status}</td>
      `);
    }
  }

  function renderRiskPriorityPanel() {
    const ranked = PIPES.map((p) => ({ pipe: p, ...computePipeRisk(p) }))
      .sort((x, y) => y.score - x.score)
      .slice(0, 6);

    dom.riskPriorityTbody.innerHTML = "";
    for (const item of ranked) {
      const tr = document.createElement("tr");
      tr.className = "is-clickable";
      tr.title = `Show Branch ${item.pipe.branch} on the map`;
      tr.innerHTML = `
        <td>${item.pipe.street}, ${item.pipe.a}–${item.pipe.b}</td>
        <td>${item.pipe.material}</td>
        <td>${item.pipe.ageYears} years</td>
        <td>${item.pipe.pastLeaks}</td>
        <td>${item.score} of 100</td>
        <td class="${item.tier === "High" ? "tone-bad" : item.tier === "Medium" ? "tone-warn" : "tone-ok"}">${item.tier}</td>
      `;
      tr.addEventListener("click", () => {
        state.selectedNodeId = item.pipe.a;
        state.highlightedBranch = item.pipe.branch;
        renderAll();
      });
      dom.riskPriorityTbody.appendChild(tr);
    }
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
      btn.classList.toggle("is-elevated", vState === "elevated");
      btn.classList.toggle("is-leak-noise", vState === "leak-noise");
      btn.classList.toggle("is-selected", isSelected);
    }
  }

  function renderScoreChart() {
    const node = nodeById[state.selectedNodeId];
    const series = state.scores[state.selectedNodeId] || [];
    const latest = series[series.length - 1] ?? 1.0;
    const pDrop = measuredPressureDrop(node.id);

    dom.scoreHeading.textContent = `Sensor ${node.id}`;
    dom.nodeStreetMeta.textContent = `at ${node.asset}`;
    dom.nodePressureMeta.textContent = `Pressure ${(node.baseBar - pDrop).toFixed(2)} bar (${pDrop > PRESSURE_DROP_MIN_BAR ? `${formatDrop(pDrop)} bar` : "normal"})`;

    const isAbove = latest >= SCORE_THRESHOLD;
    dom.scoreCurrentReadout.textContent = `Sound is ${latest.toFixed(1)} times the quiet level`;

    const { ctx, w, h } = prepareDynamicCanvas(dom.scoreCanvas, 0.2, 150, 240);
    const pad = { left: 40, right: 16, top: 18, bottom: 24 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const maxScore = 5.0;
    const yForScore = (s) => pad.top + (1 - clamp(s, 0, maxScore) / maxScore) * plotH;
    const xForIndex = (i) => pad.left + (i / Math.max(1, series.length - 1)) * plotW;

    ctx.strokeStyle = COLOR.line;
    ctx.lineWidth = 1;
    for (const val of [1, 2, 3, 4]) {
      const gy = yForScore(val);
      ctx.beginPath();
      ctx.moveTo(pad.left, gy);
      ctx.lineTo(w - pad.right, gy);
      ctx.stroke();

      ctx.fillStyle = COLOR.muted;
      ctx.font = CHART_FONT;
      ctx.textAlign = "right";
      ctx.fillText(`${val}×`, pad.left - 6, gy + 3);
    }

    const threshY = yForScore(SCORE_THRESHOLD);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = COLOR.warn;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad.left, threshY);
    ctx.lineTo(w - pad.right, threshY);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = COLOR.warn;
    ctx.font = CHART_FONT;
    ctx.textAlign = "left";
    ctx.fillText(`Alert level, ${SCORE_THRESHOLD}×`, pad.left + 6, threshY - 6);

    if (series.length > 1) {
      ctx.beginPath();
      series.forEach((val, i) => {
        const px = xForIndex(i);
        const py = yForScore(val);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.beginPath();
      series.forEach((val, i) => {
        const px = xForIndex(i);
        const py = yForScore(val);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = COLOR.water;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    series.forEach((val, i) => {
      const px = xForIndex(i);
      const py = yForScore(val);
      const high = val >= SCORE_THRESHOLD;
      ctx.beginPath();
      ctx.arc(px, py, high ? 3.5 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = high ? COLOR.leak : COLOR.water;
      ctx.fill();
    });

    ctx.fillStyle = COLOR.muted;
    ctx.font = CHART_FONT;
    ctx.textAlign = "left";
    ctx.fillText("Earlier", pad.left, h - 6);
    ctx.textAlign = "right";
    ctx.fillText("Now", w - pad.right, h - 6);
  }

  function renderLogs() {
    const blocked = state.spoofBlockedCount;
    dom.spoofCounter.textContent = blocked === 0
      ? "No fake packets yet."
      : `${blocked} fake packet${blocked > 1 ? "s" : ""} blocked.`;

    dom.packetLog.innerHTML = "";
    for (const entry of state.logs) {
      // Simulation events name the leaking pipe, so they are hidden with the true spot.
      if (entry.kind === "sim" && !state.showTrueSpot) continue;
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

      li.append(time, msg, sig);
      dom.packetLog.appendChild(li);
    }
  }

  function renderAll() {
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

  dom.toggleRisk.addEventListener("change", () => {
    state.showPipeRisk = dom.toggleRisk.checked;
    renderNetworkState();
  });

  dom.simulateTheftBtn.addEventListener("click", simulateIllegalTap);
  dom.spoofPacketBtn.addEventListener("click", sendSpoofedPacket);
  dom.markRepairedBtn.addEventListener("click", markRepaired);
  dom.repairAllBtn.addEventListener("click", repairAll);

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

  dom.zoomResetBtn.addEventListener("click", () => {
    state.mapCenter = { lat: DEFAULT_MAP_CENTER.lat, lng: DEFAULT_MAP_CENTER.lng };
    state.mapZoom = DEFAULT_MAP_CENTER.zoom;
    rebuildMapAndRender();
  });

  let dragStart = null;
  dom.mapStage.addEventListener("pointerdown", (e) => {
    if (e.target.classList && e.target.classList.contains("pipe-hit")) return;
    if (e.target.closest && e.target.closest(".node-group, .map-meter, .zoom")) return;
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
    const worldScale = 256 * Math.pow(2, state.mapZoom);
    const newWX = c.x - dx;
    const newWY = c.y - dy;
    const lng = (newWX / worldScale) * 360 - 180;
    const n = Math.PI - (2 * Math.PI * newWY) / worldScale;
    const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    moveMapTo({ lat, lng });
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
  requestAnimationFrame(animateWaves);
})();
