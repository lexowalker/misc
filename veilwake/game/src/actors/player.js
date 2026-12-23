// Caelith: movement controller. The visible body, animation and procedural layers live in ./herobody.js.
// Hooks for other mechanics (docs/API2.md): P.drive(fn, {pose}) hands the body to someone else, P.release({vx, vy, vz}) gives it back in the air with both jumps, P.onAttune holds
// functions that may use up a press of the attune button, P.recover() carries him back to the last safe place.
// Every number a designer would touch is in TUNE. The controller runs in slices of at most 1/60 s, so jump arcs are the same at 30, 60 and 120 fps.
import * as THREE from 'three';
import { clamp } from '../core/noise.js';
export const TUNE = {
  run: 6.8, accel: 44, brake: 38, airAccel: 21, airBrake: 4, over: 13,            // over: how fast speed above the run cap bleeds away
  up: 26, cut: 58, down: 30, hang: 0.58, hangV: 1.8, maxFall: 25,                // gravity: rising, rising with jump released, falling, apex hang multiplier
  jump: 9.25, jump2: 8.4, coyote: 0.2, coyoteDeep: 0.3, buffer: 0.14,        // coyoteDeep: the same grace when there is nothing but air below. A late jump also gets back the height already lost
  glideSink: 1.9, glide: 9.5, glideCoast: 5.6, glideAccel: 13, glideMin: 1.85,   // glideMin: clearance needed before held jump opens the wings
  mantle: 1.15, mantleDeep: 1.7, vault: 1.05, reach: 0.75,                       // mantleDeep: how high he can still catch a rim over an abyss
  liftPower: 7.5, attuneCd: 1.1, heavy: 15,
};
const T = TUNE, TAU = Math.PI * 2, wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt);
export async function init(G) {
  const L = G.layout, S = L.SPAWN, ph = G.phys, ev = G.ev, pos = new THREE.Vector3(S.x, G.terrain?.height(S.x, S.z) ?? 0, S.z), vel = new THREE.Vector3(), n = new THREE.Vector3();
  const P = G.player = {
    pos, vel, facing: S.yaw, grounded: true, height: 1.8, state: 'idle', lockInput: false, hidden: false, gliding: false, ground: null, surface: 'ground', slope: 1, depth: 0,
    wingK: 0, attuneCooldown: 0, glowColor: new THREE.Color(1, 0.55, 0.2), bones: { head: null, handL: null, handR: null, spine: null, hips: null },
    speed: 0, lean: 0, bank: 0, pitch: 0, turnRate: 0, accelF: 0, clearance: 0, inLift: null, airTime: 0, visOff: 0, jumps: 0, safe: new THREE.Vector3().copy(pos), safeYaw: S.yaw, TUNE,
    teleport, knock, walkTo, playAnim: (name, o) => body?.playAnim(name, o), stopAnim: f => body?.stopAnim(f), act: (name, o) => body?.act?.(name, o), gesture: () => body?.attune?.(), swing, up: new THREE.Vector3(0, 1, 0), swingK: 0, light: null, lookAt: v => { look = v ? lookV.copy(v) : null; }, get lookTarget() { return look; }, get driver() { return driver; },
    mode: 'walk', pose: null, extra: 0, onAttune: [], recovering: 0, onFall: null, drive, release, recover, setPose, // see above. extra: air jumps he has on top of the usual one
  };
  const lookV = new THREE.Vector3(); let look = null, body = null;
  for (const u of L.UPDRAFTS || []) ph.lifts.push({ x: u.x, z: u.z, r: u.r, y0: u.y0, y1: u.y1, power: T.liftPower, auto: false, enabled: true, updraft: true });

  let coyote = 0, buffer = 0, held = false, prevHeld = false, freshHold = false, cutOk = false, stun = 0, tired = 0, autoGlide = false, wallT = 0, slideT = 0, safeT = 0, spun = 0, walk = null, wadeT = 0, edgeY = 0, lostT = 0, driver = null, recT = 0, recIn = 0, wetT = 0;
  const edgeO = { d: 0, x: 0, z: 0 }, inp = { x: 0, z: 0, m: 0, sx: 0, sy: 0, jump: false, jumpHeld: false, attune: false };
  const wish = { x: 0, z: 0, m: 0 }, man = { on: false, t: 0, T: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0, dx: 0, dz: 0 }, home = { on: false, x: 0, y: 0, z: 0 };

  // ---- someone else moves him: tether, ride, open hands. fn(dt, P, input) runs once per sim step instead of the controller and must write P.pos and P.vel; returning false gives him back.
  // input: x, z wish direction in the world with length m, sx, sy the raw stick (x right, y up), jump and attune (pressed this step), jumpHeld. pose: hang | ride | stand | glide | null
  function drive(fn, { pose = null, grounded = pose === 'stand' } = {}) { if (P.gliding) ev.emit('glide', false); driver = fn; P.mode = 'drive'; P.grounded = grounded; P.ground = null; P.gliding = autoGlide = man.on = home.on = false; P.inLift = null; stun = buffer = coyote = 0; setPose(pose); return () => { if (driver === fn) release(); }; }
  function swing() { P.swingK = 1; } // thrown off a lantern: the legs come through, the body opens (herobody reads it)
  function setPose(p) { if (P.pose === p) return; if (P.pose && P.pose !== 'stand' && P.pose !== 'glide') body?.stopAnim?.(0.3); P.pose = p; if (p === 'hang' || p === 'ride') body?.playAnim?.(p, { loop: true, fade: p === 'hang' ? 0.09 : 0.35 }); }
  function release({ vx = vel.x, vy = vel.y, vz = vel.z, jumps = true, grounded = false } = {}) { if (P.mode !== 'drive') return; driver = null; P.mode = 'walk'; setPose(null); vel.set(vx, vy, vz); P.grounded = grounded; P.ground = null; P.jumps = grounded ? 0 : 1; P.extra = jumps && !grounded ? 1 : 0; P.airTime = grounded ? 0 : 0.15; P.gliding = autoGlide = false; coyote = buffer = 0; cutOk = false; freshHold = false; }
  // ---- fallen where nobody can stand: a breath of dark, and he is back on the last solid place. Under 1.2 s. P.onFall may take over (return true)
  function recover() { if (recT > 0 || P.onFall?.()) return; recT = 1.05; recIn = 0; P.recovering = 1; ev.emit('fell', pos); if (P.mode === 'drive') release(); G.ui?.fade?.(1, 0.28); }
  function recovering(dt) { recT -= dt; if (!recIn && recT < 0.72) { recIn = 1; const s = P.safe; teleport(s.x, s.y + 0.03, s.z, P.safeYaw); ev.emit('respawn'); G.ui?.fade?.(0, 0.5); } if (recIn) vel.x = vel.z = 0; if (recT <= 0) { recT = 0; P.recovering = 0; } }

  function teleport(x, y, z, yaw) {
    if (P.mode === 'drive') { driver = null; P.mode = 'walk'; setPose(null); } P.extra = 0;
    if (recT > 0 && !recIn) { recT = 0; P.recovering = 0; if (!G.stages?.busy) G.ui?.fade?.(0, 0.3); } // somebody else carries him: the fall is forgotten
    if (y == null) y = ph.groundAt(x, z).y, y = Math.max(y, ph.floorY(x, z)); pos.set(x, y, z); vel.set(0, 0, 0); P.grounded = true; P.ground = null; P.gliding = autoGlide = home.on = man.on = false; P.jumps = 0; P.airTime = 0; P.wingK = 0; P.visOff = 0; stun = tired = buffer = 0; P.inLift = null; P.state = 'idle'; P.lean = P.bank = P.pitch = 0;
    if (yaw != null) { P.facing = yaw; if (G.cam) { G.cam.yaw = yaw; G.cam.pitch = G.cam.restPitch ?? 0.12; } } P.safe.copy(pos); P.safeYaw = P.facing; endWalk(); G.U.uPlayer.value.copy(pos); body?.reset?.(); G.cam?.snap();
  }
  function knock(d, power = 9) { const l = Math.hypot(d.x, d.z) || 1; vel.x = d.x / l * power; vel.z = d.z / l * power; vel.y = Math.max(vel.y, 3.2 + power * 0.28); P.grounded = false; stun = 0.34; coyote = 0; man.on = home.on = false; P.jumps = Math.min(P.jumps, 1); if (G.cam) G.cam.shake = Math.max(G.cam.shake, 0.5); body?.hit?.(); }
  // cinematics: walk to a point even while input is locked. Always resolves (arrival, or a timeout if something is in the way)
  function walkTo(x, z, speed = 2.2) { endWalk(); return new Promise(res => { walk = { x, z, speed, res, t: Math.hypot(x - pos.x, z - pos.z) / speed * 1.6 + 2 }; }); }
  function endWalk() { const w = walk; walk = null; w?.res(); }

  const toward = (tx, tz, a) => { const dx = tx - vel.x, dz = tz - vel.z, d = Math.hypot(dx, dz); if (d <= a || d < 1e-6) { vel.x = tx; vel.z = tz; } else { vel.x += dx / d * a; vel.z += dz / d * a; } };
  function doJump(kind) { // 1 ground, 2 air
    if (kind === 2) { vel.y = vel.y > 0 ? Math.sqrt(T.jump2 ** 2 + vel.y ** 2) : T.jump2; P.jumps = 2; spun = 1; if (wish.m > 0.3) { const s = Math.max(Math.hypot(vel.x, vel.z), T.run * 0.85 * wish.m); vel.x += (wish.x * s - vel.x) * 0.65; vel.z += (wish.z * s - vel.z) * 0.65; } } // energy is conserved, so tapping early costs no height
    else { const d = P.grounded ? 0 : clamp(edgeY - pos.y, 0, 1.4); vel.y = Math.sqrt(T.jump * T.jump + 2 * T.up * d); P.jumps = 1; if (P.slope < ph.STEEP && !P.ground) { ph && G.terrain.normal(pos.x, pos.z, n); vel.x += n.x * 5; vel.z += n.z * 5; } }
    P.grounded = false; P.gliding = false; coyote = buffer = 0; cutOk = true; home.on = false; P.airTime = 0.02; if (kind === 2 && P.extra > 0) { P.extra--; P.jumps = 1; } ev.emit('jump', { n: kind }); body?.jump?.(kind);
  }
  function bounce(c) {
    const pw = Math.min(40, c.bounce === true ? 14 : c.bounce); vel.y = pw; pos.y += 0.04; P.grounded = false; P.jumps = 1; cutOk = false; coyote = buffer = 0; P.airTime = 0.02; P.gliding = autoGlide = false; home.on = false; spun = pw > 18 ? 1 : 0;
    let b = c.to ? c : null; for (const q of pos.z <= -950 ? G.layout2.BOUNCERS2 : L.BOUNCERS) if (Math.hypot(q.x - c.x, q.z - c.z) < 1.5) b = q; if (b?.to) { home.x = b.to[0]; home.z = b.to[1]; home.y = b.to[2] ?? pos.y; home.on = true; }
    ev.emit('bounce', pos.clone()); body?.bounce?.(pw); if (G.cam) G.cam.shake = Math.max(G.cam.shake, 0.25);
  }
  // running into a bounce cap from the side launches too: nobody should have to hop onto a trampoline
  const caps = []; let capN = -1; function capAt() { if (capN !== ph.rev) { caps.length = 0; for (const c of ph.list) if (c.bounce && c.type === 'cyl') caps.push(c); capN = ph.rev; }
    for (let i = 0; i < caps.length; i++) { const c = caps[i], t = c.y1 + (c.dome || 0); if (c.enabled && vel.y <= 0.01 && pos.y < t + 0.02 && pos.y > t - 1.6 && (pos.x - c.x) ** 2 + (pos.z - c.z) ** 2 < (c.r - 0.25) ** 2) return c; } return null; }
  function startMantle(l, dx, dz) { man.on = true; man.t = 0; man.x0 = pos.x; man.y0 = pos.y; man.z0 = pos.z; man.x1 = l.x; man.y1 = l.y; man.z1 = l.z; man.dx = dx; man.dz = dz; man.T = 0.13 + 0.17 * clamp((l.y - pos.y) / 1.1); P.gliding = autoGlide = false; home.on = false; body?.mantle?.(man.T); }

  function slice(dt) {
    P.airTime = P.grounded ? 0 : P.airTime + dt; if (P.grounded) { coyote = 1; edgeY = pos.y; } else if (P.airTime > (P.clearance > 3 ? T.coyoteDeep : T.coyote)) coyote = 0; buffer -= dt; stun -= dt; tired -= dt;
    if (man.on) { // ledge grab: rise first, then forward
      man.t = Math.min(1, man.t + dt / man.T); const u = 1 - (1 - man.t) ** 2.2, w = man.t * man.t * (3 - 2 * man.t); pos.set(man.x0 + (man.x1 - man.x0) * w, man.y0 + (man.y1 - man.y0) * u, man.z0 + (man.z1 - man.z0) * w); vel.set(0, 0, 0); P.state = 'mantle';
      if (man.t >= 1) { man.on = false; P.grounded = true; P.jumps = 0; const s = wish.m > 0.2 ? 4.4 : 0.6; vel.set(man.dx * s, 0, man.dz * s); P.airTime = 0; ev.emit('land', { speed: 2, surface: 'ledge', heavy: false }); } return;
    }
    const wade = clamp(P.depth / ph.WADE), onSlide = P.grounded && !P.ground && P.slope < ph.STEEP && P.depth <= 0;
    // --- lifts ---
    let lift = null; for (let i = 0; i < ph.lifts.length; i++) { const l = ph.lifts[i]; if (l.enabled === false) continue; const r = l.r + (l.auto ? 0 : 0.5); if ((pos.x - l.x) ** 2 + (pos.z - l.z) ** 2 < r * r && pos.y > l.y0 - 1.5 && pos.y < l.y1 + 1.2) { lift = l; if (l.auto) break; } }
    if (P.inLift?.auto && !lift && !P.grounded) { autoGlide = true; vel.y = Math.max(vel.y, 4.5); } // stepping out of the light column: wings open on their own
    P.inLift = lift;
    const wantGlide = (held || autoGlide) && !P.grounded && stun <= 0;
    if (!P.grounded && !P.gliding && wantGlide) {
      const can = lift ? P.airTime > 0.1 : freshHold && P.jumps >= 2 && vel.y < 2 ? P.clearance > 1.1 : vel.y < -0.4 && P.clearance > T.glideMin; if (can && !(home.on && vel.y > 0)) { P.gliding = true; home.on = false; P.jumps = Math.max(P.jumps, 1); ev.emit('glide', true); }
    }
    if (P.gliding && (!wantGlide || P.grounded)) { P.gliding = false; ev.emit('glide', false); }
    // --- horizontal ---
    const max = T.run * (1 - 0.42 * wade) * (tired > 0 ? 0.45 : 1), sp = Math.hypot(vel.x, vel.z), ctl = stun > 0 ? 0.12 : 1;
    if (lift?.auto) { const ey = lift.y1 - pos.y, free = clamp(1 - (ey - 1) / 2.5), k = damp(3, dt), wx = wish.x * wish.m * (3.5 + 5.5 * free), wz = wish.z * wish.m * (3.5 + 5.5 * free), pull = 1.9 * (1 - free * Math.min(1, wish.m * 2)); vel.x += (wx + (lift.x - pos.x) * pull - vel.x) * k; vel.z += (wz + (lift.z - pos.z) * pull - vel.z) * k; }
    else if (P.gliding) {
      let tx, tz; if (wish.m > 0.12) { const s = T.glide * (0.55 + 0.45 * wish.m); tx = wish.x * s; tz = wish.z * s; } else { tx = Math.sin(P.facing) * T.glideCoast * (lift ? 0.15 : 1); tz = Math.cos(P.facing) * T.glideCoast * (lift ? 0.15 : 1); }
      if (lift && wish.m < 0.3) { tx += (lift.x - pos.x) * 1.1; tz += (lift.z - pos.z) * 1.1; } toward(tx, tz, T.glideAccel * dt * ctl);
    } else if (onSlide) { G.terrain.normal(pos.x, pos.z, n); const l = Math.hypot(n.x, n.z) || 1, k = 24 * (1 - n.y) * dt * 1.6; vel.x += n.x / l * k + wish.x * wish.m * 9 * dt; vel.z += n.z / l * k + wish.z * wish.m * 9 * dt; const s = Math.hypot(vel.x, vel.z); if (s > 11) { vel.x *= 11 / s; vel.z *= 11 / s; } }
    else {
      const tx = wish.x * wish.m * max, tz = wish.z * wish.m * max; let a = P.grounded ? (wish.m > 0.05 ? T.accel : T.brake) : wish.m > 0.05 ? T.airAccel : T.airBrake; if (sp > max + 0.3 && wish.m > 0.3 && wish.x * vel.x + wish.z * vel.z > 0) a = P.grounded ? T.over * 1.5 : T.over * 0.5;
      if (home.on) { // homing arc after a bounce cap
        const g1 = T.up, dy = pos.y + (vel.y > 0 ? vel.y * vel.y / (2 * g1) : 0) - home.y, v0 = vel.y < 0 ? -vel.y : 0, tt = (vel.y > 0 ? vel.y / g1 : 0) + (Math.sqrt(v0 * v0 + 2 * T.down * Math.max(0.01, dy)) - v0) / T.down, dx = home.x - pos.x, dz = home.z - pos.z, d = Math.hypot(dx, dz) || 1;
        if ((wish.m > 0.4 && (wish.x * dx + wish.z * dz) / d < 0.2 && d > 2.5) || dy < -0.2 || P.grounded) home.on = false; else { const s = Math.min(14, d / Math.max(0.18, tt)); toward(dx / d * s, dz / d * s, 46 * dt); }
      }
      if (!home.on) toward(tx, tz, a * dt * ctl);
    }
    // --- jump ---
    if (buffer > 0 && !lift?.auto && stun < 0.15) {
      if (P.grounded || coyote > 0) { if (!P.ground?.bounce) doJump(1); }
      else if (P.jumps < 2) { if (!(vel.y < 0 && P.clearance < 0.55)) doJump(2); }
    }
    // --- vertical ---
    if (lift && (lift.auto || P.gliding)) { const top = lift.y1 - 0.6 + Math.sin(G.time * 1.7) * 0.25, v = clamp((top - pos.y) * 1.6, -3, lift.power || T.liftPower); vel.y += (v - vel.y) * damp(lift.auto ? 2.6 : 4.5, dt); if (P.grounded && lift.auto && vel.y > 0) { pos.y += 0.05; P.grounded = false; P.airTime = 0.05; } }
    else if (P.gliding) { const v = -T.glideSink * (wish.m < 0.12 ? 0.92 : 1); vel.y += (v - vel.y) * damp(vel.y < v ? 6 : 3.2, dt); }
    else if (!P.grounded || vel.y > 0) { let g = vel.y > 0 ? (cutOk && !held ? T.cut : T.up) : T.down; if (Math.abs(vel.y) < T.hangV && (held || !cutOk)) g *= T.hang; vel.y = Math.max(-T.maxFall, vel.y - g * dt); }
    // world edge: a soft hand on the chest, never an invisible wall
    let ex = 0, ez = 0, edge = 0; if (pos.z > -138) { edge = Math.abs(pos.x) - 58; ex = Math.sign(pos.x); if (pos.z - 30 > edge) { edge = pos.z - 30; ex = 0; ez = 1; } } else if (pos.z > -345 && pos.z < -172) { const d = Math.hypot(pos.x, pos.z + 272); edge = d - 112; ex = pos.x / d; ez = (pos.z + 272) / d; }
    else if (pos.z <= -950) { const o = G.layout2.edgeAt(G.realm.name(pos.z), pos.x, pos.z, edgeO); edge = o.d; ex = o.x; ez = o.z; }
    if (edge > 0 && pos.y < 90) { const vn = vel.x * ex + vel.z * ez, lim = Math.max(-2, 6 - edge * 1.5); if (vn > lim) { vel.x -= (vn - lim) * ex; vel.z -= (vn - lim) * ez; } }
    // --- integrate ---
    const wasG = P.grounded, y0 = pos.y, preV = vel.y, air = P.airTime; P.move = 1; ph.move(P, dt);
    if (P.airTime > 0.25 || P.grounded) { const c = capAt(); if (c) { pos.y = Math.max(pos.y, ph.topOf(c, pos.x, pos.z)); bounce(c); return; } }
    if (P.grounded) {
      if (P.ground?.bounce && P.ground.enabled) { bounce(P.ground); return; }
      const dy = pos.y - y0, exp = Math.hypot(vel.x, vel.z) * dt * 1.15 + 0.01; if (wasG && Math.abs(dy) > exp) P.visOff = clamp(P.visOff - (dy - Math.sign(dy) * exp), -0.5, 0.5); // smooth small steps
      if (!wasG) {
        P.extra = 0; const v = Math.max(P.impact, -preV), heavy = v > T.heavy && P.depth < 0.4; P.jumps = 0; autoGlide = false; home.on = false; if (P.gliding) { P.gliding = false; ev.emit('glide', false); }
        if (heavy) { tired = 0.3; if (G.cam) G.cam.shake = Math.max(G.cam.shake, 0.35 + (v - T.heavy) * 0.05); }
        if (air > 0.09 && v > 1.2) { ev.emit('land', { speed: v, surface: P.surface, heavy }); body?.land?.(v, heavy); }
      }
      // vault: running into something waist high climbs it
      if (P.hitWall && wish.m > 0.4 && wish.x * P.wallX + wish.z * P.wallZ < -0.5) { wallT += dt; if (wallT > 0.09) { const l = ph.ledge(pos.x, pos.y, pos.z, wish.x, wish.z, 0.4, T.vault, 0.35); if (l && !l.c.bounce) { startMantle(l, wish.x, wish.z); wallT = 0; } } } else wallT = 0;
      if (P.slope > 0.8 && recT <= 0 && !P.ground?.noSafe && (pos.z > -950 || P.depth < 0.5) && (!P.ground?.thin || P.ground.safe) && !(P.ground && P.ground.r < 2) && (safeT += dt) > 0.4) { P.safe.copy(pos); P.safeYaw = P.facing; safeT = 0; }
    } else {
      if (wasG && vel.y <= 0) P.jumps = 0; if (coyote <= 0 && P.jumps === 0) P.jumps = 1;
      // mantle: close to a rim and pushing towards it is enough
      if (vel.y < 1.5 && stun <= 0 && P.airTime > 0.12 && wish.m > 0.25 && !lift?.auto) { const l = ph.ledge(pos.x, pos.y, pos.z, wish.x, wish.z, -0.3, P.clearance > 5 ? T.mantleDeep : T.mantle, T.reach); if (l && !(l.y < pos.y && Math.hypot(l.x - pos.x, l.z - pos.z) < 0.5) && !(l.c.bounce)) startMantle(l, wish.x, wish.z); }
    }
  }

  // herobody is optional: the controller must work without it (node tests run it bare)
  if (G.scene) try { body = await (await import('./herobody.js')).createBody(G, P); } catch (e) { console.error('[player] body', e); }
  let prevFace = P.facing, prevSpF = 0;
  function update(dt) {
    if (dt <= 0) return; const I = G.input || {}, cy = G.cam?.yaw ?? Math.PI, fx = Math.sin(cy), fz = Math.cos(cy); let locked = P.lockInput || !!walk; const mv = I.move;
    // wish direction (world) and magnitude. The curve gives a wide walking band on a thumb stick
    let mx = 0, mz = 0; if (!locked && mv) { mx = -fz * mv.x + fx * mv.y; mz = fx * mv.x + fz * mv.y; } let m = Math.hypot(mx, mz); wish.x = m ? mx / m : 0; wish.z = m ? mz / m : 0; m = clamp((m - 0.1) / 0.82); wish.m = m > 0 ? 0.14 + 0.86 * m ** 1.6 : 0;
    if (walk) { const dx = walk.x - pos.x, dz = walk.z - pos.z, d = Math.hypot(dx, dz); walk.t -= dt; if (d < 0.18 || walk.t < 0) { vel.x *= 0.3; vel.z *= 0.3; wish.m = 0; endWalk(); } else { wish.x = dx / d; wish.z = dz / d; wish.m = Math.min(1, walk.speed / T.run) * clamp(d / 0.7, 0.3, 1); } }
    held = !locked && !!I.jumpHeld; if (!locked && I.jump) { buffer = T.buffer; freshHold = true; } if (!held) freshHold = false; if (locked) buffer = 0; prevHeld = held;
    P.clearance = pos.y - ph.support(pos.x, pos.z, pos.y + 0.3).y; if (P.clearance > 60) P.clearance = 60;
    P.attuneCooldown = Math.max(0, P.attuneCooldown - dt / T.attuneCd);
    if (recT > 0) { recovering(dt); wish.m = 0; held = false; buffer = 0; }
    if (!locked && I.attune && recT <= 0) { let used = false; for (let i = 0; i < P.onAttune.length && !used; i++) used = P.onAttune[i](pos) === true; if (!used && P.attuneCooldown <= 0 && (P.mode !== 'drive' || P.pose !== 'ride')) attune(); }
    if (driver) return driven(dt, locked, I); if (G.stages?.busy) { vel.set(0, 0, 0); return; } // between two lands there is no ground
    const k = Math.max(1, Math.ceil(dt * 60 - 0.05)), h = dt / k; for (let i = 0; i < k; i++) slice(h);
    // facing, lean, bank
    const sp = P.speed = Math.hypot(vel.x, vel.z); let want = P.facing; if (P.gliding ? sp > 1 : wish.m > 0.05 && !(stun > 0)) want = P.gliding ? Math.atan2(vel.x, vel.z) : Math.atan2(wish.x, wish.z); else if (P.grounded && P.slope < ph.STEEP && !P.ground && sp > 2) want = Math.atan2(vel.x, vel.z);
    let d = wrap(want - P.facing); P.facing = wrap(P.facing + d * damp(P.gliding ? 5 : P.grounded ? 15 : 9, dt));
    const tr = clamp(wrap(P.facing - prevFace) / dt, -9, 9); prevFace = P.facing; P.turnRate += (tr - P.turnRate) * damp(10, dt); const spF = vel.x * Math.sin(P.facing) + vel.z * Math.cos(P.facing); P.accelF += (clamp((spF - prevSpF) / dt, -40, 40) - P.accelF) * damp(9, dt); prevSpF = spF;
    P.lean += (clamp(-P.turnRate * sp * 0.012, -0.3, 0.3) * (P.grounded ? 1 : 0.4) - P.lean) * damp(9, dt);
    P.bank += ((P.gliding ? clamp(-P.turnRate * 0.42 - (wish.m ? Math.sin(wrap(Math.atan2(wish.x, wish.z) - P.facing)) * 0.5 : 0), -0.8, 0.8) : 0) - P.bank) * damp(5, dt);
    P.pitch += ((P.gliding ? clamp((sp - 4) / 5.5) * (P.inLift ? 0.35 : 1) : 0) - P.pitch) * damp(4, dt);
    P.wingK += ((P.gliding ? 1 : 0) - P.wingK) * damp(P.gliding ? 9 : 7, dt); if (P.wingK < 0.002) P.wingK = 0; P.visOff *= 1 - damp(13, dt);
    P.state = man.on ? 'mantle' : P.gliding ? 'glide' : P.inLift?.auto && !P.grounded ? 'lift' : !P.grounded ? (vel.y > 0 ? 'jump' : 'fall') : P.slope < ph.STEEP && !P.ground && P.depth <= 0 ? 'slide' : P.depth > 0.35 && sp > 0.4 ? 'wade' : sp > 3.4 ? 'run' : sp > 0.25 ? 'walk' : 'idle';
    if (P.depth > 0.15 && sp > 1.5) { if ((wadeT -= dt * sp) < 0) { wadeT = 2.4; ev.emit('wade', pos); } }
    if (pos.z <= -950) { const s = G.realm.at(pos.z), v = s.voidY; if (s.water != null && pos.y < s.water - 0.2 && !P.grounded && wetT <= 0 && vel.y < -2) { wetT = 0.8; ev.emit('splash', pos); } wetT -= dt; if ((pos.y < v || adrift(dt)) && recT <= 0) recover(); }
    if (sinking(dt)) G.story?.respawn?.();
    // last resort if nobody respawned him: far below everything means go back to the last solid place
    if (pos.y < -75 && pos.z > -950) { const y = P.safe.y; teleport(P.safe.x, y + 0.05, P.safe.z, P.safeYaw); ev.emit('respawn'); }
    G.U.uPlayer.value.copy(pos);
  }
  function driven(dt, locked, I) {
    inp.x = wish.x; inp.z = wish.z; inp.m = wish.m; inp.sx = locked ? 0 : I.move?.x || 0; inp.sy = locked ? 0 : I.move?.y || 0; inp.jump = !locked && !!I.jump; inp.jumpHeld = held; inp.attune = !locked && !!I.attune; buffer = 0; P.airTime += dt; P.inLift = null;
    const f = driver, x = pos.x, y = pos.y, z = pos.z, on = f(dt, P, inp); if (on === false && driver === f) release(); P.speed = Math.hypot(vel.x, vel.z); if (!Number.isFinite(pos.x + pos.y + pos.z)) { pos.set(x, y, z); vel.set(0, 0, 0); }
    if (P.pose !== 'ride' && P.pose !== 'stand' && P.speed > 1) P.facing = wrap(P.facing + wrap(Math.atan2(vel.x, vel.z) - P.facing) * damp(9, dt)); const tr = clamp(wrap(P.facing - prevFace) / dt, -9, 9); prevFace = P.facing; P.turnRate += (tr - P.turnRate) * damp(10, dt); P.accelF *= 1 - damp(6, dt); prevSpF = 0; P.lean *= 1 - damp(9, dt);
    const gl = P.pose === 'glide'; if (gl !== P.gliding && driver) { P.gliding = gl; ev.emit('glide', gl); } if (P.pose !== 'ride') { P.bank += ((gl ? clamp(-P.turnRate * 0.42 - inp.sx * 0.45, -0.8, 0.8) : 0) - P.bank) * damp(5, dt); P.pitch += ((gl ? 0.85 : 0) - P.pitch) * damp(4, dt); }
    P.wingK += ((gl ? 1 : 0) - P.wingK) * damp(gl ? 9 : 7, dt); if (P.wingK < 0.002) P.wingK = 0; P.visOff *= 1 - damp(13, dt); P.state = gl ? 'glide' : P.pose || (P.grounded ? 'idle' : 'fall'); if (P.pose === 'stand') { P.grounded = true; P.state = 'idle'; P.speed = 0; } G.U.uPlayer.value.copy(pos);
  }
  // Over the abyss: is there still anything he could reach from here? Wings trade 1 m of height for 5 m of distance, a rim can be caught mantleDeep below it and a
  // jump still in hand is worth 1.3 m. When no isle, shore or rising wind is left within that cone the fall is over: fade at once instead of a long glide into nothing
  function sinking(dt) {
    if (P.grounded || man.on || P.inLift || P.lockInput || pos.z > -362 || pos.z <= -950 || P.clearance < 8 || !G.story?.respawn || G.story.inScene) { lostT = 0; return false; }
    const slope = T.glideSink / T.glide, y = pos.y + T.mantleDeep + (P.jumps < 2 ? 1.3 : 0) + (vel.y > 0 ? vel.y * vel.y / (2 * T.up) : 0), hope = (x, z, r, top) => y - Math.max(0, Math.hypot(x - pos.x, z - pos.z) - r) * slope > top;
    let ok = hope(L.SANCTUM.x, L.SANCTUM.z, L.SANCTUM.r, L.SANCTUM.y); for (let i = 0; i < L.ISLES.length && !ok; i++) ok = hope(L.ISLES[i].x, L.ISLES[i].z, L.ISLES[i].r, L.ISLES[i].y);
    const sp = Math.hypot(vel.x, vel.z); if (!ok && sp > 3) { // a wind only counts while he is flying at it, the shore of the fen only while he heads home
      for (let i = 0; i < ph.lifts.length && !ok; i++) { const l = ph.lifts[i]; if (l.enabled === false) continue; const dx = l.x - pos.x, dz = l.z - pos.z, d = Math.hypot(dx, dz) || 1; ok = d < 40 && (vel.x * dx + vel.z * dz) / (sp * d) > (d < l.r * 2 ? 0.3 : 0.85) && pos.y - Math.max(0, d - l.r) * slope > l.y0; }
      if (!ok && G.terrain && pos.z > -400) for (let d = 4; d <= 32 && !ok; d += 7) { const h = G.terrain.height(pos.x + vel.x / sp * d, pos.z + vel.z / sp * d); ok = h > -20 && pos.y - d * slope > h; }
    }
    lostT = ok ? 0 : lostT + dt; if (lostT < 0.12) return false; lostT = 0; return true;
  }
  // The same question beyond the gate, asked ten times a second over a pit without a floor: platforms close by or ahead, the rim ahead, a wind he flies at, a lantern whose thread could still catch him
  let driftT = 0, askT = 0, lostNow = false; function adrift(dt) {
    if (P.grounded || man.on || P.inLift || P.lockInput || recT > 0 || G.stages?.busy || vel.y > 0.5 || G.terrain.height(pos.x, pos.z) > (pos.z < -4380 ? -3.5 : -20) || (pos.z < -4380 ? pos.y > 6 && P.clearance < 8 : P.clearance < 8)) { driftT = 0; return false; }
    if ((askT -= dt) <= 0) { askT = 0.1; const slope = T.glideSink / T.glide, y = pos.y + T.mantleDeep + (P.jumps < 2 ? 1.3 : 0), l = ph.list; let ok = false;
      for (let i = 0; i < l.length && !ok; i++) { const c = l[i]; if (!c.enabled || c.top === 'none' || c.noSafe) continue; const top = c.type === 'cyl' ? c.y1 : c.type === 'box' ? c.y + c.hy : 1e3, r = c.type === 'cyl' ? c.r : Math.min(c.hx || 0, c.hz || 0); if (top > y || top < pos.y - 40) continue; const dx = c.x - pos.x, dz = c.z - pos.z, d = Math.hypot(dx, dz), sp = Math.hypot(vel.x, vel.z); ok = d < 60 && y - Math.max(0, d - r) * slope > top && (d < r + (P.airTime > 3.5 ? 3 : 8) || sp < 2 || (vel.x * dx + vel.z * dz) > 0.3 * sp * d); }
      const w0 = Math.hypot(vel.x, vel.z) > 2 ? Math.atan2(vel.x, vel.z) : P.facing; const q = P.airTime > 3.5 ? 0 : 2; for (let a = -q; a <= q && !ok; a++) for (let d = 3; d <= (q ? 30 : 15) && !ok; d += 3) { const h = G.terrain.height(pos.x + Math.sin(w0 + a * 0.45) * d, pos.z + Math.cos(w0 + a * 0.45) * d); ok = h > (pos.z < -4380 ? -2.6 : -12) && y - d * slope > h; }
      const w = G.tether?.lamps; if (w) for (let i = 0; i < w.length && !ok; i++) { const q = w[i]; ok = q.life > 0.5 && q.stage === G.stages?.now && q.y - pos.y < 9 && Math.hypot(q.x - pos.x, q.y - pos.y, q.z - pos.z) < 17; }
      const sp = Math.hypot(vel.x, vel.z); for (let i = 0; i < ph.lifts.length && !ok; i++) { const q = ph.lifts[i]; if (q.enabled === false) continue; const dx = q.x - pos.x, dz = q.z - pos.z, d = Math.hypot(dx, dz) || 1; ok = d < 40 && sp > 3 && (vel.x * dx + vel.z * dz) / (sp * d) > (d < q.r * 2 ? 0.3 : 0.85) && pos.y - Math.max(0, d - q.r) * slope > q.y0; }
      lostNow = !ok; }
    driftT = lostNow ? driftT + dt : Math.max(0, driftT - dt * 0.5); if (driftT < 0.3) return false; driftT = 0; return true;
  }
  function attune() { P.attuneCooldown = 1; if (!P.grounded && vel.y < 0 && !P.gliding) vel.y = Math.max(vel.y, 1.5); ev.emit('pulse', pos.clone()); body?.attune?.(); }
  P.attune = attune;
  return { update, lateUpdate(dt) { body?.update(dt); } };
}
