// The Turning Ground: a mirror of dark water over gold star geometry, twelve leaning monoliths, slow stone rings.
import * as THREE from 'three';
import { Soup, surf, noise3, ridge3, rng, sm, mix, M, TAU } from './kit.js';
import { stone } from './mats.js';
import { PALE, SLATE, DARK, stoneCol, column, slab, boulder, crystals, tint } from './parts.js';
import { shader, OVER } from './effects.js';
import { mesh, monolith } from './ground.js';
import { floatRock, isleMat } from './isles.js';
import { Lods, shadowOnly } from './lod.js';
const GOLD = [1.0, 0.72, 0.30], VIO = [0.55, 0.30, 1.0], ICE = [0.55, 0.75, 1.0];

export async function build(G, tex, out) {
  const C = G.layout.SANCTUM, F = G.layout.FINALE_SPOT, R = C.r, Y = C.y, scene = G.scene, phys = c => G.phys?.add(c), src = (x, y, z, c, k, rad) => G.lightvol?.addSource({ x, y, z, r: c[0] * k, g: c[1] * k, b: c[2] * k, rad });
  const body = new Soup(), mono = new Soup(), mir = new Soup(), shade = new Soup();
  // --- body of rock, kerb, arrival steps, prow ---
  const IP = out.isleParts; floatRock(body, C.x, Y - 0.04, C.z, R + 0.25, IP ? 15 : 46, 77, { nu: 84, nv: IP ? 14 : 30, top: false, taper: 0.8, drum: IP ? 0.25 : 0.10, moss: 0.6 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.3, k = 0.45 + 0.35 * ((i * 0.618) % 1); if (!IP) floatRock(body, C.x + Math.cos(a) * R * k, Y - 9 - (i % 3) * 3, C.z + Math.sin(a) * R * k, 5 + (i % 4), 24 + (i % 5) * 5, 100 + i, { nu: 16, nv: 11, top: false, taper: 0.9 }); crystals(body, C.x + Math.cos(a) * R * 0.8, Y - 11 - (i % 3) * 2, C.z + Math.sin(a) * R * 0.8, 4 + (i % 3) * 1.6, 5, 200 + i, i % 2 ? VIO : ICE, { dir: -1, glow: 0.9, lean: 0.8 }); if (i % 2) src(C.x + Math.cos(a) * R * 0.7, Y - 16, C.z + Math.sin(a) * R * 0.7, VIO, 2.2, 26); }
  body.add(surf(96, 6, (u, v) => { const a = u * TAU, k = Math.round(v * 6), r = [R - 0.55, R - 0.5, R + 0.1, R + 0.34, R + 0.36, R + 0.1, R - 0.4][k], y = [-0.02, 0.015, 0.02, -0.06, -0.5, -0.62, -0.9][k], n = 0.05 * noise3(Math.cos(a) * 14, k, Math.sin(a) * 14) * (k > 2 ? 2 : 0); return [Math.cos(a) * (r + n), y, Math.sin(a) * (r + n)]; }), M(C.x, Y, C.z), { col: stoneCol(tint(SLATE, 0.55), 0.6), surf: [0.15, -0.25, 0, 0] });
  const box = (x, y, z, w, h, d, seed, o = {}) => { body.add(slab(w, h, d, seed, 0.04), M(x, y - h / 2, z, o.yaw || 0), { col: stoneCol(tint(SLATE, 1.0), 0.6), surf: [0.25, -0.2, 0, 0], ...o }); phys({ type: 'box', x, y: y - h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, yaw: o.yaw || 0, surface: 'stone' }); };
  const zs = C.z + R; // south rim
  [0, 1, 2, 3].forEach(i => box(C.x, Y - 0.32 * (i + 1), zs + 0.2 + i * 0.75, 6.4 - i * 0.1, 1.2, 1.4, 300 + i)); box(C.x, Y - 1.6, zs + 4.6, 6.6, 1.4, 4.4, 310); floatRock(body, C.x, Y - 2.2, zs + 3.4, 3.7, 9, 55, { nu: 26, nv: 16, top: false }); 
  for (const e of [-1, 1]) { column(body, M(C.x + e * 2.6, Y - 1.7, zs + 5.8, e), e > 0 ? 3.6 : 5.4, 0.42, 70 + e, { broken: e > 0, moss: 0.3 }); phys({ type: 'cyl', x: C.x + e * 2.6, z: zs + 5.8, r: 0.5, y0: Y - 3, y1: Y + 3, top: 'none', noCam: true }); src(C.x + e * 2, Y + 0.5, zs + 5, GOLD, 0.7, 8); }
  const zn = C.z - R; // the prow: a blade of stone pointing at the gate
  [[5.2, 3.4, 0.4], [3.6, 3.2, -2.4], [2.2, 2.8, -5.0]].forEach(([w, d, o], i) => box(C.x, Y - 0.005 * i, zn + o, w, 1.0 + 0.1 * i, d, 320 + i, { glow: tint(GOLD, 1.1), surf: [0.05, -0.25, 1, 0], suv: (u, v, x, y, z, lx, ly) => [z / 0.6, ly > 0.3 ? lx / 0.6 + 0.5 : 4] }));
  body.add(surf(18, 16, (u, v) => { const a = u * TAU, t = v, w = mix(2.7, 0.15, t ** 0.8), n = 1 + (ridge3(Math.cos(a) * 1.3, t * 4, Math.sin(a) * 1.3, 4) - 0.5) * 0.5; return [Math.cos(a) * w * n, -0.5 - 9 * t, Math.sin(a) * w * 1.7 * n - 1.6 * (1 - t) + 3 * t]; }), M(C.x, Y, zn - 1.0), { col: stoneCol(SLATE, 0.5) });
  phys({ type: 'cyl', x: C.x, z: C.z, r: R, y0: Y - 5, y1: Y, top: 'flat', surface: 'water' }); phys({ type: 'cyl', x: C.x, z: C.z, r: R * 0.82, y0: Y - 14, y1: Y - 4, top: 'none' });
  // --- monoliths, with a second copy below the floor that becomes their reflection ---
  const N = 12, MR = R - 2.4, mono12 = []; for (let i = 0; i < N; i++) { const a = (i + 0.5) / N * TAU, h = 8.6 + 3.4 * ((i * 0.618 + 0.2) % 1), w = 2.3 + 0.9 * ((i * 0.37) % 1), d = 1.3, x = C.x + Math.sin(a) * MR, z = C.z + Math.cos(a) * MR, geo = monolith(h, w, d, i + 1.3, 22, 17), sg = 0.50;
    const o = { col: stoneCol(tint(SLATE, 0.85), 0.45), surf: (px, py, pz, nx, ny, nz, u, v) => [0.10, -0.12, 1, i / N], glow: tint(i % 3 === 1 ? ICE : GOLD, 2.6), suv: (u, v, px, py, pz, lx, ly, lz) => [ly / sg + i * 31, lx / sg + 0.5] };
    const lean = 0.10 + 0.05 * ((i * 0.77) % 1), mm = M(x, Y - 0.1, z, a + Math.PI, 1, -lean, (i % 2 ? 1 : -1) * 0.04); mono.add(geo, mm, o); shade.add(monolith(h, w, d, i + 1.3, 9, 5), mm, {}); mir.add(geo, new THREE.Matrix4().makeTranslation(0, 2 * Y, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1)).multiply(mm), o); mono12.push(new THREE.Vector3(x, h, z)); phys({ type: 'cyl', x, z, r: w * 0.46, y0: Y - 1, y1: Y + h * 0.9, top: 'none', noCam: true, surface: 'stone' });
    
    { const q = rng(i * 13 + 5), flip = new THREE.Matrix4().makeTranslation(0, 2 * Y, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1)), put = (geo, m, o2) => { mono.add(geo, m, o2); mir.add(geo, flip.clone().multiply(m), o2); }; // each stands in a worn socket, ringed by what it has shed in ninety years
      put(slab(w * 1.42, 0.5, d * 2.0, i + 40, 0.09, 2, 1.0), M(x, Y + 0.02, z, a + Math.PI), { col: stoneCol(tint(SLATE, 0.42), 0.6), surf: [0.35, -0.25, 0, 0] }); put(slab(w * 1.22, 0.5, d * 1.75, i + 60, 0.08, 2, 1.0), M(x, Y + 0.36, z, a + Math.PI, 1, -lean * 0.3), { col: stoneCol(tint(SLATE, 0.5), 0.6), surf: [0.25, -0.2, 0, 0] });
      for (let k = 0; k < 2; k++) { const b = a + Math.PI + (k < 1 ? -1 : 1) * (0.75 + 0.6 * q()), e = w * (0.85 + 0.35 * q()), s = 0.16 + 0.34 * q() * q(); put(boulder(i * 5 + k, 1), M(x + Math.sin(b) * e, Y + s * 0.25, z + Math.cos(b) * e, q() * 6, [s * 1.3, s, s]), { col: stoneCol(tint(SLATE, 0.6), 0.8), surf: [0.2, -0.2, 0, 0] }); } }
    if (i % 2 === 0) src(C.x + Math.sin(a) * (MR - 1.6), Y + 2.5, C.z + Math.cos(a) * (MR - 1.6), GOLD, 0.65, 10); }
  mir.add(surf(48, 8, (u, v) => { const a = u * TAU, r = (R + 0.1) * Math.sqrt(1 - v * v * 0.999); return [Math.cos(a) * r, -1 - 17 * v, Math.sin(a) * r]; }, { flip: true }), M(C.x, Y, C.z), { col: [0.004, 0.004, 0.008], surf: [0, 0.4, 0, 0] });
  // --- rings: ids 1..3 turn in the vertex shader ---
  const ring = (S, id, rad, w, h, segs, gap, seed, k = 1) => { const q = rng(seed); for (let i = 0; i < segs; i++) { const a0 = i / segs * TAU + q() * 0.06, a1 = (i + 1) / segs * TAU - gap * (0.5 + q()), nv = Math.max(4, Math.round((a1 - a0) * rad / 1.5)), off = (q() - 0.5) * 0.5;
      S.add(surf(10, nv + 2, (u, v) => { let t = (v * (nv + 2) - 1) / nv; const cap = t < 0 || t > 1; t = Math.max(0, Math.min(1, t)); const b = -u * TAU, c = Math.cos(b), s = Math.sin(b), e = 0.35, jag = (t === 0 ? -1 : t === 1 ? 1 : 0) * 0.10 * noise3(c * 2 + i, seed, s * 2), a = mix(a0, a1, t) + jag * gap * 2, x = Math.sign(c) * Math.abs(c) ** e * w / 2 * (cap ? 0.02 : 1), y = Math.sign(s) * Math.abs(s) ** e * h / 2 * (cap ? 0.02 : 1), n = 1 + 0.10 * noise3(a * rad * 0.7, y * 1.5, x * 1.5 + seed); return [Math.cos(a) * (rad + x * n), (y * n + off) * k, Math.sin(a) * (rad + x * n)]; }, { flip: k < 0 }), null, { id, col: stoneCol(tint(SLATE, 1.25), 0.5), surf: [0.35, -0.05, 1, i / segs], glow: tint(id === 2 ? ICE : GOLD, 1.7), suv: (u, v, x, y, z) => { const dr = Math.hypot(x, z) - rad, cs = h * 0.34; return [((v * (nv + 2) - 1) / nv * (a1 - a0) + a0) * rad / cs, Math.abs(dr) > w * 0.30 ? (y * k - off) / cs + 0.5 : 3]; } }); } };
  const uRing = { value: new THREE.Vector4() }, uTilt = { value: new THREE.Vector4(0.07, -0.13, 0.20, 0) }, uRingC = { value: new THREE.Vector3(0, 0, 0) }, uSeq = { value: 0 }, uSeqAll = { value: 0 };
  const rs = new Soup(); ring(rs, 1, 33.5, 1.7, 2.6, 13, 0.10, 5); ring(rs, 2, 40, 1.4, 2.0, 17, 0.14, 6); ring(rs, 3, 15, 0.8, 1.1, 9, 0.12, 7);
  // ring local space is centred on the plateau, so the object sits at the centre and the tilt pivots there. Heights per ring are baked after centring.
  const gR = rs.geometry({ ring: true }), pa = gR.attributes.position, ra = gR.attributes.aRing; for (let i = 0; i < pa.count; i++) pa.setY(i, pa.getY(i) + [0, -15, -27, 26][Math.round(ra.getX(i))]); gR.computeBoundingSphere(); gR.boundingSphere.radius += 6;
  const uShow = { value: 0 }, seqU = { uSeq, uSeqAll }, mBody = mesh(body.geometry(), stone(G, tex, {}), scene, {}), mMono = mesh(mono.geometry(), stone(G, tex, { seq: 1, uniforms: seqU }), scene, {}), mShade = shadowOnly(shade.geometry(), scene); mBody.name = 'sanctum-body'; mMono.name = 'monoliths'; // a tenth of the triangles throws the same shadow
  const mMir = mesh(mir.geometry(), stone(G, tex, { seq: 1, clip: 1, uniforms: { ...seqU, uClip: { value: new THREE.Vector4(C.x, C.z, R - 0.5, Y) } } }), scene, { recv: false });
  const mRing = new THREE.Mesh(gR, stone(G, tex, { ring: 1, seq: 1, uniforms: { ...seqU, uRing, uTilt, uRingC } })); mRing.position.set(C.x, Y, C.z); mRing.castShadow = false; mRing.name = 'sanctum-rings'; mMir.name = 'monoliths-mirror'; scene.add(mRing);
  // the belly is the sculpted isle rock at the scale of a mountain. Seen from the isles below, hidden once he stands on the mirror
  let belly = null; if (IP) { belly = new Lods(G, { geo: IP.geo, lod: IP.lod, mat: isleMat(G, IP.mat, { cut: true }), items: [M(C.x, Y - 3.2, C.z, 2.2, [R * 0.99, R * 0.80, R * 0.99])], aI: new Float32Array([...tint(VIO, 1.1), 0.4]), near: 90, far: 400, zMax: -330, name: 'sanctum-rock', keep: () => { const p = G.camera.position; return uShow.value > 0.01 && (p.y < Y + 0.4 || Math.hypot(p.x - C.x, p.z - C.z) > R + 0.5); } }); out.lods.push(belly); }
  // It condenses out of the haze as one veil: a constant-alpha blend over the finished sky, never a pattern of missing pixels. Solid again once it has arrived.
  const veil = [mBody, mMono, mRing, ...(belly ? belly.slots : [])], vm = [...new Set(veil.map(o => o.material))]; for (const m of vm) { m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.ZeroFactor; } let veiled = null;
  const setVeil = k => { const on = k < 0.999; if (on !== veiled) { veiled = on; for (const o of veil) o.renderOrder = on ? -3 : 0; for (const m of vm) { m.transparent = on; m.blendSrc = on ? THREE.ConstantAlphaFactor : THREE.OneFactor; m.blendDst = on ? THREE.OneMinusConstantAlphaFactor : THREE.ZeroFactor; } } for (const m of vm) m.blendAlpha = k; };
  out.tris += body.tris + mono.tris * 2 + rs.tris; Object.assign(out.info, { sanctumBody: body.tris, monoliths: mono.tris, rings: rs.tris });
  for (let i = 0; i < 5; i++) { const a0 = [0.62, 1.7, 2.55, 3.75, 5.35][i]; out.falls.push({ x: C.x, y: Y - 0.02, z: C.z, R: R + 0.3, arc: 0.10 + 0.05 * (i % 3), yaw: a0, h: 34 + i * 3, w: 1 }); }

  // --- THE FLOOR ---
  const uMono = { value: mono12.map(v => new THREE.Vector3(v.x, v.y, v.z)) }, uSpin = { value: 0 }, uGateOpen = out.uGateOpen, g = new THREE.CircleGeometry(R - 0.45, 96); g.rotateX(-Math.PI / 2); g.translate(C.x, Y, C.z);
  const fm = shader(G, { ...OVER, depthWrite: true, uniforms: { uMono, uSpin, uSeq, uSeqAll, uGateOpen, uDawnF: out.uDawnF || { value: 0 }, uC: { value: new THREE.Vector3(C.x, Y, C.z) }, uGateP: { value: new THREE.Vector3(G.layout.GATE.x, G.layout.GATE.y, G.layout.GATE.z) } }, vertexShader: 'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: FLOOR });
  const floor = mesh(g, fm, scene, { recv: false, order: 1 }); floor.name = 'mirror-floor'; out.tris += 96;

  // --- live reflections of the hero and the sage: the same skinned mesh drawn once more through a mirror matrix ---
  const mirM = new THREE.Matrix4().makeTranslation(0, 2 * Y, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1)), refl = []; let scan = 0;
  const addRefl = o => { if (!o || /^(reflection|mirror)/.test(o.name) || refl.some(r => r.src === o)) return; // the water module mirrors the hero too, never mirror a mirror
    let m; if (o.isSkinnedMesh) { m = new THREE.SkinnedMesh(o.geometry, o.material); m.bind(o.skeleton, o.bindMatrix); m.bindMode = 'detached'; m.updateMatrixWorld = () => {}; /* else three resets bindMatrixInverse every frame */ } else m = new THREE.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.visible = false; m.name = 'reflection'; scene.add(m); refl.push({ src: o, m }); };
  const find = () => { const roots = [G.player?.root || G.player?.object || G.player?.group || G.player?.mesh, G.creatures?.orun?.root || G.creatures?.orun?.object || G.creatures?.orun?.group || G.creatures?.orun?.mesh]; for (const r of roots) r?.traverse?.(o => { if (o.isMesh && !o.isInstancedMesh && !o.material?.transparent && o.geometry.attributes.position.count > 200) addRefl(o); }); if (G.player?.bones?.hips) scene.traverse(o => { if (o.isSkinnedMesh && o.skeleton.bones.includes(G.player.bones.hips)) addRefl(o); }); };
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

  let first = true, spinK = 1, manual = null, ang = 0; const p0 = [];
  out.sanctum = { get ringSpin() { return manual ?? spinK; }, set ringSpin(v) { manual = v; }, center: new THREE.Vector3(C.x, Y, C.z), monoliths: mono12, floor, setAll(k) { want = k; } }; let want = null;
  return {
    update(dt, t) {
      const target = manual ?? G.creatures?.orun?.spin ?? 1; spinK += (target - spinK) * (1 - Math.exp(-dt * 0.9)); ang += dt * spinK; const still = 1 - (out.calm || 0); uSpin.value = ang; uSeq.value = (ang * 0.16) % 1;
      const all = want ?? Math.max((out.uGateOpen?.value || 0) * 1.0, 1 - Math.min(1, spinK * 1.6)); uSeqAll.value += (all - uSeqAll.value) * (1 - Math.exp(-dt * 1.2));
      uRing.value.set((uRing.value.x + dt * still * (0.012 + 0.10 * spinK)) % TAU, (uRing.value.y - dt * still * (0.010 + 0.07 * spinK)) % TAU, (uRing.value.z + dt * still * (0.03 + 0.26 * spinK)) % TAU, 0);
      const cy = G.camera.position.y, cz = G.camera.position.z, near = cz < -440 && cz > -640; mMir.visible = near && cy > Y; mShade.visible = near && uShow.value > 0.9; floor.visible = cy > Y - 1 && uShow.value > 0.9;
      // from the fen this plateau would stand exactly in front of the gate. It condenses out of the haze as the light column carries him up.
      const wantS = cz < -352 || (cz < -335 && cy > 4) ? 1 : 0; uShow.value = first || cz < -400 ? wantS : uShow.value + Math.sign(wantS - uShow.value) * Math.min(Math.abs(wantS - uShow.value), dt / 4.5); first = false; setVeil(sm(0, 1, uShow.value)); mBody.visible = mRing.visible = mMono.visible = uShow.value > 0.01; out.uShow = uShow.value;
    },
    lateUpdate(dt, t) { const P = G.player, on = P && P.pos.z < -488 && P.pos.y > Y - 3 && G.camera.position.y > Y; if (on && (scan -= dt) <= 0) { scan = 1.5; find(); }
      for (const r of refl) { r.m.visible = on && shown(r.src); if (!r.m.visible) continue; r.src.updateWorldMatrix(true, false); r.m.matrixWorld.multiplyMatrices(mirM, r.src.matrixWorld); if (r.m.isSkinnedMesh) r.m.bindMatrixInverse.copy(r.src.matrixWorld).invert(); } },
  };
}

const FLOOR = /* glsl */`
varying vec3 vP; uniform vec3 uMono[12]; uniform float uSpin,uSeq,uSeqAll,uGateOpen,uDawnF; uniform vec3 uC,uGateP;
const float TAU_=6.2831853;
float aw; // pixel footprint in metres
float ln(float d,float w){ w*=.62; return smoothstep(w+aw,w-aw*.5,abs(d))*clamp(w/aw*1.6,.0,1.); }
// lines of star polygon {n/k} with outer radius R, turned by r0
float star(vec2 p,float n,float k,float R,float r0,float w){ float l=length(p); if(l>R+.2) return 0.; float a=atan(p.y,p.x)+r0,st=TAU_/n,h=R*cos(3.14159265*k/n),hw=R*sin(3.14159265*k/n),m=0.; a=mod(a,st)-st*.5; vec2 q=vec2(cos(a),sin(a))*l;
  for(float i=-3.;i<=2.;i++){ float t=(i+.5)*st; vec2 nn=vec2(cos(t),sin(t)); float d=dot(q,nn)-h,s=abs(dot(q,vec2(-nn.y,nn.x))); m=max(m,ln(d,w)*step(s,hw+.02)); } return m; }
float ring(float l,float r,float w){ return ln(l-r,w); }
vec2 rot(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
vec3 stars(vec3 d){ // reflected sky, own starfield so it never depends on the sky module
  vec3 c=vec3(0.); float m=max(d.y,.03); vec2 u=d.xz/(m+.55)*1.0; for(int i=0;i<3;i++){ float s=i==0?26.:i==1?47.:88.; vec2 q=u*s+float(i)*17.3,g=floor(q),f=fract(q)-.5; vec2 h=h22(g); float r=length(f-(h-.5)*.7),b=pow(h21(g+3.3),i==0?18.:14.); float tw=.7+.3*sin(uTime*(1.+3.*h.x)+h.y*40.); float px=max(fwidth(q.x),fwidth(q.y)); c+=clamp(1.5-px*2.2,0.,1.)*mix(vec3(.6,.8,1.),vec3(1.,.82,.6),h.x)*b*tw*exp(-r*r*(i==0?110.:70.))*(i==0?3.4:1.7); }
  float n=fb(u*2.3+4.),n2=fb(u*4.1+n*1.5); float band=exp(-(((u.x*.8+u.y*.35+.25*n-.2)*1.6)*((u.x*.8+u.y*.35+.25*n-.2)*1.6))); c+=vec3(.06,.04,.18)*pow(n2,3.)*1.2+vec3(.16,.12,.32)*band*n2*n*1.5+vec3(.008,.03,.05)*n*n; return c; }
void main(){
  vec2 p=vP.xz-uC.xz; float l=length(p); vec3 V=normalize(vP-cameraPosition); float dist=distance(vP,cameraPosition); aw=max(fwidth(p.x),fwidth(p.y))*.75+.002;
  // --- gold geometry, five counter-turning bands ---
  float s=uSpin; float g=0.,hot=0.; vec2 pa=rot(p,s*.10);
  if(l<5.2){ g=max(star(pa,8.,3.,4.6,0.,.035),star(rot(p,-s*.16),8.,2.,2.9,.39,.03)); g=max(g,star(rot(p,s*.3),12.,5.,1.5,0.,.02)); g=max(g,ring(l,4.72,.05)); hot=g*exp(-l*.35); }
  else if(l<12.6){ vec2 q=rot(p,-s*.055); g=max(star(q,12.,5.,12.2,0.,.045),star(q,12.,4.,12.2,.2618,.03)); g=max(g,max(ring(l,5.1,.03),ring(l,12.35,.06))); }
  else if(l<20.4){ vec2 q=rot(p,s*.035); float a=atan(q.y,q.x),st=TAU_/16.; float ac=mod(a,st)-st*.5; vec2 c=vec2(cos(ac)*l-16.45,sin(ac)*l); c=rot(c,-s*.12); // sixteen medallions
    g=max(star(c,8.,3.,2.9,0.,.032),ring(length(c),3.05,.035)); g=max(g,star(c,8.,2.,1.5,.39,.025)); float ab=mod(a+st*.5,st)-st*.5; vec2 e=vec2(cos(ab)*l,sin(ab)*l); g=max(g,ln(abs(e.y)-.10,.02)*step(length(c),4.4)*step(3.05,length(c))); g=max(g,max(ring(l,12.75,.03),ring(l,20.2,.06))); }
  else { float a=atan(p.y,p.x); g=max(ring(l,20.55,.03),ring(l,22.5,.05)); // carved words, then a rope of petals
    if(l<22.4&&l>20.7){ float b=a+s*.02; vec2 uv=vec2(b*21.5/1.35,(l-20.72)/1.62); vec2 i=floor(uv),f=fract(uv)-.5; float h1=h21(i),h2=h21(i+5.),h3=h21(i+9.); float d=abs(length(f-vec2(.1*(h1-.5),-.08))-mix(.14,.26,h2))+.4*smoothstep(.6,.75,cos(atan(f.y,f.x)+h3*6.3)); d=min(d,abs(f.x-.3*(h2-.5)+f.y*.3*(h3-.5))+.5*smoothstep(.34,.4,abs(f.y))); d=min(d,abs(f.y+.36)); d=min(d,abs(length(f-vec2(.32*(h3-.5),.36))-.03)); float k=ln(d*1.4,.045); g=max(g,k); float ph=fract(uSeq-a/TAU_+.25); hot+=k*(exp(-ph*6.)*1.5+.9*uSeqAll); }
    else { float st=TAU_/48.; float ac=mod(a-s*.02,st)-st*.5; vec2 q=vec2((l-25.)/2.3,ac*l/1.45); float d=(length(vec2(q.x,abs(q.y)+.62))-1.18)*1.3; g=max(g,ln(d,.04)); g=max(g,ln(length(q*vec2(1.6,2.4))-.42,.04)); g=max(g,ring(l,27.35,.05)); } }
  // --- dark polished stone ---
  float n=fb(p*.55),n2=fb(p*2.7+n*3.); vec3 st=mix(vec3(.010,.012,.022),vec3(.030,.034,.052),n2)*(.7+.6*n); float vein=smoothstep(.035,.0,abs(fb(p*.35+7.)-.47))*.6; st+=vec3(.03,.035,.055)*vein;
  // --- water film ---
  vec2 w=vec2(vn(p*1.3+uTime*.22),vn(p*1.3+9.-uTime*.19))-.5; w+=.5*(vec2(vn(p*3.7-uTime*.35),vn(p*3.7+5.+uTime*.3))-.5); vec2 rp=vec2(0.); vec2 pd=vP.xz-uPlayer.xz; float pr=length(pd)+1e-3; float nearY=exp(-abs(uPlayer.y-uC.y)*3.); float rr=sin(pr*9.-uTime*7.)*exp(-pr*1.1)*nearY; rp+=pd/pr*rr*1.6;
  for(int i=0;i<3;i++){ vec2 q=vP.xz-uPulse[i].xz; float d=length(q)+1e-3,k=d-uPulse[i].w; rp+=q/d*sin(k*4.)*exp(-k*k*.5)*uPulseAmp[i]*5.; }
  vec2 sw=vec2(-p.y,p.x)/max(l,1.); rp+=sw*sin(l*1.4-uSpin*1.1)*.10*smoothstep(1.,6.,l); // the turning drags the water with it
  float calm=1./(1.+dist*.03); vec3 N=normalize(vec3((w.x*.012+rp.x*.03)*calm,1.,(w.y*.012+rp.y*.03)*calm)); vec3 Rr=reflect(V,N); Rr.y=abs(Rr.y); float F=.05+.95*pow(max(1.-clamp(dot(-V,N),0.,1.),0.),4.); F=clamp(F*1.0+.12,0.,.96);
  // monoliths occlude the reflected sky
  float occ=0.; vec2 rd=Rr.xz/max(length(Rr.xz),1e-4); float up=Rr.y/max(length(Rr.xz),1e-4); for(int i=0;i<12;i++){ vec2 q=uMono[i].xz-vP.xz; float t=dot(q,rd); vec2 e=q-rd*t; occ=max(occ,step(0.,t)*smoothstep(1.15,.85,length(e))*smoothstep(uMono[i].y+.3,uMono[i].y-.3,t*up)); }
  vec3 sky=stars(Rr)*1.5+uFogCol2*.30*exp(-Rr.y*5.)+uFogCol*.12; float mo=max(dot(Rr,uMoonDir),0.); sky+=uMoonCol*(smoothstep(.99935,.99960,mo)*1.1+pow(mo,1400.)*.7+pow(mo,60.)*.06+pow(mo,8.)*.006);
  { float t=(uGateP.z-vP.z)/min(Rr.z,-1e-3); vec3 h=vP+Rr*t; vec2 q=vec2(h.x-uGateP.x,h.y-(uGateP.y+44.))/vec2(17.,42.); float d=length(q*vec2(1.,.92)); float seam=exp(-abs(q.x)*mix(22.,3.4,uGateOpen))*smoothstep(1.15,.2,abs(q.y)); vec3 pc=mix(vec3(.6,.4,1.2),vec3(.55,.8,1.5),smoothstep(-1.,1.,q.y)); sky+=pc*step(0.,t)*(seam*(.35+.9*uGateOpen)+uGateOpen*smoothstep(1.05,.65,d)*.45+uGateOpen*.35*exp(-max(d-1.,0.)*1.6)); sky+=uRiftCol*uRift*.12*pow(max(-Rr.z,0.),3.); }
  if(uDawnF>.001){ float h=clamp(Rr.y,0.,1.); vec3 day=mix(uFogCol2*.95,uFogCol*1.1,smoothstep(.0,.16,h)); day=mix(day,mix(uFogCol2,uSkyAmb*3.2,.45)*.8,smoothstep(.08,.7,h)); float so=max(dot(Rr,uMoonPos),0.); day+=uMoonCol*(pow(so,900.)*2.2+pow(so,40.)*.22+pow(so,6.)*.05); sky=mix(sky,day,uDawnF); } // the morning in the mirror
  sky*=1.-occ;
  // --- gold: metal under water. Reflects moon and stars, glows when the sage turns ---
  float glint=.55+.45*vn(p*6.+V.xz*9.); vec3 gold=vec3(1.,.66,.24); float turn=.5+.5*clamp(1.-uSeqAll,0.,1.); float sweep=exp(-4.*fract(uSeq-atan(p.x,p.y)/TAU_)); vec3 lit=gold*(.050*glint+.10*turn+.42*sweep*smoothstep(28.,8.,l)*(1.-.6*uSeqAll)+.34*uSeqAll+.9*hot)+gold*vwNear(vP)*.35+gold*vwRing(vP)*.9; lit+=gold*uMoonCol*pow(mo,14.)*.5;
  vec3 col=mix(st,vec3(0.),g*.8); vec3 amb=vwAmbient(vP,vec3(0.,1.,0.)); col=col*(uMoonCol*max(uMoonDir.y,0.)*.35+amb*1.4); col=col*(1.-F*.6)+lit*g*(1.-F*.45);
  if(uDawnF>.001){ // the morning on the floor: low gold light, a wet streak toward the sun, long soft shadows of the twelve stones and of him. Never runs before the dawn
    vec2 ld=uMoonDir.xz; float ll=max(length(ld),1e-3),tn=max(uMoonDir.y/ll,.02),sh=1.; ld/=ll; for(int i=0;i<13;i++){ bool me=i==12; vec2 q=(me?uPlayer.xz:uMono[me?0:i].xz)-vP.xz; float t=dot(q,ld),r=me?.27:1.05,top=me?1.85+(uPlayer.y-uC.y):uMono[me?0:i].y; vec2 e=q-ld*t; float w=.05+.022*max(t,0.); sh=min(sh,1.-step(me?-.15:-.5,t)*smoothstep(r+w,max(r-w,0.),length(e))*smoothstep(top+.4+.02*t,top-.4-.02*t,t*tn)*(me?smoothstep(14.,5.,t):1.)); }
    float az=max(dot(normalize(Rr.xz+1e-4),ld),0.); vec3 su=uMoonCol*smoothstep(.02,.12,uMoonDir.y)*uDawnF; col+=su*sh*((st*2.6+vec3(.050,.040,.032)*(.5+n))*(1.-g*.5)+gold*g*.22*glint+vec3(1.,.80,.55)*(pow(az,26.)*exp(-abs(Rr.y-uMoonPos.y)*7.)*.55+pow(az,5.)*.05)); sky*=mix(1.,.55+.45*sh,uDawnF); }
  col+=sky*F; float foot=exp(-pr*pr*7.)*nearY; col*=1.-.55*foot; col+=vec3(.25,.5,.8)*max(rr,0.)*.05*F*4.;
  float tr=F*(1.-.75*foot*0.); // how much of the mirrored geometry below shows through
  gl_FragColor=vec4(col,min(tr+.24,.95));
}`;
