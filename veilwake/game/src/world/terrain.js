// Heightfield terrain. height() is the physics truth: visual mesh must match it on the playable area.
import * as THREE from 'three';
import { fbm, noise2, smooth, lerp, clamp } from '../core/noise.js';
import { PATH, WATER_Y, STONES, NIM_SPOT, pathDist } from './layout.js';
const ISLETS = [[-58, -240, 13, 1.6], [-22, -226, 7, 0.4], [0, -224, 16, 1.4], [28, -262, 9, 1.0], [0, -340, 13, 1.2], [8, -318, 6, 0.3], [-40, -285, 9, 1.4], [70, -230, 12, 2.2], [-75, -300, 14, 3], [44, -330, 10, 1.6]];
export function rawHeight(x, z) {
  const pd = pathDist(x, z);
  // rolling base of the wood
  let gloam = fbm(x * 0.022, z * 0.022, 4) * 7 + fbm(x * 0.11, z * 0.11, 3) * 0.9 + smooth(26, 62, Math.abs(x)) * (16 + 12 * fbm(x * 0.03 + 5, z * 0.03, 3)) + smooth(14, 42, z) * 14;
  gloam = lerp(-0.4 + fbm(x * 0.06, z * 0.06, 2) * 1.2, gloam, smooth(3.5, 15, pd));
  const nd = Math.hypot(x - NIM_SPOT.x, z - NIM_SPOT.z); gloam = lerp(-0.6, gloam, smooth(6, 12, nd));
  // rock pass: narrow slot between walls
  const pass = lerp(-0.8, 26 + fbm(x * 0.05, z * 0.05, 4) * 14, smooth(3.2, 9.5, pd + noise2(x * 0.25, z * 0.25) * 0.9));
  // fen bowl
  const dx = x, dz = (z + 272) / 1.02, r = Math.hypot(dx, dz);
  let fen = WATER_Y - 1.0 + fbm(x * 0.05, z * 0.05, 3) * 1.4;
  for (const [ix, iz, ir, iy] of ISLETS) { const d = Math.hypot(x - ix, z - iz) + noise2(x * 0.18, z * 0.18) * 1.6; fen = Math.max(fen, lerp(WATER_Y - 1.2, WATER_Y + iy + 0.25 * noise2(x * 0.3, z * 0.3), smooth(ir, ir * 0.55, d))); }
  fen = lerp(lerp(WATER_Y + 1.0, WATER_Y + 0.5, smooth(-190, -222, z)) + 0.2 * noise2(x * 0.25, z * 0.25), fen, smooth(2.6, 7.5, pd));
  fen += smooth(88, 122, r + fbm(x * 0.04, z * 0.04, 3) * 14) * (34 + 16 * fbm(x * 0.03, z * 0.03, 3)) * smooth(-400, -340, z + Math.abs(x) * 0.25);
  let h = lerp(gloam, pass, smooth(-126, -142, z));
  h = lerp(h, fen, smooth(-160, -184, z));
  // the fen breaks off into the void
  const edge = -362 + fbm(x * 0.05, 3.3, 3) * 14; h = lerp(h, -90, smooth(edge, edge - 16, z));
  return h;
}
export async function init(G) {
  // cache on a grid for speed; bilinear sampling. x -150..150, z 60..-400
  const X0 = -150, Z0 = -400, S = 0.75, NX = 401, NZ = 615, H = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = rawHeight(X0 + i * S, Z0 + j * S);
  const height = (x, z) => { let u = (x - X0) / S, v = (z - Z0) / S; if (v < 0) return -90; u = clamp(u, 0, NX - 1.001); v = clamp(v, 0, NZ - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + NX] * (1 - a) + H[k + NX + 1] * a) * b; };
  const normal = (x, z, out) => { const e = 0.6; return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); };
  G.terrain = { height, normal, WATER_Y, grid: { X0, Z0, S, NX, NZ, H } };
  // --- placeholder visual (the terrain owner replaces this) ---
  const g = new THREE.PlaneGeometry(300, 460, 200, 306); g.rotateX(-Math.PI / 2); g.translate(0, 0, -170);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  const m = G.mat.lit(new THREE.MeshStandardMaterial({ color: 0x2a3230, roughness: 0.85 }), {});
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = true; G.scene.add(mesh); G.terrain.mesh = mesh;
  return {};
}
