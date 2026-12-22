// Bakes thousands of small coloured lights into one pair of 3D textures at load: uVol (rgb irradiance, a = share of it that belongs to 'wake' lights) and uVolDir (mean direction to the light).
// addSource({x,y,z, r,g,b (linear intensity), rad (reach m), soft (core radius m, default 3.3: big area lights use more), down (0..1 dims what is above the lamp), wake (0..1 share that sleeps until the songstones wake it, default: everything in the fen)})
// Quality: sources are pre-filtered to the cell size and the result gets one separable blur, so 3 m cells never show. Lamps with a long reach are shadowed by the terrain.
import * as THREE from 'three';
import { U } from '../core/uniforms.js';
export async function init(G) {
  const C = 3, min = new THREE.Vector3(-120, -15, -570), NX = 80, NY = 32, NZ = 206, NXY = NX * NY, CH = 8, size = new THREE.Vector3(NX * C, NY * C, NZ * C);
  let acc = null; const src = [], rows = new Uint8Array(NY * NZ), ground = new Float32Array(NX * NZ).fill(-1e3), f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
  const half = v => { f32[0] = v; const x = u32[0], e = x & 0x7fffffff; return e < 0x38800000 ? 0 : ((x >>> 16) & 0x8000) | ((e - 0x38000000) >>> 13); }; // |v| < 65504, tiny values flush to 0
  const mk = () => { const t = new THREE.Data3DTexture(new Uint16Array(NXY * NZ * 4), NX, NY, NZ); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; return t; };
  const A = mk(), B = mk(), cl = (v, n) => v < 0 ? 0 : v > n ? n : v;
  const gAt = (x, z) => ground[cl(Math.floor((z - min.z) / C), NZ - 1) * NX + cl(Math.floor((x - min.x) / C), NX - 1)];
  function splat(s) {
    const R = s.rad, R2 = R * R, soft = s.soft || 3.3, is2 = 1 / (soft * soft), down = s.down || 0, wk = s.wake ?? (s.z < -170 && s.z > -374 && s.y < 48 ? 0.85 : 0), shade = R >= 9;
    const i0 = cl(Math.floor((s.x - R - min.x) / C), NX), i1 = cl(Math.ceil((s.x + R - min.x) / C), NX - 1), j0 = cl(Math.floor((s.y - R - min.y) / C), NY), j1 = cl(Math.ceil((s.y + R - min.y) / C), NY - 1), k0 = cl(Math.floor((s.z - R - min.z) / C), NZ), k1 = cl(Math.ceil((s.z + R - min.z) / C), NZ - 1), lum = (s.r + s.g + s.b) / 3;
    for (let k = k0; k <= k1; k++) { const cz = min.z + (k + .5) * C, dz = s.z - cz; for (let j = j0; j <= j1; j++) { const cy = min.y + (j + .5) * C, dy = s.y - cy, yz = dy * dy + dz * dz; if (yz > R2) continue; let row = (k * NY + j), o = (row * NX + i0) * CH, any = 0;
      const up = dy < 0 ? 1 - down * Math.min(1, -dy / soft) : 1;
      for (let i = i0; i <= i1; i++, o += CH) {
        const dx = s.x - (min.x + (i + .5) * C), d2 = dx * dx + yz; if (d2 > R2) continue; if (ground[k * NX + i] - cy > 5) continue; // deep inside a hill: never sampled
        const q = 1 - d2 / R2; let w = q * q * up / (1 + (d2 + 2.2) * is2);
        if (shade && d2 > 40) { if (gAt(s.x - dx * .35, s.z - dz * .35) > s.y - dy * .35 + 1) w *= .25; if (gAt(s.x - dx * .7, s.z - dz * .7) > s.y - dy * .7 + 1.5) w *= .25; }
        if (w < 1e-4) continue; const il = w * lum / (Math.sqrt(d2) + 1.2); any = 1;
        acc[o] += s.r * w; acc[o + 1] += s.g * w; acc[o + 2] += s.b * w; acc[o + 3] += dx * il; acc[o + 4] += dy * il; acc[o + 5] += dz * il; acc[o + 6] += w * lum; acc[o + 7] += w * lum * wk;
      } if (any) rows[row] = 1; } }
  }
  function blur() { // [1 2 1]/4 along x, y, z. Works on whole rows in memory order and skips the dark ones
    const RW = NX * CH, prev = new Float32Array(RW), cur = new Float32Array(RW), slice = new Float32Array(NXY * CH);
    for (let r = 0; r < rows.length; r++) if (rows[r]) { const o = r * RW; cur.set(acc.subarray(o, o + RW)); for (let i = 0; i < RW; i++) acc[o + i] = cur[i] * .5 + cur[i < CH ? i : i - CH] * .25 + cur[i >= RW - CH ? i : i + CH] * .25; }
    const L1 = rows.slice(), L2 = rows.slice(); for (let r = 0; r < rows.length; r++) if (rows[r]) { const j = r % NY; if (j) L1[r - 1] = 1; if (j < NY - 1) L1[r + 1] = 1; } // lit set after the y pass
    for (let k = 0; k < NZ; k++) { prev.set(acc.subarray(k * NY * RW, k * NY * RW + RW)); for (let j = 0; j < NY; j++) { const r = k * NY + j, o = r * RW; cur.set(acc.subarray(o, o + RW)); if (L1[r]) { const n = j < NY - 1 ? o + RW : -1; for (let i = 0; i < RW; i++) acc[o + i] = cur[i] * .5 + prev[i] * .25 + (n < 0 ? cur[i] : acc[n + i]) * .25; } prev.set(cur); } }
    L2.set(L1); for (let r = 0; r < rows.length; r++) if (L1[r]) { if (r >= NY) L2[r - NY] = 1; if (r + NY < rows.length) L2[r + NY] = 1; }
    slice.set(acc.subarray(0, NXY * CH)); for (let k = 0; k < NZ; k++) for (let j = 0; j < NY; j++) { const r = k * NY + j, o = r * RW, q = j * RW; if (!L2[r]) { slice.fill(0, q, q + RW); continue; } const n = k < NZ - 1 ? o + NXY * CH : o; for (let i = 0; i < RW; i++) { const c = acc[o + i]; acc[o + i] = c * .5 + slice[q + i] * .25 + acc[n + i] * .25; slice[q + i] = c; } }
  }
  function bake() {
    const t0 = performance.now(); acc = new Float32Array(NXY * NZ * CH); rows.fill(0);
    if (G.terrain?.height) for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) ground[k * NX + i] = G.terrain.height(min.x + (i + .5) * C, min.z + (k + .5) * C);
    for (const s of src) splat(s); const t1 = performance.now(); blur(); const t2 = performance.now(), a = A.image.data, b = B.image.data, n = NXY * NZ;
    for (let q = 0; q < n; q++) { const o = q * CH, l = acc[o + 6], p = q * 4; if (l < 1e-5) { a[p] = a[p + 1] = a[p + 2] = a[p + 3] = b[p] = b[p + 1] = b[p + 2] = b[p + 3] = 0; continue; } const il = 1 / l; a[p] = half(Math.min(acc[o], 60)); a[p + 1] = half(Math.min(acc[o + 1], 60)); a[p + 2] = half(Math.min(acc[o + 2], 60)); a[p + 3] = half(acc[o + 7] * il); b[p] = half(acc[o + 3] * il); b[p + 1] = half(acc[o + 4] * il); b[p + 2] = half(acc[o + 5] * il); b[p + 3] = 0x3c00; }
    A.needsUpdate = B.needsUpdate = true; U.uVolOn.value = 1; L.ms = Math.round(performance.now() - t0); if (G.params?.dev || G.params?.manual) console.log('[lightvol]', src.length, 'sources', L.ms + 'ms', 'splat', Math.round(t1 - t0), 'blur', Math.round(t2 - t1));
  }
  A.needsUpdate = B.needsUpdate = true;
  U.uVol.value = A; U.uVolDir.value = B; U.uVolMin.value.copy(min); U.uVolSize.value.copy(size);
  // CPU read (audio, creatures): trilinear rgb at a point, matches what the shaders see
  function sample(x, y, z, out) {
    out.setRGB(0, 0, 0); if (!acc) return out; const u = (x - min.x) / C - .5, v = (y - min.y) / C - .5, w = (z - min.z) / C - .5, i = Math.floor(u), j = Math.floor(v), k = Math.floor(w); if (i < 0 || j < 0 || k < 0 || i >= NX - 1 || j >= NY - 1 || k >= NZ - 1) return out; const a = u - i, b = v - j, c = w - k;
    for (let q = 0; q < 8; q++) { const g = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? c : 1 - c), o = ((k + (q >> 2)) * NXY + (j + ((q >> 1) & 1)) * NX + i + (q & 1)) * CH; out.r += acc[o] * g; out.g += acc[o + 1] * g; out.b += acc[o + 2] * g; } return out;
  }
  const L = G.lightvol = { addSource: s => { src.push(s); }, bake, sample, sources: src, ms: 0 };
  return {};
}
