// LeakLens: one-page incident report for a located leak, printed from a hidden frame so the
// browser's print dialog can save it as a PDF. Map, evidence for each stage, dig spot,
// safety steps, water and money saved, and a sign-off box for the crew.
(() => {
  "use strict";

  const Zone = window.LeakLensZone;
  const btn = document.getElementById("zone-report-btn");
  if (!Zone || !btn) return;

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const num = (n) => Math.round(n).toLocaleString("en-IN");

  function refresh() {
    btn.classList.toggle("hidden", !Zone.incident());
  }
  document.addEventListener("leaklens:zone", refresh);

  function reportHtml(inc) {
    const now = new Date();
    const stamp = now.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
    const ref = `LL-TN-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(inc.id).padStart(3, "0")}`;
    const [a, b] = inc.pipeId.split("-");
    const savings = window.LeakLensOps ? window.LeakLensOps.savings(inc.lossLph / 3600).text : "";
    const maps = `https://www.google.com/maps/search/?api=1&query=${inc.lat.toFixed(6)},${inc.lng.toFixed(6)}`;
    const mapSvg = document.getElementById("network-svg").cloneNode(true);
    mapSvg.removeAttribute("id");
    mapSvg.setAttribute("class", "rep-map-svg");
    const reports = window.LeakLensReports ? window.LeakLensReports.count() : 0;
    const stages = [1, 2, 3].map((n) => ({ n, items: inc.signals.filter((s) => s.stage === n) }));
    const stageNames = { 1: "Stage 1 · Is water missing?", 2: "Stage 2 · Which section?", 3: "Stage 3 · Exactly where?" };
    const css = new URL("styles.css", location.href).href;

    return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" />
<title>LeakLens incident ${ref}</title>
<link rel="stylesheet" href="${css}" />
<style>
  @page { size: A4; margin: 14mm; }
  html, body { background: #fff; }
  body { max-width: none; margin: 0; padding: 0; font-size: 12.5px; color: #14252e; }
  .rep-head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #0b6fa4; padding-bottom: 8px; margin-bottom: 12px; }
  .rep-head h1 { font-size: 22px; margin: 0; }
  .rep-head h1 span { color: #0b6fa4; }
  .rep-meta { text-align: right; color: #55676f; font-size: 11px; line-height: 1.5; }
  .rep-title { font-size: 18px; font-weight: 700; margin: 0 0 2px; }
  .rep-dig { font-size: 15px; font-weight: 700; color: #c4301c; margin: 0 0 10px; }
  .rep-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 24px; margin: 0 0 12px; }
  .rep-grid div { display: flex; justify-content: space-between; gap: 12px; border-bottom: 1px solid #e3e9eb; padding: 4px 0; }
  .rep-grid dt { color: #55676f; }
  .rep-grid dd { margin: 0; font-weight: 600; text-align: right; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.04em; color: #0b6fa4; margin: 14px 0 6px; }
  .rep-map { border: 1px solid #d5dde0; border-radius: 6px; overflow: hidden; }
  .rep-map-svg { display: block; width: 100%; height: auto; max-height: 300px; }
  .rep-stages { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .rep-stage { border: 1px solid #d5dde0; border-radius: 6px; padding: 8px 10px; }
  .rep-stage strong { display: block; margin-bottom: 4px; }
  .rep-stage li { display: flex; justify-content: space-between; gap: 8px; padding: 2px 0; }
  .rep-stage li.on::before { content: "✓"; color: #24713f; font-weight: 700; margin-right: 4px; }
  .rep-stage li.off { color: #8a989d; }
  .rep-stage li.off::before { content: "–"; margin-right: 4px; }
  .rep-stage li span:first-child { flex: 1; }
  .rep-formula { background: #f1f4f3; border-radius: 6px; padding: 8px 10px; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 11.5px; }
  .rep-warn { background: #fff6e8; border: 1px solid #e7c48a; border-radius: 6px; padding: 8px 10px; color: #5c3a00; }
  .rep-steps { margin: 0; padding-left: 18px; list-style: decimal; }
  .rep-steps li { padding: 2px 0; }
  .rep-sign { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-top: 8px; }
  .rep-sign div { border-top: 1px solid #14252e; padding-top: 4px; color: #55676f; font-size: 11px; height: 44px; }
  .rep-foot { margin-top: 14px; color: #8a989d; font-size: 10.5px; border-top: 1px solid #e3e9eb; padding-top: 6px; }
  a { color: #0b6fa4; }
  .rep-two { display: grid; grid-template-columns: 1.15fr 1fr; gap: 16px; }
</style></head><body>
  <header class="rep-head">
    <h1><span>Leak</span>Lens · Incident report</h1>
    <div class="rep-meta">Ref ${ref}<br />Generated ${esc(stamp)}<br />T. Nagar street zone · ${esc(inc.branch)}</div>
  </header>
  <p class="rep-title">${esc(inc.title)}</p>
  <p class="rep-dig">${esc(inc.digText)} · ${esc(inc.priority)}</p>
  <dl class="rep-grid">
    <div><dt>Dig spot (GPS)</dt><dd><a href="${maps}">${inc.lat.toFixed(5)}, ${inc.lng.toFixed(5)}</a></dd></div>
    <div><dt>Accuracy</dt><dd>within about ${inc.accuracyM} m${inc.offByM !== null ? ` (off by ${inc.offByM < 1 ? "under 1" : inc.offByM} m)` : ""}</dd></div>
    <div><dt>Water lost</dt><dd>${num(inc.lossLph)} litres an hour</dd></div>
    <div><dt>Alert after</dt><dd>${inc.alertMinutes} min (leak began ${esc(inc.startedAt)})</dd></div>
    <div><dt>Pipe</dt><dd>${esc(inc.pipeText)}</dd></div>
    <div><dt>Saved by fixing</dt><dd>${esc(savings)}</dd></div>
    <div><dt>Checks that agree</dt><dd>${inc.signals.filter((s) => s.active).length} of ${inc.signals.length}</dd></div>
    <div><dt>Resident reports</dt><dd>${reports ? `${reports} on the map` : "none"}</dd></div>
  </dl>

  <h2>Map</h2>
  <div class="rep-map">${mapSvg.outerHTML}</div>

  <h2>How it was found</h2>
  <div class="rep-stages">
    ${stages.map((s) => `<div class="rep-stage"><strong>${stageNames[s.n]}</strong><ul>${s.items.map((x) => `<li class="${x.active ? "on" : "off"}"><span>${esc(x.label)}</span><span>${esc(x.detail)}</span></li>`).join("")}</ul></div>`).join("")}
  </div>
  <p class="rep-formula" style="margin-top:8px">Kit nodes ${esc(inc.anchorNodeId)} and ${esc(inc.partnerNodeId)}, ${inc.spanM} m apart, ${esc(inc.material)} (sound ${inc.speed} m/s). Δt = ${inc.deltaMs.toFixed(2)} ms, match ${Math.round(inc.corrPeak * 100)}%.<br />${esc(inc.formula)}</p>

  <div class="rep-two">
    <div>
      <h2>Crew steps</h2>
      <ol class="rep-steps">
        <li>Close the valves at ${esc(a)} and ${esc(b)}; tell residents on ${esc(inc.street)} about the shutdown.</li>
        <li>Mark the dig spot at the GPS point above; dig one pit about 2 m long.</li>
        <li>Repair or replace the damaged section; photograph it before and after.</li>
        <li>Flush the pipe, then test chlorine and turbidity before reopening the valves.</li>
        <li>Mark the job done on the crew phone so the loggers confirm pressure is back.</li>
      </ol>
    </div>
    <div>
      <h2>Safety</h2>
      <p class="rep-warn">${inc.lowPressure ? "⚠ Pressure fell below the safe level near this leak. Dirty groundwater may have been pulled in: flush and test before restoring supply." : "Pressure stayed above the safe level. Flush briefly after the repair as usual."}</p>
    </div>
  </div>

  <h2>Sign-off</h2>
  <div class="rep-sign"><div>Repaired by</div><div>Date and time</div><div>Ward engineer</div></div>

  <p class="rep-foot">LeakLens prototype for FutureX 2026, Chennai Institute of Technology. The streets are real; the pipes, sensors and readings are simulated. Simulated clock: leak located at ${esc(inc.detectedAt)}. Savings use ₹15–50 per kL (estimate).</p>
</body></html>`;
  }

  btn.addEventListener("click", () => {
    const inc = Zone.incident();
    if (!inc) return;
    const old = document.getElementById("incident-print-frame");
    if (old) old.remove();
    const frame = document.createElement("iframe");
    frame.id = "incident-print-frame";
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.append(frame);
    frame.addEventListener("load", () => {
      const w = frame.contentWindow;
      // Let the stylesheet apply before printing.
      setTimeout(() => {
        w.focus();
        w.print();
      }, 300);
    }, { once: true });
    frame.srcdoc = reportHtml(inc);
  });

  window.LeakLensIncident = { html: () => { const inc = Zone.incident(); return inc ? reportHtml(inc) : null; } };
  refresh();
})();
