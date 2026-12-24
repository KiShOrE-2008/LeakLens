import * as THREE from 'three';
import { cityA } from './cityA.js';
import { envMap, ss } from './util.js';
import { Post } from './post.js';
import { warp60 } from './warp.js';
import './overlay.js';
window.warp60 = warp60;
const q = new URLSearchParams(location.search), W = +(q.get('w') || 1280), H = Math.round(W * 9 / 16), ms = +(q.get('ms') || 4);
const canvas = document.createElement('canvas'); document.body.append(canvas); canvas.width = W; canvas.height = H;
const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
r.setPixelRatio(1); r.setSize(W, H, false); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
r.debug.onShaderError = (gl, p, v, f) => console.error('SHADER', gl.getProgramInfoLog(p), gl.getShaderInfoLog(v), gl.getShaderInfoLog(f));
const env = envMap(r), post = new Post(r, W, H, ms); const A0 = 7.2, A1 = 8.1; let A, B;
window.dbg = () => ({ A, B, THREE });
export async function renderAt(t) {
  const mix = ss(A0, A1, t);
  if (mix < 1) { A ??= cityA(r, env); A.update(t); post.scene(0, A.S, A.cam, { focus: A.focus, ap: A.ap, bloom: .13 }); }
  if (mix > 0) { B ??= (await import('./streetB.js')).streetB(r, env, H); B.update(t); post.scene(1, B.S, B.cam, { focus: B.focus, ap: B.ap, ns: B.ns, bloom: B.bloom ?? .13 }); }
  post.final(mix, t, ss(0, .7, t) * (1 - ss(39.55, 40, t)), 1.25);
}
window.renderAt = renderAt; window.gpu = r.getContext().getParameter(r.getContext().getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? 7937);
window.ready = true;
if (q.has('t')) await renderAt(+q.get('t'));
if (q.has('play')) { const s = performance.now(), o = +(q.get('play') || 0); const f = async () => { await renderAt((o + (performance.now() - s) / 1000) % 40); requestAnimationFrame(f); }; f(); }
