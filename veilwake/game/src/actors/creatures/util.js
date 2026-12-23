// Shared helpers for every creature: geometry baking, load-time decimation, SDF stand-ins, noise volume, glow sprite batch.
import * as THREE from 'three';
export const TAU = Math.PI * 2;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const wrap = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- glTF -> plain float geometry in model space (handles quantised and interleaved attributes) ----------
export function bakeGLTF(gltf) {
  if (!gltf) return null; let mesh = null; gltf.scene.updateMatrixWorld(true); gltf.scene.traverse(o => { if (o.isMesh && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) mesh = o; });
  if (!mesh) return null; const g = bakeGeo(mesh.geometry, mesh.matrixWorld); return { geo: g, mat: Array.isArray(mesh.material) ? mesh.material[0] : mesh.material, mesh };
}
export function bakeGeo(src, M) {
  const g = new THREE.BufferGeometry(), n = src.attributes.position.count, v = new THREE.Vector3(), N = M && new THREE.Matrix3().getNormalMatrix(M);
  for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const a = src.attributes[k]; if (!a) continue; const o = new Float32Array(n * s); for (let i = 0; i < n; i++) { if (s === 2) { o[i * 2] = a.getX(i); o[i * 2 + 1] = a.getY(i); continue; } v.fromBufferAttribute(a, i); if (M && k === 'position') v.applyMatrix4(M); if (M && k === 'normal') v.applyMatrix3(N).normalize(); o[i * 3] = v.x; o[i * 3 + 1] = v.y; o[i * 3 + 2] = v.z; } g.setAttribute(k, new THREE.BufferAttribute(o, s)); }
  if (src.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1)); if (!g.attributes.normal) g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
export const triCount = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
// Vertex clustering. Positions are shared per cell (no cracks), uvs per cell + coarse uv bucket (keeps atlas seams).
export function decimate(g, target) {
  if (triCount(g) <= target * 1.15) return g; g.computeBoundingBox(); const s = g.boundingBox.getSize(new THREE.Vector3()), L = Math.max(s.x, s.y, s.z); let lo = L / 400, hi = L / 6, best = null;
  for (let it = 0; it < 9; it++) { const c = Math.sqrt(lo * hi), r = cluster(g, c); if (triCount(r) > target) lo = c; else { hi = c; best = r; } } return best || g;
}
function cluster(g, c) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, T = g.attributes.uv?.array, C = g.attributes.color?.array, n = P.length / 3, cells = new Map(), subs = new Map(), cid = new Uint32Array(n), sid = new Uint32Array(n), cs = [], ss = [];
  for (let i = 0; i < n; i++) {
    const k = (Math.round(P[i * 3] / c) + 1024) * 4194304 + (Math.round(P[i * 3 + 1] / c) + 1024) * 2048 + Math.round(P[i * 3 + 2] / c) + 1024; let a = cells.get(k); if (a === undefined) { a = cs.length; cells.set(k, a); cs.push([0, 0, 0, 0]); } cid[i] = a; const q = cs[a]; q[0] += P[i * 3]; q[1] += P[i * 3 + 1]; q[2] += P[i * 3 + 2]; q[3]++;
    const b = T ? Math.round(T[i * 2] * 14) * 64 + Math.round(T[i * 2 + 1] * 14) : 0, k2 = a * 8192 + b; let d = subs.get(k2); if (d === undefined) { d = ss.length; subs.set(k2, d); ss.push([a, 0, 0, 0, 0, 0, 0, 0, 0, 0]); } sid[i] = d; const u = ss[d]; u[1]++; u[2] += N[i * 3]; u[3] += N[i * 3 + 1]; u[4] += N[i * 3 + 2]; if (T) { u[5] += T[i * 2]; u[6] += T[i * 2 + 1]; } if (C) { u[7] += C[i * 3]; u[8] += C[i * 3 + 1]; u[9] += C[i * 3 + 2]; }
  }
  const I = g.index ? g.index.array : null, m = I ? I.length : n, idx = []; for (let i = 0; i < m; i += 3) { const a = I ? I[i] : i, b = I ? I[i + 1] : i + 1, d = I ? I[i + 2] : i + 2; if (cid[a] !== cid[b] && cid[b] !== cid[d] && cid[a] !== cid[d]) idx.push(sid[a], sid[b], sid[d]); }
  const o = new THREE.BufferGeometry(), M = ss.length, p = new Float32Array(M * 3), nn = new Float32Array(M * 3), t = T && new Float32Array(M * 2), cc = C && new Float32Array(M * 3);
  for (let i = 0; i < M; i++) { const u = ss[i], q = cs[u[0]], l = Math.hypot(u[2], u[3], u[4]) || 1; for (let j = 0; j < 3; j++) { p[i * 3 + j] = q[j] / q[3]; nn[i * 3 + j] = u[2 + j] / l; if (cc) cc[i * 3 + j] = u[7 + j] / u[1]; } if (t) { t[i * 2] = u[5] / u[1]; t[i * 2 + 1] = u[6] / u[1]; } }
  o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); if (t) o.setAttribute('uv', new THREE.BufferAttribute(t, 2)); if (cc) o.setAttribute('color', new THREE.BufferAttribute(cc, 3)); o.setIndex(idx); o.computeBoundingBox(); o.computeBoundingSphere(); return o;
}

// ---------- signed distance stand-ins (naive surface nets) ----------
export const cap = (x, y, z, a, b, ra, rb = ra) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], h = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h); };
export const ell = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k = Math.hypot(a, b, d); return (k - 1) * Math.min(r[0], r[1], r[2]) * (k < 1 ? 1 : Math.max(1, k * .5)); };
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
// f(x,y,z) distance; col(x,y,z,nx,ny,nz,out) writes vertex colour
export function sdfGeo(f, lo, hi, h, col) {
  const nx = Math.ceil((hi[0] - lo[0]) / h) + 1, ny = Math.ceil((hi[1] - lo[1]) / h) + 1, nz = Math.ceil((hi[2] - lo[2]) / h) + 1, V = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), p = [], idx = [];
  const at = (i, j, k) => (k * ny + j) * nx + i; for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) V[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = V[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m++; } if (!m || m === 8) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of E) { if ((c[a] < 0) === (c[b] < 0)) continue; const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    id[at(i, j, k)] = p.length / 3; p.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
  }
  const quad = (a, b, d, e, flip) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; flip ? idx.push(a, d, b, a, e, d) : idx.push(a, b, d, a, d, e); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = V[at(i, j, k)] < 0;
    if (s !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s); }
  const g = new THREE.BufferGeometry(), N = p.length / 3, nn = new Float32Array(N * 3), cc = new Float32Array(N * 3), o = [1, 1, 1], e = h * .35;
  for (let i = 0; i < N; i++) { const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l; nn.set([a, b, d], i * 3); if (col) { col(x, y, z, a, b, d, o); cc.set(o, i * 3); } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); if (col) g.setAttribute('color', new THREE.BufferAttribute(cc, 3)); g.setIndex(idx); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
// tapered tube along points (Vector3-like arrays), rgb constant colour
export function tube(pts, r0, r1, sides = 6, col = null) {
  const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = Math.max(6, pts.length * 5), fr = cv.computeFrenetFrames(n, false), P = [], N = [], C = [], I = [], v = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { cv.getPointAt(i / n, v); const r = lerp(r0, r1, i / n); for (let s = 0; s <= sides; s++) { const a = s / sides * TAU; q.copy(fr.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); N.push(q.x, q.y, q.z); P.push(v.x + q.x * r, v.y + q.y * r, v.z + q.z * r); if (col) C.push(...col); if (i < n && s < sides) { const k = i * (sides + 1) + s; I.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
export function merge(list) {
  const keys = Object.keys(list[0].attributes), g = new THREE.BufferGeometry(); let n = 0, m = 0; for (const a of list) { n += a.attributes.position.count; m += a.index.count; }
  const I = new Uint32Array(m); for (const k of keys) { const s = list[0].attributes[k].itemSize, o = new Float32Array(n * s); let c = 0; for (const a of list) { o.set(a.attributes[k].array, c * s); c += a.attributes.position.count; } g.setAttribute(k, new THREE.BufferAttribute(o, s)); }
  let c = 0, b = 0; for (const a of list) { const q = a.index.array; for (let i = 0; i < q.length; i++) I[b + i] = q[i] + c; b += q.length; c += a.attributes.position.count; } g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

// ---------- small tileable 3D value noise: rgba = four independent octaves ----------
let _noise = null;
export function noiseVolume() {
  if (_noise) return _noise; const S = 32, d = new Uint8Array(S * S * S * 4), r = rng(77);
  for (let ch = 0; ch < 4; ch++) { const acc = new Float32Array(S * S * S); let amp = 1, tot = 0;
    for (const F of [4, 8, 16]) { const L = new Float32Array(F * F * F).map(() => r()), k = S / F; tot += amp;
      for (let z = 0; z < S; z++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = x / k, Y = y / k, Z = z / k, a = X | 0, b = Y | 0, c = Z | 0; let u = X - a, v = Y - b, w = Z - c; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w); const q = (i, j, l) => L[((c + l) % F * F + (b + j) % F) * F + (a + i) % F]; acc[(z * S + y) * S + x] += amp * lerp(lerp(lerp(q(0, 0, 0), q(1, 0, 0), u), lerp(q(0, 1, 0), q(1, 1, 0), u), v), lerp(lerp(q(0, 0, 1), q(1, 0, 1), u), lerp(q(0, 1, 1), q(1, 1, 1), u), v), w); }
      amp *= .5; }
    for (let i = 0; i < acc.length; i++) d[i * 4 + ch] = clamp((acc[i] / tot - .5) * 1.7 + .5) * 255; }
  const t = _noise = new THREE.Data3DTexture(d, S, S, S); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
// fog transmittance matching vwFogApply, for additive things
export const GLSL_TRANS = /* glsl */`float vwTrans(vec3 p,vec3 cam){ vec3 r=p-cam; float d=length(r); float b=uFog.y; float dy=r.y*b; float k=abs(dy)>1e-3?(1.-exp(-dy))/dy:1.; return exp(-min(uFog.x*exp(-b*(cam.y-uFog.z))*k*d,8.)); }`;

// ---------- one instanced billboard batch for every CPU-driven glow (nim halo + sparks, orun motes, eyes, face flare) ----------
// kinds: 0 soft halo, 1 spark with hot core, 2 flat pool on the ground, 3 tall soft flare, 4 animal eye, 5 star with thin rays
export function glowBatch(G, max = 384) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const A = new Float32Array(max * 4), B = new Float32Array(max * 4), a = new THREE.InstancedBufferAttribute(A, 4), b = new THREE.InstancedBufferAttribute(B, 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', a); g.setAttribute('iB', b); g.instanceCount = max;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...G.mat.commonUniforms() },
    vertexShader: `precision highp float; attribute vec4 iA,iB; varying vec2 vQ; varying vec3 vC; varying float vK; ${G.mat.GLSL_COMMON}${GLSL_TRANS}
      void main(){ vQ=position.xy; vK=iB.w; vec3 p=iA.xyz; float s=iA.w; if(s<=0.){ gl_Position=vec4(0.,0.,-2.,1.); return; }
        vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),U=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); vec2 q=position.xy*s;
        if(vK>1.5&&vK<2.5){ R=vec3(1.,0.,0.); U=vec3(0.,0.,1.); } if(vK>2.5&&vK<3.5){ q.x*=.34; }
        float d=distance(p,cameraPosition); if(vK<.5){ float k=min(s*.45,d*2.); p+=(p-cameraPosition)/max(d,.01)*k; q*=1.+k/max(d,.01); } /* halos stand behind the body, never cut through it */ vec3 w=p+R*q.x+U*q.y; vC=iB.rgb*vwTrans(p,cameraPosition)*smoothstep(.35,1.3,d);
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: `precision highp float; varying vec2 vQ; varying vec3 vC; varying float vK; void main(){ float r=length(vQ),k=0.; if(r>1.&&vK<4.5) discard;
        if(vK<.5){ k=1.-r; k=k*k*k; } else if(vK<1.5){ k=exp(-r*r*26.)*1.6+pow(max(1.-r,0.),4.)*.25; } else if(vK<2.5){ k=1.-r*r; k=k*k*k; } else if(vK<3.5){ k=pow(max(1.-r,0.),2.6)+exp(-vQ.x*vQ.x*60.)*pow(max(1.-abs(vQ.y),0.),3.)*.6; }
        else if(vK<4.5){ vec2 e=vQ*vec2(1.,1.9); float d=length(e); k=smoothstep(.62,.4,d)*(.35+.65*smoothstep(.05,.3,abs(vQ.x)+.12*abs(vQ.y)))+.18*pow(max(0.,1.-r),2.); }
        else { float a=exp(-abs(vQ.x)*38.)*pow(max(0.,1.-abs(vQ.y)),3.)+exp(-abs(vQ.y)*38.)*pow(max(0.,1.-abs(vQ.x)),3.); k=exp(-r*r*40.)*1.5+a*.5+pow(max(0.,1.-r),4.)*.2; }
        gl_FragColor=vec4(vC*k,0.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'creature-glow'; G.scene.add(mesh); let next = 0;
  return { mesh, alloc(n) { const i = next; next += n; if (next > max) console.warn('[creatures] glow batch overflow', next); g.instanceCount = Math.min(next, max); return i; },
    set(i, x, y, z, s, r, gg, bb, k = 0) { if (i >= max) return; const o = i * 4; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = s; B[o] = r; B[o + 1] = gg; B[o + 2] = bb; B[o + 3] = k; },
    off(i, n = 1) { for (let k = 0; k < n; k++) A[(i + k) * 4 + 3] = 0; }, flush() { a.needsUpdate = b.needsUpdate = true; } };
}
// spark pool living inside a batch: spawn(x,y,z,vx,vy,vz,life,size,r,g,b)
export function sparkPool(batch, n) {
  const base = batch.alloc(n), S = new Float32Array(n * 12); let head = 0, live = 0;
  return { grav: -.25, drag: 1.4, spawn(x, y, z, vx, vy, vz, life, size, r, g, b) { const o = head * 12; head = (head + 1) % n; S[o] = x; S[o + 1] = y; S[o + 2] = z; S[o + 3] = vx; S[o + 4] = vy; S[o + 5] = vz; S[o + 6] = S[o + 7] = life; S[o + 8] = size; S[o + 9] = r; S[o + 10] = g; S[o + 11] = b; live = n; },
    update(dt, t) { if (!live) return; let any = 0; const dr = Math.exp(-this.drag * dt); for (let i = 0; i < n; i++) { const o = i * 12; if (S[o + 6] <= 0) { batch.off(base + i); continue; } any++; S[o + 6] -= dt; S[o + 3] = S[o + 3] * dr + Math.sin(t * 2.1 + i * 1.7) * .35 * dt; S[o + 4] = S[o + 4] * dr + this.grav * dt; S[o + 5] = S[o + 5] * dr + Math.cos(t * 1.7 + i * 2.3) * .35 * dt; S[o] += S[o + 3] * dt; S[o + 1] += S[o + 4] * dt; S[o + 2] += S[o + 5] * dt; const k = Math.max(0, S[o + 6] / S[o + 7]), tw = .6 + .4 * Math.sin(t * 17 + i * 4); batch.set(base + i, S[o], S[o + 1], S[o + 2], S[o + 8] * (.35 + .65 * k), S[o + 9] * k * tw, S[o + 10] * k * tw, S[o + 11] * k * tw, 1); } live = any; } };
}
// THREE closed Catmull-Rom without allocations. P: [[x,y,z],...]
export function loopAt(P, u, out) { const n = P.length; u = (u % 1 + 1) % 1 * n; const i = u | 0, f = u - i, a = P[(i + n - 1) % n], b = P[i % n], c = P[(i + 1) % n], d = P[(i + 2) % n]; for (let q = 0; q < 3; q++) out.setComponent(q, .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f)); return out; }
export function openAt(P, t, out) { const n = P.length - 1, u = clamp(t) * n, i = Math.min(n - 1, u | 0), f = u - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; for (let q = 0; q < 3; q++) out.setComponent(q, .5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f * f * f)); return out; }
