// Bakes thousands of small coloured lights into one 3D texture at load. sources: {x,y,z, r,g,b (linear intensity), rad (reach m)}
import * as THREE from 'three';
import { U } from '../core/uniforms.js';
export async function init(G) {
  const C = 3, min = new THREE.Vector3(-120, -15, -570), N = [80, 32, 206], size = new THREE.Vector3(N[0] * C, N[1] * C, N[2] * C);
  const acc = new Float32Array(N[0] * N[1] * N[2] * 7), src = [];
  const half = THREE.DataUtils.toHalfFloat;
  const mk = () => { const t = new THREE.Data3DTexture(new Uint16Array(N[0] * N[1] * N[2] * 4), N[0], N[1], N[2]); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; return t; };
  const A = mk(), B = mk();
  function addSource(s) { src.push(s); }
  function splat(s) {
    const R = s.rad, i0 = Math.max(0, Math.floor((s.x - R - min.x) / C)), i1 = Math.min(N[0] - 1, Math.ceil((s.x + R - min.x) / C)), j0 = Math.max(0, Math.floor((s.y - R - min.y) / C)), j1 = Math.min(N[1] - 1, Math.ceil((s.y + R - min.y) / C)), k0 = Math.max(0, Math.floor((s.z - R - min.z) / C)), k1 = Math.min(N[2] - 1, Math.ceil((s.z + R - min.z) / C)), lum = (s.r + s.g + s.b) / 3;
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = s.x - (min.x + (i + .5) * C), dy = s.y - (min.y + (j + .5) * C), dz = s.z - (min.z + (k + .5) * C), d2 = dx * dx + dy * dy + dz * dz; if (d2 > R * R) continue;
      const d = Math.sqrt(d2), w = (1 - d2 / (R * R)) ** 2 / (1 + d2 * 0.09), o = (k * N[1] * N[0] + j * N[0] + i) * 7, il = w * lum / (d + 0.6);
      acc[o] += s.r * w; acc[o + 1] += s.g * w; acc[o + 2] += s.b * w; acc[o + 3] += dx * il; acc[o + 4] += dy * il; acc[o + 5] += dz * il; acc[o + 6] += w * lum;
    }
  }
  function bake() {
    acc.fill(0); for (const s of src) splat(s);
    const a = A.image.data, b = B.image.data, n = N[0] * N[1] * N[2];
    for (let q = 0; q < n; q++) { const o = q * 7, l = acc[o + 6] || 1; a[q * 4] = half(Math.min(acc[o], 60)); a[q * 4 + 1] = half(Math.min(acc[o + 1], 60)); a[q * 4 + 2] = half(Math.min(acc[o + 2], 60)); a[q * 4 + 3] = half(1); b[q * 4] = half(acc[o + 3] / l); b[q * 4 + 1] = half(acc[o + 4] / l); b[q * 4 + 2] = half(acc[o + 5] / l); b[q * 4 + 3] = half(1); }
    A.needsUpdate = B.needsUpdate = true; U.uVolOn.value = 1;
  }
  A.needsUpdate = B.needsUpdate = true;
  U.uVol.value = A; U.uVolDir.value = B; U.uVolMin.value.copy(min); U.uVolSize.value.copy(size);
  // CPU read for anything that needs it (audio, creatures): approximate rgb at a point
  function sample(x, y, z, out) { const i = Math.round((x - min.x) / C - .5), j = Math.round((y - min.y) / C - .5), k = Math.round((z - min.z) / C - .5); if (i < 0 || j < 0 || k < 0 || i >= N[0] || j >= N[1] || k >= N[2]) return out.setRGB(0, 0, 0); const o = (k * N[1] * N[0] + j * N[0] + i) * 7; return out.setRGB(acc[o], acc[o + 1], acc[o + 2]); }
  G.lightvol = { addSource, bake, sample, sources: src };
  return {};
}
