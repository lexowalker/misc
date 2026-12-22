// Holding: he stands near something, keeps his hand open, and it fills. Hearts of the ash land, the Sun, letting go at dawn. Also statues he kneels to.
// Kind to thumbs: tapping fills it in steps, letting go only drains slowly, a slip of the thumb costs nothing, and after a while it fills by itself. Contract: docs/API2.md, mechanics
import * as THREE from 'three';
import * as L2 from '../world/layout2.js';
const damp = (r, dt) => 1 - Math.exp(-r * dt), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const HOLD = { tap: 0.13, drain: 0.045, idle: 22, auto: 3.2, grace: 0.35 }; // tap: what one press gives, idle: seconds near it without a touch until it fills alone, in `auto` seconds
const GOLD = [1, 0.7, 0.32];
export function create(G, M) {
  const P = G.player, ev = G.ev, open = [], v = new THREE.Vector3(), hand = new THREE.Vector3(), acts = { on: false, name: null };
  // ---------- the gesture ----------
  function start({ x = 0, y = 0, z = 0, r = 5, secs = 2.5, color = GOLD, kind = 'hold', always = false, act = 'tend', drain = HOLD.drain, idle = HOLD.idle, onFill, quiet = false } = {}) {
    const h = M.handle({ x, y, z, r, secs, color, kind, always, act, drain, idle, onFill, quiet, k: 0, near: false, held: 0, wait: 0, beat: 0, notch: 0, cancel() { const i = open.indexOf(h); if (i >= 0) open.splice(i, 1); if (cur === h) let_go(); h.finish(false); } }); open.push(h); return h; }
  G.hold = M.hold = { start, HOLD, list: open, get current() { return cur; } };
  let cur = null, press = 0; const near = h => h.always || Math.hypot(h.x - P.pos.x, h.z - P.pos.z) < h.r && Math.abs(h.y - P.pos.y) < 4.5;
  function let_go() { if (acts.on) { acts.on = false; P.stopAnim?.(0.5); P.lookAt?.(null); } G.ui?.touch?.fill?.(0); cur = null; }
  M.taker('hold', () => { if (!cur) return false; press = 1; return true; });
  function hands() { const b = P.bones; if (b?.handR?.getWorldPosition) return b.handR.getWorldPosition(hand); return hand.set(P.pos.x + Math.sin(P.facing) * 0.5, P.pos.y + 1.1, P.pos.z + Math.cos(P.facing) * 0.5); }
  function hold(dt) {
    let n = null, bd = 1e9; if (!P.recovering && P.mode === 'walk' && !G.stages?.busy) for (let i = 0; i < open.length; i++) { const h = open[i]; h.near = near(h); if (h.near) { const d = h.always ? 0 : Math.hypot(h.x - P.pos.x, h.z - P.pos.z); if (d < bd) { bd = d; n = h; } } } if (n !== cur) { if (cur) let_go(); cur = n; if (n) n.wait = 0; }
    M.offer(cur && (cur.always || M.free()) ? cur.kind === 'heart' ? 'heart' : 'hold' : null, 'hold'); for (let i = 0; i < open.length; i++) { const h = open[i]; if (h !== cur && h.k > 0) h.k = Math.max(0, h.k - dt * h.drain); if (h !== cur) h.onFill?.(h.k, dt); }
    const h = cur; if (!h) { press = 0; return; } const down = !!G.input?.attuneHeld && (!P.lockInput || h.always); if (press) { h.k += HOLD.tap * 0.6; h.held = HOLD.grace; h.wait = 0; G.ui?.touch?.buzz?.(8); } press = 0; if (down) { h.held = HOLD.grace; h.wait = 0; } else { h.held -= dt; h.wait += dt; }
    const alone = h.wait > h.idle, on = h.held > 0 || alone; if (on) h.k += dt / (alone ? Math.max(HOLD.auto, h.secs) : h.secs); else h.k = Math.max(0, h.k - h.drain * dt);
    if (on && !acts.on && h.act && P.speed < 1.6 && P.grounded) { acts.on = true; P.facing = Math.atan2(h.x - P.pos.x, h.z - P.pos.z); P.playAnim?.(h.act, { hold: true, fade: 0.35 }); P.lookAt?.(v.set(h.x, h.y + 1.4, h.z)); } else if (acts.on && (!on && h.held < -0.6 || P.speed > 1.8)) { acts.on = false; P.stopAnim?.(0.4); P.lookAt?.(null); }
    G.ui?.touch?.fill?.(cl(h.k)); if (on) { h.beat -= dt; if (h.beat <= 0) { h.beat = 0.12 - 0.05 * h.k; stream(h); } const s = Math.floor(h.k * 5); if (s > h.notch && h.k < 1) { h.notch = s; G.ui?.touch?.buzz?.(8 + s * 3); if (!h.quiet) G.audio?.play?.('heart_beat', { vol: 0.5 + 0.12 * s, rate: 0.95 + s * 0.05, pos: v.set(h.x, h.y + 1, h.z) }); } }
    h.onFill?.(cl(h.k), dt); if (h.k >= 1) { h.k = 1; const i = open.indexOf(h); if (i >= 0) open.splice(i, 1); let_go(); G.ui?.touch?.buzz?.(35); h.finish(true); }
  }
  function stream(h) { // light runs from his hand into the thing
    const S = G.vfx?.particles; if (!S?.S) return; hands(); const s = S.S, tx = h.x - hand.x, ty = h.y + 1.6 - hand.y, tz = h.z - hand.z, L = 0.75;
    for (let i = 0; i < 3; i++) { const a = Math.random() * 6.283, w = 0.5 + Math.random(); s.type = i ? 0 : 1; s.size = i ? 0.035 + 0.03 * Math.random() : 0.014; s.life = L * (0.8 + Math.random() * 0.4); s.drag = 0.01; s.grav = 0; s.turb = 0.5; s.stretch = 0.25; s.grow = 0.6; s.swirl = 0; s.flick = 0.2; s.delay = Math.random() * 0.1; s.x = hand.x; s.y = hand.y; s.z = hand.z; s.vx = tx / s.life + Math.cos(a) * w * 0.5; s.vy = ty / s.life + Math.sin(a) * w * 0.5; s.vz = tz / s.life + Math.sin(a * 2) * w * 0.4; const c = h.color, g = 5 * (0.6 + 0.8 * h.k); s.r = c[0] * g; s.g = c[1] * g; s.b = c[2] * g; s.r2 = c[0]; s.g2 = c[1] * 0.6; s.b2 = c[2] * 0.4; S.emit(); }
  }
  // ---------- statues: a thin guard. fauna draws them and keeps how far they are awake ----------
  const own = [...L2.STATUES.map(s => ({ ...s, kind: 'land' })), ...L2.SUN.statues.map(s => ({ ...s, id: 'sun:' + s.id, kind: 'sun' })), ...L2.SUN.shelters.map(s => ({ ...s, id: 'sun:' + s.id, kind: 'guard' }))].map(s => ({ id: s.id, x: s.x, z: s.z, y: 0, yaw: s.yaw || 0, group: s.group ?? null, kind: s.kind, first: s.w === 'first', woken: false, shown: s.kind !== 'guard', asked: false })), byId = new Map(own.map(s => [s.id, s]));
  const drawn = () => G.stages?.get?.('ash')?.items?.statues, real = id => { const d = drawn(); return d && d !== true ? d : null; };
  const A = G.statues = M.statues = { list: own, count: 0, hold0: false, get: id => byId.get(id) || byId.get('sun:' + id) || null,
    woken(id) { const s = A.get(id); if (!s) return false; const r = real()?.get?.(s.id); return s.woken || !!r?.awake; },
    wake(id, delay = 0) { const s = A.get(id); if (!s || s.woken || s.asked) return; if (typeof delay === 'object') delay = delay?.delay || 0; s.asked = true; const d = real(); if (d?.wake) d.wake(s.id, { delay }); else later.push({ t: delay, s }); },
    wakeGroup(i, { x, z, speed = 13 } = {}) { for (const s of own) if (s.group === i) A.wake(s.id, x == null ? 0.4 * (s.id.length + own.indexOf(s) % 5) : Math.hypot(s.x - x, s.z - z) / speed); },
    guards(on) { for (const s of own) if (s.kind === 'guard') { s.shown = on; s.woken = on; const r = real(); r?.show?.(s.id, on); if (on) r?.wake?.(s.id, { silent: true }); } },
    reset() { for (const s of own) { s.woken = s.asked = false; s.shown = s.kind !== 'guard'; } A.count = 0; } };
  const later = [], done = s => { if (s.woken) return; s.woken = s.asked = true; A.count++; if (G.life) G.life.bloom(s.x, s.z, 6, { secs: 1.4, kind: 'statue', quiet: true }); };
  ev.on('statue', e => { const s = byId.get(e?.id ?? e); if (s) { done(s); G.vfx?.burst?.('statue', v.set(s.x, M.ground(s.x, s.z, P.pos.y + 6), s.z)); G.ui?.touch?.buzz?.(16); } });
  let kneelT = 0; const close = () => { if (G.stages?.now !== 'ash') return null; let b = null, bd = 5; for (const s of own) { if (s.kind !== 'land' || s.woken || s.asked || s.group != null || (s.first && A.hold0)) continue; const d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z); if (d < bd) { bd = d; b = s; } } return b; };
  ev.on('pulse', () => { const s = close(); if (!s || !M.free() || kneelT > 0) return; A.wake(s.id, 0.55); if (P.grounded && P.mode === 'walk') { kneelT = 1.9; P.facing = Math.atan2(s.x - P.pos.x, s.z - P.pos.z); P.playAnim?.('tend', { hold: true, fade: 0.3 }); P.lookAt?.(new THREE.Vector3(s.x, M.ground(s.x, s.z, P.pos.y + 3) + 1.8, s.z)); } });
  function statues(dt) { for (let i = later.length - 1; i >= 0; i--) { const q = later[i]; if ((q.t -= dt) > 0) continue; later.splice(i, 1); ev.emit('statue', { id: q.s.id, x: q.s.x, z: q.s.z, count: A.count + 1 }); G.audio?.play?.('statue_wake', { pos: v.set(q.s.x, P.pos.y, q.s.z) }); }
    if (kneelT > 0) { kneelT -= dt; if (kneelT <= 0 || P.speed > 2.2) { kneelT = 0; if (!acts.on) { P.stopAnim?.(0.5); P.lookAt?.(null); } } } const s = close(); M.offer(s ? 'statue' : null, 'statue'); }
  // ---------- hearts ----------
  const hearts = L2.HEARTS.map(h => ({ id: h.id, name: h.name, x: h.x, y: h.y, z: h.z, color: h.color, stand: h.stand, k: 0, awake: false, near: false, h: null, beat: 0, t: 0 }));
  const items = () => { const h = G.stages?.get?.('ash')?.items?.hearts; return h && h !== true ? h : null; };
  const H = G.hearts = M.hearts = { list: hearts, count: 0, on: false, start(i) { H.on = true; for (const h of hearts) if ((i == null || h.id === i) && !h.awake && !h.h) { h.h = start({ x: h.x, y: h.y, z: h.z, r: 6.4, secs: 2.4, color: h.color, kind: 'heart', idle: 16, onFill(k, dt) { h.k = k; h.near = h.h?.near; items()?.charge?.(h.id, k); beat(h, dt); } }); h.h.then(ok => { h.h = null; if (ok) H.wake(h.id); }); } return H; },
    stop() { H.on = false; for (const h of hearts) { const q = h.h; h.h = null; q?.cancel(); } },
    wake(i, silent = false) { const h = hearts[i]; if (!h || h.awake) return; const q = h.h; h.h = null; q?.cancel(); h.awake = true; h.k = 1; H.count++; if (G.life) { G.life.hearts = H.count; G.life.bloom(h.x, h.z, L2.LIFE.heart, { secs: silent ? 0.1 : 5, kind: 'heart', quiet: silent }); } items()?.wake?.(h.id, { silent });
      if (!silent) { v.set(h.x, h.y, h.z); G.audio?.play?.('heart_wake', { pos: v }); G.vfx?.burst?.('bloom', v, { color: h.color }); G.vfx?.wave?.(v, { radius: 60, grow: 5, life: 6.4, amp: 0.9 }); G.post?.flash?.(h.color, 0.22, 1.1); if (G.cam) G.cam.shake = Math.max(G.cam.shake, 0.5); A.wakeGroup(h.id, { x: h.x, z: h.z }); }
      ev.emit('heart', { id: h.id, count: H.count, silent }); if (H.count === hearts.length) ev.emit('hearts-all', { silent }); },
    reset() { H.stop(); H.count = 0; for (const h of hearts) { h.awake = false; h.k = 0; } if (G.life) G.life.hearts = 0; } };
  function beat(h, dt) { h.t -= dt; if (h.t > 0 || h.awake) return; const d = Math.hypot(h.x - P.pos.x, h.z - P.pos.z); if (d > 34 || Math.abs(h.y - P.pos.y) > 16) { h.t = 0.5; return; } h.t = 1.5 - 0.7 * h.k; h.beat = 1; if (cur !== h.h) G.audio?.play?.('heart_beat', { pos: v.set(h.x, h.y, h.z), vol: 0.5 }); }
  return { update(dt) { hold(dt); statues(dt); for (const h of hearts) h.beat *= 1 - damp(3.2, dt); }, sleep() { let_go(); }, auto(s) { if (s.name === 'ash') H.start(); } };
}
