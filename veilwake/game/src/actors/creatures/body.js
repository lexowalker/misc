// Turns a static sculpt into something that can bend: distances along the skin, a spine through the tail, and a chain that trails behind the body.
import * as THREE from 'three';
import { clamp } from './util.js';

// Distance along the surface from the seed vertices (Dijkstra over welded edges). Tells an antler from a tail even where they are close in space.
export function geodesic(g, isSeed) {
  const P = g.attributes.position.array, I = g.index.array, n = P.length / 3, ids = new Map(), w = new Int32Array(n); let m = 0;
  for (let i = 0; i < n; i++) { const k = Math.round(P[i * 3] * 5000) + '_' + Math.round(P[i * 3 + 1] * 5000) + '_' + Math.round(P[i * 3 + 2] * 5000); let a = ids.get(k); if (a === undefined) ids.set(k, a = m++); w[i] = a; }
  const rep = new Int32Array(m); for (let i = 0; i < n; i++) rep[w[i]] = i; const adj = Array.from({ length: m }, () => []);
  for (let i = 0; i < I.length; i += 3) for (let e = 0; e < 3; e++) { const a = w[I[i + e]], b = w[I[i + (e + 1) % 3]]; if (a === b) continue; const p = rep[a] * 3, q = rep[b] * 3, l = Math.hypot(P[p] - P[q], P[p + 1] - P[q + 1], P[p + 2] - P[q + 2]); adj[a].push(b, l); adj[b].push(a, l); }
  const D = new Float64Array(m).fill(1e9), H = []; const less = (a, b) => H[a][0] < H[b][0], sw = (a, b) => { const t = H[a]; H[a] = H[b]; H[b] = t; };
  const push = e => { H.push(e); let i = H.length - 1; while (i && less(i, (i - 1) >> 1)) { sw(i, (i - 1) >> 1); i = (i - 1) >> 1; } }, pop = () => { const r = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= H.length) break; if (c + 1 < H.length && less(c + 1, c)) c++; if (!less(c, i)) break; sw(c, i); i = c; } } return r; };
  for (let i = 0; i < n; i++) if (isSeed(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) && D[w[i]]) { D[w[i]] = 0; push([0, w[i]]); }
  while (H.length) { const [d, a] = pop(); if (d > D[a]) continue; const L = adj[a]; for (let k = 0; k < L.length; k += 2) { const e = d + L[k + 1]; if (e < D[L[k]]) { D[L[k]] = e; push([e, L[k]]); } } }
  const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = D[w[i]] > 1e8 ? 0 : D[w[i]]; return o;
}

// Fits a centre line to the vertices picked by `use(i)`, ordered by `key[i]` from k0 to k1, and expresses each of them in the frame of that line.
// aSp = (0..1 along the line, side offset, up offset, forward offset), aSn = normal in the same frame. s < 0 marks vertices that stay with the body.
export function bindSpine(g, key, use, k0, k1, bins = 14) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3, C = Array.from({ length: bins + 1 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < n; i++) if (use(i)) { const u = clamp((key[i] - k0) / (k1 - k0)) * bins, b = Math.round(u), c = C[b], w = 1 - Math.abs(u - b); c[0] += P[i * 3] * w; c[1] += P[i * 3 + 1] * w; c[2] += P[i * 3 + 2] * w; c[3] += w; }
  const raw = C.filter(c => c[3] > 0).map(c => new THREE.Vector3(c[0] / c[3], c[1] / c[3], c[2] / c[3])); const pts = raw.map((p, i) => i && i < raw.length - 1 ? p.clone().multiplyScalar(2).add(raw[i - 1]).add(raw[i + 1]).multiplyScalar(.25) : p.clone());
  const cv = new THREE.CatmullRomCurve3(pts), S = 160, Q = cv.getSpacedPoints(S), len = cv.getLength(), T = [], U = [], R = []; for (let i = 0; i <= S; i++) T.push(new THREE.Vector3().subVectors(Q[Math.min(S, i + 1)], Q[Math.max(0, i - 1)]).normalize());
  const u = new THREE.Vector3(0, 1, 0); for (let i = 0; i <= S; i++) { u.addScaledVector(T[i], -u.dot(T[i])).normalize(); U.push(u.clone()); R.push(new THREE.Vector3().crossVectors(u, T[i]).negate()); } // carried along, so the back fin never twists off
  const A = new Float32Array(n * 4).fill(-1), B = new Float32Array(n * 3), v = new THREE.Vector3(), nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) { if (!use(i)) continue; v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nn.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); const c = clamp((key[i] - k0) / (k1 - k0)) * S; let bi = 0, bd = 1e9; for (let j = Math.max(0, c - S * .2 | 0); j <= Math.min(S, c + S * .2); j++) { const d = v.distanceToSquared(Q[j]); if (d < bd) { bd = d; bi = j; } }
    v.sub(Q[bi]); A[i * 4] = bi / S; A[i * 4 + 1] = v.dot(R[bi]); A[i * 4 + 2] = v.dot(U[bi]); A[i * 4 + 3] = v.dot(T[bi]); B[i * 3] = nn.dot(R[bi]); B[i * 3 + 1] = nn.dot(U[bi]); B[i * 3 + 2] = nn.dot(T[bi]); }
  g.setAttribute('aSp', new THREE.BufferAttribute(A, 4)); g.setAttribute('aSn', new THREE.BufferAttribute(B, 3)); return { len, start: Q[0].clone(), dir: T[0].clone(), end: Q[S].clone() };
}

// A light tail: every link eases toward where the link before it points and is then pulled back to its length, so motion runs down it like a wave.
// Works in world space, hands the shader positions in the space of `frame`.
export function tailChain(n, len, start, dir) {
  const X = Array.from({ length: n }, () => new THREE.Vector3()), loc = Array.from({ length: n }, () => new THREE.Vector3()), a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(); let init = false;
  return { nodes: loc, world: X, reset() { init = false; },
    // rest(i, out): wished direction of link i in the space of the frame
    update(dt, frame, scale, rest, ease) { const m = frame.matrixWorld, L = len / (n - 1) * scale; a.copy(start).applyMatrix4(m); const jump = !init || a.distanceToSquared(X[0]) > 9; init = true; X[0].copy(a); q.setFromRotationMatrix(M.extractRotation(m));
      for (let i = 1; i < n; i++) { rest(i - 1, d).normalize().applyQuaternion(q); b.copy(X[i - 1]).addScaledVector(d, L); if (jump) { X[i].copy(b); continue; } X[i].lerp(b, 1 - Math.exp(-ease(i) * dt)); s.subVectors(X[i], X[i - 1]); const l = s.length() || 1; if (i > 1) { up.subVectors(X[i - 1], X[i - 2]).normalize(); const c = s.dot(up) / l; if (c < .5) s.addScaledVector(up, (.5 - c) * l * 1.3); } s.normalize(); X[i].copy(X[i - 1]).addScaledVector(s, L); }
      M.copy(m).invert(); for (let i = 0; i < n; i++) loc[i].copy(X[i]).applyMatrix4(M); } };
}
// vertex shader side. n nodes in uSp[n]; call vwSpine(position, normal)
export const GLSL_SPINE = n => /* glsl */`attribute vec4 aSp; attribute vec3 aSn; uniform highp vec3 uSp[${n}];
  void spineAt(float s,out vec3 p,out vec3 t){ float u=clamp(s,0.,1.)*${(n - 1).toFixed(1)}; int i=int(min(floor(u),${(n - 2).toFixed(1)})); float f=u-float(i); vec3 b=uSp[i],c=uSp[i+1],a=i>0?uSp[i-1]:2.*b-c,d=i<${n - 2}?uSp[i+2]:2.*c-b; vec3 k1=c-a,k2=2.*a-5.*b+4.*c-d,k3=3.*b-a-3.*c+d; p=.5*(2.*b+f*(k1+f*(k2+f*k3))); t=normalize(k1+f*(2.*k2+3.*f*k3)); }
  void vwSpine(inout vec3 p,inout vec3 nr){ if(aSp.x<0.) return; vec3 c,t; spineAt(aSp.x,c,t); vec3 u=normalize(vec3(0.,1.,0.)-t*t.y+vec3(0.,0.,1e-4)),r=-cross(u,t); float w=smoothstep(.0,.14,aSp.x); p=mix(p,c+r*aSp.y+u*aSp.z+t*aSp.w,w); nr=normalize(mix(nr,r*aSn.x+u*aSn.y+t*aSn.z,w)); }`;

// Rounds off a skinned mesh where `inside(vertexIndex)` holds: every triangle becomes four, `levels` times, and the new vertices are lifted on to the
// curved surface the normals describe (Phong tessellation). Border edges stay straight, so nothing cracks. Returns a new geometry, same attributes.
export function refineSkin(g, inside, levels = 2, K = .75) {
  const names = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'].filter(n => g.attributes[n]), SZ = { position: 3, normal: 3, uv: 2, skinIndex: 4, skinWeight: 4 }, A = {}, get = ['getX', 'getY', 'getZ', 'getW'];
  const n0 = g.attributes.position.count; for (const n of names) { const a = g.attributes[n], o = A[n] = new Array(n0 * SZ[n]); for (let i = 0; i < n0; i++) for (let c = 0; c < SZ[n]; c++) o[i * SZ[n] + c] = a[get[c]](i); }
  const P = A.position, N = A.normal, key = i => `${Math.round(P[i * 3] * 2e5)},${Math.round(P[i * 3 + 1] * 2e5)},${Math.round(P[i * 3 + 2] * 2e5)}`; const inn = []; for (let i = 0; i < n0; i++) inn[i] = inside(i);
  let far = [], near = []; const I = g.index.array; for (let t = 0; t < I.length; t += 3) (inn[I[t]] && inn[I[t + 1]] && inn[I[t + 2]] ? near : far).push(I[t], I[t + 1], I[t + 2]);
  for (let L = 0; L < levels; L++) {
    const cnt = new Map(), ks = new Map(), kk = i => { let k = ks.get(i); if (!k) ks.set(i, k = key(i)); return k; }, ek = (a, b) => { a = kk(a); b = kk(b); return a < b ? a + '|' + b : b + '|' + a; };
    for (let t = 0; t < near.length; t += 3) for (let e = 0; e < 3; e++) { const k = ek(near[t + e], near[t + (e + 1) % 3]); cnt.set(k, (cnt.get(k) || 0) + 1); }
    const mids = new Map(), mid = (a, b) => { const k = a < b ? a * 4e6 + b : b * 4e6 + a; let m = mids.get(k); if (m !== undefined) return m; m = P.length / 3; mids.set(k, m); const open = cnt.get(ek(a, b)) !== 2; let dx = P[b * 3] - P[a * 3], dy = P[b * 3 + 1] - P[a * 3 + 1], dz = P[b * 3 + 2] - P[a * 3 + 2];
      const da = dx * N[a * 3] + dy * N[a * 3 + 1] + dz * N[a * 3 + 2], db = -(dx * N[b * 3] + dy * N[b * 3 + 1] + dz * N[b * 3 + 2]), k2 = open ? 0 : K * .25; for (let c = 0; c < 3; c++) P.push((P[a * 3 + c] + P[b * 3 + c]) / 2 - k2 * (da * N[a * 3 + c] + db * N[b * 3 + c]));
      const nx = N[a * 3] + N[b * 3], ny = N[a * 3 + 1] + N[b * 3 + 1], nz = N[a * 3 + 2] + N[b * 3 + 2], l = Math.hypot(nx, ny, nz) || 1; N.push(nx / l, ny / l, nz / l); if (A.uv) A.uv.push((A.uv[a * 2] + A.uv[b * 2]) / 2, (A.uv[a * 2 + 1] + A.uv[b * 2 + 1]) / 2);
      const w = new Map(); for (const q of [a, b]) for (let c = 0; c < 4; c++) { const v = A.skinWeight[q * 4 + c]; if (v > 0) w.set(A.skinIndex[q * 4 + c], (w.get(A.skinIndex[q * 4 + c]) || 0) + v); } const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), s = top.reduce((x, y) => x + y[1], 0) || 1; for (let c = 0; c < 4; c++) { A.skinIndex.push(top[c] ? top[c][0] : 0); A.skinWeight.push(top[c] ? top[c][1] / s : 0); } return m; };
    const out = []; for (let t = 0; t < near.length; t += 3) { const a = near[t], b = near[t + 1], c = near[t + 2], x = mid(a, b), y = mid(b, c), z = mid(c, a); out.push(a, x, z, x, b, y, z, y, c, x, y, z); } near = out;
  }
  const o = new THREE.BufferGeometry(); for (const n of names) { const arr = n === 'skinIndex' ? new Uint16Array(A[n]) : new Float32Array(A[n]); o.setAttribute(n, new THREE.BufferAttribute(arr, SZ[n])); }
  const idx = far.concat(near); o.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); o.computeBoundingSphere(); o.computeBoundingBox(); return o;
}
