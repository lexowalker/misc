// A Field is one species: every instance in the world in flat arrays, compacted each time the view changes into one InstancedMesh per LOD.
// aL tells the shader at what distance this level hands over to the next one: generated models carry their shape on the next level and slide there first.
// Culling is per instance (view cone with margin + distance), so the draw call count is species x LODs, never species x chunks, and no triangle is spent off screen.
import * as THREE from 'three';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const NONE = new THREE.MeshBasicMaterial();
export class Field {
  // lods: [{geo, mat, to: max distance per unit of instance scale^sp, cap: keep only the nearest n}], range: hard limit in m
  constructor(name, { lods, range = 80, r = 1, cy = .5, sp = 0, shadow = null, shadowRange = 34, cut = 1e9, receive = true, order = 0 }) {
    Object.assign(this, { name, range, r, cy, sp, shadowRange, receive, order, cut }); this.lodDefs = lods; this.shadowGeo = shadow; this.items = []; this.lx = 1e9; this.ly = 0; this.lz = 0; this.fx = 0; this.fy = 0; this.fz = 0; this.shown = 0;
  }
  // rx, rz: lean in radians. sy: extra vertical scale
  add(x, y, z, yaw, s, tint, { rx = 0, rz = 0, sy = 1, sxz = 1, quat = null } = {}) {
    if (quat) _q.copy(quat); else _q.setFromEuler(_e.set(rx, yaw, rz, 'YXZ')); _m.compose(_p.set(x, y, z), _q, _s.set(s * sxz, s * sy, s * sxz)); this.items.push({ x, y: y + this.cy * s * sy, z, r: this.r * s * Math.max(1, sy), s, m: _m.toArray(), t: tint }); return this;
  }
  finish(scene) {
    const it = this.items.sort((a, b) => a.z - b.z), n = this.n = it.length; this.X = new Float32Array(n); this.Y = new Float32Array(n); this.Z = new Float32Array(n); this.R = new Float32Array(n); this.K = new Float32Array(n); this.M = new Float32Array(n * 16); this.T = new Float32Array(n * 4);
    it.forEach((o, i) => { this.X[i] = o.x; this.Y[i] = o.y; this.Z[i] = o.z; this.R[i] = o.r; this.K[i] = 1 / Math.pow(o.s, this.sp); this.M.set(o.m, i * 16); this.T.set(o.t, i * 4); }); this.items = null; this.maxR = it.reduce((a, o) => Math.max(a, o.r), 0);
    const mk = (geo, mat, max) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); const t = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', t); const h = new THREE.InstancedBufferAttribute(new Float32Array(max), 1); h.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aL', h); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
      const m = new THREE.InstancedMesh(g, mat, max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.count = 0; m.visible = false; m.matrixAutoUpdate = false; m.name = 'flora:' + this.name; m.renderOrder = this.order; m.userData.t = t; m.userData.h = h; scene.add(m); return m; };
    this.lods = this.lodDefs.map(d => { const max = Math.max(1, Math.min(n, d.cap || d.max || 1400)), m = mk(d.geo, d.mat, max); m.receiveShadow = this.receive; return { m, to: d.to ?? 1e9, te: d.to ?? 1e9, cap: d.cap || 0, max, n: 0, M: m.instanceMatrix.array, T: m.userData.t.array, H: m.userData.h.array, near: new Int32Array(d.cap || 0), nd: new Float32Array(d.cap || 0), nn: 0 }; });
    if (this.shadowGeo) { // shadow proxy: draws nothing in the colour pass, the cheap LOD in the shadow pass
      const m = mk(this.shadowGeo, NONE, Math.min(n, 90)); m.castShadow = true; m.onBeforeRender = () => { m.count = 0; }; m.onBeforeShadow = () => { m.count = this.sh.n; }; m.onAfterShadow = () => { m.count = 0; }; this.sh = { m, n: 0, max: Math.min(n, 90), M: m.instanceMatrix.array, T: m.userData.t.array, H: m.userData.h.array, to: 1e9, te: 1e9 };
    }
    return this;
  }
  put(L, i) { if (L.n >= L.max) return; const M = this.M, D = L.M; let a = i * 16, b = L.n * 16; for (let k = 0; k < 16; k++) D[b++] = M[a++]; a = i * 4; b = L.n * 4; const T = this.T, E = L.T; E[b] = T[a]; E[b + 1] = T[a + 1]; E[b + 2] = T[a + 2]; E[b + 3] = T[a + 3]; L.H[L.n] = L.te < 1e8 ? L.te / this.K[i] : 0; L.n++; }
  flush(L) { const m = L.m; m.visible = L.n > 0; m.count = L.n; if (!L.n) return; const a = m.instanceMatrix, t = m.userData.t, h = m.userData.h; a.clearUpdateRanges(); t.clearUpdateRanges(); h.clearUpdateRanges(); h.addUpdateRange(0, L.n); a.addUpdateRange(0, L.n * 16); t.addUpdateRange(0, L.n * 4); a.needsUpdate = t.needsUpdate = h.needsUpdate = true; }
  stale(c) { const dx = c.x - this.lx, dy = c.y - this.ly, dz = c.z - this.lz, d2 = dx * dx + dy * dy + dz * dz; return d2 > 1.7 || c.fx * this.fx + c.fy * this.fy + c.fz * this.fz < .9965 || c.tx > this.tx * 1.06; } // 4.8 degrees
  // c: camera {x,y,z, forward f, right r, up u, tan half fov tx ty}
  rebuild(c, scale) {
    this.lx = c.x; this.ly = c.y; this.lz = c.z; this.fx = c.fx; this.fy = c.fy; this.fz = c.fz; this.tx = c.tx; const { X, Y, Z, R, K, lods, sh } = this, far = this.range * scale, zz = far + this.maxR; for (const L of lods) { L.n = 0; L.nn = 0; L.te = L.to; } if (sh) sh.n = 0;
    let lo = 0, hi = this.n; let z0 = c.z - zz, z1 = c.z + zz; if (c.y < 26) { if (c.z > -150) z0 = Math.max(z0, -178); else if (c.z < -186) z1 = Math.min(z1, -150); } /* the root pass hides wood and fen from each other */ const slit = c.y < 26 && c.z > -166, sk = slit ? 8 / Math.max(8, c.z + 172) + .12 : 0; while (lo < hi) { const m = (lo + hi) >> 1; if (Z[m] < z0) lo = m + 1; else hi = m; }
    const tx = c.tx * 1.12 + .22, ty = c.ty * 1.1 + .2, sr = this.shadowRange, last = lods.length - 1;
    for (let i = lo; i < this.n; i++) {
      if (Z[i] > z1) break; const dx = X[i] - c.x, dy = Y[i] - c.y, dz = Z[i] - c.z, r = R[i], d = Math.sqrt(dx * dx + dz * dz); if (d - r > far) continue; if (slit && Z[i] < -176 && Math.abs(X[i]) - r > 8 + (-172 - Z[i]) * sk) continue;
      if (sh && d - r * .5 < sr) this.put(sh, i);
      const v = dx * c.fx + dy * c.fy + dz * c.fz; if (v < -r) continue; const h = dx * c.rx + dy * c.ry + dz * c.rz, w = Math.max(v, 0), q = r * 1.25; if (Math.abs(h) > w * tx + q) continue; const u = dx * c.ux + dy * c.uy + dz * c.uz; if (Math.abs(u) > w * ty + q) continue;
      const e = d * K[i] / scale; if (e > this.cut) continue; let l = 0; while (l < last && e > lods[l].to) l++;
      const L = lods[l]; if (L.cap && l < last) this.nearest(L, i, v < 0 ? e * 2 : e, l); else this.put(L, i);
    }
    for (let l = 0; l < lods.length; l++) { const L = lods[l]; for (let k = 0; k < L.nn; k++) this.put(L, L.near[k]); }
    let shown = 0; for (const L of lods) { this.flush(L); shown += L.n; } if (sh) { const n = sh.n; this.flush(sh); sh.n = n; } this.shown = shown;
  }
  nearest(L, i, e, l) { // keep the cap nearest, spill the others to the next LOD
    let j, out = -1; if (L.nn < L.cap) { j = L.nn++; } else if (e < L.nd[L.nn - 1]) { j = L.nn - 1; out = L.near[j]; } else out = i;
    if (out !== i) { while (j > 0 && L.nd[j - 1] > e) { L.nd[j] = L.nd[j - 1]; L.near[j] = L.near[j - 1]; j--; } L.nd[j] = e; L.near[j] = i; }
    if (out >= 0) { const N = this.lods[l + 1], q = Math.hypot(this.X[out] - this.lx, this.Z[out] - this.lz) * this.K[out]; if (q < L.te) L.te = Math.max(q, 2); // a full level hands over earlier, and its plants must have finished morphing by then
      if (N.cap && l + 1 < this.lods.length - 1) this.nearest(N, out, q, l + 1); else this.put(N, out); }
  }
}
