// LeakLens: on the City start panel, the water the T. Nagar leak has lost since the page was
// opened. It uses the zone's own simulated loss, in real seconds, and stops when it is repaired.
(() => {
  "use strict";

  const Zone = window.LeakLensZone;
  const box = document.getElementById("lost");
  if (!Zone || !box) return;

  const POT_LITRES = 15; // a kudam, the usual water pot
  const HOME_LITRES_A_DAY = 450; // as in the Impact calculator
  const STEP_MS = 200;

  const level = document.getElementById("lost-level");
  const litresText = document.getElementById("lost-litres");
  const potsText = document.getElementById("lost-pots");
  const text = document.getElementById("lost-text");

  let litres = 0;
  let last = performance.now();

  const set = (el, value) => { if (el.textContent !== value) el.textContent = value; };

  function tick() {
    const now = performance.now();
    const { lostLps } = Zone.summary();
    litres += (lostLps * (now - last)) / 1000;
    last = now;
    if (document.body.dataset.view !== "main") return;

    const pots = Math.floor(litres / POT_LITRES);
    level.style.transform = `scaleY(${((litres % POT_LITRES) / POT_LITRES).toFixed(3)})`;
    set(litresText, `${Math.floor(litres).toLocaleString("en-IN")} litres`);
    set(potsText, pots ? `lost: ${pots.toLocaleString("en-IN")} full pot${pots === 1 ? "" : "s"} of ${POT_LITRES} litres` : "lost");
    if (lostLps > 0) {
      const minutes = Math.max(1, Math.round(HOME_LITRES_A_DAY / lostLps / 60));
      set(text, `From T. Nagar since you opened this page (simulated). It loses a home's water for a whole day every ${minutes === 1 ? "minute" : `${minutes} minutes`}.`);
    } else {
      set(text, "From T. Nagar since you opened this page (simulated). It is fixed now, so the count has stopped.");
    }
    box.hidden = false;
  }

  tick();
  setInterval(tick, STEP_MS);
})();
