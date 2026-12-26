// LeakLens: the Impact view. "Without vs with LeakLens" for the current zone leak, and a
// payback calculator for a whole ward. Every number is an editable estimate.
(() => {
  "use strict";

  const Zone = window.LeakLensZone;
  const view = document.getElementById("view-impact");
  if (!view) return;

  const COST_LOW = 15; // ₹ per kL, as in ops.js
  const COST_HIGH = 50;
  const num = (n, d = 0) => n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
  function inr(n) {
    if (n >= 1e7) return `₹${(n / 1e7).toFixed(2)} crore`;
    if (n >= 1e5) return `₹${(n / 1e5).toFixed(1)} lakh`;
    if (n < 1000) return `₹${num(Math.round(n))}`;
    return `₹${num(Math.round(n / 100) * 100)}`;
  }
  function litres(l) {
    if (l >= 1e6) return `${num(l / 1e6, 1)} million litres`;
    if (l >= 1e3) return `${num(l / 1e3, l >= 1e5 ? 0 : 1)} kL`;
    return `${num(l)} litres`;
  }

  // ---------------------------------------------------------------- Without vs with
  const daysSel = document.getElementById("compare-days");
  const grid = document.getElementById("compare-grid");
  const source = document.getElementById("compare-source");

  function currentLeak() {
    const inc = Zone && Zone.incident();
    if (inc) return { lossLph: inc.lossLph, label: `${inc.title} (located)`, accuracyM: inc.accuracyM };
    const ctx = Zone && Zone.context();
    const l = ctx && ctx.leaks[0];
    if (l) {
      const pipe = ctx.pipes.find((p) => p.id === l.pipeId);
      return { lossLph: l.lossLph, label: `the leak on ${pipe.street}`, accuracyM: 1 };
    }
    return { lossLph: 5642, label: "a medium leak (5,642 litres an hour), as in the T. Nagar demo", accuracyM: 1 };
  }

  function bar(value, max, cls) {
    const pct = max > 0 ? Math.max(0.6, (value / max) * 100) : 0;
    return `<span class="cmp-bar ${cls}"><i style="--w:${pct.toFixed(2)}%"></i></span>`;
  }

  function renderCompare() {
    const leak = currentLeak();
    const days = Number(daysSel.value);
    const daysWith = values.daysWith; // the same figure as in the calculator below
    const lostWithout = leak.lossLph * 24 * days;
    const lostWith = leak.lossLph * 24 * daysWith;
    const ratio = daysWith > 0 ? days / daysWith : 0;
    const dayText = (n) => `${num(n, n % 1 ? 1 : 0)} day${n === 1 ? "" : "s"}`;
    source.textContent =
      `For ${leak.label}. Water cost ₹${COST_LOW}–${COST_HIGH} per kL. The alert itself comes within minutes; ` +
      `${dayText(daysWith)} is our estimate for the crew's visit, the dig and the repair (change it in the calculator). ` +
      "A slow leak with no pressure drop needs 3 more days, because the meters must agree 3 days in a row.";
    const rows = [
      {
        label: "Time until it is fixed",
        without: dayText(days),
        with: `About ${dayText(daysWith)}`,
        bars: [days, daysWith]
      },
      {
        label: "Water lost before it is fixed",
        without: litres(lostWithout),
        with: litres(lostWith),
        bars: [lostWithout, lostWith],
        note: ratio > 1 ? `${num(ratio, ratio % 1 ? 1 : 0)}× less` : ""
      },
      {
        label: "Cost of that water",
        without: `${inr((lostWithout / 1000) * COST_LOW)}–${inr((lostWithout / 1000) * COST_HIGH).slice(1)}`,
        with: `${inr((lostWith / 1000) * COST_LOW)}–${inr((lostWith / 1000) * COST_HIGH).slice(1)}`,
        bars: [lostWithout, lostWith]
      },
      {
        label: "How it is found",
        without: "Residents complain of low pressure; a crew walks the street with a listening stick",
        with: "Meters and pressure loggers raise the alert; the crew's kit finds the spot"
      },
      {
        label: "Street dug up",
        without: "Often several trial pits along the street",
        with: `One pit, within about ${leak.accuracyM} m`
      },
      {
        label: "Dirty-water risk",
        without: "Weeks of low pressure pulling groundwater in",
        with: "Flagged at once, with a flush-and-test step"
      }
    ];
    grid.innerHTML =
      `<div class="cmp-col-head"></div><div class="cmp-col-head is-without">Without LeakLens</div><div class="cmp-col-head is-with">With LeakLens</div>` +
      rows
        .map((r) => {
          const max = r.bars ? Math.max(...r.bars) : 0;
          return (
            `<div class="cmp-label">${r.label}${r.note ? `<span class="cmp-note">${r.note}</span>` : ""}</div>` +
            `<div class="cmp-cell is-without"><strong>${r.without}</strong>${r.bars ? bar(r.bars[0], max, "is-without") : ""}</div>` +
            `<div class="cmp-cell is-with"><strong>${r.with}</strong>${r.bars ? bar(r.bars[1], max, "is-with") : ""}</div>`
          );
        })
        .join("");
    // Grow the bars in from zero.
    grid.classList.remove("is-grown");
    requestAnimationFrame(() => requestAnimationFrame(() => grid.classList.add("is-grown")));
  }

  // ---------------------------------------------------------------- Payback calculator
  const FIELDS = [
    { id: "zones", label: "Street zones covered", value: 20, min: 1, max: 500, step: 1, group: "Ward" },
    { id: "loggers", label: "Pressure loggers per zone", value: 9, min: 1, max: 50, step: 1, group: "Ward" },
    { id: "meters", label: "New flow meters per zone", value: 3, min: 0, max: 10, step: 1, group: "Ward", hint: "0 if the zones already have bulk meters" },
    { id: "kits", label: "Portable kits (shared)", value: 2, min: 1, max: 50, step: 1, group: "Ward" },
    { id: "loggerCost", label: "Cost of one logger (₹)", value: 12000, min: 1000, max: 200000, step: 500, group: "Costs" },
    { id: "meterCost", label: "Cost of one flow meter (₹)", value: 60000, min: 5000, max: 500000, step: 5000, group: "Costs" },
    { id: "kitCost", label: "Cost of one portable kit (₹)", value: 300000, min: 20000, max: 3000000, step: 10000, group: "Costs" },
    { id: "runCost", label: "Running cost per device per year (₹)", value: 1200, min: 0, max: 20000, step: 100, group: "Costs", hint: "SIM or LoRa, batteries, upkeep" },
    { id: "leaks", label: "Leaks per zone per year", value: 8, min: 0, max: 100, step: 1, group: "Leaks" },
    { id: "leakSize", label: "Average leak (litres an hour)", value: 2500, min: 100, max: 50000, step: 100, group: "Leaks" },
    { id: "daysNow", label: "Days a leak runs today", value: 21, min: 1, max: 365, step: 1, group: "Leaks" },
    { id: "daysWith", label: "Days to fix once LeakLens finds it", value: 1, min: 0, max: 30, step: 0.5, group: "Leaks" },
    { id: "waterCost", label: "Cost of treated water (₹ per kL)", value: 30, min: 1, max: 200, step: 1, group: "Leaks", hint: "About ₹15–50; desalinated ~₹48" }
  ];
  const form = document.getElementById("calc-form");
  const values = Object.fromEntries(FIELDS.map((f) => [f.id, f.value]));

  function buildForm() {
    let group = "";
    let html = "";
    for (const f of FIELDS) {
      if (f.group !== group) {
        if (group) html += "</fieldset>";
        html += `<fieldset><legend>${f.group}</legend>`;
        group = f.group;
      }
      html +=
        `<label class="calc-field"><span>${f.label}${f.hint ? `<small>${f.hint}</small>` : ""}</span>` +
        `<input type="number" inputmode="decimal" data-field="${f.id}" value="${f.value}" min="${f.min}" max="${f.max}" step="${f.step}" /></label>`;
    }
    html += "</fieldset>";
    html += `<div class="calc-buttons"><button type="button" class="btn" id="calc-use-leak">Use the zone's leak size</button><button type="button" class="btn" id="calc-reset">Reset</button></div>`;
    form.innerHTML = html;
  }

  function compute() {
    const v = values;
    const devices = v.zones * (v.loggers + v.meters) + v.kits;
    const capex = v.zones * (v.loggers * v.loggerCost + v.meters * v.meterCost) + v.kits * v.kitCost;
    const opex = devices * v.runCost;
    const savedDays = Math.max(0, v.daysNow - v.daysWith);
    const savedKl = (v.zones * v.leaks * v.leakSize * 24 * savedDays) / 1000;
    const savedRs = savedKl * v.waterCost;
    const net = savedRs - opex;
    const paybackMonths = net > 0 ? (capex / net) * 12 : Infinity;
    return { devices, capex, opex, savedKl, savedRs, net, paybackMonths, fiveYear: net * 5 - capex };
  }

  const big = document.getElementById("calc-payback");
  const facts = document.getElementById("calc-facts");
  const note = document.getElementById("calc-note");
  const canvas = document.getElementById("calc-canvas");

  function renderCalc() {
    const r = compute();
    const pb = r.paybackMonths;
    big.className = `calc-big ${pb <= 24 ? "is-good" : pb <= 60 ? "is-ok" : "is-bad"}`;
    big.innerHTML = Number.isFinite(pb)
      ? `<span>Pays for itself in</span><strong>${pb < 1 ? "under 1 month" : pb < 24 ? `${Math.ceil(pb)} months` : `${(pb / 12).toFixed(1)} years`}</strong>`
      : `<span>At these numbers</span><strong>it does not pay back</strong>`;
    const rows = [
      ["One-time cost", `${inr(r.capex)} for ${num(r.devices)} devices`],
      ["Running cost", `${inr(r.opex)} a year`],
      ["Water saved", `${litres(r.savedKl * 1000)} a year`],
      ["Money saved", `${inr(r.savedRs)} a year`],
      ["After 5 years", `${r.fiveYear >= 0 ? "" : "−"}${inr(Math.abs(r.fiveYear))} ${r.fiveYear >= 0 ? "ahead" : "behind"}`]
    ];
    facts.innerHTML = rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${val}</dd></div>`).join("");
    const homes = (r.savedKl * 1000) / 365 / 450; // a household uses roughly 450 L a day
    note.textContent = `The water saved is enough for about ${num(Math.round(homes))} households every day. Savings count only water lost while leaks wait to be found; energy, road repairs and dirty-water costs are left out.`;
    drawChart(r);
  }

  function drawChart(r) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const months = 60;
    const spent = (m) => r.capex + (r.opex * m) / 12;
    const saved = (m) => (r.savedRs * m) / 12;
    const top = Math.max(spent(months), saved(months)) * 1.05 || 1;
    const L = 56;
    const R = 10;
    const T = 10;
    const B = 24;
    const X = (m) => L + (m / months) * (w - L - R);
    const Y = (v) => T + (1 - v / top) * (h - T - B);
    ctx.font = '11px "Segoe UI", "Noto Sans", Arial, sans-serif';
    ctx.fillStyle = "#55676f";
    ctx.strokeStyle = "#e3e9eb";
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const v = (top / 4) * i;
      ctx.beginPath();
      ctx.moveTo(L, Y(v));
      ctx.lineTo(w - R, Y(v));
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(inr(v).replace(" crore", " cr").replace(" lakh", " L"), L - 6, Y(v));
    }
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let y = 0; y <= 5; y++) {
      ctx.textAlign = y === 0 ? "left" : y === 5 ? "right" : "center";
      ctx.fillText(y === 0 ? "now" : `year ${y}`, X(y * 12), h - B + 6);
    }
    const line = (fn, color, width) => {
      ctx.beginPath();
      for (let m = 0; m <= months; m++) (m ? ctx.lineTo : ctx.moveTo).call(ctx, X(m), Y(fn(m)));
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    line(spent, "#9a5b00", 2);
    line(saved, "#24713f", 2.5);
    if (Number.isFinite(r.paybackMonths) && r.paybackMonths <= months) {
      const m = r.paybackMonths;
      ctx.fillStyle = "#24713f";
      ctx.beginPath();
      ctx.arc(X(m), Y(saved(m)), 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = m > months * 0.75 ? "right" : "left";
      ctx.textBaseline = "bottom";
      ctx.font = '600 12px "Segoe UI", "Noto Sans", Arial, sans-serif';
      ctx.fillText("breaks even", X(m) + (m > months * 0.75 ? -8 : 8), Y(saved(m)) - 6);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = '600 11px "Segoe UI", "Noto Sans", Arial, sans-serif';
    ctx.fillStyle = "#9a5b00";
    ctx.fillText("Spent (devices + running)", L + 8, T + 2);
    ctx.fillStyle = "#24713f";
    ctx.fillText("Saved (water)", L + 8, T + 18);
  }

  form.addEventListener("input", (e) => {
    const f = e.target.dataset && e.target.dataset.field;
    if (!f) return;
    const n = Number(e.target.value);
    if (Number.isFinite(n) && e.target.value !== "") values[f] = Math.max(0, n);
    renderCalc();
    if (f === "daysWith") renderCompare();
  });
  form.addEventListener("submit", (e) => e.preventDefault());
  form.addEventListener("click", (e) => {
    if (e.target.id === "calc-reset") {
      for (const f of FIELDS) values[f.id] = f.value;
      buildForm();
      renderCalc();
      renderCompare();
    }
    if (e.target.id === "calc-use-leak") {
      values.leakSize = Math.round(currentLeak().lossLph / 100) * 100;
      form.querySelector('[data-field="leakSize"]').value = String(values.leakSize);
      renderCalc();
    }
  });
  daysSel.addEventListener("change", renderCompare);

  function onShow() {
    if (document.body.dataset.view !== "impact") return;
    renderCompare();
    renderCalc();
  }
  new MutationObserver(onShow).observe(document.body, { attributes: true, attributeFilter: ["data-view"] });
  window.addEventListener("resize", () => document.body.dataset.view === "impact" && renderCalc());

  buildForm();
  onShow();
})();
