// Shattered Isles: nine walkable islands, hanging roots, crystals, falls into the void, drifting shards.
import * as THREE from 'three';
import { Soup, surf, ico, flat, part, noise3, fbm3, ridge3, rng, sm, mix, M, TAU } from './kit.js';
import { stone } from './mats.js';
import { PALE, SLATE, WOOD, stoneCol, column, wall, slab, fungus, tuft, crystals, boulder, tube, tint } from './parts.js';
import { shader, ADD } from './effects.js';
import { mesh, glbMat } from './ground.js';
import { Lods, Chunks } from './lod.js';
const ROSE = [1.0, 0.30, 0.50], GOLD = [1.0, 0.70, 0.26], VIO = [0.55, 0.28, 1.0], TEAL = [0.06, 0.80, 0.82];

// Floating rock: flat top (y 0) radius r, sheer cracked flanks, tapering to broken fingers depth D below
export function floatRock(S, x, y, z, r, D, seed, { nu = 50, nv = 27, col = [0.17, 0.165, 0.215], moss = 0.95, taper = 0.62, drum = 0, top = true } = {}) {
  const rim = (c, s) => r * (1.03 + 0.05 * Math.abs(noise3(c * 1.8 + seed, seed, s * 1.8))), dx = noise3(seed, 1.3, 2) * r * 0.5, dz = noise3(seed, 7.3, 2) * r * 0.5, vt = top ? Math.round(0.24 * nv) / nv : 0.0;
  S.add(surf(nu, nv, (u, v) => {
    const a = u * TAU, c = Math.cos(a), s = Math.sin(a), R = rim(c, s); if (v < vt + 1e-6 && vt > 0) { const k = Math.min(1, v / vt); return [c * R * k, 0.035 * noise3(c * R * k * 0.6, seed, s * R * k * 0.6) * sm(1, 0.75, k), s * R * k]; }
    const t = (v - vt) / (1 - vt), y1 = -D * (0.35 * t + 0.65 * t * t) , prof = t < drum ? 1 - 0.05 * t / Math.max(drum, 1e-3) : (1 - (t - drum) / (1 - drum)) ** taper * (0.95), led = (((y1 / r * 2.1 + 0.7 * noise3(c * 1.5, seed, s * 1.5)) % 1) + 1) % 1, w = sm(0, 0.10, t);
    const n = (ridge3(c * 1.5 + seed, y1 / r * 1.1, s * 1.5, 5) - 0.5) * 0.52, big = noise3(c * 0.9 + seed * 2, y1 / r * 0.7, s * 0.9) * 0.35; let k = prof * (1 + w * (n + big * sm(0.1, 0.6, t) + 0.13 * (led - 0.5)));
    const drop = -0.30 * r * w * Math.max(0, noise3(c * 3.1 + seed, 5, s * 3.1)) * sm(0.25, 0.8, t) * 2.2; return [c * R * k * (t > 0.995 ? 0.02 : 1) + dx * t * t, y1 - 0.12 * sm(0, 0.02, t) + drop, s * R * k * (t > 0.995 ? 0.02 : 1) + dz * t * t]; }), M(x, y, z), {
    col: (px, py, pz, nx, ny, nz) => { const d = (y - py) / D, n = ridge3(px * 0.5, py * 0.9, pz * 0.5, 4), warm = sm(0.15, 0, d); return [col[0] * (0.5 + 0.8 * n) * mix(0.75, 1.25, warm), col[1] * (0.5 + 0.8 * n) * mix(0.72, 1.12, warm), col[2] * (0.5 + 0.8 * n)]; },
    surf: (px, py, pz, nx, ny) => [py > y - 0.6 ? moss : ny > 0.35 ? 0.7 : 0, 0, 0, 0] });
}
// The torn outline of an isle, outside the radius he can stand on. shelf: 0 where a chunk has broken away .. 1 where a lower ledge still hangs on. Steep steps between, like a fracture
export const tear = (a, seed) => { const c = Math.cos(a), s = Math.sin(a), n = noise3(c * 1.9 + seed * 1.7, seed, s * 1.9) + 0.45 * noise3(c * 4.7 + seed, 9, s * 4.7) + 0.05; return sm(-0.05, 0.10, n) * (0.55 + 1.1 * Math.abs(noise3(c * 3.3 + seed, 4, s * 3.3))); };
/* Walkable crown of an isle: exact flat top for the collider. Beyond the rim nothing is even: turf hangs over, ledges step down, whole pieces are missing and the raw side of the soil shows */
export function crown(S, x, y, z, r, seed, { col = [0.17, 0.165, 0.215], moss = 0.95, nu = 84, m = null, hush = () => 1 } = {}) { // hush(a): 0 where he comes and goes, so the raised turf stays out of his way
  const NV = 13; S.add(surf(nu, NV, (u, v) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a), R = r * 1.012 + 0.10 * Math.abs(noise3(c * 6 + seed, 1, s * 6)), j = Math.round(v * NV), n = noise3(c * 5 + seed, 3, s * 5), n2 = noise3(c * 13 + seed, 7, s * 13), L = tear(a, seed), e = L * r * 0.20, dp = 0.35 + 0.5 * Math.max(0, n) + 0.75 * Math.abs(noise3(c * 2.3 + seed, 12, s * 2.3)) * 2;
    if (j <= 5) { const k = j / 5; return [c * R * k, 0.035 * noise3(c * R * k * 0.6, seed, s * R * k * 0.6) * sm(1, 0.75, k), s * R * k]; }
    const st = 0.30 + 0.35 * dp + 0.14 * n2, hump = m ? 0 : sm(0.08, 0.34, noise3(c * 2.4 + seed * 3, 21, s * 2.4)) * hush(a), q = [[0.09 + 0.12 * hump, -0.06 + 0.34 * hump], [0.13 + 0.10 * n2 + 0.42 * hump, -0.22 - 0.1 * n + 0.52 * hump], [0.02 + e * 0.35, -st + 0.10 * n2], [0.04 + e * 0.98, -st - 0.10 - 0.16 * L + 0.12 * n], [0.06 + e * 1.06 + 0.10 * n2, -st - 0.34 - 0.2 * dp * L], [e * 0.72 - 0.12, -st - 0.55 - 0.9 * dp * (0.35 + 0.65 * L)], [-r * 0.07 + e * 0.25, -st - 0.7 - 1.5 * dp * (0.25 + 0.75 * L) - 0.5 * n2], [-r * 0.2, -1.0 - 0.7 * dp]][j - 6]; return [c * (R + q[0]), q[1], s * (R + q[0])]; }), m || M(x, y, z), {
    col: (px, py, pz, nx, ny) => { const n = ridge3(px * 0.5, py * 0.9, pz * 0.5, 4), d = sm(0, -1.6, py - y), soil = sm(-0.02, -0.12, py - y) * sm(-1.3, -0.5, py - y) * 0.75, k = 0.5 + 0.8 * n; return [mix(col[0] * k * mix(1.25, 0.6, d), 0.115 * k, soil), mix(col[1] * k * mix(1.12, 0.6, d), 0.075 * k, soil), mix(col[2] * k * mix(1, 0.65, d), 0.070 * k, soil)]; }, surf: (px, py) => [py > y - 0.12 ? moss : moss * 0.9, py < y - 0.2 ? 0.1 : 0, 0, 0] });
}
// A split slab of the isle's own rock, flat faces and hard edges. Real width about 1, stands on y 0
export function splinter(seed, detail = 1, tall = 1) { const r = rng(seed * 19 + 3), sq = 0.55 + 0.35 * r(), pl = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + r() * 0.9, y = (r() - 0.4) * 1.1, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s, (0.34 + r() * 0.5) * mix(1, sq, Math.sin(a) ** 2)]; }); pl.push([0.35 * (r() - 0.5), 0.94, 0.35 * (r() - 0.5), 0.62 + 0.3 * r()]); return flat(ico(detail, (x, y, z) => { let k = 1.15; for (const p of pl) { const d = x * p[0] + y * p[1] + z * p[2]; if (d > 0) k = Math.min(k, p[3] / d); } return [x * k, y * k * tall, z * k]; })); }
// The sculpted floating rock. vI.rgb = colour of its crystals, vI.w = random. cut: nothing above the rim (a mirror floor lives there). far: lit options of the gate, whose pieces stand in its own haze
export const isleMat = (G, src, { cut = false, far = null, uniforms = {} } = {}) => { const mat = src.clone(); if (mat.emissiveMap) mat.emissive.setRGB(1, 1, 1); return glbMat(G, mat, { key: 'isle' + (cut ? 'C' : '') + (far ? 'F' : ''), uniforms,
  emis: `${cut ? 'if(vLP.y>-.10&&dot(vLP.xz,vLP.xz)<.84) discard;' : ''} { float ms=max(totalEmissiveRadiance.r,max(totalEmissiveRadiance.g,totalEmissiveRadiance.b)); float nv=abs(dot(normal,normalize(vViewPosition)));
  totalEmissiveRadiance=(vI.rgb*ms*ms*(1.1+1.6*pow(1.-nv,2.))+vec3(.8)*ms*ms*ms*.25*vI.rgb)*2.1*(.85+.15*sin(uTime*.8+vI.w*6.+vLP.y*4.)); float dp=clamp(-vLP.y/2.2,0.,1.); diffuseColor.rgb=diffuseColor.rgb*mix(vec3(2.3,2.05,2.2),vec3(1.7,1.5,2.3),dp)+vec3(.010,.008,.016); totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.40,.30,.72)*(.34-.34*vwN.y)*(1.-.6*dp)+vec3(.80,.42,.40)*max(0.,vwN.z)*.38); }`, lit: far || { rim: 0.55, wet: 0.7 } }); };
export async function build(G, tex, out) {
  const L = G.layout, zone = (x, z) => z > -393.5 ? 0 : z > -430 ? 1 : z > -454 ? 2 : 3, rockS = new Chunks(4, zone), rockL = new Chunks(4, zone), lowAll = new Soup(), S = new Chunks(4, zone), scene = G.scene, src = (x, y, z, c, k, rad) => G.lightvol?.addSource({ x, y, z, r: c[0] * k, g: c[1] * k, b: c[2] * k, rad }), falls = [], r0 = rng(42), shards = [];
  const [gIsle, lIsle] = (await Promise.all([G.assets?.model('isle'), G.assets?.model('isle_l')])).map(part), rocks = [], rockI = []; out.isles = []; out.isleParts = gIsle && { geo: gIsle.geo, lod: lIsle?.geo, mat: gIsle.mat };
  // what the breaking left at the rim: standing slabs outside the walkable edge, and pieces of the isle itself hanging just off it, clear of the way in and the way on
  const r1 = rng(4711), gap = (a, b) => Math.abs(((a - b) % TAU + TAU + Math.PI) % TAU - Math.PI);
  const wreck = (o, i, seed, dir, accent, SY) => { const prev = L.ISLES[i - 1] || L.LIFT, from = Math.atan2(prev.x - o.x, prev.z - o.z), clear = a => gap(a, dir) > 0.95 && gap(a, from) > 0.95, spots = []; for (let q = 0; q < 40 && spots.length < 3 + (i % 2); q++) { const a = r1() * TAU; if (clear(a) && spots.every(b => gap(a, b) > 0.8)) spots.push(a); }
    spots.forEach((a, k) => { const m = 2 + (r1() * 3 | 0); for (let q = 0; q < m; q++) { const b = a + (q - (m - 1) / 2) * 0.19 + (r1() - 0.5) * 0.08, R = o.r * 1.045 + 0.18 + 0.35 * r1(), h = q === (m >> 1) ? 0.75 + 0.75 * r1() ** 2 : 0.35 + 0.35 * r1(), w = 0.45 + 0.55 * r1(); const mm = M(o.x + Math.sin(b) * R, o.y - 0.42 + h * 0.10, o.z + Math.cos(b) * R, r1() * TAU, [w, h, w * (0.6 + 0.4 * r1())], (r1() - 0.5) * 0.3, (r1() - 0.5) * 0.3); for (const [T, d] of [[rockS, 2], [rockL, 1], [lowAll, 0]]) T.add(splinter(i * 31 + k * 7 + q, d, 1), mm, { col: (x, y, z) => tint([0.15, 0.142, 0.185], 0.55 + 0.75 * ridge3(x * 0.8, y * 0.8, z * 0.8, 3)), surf: [0.95, 0, 0, 0] }); } });
    for (let q = 0; q < 2; q++) { let a = 0; for (let t = 0; t < 30; t++) { a = r1() * TAU; if (clear(a)) break; } const s = o.r * (q ? 0.13 + 0.08 * r1() : 0.24 + 0.12 * r1()), R = o.r * 1.12 + s * 1.05 + 0.4 + r1() * 1.4; const px = o.x + Math.sin(a) * R, py = o.y - 2.4 - r1() * 2.6, pz = o.z + Math.cos(a) * R, ry = r1() * TAU, tx = (r1() > 0.5 ? 1 : -1) * (0.26 + 0.2 * r1()), tz = (r1() - 0.5) * 0.6; // low and tilted: plainly no place to land
      rocks.push(M(px, py, pz, ry, [s, s * (0.9 + 0.8 * r1()), s * 0.9], tx, tz)); const cm = M(px, py, pz, ry, 1, tx, tz).multiply(M(0, 0.05 * s, 0, 0, [1, 0.42, 0.9])); crown(rockS, px, py, pz, s * 0.97, seed + q * 5 + 3, { nu: 26, m: cm }); crown(rockL, px, py, pz, s * 0.97, seed + q * 5 + 3, { nu: 10, m: cm }); rockI.push(...tint(accent, 0.9), r1()); } };
  L.ISLES.forEach((o, i) => {
    const seed = i * 3.7 + 1, SY = o.r * (0.80 + 0.28 * r0()), D = gIsle ? SY * 2.2 : SY * 1.9, next = L.ISLES[i + 1] || { x: 0, z: -492, y: 62 }, dir = Math.atan2(next.x - o.x, next.z - o.z), P = (a, k) => [o.x + Math.sin(a) * o.r * k, o.z + Math.cos(a) * o.r * k], accent = i % 3 === 0 ? TEAL : i % 3 === 1 ? ROSE : VIO; out.isles.push(o);
    if (gIsle) { for (const [T, nu] of [[rockS, 84], [rockL, 40], [lowAll, 24]]) crown(T, o.x, o.y, o.z, o.r, seed, { nu, hush: u => { const a = Math.PI / 2 - u, p = L.ISLES[i - 1] || L.LIFT; return sm(0.45, 0.8, Math.min(gap(a, dir), gap(a, Math.atan2(p.x - o.x, p.z - o.z)))); } }); rocks.push(M(o.x, o.y - 0.10 - 0.055 * SY, o.z, i * 2.39 + 0.6, [o.r * 0.985, SY, o.r * 0.985], (r1() - 0.5) * 0.10, (r1() - 0.5) * 0.10)); rockI.push(...tint(accent, 1), (i * 0.37) % 1); wreck(o, i, seed, dir, accent, SY); }
    else floatRock(rockS, o.x, o.y, o.z, o.r, D, seed);
    if (!gIsle) for (let q = 0; q < 3; q++) { const a = r0() * TAU, k = 0.25 + 0.3 * r0(); floatRock(rockS, o.x + Math.cos(a) * o.r * k, o.y - o.r * 0.35, o.z + Math.sin(a) * o.r * k, o.r * (0.26 + 0.14 * r0()), D * (0.85 + 0.5 * r0()), seed + q * 9 + 20, { nu: 14, nv: 10, top: false, taper: 0.9 }); }
    G.phys?.add({ type: 'cyl', x: o.x, z: o.z, r: o.r, y0: o.y - Math.min(2.4, D * 0.2), y1: o.y, top: 'flat', surface: 'stone' });
    G.phys?.add({ type: 'cyl', x: o.x, z: o.z, r: o.r * 0.7, y0: o.y - D * 0.5, y1: o.y - 2, top: 'none' });
    // crown: grass, flowers, crystals; keep the middle and the way onward clear
    const n = Math.round(9 + o.r * 2.2); for (let q = 0; q < n; q++) { const a = r0() * TAU, k = 0.62 + 0.34 * Math.sqrt(r0()), [x, z] = P(a, k); tuft(S, x, o.y - 0.02, z, 0.8, 0.26 + 0.30 * r0(), 22, i * 100 + q, [0.05, 0.17, 0.13], accent === ROSE ? [0.75, 0.30, 0.42] : [0.10, 0.62, 0.52], 0.5); if (q % 3 === 0) fungus(S, x + 0.2, o.y, z, 0.16 + 0.3 * r0(), accent, i * 50 + q, 1); }
    for (let q = 0; q < 26; q++) { const a = r0() * TAU, k = 0.35 + 0.6 * r0(), [x, z] = P(a, k), h = 0.14 + 0.14 * r0(); S.add(surf(5, 2, (u, v) => { const b = u * TAU, rr = [0.0, 0.055, 0.02][Math.round(v * 2)]; return [Math.cos(b) * rr, h - [0, 0.0, 0.07][Math.round(v * 2)] + (v > 0.3 && v < 0.7 ? 0.03 : 0), Math.sin(b) * rr]; }), M(x, o.y, z), { col: [0.2, 0.2, 0.2], glow: tint(q % 4 ? accent : GOLD, 1.7), surf: [0, 0, 0, r0()] }); }
    { const a = dir + (i % 2 ? 1.15 : -1.15), [x, z] = P(a, 0.8); crystals(S, x, o.y - 0.15, z, 1.5 + 0.35 * r0() * o.r * 0.4, 6, i * 11 + 3, accent, { glow: 1.1 }); src(x, o.y + 1.2, z, accent, 1.5, 9); G.phys?.add({ type: 'cyl', x, z, r: 0.45, y0: o.y - 1, y1: o.y + 1.3, top: 'none', noCam: true }); }
    // under-glow: hanging crystals and a source so the belly never goes black
    if (!gIsle) for (let q = 0; q < 4; q++) { const a = r0() * TAU, k = 0.35 + 0.35 * r0(), [x, z] = P(a, k); crystals(S, x, o.y - D * (0.30 + 0.12 * r0()), z, 1.0 + 1.5 * r0(), 5, i * 17 + q, q % 2 ? VIO : accent, { dir: -1, glow: 1.0, lean: 0.8 }); }
    src(o.x, o.y - D * 0.65, o.z, q01(i) ? VIO : accent, 1.7, o.r * 2.4); src(o.x + 1, o.y + 2.2, o.z, GOLD, 0.30, o.r * 1.6);
    // hanging roots with glowing tips
    for (let q = 0; q < 11; q++) { const a = (q % 3) * 2.2 + i * 1.3 + (r0() + r0() - 1) * 0.55, c = Math.cos(a), s = Math.sin(a), R = o.r * (1.03 + 0.02 * r0()), len = 1.2 + r0() ** 2 * o.r * 1.9, sw = (r0() - 0.5) * 1.2, x = o.x + c * R, z = o.z + s * R; const pts = [[o.x + c * R * 0.8, o.y - 0.05, o.z + s * R * 0.8], [x, o.y - 0.02, z], [x + c * 0.35, o.y - 0.7, z + s * 0.35], [x + c * 0.1 - s * sw * 0.5, o.y - len * 0.6, z + s * 0.1 + c * sw * 0.5], [x - c * 0.3 - s * sw, o.y - len, z - s * 0.3 + c * sw]];
      S.add(tube(pts, t => (q % 4 ? 0.07 : 0.17) * (1 - t) ** 0.8 + 0.010, 5, 10, 0.6), null, { col: tint(WOOD, 0.9), glow: (px, py) => { const t = sm(o.y - len * 0.72, o.y - len, py); return tint(accent, 2.0 * t * t); }, surf: [0.4, 0, 0, r0()] }); }
    // route sign: a small votive stone with gold script facing the arriving player on every other isle
    if (i % 2 === 0 && i) { const a = dir + Math.PI + 0.9, [x, z] = P(a, 0.72); column(S, M(x, o.y - 0.1, z, i), 1.6 + 0.9 * r0(), 0.27, i + 60); G.phys?.add({ type: 'cyl', x, z, r: 0.34, y0: o.y - 1, y1: o.y + 1.8, top: 'none', noCam: true }); }
    for (let q = 0; q < 3; q++) { const a = r0() * TAU, [x, z] = P(a, 0.86), s = 0.35 + 0.35 * r0(); S.add(splinter(i * 7 + q, 2), M(x, o.y + s * 0.15, z, a, s * 1.35, 0.2, 0.15), { col: stoneCol(SLATE, 0.9), surf: [0.9, 0, 0, 0] }); }
    // waterfalls
    if ([0, 3, 5, 8].includes(i)) { const k = i === 0 ? 2 : 1; for (let q = 0; q < k; q++) { const a = dir + (q ? -1.7 : 1.9) + (r0() - 0.5) * 0.5; falls.push({ x: o.x + Math.sin(a) * o.r * 1.09, y: o.y + 0.02, z: o.z + Math.cos(a) * o.r * 1.09, yaw: a, w: 0.9 + r0() * 0.9, h: 24 + r0() * 14 }); } }
    // shards orbiting this isle
    for (let q = 0; q < 10; q++) { const a = r0() * TAU, k = o.r * (1.35 + r0() * 1.5), s = 0.14 + r0() ** 3 * 1.15; shards.push([o.x + Math.cos(a) * k, o.y - 1 - r0() * o.r * 1.6, o.z + Math.sin(a) * k, s, r0]); }
  });
  if (gIsle) out.lods.push(new Lods(G, { geo: gIsle.geo, lod: lIsle?.geo, mat: isleMat(G, gIsle.mat), items: rocks, aI: new Float32Array(rockI), near: 34, cap: 2, far: 420, farK: 62, zMax: -100, name: 'isle' }));
  const mat = out.rockMat || stone(G, tex, {}), decor = S.s.map(q => mesh(q.geometry(), mat, scene, {})); decor.forEach(d => { d.name = 'isle-decor'; }); out.tris += S.tris + rockS.tris; out.info.isles = rockS.tris; out.info.isleDecor = S.tris; 
  for (const d of decor) { const c = d.geometry.boundingSphere.center; out.near.push([d, c.x, c.z, 52, -100]); } 
  // crowns: full near him, light elsewhere, and one single light mesh for the whole flight while he is still in the fen
  rockL.s.forEach((q, i) => { const hi = mesh(rockS.s[i].geometry(), mat, scene, {}), lg = q.geometry(), lo = mesh(lg, mat, scene, {}), c = hi.geometry.boundingSphere.center; hi.name = 'isle-crowns'; lo.name = 'isle-crowns-far'; out.swap.push([hi, lo, c.x, c.z, 46, -335, 330]); });
  const all = mesh(lowAll.geometry(), mat, scene, {}); all.name = 'isle-crowns-all'; out.near.push([all, 0, -425, 330, -100, 0, -335]); out.info.crowns = [rockS.tris, rockL.tris, lowAll.tris];
  // broken causeway leading the eye from the last isles to the turning ground, then toward the gate
  for (let q = 0; q < 46; q++) { const a = r0() * TAU, k = 33 + r0() * 34, s = 0.25 + r0() ** 2 * 2.2, x = Math.cos(a) * k, wide = Math.sin(a) < 0 && Math.abs(x) < 17 ? x + Math.sign(x) * 17 : x; shards.push([wide, 62 - 26 * r0() + (r0() > 0.75 ? 12 : 0), -520 + Math.sin(a) * k, s, r0]); }
  out.shards = shards; out.falls = falls; out.fallMesh = null;
  return {};
}
const q01 = i => i % 2 === 0;

// one draw for every small drifting rock: spin and bob live in the vertex shader
export function buildShards(G, tex, out, list) {
  list.sort((a, b) => b[3] - a[3]); // big ones first: from the fen only those are drawn, the pebbles would be smaller than a pixel
  const S = new Soup(); S.add(splinter(17, 1, 1.1), M(0, 0, 0, 0, 1.5), { col: tint(SLATE, 1.9), surf: [0.6, 0.1, 0, 0] }); const g = S.geometry(), n = list.length, ax = new Float32Array(n * 4), bob = new Float32Array(n * 2), tn = new Float32Array(n * 3), r = rng(8);
  const m = new THREE.InstancedMesh(g, stone(G, tex, { inst: 1, spin: 1, scale: 0.5 }), n);
  list.forEach(([x, y, z, s, , c], i) => { m.setMatrixAt(i, M(x, y, z, r() * 6, [s, s * (0.7 + r() * 0.9), s * (0.7 + r() * 0.5)])); const v = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize(); ax.set([v.x, v.y, v.z, (r() - 0.5) * 0.5 / (0.5 + s)], i * 4); bob.set([r(), 0.3 + r() * 0.6], i * 2); tn.set(c || [1, 1, 1], i * 3); });
  g.setAttribute('aAxis', new THREE.InstancedBufferAttribute(ax, 4)); g.setAttribute('aBob', new THREE.InstancedBufferAttribute(bob, 2)); g.setAttribute('aTint', new THREE.InstancedBufferAttribute(tn, 3)); m.computeBoundingSphere(); m.boundingSphere.radius += 2; m.receiveShadow = false; m.castShadow = false; G.scene.add(m); m.name = 'shards'; m.onBeforeRender = () => { m.count = G.camera.position.z > -335 ? n * 0.42 | 0 : n; }; out.near.push([m, 0, -450, 420, -130]); out.tris += S.tris * n; out.info.shards = S.tris * n; return m;
}

// ribbons of water that shred into mist. aW: across, down 0..1, length m, seed
export function buildFalls(G, out, list) {
  const p = [], a = [], id = []; for (const f of list) { const n = 5, k = Math.max(8, Math.round(f.h / 2.2)), b = p.length / 3, c = Math.cos(f.yaw), s = Math.sin(f.yaw), sd = Math.abs(f.x * 0.37 + f.z * 0.13) % 1; for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const t = j / k, u = i / n * 2 - 1, w = f.w * (0.8 + 1.0 * t), o = f.arc ? 0 : 0.5 * Math.min(1, t * 14) + 1.1 * Math.sqrt(t), bow = (1 - u * u) * 0.18; const lx = u * w, lz = o + bow, y = f.y - f.h * t * t * 0.55 - f.h * t * 0.45; if (f.arc) { const an = f.yaw + u * f.arc, R = f.R + 0.12 + 0.9 * Math.sqrt(t); p.push(f.x + Math.sin(an) * R, y, f.z + Math.cos(an) * R); } else p.push(f.x + c * lx + s * lz, y, f.z - s * lx + c * lz); a.push(u * (f.arc ? f.R * f.arc : f.w), t, f.h, sd); }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const q = b + j * (n + 1) + i; id.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(a, 4)); g.setIndex(id); g.computeBoundingSphere(); out.tris += id.length / 3;
  const m = shader(G, { ...ADD, side: THREE.DoubleSide, vertexShader: 'attribute vec4 aW; varying vec4 vW; varying vec3 vP; void main(){ vW=aW; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec4 vW; varying vec3 vP; void main(){ float t=vW.y,y=sqrt(t)*vW.z; float s1=vn(vec2(vW.x*3.6+vW.w*40.,y*.35-uTime*2.1)),s2=vn(vec2(vW.x*9.+vW.w*11.,y*.9-uTime*4.4)),s3=vn(vec2(vW.x*22.,y*2.2-uTime*7.)); float d=s1*.55+s2*.32+s3*.2; d=smoothstep(.30+.30*t,.95,d); float w=1.8-abs(vW.x); float e=fract(vW.w*7.)<2.?1.:w; float edge=1.-smoothstep(.55,1.,abs(vW.x)/max(1e-3,abs(vW.x)+w*.6)); float a=d*pow(1.-t,1.5)*smoothstep(0.,.012,t)*1.0+.05*pow(1.-t,2.); vec3 c=(uFogCol2*1.6+vwVol(vP).rgb*.5+vec3(.05,.08,.11)+uRiftCol*uRift*.1)*a; float dd=distance(vP,cameraPosition); if(vP.z<-488.&&cameraPosition.z>-352.) c*=0.; gl_FragColor=vec4(c*exp(-dd*.006)*1.25,0.); }` });
  const o = mesh(g, m, G.scene, { recv: false, order: 4 }); out.fallMesh = o; return o;
}
