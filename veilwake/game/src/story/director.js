// The story: beats, camera scenes, objectives, guide targets, checkpoints, saves.
// Beats are generators advanced once per sim step, so everything is deterministic, skippable and works under time acceleration.
// Inside a beat: `yield 2` waits seconds, `yield () => cond` waits for a condition, `yield handle` waits for anything with .done, bare `yield` waits a frame.
import * as THREE from 'three';
import { makeShots } from './shots.js';
import { makeBeacons, SHAFT, SOCKET, WIND, STAR } from './beacons.js';
// Chapters two and three live in ch2.js and ch3.js on top of ch2kit.js. They are fetched after the first screen, see far() below.
const SAVE = 'veilwake.save', DONE = 'veilwake.done'; // one save per chapter: SAVE, SAVE + 2, SAVE + 3. DONE: {c: finished chapters, last: the one played last}
const ONE = ['title', 'intro', 'gloam', 'nim', 'pass', 'fen', 'lift', 'isles', 'sage', 'finale'], FAR2 = ['offer', 'passage', 'shore', 'shell', 'elder', 'flight'], FAR3 = ['ash', 'hearts', 'sun', 'homeward', 'dawn'];
export const BEATS = [...ONE, ...FAR2, ...FAR3, 'end'];
export const CHAPTERS = [{ over: 'Chapter One', name: 'The Waking Gate', first: 'gloam' }, { over: 'Chapter Two', name: 'The Far Shore', first: 'offer' }, { over: 'Chapter Three', name: 'The Quiet Sun', first: 'ash' }];
const isFar = b => FAR2.includes(b) || FAR3.includes(b) || b === 'end' || b === 'day', chapterOf = b => FAR2.includes(b) ? 2 : FAR3.includes(b) || b === 'end' || b === 'day' ? 3 : 1;
const RIFT = { title: 0.12, intro: 0, gloam: 0, nim: 0.15, pass: 0.15, fen: 0.3, lift: 0.36, isles: 0.5, sage: 0.7, finale: 0.75, end: 1, free: 1 }, MUSIC = { title: 'title', intro: 'title', gloam: 'gloam', nim: 'gloam', pass: 'gloam', fen: 'fen', lift: 'fen', isles: 'isles', sage: 'sanctum', finale: 'finale', end: 'finale', free: 'fen' };
const START_CP = { title: 0, intro: 0, gloam: 0, nim: 1, pass: 2, fen: 3, lift: 9, isles: 10, sage: 14, finale: 14, end: 14, free: 4 };

// ---- coroutine runner
class Co {
  constructor(gen) { this.g = gen; this.w = null; this.done = false; }
  tick(dt) {
    if (this.done) return; let spend = dt;
    for (let guard = 0; guard < 40; guard++) {
      const w = this.w; if (typeof w === 'number') { this.w -= spend; spend = 0; if (this.w > 0) return; } else if (typeof w === 'function') { if (!w()) return; } else if (w && !w.done) return;
      const r = this.g.next(w && typeof w === 'object' ? w.value : undefined); if (r.done) { this.done = true; return; }
      let v = r.value; if (v && typeof v.then === 'function' && !('done' in v)) { const p = v; v = { done: false }; p.then(x => { v.done = true; v.value = x; }, () => { v.done = true; }); }
      if (v == null || v === 0) { this.w = null; return; } this.w = v;
    }
  }
  kill() { if (!this.done) { this.done = true; try { this.g.return(); } catch { /* already unwinding */ } } }
}

export async function init(G) {
  const L = G.layout, P = G.player, ui = G.ui, ev = G.ev, D = G.dialog, SH = makeShots(G), BC = makeBeacons(G), V3 = THREE.Vector3;
  if (!P || !ui || !D) { console.error('[story] needs player, ui and dialog'); return {}; }
  const S = G.story = {
    beat: params(), cp: 0, cp2: '', far: null, waiting: false, hung: null, chapterOf, isFar, objective: null, inScene: false, target: new V3(), hasTarget: false, guide: new V3(), calls: [], light: null, route: [], routeI: 0, flags: {}, time: 0, shots: SH, order: BEATS,
    start, skipIntro() { if (S.beat === 'title' || S.beat === 'intro') start('gloam'); }, respawn, tremor, clearSave: () => clearSave(), snapshot: () => snapshot(), get stonesAwake() { return awake.filter(Boolean).length; },
  };
  function params() { return G.params.dev ? 'dev' : 'title'; }
  // other modules may be missing, half built or throw: every call goes through a guard so the story always goes on
  const wrapped = new WeakMap(), warned = new Set(), guard = o => { if (!o) return null; let w = wrapped.get(o); if (!w) wrapped.set(o, w = new Proxy(o, { get(_, k) { const v = o[k]; if (typeof v === 'function') return (...a) => { try { return v.apply(o, a); } catch (e) { if (!warned.has(k)) { warned.add(k); console.warn('[story]', k, e); } } }; return v && typeof v === 'object' && !v.isVector3 && !Array.isArray(v) ? guard(v) : v; } })); return w; };
  const M = { get vfx() { return guard(G.vfx); }, get audio() { return guard(G.audio); }, get post() { return guard(G.post); }, get structures() { return guard(G.structures); }, get creatures() { return guard(G.creatures); } };
  const awake = [false, false, false], cos = []; let main = null, bounced = -9, rift = 0, riftTo = 0, riftRate = 0.2, skipFlag = false, hurry = 0, busyRespawn = false, pending = null, lastSave = '';
  const spawn = g => { const c = new Co(g); cos.push(c); return c; };
  const elapsed = () => S.time;

  // ---- world state helpers
  const setRift = (v, secs = 4) => { riftTo = v; riftRate = Math.abs(v - rift) / Math.max(0.01, secs); if (secs <= 0) { rift = v; } };
  const gateFor = r => r < 0.78 ? r * 0.3 : 0.234 + (r - 0.78) / 0.22 * 0.766; // barely ajar until the finale, then wide
  function tremor(k = 1) { if (G.cam) G.cam.shake = Math.max(G.cam.shake || 0, 1.1 + k * 1.9); ui.touch?.buzz?.(60 + 120 * k); M.post?.flash?.([0.5, 0.36, 0.95], 0.018 + 0.036 * k, 1.1); ev.emit('tremor', k); }
  const music = c => M.audio?.music?.(c), nim = () => M.creatures?.nim, orun = () => M.creatures?.orun, col = () => M.creatures?.colossus;
  const nimState = s => { try { nim()?.setState?.(s); } catch (e) { console.warn('[story] nim', e); } };
  const setBeat = b => { if (S.beat === b) return; S.beat = b; ev.emit('beat', b); if (isFar(b)) return; music(MUSIC[b]); if (rift < RIFT[b]) setRift(RIFT[b], 5); };
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const stoneY = i => { const s = M.structures?.stones?.[i]; return s?.pos?.y ?? L.STONES[i].y ?? G.terrain?.height(L.STONES[i].x, L.STONES[i].z) ?? 0; };

  // ---- waiting helpers (use with yield*)
  function* until(f, timeout = 1e9) { let t = 0; while (!f()) { yield; t += G.dt; if (t > timeout) return false; } return true; }
  function objective(text, o = {}) { S.objective = text; if (text && !S.inScene) ui.objective(text, o.secs); else if (!text && isFar(S.beat)) ui.objective(null); prog.t = 0; }

  // ---- scenes: letterbox, locked input. A tap turns the subtitle page (never during `quiet` scenes, never in the first second and a half, never on words that have just appeared). Holding the Skip control drops `body`; `fin` always runs.
  const shotOn = s => { const v = { ...(typeof s === 'function' ? s() : s), hold: 1e6 }; G.cam?.shot?.(v); return v; }; // the end pose holds until the next rail or the end of the scene
  function* scene(body, fin, { bars = true, lock = true, wait = 2, quiet = false } = {}) {
    yield* until(() => !D.busy, wait); // let the last line finish, then drop leftovers
    yield* until(() => P.grounded || P.mode === 'drive' || G.beatForce, 2.2); // let a jump finish so the hero is not frozen mid air
    D.trim?.(); S.inScene = true; skipFlag = false; hurry = 0; ui.glint(false); if (lock) P.lockInput = true; if (P.mode !== 'drive') P.vel?.set(0, Math.min(0, P.vel.y), 0); ui.letterbox(bars); ui.cinematic(true, { onTap: () => { if (!quiet && D.speaking && D.pageTime > 0.6 && D.skip()) hurry++; }, onSkip: () => { skipFlag = true; } }); ev.emit('scene', true);
    const c = new Co(body()); live = c;
    while (!c.done) { c.tick(G.dt); if (c.done) break; if (skipFlag) { c.kill(); D.stop(); ev.emit('sceneskip'); break; } yield; }
    live = null; endScene(skipFlag); fin?.(); if (S.objective) ui.objective(S.objective);
  }
  let live = null;
  function endScene(hard) { S.inScene = false; const st = G.cam?.shotState, e = G.camera.position; if (st && !hard && e.distanceTo(P.pos) < 16) { st.dur = Math.min(st.dur, Math.max(0.01, st.t)); st.hold = 0; st.blendOut = 1.3; } else G.cam?.cut?.(); // near the hero: glide back behind him. Far away: a clean cut
    P.lockInput = false; P.lookAt?.(null); ui.cinematic(false); ui.letterbox(false); ui.controls(true); ev.emit('scene', false); }
  // one camera rail with its lines. Lasts for the rail or the lines, whichever is longer. When the words were tapped through, the shot leaves soon after them
  function* rail(shot, lines = [], { lead = 0.5, tail = 0.5, during } = {}) {
    const s = shotOn(shot); let need = lead; for (const l of lines) need += (D.dur?.(l) || 3) + 0.35; if (s.dur < 1e5) s.dur = Math.max(s.dur, need + tail); if (G.cam?.shotState) G.cam.shotState.dur = s.dur; const h0 = hurry;
    let t = 0, last = null, sent = false; while (true) {
      if (!sent && t >= lead) { sent = true; for (const l of lines) last = D.say(l, { prio: 3 }); } during?.(t); yield; t += G.dt; const quiet = sent && (!last || last.done);
      if (quiet && (t >= s.dur || lines.length && hurry > h0 && t > 2.4)) break; if (t > 60) break;
    }
  }

  // set him down on open ground `d` metres from a spot, facing it. Only ever used behind a cut
  function mark(x, z, d) { const a0 = Math.atan2(P.pos.x - x, P.pos.z - z); let best = null, bs = -1e9; const c = new V3(), u = new V3(), g0 = gy(x, z); for (const o of [0, 0.3, -0.3, 0.7, -0.7, 1.2, -1.2, 1.8, -1.8]) { const a = a0 + o, px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; u.set(Math.sin(a), 0, Math.cos(a)); const f = G.phys?.camClear?.(c.set(px, gy(px, pz) + 1, pz), u, 3, 0) ?? 3, s = -Math.abs(o) - Math.abs(gy(px, pz) - g0) * 0.8 + Math.min(f, 3) * 0.5 - (G.phys && Math.abs(G.phys.groundAt(px, pz, g0 + 3).y - gy(px, pz)) > 0.25 ? 5 : 0); if (s > bs) { bs = s; best = [px, pz, a + Math.PI]; } }
    P.teleport(best[0], undefined, best[1], best[2]); }
  // one long line covered by several shots. cuts: [[shot, page | '2.9s'], ...]: each shot starts when that subtitle page (or second of the line) is reached
  function* cover(id, cuts, { lead = 0.5, tail = 0.5, during } = {}) {
    let i = 0, t = 0, h = null, end = 0; const go = () => { const s = shotOn(cuts[i][0]); if (cuts.length === 1 && s.dur < 1e5) { s.dur = Math.max(s.dur, lead + (D.dur?.(id) || 3) + tail); if (G.cam?.shotState) G.cam.shotState.dur = s.dur; } i++; }; go(); const h0 = hurry;
    while (t < 60) {
      if (!h && t >= lead) h = D.say(id, { prio: 3 }); const on = D.speaking === id;
      if (i < cuts.length && on) { const c = cuts[i][1]; if (typeof c === 'string' ? D.lineTime >= parseFloat(c) : D.page >= c) go(); } during?.(t, i - 1); yield; t += G.dt;
      if (h?.done && (end += G.dt) >= (hurry > h0 ? 0.3 : tail)) break;
    }
  }

  // ---- guide routes. Points: {x,z,y,r}. Nim, the nudge logic and the test bot all follow these.
  const gy = (x, z) => Math.max(G.terrain?.height(x, z) ?? 0, L.WATER_Y - 0.7), pt = (x, z, y = null, r = 3, extra) => ({ x, z, y: y ?? gy(x, z), r, ...extra });
  const wood = () => L.PATH.filter(p => p[1] < 5 && p[1] > -178).map(p => pt(p[0], p[1], null, 4));
  const shelf = i => pt(L.SHELVES[i].x, L.SHELVES[i].z, L.SHELVES[i].y, L.SHELVES[i].r * 0.8, { air: true }), hop = i => pt(L.BOUNCERS[i].x, L.BOUNCERS[i].z, null, L.BOUNCERS[i].r, { bounce: true });
  function stoneRoute(i) {
    const s = L.STONES[i], end = pt(s.x, s.z, stoneY(i), 4.5, { stone: i });
    if (i === 0) return [pt(0, -222, null, 5), pt(-14, -224), hop(0), hop(1), end];
    if (i === 1) return [pt(8, -240, null, 6), pt(25, -262), hop(2), shelf(0), shelf(1), shelf(2), { ...end, r: 3.4 }];
    return P.pos.y > 8 && P.pos.z > -300 && P.pos.x > 26 ? [shelf(3), shelf(4), shelf(5), shelf(6), end] : [pt(4, -290, null, 7), pt(9, -308, null, 4), hop(3), shelf(6), end];
  }
  const isleRoute = () => [pt(L.LIFT.x, L.LIFT.z, L.LIFT.top - 1.5, 5, { air: true, any: true }), ...L.ISLES.map((q, i) => pt(q.x, q.z, q.y, Math.min(3.6, q.r * 0.6), { air: true, isle: i })), pt(0, L.SANCTUM.z + 20, L.SANCTUM.y, 6, { air: true })];
  function setRoute(r) { S.route = r; S.routeI = 0; S.calls.length = 0; stepRoute(true); prog.t = 0; prog.best = 1e9; }
  function stepRoute(fresh) {
    const R = S.route, p = P.pos; if (!R.length) { S.hasTarget = false; return; }
    if (fresh) { let b = 0, bd = 1e9; R.forEach((q, i) => { const d = Math.hypot(q.x - p.x, (q.y - p.y) * 2.2, q.z - p.z); if (d < bd) { bd = d; b = i; } }); if (isFar(S.beat) && bd > 16) while (b > 0 && (R[b].air || R[b].bounce)) b--; S.routeI = b; }
    for (let i = R.length - 1; i >= S.routeI; i--) { const q = R[i]; if (flat(q, p) < q.r + 0.4 && p.y > q.y - 1.6 && p.y < q.y + 7 && (q.bounce ? S.time - bounced < 0.6 : q.hang ? S.hung === q.hang : P.grounded || !q.air || q.any) || (!q.air && !q.bounce && i < R.length - 1 && i <= S.routeI + 1 && flat(R[i + 1], p) < flat(R[i + 1], q) && p.y > q.y - 3)) { if (i < R.length - 1) S.routeI = i + 1; else S.routeI = i; break; } }
    // fell off the high road: go back to where it can be climbed again
    if (P.grounded) while (S.routeI > 0 && (R[S.routeI].air || R[S.routeI].bounce && isFar(S.beat) && R[S.routeI].y - p.y > 3.4 || R[S.routeI].stone >= 0 && R[S.routeI - 1].air && R[S.routeI].y - p.y > 3.4) && !R[S.routeI].isle && (R[S.routeI - 1].bounce ? R[S.routeI].y - p.y > 3.4 && flat(R[S.routeI - 1], p) > 1 : p.y < R[S.routeI - 1].y - 2.4)) S.routeI--;
    if (P.grounded && S.routeI > 0 && R[S.routeI].wind && R[S.routeI].y - p.y > 3.4 && flat(R[S.routeI - 1], p) > 13) S.routeI--; // missed the foot of the wind
    const q = R[S.routeI]; S.target.set(q.x, q.y + 1.3, q.z); S.hasTarget = true; const w = wind = rising(q); if (w) S.guide.set(w.x, Math.min(w.y1 - 2, q.y + 2.5), w.z); else S.guide.copy(S.target);
  }
  // the next isle is higher than he can jump: the way there is the rising wind between the two
  let wind = null; const WINDS = [...L.ISLES, L.SANCTUM].map((q, i, a) => { const p = a[i - 1]; if (!p || q.y - p.y < 2.2) return null; let b = null, bs = flat(p, q) + 14; for (const u of L.UPDRAFTS) { const s = flat(u, p) + flat(u, q); if (s < bs) { bs = s; b = u; } } return b; });
  const rising = q => { if (q.wind) return P.pos.y < q.y + 0.6 && flat(q, P.pos) > (q.r || 3) ? q.wind : null; if (S.beat !== 'isles' || S.isle < 0) return null; const n = S.isle + 1, w = WINDS[n], to = L.ISLES[n] || L.SANCTUM; return w && P.pos.y < to.y + 0.6 && flat(to, P.pos) > (q.r || 3) ? w : null; };
  const gaze = (secs = 2.6, k = 0.8, v = S.guide) => { if (S.hasTarget && !S.inScene) G.cam?.gaze?.(v, secs, k); }, FAR = new V3(0, 90, -660); // turn the eye toward what matters, the thumb always wins
  // the goal stays chosen until it wakes, or until another stone has been clearly nearer for three seconds
  let stoneOf = -1, stoneSw = 0; const stoneD = i => flat(L.STONES[i], P.pos) + (i === 2 && P.pos.y < 6 ? 45 : 0) + Math.max(0, stoneY(i) - P.pos.y - 9) * 2;
  const nextStone = () => { let b = -1, bd = 1e9; for (let i = 0; i < 3; i++) if (!awake[i]) { const d = stoneD(i); if (d < bd) { bd = d; b = i; } } if (stoneOf < 0 || awake[stoneOf]) { stoneOf = b; stoneSw = 0; } else if (b !== stoneOf && bd < stoneD(stoneOf) - 25) { if ((stoneSw += G.dt) > 3) { stoneOf = b; stoneSw = 0; } } else stoneSw = 0; return stoneOf; };

  // ---- beacons: sleeping stones, their sockets on the dais, the next cap on the way, the rising winds, the ring stones
  const HUE = [[0.22, 0.95, 1.05], [0.80, 0.36, 1.15], [1.15, 0.72, 0.24]], CSS = ['#7ff0ff', '#cf9dff', '#ffd488'], Bc = {}, liftTop = () => G.structures?.lift?.base ?? gy(L.LIFT.x, L.LIFT.z) + 1.25;
  Bc.stone = L.STONES.map((q, i) => BC.add({ type: SHAFT, x: q.x, y: stoneY(i) - 0.1, z: q.z, r: 1.5, h: i === 1 ? 44 : 52, c: HUE[i] }));
  Bc.socket = [-0.95, 0, 0.95].map((a, i) => BC.add({ type: SOCKET, x: L.LIFT.x + Math.sin(a) * 3.1, y: liftTop(), z: L.LIFT.z + Math.cos(a) * 3.1, r: 1.05, h: 5, c: HUE[i] }));
  Bc.step = BC.add({ type: SHAFT, x: 0, y: 0, z: 0, r: 0.75, h: 13, c: [1, 1, 1] });
  Bc.wind = L.UPDRAFTS.map(u => { let y = 1e9; for (const q of L.ISLES) if (flat(q, u) < 17) y = Math.min(y, q.y); return BC.add({ type: WIND, x: u.x, y: y - 3, z: u.z, r: u.r * 1.05, h: u.y1 - y + 1, c: [2.1, 1.05, 0.5] }); });
  const MONO = [1, 5, 9], ringAt = i => { const m = G.structures?.sanctum?.monoliths?.[MONO[i]], a = (MONO[i] + 0.5) / 12 * 6.2832, x = m?.x ?? L.SANCTUM.x + Math.sin(a) * 25.6, z = m?.z ?? L.SANCTUM.z + Math.cos(a) * 25.6, d = Math.hypot(x - L.SANCTUM.x, z - L.SANCTUM.z); return { x: x - (x - L.SANCTUM.x) / d * 1.7, z: z - (z - L.SANCTUM.z) / d * 1.7 }; };
  Bc.ring = MONO.map((_, i) => { const q = ringAt(i); return BC.add({ type: SHAFT, x: q.x, y: L.SANCTUM.y, z: q.z, r: 1.3, h: 30, c: [1.2, 0.74, 0.28] }); });
  Bc.star = BC.add({ type: STAR, x: 0, y: 0, z: 0, r: 1.25, h: 1, c: [1.7, 0.95, 0.34] });
  Bc.wisp = BC.add({ type: STAR, x: 0, y: 0, z: 0, r: 1.5, h: 1, c: [0.95, 0.62, 1.7] });
  let stepK = -1;
  function lights() {
    const fen = S.beat === 'fen'; for (let i = 0; i < 3; i++) { BC.set(Bc.stone[i], fen && !awake[i] ? (i === stoneOf ? 1.25 : 0.8) : 0); BC.set(Bc.socket[i], fen || S.beat === 'lift' ? (awake[i] ? 1.3 : 0.42) : 0, awake[i] ? 1 : 0); }
    const q = fen && S.hasTarget && !S.inScene ? S.route[S.routeI] : null, on = q && (q.bounce || q.air); if (on && stepK !== S.routeI + stoneOf * 100) { stepK = S.routeI + stoneOf * 100; BC.move(Bc.step, q.x, q.y + (q.bounce ? 0.5 : 0), q.z); } BC.set(Bc.step, on ? 0.75 : 0); if (!on) stepK = -1;
    for (let i = 0; i < Bc.wind.length; i++) BC.set(Bc.wind[i], S.beat === 'isles' || S.beat === 'free' ? (L.UPDRAFTS[i] === wind ? 1.15 : 0.3) : 0);
  }
  // a soft light at the edge of the picture while the goal is out of view
  const gv = new V3(); let glT = 0;
  function glint() {
    if (S.inScene || !S.hasTarget || S.answering || busyRespawn || !GLINT.includes(S.beat)) { glT = 0; ui.glint(false); return; }
    const W = G.size.w, H = G.size.h; gv.copy(S.guide).applyMatrix4(G.camera.matrixWorldInverse); const back = gv.z > -0.1; gv.applyMatrix4(G.camera.projectionMatrix); let x = back ? 0 : gv.x, y = back ? 0 : gv.y; if (!back && Math.abs(x) < 0.9 && Math.abs(y) < 1.1) { glT = 0; ui.glint(false); return; }
    if (back) { gv.copy(S.guide).sub(G.camera.position); const c = G.cam.yaw, s = -Math.cos(c) * gv.x + Math.sin(c) * gv.z; x = s < 0 ? -1 : 1; y = 0; } if ((glT += G.dt) < 0.5) return;
    const px = x < 0 ? 30 : W - 30, py = Math.max(H * 0.24, Math.min(H * 0.5, H * (0.42 - y * 0.18))); ui.glint(true, px, py, x < 0 ? Math.PI : 0, S.beat === 'fen' && stoneOf >= 0 ? CSS[stoneOf] : '#ffdca0');
  }
  const GLINT = ['pass', 'fen', 'lift', 'isles', 'sage', 'finale', 'offer', 'shore', 'shell', 'elder', 'ash', 'hearts', 'sun', 'dawn'];

  // ---- lanterns that sleep until a hand is opened near them
  const DARK = [6, 7], dark = new Set();
  function lamps() { if (dark.size) for (const i of dark) { const l = G.structures?.lanterns?.[i]; if (l) l.lit = 0; } }
  ev.on('pulse', p => { if (S.beat !== 'pass') return; const q = p?.isVector3 ? p : P.pos; for (const i of [...dark]) { const [x, z] = L.LANTERNS[i]; if (Math.hypot(x - q.x, z - q.z) < 10) { dark.delete(i); const l = G.structures?.lanterns?.[i]; tmpW.set(x, l?.pos?.y ?? gy(x, z) + 2, z); M.vfx?.burst?.('stone', tmpW); M.vfx?.wave?.(tmpW, { radius: 30, grow: 7, life: 3.2, amp: 0.9 }); M.audio?.play?.('lantern', { vol: 1.2, pos: tmpW }); nim()?.chirp?.('happy'); ev.emit('lamp', i); } } });

  // ---- three Frays are borrowed from the isles when the gate begins to strain
  const frayHome = []; const restoreFrays = () => { frayHome.forEach((h, i) => { const f = G.vfx?.frays?.[i]; if (f) { f.pos.copy(h); f.reset?.(); } }); frayHome.length = 0; };
  function tear(i, x, z) { const f = G.vfx?.frays?.[i]; if (!f) return null; frayHome[i] ??= f.pos.clone(); f.pos.set(x, L.SANCTUM.y + 1.6, z); f.reset?.(); f.k = 0; return f; }

  // ---- progress watch: 40 s without getting nearer and Nim calls, the objective returns
  const prog = { away: 0, idle: 0, best: 1e9, t: 0, i: -1, stuck: 0, sx: 0, sz: 0, sy: 0 };
  function watch(dt) {
    if (S.inScene || !S.hasTarget || S.beat === 'free' || P.mode === 'drive') return; const d = P.pos.distanceTo(S.target);
    if (S.routeI !== prog.i) { prog.i = S.routeI; prog.best = d; prog.t = 0; } if (d < prog.best - 1.5) { prog.best = d; prog.t = 0; } else prog.t += dt;
    // running the wrong way, or standing and wondering: sooner than the forty seconds
    const mv = Math.hypot(G.input.move.x, G.input.move.y) > 0.15; prog.idle = mv || !P.grounded || D.speaking ? 0 : prog.idle + dt; prog.away -= dt;
    if ((d > prog.best + 13 && mv || prog.idle > 16) && prog.away <= 0) { prog.away = 18; prog.idle = 0; if (d > prog.best + 13) prog.best = d - 6; gaze(3, 0.9); nim()?.chirp?.('come'); if (S.objective) ui.objective(S.objective); if (S.flags.nimMet) guideNim(true); else { ahead(9, 0.3); M.vfx?.wave?.(tmpW, { radius: 24, grow: 4, life: 3.5, amp: 0.6 }); M.audio?.play?.('lantern', { vol: 0.8, pos: tmpW }); } if (S.beat === 'gloam' && !ui.did.has('move')) ui.hint('move'); ev.emit('nudge'); }
    if (isFar(S.beat)) { kit?.watch?.(dt); slow(d); wedge(dt); return; }
    // the way on is over open air and he has never held the button: say it plainly, at the edge
    const q = S.route[S.routeI]; if (q?.air && P.grounded && P.pos.y > 3 && ['fen', 'isles'].includes(S.beat) && !ui.prompt) { const g = flat(q, P.pos) - (q.r + 1); if (wind && !ui.did.has('wind') && (ui.did.has('glide') || (S.falls[S.isle] || 0) > 1) && flat(wind, P.pos) < 17) { ui.hint('wind'); gaze(3, 0.8); } else if (!ui.did.has('glide') && (g > 4.5 || S.beat === 'isles') && ui.did.has('jump')) { ui.hint('glide'); gaze(2.4, 0.6); } else if (!ui.did.has('jump2') && q.y - P.pos.y > 2.4 && g < 8) ui.hint('jump2'); }
    slow(d); wedge(dt);
  }
  function slow(d) {
    if (prog.t > 40) { prog.t = 0; prog.best = d; nim()?.chirp?.('come'); guideNim(true); if (S.objective) ui.objective(S.objective); if (S.beat === 'gloam' && !ui.did.has('move')) ui.hint('move'); ev.emit('nudge'); }
  }
  function wedge(dt) { // truly wedged: pushing for eight seconds and going nowhere
    const I = G.input, m = Math.hypot(I.move.x, I.move.y); if (m > 0.5 && !P.lockInput) { prog.stuck += dt; if (Math.hypot(P.pos.x - prog.sx, P.pos.z - prog.sz) + Math.abs(P.pos.y - prog.sy) > 1.6) { prog.stuck = 0; prog.sx = P.pos.x; prog.sz = P.pos.z; prog.sy = P.pos.y; } if (prog.stuck > 8) { prog.stuck = 0; free(); } } else if (m < 0.1) prog.stuck = 0;
  }
  // wedged: no black screen, no walk back. He steps out onto open ground a few metres away, toward the way on
  function free() {
    const p = P.pos, wood = ['gloam', 'nim', 'pass'].includes(S.beat), c = new V3(), u = new V3(); let bx = p.x, bz = p.z, bs = -1e9; const try1 = (x, z, bonus) => { const y = G.phys?.groundAt(x, z, p.y + 2.5).y ?? gy(x, z); if (Math.abs(y - p.y) > 3) return; let f = 9; for (let k = 0; k < 6; k++) { u.set(Math.sin(k * 1.047), 0, Math.cos(k * 1.047)); f = Math.min(f, G.phys?.camClear?.(c.set(x, y + 0.9, z), u, 2.5, 0) ?? 2.5); } const s = Math.min(f, 1.6) * 3 - Math.hypot(x - p.x, z - p.z) * 0.12 + bonus; if (s > bs) { bs = s; bx = x; bz = z; } };
    if (wood) { let b = null, bd = 1e9; for (let i = 0; i < L.PATH.length - 1; i++) { const a = L.PATH[i], e = L.PATH[i + 1], dx = e[0] - a[0], dz = e[1] - a[1], k = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (dx * dx + dz * dz))), x = a[0] + dx * k, z = a[1] + dz * k, d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; b = [x, z]; } } if (bd < 26) try1(b[0], b[1], 4); }
    for (const r of [2.2, 4, 6]) for (let k = 0; k < 10; k++) { const a = k * 0.628 + r, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; try1(x, z, S.hasTarget ? (Math.hypot(S.target.x - p.x, S.target.z - p.z) - Math.hypot(S.target.x - x, S.target.z - z)) * 0.15 : 0); }
    if (bs < -1e8) { if (P.safe) { bx = P.safe.x; bz = P.safe.z; } else return respawn(); }
    P.teleport(bx, G.phys?.groundAt(bx, bz, p.y + 2.5).y + 0.05, bz, S.hasTarget ? Math.atan2(S.target.x - bx, S.target.z - bz) : P.facing); M.vfx?.burst?.('jump', P.pos); gaze(2, 0.8); ev.emit('freed');
  }
  // the nearest place on the ring round `c` from which the next three metres toward it hold no stump or stone: Nim must be able to come in low.
  // Always on the side the path arrives from: beyond him the great roots stand in front of the lens
  const og = new V3(), ou = new V3();
  function openGround(c, r) {
    const a0 = Math.max(-0.5, Math.min(1.1, Math.atan2(P.pos.x - c.x, P.pos.z - c.z))); for (let i = 0; i < 24; i++) { const a = a0 + (i & 1 ? 1 : -1) * ((i + 1) >> 1) * 0.26, sx = Math.sin(a), sz = Math.cos(a), x = c.x + sx * r, z = c.z + sz * r; let ok = true; for (let d = 0; ok && d < 2.9; d += 0.4) for (const q of G.phys?.near?.(x - sx * d, z - sz * d) || []) if (q.enabled && q.type === 'cyl' && q.y1 > P.pos.y + 0.1 && Math.hypot(x - sx * d - q.x, z - sz * d - q.z) < q.r + 0.62) { ok = false; break; } if (ok) { og.set(x - sx * 1.1, P.pos.y + 0.7, z - sz * 1.1); for (const [dx, dz, l] of [[-sx, -sz, 1.9], [sz * 0.97 - sx * 0.25, -sx * 0.97 - sz * 0.25, 3], [sz * 0.93 - sx * 0.6, -sx * 0.93 - sz * 0.6, 3]]) if (ok && (G.phys?.camClear?.(og, ou.set(dx, -0.02, dz).normalize(), l, 0) ?? l) < l - 0.15) ok = false; } if (ok) { P.teleport(x, gy(x, z) + 0.02, z, Math.atan2(-sx, -sz)); return; } }
  }
  let nimMode = '', nimI = -1, nimW = 0; const nimT = new V3();
  function guideNim(force) {
    const n = nim(); if (!n || !S.flags.nimMet || S.inScene || S.led) return;
    if (wind && P.grounded && flat(wind, P.pos) < 24) { // he shows how: into the column, up with it, and down to do it again
      if ((nimW -= G.dt) <= 0) { nimW = 0.2; const y0 = P.pos.y + 0.8, k = (G.time * 0.42) % 1, w = 1.4; nimT.set(wind.x + Math.cos(G.time * 2.2) * w, y0 + (S.guide.y + 1.5 - y0) * (k < 0.8 ? k / 0.8 : (1 - k) / 0.2), wind.z + Math.sin(G.time * 2.2) * w); n.goto?.(nimT); } nimMode = 'wind'; return; }
    const want = S.hasTarget && ['fen', 'lift', 'isles', 'pass', 'shore', 'shell', 'elder', 'ash', 'hearts'].includes(S.beat) ? 'guide' : 'follow';
    if (!force && want === nimMode && nimI === S.routeI) return; nimMode = want; nimI = S.routeI; nimState(want); n.guide?.(want === 'guide' ? nimT.copy(S.guide) : null);
  }

  // ---- checkpoints, respawn, save
  const LAMP = L.LANTERNS.map(([x, z]) => { let b = null, bd = 1e9; for (let i = 0; i < L.PATH.length - 1; i++) for (let k = 0; k <= 10; k++) { const px = L.PATH[i][0] + (L.PATH[i + 1][0] - L.PATH[i][0]) * k / 10, pz = L.PATH[i][1] + (L.PATH[i + 1][1] - L.PATH[i][1]) * k / 10, d = Math.hypot(px - x, pz - z); if (d < bd) { bd = d; b = [px, pz]; } } return b; }); // where the path passes each lantern: the last one is where a lost walker returns to
  function checkpoints() {
    if (['gloam', 'nim', 'pass'].includes(S.beat) && P.grounded && !S.inScene) for (const q of LAMP) if (q !== S.light && Math.hypot(q[0] - P.pos.x, q[1] - P.pos.z) < 5 && (!S.light || q[1] < S.light[1])) { S.light = q; save(); }
    if (S.inScene || !P.grounded || S.beat === 'free') return; const p = P.pos; if (isFar(S.beat)) return kit?.checkpoints();
    for (let i = 0; i < L.CHECKPOINTS.length; i++) { if (i === S.cp) continue; const c = L.CHECKPOINTS[i], y = c.y ?? gy(c.x, c.z), fen = i >= 3 && i <= 9; if (i < S.cp && !(fen && S.cp >= 3 && S.cp <= 9)) continue; if (flat(c, p) < (i < 4 ? 9 : 6) && Math.abs(p.y - y) < 3) { S.cp = i; ev.emit('checkpoint', i); save(); break; } }
    if (S.beat === 'isles') for (let i = 0; i < L.ISLES.length; i++) { const q = L.ISLES[i]; if (Math.abs(p.y - q.y) < 1.6 && flat(q, p) < q.r * 0.8) { if (S.isle !== i) { S.isle = i; ev.emit('isle', i); } break; } }
  }
  function respawn() {
    if (busyRespawn || S.inScene || isFar(S.beat) && !(kit && kit.mayReturn())) return; busyRespawn = true; P.lockInput = true; const f = ui.fade(1, 0.38);
    spawn((function* () {
      yield f; if (isFar(S.beat)) { kit.putBack(); G.cam?.snap?.(); M.vfx?.burst?.('respawn', P.pos); ev.emit('respawn'); ui.recall(); yield 0.1; P.lockInput = false; busyRespawn = false; yield ui.fade(0, 0.5); return; } const c = L.CHECKPOINTS[S.cp]; let x = c.x, z = c.z, y = c.y, yaw = c.yaw;
      if (S.beat === 'isles' && S.isle >= 0) { const q = L.ISLES[S.isle], n = L.ISLES[S.isle + 1] || L.SANCTUM; x = q.x; z = q.z; y = q.y; yaw = Math.atan2(n.x - q.x, n.z - q.z); S.falls[S.isle] = (S.falls[S.isle] || 0) + 1; }
      else if (S.light && ['gloam', 'nim', 'pass'].includes(S.beat)) { [x, z] = S.light; y = null; yaw = Math.atan2(S.target.x - x, S.target.z - z); }
      else if (S.beat === 'free') { x = 0; z = -224; y = null; yaw = Math.PI; }
      P.teleport(x, y == null ? undefined : y + 0.05, z, yaw); G.cam?.snap?.(); M.vfx?.burst?.('respawn', P.pos); ev.emit('respawn'); stepRoute(true); if (S.beat === 'isles') { const f = S.falls[S.isle]; ui.did.delete(wind && (f > 1 || ui.did.has('glide')) ? 'wind' : 'glide'); if (wind && f === 2) D.say('f06b', { prio: 1, stale: 6 }); } ui.recall(); if (wind) gaze(3, 0.8); yield 0.1; P.lockInput = false; busyRespawn = false; yield ui.fade(0, 0.5);
    })());
  }
  const taken = () => (G.vfx?.motes?.items || []).flatMap((m, i) => m.taken ? [i] : []);
  const snapshot = () => ({ v: 1, beat: S.beat, cp: S.cp, stones: awake.slice(), time: Math.round(S.time), motes: G.stats.motes || 0, got: taken(), light: S.light, from: S.from, flags: { ...S.flags }, ...(isFar(S.beat) ? { cp2: S.cp2, far: kit?.snapshot() } : {}) });
  const keyOf = c => SAVE + (c > 1 ? c : ''), read = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch { /* storage may be blocked */ } };
  const book = () => { const d = read(DONE); return d && Array.isArray(d.c) ? d : { c: [], last: 0 }; };
  function save() { if (G.params.dev || !BEATS.includes(S.beat) || BEATS.indexOf(S.beat) < 2 || S.beat === 'end') return; const s = JSON.stringify(snapshot()); if (s === lastSave) return; lastSave = s; const c = chapterOf(S.beat); write(keyOf(c), s); const d = book(); if (d.last !== c) write(DONE, { ...d, last: c }); }
  function clearSave(c = 1) { lastSave = ''; try { localStorage.removeItem(keyOf(c)); } catch { /* fine */ } }
  function finished(c) { const d = book(); if (!d.c.includes(c)) d.c.push(c); clearSave(c); write(DONE, d); } // a finished chapter stays selectable and starts from its beginning
  const good = s => s?.v === 1 && BEATS.includes(s.beat) && !['title', 'intro', 'end'].includes(s.beat) ? s : null;
  function readSave() { let s = null; try { s = good(G.restore || window.claude?.hot?.data?.veilwake); } catch { /* fine */ } if (s) return s; const d = book(); for (const c of [d.last, 3, 2, 1]) if (c && (s = good(read(keyOf(c))))) return s; return null; }
  try { window.claude?.hot?.snapshot?.(() => ({ veilwake: snapshot() })); } catch { /* not hosted */ }

  // ---- put the world into the state a beat expects
  const FOLLOW = { want: 5.2, height: 2.1, fov: 56, side: 0.55 };
  function setWorld(b, o = {}) {
    if (G.zone) G.zone.force = null; if (G.stages?.mods?.length && S.far && !isFar(b)) S.far = null;
    S.light = o.light || null; S.falls = {}; S.led = false; stoneOf = -1; restoreFrays(); BC.set(Bc.wisp, 0); BC.set(Bc.star, 0); for (const i of Bc.ring) BC.set(i, 0); const k = b === 'free' ? 99 : BEATS.indexOf(b), at = n => k >= BEATS.indexOf(n); S.cp = o.cp ?? START_CP[b] ?? 0; S.isle = -1; S.flags = { nimMet: at('pass'), revealed: false, ...(o.flags || {}) }; S.hung = null; for (const k of ['lift', 'still', 'up']) delete S.flags[k]; if (at('pass')) S.flags.nimMet = true; if (b === 'isles') S.isle = { 11: 3, 12: 5, 13: 8 }[S.cp] ?? 0;
    const st = o.stones || (at('lift') ? [1, 1, 1] : [0, 0, 0]); for (let i = 0; i < 3; i++) if (st[i] && !awake[i]) { awake[i] = true; guard(M.structures?.stones?.[i])?.wake?.(true); }
    M.structures?.lift?.setActive?.(at('lift')); if (at('lift')) M.vfx?.beam?.(true); setRift(o.rift ?? RIFT[b], 0); D.metOrun = at('sage') && b !== 'free' ? !!o.metOrun : at('sage'); D.metOrun = at('finale');
    nimMode = ''; nimState(at('pass') ? 'follow' : at('gloam') ? 'scared' : 'hidden'); try { orun()?.setState?.(at('offer') && b !== 'free' ? 'farewell' : at('finale') ? 'stand' : 'whirl'); col()?.setStage?.(at('offer') && b !== 'free' ? 'kneel' : 'hidden', true); } catch (e) { console.warn('[story] cast', e); }
    M.vfx?.orunTrails?.(!at('finale')); const c = L.CHECKPOINTS[S.cp]; P.hidden = b === 'title'; P.teleport(c.x, c.y == null ? undefined : c.y + 0.05, c.z, c.yaw); if (S.light && ['gloam', 'nim', 'pass'].includes(b)) P.teleport(S.light[0], undefined, S.light[1], Math.PI);
    dark.clear(); if (!at('fen')) for (const i of DARK) dark.add(i); ui.stones(b === 'fen' ? awake.slice() : null); if (G.cam) { Object.assign(G.cam.follow, FOLLOW); }
    if (b === 'finale') P.teleport(L.FINALE_SPOT.x, L.SANCTUM.y + 0.05, L.FINALE_SPOT.z + 14, Math.PI);
    if (b === 'nim') P.teleport(4, undefined, -84, Math.PI * 0.9); if (b === 'fen' && !o.cont) P.teleport(0, undefined, -170, Math.PI);
  }
  function giveMotes(o) { const m = G.vfx?.motes; if (o.motes == null) return; if (m?.items && Array.isArray(o.got)) { for (const i of o.got) if (m.items[i]) m.items[i].taken = true; m.count = o.motes; try { m.settle?.(); } catch { /* cosmetic */ } } G.stats.motes = o.motes; }
  function start(b, o = {}) { pending = { b, o }; }
  // how many motes there are for somebody who began where he began: chapter one shows its own number, later chapters count from the first land he played
  const LANDS = ['passage', 'shore', 'flight', 'ash'], FROM = { offer: 0, passage: 0, shore: 1, shell: 1, elder: 1, flight: 2, ash: 3, hearts: 3, sun: 3, homeward: 3 };
  S.moteTotal = () => { if (!isFar(S.beat)) return null; const home = S.from === 'home' || S.beat === 'day' ? G.vfx?.motes?.items?.length || 0 : 0, k = S.from === 'home' ? 0 : FROM[S.from] ?? 4; return home + (G.layout2?.MOTES2 || []).filter(m => LANDS.indexOf(m.stage) >= k).length; };
  // ---- chapters two and three: their files are fetched behind the title, or when somebody needs them
  let kit = null, farP = null; const pull = p => G.stages?.code ? G.stages.code(p.slice(2), 'story') : import(p); /* core/code.js: waits for a bad line instead of giving up */
  function far() { return farP ||= Promise.all(['./ch2kit.js', './shots2.js', './ch2.js', './ch3.js'].map(pull)).then(([k, sh, a, b]) => { kit = S.kit = k.makeKit(X); kit.shots = sh.makeShots2(G, SH, kit); Object.assign(B, a.makeCh2(X, kit), b.makeCh3(X, kit)); return true; }).catch(e => { console.error('[story] chapters two and three', e); farP = null; return false; }); }
  function begin(b, o) {
    S.from = o.from || (o.cont || o.far || b === 'day' || b === 'free') && (S.from || o.got?.length && 'home') || (isFar(b) ? b : 'home');
    for (const c of cos.splice(0)) c.kill(); live?.kill(); live = null; main?.kill(); D.stop(); ui.hideAll(); if (G.cam?.shotState) G.cam.cut(); if (P.mode === 'drive') P.release?.(); P.stopAnim?.(); P.lookAt?.(null); P.lockInput = false; busyRespawn = false; S.inScene = false; S.answering = false; S.waiting = false; S.route = []; S.hasTarget = false; S.objective = null; prog.t = 0; kit?.stop();
    const run = function* () { for (let i = BEATS.indexOf(b); i < BEATS.length; i++) { const n = BEATS[i]; if (isFar(n) && !kit) { S.waiting = true; const ok = yield far(); S.waiting = false; if (!ok) { yield* oldEnd(); return; } } setBeat(n); const first = i === BEATS.indexOf(b); if (first && isFar(n)) yield* kit.enter(n, o); if (isFar(n)) yield* held(n, B[n](first ? { ...o, first } : {})); else yield* B[n](first ? { ...o, first } : {}); if (n === 'finale') finished(1); else if (n === 'flight') finished(2); else if (n === 'dawn') finished(3); } };
    if (isFar(b) || b !== 'title' && G.stages && G.stages.now !== 'home') { // another land has to wake first: behind black, with the name of the chapter
      S.beat = ''; bounced = -9; S.time = o.time || 0; ui.fade(1, 0); P.lockInput = true; main = new Co((function* () { if (!isFar(b)) { S.waiting = true; ui.wait(true); yield G.stages.go('home'); ui.wait(false); S.waiting = false; P.lockInput = false; setWorld(b, o); giveMotes(o); if (b === 'free') { setBeat('free'); ui.controls(true); ui.fade(0, 1); return; } if (b !== 'title' && b !== 'intro') { ui.controls(true); ui.fade(0, 0.9); } } else { S.waiting = true; const ok = yield far(); S.waiting = false; if (!ok) { start('title'); return; } if (b === 'day') { setBeat('day'); yield* kit.enter('day', o); yield* B.day(o); return; } giveMotes(o); } yield* run(); })()); return; }
    if (b === 'free') { setWorld(b, o); S.beat = ''; setBeat('free'); ui.controls(true); ui.fade(0, 1); return; }
    setWorld(b, o); if (b !== 'title' && b !== 'intro') { ui.fade(1, 0); ui.fade(0, 0.9); ui.controls(true); } giveMotes(o); S.time = o.time || 0; bounced = -9; S.beat = ''; main = new Co(run());
  }
  // a fault inside a far beat must not end the evening: it is written down, the picture is given back, and the beat (once) or the next one starts
  const faults = {};
  function* held(n, g) {
    let r, val; for (;;) { try { r = g.next(val); } catch (e) { console.error(`[story] beat ${n}`, e); faults[n] = (faults[n] || 0) + 1; S.waiting = false; ui.wait(false); if (P.mode === 'drive') P.release?.(); live?.kill(); live = null; P.lockInput = false; S.inScene = false; ui.letterbox(false); if (faults[n] > 1 && BEATS[BEATS.indexOf(n) + 1]) { yield 0.2; start(n === 'end' ? 'day' : BEATS[BEATS.indexOf(n) + 1], { far: S.far, time: S.time, motes: G.stats.motes }); } else { yield 0.2; start(n, { cont: true, cp2: S.cp2, far: S.far, time: S.time, motes: G.stats.motes }); } yield 9; return; } if (r.done) return r.value; val = yield r.value; }
  }
  // only when chapters two and three cannot be had: chapter one ends the way it always did
  function* oldEnd() { finished(1); P.lockInput = true; ui.controls(false); shotOn(SH.drift); yield 0.4; const e = ui.endCard({ time: elapsed(), motes: G.stats.motes || 0, total: G.stats.motesTotal || 0 }); ev.emit('ended'); yield e; yield ui.fade(1, 1.1); if (e.value === 'again') again(); else start('free'); yield 9; }
  const again = () => { try { location.reload(); } catch { start('gloam'); } };

  // ---- wonders: whenever nothing has been said or seen for a while, the world does something. Lists run in order, then around again
  let carded = false; const WD = { t: 0, n: {}, last: null }, tmpW = new V3(), dirW = new V3();
  const ahead = (d, up = 0) => { dirW.set(S.target.x - P.pos.x, 0, S.target.z - P.pos.z); const l = dirW.length() || 1, k = Math.min(d, l) / l; tmpW.set(P.pos.x + dirW.x * k, 0, P.pos.z + dirW.z * k); tmpW.y = Math.max(gy(tmpW.x, tmpW.z), P.pos.y - 3) + up; return tmpW; };
  const wander = { // each returns false when it has nothing to show right now
    breathe() { const p = ahead(13, 0.3); M.vfx?.wave?.(p, { radius: 46, grow: 4.2, life: 5.5, amp: 0.7 }); M.audio?.play?.('lantern', { vol: 0.7, pos: p }); }, // light rolls out of the ground ahead, everything it touches answers
    knock() { let k = 0; spawn((function* () { while (k++ < 3) { M.audio?.play?.('colossus_step', { vol: 0.34, rate: 0.8 }); if (G.cam) G.cam.shake = Math.max(G.cam.shake || 0, 0.32); ev.emit('knock', k); yield 0.62; } })()); },
    manta() { if (!M.creatures?.flyover) return false; M.creatures.flyover(P.pos); M.audio?.play?.('manta_call', { vol: 0.75 }); if (P.grounded && P.pos.y < 2) { ahead(30, 11); gaze(2.6, 0.45, tmpW); } },
    surge() { const b = RIFT[S.beat] ?? rift; setRift(Math.min(1, b + 0.22), 0.5); tremor(0.3 + rift * 0.45); if (P.grounded) gaze(2.2, 0.4, FAR); spawn((function* () { yield 1.6; if (!S.inScene) setRift(RIFT[S.beat] ?? b, 5); })()); },
    voice() { M.audio?.play?.('colossus_voice_1', { vol: 0.5, rate: 0.84 }); if (G.cam) G.cam.shake = Math.max(G.cam.shake || 0, 0.5); setRift(Math.min(1, rift + 0.12), 1); if (P.grounded) gaze(2.6, 0.45, FAR); spawn((function* () { yield 3; if (!S.inScene) setRift(RIFT[S.beat] ?? 0.5, 5); })()); }, // something on the far side clears its throat
    nim() { // he has found something: the nearest ember he can lead you to
      const n = nim(), ms = G.vfx?.motes?.items; if (!n || !ms || !S.flags.nimMet) return false; let b = null, bd = 19; for (const m of ms) if (!m.taken) { const d = m.pos.distanceTo(P.pos); if (d > 3.5 && d < bd && Math.abs(m.pos.y - P.pos.y) < 4) { bd = d; b = m; } } if (!b) return false;
      spawn((function* () { tmpW.copy(b.pos); tmpW.y += 0.7; n.goto?.(tmpW); n.chirp?.('curious'); yield* until(() => b.taken || S.inScene, 4.5); if (!S.inScene) { n.chirp?.('happy'); nimMode = ''; guideNim(true); } })());
    },
  };
  const LISTS = { gloam: ['breathe', 'knock'], pass: ['breathe', 'nim'], fen: ['nim', 'manta', 'surge', 'breathe'], isles: ['voice', 'manta', 'nim', 'surge'] }, GAP = { gloam: 13, pass: 8, fen: 16, isles: 15 };
  function wonders(dt) {
    const l = LISTS[S.beat]; if (!l || S.inScene || D.speaking || busyRespawn || L.STONES.some((q, i) => !awake[i] && flat(q, P.pos) < 15) || G.params.dev && !G.params.start) { WD.t = 0; return; } if ((WD.t += dt) < GAP[S.beat]) return; WD.t = 0;
    let i = WD.n[S.beat] ?? 0; for (let k = 0; k < l.length; k++, i++) { const w = l[i % l.length]; if (wander[w]() !== false) { WD.last = w; ev.emit('wonder', w); break; } } WD.n[S.beat] = i + 1;
  }

  // ============================================================ beats
  const B = {
    *title() {
      const F = isFar(G.params.open) ? G.params.open : '', open = F ? chapterOf(F) : 0; P.hidden = true; P.lockInput = true; ui.controls(false); ui.fade(1, 0); if (F) { S.waiting = true; const ok = yield far(); S.waiting = false; if (ok) kit.behindTitle(F); else shotOn(SH.title); } else shotOn(SH.title); if (!F) music('title'); yield 0.2; ui.fade(0, 2.6); yield 0.7;
      const s = readSave(), d = book(), now = s ? chapterOf(s.beat) : 0; let kept = CHAPTERS.map((_, i) => i + 1 === now ? s : good(read(keyOf(i + 1)))), list = CHAPTERS.map((c, i) => ({ ...c, done: d.c.includes(i + 1), now: i + 1 === now, save: !!kept[i] })), go = ui.title({ canContinue: !!s, open, saved: s && now ? CHAPTERS[now - 1].over : '', chapters: list }); if (!F) far(); yield go; yield 0.5; yield ui.fade(1, 1.1); P.lockInput = false; ui.controls(false);
      const k = go.value === 'continue' ? s : go.value?.[0] === 'k' ? kept[go.value[1] - 1] : null;
      if (k) { const s = k; start(s.beat, { cont: true, cp: s.cp, cp2: s.cp2, far: s.far, stones: s.stones, time: s.time, flags: s.flags, motes: s.motes, got: s.got, light: s.light, from: s.from }); yield 9; }
      const c = go.value === 'c2' ? 2 : go.value === 'c3' ? 3 : 1; if (c > 1) { clearSave(c); start(c === open ? F : CHAPTERS[c - 1].first); yield 9; }
      clearSave(1); if (G.stages && G.stages.now !== 'home' || F) { start('intro'); yield 9; }
    },
    *intro(o) {
      P.hidden = false; const lan = M.structures?.lanterns?.[1]; let lit = false; P.playAnim?.('kneel', { hold: true, fade: 0 });
      const knock = k => { M.audio?.play?.('colossus_step', { vol: 0.3 * k, rate: 0.82 }); if (G.cam) G.cam.shake = Math.max(G.cam.shake || 0, 0.3 * k); if (lan) lan.lit = 0.35; };
      yield* scene(function* () {
        shotOn(SH.guardian); setRift(0, 0); ui.fade(1, 0); yield 0.1; ui.fade(0, 1.5);
        yield* rail(SH.guardian, ['n01'], { lead: 0.9, tail: 0.2 });
        // the seam catches fire on the word
        yield* rail(SH.gateSil, ['n02'], { lead: 0.6, tail: 1.5, during: t => { if (t > 1.7 && !lit) { lit = true; setRift(0.2, 0.9); tremor(0.25); M.audio?.play?.('rift_open', { vol: 0.5 }); } } }); setRift(0.04, 5); lit = false; let kn = 0;
        yield* cover('n03', [[SH.stars], [SH.under, '2.7s'], [SH.lantern, 2]], { lead: 0.3, tail: 0.9, during: (t, i) => {
          if (i === 1 && D.page === 1) { const u = D.lineTime; if (!kn) kn = u; else if (kn < 1e3) for (const q of [1.5, 2.1, 2.7]) if (u - kn >= q && u - G.dt - kn < q) knock(1); }
          if (i === 2) { if (lan) lan.lit = Math.min(1, (lan.lit || 0) + G.dt * 0.7); if (!lit) { lit = true; M.audio?.play?.('lantern', { vol: 0.8 }); } } } }); P.playAnim?.('kneel', { hold: true, fade: 0 });
        yield* rail(SH.wake, ['n04'], { lead: 0.7, tail: 0.1 });
        P.playAnim?.('wake', { fade: 0.25 }); yield* rail(SH.waking, ['h01'], { lead: 2.6, tail: 0.25 });
        yield* rail(SH.rise, [], { during: t => { if (t > 3 && !carded) { carded = true; ui.chapterCard('The Waking Gate', 'Chapter One', 4.4); } } });
      }, () => { P.stopAnim?.(0.4); ui.fade(0, 0.6); setRift(0, 2); nimState('scared'); });
    },
    *gloam(o) {
      ui.fade(0, 1.2); ui.controls(true); setRoute(wood()); objective('Follow the lanterns'); save();
      if (!G.params.dev && !carded) ui.chapterCard('The Waking Gate', 'Chapter One', 4); const hc = carded ? 0 : 2.4; carded = false;
      spawn(function* () { yield 1.6 + hc; D.say('g01', { prio: 2 }); }()); let tr = false;
      const teach = spawn(function* () { yield 0.9 + hc; ui.hint('move'); yield* until(() => ui.did.has('move'), 40); yield 1.4; ui.hint('look'); yield* until(() => ui.did.has('look'), 30); }());
      spawn(function* () { const lg = L.LOGS[0]; yield* until(() => lg && (flat(lg, P.pos) < 11 || P.pos.z < lg.z + 7)); teach.kill(); if (P.pos.z > lg.z - 4) ui.hint('jump'); yield* until(() => ui.did.has('jump') || P.pos.z < -66, 60); if (ui.prompt === 'jump') ui.hint(null); const l2 = L.LOGS[1]; yield* until(() => l2 && flat(l2, P.pos) < 12 || P.pos.z < -80); if (P.pos.z > l2.z - 1) ui.hint('jump2'); yield* until(() => ui.did.has('jump2') || P.pos.z < l2.z - 7 || S.beat !== 'gloam', 40); if (ui.prompt === 'jump2') ui.hint(null); }());
      // something small and pale waits on the path, looks at him, and is gone. Twice, before he ever finds it
      const peek = function* (x, z, at, to) { const n = nim(); if (!n || S.flags.nimMet) return; yield* until(() => P.pos.z < at); const w = new V3(x, gy(x, z) + 1.6, z); n.goto?.(w); n.pos.copy(w); n.vel?.set(0, 0, 0); n.chirp?.('curious'); gaze(2.2, 0.8, n.pos); const glow = k => () => { BC.move(Bc.wisp, n.pos.x, n.pos.y + 0.15, n.pos.z); BC.set(Bc.wisp, k); return false; }, g1 = glow(0.8); yield* until(() => g1() || flat(P.pos, w) < 8.5 || P.pos.z < z + 3, 40); n.chirp?.('fear'); w.set(to[0], gy(to[0], to[1]) + 2.6, to[1]); n.goto?.(w); if (!said2) { said2 = true; D.say('g02', { prio: 1, stale: 12 }); } yield* until(glow(1), 1.7); BC.set(Bc.wisp, 0); if (!S.flags.nimMet && n.state === 'goto') nimState('hidden'); };
      let said2 = false; nimState('hidden'); spawn(peek(4.2, -32.5, -13, [-7, -50]));
      yield* until(() => P.pos.z < -40); spawn((function* () { const n = nim(); yield* until(() => !n || n.state === 'hidden', 4); yield* peek(-6.5, -65, -47, [9, -82]); })());
      yield* until(() => P.pos.z < -60); if (!tr) { tr = true; tremor(0.45); setRift(0.15, 3); gaze(2.4, 0.7, FAR); yield 1.1; D.say('h02', { prio: 2 }); D.say('g03', { prio: 2 }); }
      yield* until(() => P.pos.z < -70 && nim()?.state !== 'goto' || P.pos.z < -80); nimState('hidden'); nimState('scared'); yield* until(() => flat(P.pos, L.NIM_SPOT) < 17 || P.pos.z < -96); yield* until(() => !D.busy || flat(P.pos, L.NIM_SPOT) < 8, 7);
    },
    *nim(o) {
      BC.set(Bc.wisp, 0);
      const near = () => flat(P.pos, nim()?.pos || L.NIM_SPOT), was = { met: !!S.flags.nimMet }; const off = ev.on('nim', () => { was.met = true; }), off2 = ev.on('pulse', () => { if (!nim()?.pos && near() < 9) was.met = true; });
      try {
        setRoute([pt(L.NIM_SPOT.x, L.NIM_SPOT.z, null, 2.5)]); if (o.first) nimState('scared');
        if (!was.met && !G.params.dev) { yield* until(() => !D.busy || was.met, 2); if (!was.met) yield* scene(function* () { mark(L.NIM_SPOT.x, L.NIM_SPOT.z, 5.6); P.lookAt?.(nim()?.pos || null); nim()?.chirp?.('fear'); yield* cover('g04', [[SH.nimPeek], [SH.nimSee, '5.0s']], { lead: 0.8, tail: 0.5, during: (t, i) => { const n = nim(); if (n) n.look = !i && t > 2.4 ? G.camera.position : null; } }); }, () => { const n = nim(); if (n) n.look = null; }, { wait: 0, quiet: true }); }
        else if (!was.met) D.say('g04', { prio: 2 });
        objective('Open your hand'); let t = 0;
        while (!was.met) { yield; t += G.dt; if (near() < 8.5 && !ui.prompt) ui.hint('attune'); else if (near() > 12 && ui.prompt === 'attune') ui.hint(null); if (P.pos.z < -121 || t > 45) break; } // walked on, or never found it: Nim gathers its own courage
        ui.hint(null); if (!was.met) nimState('follow'); S.flags.nimMet = true;
        if (was.met) { yield 0.5; yield* scene(function* () { mark(L.NIM_SPOT.x, L.NIM_SPOT.z, 3.6); openGround(L.NIM_SPOT, 3.6); const eyes = () => P.lookAt?.(nim()?.pos || null); P.playAnim?.('offer', { hold: true, fade: 0.5 }); let ch = false, tk = 0; const w = new V3(), lookH = new V3(), fx = Math.sin(P.facing), fz = Math.cos(P.facing);
          // he is already close when the shot opens, low, level with the palm. Then the last half metre, a hand's breadth at a time
          const palm = (gap, up) => { const h = P.bones?.handR; if (h) h.getWorldPosition(w); else w.set(P.pos.x + fx * 0.6, P.pos.y + 0.7, P.pos.z + fz * 0.6); w.x += fx * gap; w.z += fz * gap; w.y += up; return w; }, n = nim(); if (n) { n.goto?.(palm(1.5, 0.3)); n.pos.copy(w); n.vel?.set(0, 0, 0); n.look = lookH; }
          yield* rail(SH.nimHand, ['h03'], { lead: 0.9, tail: 1.6, during: t => { eyes(); palm(0, 0.05); lookH.copy(w); if ((tk -= G.dt) <= 0) { tk = 0.15; const k = Math.min(1, Math.max(0, (t - 0.7) / 2.6)); nim()?.goto?.(palm(1.5 - 1.06 * k * k * (3 - 2 * k), 0.3 - 0.14 * k)); } if (t > 3.7 && !ch) { ch = true; nim()?.chirp?.('happy'); } } });
          if (n) n.look = null; P.stopAnim?.(1); nim()?.goto?.(w.set(P.pos.x + fx * 1.05, P.pos.y + 1.5, P.pos.z + fz * 1.05)); yield* rail(SH.nimCalm, ['g05'], { lead: 0.4, tail: 0.6, during: eyes }); }, () => { P.stopAnim?.(0.4); const n = nim(); if (n) n.look = null; }, { quiet: true }); } else D.say('g05', { prio: 1, stale: 6 });
      } finally { off(); off2(); }
      nimState('follow');
    },
    *pass() {
      setRoute(wood()); save(); let was = -1;
      while (P.pos.z > -170) { // the last two lanterns have gone out. Small practice for what the fen will ask
        const left = P.pos.z > -141 ? dark.size : 0; if (left !== was) { was = left; objective(left ? 'Wake the dark lanterns' : 'Follow the root pass'); if (left < 1) S.calls.length = 0; }
        let n = null; S.calls.length = 0; if (left) for (const i of dark) { const [x, z] = L.LANTERNS[i], d = Math.hypot(x - P.pos.x, z - P.pos.z); if (d < 9.5 && P.pos.z > z - 6) { n = i; S.calls.push({ x, z }); } }
        if (n != null) { if (!ui.prompt && !P.attuneCooldown) { ui.did.delete('attune'); ui.hint('attune'); } } else if (ui.prompt === 'attune') ui.hint(null); yield;
      } S.calls.length = 0; ui.hint(null);
    },
    *fen(o) {
      setRift(0.3, 6); let f2 = false, notT = 0, notN = 0, turn = true; ui.stones(awake.slice());
      if (!S.flags.revealed) {
        S.flags.revealed = true;
        if (!(G.params.dev && o.first)) yield* scene(function* () {
          music('fen'); M.audio?.play?.('reveal', { vol: 0.9 }); let c = false, fly = false, set = false, card = false; P.playAnim?.('look', { hold: true, fade: 0.6 });
          yield* rail(SH.reveal, ['h04'], { lead: 6.2, tail: 1.6, during: t => { if (t > 5 && !c) { c = true; M.vfx?.burst?.('reveal', P.pos); } if (!card && G.camera.position.z < -173.5) { card = true; ui.chapterCard('The Lumen Fen', '', 4); nim()?.goto?.(new V3(-15, 11, -226)); } if (G.cam.shotState && t > Math.max(9, G.cam.shotState.dur - 2.2) && !set) { set = true; P.teleport(0.5, undefined, -188, Math.PI); P.playAnim?.('look', { hold: true, fade: 0 }); } if (G.cam.shotState && t > Math.max(9, G.cam.shotState.dur - 1.7) && !fly) { fly = true; M.creatures?.flyover?.(P.pos); } } });
          yield* rail(SH.manta, ['f01'], { lead: 1.2, tail: 0.5 });
          P.stopAnim?.(0.5); D.say('f02', { prio: 3 }); f2 = true; for (const i of [2, 1, 0]) { BC.kick(Bc.stone[i], 0.6); yield* rail(() => SH.stone(i), []); } // what he is looking for, once each
        }, () => { P.stopAnim?.(0.2); nimState('follow'); nimMode = ''; if (P.pos.z > -180) P.teleport(0.5, undefined, -188, Math.PI); });
        if (!f2) D.say('f02', { prio: 2 }); save();
      }
      const n0 = () => awake.filter(Boolean).length; let shown = -1, si = -1;
      while (n0() < 3 || pendingStones.length) {
        if (pendingStones.length) {
          const i = pendingStones.shift(), n = n0() - pendingStones.length; save(); yield 0.9;
          yield* scene(function* () {
            if (n === 1) yield* rail(() => SH.water(i), ['f03'], { lead: 1, tail: 0.8 });
            else if (n === 2) { M.creatures?.dive?.(); yield* rail(SH.dive, ['f04'], { lead: 0.5, tail: 1 }); }
            else yield* rail(SH.column, ['f05'], { lead: 1.6, tail: 0.6, during: t => { if (t > 0.8 && !S.flags.lift) openLift(); } });
          }, () => { if (n >= 3) openLift(); }); si = -1; turn = true; ui.stones(awake.slice()); continue;
        }
        const i = nextStone(); if (i !== si) { si = i; setRoute(stoneRoute(i)); if (turn) gaze(3); turn = false; } if (shown !== n0()) { shown = n0(); objective(['Wake the three Songstones', 'Two Songstones still sleep', 'One Songstone still sleeps'][shown]); }
        // the dais is not ready: it says so, and shows the way back to what is missing. The rim behind it holds him
        const rim = P.pos.z < -359 && P.pos.y < 11; if (rim) { P.pos.z = -359; if (P.vel.z < 0) P.vel.z = 0; } notT -= G.dt;
        if ((rim || flat(P.pos, L.LIFT) < 6 && P.grounded) && notT <= 0) { notT = 24; ev.emit('notyet'); if (notN++ < 2) { D.say('f02b', { prio: 2 }); } ui.recall(6); for (const k of Bc.socket) BC.kick(k, 0.9); BC.kick(Bc.stone[i], 1.2); M.audio?.play?.('lantern', { vol: 0.8 }); gaze(3.4, 1.2); guideNim(true); nim()?.chirp?.('come'); }
        // contextual reminders, only while the gesture is still unlearned
        if (near(L.STONES[i], 10) && !M.structures?.stones?.[i]?.awake && Math.abs(P.pos.y - stoneY(i)) < 6 && !ui.prompt && stoneIdle > 2.5) { ui.did.delete('attune'); ui.hint('attune'); } stoneIdle = near(L.STONES[i], 10) ? stoneIdle + G.dt : 0; if (!near(L.STONES[i], 15) && ui.prompt === 'attune') ui.hint(null);
        if (P.pos.y > 7 && !P.grounded && P.vel.y < 0 && !ui.did.has('glide') && !ui.prompt) ui.hint('glide'); yield;
      }
    },
    *lift(o) {
      openLift(); setRoute([pt(0, -340, null, 5), pt(L.LIFT.x, L.LIFT.z, null, 2.5, { lift: true })]); objective('Step into the light'); save();
      yield* until(() => flat(P.pos, L.LIFT) < L.LIFT.r + 0.5 && P.pos.y > gy(L.LIFT.x, L.LIFT.z) + 1 || P.pos.z < -361 && P.pos.y > 8); setRoute(isleRoute()); ui.stones(null);
      D.say('f06', { prio: 2 }); objective(null); yield* until(() => P.pos.y > 10, 8); if (!ui.did.has('glide')) ui.hint('glide');
      yield* until(() => P.grounded && P.pos.z < -361 && P.pos.y > 10); if (ui.prompt === 'glide') ui.hint(null);
    },
    *isles(o) {
      S.isle = Math.max(0, S.isle); setRift(0.5, 6); if (S.cp < 10) { S.cp = 10; ev.emit('checkpoint', 10); } if (!S.route.length || S.route.length < 6) setRoute(isleRoute()); save();
      if (!G.params.dev && !o.cont) yield* scene(function* () { let c = false; yield* rail(SH.isles, ['i01'], { lead: 0.8, tail: 0.5, during: t => { if (t > 0.6 && !c) { c = true; tremor(0.5); ui.chapterCard('The Shattered Isles', '', 5); } } }); });
      objective('Climb toward the turning'); gaze(3); let said = false; S.flags.i02 ||= false;
      while (!(P.pos.z < -494 && P.pos.y > L.SANCTUM.y - 2 && P.grounded)) {
        if (!S.flags.i02 && S.isle >= 4) { S.flags.i02 = true; D.say('i02', { prio: 1, stale: 15 }); }
        const f = M.vfx?.frays; let fr = false; if (f) for (const q of f) if (q.alive && q.pos.distanceToSquared(P.pos) < 130) fr = true;
        if (fr && !ui.prompt) { if (!S.flags.fray) { S.flags.fray = true; ui.did.delete('attune'); } ui.hint('attune'); } else if (!fr && ui.prompt === 'attune') ui.hint(null);
        yield;
      }
      ui.hint(null);
    },
    *sage(o) {
      setRift(0.7, 6); S.cp = 14; ev.emit('checkpoint', 14); save(); const O = () => orun()?.pos || L.ORUN_SPOT, Y = L.SANCTUM.y, home = pt(L.ORUN_SPOT.x, L.ORUN_SPOT.z, Y, 6.5); setRoute([home]);
      // the place, then the man. The ribbons are thinned while the lens is close, so that he is the one it sees
      const thin = () => { const u = G.vfx?.layers?.trails?.whirl?.material?.uniforms?.uO; if (u) u.value = Math.min(u.value, 0.3); };
      if (!G.params.dev || !o.first) yield* scene(function* () { ui.chapterCard('The Turning Ground', '', 3.2); yield* rail(SH.circle, []); yield* rail(SH.whirl, ['s01'], { lead: 0.5, tail: 0.5, during: thin }); }); else D.say('s01', { prio: 2 });
      D.metOrun = true;
      // ---- the stones must carry the turning before he can rest. He talks while the player walks his circle
      const lit = [false, false, false], spots = lit.map((_, i) => ringAt(i)), n = () => lit.filter(Boolean).length; let cur = -1, wait = 0;
      const wake = i => { lit[i] = true; BC.kick(Bc.ring[i], 2); BC.set(Bc.ring[i], 0.28); tmpW.set(spots[i].x, Y + 2.4, spots[i].z); M.vfx?.burst?.('stone', tmpW); M.vfx?.wave?.(tmpW, { radius: 34, grow: 8, life: 3, amp: 0.8 }); M.audio?.play?.('stone_wake_' + n(), { vol: 1 }); M.structures?.sanctum?.setAll?.(n() / 3); ui.hint(null); ev.emit('ring', i); };
      const offP = ev.on('pulse', () => { if (!S.inScene) spots.forEach((q, i) => { if (!lit[i] && flat(q, P.pos) < 11) wake(i); }); });
      try {
        for (const k of Bc.ring) BC.set(k, 1.1); objective('Wake the three ring stones'); let told = false, tt = 0;
        while (n() < 3) {
          tt += G.dt; if (tt > 1.2 && !told) { told = true; D.say('s03a', { prio: 2 }); }
          if (cur < 0 || lit[cur]) { let bd = 1e9; cur = -1; spots.forEach((q, i) => { const d = flat(q, P.pos); if (!lit[i] && d < bd) { bd = d; cur = i; } }); setRoute([pt(spots[cur].x, spots[cur].z, Y, 5)]); gaze(2.4, 0.8); if (n()) objective(n() === 1 ? 'Two ring stones still sleep' : 'One ring stone still sleeps'); }
          const close = flat(spots[cur], P.pos) < 10; S.calls.length = 0; if (close) S.calls.push(spots[cur]); wait = close ? wait + G.dt : 0; if (wait > 1.2 && !ui.prompt) { ui.did.delete('attune'); ui.hint('attune'); } else if (!close && ui.prompt === 'attune') ui.hint(null);
          if (tt > 100) wake(cur); yield; // nobody is kept here forever
        }
      } finally { offP(); S.calls.length = 0; for (const k of Bc.ring) BC.set(k, 0); }
      setRoute([home]); objective('Stand in the circle'); gaze(2.4, 0.9); yield* until(() => flat(P.pos, O()) < 7.5 && P.grounded && !D.speaking || flat(P.pos, O()) < 4.5, 90);
      // ---- he stops
      yield* scene(function* () {
        const q = O(); P.teleport(q.x + 0.9, Y + 0.02, q.z + 3.0, Math.atan2(-0.9, -3.0)); P.lookAt?.(orun()?.headPos || null); nim()?.goto?.(new V3(q.x + 2.5, Y + 1.9, q.z + 3.6)); // Nim waits at his far shoulder, out of the old man's face
        orun()?.setState?.('slowing'); yield* rail(() => ({ ...SH.orunStop(), dur: 3.6 }), [], { during: t => { if (t > 2.7 && !S.flags.still) { S.flags.still = true; M.vfx?.orunTrails?.(false); orun()?.setState?.('stand'); } } });
        yield* rail(() => ({ ...SH.sage(0), dur: 5.6 }), ['s02'], { lead: 0.3, tail: 0.3 }); yield* cover('s03b', [[() => SH.sage(1)], [() => SH.talk(1), '2.0s']], { lead: 0.1, tail: 0.5 });
      }, () => { S.flags.still = true; orun()?.setState?.('stand'); M.vfx?.orunTrails?.(false); const q = O(); P.teleport(q.x + 0.9, Y + 0.02, q.z + 3.0, Math.atan2(-0.9, -3.0)); if (G.cam) { G.cam.yaw = P.facing + 0.42; G.cam.pitch = 0.02; } nimState('follow'); });
      // ---- ask him by staying near, in your own time. Walking off toward the edge is an answer too
      const Q = [['q1', 'What are they?', 'a1'], ['q2', 'Can the gate be closed?', 'a2'], ['q3', 'Why me?', 'a3']], asked = new Set(); let c = null, idle = 0; objective('Ask what you came to ask'); setRoute([]); G.cam?.ease?.({ want: 3.7, height: 1.75, fov: 47, side: 0.8 }, 1.4);
      while (asked.size < 3) {
        const d = flat(P.pos, O()); P.lookAt?.(d < 7 ? orun()?.headPos || null : null); if (d > 12 || P.pos.z < L.FINALE_SPOT.z + 5) break; if (d > 8 && c) { ui.clearChoice(); c = null; }
        if (!c && !D.busy && d < 7) { c = ui.choice([...Q.filter(q => !asked.has(q[0])).map(q => ({ id: q[0], label: q[1] })), ...(asked.size ? [{ id: 'go', label: 'I am ready', quiet: true }] : [])], true); idle = 0; if (asked.size) orun()?.setState?.('stand'); }
        idle += G.dt; if (idle > 45 && asked.size && !D.busy) break;
        if (c?.done) { if (c.value === 'go') break; const q = Q.find(k => k[0] === c.value); c = null; asked.add(q[0]); D.say(q[0], { prio: 3 }); D.say(q[2], { prio: 3 }); orun()?.setState?.('gesture'); gaze(3, 0.5, orun()?.headPos); if (asked.size === 3) yield* until(() => !D.busy || flat(P.pos, O()) > 12, 40); }
        yield;
      }
      ui.clearChoice(); P.lookAt?.(null); orun()?.setState?.('stand'); G.cam?.ease?.(FOLLOW, 1.6); objective(null); yield* until(() => !D.busy, 14);
      // ---- the gate strains: the air tears three times on the way, and he tells him what is coming
      tremor(0.6); setRift(0.76, 2); gaze(2.6, 0.9, FAR); D.say('s04', { prio: 2 }); yield 1; const F = G.vfx?.frays; let first = true;
      if (F?.length > 2) { objective('Close the tears'); for (const [i, x, z] of [[0, 10, -533], [1, -12, -531], [2, 1.5, -537.5]]) { const f = tear(i, x, z); tremor(0.25); setRoute([pt(x, z, Y, 4)]); gaze(1.8, 0.8); let t = 0; yield 0.5; while (f.alive && t < 25) { t += G.dt; if (t > 2.5 && !ui.prompt && f.pos.distanceTo(P.pos) < 15) { ui.did.delete('attune'); ui.hint('attune'); } yield; } f.alive = false; ui.hint(null); yield first ? 0.9 : 0.6; first = false; } }
      setRoute([pt(L.FINALE_SPOT.x, L.FINALE_SPOT.z, Y, 3)]); yield* until(() => !D.busy, 9); D.say('s05', { prio: 2 }); nimState('follow');
    },
    *finale(o) {
      const F = L.FINALE_SPOT, Y = L.SANCTUM.y; setRift(0.78, 6); setRoute([pt(F.x, F.z, Y, 3)]); objective('Go to the edge'); gaze(3, 0.9, FAR); save(); yield* until(() => flat(P.pos, F) < 4.5 || P.pos.z < F.z + 1.5);
      objective(null); setRoute([]); const f = { rift: false, big: false }; let k = 0;
      const stage = s => { try { col()?.setStage?.(s); } catch (e) { console.warn('[story] colossus', e); } };
      yield* scene(function* () {
        P.walkTo?.(F.x, F.z, 1.5); nimState('follow'); music('finale');
        yield* rail(SH.edge, ['z01'], { lead: 1.6, tail: 1.6, during: t => { if (t > 3.6 && !f.rift) { f.rift = true; P.facing = Math.PI; tremor(1); setRift(1, 7); M.vfx?.riftSpill?.(1); M.post?.flash?.([0.8, 0.65, 1.25], 0.2, 2.2); M.audio?.play?.('rift_open', { vol: 1 }); stage('silhouette'); P.playAnim?.('look', { hold: true, fade: 0.8 }); } } });
        stage('emerge'); P.stopAnim?.(0.2); yield* rail(() => ({ ...SH.emerge(), dur: 6.5 }), [], { during: t => { if (t > 4 && !f.big) { f.big = true; tremor(0.9); } } });
      }, () => { M.vfx?.riftSpill?.(1); setRift(1, 2); stage('emerge'); P.stopAnim?.(0.2); P.teleport(F.x, Y + 0.05, F.z + 1.2, Math.PI); if (G.cam) { Object.assign(G.cam.follow, { want: 5.6, height: 1.1, fov: 64, side: 0.9 }); G.cam.yaw = Math.PI + 0.12; G.cam.pitch = -0.1; } }, { quiet: true });
      // ---- it rises over him while he stands there, free to run
      D.say('z02', { prio: 3 }); tremor(0.4); let t2 = 0, st2 = 0; while (t2 < 8.6) { t2 += G.dt; const h = col()?.headPos; if (h) { P.lookAt?.(h); gaze(1, 0.7, h); } if (t2 > 2.4 + st2 * 2.6) { st2++; if (G.cam) G.cam.shake = Math.max(G.cam.shake || 0, 0.8); ui.touch?.buzz?.(50); } if (P.pos.y < Y - 2) P.teleport(F.x, Y + 0.05, F.z + 1.2, Math.PI); yield; }
      yield* scene(function* () {
        if (flat(P.pos, F) > 0.8) P.teleport(F.x, Y + 0.05, F.z, Math.PI); P.playAnim?.('look', { hold: true, fade: 0.5 }); P.lookAt?.(col()?.headPos || null);
        stage('look'); yield* rail(SH.face, [], { during: t => { if (t > 0.8 && !f.v0) { f.v0 = true; tremor(0.5); M.audio?.play?.('colossus_voice_1', { vol: 1 }); } } });
      }, () => { stage('look'); if (G.cam) Object.assign(G.cam.follow, FOLLOW); P.teleport(F.x, Y + 0.05, F.z, Math.PI); }, { quiet: true });
      // --- answer it: hold ATTUNE (or anywhere) for 2.5 s. Progress barely fades, and the light answers by itself after a while.
      P.lockInput = true; S.inScene = true; shotOn(SH.answer); ui.letterbox(true); ui.controls(false); ui.answer(true); S.answering = true; let idle = 0, tick = 0; P.lookAt?.(col()?.headPos || null);
      while (k < 1) { const on = ui.attuneHeld; idle = on ? 0 : idle + G.dt; k = Math.max(0, Math.min(1, k + (on ? G.dt / 2.5 : idle > 22 ? G.dt / 6 : -G.dt * 0.05))); ui.answerFill(k); if (on) { if ((tick -= G.dt) <= 0) { tick = 0.62; if (P.attune) P.attune(); else ev.emit('pulse', P.pos.clone()); // same pulse as play: vfx, sound and the colossus all answer to it
          ui.touch?.buzz?.(18); } } else tick = 0; yield; }
      S.answering = false; ui.answer(false); S.inScene = false; M.post?.flash?.([1.1, 1, 0.85], 0.34, 2.4); if (P.attune) P.attune(); else ev.emit('pulse', P.pos.clone()); ui.touch?.buzz?.(120);
      yield* scene(function* () {
        nimState('reunite'); yield* rail(SH.awe, ['h08'], { lead: 0.9, tail: 0.5 }); yield* rail(SH.visage, [], { during: t => { if (t > 1 && !f.v) { f.v = true; M.audio?.play?.('colossus_voice_2', { vol: 1 }); } } }); P.stopAnim?.(0.8); P.lookAt?.(nim()?.pos || null);
        stage('kneel'); tremor(0.35); yield* rail(() => ({ ...SH.kneel(), dur: 6.2 }), []); P.lookAt?.(nim()?.pos || null);
        yield* rail(SH.reunite, ['z03'], { lead: 0.6, tail: 0.8 }); P.lookAt?.(col()?.headPos || null); yield* rail(SH.hero, ['z04'], { lead: 0.8, tail: 1 }); orun()?.setState?.('farewell'); { const n = nim(), q = new V3(F.x - 1.15, Y + 1.7, F.z + 0.5); if (n) { n.goto?.(q); n.pos.copy(q); n.vel?.set(0, 0, 0); n.look = col()?.headPos || null; } } yield* rail(SH.last, ['z05'], { lead: 1.4, tail: 4, during: t => { const n = nim(); if (n) { BC.move(Bc.star, n.pos.x, n.pos.y, n.pos.z); BC.set(Bc.star, 0.35 + 0.65 * Math.min(1, t / 8)); } } }); BC.set(Bc.star, 0);
      }, () => { stage('kneel'); BC.set(Bc.star, 0); nimState('reunite'); orun()?.setState?.('farewell'); P.stopAnim?.(0.2); }, { quiet: true });
    },
  };
  // what chapters two and three may use of all this
  const X = { isFar, G, S, P, D, L, SH, BC, Bc, ui, ev, M, V3, FOLLOW, FAR, spawn, until, objective, scene, rail, cover, shotOn, setRoute, stepRoute, gaze, setRift, tremor, music, nim, nimState, guideNim, orun, col, flat, save, finished, start, again, clearSave, setWorld, elapsed, book };
  let stoneIdle = 0; const near = (a, r) => flat(a, P.pos) < r, pendingStones = [];
  function openLift() { if (S.flags.lift) return; S.flags.lift = true; M.structures?.lift?.setActive?.(true); M.vfx?.beam?.(true); M.audio?.play?.('column', { vol: 0.9 }); }
  ev.on('bounce', () => { bounced = S.time; });
  ev.on('stone', e => { const i = e?.i ?? e; if (!(i >= 0) || awake[i]) return; awake[i] = true; ui.hint(null); if (S.beat === 'fen') pendingStones.push(i); });
  ev.on('pulse', p => { if (!M.structures?.stones) L.STONES.forEach((s, i) => { if (!awake[i] && near(s, 11)) ev.emit('stone', { i, count: awake.filter(Boolean).length + 1 }); }); }); // only when the structures module is missing
  ev.on('mote', m => { G.stats.motes = m?.count ?? G.stats.motes; save(); });

  // ---- start up: ?start= jumps to a beat, dev without start leaves the world alone
  ev.once('ready', () => { const b = G.params.start; if (b && G.params.dev && isFar(b)) { S.beat = 'dev'; if (!G.params.far) G.stages?.startAt(b); ui.fade(0, 0); ui.controls(true); } // pictures and tests of a place: no scenes
    else if (b && (BEATS.includes(b) || b === 'free' || b === 'day')) start(b);
    else if (!G.params.dev) start('title'); else ui.controls(false); });
  if (!G.params.dev) ui.fade(1, 0);
  let zone = '', gateK = -1;
  return {
    update(dt) {
      if (pending) { const { b, o } = pending; pending = null; pendingStones.length = 0; begin(b, o); WD.t = 0; }
      BC.update(dt); if (S.beat === 'dev') return;
      main?.tick(dt); for (let i = cos.length - 1; i >= 0; i--) { cos[i].tick(dt); if (cos[i]?.done) cos.splice(i, 1); }
      if (rift !== riftTo) { const d = riftTo - rift, s = riftRate * dt; rift = Math.abs(d) <= s ? riftTo : rift + Math.sign(d) * s; } G.U.uRift.value = rift; const g = gateFor(rift); if (Math.abs(g - gateK) > 0.002) { gateK = g; M.structures?.gate?.setOpen?.(g); }
      if (S.beat === 'title' || !S.beat) return; if (!['intro', 'end', 'free', 'day'].includes(S.beat) && !S.waiting) S.time += dt;
      const z = G.zone?.() ?? L.zoneAt(P.pos.z); if (z !== zone) { zone = z; ev.emit('zone', z); M.audio?.amb?.(z); }
      stepRoute(); guideNim(); checkpoints(); watch(dt); kit?.update(dt); if (!isFar(S.beat)) { wonders(dt); lamps(); } lights(); glint();
      const cpY = S.beat === 'isles' && S.isle >= 0 ? L.ISLES[S.isle].y : isFar(S.beat) ? L.SANCTUM.y : L.CHECKPOINTS[S.cp].y ?? -4; if (!S.inScene && P.mode !== 'drive' && P.pos.z > -950 && !S.waiting && (P.pos.y < L.VOID_Y || (P.pos.z < -362 && P.pos.y < cpY - 22))) respawn();
    },
  };
}
