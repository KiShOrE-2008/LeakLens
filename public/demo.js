// LeakLens: guided demo. A Next/Back walkthrough of the judge script that sets up each
// step itself, so the presenter only has to talk. The street-zone clock is frozen meanwhile.
(() => {
  "use strict";

  const Main = window.LeakLensMain;
  const Zone = window.LeakLensZone;
  if (!Main || !Zone) return;

  const Ops = window.LeakLensOps;
  const BURST_AT_M = 12650; // a burst in section L9–L10, the same every run
  const KM = (Main.lengthM / 1000).toFixed(1);
  const FULL = 6 * 60 + 30; // 06:30, main full
  const FILLING = 4 * 60 + 45; // 04:45, main still filling

  const STEPS = [
    {
      view: "main",
      run: () => Main.setTime(FULL),
      caption: `Two flow meters and pressure loggers every 1.5 km watch the whole ${KM} km main from Chembarambakkam to T. Nagar, drawn on real roads. Coloured dots are the city's street zones.`
    },
    {
      view: "main",
      run: () => { Main.setTime(FULL); Main.burst(BURST_AT_M); },
      caption: "A burst. Water goes missing between the meters (Stage 1), and the two loggers either side see the pressure drop at slightly different times (Stage 2)."
    },
    {
      view: "main",
      run: () => { Main.setTime(FULL); Main.burst(BURST_AT_M); Main.sendKit(); },
      caption: "The portable kit goes only to the flagged stretch, not the whole 1.5 km, and finds the spot to within about a metre (Stage 3)."
    },
    {
      view: "main",
      run: () => { Main.setTime(FILLING); Main.burst(BURST_AT_M); },
      caption: "While the main is filling, surges look like bursts, so the loggers wait until pressure is steady. No false alarm."
    },
    {
      view: "zone",
      run: () => Zone.reset(),
      caption: "The same three stages on real T. Nagar streets: Branch B is missing water, and pressure is lowest at N2 and N5."
    },
    {
      view: "zone",
      run: () => { Zone.reset(); Zone.deployKit(); },
      caption: "The kit is clamped along North Usman Rd and finds the leak to within about a metre, with the water and money saved by fixing it."
    },
    {
      view: "zone",
      in3d: true,
      run: () => { Zone.reset(); Zone.deployKit(); },
      caption: "The same leak underground. Its sound runs both ways along the pipe and reaches the nearer kit node first. That tiny gap in time gives the dig spot, 80 m from N2."
    },
    {
      view: "crew",
      run: () => { Zone.reset(); Zone.deployKit(); Ops.clearOrders(); Zone.createOrder(); },
      caption: "One click makes a work order. It reaches the crew's phone with a Google Maps link, valves to close, a safety check and a photo of the repair."
    }
  ];

  const bar = document.getElementById("demo-bar");
  const stepText = document.getElementById("demo-step");
  const caption = document.getElementById("demo-caption");
  const backBtn = document.getElementById("demo-back");
  const nextBtn = document.getElementById("demo-next");
  const exitBtn = document.getElementById("demo-exit");
  const startBtn = document.getElementById("demo-btn");

  let index = -1;
  let wasRunning = true;
  // Control-room mode plays the steps on their own, looping.
  let autoMs = 0;
  let autoTimer = null;
  function scheduleAuto() {
    clearTimeout(autoTimer);
    if (!autoMs || index < 0) return;
    autoTimer = setTimeout(() => show(index < STEPS.length - 1 ? index + 1 : 0), autoMs);
  }

  // The 3D step. The 3D code loads on first use, so its button is pressed until the view is
  // open. If the device cannot show 3D, the button is disabled and the step stays on the 2D map.
  const btn2d = document.getElementById("map-2d-btn");
  const btn3d = document.getElementById("map-3d-btn");
  let timer3d = null;
  function show3d(on) {
    clearTimeout(timer3d);
    const View = window.LeakLens3D;
    if (!View || !btn3d) return;
    if (!on) {
      if (!View.isOpen()) return;
      View.play(null);
      btn2d.click();
      return;
    }
    if (btn3d.disabled) return;
    if (!View.isOpen()) btn3d.click();
    if (!View.isOpen()) { timer3d = setTimeout(() => show3d(true), 150); return; }
    View.play({ pipe: "N2-N5", up: 15, turn: 66, distance: 235, y: -10, sound: Zone.incident(), digAtSec: 5 });
  }

  function show(i) {
    index = i;
    const step = STEPS[i];
    if (!step.in3d) show3d(false);
    Main.setView(step.view);
    step.run();
    if (step.in3d) show3d(true);
    // Keep the zone frozen even though reset() re-renders it.
    Zone.setRunning(false);
    stepText.textContent = `Step ${i + 1} of ${STEPS.length}`;
    caption.textContent = step.caption;
    backBtn.disabled = i === 0;
    nextBtn.textContent = i === STEPS.length - 1 ? (autoMs ? "Next ▸" : "Finish") : "Next ▸";
    window.scrollTo({ top: 0 });
    bar.style.setProperty("--auto-ms", `${autoMs}ms`);
    bar.classList.toggle("is-auto", Boolean(autoMs));
    bar.classList.remove("is-ticking");
    if (autoMs) requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add("is-ticking")));
    scheduleAuto();
  }

  function start() {
    wasRunning = Zone.isRunning();
    document.body.dataset.demo = "on";
    bar.hidden = false;
    startBtn.setAttribute("aria-pressed", "true");
    show(0);
    nextBtn.focus();
  }

  function exit() {
    clearTimeout(autoTimer);
    show3d(false);
    autoMs = 0;
    bar.classList.remove("is-auto", "is-ticking");
    delete document.body.dataset.demo;
    bar.hidden = true;
    startBtn.setAttribute("aria-pressed", "false");
    Zone.setRunning(wasRunning);
    index = -1;
    startBtn.focus();
    document.dispatchEvent(new CustomEvent("leaklens:demo-exit"));
  }

  startBtn.addEventListener("click", () => (index < 0 ? start() : exit()));
  backBtn.addEventListener("click", () => index > 0 && show(index - 1));
  nextBtn.addEventListener("click", () => (index < STEPS.length - 1 ? show(index + 1) : autoMs ? show(0) : exit()));
  exitBtn.addEventListener("click", exit);

  // Arrow keys step through the demo, unless a tab list or a form field has focus.
  document.addEventListener("keydown", (e) => {
    if (index < 0) return;
    if (e.key === "Escape") return exit();
    const t = e.target;
    if (t.closest && t.closest('[role="tablist"], input, select, textarea')) return;
    if (e.key === "ArrowRight" && index < STEPS.length - 1) show(index + 1);
    if (e.key === "ArrowLeft" && index > 0) show(index - 1);
  });

  window.LeakLensDemo = {
    // ms > 0: advance on its own every ms milliseconds and loop.
    start(ms = 0) {
      autoMs = ms;
      if (index < 0) start();
      else show(index);
    },
    exit: () => index >= 0 && exit(),
    isOn: () => index >= 0
  };
})();
