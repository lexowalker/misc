// Mesh kit of the far shore. A Soup collects many shapes into one mesh of old coral stone: positions and normals in world space, a colour per vertex (linear albedo),
// and aK = (nacre 0..1, water film 0..1, living veins 0..1, openness 0..1). One material draws them all (look.js, reef). The colour has a fourth number, `u`:
// 1 = plain stone. FAR = a giant on the horizon, drawn with patterns of its own size. 0 .. 0.9 = a face of a nacre column: how far across it (its edges are 0 and 0.9), and then aK = (nacre, seam, number of the column, openness).
import * as THREE from 'three';
import { noise2, rng, smooth, clamp } from '../../core/noise.js';
export const TAU = Math.PI * 2;
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
// linear colours of the place
export const C = { pearl: [.68, .58, .50], cream: [.74, .62, .50], rose: [.66, .33, .30], blush: [.76, .50, .43], wine: [.44, .17, .20], teal: [.13, .38, .37], deep: [.03, .11, .13], violet: [.42, .30, .50], gold: [.72, .46, .19], bone: [.66, .58, .50], moss: [.10, .20, .12], slate: [.20, .20, .24], lilac: [.52, .47, .60] };

export const FAR = 0.97;
export class Soup {
  constructor(u = 1) { this.p = []; this.n = []; this.c = []; this.u = []; this.k = []; this.i = []; this.plain = u; }
  get count() { return this.p.length / 3; } get tris() { return this.i.length / 3; }
  v(x, y, z, c, nacre = 0, film = 0, vein = 0, open = 1, u = this.plain) { this.u.push(u); this.p.push(x, y, z); this.n.push(0, 0, 0); this.c.push(c[0], c[1], c[2]); this.k.push(nacre, film, vein, open); return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** smooth normals for the triangles added since `from` (index count) */
  smooth(from = 0) { const { p, n, i } = this; for (let j = from; j < i.length; j += 3) { const a = i[j] * 3, b = i[j + 1] * 3, c = i[j + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; } } return this; }
  /** one geometry, or several cut along a grid of `size` metres so that what is out of sight is not drawn */
  parts(size = 0) { if (!size) return [this.build()]; const m = new Map(), { p, i } = this; for (let j = 0; j < i.length; j += 3) { const a = i[j] * 3, k = Math.floor((p[a] + 1e4) / size) + ',' + Math.floor((p[a + 2] - 1e4) / size); let l = m.get(k); if (!l) m.set(k, l = []); l.push(i[j], i[j + 1], i[j + 2]); } return [...m.values()].map(l => { const s = new Soup(), id = new Map(); for (const v of l) { let q = id.get(v); if (q === undefined) { q = s.p.length / 3; id.set(v, q); for (let e = 0; e < 3; e++) { s.p.push(p[v * 3 + e]); s.n.push(this.n[v * 3 + e]); s.c.push(this.c[v * 3 + e]); } s.u.push(this.u[v]); for (let e = 0; e < 4; e++) s.k.push(this.k[v * 4 + e]); } s.i.push(q); } return s.build(); }); }
  build() {
    const { p, n, c, u, k, i } = this, N = this.count, g = new THREE.BufferGeometry(), nn = new Int8Array(N * 4), cc = new Uint8Array(N * 4), kk = new Uint8Array(N * 4), s8 = v => Math.round(Math.sqrt(clamp(v)) * 255);
    for (let j = 0; j < N; j++) { const l = 1 / (Math.hypot(n[j * 3], n[j * 3 + 1], n[j * 3 + 2]) || 1); for (let q = 0; q < 3; q++) { nn[j * 4 + q] = Math.round(n[j * 3 + q] * l * 127); cc[j * 4 + q] = s8(c[j * 3 + q]); } cc[j * 4 + 3] = Math.round(clamp(u[j]) * 255); for (let q = 0; q < 4; q++) kk[j * 4 + q] = Math.round(clamp(k[j * 4 + q]) * 255); } // colour goes in as its square root, the shader squares it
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
/** Organ pipes: six-sided nacre columns that fill a circle of radius r at height y, their rim broken a little, and lower ones around it that step down and never leave a hole he could fall into.
 *  Only faces that can be seen are made, and every face knows where it meets a neighbour (a seam that glows) and where its edge is free (chipped). keep(x, z, y): may a lower one stand there */
export function organ(s, x, y, z, r, bottom, { size = .8, seed = 1, skirt = 1, drop = [.8, 4], nacre = .5, keep = null } = {}) {
  const rnd = rng(Math.floor(seed * 977) + 11), a0 = rnd() * TAU, sx = size * 1.5, sz = size * Math.sqrt(3), M = Math.ceil((r + skirt * size * 2.4) / sx) + 1, ca = Math.cos(a0), sa = Math.sin(a0), G = new Map(), key = (i, j) => i * 512 + j, floor = bottom + 1;
  for (let i = -M; i <= M; i++) for (let j = -M; j <= M; j++) { const u = i * sx, v = (j + (i & 1) * .5) * sz, d = Math.hypot(u, v), px = x + u * ca - v * sa, pz = z + u * sa + v * ca, t = rnd(), q = rnd(), q2 = rnd(), jt = rnd();
    if (d > r + skirt * size * 2.1 && d > r + size * .9) continue; const c = { i, j, u, v, x: px, z: pz, id: rnd(), tint: t, core: d < r + size * .9, cut: d > r - size * 1.05, top: y - jt * .05, R: r + .05 + .33 * jt * jt - (rnd() < .22 ? .3 * size : 0), h: -1e3, way: false };
    if (d > r - size * .4 && d < r + skirt * size * 2.1) { const yy = y - drop[0] - (drop[1] - drop[0]) * (.25 + .75 * q2) * (.4 + .6 * clamp((d - r) / (size * 2))); c.way = !!keep && !keep(px, pz, Math.max(yy, floor)); if (!c.way && (q < .86 || d < r + size * 1.9) && yy >= floor) c.h = yy; } G.set(key(i, j), c); }
  const nb = (c, k) => { const a = (30 + 60 * k) * Math.PI / 180, u = c.u + sz * Math.cos(a), v = c.v + sz * Math.sin(a), i = Math.round(u / sx), j = Math.round(v / sz - (i & 1) * .5); return G.get(key(i, j)); };
  // holes between the columns fill up to where he can step out of them
  for (let run = 0, more = true; more && run < 40; run++) { more = false; for (const c of G.values()) { if (c.way || c.cut === false) continue; let m = 1e3; for (let k = 0; k < 6; k++) { const n = nb(c, k); m = Math.min(m, !n || n.way ? -1e3 : n.cut ? (n.f ?? 1e3) : 1e3); } const f = Math.max(c.h, m); if (f !== (c.f ?? 1e3)) { c.f = f; more = true; } } }
  const low = []; for (const c of G.values()) { if (c.way) c.f = -1e3; if (c.f > 900 || c.f === undefined) c.f = c.h; if (c.f > c.h && c.f > -900) c.f -= .1 + .5 * c.id; if (c.cut && c.f > floor - .5) low.push({ x: c.x, y: c.f, z: c.z, r: size }); }
  const tall = n => !n ? -1e3 : n.core && !n.cut ? n.top : n.f, V = (px, py, pz, c, na, seam, id, op, u) => s.v(px, py, pz, c, na, seam, id, op, u);
  const col = (c, top, edge, clipR) => { const f = s.i.length, tone = c.tint < .3 ? mix(C.pearl, C.lilac, .55) : c.tint < .55 ? mix(C.pearl, C.blush, .45) : C.pearl, cc = mul(tone, .84 + .3 * c.id), pale = mix(cc, C.cream, .5), P = q => { const o = []; for (let k = 0; k < 6; k++) { const a = a0 + k / 6 * TAU, w = q(k); let px = c.x + Math.cos(a) * w, pz = c.z + Math.sin(a) * w; if (clipR) { const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz), R = clipR - (size - w); if (d > R) { px = x + dx * R / d; pz = z + dz * R / d; } } o.push([px, pz]); } return o; };
    const hash = k => { const v = Math.sin((c.id * 97 + k * 12.9 + top) * 43.7) * 4375.5; return v - Math.floor(v); }, bv = [0, 1, 2, 3, 4, 5].map(k => size * (.05 + .16 * hash(k) ** 2)), I = P(k => size - bv[k]), O = P(() => size * 1.003), tilt = clipR || edge === 2 ? 0 : (c.id - .5) * .10, yy = k => top + tilt * Math.cos(k / 6 * TAU) * size;
    let mx = 0, mz = 0; for (const p of I) { mx += p[0] / 6; mz += p[1] / 6; } const m = V(mx, top + .012, mz, pale, nacre, 0, c.id, 1, .45);
    for (let k = 0; k < 6; k++) { const l = (k + 1) % 6, [ax, az] = I[k], [bx, bz] = I[l], [ex, ez] = O[k], [dx, dz] = O[l]; if (Math.hypot(ex - dx, ez - dz) < .02) continue; s.t(m, V(bx, yy(l), bz, pale, nacre, 0, c.id, 1, 0), V(ax, yy(k), az, pale, nacre, 0, c.id, 1, 0));
      const ya = yy(k) - bv[k] * .9, yb = yy(l) - bv[l] * .9; s.q(V(ax, yy(k), az, C.cream, nacre * .4, 0, c.id, 1, 0), V(bx, yy(l), bz, C.cream, nacre * .4, 0, c.id, 1, 0), V(dx, yb, dz, C.cream, nacre * .4, 0, c.id, 1, 0), V(ex, ya, ez, C.cream, nacre * .4, 0, c.id, 1, 0)); if (edge === 2) continue;
      const n = nb(c, k), rim = clipR > 0, under = Math.max(bottom, rim ? Math.min(c.f, ...[k + 5, k, k + 1].map(q => { const o = nb(c, q % 6); return o ? Math.max(o.f, -900) : -900; }).filter(h => h > -900), top) - .06 : tall(n) - .06); if (rim && n && n.core && (!n.cut || n.R >= c.R)) continue; if (under > Math.min(ya, yb) - .04) continue;
      const lo = Math.max(under, bottom), pa = tall(nb(c, (k + 5) % 6)), pb = tall(nb(c, (k + 1) % 6)), seam = (h, yv) => rim ? .8 : smooth(-.25, .25, h - yv), H = Math.min(ya, yb) - lo, cut = [[1, 0]]; if (H > .9) cut.push([(lo + Math.min(.42, H * .3)), 1]); if (H > 5) cut.splice(1, 0, [lo + H * .55, 1]); cut.push([lo, 1]);
      let pu = null, pw = null; for (let q = 0; q < cut.length; q++) { const [h, abs] = cut[q], ha = abs ? h : ya, hb = abs ? h : yb, t = q / (cut.length - 1), op = q === cut.length - 1 ? .06 : q === cut.length - 2 && cut.length > 2 ? .55 : 1, cv = mix(cc, C.rose, .28 * smooth(.3, 1, t)), u2 = V(ex, ha, ez, cv, nacre, seam(pa, ha), c.id, op, 0), v2 = V(dx, hb, dz, cv, nacre, seam(pb, hb), c.id, op, .9); if (pu !== null) s.q(pu, pw, v2, u2); pu = u2; pw = v2; } }
    s.smooth(f); };
  for (const c of G.values()) { if (c.core) col(c, c.top, c.cut ? 1 : 2, c.cut ? c.R : 0); if (c.cut && c.f > floor - .5) col(c, c.f, 0, 0); }
  return low;
}
/** Rounded reef boulder, brain coral dome */
export function dome(s, x, y, z, r, { h = .7, c = C.pearl, c2 = C.rose, vein = .4, nacre = .05, seed = 1, seg = 18, rows: nr = 7, rough = .16, film = 0 } = {}) {
  const rows = []; for (let j = 0; j <= nr; j++) { const t = j / nr, e = t * Math.PI * .62, l = []; for (let i = 0; i < seg; i++) { const a = i / seg * TAU, dx = Math.sin(e) * Math.cos(a), dz = Math.sin(e) * Math.sin(a), dy = Math.cos(e), n = noise2(dx * 1.6 + seed * 3, dz * 1.6 + dy * 1.3 - seed) + .5 * noise2(dx * 4 - seed, dz * 4 + dy * 3), k = r * (1 + rough * n); l.push([x + dx * k, y + dy * k * h, z + dz * k, mix(c, c2, clamp(.35 + n * .6 + t * .4)), nacre, film, vein, clamp(1 - t * .55)]); } rows.push(l); }
  const k = skin(s, rows); s.smooth(k.from); return s;
}

/** A giant of the horizon that carries plates: a flared stem out of a reef, plates with torn wavy rims, gardens on them and curtains hanging under them. P = [[height, radius], ...] from the top down */
export function giant(s, x, z, P, w, { c = C.rose, c2 = C.wine, seed = 1, seg = 28, lean = 0, base = -6 } = {}) {
  const rnd = rng(Math.floor(seed * 733) + 5), H = P[0][0], la = rnd() * TAU, ax = y => x + Math.cos(la) * lean * Math.max(0, y / H) ** 1.6, az = y => z + Math.sin(la) * lean * Math.max(0, y / H) ** 1.6;
  { const m = Math.max(9, Math.round(seg * .42)), rows = []; for (const [y, k, n] of [[base, 3.1, .5], [.4, 2.3, .5], [H * .05 + 2, 1.55, .3], [H * .22, 1.05, .25], [H * .5, .82, .2], [H * .8, .78, .18], [H * .97, 1.0, .1]]) rows.push(Array.from({ length: m }, (_, i) => { const a = i / m * TAU, g = 1 + n * (noise2(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4 + y * .02) + .35 * Math.sin(a * 5 + seed + y * .05)); return [ax(y) + Math.cos(a) * w * k * g, y, az(y) + Math.sin(a) * w * k * g, mix(c2, c, clamp(y / H * .7 + .12 * Math.sin(a * 5 + seed))), 0, 0, .3, .55 + .3 * clamp(1 - y / H)]; })); const k = skin(s, rows.reverse()); s.smooth(k.from); }
  P.forEach(([y, R], q) => { const cx = ax(y) + (q ? (rnd() - .5) * R * .5 : 0), cz = az(y) + (q ? (rnd() - .5) * R * .5 : 0), sd = seed + q * 3.7, n = Math.max(14, Math.round(seg * (R > 22 ? 1.25 : 1))), rim = a => R * (1 + .16 * noise2(Math.cos(a) * 1.5 + sd, Math.sin(a) * 1.5) + .09 * noise2(Math.cos(a) * 5 + sd, Math.sin(a) * 5)), wave = a => R * .075 * noise2(Math.cos(a) * 2.1 - sd, Math.sin(a) * 2.1), th = R * .045 + .5;
    const row = (f, dy, col, op, drip = 0) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU, rr = rim(a) * f; return [cx + Math.cos(a) * rr, y + dy + wave(a) * f * f - drip * (.12 + .88 * Math.pow(Math.abs(Math.sin(i * 2.39 + sd)), 2.2)), cz + Math.sin(a) * rr, col, 0, 0, drip ? 1 : .3, op]; });
    const k = skin(s, [row(.01, R * .035, c, 1), row(.55, R * .03, c, 1), row(.9, 0, mix(c, C.cream, .25), 1), row(1, -th * .3, mix(c, C.cream, .5), 1), row(.985, -th, c, .7, R * .20), row(.90, -th * 1.1, c2, .4), row(.45, -th - R * .13, c2, .22), row(Math.min(.3, w * .8 / R), -th - R * .30, c2, .3)]); s.smooth(k.from);
    // crowns of coral on the plate, a scale for the eye
    const g = 2 + (rnd() * 3 | 0); for (let i = 0; i < g; i++) { const a = rnd() * TAU, d = R * (.25 + .5 * rnd()), tx = cx + Math.cos(a) * d, tz = cz + Math.sin(a) * d, ty = y + R * .02, hh = 1.6 + R * .11 * (.6 + rnd()); tuft(s, tx, ty, tz, hh, rnd, rnd() < .5 ? C.blush : C.gold); } });
}
/** a small crown of coral fingers seen from far away */
export function tuft(s, x, y, z, h, rnd, c) { const f = s.i.length; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + rnd() * .7, l = i ? .75 : .15, tx = x + Math.cos(a) * h * l * (.6 + .5 * rnd()), tz = z + Math.sin(a) * h * l * (.6 + .5 * rnd()), ty = y + h * (i ? .55 + .4 * rnd() : 1.05), w = h * .13, id = []; for (let j = 0; j < 3; j++) { const b = j / 3 * TAU; id.push(s.v(x + Math.cos(b) * w * 1.5, y - h * .1, z + Math.sin(b) * w * 1.5, mul(c, .5), 0, 0, 0, .6)); id.push(s.v(tx + Math.cos(b) * w * .6, ty, tz + Math.sin(b) * w * .6, mix(c, C.cream, .6), 0, 0, .5, 1)); } const top = s.v(tx * 1.06 - x * .06, ty + w, tz * 1.06 - z * .06, C.cream, 0, 0, .5, 1); for (let j = 0; j < 3; j++) { const k = (j + 1) % 3; s.q(id[j * 2], id[j * 2 + 1], id[k * 2 + 1], id[k * 2]); s.t(id[j * 2 + 1], top, id[k * 2 + 1]); } } s.smooth(f); }
/** A sea stack: layers of old reef, each with its own overhang, one shoulder lower than the other */
export function stack(s, x, z, H, w, { c = C.rose, c2 = C.wine, seed = 1, seg = 15 } = {}) {
  const rnd = rng(Math.floor(seed * 517) + 9), rows = [], la = rnd() * TAU, n = 7, ln = H * .10 * (rnd() - .3); const ring = (y, k, op, col, ox = 0, oz = 0, tw = 0) => rows.push(Array.from({ length: seg }, (_, i) => { const a = i / seg * TAU, g = 1 + .30 * noise2(Math.cos(a) * 1.2 + seed, Math.sin(a) * 1.2 + y * .012) + .10 * noise2(Math.cos(a) * 3.5 - seed, Math.sin(a) * 3.5 + y * .06), cut = 1 - .32 * smooth(.2, 1, Math.cos(a - la)) * smooth(.45, .8, y / H), t = y / H; return [x + ox + Math.cos(a) * w * k * g * cut + Math.cos(la) * ln * t, y + tw * w * Math.cos(a - la * 2) + H * .05 * noise2(Math.cos(a) * 1.3, Math.sin(a) * 1.3 + seed) * t, z + oz + Math.sin(a) * w * k * g * cut + Math.sin(la) * ln * t, col, 0, 0, .3, op]; }));
  ring(-6, 2.2, .5, c2); ring(.3, 1.75, .6, c2); let t = .10; for (let j = 0; j < n && t < .95; j++) { const y = H * t, k = (1.36 - .72 * Math.pow(t, .8)) * (.82 + .34 * rnd()), over = rnd(), ox = (rnd() - .5) * w * .45 * t, oz = (rnd() - .5) * w * .45 * t, tw = (rnd() - .5) * .5, lip = over > .45 ? .16 * over : .03; ring(y - H * .06, k * (1 - lip), .40, mix(c2, c, .2 * t), ox, oz, tw); ring(y, k * (1 + lip * .3), .85, mix(c2, c, .5 + .4 * t), ox, oz, tw); if (over > .45) ring(y + H * .018, k * .95, 1, mix(c, C.cream, .12), ox, oz, tw); t += .10 + .20 * rnd(); } ring(H * 1.0, .42, 1, c); ring(H * 1.012, .01, 1, c);
  const k = skin(s, rows.reverse()); s.smooth(k.from); for (let i = 0; i < 4; i++) { const a = rnd() * TAU, d = w * .3 * rnd(); tuft(s, x + Math.cos(la) * ln + Math.cos(a) * d, H * .99, z + Math.sin(la) * ln + Math.sin(a) * d, 2 + H * .07 * (.5 + rnd()), rnd, rnd() < .5 ? C.blush : C.violet); }
}
/** an arch of reef that stands in the sea, with curtains under the span */
export function gate(s, x, z, h, w, q, t, { c = C.rose, c2 = C.wine, seed = 1, seg = 12 } = {}) {
  const dx = Math.cos(q) * w, dz = Math.sin(q) * w, P = [[x - dx * 1.06, -6, z - dz * 1.06], [x - dx * .97, h * .42, z - dz * .97], [x - dx * .45, h * .93, z - dz * .45], [x + dx * .25, h * .98, z + dz * .25], [x + dx * .88, h * .52, z + dz * .88], [x + dx * 1.1, -6, z + dz * 1.1]]; stalk(s, P, [t * 2.7, t * 1.15, t * .95, t * .8, t * 1.2, t * 2.9], { c: c2, c2: c, seg, steps: 18, seed, vein: .3, ridge: .30, twine: 4 });
  const rnd = rng(seed * 71 + 3), f = s.i.length; for (let i = 0; i < 11; i++) { const u = -.62 + 1.2 * i / 10, px = x + dx * u, pz = z + dz * u, y = h * (.97 - .42 * Math.pow(Math.abs(u - .1), 2.2)) - t * .5, l = h * (.05 + .16 * rnd() * rnd()) + 1, r = t * (.14 + .2 * rnd()), top = [], tip = s.v(px, y - l, pz, C.cream, 0, 0, 1, .6); for (let j = 0; j < 4; j++) { const b = j / 4 * TAU; top.push(s.v(px + Math.cos(b) * r, y, pz + Math.sin(b) * r, c2, 0, 0, .3, .4)); } for (let j = 0; j < 4; j++) s.t(top[j], top[(j + 1) % 4], tip); } s.smooth(f);
  for (let i = 0; i < 3; i++) { const u = -.3 + .35 * i; tuft(s, x + dx * u, h * (.98 - .1 * Math.abs(u)) + t * .35, z + dz * u, 2 + h * .06, rnd, C.blush); }
}
