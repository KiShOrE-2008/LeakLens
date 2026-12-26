// LeakLens: the 3D story. Six scenes with Next and Back that show how a hidden leak is found
// and repaired. Each scene sets a real state of the simulation, so the panel on the right and
// every number here come from the same readings as the 2D map. zone-3d.js does the drawing.
(() => {
  "use strict";

  const Zone = window.LeakLensZone;
  const View = window.LeakLens3D;
  const startBtn = document.getElementById("story-btn");
  const card = document.getElementById("story-card");
  if (!Zone || !View || !startBtn || !card) return;

  const stepText = document.getElementById("story-step");
  const title = document.getElementById("story-title");
  const caption = document.getElementById("story-caption");
  const sums = document.getElementById("story-sums");
  const backBtn = document.getElementById("story-back");
  const nextBtn = document.getElementById("story-next");
  const exitBtn = document.getElementById("story-exit");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const PIPE = "N2-N5";
  const DIG_AT_SEC = 9.5; // when the sums are done and the dig marker appears

  // The kit's own readings, turned into the sum written out line by line.
  // Each line is worked out from the numbers shown in the line before, so it can be checked by hand.
  function workings(found) {
    const one = (n) => Math.round(n * 10) / 10;
    const gap = one(found.spanM);
    const laterMs = one(found.deltaMs);
    const lead = one((found.speed * laterMs) / 1000);
    const rest = one(gap - lead);
    const [near, far] = [found.anchorNodeId, found.partnerNodeId];
    return [
      { at: 0.4, text: `${near} and ${far} are ${gap} m apart.` },
      { at: 3.8, text: `${far} hears the leak ${laterMs} ms after ${near}. At ${found.speed} m/s, sound goes ${lead} m in that time.` },
      { at: 5.8, text: `${gap} − ${lead} = ${rest} m` },
      { at: 7.4, text: `${rest} ÷ 2 ≈ ${one(rest / 2)} m from ${near}` },
      { at: DIG_AT_SEC, text: `${found.digText}.`, isAnswer: true }
    ];
  }

  // stage: the simulation state. look: where the camera goes (see play() in zone-3d.js).
  const SCENES = [
    {
      title: "A normal night",
      stage: "normal",
      look: () => ({ whole: true }),
      text: () => "Water comes in from the west and runs in pipes under the streets. Three flow meters (M, A, B) and nine pressure loggers (N1 to N9) watch it all the time."
    },
    {
      title: "A leak starts",
      stage: "leak",
      look: () => ({ pipe: PIPE, share: 0.5, up: 19, turn: 62, distance: 330, y: -22, leakGrows: true, dryRoad: true }),
      text: () => "A pipe cracks under North Usman Rd. The water soaks down into the soil, so the road still looks dry and nobody reports it."
    },
    {
      title: "Stage 1: Is water missing?",
      stage: "leak",
      look: () => ({ meters: true, up: 34, turn: -18, distance: 520, y: -40, pulse: ["master", "B"] }),
      text: () => {
        const b = Zone.mapState().meters.find((m) => m.key === "B");
        return `The meters compare water coming in with water used by homes. Branch A matches. Branch B is missing ${b.missing.toFixed(1)} L/s, so the leak is on Branch B.`;
      }
    },
    {
      title: "Stage 2: Which section?",
      stage: "flagged",
      tab: "tab-sensors",
      look: () => ({ pipe: PIPE, share: 0.5, up: 36, turn: 28, distance: 620, y: -30, pulse: ["N2", "N5"] }),
      text: () => "A leak pulls the pressure down around it. It fell most at N2 and N5, so the leak is on the pipe between them, under North Usman Rd."
    },
    {
      title: "Stage 3: Exactly where?",
      stage: "located",
      tab: "tab-sound",
      look: () => ({ pipe: PIPE, up: 15, turn: 66, distance: 235, y: -10, sound: Zone.incident(), digAtSec: DIG_AT_SEC }),
      text: () => {
        const found = Zone.incident();
        return `The kit is clamped along that section only. The leak makes a sound that runs both ways along the pipe. It reaches ${found.anchorNodeId} first, because ${found.anchorNodeId} is closer.`;
      },
      sums: () => workings(Zone.incident())
    },
    {
      title: "Repair with one small pit",
      stage: "normal",
      look: (found) => ({ pipe: PIPE, share: found.share, up: 17, turn: 66, distance: 270, y: -18, pit: true }),
      text: (found) => `The crew digs only at the marked spot, clamps the pipe and fills the pit. The readings go back to normal, and about ${Math.round((found.lossLph * 24) / 1000)},000 litres a day are saved.`
    }
  ];

  let index = -1;
  let wasRunning = true;
  let lines = [];

  function fillSums(list) {
    sums.replaceChildren(...list.map((line) => {
      const li = document.createElement("li");
      li.textContent = line.text;
      if (line.isAnswer) li.className = "is-answer";
      return li;
    }));
    sums.hidden = !list.length;
    lines = list;
    showSums(calm ? Infinity : 0);
  }
  // Lines keep their space while hidden, so the card does not jump.
  function showSums(sec) {
    lines.forEach((line, i) => sums.children[i].classList.toggle("is-shown", sec >= line.at));
  }

  function show(i) {
    index = i;
    const scene = SCENES[i];
    // The last scene needs to know where the kit said to dig, whichever way it was reached.
    let found = null;
    if (i === SCENES.length - 1) {
      Zone.setStage("located");
      found = { share: Zone.mapState().leaks[0].foundShare, lossLph: Zone.incident().lossLph };
    }
    Zone.setStage(scene.stage, scene.tab);
    Zone.setRunning(false); // the readings hold still while someone is talking
    stepText.textContent = `${i + 1} of ${SCENES.length}`;
    title.textContent = scene.title;
    caption.textContent = scene.text(found);
    fillSums(scene.sums ? scene.sums() : []);
    backBtn.disabled = i === 0;
    nextBtn.textContent = i === SCENES.length - 1 ? "Finish" : "Next ▸";
    View.play({ ...scene.look(found), onTime: showSums });
  }

  function start() {
    if (index >= 0 || !View.isOpen()) return;
    wasRunning = Zone.isRunning();
    document.body.dataset.story = "on";
    card.hidden = false;
    show(0);
    nextBtn.focus({ preventScroll: true });
  }

  // Leaves the zone as it opens: the N2–N5 leak flagged, ready for the kit.
  function exit() {
    if (index < 0) return;
    index = -1;
    delete document.body.dataset.story;
    card.hidden = true;
    View.play(null);
    Zone.setStage("flagged");
    Zone.setRunning(wasRunning);
    if (View.isOpen()) startBtn.focus({ preventScroll: true });
  }

  startBtn.addEventListener("click", start);
  backBtn.addEventListener("click", () => index > 0 && show(index - 1));
  nextBtn.addEventListener("click", () => (index < SCENES.length - 1 ? show(index + 1) : exit()));
  exitBtn.addEventListener("click", exit);
  document.addEventListener("leaklens:3d-closed", exit);

  document.addEventListener("keydown", (e) => {
    if (index < 0) return;
    if (e.key === "Escape") return exit();
    if (e.target.closest && e.target.closest('[role="tablist"], input, select, textarea')) return;
    if (e.key === "ArrowRight" && index < SCENES.length - 1) show(index + 1);
    if (e.key === "ArrowLeft" && index > 0) show(index - 1);
  });
})();
