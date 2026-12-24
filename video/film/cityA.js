// Miniature Chennai: coast, rivers, arterials, landmarks, and the water mains that follow the arterials.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { C, col, rng, clamp, lerp, ss, patch, sm, VS, NOISE, label, FONT, sky, track, FOGC } from './util.js';
const V3 = THREE.Vector3;
export const coast = z => 28 + 2.2 * Math.sin(z * .035 + .6) + z * .02 + .5 * Math.sin(z * .21);
const ROADS = [
  { p: [[22, -4], [14, 6], [4, 18], [-8, 32], [-22, 54], [-36, 80]], w: 1, main: 1 },
  { p: [[-44, 1], [-30, -3], [-14, -5], [6, -6], [22, -5]], w: 1.15, main: 2 },
  { p: [[21, -6], [16, -20], [10, -38], [4, -60], [0, -84]], w: .9, main: 1 },
  { p: [[24, 2], [25, 14], [25, 26], [25.5, 42], [27, 62], [28, 82]], w: .75 },
  { p: [[17, 14], [15.5, 30], [14, 48], [15, 68], [15, 84]], w: .9, main: 1 },
  { p: [[18, -18], [2, -17], [-7, -4], [-5, 9], [4, 18], [17, 21], [25, 22]], w: .8, main: 1 },
  { p: [[10, -38], [-14, -32], [-30, -16], [-34, 4], [-28, 24], [-12, 40], [2, 47], [14, 48]], w: .9, main: 1 },
  { p: [[-7, -4], [-16, -18], [-34, -36], [-56, -56]], w: .8, main: 1 },
  { p: [[-34, 4], [-48, 20], [-66, 34]], w: .8, main: 1 },
  { p: [[24.5, -4], [24, -20], [22.5, -42], [20, -66]], w: .7 },
  { p: [[-44, 1], [-60, -4], [-82, -6]], w: .8 },
];
const curve = (p, y) => new THREE.CatmullRomCurve3(p.map(q => new V3(q[0], y, q[1])), false, 'centripetal');
const RIV = [[[-60, -14], [-30, -11], [-8, -10], [8, -9.5], [18, -8.5], [31, -9]], [[-50, 34], [-24, 22], [-4, 23], [10, 25], [20, 23.5], [32, 25]]];
export const DIVE = { curve: curve(ROADS[0].p, -6), u: .32 };

export function cityA(renderer, env) {
  const R = rng(11), S = new THREE.Scene(); S.environment = env; S.environmentIntensity = .45; S.fog = new THREE.FogExp2(0x000000, .0043);
  const U = { uT: { value: 0 }, uR: { value: 0 }, uX: { value: 0 }, uRing: { value: 1 } };
  const O = new V3(6, 0, 2);
  const REV = `float rd=length(vW.xz-vec2(6.,2.));float rev=smoothstep(uR,uR-7.,rd)*uX;float ring=exp(-pow((rd-uR)/.55,2.))*uRing+exp(-max(uR-rd,0.)*.16)*step(rd,uR)*.13*uRing;`;
  S.fog.color = FOGC; S.add(sky());
  const sun = new THREE.DirectionalLight(0xff8a48, 2.7); sun.position.set(-60, 26, -40); S.add(sun);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 200 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  const key = new THREE.DirectionalLight(0x7fa6ff, 1.5); key.position.set(50, 60, 40); S.add(key); S.add(new THREE.HemisphereLight(0x5a78c8, 0x1a1420, .75));

  // --- road samples, used to keep buildings clear and to place traffic
  const samp = []; const rc = ROADS.map(r => { const c = curve(r.p, 0); c.w = r.w; const n = Math.ceil(c.getLength() * 2); c.getSpacedPoints(n).forEach(p => samp.push([p.x, p.z, r.w * .62])); return c; });
  const rivC = RIV.map(p => curve(p, 0)); rivC.forEach(c => c.getSpacedPoints(180).forEach(p => samp.push([p.x, p.z, 1.15])));
  const H = new Map(); samp.forEach(s => { const k = (Math.floor(s[0] / 3)) + ',' + (Math.floor(s[1] / 3)); (H.get(k) || H.set(k, []).get(k)).push(s); });
  const clear = (x, z, r) => { const i = Math.floor(x / 3), j = Math.floor(z / 3); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const s of H.get((i + a) + ',' + (j + b)) || []) m = Math.min(m, Math.hypot(x - s[0], z - s[1]) - s[2]); return m > r; };
  const D = []; for (let i = 0; i < 48; i++) D.push([lerp(-130, 30, R()), lerp(-125, 118, R()), R() * 1.57]);
  const LM = [[20, -9.2, 4], [17.2, 1, 2], [21, 9.5, 3], [23.6, 6.4, 1.8], [8.2, 9.2, 2.6], [-44, 1, 9], [-49, 14, 9], [-8.5, 26, 2.8], [21.4, 1.6, 1.4], [16.5, -3.2, 1.6], [2, 6, 2.4], [-20, 10, 2], [10, 33, 2.8]];
  const dist = (x, z) => { let b = 1e9, k = 0; D.forEach((d, i) => { const q = (x - d[0]) ** 2 + (z - d[1]) ** 2; if (q < b) { b = q; k = i; } }); return k; };

  // --- ground
  const land = new THREE.Shape(); land.moveTo(-900, -900); for (let z = -900; z <= 900; z += 1) land.lineTo(coast(z), z); land.lineTo(-900, 900);
  const gg = new THREE.ShapeGeometry(land); gg.rotateX(Math.PI / 2); gg.scale(1, 1, 1);
  const uD = { value: D.map(d => new V3(...d)) };
  const gm = patch(new THREE.MeshStandardMaterial({ color: 0x232b3c, roughness: .92, metalness: .0, transparent: true, side: 2 }), { ...U }, {
    head: `uniform vec3 uD[48];`,
    color: `${REV} float bd=1e9;vec3 bb=uD[0];for(int i=0;i<48;i++){float q=dot(vW.xz-uD[i].xy,vW.xz-uD[i].xy);if(q<bd){bd=q;bb=uD[i];}}
      float ca=cos(bb.z),sa=sin(bb.z);vec2 lp=mat2(ca,-sa,sa,ca)*(vW.xz-bb.xy);vec2 cg=abs(fract(lp/vec2(3.3,2.2))-.5)*vec2(3.3,2.2);float fw=fwidth(lp.x)+fwidth(lp.y);float st=1.-smoothstep(.10,.13+fw*.6,min(1.65-cg.x,1.1-cg.y));
      float park=smoothstep(.60,.66,vn(vec3(vW.xz*.11,3.)));float n=fbm(vec3(vW.xz*.6,1.));
      diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.6*n),vec3(.030,.075,.045),park*.9);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.028,.03,.038),st*(1.-park));
      float edge=smoothstep(3.2,.6,${`(28.+2.2*sin(vW.z*.035+.6)+vW.z*.02+.5*sin(vW.z*.21))`}-vW.x);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.33,.24),smoothstep(.55,.75,edge));
      diffuseColor.a=mix(1.,.085,rev);`,
    glow: `float lit=st*(1.-park)*exp(-length(vW.xz-vec2(8.,4.))*.017);totalEmissiveRadiance+=vec3(1.,.50,.17)*lit*(.16+.35*smoothstep(.55,.8,vn(vec3(vW.xz*.9,8.))))*(1.-rev*.2);
      totalEmissiveRadiance+=vec3(.05,.55,1.)*(ring*1.5+rev*st*.28);`
  });
  const obc = gm.onBeforeCompile; gm.onBeforeCompile = s => { obc(s); s.uniforms.uD = uD; };
  const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; ground.renderOrder = 10; S.add(ground);

  // --- sea and rivers
  const wm = new THREE.ShaderMaterial({ transparent: true, uniforms: { ...U, fogD: { value: .0043 }, fogC: { value: FOGC } }, vertexShader: VS, fragmentShader: NOISE + `varying vec3 vW;uniform vec3 fogC;uniform float uT,uR,uX,uRing,fogD;
    float hgt(vec2 p){return fbm(vec3(p*.55+uT*.12,uT*.18))+.45*fbm(vec3(p*1.7-uT*.2,uT*.3));}
    void main(){vec3 V=normalize(cameraPosition-vW);float e=.12;float a=hgt(vW.xz);vec3 n=normalize(vec3((a-hgt(vW.xz+vec2(e,0.)))*1.0,1.,(a-hgt(vW.xz+vec2(0.,e)))*1.0));
     float dc=length(cameraPosition-vW);n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(60.,260.,dc)*.7));
     vec3 r=reflect(-V,n);float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);vec3 sun=normalize(vec3(-.8,.02,-.55));float s=max(dot(normalize(vec3(r.x,0.,r.z)),sun),0.);
     vec3 sk=mix(vec3(.06,.10,.22),vec3(.012,.025,.07),smoothstep(0.,.6,r.y))+vec3(.95,.32,.12)*exp(-max(r.y,0.)*5.)*(.15+.9*s*s*s);
     vec3 c=mix(vec3(.006,.030,.060),sk,clamp(f*1.6+.10,0.,1.));
     float cd=vW.x-(28.+2.2*sin(vW.z*.035+.6)+vW.z*.02+.5*sin(vW.z*.21));if(vW.y<-.05&&cd<-1.2)discard;float wv=sin(cd*3.2+uT*1.1+fbm(vec3(vW.xz*.5,0.))*6.);c+=vec3(.5,.6,.7)*smoothstep(2.2,.0,cd)*step(-.4,cd)*smoothstep(.55,1.,wv)*.5;c+=vec3(.02,.12,.15)*smoothstep(5.,0.,cd);
     float rd=length(vW.xz-vec2(6.,2.));c+=vec3(.05,.55,1.)*(exp(-pow((rd-uR)/.55,2.))*1.3+exp(-max(uR-rd,0.)*.16)*step(rd,uR)*.05)*uRing;
     float fg=1.-exp(-pow(dc*fogD,2.));c=mix(c,fogC,fg);float rev=smoothstep(uR,uR-7.,rd)*uX;gl_FragColor=vec4(c,mix(1.,.55,rev));}` });
  const sg = new THREE.PlaneGeometry(900, 1800, 1, 1); sg.rotateX(-Math.PI / 2); const sea = new THREE.Mesh(sg, wm); sea.position.set(coast(0) + 450 - 26, -.12, 0); sea.renderOrder = 9; S.add(sea);
  const ribbon = (c, w, y, n) => { const g = new THREE.BufferGeometry(), P = [], N = [], T = [], I = []; const L = c.getLength(); for (let i = 0; i <= n; i++) { const u = i / n, p = c.getPointAt(u), t = c.getTangentAt(u), s = new V3(-t.z, 0, t.x).multiplyScalar(w / 2); P.push(p.x + s.x, y, p.z + s.z, p.x - s.x, y, p.z - s.z); N.push(0, 1, 0, 0, 1, 0); T.push(u * L, 0, u * L, 1); if (i < n) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); return g; };
  rivC.forEach(c => { const m = new THREE.Mesh(ribbon(c, 1.9, .03, 200), wm); m.material.side = 2; m.renderOrder = 11; S.add(m); });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 60).rotateX(-Math.PI / 2), wm); lake.geometry.scale(8, 1, 5.4); lake.position.set(-50, .04, 14); lake.renderOrder = 11; S.add(lake);

  // --- roads with moving traffic light trails
  const rm = sm({ ...U }, VS, `varying vec2 vUv;varying vec3 vW;uniform float uT,uR,uX;void main(){float rd=length(vW.xz-vec2(6.,2.));float rev=smoothstep(uR,uR-7.,rd)*uX;
    float v=vUv.y;vec3 c=vec3(.030,.033,.042);float a=.95;float side=step(.5,v);float ln=abs(fract(v*4.)-.5);float dir=side*2.-1.;float lane=floor(v*4.);
    float s=vUv.x*1.15+dir*uT*(1.0+.25*h11(lane+3.))+lane*7.3;float id=floor(s);float f=fract(s);float on=step(.40,h21(vec2(id,lane)));
    float car=on*smoothstep(.0,.30,f)*smoothstep(.36,.31,f);if(dir>0.)car=on*smoothstep(1.,.70,f)*smoothstep(.64,.69,f);car*=smoothstep(.34,.10,ln);
    vec3 lc=dir>0.?vec3(1.,.10,.05):vec3(1.,.80,.52);c+=lc*car*2.6;c+=vec3(1.,.50,.18)*(.10+.30*exp(-pow((v-.5)*9.,2.)))*(.75);
    c=mix(c,c*.55+vec3(.02,.10,.16),rev);gl_FragColor=vec4(c,mix(a,.50,rev));}`, { blending: THREE.NormalBlending, side: 2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  rc.forEach((c, i) => { const m = new THREE.Mesh(ribbon(c, c.w, .06 + i * .004, 220), rm); m.renderOrder = 12; S.add(m); });

  // --- buildings
  const B = [], roof = [], trees = []; const pal = [0xb8a284, 0x9a8468, 0xcfc4b0, 0x8d8f92, 0xb5744f, 0x6f8f8a, 0xc9a662, 0xa8a49c, 0x94604e].map(col);
  const cl = [[18, 0, 9, 3.4], [10, 8, 9, 2.6], [15, 44, 8, 4.2], [-6, 12, 9, 1.8], [-2, -18, 7, 1.6], [16, 28, 6, 3]];
  for (let k = 0; k < D.length; k++) for (let i = -46; i < 46; i++) for (let j = -70; j < 70; j++) {
    for (const o of [[.27, .28], [.73, .28], [.27, .72], [.73, .72]]) {
      if ((i * 3.3) ** 2 + (j * 2.2) ** 2 > 48 ** 2) continue;
      const a = D[k][2], lx = (i + .5 + o[0]) * 3.3, lz = (j + .5 + o[1]) * 2.2, x = D[k][0] + lx * Math.cos(a) - lz * Math.sin(a), z = D[k][1] + lx * Math.sin(a) + lz * Math.cos(a);
      if (Math.hypot(x - 6, z - 2) > 128 || dist(x, z) !== k) continue; const r0 = R(), r1 = R(), r2 = R(), r3 = R();
      const dc = Math.hypot(x - 10, z - 6); if (x > coast(z) - 2.4 || !clear(x, z, .62) || LM.some(l => Math.hypot(x - l[0], z - l[1]) < l[2] + .7)) continue;
      if (r0 > lerp(.97, .30, clamp(dc / 115))) { if (r1 < .7) trees.push([x + r2 - .5, z + r3 - .5, .35 + r1 * .4]); continue; }
      let h = .34 + r1 * r1 * 1.1; for (const c of cl) { const q = Math.exp(-((x - c[0]) ** 2 + (z - c[1]) ** 2) / (c[2] ** 2)); h += q * c[3] * Math.pow(r2, 2.6) + q * .35; }
      const w = .72 + r3 * .66, d = .52 + r0 * .32; B.push([x, h, z, w, d, -a, pal[Math.floor(r2 * 97) % 9]]);
      if (h > 2.4) B.push([x, h + .35 + r3 * .5, z, w * .62, d * .62, -a, pal[2]]);
      if (dc < 48) { roof.push([x + (r1 - .5) * .5, h, z + (r2 - .5) * .3, r3]); if (r3 > .6) trees.push([x + Math.cos(a) * .9, z + Math.sin(a) * .9, .2 + r1 * .16]); }
    }
  }
  for (let x = -330; x < 40; x += 4.3) for (let z = -300; z < 300; z += 4.3) { const X = x + R() * 2, Z = z + R() * 2, d = Math.hypot(X - 6, Z - 2); if (d < 129 || d > 330 || X > coast(Z) - 4 || R() < .22) continue; const h = .7 + R() * R() * 2.6; B.push([X, h, Z, 1.6 + R() * 2, 1.4 + R() * 1.4, R(), pal[Math.floor(R() * 9)]]); }
  const bm = patch(new THREE.MeshStandardMaterial({ roughness: .72, metalness: .05, transparent: true }), { ...U }, {
    color: `${REV} vec3 an=abs(vNW);float wall=1.-smoothstep(.5,.6,vNW.y);float hC=abs(vO.x)>abs(vO.z)*1.4?0.:1.;vec2 wc=vec2((abs(dot(vNW.xz,vec2(1.)))>-1.?(vO.x+vO.z):0.)*9.5,(vO.y+vI.w*.5)*7.4);vec2 wi=floor(wc),wf=fract(wc);float fwd=fwidth(wc.x)+fwidth(wc.y);
      float win=smoothstep(.16,.2+fwd*.2,wf.x)*smoothstep(.86,.82,wf.x)*smoothstep(.26,.3+fwd*.2,wf.y)*smoothstep(.80,.76,wf.y)*wall;win=mix(win,.34*wall,smoothstep(.5,1.4,fwd));
      float hh=h21(wi+vI.xz*3.1);float onn=smoothstep(.68,.69,mix(hh,.75,smoothstep(.8,1.8,fwd)*.6));diffuseColor.rgb*=mix(1.,.35,win);roughnessFactor=mix(roughnessFactor,.2,win);diffuseColor.a=mix(1.,.10+.42*fres0(vNW,vW),rev);`,
    head: `float fres0(vec3 n,vec3 w){return pow(clamp(1.-abs(dot(normalize(n),normalize(cameraPosition-w))),0.,1.),2.);}`,
    glow: `vec3 wcol=mix(vec3(1.,.62,.28),vec3(.75,.88,1.),step(.86,h21(wi+vI.zx)));totalEmissiveRadiance+=wcol*win*onn*1.25*(.4+hh*.6)*(1.-rev*.55);
      float eg=smoothstep(.10,.0,vI.w*.5-vO.y)*wall;totalEmissiveRadiance+=vec3(.05,.5,1.)*rev*(fres*.55+eg*.35+.012)+vec3(.05,.55,1.)*ring*1.1;`
  });
  const box = new THREE.BoxGeometry(1, 1, 1); const inst = (g, m, n, f, sh = true) => { const I = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.rotation.set(0, 0, 0); f(o, i, I); o.updateMatrix(); I.setMatrixAt(i, o.matrix); } I.frustumCulled = false; I.castShadow = sh; I.receiveShadow = sh; return I; };
  const pre = new THREE.MeshBasicMaterial({ colorWrite: false });
  const bf = (o, i, I) => { const b = B[i]; o.position.set(b[0], b[1] / 2, b[2]); o.scale.set(b[3], b[1], b[4]); o.rotation.y = b[5]; if (I) I.setColorAt(i, b[6]); };
  const bi = inst(box, bm, B.length, bf); bi.renderOrder = 21; S.add(bi); const bp = inst(box, pre, B.length, (o, i) => bf(o, i)); bp.castShadow = false; bp.renderOrder = 20; S.add(bp);
  const tank = patch(new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: .5, transparent: true }), { ...U }, { color: `${REV} diffuseColor.a=mix(1.,.10,rev);` });
  const ti = inst(new THREE.CylinderGeometry(.075, .085, .17, 10), tank, roof.length, (o, i) => { const r = roof[i]; o.position.set(r[0], r[1] + .085, r[2]); }); ti.renderOrder = 22; S.add(ti);
  const tg = new THREE.IcosahedronGeometry(1, 1); const tm = patch(new THREE.MeshStandardMaterial({ color: 0x1d4a2c, roughness: .95, flatShading: true, transparent: true }), { ...U }, { color: `${REV} diffuseColor.rgb*=.6+.8*h21(vI.xz);diffuseColor.a=mix(1.,.10,rev);`, glow: `totalEmissiveRadiance+=vec3(.04,.4,.8)*rev*fres*.3;` });
  const tr = inst(tg, tm, trees.length, (o, i) => { const t = trees[i]; o.position.set(t[0], t[2] * .8, t[1]); o.scale.set(t[2], t[2] * .85, t[2]); o.rotation.y = i; }); tr.renderOrder = 22; S.add(tr);

  // --- landmarks
  const lm = (c, e = 0, ec = 0xffa050, r = .7) => patch(new THREE.MeshStandardMaterial({ color: c, roughness: r, transparent: true }), { ...U }, { color: `${REV} diffuseColor.a=mix(1.,.20,rev);`, glow: `totalEmissiveRadiance+=vec3(${col(ec).toArray().map(v => v.toFixed(3))})*${e.toFixed(3)}*(1.-rev*.5)+vec3(.05,.5,1.)*rev*(fres*.7+.03)+vec3(.05,.55,1.)*ring;` });
  const brick = lm(0x9c2f22, .10), white = lm(0xe9e4da, .16, 0xffd9a8), glowW = lm(0xffe2b0, 1.5, 0xffc070), green = lm(0x2f6b4f, .05), stone = lm(0xb59a78, .12);
  const at = (x, z, ry = 0, s = 1) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(s); S.add(g); return g; };
  const M = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = true; q.renderOrder = 23; g.add(q); return q; };
  const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (a, b, h, n = 24) => new THREE.CylinderGeometry(a, b, h, n);
  { // Central station: red brick with clock tower and corner turrets
    const g = at(20, -9.2, .25, 1.75); M(g, Bx(4, .8, 1.1), brick, 0, .4, 0); M(g, Bx(4.05, .07, 1.15), white, 0, .82, 0); M(g, Bx(4.05, .05, 1.15), white, 0, .42, 0); for (const x of [-1.95, -.95, .95, 1.95]) { M(g, Bx(.36, 1.15, .4), brick, x, .57, .5); M(g, Cy(0, .3, .4, 4), white, x, 1.33, .5, 0, .785); }
    M(g, Bx(.62, 2.5, .62), brick, 0, 1.25, .35); M(g, Bx(.7, .08, .7), white, 0, 2.5, .35); M(g, Cy(0, .5, .75, 4), brick, 0, 2.9, .35, 0, .785); for (const [x, z, r] of [[0, .67, 0], [.32, .35, 1.57]]) M(g, new THREE.CircleGeometry(.2, 24), glowW, x, 2.15, z, 0, r); for (let i = 0; i < 3; i++) M(g, Cy(.5, .5, 3.4, 20).rotateZ(1.57), green, 0, .35, -1.1 - i * .95).scale.y = .8; }
  { // Temple gopuram
    const g = at(8.2, 9.2, -.4, 1.9); const T = [0xc9763e, 0x3f8f8a, 0xd1a54b, 0xb14d5a, 0x5a7fb5, 0xd1a54b, 0x3f8f8a, 0xc9763e].map(c => lm(c, .30, c)); M(g, Bx(1.7, .55, 1.1), stone, 0, .27, 0); for (let i = 0; i < 8; i++) { const k = 1 - i * .092; M(g, Bx(1.55 * k, .27, .95 * k), T[i], 0, .68 + i * .3, 0); M(g, Bx(1.64 * k, .05, 1.03 * k), white, 0, .83 + i * .3, 0); }
    M(g, Cy(.2, .2, .62, 16).rotateZ(1.57), T[2], 0, 3.1, 0); for (let i = -2; i < 3; i++) M(g, Cy(0, .035, .2, 8), glowW, i * .13, 3.38, 0); for (const s of [-1, 1]) M(g, Bx(.12, .4, 2.6), stone, s * 1.4, .2, -.9); }
  { const g = at(26.6, 11.2, 0, 1.6); for (let i = 0; i < 6; i++) M(g, Cy(.24 - i * .012, .25 - i * .012, .55, 3), i % 2 ? white : lm(0xc2382c, .16, 0xff5540), 0, .27 + i * .55, 0); M(g, Cy(.2, .2, .22, 16), glowW, 0, 3.4, 0); } // lighthouse
  { const g = at(17.2, 1, .5, 1.35); M(g, Bx(1.1, 5.4, .6), lm(0xbfc6cf, .10), 0, 2.7, 0); for (let i = 0; i < 15; i++) M(g, Bx(1.14, .09, .64), glowW, 0, .35 + i * .34, 0); M(g, Bx(2, .8, 1.2), white, 0, .4, .2); } // LIC tower
  { const g = at(16, -2.6, .15, 1.3); M(g, Bx(2.6, .75, .8), white, 0, .37, 0); M(g, Bx(.4, 1.7, .4), white, 0, .85, 0); M(g, new THREE.SphereGeometry(.24, 20, 12), white, 0, 1.75, 0); } // Ripon Building
  { const g = at(21, 9.5, 0, 1.3); const t = new THREE.TorusGeometry(1.55, .3, 10, 48).rotateX(1.57); M(g, t, white, 0, .5, 0); M(g, Cy(1.25, 1.25, .06, 48), lm(0x2f8f46, .35, 0x3aff70), 0, .08, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; M(g, Cy(.03, .03, 1.7, 6), white, Math.cos(a) * 1.8, .85, Math.sin(a) * 1.8); M(g, Bx(.3, .2, .1), glowW, Math.cos(a) * 1.75, 1.75, Math.sin(a) * 1.75, 0, -a + 1.57); } } // Chepauk stadium
  { const g = at(24.6, -9.1, 1.45, 1.3); M(g, Bx(3, .1, .8), white, 0, .3, 0); for (let i = 0; i < 5; i++) for (const s of [-.4, .4]) M(g, new THREE.TorusGeometry(.29, .045, 8, 20, Math.PI), white, -1.2 + i * .6, .33, s); } // Napier Bridge
  { const g = at(-8.5, 26, .2); for (const r of [1.1, 1.9]) M(g, new THREE.TorusGeometry(r, .11, 6, 60).rotateX(1.57), stone, 0, .3 + r * .16, 0); for (const a of [0, 1.05, 2.09]) M(g, Bx(5.4, .1, .34), stone, 0, .55, 0, 0, a); } // Kathipara interchange

  // --- treatment plant
  const wd = sm({ ...U }, VS, `varying vec2 vUv;uniform float uT;void main(){vec2 p=vUv-.5;float r=length(p)*2.,a=atan(p.y,p.x);float n=fbm(vec3(p*9.,uT*.5));float arm=exp(-abs(sin(a*.5-uT*.5))*9.);gl_FragColor=vec4(vec3(.04,.62,1.)*(.55+.8*n+arm*.9+smoothstep(.85,1.,r)*.6),1.);}`, { blending: THREE.NormalBlending, transparent: false, depthWrite: true });
  { const g = at(-44, 1, .1); M(g, Bx(15, .12, 13), lm(0x59636f), 0, .04, 0); for (let i = 0; i < 6; i++) { const x = -4.6 + (i % 3) * 4.4, z = i < 3 ? -3.7 : 3.9; M(g, new THREE.TorusGeometry(1.65, .12, 8, 48).rotateX(1.57), white, x, .5, z); M(g, Cy(1.7, 1.7, .5, 48, 1), white, x, .25, z); const w = M(g, new THREE.CircleGeometry(1.6, 48).rotateX(-1.57), wd, x, .53, z); w.castShadow = false; } for (let i = 0; i < 4; i++) { M(g, Bx(1.7, .4, 1.5), white, -4.6 + i * 2.1, .2, .1); M(g, new THREE.PlaneGeometry(1.45, 1.25).rotateX(-1.57), wd, -4.6 + i * 2.1, .42, .1).castShadow = false; } M(g, Bx(2.4, 1.6, 2.2), white, 4.6, .8, .1); M(g, Bx(2.45, .14, 2.25), glowW, 4.6, 1.15, .1); }

  // --- underground: mains, distribution pipes, glow, base
  const geos = []; const tube = (c, r, dir, big) => { const L = c.getLength(), n = Math.ceil(L * 2.2), g = new THREE.TubeGeometry(c, n, r, big ? 14 : 7); const uv = g.attributes.uv; const a = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { a[i * 2] = (dir < 0 ? 1 - uv.getX(i) : uv.getX(i)) * L; a[i * 2 + 1] = big; } g.setAttribute('aS', new THREE.BufferAttribute(a, 2)); geos.push(g); };
  const DEP = -6; const br = [];
  ROADS.forEach((r, i) => { const c = curve(r.p, DEP - (i % 3) * .001); const rad = r.main ? .42 : .26; tube(c, rad, i === 0 || i === 2 ? 1 : 1, 1);
    const L = c.getLength(); for (let s = 3; s < L - 1; s += 3.1 + R() * 1.4) { const p = c.getPointAt(s / L), t = c.getTangentAt(s / L); for (const sd of [-1, 1]) { if (R() > .82) continue; const len = 3.5 + R() * 6, n = new V3(-t.z * sd, 0, t.x * sd), up = DEP + .9 + R() * 1.2; const e = p.clone().addScaledVector(n, len); if (e.x > coast(e.z) - 2) continue; const q = [p.clone(), p.clone().addScaledVector(n, .7).setY(DEP + .2), p.clone().addScaledVector(n, 1.4).setY(up), e.setY(up)]; const cc = new THREE.CatmullRomCurve3(q, false, 'centripetal'); tube(cc, .10, 1, .4); br.push(cc);
      for (let k = 0; k < 2; k++) { if (R() < .25) continue; const f = .5 + k * .3, a = cc.getPointAt(f), w = (R() < .5 ? -1 : 1) * (1.6 + R() * 2.2); tube(new THREE.CatmullRomCurve3([a, a.clone().addScaledVector(t, w * .5), a.clone().addScaledVector(t, w)]), .055, 1, .2); } } } });
  const pm = new THREE.ShaderMaterial({ uniforms: { ...U, fogD: { value: .0043 }, fogC: { value: FOGC } }, vertexShader: `attribute vec2 aS;varying vec2 s;varying vec3 vN,vW;varying float vA;void main(){s=aS;vA=uv.y;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: NOISE + `varying vec2 s;varying vec3 vN,vW;varying float vA;uniform vec3 fogC;uniform float uT,uX,fogD;void main(){vec3 V=normalize(cameraPosition-vW);float nv=max(dot(normalize(vN),V),0.);float f=pow(clamp(1.-nv,0.,1.),2.);
     float fl=fbm(vec3(s.x*1.1-uT*3.4,vA*7.,2.));float pu=pow(.5+.5*sin(s.x*.42-uT*2.6),10.);vec3 c=mix(vec3(.01,.13,.55),vec3(.01,.50,.95),smoothstep(.25,.75,fl));
     c*=.45+.9*nv;c+=vec3(.04,.55,1.)*pu*(.9*s.y+.35)*(.4+nv);c+=vec3(.08,.5,1.)*f*.5;c+=vec3(.8,.95,1.)*pow(max(dot(reflect(-V,normalize(vN)),normalize(vec3(.3,1.,.2))),0.),30.)*.7;
     c*=mix(.62,1.0,s.y);float d=length(cameraPosition-vW);c=mix(fogC,c,exp(-pow(d*fogD,2.)));gl_FragColor=vec4(c,1.);}` });
  const strip = geos.map(g => { const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'aS']) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); return q; });
  const pipes = new THREE.Mesh(mergeGeometries(strip), pm); pipes.frustumCulled = false; S.add(pipes);
  // soft pools of light under each trunk main
  const hm = sm({ ...U }, VS, `varying vec2 vUv;uniform float uX;void main(){float v=(vUv.y-.5)*2.;gl_FragColor=vec4(vec3(.02,.28,.75)*exp(-v*v*7.)*(1.-v*v)*.50*uX,1.);}`, { side: 2 });
  ROADS.forEach((r, i) => { const m = new THREE.Mesh(ribbon(curve(r.p, 0), 9, -8.2 - i * .01, 160), hm); m.renderOrder = 2; S.add(m); });
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: VS, fragmentShader: NOISE + `varying vec3 vW;uniform float uT,uX;void main(){vec2 p=vW.xz;float n=fbm(vec3(p*.09,4.));float ct=abs(fract(n*9.)-.5);float l=smoothstep(.06+fwidth(n*9.),.0,ct-.0);vec2 g=abs(fract(p/8.)-.5);float gr=smoothstep(.5-fwidth(p.x/8.)*1.6,.5,max(g.x,g.y));
      float d=length(p-vec2(6.,2.));vec3 c=vec3(.010,.018,.040)*(.6+n)+vec3(.02,.12,.24)*l*.30*exp(-d*.012)+vec3(.02,.14,.28)*gr*.16;c=mix(c,vec3(.012,.022,.05),smoothstep(60.,170.,length(cameraPosition-vW)));gl_FragColor=vec4(c,1.);}` })); fl.position.y = -9; S.add(fl);
  // coverage rings with distance ticks
  const rg = sm({ ...U }, VS, `varying vec3 vW;uniform float uR,uX,uT;void main(){vec2 p=vW.xz-vec2(6.,2.);float d=length(p),a=atan(p.y,p.x),w=fwidth(d);float c=0.;for(int i=0;i<2;i++){float R=i==0?14.:70.;float on=smoothstep(R,R+3.,uR);float th=i==0?.10:.20;c+=on*smoothstep(th+w,th,abs(d-R))*1.1;float tk=step(.93,fract(a*(i==0?9.549:28.65)));c+=on*tk*smoothstep(.5+w,.5,abs(d-R-(i==0?.6:.9)))*.55;}gl_FragColor=vec4(vec3(.08,.62,1.)*c*uX*.85,1.);}`, { depthTest: false });
  const rr = new THREE.Mesh(new THREE.PlaneGeometry(170, 170).rotateX(-Math.PI / 2), rg); rr.position.set(6, .2, 2); rr.renderOrder = 30; S.add(rr);
  const km = [['10 km', 14, 5.5], ['50 km', 70, 11]].map(([t, r, s]) => { const m = label((g, w, h) => { g.font = `600 ${h * .62}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#02101f'; g.shadowBlur = 18; g.fillStyle = '#c9f1ff'; g.fillText(t, w / 2, h / 2); }, 512, 170, s); m.userData.r = r; m.userData.t = t; S.add(m); return m; });

  // --- camera: slow push over the bay, then a dive through the street to the main
  const L = DIVE.curve, p = L.getPointAt(DIVE.u), tg0 = L.getTangentAt(DIVE.u); let n = new V3(-tg0.z, 0, tg0.x); if (n.x < 0) n.negate();
  const off = (k, y, s = 0) => { const q = p.clone().addScaledVector(n, k).addScaledVector(tg0, s); return [q.x, y, q.z]; };
  const cp = track([[0, [92, 27, 84]], [2.4, [87, 38, 81]], [4.9, [72, 50, 70]], [6.35, off(24, 15, 2)], [7.5, off(6.5, -3.2, .3)], [8.6, off(3.9, -5.6, -.2)]]);
  const ct = track([[0, [0, 6, -4]], [2.4, [0, 0, 0]], [4.9, [2, -4, 4]], [6.3, [p.x, -4.5, p.z]], [7.5, [p.x, -5.9, p.z]], [8.6, [p.x, -6, p.z]]]);
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, .1, 1000);
  return { S, cam, focus: 0, ap: 0, update(t) {
    U.uT.value = t; FOGC.setRGB(.125, .066, .105).lerp(new THREE.Color().setRGB(.024, .032, .070), ss(1, 4.6, t)); const r = track([[1.0, 0], [5.6, 84], [7, 100]])(t)[0]; U.uR.value = r; U.uX.value = ss(1, 1.8, t); U.uRing.value = ss(1, 1.4, t) * (1 - ss(5.4, 6.2, t));
    cam.position.set(...cp(t)); cam.lookAt(...ct(t)); const fd = cam.position.distanceTo(new V3(...ct(t))); this.focus = fd; this.ap = lerp(.0055, .0028, ss(6, 7.5, t)); cam.updateMatrixWorld();
    km.forEach(m => { const a = -.62, r = m.userData.r; m.position.set(6 + (r > 20 ? -.62 * r : .67 * (r + 3)), r > 20 ? 6 : 1.5, 2 + (r > 20 ? -.785 * r : .74 * (r + 3))); m.quaternion.copy(cam.quaternion); m.material.opacity = ss(r + 1, r + 6, U.uR.value) * (1 - ss(5.2, 6, t)); });
    ground.visible = cam.position.y > -.5; } };
}
