// Follow camera + cinematic rails.
// yaw convention: the camera looks along (sin yaw, cos yaw), yaw = PI looks toward -Z. pitch > 0 looks down.
//   G.cam.follow {want, height, fov, side, pitch}   base framing, ease it with G.cam.ease({want: 8}, 2) -> Promise
//   G.cam.shot({path, look, dur, fov, ease, hold, blendIn, blendOut, breathe, roll}) -> Promise, resolves at the end of dur + hold, then glides back into follow over blendOut (1 s)
//       path/look: arrays of [x,y,z] (centripetal-ish Catmull-Rom, constant speed) or function(t 0..1) -> Vector3. ease: 'inout' (default) | 'soft' | 'in' | 'out' | 'lin' | function
//   G.cam.ride(fn, {blend}) / G.cam.ride(null, {blend})   someone else frames the picture (ride, passage): fn(dt, o) writes o.pos, o.look, o.fov, o.roll every step. o.yaw, o.pitch hold the thumb's small look around, already eased home
//   Beside a heart that is filling, and under the Sun, the follow camera frames two things at once: him and it (duo). The thumb still wins.
//   G.cam.gaze(vec3 | null, secs, strength)   gently turns the follow camera toward something worth seeing. The player's thumb always wins.
import * as THREE from 'three';
import { clamp, lerp } from './noise.js';
const TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt), sm = t => t * t * (3 - 2 * t);
const EASE = { lin: t => t, inout: sm, soft: t => t * t * t * (t * (t * 6 - 15) + 10), in: t => t * t, out: t => 1 - (1 - t) * (1 - t) };
// zone framing on top of follow: big places get a longer, wider lens [extra distance, extra fov, extra pitch]
const ZONE = { gloam: [0, 0, 0], pass: [-0.5, 1, -0.02], fen: [0.2, 2, -0.03], isles: [0.9, 3, 0.03], sanctum: [1.0, 3, -0.03],
  passage: [1.6, 8, 0], shore: [0.7, 3, -0.05], shell: [1.0, 4, -0.05], elder: [1.6, 6, -0.12], flight: [3, 8, 0], ash: [0.9, 3, -0.02], hearts: [1.0, 4, -0.02], husk: [1.5, 6, -0.08], dawn: [1.2, 4, -0.03] };
export async function init(G) {
  const cam = G.camera, V = () => new THREE.Vector3(), tgt = V(), anchor = V(), d = V(), a = V(), look = V(), pos = V(), fPos = V(), fLook = V(), gazeP = V(), bPos = V(), keep = V(), m4 = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  let t = 0, lookVX = 0, lookVY = 0, baseY = 0, refY = 0, zd = 0, zf = 0, zp = 0, glideK = 0, liftK = 0, fovK = 0, blend = 0, blendT = 1, bFov = 58, assist = 0, clearT = 0, gazeK = 0, gazeT = 0, gazeS = 0, ahead = 0, aheadX = 0, aheadZ = 0, roll = 0, coverT = 0, swing = 0, slip = 0, pivK = 1, rise = 0, duoK = 0, duoSide = 0, tilt = 0, sunK = 0, turnT = 0;
  const eases = [];
  const C = G.cam = {
    yaw: Math.PI, pitch: 0.12, dist: 5.6, shake: 0, sens: 0.0047, invertY: false, assist: 1, shotState: null, idle: 9, restPitch: 0.12, height: 0, pos: fPos,
    follow: { want: 5.2, height: 2.1, fov: 56, side: 0.55, pitch: 0.12 },
    get want() { return C.follow.want; }, set want(v) { C.follow.want = v; }, get fov() { return C.follow.fov; }, set fov(v) { C.follow.fov = v; }, get side() { return C.follow.side; }, set side(v) { C.follow.side = v; },
    ease(obj, secs = 1.5) { return new Promise(res => { for (const k in obj) { for (let i = eases.length - 1; i >= 0; i--) if (eases[i].k === k) { eases[i].res?.(); eases.splice(i, 1); } eases.push({ k, o: k === 'yaw' || k === 'pitch' && obj.abs ? C : C.follow, a: null, b: obj[k], t: 0, d: Math.max(0.001, secs), res: null }); } if (eases.length) eases[eases.length - 1].res = res; else res(); }); },
    gaze(p, secs = 3, strength = 1) { if (!p) { gazeT = 0; return; } gazeP.copy(p); gazeT = secs; gazeS = strength; },
    snap() { const P = G.player; if (!P) return; refY = baseY = P.pos.y; tgt.set(P.pos.x, P.pos.y, P.pos.z); lookVX = lookVY = aheadX = aheadZ = roll = coverT = swing = slip = 0; blend = 0; const z = frame(P); zd = z[0]; zf = z[1]; zp = z[2]; glideK = liftK = 0; C.dist = C.follow.want + zd; follow(1 / 60, true); C.dist = free; follow(1 / 60, true); fovK = 0; apply(fPos, fLook, C.follow.fov + zf); },
    shot(s) { return new Promise(res => { const p = C.shotState; if (p) p.res?.(); C.shotState = { ...s, t: 0, res, lut: lut(s.path) }; if (s.blendIn) { grab(s.blendIn); } else blend = 0; }); },
    ride(fn, { blend: b = 1.2 } = {}) { if (fn === rig) return; if (b > 0) { if (fn) grab(b); else if (!C.shotState) C.snap2(b); } else if (!fn) C.snap(); rig = fn; ro.yaw = ro.pitch = ro.roll = 0; ro.fov = C.follow.fov; }, get riding() { return !!rig; },
    cut() { const s = C.shotState; C.shotState = null; blend = 0; C.snap(); s?.res?.(); },
  };
  let rig = null; const ro = { pos: V(), look: V(), fov: 60, roll: 0, yaw: 0, pitch: 0 };
  const frame = P => ZONE[P.pos.z > -950 && !G.zone?.force ? G.layout.zoneAt(P.pos.z) : G.zone()] || ZONE.fen;
  const grab = secs => { bPos.copy(cam.position); qA.copy(cam.quaternion); bFov = cam.fov; blend = 1; blendT = Math.max(0.01, secs); };
  // --- spline helpers ---
  const cr = (p, i, f, q) => { const n = p.length - 1, P0 = p[Math.max(0, i - 1)][q], P1 = p[i][q], P2 = p[Math.min(n, i + 1)][q], P3 = p[Math.min(n, i + 2)][q]; return 0.5 * (2 * P1 + (P2 - P0) * f + (2 * P0 - 5 * P1 + 4 * P2 - P3) * f * f + (3 * P1 - P0 - 3 * P2 + P3) * f * f * f); };
  const at = (p, u, out) => { const n = p.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)); return out.set(cr(p, i, x - i, 0), cr(p, i, x - i, 1), cr(p, i, x - i, 2)); };
  function lut(p) { if (typeof p === 'function' || p.length < 3) return null; const N = 72, L = new Float32Array(N + 1); at(p, 0, a); for (let i = 1; i <= N; i++) { at(p, i / N, look); L[i] = L[i - 1] + look.distanceTo(a); a.copy(look); } if (L[N] < 1e-3) return null; for (let i = 1; i <= N; i++) L[i] /= L[N]; return L; } // arc length table: even speed however the points are spaced
  const spline = (p, u, L, out) => { if (typeof p === 'function') return out.copy(p(u)); if (p.length === 1) return out.fromArray(p[0]); if (L) { const N = L.length - 1; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= u) lo = m; else hi = m; } u = (lo + (u - L[lo]) / Math.max(1e-6, L[hi] - L[lo])) / N; } return at(p, u, out); };
  const nz = (f, s) => Math.sin(t * f + s) * 0.6 + Math.sin(t * f * 2.17 + s * 3.1) * 0.28 + Math.sin(t * f * 0.43 + s * 1.7) * 0.5; // slow organic drift

  // --- two in one picture. Heart: from the side, five metres off, on the side that is free, him and the heart both whole. Sun: the lens goes back and low and looks up at her face ---
  const HK = G.layout2?.HUSK || { x: 0, z: -4770 }; G.ev?.on?.('heart', e => { if (!e?.silent) turnT = 25; });
  function duo(P, dt, hard) {
    let h = null; const now = P.pos.z < -4380 && !C.shotState; if (now) { h = G.hold?.current; if (h && h.kind !== 'heart') h = null; }
    duoK += ((h && C.idle > 0.5 ? 1 : 0) - duoK) * (hard ? 1 : damp(h ? 1.8 : 1.2, dt)); if (!h) duoSide = 0;
    if (h) { const A = Math.atan2(h.x - P.pos.x, h.z - P.pos.z);
      if (!duoSide) { let b = -1; for (const q of [1, -1]) { const y = A + q * 0.72; a.set(P.pos.x, P.pos.y + 1.6, P.pos.z); d.set(-Math.sin(y), 0.06, -Math.cos(y)); const f = (G.phys ? G.phys.camClear(a, d, 7) : 7) + Math.cos(wrap(y - C.yaw)) * 1.5 + (q > 0 ? 0.3 : 0); if (f > b) { b = f; duoSide = q; } } }
      const k = damp(2.1 * duoK, dt); C.yaw = wrap(C.yaw + wrap(A + duoSide * 0.72 - C.yaw) * k); C.pitch += (0.03 - C.pitch) * k; }
    let s = 0, to = 0; if (now && G.story?.beat === 'sun') { const f = G.fauna?.sun?.headPos, x = (f?.x ?? 0) - P.pos.x, z = (f?.z ?? -4767.6) - P.pos.z, q = Math.hypot(x, z); s = clamp((37 - q) / 8) * clamp((Math.cos(wrap(Math.atan2(x, z) - C.yaw)) - 0.25) / 0.45); to = -clamp(Math.atan2((f?.y || 24.5) - P.pos.y - 1.2, q + 9) - 0.38, 0, 0.42); }
    sunK += (s - sunK) * (hard ? 1 : damp(1.3, dt)); tilt += (to * s - tilt) * (hard ? 1 : damp(1.3, dt));
  }
  let free = 5, wall = 5;
  function follow(dt, hard) {
    const P = G.player, I = G.input, F = C.follow; if (!P) return;
    // --- look input: thumb deltas pass through a very short smoother with a touch of glide, no added lag ---
    const s = C.sens, dx = I?.look?.dx || 0, dy = (I?.look?.dy || 0) * (C.invertY ? -1 : 1), man = dx || dy; if (!hard) {
      lookVX += dx; lookVY += dy; const k = damp(30, dt), ux = lookVX * k, uy = lookVY * k; lookVX -= ux; lookVY -= uy; C.yaw = wrap(C.yaw - ux * s); C.pitch = clamp(C.pitch + uy * s * 0.75, -0.62, 1.2);
    }
    C.idle = man ? 0 : C.idle + dt; const sp = Math.hypot(P.vel.x, P.vel.z), lk = !!P.inLift?.auto;
    glideK += ((P.gliding ? 1 : 0) - glideK) * damp(P.gliding ? 1.6 : 2.2, dt); liftK += ((lk ? 1 : 0) - liftK) * damp(1.2, dt);
    const z = frame(P); zd += (z[0] - zd) * damp(0.5, dt); zf += (z[1] - zf) * damp(0.5, dt); zp += (z[2] - zp) * damp(0.5, dt);
    // --- one-thumb assistance: drift behind the runner once the look thumb has rested. Never fights a player running at the camera ---
    assist += ((C.idle > 0.9 && sp > 2 && !gazeOn() ? 1 : 0) - assist) * damp(C.idle > 0.9 ? 1.6 : 12, dt);
    if (assist > 0.01 && C.assist && !hard) { const e = wrap(Math.atan2(P.vel.x, P.vel.z) - C.yaw), w = Math.abs(e) > 2.5 ? Math.max(0, (Math.PI - Math.abs(e)) / 0.64) : 1; C.yaw = wrap(C.yaw + Math.sin(e) * (Math.abs(e) > 1.571 ? 1 : 1) * w * assist * C.assist * Math.min(1, sp / 6) * (P.gliding ? 1.35 : 1.05) * dt); }
    if (C.idle > 1.6 && sp > 1.5 && !hard && !gazeOn()) { const rest = F.pitch + zp + glideK * 0.1 - liftK * 0.35 + (P.grounded && !P.ground ? clamp(-climb(P) * 0.35, -0.12, 0.2) : 0); C.pitch += (rest - C.pitch) * damp(0.75, dt); }
    duo(P, dt, hard);
    if (gazeT > 0) gazeT -= dt; gazeK += ((gazeOn() && C.idle > 0.4 ? gazeS : 0) - gazeK) * damp(2, dt); if (gazeK > 0.01) { a.subVectors(gazeP, tgt); const h = Math.hypot(a.x, a.z); C.yaw = wrap(C.yaw + wrap(Math.atan2(a.x, a.z) - C.yaw) * damp(1.4 * gazeK, dt)); C.pitch += (clamp(-Math.atan2(a.y - 2, h) * 0.75, -0.5, 0.6) - C.pitch) * damp(1.2 * gazeK, dt); }
    // --- target: soft lag in plan, small hops do not move the horizon, real climbs and falls do ---
    const py = P.pos.y + (P.visOff || 0); if (P.grounded || P.gliding || lk) refY = py; else if (py > refY + 1.9) refY = py - 1.9; else if (py < refY) refY = py;
    baseY += (refY - baseY) * (hard ? 1 : damp(P.grounded ? 7 : P.vel.y < -9 ? 14 : 6, dt)); const lag = hard ? 1 : damp(P.gliding ? 7 : 11, dt); tgt.x += (P.pos.x - tgt.x) * lag; tgt.z += (P.pos.z - tgt.z) * lag; tgt.y = baseY;
    if ((tgt.x - P.pos.x) ** 2 + (tgt.z - P.pos.z) ** 2 > 36) { tgt.x = P.pos.x; tgt.z = P.pos.z; } if (tgt.y - py > 5) baseY = tgt.y = py + 5; else if (py - tgt.y > 4) baseY = tgt.y = py - 4;
    const la = 0.1 + glideK * 0.1; aheadX += (P.vel.x * la - aheadX) * damp(2.2, dt); aheadZ += (P.vel.z * la - aheadZ) * damp(2.2, dt);
    // --- framing. The pivot is above the head and right of him, so he stands low and left and the world gets the rest ---
    const want = F.want + zd + glideK * 2.7 + liftK * 3 + clamp(sp - 5, 0, 5) * 0.06 + sunK * 3.2, side = F.side * (0.75 + 0.05 * want) * (1 - 0.6 * duoK), h = F.height + C.height - glideK * 0.75 + (want - 5.2) * 0.12 - clamp((3 - C.dist) / 2) * 0.5, cy = Math.cos(C.yaw), sy = Math.sin(C.yaw), bp = C.pitch - 0.20 * sunK, cp = Math.cos(bp);
    d.set(-sy * cp, Math.sin(bp), -cy * cp); anchor.set(tgt.x + aheadX - cy * side, tgt.y + h, tgt.z + aheadZ + sy * side);
    // the pivot itself must not sit inside a wall beside or above him
    a.set(P.pos.x, tgt.y + 1.5, P.pos.z); fLook.subVectors(anchor, a); const al = fLook.length(); if (al > 0.05) { fLook.multiplyScalar(1 / al); const c = G.phys ? G.phys.camClear(a, fLook, al + 0.3) - 0.25 : al, k = clamp(c / al); pivK = hard ? k : pivK + (k - pivK) * damp(k < pivK ? 16 : 3.5, dt); if (pivK < 0.995) anchor.copy(a).addScaledVector(fLook, al * pivK); }
    // --- collision: exact ray plus two whiskers that ease the boom in before the wall arrives. Slim pillars may cross the view, the lens slides around them ---
    if (G.phys) {
      free = G.phys.camClear(anchor, d, want, 1.0, true); let wl = 0, wr = 0;
      for (let q = -1; q <= 1; q += 2) { const an = q * 0.32, c = Math.cos(an), n = Math.sin(an); a.set(d.x * c - d.z * n, d.y, d.x * n + d.z * c); const w = G.phys.camClear(anchor, a, want, 1.0, true); if (q < 0) wl = w; else wr = w; }
      const w = Math.min(wl, wr); if (w < free) free = Math.max(free * 0.6, lerp(free, w, 0.35));
      // can the lens see him? The pivot is beside him, so that is a second question. Slim trunks only count when they keep covering him
      a.set(P.pos.x, tgt.y + 1.35, P.pos.z); fPos.copy(anchor).addScaledVector(d, free).sub(a); fPos.x -= cy * slip; fPos.z += sy * slip; const len = fPos.length(); fPos.multiplyScalar(1 / Math.max(0.01, len)); let see = G.phys.camClear(a, fPos, len, 1.0, true); const all = see < len - 0.35 ? see : G.phys.camClear(a, fPos, len, 0); coverT = all < len - 0.35 ? coverT + dt : 0; if (coverT > 0.5) see = all;
      wall = free; if (see < len - 0.15) free = Math.max(0.55, free * see / len);
      // boom squeezed: slide around toward the open side
      if (!hard && C.idle > 0.35 && free < want * 0.62) { const s = clamp((wr - wl) / want, -1, 1); swing += ((Math.abs(s) > 0.12 ? -Math.sign(s) * 0.9 : 0) - swing) * damp(4, dt); } else { const g = !hard && C.idle > 0.35 && sp > 1 ? G.phys.dodge(a, fPos, len, 1.3) : 0; swing += (g * 1.5 - swing) * damp(5, dt); } if (!hard && Math.abs(swing) > 0.002) C.yaw = wrap(C.yaw + swing * dt);
    } else free = wall = want;
    if (free < C.dist - 0.02) { const now = C.dist > wall + 0.02; C.dist = hard ? free : Math.max(C.dist + (free - C.dist) * damp(now ? 16 : 5, dt), C.dist - (now ? 19 : 8) * dt); clearT = 0.28; } else { clearT -= dt; if (clearT <= 0) C.dist += (free - C.dist) * damp(1.9, dt); }
    fPos.copy(anchor).addScaledVector(d, C.dist); if (G.terrain) { const ty = Math.max(G.terrain.height(fPos.x, fPos.z) + 0.35, fPos.z < -950 ? (G.realm?.at(fPos.z)?.water ?? -1e3) + 0.4 : fPos.z < -172 && fPos.z > -375 ? G.layout.WATER_Y + 0.4 : -1e3); if (fPos.y < ty) fPos.y = ty; if (fPos.z < -122 && fPos.z > -176) { const cl = G.terrain.height(fPos.x, fPos.z) + 3.7 + Math.max(0, fPos.z + 130, -168 - fPos.z) * 0.9; if (fPos.y > cl) fPos.y = cl; } } // the arches of the root pass hang 4.5 m over the path: a gliding lens ducks under them
    // slim posts never pass through the lens: it steps aside like a dolly and turns back toward him by half
    let sx = 0; if (G.phys) { const rx = -cy, rz = sy, want = G.phys.lensSlip(fPos, sy, cy, 0.95); let to = want; if (Math.abs(want) > 0.02) { const s = Math.sign(want); a.set(rx * s, 0, rz * s); to = s * Math.min(Math.abs(want), Math.max(0, G.phys.camClear(fPos, a, Math.abs(want) + 0.4) - 0.4)); }
      slip = hard ? to : slip + (to - slip) * damp(Math.abs(to) > Math.abs(slip) ? 9 : 3, dt); C.slip = slip; if (Math.abs(slip) > 0.004) { sx = slip; fPos.x += rx * slip; fPos.z += rz * slip; if (G.terrain) fPos.y = Math.max(fPos.y, G.terrain.height(fPos.x, fPos.z) + 0.35); } }
    if (G.phys) { a.set(P.pos.x, tgt.y + 1.5, P.pos.z); const fy = Math.max(0, G.phys.lensFloor(a, fPos.x, fPos.z) - fPos.y, C.floorAt ? C.floorAt(fPos.x, fPos.z) - fPos.y : 0); rise = hard ? fy : rise + (fy - rise) * damp(fy > rise ? 14 : 4, dt); if (rise > 0.004) fPos.y += rise; }
    // when squeezed close, look at him rather than past him
    const near = clamp((2.6 - C.dist) / 1.8); fLook.copy(fPos).addScaledVector(d, -10); if (rise > 0.004) fLook.y -= rise * 1.85; if (sx) { fLook.x += cy * sx * 0.95; fLook.z -= sy * sx * 0.95; } if (near > 0) { a.set(P.pos.x, tgt.y + 1.45, P.pos.z).sub(fPos); a.multiplyScalar(10 / Math.max(0.5, a.length())).add(fPos); fLook.lerp(a, near * 0.8); }
    if (sunK > 0.004) { const e = clamp(C.pitch + tilt, -0.72, 1.2), c = Math.cos(e) * 10; a.set(fPos.x + sy * c, fPos.y - Math.sin(e) * 10, fPos.z + cy * c); fLook.lerp(a, Math.min(1, sunK * 1.6) * (1 - near)); }
    fovK += (clamp(sp - 5.4, 0, 6) * 0.95 + glideK * 5 + liftK * 6 + clamp(-P.vel.y - 10, 0, 14) * 0.35 - fovK) * damp(3.2, dt);
    roll += (((P.bank || 0) * -0.10 - clamp((P.turnRate || 0) * sp * 0.0009, -0.012, 0.012)) - roll) * damp(4, dt);
  }
  const gazeOn = () => gazeT > 0;
  const climb = P => { const T = G.terrain; if (!T) return 0; const s = Math.hypot(P.vel.x, P.vel.z) || 1, e = 3; return (T.height(P.pos.x + P.vel.x / s * e, P.pos.z + P.vel.z / s * e) - P.pos.y) / e; };
  function setFov(f) { if (Math.abs(f - cam.fov) > 0.004) { cam.fov = f; cam.updateProjectionMatrix(); } }
  function apply(p, l, f, r = 0) { cam.position.copy(p); m4.lookAt(p, l, UP); cam.quaternion.setFromRotationMatrix(m4); if (r) cam.rotateZ(r); setFov(f); }
  function lateUpdate(dt) {
    t += dt; for (let i = eases.length - 1; i >= 0; i--) { const e = eases[i]; if (e.a == null) { e.a = e.o[e.k] ?? e.b; if (e.k === 'yaw') e.b = e.a + wrap(e.b - e.a); } e.t = Math.min(1, e.t + dt / e.d); e.o[e.k] = lerp(e.a, e.b, sm(e.t)); if (e.t >= 1) { eases.splice(i, 1); e.res?.(); } }
    const s = C.shotState; if (turnT > 0) turnT -= dt; // turnT: a heart has opened, the next pictures hand back a view toward the Sun
    if (s) {
      s.t += dt; const raw = clamp(s.t / s.dur), f = typeof s.ease === 'function' ? s.ease : EASE[s.ease] || sm, u = f(raw); s.lut ??= null; spline(s.path, u, s.lut, pos); spline(s.look, u, null, look);
      const fv = Array.isArray(s.fov) ? lerp(s.fov[0], s.fov[s.fov.length - 1], u) : s.fov || C.follow.fov, b = s.breathe ?? 1, D = clamp(pos.distanceTo(look) * 0.01, 0.01, 0.05) * b; pos.x += nz(0.62, 1) * D * 0.7; pos.y += nz(0.71, 4) * D * 0.7;
      apply(pos, look, fv, (s.roll || 0) + nz(0.4, 7) * 0.0022 * b); cam.rotateX(nz(0.53, 2) * 0.0018 * b); cam.rotateY(nz(0.47, 9) * 0.0018 * b); mix(dt); shake(dt);
      if (s.t >= s.dur + (s.hold || 0)) { C.shotState = null; if (turnT > 0 && G.player) { C.yaw = Math.atan2(HK.x - G.player.pos.x, HK.z - G.player.pos.z); C.pitch = 0.04; } const out = s.blendOut ?? 1; if (G.player) { C.snap2(out); } s.res(); }
      return;
    }
    if (rig) { // the ride keeps its own framing. The thumb may look a little to the sides, and lets go of it again
      const I = G.input; ro.yaw = clamp(ro.yaw - (I?.look?.dx || 0) * C.sens * 0.7, -0.7, 0.7); ro.pitch = clamp(ro.pitch + (I?.look?.dy || 0) * C.sens * 0.5 * (C.invertY ? -1 : 1), -0.35, 0.35); C.idle = I?.look?.dx || I?.look?.dy ? 0 : C.idle + dt; if (C.idle > 0.5) { const k = damp(1.6, dt); ro.yaw -= ro.yaw * k; ro.pitch -= ro.pitch * k; }
      rig(dt, ro); d.subVectors(ro.look, ro.pos); C.yaw = Math.atan2(d.x, d.z); C.pitch = clamp(-Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.62, 1.2); fPos.copy(ro.pos); apply(ro.pos, ro.look, ro.fov, ro.roll); mix(dt); shake(dt); return; }
    follow(dt, false); const calm = clamp(1 - Math.hypot(G.player?.vel.x || 0, G.player?.vel.z || 0) / 3); apply(fPos, fLook, C.follow.fov + zf + fovK, roll + nz(0.37, 5) * 0.0012); cam.position.y += nz(0.8, 3) * 0.012 * calm; cam.rotateX(nz(0.5, 2) * 0.0012); cam.rotateY(nz(0.41, 8) * 0.0014); mix(dt); shake(dt);
  }
  // end of a rail: prepare a settled follow pose behind him, keep the current picture as the blend source
  C.snap2 = secs => { const p = keep.copy(cam.position), f = cam.fov; qA.copy(cam.quaternion); C.snap(); if (secs === 1) secs = clamp(cam.position.distanceTo(p) / 18, 1, 2); cam.position.copy(p); cam.quaternion.copy(qA); setFov(f); if (secs > 0) grab(secs); };
  function mix(dt) { if (blend <= 0) return; blend = Math.max(0, blend - dt / blendT); const k = EASE.soft(1 - blend); qB.copy(cam.quaternion); cam.position.lerpVectors(bPos, cam.position, k); cam.quaternion.slerpQuaternions(qA, qB, k); setFov(lerp(bFov, cam.fov, k)); }
  function shake(dt) { if (C.shake > 0.001) { const w = t * 31, s = Math.min(1.6, C.shake) * 0.1; cam.position.x += Math.sin(w) * s * 0.6; cam.position.y += Math.sin(w * 1.3 + 2) * s; cam.rotateZ(Math.sin(w * 0.9) * s * 0.12); cam.rotateX(Math.sin(w * 1.1 + 1) * s * 0.06); C.shake *= Math.exp(-dt * 1.9); } }
  if (G.player) C.snap();
  return { lateUpdate };
}
