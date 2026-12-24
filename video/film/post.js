import * as THREE from 'three';
const HF = THREE.HalfFloatType;
const V = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Post {
  constructor(r, w, h, samples = 4) {
    this.r = r; this.w = w; this.h = h;
    const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: HF, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.main = rt(w, h, { depthBuffer: true, samples }); this.main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.dof = rt(w / 2, h / 2); this.dof2 = rt(w / 2, h / 2); this.out = [rt(w, h), rt(w, h)];
    this.mip = []; for (let i = 1; i <= 7; i++) this.mip.push(rt(w >> i, h >> i)); this.up = this.mip.map((m) => rt(m.width, m.height));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const m = (fs, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 vUv;' + fs, uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])), depthTest: false, depthWrite: false });
    const COC = `uniform sampler2D tD;uniform float near,far,focus,ap,maxc,ns;float lz(vec2 u){float z=texture2D(tD,u).x*2.-1.;return 2.*near*far/(far+near-z*(far-near));}
      float coc(vec2 u){float z=lz(u);if(z<ns)return 0.;return clamp(ap*(z-focus)/z,-maxc,maxc);}`;
    const cu = { tD: null, near: .1, far: 1e3, focus: 10, ap: 0, maxc: .012, ns: 0 };
    this.mPre = m(`uniform sampler2D tC;${COC}void main(){vec3 c=min(texture2D(tC,vUv).rgb,vec3(14.));gl_FragColor=vec4(c,coc(vUv));}`, { tC: null, ...cu });
    this.mBlur = m(`uniform sampler2D tC;uniform float asp;void main(){vec4 c0=texture2D(tC,vUv);float mx=max(abs(c0.a),.0);
      // widest neighbouring blur lets near objects bleed outward
      for(int i=0;i<8;i++){float a=float(i)*.785;vec4 s=texture2D(tC,vUv+vec2(cos(a)/asp,sin(a))*.008);if(s.a<0.)mx=max(mx,-s.a);}
      vec3 acc=c0.rgb;float w=1.;for(int i=1;i<56;i++){float f=sqrt(float(i)/56.),a=float(i)*2.39996;vec2 o=vec2(cos(a)/asp,sin(a))*f*mx;vec4 s=texture2D(tC,vUv+o);
       float sc=abs(s.a);if(s.a>c0.a+.0004)sc=min(sc,abs(c0.a)*1.5);float k=smoothstep(f*mx-.0012,f*mx+.0004,sc);acc+=s.rgb*k;w+=k;}
      gl_FragColor=vec4(acc/w,mx);}`, { tC: null, asp: w / h });
    this.mDown = m(`uniform sampler2D tC;uniform vec2 px;uniform float first;vec3 s(float x,float y){return texture2D(tC,vUv+vec2(x,y)*px).rgb;}
      void main(){vec3 c=s(0.,0.)*.125+(s(-2.,-2.)+s(2.,-2.)+s(-2.,2.)+s(2.,2.))*.03125+(s(0.,-2.)+s(-2.,0.)+s(2.,0.)+s(0.,2.))*.0625+(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.))*.125;
      if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.35,1.6,l);c=min(c,vec3(9.));}gl_FragColor=vec4(c,1.);}`, { tC: null, px: new THREE.Vector2(), first: 0 });
    this.mUp = m(`uniform sampler2D tC,tB;uniform vec2 px;uniform float k;vec3 s(float x,float y){return texture2D(tC,vUv+vec2(x,y)*px).rgb;}
      void main(){vec3 c=(s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.)+2.*(s(0.,-1.)+s(-1.,0.)+s(1.,0.)+s(0.,1.))+4.*s(0.,0.))/16.;gl_FragColor=vec4(texture2D(tB,vUv).rgb+c*k,1.);}`, { tC: null, tB: null, px: new THREE.Vector2(), k: .85 });
    this.mComp = m(`uniform sampler2D tC,tF,tB;uniform float bloom;${COC}void main(){vec3 c=texture2D(tC,vUv).rgb;if(ap>0.){vec4 f=texture2D(tF,vUv);float a=max(abs(coc(vUv)),f.a);c=mix(c,f.rgb,smoothstep(.0010,.0026,a));}
      c+=texture2D(tB,vUv).rgb*bloom;gl_FragColor=vec4(c,1.);}`, { tC: null, tF: null, tB: null, bloom: .1, ...cu });
    this.mFin = m(`uniform sampler2D tA,tB;uniform float mixv,t,fade,expo,asp,H;
      float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b);}
      vec3 g(vec2 u){vec3 a=mixv<1.?texture2D(tA,u).rgb:vec3(0.);vec3 b=mixv>0.?texture2D(tB,u).rgb:vec3(0.);return mix(a,b,mixv);}
      void main(){vec2 q=vUv-.5;float r2=dot(q,q);vec2 o=q*r2*.0022;vec3 c=g(vUv);c.r=g(vUv+o).r;c.b=g(vUv-o).b;
      c*=expo;c*=1.-smoothstep(.12,.62,r2*1.25)*.62;c=clamp(aces(c),0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
      c=mix(c,c*c*(3.-2.*c),.14);float n=h(vec3(floor(vUv*vec2(asp,1.)*min(H,1440.)),floor(t*30.)))-.5;c+=n*.013;c+=(h(vec3(gl_FragCoord.xy,t))-.5)/255.;gl_FragColor=vec4(c*fade,1.);}`, { tA: null, tB: null, mixv: 0, t: 0, fade: 1, expo: 1, asp: w / h, H: h });
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  scene(i, scene, cam, o) {
    const r = this.r; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const set = (m) => { const u = m.uniforms; u.tD.value = this.main.depthTexture; u.near.value = cam.near; u.far.value = cam.far; u.focus.value = o.focus; u.ap.value = o.ap; u.ns.value = o.ns ?? 0; };
    if (o.ap > 0) { set(this.mPre); this.mPre.uniforms.tC.value = this.main.texture; this.pass(this.mPre, this.dof); this.mBlur.uniforms.tC.value = this.dof.texture; this.pass(this.mBlur, this.dof2); }
    let src = this.main; this.mip.forEach((m, k) => { const u = this.mDown.uniforms; u.tC.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = k ? 0 : 1; this.pass(this.mDown, m); src = m; });
    for (let k = this.mip.length - 2; k >= 0; k--) { const u = this.mUp.uniforms; u.tC.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.tB.value = this.mip[k].texture; this.pass(this.mUp, this.up[k]); src = this.up[k]; }
    set(this.mComp); const u = this.mComp.uniforms; u.tC.value = this.main.texture; u.tF.value = this.dof2.texture; u.tB.value = src.texture; u.bloom.value = o.bloom ?? .16; this.pass(this.mComp, this.out[i]);
  }
  final(mix, t, fade, expo) { const u = this.mFin.uniforms; u.tA.value = this.out[0].texture; u.tB.value = this.out[1].texture; u.mixv.value = mix; u.t.value = t; u.fade.value = fade; u.expo.value = expo; this.pass(this.mFin, null); }
}
