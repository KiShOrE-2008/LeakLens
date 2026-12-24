// LeakLens: resident reports. Complaints a resident would send (low pressure, no water, a
// leak on the road, dirty water) become pins on the zone map and are checked against the
// sensors, so the control room can tell which complaints the meters and loggers back up.
(() => {
  "use strict";

  const Zone = window.LeakLensZone;
  const layer = document.getElementById("reports-layer");
  const form = document.getElementById("report-form");
  if (!Zone || !layer || !form) return;

  const NS = "http://www.w3.org/2000/svg";
  const TYPES = {
    low: { label: "Low pressure", icon: "↓" },
    none: { label: "No water", icon: "∅" },
    leak: { label: "Water leaking on the road", icon: "≈" },
    dirty: { label: "Dirty water", icon: "!" }
  };
  const STATUS = {
    confirmed: "Matches sensors",
    linked: "Likely the same problem",
    checking: "Sensors checking",
    unconfirmed: "Sensors normal: engineer to visit"
  };

  const typeSel = document.getElementById("report-type");
  const streetSel = document.getElementById("report-street");
  const list = document.getElementById("report-list");
  const badge = document.getElementById("report-badge");
  let reports = [];
  let nextId = 1;

  // Each street appears once in the list, using its pipe.
  const ctx0 = Zone.context();
  streetSel.innerHTML = "";
  [...ctx0.pipes].sort((a, b) => a.street.localeCompare(b.street)).forEach((p) => {
    const o = document.createElement("option");
    o.value = p.id;
    o.textContent = p.street;
    streetSel.append(o);
  });

  // How the sensors see the place a report comes from.
  function check(r, ctx) {
    const pipe = ctx.pipes.find((p) => p.id === r.pipeId);
    const here = ctx.leaks.filter((l) => l.pipeId === r.pipeId);
    const branch = ctx.leaks.filter((l) => l.branch === pipe.branch);
    if (r.type === "dirty") {
      const low = branch.find((l) => l.confirmed && l.lowPressure);
      if (low) return { status: "confirmed", why: `Pressure is low near the leak in Branch ${pipe.branch}, which can pull dirty water in. Flush and test.` };
      if (branch.some((l) => !l.confirmed)) return { status: "checking", why: "A possible leak in this branch is still being checked." };
      return { status: "unconfirmed", why: "Pressure is normal here. The water-quality team will take a sample." };
    }
    if (here.some((l) => l.confirmed)) return { status: "confirmed", why: `The meters and loggers already flag a leak on ${pipe.street}.` };
    if (branch.some((l) => l.confirmed)) return { status: "linked", why: `Branch ${pipe.branch} is losing water; this is probably the same leak.` };
    if (ctx.theftBranch === pipe.branch) return { status: "linked", why: `Branch ${pipe.branch} has water missing at normal pressure: a possible illegal tap nearby.` };
    if (branch.length) return { status: "checking", why: "The sensors are checking a possible leak in this branch." };
    return { status: "unconfirmed", why: "Meters and pressure are normal here. Logged for the ward engineer." };
  }

  function svg(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    parent.append(el);
    return el;
  }

  function drawPins() {
    layer.innerHTML = "";
    const ctx = Zone.context();
    for (const r of reports) {
      const pt = Zone.pointOn(r.pipeId, r.frac);
      if (!pt) continue;
      const c = check(r, ctx);
      const g = svg("g", { class: `report-pin is-${c.status}${r.isNew ? " is-new" : ""}`, transform: `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})` }, layer);
      svg("path", { class: "report-pin-body", d: "M0 0 C -3 -6 -11 -10 -11 -18 A 11 11 0 1 1 11 -18 C 11 -10 3 -6 0 0 Z" }, g);
      const t = svg("text", { class: "report-pin-icon", x: "0", y: "-17" }, g);
      t.textContent = TYPES[r.type].icon;
      const title = svg("title", {}, g);
      const pipe = ctx.pipes.find((p) => p.id === r.pipeId);
      title.textContent = `Resident report at ${r.time}: ${TYPES[r.type].label}, ${pipe.street}. ${STATUS[c.status]}. ${c.why}`;
      r.isNew = false;
    }
  }

  function renderList() {
    const ctx = Zone.context();
    badge.hidden = reports.length === 0;
    badge.textContent = String(reports.length);
    list.innerHTML = "";
    for (const r of [...reports].reverse()) {
      const c = check(r, ctx);
      const pipe = ctx.pipes.find((p) => p.id === r.pipeId);
      const li = document.createElement("li");
      li.className = `is-${c.status}`;
      const head = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = `${TYPES[r.type].label}, ${pipe.street}`;
      const chip = document.createElement("span");
      chip.className = "report-chip";
      chip.textContent = STATUS[c.status];
      head.append(strong, chip);
      const why = document.createElement("span");
      why.className = "report-why";
      why.textContent = `${r.time} · ${c.why}`;
      li.append(head, why);
      list.append(li);
    }
  }

  function add(type, pipeId, frac = 0.25 + Math.random() * 0.5) {
    const ctx = Zone.context();
    const r = { id: nextId++, type, pipeId, frac, time: ctx.clock, isNew: true };
    reports.push(r);
    const pipe = ctx.pipes.find((p) => p.id === pipeId);
    const c = check(r, ctx);
    Zone.log(`Resident report: ${TYPES[type].label.toLowerCase()} on ${pipe.street}. ${STATUS[c.status]}.`, c.status === "confirmed" ? "alert" : "info");
    drawPins();
    renderList();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    add(typeSel.value, streetSel.value);
  });
  document.getElementById("report-sample").addEventListener("click", () => {
    const ctx = Zone.context();
    const leak = ctx.leaks.find((l) => l.confirmed) || ctx.leaks[0];
    const leakPipe = leak ? leak.pipeId : "N2-N5";
    const sameBranch = ctx.pipes.find((p) => p.id !== leakPipe && p.branch === (leak ? leak.branch : "B"));
    const otherBranch = ctx.pipes.find((p) => p.branch !== (leak ? leak.branch : "B"));
    add("low", leakPipe, 0.8);
    add("none", sameBranch.id, 0.5);
    add("dirty", otherBranch.id, 0.55);
  });
  document.getElementById("report-clear").addEventListener("click", () => {
    reports = [];
    drawPins();
    renderList();
  });

  // Pins move with the map; statuses follow the sensors.
  document.addEventListener("leaklens:zone-map", drawPins);
  document.addEventListener("leaklens:zone", renderList);

  window.LeakLensReports = { add, clear: () => document.getElementById("report-clear").click(), count: () => reports.length };
})();
