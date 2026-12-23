// The visible hero: model, clip blending and the procedural layers on top. Reads G.player (P), owns no gameplay state.
// Pipeline per frame: restore bones -> AnimationMixer (all clip times are set by hand, so walk and run share one stride phase) -> pose layers for clips that do not
// exist -> twirl, spine lean, breathing -> hips and foot IK on slopes -> head look-at -> done. World rotations are worked out in the hero's own space (x left, y up, z forward).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp } from '../core/noise.js';
export const LOOK = { key: 0.52, rim: 1.5, lantern: 1, wings: 1, env: 1.7 }; // his own light, on top of the world's
const damp = (r, dt) => 1 - Math.exp(-r * dt), sm = t => { t = clamp(t); return t * t * (3 - 2 * t); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const BONES = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftShoulder', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightShoulder', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot', 'LeftToeBase', 'RightToeBase'];
const CHILD = { LeftArm: 'LeftForeArm', LeftForeArm: 'LeftHand', RightArm: 'RightForeArm', RightForeArm: 'RightHand', LeftUpLeg: 'LeftLeg', LeftLeg: 'LeftFoot', RightUpLeg: 'RightLeg', RightLeg: 'RightFoot', Spine: 'Spine2' };
// Poses as limb directions (hero space). bend: spine pitch in rad (+ forward), head: head pitch, up: only the arms and chest, dur: default length of a one-shot, loop
const SWING = [['LeftUpLeg', 1], ['RightUpLeg', 1], ['LeftArm', 0.8], ['RightArm', 0.8]];
const POSES = {
  jump: { LeftArm: [.55, .05, .8], LeftForeArm: [.15, .75, .65], RightArm: [-.6, -.62, -.5], RightForeArm: [-.45, -.7, .25], LeftUpLeg: [.1, -1, -.38], LeftLeg: [.05, -.72, -.7], RightUpLeg: [-.1, -.42, .9], RightLeg: [-.06, -1, -.25], bend: .1, head: -.12 },
  fall: { LeftArm: [.92, .22, -.12], LeftForeArm: [.72, .62, .22], RightArm: [-.9, .3, .1], RightForeArm: [-.7, .6, .35], LeftUpLeg: [.16, -.86, .45], LeftLeg: [.1, -.88, -.45], RightUpLeg: [-.13, -1, .04], RightLeg: [-.08, -.78, -.62], bend: .12, head: .16 },
  glide: { LeftArm: [.93, .2, -.14], LeftForeArm: [.97, .08, -.12], RightArm: [-.93, .2, -.14], RightForeArm: [-.97, .08, -.12], LeftUpLeg: [.09, -1, -.1], LeftLeg: [.05, -1, -.2], RightUpLeg: [-.08, -1, .1], RightLeg: [-.05, -.93, -.38], bend: -.16, head: -.5, dur: 9 },
  land: { LeftArm: [.72, -.62, -.2], LeftForeArm: [.5, -.55, .5], RightArm: [-.75, -.55, -.1], RightForeArm: [-.5, -.5, .6], LeftUpLeg: [.24, -.62, .78], LeftLeg: [.06, -.8, -.6], RightUpLeg: [-.26, -.78, .5], RightLeg: [-.06, -.72, -.7], bend: .5, head: -.35, dur: .4, plant: 1 },
  attune: { LeftArm: [.62, -.55, .4], LeftForeArm: [.5, .1, .85], RightArm: [-.34, .02, .95], RightForeArm: [-.1, .5, .86], bend: -.08, head: -.1, dur: .95, up: 1 },
  look: { LeftArm: [.42, -.9, .02], LeftForeArm: [.3, -.86, .32], RightArm: [-.42, -.9, .02], RightForeArm: [-.3, -.88, .3], bend: -.13, head: -.42, dur: 3 },
  kneel: { LeftArm: [.34, -.8, .42], LeftForeArm: [-.2, -.42, .85], RightArm: [-.36, -.9, .12], RightForeArm: [-.16, -.92, .35], LeftUpLeg: [.2, -.12, 1], LeftLeg: [.02, -1, -.08], RightUpLeg: [-.14, -1, .08], RightLeg: [-.04, -.18, -1], bend: .34, head: .3, dur: 3, plant: 1 },
  mantle: { LeftArm: [.35, -.35, .85], LeftForeArm: [.1, -.85, .5], RightArm: [-.35, -.35, .85], RightForeArm: [-.1, -.85, .5], LeftUpLeg: [.14, -.35, .92], LeftLeg: [.05, -.9, -.4], RightUpLeg: [-.1, -1, -.15], RightLeg: [-.06, -.8, -.6], bend: .5, head: -.35 },
  twirl: { LeftArm: [.9, .42, .05], LeftForeArm: [.72, .7, .1], RightArm: [-.95, -.05, .1], RightForeArm: [-.95, -.2, .25], LeftUpLeg: [.05, -1, .1], LeftLeg: [.02, -1, -.18], RightUpLeg: [-.06, -.7, .72], RightLeg: [.25, -.95, -.35], bend: -.05, head: -.15 },
  slide: { LeftArm: [.8, .2, -.4], LeftForeArm: [.7, .6, -.1], RightArm: [-.7, -.3, -.6], RightForeArm: [-.7, -.4, -.3], LeftUpLeg: [.14, -.4, .9], LeftLeg: [.04, -.75, .62], RightUpLeg: [-.14, -.6, .75], RightLeg: [-.04, -.85, -.5], bend: -.22, head: .1, plant: 1 },
  hang: { LeftArm: [.2, .97, .12], LeftForeArm: [.02, 1, .04], RightArm: [-.24, .96, .14], RightForeArm: [-.02, 1, .02], LeftUpLeg: [.1, -1, -.16], LeftLeg: [.05, -.86, -.5], RightUpLeg: [-.08, -.92, .3], RightLeg: [-.05, -.9, -.42], bend: -.1, head: -.32, dur: 9 },
  ride: { LeftArm: [.34, -.78, .52], LeftForeArm: [-.10, -.62, .78], RightArm: [-.80, -.20, .10], RightForeArm: [-.72, .30, .50], LeftUpLeg: [.42, -.34, .84], LeftLeg: [.02, -.92, -.39], RightUpLeg: [-.72, -.42, .55], RightLeg: [-.12, -.84, -.53], bend: .66, head: -.70, dur: 9, plant: 1 }, // low on both feet like on a board (each leg drops 1.26 thighs, so both soles stand), left hand by her crest, right arm free for the turns
  // chapters two and three. A pose may carry `b`: a second set of limb directions it sways to and fro with (sw: speed), so that nothing held for long stands still
  tend: { LeftArm: [.40, -.62, .55], LeftForeArm: [-.28, -.62, .62], RightArm: [-.22, -.18, .95], RightForeArm: [.02, .16, .98], LeftUpLeg: [.22, -.10, 1], LeftLeg: [.03, -1, -.06], RightUpLeg: [-.16, -1, .10], RightLeg: [-.05, -.16, -1], bend: .24, head: -.16, dur: 9, plant: 1 },
  give: { LeftArm: [.30, -.22, .92], LeftForeArm: [-.18, .20, .95], RightArm: [-.30, -.22, .92], RightForeArm: [.18, .20, .95], bend: .10, head: -.22, dur: 1.5, up: 1 },
  carry: { LeftArm: [.36, -.84, .40], LeftForeArm: [-.52, .22, .82], RightArm: [-.36, -.84, .40], RightForeArm: [.52, .22, .82], bend: .05, head: .20, dur: 9, up: 1 },
  shelter: { LeftArm: [.18, .34, .92], LeftForeArm: [-.93, .30, .18], RightArm: [-.52, -.82, .22], RightForeArm: [.55, -.18, .80], bend: .34, head: .26, dur: 9, up: 1 },
  reach: { LeftArm: [.36, .38, .86], LeftForeArm: [.02, .62, .78], RightArm: [-.36, .38, .86], RightForeArm: [-.02, .62, .78], bend: -.10, head: -.40, dur: 9, up: 1 },
  catch: { LeftArm: [.30, .62, .72], LeftForeArm: [-.22, .80, .55], RightArm: [-.30, .62, .72], RightForeArm: [.22, .80, .55], bend: -.16, head: -.55, dur: .5, up: 1 },
  swing: { LeftArm: [.78, .52, -.30], LeftForeArm: [.62, .74, -.10], RightArm: [-.82, .40, -.34], RightForeArm: [-.66, .70, -.05], LeftUpLeg: [.10, -.30, .95], LeftLeg: [.05, -.72, .55], RightUpLeg: [-.12, -.66, .74], RightLeg: [-.06, -.96, -.15], bend: -.26, head: -.10 },
  crouch: { LeftArm: [.44, -.80, .30], LeftForeArm: [.05, -.60, .80], RightArm: [-.44, -.80, .30], RightForeArm: [-.05, -.60, .80], LeftUpLeg: [.26, -.45, .86], LeftLeg: [.06, -.88, -.46], RightUpLeg: [-.26, -.60, .72], RightLeg: [-.06, -.80, -.60], bend: .42, head: -.30, dur: 9, plant: 1 },
  float: { LeftArm: [.88, .30, .20], LeftForeArm: [.78, .48, .38], RightArm: [-.86, .12, .28], RightForeArm: [-.80, .40, .42], LeftUpLeg: [.12, -.94, .22], LeftLeg: [.04, -.86, -.50], RightUpLeg: [-.12, -1, -.06], RightLeg: [-.05, -.92, -.36], bend: -.14, head: -.24, dur: 9 },
  wake: { dur: 2.8 },
};
export async function createBody(G, P) {
  const root = new THREE.Group(), tilt = new THREE.Group(), inner = new THREE.Group(); root.name = 'hero'; root.add(tilt); tilt.add(inner); G.scene.add(root); tilt.position.y = 0.95; inner.position.y = -0.95;
  const gltf = await G.assets?.model?.('hero'); if (!gltf) return fallback(G, P, root, tilt, inner);
  const model = gltf.scene; inner.add(model); model.updateMatrixWorld(true);
  // --- bones, whatever prefix the exporter used ---
  const B = {}, all = []; model.traverse(o => { if (o.isBone || /mixamorig/i.test(o.name)) { all.push(o); const n = o.name.replace(/^.*mixamorig\d*[:_]?/i, ''); if (BONES.includes(n) && !B[n]) B[n] = o; } });
  const rigged = !!(B.Hips && B.Spine && B.LeftUpLeg && B.RightUpLeg && B.LeftFoot && B.RightFoot); Object.assign(P.bones, { head: B.Head || null, handL: B.LeftHand || null, handR: B.RightHand || null, spine: B.Spine2 || B.Spine1 || B.Spine || null, hips: B.Hips || null });
  // --- material ---
  const V3 = (x = 0, y = 0, z = 0) => ({ value: new THREE.Vector3(x, y, z) }), H = { uEye: { value: 1 }, uSideK: { value: 1 }, uHairB: V3(), uHairF: V3(), uTailB: V3(), uTailF: V3(), uFlut: { value: new THREE.Vector4(0, 0, 0, 1) }, uKeyDir: V3(0, 1, 0), uKeyCol: V3(), uRimDir: V3(0, 1, 0), uRimCol: V3(), uLanPos: V3(), uLanCol: V3(), uWingPos: V3(), uWingCol: V3(), uFar: { value: 0 }, uSkD: { value: 0 }, uBnc: V3() }, meshes = []; let tris = 0;
  model.traverse(o => { if (!o.isMesh) return; meshes.push(o); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; if (!o.material.userData.vw) heroMat(G, o.material, H, !!o.geometry.attributes._fx); });
  // the shadow map cannot show more than 4 cm, so he casts it from a coarse index over the same vertices, appended behind the full one: 24 k triangles less in every shadow pass
  for (const o of meshes) { const g = o.geometry, ix = g.index, n = ix?.count || 0; if (n < 30000 || g.groups.length) continue; const P = g.attributes.position, c = .032, seen = new Map(), rep = new Uint32Array(P.count), tri = new Set(), low = [];
    for (let i = 0; i < P.count; i++) { const k = `${Math.floor(P.getX(i) / c)},${Math.floor(P.getY(i) / c)},${Math.floor(P.getZ(i) / c)}`; if (!seen.has(k)) seen.set(k, i); rep[i] = seen.get(k); }
    for (let i = 0; i < n; i += 3) { const a = rep[ix.getX(i)], b = rep[ix.getX(i + 1)], d = rep[ix.getX(i + 2)]; if (a === b || b === d || a === d) continue; const m = Math.min(a, b, d), k = m === a ? `${a},${b},${d}` : m === b ? `${b},${d},${a}` : `${d},${a},${b}`; if (tri.has(k)) continue; tri.add(k); low.push(a, b, d); }
    const all = new (P.count > 65535 ? Uint32Array : Uint16Array)(n + low.length); all.set(ix.array); all.set(low, n); g.setIndex(new THREE.BufferAttribute(all, 1)); g.setDrawRange(0, n); o.onBeforeShadow = () => g.setDrawRange(n, low.length); o.onAfterShadow = () => g.setDrawRange(0, n); H.shadowTris = low.length / 3; }
  // --- clips ---
  const files = [gltf.animations || []]; let an = null; try { an = G.assets.anim ? await G.assets.anim('hero') : null; if (!an) { const m = await G.assets.manifest?.(); if (m?.anim?.hero) an = await new GLTFLoader().loadAsync('./assets/anim/hero.glb'); } } catch (e) { console.warn('[hero] no clips', e); } if (an?.animations) files.unshift(an.animations);
  const byBone = {}; for (const b of all) byBone[b.name.replace(/^.*mixamorig\d*[:_]?/i, '')] = b.name;
  const mixer = new THREE.AnimationMixer(model), clips = {}, A = {}; const rest = {}; for (const b of all) rest[b.name] = { q: b.quaternion.clone(), p: b.position.clone() };
  if (rigged) for (const f of files) for (const c of f) { const n = c.name.toLowerCase().replace(/^.*[|:]/, ''); if (clips[n]) continue; clips[n] = tidy(c, n); }
  function tidy(src, n) { // rename tracks to this rig, drop scale tracks, take the travel out of the hips
    const c = src.clone(); c.name = n; c.tracks = c.tracks.filter(t => { const i = t.name.lastIndexOf('.'), prop = t.name.slice(i + 1), bn = t.name.slice(0, i).replace(/^.*mixamorig\d*[:_]?/i, ''); if (!byBone[bn] || prop === 'scale' || (prop === 'position' && bn !== 'Hips')) return false; t.name = byBone[bn] + '.' + prop; return true; });
    const h = c.tracks.find(t => t.name === byBone.Hips + '.position'); if (h) {
      const r = rest[byBone.Hips].p, up = new THREE.Vector3(0, 1, 0).applyQuaternion(B.Hips.parent.getWorldQuaternion(new THREE.Quaternion()).invert()), v = h.values, N = v.length / 3, k = new THREE.Vector3(), a = new THREE.Vector3(), z = new THREE.Vector3(), mean = new THREE.Vector3(), f = new THREE.Vector3(); up.normalize(); const H0 = r.dot(up);
      const s0 = f.fromArray(v, 0).dot(up) / H0, unit = s0 > 20 ? 0.01 : s0 < 0.05 ? 100 : 1; for (let i = 0; i < v.length; i++) v[i] *= unit; // clip authored in cm on a metre rig, or the reverse
      a.fromArray(v, 0); z.fromArray(v, v.length - 3); const T0 = h.times[0], TN = h.times[N - 1] - T0 || 1; for (let i = 0; i < N; i++) { k.fromArray(v, i * 3); const u = (h.times[i] - T0) / TN; k.x -= (z.x - a.x) * u; k.y -= (z.y - a.y) * u; k.z -= (z.z - a.z) * u; k.addScaledVector(up, z.clone().sub(a).dot(up) * u); k.toArray(v, i * 3); mean.add(k); } mean.multiplyScalar(1 / N); const mu = mean.dot(up);
      const air = /jump|fall|glide/.test(n); for (let i = 0; i < N; i++) { k.fromArray(v, i * 3); let y = k.dot(up); k.addScaledVector(up, -y); k.sub(mean).addScaledVector(up, mu); k.add(r).addScaledVector(up, -H0); if (air) y = n === 'jump' ? clamp(y, H0 * 0.72, H0) : H0 + (y - mu); k.addScaledVector(up, y); k.toArray(v, i * 3); }
    } return c;
  }
  const act = n => { if (!A[n] && clips[n]) { const a = A[n] = mixer.clipAction(clips[n]); a.play(); a.setEffectiveWeight(0); a.enabled = true; } return A[n]; }; for (const n in clips) act(n);
  // upper body only version of attune, so he can open his hand while running
  let attuneUp = null; if (clips.attune) { const c = clips.attune.clone(); c.name = 'attune_up'; c.tracks = c.tracks.filter(t => /Spine1|Spine2|Neck|Head|Shoulder|Arm|Hand/.test(t.name)); attuneUp = mixer.clipAction(c); attuneUp.play(); attuneUp.setEffectiveWeight(0); }

  // --- small rotation kit in hero space ---
  const q0 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), qd = new THREE.Quaternion(), v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), I4 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const wq = (b, out) => { out.copy(b.quaternion); for (let p = b.parent; p && p !== inner; p = p.parent) out.premultiply(p.quaternion); return out; };
  const setWq = (b, q) => { wq(b.parent, q2); b.quaternion.copy(q2.invert().multiply(q)); };
  const rot = (n, axis, ang) => { const b = B[n]; if (!b || Math.abs(ang) < 1e-4) return; wq(b, q0); q0.premultiply(q1.setFromAxisAngle(axis, ang)); setWq(b, q0); };
  const aim = (n, x, y, z, w) => { const b = B[n], c = B[CHILD[n]]; if (!b || !c || w <= 0.001) return; wq(b, q0); v0.copy(c.position).normalize().applyQuaternion(q0); v1.set(x, y, z).normalize(); qd.setFromUnitVectors(v0, v1); if (w < 1) qd.slerp(I4, 1 - w); q0.premultiply(qd); setWq(b, q0); };
  const hp = (b, out) => { out.copy(b.position); for (let p = b.parent; p && p !== inner; p = p.parent) out.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position); return out; }; // position in hero space
  const hipsUp = new THREE.Vector3(); if (rigged) { wq(B.Hips.parent, q0).invert(); hipsUp.set(0, 1, 0).applyQuaternion(q0); let s = 1; for (let p = B.Hips.parent; p && p !== inner; p = p.parent) s *= p.scale.x; hipsUp.multiplyScalar(1 / s); }
  const bindQ = { Head: new THREE.Quaternion(), Hips: new THREE.Quaternion() }, chestQ = new THREE.Quaternion(); if (rigged) { for (const n in bindQ) if (B[n]) wq(B[n], bindQ[n]).invert(); wq(B.Spine2 || B.Spine, chestQ).invert(); } // measured before any clip has touched the bones
  const footRest = rigged ? Math.min(hp(B.LeftFoot, v0).y, hp(B.RightFoot, v1).y) : 0.08, touched = rigged ? BONES.map(n => B[n]).filter(Boolean) : [], clean = touched.map(b => b.quaternion.clone()), cleanHip = rigged ? B.Hips.position.clone() : null;
  function pose(p, w, up = false) { if (w <= 0.002) return; if (p.bend) { rot('Spine', X, p.bend * w * 0.5); rot('Spine1', X, p.bend * w * 0.5); } if (p.head) rot('Neck', X, p.head * w * 0.5), rot('Head', X, p.head * w * 0.5); for (const n in CHILD) { const d = p[n]; if (d && !(up && /Leg/.test(n))) aim(n, d[0], d[1], d[2], w); } }

  // --- natural speed and foot phase of walk and run, measured from the clips themselves ---
  const gait = { walk: { v: 1.5, d: 1.05, off: 0 }, run: { v: 4.6, d: 0.72, off: 0 } };
  if (rigged) for (const n of ['walk', 'run']) { const a = A[n]; if (!a) continue; const D = clips[n].duration, N = 40, zs = [], ys = []; a.setEffectiveWeight(1); for (let i = 0; i < N; i++) { a.time = D * i / N; mixer.update(0); hp(B.LeftFoot, v0); zs.push(v0.z); ys.push(v0.y); } a.setEffectiveWeight(0);
    const lo = Math.min(...ys), hi = Math.max(...ys); let s = 0, c = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N, dz = (zs[i] - zs[j]) / (D / N); if (dz > 0 && ys[i] < lo + (hi - lo) * 0.25) { s += dz; c++; } } gait[n].d = D; gait[n].v = clamp(c ? s / c : gait[n].v, n === 'walk' ? 0.8 : 2.6, n === 'walk' ? 2.4 : 7); gait[n].off = zs.indexOf(Math.max(...zs)) / N; } // phase 0 = left foot furthest forward

  // --- state ---
  const W = { idle: 1, walk: 0, run: 0, jump: 0, fall: 0, glide: 0, land: 0, mantle: 0, slide: 0 }, TM = { idle: 0, jump: 0, fall: 0, glide: 0, land: 0 }, tgt = { ...W }; let phase = 0, landK = 0, landT = 9, landHard = 0, twirl = 1, squat = 0, attT = 9, attK = 0, mantleT = 0, hitK = 0, lookY = 0, lookP = 0, lookW = 0, ikL = 0, ikR = 0, hipOff = 0, blink = 0, idleT = 0, tm = 0, lastFoot = 0;
  let over = null; const dying = []; // full body override (cinematics), plus the ones fading out
  let ua = null, ub = null, swingW = 0, rideB = 0; const ACTS = new Set(['carry', 'shelter', 'reach', 'catch', 'give']); // upper body while the legs go on
  const upQ = new THREE.Quaternion(), upV = new THREE.Vector3(), upW = new THREE.Quaternion();
  const api = {
    root, meshes, tris, clips, gait, has: n => !!clips[n],
    playAnim(name, o = {}) { if (over?.name === name && !over.out) { over.o.hold = o.hold ?? over.o.hold; return; } if (over) { over.out = o.fade ?? 0.3; dying.push(over); } if (!clips[name] && !POSES[name]) { over = null; return; } over = { name, o: { ...o }, t: 0, w: (o.fade ?? 0.3) <= 0 ? 1 : 0, fade: Math.max(0.001, o.fade ?? 0.3), dur: clips[name]?.duration || POSES[name].dur || 1.5, out: 0 }; },
    act(name, { fade = 0.3, secs = 0, then = null } = {}) { if (!name) { if (ua) { ub = ua; ua = null; ub.fade = fade; } return; } if (!ACTS.has(name)) return; if (ua?.name === name) { ua.secs = secs; ua.t = 0; ua.then = then; return; } ub = ua || ub; if (ub) ub.fade = fade; ua = { name, w: 0, t: 0, fade: Math.max(0.05, fade), secs, then }; }, get acting() { return ua?.name || null; },
    stopAnim(f = 0.35) { if (over) { over.out = Math.max(0.01, f); dying.push(over); over = null; } },
    reset() { over = null; ua = ub = null; swingW = 0; dying.length = 0; for (const k in W) W[k] = k === 'idle' ? 1 : 0; landK = squat = attK = hitK = 0; attT = landT = 9; twirl = 1; ikL = ikR = hipOff = 0; hairS.on = tailS.on = false; },
    jump(n) { TM.jump = 0; landK = 0; if (n === 2) twirl = 0; }, bounce(p) { TM.jump = 0; squat = 1; if (p > 18) twirl = 0; }, land(v, heavy) { TM.land = 0; landT = 0; landHard = heavy ? 1 : clamp((v - 4) / 12, 0.12, 0.8); landK = 1; }, attune() { attT = 0; }, mantle() { mantleT = 0; TM.jump = 0; }, hit() { hitK = 1; },
    update,
  };
  let still = 1; const ovW = o => sm(o.w) * still; // a full body clip waits politely while his feet are still carrying him somewhere
  function update(dt) {
    tm += dt; root.visible = !P.hidden; root.position.set(P.pos.x, P.pos.y + P.visOff, P.pos.z); root.rotation.y = P.facing;
    const sp = P.speed, st = P.state, air = !P.grounded && st !== 'mantle', gl = P.wingK;
    // whole body: lean into turns from the feet, pitch and bank around the hips when gliding, one turn on the double jump
    twirl = Math.min(1, twirl + dt / 0.52); const tw = 1 - (1 - twirl) ** 2.6, twK = Math.sin(Math.PI * Math.min(1, twirl * 1.02)) ** 0.6 * (twirl < 1 ? 1 : 0);
    root.rotation.z = P.grounded ? P.lean : P.lean * 0.5; root.rotation.x = P.grounded ? clamp(P.accelF * 0.0042, -0.12, 0.14) : 0; root.rotation.order = 'YXZ';
    tilt.rotation.order = 'YXZ'; tilt.rotation.y = tw < 1 ? tw * Math.PI * 2 : 0; tilt.rotation.x = P.pitch * (glideUpright || P.pose === 'ride' ? 0.98 : 0.12) + twK * 0.12 - hitK * 0.35 - swingW * 0.32; tilt.rotation.z = -P.bank; swingW = Math.max(0, swingW - dt * 2.6); if (P.swingK) { swingW = 1; P.swingK = 0; } hang(dt); hitK *= 1 - damp(4, dt);
    if (!rigged) return;
    for (let i = 0; i < touched.length; i++) touched[i].quaternion.copy(clean[i]); B.Hips.position.copy(cleanHip);
    // --- weights ---
    for (const k in tgt) tgt[k] = 0; landT += dt; landK = landT < 0.12 + landHard * 0.3 ? 1 : Math.max(0, landK - dt * (sp > 2 ? 5 : 3.2)); const lk = landK * (sp > 3 ? 0.35 + 0.45 * landHard : 0.45 + 0.55 * landHard);
    if (st === 'mantle') tgt.mantle = 1; else if (st === 'slide') tgt.slide = 1; else if (air) { if (st === 'glide' || st === 'lift' && gl > 0.3) tgt.glide = 1; else { const f = st === 'lift' ? 1 : clamp((2.2 - P.vel.y) / 5); tgt.jump = 1 - f; tgt.fall = f; } }
    else { const r = sm((sp - 2.7) / 2.1), w = sm(sp / 1.1); tgt.run = r; tgt.walk = w * (1 - r); tgt.idle = (1 - w) * (1 - r); }
    let sum = 0; for (const k in W) { W[k] += (tgt[k] - W[k]) * damp(k === 'jump' ? 22 : k === 'glide' ? 7 : k === 'fall' ? 8 : k === 'mantle' ? 25 : air ? 14 : 12, dt); if (k !== 'land') sum += W[k]; }
    // --- times ---
    const wr = W.run / Math.max(1e-3, W.run + W.walk), vN = lerp(gait.walk.v, gait.run.v, wr), stride = lerp(gait.walk.v * gait.walk.d, gait.run.v * gait.run.d, wr) * clamp((sp / vN) ** (0.45 + 0.27 * wr), 0.8, 1.95) * (1 + 0.14 * wr), pp = phase; if (P.grounded && sp > 0.1) phase = (phase + dt * sp / stride) % 1; else if (sp <= 0.1) phase += (0 - phase) * 0;
    if (P.grounded && sp > 0.9) { const h = (phase + 0.42) % 1 < 0.5 ? 1 : 0; if (h !== lastFoot) { lastFoot = h; G.ev.emit('step', { surface: P.surface, foot: h, speed: sp }); } }
    TM.idle += dt; TM.fall += dt; TM.glide += dt; TM.jump += dt; TM.land += dt * 1.15; mantleT += dt; attT += dt; idleT = sp < 0.2 && P.grounded ? idleT + dt : 0;
    // --- overrides ---
    still += ((P.grounded ? 1 - clamp((sp - 0.35) / 0.5) : 1) - still) * damp(7, dt); let ow = 0; if (over) { over.t += dt * (over.o.speed || 1); over.w = Math.min(1, over.w + dt / over.fade); const end = over.t >= over.dur; if ((end && !over.o.loop && (!over.o.hold || over.name === 'wake')) || (sp > 2.2 && !P.lockInput && !P.pose)) { over.out = 0.45; dying.push(over); over = null; } } for (let i = dying.length - 1; i >= 0; i--) { const d = dying[i]; d.t += dt; d.w -= dt / d.out; if (d.w <= 0) dying.splice(i, 1); }
    if (over) ow = ovW(over); for (const d of dying) ow = Math.max(ow, 0) + ovW(d) * (1 - ow); const bw = 1 - ow;
    // --- feed the mixer. A state without a clip lends its weight to the closest clip and is posed afterwards ---
    for (const n in A) A[n]._w = 0; const give = (n, w, alt) => { const a = A[n === 'wake' ? 'kneel' : n] || A[alt] || A.idle; if (a) a._w += w; }, N = 1 / Math.max(1e-3, sum), L = A.land ? lk : 0, base = bw * (1 - L) * N; give('idle', W.idle * base); give('walk', W.walk * base, 'run'); give('run', W.run * base, 'walk'); give('jump', W.jump * base, 'idle'); give('fall', W.fall * base, 'jump'); give('glide', W.glide * base, 'idle'); give('jump', W.mantle * base, 'idle'); give('land', W.slide * base, 'idle'); if (L) give('land', L * bw);
    if (over) give(over.name, ovW(over)); { let r = 1 - (over ? ovW(over) : 0); for (const d of dying) { give(d.name, ovW(d) * r); r *= 1 - ovW(d); } }
    setT('idle', TM.idle, 1); setT('walk', (phase + gait.walk.off) * gait.walk.d, 1); setT('run', (phase + gait.run.off) * gait.run.d, 1); setT('jump', TM.jump * 1.1, 0); setT('fall', TM.fall, 1); setT('glide', TM.glide, 1); setT('land', TM.land, 0); if (over && over.name !== 'wake') setT(over.name, over.t, over.o.loop ?? /idle|walk|run|glide|fall/.test(over.name)); for (const d of dying) if (d !== over && !(over && over.name === d.name) && !(d.name in TM)) setT(d.name, d.t, d.o.loop); if (A.kneel) for (const d of dying) if (d.name === 'wake') setT('kneel', clips.kneel.duration * (1 - sm((d.t - 0.35) / 2)), 0); if (A.kneel && over?.name === 'wake') setT('kneel', clips.kneel.duration * (1 - sm((over.t - 0.35) / 2)), 0);
    for (const n in A) A[n].setEffectiveWeight(A[n]._w);
    const attD = clips.attune ? Math.min(1.5, clips.attune.duration) : POSES.attune.dur; attK += ((attT < attD * 0.72 ? 1 : 0) - attK) * damp(attT < attD * 0.72 ? 14 : 6, dt); if (attuneUp) { attuneUp.time = Math.min(attT, clips.attune.duration - 1e-3); attuneUp.setEffectiveWeight(attK * 14); }
    mixer.update(0); for (let i = 0; i < touched.length; i++) clean[i].copy(touched[i].quaternion); cleanHip.copy(B.Hips.position);

    // --- poses for missing clips ---
    let plant = 0; const add = (n, w, up) => { const p = POSES[n]; if (!p || w < 0.003) return; pose(p, w, up); if (p.plant) plant = Math.max(plant, w); };
    if (!A.jump) add('jump', W.jump * bw * N); if (!A.fall) add('fall', W.fall * bw * N); if (!A.glide) add('glide', W.glide * bw * N); add('mantle', W.mantle * bw * N); add('slide', W.slide * bw * N); if (!A.land) add('land', lk * bw);
    if (over && !A[over.name]) over.name === 'wake' ? wake(over, ovW(over)) : add(over.name, ovW(over)); for (const d of dying) if (!A[d.name]) d.name === 'wake' ? wake(d, ovW(d)) : add(d.name, ovW(d)); function wake(o, w) { if (!A.kneel) add('kneel', (1 - sm((o.t - 0.5) / 1.7)) * w); rot('Head', Y, Math.sin(clamp((o.t - 1.5) / 1.3) * Math.PI * 2) * 0.45 * w); }
    if (squat > 0.01) { squat -= dt * 4.5; add('land', clamp(squat) * 0.6); }
    if (!attuneUp) add('attune', attK * (1 - ow), true); if (twK > 0) add('twirl', twK * 0.9);
    if (swingW > 0.01) add('swing', sm(swingW) * (1 - ow)); layers(dt, ow, add);
    // arms trail a little when falling fast, wing beat when gliding
    if (W.fall > 0.1) { const f = Math.sin(tm * 11) * 0.06 * W.fall * clamp(-P.vel.y / 12); rot('LeftArm', Z, 0.1 * W.fall + f); rot('RightArm', Z, -0.1 * W.fall + f); } if (W.glide > 0.1) { const f = Math.sin(tm * 2.1) * 0.05 * W.glide; rot('LeftArm', Z, f - P.bank * 0.25); rot('RightArm', Z, -f - P.bank * 0.25); rot('Spine1', Z, P.bank * 0.18 * W.glide); }
    // --- living layers: breath, spine follows the turn, chest leads the acceleration ---
    const calm = 1 - clamp(sp / 5), br = Math.sin(tm * (1.5 + sp * 0.22)); rot('Spine2', X, -0.014 * br * (0.6 + calm)); rot('LeftShoulder', Z, 0.012 * br); rot('RightShoulder', Z, -0.012 * br);
    const g1 = P.grounded ? 1 : 0.35; rot('Spine', Y, clamp(P.turnRate * 0.03, -0.2, 0.2) * g1); rot('Spine1', Y, clamp(P.turnRate * 0.03, -0.18, 0.18) * g1); rot('Spine1', Z, -P.lean * 0.35 * g1); rot('Spine', X, clamp(sp / P.TUNE.run) ** 2 * 0.13 * g1);
    // running faster than the clip was captured: open the stride and the arm swing instead of only spinning the legs
    const sg = W.run * bw * clamp((sp / gait.run.v - 1) * 0.38, 0, 0.5); if (sg > 0.02) for (const [n, k] of SWING) { const b = B[n]; if (!b) continue; wq(b, q0); v0.copy(B[CHILD[n]].position).normalize().applyQuaternion(q0); rot(n, X, -clamp(Math.atan2(v0.z, -v0.y), -1.1, 1.1) * sg * k); }
    if (P.state === 'wade') { rot('LeftArm', Z, 0.35 * clamp(P.depth)); rot('RightArm', Z, -0.35 * clamp(P.depth)); }
    ground(dt, plant * (1 - 0));
    head(dt, ow);
    H.uEye.value = 1 + 0.18 * Math.sin(tm * 1.3) + attK * 2.2; loose(dt); light(dt);
  }
  // on the thread he hangs along its line, whatever way it pulls. Riding, the free arm answers every turn
  function hang(dt) { const on = P.pose === 'hang'; if (on || upW.w < 0.9999) { upV.copy(P.up).applyAxisAngle(Y, -P.facing); upQ.setFromUnitVectors(Y, upV.normalize()); if (!on) upQ.identity(); upW.slerp(upQ, damp(on ? 18 : 7, dt)); if (!on && upW.w > 0.9999) upW.identity(); } else upW.identity(); inner.quaternion.copy(upW); inner.position.set(0, 0.95 - 0.95, 0).sub(upV.set(0, 0.95, 0).applyQuaternion(upW)); }
  function layers(dt, ow, add) {
    if (ua) { ua.t += dt; ua.w = Math.min(1, ua.w + dt / ua.fade); if (ua.secs && ua.t > ua.secs) { const n = ua.then; api.act(n, { fade: 0.35 }); } } if (ub) { ub.w -= dt / Math.max(0.05, ub.fade); if (ub.w <= 0) ub = null; }
    const o = 1 - ow * 0.75; if (ub) add(ub.name, sm(ub.w) * o, true); if (ua) { const w = sm(ua.w) * o; add(ua.name, w, true); const b = Math.sin(tm * 1.7) * 0.03 * w; rot('LeftArm', X, b); rot('RightArm', X, b); if (ua.name === 'shelter') { const f = Math.sin(tm * 13) * 0.02 * w; rot('LeftForeArm', Y, f); rot('Spine1', X, f); } if (ua.name === 'carry' && P.speed > 3) { rot('Spine2', Y, Math.sin(phase * 6.283) * -0.05 * w); } }
    const rk = over?.name === 'ride' ? ovW(over) : 0; if (rk > 0.01) { const B0 = clamp(-P.bank, -1, 1), s = Math.sin(tm * 1.9) * 0.05; rideB += (B0 - rideB) * damp(5, dt); rot('Spine', Z, -rideB * 0.22 * rk); rot('Spine2', Z, -rideB * 0.20 * rk); rot('RightArm', Z, (-rideB * 0.75 + s) * rk); rot('RightForeArm', Z, (-rideB * 0.35 + s) * rk); rot('Spine1', X, (P.vel.y * 0.006 + s * 0.6) * rk); rot('Head', Z, rideB * 0.22 * rk); }
    if (P.pose === 'hang' && P.vel.lengthSq() > 9) { const k = clamp(P.speed / 20), w = Math.sin(tm * 9) * 0.06; rot('LeftUpLeg', X, 0.35 * k + w); rot('RightUpLeg', X, 0.20 * k - w); }
  }
  // ---------- hair and coat: one damped spring each, pulled along by the head and the hips in world space, pushed by the air he moves through.
  // The shader bends every strand and panel by its own looseness, so nothing can tear. Hair and tail may only swing away from the body, never into it ----------
  const spring = (bone, x, y, z, w, zeta, drag, lim) => ({ b: B[bone], o: new THREE.Vector3(x, y, z), w, zeta, drag, lim, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), off: new THREE.Vector3(), on: false });
  const hairS = spring('Head', 0, -0.3, -0.12, 8.5, 0.30, 1.55, 0.17), tailS = spring('Hips', 0, -0.45, -0.15, 7.2, 0.26, 1.5, 0.24), rw = new THREE.Vector3(), rv = new THREE.Vector3(), toHero = new THREE.Quaternion();
  function swing(S, name, dt) {
    // where the tip would be if it were made of wood: bone position plus the bind offset turned with the bone
    wq(S.b, q0).multiply(bindQ[name]); hp(S.b, v0).add(v1.copy(S.o).applyQuaternion(q0)); inner.localToWorld(rw.copy(v0));
    if (!S.on || S.p.distanceToSquared(rw) > 4) { S.on = true; S.p.copy(rw); S.r.copy(rw); S.v.set(0, 0, 0); S.off.set(0, 0, 0); return; }
    const k = Math.max(1, Math.ceil(dt * 90)), h = dt / k; rv.subVectors(rw, S.r).multiplyScalar(1 / dt); const wd = G.U.uWind.value, gust = (0.7 + 0.5 * Math.sin(tm * 0.6) * Math.sin(tm * 0.23 + 1)) * wd.z;
    for (let i = 0; i < k; i++) { S.r.addScaledVector(rv, h); for (const a of 'xyz') { const air = a === 'x' ? wd.x * gust : a === 'z' ? wd.y * gust : 0; S.v[a] += (S.w * S.w * (S.r[a] - S.p[a]) + 2 * S.zeta * S.w * (rv[a] - S.v[a]) - S.drag * (S.v[a] - air * 1.2)) * h; S.p[a] += S.v[a] * h; } }
    S.r.copy(rw); S.off.subVectors(S.p, rw).applyQuaternion(toHero); S.off.multiplyScalar(1 / Math.sqrt(1 + S.off.lengthSq() / (S.lim * S.lim)));
  }
  const one = (out, off, ax, sign, slack) => { const d = off.dot(ax) * sign; out.copy(off); if (d < -slack) out.addScaledVector(ax, sign * (-slack - d) * 0.92); }; // keep it on its own side of the body
  function loose(dt) {
    if (!B.Head || dt <= 0) return; root.updateMatrixWorld(true); inner.getWorldQuaternion(toHero).invert(); swing(hairS, 'Head', dt); swing(tailS, 'Hips', dt);
    wq(B.Spine2 || B.Spine, q0); v2.copy(Z).applyQuaternion(q0.multiply(chestQ)); one(H.uHairB.value, hairS.off, v2, -1, 0.008); one(H.uHairF.value, hairS.off, v2, 1, 0.012); H.uHairF.value.multiplyScalar(0.6);
    wq(B.Hips, q0).multiply(bindQ.Hips); v2.copy(Z).applyQuaternion(q0); one(H.uTailB.value, tailS.off, v2, -1, 0.01); one(H.uTailF.value, tailS.off, v2, 1, 0.015); H.uTailF.value.multiplyScalar(0.7);
    const air = Math.min(16, P.vel.length()), f = H.uFlut.value; f.x = (f.x + dt * (2.2 + air * 0.85)) % 628.3185; f.y = 0.004 + 0.0016 * air; f.z = 0.004 + 0.0021 * air;
  }
  // ---------- his own light ----------
  let sideK = 1, lanK = 0, envT = null; const cr = new THREE.Vector3(), cf = new THREE.Vector3(), col = new THREE.Color();
  function light(dt) {
    // beyond the gate the lens comes much closer to his face, and the lights are warmer: the shader evens his skin out there (uFar) and gives it the colour of the ground from below (uBnc). Chapter one keeps uFar 0
    const far = P.pos.z < -950 || !!G.story?.isFar?.(G.story.beat); H.uFar.value = far ? 1 : 0; { const d = far && P.pos.z > -950 ? G.sky?.dawn || 0 : 0, k = Math.max(0, Math.min(1, (d - 0.3) / 0.16)); H.uSkD.value = Math.max(far && P.pos.z > -950 ? 0.95 : 0, k * k * (3 - 2 * k)); } /* the sun at home is so strong that the soft shoulder below would press eyes, nose and lips into one flat tone */ if (far) { const z = P.pos.z; z < -4380 ? H.uBnc.value.set(0.05, 0.055, 0.07) : z < -950 ? H.uBnc.value.set(0.02, 0.085, 0.095) : H.uBnc.value.set(0.035, 0.06, 0.095); }
    const c = G.camera, mp = G.U.uMoonPos.value, mc = G.U.uMoonCol.value, e = c.matrixWorld.elements; cr.set(e[0], e[1], e[2]); cf.set(-e[8], -e[9], -e[10]);
    const s = cr.dot(mp); if (Math.abs(s) > 0.12 && Math.sign(s) !== Math.sign(sideK)) sideT = Math.sign(s); sideK += (sideT - sideK) * damp(2.2, dt); // the rim comes from the moon's side, and crosses over slowly when the view turns past it
    const k = sideK; H.uRimDir.value.copy(cf).multiplyScalar(0.72).addScaledVector(cr, 0.72 * k); H.uRimDir.value.y += 0.5; H.uRimDir.value.normalize(); H.uKeyDir.value.copy(cf).multiplyScalar(-0.42).addScaledVector(cr, -0.78 * k); H.uKeyDir.value.y += 0.62; H.uKeyDir.value.normalize();
    H.uRimCol.value.set(mc.r, mc.g, mc.b).multiplyScalar(LOOK.rim * Math.max(1, 1.15 / Math.max(0.05, mc.r, mc.g, mc.b))); H.uKeyCol.value.set(mc.r * 0.62 + 0.2, mc.g * 0.62 + 0.13, mc.b * 0.62 + 0.04).multiplyScalar(LOOK.key);
    const L = G.structures?.lanterns; let b = null, bd = 90; if (L) for (let i = 0; i < L.length; i++) { const q = L[i].pos, d = (q.x - P.pos.x) ** 2 + (q.z - P.pos.z) ** 2; if (d < bd) { bd = d; b = L[i]; } } lanK += ((b ? b.lit ?? 1 : 0) - lanK) * damp(4, dt); if (b) H.uLanPos.value.set(b.pos.x, b.pos.y + (b.pos.y - P.pos.y > 1.2 ? 0 : 2.05), b.pos.z); H.uLanCol.value.set(2.7, 1.12, 0.36).multiplyScalar(lanK * LOOK.lantern); if (P.light) { H.uLanPos.value.copy(P.light.pos); H.uLanCol.value.set(3.4, 1.7, 0.55).multiplyScalar(P.light.k * LOOK.lantern); }
    const w = Math.max(P.wingK, G.vfx?.wings?.open || 0); H.uWingCol.value.set(1.15, 0.36, 0.08).multiplyScalar(w * LOOK.wings * (0.9 + 0.1 * Math.sin(tm * 9))); if (w > 0.01 && B.Spine2) { wq(B.Spine2, q0).multiply(chestQ); hp(B.Spine2, v0).add(v1.set(0, 0.1, -0.42).applyQuaternion(q0)); inner.localToWorld(H.uWingPos.value.copy(v0)); }
    const env = G.scene.environment; if (env) for (const m of meshes) { if (envT !== env) { m.material.envMap = env; } m.material.envMapIntensity = G.scene.environmentIntensity * LOOK.env; } envT = env;
  }
  let sideT = 1;
  const setT = (n, t, loop) => { const a = A[n]; if (!a) return; const d = a.getClip().duration; a.time = loop ? ((t % d) + d) % d : Math.min(t, d - 1e-3); };
  // hips and feet: crouching poses drop the hips until the lowest foot stands on the ground, then both feet reach for the real slope under them
  const kneeV = new THREE.Vector3();
  function ground(dt, plant) {
    if (plant > 0.01 && (P.grounded || P.pose === 'ride')) { const lo = Math.min(hp(B.LeftFoot, v0).y, hp(B.RightFoot, v1).y, hp(B.LeftLeg, v2).y + 0.02, hp(B.RightLeg, v3).y + 0.02); B.Hips.position.addScaledVector(hipsUp, (footRest - lo) * clamp(plant)); }
    const want = P.grounded && P.state !== 'slide' ? (P.speed < 0.3 ? 1 : P.speed < 3 ? 0.6 : 0.28) : 0, ph = G.phys; let l = 0, r = 0; const s = Math.sin(P.facing), c = Math.cos(P.facing);
    if (want > 0 && ph) { hp(B.LeftFoot, v0); hp(B.RightFoot, v1); l = clamp(ph.support(P.pos.x + v0.x * c + v0.z * s, P.pos.z - v0.x * s + v0.z * c, P.pos.y + 0.45).y - P.pos.y, -0.4, 0.4) * want; r = clamp(ph.support(P.pos.x + v1.x * c + v1.z * s, P.pos.z - v1.x * s + v1.z * c, P.pos.y + 0.45).y - P.pos.y, -0.4, 0.4) * want; }
    ikL += (l - ikL) * damp(14, dt); ikR += (r - ikR) * damp(14, dt); hipOff += (Math.min(0, ikL, ikR) - hipOff) * damp(12, dt); if (Math.abs(ikL) + Math.abs(ikR) + Math.abs(hipOff) < 0.004) return;
    B.Hips.position.addScaledVector(hipsUp, hipOff); leg('Left', ikL - hipOff); leg('Right', ikR - hipOff);
  }
  function leg(sd, dy) { // two bone IK, keeps the knee in the plane the clip put it in
    const U = B[sd + 'UpLeg'], K = B[sd + 'Leg'], F = B[sd + 'Foot']; wq(F, qF); hp(U, v2); hp(K, v3); hp(F, v4); const a = v2.distanceTo(v3), b = v3.distanceTo(v4); v4.y += dy; const dx = v4.x - v2.x, ey = v4.y - v2.y, dz = v4.z - v2.z, D = Math.min(a + b - 0.004, Math.max(0.15, Math.hypot(dx, ey, dz))), n = 1 / Math.hypot(dx, ey, dz), ux = dx * n, uy = ey * n, uz = dz * n;
    kneeV.copy(v3).sub(v2); const k = kneeV.x * ux + kneeV.y * uy + kneeV.z * uz; kneeV.x -= ux * k; kneeV.y -= uy * k; kneeV.z -= uz * k; if (kneeV.lengthSq() < 1e-5) kneeV.set(0, 0, 1); kneeV.normalize(); const ca = clamp((a * a + D * D - b * b) / (2 * a * D), -1, 1), sa = Math.sqrt(1 - ca * ca) * a, px = ux * ca * a + kneeV.x * sa, py = uy * ca * a + kneeV.y * sa, pz = uz * ca * a + kneeV.z * sa;
    aim(sd + 'UpLeg', px, py, pz, 1); aim(sd + 'Leg', ux * D - px, uy * D - py, uz * D - pz, 1); setWq(F, qF);
  }
  const qF = new THREE.Quaternion();
  // head: an explicit target (creature, sage, gate), else where the player is looking, else into the turn. The neck takes 40 percent
  let glT = 2, glN = 0, glY = 0, glP = 0; // standing still he looks around: up into the canopy, over a shoulder, back to where the player looks
  function head(dt, ow) {
    if (!B.Head) return; let y = 0, p = 0, w = 0; const T = P.lookTarget; if (T) { hp(B.Head, v0); const e = Math.hypot(T.x - P.pos.x, T.z - P.pos.z); y = wrap(Math.atan2(T.x - P.pos.x, T.z - P.pos.z) - P.facing); p = -Math.atan2(T.y - P.pos.y - v0.y, e); w = Math.abs(y) > 2.2 ? 0.3 : 1; }
    else if (idleT > 0.6 && G.cam && !G.cam.shotState) { y = wrap(G.cam.yaw - P.facing); glT -= dt; if (idleT < 1.5) { glY = glP = 0; glT = 1; } else if (glT <= 0) { const r = Math.sin(++glN * 12.9898) * 43758.5453, u = r - Math.floor(r); glY = glN % 3 ? (u - 0.5) * 1.5 : 0; glP = glN % 3 ? -0.28 * ((u * 7) % 1) + 0.06 : 0; glT = 1.4 + 2.6 * ((u * 13) % 1); } y = clamp(y + glY, -1.7, 1.7); p = -0.1 + G.cam.pitch * 0.4 + glP; w = Math.abs(y) > 1.9 ? 0 : 0.8; } else if (P.gliding) { p = -P.pitch * 0.62; y = clamp(P.turnRate * 0.22, -0.6, 0.6); w = 1; } else { y = clamp(P.turnRate * 0.09, -0.5, 0.5); w = P.grounded ? 1 : 0.4; }
    lookW += (w - lookW) * damp(5, dt); lookY += (clamp(y, -1.15, 1.15) - lookY) * damp(5.5, dt); lookP += (clamp(p, -0.75, 0.45) - lookP) * damp(5.5, dt); const a = lookY * lookW, b = lookP * lookW * (P.lookTarget && ow > 0.5 ? 0.7 : 1); rot('Spine2', Y, a * 0.18); rot('Neck', Y, a * 0.32); rot('Head', Y, a * 0.5); v4.set(Math.cos(a), 0, -Math.sin(a)); rot('Neck', v4, b * 0.4); rot('Head', v4, b * 0.6);
  }
  // does the glide clip lie flat already? If the hips to head line stands up, the whole body is pitched instead
  let glideUpright = true; if (A.glide && B.Head) { A.glide.setEffectiveWeight(1); A.glide.time = clips.glide.duration * 0.5; mixer.update(0); hp(B.Head, v0).sub(hp(B.Hips, v1)).normalize(); glideUpright = v0.y > 0.75; A.glide.setEffectiveWeight(0); }
  if (A.idle) A.idle.setEffectiveWeight(1); for (let i = 0; i < touched.length; i++) clean[i].copy(touched[i].quaternion);
  P.body = api; return api;
}
// ---------- look ----------
// Lit through the shared world model, then graded as four materials: skin (warm scatter), hair (a highlight that runs across the strands), gold and leather.
// Per vertex facts come from the pipeline as attribute _fx: x occlusion, y hair, z loose cloth (0 seam .. 1 hem), w skin. Without it he is simply plainer.
// Light that belongs to him: a soft key from the side, a rim from behind on the side of the moon (coloured by the moon and by whatever glows around him),
// the nearest lantern, and the ember wings on his back. All uniforms are written by light() below.
function heroMat(G, m, H, fx) {
  if (m.normalScale) m.normalScale.setScalar(1); if (m.emissiveMap) { m.emissive?.setRGB(1, 1, 1); m.emissiveIntensity = 3.2; }
  G.mat?.lit?.(m, {
    rim: 0, wet: 0.55, fill: 0.34, hero: 1, touch: 0.25, base: 1, uniforms: H,
    vhead: `${fx ? 'attribute vec4 _fx;' : ''} varying vec4 vFx; varying highp vec3 vBindP; uniform highp vec3 uHairB,uHairF,uTailB,uTailF; uniform highp vec4 uFlut;`,
    vert: `vBindP=position; vFx=${fx ? '_fx' : 'vec4(1.,0.,0.,0.)'}; { float bk=smoothstep(.02,-.05,position.z);
      float h=smoothstep(1.64,1.27,position.y); h*=mix(h,1.,.35)*smoothstep(.35,.8,vFx.y); float ph=uFlut.x+position.x*11.-position.y*9.;
      vec3 o=mix(uHairF,uHairB,bk)*h+uFlut.y*h*vec3(sin(ph),.35*sin(ph*1.7+1.),.8*sin(ph*.83+2.)); o.y+=dot(o,o)*1.3;
      float c=vFx.z, pc=uFlut.x*.9+position.x*7.*uFlut.w+position.y*7.+bk*1.7; vec3 t=mix(uTailF,uTailB,bk)*c+uFlut.z*c*vec3(.45*sin(pc),.2*sin(pc*1.6),sin(pc*1.13+.6)); t.y+=dot(t,t)*1.1; transformed+=o+t; }`,
    head: `varying vec4 vFx; varying highp vec3 vBindP; uniform float uEye,uSideK,uFar,uSkD; uniform vec3 uBnc,uKeyDir,uKeyCol,uRimDir,uRimCol,uLanCol,uWingCol; uniform highp vec3 uLanPos,uWingPos; float hrM,skM,gdM,crM;
      vec3 hSpec(vec3 N,vec3 T,vec3 V,vec3 L,float e){ vec3 Hv=normalize(L+V); float th=dot(T,Hv); return vec3(pow(sqrt(max(1.-th*th,0.)),e))*clamp(dot(N,L)*.7+.35,0.,1.); }`,
    surf: `{ vec3 c=diffuseColor.rgb; float mx=max(c.r,max(c.g,c.b)), ao=vFx.x*vFx.x; hrM=smoothstep(.35,.7,vFx.y); skM=smoothstep(.35,.65,vFx.w)*smoothstep(.10,.22,c.g); gdM=smoothstep(.22,.55,metalnessFactor)*(1.-hrM)*(1.-skM);
      crM=smoothstep(.5,.8,(c.r-max(c.g,c.b))/max(c.r,.004))*(1.-gdM);
      float fz=uFar*smoothstep(.35,.65,vFx.w)*smoothstep(1.50,1.57,vBindP.y)*(1.-hrM);
      if(fz>.01){ // his face up close: cold stains take the hue of the skin round them, blotches are half levelled, the lips lose their hard pink edge
        float L=dot(c,vec3(.3,.6,.1)); vec3 sk=vec3(1.62,.80,.52)*L; float cold=smoothstep(.62,.30,(c.r-c.b)/max(c.r,.004)), pink=smoothstep(.50,.72,(c.r-c.g)/max(c.r,.004)), lum=smoothstep(.025,.075,L); c=mix(c,sk,fz*lum*max(.40,max(cold*.88,pink*.62))); c*=mix(1.,clamp(pow(.21/max(L,.03),.42),.8,1.5),fz*lum); crM*=1.-fz; }
      c=mix(c,c*vec3(1.5,.62,.72),crM); c=mix(c,c*vec3(1.19,.94,.73)*clamp(.45+1.35*mx,.55,1.15),hrM); c=mix(c,c*vec3(1.02,.88,.80),skM); c=mix(c,min(c*vec3(2.5,1.62,.70),vec3(.95,.72,.34)),gdM);
      float cl=(1.-gdM)*(1.-skM)*(1.-hrM), tn=cl*mix(.25,.5,crM); c*=1.+tn*.9; diffuseColor.rgb=c*mix(.30,1.,ao); metalnessFactor=gdM*.82+tn; // a little metalness tints the sheen of dyed leather with its own colour instead of grey
      roughnessFactor=mix(mix(.68,.84,crM),.30+.2*(1.-smoothstep(.05,.2,mx)),gdM); roughnessFactor=mix(roughnessFactor,.56-.03*fz,skM); roughnessFactor=mix(roughnessFactor,.72,hrM);
      vec2 e0=(vBindP.xy-vec2(.0304,1.7033))*vec2(1.,1.2), e1=(vBindP.xy-vec2(-.0383,1.7042))*vec2(1.,1.2); float r2=min(dot(e0,e0),dot(e1,e1)); float ir=step(.05,vBindP.z)*smoothstep(8.4e-5,1.2e-5,r2);
      totalEmissiveRadiance+=ir*uEye*vec3(.62,.19,.025)*(.25+1.*smoothstep(3.4e-5,4e-6,r2)); }`,
    frag: `{ vec3 V=normalize(cameraPosition-vWPos), N=vwN, A=diffuseColor.rgb*(1.-.9*metalnessFactor); float nv=clamp(dot(N,V),0.,1.), ao=vFx.x*vFx.x, sh=mix(.25,1.,ao); vec3 F0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
      float g1=vwV.r+vwV.g+vwV.b; vec3 near=vwV/(1.+.9*g1)*(1.-uFar*mix(.35,.62,skM)), key=uKeyCol+near*.55, rimc=uRimCol+near*3.4;
      // a soft shoulder for moonlight on the face: a bowed forehead square to the moon went chalk white
      if(uFar>.5){ key=mix(key,vec3(dot(key,vec3(.3,.6,.1))),.5*skM); rimc=mix(rimc,vec3(dot(rimc,vec3(.3,.6,.1))),.4*skM); } vec3 lanC=mix(uLanCol,vec3(dot(uLanCol,vec3(.3,.6,.1))),.55*skM*uFar)*(1.-uFar*max(.5*crM,.5*skM));
      float fc=skM*smoothstep(1.50,1.58,vBindP.y); if(uSkD>0.) { outgoingLight*=1.-.56*uSkD*fc; key*=1.-.7*uSkD*fc; } float fl=max(dot(outgoingLight,vec3(.3,.6,.1))-.16,0.); outgoingLight*=mix(vec3(1.),vec3(1.05,.97,.90)/(1.+fl*3.2*(1.-uSkD)),fc*smoothstep(0.,.12,fl));
      // key, wrapped on skin so the terminator stays warm
      float kl=dot(N,uKeyDir), k0=max(kl,0.); vec3 kd=vec3(k0); kd=mix(kd,vec3(max((kl+.45)/1.45,0.),max((kl+.16)/1.16,0.),max((kl+.08)/1.08,0.)),skM); kd=mix(kd,vec3(max((kl+.3)/1.3,0.)),hrM*.7); outgoingLight+=A*key*kd*sh;
      float e=mix(9.,120.,(1.-roughnessFactor)*(1.-roughnessFactor)); vec3 Hk=normalize(uKeyDir+V), Hr=normalize(uRimDir+V); float sw=(1.-hrM)*sh*(e+8.)*.04;
      outgoingLight+=sw*(key*pow(max(dot(N,Hk),0.),e)*k0+rimc*.8*pow(max(dot(N,Hr),0.),e)*max(dot(N,uRimDir),0.))*F0*2.2;
      // rim: grazing light from behind, tinted a little by the surface so it belongs to him. Tight on the face: at the width that suits armour it floods the whole side of the forehead
      float rf=pow(max(1.-nv,0.),2.4+3.6*fc)*smoothstep(-.25,.65,dot(N,uRimDir))*sh*(1.-.6*fc); outgoingLight+=rimc*rf*(mix(vec3(.18),A*4.+.03,.7)+F0*.4);
      // light through the ears and the edge of the hair
      outgoingLight+=rimc*pow(max(dot(-V,uRimDir),0.),2.)*(skM*smoothstep(.085,.11,abs(vBindP.x))*step(1.6,vBindP.y)*mix(vec3(.75,.16,.07),vec3(.22,.085,.05),uFar)+hrM*pow(max(1.-nv,0.),1.5)*vec3(.34,.24,.12));
      if(hrM>.01){ vec3 T=normalize(vec3(0.,1.,0.)-N*N.y+N*(dot(diffuseColor.rgb,vec3(1.1))-.42)*.9+vec3(1e-4)); outgoingLight+=hrM*sh*(hSpec(N,T,V,uKeyDir,46.)*key*vec3(.34,.28,.18)+hSpec(N,T,V,uRimDir,20.)*rimc*vec3(.30,.23,.13)); }
      // lantern and wings: two warm points close to him
      highp vec3 l=uLanPos-vWPos; highp float d2=dot(l,l); l*=inversesqrt(d2+1e-4); float n1=dot(N,l); outgoingLight+=lanC*(1.-.38*skM)/(1.+d2*.55)*sh*(A*max(n1*.8+.2,0.)+F0*pow(max(dot(N,normalize(l+V)),0.),e)*(e+8.)*.05*max(n1,0.));
      l=uWingPos-vWPos; d2=dot(l,l); l*=inversesqrt(d2+1e-4); n1=dot(N,l); outgoingLight+=uWingCol/(1.+d2*5.)*sh*(A*max(n1*.75+.25,0.)+pow(max(1.-nv,0.),2.)*max(n1,0.)*.12);
      if(uFar>.5){ float fs=skM*smoothstep(1.47,1.56,vBindP.y); outgoingLight+=A*uBnc*4.*max(.45-.75*N.y,0.)*sh*skM; // light of the ground from below
        float wt=smoothstep(.05,.09,vBindP.z)*fs; outgoingLight+=wt*sh*F0*(key*pow(max(dot(N,Hk),0.),30.)*k0*2.6+uBnc*pow(max(1.-nv,0.),3.)*6.); // wet: nose, lip, cheekbone
        float r=outgoingLight.r; outgoingLight.g=mix(outgoingLight.g,max(outgoingLight.g,r*(.50-.05*uSkD)),fs); outgoingLight.b=mix(outgoingLight.b,max(outgoingLight.b,r*(.29-.04*uSkD)),fs); float m=max(r,outgoingLight.g); outgoingLight*=mix(1.,m>.42?(.42+(m-.42)/(1.+(m-.42)*(3.8-2.8*uSkD)))/m:1.,fs); } }`,
  });
  // three turns its five shadow taps by per-pixel noise. That is film grain on a wall and a halftone print on a face, so on him the taps stand still
  const prev = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { prev(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', THREE.ShaderChunk.shadowmap_pars_fragment.replace('float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;', 'const float phi = 0.6;').replace('vec2 radius = shadowRadius * texelSize;', 'vec2 radius = shadowRadius * 1.25 * texelSize;')); };
}
// No model yet: a cloaked capsule so the game stays playable
function fallback(G, P, root, tilt, inner) {
  const lit = (c, o) => G.mat?.lit ? G.mat.lit(new THREE.MeshStandardMaterial(c), o || { rim: 0.4 }) : new THREE.MeshStandardMaterial(c), mk = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; inner.add(o); return o; };
  mk(new THREE.CapsuleGeometry(0.25, 0.85, 8, 18), lit({ color: 0x5a1416, roughness: 0.7 }), 0.72); mk(new THREE.ConeGeometry(0.42, 0.95, 20, 1, true), lit({ color: 0x3a0c10, roughness: 0.8, side: THREE.DoubleSide }), 0.6); mk(new THREE.SphereGeometry(0.155, 20, 14), lit({ color: 0xc89a7a, roughness: 0.55 }), 1.62); mk(new THREE.SphereGeometry(0.17, 20, 14), lit({ color: 0xc8a050, roughness: 0.5 }), 1.67).position.z = -0.04;
  let tw = 1; return { root, tris: 2000, playAnim() { }, stopAnim() { }, reset() { }, jump(n) { if (n === 2) tw = 0; }, bounce() { tw = 0; }, update(dt) { tw = Math.min(1, tw + dt / 0.5); root.visible = !P.hidden; root.position.copy(P.pos); root.position.y += P.visOff + (P.grounded ? Math.abs(Math.sin(G.time * P.speed * 1.4)) * 0.05 * Math.min(1, P.speed) : 0); root.rotation.set(0, P.facing, P.lean, 'YXZ'); tilt.rotation.set(P.pitch * 1.05, tw < 1 ? tw * 6.283 : 0, -P.bank, 'YXZ'); } };
}
