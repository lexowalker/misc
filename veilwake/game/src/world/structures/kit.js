// Geometry kit for structures: deterministic 3D noise, parametric surfaces, and a "Soup" that merges many parts into one draw.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
export { rng };
const P = new Uint8Array(512); { const r = rng(90210), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const gr = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
export function noise3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const i = X & 255, j = Y & 255, k = Z & 255, f = t => t * t * t * (t * (t * 6 - 15) + 10), u = f(x), v = f(y), w = f(z), l = (a, b, t) => a + (b - a) * t;
  const A = P[i] + j, AA = P[A] + k, AB = P[A + 1] + k, B = P[i + 1] + j, BA = P[B] + k, BB = P[B + 1] + k;
  return l(l(l(gr(P[AA], x, y, z), gr(P[BA], x - 1, y, z), u), l(gr(P[AB], x, y - 1, z), gr(P[BB], x - 1, y - 1, z), u), v), l(l(gr(P[AA + 1], x, y, z - 1), gr(P[BA + 1], x - 1, y, z - 1), u), l(gr(P[AB + 1], x, y - 1, z - 1), gr(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
export const fbm3 = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 - 3.7; z = z * 2.03 + 1.9; } return s; };
export const ridge3 = (x, y, z, o = 4) => { let s = 0, a = 0.5; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(noise3(x, y, z)) * 2); a *= 0.5; x = x * 2.07 + 7.1; y = y * 2.07 - 3.7; z = z * 2.07 + 1.9; } return s; }; // about 0..0.94
export const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

// Parametric surface fn(u 0..1, v 0..1) => [x,y,z]. closeU shares the seam so normals are smooth. Faces look outward when u runs x -> z and v goes DOWN (or along a tube).
export function surf(nu, nv, fn, { closeU = true, flip = false } = {}) {
  const pos = [], idx = [], cols = closeU ? nu : nu + 1, uv = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i < cols; i++) { const p = fn(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * cols + i, b = j * cols + (i + 1) % cols, c = a + cols, d = b + cols; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// welded icosphere, displaced radially by fn(x,y,z)->radius (or returns [x,y,z])
const icoCache = {};
export function ico(detail, fn) {
  const base = icoCache[detail] ||= (() => { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, m = new Map(), v = [], id = []; for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`; if (!m.has(k)) { m.set(k, v.length / 3); v.push(p.getX(i), p.getY(i), p.getZ(i)); } id.push(m.get(k)); } return { v, id }; })();
  const out = new Float32Array(base.v.length); for (let i = 0; i < out.length; i += 3) { const x = base.v[i], y = base.v[i + 1], z = base.v[i + 2], r = fn(x, y, z); if (Array.isArray(r)) out.set(r, i); else { out[i] = x * r; out[i + 1] = y * r; out[i + 2] = z * r; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setIndex(base.id.slice()); g.computeVertexNormals(); return g;
}
export const flat = g => { const n = g.index ? g.toNonIndexed() : g; n.computeVertexNormals(); return n; };
// a chunky, faceted-then-weathered boulder. radius about 1
export function boulder(seed, detail = 3, squash = 0.75, cut = 0.72) {
  const r = rng(seed * 77 + 5), pl = Array.from({ length: 9 }, () => { const a = r() * TAU, y = r() * 2 - 1, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s, cut + r() * 0.28]; });
  return ico(detail, (x, y, z) => { let k = 1; for (const p of pl) { const d = x * p[0] + y * p[1] + z * p[2]; if (d > 0) k = Math.min(k, p[3] / d); } k += (ridge3(x * 1.7 + seed, y * 1.7, z * 1.7, 4) - 0.55) * 0.22; return [x * k, y * k * squash, z * k]; });
}
// tube along pts [[x,y,z]...], radius fn(t)
export function tube(pts, rad, nu = 7, nv = 10, bump = 0) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), fr = c.computeFrenetFrames(nv, false), P0 = new THREE.Vector3();
  return surf(nu, nv, (u, v) => { const i = Math.round(v * nv); c.getPoint(v, P0); const a = u * TAU, r = rad(v) * (1 + bump * noise3(Math.cos(a) * 2 + pts[0][0], v * 9, Math.sin(a) * 2)), N = fr.normals[i], B = fr.binormals[i], s = Math.sin(a) * r, k = Math.cos(a) * r; return [P0.x + N.x * k + B.x * s, P0.y + N.y * k + B.y * s, P0.z + N.z * k + B.z * s]; });
}
export function crystal(h, r, seed = 1, sides = 6) { // faceted spike standing on y 0
  const q = rng(seed), k = Array.from({ length: sides }, () => 0.75 + q() * 0.5), tx = (q() - 0.5) * r, tz = (q() - 0.5) * r, sh = 0.62 + q() * 0.2;
  return flat(surf(sides, 3, (u, v) => { const i = Math.round(u * sides) % sides, a = u * TAU, rr = v < 0.1 ? 0.001 : v < 0.5 ? r * k[i] * 0.86 : r * k[i] * (v > 0.9 ? 0.8 : 1), y = v < 0.1 ? h : v < 0.5 ? h * (sh + 0.06 * k[(i + 2) % sides]) : v < 0.9 ? h * 0.2 : 0; return [Math.cos(a) * rr + tx * y / h, y, Math.sin(a) * rr + tz * y / h]; }));
}
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3();
export const M = (x = 0, y = 0, z = 0, ry = 0, s = 1, rx = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
/* Soup: merges parts, one draw call. Per part options (value or fn(x,y,z,nx,ny,nz,u,v) after transform):
   col [r,g,b] albedo tint (linear) | glow [r,g,b] emissive (linear HDR) | surf [moss 0..1, roughness bias -.5..+.5, script 0/1, phase 0..1]
   suv(u,v,x,y,z)=>[a,b] script coords | tp(x,y,z,lx,ly,lz)=>[x,y,z] texture space | ao fn => 0..1 | id ring id */
export class Soup {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.s = []; this.u = []; this.t = []; this.r = []; this.i = []; }
  add(geo, m, o = {}) {
    const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, base = this.p.length / 3, neg = m ? m.determinant() < 0 : false; if (m) _nm.getNormalMatrix(m);
    const f = (q, d, a) => typeof q === 'function' ? q(...a) : q || d;
    for (let i = 0; i < P.count; i++) {
      const lx = P.getX(i), ly = P.getY(i), lz = P.getZ(i); _v.set(lx, ly, lz); _n.set(N.getX(i), N.getY(i), N.getZ(i)); if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_nm).normalize(); }
      const u = U ? U.getX(i) : 0, v = U ? U.getY(i) : 0, a = [_v.x, _v.y, _v.z, _n.x, _n.y, _n.z, u, v], c = f(o.col, [0.3, 0.3, 0.32], a), ao = o.ao ? o.ao(...a) : 1, s = f(o.surf, [0, 0, 0, 0], a), su = o.suv ? o.suv(u, v, _v.x, _v.y, _v.z, lx, ly, lz) : [0, -9];
      this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); this.c.push(c[0] * ao, c[1] * ao, c[2] * ao); this.g.push(...f(o.glow, [0, 0, 0], a)); this.s.push(s[0], s[1], s[2], s[3]); this.u.push(su[0], su[1]); this.t.push(...(o.tp ? o.tp(_v.x, _v.y, _v.z, lx, ly, lz) : [_v.x, _v.y, _v.z])); this.r.push(o.id || 0);
    }
    const I = geo.index; const n = I ? I.count : P.count; for (let q = 0; q < n; q += 3) { const a = I ? I.getX(q) : q, b = I ? I.getX(q + 1) : q + 1, c = I ? I.getX(q + 2) : q + 2; neg ? this.i.push(base + a, base + c, base + b) : this.i.push(base + a, base + b, base + c); }
    return this;
  }
  geometry({ ring = false } = {}) {
    const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    F('position', this.p, 3); const n8 = new Int8Array(this.n.length / 3 * 4); for (let i = 0, j = 0; i < this.n.length; i += 3, j += 4) { n8[j] = this.n[i] * 127; n8[j + 1] = this.n[i + 1] * 127; n8[j + 2] = this.n[i + 2] * 127; } g.setAttribute('normal', new THREE.BufferAttribute(n8, 4, true));
    // colours are packed to 8 bits, square-root encoded so darks keep precision: col 0..1, glow 0..10. surf = [moss, roughness bias + .5, script, phase]
    const u8 = (a, k, enc) => { const o = new Uint8Array(a.length / k * 4); for (let i = 0, j = 0; i < a.length; i += k, j += 4) for (let q = 0; q < 4; q++) o[j + q] = q < k ? Math.max(0, Math.min(255, Math.round(255 * enc(a[i + q], q)))) : 255; return new THREE.BufferAttribute(o, 4, true); };
    g.setAttribute('aCol', u8(this.c, 3, v => Math.sqrt(Math.max(0, v)))); g.setAttribute('aGlow', u8(this.g, 3, v => Math.sqrt(Math.max(0, v) / 10))); g.setAttribute('aSurf', u8(this.s, 4, (v, q) => q === 1 ? v + 0.5 : v)); F('aSuv', this.u, 2); F('aTp', this.t, 3); if (ring) F('aRing', this.r, 1);
    g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  get tris() { return this.i.length / 3; }
}
// first mesh of a gltf as {geo (cloned, world-transformed), mat (cloned)} or null
export function part(gltf) {
  if (!gltf?.scene) return null; let best = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh && (!best || o.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = o; }); if (!best) return null;
  const geo = best.geometry.clone(); geo.applyMatrix4(best.matrixWorld); if (!geo.attributes.normal) geo.computeVertexNormals(); geo.computeBoundingBox(); return { geo, mat: best.material.clone() };
}
// Rasterise a mesh onto the XY plane and find the enclosed opening nearest (cx, cy). Used for the gate and the arch so any model gets a fitting portal and colliders.
export function opening(geo, { n = 96, seedY = 0.38 } = {}) {
  geo.computeBoundingBox(); const b = geo.boundingBox, W = b.max.x - b.min.x, H = b.max.y - b.min.y, nx = n, ny = Math.round(n * H / W), g = new Uint8Array(nx * ny), p = geo.attributes.position, I = geo.index, cnt = I ? I.count : p.count;
  const X = k => (p.getX(k) - b.min.x) / W * nx, Y = k => (p.getY(k) - b.min.y) / H * ny;
  for (let q = 0; q < cnt; q += 3) { const [a, c, d] = [0, 1, 2].map(k => I ? I.getX(q + k) : q + k), x0 = X(a), y0 = Y(a), x1 = X(c), y1 = Y(c), x2 = X(d), y2 = Y(d), den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
    const i0 = Math.max(0, Math.floor(Math.min(x0, x1, x2))), i1 = Math.min(nx - 1, Math.floor(Math.max(x0, x1, x2))), j0 = Math.max(0, Math.floor(Math.min(y0, y1, y2))), j1 = Math.min(ny - 1, Math.floor(Math.max(y0, y1, y2)));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (i1 - i0 < 2 || j1 - j0 < 2) { g[j * nx + i] = 1; continue; } const px = i + .5, py = j + .5, l0 = ((y1 - y2) * (px - x2) + (x2 - x1) * (py - y2)) / den, l1 = ((y2 - y0) * (px - x2) + (x0 - x2) * (py - y2)) / den; if (l0 >= -.05 && l1 >= -.05 && l0 + l1 <= 1.05) g[j * nx + i] = 1; } }
  // solids that do not touch the silhouette's outer frame (floating chips inside the opening) are ignored: keep only the largest solid body
  { const lab = new Int32Array(nx * ny); let n0 = 0, bestN = 0, bestL = 0; for (let k0 = 0; k0 < nx * ny; k0++) { if (!g[k0] || lab[k0]) continue; n0++; let c = 0; const st = [k0]; lab[k0] = n0; while (st.length) { const k = st.pop(), i = k % nx, j = (k / nx) | 0; c++; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b2 = j + dj, q = b2 * nx + a; if (a >= 0 && b2 >= 0 && a < nx && b2 < ny && g[q] && !lab[q]) { lab[q] = n0; st.push(q); } } } if (c > bestN) { bestN = c; bestL = n0; } } for (let k = 0; k < nx * ny; k++) if (lab[k] !== bestL) g[k] = 0; }
  // flood fill the hole. The floor of the opening may be open, so stop at the bottom row but never leave through the sides or top.
  let start = -1; for (let r = 0; r < nx / 2 && start < 0; r++) for (const s of [1, -1]) { const i = (nx >> 1) + s * r, j = Math.round(ny * seedY); if (!g[j * nx + i]) { start = j * nx + i; break; } }
  if (start < 0) return null; const m = new Uint8Array(nx * ny), st = [start]; m[start] = 1; let leak = false, x0 = nx, x1 = 0, y0 = ny, y1 = 0;
  while (st.length) { const k = st.pop(), i = k % nx, j = (k / nx) | 0; x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); if (i === 0 || i === nx - 1 || j === ny - 1) { leak = true; } for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = i + di, c = j + dj; if (a < 0 || c < 0 || a >= nx || c >= ny) continue; const q = c * nx + a; if (!m[q] && !g[q]) { m[q] = 1; st.push(q); } } }
  return { mask: m, solid: g, nx, ny, leak, x0: b.min.x + x0 / nx * W, x1: b.min.x + (x1 + 1) / nx * W, y0: b.min.y + y0 / ny * H, y1: b.min.y + (y1 + 1) / ny * H, i0: x0, i1: x1, j0: y0, j1: y1, box: b };
}
