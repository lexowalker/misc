// The visible hero: model, clip blending and the procedural layers on top. Reads G.player (P), owns no gameplay state.
// Pipeline per frame: restore bones -> AnimationMixer (all clip times are set by hand, so walk and run share one stride phase) -> pose layers for clips that do not
// exist -> twirl, spine lean, breathing -> hips and foot IK on slopes -> head look-at -> done. World rotations are worked out in the hero's own space (x left, y up, z forward).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clamp, lerp } from '../core/noise.js';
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
  const drag = { value: new THREE.Vector3() }, eye = { value: 1 }, meshes = []; let tris = 0;
  model.traverse(o => { if (!o.isMesh) return; meshes.push(o); o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; tris += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3; if (o.isSkinnedMesh) try { cleanSkin(o); } catch (e) { console.warn('[hero] skin', e); } if (!o.material.userData.vw) heroMat(G, o.material, drag, eye); });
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
  const footRest = rigged ? Math.min(hp(B.LeftFoot, v0).y, hp(B.RightFoot, v1).y) : 0.08, touched = rigged ? BONES.map(n => B[n]).filter(Boolean) : [], clean = touched.map(b => b.quaternion.clone()), cleanHip = rigged ? B.Hips.position.clone() : null;
  function pose(p, w, up = false) { if (w <= 0.002) return; if (p.bend) { rot('Spine', X, p.bend * w * 0.5); rot('Spine1', X, p.bend * w * 0.5); } if (p.head) rot('Neck', X, p.head * w * 0.5), rot('Head', X, p.head * w * 0.5); for (const n in CHILD) { const d = p[n]; if (d && !(up && /Leg/.test(n))) aim(n, d[0], d[1], d[2], w); } }

  // --- natural speed and foot phase of walk and run, measured from the clips themselves ---
  const gait = { walk: { v: 1.5, d: 1.05, off: 0 }, run: { v: 4.6, d: 0.72, off: 0 } };
  if (rigged) for (const n of ['walk', 'run']) { const a = A[n]; if (!a) continue; const D = clips[n].duration, N = 40, zs = [], ys = []; a.setEffectiveWeight(1); for (let i = 0; i < N; i++) { a.time = D * i / N; mixer.update(0); hp(B.LeftFoot, v0); zs.push(v0.z); ys.push(v0.y); } a.setEffectiveWeight(0);
    const lo = Math.min(...ys), hi = Math.max(...ys); let s = 0, c = 0; for (let i = 0; i < N; i++) { const j = (i + 1) % N, dz = (zs[i] - zs[j]) / (D / N); if (dz > 0 && ys[i] < lo + (hi - lo) * 0.25) { s += dz; c++; } } gait[n].d = D; gait[n].v = clamp(c ? s / c : gait[n].v, n === 'walk' ? 0.8 : 2.6, n === 'walk' ? 2.4 : 7); gait[n].off = zs.indexOf(Math.max(...zs)) / N; } // phase 0 = left foot furthest forward

  // --- state ---
  const W = { idle: 1, walk: 0, run: 0, jump: 0, fall: 0, glide: 0, land: 0, mantle: 0, slide: 0 }, TM = { idle: 0, jump: 0, fall: 0, glide: 0, land: 0 }, tgt = { ...W }; let phase = 0, landK = 0, landT = 9, landHard = 0, twirl = 1, squat = 0, attT = 9, attK = 0, mantleT = 0, hitK = 0, lookY = 0, lookP = 0, lookW = 0, ikL = 0, ikR = 0, hipOff = 0, blink = 0, idleT = 0, tm = 0, lastFoot = 0;
  let over = null; const dying = []; // full body override (cinematics), plus the ones fading out
  const ups = { idle: 'idle', walk: 'walk', run: 'run' };
  const api = {
    root, meshes, tris, clips, gait, has: n => !!clips[n],
    playAnim(name, o = {}) { if (over?.name === name && !over.out) { over.o.hold = o.hold ?? over.o.hold; return; } if (over) { over.out = o.fade ?? 0.3; dying.push(over); } if (!clips[name] && !POSES[name]) { over = null; return; } over = { name, o: { ...o }, t: 0, w: (o.fade ?? 0.3) <= 0 ? 1 : 0, fade: Math.max(0.001, o.fade ?? 0.3), dur: clips[name]?.duration || POSES[name].dur || 1.5, out: 0 }; },
    stopAnim(f = 0.35) { if (over) { over.out = Math.max(0.01, f); dying.push(over); over = null; } },
    reset() { over = null; dying.length = 0; for (const k in W) W[k] = k === 'idle' ? 1 : 0; landK = squat = attK = hitK = 0; attT = landT = 9; twirl = 1; ikL = ikR = hipOff = 0; },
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
    tilt.rotation.order = 'YXZ'; tilt.rotation.y = tw < 1 ? tw * Math.PI * 2 : 0; tilt.rotation.x = P.pitch * (glideUpright ? 0.98 : 0.12) + twK * 0.12 - hitK * 0.35; tilt.rotation.z = -P.bank; hitK *= 1 - damp(4, dt);
    if (!rigged) return;
    for (let i = 0; i < touched.length; i++) touched[i].quaternion.copy(clean[i]); B.Hips.position.copy(cleanHip);
    // --- weights ---
    for (const k in tgt) tgt[k] = 0; landT += dt; landK = landT < 0.12 + landHard * 0.3 ? 1 : Math.max(0, landK - dt * (sp > 2 ? 5 : 3.2)); const lk = landK * (sp > 3 ? 0.35 + 0.45 * landHard : 0.45 + 0.55 * landHard);
    if (st === 'mantle') tgt.mantle = 1; else if (st === 'slide') tgt.slide = 1; else if (air) { if (st === 'glide' || st === 'lift' && gl > 0.3) tgt.glide = 1; else { const f = st === 'lift' ? 1 : clamp((2.2 - P.vel.y) / 5); tgt.jump = 1 - f; tgt.fall = f; } }
    else { const r = sm((sp - 2.7) / 2.1), w = sm(sp / 1.1); tgt.run = r; tgt.walk = w * (1 - r); tgt.idle = (1 - w) * (1 - r); }
    let sum = 0; for (const k in W) { W[k] += (tgt[k] - W[k]) * damp(k === 'jump' ? 22 : k === 'glide' ? 7 : k === 'fall' ? 8 : k === 'mantle' ? 25 : air ? 14 : 12, dt); if (k !== 'land') sum += W[k]; }
    // --- times ---
    const wr = W.run / Math.max(1e-3, W.run + W.walk), vN = lerp(gait.walk.v, gait.run.v, wr), stride = lerp(gait.walk.v * gait.walk.d, gait.run.v * gait.run.d, wr) * clamp((sp / vN) ** (0.45 + 0.27 * wr), 0.8, 1.95), pp = phase; if (P.grounded && sp > 0.1) phase = (phase + dt * sp / stride) % 1; else if (sp <= 0.1) phase += (0 - phase) * 0;
    if (P.grounded && sp > 0.9) { const h = (phase + 0.42) % 1 < 0.5 ? 1 : 0; if (h !== lastFoot) { lastFoot = h; G.ev.emit('step', { surface: P.surface, foot: h, speed: sp }); } }
    TM.idle += dt; TM.fall += dt; TM.glide += dt; TM.jump += dt; TM.land += dt * 1.15; mantleT += dt; attT += dt; idleT = sp < 0.2 && P.grounded ? idleT + dt : 0;
    // --- overrides ---
    still += ((P.grounded ? 1 - clamp((sp - 0.35) / 0.5) : 1) - still) * damp(7, dt); let ow = 0; if (over) { over.t += dt * (over.o.speed || 1); over.w = Math.min(1, over.w + dt / over.fade); const end = over.t >= over.dur; if ((end && !over.o.loop && (!over.o.hold || over.name === 'wake')) || (sp > 2.2 && !P.lockInput)) { over.out = 0.45; dying.push(over); over = null; } } for (let i = dying.length - 1; i >= 0; i--) { const d = dying[i]; d.t += dt; d.w -= dt / d.out; if (d.w <= 0) dying.splice(i, 1); }
    if (over) ow = ovW(over); for (const d of dying) ow = Math.max(ow, 0) + ovW(d) * (1 - ow); const bw = 1 - ow;
    // --- feed the mixer. A state without a clip lends its weight to the closest clip and is posed afterwards ---
    for (const n in A) A[n]._w = 0; const give = (n, w, alt) => { const a = A[n] || A[alt] || A.idle; if (a) a._w += w; }, N = 1 / Math.max(1e-3, sum), L = A.land ? lk : 0, base = bw * (1 - L) * N; give('idle', W.idle * base); give('walk', W.walk * base, 'run'); give('run', W.run * base, 'walk'); give('jump', W.jump * base, 'idle'); give('fall', W.fall * base, 'jump'); give('glide', W.glide * base, 'idle'); give('jump', W.mantle * base, 'idle'); give('land', W.slide * base, 'idle'); if (L) give('land', L * bw);
    if (over) give(over.name, ovW(over)); { let r = 1 - (over ? ovW(over) : 0); for (const d of dying) { give(d.name, ovW(d) * r); r *= 1 - ovW(d); } }
    setT('idle', TM.idle, 1); setT('walk', (phase + gait.walk.off) * gait.walk.d, 1); setT('run', (phase + gait.run.off) * gait.run.d, 1); setT('jump', TM.jump * 1.1, 0); setT('fall', TM.fall, 1); setT('glide', TM.glide, 1); setT('land', TM.land, 0); if (over) setT(over.name, over.t, over.o.loop ?? /idle|walk|run|glide|fall/.test(over.name)); for (const d of dying) if (d !== over && !(over && over.name === d.name) && !(d.name in TM)) setT(d.name, d.t, d.o.loop);
    for (const n in A) A[n].setEffectiveWeight(A[n]._w);
    const attD = clips.attune ? Math.min(1.5, clips.attune.duration) : POSES.attune.dur; attK += ((attT < attD * 0.72 ? 1 : 0) - attK) * damp(attT < attD * 0.72 ? 14 : 6, dt); if (attuneUp) { attuneUp.time = Math.min(attT, clips.attune.duration - 1e-3); attuneUp.setEffectiveWeight(attK * 14); }
    mixer.update(0); for (let i = 0; i < touched.length; i++) clean[i].copy(touched[i].quaternion); cleanHip.copy(B.Hips.position);

    // --- poses for missing clips ---
    let plant = 0; const add = (n, w, up) => { const p = POSES[n]; if (!p || w < 0.003) return; pose(p, w, up); if (p.plant) plant = Math.max(plant, w); };
    if (!A.jump) add('jump', W.jump * bw * N); if (!A.fall) add('fall', W.fall * bw * N); if (!A.glide) add('glide', W.glide * bw * N); add('mantle', W.mantle * bw * N); add('slide', W.slide * bw * N); if (!A.land) add('land', lk * bw);
    if (over && !A[over.name]) over.name === 'wake' ? wake(over, ovW(over)) : add(over.name, ovW(over)); for (const d of dying) if (!A[d.name]) d.name === 'wake' ? wake(d, ovW(d)) : add(d.name, ovW(d)); function wake(o, w) { const k = 1 - sm((o.t - 0.5) / 1.7); add('kneel', k * w); rot('Head', Y, Math.sin(clamp((o.t - 1.5) / 1.3) * Math.PI * 2) * 0.45 * w); }
    if (squat > 0.01) { squat -= dt * 4.5; add('land', clamp(squat) * 0.6); }
    if (!attuneUp) add('attune', attK * (1 - ow), true); if (twK > 0) add('twirl', twK * 0.9);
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
    // eased uniforms: cloth drag in hero space, eye glow with a slow blink of light
    v0.set(P.vel.x, P.vel.y, P.vel.z).applyAxisAngle(Y, -P.facing).applyQuaternion(q0.copy(tilt.quaternion).invert()).clampLength(0, 14); drag.value.lerp(v0, damp(7, dt)); eye.value = 1 + 0.25 * Math.sin(tm * 1.3) + attK * 2.5;
  }
  const setT = (n, t, loop) => { const a = A[n]; if (!a) return; const d = a.getClip().duration; a.time = loop ? ((t % d) + d) % d : Math.min(t, d - 1e-3); };
  // hips and feet: crouching poses drop the hips until the lowest foot stands on the ground, then both feet reach for the real slope under them
  const kneeV = new THREE.Vector3();
  function ground(dt, plant) {
    if (plant > 0.01 && P.grounded) { const lo = Math.min(hp(B.LeftFoot, v0).y, hp(B.RightFoot, v1).y, hp(B.LeftLeg, v2).y + 0.02, hp(B.RightLeg, v3).y + 0.02); B.Hips.position.addScaledVector(hipsUp, (footRest - lo) * clamp(plant)); }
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
  function head(dt, ow) {
    if (!B.Head) return; let y = 0, p = 0, w = 0; const T = P.lookTarget; if (T) { hp(B.Head, v0); const e = Math.hypot(T.x - P.pos.x, T.z - P.pos.z); y = wrap(Math.atan2(T.x - P.pos.x, T.z - P.pos.z) - P.facing); p = -Math.atan2(T.y - P.pos.y - v0.y, e); w = Math.abs(y) > 2.2 ? 0.3 : 1; }
    else if (idleT > 0.6 && G.cam && !G.cam.shotState) { y = wrap(G.cam.yaw - P.facing); p = -0.1 + G.cam.pitch * 0.4; w = Math.abs(y) > 1.9 ? 0 : 0.8; } else if (P.gliding) { p = -P.pitch * 0.62; y = clamp(P.turnRate * 0.22, -0.6, 0.6); w = 1; } else { y = clamp(P.turnRate * 0.09, -0.5, 0.5); w = P.grounded ? 1 : 0.4; }
    lookW += (w - lookW) * damp(5, dt); lookY += (clamp(y, -1.15, 1.15) - lookY) * damp(5.5, dt); lookP += (clamp(p, -0.75, 0.45) - lookP) * damp(5.5, dt); const a = lookY * lookW, b = lookP * lookW * (P.lookTarget && ow > 0.5 ? 0.7 : 1); rot('Spine2', Y, a * 0.18); rot('Neck', Y, a * 0.32); rot('Head', Y, a * 0.5); v4.set(Math.cos(a), 0, -Math.sin(a)); rot('Neck', v4, b * 0.4); rot('Head', v4, b * 0.6);
  }
  // does the glide clip lie flat already? If the hips to head line stands up, the whole body is pitched instead
  let glideUpright = true; if (A.glide && B.Head) { A.glide.setEffectiveWeight(1); A.glide.time = clips.glide.duration * 0.5; mixer.update(0); hp(B.Head, v0).sub(hp(B.Hips, v1)).normalize(); glideUpright = v0.y > 0.75; A.glide.setEffectiveWeight(0); }
  if (A.idle) A.idle.setEffectiveWeight(1); for (let i = 0; i < touched.length; i++) clean[i].copy(touched[i].quaternion);
  P.body = api; return api;
}
// Auto-rigged generated meshes glue the flank of the coat to the upper arm: raise the arm and the side of the torso is dragged along as a sail.
// Any arm influence on a vertex that lies further from the arm than a sleeve can reach is handed to the spine bone at its height.
function cleanSkin(mesh) {
  const g = mesh.geometry, sk = mesh.skeleton, P = g.attributes.position, J = g.attributes.skinIndex, Wt = g.attributes.skinWeight, name = b => b.name.replace(/^.*mixamorig\d*[:_]?/i, ''), at = {}, idx = {}; sk.bones.forEach((b, i) => { const n = name(b); idx[n] = i; at[n] = new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); });
  if (!at.LeftArm || !at.LeftHand || !at.Spine2 || !at.Head || g.userData.cleanSkin) return; g.userData.cleanSkin = true; const up = at.Head.clone().sub(at.Hips), H = up.length() / 0.6; up.normalize(); // H: 1 for a 1.85 m hero
  const spine = ['Hips', 'Spine', 'Spine1', 'Spine2'].filter(n => at[n]).map(n => ({ i: idx[n], h: at[n].clone().sub(at.Hips).dot(up) })), v = new THREE.Vector3(), d = new THREE.Vector3(), c = new THREE.Vector3(); let n = 0;
  const seg = (a, b, len) => { d.subVectors(b, a); const t = clamp(c.subVectors(v, a).dot(d) / d.lengthSq(), 0, len); return c.copy(a).addScaledVector(d, t).distanceTo(v); };
  for (const s of ['Left', 'Right']) {
    const arm = new Set(sk.bones.map((b, i) => name(b).startsWith(s + 'Arm') || name(b).startsWith(s + 'ForeArm') || name(b).startsWith(s + 'Hand') ? i : -1).filter(i => i >= 0)), side = at[s + 'Arm'].clone().sub(at[(s === 'Left' ? 'Right' : 'Left') + 'Arm']).normalize(), mid = at.Spine2;
    for (let i = 0; i < P.count; i++) {
      let w = 0; for (let k = 0; k < 4; k++) if (arm.has(J.getComponent(i, k))) w += Wt.getComponent(i, k); if (w < 0.01) continue;
      v.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); const hu = d.subVectors(v, at.Hips).dot(up), inner = d.subVectors(v, mid).dot(side), below = at[s + 'Arm'].clone().sub(v).dot(up), D = Math.min(seg(at[s + 'Arm'], at[s + 'ForeArm'], 1), seg(at[s + 'ForeArm'], at[s + 'Hand'], 2.2));
      const far = sm((D / H - 0.082) / 0.04), flank = sm((0.2 * H - inner) / (0.035 * H)) * sm((below - 0.05 * H) / (0.05 * H)), f = Math.max(far * (below > -0.02 * H ? 1 : 0.35), flank); if (f < 0.01) continue; n++;
      let lo = spine[0], hi = spine[spine.length - 1]; for (let k = 0; k < spine.length - 1; k++) if (hu >= spine[k].h) { lo = spine[k]; hi = spine[k + 1]; } const m = clamp((hu - lo.h) / Math.max(1e-4, hi.h - lo.h)), acc = new Map(); for (let k = 0; k < 4; k++) { const j = J.getComponent(i, k), q = Wt.getComponent(i, k) * (arm.has(j) ? 1 - f : 1); acc.set(j, (acc.get(j) || 0) + q); }
      acc.set(lo.i, (acc.get(lo.i) || 0) + w * f * (1 - m)); acc.set(hi.i, (acc.get(hi.i) || 0) + w * f * m); const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4); let t = 0; for (const e of top) t += e[1]; for (let k = 0; k < 4; k++) { J.setComponent(i, k, top[k] ? top[k][0] : 0); Wt.setComponent(i, k, top[k] ? top[k][1] / t : 0); }
    }
  }
  J.needsUpdate = Wt.needsUpdate = true; return n;
}
// Lit through the shared world model. Extra: silk and hair move with the air (vertex), eyes and gems burn (emissive), a thin warm rim keeps him readable against dark ground
function heroMat(G, m, drag, eye) {
  m.envMapIntensity = 0.35; if (m.normalScale) m.normalScale.setScalar(0.8); if (m.emissiveMap) { m.emissive?.setRGB(1, 1, 1); m.emissiveIntensity = 2.2; }
  G.mat?.lit?.(m, {
    rim: 0.3, wet: 0.3, fill: 0.7, touch: 0.25, base: 1, uniforms: { uDrag: drag, uEye: eye, uMapV: { value: m.map || null } },
    // hair is found by its colour (one texture read per vertex), cloth by where it hangs in the bind pose. uDrag is his velocity in body space
    vhead: `varying vec3 vBindP; uniform highp vec3 uDrag; ${m.map ? 'uniform sampler2D uMapV;' : ''}`,
    vert: `vBindP=position; { float sp=length(uDrag), ax=abs(position.x); vec3 wd=-uDrag; float ph=uTime*(3.+sp*.9);
      ${m.map ? 'vec3 hc=textureLod(uMapV,uv,3.).rgb; float hr=smoothstep(.42,.6,hc.g/max(hc.r,.02))*smoothstep(.05,.14,hc.r-hc.b)*smoothstep(1.62,1.2,position.y)*step(1.02,position.y)*smoothstep(-.02,-.09,position.z)*(1.-smoothstep(.17,.23,ax));' : 'float hr=0.;'}
      transformed+=hr*(vec3(wd.x*.014,wd.y*.016,min(0.,wd.z)*.016)+vec3(.5,.2,.4)*(.012+.0045*sp)*sin(ph+position.y*13.+position.x*17.));
      float cl=smoothstep(.96,.45,position.y)*step(.38,position.y)*smoothstep(.075,.11,abs(position.z))*(1.-smoothstep(.17,.24,ax)); float bk=step(position.z,0.);
      transformed+=cl*(vec3(wd.x*.012,max(0.,wd.y)*.013,bk>.5?min(0.,wd.z)*.02:max(0.,wd.z)*.02)+vec3(.35,.1,.5)*(.006+.003*sp)*sin(ph*1.1+position.y*11.+position.x*9.+bk*2.)); }`,
    // the generator never saw the armpits and the inside of the coat and left them white: dye them like the cloth around them
    head: 'uniform float uEye; varying vec3 vBindP;',
    surf: `roughnessFactor=mix(max(roughnessFactor,.66),roughnessFactor,clamp(metalnessFactor*1.6,0.,1.)); { vec3 c=diffuseColor.rgb; float mn=min(c.r,min(c.g,c.b)),mx=max(c.r,max(c.g,c.b)),y=vBindP.y; float k=smoothstep(.10,.28,mn)*(1.-smoothstep(.25,.5,(mx-mn)/max(mx,.01)))*smoothstep(.5,.6,y)*(1.-smoothstep(1.45,1.5,y))*(1.-smoothstep(.24,.3,abs(vBindP.x))); diffuseColor.rgb=mix(c,vec3(.085,.012,.016)*(.6+mx),k); }`,
    frag: 'outgoingLight+=totalEmissiveRadiance*(uEye-1.)+diffuseColor.rgb*vec3(.15,.13,.13);' // last term: a breath of light that travels with him, so red and gold survive the darkest wood,
  });
}
// No model yet: a cloaked capsule so the game stays playable
function fallback(G, P, root, tilt, inner) {
  const lit = (c, o) => G.mat?.lit ? G.mat.lit(new THREE.MeshStandardMaterial(c), o || { rim: 0.4 }) : new THREE.MeshStandardMaterial(c), mk = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; o.castShadow = true; inner.add(o); return o; };
  mk(new THREE.CapsuleGeometry(0.25, 0.85, 8, 18), lit({ color: 0x5a1416, roughness: 0.7 }), 0.72); mk(new THREE.ConeGeometry(0.42, 0.95, 20, 1, true), lit({ color: 0x3a0c10, roughness: 0.8, side: THREE.DoubleSide }), 0.6); mk(new THREE.SphereGeometry(0.155, 20, 14), lit({ color: 0xc89a7a, roughness: 0.55 }), 1.62); mk(new THREE.SphereGeometry(0.17, 20, 14), lit({ color: 0xc8a050, roughness: 0.5 }), 1.67).position.z = -0.04;
  let tw = 1; return { root, tris: 2000, playAnim() { }, stopAnim() { }, reset() { }, jump(n) { if (n === 2) tw = 0; }, bounce() { tw = 0; }, update(dt) { tw = Math.min(1, tw + dt / 0.5); root.visible = !P.hidden; root.position.copy(P.pos); root.position.y += P.visOff + (P.grounded ? Math.abs(Math.sin(G.time * P.speed * 1.4)) * 0.05 * Math.min(1, P.speed) : 0); root.rotation.set(0, P.facing, P.lean, 'YXZ'); tilt.rotation.set(P.pitch * 1.05, tw < 1 ? tw * 6.283 : 0, -P.bank, 'YXZ'); } };
}
