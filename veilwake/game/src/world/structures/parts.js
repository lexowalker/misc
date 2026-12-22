// Reusable sculpted parts that go into a Soup: columns, walls, slabs, small fungi, grass, flowers.
import * as THREE from 'three';
import { surf, tube, ico, boulder, crystal, flat, noise3, fbm3, ridge3, rng, sm, mix, M, TAU } from './kit.js';
export const PALE = [0.20, 0.205, 0.20], DARK = [0.070, 0.074, 0.088], SLATE = [0.095, 0.10, 0.125], WOOD = [0.085, 0.062, 0.046];
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
// Weathered stone colour with cavity darkening driven by 3D noise
export const stoneCol = (c, f = 0.35) => (x, y, z) => { const n = 0.72 + 0.5 * ridge3(x * f, y * f, z * f, 3) + 0.25 * noise3(x * 0.09, y * 0.09, z * 0.09); return tint(c, n); };

// Fluted elven column. h height, r radius; broken => jagged slanted top, otherwise a flared leaf capital.
export function column(S, m, h, r, seed, { broken = true, moss = 0.75, col = PALE, nu = 24, nv = 15 } = {}) {
  const g = surf(nu, nv, (u, v) => {
    const a = u * TAU, fl = 1 - 0.07 * Math.abs(Math.sin(a * 8)) ** 0.7, j = broken ? 0.55 * r * (noise3(Math.cos(a) * 1.6 + seed, seed, Math.sin(a) * 1.6) * 2.4 + Math.cos(a - seed) * 0.8) : 0;
    if (v < 0.14) { const k = v / 0.14, rr = r * (broken ? 0.94 : 1.65) * k; return [Math.cos(a) * rr * fl, h + j * k + (broken ? 0.16 * noise3(Math.cos(a) * k * 3 + seed, 1, Math.sin(a) * k * 3) * r : 0), Math.sin(a) * rr * fl]; }
    const t = (v - 0.14) / 0.86, y = (h + j) * (1 - t); let rr = r * (1 + 0.10 * t);
    if (!broken) rr *= 1 + 0.65 * sm(0.80, 1, 1 - t) + 0.10 * sm(0.03, 0, Math.abs((1 - t) - 0.78)); rr *= 1 + 0.55 * sm(0.42, 0.3, y) + 0.12 * sm(0.09, 0.0, Math.abs(y - 0.62));
    const chip = Math.max(0, fbm3(Math.cos(a) * 1.4 + seed * 3, y * 0.9, Math.sin(a) * 1.4, 3) - 0.12) * 0.8; return [Math.cos(a) * rr * (fl - chip), y, Math.sin(a) * rr * (fl - chip)];
  });
  S.add(g, m, { col: stoneCol(col, 0.7), surf: [moss, 0, 0, 0] });
}
// Drum lying on its side, fallen from a column
export function drum(S, x, y, z, yaw, len, r, seed) {
  const g = surf(18, 7, (u, v) => { const a = u * TAU, fl = 1 - 0.07 * Math.abs(Math.sin(a * 8)) ** 0.7; if (v < 0.12) return [-len / 2, Math.cos(a) * r * v / 0.12 * 0.98, Math.sin(a) * r * v / 0.12 * 0.98]; if (v > 0.88) return [len / 2, Math.cos(a) * r * (1 - v) / 0.12, Math.sin(a) * r * (1 - v) / 0.12]; const c = Math.max(0, fbm3(Math.cos(a) * 1.4 + seed, v * 4, Math.sin(a) * 1.4, 3) - 0.1) * 0.6; return [(v - 0.5) / 0.76 * len, Math.cos(a) * r * (fl - c), Math.sin(a) * r * (fl - c)]; });
  S.add(g, M(x, y, z, yaw), { col: stoneCol(PALE, 0.7), surf: [0.8, 0, 0, 0] });
}
// Ruined wall with lancet windows and tracery, w x h x d, centred on x, base at y 0
export function wall(S, m, w, h, d, seed, { windows = 2, col = PALE } = {}) {
  const r = rng(seed), s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); let y = h * (0.45 + r() * 0.3); s.lineTo(w / 2, y); const n = 11;
  for (let i = 1; i < n; i++) { const t = i / n, peak = Math.sin(t * Math.PI) ** 0.6; y = h * (0.42 + 0.58 * peak * (0.72 + 0.28 * r())); s.lineTo(w / 2 - t * w, y); if (r() > 0.45) s.lineTo(w / 2 - (t + 0.03) * w, y - h * 0.10 * r()); }
  s.lineTo(-w / 2, h * 0.38);
  for (let i = 0; i < windows; i++) { const cx = (i + 0.5) / windows * w * 0.84 - w * 0.42, hw = Math.min(0.62, w / windows * 0.22), y0 = h * 0.16, y1 = h * 0.42, p = new THREE.Path(); p.moveTo(cx - hw, y0); p.lineTo(cx - hw, y1); p.quadraticCurveTo(cx - hw, y1 + hw * 1.5, cx, y1 + hw * 2.5); p.quadraticCurveTo(cx + hw, y1 + hw * 1.5, cx + hw, y1); p.lineTo(cx + hw, y0); p.closePath(); s.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.16, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 2, curveSegments: 7 }); g.translate(0, 0, -(d - 0.16) / 2);
  S.add(g, m, { col: stoneCol(col, 0.6), surf: [0.8, 0, 0, 0] });
  // string course and a carved band that still remembers its light
  S.add(slab(w * 0.98, 0.16, d + 0.16, seed + 3), m.clone().multiply(M(0, h * 0.13, 0)), { col: stoneCol(col, 0.8), surf: [0.7, 0, 0, 0] });
}
// Bevelled, slightly worn block centred at the origin
export function slab(w, h, d, seed = 1, wear = 0.03, seg = 3) {
  const g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(w * 1.2)), seg, Math.max(2, Math.round(d * 1.2))), p = g.attributes.position, b = Math.min(w, h, d) * 0.12;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const ex = sm(w / 2 - b, w / 2, Math.abs(x)), ey = sm(h / 2 - b, h / 2, Math.abs(y)), ez = sm(d / 2 - b, d / 2, Math.abs(z)); const e = ex * ey + ey * ez + ez * ex, n = noise3(x * 1.3 + seed, y * 1.3, z * 1.3) * wear, k = b * 0.35 * Math.min(1, e); x -= Math.sign(x) * (k * ex) - n * ex; y -= Math.sign(y) * (k * ey); z -= Math.sign(z) * (k * ez) - n * ez; p.setXYZ(i, x, y, z); }
  // weld normals by position so the bevel shades softly
  const key = new Map(), nr = g.attributes.normal; g.computeVertexNormals(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, a = key.get(k) || key.set(k, [0, 0, 0]).get(k); a[0] += nr.getX(i); a[1] += nr.getY(i); a[2] += nr.getZ(i); }
  for (let i = 0; i < p.count; i++) { const a = key.get(`${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`), l = Math.hypot(...a) || 1; nr.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}
// Little glowing mushroom
export function fungus(S, x, y, z, s, col, seed, glow = 1) {
  const r = rng(seed * 13 + 1), lx = (r() - 0.5) * 0.3, lz = (r() - 0.5) * 0.3, flatK = 0.35 + r() * 0.5;
  S.add(surf(5, 1, (u, v) => { const a = u * TAU, rr = 0.09 + 0.05 * v; return [Math.cos(a) * rr + lx * (1 - v), 1 - v, Math.sin(a) * rr + lz * (1 - v)]; }), M(x, y - 0.04 * s, z, 0, s), { col: [0.14, 0.15, 0.14], glow: (px, py) => { const k = 0.10 * glow * Math.max(0, (py - y) / s); return [col[0] * k, col[1] * k, col[2] * k]; } });
  S.add(surf(9, 4, (u, v) => { const a = u * TAU, t = Math.min(1, v / 0.72), rr = v < 0.72 ? Math.sin(t * 1.5) * 0.46 : 0.46 * (1 - (v - 0.72) / 0.28 * 0.8), yy = v < 0.72 ? 1 + flatK * 0.42 * Math.cos(t * 1.5) : 1 + 0.02 * (v - 0.72); return [Math.cos(a) * rr + lx, yy, Math.sin(a) * rr + lz]; }), M(x, y - 0.04 * s, z, r() * 6, s), { col: [col[0] * 0.10 + 0.03, col[1] * 0.10 + 0.03, col[2] * 0.10 + 0.03], glow: (px, py, pz, nx, ny, nz, u, v) => { const k = glow * (v > 0.65 ? 1.5 : 0.10 + 0.55 * v * v); return [col[0] * k, col[1] * k, col[2] * k]; }, surf: [0, -0.3, 0, r()] });
}
// Bracket (shelf) fungus growing out of a vertical surface toward direction yaw
export function bracket(S, x, y, z, yaw, s, col, glow = 1) {
  S.add(surf(8, 4, (u, v) => { const a = u * Math.PI, t = v < 0.6 ? v / 0.6 : 1 - (v - 0.6) / 0.4 * 0.95, w = 1 + 0.06 * Math.sin(u * 17); return [-Math.cos(a) * t * w, v < 0.6 ? 0.26 * (1 - t * t) + 0.05 * (1 - t) : -0.22 * (1 - t) - 0.03, Math.sin(a) * t * 0.9 * w - 0.12]; }, { closeU: false, flip: true }), M(x, y, z, yaw, s), { col: [0.10 + col[0] * 0.05, 0.085 + col[1] * 0.05, 0.075 + col[2] * 0.05], glow: (px, py, pz, nx, ny, nz, u, v) => { const k = glow * (v > 0.6 ? 0.55 * (1 - (v - 0.6)) : 0.30 * sm(0.42, 0.6, v)); return [col[0] * k, col[1] * k, col[2] * k]; }, surf: [0, -0.2, 0, x * 0.13 % 1] });
}
// Tuft of real blades (no alpha). n blades within radius R
export function tuft(S, x, y, z, R, h, n, seed, base = [0.02, 0.07, 0.05], tip = [0.02, 0.30, 0.24], glow = 0.35) {
  const r = rng(seed), pos = [], id = [], uv = []; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R, bx = Math.cos(a) * d, bz = Math.sin(a) * d, f = r() * TAU, hh = h * (0.55 + r() * 0.6), w = 0.018 + 0.02 * r(), lx = Math.cos(f) * hh * (0.25 + r() * 0.4), lz = Math.sin(f) * hh * (0.25 + r() * 0.4), px = -Math.sin(f) * w, pz = Math.cos(f) * w, k = pos.length / 3; pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + lx * 0.35 - px * 0.7, hh * 0.6, bz + lz * 0.35 - pz * 0.7, bx + lx * 0.35 + px * 0.7, hh * 0.6, bz + lz * 0.35 + pz * 0.7, bx + lx, hh, bz + lz); uv.push(0, 0, 0, 0, 0, 0.6, 0, 0.6, 0, 1); if (i & 1) id.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4); else id.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 2, k + 4, k + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(id);
  S.add(g, M(x, y, z), { col: (a, b, c, d, e, f, u, v) => [mix(base[0], tip[0], v), mix(base[1], tip[1], v), mix(base[2], tip[2], v)], glow: (a, b, c, d, e, f, u, v) => { const k = glow * v * v * v; return [tip[0] * k, tip[1] * k, tip[2] * k]; }, surf: [0, 0, 0, r()] });
}
// Cluster of faceted crystals; dir +1 up, -1 hanging
export function crystals(S, x, y, z, s, n, seed, col, { dir = 1, glow = 1, lean = 0.5 } = {}) {
  const r = rng(seed); for (let i = 0; i < n; i++) { const a = r() * TAU, d = i ? s * 0.32 * (0.4 + r()) : 0, h = s * (i ? 0.35 + r() * 0.5 : 1), l = i ? lean * (0.4 + r() * 0.6) : lean * 0.15; S.add(crystal(h, h * (0.13 + r() * 0.05), seed + i), M(x + Math.cos(a) * d, y, z + Math.sin(a) * d, -a, [1, dir, 1], 0, -l * dir), { col: [0.05 + col[0] * 0.08, 0.05 + col[1] * 0.08, 0.05 + col[2] * 0.08], glow: (px, py, pz, nx, ny, nz) => { const t = Math.min(1, Math.abs(py - y) / h), k = glow * (0.25 + 1.0 * t * t) * (0.65 + 0.5 * Math.abs(nx)); return [col[0] * k, col[1] * k, col[2] * k]; }, surf: [0, -0.45, 0, r()] }); }
}
export { boulder, ico, tube, tint };
