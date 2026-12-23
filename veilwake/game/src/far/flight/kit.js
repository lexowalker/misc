// Shared by all parts of the flight: where he is on the rail, one reef texture painted at load, the reef and coral materials, a compact geometry builder,
// and Stream: many instances along the rail, of which only those around him are in the buffer.
import * as THREE from 'three';
import { rng, noise3, fbm3, ridge3, sm, mix, TAU } from '../../world/structures/kit.js';
export { rng, noise3, fbm3, ridge3, sm, mix, TAU };
export const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const ADD = { ...PRE, blendDst: THREE.OneFactor };
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;

// ---------- the reef tile: 512 px, repeats. RG slope, B height, A polyp cells (bright rims, dark mouths) ----------
export async function reefTile(stage, S = 512) {
  const r = rng(4711), N = 23, cx = new Float32Array(N * N), cy = new Float32Array(N * N), cr = new Float32Array(N * N); for (let i = 0; i < N * N; i++) { cx[i] = r(); cy[i] = r(); cr[i] = r(); }
  const T = 8, h = new Float32Array(S * S), c = new Float32Array(S * S), n = (x, y, f, z) => { const u = x / T, v = y / T, g = (a, b) => noise3(a * f + z, b * f - z, z * 3.1); return (g(x, y) * (1 - u) + g(x - T, y) * u) * (1 - v) + (g(x, y - T) * (1 - u) + g(x - T, y - T) * u) * v; };
  const L = 64, lo = new Float32Array(L * L * 3); for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const x = i / L * T, y = j / L * T, k = (j * L + i) * 3; lo[k] = n(x, y, 0.9, 1.3); lo[k + 1] = n(x, y, 1.1, 7.7); lo[k + 2] = 1 - Math.abs(n(x, y, 1.7, 4.1)) * 2.6; }
  const low = (x, y, q) => { x *= L; y *= L; const a = Math.floor(x), b = Math.floor(y), f = x - a, g = y - b, at = (i, j) => lo[(((j % L + L) % L) * L + (i % L + L) % L) * 3 + q]; return (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g; };
  for (let j = 0; j < S; j++) { for (let i = 0; i < S; i++) {
    const u = i / S, v = j / S, w1 = low(u, v, 0), w2 = low(u, v, 1), rd = low(u, v, 2), px = u * N + w1 * 0.9, py = v * N + w2 * 0.9, gx = Math.floor(px), gy = Math.floor(py); let d1 = 9, d2 = 9, id = 0;
    for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const q = ((gy + b) % N + N) % N * N + ((gx + a) % N + N) % N, dx = gx + a + cx[q] - px, dy = gy + b + cy[q] - py, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; id = q; } else if (d < d2) d2 = d; }
    const e = d2 - d1, open = cr[id], ring = Math.exp(-(((d1 - 0.30) * 9) ** 2)) * (open > 0.35 ? 1 : 0.25), k = j * S + i; h[k] = 0.42 + 0.26 * w1 + 0.30 * Math.min(1, e * 1.6) * (0.4 + 0.6 * open) + 0.18 * ring - 0.22 * (open > 0.35 ? sm(0.24, 0.1, d1) : 0) + 0.16 * rd; c[k] = clamp(ring * 0.8 + 0.25 * sm(0.0, 0.5, e)); }
    if (!(j & 15)) await stage.slice(); }
  const o = new Uint8Array(S * S * 4), at = (a, b) => h[((b + S) % S) * S + (a + S) % S]; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (j * S + i) * 4; o[k] = clamp(128 + (at(i - 1, j) - at(i + 1, j)) * 640, 0, 255); o[k + 1] = clamp(128 + (at(i, j - 1) - at(i, j + 1)) * 640, 0, 255); o[k + 2] = clamp(at(i, j), 0, 1) * 255; o[k + 3] = c[j * S + i] * 255; }
  const t = new THREE.DataTexture(o, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.name = 'reef-tile'; return t;
}

// ---------- the wave tile: 256 px, repeats. RG slope, B height, A foam threads ----------
export async function waveTile(stage, S = 256) {
  const r = rng(99), W = Array.from({ length: 26 }, () => { const m = 1 + Math.floor(r() * r() * 13), a = r() * TAU; return [Math.round(Math.cos(a) * m), Math.round(Math.sin(a) * m), r() * TAU, 1 / (0.8 + m) ]; }).filter(w => w[0] || w[1]), h = new Float32Array(S * S), o = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) { for (let i = 0; i < S; i++) { let v = 0; for (const w of W) { const p = Math.sin((w[0] * i + w[1] * j) / S * TAU + w[2]); v += (1 - Math.abs(p)) * w[3] * 0.8 + p * w[3] * 0.4; } h[j * S + i] = v; } if (!(j & 15)) await stage.slice(); } let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const at = (a, b) => (h[((b + S) % S) * S + (a + S) % S] - lo) / (hi - lo); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const k = (j * S + i) * 4, v = at(i, j); o[k] = clamp(128 + (at(i - 1, j) - at(i + 1, j)) * 1100, 0, 255); o[k + 1] = clamp(128 + (at(i, j - 1) - at(i, j + 1)) * 1100, 0, 255); o[k + 2] = v * 255; o[k + 3] = 255 * sm(0.55, 0.95, v); }
  const t = new THREE.DataTexture(o, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.name = 'wave-tile'; return t;
}

// ---------- grey: where colour ends. uGrey = z where it starts, z where it is complete, amount, radius of the bloom that brings it back (0 = none) ----------
// uGloom = the ember far ahead: where it is, how much of the light it gives (0 = none, the land keeps the light of the sky). uWaveE = radius of a ring of its light that runs over the land, -, -, strength
export const DEAD = /* glsl */`uniform highp vec4 uGrey; uniform highp vec4 uBloomC; uniform highp vec4 uGloom,uWaveE;
vec3 fEmber(highp vec3 p,vec3 n,vec3 v){ highp vec3 d=uGloom.xyz-p; highp float l=length(d); d/=l; float nl=max(dot(n,d),0.); float rim=pow(max(1.-clamp(dot(n,v),0.,1.),0.),3.)*smoothstep(.1,.95,-dot(v,d)); highp float h=l-uWaveE.x; float w=uWaveE.w*exp(-h*h*(h>0.?.012:.0011)); return vec3(1.,.27,.062)*uGloom.w*((nl*1.15+.05+rim*1.5)*(2.5*exp(-l*.0064)+.03)+w*(.35+nl+rim)); }
// seen from above the ocean, what lies below its skin is hidden by it, up to the place where the ocean ends too. 0 hidden, 1 free
float fOver(highp vec3 p,highp vec3 e){ if(e.y<110.||p.y>110.) return 1.; highp float z=mix(e.z,p.z,(e.y-110.)/max(e.y-p.y,.01)); return smoothstep(-3990.,-4060.,z+9.*sin(p.x*.021)+5.*sin(p.x*.057+1.)); }
float fDead(highp vec3 p){ highp float w=22.*sin(p.x*.031+1.3*sin(p.x*.013+p.y*.02))+9.*sin(p.x*.11+p.y*.07)+6.*sin(p.y*.19+p.z*.05); float d=smoothstep(uGrey.x,uGrey.y,p.z+w)*uGrey.z; if(uBloomC.w>0.) d*=smoothstep(uBloomC.w-26.,uBloomC.w,distance(p,uBloomC.xyz)+w*.7); return d; }`;
export async function context(G, stage, { reef = true } = {}) {
  const L = stage.L, U = G.U, tile = reef ? await reefTile(stage) : null, wave = await waveTile(stage), u = v => ({ value: v }), q = { x: 0, y: 0, z: 0 }, streams = [];
  const F = { G, stage, L, THREE, tile, rail: L.RAIL, fl: L.FLIGHT, OY: L.OCEAN_Y, s: L.FLIGHT.curtain, v: 0, k: 0, pos: new THREE.Vector3(), tan: new THREE.Vector3(0, 0, -1), side: new THREE.Vector3(1, 0, 0), curv: 0, streams,
    uGrey: u(new THREE.Vector4(-3985, -4120, 1, 0)), uBloomC: u(new THREE.Vector4(0, 0, 0, 0)), uGloom: u(new THREE.Vector4(0, 40, -4770, 0)), uWaveE: u(new THREE.Vector4(0, 0, 0, 0)), uSeaY: u(0) };
  F.uni = { tReef: u(tile), tWave: u(wave), uGrey: F.uGrey, uBloomC: F.uBloomC, uGloom: F.uGloom, uWaveE: F.uWaveE, uSeaY: F.uSeaY };
  F.reef = o => reefMat(F, o); F.coral = (m, o) => coralMat(F, m, o); F.bone = () => boneMat(F); F.sky = () => G.env?.GLSL_SKY ? { glsl: G.env.GLSL_SKY + ' vec3 fSky(highp vec3 d,highp vec3 e){ return envSky(d,e); }', uniforms: G.env.skyUniforms } : { glsl: (G.mat.GLSL_FAR || 'float vwNetAt(highp vec2 q,highp float t){ return 1.; }') + ' vec3 fSky(highp vec3 d,highp vec3 e){ return vwFogColor(d); }', uniforms: G.mat.farUniforms || {} }; // what a mirror sees
  F.shader = ({ sky, ...o }) => new THREE.ShaderMaterial({ ...o, uniforms: { ...G.mat.commonUniforms(), ...(sky ? F.sky().uniforms : {}), ...F.uni, ...(o.uniforms || {}) }, fragmentShader: `precision highp float; ${G.mat.GLSL_COMMON} ${sky ? F.sky().glsl : ''} ${DEAD} uniform sampler2D tReef,tWave;\n${o.fragmentShader}` });
  F.mesh = (geo, mat, name, o = {}) => { const m = new THREE.Mesh(geo, mat); m.name = 'flight:' + name; m.matrixAutoUpdate = false; m.castShadow = !!o.shadow; m.receiveShadow = o.recv !== false; m.renderOrder = o.order || 0; if (o.free) m.frustumCulled = false; stage.add(m); return m; };
  const near = () => { const P = G.player?.pos; if (!P) return F.s; if (F.item.force >= 0) return F.item.force; const r = G.ride; if (r?.kind === 'flight' && r.s > 0) return r.s; let b = 1e18, s = F.s; for (let k = -8; k <= 12; k++) { const x = clamp(F.s + k * 3, 0, F.rail.len); F.rail.at(x, q); const d = (q.x - P.x) ** 2 + (q.y - P.y) ** 2 + (q.z - P.z) ** 2; if (d < b) { b = d; s = x; } } return b > 60 * 60 ? F.rail.near(P.x, P.y, P.z) : s; };
  const t2 = new THREE.Vector3(); F.item = { s: F.s, k: 0 }; if (stage.name === 'flight') stage.item('flight', F.item);
  F.wake = () => { const P = G.player?.pos;  F.s = P ? F.rail.near(P.x, P.y, P.z) : F.fl.curtain; for (const s of streams) s.reset(); };
  F.update = dt => { const s = near(), v = dt > 0 ? (s - F.s) / dt : 0; F.v += (clamp(v, 0, 60) - F.v) * Math.min(1, dt * 3); F.s = s; F.k = s / F.rail.len; F.item.s = s; F.item.k = F.k; F.rail.at(s, F.pos); F.rail.tan(s, F.tan); F.rail.tan(Math.min(F.rail.len, s + 12), t2); F.curv = (Math.atan2(t2.x, -t2.z) - Math.atan2(F.tan.x, -F.tan.z)) / 12; F.side.set(-F.tan.z, 0, F.tan.x).normalize(); };
  F.late = () => { for (const s of streams) s.frame(G.camera); };
  F.finish = async () => { for (const s of streams) s.done(); };
  return F;
}

// ---------- reef rock: triplanar tile at two scales, gardens on what looks up, light in the cracks, caustics near water ----------
// attributes: aC colour (square root) + open, aG glow (square root, up to 6) + garden
export function reefMat(F, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0, side: o.side ?? THREE.FrontSide });
  return F.G.mat.lit(m, { wet: 0.5, rim: 0.35, trans: 0.0, uniforms: { ...F.uni, ...(o.uniforms || {}) }, ...(o.lit || {}),
    vhead: 'attribute vec4 aC,aG; varying vec4 vC,vG;' + (o.vhead || ''), vert: `vC=vec4(aC.rgb*aC.rgb,aC.a); vG=vec4(aG.rgb*aG.rgb*6.,aG.a); ${o.vert || ''}`,
    head: `varying vec4 vC,vG; uniform sampler2D tReef,tWave; ${DEAD}`,
    surf: /* glsl */`{ highp vec3 p=vWPos; vec3 an=abs(vwN),tw=an*an; tw*=tw; tw/=tw.x+tw.y+tw.z; const float fs=${(o.scale || 0.115).toFixed(3)};
      vec4 a=texture2D(tReef,p.zy*fs),b=texture2D(tReef,p.xz*fs),c=texture2D(tReef,p.xy*fs); vec4 M=texture2D(tReef,(p.xz+p.yy*vec2(.7,.4))*fs*.21); vec4 t=a*tw.x+b*tw.y+c*tw.z; float h=t.b;
      vec3 g=tw.x*vec3(0.,a.g-.5,a.r-.5)+tw.y*vec3(b.r-.5,0.,b.g-.5)+tw.z*vec3(c.r-.5,c.g-.5,0.); normal=normalize(normal-mat3(viewMatrix)*g*${(o.bump ?? 1.5).toFixed(2)}); float fr0=exp(-distance(p,cameraPosition)*.016); ${o.pre || ''} vec3 wn=inverseTransformDirection(normal,viewMatrix);
      float dead=fDead(p), open=vC.a; float fr=exp(-distance(p,cameraPosition)*.016); vec3 alb=vC.rgb*mix(1.,mix(.45,1.45,h),.40+.60*fr)*mix(.65,1.35,M.b); alb=mix(alb,alb*vec3(1.35,1.2,1.1)+.03,t.a*.55);
      float up=smoothstep(.25,.75,wn.y+(M.b-.5)*.9+(h-.5)*.3)*vG.a; vec3 moss=mix(vec3(.020,.115,.085),vec3(.16,.045,.10),smoothstep(.42,.62,M.a+M.b*.35-.1)); moss=mix(moss,vec3(.17,.13,.035),smoothstep(.62,.8,h)*.5); alb=mix(alb,moss*(.5+1.1*h),up);
      alb*=mix(vec3(.34,.50,.56),vec3(1.),smoothstep(.0,.75,open)); // folds go to turquoise shade, never to black
      float cr=smoothstep(.36,.22,h)*(1.-up); vec3 em=vG.rgb*(.10+1.5*cr+.9*t.a*t.a*smoothstep(.35,.9,length(vG.rgb)))*(.8+.2*sin(uTime*.7+p.x*.13+p.z*.09)); em+=up*vec3(.05,.42,.36)*smoothstep(.55,.8,t.a)*(.10+.40*smoothstep(.55,.75,M.a))*(1.+3.*vwR);
      float l=dot(alb,vec3(.35,.5,.15)); vec3 ash=vec3(l*.55+.055)*vec3(1.,.985,.965)*(.75+.5*h)+smoothstep(.2,.8,wn.y)*.05; alb=mix(alb,ash*mix(1.,.34,uGloom.w),dead); em*=1.-dead; if(dead*uGloom.w>.004) em+=fEmber(p,wn,normalize(cameraPosition-p))*(ash+.02)*dead*(.55+.45*open);
      diffuseColor.rgb=alb; totalEmissiveRadiance+=em*uGlow; roughnessFactor=mix(mix(.72,.30,smoothstep(.62,.3,h)*(1.-up)),.95,dead); ${o.surf || ''} }`, ...(o.frag ? { frag: o.frag } : {}) });
}

// ---------- corals: the painted model, sixfold colour, thin tips that let light through ----------
// instance attribute aI: rgb colour of the flesh, w glow of tips and veins. A negative w means it grows out of a wall and bobs
export function coralMat(F, src, o = {}) {
  const m = src ? src.clone() : new THREE.MeshStandardMaterial({ roughness: 0.5 }); m.color.setRGB(1, 1, 1); m.metalness = 0; m.side = THREE.FrontSide;
  return F.G.mat.lit(m, { wet: 0.5, rim: 0.6, trans: 0.9, uniforms: { ...F.uni }, fade: o.fade,
    vhead: `attribute vec4 _mask,_aux,aI; varying vec4 vK,vI; varying vec3 vX; ${DEAD}`, vert: `vK=_mask; vX=vec3(_aux.xy,0.); vI=aI; { highp vec3 o0=vwM[3].xyz; float dq=fDead(o0), th=.16+.66*fract(sin(dot(o0.xz,vec2(12.9898,78.233)))*43758.5453), fl=(dq-th+.09)/.045; vX.z=smoothstep(th-.05,th+.05,dq); vI.w=abs(aI.w)*(1.-vX.z)*(1.+3.*exp(-fl*fl)); transformed*=fOver(o0,cameraPosition); } /* every coral goes out by itself, with a last flare */ { float sw=_mask.x*_mask.x; float ph=vwM[3].x*.21+vwM[3].z*.17; transformed.x+=sw*.22*sin(uTime*.9+ph+_aux.z*3.); transformed.z+=sw*.18*sin(uTime*.7+ph*1.7+_aux.z*5.); }`,
    head: `varying vec4 vK,vI; varying vec3 vX; uniform sampler2D tReef; ${DEAD}`,
    surf: /* glsl */`{ highp vec3 p=vWPos; float dead=max(fDead(p),vX.z*.9); vec3 tw=vwN*vwN; tw/=tw.x+tw.y+tw.z; vec4 ta=texture2D(tReef,p.zy*.27),tb=texture2D(tReef,p.xz*.27),tc=texture2D(tReef,p.xy*.27); float hh=ta.b*tw.x+tb.b*tw.y+tc.b*tw.z, fr=exp(-distance(p,cameraPosition)*.022); // polyps on the flesh, bark on the dead
      normal=normalize(normal-mat3(viewMatrix)*(tw.x*vec3(0.,ta.g-.5,ta.r-.5)+tw.y*vec3(tb.r-.5,0.,tb.g-.5)+tw.z*vec3(tc.r-.5,tc.g-.5,0.))*1.25*fr); float l=dot(diffuseColor.rgb,vec3(.4,.4,.2)); vec3 flesh=vI.rgb*(l*2.3+.02); float tip=smoothstep(.55,1.,vK.x)*max(vK.y,.35); vec3 alb=mix(flesh,mix(vI.rgb,vec3(1.,.95,.88),.72)*(.35+.6*l),tip); alb=mix(alb,vec3(.05,.42,.42),vK.z*.65); alb*=mix(.35,1.,smoothstep(0.,.8,vX.y))*mix(1.,.62+.76*hh,fr);
      vec3 em=mix(vI.rgb,vec3(1.,.9,.8),.35)*tip*tip*(.22+.5*vwR)*abs(vI.w)+vec3(.04,.75,.72)*vK.z*(.30+.12*sin(uTime*1.3-vK.w*7.+vVwPh*6.))*abs(vI.w); em+=vI.rgb*vX.x*(uSkyAmb*1.2+uMoonCol*.05)*1.1;
      vec3 wn=inverseTransformDirection(normal,viewMatrix); vec3 ash=mix(vec3(l*.40+.045)*mix(.6,1.3,hh),vec3(.36,.35,.342)*(.8+.4*hh),smoothstep(.12,.78,wn.y+(hh-.5)*.7)*(.4+.6*vX.y))*mix(.45,1.,smoothstep(0.,.7,vX.y)); diffuseColor.rgb=mix(alb,ash*mix(1.,.34,uGloom.w),dead); totalEmissiveRadiance=em*uGlow*(1.-dead); if(dead*uGloom.w>.004) totalEmissiveRadiance+=fEmber(p,wn,normalize(cameraPosition-p))*(ash+.02)*dead; roughnessFactor=mix(roughnessFactor*.75,.95,dead); }` });
}

// ---------- what stands dead on the grey land: ribs of giants, figures of ash. aI: x tone, y tiles for each metre
export function boneMat(F) {
  return F.G.mat.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), { wet: 0, rim: 0.3, trans: 0, uniforms: { ...F.uni }, vhead: 'attribute vec4 aI; varying vec4 vI;', vert: 'vI=aI;', head: `varying vec4 vI; uniform sampler2D tReef; ${DEAD}`,
    surf: /* glsl */`{ if(fOver(vWPos,cameraPosition)<.4) discard; highp vec3 p=vWPos*vI.y; vec3 tw=vwN*vwN; tw/=tw.x+tw.y+tw.z; vec4 ta=texture2D(tReef,p.zy),tb=texture2D(tReef,p.xz),tc=texture2D(tReef,p.xy),td=texture2D(tReef,(p.xz+p.yy*vec2(.6,.8))*.17); float hh=ta.b*tw.x+tb.b*tw.y+tc.b*tw.z;
      normal=normalize(normal-mat3(viewMatrix)*(tw.x*vec3(0.,ta.g-.5,ta.r-.5)+tw.y*vec3(tb.r-.5,0.,tb.g-.5)+tw.z*vec3(tc.r-.5,tc.g-.5,0.))*1.1); vec3 wn=inverseTransformDirection(normal,viewMatrix);
      vec3 ash=mix(vec3(.12,.116,.112)*mix(.5,1.4,hh)*mix(.6,1.3,td.b),vec3(.38,.37,.36),smoothstep(.15,.8,wn.y+(td.b-.5)*.9))*vI.x; diffuseColor.rgb=ash*mix(1.,.42,uGloom.w); totalEmissiveRadiance+=fEmber(vWPos,wn,normalize(cameraPosition-vWPos))*(ash+.03); roughnessFactor=.95; }` });
}

// ---------- geometry builder: position, normal (bytes), aC, aG ----------
const Q = { p: [0, 0, 0] };
export class Mass {
  constructor() { this.P = []; this.N = []; this.C = []; this.GL = []; this.I = []; }
  get tris() { return this.I.length / 3; }
  /* a grid of (nu + 1) x (nv + 1) points (nu points when closed). at(u, v) -> [x, y, z, extra...]; paint(e) with e {x,y,z,nx,ny,nz,u,v,d} sets e.c [r,g,b], e.o open, e.g [r,g,b], e.m garden */
  grid(nu, nv, at, paint, { close = false, flip = false } = {}) {
    const W = close ? nu : nu + 1, H = nv + 1, base = this.P.length / 3, P = new Float32Array(W * H * 3), D = new Array(W * H), N = new Float32Array(W * H * 3), ix = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const r = at(i / nu, j / nv), k = j * W + i; P[k * 3] = r[0]; P[k * 3 + 1] = r[1]; P[k * 3 + 2] = r[2]; D[k] = r[3]; }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = j * W + (i + 1) % (close ? nu : 1e9), c = a + W, d = b + W; if (flip) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
    for (let q = 0; q < ix.length; q += 3) { const a = ix[q] * 3, b = ix[q + 1] * 3, c = ix[q + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[c] - P[a], y2 = P[c + 1] - P[a + 1], z2 = P[c + 2] - P[a + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
    if (close) { let d = 0; for (let j = 0; j < H; j++) { let x = 0, y = 0, z = 0; for (let i = 0; i < W; i++) { const k = (j * W + i) * 3; x += P[k] / W; y += P[k + 1] / W; z += P[k + 2] / W; } for (let i = 0; i < W; i++) { const k = (j * W + i) * 3; d += N[k] * (P[k] - x) + N[k + 1] * (P[k + 1] - y) + N[k + 2] * (P[k + 2] - z); } } if (d < 0) { for (let k = 0; k < N.length; k++) N[k] = -N[k]; for (let q = 0; q < ix.length; q += 3) { const a = ix[q]; ix[q] = ix[q + 1]; ix[q + 1] = a; } } } // closed shapes always look outward
    const e = { c: [0.4, 0.3, 0.3], g: [0, 0, 0], o: 1, m: 0 }; for (let k = 0; k < W * H; k++) { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; e.x = P[k * 3]; e.y = P[k * 3 + 1]; e.z = P[k * 3 + 2]; e.nx = N[k * 3] / l; e.ny = N[k * 3 + 1] / l; e.nz = N[k * 3 + 2] / l; e.u = (k % W) / nu; e.v = Math.floor(k / W) / nv; e.d = D[k]; e.o = 1; e.m = 0; e.g[0] = e.g[1] = e.g[2] = 0; paint?.(e); this.P.push(e.x, e.y, e.z); this.N.push(e.nx, e.ny, e.nz); this.C.push(e.c[0], e.c[1], e.c[2], e.o); this.GL.push(e.g[0], e.g[1], e.g[2], e.m); }
    for (const i of ix) this.I.push(base + i); return this;
  }
  /* a limb along pts, radius rad(t), roughness by rough(nx, ny, nz, t) added to the radius */
  limb(pts, rad, nu, nv, paint, rough) {
    const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), f = c.computeFrenetFrames(nv, false), o = new THREE.Vector3(), n = new THREE.Vector3(); f.normals[0] && fixFrames(f);
    return this.grid(nu, nv, (u, v) => { const i = Math.round(v * nv), a = u * TAU; c.getPoint(v, o); n.copy(f.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)); const r0 = rad(v, a), x = o.x + n.x * r0, y = o.y + n.y * r0, z = o.z + n.z * r0, r = r0 + (rough ? rough(x, y, z, v, n) : 0); return [o.x + n.x * r, o.y + n.y * r, o.z + n.z * r, r / Math.max(r0, 0.01)]; }, paint, { close: true, flip: true });
  }
  geometry() {
    const n = this.P.length / 3, g = new THREE.BufferGeometry(), N = new Int8Array(n * 4), C = new Uint8Array(n * 4), E = new Uint8Array(n * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3));
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(this.N[i * 3 + k] * 127); C[i * 4 + k] = Math.round(255 * Math.sqrt(clamp(this.C[i * 4 + k]))); E[i * 4 + k] = Math.round(255 * Math.sqrt(clamp(this.GL[i * 4 + k] / 6))); } C[i * 4 + 3] = Math.round(255 * clamp(this.C[i * 4 + 3])); E[i * 4 + 3] = Math.round(255 * clamp(this.GL[i * 4 + 3])); }
    g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setAttribute('aG', new THREE.BufferAttribute(E, 4, true)); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.I), 1) : new THREE.BufferAttribute(new Uint16Array(this.I), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); this.P = this.N = this.C = this.GL = null; return g;
  }
}
function fixFrames() {}

// ---------- many things along the way. Items: {m: Matrix4, i: [r, g, b, w], x, y, z, r}. lods: [{geo, mat, upTo (metres), max}], nearest first ----------
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere();
export class Stream {
  constructor(F, name, lods, { far = 240, shadow = 0, recv = true, order = 0, extra = null, unit = 0 } = {}) { // unit: radius of the model at scale 1. With it the levels go by size on the screen: upTo = metres divided by the scale of the thing
    this.F = F; this.items = []; this.name = name; this.far = far; this.shadow = shadow; this.lods = lods; this.recv = recv; this.order = order; this.extra = extra; this.unit = unit; this.tick = 0; this.off = false; F.streams.push(this); this.last = new THREE.Vector3(1e9, 0, 0); this.lq = new THREE.Quaternion();
  }
  add(m, i, r) { const e = m.elements; this.items.push({ m, i, x: e[12], y: e[13], z: e[14], r, k: this.unit ? 1 / Math.max(0.05, r / this.unit) : 1, d: 0 }); }
  done() {
    const F = this.F, G = F.G; this.items.sort((a, b) => b.z - a.z); this.zs = new Float32Array(this.items.map(i => i.z)); this.cand = [];
    this.lods = this.lods.map((l, k) => { const n = Math.min(l.max || this.items.length, this.items.length) || 1, g = new THREE.BufferGeometry(); for (const a in l.geo.attributes) g.setAttribute(a, l.geo.attributes[a]); g.setIndex(l.geo.index); g.boundingSphere = l.geo.boundingSphere; const ai = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', ai);
      const o = new THREE.InstancedMesh(g, l.mat, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.count = 0; o.visible = false; o.castShadow = false; o.receiveShadow = this.recv; o.renderOrder = this.order; o.name = `flight:${this.name}${k}`; if (l.layer) o.layers.enable(l.layer); F.stage.add(o); return { ...l, o, ai, n }; });
  }
  reset() { this.last.set(1e9, 0, 0); }
  frame(cam) { // refill only when the view has moved enough: far fewer uploads, and the bounds are generous
    if (this.off || !this.zs) { if (this.zs) for (const l of this.lods) l.o.visible = false; return; } const c = cam.position; if (this.last.distanceToSquared(c) < 2.2 && this.lq.angleTo(cam.quaternion) < 0.05) return; this.last.copy(c); this.lq.copy(cam.quaternion);
    cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert())); const Z = this.zs, I = this.items, A = this.cand; A.length = 0; let a = 0, b = Z.length; const z0 = c.z + this.far; while (a < b) { const m = (a + b) >> 1; if (Z[m] > z0) a = m + 1; else b = m; }
    for (let i = a; i < I.length && Z[i] > c.z - this.far; i++) { const e = I[i], d = Math.sqrt((e.x - c.x) ** 2 + (e.y - c.y) ** 2 + (e.z - c.z) ** 2); if (d - e.r > this.far) continue; sp.center.set(e.x, e.y, e.z); sp.radius = e.r + 5; if (!fr.intersectsSphere(sp)) continue; e.d = (d - e.r * 0.7) * e.k; A.push(e); }
    A.sort(byD); let k = 0; for (const l of this.lods) { let n = 0; const M = l.o.instanceMatrix.array, T = l.ai.array; while (k < A.length && n < l.n && (A[k].d < l.upTo || l === this.lods[this.lods.length - 1])) { const e = A[k++]; e.m.toArray(M, n * 16); T.set(e.i, n * 4); n++; } l.o.count = n; l.o.visible = n > 0; if (n) { l.o.instanceMatrix.clearUpdateRanges(); l.o.instanceMatrix.addUpdateRange(0, n * 16); l.o.instanceMatrix.needsUpdate = true; l.ai.clearUpdateRanges(); l.ai.addUpdateRange(0, n * 4); l.ai.needsUpdate = true; } }
  }
}
const byD = (a, b) => a.d - b.d;
