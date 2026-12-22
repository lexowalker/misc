// Where everything grows. Directed first (framing trees, reveal pair, groves), then seeded scatter that respects sight lines and gameplay spots.
import * as THREE from 'three';
import { rng, noise2, fbm, smooth, lerp, clamp } from '../../core/noise.js';
import { Geo, tube, mix3, mul3 } from './geo.js';
import { PATH, LANTERNS, LOGS, NIM_SPOT, STONES, BOUNCERS, SHELVES, MESAS, LIFT, ISLES, SANCTUM, SPAWN, WATER_Y, CHECKPOINTS, pathDist } from '../layout.js';

const TAU = Math.PI * 2, rot = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
export const HUE = { teal: [.07, 1.0, .80], cyan: [.08, .62, 1.25], violet: [.50, .26, 1.35], magenta: [1.15, .20, .85], gold: [1.25, .68, .18], green: [.22, 1.05, .42], ice: [.55, .85, 1.1], rose: [1.2, .45, .5], white: [1.1, .98, .78] };
const hue = (n, k = 1, w = 0) => [HUE[n][0] * k, HUE[n][1] * k, HUE[n][2] * k, w];
export const pathX = z => { for (let i = 0; i < PATH.length - 1; i++) { const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1]; if (z <= az && z >= bz) return lerp(ax, bx, (z - az) / (bz - az)); } return z > 0 ? PATH[0][0] : PATH[PATH.length - 1][0]; };

export function plantWorld(G, F, kit) {
  const H = G.terrain?.height || (() => 0), dens = G.quality.density, nrm = new THREE.Vector3(), slope = (x, z) => G.terrain?.normal ? G.terrain.normal(x, z, nrm).y : 1;
  const phys = c => G.phys?.add(c), giants = [], lamps = new Map(), big = [], roots = [];
  // ---- lights. Small ones merge into 3.5 m cells before they reach the baker
  const glow = (x, y, z, t, k, rad = 6) => { const q = 3.5, id = Math.floor(x / q) + 1000 * (Math.floor(y / q) + 100 + 1000 * (Math.floor(z / q) + 500)), w = k; let o = lamps.get(id); if (!o) lamps.set(id, o = { x: 0, y: 0, z: 0, r: 0, g: 0, b: 0, w: 0, rad: 0 }); o.x += x * w; o.y += y * w; o.z += z * w; o.r += t[0] * k; o.g += t[1] * k; o.b += t[2] * k; o.w += w; o.rad = Math.max(o.rad, rad); };
  const lamp = (x, y, z, t, k, rad, soft, down = 0, wake = 0) => big.push({ x, y, z, r: t[0] * k, g: t[1] * k, b: t[2] * k, rad, soft, down, wake });
  // ---- keep-out circles [x,z,r]
  const KEEP = [[SPAWN.x, SPAWN.z, 3.2], [NIM_SPOT.x, NIM_SPOT.z, 7.5], [LIFT.x, LIFT.z, 11], ...LANTERNS.map(l => [l[0], l[1], 1.7]), ...STONES.map(s => [s.x, s.z, 11]), ...BOUNCERS.map(b => [b.x, b.z, b.r + 2.2]), ...SHELVES.map(s => [s.x, s.z, s.r + 1.5]), ...MESAS.map(s => [s.x, s.z, s.r + 2]), ...CHECKPOINTS.map(c => [c.x, c.z, 2.2])];
  for (const l of LOGS) { const n = Math.ceil(l.len / 2); for (let i = 0; i <= n; i++) { const t = (i / n - .5) * l.len; KEEP.push([l.x + Math.cos(l.yaw) * t, l.z - Math.sin(l.yaw) * t, l.r + 1]); } }
  const kept = (x, z, r) => { for (const k of KEEP) if ((x - k[0]) ** 2 + (z - k[1]) ** 2 < (k[2] + r) ** 2) return true; return false; };
  // fen travel lanes: ground hops and the glide line at cap height
  const LANES = [[[0, -222], [-22, -226], [-36, -232], [-58, -240]], [[0, -224], [28, -262], [40, -270], [58, -266], [62, -276]], [[62, -276], [34, -290], [12, -302], [-12, -314], [-40, -334]], [[-40, -334], [0, -352]], [[0, -224], [8, -318], [0, -340], [0, -352]]];
  const laneD = (x, z, lanes = LANES) => { let b = 1e9; for (const L of lanes) for (let i = 0; i < L.length - 1; i++) { const [ax, az] = L[i], [bx, bz] = L[i + 1], dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)); b = Math.min(b, Math.hypot(x - ax - dx * k, z - az - dz * k)); } return b; };
  // sight cone from the reveal to the gate
  const inAxis = (x, z, R) => z < -174 && Math.abs(x) - R < (-174 - z) * .095 + 2.5;

  // ================= merged root meshes, one per ~30 m of Z =================
  const chunk = z => { const k = Math.floor(-(z - 30) / 30); return roots[k] ||= new Geo(); };
  const bcol = (seed, moss = .8, k = 1) => (t, ny, w, len) => { const m = clamp((ny - .15) * 1.3 + .45 * noise2(len * .9 + seed, seed * 3.1)) * moss, b = mul3([.105, .080, .062], k * (.62 + .45 * (w * .5 + .5))); return mix3(b, [.030, .066, .024], m); };
  const relaxed = (P, n = 2) => { for (let k = 0; k < n; k++) { let a = P[0]; for (let i = 1; i < P.length - 1; i++) { const p = P[i], b = P[i + 1], q = [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4, (a[2] + 2 * p[2] + b[2]) / 4]; a = p; P[i] = q; } } return P; };
  const rootTube = (P, R, sides, seed, o = {}) => tube(chunk(P[P.length >> 1][2]), P, R, sides, { ridge: .15, ridgeN: 3, twist: 1.1, seed, uk: 2, vk: .55, col: bcol(seed, o.moss ?? .8, o.k ?? 1) });
  function groundRoots(x, z, s, r, n) { // crawl over the terrain from a trunk
    for (let i = 0; i < n; i++) {
      let a = (i + r() * .7) / n * TAU; const L = (2.6 + 3.8 * r()) * s * .62, P = [], R = [], N = 9, r0 = (.24 + .13 * r()) * s * .62; let px = x + Math.cos(a) * kit.tree.stem * s * .55, pz = z + Math.sin(a) * kit.tree.stem * s * .55;
      for (let j = 0; j <= N; j++) { const t = j / N, pd = pathDist(px, pz), sq = lerp(.55, 1, smooth(1, 3, pd)), rr = r0 * (1 - .86 * t) * sq; P.push([px, H(px, pz) + rr * lerp(.15, .55, smooth(.8, 3, pd)) + (j ? 0 : .55 * s) + (j === 1 ? .16 * s : 0), pz]); R.push(rr); a += (r() - .5) * .9; px += Math.cos(a) * L / N; pz += Math.sin(a) * L / N; }
      P[N][1] -= .1; rootTube(P, R, 6, i + x);
    }
  }

  { // the knot of roots Nim hides behind (actors/creatures/nim.js reads the same spot): wound from the same bark as every other root
    const q = rng(5), X = NIM_SPOT.x - .5, Z = NIM_SPOT.z - 1.4, arc = (x0, z0, x1, z1, h, r0, tw, sides) => { const P = [], R = [], N = 22; for (let i = 0; i <= N; i++) { const t = i / N, x = lerp(x0, x1, t) + Math.sin(t * 5 + tw) * .18 + .05 * Math.sin(t * 17 + tw), z = lerp(z0, z1, t) + Math.cos(t * 4 + tw) * .16; P.push([x, H(x, z) - .25 + Math.sin(t * Math.PI) ** .8 * h + .035 * Math.sin(t * 13 + tw), z]); R.push(r0 * (1 - .45 * t) * (1 + .10 * Math.sin(t * 11 + tw * 2) + .06 * Math.sin(t * 23 + tw))); } rootTube(P, R, sides, tw + 41, { moss: .95 }); return [P, R]; };
    const main = [arc(X - 2.1, Z - .3, X + 1.7, Z + .25, 1.15, .3, 0, 11), arc(X - 1.2, Z - .9, X + 2.3, Z - .4, .85, .19, 2, 9), arc(X - .4, Z + .7, X + .9, Z - 1.6, .7, .13, 4, 7)];
    main.forEach(([P, R], m) => { for (let c = 0; c < 2 - (m >> 1); c++) { const Q = [], S = [], ph = c * 2.6 + m; for (let j = 0; j < P.length; j++) { const a = ph + j * .21, d = R[j] * .98; Q.push([P[j][0], P[j][1] + Math.sin(a) * d, P[j][2] + Math.cos(a) * d]); S.push(R[j] * (.26 + .06 * Math.sin(j + c))); } rootTube(Q, S, 5, 47 + c + m, { k: .85 }); } }); // thinner strands climbing over them
    for (let i = 0; i < 5; i++) { const a = q() * TAU, w = .8 + q(); arc(X + Math.cos(a) * .3, Z + Math.sin(a) * .3, X + Math.cos(a) * (1.4 + w), Z + Math.sin(a) * (1 + w), .35 + q() * .35, .07 + q() * .06, i * 1.3, 6); }
  }

  // ================= GLOAMWOOD =================
  {
    const r = rng(4101), T = kit.tree, trees = [];
    const plantTree = (x, z, s, lean = .08, yaw = r() * TAU) => {
      // turn it so that no tall root lies across the path, step back if every side has one
      if (pathDist(x, z) < 6 * s + 3 && T.roots.length) { const cost = (X, Z, w) => { let c = 0; for (const q of T.roots) { const [ox, oz] = rot(q[0], q[1], w), pd = pathDist(X + ox * s, Z + oz * s); if (pd < 2.9) c += q[2] * s * (2.9 - pd); } return c; };
        let best = 1e9, bx = x, bz = z, by = yaw; const px = pathX(Math.min(14, z)), dx = Math.sign(x - px) || 1; for (let st = 0; st < 5; st++) { const X = x + dx * st * .6; for (let k = 0; k < 10; k++) { const w = yaw + k / 10 * TAU, c = cost(X, z, w) + st * .35; if (c < best) { best = c; bx = X; by = w; } } if (best < .5 + st * .35) break; } x = bx; z = bz; yaw = by; }
      // sit on the slope: lean with the ground under the root plate and sink until no root tip hangs in the air
      const q0 = 3.1 * s, gx = clamp((H(x + q0, z) - H(x - q0, z)) / (2 * q0), -.32, .32) * .85, gz = clamp((H(x, z + q0) - H(x, z - q0)) / (2 * q0), -.32, .32) * .85, cy = Math.cos(yaw), sn = Math.sin(yaw), lx = gx * cy - gz * sn, lz = gx * sn + gz * cy; let sink = 0; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, ox = Math.cos(a) * q0, oz = Math.sin(a) * q0; sink += Math.max(0, H(x, z) + gx * ox + gz * oz - H(x + ox, z + oz)) / 8; }
      const y = H(x, z) - .22 * s - Math.min(sink, .35 * s), pd = pathDist(x, z), sy = .92 + .3 * r(), rx = (r() - .5) * lean * .6 - Math.atan(lz), rz = (r() - .5) * lean * .6 + Math.atan(lx), m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ')), new THREE.Vector3(s, s * sy, s)), at = (a, b, c) => new THREE.Vector3(a, b, c).applyMatrix4(m); trees.push({ x, z, s, y, yaw, pd, sy, at });
      F.tree.add(x, y, z, yaw, s, [.12, .75, .62, r()], { rx, rz, sy });
      if (pd < 16) { const c1 = T.prof(T.H * .2), c0 = T.prof(T.H * .07), A = at(c1.x, T.H * .2, c1.z), B = at(c0.x, T.H * .07, c0.z); // trunk, the flare of the roots at camera height, and the big roots as humps to climb over
        phys({ type: 'cyl', x: A.x, z: A.z, r: T.stem * s * .9, flare: 1.05, y0: y - 2, y1: y + 12 * s, top: 'none', surface: 'wood' }); phys({ type: 'cyl', x: B.x, z: B.z, r: Math.min(T.low * s, Math.max(T.stem * s, pd - 1.5)), flare: 1, y0: y - 2, y1: y + 2.3 * s, top: 'none', surface: 'wood' });
        if (pd < 6 * s) for (const q of T.roots) { const Q = at(q[0], q[2], q[1]), X = Q.x, Z = Q.z, top = Q.y, g = H(X, Z); if (top - g < .32 || pathDist(X, Z) > 7) continue; phys({ type: 'cyl', x: X, z: Z, r: .30 * s, y0: g - 1, y1: top - .16 * s, top: 'dome', dome: .16 * s, surface: 'wood', noCam: true, noLedge: true }); } }
    };
    // colonnade: pairs that tighten and open along the walk, the giant ones on the outside of bends
    let side = 1; for (let z = 19; z > -127; z -= 4.1 + 1.6 * r()) { side = -side; const px = pathX(Math.min(14, z)), s = 1.35 + .85 * r() * r() + (r() > .86 ? .5 : 0), off = 1.5 + T.flare * s * .9 + 1.0 * r() + (noise2(z * .07, 3) > .22 ? 2.5 : 0), x = px + side * off; if (pathDist(x, z) < 1.4 + T.flare * s * .85 || kept(x, z, T.stem * s + .4)) continue; if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 3.4 * Math.max(s, t.s) * .8)) continue; plantTree(x, z, s, .12); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .3, x = NIM_SPOT.x + Math.cos(a) * 11.5, z = NIM_SPOT.z + Math.sin(a) * 11.5; if (pathDist(x, z) > 2 + T.flare * 1.6 && !trees.some(t => Math.hypot(t.x - x, t.z - z) < 5)) plantTree(x, z, 1.7 + .5 * r(), .1, a); } // ring around Nim
    for (let gz = 30; gz > -130; gz -= 8.2) for (let gx = -52; gx <= 52; gx += 8.2) { const x = gx + (r() - .5) * 6.4, z = gz + (r() - .5) * 6.4, s = 1.25 + 1.0 * r(), pd = pathDist(x, z); if (pd < 8 || kept(x, z, 4) || r() > .9 - .2 * smooth(18, 50, pd)) continue; if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 4.6)) continue; plantTree(x, z, s, .16); }
    // roots, fungi, brackets and moss that belong to individual trees
    for (const t of trees) {
      if (t.pd < 15) groundRoots(t.x, t.z, t.s, r, t.pd < 8 ? 5 : 3);
      if (t.pd < 19) { const n = 1 + (r() * 2.4 | 0); for (let i = 0; i < n; i++) { const a = r() * TAU, d = T.stem * t.s + .25 + r() * .9, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (pathDist(x, z) < 1.4) continue; const g = r() > .3 ? 'teal' : 'green', y = H(x, z), s = .7 + .9 * r(); F.fungi.add(x, y, z, r() * TAU, s, hue(g, .75, r())); glow(x, y + .5, z, HUE[g], .55 * s, 6.5); } }
      if (t.pd < 14 && T.bark.length) { const n = r() * 3.4 | 0; for (let i = 0; i < n; i++) { // shelves of fungi on the bark, the side the path sees
        let p = null; for (let q = 0; q < 14; q++) { const c = T.bark[r() * T.bark.length | 0], a = c[3] + t.yaw, dx = pathX(t.z) - t.x, dz = r() * 8 - 2; if (Math.sin(a) * dx + Math.cos(a) * dz > 0) { p = c; break; } } if (!p) continue;
        const { x, y, z } = t.at(p[0], p[1], p[2]), a = p[3] + t.yaw; F.bracket.add(x + Math.sin(a) * .02, y, z + Math.cos(a) * .02, a, .7 + .7 * r(), hue(r() > .25 ? 'teal' : 'cyan', .6, r())); glow(x + Math.sin(a) * .5, y + .3, z + Math.cos(a) * .5, HUE.teal, .3, 6); } }
      if (t.pd < 17 && T.hang.length) { const n = 2 + (r() * 4 | 0); for (let i = 0; i < n; i++) { const p = T.hang[r() * T.hang.length | 0], { x, y, z } = t.at(p[0], p[1], p[2]), room = y - H(x, z); if (room < 4.5) continue; const L = Math.min(room - (pathDist(x, z) < 2.8 ? 3.9 : 1.2), 2.5 + 4.5 * r()); F.moss.add(x, y + .1, z, r() * TAU, 1.0 + .5 * r(), hue('green', .18, r()), { sy: L / 3.2 }); } }
    }
    // canopy roof with deliberate gaps, and moonbeams through them
    const GAPS = [[1, 4, 4], [-3, -31, 4.5], [-13, -53, 5], [5, -78, 4.5], [NIM_SPOT.x, NIM_SPOT.z + 3, 6.5], [4, -116, 4]], m = G.U.uMoonDir.value;
    const mx = m.x / Math.max(.2, m.y), mz = m.z / Math.max(.2, m.y);
    for (let gz = 30; gz > -172; gz -= 6.6) for (let gx = -36; gx <= 36; gx += 6.6) { const x = gx + (r() - .5) * 5, z = gz + (r() - .5) * 5, pass = z < -128; if (pass && Math.abs(x - pathX(z)) > 9) continue; const y = Math.max(H(x, z) + 9, -1 + (pass ? 13 : 14.5) + 6 * r()), h = y + 1; if (GAPS.some(g => Math.hypot(x - g[0] - mx * h, z - g[1] - mz * h) < g[2] + 2.5)) continue; if (z < -164) continue; if (!pass && noise2(x * .07 + 4, z * .07) > .34) continue; F.canopy.add(x, y, z, r() * TAU, .85 + .55 * r(), [0, 0, 0, r()]); }
    const up = new THREE.Vector3(m.x, m.y, m.z).normalize(), nz = new THREE.Vector3(), sx = new THREE.Vector3(), mat = new THREE.Matrix4(), q = new THREE.Quaternion();
    GAPS.forEach((g, i) => { for (let k = 0; k < 3; k++) { const x = g[0] + (r() - .5) * g[2], z = g[1] + (r() - .5) * g[2] * .8, y = H(x, z) - .4; nz.set((k - 1) * .5, 0, 1); sx.crossVectors(up, nz).normalize(); nz.crossVectors(sx, up).normalize(); mat.makeBasis(sx, up, nz); q.setFromRotationMatrix(mat); F.shaft.add(x, y, z, 0, 1, [.10 + .05 * r(), .11 + .05 * r(), .13 + .05 * r(), r() * 6], { quat: q, sxz: 1.1 + 1.5 * r(), sy: 21 }); } });
    GAPS.forEach(g => lamp(g[0], H(g[0], g[1]) + 1.5, g[1], [.42, .66, 1.0], .55, 9, 5));
    // understory
    const step = .92 / Math.sqrt(dens);
    for (let z = 24; z > -131; z -= step) for (let x0 = -25; x0 <= 25; x0 += step) {
      const x = pathX(Math.min(z, 14)) + x0 + (r() - .5) * step, zz = z + (r() - .5) * step, pd = pathDist(x, zz), n = fbm(x * .09 + 9, zz * .09, 3), p = pd < 1.1 ? .16 : pd < 1.9 ? .6 : lerp(1, .3, smooth(8, 24, pd)) * smooth(-.5, .02, n + (pd < 7 ? .22 : 0)); if (r() > p) continue;
      if (slope(x, zz) < .58) continue; const s = pd < 1.4 ? .28 + .2 * r() : lerp(.5, 1.15, smooth(1.5, 4.5, pd)) * (.7 + .6 * r()) * (1 + n * .5); F.grass.add(x, H(x, zz) - .03, zz, r() * TAU, s, [0, 0, 0, r()], { sxz: 1.1 / Math.max(.5, s) * (.5 + .5 * s) });
    }
    for (let z = 22; z > -131; z -= 2.1) for (let x0 = -21; x0 <= 21; x0 += 2.1) { const x = pathX(Math.min(z, 14)) + x0 + (r() - .5) * 2.5, zz = z + (r() - .5) * 2.5, pd = pathDist(x, zz); if (pd < 2.0 || r() > .66 * smooth(-.35, .2, noise2(x * .13, zz * .13 + 5)) + .12 || kept(x, zz, .3) || slope(x, zz) < .55) continue; F.fern.add(x, H(x, zz) - .04, zz, r() * TAU, .7 + .75 * r(), [0, 0, 0, r()]); }
    // flower glades: drifts along the edges of the path that answer the player
    for (let i = 0; i < 26; i++) { const z0 = 9 - i * 5.3, sd = r() > .5 ? 1 : -1, x0 = pathX(Math.min(14, z0)) + sd * (2.3 + 2 * r()), n = 3 + (r() * 6 | 0), h = i % 5 === 3 ? 'rose' : 'ice'; for (let k = 0; k < n; k++) { const x = x0 + (r() - .5) * 3.4, z = z0 + (r() - .5) * 4.2; if (pathDist(x, z) < 1.25 || kept(x, z, 0)) continue; const y = H(x, z), s = .75 + .7 * r(); F.flower.add(x, y, z, r() * TAU, s, hue(h, .8, r())); glow(x, y + .5, z, HUE[h], .12 * s, 4.5); } }
    for (let i = 0; i < 130; i++) { const z = 16 - 144 * r(), sd = r() > .5 ? 1 : -1, x = pathX(Math.min(14, z)) + sd * (2 + 15 * r() * r()), pd = pathDist(x, z); if (pd < 1.8) continue; const y = H(x, z), s = .6 + 1.1 * r(), g = r() > .35 ? 'teal' : r() > .5 ? 'green' : 'cyan'; F.fungi.add(x, y, z, r() * TAU, s, hue(g, .75, r())); glow(x, y + .5, z, HUE[g], .55 * s, 6.5); }
    for (let i = 0; i < 62; i++) { const z = 22 - 150 * r(), sd = r() > .5 ? 1 : -1, x = pathX(Math.min(14, z)) + sd * (3.4 + 17 * r()), pd = pathDist(x, z), s = .45 + 1.1 * r() * r() + (pd > 9 ? .7 * r() : 0); if (pd < 2.4 + s * 1.3 || kept(x, z, s + .3) || trees.some(t => Math.hypot(t.x - x, t.z - z) < 1.5 + s)) continue; const y = H(x, z); F.boulder.add(x, y - .22 * s, z, r() * TAU, s, [0, 0, 0, 0], { rx: (r() - .5) * .4, rz: (r() - .5) * .4 }); if (pd < 14 && s > .5) phys({ type: 'cyl', x, z, r: s * .85, y0: y - 1, y1: y + s * .85, top: 'flat', dome: s * .1, surface: 'stone' }); }
  }

  // ================= ROOT PASS =================
  {
    const r = rng(777), floor = z => H(pathX(z), z);
    for (let z = -127; z > -172; z -= 1.12) for (const sd of [-1, 1]) { // roots pouring down the walls and gripping the floor: they wander, thicken at knots, and settle in a soft curve
      const big1 = r() > .68, r0 = big1 ? .34 + .36 * r() : .10 + .16 * r(), P = [], R = [], N = big1 ? 36 : 28, w = r() * TAU, w2 = r() * TAU, f1 = 3.5 + 3 * r(), f2 = 8 + 5 * r(), m1 = .9 + 1.3 * r(), dz = (r() > .5 ? 1 : -1) * (3 + 11 * r()), bend = r() > .5 ? 2 + 1.4 * r() : .42 + .25 * r(), k = .40 + .45 * r(), st = 10.2 + 2 * r(), en = (big1 ? 3.3 : 2.2) + 1.8 * r() * r() + (z < -164 ? 1.4 : 0);
      const at = t => { const o = lerp(st, en, Math.pow(t, bend)), zz = clamp(z + dz * (t - .3), -175, -124), x = pathX(clamp(zz, -174, -128)) + sd * o; return [x, H(x, zz) + r0 * (.75 - .5 * t), zz]; };
      const raw = [at(0)], acc = [0]; for (let j = 1; j <= 48; j++) { const p = at(j / 48), q = raw[j - 1]; raw.push(p); acc.push(acc[j - 1] + Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); } // even steps along the root: the wall is steep, the floor flat
      const Ln = acc[48]; for (let j = 0, k0 = 0; j <= N; j++) { const t = j / N, l = t * Ln; while (k0 < 47 && acc[k0 + 1] < l) k0++; const p = mix3(raw[k0], raw[k0 + 1], clamp((l - acc[k0]) / (acc[k0 + 1] - acc[k0] + 1e-6))), g = smooth(0, .12, t), wz = (m1 * .75 * Math.sin(t * f1 * 1.5 + w) + .46 * Math.sin(t * f2 * 1.7 + w2) + .20 * Math.sin(t * 31 + w)) * g, x = p[0] - sd * ((.42 + r0) * Math.max(0, Math.sin(t * f2 * 1.3 + w)) + .26 * Math.sin(t * 21 + w2) + .10 * Math.sin(t * 43 + w)) * (1 - t * .8); P.push([x, p[1] + .12 * Math.sin(t * f2 * 1.6 + w2) * g, p[2] + wz]); R.push(r0 * (1 - .82 * t * t) * (1 + .24 * Math.sin(t * 19 + w) + .14 * r())); }
      relaxed(P, 2); for (let j = 1; j <= N; j++) P[j][1] = Math.max(P[j][1], H(P[j][0], P[j][2]) - R[j] * .2); relaxed(P, 2); P[N][1] -= .15; rootTube(P, R, big1 ? 8 : 4, z + sd, { moss: .95, k });
      if (r() > .42) { const j0 = (N * (.3 + .3 * r())) | 0, Q = [], S = [], dir = r() > .5 ? 1 : -1, n = N - j0, c = 1.8 + 1.8 * r(); for (let j = 0; j <= n; j++) { const t = j / n, p = P[j0 + j], zz = p[2] + dir * c * Math.pow(t, 1.3) + .3 * Math.sin(t * 9), x = p[0] + sd * .3 * t; Q.push(j ? [x, H(x, zz) + r0 * .3, zz] : P[j0].slice()); S.push(r0 * .6 * (1 - .85 * t)); } relaxed(Q, 2); rootTube(Q, S, big1 ? 6 : 4, z * 2 + sd, { moss: .95, k }); } // fork
      if (r() > .4) { const p = P[(N * (.5 + .35 * r())) | 0], g = r() > .4 ? 'teal' : 'green'; F.fungi.add(p[0], p[1] + .1, p[2], r() * TAU, .6 + .6 * r(), hue(g, .6, r())); glow(p[0] - sd, p[1] + .6, p[2], HUE[g], .36, 6); }
    }
    const span = (z, yl, yr, mid, r0, wide = 7.4, lean = 0, seed = 0, comp = 2) => { // root bridging the slot. mid = height at the centre above the floor
      const f = floor(z), P = [], R = [], N = 13, w = r() * TAU; for (let j = 0; j <= N; j++) { const t = j / N, u = t * 2 - 1, zz = z + lean * u + Math.sin(t * 5 + w) * .5, x = pathX(clamp(zz, -174, -128)) + u * wide, a = 1 - u * u, ends = lerp(yl, yr, t); P.push([x, f + lerp(ends, mid, a) + Math.sin(t * 9 + w) * .16, zz]); R.push(r0 * (.72 + .5 * u * u) * (.92 + .16 * r())); } relaxed(P, 1); rootTube(P, R, 8, seed + z, { moss: .9 });
      for (let c = 0; c < comp; c++) { const Q = [], S = [], ph = r() * TAU, tw = 2.2 + 2 * r(); for (let j = 0; j <= N; j++) { const a = ph + j / N * tw * TAU * .5, d = R[j] * 1.25 + .05; Q.push([P[j][0], P[j][1] + Math.sin(a) * d, P[j][2] + Math.cos(a) * d]); S.push(r0 * .24 * (.8 + .4 * r())); } rootTube(Q, S, 5, c + z, { k: .85 }); }
      const n = 3 + (r() * 4 | 0); for (let i = 0; i < n; i++) { const t = .18 + .64 * r(), p = P[Math.round(t * N)], room = p[1] - f, over = Math.abs(p[0] - pathX(z)) < 2.7, L = Math.min(room - (over ? 3.6 : 1.3), 1 + 2.8 * r()); if (L < .5) continue; const drip = r() > .45; (drip ? F.drip : F.moss).add(p[0], p[1] - R[1] * .4, p[2] + (r() - .5) * .4, r() * TAU, .8 + .3 * r(), hue(r() > .4 ? 'teal' : 'green', drip ? .5 : .2, r()), { sy: L / 2.6 }); if (drip) glow(p[0], p[1] - L * .7, p[2], HUE.teal, .16, 6); }
      return P;
    };
    let i = 0; for (let z = -131.5; z > -166; z -= 1.9 + .8 * r()) { const k = i++ % 3; if (k === 0) span(z, 6 + 3 * r(), 1.2 + 2 * r(), 4.6 + .8 * r(), .42 + .2 * r(), 7, 1.6 * (r() - .5), i); else if (k === 1) span(z, 2 + 2 * r(), 7 + 3 * r(), 5.2 + 1.2 * r(), .34 + .22 * r(), 7.4, 2.4 * (r() - .5), i); else span(z, 8 + 2 * r(), 8 + 2 * r(), 6.2 + r(), .55 + .2 * r(), 8, 3 * (r() - .5), i, 3); if (r() > .3) span(z - 1, 11, 10 + 2 * r(), 8.4 + 2 * r(), .22 + .2 * r(), 9, 4 * (r() - .5), i, 1); }
    // the frame of the reveal: two trunks of root meeting overhead at the mouth
    const f = floor(-171); for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) { const P = [], R = [], N = 16, off = [0, 1.1, -.9][k], r0 = [.95, .5, .42][k]; for (let j = 0; j <= N; j++) { const t = j / N, a = t * Math.PI * .56, zz = -171.2 + off + Math.sin(t * 5 + k) * .5; P.push([pathX(clamp(zz, -174, -128)) + sd * (Math.cos(a) * (6.1 + k * .5) + .4 * Math.sin(t * 7 + k)), f - .5 + Math.sin(a) * (8.6 + k * .7), zz]); R.push(r0 * (1.25 - .62 * t)); } rootTube(P, R, k ? 7 : 11, k * 3 + sd, { moss: .95 }); if (!k) for (let j = 6; j < 15; j += 2) { const p = P[j]; F.drip.add(p[0], p[1] - .3, p[2], r() * TAU, 1, hue('teal', .7, r()), { sy: .45 + .5 * r() }); glow(p[0], p[1] - 1.5, p[2], HUE.teal, .16, 6); } }
  }

  // ================= LUMEN FEN =================
  {
    const r = rng(9029), M = kit.mush, Y = WATER_Y;
    const shroom = (x, z, h, hu, { lean = .1, k = 1, col = true, wide = .82 + .42 * r() } = {}) => {
      const s = h / M.H, y = Math.max(H(x, z), Y - 1.6) - .06 * s, R = M.cap * s * wide, yaw = r() * TAU, T = HUE[hu], sy = 1.22 - .24 * wide + .1 * r(); F.mush.add(x, y, z, yaw, s, [T[0] * k, T[1] * k, T[2] * k, 1 + r() * .999], { rx: (r() - .5) * lean, rz: (r() - .5) * lean, sy, sxz: wide });
      if (col && h > 1.6) phys({ type: 'cyl', x, z, r: Math.max(.16, M.stem * s * wide * 1.02), y0: y - 1, y1: y + M.gillY * s * sy, top: 'none', surface: 'shroom', noCam: h < 6 });
      if (h > 4.5) phys({ type: 'cyl', x: x, z: z, r: R * .8, y0: y + M.gillY * s, y1: y + h * sy * .93, top: 'dome', dome: h * .05, thin: true, surface: 'shroom' });
      const gy = y + M.gillY * s * sy; // light pooled under the cap plus a soft skirt that reaches the ground
      if (h > 9) { lamp(x, gy - R * .38, z, T, 1.25 * k, Math.min(36, R * 2.0 + 8), R * .7, .95, 1); lamp(x, lerp(Y, gy, .22), z, T, .55 * k, Math.min(24, R * 1.3 + 7), 6, .6, 1); } else if (h > 1.5) lamp(x, gy - .3 - R * .2, z, T, (.40 + .06 * h) * k, 4.5 + R * 2.4, 2 + R * .7, .8, 1); else glow(x, gy, z, T, .3 * k, 5);
      return { x, y, z, h, s, wide, R, yaw, sy, hu, gy };
    };
      // colour country: teal and cyan west and centre, violet toward the shelves, magenta only as a rare accent
    const area = (x, z) => { const v = x * .011 + .55 * noise2(x * .021 + 3, z * .021) + .35 * noise2(x * .09, z * .09 + 7), q = r(); return q > .965 ? 'magenta' : v > .34 ? (q > .75 ? 'cyan' : 'violet') : v > -.06 ? (q > .8 ? 'violet' : 'cyan') : (q > .85 ? 'green' : q > .6 ? 'cyan' : 'teal'); };
  // [x, z, height, hue]: the reveal pair, the walls of the nave, landmarks behind each objective, far groves
    const HERO = [[-19.5, -190, 35, 'teal'], [21, -197, 40, 'cyan'], [-37, -207, 27, 'cyan'], [39, -214, 30, 'violet'], [-24, -212, 17, 'teal'], [-60, -216, 41, 'teal'], [66, -224, 38, 'magenta'], [30, -236, 19, 'teal'], [-30, -254, 24, 'violet'], [-78, -246, 45, 'cyan'], [-52, -262, 30, 'violet'], [82, -262, 44, 'violet'], [46, -248, 15, 'cyan'], [74, -292, 36, 'teal'], [-70, -286, 38, 'teal'], [-31, -290, 20, 'cyan'], [50, -308, 28, 'violet'], [29, -278, 14, 'violet'], [-66, -318, 34, 'violet'], [66, -334, 40, 'cyan'], [-24, -340, 22, 'teal'], [27, -334, 24, 'teal'], [-52, -350, 30, 'cyan'], [44, -352, 26, 'violet'], [-92, -276, 34, 'magenta'], [96, -298, 36, 'cyan'], [-90, -210, 32, 'violet'], [92, -230, 30, 'teal'], [-44, -186, 26, 'teal'], [46, -188, 24, 'cyan']];
    for (const [x, z, h, hu] of HERO) giants.push(shroom(x, z, h, hu, { lean: .12 }));
    for (let i = 0, t = 0; i < 26 && t < 900; t++) { const a = r() * TAU, d = 36 + 78 * Math.sqrt(r()), x = Math.cos(a) * d, z = -272 + Math.sin(a) * d * .95, h = 11 + 21 * r() * r() + 6 * r(), R = M.cap * h / M.H; if (z < -366 || z > -180 || H(x, z) < -20 || inAxis(x, z, R) || laneD(x, z) < R * .55 + 5 || kept(x, z, R * .45 + 3)) continue; if (giants.some(g => Math.hypot(g.x - x, g.z - z) < (g.R + R) * .72)) continue; i++; giants.push(shroom(x, z, h, area(x, z))); }
    // children around the giants
    for (const g of giants) { const n = 2 + (r() * 3 | 0); for (let i = 0; i < n; i++) { const a = r() * TAU, d = M.stem * g.s + 2 + g.h * .22 * r(), x = g.x + Math.cos(a) * d, z = g.z + Math.sin(a) * d, h = g.h * (.09 + .17 * r()); if (pathDist(x, z) < 2.6 + h * .3 || kept(x, z, 1) || (z < -178 && inAxis(x, z, M.cap * h / M.H) && h > 5)) continue; shroom(x, z, h, r() > .25 ? g.hu : area(x, z), { lean: .35 }); } }
    // the nave: small mushrooms lining the causeway, low near the axis and taller outward
    // Two storeys only: buttons below the eye line, parasols above it, never a wall of caps in between
    for (let z = -178; z > -224; z -= 2.1) for (const sd of [-1, 1]) { if (r() > .82) continue; const tall = z < -190 && r() > .72, o = tall ? 7.5 + 4 * r() : 3.2 + 4.5 * r() * r(), x = sd * o, h = tall ? 5.2 + 3.2 * r() : .55 + .85 * r() * r() + .1 * (o - 3.2), n = tall ? 1 : 1 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const X = x + (k ? (r() - .3) * 1.5 * sd : 0), Z = z + (r() - .5) * 1.8, hh = h * (k ? .45 + .4 * r() : 1); if (kept(X, Z, .4) || pathDist(X, Z) < 2.5) continue; shroom(X, Z, hh, area(x - 14, z), { lean: tall ? .15 : .4 }); } }
    // shore scatter
    const SP = [[0, -224, 18], [-58, -240, 16], [-22, -226, 9], [28, -262, 11], [0, -340, 15], [8, -318, 8], [-40, -285, 11], [70, -230, 14], [-75, -300, 16], [44, -330, 12], [0, -200, 14], [-40, -334, 14], [40, -270, 12]];
    const near = (k, f) => { for (let i = 0; i < k; i++) { const s = SP[r() * SP.length | 0], a = r() * TAU, d = Math.sqrt(r()) * s[2] * 1.15, x = s[0] + Math.cos(a) * d, z = s[1] + Math.sin(a) * d; f(x, z, H(x, z)); } };
    near(150, (x, z, h) => { if (h < Y - 1.4 || h > Y + 4 || pathDist(x, z) < 2.4 || kept(x, z, .5) || laneD(x, z, LANES.slice(0, 2).concat([LANES[4]])) < 1.7) return; const H1 = Math.min(.8 + 3.4 * r() * r(), pathDist(x, z) < 11 && z > -226 ? 1.35 : 9); if (inAxis(x, z, 0) && H1 > 3) return; shroom(x, z, H1, area(x, z), { lean: .4 }); });
    near(230, (x, z, h) => { if (h < Y - .5 || h > Y + 4 || pathDist(x, z) < 2.0 || kept(x, z, -.6) || laneD(x, z, LANES.slice(0, 2)) < 1.4) return; const hu = area(x, z), s = .5 + .75 * r() * r() + .15 * r(); F.fan.add(x, h - .08, z, r() * TAU, s, hue(hu, .9, 1 + r() * .99), { rx: (r() - .5) * .4 }); glow(x, h + 1.2 * s, z, HUE[hu], .28 * s, 6); });
    near(150, (x, z, h) => { if (h < Y - .3 || h > Y + 4 || pathDist(x, z) < 2.0 || kept(x, z, -.6)) return; const hu = ['gold', 'teal', 'rose', 'cyan', 'gold'][r() * 5 | 0], s = .5 + .8 * r(); F.bulbs.add(x, h - .05, z, r() * TAU, s, hue(hu, .9, 1 + r() * .99)); glow(x, h + .7 * s, z, HUE[hu], .5 * s, 6.5); });
    for (let i = 0; i < 46; i++) { const z = -177 - 45 * r(), sd = r() > .5 ? 1 : -1, x = sd * (2.4 + 5 * r() * r()), h = H(x, z); if (h < Y - .4 || kept(x, z, .2)) continue; if (r() > .45) { const hu = r() > .5 ? 'cyan' : 'violet', s = .38 + .42 * r(); F.fan.add(x, h - .08, z, r() * TAU, s, hue(hu, .9, 1 + r() * .99)); glow(x, h + 1.1 * s, z, HUE[hu], .25, 6); } else { const hu = r() > .5 ? 'gold' : 'teal', s = .45 + .6 * r(); F.bulbs.add(x, h - .05, z, r() * TAU, s, hue(hu, .9, 1 + r() * .99)); glow(x, h + .7 * s, z, HUE[hu], .45 * s, 6); } }
    near(170, (x, z, h) => { if (h < Y - .2 || pathDist(x, z) < 1.4 || kept(x, z, -1)) return; const hu = r() > .8 ? 'gold' : area(x, z); F.fungi.add(x, h, z, r() * TAU, .7 + 1.1 * r(), hue(hu, .9, 1 + r() * .99)); glow(x, h + .5, z, HUE[hu], .3, 5.5); });
    near(170, (x, z, h) => { if (h < Y || pathDist(x, z) < 1.2 || kept(x, z, -1.5)) return; const hu = r() > .4 ? 'ice' : 'rose'; F.flower.add(x, h, z, r() * TAU, .9 + .8 * r(), hue(hu, .9, 1 + r() * .99)); glow(x, h + .5, z, HUE[hu], .15, 5); });
    // glowing grass on every shore, reeds in the shallows, lilies and lantern flowers on open water
    const st = 1.05 / Math.sqrt(dens); for (let z = -170; z > -362; z -= st) for (let x = -96; x <= 96; x += st) { const xx = x + (r() - .5) * st, zz = z + (r() - .5) * st, h = H(xx, zz); if (h < Y - .32 || h > Y + 9) continue; const pd = pathDist(xx, zz), n = noise2(xx * .16, zz * .16) + .5 * noise2(xx * .4 + 3, zz * .4), rim = Math.hypot(xx, zz + 272); if (r() > (pd < 1.2 ? .10 : pd < 2 ? .4 : smooth(-.5, .25, n)) * lerp(1, .35, smooth(84, 104, rim)) || slope(xx, zz) < .6) continue; const vio = smooth(.0, .5, noise2(xx * .035 + 8, zz * .035)), t = mix3(HUE.teal, HUE.violet, vio), k = .16 + .16 * r(), s = (pd < 1.6 ? .4 : .75 + .7 * r()); F.fgrass.add(xx, h - .04, zz, r() * TAU, s, [t[0] * k, t[1] * k, t[2] * k, 1 + r() * .99], { sxz: 1.1 / Math.max(.6, s) * (.5 + .5 * s) }); if (r() > .8) glow(xx, h + .6, zz, t, .10, 5); }
    const nr = 1500 * dens; for (let i = 0; i < nr; i++) { const a = r() * TAU, d = 100 * Math.sqrt(r()), x = Math.cos(a) * d, z = -268 + Math.sin(a) * d, h = H(x, z); if (z < -358 || z > -176) continue; const pd = pathDist(x, z), shore = h > Y - .75 && h < Y - .05;
      if (shore) { if (pd < 2.4 || kept(x, z, .4) || laneD(x, z, LANES.slice(0, 2)) < 1.6 || noise2(x * .12, z * .12) < -.1) continue; const hu = noise2(x * .05, z * .05) > .1 ? 'violet' : 'teal'; F.reeds.add(x, h, z, r() * TAU, .7 + .6 * r(), hue(hu, .8, 1 + r() * .99)); glow(x, h + 1.8, z, HUE[hu], .16, 5.5); }
      else if (h < Y - .6 && !kept(x, z, 0) && r() > .55) { const q = r(); if (q > .42) F.lily.add(x, Y, z, r() * TAU, .4 + .55 * r(), hue(r() > .3 ? 'teal' : 'violet', .45, 1 + r() * .99)); else { const hu = q > .28 ? 'rose' : q > .12 ? 'gold' : 'cyan', s = 1.3 + 1.6 * r(); F.lotus.add(x, Y + .02, z, r() * TAU, s, hue(hu, 1, 1 + r() * .99)); glow(x, Y + .7, z, HUE[hu], .42 * s * .6, 7.5); } } }
    // luminous tendrils and pod vines under the caps the player walks near
    for (const g of giants) { const pd = Math.min(pathDist(g.x, g.z), laneD(g.x, g.z)); if (pd > 46) continue; const n = Math.round(lerp(15, 5, smooth(14, 46, pd)) * (.6 + .4 * dens)); for (let i = 0; i < n; i++) { const p = M.hang[r() * M.hang.length | 0]; if (!p) break; const [ox, oz] = rot(p[0], p[2], g.yaw), x = g.x + ox * g.s * g.wide, z = g.z + oz * g.s * g.wide, y = g.y + p[1] * g.s * g.sy, room = y - Math.max(Y, H(x, z)); if ((inAxis(x, z, 0) && z < -200) || laneD(x, z, LANES.slice(1, 4)) < 6.5 || kept(x, z, 3)) continue; const L = Math.min(room - 3.2, (.25 + .45 * r()) * room); if (L < 2) continue; if (r() > .3) F.tendril.add(x, y, z, r() * TAU, 1.2 + g.s * .25, hue(g.hu, .8, 1 + r() * .99), { sy: L / 6.5 / (1.2 + g.s * .25) }); else F.pod.add(x, y, z, r() * TAU, 1.3, hue('gold', .8, 1 + r() * .99), { sy: clamp(L / 7, .7, 1.6) }); } }
  }

  // ================= SHATTERED ISLES =================
  {
    const r = rng(5150); ISLES.forEach((s, i) => {
      const th = i % 3 === 1 ? 'rose' : i % 3 === 2 ? 'gold' : 'violet', n = Math.round(s.r * s.r * 1.5 * dens);
      for (let j = 0; j < n; j++) { const a = r() * TAU, q = Math.sqrt(r()), d = q * s.r * .93, c = r(); if (q < .35 && c > .35) continue; const T = HUE[th], k = .10 + .14 * r(); (r() > .35 ? F.fgrass : F.grass).add(s.x + Math.cos(a) * d, s.y - .06, s.z + Math.sin(a) * d, r() * TAU, (.45 + .55 * q) * (.7 + .5 * r()), [T[0] * k, T[1] * k, T[2] * k, r()], { rx: -.22, rz: .12, sxz: 1.2 }); }
      for (let j = 0; j < 5 + s.r; j++) { const a = r() * TAU, d = s.r * (.55 + .36 * r()), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; const hu = r() > .4 ? th : 'ice'; if (r() > .5) { F.crystal.add(x, s.y - .03, z, r() * TAU, .35 + .45 * r(), hue(hu, .7, r()), { rx: (r() - .5) * .3 }); glow(x, s.y + .5, z, HUE[hu], .35, 6); } else { F.flower.add(x, s.y - .02, z, r() * TAU, .8 + .6 * r(), hue(hu, .9, r())); glow(x, s.y + .5, z, HUE[hu], .15, 5); } }
      for (let j = 0; j < 9 + s.r * 2; j++) { const a = (j + r()) / (9 + s.r * 2) * TAU, d = s.r * (.9 + .08 * r()), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d, b = r(); if (b > .45) F.tendril.add(x, s.y - .25, z, r() * TAU, .9 + .5 * r(), hue(th, .8, r()), { sy: .45 + .8 * r() }); else if (b > .2) F.moss.add(x, s.y - .1, z, a, 1.3, hue('green', .2, r()), { sy: 1 + r() }); else F.pod.add(x, s.y - .2, z, r() * TAU, 1.1, hue(th, .9, r()), { sy: .7 + .6 * r() }); }
      lamp(s.x, s.y - 3, s.z, HUE[th], .55, s.r + 8, 5);
    });
  }
  // ================= TURNING GROUND: sparse, white gold, the axis to the gate stays bare =================
  {
    const r = rng(62), S = SANCTUM; for (let i = 0; i < 120; i++) { const a = r() * TAU, d = S.r * (.62 + .34 * Math.sqrt(r())), x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d; if (Math.abs(x - S.x) < 3.2 || (z < S.z - 12 && Math.abs(x) < 7)) continue; F.star.add(x, S.y + .01, z, r() * TAU, .55 + .7 * r(), hue('white', .9, r())); glow(x, S.y + .5, z, HUE.white, .13, 5); }
  }
  // hand the lights to the baker
  const add = s => G.lightvol?.addSource(s); for (const s of big) add(s); let ns = big.length; for (const o of lamps.values()) { add({ x: o.x / o.w, y: o.y / o.w, z: o.z / o.w, r: o.r, g: o.g, b: o.b, rad: o.rad, soft: 2.2 }); ns++; }
  return { giants, roots, lights: ns };
}
