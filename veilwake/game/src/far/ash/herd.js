// Instances of one model with several levels of detail, picked and culled every time the view changes. One draw per level that is in sight, plus one in the shadow map.
// Every level shares one material. items: [{m: Matrix4, a: [x, y, z, w]}], a arrives in the shader as aT. frame() after the camera has moved.
import * as THREE from 'three';
const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(), NONE = new THREE.MeshBasicMaterial();
const HX = 0, HZ = -4770;
/** the shell hides the whole land: he is deep inside the husk, or stands in its mouth and looks in */
export function indoors(cam) { const p = cam.position, x = HX - p.x, z = HZ - p.z, r2 = x * x + z * z; if (p.y > 40 || r2 > 45 * 45) return false; if (r2 < 31 * 31) return true; const e = cam.matrixWorld.elements; return -(e[8] * x + e[10] * z) > 0.75 * Math.sqrt(r2) * Math.hypot(e[8], e[10]); }
/** a ball (middle x y z, radius r) that the husk hides completely from the point p: it lies further away and inside the cone of a ball of 38 m */
export function behind(p, x, y, z, r) { const hx = HX - p.x, hy = 11 - p.y, hz = HZ - p.z, d = Math.sqrt(hx * hx + hy * hy + hz * hz); if (d < 46) return false; const cx = x - p.x, cy = y - p.y, cz = z - p.z, e = Math.sqrt(cx * cx + cy * cy + cz * cz); if (e - r < d) return false; const c = (hx * cx + hy * cy + hz * cz) / (d * e); return c > 0 && Math.acos(Math.min(1, c)) + Math.asin(Math.min(1, r / e)) < Math.asin(38 / d); }
/** a big merged mesh goes into the shadow map only when some of it stands where shadows are drawn: 30 m round a point 13 m ahead of him, and gone from 22 m on */
export function castNear(m, c, d = 34) { if (m.casts === undefined) { m.casts = m.castShadow; m.geometry.boundingBox || m.geometry.computeBoundingBox(); } const b = m.geometry.boundingBox, x = Math.max(b.min.x - c.x, 0, c.x - b.max.x), z = Math.max(b.min.z - c.z, 0, c.z - b.max.z); m.castShadow = m.casts && x * x + z * z < d * d; }
export class Herd {
  constructor(G, stage, { name, lods, mat, items, shadow = 0, far = 400, farK = 1e9, order = 0, recv = true, reflect = false }) { // lods: [{geo, to: metres divided by the scale of the thing, cap}]. shadow: metres inside which it casts, from the coarsest level that is not a card
    const b = (lods[0].geo.boundingSphere || lods[0].geo.computeBoundingSphere(), lods[0].geo.boundingSphere), n = items.length; Object.assign(this, { name, items, n, far, farK, shadow, dirty: true, cx: 1e9, cy: 0, cz: 0, qx: 9, qy: 9, qz: 9, qw: 9, A: new Float32Array(n * 4) });
    this.s = items.map(e => e.m.getMaxScaleOnAxis()); this.c = items.map(e => b.center.clone().applyMatrix4(e.m)); this.r = items.map((e, i) => b.radius * this.s[i] * 1.06); items.forEach((e, i) => this.A.set(e.a || [0, 0, 0, 0], i * 4));
    const mk = (geo, max, m, tag) => { const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(geo.index); g.boundingSphere = b; const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aT', a);
      const o = new THREE.InstancedMesh(g, m, max); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.receiveShadow = recv; o.renderOrder = order; o.count = 0; o.visible = false; o.matrixAutoUpdate = false; o.name = 'ash:' + name + tag; o.ids = new Int32Array(max).fill(-1); o.k = 0; if (reflect) o.userData.glass = true; stage.add(o); return o; };
    this.lods = lods.map((l, i) => ({ to: l.to ?? 1e9, cap: Math.min(l.cap || n, n), o: mk(l.geo, Math.min(l.cap || n, n), mat, i) })); this.lv = new Int8Array(n).fill(-1);
    if (shadow) { const o = this.sh = mk(lods[lods.length > 2 ? 1 : lods.length - 1].geo, Math.min(n, 40), NONE, 'shadow'); o.castShadow = true; o.receiveShadow = false; o.onBeforeRender = () => { o.count = 0; }; o.onBeforeShadow = () => { o.count = o.k || (G.stages?.busy ? 1 : 0); }; o.onAfterShadow = () => { o.count = 0; }; }
  }
  set(i, a, b, c, d) { const k = i * 4, A = this.A; if (A[k] !== a || A[k + 1] !== b || A[k + 2] !== c || A[k + 3] !== d) { A[k] = a; A[k + 1] = b; A[k + 2] = c; A[k + 3] = d; this.dirty = true; } }
  move(i) { this.c[i].setFromMatrixPosition(this.items[i].m); this.moved = this.dirty = true; } // the matrix of an item has changed
  put(o, i) { const k = o.k; if (k >= o.ids.length) return; if (o.ids[k] !== i || this.moved) { o.ids[k] = i; this.items[i].m.toArray(o.instanceMatrix.array, k * 16); o.ch = true; } const a = o.geometry.attributes.aT.array; for (let j = 0; j < 4; j++) { const v = this.A[i * 4 + j]; if (a[k * 4 + j] !== v) { a[k * 4 + j] = v; o.ca = true; } } o.k++; }
  frame(cam) {
    const p = cam.position, q = cam.quaternion; if (!this.dirty && Math.abs(p.x - this.cx) + Math.abs(p.y - this.cy) + Math.abs(p.z - this.cz) < 0.02 && Math.abs(q.x - this.qx) + Math.abs(q.y - this.qy) + Math.abs(q.z - this.qz) + Math.abs(q.w - this.qw) < 0.0008) { if (this.sh) this.sh.visible = this.sh.k > 0; return; }
    this.cx = p.x; this.cy = p.y; this.cz = p.z; this.qx = q.x; this.qy = q.y; this.qz = q.z; this.qw = q.w; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const L = this.lods, last = L.length - 1; for (const l of L) { l.o.k = 0; l.o.ch = l.o.ca = false; } if (this.sh) { this.sh.k = 0; this.sh.ch = this.sh.ca = false; }
    const deep = indoors(cam); // inside the husk only the door shows what is outside
    for (let i = 0; i < this.n; i++) { const c = this.c[i], r = this.r[i], d = c.distanceTo(p); if (this.items[i].hide || deep && (c.z < -4724 || Math.abs(c.x) > (c.z + 4770) * 0.62 + r) || d - r > this.far || d > r * this.farK) { this.lv[i] = -1; continue; } if (this.sh && d - r < this.shadow) this.put(this.sh, i); sp.center.copy(c); sp.radius = r; if (!fr.intersectsSphere(sp) || behind(p, c.x, c.y, c.z, r)) continue;
      const e = d / this.s[i]; let l = 0; while (l < last && e > L[l].to * (this.lv[i] === l ? 1.08 : 1)) l++; while (l < last && L[l].o.k >= L[l].cap) l++; this.lv[i] = l; this.put(L[l].o, i); }
    for (const l of L) this.flush(l.o, true); if (this.sh) this.flush(this.sh, false); this.dirty = this.moved = false;
  }
  flush(o, count) { o.visible = o.k > 0; if (count) o.count = o.k; if (o.ch) { o.instanceMatrix.clearUpdateRanges(); o.instanceMatrix.addUpdateRange(0, o.k * 16); o.instanceMatrix.needsUpdate = true; } if (o.ca || o.ch) { const a = o.geometry.attributes.aT; a.clearUpdateRanges(); a.addUpdateRange(0, o.k * 4); a.needsUpdate = true; } }
  get tris() { return this.lods.reduce((s, l) => s + l.o.k * (l.o.geometry.index?.count || 0) / 3, 0); }
}
/** first mesh of a gltf: {geo, mat (cloned), data} or null. Geometry is shared, never change it */
export function mesh(gltf) { let m = null; gltf?.scene?.traverse(o => { if (o.isMesh && !m) m = o; }); return m && { geo: m.geometry, mat: m.material.clone(), data: m.userData }; }
export async function levels(stage, name, to, cap) { // [{geo, to, cap}] from name, name_l, name_s, whichever exist
  const out = [], first = mesh(await stage.model(name)); if (!first) return null; const names = [name, name + '_l', name + '_s'].slice(0, to.length); for (let i = 0; i < names.length; i++) { const m = i ? mesh(await stage.model(names[i])) : first; if (m) out.push({ geo: m.geo, to: to[i], cap: cap?.[i] }); } return { lods: out, mat: first.mat, data: first.data };
}
