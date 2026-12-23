// Gloamwood, root pass and fen: lanterns, logs, ruins, arch, songstones, bounce caps, shelf mushrooms, mesa, lift dais.
import * as THREE from 'three';
import { Soup, surf, part, opening, noise3, fbm3, ridge3, rng, sm, mix, M, TAU } from './kit.js';
import { stone, cache } from './mats.js';
import { PALE, DARK, SLATE, WOOD, stoneCol, column, drum, wall, slab, fungus, bracket, tuft, crystals, boulder, tube, tint } from './parts.js';
import { shader, ADD, MUL } from './effects.js';
import { Lods, Chunks, shadowOnly } from './lod.js';
import { arcade, drums } from './masonry.js';
const AMBER = [1.0, 0.50, 0.13], CYAN = [0.10, 0.95, 0.85], TEAL = [0.05, 0.75, 0.80], MAG = [0.95, 0.18, 0.75], VIO = [0.50, 0.25, 1.0], GOLD = [1.0, 0.72, 0.28], GREEN = [0.15, 0.95, 0.55], CORAL = [1.0, 0.36, 0.20];

// Ivy on the arch: the grade that ages the stone leaves the leaves black, so they get their green back, a waxy gloss and a little light through the blade
const IVY = '{ float iv=smoothstep(.10,.38,(diffuseColor.g-diffuseColor.r)/max(diffuseColor.g,.003)), lv=.6+.8*vwWarp(vWPos*vec3(1.3,2.1,1.3)); vec3 lf=diffuseColor.rgb*vec3(.8,1.15,1.1)+vec3(.003,.011,.008)*max(lv,.2); diffuseColor.rgb=mix(diffuseColor.rgb,lf,iv); roughnessFactor=mix(roughnessFactor,.5,iv); totalEmissiveRadiance+=iv*lf*vec3(.4,1.,.95)*(.10+1.3*vwNear(vWPos)+2.2*vwR); }';
// GLB material with a per-instance vec4 aI. emis: GLSL that edits totalEmissiveRadiance, vert: GLSL after begin_vertex
export function glbMat(G, mat, { emis = '', vert = '', head = '', vhead = '', uniforms = {}, key, lit = {} }) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aI; varying vec4 vI; varying vec3 vLP; ' + vhead).replace('#include <begin_vertex>', `#include <begin_vertex>\nvI=aI; vLP=position; ${vert}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vI; varying vec3 vLP; ${head}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emis}`);
  };
  G.mat.lit(mat, { wet: 0.5, rim: 0.2, ...lit }); return cache(mat, key);
}
// Where does this model glow? Weighted centre of vertices whose emissive texel is bright. Falls back to `def`.
export function glowCentre(p, def) {
  try { const img = p.mat.emissiveMap?.image; if (!img || !p.geo.attributes.uv) return def; const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data, U = p.geo.attributes.uv, P = p.geo.attributes.position, o = new THREE.Vector3(); let W = 0;
    for (let i = 0; i < P.count; i++) { const u = ((U.getX(i) % 1) + 1) % 1, v = ((U.getY(i) % 1) + 1) % 1, k = ((Math.min(S - 1, v * S | 0)) * S + Math.min(S - 1, u * S | 0)) * 4, l = ((d[k] + d[k + 1] + d[k + 2]) / 765) ** 3; if (l < 0.05) continue; W += l; o.x += P.getX(i) * l; o.y += P.getY(i) * l; o.z += P.getZ(i) * l; } return W > 0.5 ? o.divideScalar(W) : def; } catch { return def; }
}
const inst = (geo, mat, n, scene, { shadow = false, recv = true } = {}) => { const m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = shadow; m.receiveShadow = recv; scene.add(m); return m; };
export const mesh = (geo, mat, scene, { shadow = false, recv = true, order = 0 } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = recv; m.renderOrder = order; m.matrixAutoUpdate = false; scene.add(m); return m; };

export async function build(G, tex, out) {
  const L = G.layout, H = (x, z) => G.terrain ? G.terrain.height(x, z) : 0, src = s => G.lightvol?.addSource(s), wet = (x, z) => Math.max(H(x, z), L.WATER_Y), phys = c => G.phys?.add(c), ups = [], scene = G.scene;
  const glow = (x, y, z, c, k, rad) => src({ x, y, z, r: c[0] * k, g: c[1] * k, b: c[2] * k, rad });
  const [pLan, pArch, pStone, pBounce, lLan, lArch, lStone, lBounce] = (await Promise.all(['lantern', 'arch', 'songstone', 'bouncer', 'lantern_l', 'arch_l', 'songstone_l', 'bouncer_l'].map(n => G.assets?.model(n)))).map(part), lods = out.lods;
  const wood = new Chunks(3, (x, z) => z > -58 ? 0 : z > -118 ? 1 : 2), fkey = (x, z) => z < -325 && x > -25 ? 3 : x < -22 ? 0 : x > 28 ? 2 : z > -232 ? 1 : 4, fenHi = new Chunks(5, fkey), fenLo = new Chunks(5, fkey), fen = { add(g, m, o) { fenHi.add(g, m, o); fenLo.add(g, m, o); } };   // merged statics in chunks that cull on their own

  // ---------- LANTERNS ----------
  const N = L.LANTERNS.length, lan = out.lanterns = [], lit = new Float32Array(N * 4), kin = new Float32Array(N), uLit = { value: new Float32Array(16) };
  let lampAt = new THREE.Vector3(0, 2.0, 0);
  { let geo, mat;
    if (pLan) { lampAt = glowCentre(pLan, lampAt); geo = pLan.geo; const hk = (lampAt.y + 0.30).toFixed(3), lx = lampAt.x.toFixed(3), lz = lampAt.z.toFixed(3); // the lamp hangs from its hook and sways a little
      mat = glbMat(G, pLan.mat, { key: 'lantern', vhead: 'uniform highp float uTime;', vert: `{ float hk=max(0.,${hk}-position.y)*smoothstep(.24,.17,length(position.xz-vec2(${lx},${lz}))); transformed.x+=hk*.055*sin(uTime*1.35+vI.y*17.); transformed.z+=hk*.035*sin(uTime*1.05+vI.y*9.); }`, emis: 'totalEmissiveRadiance*=vI.x;', lit: { rim: 0.35, wet: 0.7 } }); if (mat.emissiveMap) mat.emissive.setRGB(1, 1, 1); }
    else { // stand-in: twisted iron-wood crook with a caged glass
      const S = new Soup(); S.add(tube([[0, 0, 0], [0.05, 0.8, 0], [-0.04, 1.7, 0], [0.02, 2.35, 0.05], [0.0, 2.62, 0.3], [0, 2.4, 0.52]], t => 0.085 * (1 - 0.6 * t), 8, 18, 0.5), null, { col: WOOD }); S.add(surf(8, 5, (u, v) => { const a = u * TAU, r = [0.02, 0.13, 0.15, 0.13, 0.08, 0.01][Math.round(v * 5)]; return [Math.cos(a) * r, 2.36 - v * 0.42, 0.52 + Math.sin(a) * r]; }), null, { col: [0.3, 0.2, 0.1], glow: AMBER.map(v => v * 2) }); S.add(slab(0.5, 0.2, 0.5, 3), M(0, 0.05, 0), { col: DARK, surf: [0.6, 0, 0, 0] });
      geo = S.geometry(); mat = stone(G, tex, { inst: 1 }); lampAt.set(0, 2.14, 0.52); }
    const mats = [];
    const halo = { p: [], a: [], i: [] }, q = new THREE.Vector3(), fl = [];
    L.LANTERNS.forEach(([x, z], i) => {
      const y = H(x, z) - 0.06; let best = 1e9, tx = 0, tz = 0; for (let s = 0; s < L.PATH.length - 1; s++) for (let k = 0; k <= 8; k++) { const px = mix(L.PATH[s][0], L.PATH[s + 1][0], k / 8), pz = mix(L.PATH[s][1], L.PATH[s + 1][1], k / 8), d = (px - x) ** 2 + (pz - z) ** 2; if (d < best) { best = d; tx = px; tz = pz; } }
      const mm = M(x, y, z, Math.atan2(tx - x, tz - z), 1.2, 0, (i % 2 ? 1 : -1) * 0.03); mats.push(mm); q.copy(lampAt).applyMatrix4(mm); fl.push(q.x, q.y, q.z); lan.push({ pos: q.clone(), lit: 0 }); lit[i * 4] = 0.35; lit[i * 4 + 1] = i * 0.37 % 1;
      phys({ type: 'cyl', x, z, r: 0.2, y0: y - 1, y1: y + 2.9, top: 'none', noCam: true }); glow(q.x, q.y - 0.15, q.z, AMBER, 1.5, 13);
      const base = halo.p.length / 3, n = 16, R = 6.5; for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) { const hx = q.x + (a / n * 2 - 1) * R, hz = q.z + (b / n * 2 - 1) * R; halo.p.push(hx, H(hx, hz) + 0.05, hz); halo.a.push((a / n * 2 - 1), (b / n * 2 - 1), i); } for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = base + b * (n + 1) + a; halo.i.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
    }); const LL = new Lods(G, { geo, lod: pLan && lLan?.geo, mat, items: mats, aI: lit, near: 15, cap: 1, far: 85, shadow: 26, name: 'lantern' }); lods.push(LL);
    // ground light: multiplies what is already on screen, so soil detail survives
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(halo.p, 3)); hg.setAttribute('aH', new THREE.Float32BufferAttribute(halo.a, 3)); hg.setIndex(halo.i);
    const hm = shader(G, { ...MUL, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12, uniforms: { uLit }, vertexShader: 'attribute vec3 aH; uniform float uLit[16]; varying vec2 vH; varying float vL; varying vec3 vP; void main(){ vH=aH.xy; vL=uLit[int(aH.z+.5)]; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 vH; varying float vL; varying vec3 vP; void main(){ float d2=dot(vH,vH); float a=pow(max(0.,1.-d2),2.)/(1.+d2*16.); float s=atan(vH.y,vH.x); a*=.82+.18*sin(s*6.+sin(uTime*1.3+vP.x)*.6)*smoothstep(.02,.3,d2); gl_FragColor=vec4(vec3(1.35,.36,.05)*a*vL*7.5,0.); }' });
    mesh(hg, hm, scene, { recv: false, order: 2 });
    // flame core + air glow, one billboard each
    const fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); fg.setIndex([0, 1, 2, 0, 2, 3]); fg.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(fl), 3)); fg.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: N }, (_, i) => i)), 1)); fg.instanceCount = N; fg.boundingSphere = new THREE.Sphere(new THREE.Vector3(3, 1, -68), 80);
    const fm = shader(G, { ...ADD, uniforms: { uLit }, vertexShader: 'attribute vec3 aP; attribute float aS; uniform float uLit[16]; varying vec2 vQ; varying float vL,vS; varying float vD; void main(){ vQ=position.xy; vS=aS; vL=uLit[int(aS+.5)]; vec4 v=viewMatrix*vec4(aP,1.); vD=length(v.xyz); v.xyz*=1.-.22/vD; v.xy+=position.xy*1.7; gl_Position=projectionMatrix*v; }',
      fragmentShader: `varying vec2 vQ; varying float vL,vS,vD; void main(){ vec2 q=vQ*1.7; float r=length(q); float t=uTime*2.2+vS*11.; vec2 f=q*vec2(9.5,5.2)+vec2((vn(vec2(q.y*5.-t*1.6,vS))-.5)*(1.1+q.y*6.),.25); f.x*=1.+max(f.y,0.)*1.1; float fl=smoothstep(1.,.25,length(f)); float core=smoothstep(.55,.0,length(f+vec2(0.,.25)));
        float air=exp(-r*2.4)*.28*smoothstep(1.7,1.0,r)+.03*pow(max(0.,1.-r/1.7),2.); vec3 c=vec3(1.,.42,.10)*fl*2.6*min(vL,1.4)+vec3(1.,.80,.45)*core*6.*min(vL,1.4)+vec3(1.,.45,.12)*air*vL; gl_FragColor=vec4(c*exp(-vD*uFog.x*.8)*smoothstep(1.4,4.5,vD),0.); }` });
    const f = mesh(fg, fm, scene, { recv: false, order: 6 }); f.name = 'lantern-flames';
    ups.push((dt, t) => { const p = G.player?.pos; let dirty = false; for (let i = 0; i < N; i++) { const o = lan[i], d = p ? Math.hypot(p.x - o.pos.x, p.z - o.pos.z) : 99; if (d < 16 && !kin[i]) { kin[i] = 1; G.ev.emit('lantern', i); } const want = kin[i]; o.lit += (want - o.lit) * (1 - Math.exp(-dt * (want ? 2.2 : 1))); const fk = 0.88 + 0.12 * Math.sin(t * 9.1 + i * 5) * Math.sin(t * 5.3 + i * 2) + 0.07 * Math.sin(t * 23 + i); uLit.value[i] = (0.16 + 0.84 * o.lit + 0.7 * o.lit * (1 - o.lit) * 4 * 0.5) * fk; lit[i * 4] = (0.35 + 2.4 * o.lit) * fk; dirty = true; } if (dirty) LL.touch(); });
    out.near.push([f, 0, -68, 150]);
  }

  // ---------- LOGS ----------
  L.LOGS.forEach((g, q) => {
    let y = 0; const c = Math.cos(g.yaw), s = Math.sin(g.yaw); for (let i = -3; i <= 3; i++) y += H(g.x + c * i, g.z - s * i) / 7; y += g.r * 0.5; phys({ type: 'log', x: g.x, z: g.z, y, len: g.len, r: g.r, yaw: g.yaw, surface: 'wood' });
    const m = M(g.x, y, g.z, g.yaw), jag = (a, k) => 0.16 + 0.42 * Math.max(0, noise3(Math.cos(a) * 2.6 + q * 4, Math.sin(a) * 2.6, k * 9)) + 0.12 * Math.sin(a * 7 + k);
    const bark = (x, a) => { const tw = a + x * 0.13; const rd = 1 - Math.abs(Math.sin(tw * 8 + 1.6 * noise3(x * 0.8, Math.cos(a) * 2, Math.sin(a) * 2 + q))); return 0.055 * (rd - 0.4) + 0.05 * noise3(x * 0.5 + q * 7, Math.cos(a) * 1.4, Math.sin(a) * 1.4); };
    const tp = (x, yy, z, lx, ly, lz) => [lx * 0.32, ly * 2.2, lz * 2.2];
    S1(surf(40, 30, (u, v) => { const a = u * TAU, x = mix(-g.len / 2 - jag(a, 1), g.len / 2 + jag(a, 2), v), r = g.r * (1 + bark(x, a)); return [x, Math.cos(a) * r, Math.sin(a) * r]; }), { col: (x, yy, z) => tint(WOOD, 0.55 + 0.9 * ridge3(x * 0.9, yy * 2.5, z * 0.9, 3)), surf: [0.95, 0.05, 0, 0], tp });
    for (const e of [-1, 1]) S1(surf(20, 5, (u, v) => { const a = u * TAU, R = [1, 0.8, 0.76, 0.72, 0.6, 0.01][Math.round(v * 5)] * g.r, d = [0, 0.05, 0.7, 1.4, 2.0, 2.2][Math.round(v * 5)]; return [e * (g.len / 2 + (v < 0.3 ? jag(a, e > 0 ? 2 : 1) * (1 - v * 2) : 0) - d), Math.cos(a) * R, Math.sin(a) * R]; }, { flip: e < 0 }), { col: (x, yy, z, nx, ny, nz, u, v) => tint([0.16, 0.10, 0.06], v < 0.3 ? 1 : 0.30), glow: (x, yy, z, nx, ny, nz, u, v) => tint(GREEN, 0.10 * sm(0.3, 0.8, v)), surf: [0, 0.1, 0, 0], tp });
    function S1(geo, o) { wood.add(geo, m, o); }
    const r = rng(q * 31 + 9), w = (lx, ly, lz) => [g.x + lx * c + lz * s, y + ly, g.z - lx * s + lz * c];
    for (let i = 0; i < 5; i++) { const lx = (r() - 0.5) * g.len * 0.95, a = (r() - 0.5) * 1.7, p0 = w(lx, Math.cos(a) * g.r * 0.9, Math.sin(a) * g.r * 0.9), p1 = w(lx + 0.5 * (r() - 0.5), Math.cos(a) * (g.r + 0.5), Math.sin(a) * (g.r + 0.5)), p2 = w(lx + 0.9 * (r() - 0.5), Math.cos(a) * (g.r + 0.6 + r() * 0.6) + 0.1, Math.sin(a) * (g.r + 0.8 + r() * 0.5)); if (Math.abs(lx) < 2.4) continue; wood.add(tube([p0, p1, p2], t => 0.13 * (1.1 - t) * g.r + 0.01, 7, 6, 0.5), null, { col: tint(WOOD, 0.8), surf: [0.8, 0, 0, 0] }); }
    for (let i = 0; i < 15; i++) { const side = r() > 0.5 ? 1 : -1, cl = Math.floor(r() * 3), lx = (cl - 1) * g.len * 0.30 + (r() - 0.5) * 1.6, an = 0.75 + r() * 0.7, p = w(lx, Math.cos(an) * g.r, side * Math.sin(an) * g.r); bracket(wood, ...p, g.yaw + (side > 0 ? 0 : Math.PI), 0.10 + r() * 0.17, cl === 1 ? AMBER : CYAN, 0.55); }
    for (let i = 0; i < 9; i++) { const lx = (r() > 0.5 ? 1 : -1) * (2.6 + r() * (g.len / 2 - 3)), a = (r() - 0.5) * 0.8; fungus(wood, ...w(lx, Math.cos(a) * g.r - 0.02, Math.sin(a) * g.r), 0.14 + r() * 0.22, r() > 0.3 ? CYAN : GREEN, q * 40 + i, 0.8); }
    glow(g.x, y + g.r + 0.3, g.z, CYAN, 0.30, 7); for (const e of [-1, 1]) glow(...w(e * (g.len / 2 + 0.3), 0, 0), GREEN, 0.22, 5);
  });

  // ---------- RUINS along the path ----------
  const pillar = (S, x, z, h, r, seed, o = {}) => { const y = H(x, z) - 0.25; column(S, M(x, y, z, seed, 1, o.rx || 0, o.rz || 0), h, r, seed, o); S.add(slab(r * 3.1, 0.42, r * 3.1, seed), M(x, y + 0.22, z, seed), { col: stoneCol(PALE, 0.7), surf: [0.9, 0, 0, 0] }); phys({ type: 'cyl', x, z, r: r * 1.22, y0: y - 1, y1: y + h, top: h < 1.4 ? 'flat' : 'none', surface: 'stone' }); };
  pillar(wood, 4.6, -12.5, 4.4, 0.46, 2.1); pillar(wood, -3.4, -14.5, 1.9, 0.46, 4.7); drum(wood, -4.8, H(-4.8, -11.6) + 0.3, -11.6, 0.7, 1.7, 0.44, 3);
  pillar(wood, -5.2, -33, 5.4, 0.5, 5.5, { rz: 0.05 }); pillar(wood, -16.4, -50, 3.0, 0.5, 6.3); drum(wood, 6.8, H(6.8, -69) + 0.32, -69, -0.5, 2.1, 0.46, 9);
  pillar(wood, -3.6, -77, 4.9, 0.5, 8.2, { rz: -0.06 }); pillar(wood, 3.0, -108, 2.4, 0.5, 1.4); pillar(wood, 11.4, -112.5, 5.8, 0.52, 7.7, { broken: false });
  wall(wood, M(-8.6, H(-8.6, -66) - 0.5, -66, 1.25, 1, 0, 0.05), 6.4, 4.8, 0.6, 5); phys({ type: 'box', x: -8.6, y: H(-8.6, -66) + 0.6, z: -66, hx: 3.2, hy: 1.6, hz: 0.42, yaw: 1.25, surface: 'stone' });
  for (const [x, z, h, s] of [[-3.1, -141, 3.4, 11], [1.0, -153.4, 2.2, 12]]) { const d = L.pathDist(x, z); if (d > 2.2) pillar(wood, x, z, h, 0.45, s); }

  // ---------- THE ARCH at the pass exit ----------
  // two of its sisters went down in the fen: [x, z, foot y, yaw, scale, lean x, lean z]
  const SUNK = [[12.6, -207, L.WATER_Y - 3.3, -0.62, 1.0, 0.10, -0.20], [17.5, -345, L.WATER_Y - 3.0, -0.8, 1.05, -0.08, 0.17]];
  { const ax = 0.55, az = -170.5, ay = H(ax, az) - 0.25, sc = 1.3; out.arch = new THREE.Vector3(ax, ay, az);
    if (pArch) {
      const op = opening(pArch.geo, { seedY: 0.3 }), b = pArch.geo.boundingBox; if (pArch.mat.emissiveMap) pArch.mat.emissive.setRGB(1, 1, 1);
      lods.push(new Lods(G, { geo: pArch.geo, lod: lArch?.geo, mat: glbMat(G, pArch.mat, { key: 'arch', emis: 'totalEmissiveRadiance*=.7*(1.+1.5*vwNear(vWPos)+2.*vwRing(vWPos));', lit: { rim: 0.35, surf: IVY } }), items: [M(ax, ay, az, 0, sc), ...SUNK.map(([x, z, y, yaw, k, rx, rz]) => M(x, y, z, yaw, k, rx, rz))], near: 24, cap: 1, far: 190, shadow: 34, name: 'arch' }));
      for (const [x, z, y, yaw, k, rx, rz] of SUNK) for (const e of [-1, 1]) { const v = new THREE.Vector3(e * 3, 3, 0).applyMatrix4(M(x, y, z, yaw, k, rx, rz)); phys({ type: 'box', x: v.x, y: v.y, z: v.z, hx: 0.85 * k, hy: 2.6 * k, hz: 0.9 * k, yaw, surface: 'stone' }); }
      const xl = op && !op.leak ? op.x0 : -2.3, xr = op && !op.leak ? op.x1 : 2.3, hz = (b.max.z - b.min.z) / 2 * sc * 0.8; for (const [a, c] of [[b.min.x, xl], [xr, b.max.x]]) phys({ type: 'box', x: ax + (a + c) / 2 * sc, y: ay + 3, z: az, hx: Math.max(0.2, (c - a) / 2 * sc), hy: 4, hz, yaw: 0, surface: 'stone' });
    } else for (const e of [-1, 1]) { pillar(wood, ax + e * 3.3, az, 7.5, 0.7, 20 + e, { broken: false }); wood.add(tube([[ax + e * 3.3, ay + 7.4, az], [ax + e * 2.9, ay + 9.4, az], [ax, ay + 11.2, az]], t => 0.6 - 0.25 * t, 10, 12, 0.2), null, { col: stoneCol(PALE), surf: [0.6, 0, 0, 0] }); }
    for (const [dx, dz, s] of [[-5.2, 1.5, 1.6], [5.6, 0.6, 1.9], [4.6, 3.0, 0.9], [-4.4, -2.2, 0.8]]) { const x = ax + dx, z = az + dz; wood.add(boulder(dx + 9, 3), M(x, H(x, z) + s * 0.2, z, dx, s), { col: stoneCol(SLATE), surf: [1, 0, 0, 0] }); }
    for (let i = 0; i < 16; i++) { const r = rng(i + 300), e = i % 2 ? 1 : -1, x = ax + e * (3.3 + r() * 1.6), z = az + (r() - 0.5) * 5; fungus(wood, x, H(x, z), z, 0.25 + r() * 0.5, r() > 0.5 ? TEAL : MAG, i, 0.8); }
    glow(ax - 3.4, ay + 1, az - 0.5, TEAL, 0.9, 10); glow(ax + 3.6, ay + 1, az - 0.5, MAG, 0.7, 10); }

  // ---------- FEN: drowned arcades and pillars, cut stone ----------
  const FW = L.WATER_Y, fwall = (x, z, yaw, rx, rz, o) => { const y = H(x, z) - 0.35, hs = Math.max(2.2, FW + (o.up ?? 2.5) - y), m = M(x, y, z, yaw, 1, rx, rz), piers = [], q = arcade(fenHi, m, { hs, piers, wl: FW - y, ...o }); arcade(fenLo, m, { hs, lo: true, wl: FW - y, ...o }); const p = new THREE.Vector3(); for (const [px, h] of piers) { p.set(px, 0, 0).applyMatrix4(m); phys({ type: 'box', x: p.x, y: y + h / 2, z: p.z, hx: (o.pw ?? 1.05) / 2 + 0.05, hy: h / 2, hz: 0.62, yaw, surface: 'stone' }); }
    for (let i = 0; i < 7; i++) { const r = rng(o.seed * 5 + i), lx = (r() - 0.5) * q.W, e = r() > 0.5 ? 1 : -1; p.set(lx, 0, e * (0.9 + r() * 0.7)).applyMatrix4(m); const g = H(p.x, p.z); if (g > FW - 1.2) fungus(fenHi, p.x, Math.max(g, FW - 0.15), p.z, 0.25 + 0.4 * r(), i % 3 ? TEAL : VIO, o.seed + i, 0.8); } };
  fwall(-10.8, -198, 0.5, 0.03, 0.03, { n: 3, seed: 21, fall: 2, rise: 1.9 }); fwall(-17, -262, 1.1, 0.02, 0.05, { n: 3, seed: 23, rise: 1.8, fall: 0 }); fwall(20, -238, -1.2, 0, -0.05, { n: 2, seed: 24, rise: 1.5, fall: 1 }); fwall(-15, -352, 0.9, 0.02, 0.03, { n: 3, seed: 25, rise: 1.6, fall: 1 });
  [[-6.6, -188, 4.6, 0.55, 31], [7.4, -191, 3.0, 0.55, 32], [-8.5, -215, 2.2, 0.55, 33], [9.8, -224, 5.6, 0.6, 34], [-46, -246, 4.4, 0.6, 35], [-52, -231, 2.6, 0.6, 36], [24, -254, 3.4, 0.55, 37], [-26, -290, 4.8, 0.6, 38], [-8, -345, 5.2, 0.6, 39], [8.4, -344.5, 6.4, 0.6, 40]].forEach(([x, z, h, r, s], i) => { const y = H(x, z) - 0.25; for (const lo of [false, true]) drums(lo ? fenLo : fenHi, M(x, y, z, s, 1, 0, (i % 3 - 1) * 0.06), h, r, s, { broken: i !== 9, lo }); phys({ type: 'cyl', x, z, r: r * 1.22, y0: y - 1, y1: y + h, top: 'none', surface: 'stone' }); });
  drum(fen, -4.8, H(-4.8, -203) + 0.25, -203, 0.9, 2.2, 0.5, 5); drum(fen, 6.2, H(6.2, -232) + 0.2, -232, -0.6, 2.4, 0.5, 6);

  // ---------- MESA ----------
  for (const m of L.MESAS) {
    const y0 = H(m.x, m.z) - 3, d = m.y - y0, rim = a => m.r + 0.12 + 0.3 * Math.abs(noise3(Math.cos(a) * 1.7, 4, Math.sin(a) * 1.7));
    fen.add(surf(60, 28, (u, v) => { const a = u * TAU, cx = Math.cos(a), cz = Math.sin(a), R = rim(a); if (v < 0.2858) { const k = Math.min(1, v * 3.5); return [cx * R * k, 0.03 * noise3(cx * k * 4, 0, cz * k * 4) * sm(1, 0.8, k), cz * R * k]; }
      const t = (v * 28 - 8) / 20, y = -d * t, st = ridge3(cx * 1.6, y * 0.42, cz * 1.6, 4), led = Math.abs(((y * 0.55 + 0.8 * noise3(cx * 2, 0, cz * 2)) % 1 + 1) % 1 - 0.5) * 0.5, r = R + sm(0, 0.05, t) * (-0.55 * st + 0.20 + led * 0.7) + 1.6 * t * t; return [cx * r, y - 0.25 * sm(0, 0.03, t), cz * r]; }), M(m.x, m.y, m.z), { col: (x, y, z) => tint(SLATE, (0.6 + 0.7 * ridge3(x * 0.4, y * 0.8, z * 0.4, 3)) * mix(0.6, 1.1, sm(L.WATER_Y, m.y, y))), surf: (x, y, z, nx, ny) => [ny > 0.5 ? 0.92 : 0.6, y < L.WATER_Y + 1 ? -0.3 : 0, 0, 0] });
    phys({ type: 'cyl', x: m.x, z: m.z, r: m.r, y0: y0 - 5, y1: m.y, top: 'flat', surface: 'stone' });
    const r = rng(5); for (let i = 0; i < 26; i++) { const a = r() * TAU, y = mix(L.WATER_Y + 1, m.y - 1, r()), R = m.r + 0.15; bracket(fen, m.x + Math.sin(a) * R, y, m.z + Math.cos(a) * R, a, 0.35 + r() * 0.75, i % 3 ? TEAL : VIO, 0.8); }
    for (let i = 0; i < 14; i++) { const a = r() * TAU, k = m.r * (0.78 + r() * 0.18); (i % 3 ? fungus : (S, x, y, z, s) => crystals(S, x, y - 0.1, z, s * 1.6, 4, i, VIO))(fen, m.x + Math.cos(a) * k, m.y, m.z + Math.sin(a) * k, 0.25 + r() * 0.4, i % 2 ? TEAL : MAG, i, 0.9); tuft(fen, m.x + Math.cos(a + 1) * k * 0.95, m.y, m.z + Math.sin(a + 1) * k * 0.95, 0.7, 0.42, 14, i); }
    for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.6; glow(m.x + Math.cos(a) * 9.6, m.y - 4, m.z + Math.sin(a) * 9.6, i ? TEAL : VIO, 1.1, 12); } glow(m.x, m.y + 2, m.z, TEAL, 0.7, 12);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + r(), R = m.r + 1.8 + r(), s = 1 + r() * 1.6; fen.add(boulder(i + 60, 2), M(m.x + Math.cos(a) * R, H(m.x + Math.cos(a) * R, m.z + Math.sin(a) * R) + 0.2, m.z + Math.sin(a) * R, i, s), { col: stoneCol(SLATE), surf: [0.9, 0, 0, 0] }); }
  }

  // ---------- LIFT DAIS ----------
  { const l = L.LIFT, g = Math.max(H(l.x, l.z), L.WATER_Y - 0.2), top = g + 1.25; out.liftBase = top;
    [[l.r + 2.4, 0.45], [l.r + 1.2, 0.85], [l.r, 1.25]].forEach(([r, h], i) => { fen.add(surf(64, 9, (u, v) => { const a = u * TAU, k = [0, 0.55, 0.80, 0.92, 0.98, 1, 1.01, 1.01, 1, 1.01][Math.round(v * 9)], y = [0, 0, 0, 0, 0, -0.03, -0.07, -0.16, -0.18, -2.2][Math.round(v * 9)], w = 1 + 0.006 * noise3(Math.cos(a) * 9, i, Math.sin(a) * 9); return [Math.cos(a) * r * k * w, y, Math.sin(a) * r * k * w]; }), M(l.x, g + h, l.z), { col: stoneCol(tint(PALE, 0.5), 0.8), surf: (x, y, z, nx, ny, nz) => [i === 2 ? 0.25 : 0.7, -0.2, i === 2 ? 1 : 0, 0], glow: i === 2 ? tint(GOLD, 1.2) : [0, 0, 0], suv: (u, v, x, y, z, lx, ly, lz) => i === 2 ? [u * 44, ly > -0.05 ? (Math.hypot(lx, lz) - r * 0.70) / (r * 0.15) : 6] : [0, -9] }); phys({ type: 'cyl', x: l.x, z: l.z, r, y0: g - 3, y1: g + h, top: 'flat', surface: 'stone' }); });
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.52, x = l.x + Math.cos(a) * (l.r + 1.75), z = l.z + Math.sin(a) * (l.r + 1.75); fen.add(surf(10, 9, (u, v) => { const b = u * TAU, t = 1 - v, rr = v < 0.1 ? 0.01 : 0.40 * (1 - 0.62 * t) * (1 + 0.1 * noise3(Math.cos(b) * 2 + i, t * 3, Math.sin(b) * 2)); return [Math.cos(b) * rr * 1.1 - 0.8 * t * t, 3.2 * t, Math.sin(b) * rr]; }), M(x, g + 0.3, z, -a), { col: stoneCol(PALE, 0.9), surf: [0.4, 0, 1, 0], glow: tint(GOLD, 1.5), suv: (u, v, px, py, pz, lx, ly, lz) => [ly / 0.34 + i * 7, lz / 0.34 + 0.5] }); phys({ type: 'cyl', x, z, r: 0.42, y0: g - 1, y1: g + 3.1, top: 'none', noCam: true }); }
    glow(l.x, top + 1.5, l.z, GOLD, 0.8, 12); }

  // ---------- SHELF MUSHROOMS ----------
  { const pal = [[TEAL, CYAN], [CYAN, GREEN], [TEAL, VIO], [MAG, VIO], [TEAL, CYAN], [VIO, MAG], [CYAN, TEAL]];
    const shelf = (S, s, i, lo) => { // lo: a third of the triangles, for the far view and for the shadow map
      const dome = 0.10 * s.r, y1 = s.y - dome, [A, B] = pal[i % pal.length], y0 = H(s.x, s.z) - 1.2, sr = s.r * 0.15 + 0.12, wob = (a, k) => noise3(Math.cos(a) * k + i * 5, i, Math.sin(a) * k), thick = 0.30 + s.r * 0.17;
      const R = a => s.r * (1.035 + 0.04 * Math.abs(wob(a, 1.3))), under = k => -0.34 - thick * (1 - k) ** 1.4; // underside height at normalised radius
      S.add(surf(lo ? 28 : 56, lo ? 11 : 21, (u, v) => { const a = u * TAU, c = Math.cos(a), z = Math.sin(a), Rm = R(a); let r, y; if (v < 0.62) { const k = (v / 0.62) ** 0.8; r = Rm * k; y = dome * (1 - Math.min(1, (r / s.r) ** 2)) + 0.03 * noise3(c * r * 1.3, i, z * r * 1.3) * sm(1, 0.7, k) * sm(0, 0.2, k); } else if (v < 0.76) { const k = (v - 0.62) / 0.14, b = k * Math.PI * 0.9; r = Rm + 0.13 * Math.sin(b); y = -0.17 * (1 - Math.cos(b)) - 0.10 * Math.abs(wob(a, 3)) * k; } else { const k = 1 - (v - 0.76) / 0.24; r = mix(sr * 0.9, Rm * 0.985, k); y = under(k); } return [c * r, y, z * r]; }), M(s.x, y1, s.z), {
        col: (x, y, z, nx, ny, nz, u, v) => { const k = v < 0.62 ? (v / 0.62) ** 0.8 : 1; return v < 0.72 ? [mix(0.020, 0.040, k) + A[0] * 0.022, mix(0.018, 0.030, k) + A[1] * 0.020, mix(0.030, 0.048, k) + A[2] * 0.026] : [0.10, 0.12, 0.13]; },
        glow: (x, y, z, nx, ny, nz, u, v) => { if (v < 0.62) { const k = v / 0.62; return tint(A, 0.012 + 0.34 * k ** 10); } if (v < 0.76) return tint(A, 0.62 - 0.35 * (v - 0.62) / 0.14); const k = 1 - (v - 0.76) / 0.24; return tint([mix(B[0], A[0], k), mix(B[1], A[1], k), mix(B[2], A[2], k)], 0.03 + 0.42 * (1 - k) ** 1.6); }, surf: (x, y, z, nx, ny, nz, u, v) => [v < 0.66 ? 1 : 0, 0, v < 0.62 ? 1 : 0.3, i / 7], suv: (u, v, x, y, z, lx, ly, lz) => [lx, lz] });
      // gills: real fins, bright near the stem, thinning toward the rim
      const G2 = lo ? 24 : 64, pos = [], uv = [], id = [], nr = []; for (let g = 0; g < G2; g++) { const a = (g + 0.5) / G2 * TAU, c = Math.cos(a), z = Math.sin(a), long = g % 2 === 0, Rm = R(a), base = pos.length / 3; for (let q = 0; q <= 4; q++) { const k = mix(long ? 0.12 : 0.45, 0.965, q / 4), r = mix(sr, Rm, k), y = under(k) + 0.02, dep = (0.06 + 0.30 * Math.sin(Math.min(1, (1 - k) * 1.5 + 0.06) * Math.PI * 0.62)) * (long ? 1 : 0.7); pos.push(c * r, y, z * r, c * r, y - dep, z * r); uv.push(k, 0, k, 1); nr.push(-z, 0, c, -z, 0, c); } for (let q = 0; q < 4; q++) { const b = base + q * 2; id.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gg.setIndex(id);
      S.add(gg, M(s.x, y1, s.z), { col: [0.13, 0.15, 0.17], glow: (x, y, z, nx, ny, nz, u, v) => { const k = (1 - u) ** 1.7 * 1.15 + 0.07; return tint([mix(A[0], B[0], 1 - u), mix(A[1], B[1], 1 - u), mix(A[2], B[2], 1 - u)], k * (0.45 + 0.75 * v)); }, surf: [0, 0.1, 0.2, i / 7] });
      // stem with ribs, flare and a torn skirt
      const top = y1 - 0.34 - thick, h = top - y0; S.add(surf(lo ? 10 : 26, lo ? 8 : 18, (u, v) => { const a = u * TAU, t = 1 - v, r = sr * (1 + 0.55 * sm(0.78, 1, t) + 0.75 * sm(0.32, 0, t) + 0.10 * noise3(Math.cos(a) + i, t * 3, Math.sin(a))) * (1 + 0.05 * Math.sin(a * 13 + t * 4)); return [Math.cos(a) * r, y0 + h * t + 0.1 * (v < 0.01), Math.sin(a) * r]; }), M(s.x, 0, s.z), { col: (x, y, z, nx, ny, nz, u, v) => tint([0.16 + B[0] * 0.03, 0.15 + B[1] * 0.02, 0.17 + B[2] * 0.03], 0.35 + 0.75 * (1 - v)), glow: (x, y, z, nx, ny, nz, u, v) => tint([mix(A[0], B[0], 1 - v), mix(A[1], B[1], 1 - v), mix(A[2], B[2], 1 - v)], 0.012 + 0.55 * (1 - v) ** 6 + 0.02 * v), surf: [0, 0, 0.9, i / 7], suv: (u, v) => [u * 9, v * h * 0.5] });
      const sk = y0 + h * 0.74; S.add(surf(lo ? 12 : 28, lo ? 2 : 4, (u, v) => { const a = u * TAU, r = sr * (1.02 + 1.35 * v), dr = v * v * sr * (1.3 + 0.7 * Math.sin(a * 5 + i) + 0.8 * noise3(Math.cos(a) * 3, i, Math.sin(a) * 3)); return [Math.cos(a) * r, sk - dr, Math.sin(a) * r]; }), M(s.x, 0, s.z), { col: [0.14, 0.15, 0.17], glow: (x, y, z, nx, ny, nz, u, v) => tint(A, 0.02 + 0.6 * v ** 7), surf: [0, 0, 0.6, i / 7], suv: (u, v) => [u * 12, v] });
      if (lo) return;
      phys({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: y1 - 0.4, y1, top: 'dome', dome, thin: true, surface: 'shroom' }); phys({ type: 'cyl', x: s.x, z: s.z, r: sr * 1.15, y0, y1: top, top: 'none' });
      const br = rng(i + 5); for (let q = 0; q < 4; q++) { const a = br() * TAU, y = mix(L.WATER_Y + 1, y1 - 2, br()); bracket(S, s.x + Math.sin(a) * sr * 1.05, y, s.z + Math.cos(a) * sr * 1.05, a, 0.3 + br() * 0.4, A, 0.9); }
      glow(s.x, y1 - 1.7, s.z, [mix(A[0], B[0], 0.4), mix(A[1], B[1], 0.4), mix(A[2], B[2], 0.4)], 2.0, 6 + s.r * 1.8); glow(s.x, s.y + 1.2, s.z, A, 0.22, s.r * 1.7);
    };
    const fm = flesh(G, '', tex), sh = new Soup(); for (const ids of [[0, 1, 2, 3], [4, 5, 6]]) { const hi = new Soup(), lo = new Soup(); let cx = 0, cz = 0; for (const i of ids) { const s = L.SHELVES[i]; shelf(hi, s, i, false); shelf(lo, s, i, true); shelf(sh, s, i, true); cx += s.x / ids.length; cz += s.z / ids.length; }
      const a = mesh(hi.geometry(), fm, scene), b = mesh(lo.geometry(), fm, scene); out.tris += hi.tris; out.swap.push([a, b, cx, cz, 46, -100]); out.shelfMeshes = [...(out.shelfMeshes || []), a]; } out.near.push([shadowOnly(sh.geometry(), scene), 30, -280, 75, -100]);
  }

  // ---------- BOUNCE CAPS ----------
  { const n = L.BOUNCERS.length, aI = new Float32Array(n * 4), sp = L.BOUNCERS.map(() => ({ x: 0, v: 0 })); let p = pBounce, mat, VS = 0, topY = 0.42, rimY = 0.22, gr = 1; // top profile: y = rimY + (topY - rimY)(1 - r^2)
    if (p) { const P = p.geo.attributes.position, bin = new Float32Array(20).fill(-1e9); for (let i = 0; i < P.count; i++) { const r = Math.hypot(P.getX(i), P.getZ(i)) * 20 | 0; if (r < 20) bin[r] = Math.max(bin[r], P.getY(i)); } const ang = new Float32Array(48); const yMax = Math.max(...bin); for (let i = 0; i < P.count; i++) if (P.getY(i) > yMax - 0.13) { const q = ((Math.atan2(P.getZ(i), P.getX(i)) / TAU + 1) % 1) * 48 | 0; ang[q] = Math.max(ang[q], Math.hypot(P.getX(i), P.getZ(i))); } gr = [...ang].filter(v => v > 0.4).sort((a, b) => a - b)[4] || 0.95; // scalloped rims: the collider uses the inner radius
      let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0; bin.forEach((y, i) => { const k = (i + 0.5) / 20 / gr; if (y < -1e8 || k > 0.97 || k < 0.06) return; const q = 1 - k * k; n++; sx += q; sy += y; sxx += q * q; sxy += q * y; }); const h = Math.max(0.02, (n * sxy - sx * sy) / (n * sxx - sx * sx || 1)); rimY = (sy - h * sx) / n; topY = rimY + h;
      for (const q of [p.geo, lBounce?.geo]) if (q) { const Q = q.attributes.position, Nn = q.attributes.normal; // settle the cap onto the collider's parabola, keeping a fifth of its own relief, so boots never sink or float
        for (let i = 0; i < Q.count; i++) { const k = Math.hypot(Q.getX(i), Q.getZ(i)) / gr; if (k > 1.12 || Nn.getY(i) < 0.15) continue; const y = rimY + h * (1 - k * k), d = Q.getY(i) - y; if (Math.abs(d) < 0.2) Q.setY(i, y + d * (0.2 + 0.8 * Math.max(0, (k - 1) / 0.12))); } Q.needsUpdate = true; } VS = 2.3; }
    else { const S = new Soup(); S.add(surf(48, 16, (u, v) => { const a = u * TAU; if (v < 0.6) { const k = v / 0.6; return [Math.cos(a) * k, 0.42 - 0.2 * k * k, Math.sin(a) * k]; } const k = (v - 0.6) / 0.4; return [Math.cos(a) * mix(1.03, 0.25, k), mix(0.16, -0.25, k), Math.sin(a) * mix(1.03, 0.25, k)]; }), null, { col: [0.12, 0.08, 0.10], glow: (x, y, z, nx, ny, nz, u, v) => tint(MAG, v < 0.6 ? 0.2 + 1.2 * (v / 0.6) ** 6 : 0.9), surf: [1, 0, 1, 0], suv: (u, v, x, y, z) => [x * 3, z * 3] }); p = { geo: S.geometry() }; }
    const wobV = 'float wr=length(position.xz); transformed.y*=1.-aI.x*(1.-.25*wr); transformed.xz*=1.+aI.x*.22; transformed.y+=aI.y*.10*sin(wr*9.-uTime*16.);';
    mat = pBounce ? glbMat(G, p.mat, { key: 'bouncer', vert: wobV, lit: { trans: 0.25, wet: 0.8, rim: 0.3, surf: BOUNCE } }) : flesh(G, wobV, tex);
    const items = []; out.bouncers = []; for (let i = 0; i < n; i++) aI[i * 4 + 3] = i * 0.27;
    L.BOUNCERS.forEach((b, i) => { const g = b.y ?? wet(b.x, b.z), sc = b.r / gr, vs = VS || sc, y0 = g + (VS ? -1.05 : 0.02), y1 = y0 + rimY * vs, dome = (topY - rimY) * vs; items.push(M(b.x, y0, b.z, i * 1.7, [sc, vs, sc])); const pos = new THREE.Vector3(b.x, y1 + dome, b.z);
      out.bouncers.push({ pos, r: b.r }); phys({ type: 'cyl', x: b.x, z: b.z, r: b.r, y0: g - 1, y1, top: 'dome', dome, thin: true, bounce: b.power, surface: 'shroom' }); glow(b.x, g + 0.7, b.z, CORAL, 1.5, 8 + b.r); });
    const BL = new Lods(G, { geo: p.geo, lod: pBounce && lBounce?.geo, mat, items, aI, near: 24, cap: 1, far: 230, shadow: 34, zMax: -100, name: 'bouncer' }); lods.push(BL);
    G.ev.on('bounce', at => { let k = -1, d = 25; out.bouncers.forEach((b, i) => { const q = b.pos.distanceToSquared(at?.isVector3 ? at : at?.pos || G.player.pos); if (q < d) { d = q; k = i; } }); if (k >= 0) sp[k].v = 11; });
    ups.push((dt) => { let on = false; sp.forEach((s, i) => { if (Math.abs(s.x) + Math.abs(s.v) > 1e-3) { const h = Math.min(dt, 0.02); for (let q = 0; q < 2; q++) { s.v += (-190 * s.x - 6.5 * s.v) * h; s.x += s.v * h; } on = true; } aI[i * 4] = Math.max(-0.5, Math.min(0.6, s.x)); aI[i * 4 + 1] = Math.min(1, Math.abs(s.v) * 0.05); aI[i * 4 + 2] = Math.min(1, Math.abs(s.v) * 0.12 + Math.abs(s.x)); }); if (on) BL.touch(); });
  }

  // ---------- SONGSTONES ----------
  { const n = L.STONES.length, aI = new Float32Array(n * 4), stones = out.stones = []; let geo, mat, w = 0.9; const COL = [[0.25, 0.95, 1.0], [0.85, 0.45, 1.0], [1.0, 0.78, 0.35]];
    if (pStone) { geo = pStone.geo; const P = geo.attributes.position; w = 0; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0.4 && P.getY(i) < 1.6) w = Math.max(w, Math.hypot(P.getX(i), P.getZ(i))); if (pStone.mat.emissiveMap) pStone.mat.emissive.setRGB(1, 1, 1); const ec = emberCentre(pStone, new THREE.Vector3(0, 3, 0)); out.info.ember = ec.toArray().map(v => +v.toFixed(2)); mat = glbMat(G, pStone.mat, { key: 'songstone', head: `const vec3 EC=vec3(${ec.toArray().map(v => v.toFixed(3)).join(',')});`, lit: { rim: 0.4, wet: 0.8 }, emis: IGNITE }); }
    else { const S = new Soup(); S.add(monolith(5, 1.5, 0.7, 3), null, { col: stoneCol(SLATE, 0.8), surf: [0.2, -0.1, 0, 0] }); geo = S.geometry(); mat = stone(G, tex, { inst: 1 }); }
    const items = [], kids = [], kidOf = [], SC = pStone ? 1.3 : 1; w *= SC;
    const sh = new THREE.InstancedBufferGeometry(), c0 = new THREE.CylinderGeometry(1, 0.42, 1, 28, 10, true); c0.translate(0, 0.5, 0); sh.index = c0.index; sh.attributes = { position: c0.attributes.position, normal: c0.attributes.normal, uv: c0.attributes.uv }; const aP = new Float32Array(n * 3), aK = new Float32Array(n), aC = new Float32Array(n * 3);
    L.STONES.forEach((s, i) => {
      const y = s.y ?? H(s.x, s.z), pos = new THREE.Vector3(s.x, y, s.z), yaw = [1.35, -0.35, 0.95][i]; items.push(M(s.x, y - (i === 1 ? 0.22 : 0.14), s.z, yaw, SC)); aI[i * 4 + 1] = i; aP.set([s.x, y, s.z], i * 3); aC.set(COL[i], i * 3);
      phys({ type: 'cyl', x: s.x, z: s.z, r: Math.min(1.5, w * 0.92), y0: y - 1, y1: y + 5 * SC, top: 'none', noCam: true, surface: 'stone' });
      const R = i === 1 ? 3.7 : 3.9, r = rng(i + 70), K = pStone && lStone ? 7 : 9; for (let k = 0; k < K; k++) { const a = k / K * TAU + 0.2 + i, x = s.x + Math.cos(a) * R, z = s.z + Math.sin(a) * R; if (i === 2 && Math.sin(a) > 0.85) continue; const gy = i === 0 ? H(x, z) : i === 1 ? y - 0.6 * (R / 6) ** 2 : y, h = 0.6 + r() * 0.95;
        if (K === 7) { kids.push(M(x, gy - 0.05 - 0.06 * h, z, Math.PI / 2 - a + (r() - 0.5) * 0.8, [h / 5, h / 5, h / 5], (r() - 0.5) * 0.22, (r() - 0.5) * 0.3)); kidOf.push(i, 0.12 + r() * 0.3); } // choir stones: the same carving, answering a moment later
        else fen.add(monolith(h, h * 0.62, h * 0.4, k + i * 9, 14, 7), M(x, gy - 0.12, z, -a - Math.PI / 2, 1, (r() - 0.5) * 0.3, (r() - 0.5) * 0.3), { col: stoneCol(SLATE, 1.2), surf: (px, py, pz, nx, ny, nz, u, v) => [0.55, 0, v > 0 ? 1 : 0, 0], glow: tint(COL[i], 1.1), suv: (u, v, px, py, pz, lx, ly, lz) => [ly / h * 3.2 + k * 3, lx / h * 3.2 + 0.5] }); phys({ type: 'cyl', x, z, r: h * 0.26, y0: gy - 1, y1: gy + h - 0.12, top: 'none', noCam: true, surface: 'stone' }); }
      const st = { pos, awake: false, k: 0, wake(silent) { if (st.awake) return; st.awake = true; if (silent) st.k = 1; const count = stones.filter(q => q.awake).length; G.ev.emit('stone', { i, count, silent: !!silent, pos }); } }; stones.push(st); glow(s.x, y + 2.8, s.z, COL[i], 0.7, 11);
    }); const SL = new Lods(G, { geo, lod: pStone && lStone?.geo, mat, items, aI, near: 26, cap: 1, far: 260, shadow: 34, zMax: -100, name: 'songstone' }); lods.push(SL);
    const kI = new Float32Array(kids.length * 4), KL = kids.length ? new Lods(G, { geo: lStone.geo, mat, items: kids, aI: kI, far: 48, zMax: -100, name: 'choir' }) : null; if (KL) lods.push(KL); for (let q = 0; q < kids.length; q++) kI[q * 4 + 1] = kidOf[q * 2];
    sh.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 3)); sh.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 3)); sh.setAttribute('aK', new THREE.InstancedBufferAttribute(aK, 1).setUsage(THREE.DynamicDrawUsage)); sh.instanceCount = n; sh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 30, -285), 110);
    const sm2 = shader(G, { ...ADD, side: THREE.DoubleSide, vertexShader: 'attribute vec3 aP,aC; attribute float aK; varying vec3 vN,vW,vC; varying vec2 vU; varying float vK; void main(){ vK=aK; vC=aC; vU=uv; vec3 q=position; q.xz*=1.25+1.4*q.y; q.y*=56.*smoothstep(0.,1.,aK); vW=q+aP; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }',
      fragmentShader: 'varying vec3 vN,vW,vC; varying vec2 vU; varying float vK; void main(){ vec3 V=normalize(cameraPosition-vW); float f=abs(dot(normalize(V*vec3(1.,.0,1.)+1e-5),normalize(vN))); float h=vU.y; float st=.55+.6*vn(vec2(vU.x*22.+uTime*.05,h*2.5-uTime*.22))+.35*vn(vec2(vU.x*60.,h*7.-uTime*.5)); float a=pow(f,2.4)*st*pow(max(1.-h,0.),1.6)*smoothstep(0.,.03,h)*vK; gl_FragColor=vec4(vC*a*.42,0.); }' });
    const shaft = mesh(sh, sm2, scene, { recv: false, order: 5 }); shaft.visible = false;
    const flash = G.ev.on('pulse', p => { const q = p?.isVector3 ? p : p?.pos || G.player?.pos; if (!q) return; for (const s of stones) if (!s.awake && s.pos.distanceToSquared(q) < 121) s.wake(false); });
    ups.push((dt) => { let any = false, dirty = false, c = 0; stones.forEach((s, i) => { if (s.awake) { c++; any = true; if (s.k < 1) { s.k = Math.min(1, s.k + dt / 3.0); } } if (aK[i] !== s.k) { aK[i] = s.k; aI[i * 4] = s.k; dirty = true; } }); shaft.visible = any && (G.player ? G.player.pos.z < -165 : true); if (dirty) { sh.attributes.aK.needsUpdate = true; SL.touch(); }
      if (KL) for (let q = 0; q < kids.length; q++) { const st = stones[kidOf[q * 2]], want = st.awake ? Math.min(1, Math.max(0, (st.k - kidOf[q * 2 + 1] - 0.3) / 0.28)) : 0; if (kI[q * 4] !== want) { kI[q * 4] = want; KL.touch(); } } const u = G.U.uWake, w = c / 3; if (u.value !== w) { u.value += Math.sign(w - u.value) * Math.min(Math.abs(w - u.value), dt * 0.14); } });
  }

  const rock = stone(G, tex, {}); out.rockMat = rock;
  wood.s.forEach(q => { const m = mesh(q.geometry(), rock, scene, { shadow: true }), c = m.geometry.boundingSphere.center; m.name = 'wood-stone'; out.near.push([m, c.x, c.z, 95, undefined, 52]); }); fenHi.s.forEach((q, i) => { if (!q.tris) return; const m = mesh(q.geometry(), rock, scene, {}), l = mesh(fenLo.s[i].geometry(), rock, scene, {}), c = m.geometry.boundingSphere.center; m.name = 'fen-stone'; l.name = 'fen-stone-far'; out.swap.push([m, l, c.x, c.z, 42, -100, 200]); }); out.tris += wood.tris + fenHi.tris; out.info.wood = wood.tris; out.info.fen = fenHi.s.map(q => q.tris); out.info.fenLo = fenLo.s.map(q => q.tris);
  return { update(dt, t) { for (const f of ups) f(dt, t); } };
}

// Songstone light. The emissive map holds the real carving (gold and cyan filaments) and the ember in the eye. Asleep: a slow breath runs outward from the ember.
// Waking (vI.x 0..1): the ember flares, then light runs out through the spirals to the crown and the root, and stays.
const IGNITE = /* glsl */`{ vec3 e=totalEmissiveRadiance; float ms=max(e.r,max(e.g,e.b)), em=smoothstep(.42,.62,e.r-e.b), base=smoothstep(.55,.95,vLP.y); ms*=max(base,em);
  float s=length((vLP-EC)*vec3(1.,.8,1.))/2.9+.03*sin(vLP.y*9.+vLP.x*7.), fr=vI.x*1.5-.18; float on=smoothstep(fr,fr-.16,s)*step(.001,vI.x), edge=exp(-(((s-fr)*9.)*((s-fr)*9.)))*step(.001,vI.x)*step(vI.x,.999);
  vec3 cc=vI.y<.5?vec3(.20,.90,1.):vI.y<1.5?vec3(.80,.38,1.):vec3(1.,.70,.26); float line=pow(ms,1.3)*(1.-em);
  float breath=pow(max(.5+.5*sin(uTime*1.1-s*5.),0.),3.), idle=.10+.34*breath+.9*vwNear(vWPos)+.5*vwRing(vWPos);
  vec3 col=mix(e,cc*ms,.35+.65*on)*(1.-em)*idle*.9+cc*line*on*(3.1+.7*sin(uTime*1.3-s*8.))+mix(cc,vec3(1.),.5)*line*edge*7.;
  float beat=.75+.25*sin(uTime*1.1+1.2); col+=e*em*(1.1*beat+.8*vwNear(vWPos))*(1.-smoothstep(0.,.12,vI.x)); col+=mix(cc,vec3(1.),.35)*ms*em*5.*smoothstep(0.,.12,vI.x)*(.9+.1*sin(uTime*2.1));
  col+=cc*(.05*on+.35*edge)*exp(-6.*max(0.,1.-ms))*.4; totalEmissiveRadiance=col; }`;
// Bounce caps: the model's painted orange becomes detail only. Amber light in the gills, a coral lip, dusky rose crown, and a soft ring that keeps rising to the rim: press here.
const BOUNCE = /* glsl */`{ highp vec3 hp=uPlayer+vec3(0.,1.05,0.)-cameraPosition, hf=vWPos-cameraPosition; highp float hl=length(hp), ha=dot(hf,hp)/hl; // a cap between the lens and the hero opens a window around him; never the one he stands on
  float hk=smoothstep(1.75,.95,length(hf-hp*(ha/hl))*hl/max(ha,.2))*smoothstep(hl-.15,hl-.6,ha)*smoothstep(.3,.6,vWPos.y-uPlayer.y); if(hk>.004&&hk>fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))) discard; }
{ vec3 dc=diffuseColor.rgb; float dl=clamp(dot(dc,vec3(.42,.42,.16))*1.9,0.,1.), r=length(vLP.xz), un=smoothstep(.12,-.30,vwN.y)*smoothstep(.30,.42,r)*step(.3,vLP.y), stem=smoothstep(.46,.36,r)*step(vLP.y,.62), up=(1.-un)*(1.-stem);
  highp float an=atan(vLP.z,vLP.x), wp=vwWarp(vLP*vec3(4.1,3.,4.1)+vI.w*9.), w2=vwWarp(vLP.zxy*vec3(11.,7.,11.)+3.); float rib=pow(max(.5+.5*cos(an*30.+wp*1.6),0.),2.5)*smoothstep(.30,.92,r), lip=smoothstep(.62,1.0,r), spot=smoothstep(.55,.80,vwWarp(vLP*vec3(7.3,2.,7.3)+vI.w*5.)+.25*w2)*smoothstep(1.,.5,r);
  float tw=fract(uTime*.42+vI.w), ring=exp(-(((r-tw*1.08)*9.)*((r-tw*1.08)*9.)))*sin(3.1416*tw)*up;
  diffuseColor.rgb=mix(mix(vec3(.095,.026,.045),vec3(.24,.062,.050),lip)*(.7+.45*wp*wp+.3*dl)*(1.-.35*rib),vec3(.30,.13,.06)*(.5+dl),max(un,stem*.6)); roughnessFactor=clamp(.36+.22*w2,.2,.6);
  vec3 em=vec3(1.,.44,.12)*un*(.22+1.9*dl*dl)*smoothstep(1.12,.45,r) + (vec3(1.,.25,.14)*(rib*(.07+.55*lip*lip)+.10*lip*lip) + vec3(1.,.46,.20)*spot*.38 + vec3(.80,.14,.22)*.018 + vec3(1.,.42,.20)*ring*(.10+.40*rib+.5*spot))*up + vec3(1.,.40,.14)*stem*.10*smoothstep(.1,.6,vLP.y);
  em*=1.+2.4*vI.z+.9*vwNear(vWPos)+1.5*vwR; em+=vec3(1.,.60,.35)*vI.z*1.2*exp(-(((r-.25-vI.z*.5)*6.)*((r-.25-vI.z*.5)*6.)))*up; totalEmissiveRadiance=em*uGlow*(.93+.07*sin(uTime*1.7+vI.w*6.)); }`;
// Middle of the ember: vertices whose emissive texel is saturated orange
function emberCentre(p, def) {
  try { const img = p.mat.emissiveMap.image, S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, S, S); const d = x.getImageData(0, 0, S, S).data, U = p.geo.attributes.uv, P = p.geo.attributes.position, o = new THREE.Vector3(); let n = 0;
    for (let i = 0; i < P.count; i++) { const k = ((((U.getY(i) % 1) + 1) % 1 * S | 0) * S + (((U.getX(i) % 1) + 1) % 1 * S | 0)) * 4; if (d[k] < 150 || d[k] - d[k + 2] < 130 || P.getY(i) < 1) continue; n++; o.x += P.getX(i); o.y += P.getY(i); o.z += P.getZ(i); } return n > 6 ? o.divideScalar(n) : def; } catch { return def; }
}

// Leaning standing stone: h tall, w wide, d deep. Front (+Z) is dressed smooth for script
export function monolith(h, w, d, seed, nu = 28, nv = 14) {
  return surf(nu, nv, (u, v) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a), e = 0.42, sx = Math.sign(c) * Math.abs(c) ** e, sz = Math.sign(s) * Math.abs(s) ** e; if (v < 0.08) { const k = v / 0.08; return [sx * w * 0.36 * k, h * (1 + 0.05 * noise3(sx * k + seed, 1, sz * k)) + sx * k * w * 0.10, sz * d * 0.36 * k]; }
    const t = 1 - (v - 0.08) / 0.92, tp = 1 - 0.24 * t ** 1.6 - 0.10 * sm(0.94, 1, t), dress = sm(0.3, 0.8, sz) * 0.8, n = (ridge3(sx * 1.3 + seed, t * h * 0.35, sz * 1.3, 4) - 0.55) * 0.22 * (1 - dress), chip = Math.max(0, noise3(sx * 2.2 + seed * 3, t * h * 0.6, sz * 2.2)) * 0.13 * (1 - dress * 0.6); return [sx * w * 0.5 * tp * (1 + n - chip) + sx * w * 0.05 * (1 - t) ** 3, h * t, sz * d * 0.5 * tp * (1 + n - chip)]; });
}

// Mushroom flesh: radial fibres, luminous freckles that wake under the player's feet, soft translucency
export function flesh(G, vert = '', tex = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, side: THREE.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { sTA: tex.sTA, sTB: tex.sTB, sRockM: tex.sRockM });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aCol,aGlow,aSurf; attribute vec2 aSuv; varying vec3 vCol,vGl; varying vec4 vSf; varying vec2 vSu; ${vert ? 'attribute vec4 aI;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvCol=aCol.rgb*aCol.rgb; vGl=aGlow.rgb*aGlow.rgb*10.; vSf=aSurf-vec4(0.,.5,0.,0.); vSu=aSuv; ${vert}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCol,vGl; varying vec4 vSf; varying vec2 vSu; float fSpot,fFib,fBig; vec3 fG; uniform mediump sampler2DArray sTA,sTB; uniform vec3 sRockM;
      vec2 fH(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
      float fN(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(fH(i).x,fH(i+vec2(1,0)).x,f.x),mix(fH(i+vec2(0,1)).x,fH(i+vec2(1,1)).x,f.x),f.y); }
      float fDots(vec2 p,float lo){ vec2 i=floor(p),f=fract(p); float r=0.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y),h=fH(i+g); float s=h.x*h.x; if(s<lo) continue; float d=length(g+.2+.6*h-f); r=max(r,smoothstep(.06+.26*s,.02+.12*s,d)*s); } return r; }`)
      .replace('#include <map_fragment>', `float ra=length(vSu),an=atan(vSu.y,vSu.x); fSpot=0.; fFib=.5; fBig=0.; fG=vec3(0.);
      if(vSf.x>.5){ // cap: radial wrinkles sampled in polar space. Gradients are analytic so the atan seam never shows
        vec2 px=dFdx(vSu),py=dFdy(vSu); float r2=max(ra*ra,.02); vec2 gx=vec2((vSu.x*px.y-vSu.y*px.x)/r2,dot(vSu,px)/max(ra,.1)),gy=vec2((vSu.x*py.y-vSu.y*py.x)/r2,dot(vSu,py)/max(ra,.1));
        const vec2 k1=vec2(.9549,.13),k2=vec2(2.2282,.41); vec2 pl=vec2(an,ra); vec2 b1=textureGrad(sTB,vec3(pl*k1,2.),gx*k1,gy*k1).xy*2.-1.,b2=textureGrad(sTB,vec3(pl*k2+.37,2.),gx*k2,gy*k2).xy*2.-1.; float inr=smoothstep(.15,1.5,ra);
        vec2 bb=(b1*vec2(1.,.35)+b2*vec2(.5,.25)*clamp(1.5-length(gx+gy)*18.,0.,1.))*inr; vec2 er=vSu/max(ra,.01); fG=vec3(-er.y,0.,er.x)*bb.x+vec3(er.x,0.,er.y)*bb.y;
        fBig=clamp(dot(textureGrad(sTA,vec3(pl*k1,2.),gx*k1,gy*k1).rgb/sRockM,vec3(.3333))*.75-.2,0.,1.); fFib=mix(.5,clamp(dot(textureGrad(sTA,vec3(pl*k2+.37,2.),gx*k2,gy*k2).rgb/sRockM,vec3(.3333))*.5,0.,1.),inr);
        fSpot=.8*fDots(vSu*1.7+3.,.35)+.6*fDots(vSu*4.3+9.,.5); diffuseColor.rgb*=vCol*(.55+.95*fFib)*(.7+.6*fN(vSu*1.7)); diffuseColor.rgb*=(1.-.5*fSpot)*(.55+.6*fBig); }
      else { fFib=fN(vec2(vSu.x*5.+sin(vSu.y*2.)*.6,vSu.y*1.4)); diffuseColor.rgb*=vCol*(.6+.7*fFib); }`)
      .replace('#include <normal_fragment_maps>', 'if(vSf.x>.5) normal=normalize(normal+mat3(viewMatrix)*fG*.42);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(.30+.30*fFib+vSf.y+(vSf.x>.5?0.:.1),.1,1.);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float br=1.+.14*sin(uTime*.9+vSf.w*6.28); float nr=vwNear(vWPos),rg=vwRing(vWPos); float vein=vSf.z<.95&&vSf.z>.25?mix(.55,1.35,smoothstep(.35,.85,fFib)):1.; vec3 e=vGl*vein; vec3 hue=vGl/max(max(vGl.r,max(vGl.g,vGl.b)),1e-3); e+=hue*fSpot*(.42+3.*nr+2.5*rg); float fz=1.-abs(dot(normal,normalize(vViewPosition))); e+=hue*fz*fz*fz*(vSf.x>.5?.09:.10); totalEmissiveRadiance+=e*uGlow*br*(1.+.9*nr+1.6*rg)*(.8+.45*uWake); }`);
  };
  G.mat.lit(m, { wet: 0.3, rim: 0.2, trans: 0.4 }); return cache(m, 'flesh' + (vert ? 'I' : ''));
}
