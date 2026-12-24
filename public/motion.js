// Motion layer: entrance, view switches, sliding tab ink, change highlights,
// stage pops and smooth <details>. Pure enhancement; nothing depends on it.
(function () {
  "use strict";

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => reduce.matches;
  const body = document.body;

  // Restart a CSS animation class on an element.
  function replay(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }
  document.addEventListener("animationend", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    for (const cls of ["ll-flash", "ll-pop", "ll-view-in", "ll-swap"]) {
      if (t.classList.contains(cls) && e.animationName.startsWith(cls.replace("ll-", "ll-k-"))) t.classList.remove(cls);
    }
  });

  // 1. Page entrance: header, then each block of the visible view, staggered.
  function staggerTargets(root) {
    return root.querySelectorAll(
      ":scope > .main-grid > :not(.side), :scope > .main-grid > .side > *, :scope > :not(.side):not(.main-grid), :scope > .side > *"
    );
  }
  function enter(root) {
    if (calm() || !root) return;
    staggerTargets(root).forEach((el, i) => {
      el.style.setProperty("--ll-i", String(i));
      replay(el, "ll-view-in");
    });
  }
  function currentView() {
    return document.getElementById(`view-${body.dataset.view}`);
  }
  if (!calm()) {
    document.querySelector(".top")?.classList.add("ll-view-in");
    enter(currentView());
  }

  // 2. View switch: replay the entrance on the view that appears.
  new MutationObserver(() => {
    enter(currentView());
    requestAnimationFrame(updateAllInk);
  }).observe(body, { attributes: true, attributeFilter: ["data-view"] });

  // 3. Sliding underline under the selected tab.
  const tablists = [...document.querySelectorAll('.tabs[role="tablist"]')];
  // The underline is the tablist's ::after (app.js loops over the tablist's
  // children, so no extra element goes inside it).
  function updateInk(list, instant) {
    const sel = list.querySelector('[role="tab"][aria-selected="true"]');
    if (!sel || list.offsetWidth === 0) return;
    if (instant) list.classList.add("ink-instant");
    list.style.setProperty("--ink-w", `${sel.offsetWidth}px`);
    list.style.setProperty("--ink-x", `${sel.offsetLeft}px`);
    if (instant) {
      void list.offsetWidth;
      list.classList.remove("ink-instant");
    }
  }
  function updateAllInk() {
    tablists.forEach((l) => updateInk(l, true));
  }
  tablists.forEach((list) => {
    list.classList.add("has-ink");
    new MutationObserver(() => updateInk(list, false)).observe(list, {
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-selected"]
    });
  });
  window.addEventListener("resize", updateAllInk);
  if (document.fonts) document.fonts.ready.then(updateAllInk);
  window.addEventListener("load", updateAllInk);
  updateAllInk();

  // 4. Highlight result text when its value really changes.
  const WATCH = [
    "#alert-title", "#metric-location", "#alert-hint",
    "#trunk-where", "#trunk-headline", "#trunk-hint",
    "#header-alert-text", "#confidence-pct",
    "#metric-loss", "#zone-saved", "#zone-found", "#metric-gps", "#metric-accuracy",
    "#trunk-gap", "#trunk-saved", "#trunk-found", "#trunk-real",
    "#demo-caption"
  ];
  const last = new WeakMap();
  const lastFlash = new WeakMap();
  WATCH.forEach((sel) => {
    const el = document.querySelector(sel);
    if (!el) return;
    last.set(el, el.textContent);
    new MutationObserver(() => {
      const text = el.textContent;
      if (text === last.get(el)) return;
      const had = last.get(el);
      last.set(el, text);
      if (calm() || !had || el.offsetParent === null) return;
      const now = performance.now();
      if (now - (lastFlash.get(el) || 0) < 1500) return; // values that tick every second stay calm
      lastFlash.set(el, now);
      replay(el, el.matches("h2, #demo-caption") ? "ll-swap" : "ll-flash");
    }).observe(el, { childList: true, characterData: true, subtree: true });
  });

  // 5. Stage tracker: pop the circle when a stage becomes done or active.
  ["#stage-tracker", "#trunk-stages"].forEach((sel) => {
    const list = document.querySelector(sel);
    if (!list) return;
    let prev = [];
    const read = () => [...list.children].map((li) => (li.className.match(/is-(\w+)/) || [])[1] || "");
    const check = () => {
      const now = read();
      if (!calm()) {
        now.forEach((s, i) => {
          if (prev[i] !== undefined && s !== prev[i] && (s === "done" || s === "active" || s === "stop")) {
            const mark = list.children[i]?.querySelector(".stage-mark");
            if (mark) replay(mark, "ll-pop");
          }
        });
      }
      prev = now;
    };
    prev = read();
    new MutationObserver(check).observe(list, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  });

  // 6. Smooth open/close for the "How we know" panels.
  document.querySelectorAll("details.how").forEach((d) => {
    const summary = d.querySelector("summary");
    if (!summary) return;
    let anim = null;
    summary.addEventListener("click", (e) => {
      if (calm() || !d.animate) return;
      e.preventDefault();
      if (anim) anim.cancel();
      const start = d.offsetHeight;
      const closing = d.open;
      if (!closing) d.open = true;
      const end = closing ? summary.offsetHeight : d.scrollHeight;
      d.style.overflow = "hidden";
      const mine = d.animate({ height: [`${start}px`, `${end}px`] }, { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" });
      anim = mine;
      mine.onfinish = () => {
        if (anim !== mine) return;
        if (closing) d.open = false;
        d.style.overflow = "";
        anim = null;
        window.dispatchEvent(new Event("resize"));
      };
    });
  });
})();
