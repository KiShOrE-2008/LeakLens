// LeakLens: shared operations pieces used by both views.
// Water and money saved, device health tables, work orders, and the crew phone view.
(() => {
  "use strict";

  // Cost of treated water, in rupees per kL (1,000 litres). Roughly ₹15–50 for treated and
  // pumped water; desalinated water from Minjur is about ₹48. Estimates, not measured savings.
  const COST_LOW = 15;
  const COST_HIGH = 50;

  // Rounded to the nearest ₹100, since these are estimates.
  const inr = (n) => `₹${(Math.round(n / 100) * 100).toLocaleString("en-IN")}`;
  const num = (n, d = 0) => n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });

  // "₹2,000–6,800" or, from a lakh up, "₹1.3–4.4 lakh".
  function inrRange(a, b) {
    if (b >= 100000) return `₹${(a / 100000).toFixed(1)}–${(b / 100000).toFixed(1)} lakh`;
    return `${inr(a)}–${inr(b).slice(1)}`;
  }

  // Water a leak of `lps` litres a second loses in a day, and what that water costs.
  function savings(lps) {
    const kld = lps * 86.4;
    return {
      kld,
      low: kld * COST_LOW,
      high: kld * COST_HIGH,
      text: `${num(kld)} kL a day, about ${inr(kld * COST_LOW)}–${inr(kld * COST_HIGH)} a day`,
      short: `${num(kld)} kL/day · ${inrRange(kld * COST_LOW, kld * COST_HIGH)}/day`
    };
  }

  // Low pressure can pull dirty groundwater in through the same crack.
  const CONTAMINATION_SHORT = "⚠ Low pressure: flush and test water before restoring supply.";
  const CONTAMINATION_NOTE =
    "Low-pressure risk: dirty water can be pulled in through the break. Flush the pipe and test water quality before restoring supply.";

  // ---------------------------------------------------------------- Device health
  // A small, stable pseudo-random number per device, so readings do not flicker on redraw.
  function hash(str, salt) {
    let h = 2166136261 ^ salt;
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return ((h >>> 0) % 10000) / 10000;
  }

  // devices: [{ id, where, special?: "low-battery" | "4g" }]; tick moves "last report" on.
  function deviceHealth(devices, tick = 0) {
    return devices.map((d) => {
      const r = hash(d.id, 7);
      let battery = Math.round(62 + r * 36);
      let rssi = -Math.round(78 + hash(d.id, 3) * 30);
      let link = "LoRa";
      let status = "OK";
      if (d.special === "low-battery") { battery = 18; status = "Replace battery soon"; }
      if (d.special === "4g") { rssi = -124; link = "4G backup"; status = "Weak LoRa, using 4G"; }
      const lastSec = Math.round((hash(d.id, 11) * 50 + tick * 1.2) % 60);
      return { ...d, battery, rssi, link, status, lastSec };
    });
  }

  function renderHealthTable(tbody, devices, tick) {
    const rows = deviceHealth(devices, tick);
    tbody.innerHTML = "";
    for (const r of rows) {
      const tr = document.createElement("tr");
      const cells = [r.id, r.where, `${r.battery}%`, `${r.lastSec} s ago`, `${r.link}, ${r.rssi} dBm`, r.status];
      cells.forEach((c, i) => {
        const td = document.createElement("td");
        td.textContent = c;
        if (i === 2 && r.battery < 25) td.className = "tone-bad";
        if (i === 5 && r.status !== "OK") td.className = "tone-warn";
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    const weak = rows.filter((r) => r.status !== "OK").length;
    return `${rows.length} of ${rows.length} online` + (weak ? `, ${weak} need attention` : ", all healthy");
  }

  // Compact version for the one-screen layout: one chip per device, problems listed below.
  function renderHealthChips(grid, issues, devices, tick) {
    const rows = deviceHealth(devices, tick);
    grid.innerHTML = "";
    issues.innerHTML = "";
    for (const r of rows) {
      const chip = document.createElement("div");
      const bad = r.status !== "OK";
      chip.className = `device-chip${bad ? " is-bad" : ""}`;
      chip.title = `${r.id}, ${r.where}: battery ${r.battery}%, last report ${r.lastSec} s ago, ${r.link} ${r.rssi} dBm, ${r.status}`;
      const id = document.createElement("strong");
      id.textContent = r.id;
      const meta = document.createElement("span");
      meta.textContent = `${r.battery}% · ${r.lastSec}s`;
      const bat = document.createElement("i");
      bat.className = "device-bat";
      bat.innerHTML = `<b style="width:${r.battery}%"></b>`;
      const link = document.createElement("span");
      link.className = "device-link";
      link.textContent = `${r.link} ${r.rssi} dBm`;
      chip.append(id, meta, bat, link);
      grid.appendChild(chip);
      if (bad) {
        const li = document.createElement("li");
        li.textContent = `${r.id} (${r.where}): ${r.status}, battery ${r.battery}%, ${r.link} ${r.rssi} dBm`;
        issues.appendChild(li);
      }
    }
    const weak = rows.filter((r) => r.status !== "OK").length;
    return `${rows.length} of ${rows.length} online` + (weak ? `, ${weak} need attention` : ", all healthy");
  }

  // ---------------------------------------------------------------- Work orders
  const orders = [];
  let nextNumber = 1;
  const listeners = [];
  const changed = () => listeners.forEach((fn) => fn());

  function hhmmNow() {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  // order: { key, title, priority, place, digText, lat?, lng?, pipe?, lossLps, contamination,
  //          valves, onRepair() }. One open order per key: creating it again returns it.
  function createOrder(order) {
    const open = orders.find((o) => o.key === order.key && !o.done);
    if (open) return open;
    const o = {
      ...order,
      id: `WO-2026-${String(nextNumber++).padStart(4, "0")}`,
      created: hhmmNow(),
      done: false,
      checks: [],
      photo: null
    };
    o.steps = [
      `Close the isolation valves ${o.valves}.`,
      "Confirm the spot with the ground microphone before digging.",
      "Dig and repair.",
      o.contamination ? "Flush the pipe and test water quality." : "Flush the pipe.",
      "Reopen the valves and mark the job repaired in the app."
    ];
    orders.unshift(o);
    changed();
    return o;
  }

  function completeOrder(o, alsoRepair = true) {
    if (o.done) return;
    o.done = true;
    o.completed = hhmmNow();
    if (alsoRepair && o.onRepair) o.onRepair();
    changed();
  }

  // When the leak is repaired elsewhere (Mark repaired), close its open order too.
  function closeByKey(key) {
    const o = orders.find((x) => x.key === key && !x.done);
    if (o) completeOrder(o, false);
  }

  function clearOrders() {
    orders.length = 0;
    changed();
  }

  const mapsUrl = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // The printable slip, used in the dialog and on the crew phone.
  function orderBody(o) {
    const wrap = el("div", "wo-body");
    const dl = el("dl", "facts");
    const row = (k, v) => {
      const div = el("div");
      div.append(el("dt", null, k));
      const dd = el("dd");
      if (v instanceof Node) dd.append(v); else dd.textContent = v;
      div.append(dd);
      dl.append(div);
    };
    row("Priority", o.priority);
    row("Where", o.place);
    row("Dig", o.digText);
    if (o.lat != null) {
      const a = el("a", null, `${o.lat.toFixed(5)}, ${o.lng.toFixed(5)}`);
      a.href = mapsUrl(o.lat, o.lng);
      a.target = "_blank";
      a.rel = "noopener";
      row("GPS", a);
    }
    if (o.pipe) row("Pipe", o.pipe);
    row("Water lost", savings(o.lossLps).text);
    wrap.append(dl);
    if (o.contamination) wrap.append(el("p", "warn-note", CONTAMINATION_NOTE));
    return wrap;
  }

  const dialog = document.getElementById("wo-dialog");

  function openDialog(o) {
    const body = dialog.querySelector(".wo-content");
    body.innerHTML = "";
    body.append(el("h2", null, `Work order ${o.id}`), el("p", "answer-where", `${o.title} · created ${o.created}`), orderBody(o));
    const ol = el("ol", "wo-steps");
    o.steps.forEach((s) => ol.append(el("li", null, s)));
    body.append(el("h3", null, "Steps for the crew"), ol);
    if (typeof dialog.showModal === "function") dialog.showModal(); else dialog.setAttribute("open", "");
  }

  if (dialog) {
    dialog.querySelector("#wo-print").addEventListener("click", () => window.print());
    dialog.querySelector("#wo-close").addEventListener("click", () => dialog.close());
    dialog.querySelector("#wo-crew").addEventListener("click", () => {
      dialog.close();
      if (window.LeakLensMain) window.LeakLensMain.setView("crew");
    });
  }

  // ---------------------------------------------------------------- Crew phone view
  const crewList = document.getElementById("crew-list");
  const crewDone = document.getElementById("crew-done");

  function crewCard(o) {
    const card = el("article", o.done ? "crew-card is-done" : "crew-card");
    const head = el("div", "crew-head");
    head.append(el("strong", null, o.id), el("span", `chip chip-${o.priority.split(" ")[0].toLowerCase()}`, o.priority));
    card.append(head, el("h3", null, o.digText), el("p", "answer-hint", o.place));
    if (o.lat != null) {
      const nav = el("a", "btn btn-primary crew-nav", "Navigate in Google Maps");
      nav.href = mapsUrl(o.lat, o.lng);
      nav.target = "_blank";
      nav.rel = "noopener";
      card.append(nav);
    }
    if (o.contamination) card.append(el("p", "warn-note", CONTAMINATION_NOTE));

    if (o.done) {
      card.append(el("p", "answer-hint", `Repaired at ${o.completed}.`));
      if (o.photo) {
        const img = el("img", "crew-photo");
        img.src = o.photo;
        img.alt = `Repair photo for ${o.id}`;
        card.append(img);
      }
      return card;
    }

    const list = el("ul", "crew-steps");
    o.steps.forEach((s, i) => {
      const li = el("li");
      const label = el("label", "check");
      const box = el("input");
      box.type = "checkbox";
      box.checked = Boolean(o.checks[i]);
      box.addEventListener("change", () => { o.checks[i] = box.checked; });
      label.append(box, document.createTextNode(s));
      li.append(label);
      list.append(li);
    });
    card.append(list);

    const photoLabel = el("label", "crew-photo-label", "Repair photo ");
    const photo = el("input");
    photo.type = "file";
    photo.accept = "image/*";
    photo.setAttribute("capture", "environment");
    // The photo stays in this browser tab only; nothing is uploaded.
    photo.addEventListener("change", () => {
      const file = photo.files && photo.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => { o.photo = reader.result; renderCrew(); };
      reader.readAsDataURL(file);
    });
    photoLabel.append(photo);
    card.append(photoLabel);
    if (o.photo) {
      const img = el("img", "crew-photo");
      img.src = o.photo;
      img.alt = `Repair photo for ${o.id}`;
      card.append(img);
    }

    const done = el("button", "btn btn-primary", "Mark repaired");
    done.type = "button";
    done.addEventListener("click", () => completeOrder(o));
    card.append(done);
    return card;
  }

  function renderCrew() {
    if (!crewList) return;
    crewList.innerHTML = "";
    crewDone.innerHTML = "";
    const open = orders.filter((o) => !o.done);
    const closed = orders.filter((o) => o.done);
    if (open.length === 0) {
      const empty = el("div", "crew-empty");
      const send = el("button", "btn btn-primary", "Send the T. Nagar leak as a job");
      send.type = "button";
      send.addEventListener("click", sendSampleJob);
      empty.append(
        el("strong", "", "No open jobs"),
        el("p", "answer-hint", "A job arrives here when the control room creates a work order for a leak it has located."),
        send
      );
      crewList.append(empty);
    }
    open.forEach((o) => crewList.append(crewCard(o)));
    closed.forEach((o) => crewDone.append(crewCard(o)));
    document.getElementById("crew-done-wrap").hidden = closed.length === 0;
    const badge = document.getElementById("crew-badge");
    if (badge) {
      badge.textContent = open.length ? String(open.length) : "";
      badge.hidden = open.length === 0;
    }
  }

  // From an empty phone: locate the street-zone leak (or bring the opening one back) and order the repair.
  function sendSampleJob() {
    const Zone = window.LeakLensZone;
    const send = () => { Zone.deployKit(); return Zone.createOrder(); };
    if (send()) return;
    Zone.reset();
    send();
  }

  // One wording for speed everywhere: the alert, then our estimate for the crew's visit and repair.
  const howFast = (alert) => `Alert in ${alert}, fixed in about a day (usually weeks)`;

  // How far a wheel event turned, in notches of a normal mouse: above 0 is zoom in.
  // Touchpads send many small turns, and some browsers count in lines.
  function wheelSteps(e) {
    const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 6 : 1);
    return Math.max(-1.5, Math.min(1.5, -px / 110));
  }

  listeners.push(renderCrew);
  renderCrew();

  window.LeakLensOps = {
    savings,
    inr,
    howFast,
    wheelSteps,
    CONTAMINATION_NOTE,
    CONTAMINATION_SHORT,
    renderHealthTable,
    renderHealthChips,
    createOrder,
    openDialog,
    closeByKey,
    clearOrders,
    onChange: (fn) => listeners.push(fn),
    orders: () => orders.slice()
  };
})();
