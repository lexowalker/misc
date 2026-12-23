// The sea floor and the beaches: a crack-free adaptive mesh over the heights of layout2 (the same way as chapter one's terrain.js), with banks and gardens added outside the reach of the player,
// and the pearl terraces: sheer fronts built as hanging bowls and curtains of shell stone.
import * as THREE from 'three';
import { noise2, fbm, smooth, clamp } from '../../core/noise.js';
import { C, mix, skin } from './build.js';
export const GRID = { X0: -117, Z0: -2542, S: 0.75, NX: 313, NZ: 749 };
// how far outside the ways he can walk (0 = on them): mesh density and where the banks may rise
export function makeWays(L) {
  const P = [L.SHORE_PATH, L.SHELL_PATH, L.ELDER_PATH, [[0, -2220], [30, -2220], [36, -2226]], [[50, -2284], [46, -2304], [16, -2332], [0, -2348]]];
  const dist = (x, z) => { let d = 1e9; for (const p of P) for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)); d = Math.min(d, Math.hypot(x - ax - dx * k, z - az - dz * k)); } return d; };
  const o = { d: 0, x: 0, z: 0 }, out = (x, z) => z < -2362 ? Math.hypot(x, z + 2446) - 73 : L.edgeAt('shore', x, z, o).d; // metres outside the reachable land
  const smoothOut = (x, z) => { const a = Math.min(L.edgeAt('shore', x, Math.max(z, -2362), o).d, 200), b = Math.hypot(x, z + 2446) - 73, k = smooth(-2342, -2392, z); return a + (b - a) * k; }; // the same without a step where one rule hands over to the other
  return { dist, out, smoothOut };
}
// banks out there: reef islands that close the picture on both sides, open where the eye should run to the horizon
export function outer(x, z, d) {
  const n = fbm(x * 0.028 + 3, z * 0.028, 3), m = noise2(x * 0.011 - 5, z * 0.011), q = smooth(-2342, -2392, z); let h = d < 7 ? 0 : smooth(7, 26, d) * (Math.max(0, n * 0.9 + 0.36 + m * 0.5) * 7.5 + 0.2);
  if (q > 0) { const e = smooth(-1, 7, d) * (1.3 + 2.2 * n) + smooth(4, 30, d) * (3 + 7 * Math.max(0, n + 0.25)) * smooth(0, 14, Math.abs(x)); h += (e - h) * q; } return h; }
// 1 inside, 0 at the edge of the mesh: every beach slopes away under the water long before the mesh ends. The coast wanders, it never follows the grid
const coast = (x, z) => { const w = 9 * noise2(x * .024 + 8, z * .024) + 5 * noise2(x * .07, z * .07 - 3), a = GRID.X0 + 2, b = GRID.Z0 + 2; return smooth(3, 34, Math.min(x - a, -a - x, (z - b) * 1.1) + w - 6); };
/** what is really drawn out there, from the height h of layout2: banks added, coasts sunk. d: metres outside. water2.js asks too, so that its foam and depth follow the same coast */
export function drawn(ways, x, z, h, d = ways.out(x, z)) {
  if (d <= -2) return h; h += outer(x, z, ways.smoothOut(x, z)) * (1 - smooth(-2152, -2142, z) * smooth(-2034, -2044, z)); if (d > 3) { const k = coast(x, z); if (k < 1) h += (-13 - h) * (1 - k); } return h; }
export async function buildGround(G, stage, M, ways) {
  const { X0, Z0, S, NX, NZ } = GRID, H = stage.spec.height, h = new Float32Array(NX * NZ), PD = new Float32Array(NX * NZ);
  const front = z => { for (const t of stage.L.TERRACES) { if (z < t.z0 + 3 && z > t.z0 - 4) return 1; if (z > t.z1 - 3 && z < t.z1 + 4) return -1; } return 0; };
  for (let j = 0; j < NZ; j++) { const z = Z0 + j * S; for (let i = 0; i < NX; i++) { const x = X0 + i * S, d = ways.out(x, z); h[j * NX + i] = drawn(ways, x, z, Math.max(-24, front(z) ? Math.min(H(x, z), H(x, z + front(z) * 1.5)) - 0.05 : H(x, z)), d); const w = ways.dist(x, z); PD[j * NX + i] = Math.max(0, w - 9) + Math.max(0, d) * 0.6; } if (!(j & 7)) await stage.slice(); }
  const at = (i, j) => h[clamp(j, 0, NZ - 1) * NX + clamp(i, 0, NX - 1)], TS = 1024, GS = TS + 1, ox = 350, oz = 130, err = new Float32Array(GS * GS), hAt = (x, y) => at(x - ox, y - oz), inside = (x, y) => x >= ox && x < ox + NX && y >= oz && y < oz + NZ, tolK = { low: 1.9, med: 1.3 }[G.quality?.name] || 1;
  for (let i = TS * TS * 2 - 3, np = TS * TS - 2; i >= 0; i--) {
    if (!(i & 32767)) await stage.slice(); let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = TS; else ax = ay = cy = TS;
    while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; }
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1, m = my * GS + mx; let e = 0;
    if (inside(mx, my)) { const k = (my - oz) * NX + mx - ox, d = PD[k], y = h[k], len = Math.abs(ax - bx) + Math.abs(ay - by); let tol = 0.03 + d * 0.011; if (y < -0.25) tol = Math.max(tol, 0.10); if (y < -2) tol = 1.4; e = Math.abs((hAt(ax, ay) + hAt(bx, by)) / 2 - y) / (tol * tolK); if (len > (d < 6 ? 12 : 40)) e = 9; }
    if (i < np) e = Math.max(e, err[((ay + cy) >> 1) * GS + ((ax + cx) >> 1)], err[((by + cy) >> 1) * GS + ((bx + cx) >> 1)]); if (e > err[m]) err[m] = e;
  }
  const slab = 92, cells = new Map(), group = new THREE.Group(); group.name = 'shore-ground'; let tris = 0;
  const nrm = (i, j, o) => { const dx = at(i - 1, j) - at(i + 1, j), dz = at(i, j - 1) - at(i, j + 1), l = 1 / Math.hypot(dx, 2 * S, dz); o.push(dx * l * 127, 2 * S * l * 127, dz * l * 127, 0); };
  const emit = (ax, ay, bx, by, cx, cy) => { const gx = (ax + bx + cx) / 3 - ox, gy = (ay + by + cy) / 3 - oz; if (gx < 0 || gx > NX - 1 || gy < 0 || gy > NZ - 1 || Math.max(hAt(ax, ay), hAt(bx, by), hAt(cx, cy)) < -14.5) return;
    const key = Math.floor((-1984 - (Z0 + gy * S)) / slab); let c = cells.get(key); if (!c) cells.set(key, c = { p: [], n: [], i: [], m: new Map() });
    const v = (x, y) => { const id = y * GS + x; let q = c.m.get(id); if (q === undefined) { q = c.p.length / 3; c.m.set(id, q); const i = clamp(x - ox, 0, NX - 1), j = clamp(y - oz, 0, NZ - 1); c.p.push(X0 + i * S, h[j * NX + i], Z0 + j * S); nrm(i, j, c.n); } return q; };
    const a = v(ax, ay), b = v(bx, by), d = v(cx, cy); (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0 ? c.i.push(a, b, d) : c.i.push(a, d, b); };
  const split = (ax, ay, bx, by, cx, cy) => { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && err[my * GS + mx] > 1) { split(cx, cy, ax, ay, mx, my); split(bx, by, cx, cy, mx, my); } else emit(ax, ay, bx, by, cx, cy); };
  split(0, 0, TS, TS, TS, 0); await stage.slice(); split(TS, TS, 0, 0, 0, TS); await stage.slice();
  for (const [k, c] of [...cells].sort((a, b) => a[0] - b[0])) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(c.n), 4, true)); g.setIndex(new THREE.BufferAttribute(c.p.length / 3 > 65535 ? new Uint32Array(c.i) : new Uint16Array(c.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); const m = new THREE.Mesh(g, M.ground); m.name = 'shore-ground' + k; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); tris += c.i.length / 3; }
  stage.add(group); const read = (x, z) => { let u = clamp((x - X0) / S, 0, NX - 1.001), v = clamp((z - Z0) / S, 0, NZ - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + NX] * (1 - a) + h[k + NX + 1] * a) * b; };
  return { group, tris, height: read, out: ways.out, way: ways.dist };
}

/** The sheer front of a terrace as one skin: a lid with a raised lip on top, bowls in tiers with bright lips, curtains of stone hanging under them. dir +1: looks toward +Z.
 *  edge(x): where the plateau ends, metres from z. calm(x) 0..1: how flat it stays (where he climbs). low: keep the foot slim. Returns where water runs over: [{x, y, z, w, drop, dir}] */
export function curtain(s, { z, y, y0, half = 112, dir = 1, seed = 1, bulge = 1, edge = () => 0, calm = () => 0, tall = 1.55, low = false, top }) {
  const X = []; for (let x = -half; x < half;) { X.push(x); const a = Math.abs(x); x += a < 34 ? 0.62 : a < 64 ? 1.0 : 2.2; } X.push(half);
  const rise = x => (1 - calm(x)) * (0.06 + 0.22 * Math.pow(Math.abs(noise2(x * 0.23, seed * 9)), 0.8) + 0.10 * Math.abs(Math.sin(x * 0.9 + seed))), rowsN = 19, rows = [], falls = [], H = y - y0, w = k => 3.1 + 1.5 * noise2(k * 7.7, seed), lobe = (x, k) => { const u = x / w(k) + k * 0.37 + seed + noise2(x * 0.09, k * 3 + seed) * 0.9, f = u - Math.floor(u); return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(f * 2 - 1), 2.4)), 0.7); };
  for (const b of [2.6, 1.3, 0.45]) rows.push(X.map(x => { const zz = z + dir * (edge(x) - b), up = b < 1 ? rise(x) : 0, n = noise2(x * 0.35, zz * 0.5); return [x, top(x, zz) + 0.035 + (b < 1 ? 0.07 : 0) + up * .8, zz, mix(mix(C.pearl, C.teal, 0.25 + 0.3 * n), C.cream, b < 1 ? 0.8 : 0.1), 0.25 + 0.3 * n, b < 1 ? 0.3 : 0.75, 0.35, 1]; }));
  for (let j = 0; j <= rowsN; j++) { const t = j / rowsN; rows.push(X.map(x => { const far = 1 - calm(x), hh = Math.pow(t, 1.15) * H, q = hh / tall + noise2(x * 0.06, seed * 3) * 0.35, k = Math.floor(q), f = q - k, L = lobe(x, k), bowl = f < 0.14 ? smooth(0, 0.14, f) : 1 - 0.85 * smooth(0.14, 1, f), drape = 0.5 + 0.5 * Math.sin(x * 3.1 + Math.sin(x * 0.7 + k) * 2 + k); // each tier: lip out, then the belly draws in, stone curtains below
    let o = bulge * (0.24 + 0.76 * far) * (bowl * (0.35 + 0.95 * L) + 0.18 * (drape - 0.5) * (1 - bowl) + 0.35 * noise2(x * 0.3, hh * 0.3 + seed)); if (!j) o = 0.02; const deep = smooth(0, 6, -(y - hh)); o += deep * 0.8 + t * t * 0.6 * far; if (low) o *= 0.3 + 0.7 * smooth(0.6, 2.6, y - hh); const lip = smooth(0.0, 0.07, f) * smooth(0.32, 0.12, f) * (0.35 + 0.65 * L);
    const c = mix(mix(C.pearl, C.blush, clamp(0.5 + noise2(x * 0.12, hh * 0.4 + seed) * 0.9)), C.cream, lip); return [x, (j ? y - hh : top(x, z + dir * (edge(x) - 1)) + 0.05 + rise(x)) + lip * 0.16, z + dir * (edge(x) + o), mix(c, C.teal, clamp(deep * 0.8 + 0.35 * smooth(0.5, 1, f) * (1 - L))), 0.12 + 0.35 * lip, 0.25 + 0.6 * (1 - drape) * (1 - lip), 0.25 + 0.5 * smooth(0.4, 0.9, f), clamp(0.42 + 0.58 * bowl + 0.2 * lip)]; })); }
  if (dir > 0) for (const r of rows) r.reverse(); const k = skin(s, rows, false); s.smooth(k.from);
  for (let x = -62, i = 0; x < 62; i++) { const q = Math.abs(Math.sin(i * 12.9 + seed * 78)) , wd = q > 0.72 ? 4 + 4 * (q - 0.72) / 0.28 : 0.5 + 1.5 * q, g = i % 4 === 3 ? 9 + 9 * q : 0.6 + 2.4 * Math.abs(Math.sin(i * 4.1 + seed)); falls.push({ x, y: y + 0.08, z: z + dir * (edge(x) + bulge * (0.3 + 0.75 * (1 - calm(x)))), w: wd, drop: H, dir }); x += wd + g; }
  return falls;
}
