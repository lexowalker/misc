// Geometry kit for the flora: a tiny mesh builder, gnarled tubes, blades and petals, procedural stand-ins for missing models,
// and a runtime LOD maker (vertex clustering that keeps UV islands) so any generated model gets cheap distant versions.
//
// Plant vertex format (material 'plant'):
//   color  vec3  albedo (linear)
//   aG     vec4  x emissive strength (>0 uses the instance tint, <0 uses vertex colour), y sway in metres, z bloom weight (0 closed pose .. 1), w visible range in m
//   aC     vec3  closed pose position, only for petals (aG.z > 0)
import * as THREE from 'three';
import { rng, noise2, fbm } from '../../core/noise.js';

const V = () => new THREE.Vector3();
export class Geo {
  constructor(range = 60) { this.p = []; this.n = []; this.c = []; this.g = []; this.u = []; this.k = []; this.i = []; this.range = range; this.closed = false; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, col, e = 0, sway = 0, bloom = 0, cx = 0, cy = 0, cz = 0, u = 0, w = 0) {
    this.p.push(x, y, z); const l = 1 / (Math.hypot(nx, ny, nz) || 1); this.n.push(nx * l, ny * l, nz * l); this.c.push(col[0], col[1], col[2]);
    this.g.push(e, sway, bloom, this.range); this.u.push(u, w); if (bloom) this.closed = true; this.k.push(cx, cy, cz); return this.p.length / 3 - 1;
  }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  build({ plant = true, uv = false } = {}) {
    const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3));
    if (plant) g.setAttribute('aG', f(this.g, 4)); if (plant && this.closed) g.setAttribute('aC', f(this.k, 3)); if (uv) g.setAttribute('uv', f(this.u, 2));
    g.setIndex(this.count > 65535 ? new THREE.BufferAttribute(new Uint32Array(this.i), 1) : new THREE.BufferAttribute(new Uint16Array(this.i), 1)); g.computeBoundingSphere(); return g;
  }
}
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const mul3 = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// Ridged, twisted tube through points P [[x,y,z]..] with radii R. Looks like root or bark thanks to the ridges and the analytic normals.
const _t = V(), _a = V(), _b = V(), _q = new THREE.Quaternion(), _t0 = V();
export function tube(b, P, R, sides, { ridge = 0.16, ridgeN = 3, twist = 0.5, seed = 1, col = () => [.05, .045, .04], e = () => 0, sway = () => 0, uk = 1, vk = 0.35 } = {}) {
  const n = P.length; let len = 0; _t0.set(P[1][0] - P[0][0], P[1][1] - P[0][1], P[1][2] - P[0][2]).normalize();
  _a.set(0, 1, 0); if (Math.abs(_t0.y) > .9) _a.set(1, 0, 0); _a.addScaledVector(_t0, -_a.dot(_t0)).normalize(); const base = b.count, W = sides + 1;
  for (let i = 0; i < n; i++) {
    const p = P[i], pa = P[Math.max(0, i - 1)], pb = P[Math.min(n - 1, i + 1)]; _t.set(pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]).normalize();
    _q.setFromUnitVectors(_t0, _t); _a.applyQuaternion(_q); _a.addScaledVector(_t, -_a.dot(_t)).normalize(); _b.crossVectors(_t, _a); _t0.copy(_t); if (i) len += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]);
    const t = i / (n - 1), r0 = R[i];
    for (let j = 0; j < W; j++) {
      const a = j / sides * Math.PI * 2, ph = a * ridgeN + len * twist + seed, w = ridge * (Math.sin(ph) + .5 * Math.sin(ph * 2 + seed * 1.7)), r = r0 * (1 + w), dr = ridge * (Math.cos(ph) * ridgeN + Math.cos(ph * 2 + seed * 1.7) * ridgeN) / (1 + w);
      const c = Math.cos(a), s = Math.sin(a), nx = _a.x * c + _b.x * s, ny = _a.y * c + _b.y * s, nz = _a.z * c + _b.z * s, tx = -_a.x * s + _b.x * c, ty = -_a.y * s + _b.y * c, tz = -_a.z * s + _b.z * c;
      b.v(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx - tx * dr, ny - ty * dr, nz - tz * dr, col(t, ny, w / (ridge * 1.5 || 1), len), e(t, ny), sway(t), 0, 0, 0, 0, j / sides * uk, len * vk);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const o = base + i * W + j; b.q(o, o + 1, o + W + 1, o + W); }
}
// Tapered ribbon along points with a side vector: blades, leaves, petals, hanging moss. o.closed gives the folded pose points.
export function ribbon(b, P, W, side, { c0, c1, e0 = 0, e1 = 0, sway = () => 0, up = .35, closed = null, closedSide = null, bloom = 0, tip = true, cup = 0 } = {}) {
  const n = P.length; let L0 = -1, R0 = -1;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), p = P[i], pa = P[Math.max(0, i - 1)], pb = P[Math.min(n - 1, i + 1)], dx = pb[0] - pa[0], dy = pb[1] - pa[1], dz = pb[2] - pa[2];
    let nx = side[1] * dz - side[2] * dy, ny = side[2] * dx - side[0] * dz, nz = side[0] * dy - side[1] * dx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny = ny / l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } ny += up;
    const col = mix3(c0, c1, t), e = e0 + (e1 - e0) * t * t, w = W[i] * .5, s = sway(t), k = closed ? closed[i] : p, ks = closedSide || side, cu = cup * W[i];
    if (tip && i === n - 1) { const T = b.v(p[0], p[1], p[2], nx, ny, nz, col, e, s, bloom, k[0], k[1], k[2]); b.t(L0, R0, T); }
    else {
      const L = b.v(p[0] - side[0] * w, p[1] - side[1] * w + cu, p[2] - side[2] * w, nx + side[0] * .35, ny, nz + side[2] * .35, col, e, s, bloom, k[0] - ks[0] * w, k[1] - ks[1] * w, k[2] - ks[2] * w);
      const R = b.v(p[0] + side[0] * w, p[1] + side[1] * w + cu, p[2] + side[2] * w, nx - side[0] * .35, ny, nz - side[2] * .35, col, e, s, bloom, k[0] + ks[0] * w, k[1] + ks[1] * w, k[2] + ks[2] * w);
      if (i) b.q(L0, R0, R, L); L0 = L; R0 = R;
    }
  }
}
// Surface of revolution, profile [[r,y]..] from bottom to top; e(t,i) emissive
export function lathe(b, x, y, z, prof, sides, { col, e = () => 0, sway = 0, sx = 1, wob = 0, seed = 0 } = {}) {
  const base = b.count, W = sides + 1, n = prof.length;
  for (let i = 0; i < n; i++) {
    const [r, h] = prof[i], a0 = prof[Math.max(0, i - 1)], a1 = prof[Math.min(n - 1, i + 1)], dr = a1[0] - a0[0], dh = a1[1] - a0[1];
    for (let j = 0; j < W; j++) { const a = (j % sides) / sides * Math.PI * 2, k = 1 + wob * Math.sin(a * 3 + seed) + wob * .6 * Math.sin(a * 5 + seed * 2), c = Math.cos(a), s = Math.sin(a); b.v(x + c * r * k * sx, y + h, z + s * r * k * sx, c * dh, -dr, s * dh, typeof col === 'function' ? col(i / (n - 1), i) : col, e(i / (n - 1), i), sway * Math.max(0, h), 0, 0, 0, 0, j / sides * 6, i / (n - 1) * 1.5); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < sides; j++) { const o = base + i * W + j; b.q(o, o + W, o + W + 1, o + 1); }
}

// ---------- small plants ----------
const TAU = Math.PI * 2;
export function grassPatch({ seed = 1, blades = 24, size = .75, h = [.35, .9], w = .035, segs = 3, c0 = [.012, .03, .016], c1 = [.05, .13, .05], e1 = 0, range = 42, lean = .5, sway = .1 }) {
  const b = new Geo(range), r = rng(seed);
  for (let i = 0; i < blades; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * size, x = Math.cos(a) * d, z = Math.sin(a) * d, H = (h[0] + (h[1] - h[0]) * r()) * (1 - .35 * d / size), y = r() * TAU, ln = lean * H * (.4 + r()), dx = Math.cos(y), dz = Math.sin(y), s = [-dz, 0, dx], ww = w * (.7 + .6 * r()), P = [], W = [], k = .75 + .5 * r();
    for (let j = 0; j <= segs; j++) { const t = j / segs; P.push([x + dx * ln * t * t, H * t * (1 - .18 * t), z + dz * ln * t * t]); W.push(ww * (1 - t * .55)); }
    ribbon(b, P, W, s, { c0: mul3(c0, k), c1: mul3(c1, k), e1, up: .9, sway: t => sway * H * t * t });
  }
  return b.build();
}
export function fern({ seed = 2, fronds = 9, len = 1.05, simple = false, range = 46 }) {
  const b = new Geo(range), r = rng(seed), c0 = [.012, .035, .018], c1 = [.05, .15, .06];
  for (let i = 0; i < fronds; i++) {
    const a = (i + r() * .6) / fronds * TAU, L = len * (.7 + .5 * r()), dx = Math.cos(a), dz = Math.sin(a), s = [-dz, 0, dx], pt = t => [dx * L * (.12 + t * .88) * (.75 + .25 * t), L * (.85 * t * 1.35 - 1.02 * t * t * .95) + .05, dz * L * (.12 + t * .88) * (.75 + .25 * t)], sw = t => .05 * t;
    if (simple) { ribbon(b, [0, .25, .5, .75, 1].map(pt), [.05, .3 * L, .34 * L, .2 * L, 0], s, { c0, c1, up: .8, sway: sw, cup: .1 }); continue; }
    ribbon(b, [0, .33, .66, 1].map(pt), [.03, .025, .02, 0], s, { c0: [.03, .03, .015], c1, up: .6, sway: sw });
    const N = 9; for (let j = 1; j <= N; j++) { const t = j / (N + 1) * .97 + .04, p = pt(t), q = pt(Math.min(1, t + .09)), w = L * .33 * Math.sin(Math.PI * Math.min(1, t * .92 + .1)) * (.85 + .3 * r()), ww = L * .085, col = mix3(c0, c1, .25 + .75 * t);
      for (const sd of [-1, 1]) { const fx = q[0] - p[0], fy = q[1] - p[1], fz = q[2] - p[2], tx = p[0] + s[0] * sd * w + fx * .9, ty = p[1] - w * .22 + fy * .6, tz = p[2] + s[2] * sd * w + fz * .9;
        const A = b.v(p[0] - fx * .2, p[1], p[2] - fz * .2, dx * .2, 1, dz * .2, mul3(col, .55), 0, sw(t)), B = b.v(p[0] + (tx - p[0]) * .45 + dx * ww, p[1] + (ty - p[1]) * .3 + .015, p[2] + (tz - p[2]) * .45 + dz * ww, 0, 1, 0, col, 0, sw(t)), C = b.v(tx, ty, tz, s[0] * sd * .5, .8, s[2] * sd * .5, mul3(col, 1.25), 0, sw(t) * 1.2); b.t(A, B, C); } }
  }
  return b.build();
}
// Cluster of small ground mushrooms. Emission: glowing gills and rim (tint), dark wet cap.
export function shroomlets({ seed = 3, n = 6, size = .35, h = .28, sides = 8, range = 60, spread = .42, flat = .5, lo = false }) {
  const b = new Geo(range), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = i ? spread * (.35 + .65 * r()) : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, k = i ? .3 + .6 * r() : 1, R = size * k * .5, H = h * k * (.8 + .6 * r()), cH = R * flat, o = { sway: 0, wob: .05, seed: i };
    lathe(b, x, -.03, z, [[R * .2, 0], [R * .13, H * .6], [R * .16, H]], lo ? 3 : Math.max(4, sides - 3), { ...o, col: [.14, .17, .15], e: t => .05 + .22 * t * t });
    lathe(b, x, H - .03, z, lo ? [[R * .14, cH * .12], [R, 0], [R * .7, cH * .7], [.001, cH * 1.1]] : [[R * .14, cH * .12], [R * .9, -cH * .05], [R, cH * .08], [R * .72, cH * .75], [R * .28, cH * 1.05], [0.001, cH * 1.1]], lo ? 5 : sides, { ...o, col: (t, j) => j < 2 ? [.2, .3, .28] : [.014, .017, .02], e: (t, j) => (lo ? [1.5, .8, .11, .05] : [1.5, .95, .55, .11, .05, .06])[j] });
  }
  return b.build();
}
// Bracket fungi climbing a trunk; local +Z points out of the bark
export function brackets({ seed = 4, n = 5, range = 60 }) {
  const b = new Geo(range), r = rng(seed), S = 9;
  for (let i = 0; i < n; i++) { // half shelf: dark domed top, thick luminous lip, bright gills underneath
    const x = (r() - .5) * .6, y = i * .2 + r() * .14, R = .10 + .17 * r() * (1.2 - i / n), T = R * .5, bk = -.16, c0 = b.v(x, y + T, bk, 0, 1, .3, [.03, .032, .03], .02), base = b.count;
    for (let j = 0; j <= S; j++) { const a = j / S * Math.PI, c = Math.cos(a) * R, s = Math.sin(a) * R * .85, dn = -T * .5 * Math.sin(a);
      b.v(x + c * .7, y + T * .72 + dn * .6, s * .7 - .06, c * .6, .8 * R, s * .6, [.03, .032, .03], .03); b.v(x + c, y + dn, s - .06, c, .1, s, [.07, .085, .08], .30); b.v(x + c * .93, y - T * .35 + dn, s * .93 - .06, c * .4, -.8 * R, s * .4, [.2, .3, .28], j % 2 ? 1.15 : .7); }
    const u = b.v(x, y - T * .9, bk, 0, -1, .3, [.2, .3, .28], .10); for (let j = 0; j < S; j++) { const k = base + j * 3; b.t(c0, k + 3, k); b.q(k, k + 3, k + 4, k + 1); b.q(k + 1, k + 4, k + 5, k + 2); b.t(u, k + 2, k + 5); }
  }
  return b.build();
}
// Petalled flower. Petals carry an open and a closed pose (bloom weight 1), the heart glows with vertex colour.
export function flower({ seed = 5, rings = [[6, .2, .1, .35], [5, .15, .08, .75]], stem = .45, stems = 1, spread = .3, closed = 1.35, pc = [.35, .4, .42], pe = [.12, .85], heart = [1, .72, .3], he = 2.2, leaves = 3, range = 42, segs = 3, swayAmp = .05 }) {
  const b = new Geo(range), r = rng(seed);
  for (let f = 0; f < stems; f++) {
    const a0 = r() * TAU, d = f ? spread * (.5 + .5 * r()) : 0, x = Math.cos(a0) * d, z = Math.sin(a0) * d, S = stem * (f ? .55 + .5 * r() : 1), k = f ? .6 + .35 * r() : 1, sw = swayAmp * S, bx = (r() - .5) * .25 * S, bz = (r() - .5) * .25 * S, top = [x + bx, S, z + bz];
    if (stem > .01) ribbon(b, [[x, -.02, z], [x + bx * .3, S * .5, z + bz * .3], [top[0], S, top[2]]], [.022, .018, .014], [1, 0, 0], { c0: [.02, .05, .03], c1: [.04, .1, .06], e1: .12, tip: false, sway: t => sw * t * t });
    if (stem > .01) for (let i = 0; i < leaves; i++) { const a = r() * TAU, L = .16 + .16 * r(), dx = Math.cos(a), dz = Math.sin(a); ribbon(b, [[x, .01, z], [x + dx * L * .55, L * .5, z + dz * L * .55], [x + dx * L, L * .42, z + dz * L]], [.03, .07, 0], [-dz, 0, dx], { c0: [.015, .04, .02], c1: [.04, .11, .05], up: .8 }); }
    rings.forEach(([n, L0, W0, el], ri) => { for (let i = 0; i < n; i++) {
      const a = (i + ri * .5) / n * TAU + r() * .15, L = L0 * k * (.9 + .2 * r()), W = W0 * k, dx = Math.cos(a), dz = Math.sin(a), pose = ang0 => { const P = [], c = ang0; let px = 0, py = 0; P.push([top[0] + dx * .012, top[1], top[2] + dz * .012]); for (let j = 1; j <= segs; j++) { const an = c + (ang0 > 1 ? .22 : -.42) * j / segs; px += Math.cos(an) * L / segs; py += Math.sin(an) * L / segs; P.push([top[0] + dx * (px + .012), top[1] + py, top[2] + dz * (px + .012)]); } return P; };
      ribbon(b, pose(el), [W * .4, W, W * .8, 0].slice(0, segs + 1), [-dz, 0, dx], { c0: mul3(pc, .6), c1: pc, e0: pe[0], e1: pe[1], up: .3, sway: () => sw, closed: pose(closed), bloom: 1, cup: .06 });
    } });
    const hr = rings[0][1] * k * .16; lathe(b, top[0], top[1] + .004, top[2], [[hr * .7, 0], [hr, hr * .9], [hr * .5, hr * 2], [.0005, hr * 2.4]], 5, { col: heart, e: () => -he, sway: 0 });
  }
  return b.build();
}
export function reeds({ seed = 6, n = 9, h = [1.1, 2.5], range = 70, spread = .55, simple = false }) {
  const b = new Geo(range), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, x = Math.cos(a) * d, z = Math.sin(a) * d, H = h[0] + (h[1] - h[0]) * r(), y = r() * TAU, l = H * .18 * r(), dx = Math.cos(y), dz = Math.sin(y), s = [-dz, 0, dx], w = simple ? .05 : .034;
    ribbon(b, [[x, -.3, z], [x + dx * l * .3, H * .5, z + dz * l * .3], [x + dx * l, H, z + dz * l]], [w, w * .8, w * .4], s, { c0: [.012, .03, .025], c1: [.05, .13, .11], e0: 0, e1: .35, up: .5, tip: false, sway: t => .07 * H * t * t });
    if (i % 3 !== 2) lathe(b, x + dx * l, H - .02, z + dz * l, [[.012, 0], [.05, .1], [.045, .28], [.001, .4]], simple ? 3 : 5, { col: [.2, .3, .3], e: t => 1.5 - .5 * t, sway: 0 }); // seed head
    if (!simple) { const L = H * .5; ribbon(b, [[x, .1, z], [x - dx * L * .3, L * .8, z - dz * L * .3], [x - dx * L * .75, L * .95, z - dz * L * .75]], [.05, .06, 0], s, { c0: [.012, .03, .02], c1: [.05, .12, .09], up: .6, sway: t => .05 * t }); }
  }
  // seed heads must follow their stems: give them the same sway as the tip
  const g = b.g; for (let i = 0; i < b.count; i++) if (g[i * 4] >= .95 && g[i * 4 + 1] === 0) g[i * 4 + 1] = .07 * b.p[i * 3 + 1];
  return b.build();
}
export function lilypads({ seed = 7, n = 5, range = 90, segs = 15 }) {
  const b = new Geo(range), r = rng(seed); const put = [];
  for (let i = 0; i < n; i++) {
    let x, z, R, tr = 0; do { R = i ? .35 + .5 * r() : 1; const a = r() * TAU, d = i ? .8 + 1.5 * r() : 0; x = Math.cos(a) * d; z = Math.sin(a) * d; } while (put.some(q => Math.hypot(q[0] - x, q[1] - z) < (q[2] + R) * .9) && ++tr < 20); put.push([x, z, R]);
    const a0 = r() * TAU, y = .012 + i * .004, c = b.v(x, y - .01, z, 0, 1, 0, [.02, .05, .045], .03), base = b.count, sp = TAU * .94;
    for (let j = 0; j <= segs; j++) { const a = a0 + j / segs * sp, rr = R * (1 + .04 * Math.sin(a * 5 + i)), cx = Math.cos(a), cz = Math.sin(a); b.v(x + cx * rr * .9, y, z + cz * rr * .9, -cx * .2, 1, -cz * .2, [.022, .07, .055], .035); b.v(x + cx * rr, y + R * .1, z + cz * rr, -cx * .8, 1, -cz * .8, [.05, .14, .12], .6); }
    for (let j = 0; j < segs; j++) { const k = base + j * 2; b.t(c, k + 2, k); b.q(k, k + 2, k + 3, k + 1); }
  }
  return b.build();
}
// Hanging strands. y goes from 0 down. beads: glowing nodes, leafy: moss leaflets
export function strands({ seed = 8, n = 12, len = [1.2, 3.4], spread = .7, w = .06, segs = 4, c0 = [.02, .035, .018], c1 = [.05, .1, .04], e0 = 0, e1 = .25, beads = 0, leafy = 0, range = 60, sway = .05, line = false }) {
  const b = new Geo(range), r = rng(seed);
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, d = Math.sqrt(r()) * spread, x = line ? (r() - .5) * 2 * spread : Math.cos(a) * d, z = line ? (r() - .5) * .25 : Math.sin(a) * d, L = len[0] + (len[1] - len[0]) * r() * r(), y = r() * Math.PI, s = [Math.cos(y), 0, Math.sin(y)], P = [], W = [], wx = (r() - .5) * .12 * L, wz = (r() - .5) * .12 * L, sw = t => sway * L * t * t;
    for (let j = 0; j <= segs; j++) { const t = j / segs; P.push([x + wx * Math.sin(t * 2.6), .15 - L * t, z + wz * Math.sin(t * 2.2 + 1)]); W.push(w * (1 - .6 * t) * (.7 + .6 * r())); }
    ribbon(b, P, W, s, { c0, c1, e0, e1, up: 0, sway: sw });
    for (let j = 0; j < leafy; j++) { const t = (j + .5 + r() * .4) / leafy, q = P[Math.min(segs, Math.round(t * segs))], an = r() * TAU, l = w * 1.7, py = .15 - L * t, A = b.v(q[0], py, q[2], 0, .5, 1, c0, 0, sw(t)), B = b.v(q[0] + Math.cos(an) * l, py - l * .5, q[2] + Math.sin(an) * l, 0, .8, .4, c1, e1 * .3, sw(t)), C = b.v(q[0] + Math.cos(an + .7) * l * .7, py - l * 1.7, q[2] + Math.sin(an + .7) * l * .7, .3, .6, .4, c1, e1 * .5, sw(t)); b.t(A, B, C); }
    for (let j = 0; j < beads; j++) { const t = (j + 1) / beads, f = t * segs, i0 = Math.min(segs - 1, Math.floor(f)), q = mix3(P[i0], P[i0 + 1], f - i0), R = Math.min(w, .034) * (.45 + .75 * (j === beads - 1) + .4 * r()); lathe(b, q[0], q[1] - R, q[2], [[.001, 0], [R, R * 1.1], [.001, R * 3.2]], 5, { col: [.3, .4, .4], e: q => 2.6 - 1.2 * q }); const e = b.g, m = b.count; for (let z2 = m - 18; z2 < m; z2++) e[z2 * 4 + 1] = sw(t); }
  }
  return b.build();
}
// Long vine with heavy glowing seed pods
export function podVine({ seed = 9, len = 5.5, pods = 9, range = 75, lo = false }) {
  const b = new Geo(range), r = rng(seed), segs = lo ? 5 : 9, P = [], W = []; for (let j = 0; j <= segs; j++) { const t = j / segs; P.push([Math.sin(t * 5) * .16, .2 - len * t, Math.cos(t * 4) * .16]); W.push(.07 * (1 - .5 * t)); }
  const sw = t => .035 * len * t * t; ribbon(b, P, W, [1, 0, 0], { c0: [.02, .04, .02], c1: [.05, .09, .05], sway: sw, up: 0, e1: .2 }); ribbon(b, P, W, [0, 0, 1], { c0: [.02, .04, .02], c1: [.05, .09, .05], sway: sw, up: 0, e1: .2 });
  for (let i = 0; i < (lo ? 0 : 12); i++) { const t = (i + r()) / 12, q = P[Math.round(t * segs)], a = r() * TAU, l = .16 + .12 * r(), y = .2 - len * t; ribbon(b, [[q[0], y, q[2]], [q[0] + Math.cos(a) * l * .6, y + .04, q[2] + Math.sin(a) * l * .6], [q[0] + Math.cos(a) * l * 1.2, y - .1, q[2] + Math.sin(a) * l * 1.2]], [.03, .1, 0], [-Math.sin(a), 0, Math.cos(a)], { c0: [.015, .045, .025], c1: [.05, .13, .06], sway: () => sw(t), up: .6 }); }
  for (let i = 0; i < pods; i++) { const t = .3 + .7 * (i + 1) / pods, q = P[Math.round(t * segs)], a = r() * TAU, R = .05 + .055 * t * (.6 + .6 * r()), x = q[0] + Math.cos(a) * .12, z = q[2] + Math.sin(a) * .12, y = .2 - len * t - R * 2.6, m = b.count; lathe(b, x, y, z, lo ? [[.001, 0], [R, R * 1.1], [.01, R * 3]] : [[.001, 0], [R * .75, R * .5], [R, R * 1.3], [R * .45, R * 2.4], [.01, R * 3]], lo ? 4 : 6, { col: [.12, .08, .04], e: q2 => 3.2 * (1 - q2) * (1 - q2) + .12 }); for (let k = m; k < b.count; k++) b.g[k * 4 + 1] = sw(t); }
  return b.build();
}
export function crystals({ seed = 10, n = 5, h = .8, range = 60 }) {
  const b = new Geo(range), r = rng(seed);
  for (let i = 0; i < n; i++) { const a = r() * TAU, tl = i ? .25 + .4 * r() : .06, H = h * (i ? .35 + .5 * r() : 1), R = H * .13, dx = Math.cos(a) * tl, dz = Math.sin(a) * tl, S = 5, ring = (y, rr) => Array.from({ length: S }, (_, j) => { const q = j / S * TAU + i; return [dx * y + Math.cos(q) * rr, y, dz * y + Math.sin(q) * rr]; }), A = ring(-.05, R * .8), B = ring(H * .72, R), T = [dx * H, H, dz * H];
    for (let j = 0; j < S; j++) { const k = (j + 1) % S, q = (j + .5) / S * TAU + i, nx = Math.cos(q), nz = Math.sin(q), c = [.12, .15, .2], f = .35 + .65 * (j % 2), o = b.v(...A[j], nx, .1, nz, c, .03), p = b.v(...A[k], nx, .1, nz, c, .03), u = b.v(...B[k], nx, .1, nz, c, .5 * f), v = b.v(...B[j], nx, .1, nz, c, .5 * f); b.q(o, v, u, p); const t = b.v(...T, nx, .8, nz, c, 2.2), u2 = b.v(...B[k], nx, .8, nz, c, .6 * f), v2 = b.v(...B[j], nx, .8, nz, c, .6 * f); b.t(v2, t, u2); } }
  return b.build();
}
// Leafy canopy mass seen from below: bent branches that end in cards of the leaf texture (mats.js), each card a twig with a few dozen small leaves.
// uv of the wood points at the closed patch in the middle of that texture. Leaf size stays the same near and far: the far version has fewer cards, not larger leaves
export function canopy({ seed = 11, cards = 32, r: RR = 5.4, h = 1.8, range = 95, size = [1.7, 2.5], sides = 3, segs = 6, bend = true, solid = false }) {
  const b = new Geo(range), r = rng(seed), br = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r() * .8, L = RR * (.62 + .38 * r()), P = [], R = [], w = r() * TAU, n0 = b.count; for (let j = 0; j <= segs; j++) { const t = j / segs, q = a + t * .5 + .22 * Math.sin(t * 5 + w); P.push([Math.cos(q) * L * t, h * .5 * Math.sin(t * 2.4) - .3 + .10 * Math.sin(t * 9 + w), Math.sin(q) * L * t]); R.push(.12 * (1 - t * .88)); } tube(b, P, R, sides, { ridge: 0, col: () => [.05, .043, .038], sway: t => .05 * t }); for (let k = n0; k < b.count; k++) { b.u[k * 2] = .5; b.u[k * 2 + 1] = .5; } br.push(P); }
  for (let i = 0; i < cards; i++) {
    const P = br[i % 6], f0 = (.30 + .70 * Math.pow((Math.floor(i / 6) + r()) / Math.ceil(cards / 6), .8)) * segs, j0 = Math.min(segs - 1, f0 | 0), q = mix3(P[j0], P[j0 + 1], f0 - j0), s = size[0] + (size[1] - size[0]) * r(), a = Math.atan2(q[2], q[0]) + (r() - .5) * 2.6, el = -.35 + .75 * r(), roll = (r() - .5) * 1.9, dx = Math.cos(a) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(a) * Math.cos(el);
    let sx = -Math.sin(a), sy = 0, sz = Math.cos(a); const nx = dy * sz - dz * sy, ny = dz * sx - dx * sz, nz = dx * sy - dy * sx, c = Math.cos(roll), sn = Math.sin(roll); sx = sx * c + nx * sn; sy = sy * c + ny * sn; sz = sz * c + nz * sn; // width of the card, rolled about the twig
    if (solid) { for (let j = 0; j < 7; j++) { const t = .1 + .8 * r(), e = (r() - .5) * s * .8, A = r() * TAU, X = q[0] + dx * s * t + sx * e, Y = q[1] + dy * s * t + sy * e, Z = q[2] + dz * s * t + sz * e, l = .34, ca = Math.cos(A) * l, sa = Math.sin(A) * l; b.t(b.v(X - ca, Y, Z - sa, 0, 1, 0, [0, 0, 0]), b.v(X - sa * .5, Y, Z + ca * .5, 0, 1, 0, [0, 0, 0]), b.v(X + ca, Y - .1, Z + sa, 0, 1, 0, [0, 0, 0])); } continue; } // shadow caster: loose leaves
    const u0 = (i & 1) * .5, v0 = (i >> 1 & 1) * .5, k = .7 + .6 * r(), col = [.030 * k, .068 * k * (.85 + .3 * r()), .032 * k], n = bend ? 2 : 1, w = s * .5, id = [], y0 = q[1] + (r() - .5) * h * .5;
    for (let j = 0; j <= n; j++) { const t = j / n, l = s * (t - .06), dr = -s * .22 * t * t; for (const e of [-1, 1]) { const X = q[0] + dx * l + sx * e * w, Y = y0 + dy * l + sy * e * w + dr, Z = q[2] + dz * l + sz * e * w; id.push(b.v(X, Y, Z, X * .10 + dx * .3, .75 + .25 * r(), Z * .10 + dz * .3, mul3(col, .7 + .5 * t), 0, .05 + .10 * t, 0, 0, 0, 0, u0 + (e * .5 + .5) * .5, v0 + t * .5)); } }
    for (let j = 0; j < n; j++) { const o = j * 2; b.q(id[o], id[o + 1], id[o + 3], id[o + 2]); }
  }
  return b.build({ uv: true });
}

// ---------- model stand-ins (only used when the GLB is missing), normalised as in docs/API.md ----------
export function standInTree(seed = 21) {
  const b = new Geo(), r = rng(seed), moss = [.03, .06, .022], col = (t, ny, w) => mix3(mul3([.075, .06, .048], .6 + .5 * (w * .5 + .5)), moss, Math.max(0, ny) * .8), P = [], R = [];
  for (let j = 0; j <= 11; j++) { const t = j / 11; P.push([Math.sin(t * 3.4) * 1.1 * t, t * 9.5 - .2, Math.sin(t * 4.3 + 1) * .9 * t]); R.push(j ? .95 * (1 - .55 * t) + .75 * Math.exp(-t * 9) : 2.1); }
  tube(b, P, R, 12, { ridge: .17, ridgeN: 4, twist: .8, seed, col, uk: 3 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + r() * .4, L = 2 + 2.4 * r(), c = Math.cos(a), s = Math.sin(a); tube(b, [[c * .5, 1.5, s * .5], [c * 1.3, .62, s * 1.3], [c * L * .75, .22, s * L * .75], [c * L * 1.1 - s, -.2, s * L * 1.1 + c]], [.42, .36, .24, .1], 6, { col, seed: i }); }
  for (let i = 0; i < 9; i++) { const k = 6 + (i % 6), q = P[Math.min(11, k)], a = i * 2.4 + r(), L = 3 + 2.6 * r(), c = Math.cos(a), s = Math.sin(a), up = 1.5 + 2 * r(), A = [q, [q[0] + c * L * .35, q[1] + up * .3, q[2] + s * L * .35], [q[0] + c * L * .7 - s * .5, q[1] + up * .45, q[2] + s * L * .7 + c * .5], [q[0] + c * L + s * .4, q[1] + up, q[2] + s * L - c * .4], [q[0] + c * L * 1.25, q[1] + up * 1.1 - .5, q[2] + s * L * 1.25]]; tube(b, A, [.42, .34, .24, .15, .03], 5, { col, seed: i * 3 }); const e = A[3]; for (let w = 0; w < 2; w++) { const a2 = a + (w ? 1 : -1) * (.6 + r()), l2 = 1.4 + r(); tube(b, [A[2 + w], [e[0] + Math.cos(a2) * l2 * .5, e[1] + .3, e[2] + Math.sin(a2) * l2 * .5], [e[0] + Math.cos(a2) * l2, e[1] + .2 + r(), e[2] + Math.sin(a2) * l2]], [.16, .1, .02], 4, { col, ridge: .05 }); } }
  return b.build({ plant: false, uv: true });
}
export function standInMushroom(seed = 22, lo = false) {
  const b = new Geo(), S = lo ? 14 : 40, st = [.30, .27, .25], P = [], R = [], n = lo ? 5 : 12; for (let j = 0; j <= n; j++) { const t = j / n; P.push([Math.sin(t * 2.6) * .35, t * 7.6, Math.sin(t * 2) * .2]); R.push(.62 * (1 - .42 * t) + .5 * Math.exp(-t * 7) + .25 * Math.max(0, t - .8)); }
  tube(b, P, R, lo ? 7 : 16, { ridge: .06, ridgeN: 5, twist: .3, seed, col: t => mul3(st, .35 + .3 * t) }); const x = P[n][0], z = P[n][2];
  const cap = [[.45, 7.3], [2.2, 7.45], [3.9, 7.0], [4.55, 6.55], [4.7, 6.75], [4.45, 7.5], [3.7, 8.5], [2.5, 9.35], [1.2, 9.85], [.001, 10]]; lathe(b, x, 0, z, cap, S, { wob: .025, seed, col: (t, i) => i < 4 ? [.42, .45, .45] : mix3([.085, .055, .07], [.03, .026, .04], t) });
  return b.build({ plant: false, uv: true });
}
export function standInFan() {
  const b = new Geo(), N = 9; for (let i = 0; i < N; i++) { const a = (i / (N - 1) - .5) * 2.5, L = 2.15 * (1 - .22 * Math.abs(a)), s = Math.sin(a), c = Math.cos(a), P = [], W = []; for (let j = 0; j <= 9; j++) { const t = j / 9; P.push([s * L * t, c * L * t, Math.sin(t * 2.4) * .22 + Math.abs(s) * .25 * t]); W.push((.05 + .62 * t) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 5))) + .01); } ribbon(b, P, W, [c, -s, 0], { c0: [.05, .1, .1], c1: [.12, .32, .34], up: 0, tip: true, cup: 0 }); }
  return b.build({ plant: false, uv: true });
}
export function standInBulbs(seed = 23) {
  const b = new Geo(), r = rng(seed); for (let i = 0; i < 9; i++) { const a = r() * TAU, d = i ? .22 + .4 * r() : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, H = i ? .2 + .55 * r() : .75, R = i ? .1 + .13 * r() : .27; tube(b, [[x * .5, -.05, z * .5], [x * .9, H * .5, z * .9], [x, H, z]], [.05, .035, .04], 5, { col: () => [.06, .1, .07], ridge: 0 }); lathe(b, x, H, z, [[.02, 0], [R * .8, R * .45], [R, R], [R * .75, R * 1.65], [R * .25, R * 2], [.001, R * 2.05]], 12, { col: [.4, .5, .48] }); }
  return b.build({ plant: false, uv: true });
}
export function standInBoulder(seed = 24) {
  const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position, c = new Float32Array(p.count * 3), v = V(); g.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const f = 1 + .3 * fbm(v.x * 1.3 + seed, v.y * 1.3 + v.z * 1.7, 4) + .12 * noise2(v.x * 5 + 7, v.z * 5 + v.y * 4), y = v.y * f * .72 + .42; p.setXYZ(i, v.x * f, y, v.z * f * .85); const m = Math.max(0, v.y) * .8; c[i * 3] = .06 + (.03 - .06) * m; c[i * 3 + 1] = .06 + .01 * m; c[i * 3 + 2] = .062 - .035 * m; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return weldNormals(g);
}
function weldNormals(g) { // smooth normals across duplicated vertices
  g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map(); const key = i => `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), a = m.get(k) || m.set(k, [0, 0, 0]).get(k); a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); } for (let i = 0; i < p.count; i++) { const a = m.get(key(i)), l = Math.hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } g.computeBoundingSphere(); return g;
}

// ---------- GLB helpers ----------
// First mesh of a gltf as a plain float geometry in model space. Never mutates the source.
export function meshOf(gltf) {
  if (!gltf?.scene) return null; let m = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh && (!m || (o.geometry.index?.count || 0) > (m.geometry.index?.count || 0))) m = o; }); if (!m) return null;
  const s = m.geometry, g = new THREE.BufferGeometry(); const flt = a => { const o = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) o[i * a.itemSize + k] = a.getComponent(i, k); return new THREE.BufferAttribute(o, a.itemSize); };
  for (const n of ['position', 'normal', 'uv', 'tangent', 'color']) if (s.attributes[n]) g.setAttribute(n, flt(s.attributes[n])); if (g.attributes.color && g.attributes.color.itemSize !== 3) g.deleteAttribute('color');
  if (s.index) g.setIndex(new THREE.BufferAttribute(s.index.array.slice(), 1)); else g.setIndex(new THREE.BufferAttribute(Uint32Array.from({ length: s.attributes.position.count }, (_, i) => i), 1));
  g.applyMatrix4(m.matrixWorld); if (!g.attributes.normal) g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); return { geo: g, mat: m.material };
}
// Detail levels made offline by tools/pipeline/flora_lods.py: {name: geometry} with aMo, aMn = offset to and normal on the surface of the next level.
export function lodSet(gltf) {
  const out = {}; if (!gltf?.scene) return out; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (!o.isMesh) return; const s = o.geometry, k = o.matrixWorld.elements[0], n = s.attributes.position.count, g = new THREE.BufferGeometry(), f = (a, m) => { if (!a) return null; const d = new Float32Array(n * 3); for (let i = 0; i < n; i++) { d[i * 3] = a.getX(i) * m; d[i * 3 + 1] = a.getY(i) * m; d[i * 3 + 2] = a.getZ(i) * m; } return new THREE.BufferAttribute(d, 3); }, pk = a => { const d = new Int8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = a.getX(i) * 127; d[i * 4 + 1] = a.getY(i) * 127; d[i * 4 + 2] = a.getZ(i) * 127; } return new THREE.BufferAttribute(d, 4, true); };
    g.setAttribute('position', f(s.attributes.position, k)); g.setAttribute('normal', f(s.attributes.normal, 1)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => s.attributes.uv.getComponent(i >> 1, i & 1)), 2)); if (s.attributes.color) { const c = s.attributes.color, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = c.getX(i) * 255; d[i * 4 + 1] = c.getY(i) * 255; d[i * 4 + 2] = c.getZ(i) * 255; d[i * 4 + 3] = 255; } const q = new THREE.BufferAttribute(d, 4, true); g.setAttribute('color', q); } const m = o.userData.morph ?? s.userData.morph ?? 0; if (m && s.attributes._morph) { g.setAttribute('aMo', f(s.attributes._morph, m)); g.setAttribute('aMn', pk(s.attributes._mnrm)); }
    g.setIndex(new THREE.BufferAttribute(s.index.array.slice(), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); out[o.name] = g; }); return out;
}
export const triCount = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
// Vertex clustering. Positions weld per grid cell, UVs stay per UV island, so textures survive down to a few hundred triangles.
export function autoLod(g, target) {
  if (triCount(g) <= target * 1.15) return g;
  const p = g.attributes.position.array, n = g.attributes.position.count, N = g.attributes.normal?.array, U = g.attributes.uv?.array, C = g.attributes.color?.array, I = g.index.array;
  const par = new Int32Array(n).map((_, i) => i), find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }; for (let i = 0; i < I.length; i += 3) { const a = find(I[i]); par[find(I[i + 1])] = a; par[find(I[i + 2])] = a; }
  g.computeBoundingBox(); const bb = g.boundingBox, dim = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
  let best = null, bestT = 0, res = 26; const cell = new Int32Array(n);
  const count = res => { const s = res / dim, m = new Map(); for (let i = 0; i < n; i++) { let k = Math.floor((p[i * 3] - bb.min.x) * s) + 1024 * (Math.floor((p[i * 3 + 1] - bb.min.y) * s) + 1024 * Math.floor((p[i * 3 + 2] - bb.min.z) * s)); if (N && N[i * 3 + 1] < -.05) k += 0x100000000000; let c = m.get(k); if (c === undefined) m.set(k, c = m.size); cell[i] = c; } let t = 0; const seen = new Set(), K = m.size, keep = []; for (let i = 0; i < I.length; i += 3) { const a = cell[I[i]], b = cell[I[i + 1]], c = cell[I[i + 2]]; if (a === b || b === c || a === c) continue; const x = Math.min(a, b, c), z = Math.max(a, b, c), y = a + b + c - x - z, k = (x * K + y) * 4096 + z % 4096; if (seen.has(k)) continue; seen.add(k); keep.push(i); t++; } return { t, keep, K, cell: cell.slice() }; };
  for (let it = 0; it < 6; it++) { const r = count(res); if (r.t <= target * 1.04 && r.t > bestT) { best = r; bestT = r.t; if (r.t > target * .93) break; } res = Math.max(3, Math.min(400, res * Math.sqrt(target * .985 / Math.max(r.t, 8)))); } if (!best) best = count(res * .8); // triangles grow with the square of the grid resolution
  const { keep, K, cell: ce } = best, sum = new Float32Array(K * 7); for (let i = 0; i < n; i++) { const o = ce[i] * 7; sum[o] += p[i * 3]; sum[o + 1] += p[i * 3 + 1]; sum[o + 2] += p[i * 3 + 2]; if (N) { sum[o + 3] += N[i * 3]; sum[o + 4] += N[i * 3 + 1]; sum[o + 5] += N[i * 3 + 2]; } sum[o + 6]++; }
  const map = new Map(), P = [], Nn = [], Uv = [], Co = [], Ix = []; const vert = i => { const c = ce[i], k = c * n + find(i); let q = map.get(k); if (q !== undefined) return q; q = P.length / 3; map.set(k, q); const o = c * 7, w = 1 / sum[o + 6]; P.push(sum[o] * w, sum[o + 1] * w, sum[o + 2] * w);
    let nx = N ? N[i * 3] : 0, ny = N ? N[i * 3 + 1] : 1, nz = N ? N[i * 3 + 2] : 0; const ax = sum[o + 3], ay = sum[o + 4], az = sum[o + 5], l = Math.hypot(ax, ay, az); if (l > sum[o + 6] * .35) { nx = ax / l; ny = ay / l; nz = az / l; } Nn.push(nx, ny, nz); if (U) Uv.push(U[i * 2], U[i * 2 + 1]); if (C) Co.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); return q; };
  for (const i of keep) Ix.push(vert(I[i]), vert(I[i + 1]), vert(I[i + 2]));
  const o = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); o.setAttribute('position', f(P, 3)); o.setAttribute('normal', f(Nn, 3)); if (U) o.setAttribute('uv', f(Uv, 2)); if (C) o.setAttribute('color', f(Co, 3)); o.setIndex(Ix); o.computeBoundingSphere(); return o;
}
// LOD for trees with real leaf geometry: thin out the leaf islands and grow the survivors so the crown keeps its mass, cluster only the wood.
const PARTS = new WeakMap(); // geometry -> {wood, leaves, lt, low}: analysed once, used by every LOD
function parts(g) {
  if (PARTS.has(g)) return PARTS.get(g); const p = g.attributes.position.array, n = g.attributes.position.count, I = g.index.array, w = new Map(), id = new Int32Array(n), par = []; let H = 0;
  for (let i = 0; i < n; i++) { H = Math.max(H, p[i * 3 + 1]); const k = (Math.round(p[i * 3] * 400) + 32768) + 65536 * ((Math.round(p[i * 3 + 1] * 400) + 32768) + 65536 * (Math.round(p[i * 3 + 2] * 400) + 32768)); let q = w.get(k); if (q === undefined) { w.set(k, q = par.length); par.push(q); } id[i] = q; }
  const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; }; for (let i = 0; i < I.length; i += 3) { const a = find(id[I[i]]); par[find(id[I[i + 1]])] = a; par[find(id[I[i + 2]])] = a; }
  const isl = new Map(); for (let i = 0; i < I.length; i += 3) { const k = find(id[I[i]]); (isl.get(k) || isl.set(k, []).get(k)).push(i); }
  const o = { leaves: [], wood: [], low: [], lt: 0 }; for (const t of isl.values()) { const low = p[I[t[0]] * 3 + 1] < H * .45; if (t.length > (low ? 120 : 14)) { for (const i of t) o.wood.push(i); continue; } if (low) o.low.push(t); else { o.leaves.push(t); o.lt += t.length; } } // low islands are things growing on the trunk, not leaves
  PARTS.set(g, o); return o;
}
export function treeLod(g, target) {
  if (triCount(g) <= target * 1.1) return g; const p = g.attributes.position.array, I = g.index.array, { leaves, wood, low, lt } = parts(g); if (lt < I.length / 3 * .2 || !wood.length) return autoLod(g, target);
  const sub = (tris, scale) => { const o = new THREE.BufferGeometry(), map = new Map(), src = [], ix = [], off = []; for (const grp of tris) { let cx = 0, cy = 0, cz = 0; for (const i of grp) for (let k = 0; k < 3; k++) { const v = I[i + k]; cx += p[v * 3]; cy += p[v * 3 + 1]; cz += p[v * 3 + 2]; } const m = 1 / (grp.length * 3); cx *= m; cy *= m; cz *= m; for (const i of grp) for (let k = 0; k < 3; k++) { const v = I[i + k]; let q = map.get(v); if (q === undefined) { map.set(v, q = src.length); src.push(v); off.push(cx, cy, cz); } ix.push(q); } }
    for (const a in g.attributes) { const A = g.attributes[a], z = A.itemSize, d = new Float32Array(src.length * z); src.forEach((v, i) => { for (let k = 0; k < z; k++) d[i * z + k] = a === 'position' ? off[i * 3 + k] + (A.array[v * z + k] - off[i * 3 + k]) * scale : A.array[v * z + k]; }); o.setAttribute(a, new THREE.BufferAttribute(d, z)); } o.setIndex(ix); return o; };
  const nl = target > 1500 ? low.reduce((a, t) => a + t.length, 0) : 0, trim = nl > target * .3 ? target * .3 / nl : 1, small = nl ? low.filter((_, i) => (i * trim) % 1 < trim) : [], wt = Math.min(wood.length, (target - nl * trim) * (target > 3000 ? .87 : .62) | 0), step = Math.max(1, lt / (target - nl * trim - wt)), kept = []; for (let i = 0, a = 0; i < leaves.length; i++) { a += 1 / step; if (a >= 1) { a -= 1; kept.push(leaves[i]); } }
  const W = autoLod(sub([wood], 1), wt), L = sub(kept, Math.min(3.2, Math.sqrt(step) * .95)); return join(small.length ? [W, L, sub(small, 1)] : [W, L]); // fungi on the trunk stay crisp up close
}
function join(list) {
  const o = new THREE.BufferGeometry(), ix = []; for (const a in list[0].attributes) { if (list.some(g => !g.attributes[a])) continue; const z = list[0].attributes[a].itemSize, d = new Float32Array(list.reduce((n, g) => n + g.attributes[a].array.length, 0)); let k = 0; for (const g of list) { d.set(g.attributes[a].array, k); k += g.attributes[a].array.length; } o.setAttribute(a, new THREE.BufferAttribute(d, z)); }
  let base = 0; for (const g of list) { for (const v of g.index.array) ix.push(v + base); base += g.attributes.position.count; } o.setIndex(ix); o.computeBoundingSphere(); return o;
}
