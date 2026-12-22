// Mesh kit of the far shore. A Soup collects many shapes into one mesh of old coral stone: positions and normals in world space, a colour per vertex (linear albedo),
// and aK = (nacre 0..1, water film 0..1, living veins 0..1, openness 0..1). One material draws them all (look.js, reef).
import * as THREE from 'three';
import { noise2, rng, smooth, clamp } from '../../core/noise.js';
export const TAU = Math.PI * 2;
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
// linear colours of the place
export const C = { pearl: [.68, .58, .50], cream: [.74, .62, .50], rose: [.66, .33, .30], blush: [.76, .50, .43], wine: [.44, .17, .20], teal: [.13, .38, .37], deep: [.03, .11, .13], violet: [.42, .30, .50], gold: [.72, .46, .19], bone: [.66, .58, .50], moss: [.10, .20, .12], slate: [.20, .20, .24] };

export class Soup {
  constructor() { this.p = []; this.n = []; this.c = []; this.k = []; this.i = []; }
  get count() { return this.p.length / 3; } get tris() { return this.i.length / 3; }
  v(x, y, z, c, nacre = 0, film = 0, vein = 0, open = 1) { this.p.push(x, y, z); this.n.push(0, 0, 0); this.c.push(c[0], c[1], c[2]); this.k.push(nacre, film, vein, open); return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** smooth normals for the triangles added since `from` (index count) */
  smooth(from = 0) { const { p, n, i } = this; for (let j = from; j < i.length; j += 3) { const a = i[j] * 3, b = i[j + 1] * 3, c = i[j + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } } return this; }
  /** one geometry, or several cut along a grid of `size` metres so that what is out of sight is not drawn */
  parts(size = 0) { if (!size) return [this.build()]; const m = new Map(), { p, i } = this; for (let j = 0; j < i.length; j += 3) { const a = i[j] * 3, k = Math.floor((p[a] + 1e4) / size) + ',' + Math.floor((p[a + 2] - 1e4) / size); let l = m.get(k); if (!l) m.set(k, l = []); l.push(i[j], i[j + 1], i[j + 2]); } return [...m.values()].map(l => { const s = new Soup(), id = new Map(); for (const v of l) { let q = id.get(v); if (q === undefined) { q = s.p.length / 3; id.set(v, q); for (let e = 0; e < 3; e++) { s.p.push(p[v * 3 + e]); s.n.push(this.n[v * 3 + e]); s.c.push(this.c[v * 3 + e]); } for (let e = 0; e < 4; e++) s.k.push(this.k[v * 4 + e]); } s.i.push(q); } return s.build(); }); }
  build() {
    const { p, n, c, k, i } = this, N = this.count, g = new THREE.BufferGeometry(), nn = new Int8Array(N * 4), cc = new Uint8Array(N * 4), kk = new Uint8Array(N * 4), s8 = v => Math.round(Math.sqrt(clamp(v)) * 255);
    for (let j = 0; j < N; j++) { const l = 1 / (Math.hypot(n[j * 3], n[j * 3 + 1], n[j * 3 + 2]) || 1); for (let q = 0; q < 3; q++) { nn[j * 4 + q] = Math.round(n[j * 3 + q] * l * 127); cc[j * 4 + q] = s8(c[j * 3 + q]); } cc[j * 4 + 3] = 255; for (let q = 0; q < 4; q++) kk[j * 4 + q] = Math.round(clamp(k[j * 4 + q]) * 255); } // colour goes in as its square root, the shader squares it
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true)); g.setAttribute('aC4', new THREE.BufferAttribute(cc, 4, true)); g.setAttribute('aK', new THREE.BufferAttribute(kk, 4, true));
    g.setIndex(new THREE.BufferAttribute(N > 65535 ? new Uint32Array(i) : new Uint16Array(i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
// rings of points joined into a skin. ring(j) -> [[x,y,z,c,nacre,film,vein,open] ...] all of the same length; closed: around
export function skin(s, rings, closed = true) {
  const f = s.i.length, id = rings.map(r => r.map(v => s.v(...v))), m = rings[0].length;
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < (closed ? m : m - 1); i++) { const a = id[j][i], b = id[j][(i + 1) % m], c = id[j + 1][(i + 1) % m], d = id[j + 1][i]; s.q(a, b, c, d); }
  return { from: f, id };
}
const wob = (a, k, s) => noise2(Math.cos(a) * k + s * 7.3, Math.sin(a) * k - s * 3.1);

/** A walkable round place. y top, r what the body feels (the drawn edge lies 0.05 .. 0.3 m further out). kind: how the side falls away. depth: how far down
 *  o: {c top colour, side colour, under colour, nacre, film, vein, depth, taper 0..1 radius left at the bottom, lip height of the raised rim, seg, seed, out(a) -> extra reach} */
export function plate(s, x, y, z, r, o = {}) {
  const { c = C.cream, side = C.pearl, under = C.rose, nacre = .25, film = 0, vein = .3, depth = 5, taper = .6, lip = .10, seg = 40, seed = 1, scallop = .5, out = null, tiers = 3 } = o, R = a => { const lobes = Math.abs(Math.sin(a * Math.round(3 + (seed * 13 % 3)) + seed)) * .16 + Math.abs(Math.sin(a * 11 + seed * 5)) * .05; return r + .06 + lobes + (out ? out(a) : 0); };
  const rows = []; const add = f => { const l = []; for (let i = 0; i < seg; i++) l.push(f(i / seg * TAU)); rows.push(l); };
  const at = (a, rad, yy, ...rest) => [x + Math.cos(a) * rad, yy, z + Math.sin(a) * rad, ...rest];
  add(a => at(a, .002, y, c, nacre, film, vein * .4, 1));
  for (const t of [.35, .66, .86]) add(a => { const w = noise2(x + Math.cos(a) * r * t * .5, z + Math.sin(a) * r * t * .5); return at(a, r * t, y + w * .035, mix(c, side, .5 + .5 * w), nacre * (.6 + .5 * w), film, vein * (.4 + .4 * Math.max(0, w)), 1); });
  add(a => at(a, R(a) - .34, y + .01, c, nacre, film, vein, .92));
  add(a => at(a, R(a) - .16, y + lip, mix(c, C.cream, .6), nacre + .25, 0, vein * .6, 1));
  add(a => at(a, R(a) - .02, y + lip * .55, mix(c, C.cream, .8), nacre + .3, 0, vein * .3, 1));
  add(a => at(a, R(a), y - .16, side, nacre, .25, vein, .95));
  for (let j = 1; j <= tiers * 2; j++) { const t = j / (tiers * 2), odd = j & 1; add(a => { const k = 1 - (1 - taper) * Math.pow(t, .8), n = wob(a, 2.2, seed + j * .31), g = scallop * (.5 + .5 * Math.sin(a * (9 + (seed * 7 % 4 | 0)) + j * 1.3 + seed)); return at(a, (R(a) - .1) * k - (odd ? .16 : 0) - g * .22 * (r / 5) + n * .2 * (r / 5) * t, y - .16 - depth * t + n * .25, mix(side, under, clamp(t * 1.25 + n * .4)), nacre * (1 - t), .4 * (1 - t), vein * (1 - .3 * t), odd ? .55 : .8 - .35 * t); }); }
  const k = skin(s, rows); s.smooth(k.from); return s;
}
/** Table coral: a thin wide plate on a stem that grows out of the ground at foot [x, y, z] */
export function table(s, x, y, z, r, foot, o = {}) {
  const { c = C.blush, under = C.wine, rimc = C.cream, vein = .8, seg = 44, seed = 1, stem = .75, thick = .42, nacre = .12, frill = 1 } = o, rnd = rng(Math.floor(seed * 991) + 3);
  const R = a => r + .05 + frill * (.13 * Math.abs(Math.sin(a * 7 + seed * 3)) + .10 * Math.abs(Math.sin(a * 13 + seed))), rows = [], ring = f => { const l = []; for (let i = 0; i < seg; i++) l.push(f(i / seg * TAU)); rows.push(l); }, at = (a, q, yy, ...e) => [x + Math.cos(a) * q, yy, z + Math.sin(a) * q, ...e];
  ring(a => at(a, .002, y, c, nacre, 0, vein, 1));
  for (const t of [.28, .5, .72, .9]) ring(a => { const w = noise2(Math.cos(a) * t * 2.4 + seed * 5, Math.sin(a) * t * 2.4), g = .5 + .5 * Math.cos(t * r * 5.2 + w * 3); return at(a, r * t, y + .02 * g + w * .02, mix(c, mix(rimc, c, .4), g * .7), nacre, 0, vein * (.35 + .65 * g), .9 + .1 * g); }); // growth rings
  ring(a => at(a, R(a) - .10, y + .07, mix(c, rimc, .75), nacre + .1, 0, vein, 1)); ring(a => at(a, R(a), y - .02, rimc, nacre + .2, 0, vein, 1)); ring(a => at(a, R(a) - .07, y - thick * .5, mix(rimc, under, .5), .1, 0, 1, .8));
  const fx = foot[0] - x, fz = foot[2] - z; for (let j = 1; j <= 5; j++) { const t = j / 5, q = 1 - Math.pow(t, .62); ring(a => { const rib = Math.cos(a * Math.round(seg / 4)), rr = Math.max(stem, r * q * .97), k = smooth(.55, 1, t); return at(a, rr + rib * .10 * q, y - thick * .5 - (.10 + .42 * r) * Math.pow(t, 1.7) + rib * .06 * q, mix(under, c, .12 + .15 * rib * q + .25 * k), .05, 0, vein * (.8 + .2 * rib), .30 + .3 * t); }); }
  const k0 = skin(s, rows); s.smooth(k0.from);
  stalk(s, [[x, y - .25 * r, z], [x + fx * .25, y - .25 * r - (y - .25 * r - foot[1]) * .4, z + fz * .25], foot], [stem * 1.15, stem * .8, stem * 1.9], { c: under, c2: c, vein, seed, twine: 3, rnd });
  return s;
}
/** Curved stem through points with radii, ridged. c at the start, c2 at the end */
export function stalk(s, P, W, { c = C.rose, c2 = C.wine, vein = .6, seed = 1, seg = 12, steps = 12, ridge = .2, nacre = .05, twine = 2, cap = false, open = .75 } = {}) {
  const n = P.length - 1, cv = (L, t) => { const u = clamp(t) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, a = L[Math.max(0, i - 1)], b = L[i], d = L[i + 1], e = L[Math.min(n, i + 2)], g = (p, q, r, w) => .5 * (2 * q + (r - p) * f + (2 * p - 5 * q + 4 * r - w) * f * f + (3 * q - p - 3 * r + w) * f * f * f); return typeof b === 'number' ? Math.max(.01, g(a, b, d, e)) : [g(a[0], b[0], d[0], e[0]), g(a[1], b[1], d[1], e[1]), g(a[2], b[2], d[2], e[2])]; };
  const T = new THREE.Vector3(), A = new THREE.Vector3(1, 0, 0), B = new THREE.Vector3(), rows = [];
  for (let j = 0; j <= steps; j++) { const t = j / steps, p = cv(P, t), q = cv(P, t + .02), r = cv(P, t - .02); T.set(q[0] - r[0], q[1] - r[1], q[2] - r[2]).normalize(); A.addScaledVector(T, -A.dot(T)); if (A.lengthSq() < 1e-3) A.set(0, 0, 1).addScaledVector(T, -T.z); A.normalize(); B.crossVectors(T, A); const w = cv(W, t) * (cap && j === steps ? .05 : 1), l = [];
    for (let i = 0; i < seg; i++) { const a = i / seg * TAU, g = Math.sin(a * 3 + t * twine * 3 + seed) * ridge + noise2(Math.cos(a) * 1.7 + seed * 3, t * steps * .35) * ridge * 1.2, k = w * (1 + g), ca = Math.cos(a) * k, sa = Math.sin(a) * k; l.push([p[0] + A.x * ca + B.x * sa, p[1] + A.y * ca + B.y * sa, p[2] + A.z * ca + B.z * sa, mix(mix(c, c2, t), C.cream, clamp(g * 1.2)), nacre, 0, vein * (.6 + g), open + g]); } rows.push(l); }
  const k = skin(s, rows); s.smooth(k.from); return s;
}
/** One six-sided nacre column with a bevelled top, flat faces. clip {x, z, r}: nothing reaches past that circle. sides false: only the top is seen */
export function hex(s, x, y, z, r, bottom, { c = C.pearl, yaw = 0, nacre = .5, vein = .25, film = 0, tilt = 0, foot = C.rose, clip = null, sides = true } = {}) {
  const bv = Math.min(.09, r * .1), f = s.i.length, top = mix(c, C.cream, .45), corner = (i, q) => { let px = x + Math.cos(yaw + i / 6 * TAU) * q, pz = z + Math.sin(yaw + i / 6 * TAU) * q; if (clip) { const dx = px - clip.x, dz = pz - clip.z, d = Math.hypot(dx, dz), R = clip.r - (r - q); if (d > R) { px = clip.x + dx * R / d; pz = clip.z + dz * R / d; } } return [px, pz]; }, I = Array.from({ length: 6 }, (_, i) => corner(i, r - bv)), O = Array.from({ length: 6 }, (_, i) => corner(i, r)), yy = i => y + tilt * Math.cos(yaw + i / 6 * TAU) * r;
  let mx = 0, mz = 0; for (const p of I) { mx += p[0] / 6; mz += p[1] / 6; } const m = s.v(mx, y + .012, mz, top, nacre, film, vein * .4, 1);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, [ax, az] = I[i], [bx, bz] = I[j], [cx, cz] = O[i], [dx, dz] = O[j], sd = mul(c, i & 1 ? 1 : .86); if (Math.hypot(ax - bx, az - bz) < .02) continue; s.t(m, s.v(bx, yy(j), bz, top, nacre, film, vein * .5, 1), s.v(ax, yy(i), az, top, nacre, film, vein * .5, 1));
    s.q(s.v(ax, yy(i), az, C.cream, nacre, 0, 0, 1), s.v(bx, yy(j), bz, C.cream, nacre, 0, 0, 1), s.v(dx, yy(j) - bv, dz, C.cream, nacre, 0, 0, 1), s.v(cx, yy(i) - bv, cz, C.cream, nacre, 0, 0, 1)); if (!sides) continue;
    let u = s.v(cx, yy(i) - bv, cz, sd, nacre, .2, vein, .95), v = s.v(dx, yy(j) - bv, dz, sd, nacre, .2, vein, .95); const h = y - bv - bottom, n = h > 7 ? 2 : 1; for (let q = 1; q <= n; q++) { const t = q / n, cc = mix(sd, foot, smooth(.45, 1, t) * .75), u2 = s.v(cx, y - bv - h * t, cz, cc, nacre * (1 - .5 * t), .2, vein, .95 - .55 * t), v2 = s.v(dx, y - bv - h * t, dz, cc, nacre * (1 - .5 * t), .2, vein, .95 - .55 * t); s.q(u, v, v2, u2); u = u2; v = v2; } }
  s.smooth(f); return s;
}
/** Organ pipes: hexes that fill a circle of radius r at height y, cut clean at its edge, and lower ones around it. keep(x, z, y): may a lower one stand there */
export function organ(s, x, y, z, r, bottom, { size = .8, seed = 1, skirt = 1, drop = [.8, 4], c = C.cream, nacre = .5, keep = null } = {}) {
  const rnd = rng(Math.floor(seed * 977) + 11), a0 = rnd() * TAU, sx = size * 1.5, sz = size * Math.sqrt(3), M = Math.ceil((r + skirt * size * 2.4) / sx) + 1, low = [], ca = Math.cos(a0), sa = Math.sin(a0), clip = { x, z, r: r + .14 };
  for (let i = -M; i <= M; i++) for (let j = -M; j <= M; j++) { const u = i * sx, v = (j + (i & 1) * .5) * sz, d = Math.hypot(u, v), px = x + u * ca - v * sa, pz = z + u * sa + v * ca, cc = mul(mix(c, rnd() < .6 ? C.blush : C.teal, rnd() * .3), .82 + .3 * rnd()), jt = -rnd() * .05, q = rnd(), q2 = rnd(), o = { c: cc, yaw: a0, nacre, film: q < .3 ? .5 : 0 };
    if (d < r + size * .9) hex(s, px, y + jt, pz, size * 1.005, bottom, { ...o, tilt: (q2 - .5) * .02, clip: d > r - size * 1.05 ? clip : null, sides: d > r - size * 1.9 });
    if (d > r - size * .4 && d < r + skirt * size * 2.1 && q < .86) { const yy = y - drop[0] - (drop[1] - drop[0]) * q2 * (.4 + .6 * clamp((d - r) / (size * 2))); if (yy < bottom + 1 || keep && !keep(px, pz, yy)) continue; hex(s, px, yy, pz, size * 1.005, bottom, { ...o, tilt: (q - .4) * .05 }); low.push({ x: px, y: yy, z: pz, r: size }); } }
  return low;
}
/** Rounded reef boulder, brain coral dome */
export function dome(s, x, y, z, r, { h = .7, c = C.pearl, c2 = C.rose, vein = .4, nacre = .05, seed = 1, seg = 18, rows: nr = 7, rough = .16, film = 0 } = {}) {
  const rows = []; for (let j = 0; j <= nr; j++) { const t = j / nr, e = t * Math.PI * .62, l = []; for (let i = 0; i < seg; i++) { const a = i / seg * TAU, dx = Math.sin(e) * Math.cos(a), dz = Math.sin(e) * Math.sin(a), dy = Math.cos(e), n = noise2(dx * 1.6 + seed * 3, dz * 1.6 + dy * 1.3 - seed) + .5 * noise2(dx * 4 - seed, dz * 4 + dy * 3), k = r * (1 + rough * n); l.push([x + dx * k, y + dy * k * h, z + dz * k, mix(c, c2, clamp(.35 + n * .6 + t * .4)), nacre, film, vein, clamp(1 - t * .55)]); } rows.push(l); }
  const k = skin(s, rows); s.smooth(k.from); return s;
}
