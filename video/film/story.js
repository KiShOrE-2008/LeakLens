// The 3D shots of the explainer, restaged from streetB.js: a quiet leak instead of a fountain, how
// far leak sound carries, and two sensors hearing it at different times. cut90.js decides when.
import * as THREE from 'three';
import { envMap, ss } from './util.js';
import { streetB, PY } from './streetB.js';
import { Post } from './post.js';

export const M = .25;                    // hearing-range shot: 1 m of pipe = 0.25 units
export const S1 = -3.74, S2 = 8.26;      // kit shot: 61 m between the sensors, the leak 19 m from the first
export const NEAR = 3, FAR = 19;         // range shot: a sensor 12 m from the leak and one 76 m away

export function story(W, H, ms) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(W, H, false); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
  const B = streetB(r, envMap(r), H), post = new Post(r, W, H, ms), P = B.parts;
  // Access chambers over the sensors: crews reach the pipe at valves, not through soil.
  const chambers = [0, 1].map(() => { const g = new THREE.Group(), c = P.loggers[0].g.children[0].clone(); c.scale.set(.95, 1, .95); g.add(c); B.S.add(g); return g; });
  const v = new THREE.Vector3(), project = (x, y, z = 0) => { v.set(x, y, z).project(B.cam); return [(v.x + 1) * 960, (1 - v.y) * 540]; };
  const aim = (p, t) => { B.cam.position.set(...p); B.cam.lookAt(...t); B.cam.updateMatrixWorld(); }, mix3 = (a, b, k) => a.map((q, i) => q + (b[i] - q) * k);
  const ring = (m, x, a, s = 1.14) => { m.visible = a > .004; m.position.x = x; m.scale.setScalar(s); m.material.opacity = a; };
  let sensors = [];

  const shots = {
    // u: seconds in the shot; k: 0 at road level, 1 at the leak
    under({ u, k }) { B.update(14.4 + u * .14); aim(mix3([4.5, 1.9, 24], [1.3, -3.5, 9.6], k), mix3([4.5, 1.2, 0], [.6, -4.4, 0], k)); sensors = []; },
    // sound leaves the leak and dies out by 38 m, so the far sensor hears nothing
    range({ u }) {
      B.update(26.2 + u * .005); aim([9.6, -2.3, 21.5], [9.6, -3.3, 0]); sensors = [NEAR, FAR];
      P.shells.forEach((m, i) => { const d = (u * 2.4 + i * 1.05) % 10.5; ring(m, d, Math.pow(Math.max(0, 1 - d / 9.8), .8) * ss(0, .5, d) * ss(.2, 1, u), 1.12 + .22 * (1 - d / 10.5)); });
    },
    // since: seconds after the marked sound left the leak (negative: only the hum near the leak); drop: 0-1 sensors arriving
    kit({ u, since, speed, drop }) {
      B.update(26.2 + u * .005); aim([2.2, -2.45, 13.6], [2.2, -3.45, 0]); sensors = [S1, S2];
      P.shells.forEach((m, i) => {
        const s = i % 2 ? 1 : -1, n = Math.floor(i / 2), end = s < 0 ? -S1 : S2;
        if (since < 0) { const d = (u * .9 + n * .5) % 2.5; return ring(m, s * d, .75 * (1 - d / 2.5) * ss(0, .3, d) * ss(.6, 1, drop) * (1 - ss(-.5, 0, since))); }
        const d = since * speed - n * .24; ring(m, s * d, d > 0 && d < end ? 1 - n * .2 : 0, 1.17);
      });
      B.drop = drop;
    }
  };
  return { canvas, project, draw(name, o) {
    P.shells.forEach(m => m.visible = false); B.drop = 1; shots[name](o);
    P.extras.forEach(q => q.visible = false); P.loggers.forEach(l => { l.g.visible = false; });
    P.U.uSnd.value = 0; P.U.uLeak.value *= .5; P.U.uAmb.value = 0; P.redL.intensity = 0;
    P.spray.forEach((s, i) => { s.visible = true; s.material.uniforms.uP.value = i ? .3 : .13; }); P.leakL.intensity = 13;
    P.kit.forEach((k, i) => { const on = i < sensors.length; k.g.visible = on && B.drop > .001; if (on) { k.g.position.x = sensors[i]; k.g.position.y = PY + (1 - ss(0, 1, B.drop)) * 4.6; k.g.position.z = 0; } chambers[i].visible = on; if (on) chambers[i].position.set(sensors[i], PY, 0); });
    B.focus = B.cam.position.distanceTo(v.set(B.cam.position.x, -4.4, .8)); post.scene(1, B.S, B.cam, { focus: B.focus, ap: name === 'under' ? .006 : .003, ns: 0, bloom: .10 }); post.final(1, (o.u || 0) + 20, 1, 1.25);
  } };
}
