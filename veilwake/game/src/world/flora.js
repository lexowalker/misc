// Everything that grows. geo.js builds shapes, mats.js the materials, place.js decides where, field.js draws only what the camera sees.
import * as THREE from 'three';
import * as K from './flora/geo.js';
import { makeMats } from './flora/mats.js';
import { Field } from './flora/field.js';
import { plantWorld } from './flora/place.js';

// Measure a model so colliders, gills and hanging points fit whatever geometry arrives. lo = a coarser level: only what survives there can carry moss.
function measure(g, kind, lo = g) {
  g.computeBoundingBox(); const p = g.attributes.position, n = g.attributes.normal, H = g.boundingBox.max.y, B = 24, cx = new Float32Array(B), cz = new Float32Array(B), ct = new Float32Array(B), rad = Array.from({ length: B }, () => []);
  const bin = y => Math.max(0, Math.min(B - 1, Math.floor(y / H * B))); for (let i = 0; i < p.count; i++) { const b = bin(p.getY(i)), x = p.getX(i), z = p.getZ(i); if (kind === 'tree' && Math.hypot(x, z) > H * .22) continue; cx[b] += x; cz[b] += z; ct[b]++; } for (let b = 0; b < B; b++) { cx[b] /= ct[b] || 1; cz[b] /= ct[b] || 1; }
  for (let i = 0; i < p.count; i++) { const b = bin(p.getY(i)); rad[b].push(Math.hypot(p.getX(i) - cx[b], p.getZ(i) - cz[b])); } const pct = (a, q) => a.length ? a.sort((u, v) => u - v)[Math.min(a.length - 1, a.length * q | 0)] : 0;
  const prof = y => { const b = bin(y); return { x: cx[b], z: cz[b], r: pct(rad[b], .45) || .5 }; }; const mid = kind === 'tree' ? [2, 3, 4] : [5, 7, 9]; const stem = Math.max(.1, mid.reduce((a, b) => a + (pct(rad[b], .6) || 0), 0) / 3);
  let cap = 0, gx = 0, gz = 0, gn = 0; for (let i = 0; i < p.count; i++) if (p.getY(i) > H * .55) { gx += p.getX(i); gz += p.getZ(i); gn++; } gx /= gn || 1; gz /= gn || 1; for (let i = 0; i < p.count; i++) if (p.getY(i) > H * .5) cap = Math.max(cap, Math.hypot(p.getX(i) - gx, p.getZ(i) - gz));
  const hang = [], gy = [], bark = [], base = [], roots = []; if (kind === 'tree') {
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), b = bin(y), ax = p.getX(i) - cx[b], az = p.getZ(i) - cz[b], d = Math.hypot(ax, az); if (y < H * .05) base.push(Math.hypot(p.getX(i), p.getZ(i))); else if (y > H * .07 && y < H * .27 && d < stem * 1.7 && d > stem * .6 && Math.abs(n.getY(i)) < .45 && (n.getX(i) * ax + n.getZ(i) * az) > 0) bark.push([p.getX(i), y, p.getZ(i), Math.atan2(n.getX(i), n.getZ(i))]); }
    // ridge of every big root: highest point per sector and ring, kept where it stands above its neighbours
    const A = 48, R0 = 1.7, DR = .5, NR = 7, top = new Float32Array(A * NR); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z), k = Math.floor((r - R0) / DR); if (y > H * .2 || k < 0 || k >= NR) continue; const a = Math.floor((Math.atan2(z, x) / (Math.PI * 2) + 1) * A) % A; top[k * A + a] = Math.max(top[k * A + a], y); }
    for (let k = 0; k < NR; k++) for (let a = 0; a < A; a++) { const y = top[k * A + a]; if (y < .16) continue; const l = Math.max(top[k * A + (a + A - 1) % A], top[k * A + (a + A - 2) % A]), r = Math.max(top[k * A + (a + 1) % A], top[k * A + (a + 2) % A]); if (y < l || y <= r) continue; const q = (a + .5) / A * Math.PI * 2, d = R0 + (k + .5) * DR; roots.push([Math.cos(q) * d, Math.sin(q) * d, y]); }
  }
  const P = lo.attributes.position, N = lo.attributes.normal; for (let i = 0; i < P.count; i++) { const y = P.getY(i), d = Math.hypot(P.getX(i) - gx, P.getZ(i) - gz); if (kind === 'tree') { if (y > H * .42 && y < H * .86 && N.getY(i) < -.35) hang.push([P.getX(i), y, P.getZ(i)]); } else if (y > H * .45 && N.getY(i) < -.3 && d > cap * .32 && d < cap * .95) { hang.push([P.getX(i), y, P.getZ(i)]); gy.push(y); } }
  return { H, stem, cap: cap || 1, cx: gx, cz: gz, gillY: gy.length ? pct(gy, .5) : H * .7, hang, prof, bark, roots, low: pct(rad[bin(H * .07)], .75) || stem * 1.4, flare: pct(base, .93) || stem * 2.2 };
}
export async function init(G) {
  if (!G.mat?.lit || !G.scene) return {}; const A = G.assets, get = n => A?.model(n) ?? null, noT = g => { g.setAttribute('uv', g.attributes.uv || new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };
  const names = ['tree', 'mushroom', 'fan', 'bulbs', 'boulder'], LV = K.lodSet(await get('flora_lods')), got = Object.fromEntries(await Promise.all(names.map(async n => [n, K.meshOf(await get(n))]))), t0 = performance.now();
  for (const n of names) if (got[n] && LV[n + '_0']) got[n].geo = LV[n + '_0']; const lv = (n, i, make) => LV[`${n}_${i}`] || make(); // offline levels, or runtime ones when that file is missing
  const src = (n, make) => got[n] || { geo: noT(make()), mat: null }, tree = src('tree', K.standInTree), mush = src('mushroom', K.standInMushroom), fan = src('fan', K.standInFan), bulbs = src('bulbs', K.standInBulbs), boulder = src('boulder', K.standInBoulder);
  if (!boulder.geo.index) boulder.geo.setIndex(Array.from({ length: boulder.geo.attributes.position.count }, (_, i) => i));
  const M = makeMats(G, got.tree), kit = { tree: (tree.geo.computeBoundingBox(), measure(tree.geo, 'tree', LV.tree_2)), mush: measure(mush.geo, 'mushroom', LV.mushroom_2) };
  const mFan = M.fan(fan.mat), mBulb = M.bulbs(bulbs.mat), mB = M.boulder(boulder.mat), mMush = M.mushroom(LV.mushroom_0 ? mush.mat : null, kit.mush), treeL = lv('tree', 2, () => K.treeLod(tree.geo, 2400)), mushL = lv('mushroom', 2, () => K.autoLod(mush.geo, 1500));
  const P = (hi, lo, to, o = {}) => ({ lods: lo ? [{ geo: hi, mat: M.plant, to }, { geo: lo, mat: M.plant }] : [{ geo: hi, mat: M.plant }], ...o });
  const F = {};
  const def = (n, o) => F[n] = new Field(n, o);
  def('tree', { lods: [{ geo: tree.geo, mat: M.tree, to: 10, cap: 2 }, { geo: lv('tree', 1, () => K.treeLod(tree.geo, 6000)), mat: M.tree, to: 17, cap: 6 }, { geo: treeL, mat: M.tree, to: 28, max: 40 }, { geo: lv('tree', 3, () => K.autoLod(treeL, 560)), mat: M.tree, max: 160 }], range: 50, r: kit.tree.H * .62, cy: kit.tree.H * .5, shadow: lv('tree', 's', () => K.treeLod(tree.geo, 640)), shadowRange: 30 });
  def('canopy', { lods: [{ geo: K.canopy({ cards: 44 }), mat: M.leaf, to: 20 }, { geo: K.canopy({ cards: 34, segs: 3, bend: false }), mat: M.leaf }], range: 64, r: 7, cy: 0, order: 1, shadow: K.canopy({ cards: 14, segs: 2, solid: true }), shadowRange: 26 });
  def('grass', P(K.grassPatch({ blades: 26, w: .034 }), K.grassPatch({ seed: 5, blades: 11, w: .075, segs: 1 }), 10, { range: 42, r: .9, cy: .4 }));
  def('fgrass', P(K.grassPatch({ seed: 31, blades: 24, h: [.3, .95], c0: [.008, .03, .028], c1: [.03, .12, .11], e1: 1.7, range: 58 }), K.grassPatch({ seed: 32, blades: 10, w: .075, segs: 1, c0: [.008, .03, .028], c1: [.03, .12, .11], e1: 1.5, range: 58 }), 13, { range: 58, r: .9, cy: .4 }));
  def('fern', P(K.fern({}), K.fern({ simple: true }), 10, { range: 36, r: 1.1, cy: .4 }));
  def('fungi', P(K.shroomlets({}), K.shroomlets({ sides: 4, n: 3, size: .5, lo: true }), 9, { range: 50, r: .7, cy: .2 }));
  def('bracket', P(K.brackets({}), null, 0, { range: 60, r: .9, cy: .6 }));
  def('flower', P(K.flower({ stems: 3 }), K.flower({ stems: 2, segs: 2, rings: [[5, .2, .13, .5]], leaves: 1 }), 11, { range: 42, r: .7, cy: .3 }));
  def('moss', P(K.strands({ n: 16, w: .035, leafy: 11, c1: [.035, .075, .03], e1: .15 }), K.strands({ n: 9, w: .08, segs: 2, e1: .15 }), 16, { range: 62, r: 2.6, cy: -1.5 }));
  def('drip', P(K.strands({ seed: 18, n: 9, spread: .5, w: .024, len: [.8, 2.8], beads: 6, segs: 4, c1: [.05, .12, .09], e0: .1, e1: .8, range: 50 }), K.strands({ seed: 18, n: 7, spread: .5, w: .05, len: [.8, 2.8], beads: 0, segs: 3, c1: [.05, .12, .09], e0: .1, e1: 1.5, range: 50 }), 13, { range: 50, r: 2.2, cy: -1.3 }));
  def('tendril', P(K.strands({ seed: 28, n: 5, spread: .55, w: .05, len: [3.5, 7], beads: 6, segs: 7, c0: [.05, .08, .1], c1: [.1, .2, .2], e0: .25, e1: 1.1, range: 105, sway: .035 }), K.strands({ seed: 28, n: 4, spread: .55, w: .10, len: [3.5, 7], beads: 0, segs: 3, c0: [.05, .08, .1], c1: [.1, .2, .2], e0: .4, e1: 1.6, range: 105, sway: .035 }), 24, { range: 105, r: 4, cy: -3 }));
  def('pod', P(K.podVine({}), K.podVine({ lo: true, pods: 7 }), 15, { range: 75, r: 3.6, cy: -2.6 }));
  def('reeds', P(K.reeds({}), K.reeds({ simple: true, n: 6 }), 18, { range: 70, r: 1.5, cy: 1.1 }));
  def('lily', P(K.lilypads({}), K.lilypads({ segs: 6, n: 4 }), 22, { range: 90, r: 2.4, cy: 0 }));
  def('lotus', P(K.flower({ seed: 41, stem: .02, stems: 1, leaves: 0, rings: [[8, .34, .17, .22], [7, .29, .15, .62], [5, .22, .12, 1.0]], closed: 1.28, pc: [.4, .32, .34], pe: [.10, .75], he: 4.5, range: 90 }), K.flower({ seed: 42, stem: .02, leaves: 0, segs: 2, rings: [[6, .34, .24, .3], [4, .26, .2, .9]], pe: [.2, .8], he: 4.5, range: 90 }), 20, { range: 90, r: .5, cy: .2 }));
  def('crystal', P(K.crystals({}), null, 0, { range: 60, r: .8, cy: .4 }));
  def('star', P(K.flower({ seed: 51, stem: .05, stems: 4, spread: .5, leaves: 0, segs: 2, rings: [[5, .17, .07, .18]], closed: 1.2, pc: [.5, .46, .36], pe: [.3, 1.2], he: 3.2, heart: [1, .85, .5], range: 50 }), null, 0, { range: 50, r: .8, cy: .1 }));
  def('boulder', { lods: [{ geo: boulder.geo, mat: mB, to: 9, cap: 1 }, { geo: lv('boulder', 1, () => K.autoLod(boulder.geo, 1200)), mat: mB, to: 18, max: 10 }, { geo: lv('boulder', 2, () => K.autoLod(boulder.geo, 260)), mat: mB }], range: 75, r: 1.5, cy: .5 });
  // levels go by apparent size (sp 1): a 40 m giant at 90 m keeps what a 4 m one has at 9 m
  const mushFar = lv('mushroom', 4, () => K.autoLod(mushL, 150)); def('mush', { lods: [{ geo: mush.geo, mat: mMush, to: 13, cap: 2 }, { geo: lv('mushroom', 1, () => K.autoLod(mush.geo, 5200)), mat: mMush, to: 24, cap: 5 }, { geo: mushL, mat: mMush, to: 46, max: 48 }, { geo: lv('mushroom', 3, () => K.autoLod(mushL, 400)), mat: mMush, to: 95 }, { geo: mushFar, mat: mMush }], cut: 420, range: 230, r: Math.max(kit.mush.H * .55, kit.mush.cap), cy: kit.mush.H * .55, sp: 1, shadow: mushFar, shadowRange: 26 });
  def('fan', { lods: [{ geo: fan.geo, mat: mFan, to: 7, cap: 1 }, { geo: lv('fan', 1, () => K.autoLod(fan.geo, 900)), mat: mFan, to: 20, max: 12 }, { geo: lv('fan', 2, () => K.autoLod(fan.geo, 220)), mat: mFan }], range: 95, r: 1.4, cy: 1.1 });
  def('bulbs', { lods: [{ geo: bulbs.geo, mat: mBulb, to: 7, cap: 1 }, { geo: lv('bulbs', 1, () => K.autoLod(bulbs.geo, 900)), mat: mBulb, to: 15, max: 12 }, { geo: lv('bulbs', 2, () => K.autoLod(bulbs.geo, 220)), mat: mBulb }], range: 100, r: .8, cy: .5 });
  { const g = new THREE.PlaneGeometry(2, 1, 1, 1); g.translate(0, .5, 0); def('shaft', { lods: [{ geo: g, mat: M.shaft }], range: 75, r: 11, cy: 10, receive: false, order: 5 }); }
  const t1 = performance.now(), world = plantWorld(G, F, kit), t2 = performance.now(), fields = Object.values(F); let total = 0; const counts = {}; for (const f of fields) { counts[f.name] = f.items.length; total += f.items.length; f.finish(G.scene); }
  const LATE = new Set(['offer', 'dawn', 'end', 'day']); // chapters two and three on the platform: the root pass lies 350 m behind, in the mist
  const rootMeshes = world.roots.filter(Boolean).map(b => { const m = new THREE.Mesh(b.build({ plant: false, uv: true }), M.bark); m.name = 'flora:roots'; m.receiveShadow = true; m.castShadow = m.geometry.boundingSphere.center.z > -128; m.matrixAutoUpdate = false; G.scene.add(m); return m; });
  // view state shared by all fields, refreshed after the camera has moved. Rebuilds are spread out unless the view jumped.
  const c = { x: 0, y: 0, z: 0, fx: 0, fy: 0, fz: -1, rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, tx: 1, ty: 1 }, v = new THREE.Vector3(); let hidden = false, next = 0, px = 1e9, pz = 1e9; const S = { rebuilds: 0, total, counts, lights: world.lights, tris() { let a = 0, d = 0, sh = 0; for (const f of fields) { f.lods.forEach((l, i) => { if (l.n) { d++; a += l.n * l.m.geometry.index.count / 3; } }); if (f.sh?.n) { d++; sh += f.sh.n * f.sh.m.geometry.index.count / 3; } } const r = {}; for (const f of fields) r[f.name] = f.lods.map(l => l.n * l.m.geometry.index.count / 3 | 0).join('+') + (f.sh ? ' s' + (f.sh.n * f.sh.m.geometry.index.count / 3 | 0) : ''); const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(G.camera.projectionMatrix, G.camera.matrixWorldInverse)); r.roots = ''; for (const m of rootMeshes) if (m.visible && fr.intersectsObject(m)) { d++; const t = m.geometry.index.count / 3; a += t; r.roots += '+' + t; } return { colour: a | 0, shadow: sh | 0, draws: d, by: r }; }, lod: () => Object.fromEntries(fields.map(f => [f.name, f.lods.map(l => l.n)])) };
  function endFrame() {
    const cam = G.camera; cam.updateMatrixWorld(); const e = cam.matrixWorld.elements; c.x = e[12]; c.y = e[13]; c.z = e[14]; c.rx = e[0]; c.ry = e[1]; c.rz = e[2]; c.ux = e[4]; c.uy = e[5]; c.uz = e[6]; c.fx = -e[8]; c.fy = -e[9]; c.fz = -e[10]; c.ty = Math.tan(cam.fov * Math.PI / 360); c.tx = c.ty * cam.aspect;
    const jump = (c.x - px) ** 2 + (c.z - pz) ** 2 > 36; px = c.x; pz = c.z; let left = jump ? 1e3 : 9; const late = c.z < -470 && LATE.has(G.story?.beat); for (const m of rootMeshes) { const z = m.geometry.boundingSphere.center.z; m.visible = !hidden && !late && (c.y > 26 || Math.abs(z - c.z) < (z < -128 ? 62 : 100)); }
    for (let k = 0; k < fields.length && left > 0; k++) { const f = fields[next]; next = (next + 1) % fields.length; if (f.n && (jump || f.stale(c))) { f.rebuild(c, 1); S.rebuilds++; left--; } }
  }
  G.flora = { stats: S, fields: F, giants: world.giants, mats: M, kit, rootMeshes, setVisible(on) { hidden = !on; for (const f of fields) for (const l of f.lods) l.m.material && (l.m.layers.mask = on ? 1 : 0); for (const m of rootMeshes) m.visible = on; } };
  if (G.params?.dev || G.params?.manual) console.log('[flora]', total, 'plants', world.lights, 'lights', 'shapes', Math.round(t1 - t0), 'place', Math.round(t2 - t1), 'total', Math.round(performance.now() - t0), JSON.stringify(counts), JSON.stringify({ tree: +kit.tree.stem.toFixed(2), flare: +kit.tree.flare.toFixed(2), cap: +kit.mush.cap.toFixed(2), gill: +kit.mush.gillY.toFixed(2), mstem: +kit.mush.stem.toFixed(2) }));
  return { endFrame };
}
