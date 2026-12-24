import * as THREE from 'three';
export const C = { cyan: 0x19cfff, deep: 0x0a4cff, amber: 0xff9a14, red: 0xff2436, green: 0x16e08a, gold: 0xffc65a, navy: 0x050b18 };
export const col = h => new THREE.Color(h);
export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const back = (a, b, x) => { const t = clamp((x - a) / (b - a)) - 1, s = 1.3; return t * t * ((s + 1) * t + s) + 1; };
// Smooth keyed values: cubic Hermite with limited tangents, so the camera never overshoots.
export function track(keys) {
  const n = keys.length, T = keys.map(k => k[0]), V = keys.map(k => [].concat(k[1])), D = V[0].length;
  const M = V.map((v, i) => v.map((_, d) => {
    if (i === 0 || i === n - 1) return 0;
    const a = (V[i][d] - V[i - 1][d]) / (T[i] - T[i - 1]), b = (V[i + 1][d] - V[i][d]) / (T[i + 1] - T[i]);
    if (a * b <= 0) return 0;
    const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    return (w1 + w2) / (w1 / a + w2 / b);
  }));
  return t => {
    if (t <= T[0]) return V[0].slice(); if (t >= T[n - 1]) return V[n - 1].slice();
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u, o = [];
    for (let d = 0; d < D; d++) o.push((2 * u3 - 3 * u2 + 1) * V[i][d] + (u3 - 2 * u2 + u) * h * M[i][d] + (3 * u2 - 2 * u3) * V[i + 1][d] + (u3 - u2) * h * M[i + 1][d]);
    return o;
  };
}
export const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
// Patch a standard material: `color` edits diffuseColor / roughnessFactor, `glow` adds to totalEmissiveRadiance, `bump` returns a height.
export function patch(mat, U, { color = '', glow = '', bump = '', head = '', vhead = '', vert = '' }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vNW;varying vec4 vI;\n${vhead}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);vec3 nq=objectNormal;vO=position;vI=vec4(0.);
      #ifdef USE_INSTANCING
       wq=instanceMatrix*wq;nq=mat3(instanceMatrix)*(objectNormal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
       vO=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vI=vec4(instanceMatrix[3].xyz,length(instanceMatrix[1].xyz));
      #endif
      vW=(modelMatrix*wq).xyz;vNW=normalize(mat3(modelMatrix)*nq);${vert}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vO;varying vec3 vNW;varying vec4 vI;\n${NOISE}\n${Object.keys(U).map(k => { const v = U[k].value; return `uniform ${typeof v === 'number' ? 'float' : v.isColor ? 'vec3' : v.isVector2 ? 'vec2' : v.isTexture ? 'sampler2D' : 'vec3'} ${k};`; }).join('')}\n${head}
      ${bump ? `float bumpH(vec3 p){${bump}}` : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${color}`)
      .replace('#include <normal_fragment_maps>', bump ? `#include <normal_fragment_maps>
       {float bh=bumpH(vW);vec3 dx=dFdx(vW),dy=dFdy(vW);vec3 N=normalize(vNW);vec3 r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);
        vec3 g=sign(dt)*(dFdx(bh)*r1+dFdy(bh)*r2);vec3 nw=normalize(abs(dt)*N-g);normal=normalize((viewMatrix*vec4(nw,0.)).xyz);}` : '#include <normal_fragment_maps>')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nvec3 VV=normalize(cameraPosition-vW);float fres=pow(clamp(1.-abs(dot(normalize(vNW),VV)),0.,1.),3.);\n${glow}`);
  };
  mat.customProgramCacheKey = () => color + glow + bump + head + vert;
  return mat;
}
export function sm(U, vs, fs, o = {}) {
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: vs, fragmentShader: NOISE + fs, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
}
export const VS = `varying vec2 vUv;varying vec3 vW;varying vec3 vN;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
export function label(draw, w, h, sx, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sx * h / w), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, depthTest: o.depth ?? false, side: 2, fog: false }));
  m.material.color.setScalar(o.gain ?? 1.4); m.renderOrder = 50; m.userData = { c, g, tx }; return m;
}
export const FONT = 'Bahnschrift, "Segoe UI", sans-serif';
export const FOGC = new THREE.Color();
export function sky(U = {}) { 
  const m = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), new THREE.ShaderMaterial({ side: 1, depthWrite: false, uniforms: { uFog: { value: FOGC }, uSun: { value: new THREE.Vector3(-.8, .02, -.55).normalize() }, ...U }, vertexShader: `varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}`,
    fragmentShader: NOISE + `varying vec3 d;uniform vec3 uSun,uFog;void main(){vec3 r=normalize(d);float y=r.y;float s=max(dot(normalize(vec3(r.x,0.,r.z)),normalize(vec3(uSun.x,0.,uSun.z))),0.);
    vec3 c=mix(vec3(.030,.060,.135),vec3(.006,.012,.036),smoothstep(0.,.55,y));
    c+=vec3(.95,.34,.10)*exp(-max(y,0.)*13.)*(.07+.42*s*s*s);c+=vec3(.26,.10,.26)*exp(-max(y,0.)*4.5)*(.09+.22*s*s);
    float cl=fbm(vec3(r.xz/(y+.12)*1.3,2.));c+=vec3(.50,.20,.17)*smoothstep(.46,.85,cl)*exp(-max(y,0.)*5.)*(.10+.30*s*s);
    vec2 g=vec2(atan(r.x,r.z)*90.,y*140.);vec2 i=floor(g);float st=step(.988,h21(i))*smoothstep(.35,.0,length(fract(g)-.5));c+=st*vec3(.6,.75,1.)*smoothstep(.12,.45,y)*.9*h21(i+3.);
    c=mix(c,uFog,smoothstep(.10,-.035,y));gl_FragColor=vec4(c,1.);}` }));
  m.renderOrder = -100; m.frustumCulled = false; return m;
}
export function envMap(renderer) {
  const s = new THREE.Scene(); s.background = col(0x0a1222);
  const add = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(i), side: 2 })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  add(0xbfe2ff, 7, 0, 9, 4, 14, 3); add(0x3fbcff, 4, -9, 1, 5, 3, 7); add(0xffa060, 3.2, 9, 3, -3, 3, 6); add(0x88b8ff, 2.5, 3, 2, 10, 9, 1.2); add(0x1040a0, 2, 0, -9, 0, 12, 12);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, .03).texture; p.dispose(); return t;
}
