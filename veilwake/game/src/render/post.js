// HDR pipeline: scene (MSAA half float) -> bloom pyramid + light shafts -> one composite pass (sharpen, tone map, grade, vignette, grain, sRGB).
// The sky writes alpha 0 and everything solid writes alpha 1, so scene alpha is a free "open sky" mask for the shafts. No depth texture (see notes at the bottom).
import * as THREE from 'three';
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
// true for NaN and infinity. Tests the bits, because fast-math compilers (Metal) may drop x!=x and isnan()
const BAD = 'bool bad(vec3 c){ uvec3 b=floatBitsToUint(c)&0x7f800000u; return b.x==0x7f800000u||b.y==0x7f800000u||b.z==0x7f800000u; }';
const DOWN = /* glsl */`
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform float uFirst,uKnee;
${BAD}
vec3 S(vec2 o){ return clamp(texture2D(tSrc,vUv+o*uPx).rgb,vec3(0.),vec3(30.)); }
float L(vec3 c){ return dot(c,vec3(.25,.5,.25)); }
void main(){
 vec3 a=S(vec2(-2.,2.)),b=S(vec2(0.,2.)),c=S(vec2(2.,2.)),d=S(vec2(-2.,0.)),e=S(vec2(0.)),f=S(vec2(2.,0.)),g=S(vec2(-2.,-2.)),h=S(vec2(0.,-2.)),i=S(vec2(2.,-2.)),j=S(vec2(-1.,1.)),k=S(vec2(1.,1.)),l=S(vec2(-1.,-1.)),m=S(vec2(1.,-1.));
 vec3 o;
 if(uFirst>.5){ // Karis weighted groups: single hot pixels cannot flicker the whole screen
  vec3 g0=(j+k+l+m)*.25,g1=(a+b+d+e)*.25,g2=(b+c+e+f)*.25,g3=(d+e+g+h)*.25,g4=(e+f+h+i)*.25;
  float w0=.5/(1.+L(g0)*.6),w1=.125/(1.+L(g1)*.6),w2=.125/(1.+L(g2)*.6),w3=.125/(1.+L(g3)*.6),w4=.125/(1.+L(g4)*.6);
  o=(g0*w0+g1*w1+g2*w2+g3*w3+g4*w4)/(w0+w1+w2+w3+w4);
  o=max(mix(vec3(L(o)),o,1.35),vec3(0.)); float p=max(o.r,max(o.g,o.b)); o*=p*p/(p*p+uKnee)/(1.+max(p-6.,0.)*.12);        // no hard threshold, but dim light barely blooms so blacks stay clean; halos keep more colour than their source, and tiny glints cannot turn into white balls. uKnee: how bright a thing must be to glow (.5 at home, higher where sunlit ground must not turn into haze)
 } else o=e*.125+(a+c+g+i)*.03125+(b+d+f+h)*.0625+(j+k+l+m)*.125;
 gl_FragColor=vec4(bad(o)?vec3(0.):o,1.); }`;
const UP = /* glsl */`
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uPx; uniform vec3 uW;
#define T(x,y) texture2D(tSrc,vUv+vec2(x,y)*uPx).rgb
void main(){ vec3 c=T(-.75,-.5)+T(.5,-.75)+T(-.5,.75)+T(.75,.5); gl_FragColor=vec4(c*uW*.25,1.); }`;
const RAYS = /* glsl */`
varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uSun; uniform float uFirst,uAsp,uLen; uniform vec3 uTint;
void main(){ vec2 d=(uSun-vUv)*uLen; vec3 s=vec3(0.); float w=0.;
 for(int i=0;i<8;i++){ float t=(float(i)+.5)/8.; vec2 p=vUv+d*t; vec4 c=texture2D(tSrc,p); float k=1.-t*.55;
  if(uFirst>.5){ vec2 q=(p-uSun)*vec2(uAsp,1.); float g=exp(-dot(q,q)*8.); vec3 l=min(max(c.rgb,vec3(0.)),vec3(5.)); s+=(l*.8+uTint*.35)*(1.-clamp(c.a,0.,1.))*g*k; } else s+=c.rgb*k; w+=k; }
 gl_FragColor=vec4(s/w,1.); }`;
const COMP = /* glsl */`
varying vec2 vUv; ${BAD} uniform sampler2D tScene,tBloom,tRays; uniform highp float uTime; uniform vec2 uPx; uniform float uAsp,uExp,uBloom,uRays,uSat,uVig,uChroma,uSharp,uGrain,uFade,uLetter,uSplit,uCon; uniform vec4 uFlash; uniform vec3 uTint,uLift,uGamma,uGain,uShCol,uHiCol;
#define ENC(c) ((c)/(1.+max((c).r,max((c).g,(c).b))))
#define DEC(c) ((c)/max(1.-max((c).r,max((c).g,(c).b)),.02))
vec3 S(vec2 u){ return clamp(texture2D(tScene,u).rgb,vec3(0.),vec3(40.)); }
// log-logistic film curve: middle grey stays put, long soft shoulder, gentle toe
vec3 curve(vec3 x){ vec3 p=pow(max(x,vec3(1e-6)),vec3(1.36)); return p/(p+.442); }
float curve1(float x){ float p=pow(max(x,1e-6),1.36); return p/(p+.442); }
float hash(highp vec2 p){ highp vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
void main(){
 vec2 c=vUv-.5, r=c*vec2(uAsp,1.); float r2=dot(r,r);
 vec2 ca=c*r2*uChroma*.0035;
 vec3 e=ENC(S(vUv)); vec3 e1=ENC(S(vUv+vec2(uPx.x,0.)+ca)),e2=ENC(S(vUv-vec2(uPx.x,0.)-ca)),e3=ENC(S(vUv+vec2(0.,uPx.y)+ca)),e4=ENC(S(vUv-vec2(0.,uPx.y)-ca));
 // sharpen in a compressed range, limited by the neighbourhood so bright rims do not ring
 vec3 lo=min(e,min(min(e1,e2),min(e3,e4))),hi=max(e,max(max(e1,e2),max(e3,e4))); vec3 sh=clamp(e+(e*4.-e1-e2-e3-e4)*uSharp,lo-(hi-lo)*.12,hi+(hi-lo)*.12);
 // the same taps give the lens fringe at the edges of the frame
 float ck=clamp(r2*uChroma*.6,0.,1.); sh.r=mix(sh.r,(e1.r+e3.r)*.5,ck); sh.b=mix(sh.b,(e2.b+e4.b)*.5,ck);
 vec3 col=DEC(clamp(sh,0.,.976));
 vec3 bl=texture2D(tBloom,vUv).rgb; if(bad(col)) col=bl; // a broken pixel borrows its neighbourhood
 col=col*(1.-uBloom*.25)+bl*uBloom;                      // tools/bloomcheck.mjs proves this line reaches the screen
 if(uRays>.003) col+=texture2D(tRays,vUv).rgb*uRays;
 col=mix(col,uFlash.rgb*3.,uFlash.a);
 col*=uExp*uTint; col*=mix(1.,1./(1.+r2*1.9),uVig);
 // tone map: mostly on the peak channel so cyan stays cyan, a little per channel for a filmic bend, then a late walk to white
 float pk=max(col.r,max(col.g,col.b)),tp=curve1(pk); vec3 hp=col/max(pk,1e-5)*tp; col=mix(hp,curve(col),.28); col=mix(col,vec3(tp),smoothstep(2.5,26.,pk)*.8);
 col=pow(max(col,vec3(0.)),vec3(1./2.2));
 col=mix(col,col*col*(3.-2.*col),uCon); // print contrast: deepens shade without touching the ends
 float l=dot(col,vec3(.24,.66,.10)); col=mix(vec3(l),col,uSat);
 col+=(uShCol*(1.-l)*(1.-l)+uHiCol*l*l*(1.-l)*2.)*uSplit;
 col=pow(max(col*uGain+uLift*(1.-col),vec3(0.)),1./uGamma);
 float g=hash(gl_FragCoord.xy+fract(uTime*7.31)*vec2(311.7,183.3))+hash(gl_FragCoord.yx+fract(uTime*5.17)*vec2(127.1,269.5))-1.;
 col+=g*uGrain*(.35+.65*(1.-l)*smoothstep(0.,.12,l))+g*.0025;
 col*=1.-uFade; if(uLetter>0.) col*=step(uLetter*.115,vUv.y)*step(vUv.y,1.-uLetter*.115);
 gl_FragColor=vec4(clamp(col,0.,1.),1.); }`;
export async function init(G) {
  const r = G.renderer, gl = r.getContext(), V2 = THREE.Vector2, V3 = THREE.Vector3;
  // --- capabilities
  const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); gl.getExtension('OES_texture_float_linear');
  const type = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
  let maxS = 0; try { const a = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES); maxS = a?.length ? Math.max(...a) : 0; } catch { /* no info: no MSAA */ }
  let samples = Math.min(G.quality.msaa ?? 4, maxS);
  const opt = { type, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false };
  let scene = null, mips = [], ray = [], scale = G.quality.dpr;
  const makeScene = () => { scene?.dispose(); scene = new THREE.WebGLRenderTarget(8, 8, { ...opt, depthBuffer: true, samples, resolveDepthBuffer: false }); };
  const N = Math.max(3, Math.min(6, (G.quality.bloom || 5) + 1)); for (let i = 0; i < N; i++) mips.push(new THREE.WebGLRenderTarget(4, 4, opt)); for (let i = 0; i < 2; i++) ray.push(new THREE.WebGLRenderTarget(4, 4, opt));
  makeScene();
  // --- passes
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const quad = new THREE.Mesh(tri); quad.frustumCulled = false; const fs = new THREE.Scene(); fs.add(quad); fs.matrixWorldAutoUpdate = false;
  const mat = (frag, u, extra) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: frag, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...extra });
  const U = v => ({ value: v });
  const mDown = mat(DOWN, { tSrc: U(null), uPx: U(new V2()), uFirst: U(0), uKnee: U(0.5) }), mUp = mat(UP, { tSrc: U(null), uPx: U(new V2()), uW: U(new V3(1, 1, 1)) }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
  const mRay = mat(RAYS, { tSrc: U(null), uSun: U(new V2()), uFirst: U(1), uAsp: U(2), uLen: U(0.5), uTint: U(new THREE.Color()) });
  const C = { tScene: U(null), tBloom: U(null), tRays: U(null), uTime: G.U.uTime, uPx: U(new V2()), uAsp: U(2), uExp: U(1), uBloom: U(0.1), uRays: U(0), uSat: U(1), uVig: U(0.5), uChroma: U(1), uSharp: U(0.2), uGrain: U(0.03), uFade: U(0), uLetter: U(0), uSplit: U(1), uCon: U(0.3), uFlash: U(new THREE.Vector4()), uTint: U(new V3(1, 1, 1)), uLift: U(new V3()), uGamma: U(new V3(1, 1, 1)), uGain: U(new V3(1, 1, 1)), uShCol: U(new V3()), uHiCol: U(new V3()) };
  const mComp = mat(COMP, C);
  function pass(m, target) { quad.material = m; r.setRenderTarget(target); r.render(fs, cam); }
  // --- sizes. The canvas has a fixed density; only the scene target follows dynamic resolution
  const minScale = 0.7, OUT = { low: 1.35, med: 1.6, high: 2 };
  function sizes() {
    const w = G.size.w, h = G.size.h, dpr = Math.min(devicePixelRatio || 1, OUT[G.quality.name] || 2), k = Math.min(scale, dpr);
    r.setPixelRatio(dpr); r.setSize(w, h, false); const W = Math.max(16, Math.round(w * k / 2) * 2), H = Math.max(16, Math.round(h * k / 2) * 2);
    if (scene.width !== W || scene.height !== H) { scene.setSize(W, H); let a = W >> 1, b = H >> 1; for (const m of mips) { m.setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; } for (const m of ray) m.setSize(W >> 2, H >> 2); }
    P.width = W; P.height = H; C.uAsp.value = mRay.uniforms.uAsp.value = w / h;
  }
  // --- grade: multipliers on top of the zone look that sky.js blends (G.sky.look)
  const grade = { exposure: 1, bloom: 1, sat: 1, vignette: 1, rays: 1, tint: [1, 1, 1], chroma: 1, letter: 0, grain: 1 }, tweens = [], flash = { c: [1, 1, 1], a: 0, t: 0, d: 1 };
  const DEF = { exposure: 1.5, bloom: 0.16, sat: 1.05, con: 0.3, vig: 0.55, rays: 0.6, lift: [0.01, 0.014, 0.02], gamma: [1, 1, 1], gain: [1, 1, 1], sh: [0, 0.01, 0.025], hi: [0.02, 0.01, 0] };
  const a3 = (v, a) => v.set(a[0], a[1], a[2]), v = new V3(), wSpread = [1, 1.35, 1.25, 1.05, 0.95, 0.85], wNorm = (() => { let s = 0, w = 1; for (let i = 0; i < N; i++) { if (i) w *= wSpread[i]; s += w; } return 3.7 / s; })(); // the wide levels lead: air that glows, not outlines that blur. Same total on every tier
  function sunScreen(dir) { // direction -> uv + visibility 0..1 (fades out as it leaves the frame)
    v.copy(dir).multiplyScalar(500).add(G.camera.position).project(G.camera); const front = dir.dot(_f.set(0, 0, -1).transformDirection(G.camera.matrixWorld));
    mRay.uniforms.uSun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); const o = Math.max(Math.abs(v.x), Math.abs(v.y)); return front <= 0.05 ? 0 : Math.max(0, Math.min(1, (1.9 - o) / 0.8));
  }
  const _f = new V3();
  const P = G.post = {
    grade, fade: 0, sceneStats: { calls: 0, tris: 0, post: 0 }, hdr, depth: null, width: 0, height: 0, get target() { return scene; },
    // gradeTo({exposure:.8}, 2): eases grade fields. A new tween on a field replaces the old one
    gradeTo(obj, secs = 1) { for (const k in obj) { const from = Array.isArray(grade[k]) ? grade[k].slice() : grade[k]; if (from === undefined) continue; for (let i = tweens.length; i--;) if (tweens[i].k === k) tweens.splice(i, 1); if (secs <= 0) grade[k] = Array.isArray(from) ? obj[k].slice() : obj[k]; else tweens.push({ k, from, to: obj[k], t: 0, d: secs }); } },
    flash(color = [1, 1, 1], amount = 0.6, secs = 0.5) { flash.c = color; flash.a = Math.min(1, amount); flash.t = 0; flash.d = Math.max(0.05, secs); },
    scaleRes(f) { const n = Math.min(G.quality.dpr, Math.max(minScale, scale * f)); if (Math.abs(n - scale) > 0.01) { scale = n; sizes(); } return scale; }, get scale() { return scale; },
    setQuality(q) { if (typeof q === 'string') q = { low: { name: 'low', dpr: 1.0, msaa: 2 }, med: { name: 'med', dpr: 1.35, msaa: 4 }, high: { name: 'high', dpr: 1.7, msaa: 4 } }[q] || {}; Object.assign(G.quality, q); const s = Math.min(G.quality.msaa ?? 4, maxS); if (s !== samples) { samples = s; makeScene(); } scale = G.quality.dpr; sizes(); },
    render() {
      const info = r.info.render, L = G.sky?.look || DEF;
      G.sky?.preRender?.(); r.setRenderTarget(scene); r.render(G.scene, G.camera); const calls = info.calls, tris = info.triangles; P.sceneStats.calls = calls; P.sceneStats.tris = tris;
      // bloom
      const d = mDown.uniforms; d.uKnee.value = L.knee ?? 0.5; let src = scene; for (let i = 0; i < N; i++) { d.tSrc.value = src.texture; d.uPx.value.set(1 / src.width, 1 / src.height); d.uFirst.value = i ? 0 : 1; pass(mDown, mips[i]); src = mips[i]; }
      const ac = r.autoClear; r.autoClear = false; const u = mUp.uniforms; for (let i = N - 2; i >= 0; i--) { u.tSrc.value = mips[i + 1].texture; u.uPx.value.set(1 / mips[i + 1].width, 1 / mips[i + 1].height); const w = wSpread[i + 1]; u.uW.value.set(w, w, w); pass(mUp, mips[i]); } r.autoClear = ac;
      // shafts from the moon, or from the rift once it is the brighter one
      let ks = 0; const S = G.sky, rift = G.U.uRift.value; if (S?.moonDir) { const kr = S.riftDir ? Math.min(1, Math.max(0, rift * 1.6 - 0.15)) : 0; ks = sunScreen(kr > 0.4 ? S.riftDir : S.moonDir) * L.rays * grade.rays * (kr > 0.4 ? kr * 0.8 : 1 - kr); if (ks > 0.004) { const q = mRay.uniforms; if (kr > 0.4) q.uTint.value.copy(G.U.uRiftCol.value); else q.uTint.value.copy(G.U.uFogCol2.value).multiplyScalar(2); q.tSrc.value = scene.texture; q.uFirst.value = 1; q.uLen.value = 0.62; pass(mRay, ray[0]); q.tSrc.value = ray[0].texture; q.uFirst.value = 0; q.uLen.value = 0.085; pass(mRay, ray[1]); C.tRays.value = ray[1].texture; } }
      // composite
      C.tScene.value = scene.texture; C.tBloom.value = mips[0].texture; C.tRays.value ||= ray[1].texture; C.uPx.value.set(1 / scene.width, 1 / scene.height);
      C.uExp.value = L.exposure * grade.exposure; C.uBloom.value = L.bloom * grade.bloom * wNorm; C.uRays.value = ks; C.uSat.value = L.sat * grade.sat; C.uCon.value = L.con ?? 0.3; C.uVig.value = L.vig * grade.vignette; C.uChroma.value = grade.chroma; C.uGrain.value = 0.012 * grade.grain; C.uSharp.value = 0.12 + 0.12 * Math.min(1, Math.max(0, (r.getPixelRatio() / Math.max(0.5, scale)) - 0.9)); C.uFade.value = P.fade; C.uLetter.value = grade.letter;
      a3(C.uTint.value, grade.tint); a3(C.uLift.value, L.lift); a3(C.uGamma.value, L.gamma); a3(C.uGain.value, L.gain); a3(C.uShCol.value, L.sh); a3(C.uHiCol.value, L.hi);
      const fk = flash.t < flash.d ? flash.a * (1 - flash.t / flash.d) ** 2 : 0; C.uFlash.value.set(flash.c[0], flash.c[1], flash.c[2], fk);
      pass(mComp, null); P.sceneStats.post = info.calls - calls; info.calls = calls; info.triangles = tris; // stats readers see the scene pass only
    },
  };
  sizes();
  return {
    resize: sizes,
    update(dt) { flash.t += dt; for (let i = tweens.length; i--;) { const w = tweens[i]; w.t += dt; const k = Math.min(1, w.t / w.d), e = k * k * (3 - 2 * k); if (Array.isArray(w.from)) for (let j = 0; j < w.from.length; j++) grade[w.k][j] = w.from[j] + (w.to[j] - w.from[j]) * e; else grade[w.k] = w.from + (w.to - w.from) * e; if (k >= 1) tweens.splice(i, 1); } },
  };
}
// Why no depth texture: resolving a multisampled depth buffer means a full extra depth blit every frame, which is slow on Apple GPUs and has a history of Safari bugs.
// Water depth should come from the terrain height grid (G.terrain.grid) instead, which is exact and free. G.post.depth stays null.
