// A handful of instances of one heavy model: the nearest ones draw full geometry, the rest a light copy, and shadows always use the light copy.
// Both levels live in one geometry (index = [full | light]) and share one material, so this costs at most two draws in view and two in the shadow map.
import * as THREE from 'three';
import { Soup } from './kit.js';
export function mergeLod(hi, lo) { // {geo, a: index count of the full part, b: index count of the light part}
  if (!lo) { const n = hi.index ? hi.index.count : hi.attributes.position.count; return { geo: hi, a: n, b: n, same: true }; }
  const g = new THREE.BufferGeometry(), nh = hi.attributes.position.count, nl = lo.attributes.position.count, big = nh + nl > 65535;
  for (const k of ['position', 'normal', 'uv']) { const A = hi.attributes[k], B = lo.attributes[k], s = A.itemSize, o = new Float32Array((nh + nl) * s); for (let i = 0; i < nh; i++) for (let q = 0; q < s; q++) o[i * s + q] = A.getComponent(i, q); for (let i = 0; i < nl; i++) for (let q = 0; q < s; q++) o[(nh + i) * s + q] = B.getComponent(i, q); g.setAttribute(k, new THREE.BufferAttribute(o, s)); }
  const a = hi.index.count, b = lo.index.count, ix = new (big ? Uint32Array : Uint16Array)(a + b); for (let i = 0; i < a; i++) ix[i] = hi.index.getX(i); for (let i = 0; i < b; i++) ix[a + i] = lo.index.getX(i) + nh; g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return { geo: g, a, b };
}
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(), v = new THREE.Vector3();
/* items: Matrix4[]. aI: Float32Array(4 per item), the owner edits it and calls touch(). near: metres where the light copy takes over, cap: most full copies at once,
   far: cull distance, shadow: metres around the camera inside which it casts, farK: also culled beyond this many times its own radius, zMax: hidden while the camera is north of it (the pass hides the fen) */
export class Lods {
  constructor(G, { geo, lod, mat, items, aI, near = 26, cap = 2, far = 300, shadow = 0, zMax = 1e9, name = '', recv = true, order = 0, keep = null, farK = 1e9 }) {
    const m = mergeLod(geo, lod), n = items.length; Object.assign(this, { items, aI: aI || new Float32Array(n * 4), near, cap: Math.min(cap, n), far, shadow, zMax, keep, farK }); this.dirty = true;
    m.geo.computeBoundingSphere(); const b = m.geo.boundingSphere; this.c = items.map(M => b.center.clone().applyMatrix4(M)); this.r = items.map(M => b.radius * M.getMaxScaleOnAxis() * 1.12);
    const mk = (max, start, count, tag) => { const g = new THREE.BufferGeometry(); for (const k in m.geo.attributes) g.setAttribute(k, m.geo.attributes[k]); g.setIndex(m.geo.index); g.boundingSphere = b; g.boundingBox = m.geo.boundingBox; g.setDrawRange(start, count); const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', a);
      const o = new THREE.InstancedMesh(g, mat, max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = shadow > 0; o.receiveShadow = recv; o.renderOrder = order; o.count = 0; o.visible = false; o.name = name + tag; o.ids = new Int32Array(max).fill(-1); o.nn = o.sn = 0; G.scene.add(o); return o; };
    this.hi = m.same ? null : mk(this.cap, 0, m.a, ''); this.lo = mk(n, m.same ? 0 : m.a, m.b, ''); this.slots = [this.hi, this.lo].filter(Boolean); this.d = new Float32Array(n); this.pick = new Uint8Array(n);
    if (shadow) for (const s of this.slots) { const g = s.geometry, full = s === this.hi; s.onBeforeShadow = () => { s.count = s.sn; if (full) g.setDrawRange(m.a, m.b); }; s.onAfterShadow = () => { s.count = s.nn; if (full) g.setDrawRange(0, m.a); }; } // only the instances around him cast
  }
  touch() { this.dirty = true; }
  frame(cam) { // after every camera move, right before the draw
    const { items, d, pick, hi, lo, slots } = this, n = items.length, c = cam.position, off = c.z > this.zMax; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (let i = 0; i < n; i++) { d[i] = c.distanceTo(this.c[i]); pick[i] = 0; if (off || d[i] - this.r[i] > Math.min(this.far, this.r[i] * this.farK) || (this.keep && !this.keep(i))) continue; sp.center.copy(this.c[i]); sp.radius = this.r[i]; pick[i] = fr.intersectsSphere(sp) ? 1 : d[i] < this.shadow ? 3 : 0; } // 3: out of sight, but its shadow may not be
    if (hi) for (let k = 0; k < this.cap; k++) { let b = -1; for (let i = 0; i < n; i++) if (pick[i] === 1 && d[i] < this.near && (b < 0 || d[i] < d[b])) b = i; if (b < 0) break; pick[b] = 2; }
    for (const s of slots) { const full = s === hi; let k = 0, ch = false; s.sn = 0; for (let far = 0; far < 2; far++) for (let i = 0; i < n; i++) if (pick[i] && (pick[i] === 2) === full && (d[i] - this.r[i] < this.shadow ? 0 : 1) === far) { if (!far) s.sn = k + 1; if (s.ids[k] !== i) { s.ids[k] = i; items[i].toArray(s.instanceMatrix.array, k * 16); ch = true; } k++; } if (k !== s.nn) { ch = true; s.nn = k; } s.count = k; s.visible = k > 0;
      if (ch) s.instanceMatrix.needsUpdate = true; if (ch || this.dirty) { const A = s.geometry.attributes.aI, a = A.array; for (let q = 0; q < k; q++) for (let j = 0; j < 4; j++) a[q * 4 + j] = this.aI[s.ids[q] * 4 + j]; A.needsUpdate = true; } }
    this.dirty = false;
  }
  get tris() { return this.slots.reduce((s, m) => s + m.count * m.geometry.drawRange.count / 3, 0); }
}
// geometry that exists only for the shadow map
const NONE = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export function shadowOnly(geo, scene) { const m = new THREE.InstancedMesh(geo, NONE, 1); m.setMatrixAt(0, pm.identity()); m.castShadow = true; m.userData.reflect = false; m.onBeforeRender = () => { m.count = 0; }; m.onBeforeShadow = () => { m.count = 1; }; m.onAfterShadow = () => { m.count = 0; }; m.computeBoundingSphere(); m.count = 0; m.name = 'shadow'; scene.add(m); return m; }
// Several Soups behind one add(): key(x, z) says which chunk a part belongs to, so each chunk can be culled on its own
export class Chunks {
  constructor(n, key) { this.s = Array.from({ length: n }, () => new Soup()); this.key = key; }
  add(geo, m, o) { if (m) { v.setFromMatrixPosition(m); if (!v.x && !v.z) v.fromBufferAttribute(geo.attributes.position, 0).applyMatrix4(m); } else v.fromBufferAttribute(geo.attributes.position, 0); const i = Math.max(0, Math.min(this.s.length - 1, this.key(v.x, v.z))); this.s[i].add(geo, m, o); return this; }
  get tris() { return this.s.reduce((a, s) => a + s.tris, 0); }
}
