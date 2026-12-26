// LeakLens: 3D underground view of T. Nagar, behind the 2D/3D switch on the street map.
// Streets, buildings and the big Metrowater main come from public map data. Building heights,
// pipe depths, the street pipes and the house connections are assumed. The leak, loggers, meters and kit come from
// app.js (LeakLensZone.mapState), so 2D and 3D always agree. Three.js loads only when 3D is
// first opened, and anything that goes wrong puts the 2D map back.
(() => {
  "use strict";

  const MAP = window.LEAKLENS_MAP;
  const MAINS = window.LEAKLENS_MAINS || [];
  const Zone = window.LeakLensZone;
  const stage = document.getElementById("map-stage");
  const btn2d = document.getElementById("map-2d-btn");
  const btn3d = document.getElementById("map-3d-btn");
  const layer = document.getElementById("zone-3d");
  const status = document.getElementById("zone-3d-status");
  const showBuildings = document.getElementById("zone-3d-buildings");
  if (!MAP || !Zone || !stage || !btn3d || !layer) return;

  // The block of ground shown, in map-data.js pixels.
  const BOX = { x0: 470, y0: 40, x1: 1490, y1: 1000 };
  const M_PER_PX = (156543.034 * Math.cos((MAP.origin.lat * Math.PI) / 180)) / Math.pow(2, MAP.zoom);
  const WIDTH = (BOX.x1 - BOX.x0) * M_PER_PX;
  const DEPTH = (BOX.y1 - BOX.y0) * M_PER_PX;
  // Drawn far deeper than real pipes (about 1 to 2 m) so they can be seen apart.
  const PIPE_Y = -48;
  const MAIN_Y = -88;
  const FLOOR_Y = -135;

  const COLORS = {
    main: 0x6a3fa0, joint: 0x14252e, building: 0xc3cdd1, kit: 0xf2a900, leak: 0xc4301c, wet: 0x1c6f9f,
    // Same meanings as the 2D map: normal, pressure low, and an end of the suspect section.
    normal: 0x0b6fa4, low: 0xd08a1d, suspect: 0xc4301c,
    meter: 0x24713f, missing: 0xd08a1d, theft: 0xc4301c
  };
  // How far wet soil spreads around a leak, in drawn metres.
  const PLUME = { low: 26, medium: 36, high: 48 };
  const FLY_SEC = 1.4; // camera move between story scenes
  // Sound in the story, slowed down so it can be watched: pipe metres a second.
  const SHOWN_SOUND_SPEED = 15;

  let view = null; // the built scene, once loaded
  let loading = false;
  let is3d = false;

  /* ---- Map data to metres ---- */

  function worldPx(lat, lng) {
    const scale = 256 * Math.pow(2, MAP.zoom);
    const s = Math.sin((lat * Math.PI) / 180);
    return {
      x: ((lng + 180) / 360) * scale,
      y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale
    };
  }
  const originPx = worldPx(MAP.origin.lat, MAP.origin.lng);

  // Metres east (x) and south (z) of the middle of the block.
  const pxToM = (x, y) => ({ x: (x - BOX.x0) * M_PER_PX - WIDTH / 2, z: (y - BOX.y0) * M_PER_PX - DEPTH / 2 });
  function latLngToM([lat, lng]) {
    const p = worldPx(lat, lng);
    return pxToM(p.x - originPx.x, p.y - originPx.y);
  }

  // Building outlines are "M x y l dx dy dx dy ... z" paths.
  function buildingRings() {
    const rings = [];
    for (const part of MAP.shapes.buildings.split("M").slice(1)) {
      const n = part.match(/-?\d*\.?\d+/g).map(Number);
      let [x, y] = n;
      const ring = [[x, y]];
      for (let i = 2; i + 1 < n.length; i += 2) {
        x += n[i];
        y += n[i + 1];
        ring.push([x, y]);
      }
      const inside = ring.every(([px, py]) => px > BOX.x0 && px < BOX.x1 && py > BOX.y0 && py < BOX.y1);
      if (inside && ring.length > 2) rings.push(ring);
    }
    return rings;
  }

  // Cuts a line to the block, so nothing sticks out of the soil.
  function clipLine(points) {
    const hw = WIDTH / 2;
    const hd = DEPTH / 2;
    const out = [];
    let run = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      let t0 = 0;
      let t1 = 1;
      const d = { x: b.x - a.x, z: b.z - a.z };
      for (const [p, q] of [[-d.x, a.x + hw], [d.x, hw - a.x], [-d.z, a.z + hd], [d.z, hd - a.z]]) {
        if (p === 0) { if (q < 0) t1 = -1; }
        else if (p < 0) t0 = Math.max(t0, q / p);
        else t1 = Math.min(t1, q / p);
      }
      if (t0 >= t1) { if (run.length > 1) out.push(run); run = []; continue; }
      const at = (t) => ({ x: a.x + d.x * t, z: a.z + d.z * t });
      if (!run.length) run.push(at(t0));
      run.push(at(t1));
      if (t1 < 1) { out.push(run); run = []; }
    }
    if (run.length > 1) out.push(run);
    return out;
  }

  /* ---- Pictures painted onto the block ---- */

  function streetPicture(maxSize) {
    // Phones get a smaller picture: the big one takes over 80 MB of graphics memory.
    const isSmall = Math.min(window.screen.width, window.screen.height) < 600;
    const w = Math.min(isSmall ? 2048 : 4096, maxSize);
    const k = w / (BOX.x1 - BOX.x0);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = Math.round((BOX.y1 - BOX.y0) * k);
    const g = canvas.getContext("2d");
    g.fillStyle = "#e4e9e6";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.setTransform(k, 0, 0, k, -BOX.x0 * k, -BOX.y0 * k);
    g.lineJoin = g.lineCap = "round";
    const fill = (name, color) => { g.fillStyle = color; g.fill(new Path2D(MAP.shapes[name])); };
    const line = (name, color, width) => { g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(MAP.shapes[name])); };
    fill("parks", "#b9d9b1");
    fill("water", "#9fcde3");
    line("rail", "#87959b", 3);
    const roads = [["lane", 4], ["small", 7], ["mid", 11], ["main", 14]];
    for (const [name, w2] of roads) line(name, "#9fadb2", w2 + 2.5);
    for (const [name, w2] of roads) line(name, "#ffffff", w2);
    return canvas;
  }

  function soilPicture() {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const g = canvas.getContext("2d");
    let y = 0;
    for (const [height, color] of [[7, "#7d8488"], [22, "#b79f7f"], [45, "#a78b68"], [54, "#8f7657"]]) {
      g.fillStyle = color;
      g.fillRect(0, y, 512, height);
      y += height;
    }
    // Small stones, always in the same places.
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,0.13)" : "rgba(40,25,10,0.13)";
      g.beginPath();
      g.arc(rand() * 512, 10 + rand() * 116, 0.8 + rand() * 1.8, 0, 7);
      g.fill();
    }
    return canvas;
  }

  // One stretch of moving water. It repeats along a pipe and slides to show the flow.
  function flowPicture(base, streak) {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 4;
    const g = canvas.getContext("2d");
    g.fillStyle = base;
    g.fillRect(0, 0, 128, 4);
    const fade = g.createLinearGradient(24, 0, 92, 0);
    fade.addColorStop(0, base);
    fade.addColorStop(0.85, streak);
    fade.addColorStop(1, base);
    g.fillStyle = fade;
    g.fillRect(24, 0, 68, 4);
    return canvas;
  }

  function dropPicture() {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    const g = canvas.getContext("2d");
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(16, 16, 14, 0, 7);
    g.fill();
    return canvas;
  }

  // Which way water runs in each street pipe: away from the point that feeds its branch, by the
  // shortest way round. A simplification; the prototype does not simulate flow in each pipe.
  function flowDirections(network) {
    const forward = {};
    for (const [branch, feed] of Object.entries(network.supply.feeds)) {
      const pipes = network.pipes.filter((p) => p.branch === branch);
      const far = { [feed]: 0 };
      for (let i = 0; i < pipes.length; i++) {
        for (const p of pipes) {
          far[p.b] = Math.min(far[p.b] ?? Infinity, (far[p.a] ?? Infinity) + p.lengthM);
          far[p.a] = Math.min(far[p.a] ?? Infinity, (far[p.b] ?? Infinity) + p.lengthM);
        }
      }
      for (const p of pipes) forward[p.id] = far[p.a] <= far[p.b];
    }
    return forward;
  }

  /* ---- The scene ---- */

  function build(T) {
    const renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    const sharpest = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(sharpest);
    const canvas = renderer.domElement;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", "3D view of T. Nagar with the water pipes under the streets");
    layer.prepend(canvas);

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(38, 1, 5, 6000);
    scene.add(new T.HemisphereLight(0xffffff, 0xb8a890, 2.1));
    const sun = new T.DirectionalLight(0xffffff, 1.7);
    sun.position.set(-500, 900, 350);
    scene.add(sun);

    // Soil: the far walls and the floor only, so the near side is open like a cutaway.
    const soilTexture = new T.CanvasTexture(soilPicture());
    soilTexture.colorSpace = T.SRGBColorSpace;
    const soil = new T.MeshBasicMaterial({ map: soilTexture });
    const wall = (width, x, z, turn) => {
      const mesh = new T.Mesh(new T.PlaneGeometry(width, -FLOOR_Y), soil);
      mesh.position.set(x, FLOOR_Y / 2, z);
      mesh.rotation.y = turn;
      scene.add(mesh);
    };
    wall(WIDTH, 0, -DEPTH / 2, 0);
    wall(WIDTH, 0, DEPTH / 2, Math.PI);
    wall(DEPTH, -WIDTH / 2, 0, Math.PI / 2);
    wall(DEPTH, WIDTH / 2, 0, -Math.PI / 2);
    const floor = new T.Mesh(new T.PlaneGeometry(WIDTH, DEPTH), new T.MeshBasicMaterial({ color: 0xd9ccb8 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    scene.add(floor);

    // Streets: one see-through picture on top.
    const streets = new T.CanvasTexture(streetPicture(renderer.capabilities.maxTextureSize));
    streets.colorSpace = T.SRGBColorSpace;
    streets.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const top = new T.Mesh(
      new T.PlaneGeometry(WIDTH, DEPTH),
      new T.MeshBasicMaterial({ map: streets, transparent: true, opacity: 0.36, depthWrite: false, side: T.DoubleSide })
    );
    top.rotation.x = -Math.PI / 2;
    top.renderOrder = 1;
    scene.add(top);

    // Pipes.
    const joint = new T.MeshLambertMaterial({ color: COLORS.joint });
    const tube = (points, y, radius, material) => {
      const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(p.x, y, p.z)), false, "catmullrom", 0);
      scene.add(new T.Mesh(new T.TubeGeometry(curve, Math.max(8, points.length * 6), radius, 10), material));
    };
    const ball = (p, y, radius, material) => {
      const mesh = new T.Mesh(new T.SphereGeometry(radius, 16, 12), material);
      mesh.position.set(p.x, y, p.z);
      scene.add(mesh);
      return mesh;
    };

    // Street pipes, each with its own sliding picture of moving water.
    const network = Zone.network();
    const forward = flowDirections(network);
    const asTexture = (picture) => {
      const texture = new T.CanvasTexture(picture);
      texture.colorSpace = T.SRGBColorSpace;
      texture.wrapS = T.RepeatWrapping;
      return texture;
    };
    const waterTexture = asTexture(flowPicture("#0078c8", "#8fd4ff"));
    const leakTexture = asTexture(flowPicture("#c4301c", "#ffb9a8"));
    const pipes = {};
    const flows = []; // { textures, way }
    function waterPipe(points, isForward) {
      const textures = [waterTexture, leakTexture].map((base) => {
        const texture = base.clone();
        texture.repeat.set(Math.max(1, Math.round(span(points) / 60)), 1);
        return texture;
      });
      const material = new T.MeshLambertMaterial({ map: textures[0] });
      tube(points, PIPE_Y, 5, material);
      flows.push({ textures, way: isForward ? -1 : 1 });
      return { points, material, textures };
    }

    const nodes = {};
    for (const [id, route] of Object.entries(MAP.routes)) {
      const points = route.map(latLngToM);
      pipes[id] = waterPipe(points, forward[id]);
      const [a, b] = id.split("-");
      nodes[a] = nodes[a] || points[0];
      nodes[b] = nodes[b] || points[points.length - 1];
    }
    // The water comes in from the west and splits between the two branches.
    const { supply } = network;
    const place = (p) => latLngToM([p.lat, p.lng]);
    const junction = place(supply.junction);
    for (const line of clipLine([place(supply.lake), junction])) waterPipe(line, true);
    for (const node of Object.values(supply.feeds)) waterPipe([junction, nodes[node]], true);
    ball(junction, PIPE_Y, 6.5, joint);

    // A shaft joins something on the street to the pipe below it.
    const shaft = (p, radius, material, parent = scene) => {
      const mesh = new T.Mesh(new T.CylinderGeometry(radius, radius, -PIPE_Y, 8), material);
      mesh.position.set(p.x, PIPE_Y / 2, p.z);
      parent.add(mesh);
    };
    // Pressure loggers: the ball on the pipe takes the logger's colour.
    const loggers = {};
    for (const [id, p] of Object.entries(nodes)) {
      const material = new T.MeshLambertMaterial({ color: COLORS.normal });
      const mesh = ball(p, PIPE_Y, 9.5, material);
      shaft(p, 1.1, joint);
      loggers[id] = { p, material, mesh };
    }
    // Flow meters: a collar around the pipe.
    const meters = {};
    const addMeter = (key, from, to) => {
      const p = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
      const material = new T.MeshLambertMaterial({ color: COLORS.meter });
      const collar = new T.Mesh(new T.CylinderGeometry(9.5, 9.5, 10, 20), material);
      collar.position.set(p.x, PIPE_Y, p.z);
      collar.rotation.set(Math.PI / 2, Math.atan2(to.x - from.x, to.z - from.z), 0, "YXZ");
      scene.add(collar);
      meters[key] = { p, material, mesh: collar };
    };
    const master = place(supply.master);
    addMeter("master", { x: master.x - 1, z: master.z }, { x: master.x + 1, z: master.z });
    for (const [branch, node] of Object.entries(supply.feeds)) addMeter(branch, junction, nodes[node]);

    const mainMaterial = new T.MeshLambertMaterial({ color: COLORS.main });
    const mainLines = MAINS.flatMap((line) => clipLine(line.map(latLngToM)));
    for (const points of mainLines) {
      tube(points, MAIN_Y, 9, mainMaterial);
      ball(points[0], MAIN_Y, 9, mainMaterial);
      ball(points[points.length - 1], MAIN_Y, 9, mainMaterial);
    }

    // Water also moves in the house connections, which hide and show with the buildings.
    const houseTexture = asTexture(flowPicture("#1899c4", "#d8f6ff"));
    const homes = houses();
    const buildings = buildBuildings(T, homes);
    buildings.add(buildHousePipes(T, homes, Object.values(pipes).map((p) => p.points), houseTexture));
    scene.add(buildings);

    /* Labels are HTML, so they stay sharp. Earlier ones win when two would overlap. */
    const labels = [];
    const addLabel = (text, cls, p, y, first = false) => {
      const el = document.createElement("span");
      el.className = `label-3d ${cls}`;
      el.textContent = text;
      layer.append(el);
      const label = { el, at: new T.Vector3(p.x, y, p.z), w: 0, h: 0 };
      if (first) labels.unshift(label);
      else labels.push(label);
      return label;
    };
    const setLabel = (label, text, cls) => {
      if (label.el.textContent === text && label.cls === cls) return;
      label.cls = cls;
      label.el.textContent = text;
      label.el.className = `label-3d ${cls}`;
      label.w = 0;
    };
    for (const [id, logger] of Object.entries(loggers)) logger.label = addLabel(id, "is-node", logger.p, 16);
    for (const meter of Object.values(meters)) meter.label = addLabel("", "is-meter", meter.p, 10);
    if (mainLines.length) {
      const longest = mainLines.reduce((a, b) => (span(b) > span(a) ? b : a));
      addLabel("Metrowater main (public map data)", "is-main", along(longest, 0.5), MAIN_Y);
    }
    const named = new Set();
    for (const [name, , x, y, , room, hasPipe] of MAP.roadLabels) {
      if (named.has(name) || !hasPipe || room < 90) continue;
      const p = pxToM(x, y);
      if (Math.abs(p.x) > WIDTH / 2 - 40 || Math.abs(p.z) > DEPTH / 2 - 40) continue;
      named.add(name);
      addLabel(name, "is-street", p, 2);
    }

    const controls = new T.OrbitControls(camera, canvas);
    controls.enableDamping = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    controls.dampingFactor = 0.12;
    controls.minDistance = 180;
    controls.maxDistance = 2600;
    controls.maxPolarAngle = Math.PI / 2 - 0.05; // never below the floor
    controls.zoomToCursor = true;

    let moved = false; // has someone turned or zoomed it since the last Reset?
    let width = 0;
    let height = 0;
    let frame = 0;
    const spot = new T.Vector3();
    let covers = []; // places under the toolbar, legend and buttons, where a label would be hidden

    function findCovers() {
      const from = layer.getBoundingClientRect();
      const k = width / from.width;
      covers = [...stage.querySelectorAll(".map-tools, .legend-3d, .zoom, .map-credit, .story-card")].map((el) => {
        const b = el.getBoundingClientRect();
        return { l: (b.left - from.left) * k, r: (b.right - from.left) * k, t: (b.top - from.top) * k, b: (b.bottom - from.top) * k };
      });
    }

    // The leak and the ends of the suspect section matter most, so they get their place first.
    const rank = (l) => (/is-(found|real|hearing|fixed|dry)/.test(l.el.className) ? 0 : /is-suspect/.test(l.el.className) ? 1 : 2);

    function placeLabels() {
      const used = [...covers];
      for (const l of [...labels].sort((a, b) => rank(a) - rank(b))) {
        spot.copy(l.at).project(camera);
        if (l.hide) { l.el.style.visibility = "hidden"; continue; }
        if (!l.w) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
        const middleX = ((spot.x + 1) / 2) * width;
        const middleY = ((1 - spot.y) / 2) * height;
        const aside = l.w / 2 + 56;
        const half = l.w / 2 - 8;
        // An important label moves a little when its own place is taken; the others just hide.
        const places = l.beside ? [[-aside, 0], [aside, 0]]
          : rank(l) ? [[0, 0]]
          : [[0, 0], [half, 0], [-half, 0], [0, 26], [half, 26], [-half, 26], [half, 52], [-half, 52]];
        let placed = false;
        for (const [dx, dy] of places) {
          const x = middleX + dx;
          const y = middleY + dy;
          const box = { l: x - l.w / 2 - 3, r: x + l.w / 2 + 3, t: y - l.h / 2 - 2, b: y + l.h / 2 + 2 };
          placed = spot.z < 1 && box.l > 0 && box.r < width && box.t > 0 && box.b < height &&
            used.every((u) => box.r < u.l || box.l > u.r || box.b < u.t || box.t > u.b);
          if (!placed) continue;
          used.push(box);
          l.el.style.transform = `translate(${(x - l.w / 2).toFixed(1)}px, ${(y - l.h / 2).toFixed(1)}px)`;
          break;
        }
        l.el.style.visibility = placed ? "visible" : "hidden";
      }
    }

    /* The leak and the kit are rebuilt when they change. The rest only changes colour. */
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dropTexture = new T.CanvasTexture(dropPicture());
    const wetMaterial = new T.MeshBasicMaterial({ color: COLORS.wet, transparent: true, opacity: 0.3, depthWrite: false });
    const dropMaterial = new T.PointsMaterial({ color: 0x0f5f95, map: dropTexture, size: 7, transparent: true, opacity: 0.95, depthWrite: false });
    const leakMaterial = new T.MeshLambertMaterial({ color: COLORS.leak });
    const kitMaterial = new T.MeshLambertMaterial({ color: COLORS.kit });
    const ballShape = new T.SphereGeometry(1, 24, 16);
    let live = new T.Group();
    let liveLabels = [];
    let plumes = [];
    let shown = "";
    let flowing = false;
    let speed = 0;
    let time = 0;
    let act = null; // the story scene being played, if any
    let kit = []; // { p, box, label } for K1, K2 …
    scene.add(live);

    // Water soaking into the soil. It spreads mostly down and never reaches the street,
    // which is why nobody walking above sees this leak.
    const scatter = (n) => Math.abs(Math.sin(n) * 43758.5453) % 1; // looks random, always the same
    function addPlume(p, size) {
      const group = new T.Group();
      group.position.set(p.x, PIPE_Y, p.z);
      const wet = [1, 0.72, 0.45].map((k) => {
        const mesh = new T.Mesh(ballShape, wetMaterial);
        mesh.userData.size = size * k;
        mesh.position.y = -size * 0.28;
        group.add(mesh);
        return mesh;
      });
      const drops = Array.from({ length: 70 }, (_, i) => {
        const turn = i * 2.4;
        const down = -0.95 + 1.35 * scatter(i * 78.233);
        const flat = Math.sqrt(Math.max(0, 1 - down * down));
        return { x: Math.cos(turn) * flat, y: down, z: Math.sin(turn) * flat, start: scatter(i * 12.9898) };
      });
      const shape = new T.BufferGeometry();
      shape.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(drops.length * 3), 3));
      const points = new T.Points(shape, dropMaterial);
      points.frustumCulled = false;
      group.add(points);
      live.add(group);
      plumes.push({ size, wet, drops, shape });
    }

    function clearLive() {
      scene.remove(live);
      live.traverse((o) => { if (o.geometry && o.geometry !== ballShape) o.geometry.dispose(); });
      live = new T.Group();
      scene.add(live);
      plumes = [];
      for (const label of liveLabels) {
        label.el.remove();
        labels.splice(labels.indexOf(label), 1);
      }
      liveLabels = [];
      kit = [];
    }

    function buildLive(now) {
      clearLive();
      if (now.kit) {
        now.kit.shares.forEach((share, i) => {
          const p = along(pipes[now.kit.pipeId].points, share);
          const box = new T.Mesh(new T.BoxGeometry(9, 9, 9), kitMaterial);
          box.position.set(p.x, 5, p.z);
          live.add(box);
          shaft(p, 0.9, kitMaterial, live);
          const label = addLabel(`K${i + 1}`, "is-kit", p, 24, true);
          liveLabels.push(label);
          kit.push({ p, box, label });
        });
      }
      for (const leak of now.leaks) {
        const line = pipes[leak.pipeId].points;
        const at = leak.realShare ?? leak.foundShare;
        if (at === null) continue;
        const p = along(line, at);
        addPlume(p, PLUME[leak.severity]);
        // The story shows the place to dig only once its sum is worked out.
        if (leak.foundShare === null || (act && act.time < act.digAtSec)) {
          if (act && act.sound) continue; // it would cover the sound rings
          const label = addLabel("Leak under the road", "is-real", p, PIPE_Y, true);
          label.beside = true; // so the leaking water stays in view
          liveLabels.push(label);
          continue;
        }
        // Found: a red line from the leak up to the place to dig.
        const dig = along(line, leak.foundShare);
        shaft(dig, 2.2, leakMaterial, live);
        const ring = new T.Mesh(new T.TorusGeometry(15, 2, 10, 36), leakMaterial);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(dig.x, 1.5, dig.z);
        live.add(ring);
        const tall = act ? 38 : 62; // the story looks from close by
        const pole = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, tall, 8), leakMaterial);
        pole.position.set(dig.x, tall / 2, dig.z);
        live.add(pole);
        liveLabels.push(addLabel(`Dig here: ${leak.foundText}`, "is-found", dig, tall + 4, true));
      }
    }

    // Brings everything up to date with the 2D map.
    function sync() {
      const now = Zone.mapState();
      for (const n of now.nodes) {
        const logger = loggers[n.id];
        logger.material.color.setHex(COLORS[n.look]);
        setLabel(logger.label, n.look === "normal" ? n.id : `${n.id}  ${n.dropText} bar`, `is-node is-${n.look}`);
      }
      for (const m of now.meters) {
        const meter = meters[m.key];
        const look = m.level.replace("is-", "") || "meter";
        meter.material.color.setHex(COLORS[look]);
        setLabel(meter.label, `${m.key === "master" ? "M" : m.key}  ${m.flow.toFixed(1)} L/s`, `is-meter is-${look}`);
      }
      const leaking = new Set(now.leaks.filter((l) => l.realShare !== null || l.foundShare !== null).map((l) => l.pipeId));
      for (const [id, pipe] of Object.entries(pipes)) pipe.material.map = pipe.textures[leaking.has(id) ? 1 : 0];
      const master = now.meters.find((m) => m.key === "master");
      speed = 0.55 * Math.min(2.1, Math.max(0.75, master.flow / 20));
      flowing = (now.running || Boolean(act)) && !calm;
      const next = JSON.stringify([now.kit, now.leaks]);
      if (next !== shown) {
        shown = next;
        buildLive(now);
        animate(0);
      }
      invalidate();
    }

    function animate(dt) {
      time += dt;
      for (const f of flows) for (const texture of f.textures) texture.offset.x = (texture.offset.x + f.way * speed * dt) % 1;
      houseTexture.offset.x = (houseTexture.offset.x - speed * dt) % 1;
      for (const plume of plumes) {
        const grown = act && act.leakGrows ? Math.min(1, 0.15 + act.time / 4) : 1;
        plume.wet.forEach((mesh, i) => mesh.scale.setScalar(grown * mesh.userData.size * (1 + 0.05 * Math.sin(time * 1.6 + i))));
        const pos = plume.shape.attributes.position;
        plume.drops.forEach((d, i) => {
          const t = (d.start + time * 0.32) % 1;
          const r = 5 + (plume.size * 1.05 - 5) * Math.sqrt(t) * grown;
          pos.setXYZ(i, d.x * r, d.y * r - plume.size * 0.28 * t, d.z * r);
        });
        pos.needsUpdate = true;
      }
      if (act) playAct(dt);
    }

    /* ---- Story scenes (story-3d.js says which, this draws them) ---- */

    let extras = new T.Group();
    let extraLabels = [];
    let flight = null;
    const soundMaterial = new T.MeshBasicMaterial({ color: 0xffcf1a });
    const pitMaterial = new T.MeshBasicMaterial({ color: 0x8a6a48, side: T.BackSide });
    const clampMaterial = new T.MeshLambertMaterial({ color: COLORS.meter });

    function clearAct() {
      for (const item of [...Object.values(loggers), ...Object.values(meters)]) item.mesh.scale.setScalar(1);
      scene.remove(extras);
      extras.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      extras = new T.Group();
      scene.add(extras);
      for (const label of extraLabels) {
        label.el.remove();
        labels.splice(labels.indexOf(label), 1);
      }
      extraLabels = [];
      act = null;
    }

    const extraLabel = (text, cls, p, y) => {
      const label = addLabel(text, cls, p, y, true);
      extraLabels.push(label);
      return label;
    };

    // look: { whole | meters | pipe + share, y, up, turn, distance } for the camera, with angles in
    // degrees, and any of pulse, leakGrows, dryRoad, sound + digAtSec, pit for what happens.
    // null ends the story.
    function play(look) {
      clearAct();
      findCovers();
      if (!look) {
        frameAbove(0);
        shown = "";
        home();
        sync();
        return;
      }
      act = { ...look, time: 0 };
      const line = look.pipe && pipes[look.pipe].points;
      if (look.sound) {
        const { spanM, anchorPosM, distFromAnchorM } = look.sound;
        act.lengthM = network.pipes.find((p) => p.id === look.pipe).lengthM;
        act.leakM = anchorPosM + distFromAnchorM;
        act.nearM = distFromAnchorM;
        act.farM = spanM - distFromAnchorM;
        act.share = (anchorPosM + spanM / 2) / act.lengthM;
        // Three rings a side, one behind the other.
        act.rings = [-1, 1].flatMap((way) => [0, 1, 2].map((n) => {
          const mesh = new T.Mesh(new T.TorusGeometry(10, 1.2, 8, 36), soundMaterial);
          extras.add(mesh);
          return { mesh, way, behindM: n * 4 };
        }));
      }
      const at = line ? along(line, act.share) : look.meters ? { x: (meters.A.p.x + meters.B.p.x) / 2, z: (meters.A.p.z + meters.B.p.z) / 2 } : null;
      if (look.dryRoad) {
        const leak = Zone.mapState().leaks[0];
        const p = along(line, leak.realShare);
        // A post and a ring tie the leak to the bit of road right above it.
        shaft(p, 0.9, joint, extras);
        const ring = new T.Mesh(new T.TorusGeometry(13, 1.3, 10, 36), joint);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(p.x, 1, p.z);
        extras.add(ring);
        extraLabel("The road here looks dry", "is-dry", p, 16);
      }
      if (look.pit) {
        const deep = 11 - PIPE_Y;
        act.pit = new T.Mesh(new T.BoxGeometry(30, deep, 30), pitMaterial);
        act.pit.userData.deep = deep;
        act.pit.position.set(at.x, 0, at.z);
        act.clamp = new T.Mesh(new T.CylinderGeometry(7.5, 7.5, 16, 24), clampMaterial);
        pointAlong(act.clamp, line, act.share, PIPE_Y);
        act.clamp.rotateX(Math.PI / 2);
        extras.add(act.pit, act.clamp);
        for (const [x, z] of [[-20, -20], [20, -20], [20, 20], [-20, 20]]) {
          const cone = new T.Mesh(new T.CylinderGeometry(0.6, 3.4, 10, 12), kitMaterial);
          cone.position.set(at.x + x, 5, at.z + z);
          extras.add(cone);
        }
        extraLabel("One small pit", "is-dry", at, 28);
        act.clampLabel = extraLabel("New clamp on the pipe", "is-fixed", at, PIPE_Y - 20);
      }
      shown = ""; // the leak and kit may look different in this scene
      sync();
      if (calm) {
        act.time = Infinity;
        shown = "";
        sync();
      }
      playAct(0);
      aim(at);
    }

    // Puts something round the pipe a share of the way along it, facing along the pipe.
    function pointAlong(mesh, line, share, y) {
      const p = along(line, share);
      const a = along(line, share - 0.01);
      const b = along(line, share + 0.01);
      mesh.position.set(p.x, y, p.z);
      mesh.rotation.set(0, Math.atan2(b.x - a.x, b.z - a.z), 0);
    }

    function playAct(dt) {
      act.time += dt;
      const t = act.time;
      const beat = calm ? 1.2 : 1.2 + 0.28 * Math.sin(t * 4.5);
      for (const id of act.pulse || []) (loggers[id] || meters[id]).mesh.scale.setScalar(beat);
      if (act.rings) playSound(t);
      if (act.pit) {
        const dug = Math.min(1, Math.max(0.02, (t - FLY_SEC) / 1.6));
        act.pit.scale.y = dug;
        act.pit.position.y = (-act.pit.userData.deep * dug) / 2;
        const clamped = t > FLY_SEC + 2.2;
        act.clamp.visible = clamped;
        act.clampLabel.hide = !clamped;
      }
      if (act.digAtSec && t >= act.digAtSec && !act.dug) {
        act.dug = true;
        buildLive(Zone.mapState());
      }
      if (act.onTime) act.onTime(t);
    }

    // The sound leaves the leak both ways at once. The nearer kit node hears it first.
    function playSound(t) {
      const line = pipes[act.pipe].points;
      const cycle = act.farM / SHOWN_SOUND_SPEED + 1.6;
      const inCycle = calm ? act.nearM / SHOWN_SOUND_SPEED : t % cycle;
      const gone = inCycle * SHOWN_SOUND_SPEED;
      for (const ring of act.rings) {
        const m = gone - ring.behindM;
        ring.mesh.visible = m > 0 && m < (ring.way < 0 ? act.nearM : act.farM);
        if (ring.mesh.visible) pointAlong(ring.mesh, line, (act.leakM + ring.way * m) / act.lengthM, PIPE_Y);
      }
      const { anchorNodeId, partnerNodeId, deltaMs } = act.sound;
      for (const [id, m, says] of [[anchorNodeId, act.nearM, "hears it first"], [partnerNodeId, act.farM, `hears it ${Math.round(deltaMs)} ms later`]]) {
        const node = kit[Number(id.slice(1)) - 1];
        if (!node) continue;
        const heard = gone >= m || t > cycle; // once heard, the words stay
        const ringing = gone >= m && gone < m + 14;
        node.box.scale.setScalar(ringing ? 1.6 : 1);
        setLabel(node.label, heard ? `${id} ${says}` : id, heard ? "is-hearing" : "is-kit is-hearing");
      }
    }

    // Moves the picture up, so what matters is not behind the story card.
    function frameAbove(cardPx) {
      if (cardPx) camera.setViewOffset(width, height, 0, cardPx / 2, width, height);
      else camera.clearViewOffset();
    }

    function aim(at) {
      const card = stage.querySelector(".story-card");
      const over = getComputedStyle(card).position === "absolute" ? card.offsetHeight + 32 : 0;
      frameAbove(over);
      const seen = (height - over) / height; // the share of the view the card leaves free
      const wide = Math.max(1, 1.45 / (width / (height * seen)));
      const from = { pos: camera.position.clone(), target: controls.target.clone() };
      const to = { pos: new T.Vector3(), target: new T.Vector3() };
      if (at) {
        const up = (act.up * Math.PI) / 180;
        const turn = (act.turn * Math.PI) / 180;
        const away = (act.distance / Math.max(0.55, seen)) * wide;
        to.target.set(at.x, act.y, at.z);
        to.pos.set(at.x + away * Math.cos(up) * Math.sin(turn), act.y + away * Math.sin(up), at.z + away * Math.cos(up) * Math.cos(turn));
      } else {
        const back = Math.min(controls.maxDistance * 0.95, (1520 / Math.max(0.7, seen)) * wide);
        to.target.set(30, -80, 40);
        to.pos.set(30 - back * 0.3, back * 0.47, 40 + back * 0.8);
      }
      act.at = at;
      moved = true;
      flight = { from, to, sec: calm ? FLY_SEC : 0 };
      fly(0);
      invalidate();
    }

    function fly(dt) {
      flight.sec += dt;
      const k = Math.min(1, flight.sec / FLY_SEC);
      const ease = k * k * (3 - 2 * k);
      camera.position.copy(flight.from.pos).lerp(flight.to.pos, ease);
      controls.target.copy(flight.from.target).lerp(flight.to.target, ease);
      if (k === 1) flight = null;
    }

    // While water is moving it draws about 30 times a second, and faster when the view is turned.
    // Paused or out of sight, it stops, so it costs nothing.
    const FLOW_MS = 30;
    // When drawing is slow (an old computer with no graphics chip), the picture gets less sharp
    // step by step, so it still moves. Opening 3D again starts from the sharpest.
    const SLOW_MS = 55;
    let slowDraws = 0;
    let sharpness = 1;
    function setSharpness(share) {
      slowDraws = 0;
      if (share === sharpness) return;
      sharpness = share;
      renderer.setPixelRatio(sharpest * share);
    }
    function watchSpeed(gapMs) {
      if (gapMs > 500) return; // it was paused, not slow
      slowDraws = Math.max(0, slowDraws + (gapMs > SLOW_MS ? 1 : -1));
      if (slowDraws >= 12 && sharpness > 0.5) setSharpness(sharpness === 1 ? 0.7 : 0.5);
    }
    let dirty = false;
    let last = 0;
    function draw(nowMs) {
      frame = 0;
      if (!is3d || !width || !layer.offsetParent) return;
      flowing = flowing && (Zone.isRunning() || Boolean(act)); // Pause stops the water; the next reading starts it again
      if (dirty || flight || nowMs - last >= FLOW_MS) {
        dirty = false;
        const dt = Math.min(0.1, (nowMs - last) / 1000);
        if (flowing || flight) watchSpeed(nowMs - last);
        if (flowing) animate(dt);
        if (flight) fly(dt);
        last = nowMs;
        controls.update();
        renderer.render(scene, camera);
        placeLabels();
      }
      if ((flowing || flight) && !frame) frame = requestAnimationFrame(draw);
    }
    function invalidate() {
      dirty = true;
      if (!frame) frame = requestAnimationFrame(draw);
    }

    function home() {
      moved = false;
      // Far enough back to see the whole block, from its open side.
      const back = 1720 * Math.max(1, 1.45 / camera.aspect);
      controls.target.set(30, -110, 40);
      camera.position.set(30 - back * 0.3, back * 0.47, 40 + back * 0.8);
      controls.update();
      invalidate();
    }

    function resize() {
      const w = layer.clientWidth;
      const h = layer.clientHeight;
      if (!w || !h || (w === width && h === height)) return;
      width = w;
      height = h;
      findCovers();
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      if (act) aim(act.at);
      else if (!moved) home();
      invalidate();
    }

    function zoom(factor) {
      moved = true;
      flight = null;
      const away = camera.position.clone().sub(controls.target);
      away.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, away.length() * factor)));
      camera.position.copy(controls.target).add(away);
      invalidate();
    }

    controls.addEventListener("change", invalidate);
    controls.addEventListener("start", () => { moved = true; flight = null; });
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      fail("3D stopped working, so this is the 2D map.");
    });
    new ResizeObserver(() => { resize(); invalidate(); }).observe(layer);
    document.addEventListener("leaklens:zone-map", () => { if (is3d) sync(); });

    // Gets the graphics programs ready without freezing the page, the story's included.
    async function prepare() {
      sync();
      const all = new T.Group();
      for (const material of [wetMaterial, leakMaterial, kitMaterial, soundMaterial, pitMaterial, clampMaterial]) {
        all.add(new T.Mesh(ballShape, material));
      }
      const dot = new T.BufferGeometry();
      dot.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0], 3));
      all.add(new T.Points(dot, dropMaterial));
      scene.add(all);
      await renderer.compileAsync(scene, camera);
      scene.remove(all);
      dot.dispose();
    }

    return { prepare, sharpest: () => setSharpness(1), resize, invalidate, sync, play, home: () => (act ? aim(act.at) : home()), zoom, buildings };
  }

  const span = (line) => line.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - line[i].x, p.z - line[i].z), 0);
  // The spot a given share of the way along a line, following its bends.
  function along(line, share) {
    let left = span(line) * Math.min(1, Math.max(0, share));
    for (let i = 1; i < line.length; i++) {
      const step = Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z);
      if (left <= step) {
        const t = left / (step || 1);
        return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, z: line[i - 1].z + (line[i].z - line[i - 1].z) * t };
      }
      left -= step;
    }
    return line[line.length - 1];
  }

  // The buildings as outlines in metres, all running the same way round.
  function houses() {
    const out = [];
    for (const ring of buildingRings()) {
      const pts = ring.map(([x, y]) => pxToM(x, y));
      let area = 0;
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; area += (p.x * q.z - q.x * p.z) / 2; });
      if (Math.abs(area) < 12) continue;
      // Assumed: two to four floors, always the same for the same building.
      const h = 6.5 + 3 * (Math.abs(Math.round(ring[0][0] * 7 + ring[0][1] * 13)) % 3);
      out.push({ pts: area < 0 ? pts.reverse() : pts, h });
    }
    return out;
  }

  // The spot on a line nearest to p.
  function nearestOn(line, p) {
    let best = null;
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const d = { x: line[i].x - a.x, z: line[i].z - a.z };
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * d.x + (p.z - a.z) * d.z) / (d.x * d.x + d.z * d.z || 1)));
      const at = { x: a.x + d.x * t, z: a.z + d.z * t };
      const away = Math.hypot(p.x - at.x, p.z - at.z);
      if (!best || away < best.away) best = { at, away };
    }
    return best;
  }

  // How far along a to b (0 to 1) the first wall of a building is, or Infinity if none.
  function firstWall(a, b, pts) {
    let first = Infinity;
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % pts.length];
      const d = { x: b.x - a.x, z: b.z - a.z };
      const e = { x: q.x - p.x, z: q.z - p.z };
      const cross = d.x * e.z - d.z * e.x;
      if (!cross) return;
      const t = ((p.x - a.x) * e.z - (p.z - a.z) * e.x) / cross;
      const u = ((p.x - a.x) * d.z - (p.z - a.z) * d.x) / cross;
      if (t >= 0 && t <= 1 && u >= 0 && u <= 1) first = Math.min(first, t);
    });
    return first;
  }

  // House connections: a thin pipe from the street pipe to each building beside it, sloping
  // up to the front wall. Buildings behind others, or on streets with no pipe drawn, get none.
  // Assumed, like the street pipes. One mesh, so hundreds of them are quick to draw.
  const HOUSE_REACH_M = 28;
  function buildHousePipes(T, homes, streetPipes, texture) {
    const pos = [];
    const normal = [];
    const uv = [];
    const up = new T.Vector3(0, 1, 0);
    const SIDES = 6;
    const RADIUS = 0.8;
    function leg(a, b) {
      const way = b.clone().sub(a);
      const long = way.length();
      way.normalize();
      const side = new T.Vector3().crossVectors(way, Math.abs(way.y) > 0.99 ? new T.Vector3(1, 0, 0) : up).normalize();
      const other = new T.Vector3().crossVectors(way, side);
      const out = (i) => side.clone().multiplyScalar(Math.cos((i / SIDES) * 2 * Math.PI)).addScaledVector(other, Math.sin((i / SIDES) * 2 * Math.PI));
      for (let i = 0; i < SIDES; i++) {
        const n = [out(i), out(i + 1)];
        for (const [k, end] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          const p = (end ? b : a).clone().addScaledVector(n[k], RADIUS);
          pos.push(p.x, p.y, p.z);
          normal.push(n[k].x, n[k].y, n[k].z);
          uv.push((end * long) / 30, 0.5);
        }
      }
    }
    homes.forEach((home) => {
      const middle = { x: 0, z: 0 };
      for (const p of home.pts) { middle.x += p.x / home.pts.length; middle.z += p.z / home.pts.length; }
      const from = streetPipes.map((line) => nearestOn(line, middle)).reduce((a, b) => (b.away < a.away ? b : a));
      const t = firstWall(from.at, middle, home.pts);
      if (t === Infinity || t * from.away > HOUSE_REACH_M) return;
      const wall = { x: from.at.x + (middle.x - from.at.x) * t, z: from.at.z + (middle.z - from.at.z) * t };
      if (homes.some((h) => h !== home && firstWall(from.at, wall, h.pts) < 0.98)) return;
      leg(new T.Vector3(from.at.x, PIPE_Y, from.at.z), new T.Vector3(wall.x, 0.5, wall.z));
    });
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geometry.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    return new T.Mesh(geometry, new T.MeshLambertMaterial({ map: texture, side: T.DoubleSide }));
  }

  // Every building in one mesh, which keeps thousands of them quick to draw.
  function buildBuildings(T, homes) {
    const pos = [];
    const normal = [];
    const push = (x, y, z, nx, ny, nz) => { pos.push(x, y, z); normal.push(nx, ny, nz); };
    for (const { pts, h } of homes) {
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
        const n = [(q.z - p.z) / len, 0, -(q.x - p.x) / len];
        for (const [v, y] of [[p, 0], [p, h], [q, h], [p, 0], [q, h], [q, 0]]) push(v.x, y, v.z, ...n);
      });
      const flat = pts.map((p) => new T.Vector2(p.x, p.z));
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(flat, [])) {
        for (const i of [a, c, b]) push(pts[i].x, h, pts[i].z, 0, 1, 0);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geometry.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));

    // Glass look: first only the depth, then the nearest face, so walls behind do not pile up.
    const depthOnly = new T.Mesh(geometry, new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide, transparent: true }));
    depthOnly.renderOrder = 2;
    const glass = new T.Mesh(geometry, new T.MeshLambertMaterial({
      color: COLORS.building, transparent: true, opacity: 0.42, side: T.DoubleSide, depthWrite: false, depthFunc: T.EqualDepth
    }));
    glass.renderOrder = 3;
    const group = new T.Group();
    group.add(depthOnly, glass);
    return group;
  }

  /* ---- The switch ---- */

  function show(on) {
    is3d = on;
    stage.classList.toggle("is-3d", on);
    layer.hidden = !on;
    btn2d.setAttribute("aria-pressed", String(!on));
    btn3d.setAttribute("aria-pressed", String(on));
    if (on) {
      view.sharpest();
      view.resize();
      view.sync();
    } else {
      document.dispatchEvent(new CustomEvent("leaklens:3d-closed"));
    }
  }

  // For the story (features/story-3d.js).
  window.LeakLens3D = { isOpen: () => is3d, play: (look) => view && view.play(look) };

  function fail(message) {
    show(false);
    status.textContent = message;
    btn3d.disabled = true;
  }

  async function open3d() {
    if (is3d || loading) return;
    if (!view) {
      loading = true;
      status.textContent = "Loading 3D…";
      try {
        const built = build(await import("/vendor/three.min.js"));
        await built.prepare();
        view = built;
        status.textContent = "";
      } catch (err) {
        console.warn("3D view unavailable:", err);
        fail("3D is not available on this device.");
        return;
      } finally {
        loading = false;
      }
      // The guided demo may have started while this was loading.
      if (document.body.dataset.demo === "on") return;
    }
    show(true);
  }

  btn3d.addEventListener("click", open3d);
  btn2d.addEventListener("click", () => show(false));
  showBuildings.addEventListener("change", () => {
    if (!view) return;
    view.buildings.visible = showBuildings.checked;
    view.invalidate();
  });
  showBuildings.checked = true;

  // The zoom buttons work on whichever map is showing.
  stage.querySelector(".zoom").addEventListener("click", (e) => {
    if (!is3d) return;
    e.stopPropagation();
    const id = e.target.closest("button")?.id;
    if (id === "zoom-in-btn") view.zoom(0.8);
    if (id === "zoom-out-btn") view.zoom(1.25);
    if (id === "zoom-reset-btn") view.home();
  }, true);
  // Dragging the 3D view must not move the 2D map under it.
  layer.addEventListener("pointerdown", (e) => e.stopPropagation());

  // The guided demo talks through the 2D map, so it always starts there.
  new MutationObserver(() => {
    if (document.body.dataset.demo === "on" && is3d) show(false);
  }).observe(document.body, { attributes: true, attributeFilter: ["data-demo"] });
})();
