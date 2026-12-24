// LeakLens: control-room mode for a big screen at the stall. Dark, full screen, and the
// guided demo plays on its own in a loop. Esc, the Exit button or leaving full screen ends it.
(() => {
  "use strict";

  const btn = document.getElementById("control-room-btn");
  const Demo = window.LeakLensDemo;
  if (!btn || !Demo) return;

  const STEP_MS = 12000;
  const root = document.documentElement;
  let on = false;

  function enter() {
    if (on) return;
    on = true;
    root.classList.add("control-room");
    btn.setAttribute("aria-pressed", "true");
    btn.textContent = "Exit control room";
    if (root.requestFullscreen && !document.fullscreenElement) root.requestFullscreen().catch(() => {});
    Demo.start(STEP_MS);
  }

  function leave() {
    if (!on) return;
    on = false;
    root.classList.remove("control-room");
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = "Control room";
    Demo.exit();
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    window.dispatchEvent(new Event("resize"));
  }

  btn.addEventListener("click", () => (on ? leave() : enter()));
  document.addEventListener("leaklens:demo-exit", leave);
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) leave();
    window.dispatchEvent(new Event("resize"));
  });
})();
