// THE GATE: 110 m, on a shattered island over the void. Portal surface, light shells. gate.setOpen(0..1)
import * as THREE from 'three';
import { Soup, surf, part, opening, noise3, rng, sm, mix, M, TAU } from './kit.js';
import { stone, HAZE } from './mats.js';
import { PALE, SLATE, stoneCol, column, slab, boulder, crystals, tube, tint } from './parts.js';
import { shader, ADD } from './effects.js';
import { mesh, glbMat } from './ground.js';
import { Lods } from './lod.js';
import { floatRock, isleMat, crown, splinter } from './isles.js';
const VIO = [0.55, 0.30, 1.0], AMBER = [1.0, 0.55, 0.16], ICE = [0.5, 0.75, 1.0];

export async function build(G, tex, out) {
  const g = G.layout.GATE, scene = G.scene, S = new Soup(), uOpen = out.uGateOpen;
  const pc = new THREE.Vector3(g.x, g.y + 44, g.z), uPortal = { value: pc }, uPSize = { value: new THREE.Vector4(16, 40, 0, 0) };
  // light from the opening falls on the frame and the island: injected before the haze
  const PLIGHT = `{ vec3 pl=uPortal-vWPos; pl.z+=6.; pl.y=clamp(-(vWPos.y-uPortal.y),-uPSize.y*.8,uPSize.y*.8)+pl.y-(uPortal.y-vWPos.y); pl.y*=.35; float pd=length(pl); vec3 pn=normalize(cross(dFdx(vWPos),dFdy(vWPos))); float nl=max(0.,dot(vwN,pl/pd)*.75+.25); vec3 pcx=mix(vec3(.50,.35,1.15),vec3(.55,.85,1.5),uOpenG); outgoingLight+=diffuseColor.rgb*pcx*nl*(1.6*uWake*.35+4.5*uOpenG)*exp(-max(0.,pd-uPSize.x)*.045);
    vec3 vv2=normalize(cameraPosition-vWPos); float rim=pow(max(1.-max(dot(vv2,vwN),0.),0.),3.5); outgoingLight+=(uFogCol2*.9+uRiftCol*uRift*.35)*rim*(.7+.5*max(vwN.y,0.))*(1.-.85*smoothstep(.55,.95,vwN.y));
    // braziers at the feet of the guardians, and a cold key from the open sky before them, so hoods, hands and blades read from the turning ground
    float sd=sign(vWPos.x-uPortal.x); vec3 bl=vec3(uPortal.x+sd*33.5,uBraz.x,uBraz.y)-vWPos; float bd=length(bl*vec3(1.,.55,1.)); outgoingLight+=diffuseColor.rgb*vec3(1.6,.62,.16)*uBraz.z*(.9+.1*sin(uTime*7.+sd*2.)*sin(uTime*4.3))*(max(0.,dot(vwN,normalize(bl)))*.85+.15)*exp(-bd*.052);
    outgoingLight+=diffuseColor.rgb*vec3(.50,.66,1.15)*uBraz.w*max(0.,dot(vwN,normalize(vec3(-.42,.50,.76)))); }`;
  const HEAD = 'uniform vec3 uPortal; uniform vec4 uPSize,uBraz; uniform float uOpenG;', uBraz = { value: new THREE.Vector4(g.y + 15, g.z + 27, 3.6, 0.85) }, uni = { uPortal, uPSize, uOpenG: uOpen, uBraz }, uniB = { ...uni, uBraz: { value: new THREE.Vector4(g.y + 15, g.z + 27, 0.9, 0.45) } }, hz = { fog: 0, vol: 0, wet: 0, rim: 0.5, head: HEAD, frag: PLIGHT + HAZE };
  const gl = part(await G.assets?.model('gate')); let op = null, frame;
  if (gl) {
    op = opening(gl.geo, { n: 128, seedY: 0.36 }); const k = g.height / (gl.geo.boundingBox.max.y - gl.geo.boundingBox.min.y); gl.geo.scale(k, k, k); if (op) for (const q of ['x0', 'x1', 'y0', 'y1']) op[q] *= k; if (gl.mat.emissiveMap) gl.mat.emissive.setRGB(1, 1, 1);
    const lo = part(await G.assets?.model('gate_l')); if (lo) lo.geo.scale(k, k, k); // from the fen a fifth of the triangles draw the same silhouette
    // knotwork: asleep it only remembers its gold. The stones wake it, the opening sets it alight from the threshold to the keystone
    frame = new Lods(G, { geo: gl.geo, lod: lo?.geo, mat: glbMat(G, gl.mat, { key: 'gate', uniforms: uni, emis: GATE_GLOW, lit: hz }), items: [M(g.x, g.y, g.z)], near: 235, far: 900, zMax: -150, recv: false, name: 'gate' }); if (frame.hi) frame.hi.userData.reflect = false; out.lods.push(frame); out.info.gateModel = gl.geo.index ? gl.geo.index.count / 3 : 0;
  } else { // stand-in: nested pointed arches with flying ribs and crown spires
    const F = new Soup(), H = g.height, arch = (w, h, th, dep, z, seed) => { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 20 - 1, a = Math.abs(t), y = a > 0.55 ? (1 - a) / 0.45 * h * 0.6 : h * 0.6 + h * 0.4 * (1 - (a / 0.55) ** 1.6), x = Math.sign(t) * w * (a > 0.55 ? 1 : Math.sin(a / 0.55 * Math.PI / 2) ** 0.8); pts.push([x, y, z]); } const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), P = new THREE.Vector3(), T = new THREE.Vector3();
      F.add(surf(14, 90, (u, v) => { c.getPoint(v, P); c.getTangent(v, T); const b = u * TAU, cs = Math.cos(b), sn = Math.sin(b), e = 0.4, a = Math.sign(cs) * Math.abs(cs) ** e * th * (1 + 0.12 * noise3(v * 40, seed, cs)), d = Math.sign(sn) * Math.abs(sn) ** e * dep; return [P.x - T.y * a, P.y + T.x * a, P.z + d]; }, { flip: true }), M(g.x, g.y, g.z), { col: stoneCol(tint(SLATE, 1.1), 0.06), surf: [0.1, 0, 0, 0] }); };
    arch(19, H * 0.80, 2.2, 5, 0, 1); arch(23.5, H * 0.87, 2.6, 7.5, -1, 2); arch(29, H * 0.94, 2.4, 6, -2, 3);
    for (let i = 0; i < 9; i++) { const t = (i - 4) / 4, x = t * 33, y0 = H * (0.86 - 0.62 * t * t), h = H * (0.24 - 0.10 * Math.abs(t)); F.add(surf(7, 10, (u, v) => { const a = u * TAU, q = 1 - v, rr = 2.4 * (1 - q) ** 1.3 + 0.05; return [Math.cos(a) * rr + t * 6 * q * q, h * q, Math.sin(a) * rr]; }), M(g.x + x, g.y + y0 - h * 0.1, g.z - 2), { col: stoneCol(tint(SLATE, 1.1), 0.06), glow: (px, py, pz, nx, ny, nz, u, v) => tint(VIO, 0.5 * (1 - v) ** 4) }); }
    frame = mesh(F.geometry(), stone(G, tex, { haze: 1, scale: 0.05, uniforms: uni, lit: hz }), scene, { recv: false }); op = { x0: -18, x1: 18, y0: 0, y1: H * 0.79, mask: null };
  }
  if (!op || op.leak) op = { x0: -g.height * 0.16, x1: g.height * 0.16, y0: g.height * 0.04, y1: g.height * 0.74, mask: null, leak: op?.leak };
  op.y0 = Math.max(0, op.y0 - 1); const pw = (op.x1 - op.x0) / 2, ph = (op.y1 - op.y0) / 2; pc.set(g.x + (op.x0 + op.x1) / 2, g.y + (op.y0 + op.y1) / 2, g.z); uPSize.value.set(pw, ph, 0, 0);

  // --- shattered island, great stair, votive lights, chains of rock ---
  // broken off the great rock and still leaning on it: pieces of the same sculpted isle. [dx, dz, top y, radius, depth scale, tilt x, tilt z]
  const IP = out.isleParts, SLABS = [[-44, 12, -5, 16, 19, 0.12, 0.20], [46, 6, -4, 18, 22, 0.08, -0.17], [-31, 32, -17, 13, 19, 0.34, 0.16], [31, 34, -14, 15, 15, 0.28, -0.20], [-63, -4, -21, 8, 17, -0.1, 0.42], [66, 15, -19, 9, 10, 0.2, -0.40], [4, 40, -27, 14, 17, 0.36, 0.06], [-54, 24, -36, 6, 13, 0.4, 0.34]];
  if (IP) { const items = [M(g.x, g.y - 6, g.z - 2, 1.1, [46, 40, 46])], aI = [...tint(VIO, 0.8), 0.3]; SLABS.forEach(([dx, dz, y, rr, sy, tx, tz], i) => { items.push(M(g.x + dx, g.y + y - 0.05 * sy, g.z + dz, 0, 1, tx, tz).multiply(M(0, 0, 0, i * 2.4, [rr * 0.985, sy, rr * 0.985]))); aI.push(...tint(i % 3 ? VIO : ICE, 0.8), i * 0.37 % 1); });
    const L2 = new Lods(G, { geo: IP.geo, lod: IP.lod, mat: isleMat(G, IP.mat, { far: { ...hz, wet: 0.2 }, uniforms: uniB }), items, aI: new Float32Array(aI), near: 190, cap: 2, far: 900, zMax: -150, recv: false, name: 'gate-rock' }); for (const o of L2.slots) o.userData.reflect = false; out.lods.push(L2);
    for (const [dx, dz, y, w, h, yaw] of [[-46, 30, -5.5, 2.6, 60, -0.3], [40, 25, -3.5, 3.4, 74, 0.4], [30, 49.5, -14, 1.7, 48, 0.2]]) out.falls.push({ x: g.x + dx, y: g.y + y, z: g.z + dz, yaw, w, h }); }
  // built twice: the far copy (everything west of the turning ground sees it from 250 m or more) carries a quarter of the triangles
  const fill = (S, lo, q) => {
  floatRock(S, g.x, g.y + 0.2, g.z - 2, 46, IP ? 24 : 78, 311, { nu: lo ? 30 : 64, nv: lo ? 10 : 20, taper: 0.8, moss: 0.3 });
  if (IP) { for (const [dx, dz, y, rr, , tx, tz] of SLABS) crown(S, 0, 0, 0, rr, 400 + dx, { nu: lo ? 14 : 40, moss: 0.35, col: [0.10, 0.095, 0.125], m: M(g.x + dx, g.y + y + 0.1, g.z + dz, 0, 1, tx, tz) });
    for (let i = 0; i < 13; i++) { const a = -1.9 + i * 0.32 + 0.2 * q(), R = 45.5, len = 16 + 26 * q(), c = Math.sin(a), k = Math.cos(a), w = (q() - 0.5) * 9; S.add(tube([[c * R * 0.86, 0.3, k * R * 0.86], [c * (R + 1.2), 0.2, k * (R + 1.2)], [c * (R + 1.5), -5, k * (R + 1.5)], [c * R * 0.93 - k * w, -len * 0.6, k * R * 0.93 + c * w], [c * R * 0.80 + k * w * 0.4, -len, k * R * 0.80 - c * w * 0.4]], t => 1.15 * (1 - t) ** 0.8 + 0.06, lo ? 4 : 6, lo ? 7 : 14, 0.6), M(g.x, g.y, g.z - 2), { col: [0.06, 0.045, 0.045], surf: [0.3, 0, 0, 0], glow: (x, y) => tint(VIO, 0.9 * sm(g.y - len * 0.7, g.y - len, y)) }); } }
  else for (const [dx, dz, y, rr, D] of [[-58, 10, -6, 13, 34], [57, 4, 3, 15, 40], [-44, 34, -14, 9, 26], [42, 38, -11, 11, 28], [-74, -12, -20, 8, 24], [78, 16, -16, 7, 20], [10, 52, -20, 7, 22]]) floatRock(S, g.x + dx, g.y + y, g.z + dz, rr, D, 400 + dx, { nu: lo ? 10 : 22, nv: lo ? 7 : 13, taper: 0.8, moss: 0.4 });
  if (gl) { // the model brings its own plinth and stair (its foot is at z + 25). Before it: a paved way, broken columns, fire bowls taller than houses, and candles the size of a man that give the scale away
    for (let i = 0; i < 5; i++) S.add(slab(24 - i * 1.4, 1.0, 3.5, 500 + i, 0.1, lo ? 2 : 3, lo ? 0.1 : 0.5), M(g.x + (i % 2 ? 0.4 : -0.3), g.y + 0.25 - i * 0.07, g.z + 27 + i * 3.75, 0.02 * (i % 3 - 1)), { col: stoneCol(tint(PALE, 0.5), 0.2), surf: [0.3, 0, 0, 0] });
    for (const e of [-1, 1]) { for (let i = 0; i < 5; i++) { const x = g.x + e * (14.5 + i * 0.7), z = g.z + 27.5 + i * 3.3; column(S, M(x, g.y, z, i), 10 - (i * 37 % 6), 0.95, 520 + i + e, { broken: i % 2 === 0, moss: 0.2, col: tint(PALE, 0.7), nu: lo ? 6 : 10, nv: lo ? 5 : 9 }); }
      const x = g.x + e * 33.5, z = g.z + 28; column(S, M(x, g.y, z, e), 9.5, 2.0, 535 + e, { broken: false, moss: 0.1, col: tint(PALE, 0.6), nu: lo ? 8 : 16, nv: lo ? 6 : 12 });
      S.add(surf(lo ? 10 : 20, 6, (u, v) => { const a = u * TAU, p = [[0.2, 10.6], [3.2, 11.0], [4.1, 12.3], [4.3, 12.2], [3.4, 10.4], [2.0, 9.4], [1.2, 9.2]][Math.round(v * 6)]; return [Math.cos(a) * p[0], p[1], Math.sin(a) * p[0]]; }), M(x, g.y, z), { col: [0.05, 0.04, 0.035], surf: [0, -0.3, 0, 0], glow: (px, py, pz, nx, ny, nz, u, v) => v < 0.34 ? tint(AMBER, 7) : [0, 0, 0] }); }
    for (let i = 0; i < 46; i++) { const e = i % 2 ? 1 : -1, w = q(), z = 9 + q() * 30, y = z < 11 ? 10.6 : z < 14.5 ? 8.4 : z < 18.5 ? 5.8 : z < 25 ? 3.4 : 0.8, x = e * (z < 25 ? 9 + w * 15 : 7 + w * 5); S.add(boulder(530, 0), M(g.x + x, g.y + y, g.z + z, 0, [0.22, 0.42, 0.22]), { col: [0.2, 0.1, 0.05], glow: tint(AMBER, 9) }); }
  } else { for (let i = 0; i < 9; i++) S.add(slab(pw * 2.0 + 3 + i * 1.6, 1.5, 3.4, 500 + i, 0.1, lo ? 2 : 3, lo ? 0.1 : 0.6), M(g.x, g.y + 1.2 - i * 1.2 + 1.5, g.z + 14 + i * 3.1), { col: stoneCol(tint(PALE, 0.6), 0.2), surf: [0.2, 0, 0, 0] });
    for (const e of [-1, 1]) for (let i = 0; i < 6; i++) { const x = g.x + e * (pw + 5 + i * 1.6), z = g.z + 13 + i * 4.4; column(S, M(x, g.y - i * 0.4, z, i), 9 - (i * 37 % 5), 0.9, 520 + i + e, { broken: i % 2 === 0, moss: 0.2, col: tint(PALE, 0.8), nu: lo ? 6 : 9, nv: lo ? 5 : 8 }); S.add(boulder(530 + i, 0), M(x - e * 2, g.y + 1.4, z, 0, 0.42), { col: [0.2, 0.1, 0.05], glow: tint(AMBER, 9) }); } }
  for (let i = 0; i < 12; i++) { const a = q() * TAU, k = 26 + q() * 17, s = 3 + q() * 5; if (Math.cos(a) > 0 || Math.abs(Math.sin(a) * k) < (gl ? 47 : pw + 4) && Math.abs(Math.cos(a) * k) < 27) continue; crystals(S, g.x + Math.sin(a) * k, g.y - 0.6, g.z + Math.cos(a) * k, s, lo ? 3 : 5, 540 + i, i % 3 ? VIO : ICE, { glow: 1.1 }); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, k = 30; crystals(S, g.x + Math.sin(a) * k, g.y - 16 - (i % 3) * 7, g.z + Math.cos(a) * k * 0.9, 9 + (i % 4) * 3, lo ? 3 : 5, 560 + i, VIO, { dir: -1, glow: 1.0, lean: 0.8 }); }
  // two broken chains curling from the gate island toward the turning ground, one great ring of debris round the frame
  for (const e of [-1, 1]) for (let i = 0; i < 20; i++) { const t = i / 19, a = t * 1.5, x = g.x + e * (40 + 24 * Math.sin(t * Math.PI) - 20 * t * t), y = mix(g.y + 6, 58, t) - 16 * Math.sin(t * Math.PI) + noise3(i * 1.7, e, 0) * 5, z = mix(g.z + 24, -566, t), s = (4.6 * (1 - t) + 1.3) * (0.7 + 0.7 * q()); S.add(splinter(570 + (i % 7), lo ? (s > 2.6 ? 1 : 0) : s > 4 || t > 0.6 ? 2 : 1, 0.9), M(x, y, z, q() * 6, [s * 1.4, s * (1.0 + 1.3 * q()), s * 1.2], q() * 2, q()), { col: stoneCol(SLATE, 0.2), surf: [0.5, 0, 0, 0] }); }
  for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, k = 74 + 9 * q(), s = 0.8 + q() ** 2 * 5; S.add(splinter(570 + (i % 7), lo ? (s > 3.6 ? 1 : 0) : s > 4 ? 2 : 1), M(g.x + Math.cos(a) * k, g.y + 52 + Math.sin(a) * k * 0.9, g.z - 6 + (q() - 0.5) * 26, q() * 6, [s * 1.4, s * (1.0 + 1.1 * q()), s * 1.2], q() * 2, q()), { col: stoneCol(SLATE, 0.2) }); }
  }; fill(S, false, rng(77)); const SF = new Soup(); fill(SF, true, rng(77));
  const bm = stone(G, tex, { haze: 1, scale: 0.075, bump: 0.9, uniforms: uniB, lit: hz }), base = mesh(S.geometry(), bm, scene, { recv: false }), far = mesh(SF.geometry(), bm, scene, { recv: false }); base.name = 'gate-island'; far.name = 'gate-island-far'; out.info.gateFar = SF.tris; out.tris += S.tris; out.info.gateBase = S.tris;

  // --- portal surface ---
  let sdf; { const nx = 48, ny = 96, d = new Uint8Array(nx * ny).fill(255); let keep = null; if (op.mask) { const lx = j => op.i0 + (j + .5) / nx * (op.i1 + 1 - op.i0), ly = j => op.j0 + (j + .5) / ny * (op.j1 + 1 - op.j0), hole = (i, j) => i >= 0 && j >= 0 && i < op.nx && (j >= op.ny ? false : op.mask[j * op.nx + i]); const cell = (op.i1 + 1 - op.i0) / 2;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = lx(i), y = ly(j); let b = cell; for (let a = 0; a < 32; a++) { const cx = Math.cos(a / 32 * TAU), sy = Math.sin(a / 32 * TAU); for (let q = 0; q < b; q += 0.5) { const yy = y + sy * q; if (yy < op.j0) break; if (!hole(Math.floor(x + cx * q), Math.floor(yy))) { b = q; break; } } } d[j * nx + i] = Math.round(255 * Math.min(1, b / cell)); }
      keep = new Uint8Array(nx * ny); const ex = 2, ey = 3; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { let on = 0; for (let b = -ey; b <= ey && !on; b++) for (let a = -ex; a <= ex && !on; a++) if (i + a >= 0 && i + a < nx && j + b >= 0 && j + b < ny && d[(j + b) * nx + i + a] > 3) on = 1; keep[j * nx + i] = on * 255; } }
    else for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = Math.abs((i + .5) / nx * 2 - 1), y = (j + .5) / ny, w = y < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((y - 0.62) / 0.38) ** 1.6)); d[j * nx + i] = Math.round(255 * Math.max(0, Math.min(1, w - x))); }
    const rg = new Uint8Array(nx * ny * 2); for (let i = 0; i < nx * ny; i++) { rg[i * 2] = d[i]; rg[i * 2 + 1] = keep ? keep[i] : 255; } sdf = new THREE.DataTexture(rg, nx, ny, THREE.RGFormat); sdf.minFilter = sdf.magFilter = THREE.LinearFilter; sdf.unpackAlignment = 1; sdf.needsUpdate = true; }
  const uni2 = { uOpen, uSdf: { value: sdf }, uPortal, uPSize, uSurge: { value: 0 } }, pg = new THREE.PlaneGeometry(pw * 2 * 1.02, ph * 2 * 1.02); pg.translate(pc.x, pc.y, pc.z);
  const portal = mesh(pg, shader(G, { transparent: false, depthWrite: true, side: THREE.DoubleSide, uniforms: uni2, vertexShader: 'varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: PORTAL }), scene, { recv: false }); portal.name = 'portal';
  // --- light shells: nested hoods of light pouring toward the player, plus one radial glare plane ---
  { const p = [], a = [], id = [], hood = (u) => { const an = u * TAU, x = Math.cos(an), y = Math.sin(an); return [x * (y > 0 ? (1 - 0.25 * y * y) : 1), y]; }; const shells = [[1.0, 1.5, 70], [0.82, 2.4, 110], [0.55, 1.6, 90]];
    shells.forEach(([s0, s1, len], q) => { const nu = 48, nv = 9, b = p.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y] = hood(i / nu), t = j / nv, s = mix(s0, s1, t); p.push(pc.x + x * pw * s, pc.y + y * ph * mix(s0, mix(1, s1, 0.45) * s0, t) - 10 * t * t, pc.z + 1 + len * t); a.push(i / nu, t, q, 0); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = b + j * (nu + 1) + i; id.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } });
    const b = p.length / 3, e = 3.6; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(pc.x + x * ph * e * 0.6, pc.y + y * ph * e * 0.6, pc.z + 9); a.push(x * e * 0.6, y * e * 0.6, 9, 1); } id.push(b, b + 1, b + 2, b, b + 2, b + 3); const c = p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(g.x + x * 135, g.y + 58 + y * 120, g.z - 34); a.push(x, y, 9, 2); } id.push(c, c + 1, c + 2, c, c + 2, c + 3);
    const quad = (x, y, z, w, h, t, sd) => { const c = p.length / 3; for (const [a0, b0] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x + a0 * w, y + b0 * h, z); a.push(a0, b0, sd, t); } id.push(c, c + 1, c + 2, c, c + 2, c + 3); };
    if (gl) { for (const e of [-1, 1]) quad(g.x + e * 33.5, g.y + 20, g.z + 28.5, 9, 13, 3, e * 3 + 5); quad(g.x - 24, g.y + 21, g.z + 21, 74, 9, 4, 1); quad(g.x + 30, g.y + 50, g.z + 22, 58, 7, 4, 2); quad(g.x + 6, g.y + 2, g.z + 46, 92, 9, 4, 3); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); rg.setAttribute('aW', new THREE.Float32BufferAttribute(a, 4)); rg.setIndex(id); rg.computeBoundingSphere();
    out.rays = mesh(rg, shader(G, { ...ADD, side: THREE.DoubleSide, uniforms: uni2, vertexShader: 'attribute vec4 aW; varying vec4 vW; varying vec3 vP; uniform float uOpen; void main(){ vW=aW; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); if(aW.w<.5&&uOpen<.05) gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: RAYS }), scene, { recv: false, order: 7 }); out.tris += id.length / 3; }

  let target = 0, k = 1.1;
  out.gate = { get open() { return uOpen.value; }, target: 0, setOpen(v, secs) { target = Math.max(0, Math.min(1, v)); this.target = target; k = secs === 0 ? 1e6 : secs ? 3 / secs : 1.1; if (secs === 0) uOpen.value = target; }, pos: new THREE.Vector3(g.x, g.y, g.z), portalCenter: pc, portalSize: { w: pw * 2, h: ph * 2 }, uniforms: uni2, frame, portal };
  return { update(dt) { const o = uOpen.value, d = target - o; uOpen.value = Math.abs(d) < 1e-3 ? target : o + d * (1 - Math.exp(-dt * k)); uni2.uSurge.value += (Math.min(1, Math.abs(d) * 3) - uni2.uSurge.value) * (1 - Math.exp(-dt * 2)); const cz = G.camera.position.z, vis = cz < -150; portal.visible = vis; if (frame.isMesh) frame.visible = vis; base.visible = cz < -484; far.visible = vis && !base.visible; out.rays.visible = vis; } };
}

const GATE_GLOW = /* glsl */`{ vec3 e=totalEmissiveRadiance; float ms=max(e.r,max(e.g,e.b)), h=vLP.y/110., foot=smoothstep(.10,.16,h); ms=pow(ms,1.5)*foot; float fr=max(uWake*.55,uOpenG*1.7), on=smoothstep(fr+.02,fr-.14,h)*step(.01,fr);
  float br=.5+.5*sin(uTime*.55-h*9.); vec3 gold=vec3(1.,.66,.26), hot=mix(gold,vec3(.80,.72,1.6),smoothstep(.3,1.,uOpenG));
  totalEmissiveRadiance=ms*(gold*(.10+.16*br)+hot*on*(.35+1.1*uWake*.5+3.*uOpenG)*(.8+.35*br)); }`;
const PORTAL = /* glsl */`
varying vec2 vU; varying vec3 vP; uniform float uOpen,uSurge; uniform sampler2D uSdf; uniform vec3 uPortal; uniform vec4 uPSize;
vec3 spec(float t){ vec3 s=clamp(vec3(.6,.45,.65)+.6*cos(6.2831*(t+vec3(.02,.36,.68))),0.,2.); return mix(s,vec3(.55,.60,1.25),.45); }
vec3 sf(vec2 p,float seed){ vec2 g=floor(p),f=fract(p)-.5; vec2 h=h22(g+seed); float r=length(f-(h-.5)*.6),b=pow(h21(g*1.7+seed),7.); return mix(vec3(.55,.8,1.),vec3(1.,.75,.95),h.x)*b*(exp(-r*r*420.)*7.+exp(-r*r*40.)*.22); }
void main(){
  vec2 sd=texture(uSdf,vU).rg; if(sd.g<.5) discard; float d=sd.r; vec2 p=(vP.xy-uPortal.xy)/uPSize.y; float asp=uPSize.x/uPSize.y; vec3 V=normalize(vP-cameraPosition); float t=uTime;
  // refractive ripples running out from the seam
  float rad=length(p*vec2(1.6,1.)); float rip=sin(rad*26.-t*3.2)*exp(-rad*1.1)+.6*sin(rad*61.-t*6.1+p.x*9.)*exp(-rad*2.); float nz=fb(p*3.1+vec2(0.,-t*.10)); vec2 q=p+(vec2(nz,fb(p*3.1+7.+t*.08))-.5)*.16*(.4+uOpen)+normalize(p+1e-4)*rip*.018*(uOpen+.3*uSurge);
  // tear: a lens that opens from a hairline
  float wob=(vn(vec2(p.y*5.,t*.35))-.5)*.05+(vn(vec2(p.y*17.,t*.9))-.5)*.016; float hw=mix(.004,asp*1.7,uOpen*uOpen*(3.-2.*uOpen))*(1.-.35*p.y*p.y)*smoothstep(1.02,.80,abs(p.y)); float sx=abs(p.x+wob*(1.-uOpen)*1.2); float inn=smoothstep(hw+.012+.05*uOpen,hw-.02*uOpen,sx);
  // sealed face: black glass that remembers stars
  vec3 col=vec3(.006,.007,.016)+vec3(.05,.035,.12)*pow(nz,2.)*(.6+uWake)+sf(q*9.+V.xy*2.,3.)*.10*(1.+2.*uWake); float ring=abs(fract(rad*3.-t*.05)-.5); col+=vec3(.12,.10,.30)*smoothstep(.03,.0,ring)*.10*(1.+3.*uWake)*smoothstep(1.2,.2,rad);
  float seam=.0035/(sx+.0035); float pl=.75+.25*sin(t*.9)+.35*sin(t*2.3+p.y*6.)*uWake; float en=(.22+.95*uWake+.8*uRift+3.*uSurge)*(1.-smoothstep(.75,1.,abs(p.y))); col+=mix(vec3(.62,.42,1.5),vec3(1.,.95,1.3),seam*seam)*(seam*2.4+exp(-sx*13.)*.16)*en*pl;
  // tunnel: layered starfields rushing outward, seen with parallax through moving liquid
  if(uOpen>.002){ vec3 tn=vec3(0.); vec2 par=V.xy/max(-V.z,.2); float a=atan(q.y,q.x*1.5); vec2 sw=q; float sr=length(sw); float ta=.55*exp(-sr*1.2)*sin(t*.15)+t*.03; sw=mat2(cos(ta),-sin(ta),sin(ta),cos(ta))*sw;
    for(int i=0;i<6;i++){ float z=fract(float(i)*.1667+t*.05); float sc=mix(11.,1.1,z); vec2 u=(sw+par*(1.-z)*1.2)*sc; tn+=sf(u*1.6+float(i)*13.,float(i)*3.1)*sin(3.1416*z)*1.7; }
    float neb=fb(sw*2.2+vec2(t*.05,-t*.11)+nz*1.3),neb2=fb(vec2(a*1.6+sr*2.5-t*.12,log(sr+.05)*2.2-t*.35)); vec3 nc=mix(vec3(.05,.10,.42),vec3(.62,.16,.95),neb)*pow(neb,2.2)*1.9+vec3(.10,.60,1.0)*pow(neb2,3.4)*2.0; nc*=.35+1.3*smoothstep(.25,.75,fb(vec2(a*3.2-t*.05,sr*3.-t*.4))); tn+=nc*(.22+.95*smoothstep(.15,1.1,sr));
    float core=exp(-sr*sr*7.); tn+=vec3(1.,.93,1.25)*exp(-sr*sr*70.)*(2.6+.6*sin(t*.7)+3.*uSurge)+vec3(.35,.45,1.3)*core*.16; tn+=vec3(.8,.9,1.4)*max(0.,rip)*.10*smoothstep(1.4,.1,sr);
    col=mix(col,tn,inn); float lip=exp(-abs(sx-hw)*mix(60.,16.,uOpen)); col+=spec(p.y*.35+nz*.5+t*.05)*lip*1.6*uOpen*(1.-uOpen*.5); }
  // spectral rim where the liquid meets the stone
  float rim=exp(-d*mix(26.,11.,uOpen)); float band=.6+.7*vn(vec2(atan(p.y,p.x)*7.,t*.6)); col+=spec(d*3.2+p.y*.5+t*.06)*rim*band*(.07+.2*uWake+1.5*uOpen+1.5*uSurge);
  vec3 vWPos=vP,outgoingLight=col; float keep=clamp(.35+uOpen,0.,1.); vec3 clean=col; ${HAZE} col=mix(outgoingLight,clean*exp(-distance(vP,cameraPosition)*.0008),keep*.75); gl_FragColor=vec4(col,1.);
}`;
const RAYS = /* glsl */`
varying vec4 vW; varying vec3 vP; uniform float uOpen,uSurge; uniform vec3 uPortal; uniform vec4 uPSize;
void main(){ float k=uOpen*uOpen*(1.+.8*uSurge); vec3 c;
  if(vW.w<.5){ float t=vW.y,u=vW.x*6.2831853; vec2 e=vec2(cos(u),sin(u)); float s=vn(e*5.+vW.z*7.+uTime*.05)*vn(e*13.-uTime*.07+vW.z)*2.6; s=smoothstep(.35,1.5,s+.2); vec3 n=normalize(cross(dFdx(vP),dFdy(vP))); float f=pow(abs(dot(n,normalize(cameraPosition-vP))),1.5); float a=s*pow(max(1.-t,0.),1.7)*smoothstep(0.,.05,t)*f*k; c=mix(vec3(.75,.85,1.5),vec3(.70,.35,1.3),t)*a*.30; }
  else if(vW.w>3.5){ // rags of cloud drifting across the guardians: nothing says size like weather
    vec2 q=vW.xy; float sd=vW.z; vec2 u=vec2(vP.x*.022+uTime*(.010+.004*sd)+sd*7.,vP.y*.075+sd*3.); float n=fb(u+.6*fb(u*1.9-uTime*.012)); float a=smoothstep(.36,.80,n)*pow(max(0.,1.-q.x*q.x),1.5)*pow(max(0.,1.-q.y*q.y),1.6); c=(uFogCol2*1.25+uRiftCol*uRift*.10+vec3(.35,.42,.9)*.22*k+vec3(1.,.5,.2)*.05*exp(-(abs(vP.x-uPortal.x)-33.)*(abs(vP.x-uPortal.x)-33.)*.0081))*a*.8; }
  else if(vW.w>2.5){ // fire bowl
    vec2 q=vW.xy; q.y+=.42; float t=uTime*1.5+vW.z*3.; float w=(vn(vec2(q.y*3.-t*1.9,vW.z))-.5)*(.25+q.y*.5); float r=abs(q.x+w)*(2.3+1.7*max(q.y,0.)); float body=smoothstep(.95,.1,r)*smoothstep(1.05,.05,q.y+.35*vn(vec2(q.x*7.,q.y*3.-t*2.6)))*smoothstep(-.22,.02,q.y); float glow=exp(-dot(q*vec2(1.7,1.4),q*vec2(1.7,1.4))*1.7)*smoothstep(1.,.6,abs(vW.x))*smoothstep(1.,.6,abs(vW.y)); c=vec3(1.,.36,.07)*body*2.6+vec3(1.,.78,.40)*body*body*3.*smoothstep(.5,.0,q.y)+vec3(1.,.42,.12)*glow*.20*(.9+.1*sin(t*5.)); }
  else if(vW.w>1.5){ vec2 q=vW.xy; float l=length(q*vec2(1.25,1.)); float an=atan(q.y,q.x); vec2 e=vec2(cos(an),sin(an)); float s=.7+.45*vn(e*6.+uTime*.03)+.25*vn(e*17.-uTime*.05); float cl=fb(q*3.+vec2(uTime*.01,0.)); float f=pow(max(0.,1.-l),1.7); c=(mix(uFogCol2*1.1,uRiftCol*.30,.35+.4*uRift)*(1.05+.7*uWake+.35*uRift)+vec3(.35,.4,1.0)*.16*k)*f*s*(.45+1.1*cl); }
  else { vec2 q=vW.xy; vec2 r2=q*vec2(uPSize.y/uPSize.x*.62,1.); float l=length(r2)+1e-3,an=atan(q.y,q.x); vec2 e=vec2(cos(an),sin(an)); float s=vn(e*4.+uTime*.06)*.6+vn(e*11.-uTime*.09)*.45+vn(e*27.+uTime*.13)*.25; s=smoothstep(.32,1.05,s); float fall=exp(-max(l-.75,0.)*2.3)*smoothstep(3.6,1.6,l)*mix(.35,1.,smoothstep(.5,1.,l)); c=mix(vec3(.60,.72,1.5),vec3(.60,.28,1.2),clamp(l*.6-.4,0.,1.))*fall*(.05+.95*s*s)*k*.26;
    float seam=exp(-abs(q.x)*9.)*smoothstep(1.35,.2,abs(q.y))+.35*exp(-length(q*vec2(1.7,1.))*2.4); c+=vec3(.42,.32,1.0)*seam*(.035+.16*uWake+.14*uRift+.5*uSurge)*(1.-.6*uOpen)*(.8+.2*sin(uTime*.9)); }
  if(vW.w<1.5||vW.w>3.5){ vec3 v=vP-cameraPosition; float kz=(uPortal.z-cameraPosition.z)/min(v.z,-1.); vec2 o=(cameraPosition.xy+v.xy*kz-uPortal.xy)/uPSize.xy; c*=1.-.85*uOpen*smoothstep(1.2,.8,length(o*vec2(1.,.92))); } // render: keep the light off the opening so whoever stands there reads as a shape
  gl_FragColor=vec4(c,0.); }`;
