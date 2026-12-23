// What the beats of chapters two and three share: crossing between the lands, routes, checkpoints, state that other modules read (G.story.far), and plain stand-ins (ch2under.js)
// for every mechanic that is missing. Beats are the same generators as in director.js.
import { makeUnder } from './ch2under.js';
export const fresh = () => ({ ash: [false, false, false], lift: 0, shells: [false, false, false], wake: 0, hands: 0, hold: 0, hearts: [false, false, false], tears: [0, 0, 0], words: [false, false, false], sun: 0, woken: [], gold: 0, ember: 0, dawn: 0, statue: false, seen: {} }); // sun: how far he is with the Quiet Sun (0 outside, 1 rings, 2 tears, 3 words, 4 its last light, 5 it is in his hands). woken: the seven who were left on the way
const STAGE = { offer: 'home', passage: 'passage', shore: 'shore', shell: 'shore', elder: 'shore', flight: 'flight', ash: 'ash', hearts: 'ash', sun: 'ash', homeward: 'ash', dawn: 'home', end: 'home', day: 'home' };
export function makeKit(X) {
  const { G, S, P, D, L, ui, ev, V3, FOLLOW, until, shotOn, gaze, setRift, nimState, orun, col, flat, save } = X, L2 = G.layout2, C2 = L2.CHECKPOINTS2, v = new V3(), U = makeUnder(G, X);
  const F = () => S.far ||= fresh(), Y = L.SANCTUM.y;
  // ---- the real mechanic when it is there, else the stand-in. Same names as docs/API2.md, mechanics
  const m = k => G[k] || U[k];
  const K = { L2, F, m, U, Y, shots: null, stage: STAGE,
    items: n => G.stages?.get(n)?.items || {}, sound: (id, o) => X.M.audio?.play?.(id, o), burst: (k, p, o) => X.M.vfx?.burst?.(k, p, o),
    ground: (x, z) => Math.max(G.terrain?.height(x, z) ?? 0, G.waterAt?.(x, z) > -1e2 ? -1.0 : -1e3) };
  // ---- points of a route. {hang: lantern id} is passed by being drawn to it, {bounce}, {air}, {wind: updraft} as in chapter one
  const pt = K.pt = (x, z, y = null, r = 3, o) => ({ x, z, y: y ?? K.ground(x, z), r, ...o });
  K.path = (l, r = 4) => l.map(p => pt(p[0], p[1], null, r));
  K.plat = (id, k = 0.7, o) => { const p = L2.platform(id); return pt(p.x, p.z, p.y, Math.max(1.6, p.r * k), { air: true, ...o }); };
  K.lamp = id => { const t = L2.TETHERS.find(q => q.id === id); return pt(t.x, t.z, t.y - L2.TETHER.hang - 0.6, 3.4, { air: true, hang: id }); };
  K.cap = id => { const b = L2.BOUNCERS2.find(q => q.id === id); return pt(b.x, b.z, b.y ?? null, b.r, { bounce: true }); };
  K.up = (id, to) => { const u = L2.UPDRAFTS2.find(q => q.id === id), q = K.plat(to, 0.7); return { ...q, wind: u }; };
  // ---- small words for the beats
  K.say = (id, o) => D.say(id, { prio: 2, ...o });
  K.talk = function* (ids, gap = 0) { let h = null; for (const id of ids) { h = K.say(id); if (gap) { yield h; yield gap; } } if (h && !gap) yield h; };
  K.wait = function* (h, max = 90) { let t = 0; while (h && !h.done && t < max) { yield; t += G.dt; } return h?.value; }; // a handle of a mechanic, never for ever
  const heard = new Set(); ev.on('line', e => heard.add(e?.id ?? e)); K.rest = ids => { for (const id of ids) if (!heard.has(id)) K.say(id); }; // what had to give way to a scene is said afterwards
  K.near = (a, r) => flat(a, P.pos) < r;
  K.stand = (x, y, z, yaw) => { P.teleport(x, y == null ? undefined : y + 0.03, z, yaw); };

  // ---- a land that cannot be had yet is not there yet: nothing goes on until it is awake. Tried again every few seconds with a fresh stage, after a while with a word about it, and at once when he touches the glass
  const nap = s => new Promise(r => setTimeout(r, s * 1000)), SLOW = 'The way is still opening. Check your connection, then touch to try again.';
  K.reach = function* (name, o = {}, colour = 'black') {
    const t0 = performance.now(), late = () => (performance.now() - t0) / 1000; let fails = 0, told = 0; S.waiting = true; ui.wait(true, colour); if (!G.stages) { ui.wait(false); S.waiting = false; return; }
    for (;;) {
      const h = { done: false, ok: false }; G.stages.go(name, o).then(() => { h.ok = true; h.done = true; }, e => { h.done = true; fails++; console.warn('[story] the way to', name, 'is not open yet', e); });
      while (!h.done) { yield nap(0.12); if (told < 1 && late() > (fails ? 15 : 45)) { told = 1; ui.waitNote?.(SLOW); } }
      if (h.ok && G.stages.now === name) break;
      if (late() > 15 && told < 1) { told = 1; ui.waitNote?.(SLOW); }
      let hit = false; const f = () => { hit = true; }; addEventListener('pointerdown', f, { once: true, capture: true }); for (let t = 0; t < 2.5 && !hit; t += 0.1) yield nap(0.1); removeEventListener('pointerdown', f, true); if (hit) { told = 0; ui.waitNote?.(null); }
    }
    ui.waitNote?.(null); ui.wait(false); S.waiting = false; if (S.farGot && G.motes2) { try { G.motes2.restore(S.farGot); } catch (e) { console.warn('[story] motes', e); } S.farGot = null; }
  };
  // ---- behind a white or black picture into another land. The clock of the story stands while the machine works
  K.cross = function* (name, { at, yaw, colour = 'white', out = 1, into = 1.4, then } = {}) {
    P.lockInput = true; if (out > 0) yield ui.fade(1, out, colour); else ui.fade(1, 0, colour); X.setRoute([]); ui.glint(false); S.waiting = true; ui.wait(true, colour);
    yield* K.reach(name, { at, yaw }, colour); G.cam?.cut?.(); P.lockInput = false; then?.(); if (into > 0) ui.fade(0, into);
  };
  K.prepare = n => { try { G.stages?.prepare(n)?.catch?.(e => console.warn('[story] prepare', n, e)); } catch (e) { console.warn('[story] prepare', e); } };

  // ---- the world as a beat of chapters two and three expects it
  const HOME = b => STAGE[b] === 'home';
  function cast(b) { // the people and the light, for every start and after every return home
    const f = F(); S.flags.nimMet = true; S.isle = -1; S.led = false; S.light = null; S.cp = 14; D.metOrun = true; D.metOoma = ['elder', 'flight', ...'ash hearts sun homeward dawn end day'.split(' ')].includes(b); D.metSun = ['homeward', 'dawn', 'end', 'day'].includes(b); setRift(1, 0);
    if (HOME(b)) { if (G.zone) G.zone.force = b === 'offer' ? null : 'dawn'; try { orun()?.setState?.(b === 'offer' ? 'stand' : b === 'dawn' ? 'whirl' : 'farewell'); col()?.setStage?.(b === 'offer' ? 'kneel' : 'hidden', true); } catch (e) { console.warn('[story] cast', e); } X.M.vfx?.orunTrails?.(b === 'dawn'); X.M.vfx?.riftSpill?.(b === 'offer' ? 1 : 0.25); }
    else if (G.zone) G.zone.force = null;
    P.hidden = false; nimState('follow'); if (G.cam) Object.assign(G.cam.follow, FOLLOW); ui.stones(null); f.dawn = b === 'end' || b === 'day' ? 1 : 0;
  }
  K.cast = cast;
  // chapter from a save, or from an address: what has been done before this beat is done silently
  function restore(b, o) {
    const s = o.far || {}, f = S.far = { ...fresh(), ...JSON.parse(JSON.stringify(s)) }, i = L2.BEATS2.indexOf(b), after = n => i > L2.BEATS2.indexOf(n) || b === 'end' || b === 'day'; if (!o.far) f.seen = {};
    if (after('offer')) f.ash = [true, true, true]; if (after('shell')) { f.shells = [true, true, true]; f.wake = 1; } f.hands = f.hold = f.lift = 0; if (after('ash')) f.statue = true; if (after('hearts')) f.hearts = [true, true, true]; f.gold = after('sun') ? 1 : 0; f.ember = after('sun') ? 1 : 0; if (after('sun')) { f.tears = [3, 3, 3]; f.words = [true, true, true]; f.sun = 5; } else if (b !== 'sun' || !o.far) { f.tears = [0, 0, 0]; f.words = [false, false, false]; f.sun = 0; } else { f.tears = (f.tears || [0, 0, 0]).map(k => k === 3 ? 3 : 0); f.words = (f.words || [false, false, false]).map(Boolean); f.sun = f.sun | 0; if (f.sun > 4) f.gold = f.ember = 1; } if (!Array.isArray(f.woken)) f.woken = []; f.dawn = 0;
  }
  function settle(b) { // once the land is awake: tell the mechanics
    for (const k of ['life', 'statues', 'hearts', 'echo', 'tether', 'tears']) try { G[k]?.reset?.(); } catch (e) { console.warn('[story] reset', k, e); }
    const f = F(), at = STAGE[b]; const tryDo = g => { try { g(); } catch (e) { console.warn('[story] settle', e); } };
    if (at === 'home') f.ash.forEach((on, i) => { if (on) ev.emit('far-ash', i); });
    if (at === 'shore') f.shells.forEach((on, i) => on && tryDo(() => m('echo').finish?.(i, true)));
    if (at === 'ash') { if (f.statue) tryDo(() => G.statues?.wake?.('s0')); for (const id of f.woken) tryDo(() => G.fauna?.statues?.wake?.(id, { instant: true })); f.hearts.forEach((on, i) => on && tryDo(() => m('hearts').wake?.(i, true))); if (f.hearts.every(Boolean)) openHusk(true); if (b === 'homeward') tryDo(() => { G.life?.fill?.(1); }); }
  }
  const openHusk = K.openHusk = now => { const h = K.items('ash').husk; try { if (h?.openTo) h.openTo(1, now ? 0.01 : 4.5); const d = G.stages?.get('ash')?.solid('huskDoor'); if (d && (now || !h?.openTo)) d.enabled = false; } catch (e) { console.warn('[story] husk', e); } if (!now) ev.emit('husk-open'); };
  K.enter = function* (b, o = {}) {
    restore(b, o); if (o.far?.motes) S.farGot = o.far.motes; const want = b === 'flight' ? 'shore' : STAGE[b], c = L2.checkpoint(o.cp2) || L2.startOf(b); let cp = c && c.beat === b ? c : L2.startOf(b); P.lockInput = true;
    if (b === 'flight' && G.stages?.now === 'flight') cp = null; const place = !cp || HOME(b) ? null : cp.id;
    if (G.stages && G.stages.now !== want && !(b === 'flight' && G.stages.now === 'flight')) yield* K.reach(want, { at: place });
    else if (place) K.stand(cp.x, cp.y, cp.z, cp.yaw);
    if (HOME(b)) X.setWorld('offer', { flags: S.flags }); cast(b); settle(b); S.cp2 = cp?.id || ''; if (HOME(b)) { const q = b === 'offer' ? L2.OFFER.start : L2.DAWN.start; K.stand(q.x, q.y, q.z, q.yaw); } P.lockInput = false; ui.controls(b !== 'end'); if (!['dawn', 'end', 'day'].includes(b)) ui.fade(0, 1.2);
  };
  // ---- the picture behind the title for the addresses #platform, #far-shore, #quiet-sun
  K.behindTitle = b => { restore(b, {}); if (HOME(b)) X.setWorld('offer', {}); cast(b); if (HOME(b)) K.stand(-2.3, Y, -538, Math.PI); else { const c = L2.startOf(b); K.stand(c.x, c.y, c.z, c.yaw); } P.hidden = !HOME(b); nimState(HOME(b) ? 'follow' : 'hidden'); X.music(HOME(b) ? 'offer' : b === 'ash' ? 'ash' : 'shore'); shotOn(K.shots['title_' + (HOME(b) ? 'offer' : b)]); };

  // ---- checkpoints: any one of this beat he stands on
  K.checkpoints = () => { const p = P.pos; for (const c of C2) if (c.beat === S.beat && c.id !== S.cp2 && !c.held && !c.ride && flat(c, p) < 7 && Math.abs((c.y ?? K.ground(c.x, c.z)) - p.y) < 2.5) { S.cp2 = c.id; ev.emit('checkpoint', c.id); save(); break; } };
  K.mayReturn = () => P.mode !== 'drive' && !S.waiting;
  K.putBack = () => { if (HOME(S.beat)) { K.stand(0, Y, S.beat === 'offer' ? -536 : -537, Math.PI); return; } const c = L2.checkpoint(S.cp2) || L2.startOf(S.beat); if (S.beat === 'elder' && F().hold >= 1) { const h = L2.OOMA.hold; K.stand(h.x, h.y, h.z, Math.PI); return; } K.stand(c.x, c.y, c.z, c.yaw); X.stepRoute(true); };
  K.snapshot = () => { const f = F(); return { ash: f.ash, shells: f.shells, hearts: f.hearts, statue: f.statue, woken: f.woken, sun: f.sun, tears: f.tears.map(k => k === 3 ? 3 : 0), words: f.words, seen: f.seen, motes: G.motes2?.taken?.() || S.farGot || [] }; };
  K.stop = () => { U.stop(); for (const k of ['ride', 'echo', 'waves', 'hearts', 'embers', 'tears']) try { m(k)?.stop?.(); } catch { /* it was not running */ } G.cam?.ride?.(null, { blend: 0 }); if (G.zone) G.zone.force = null; };

  // ---- every step
  ev.on('tether', e => { if ((e?.what ?? 'grab') === 'grab') { S.hung = e.id; } }); ev.on('respawn', () => { S.hung = null; if (X.isFar(S.beat) && S.route.length) X.stepRoute(true); });
  let zoneT = 0;
  K.update = dt => { U.update(dt); if (!X.isFar(S.beat)) return; { const n = S.motes ||= [0, 0], q = G.stats; if (S.beat !== 'end' && (q.motes || 0) > n[0]) n[0] = q.motes; } if ((zoneT -= dt) < 0) { zoneT = 0.25; const t = G.tether?.target ?? U.tether.target; const mode = G.tether ? undefined : t ? 'tether' : null; if (mode !== undefined && !G.mech) ui.attuneMode(mode); } };
  // contextual reminders, only while a gesture is still unlearned
  K.watch = () => {
    const q = S.route[S.routeI]; if (!q || ui.prompt) return; if (q.hang && !ui.did.has('tether') && flat(q, P.pos) < 13) ui.hint('tether');
    else if (q.wind && P.grounded && !ui.did.has('wind') && flat(q.wind, P.pos) < 14) ui.hint('wind');
    else if (q.air && P.grounded && !q.hang && !q.wind) { const g = flat(q, P.pos) - (q.r + 1); if (g > 5 && !ui.did.has('glide')) ui.hint('glide'); }
  };
  // help for somebody who has tried for a long time: a breath of dark, and he stands one step further on
  K.carry = q => { if (!q || P.lockInput) return; P.lockInput = true; const fd = ui.fade(1, 0.4), PI = Math.PI; X.spawn((function* () { yield fd;
    if (q.hang) { const T = L2.TETHERS.find(k => k.id === q.hang), n = L2.PLATFORMS.filter(p => !p.off && p.stage === T.stage).reduce((b, p) => { const d = Math.hypot(p.x - T.next[0], p.z - T.next[1]); return d < b.d ? { d, p } : b; }, { d: 1e9 }).p; K.stand(n.x, n.y, n.z, PI); } else { const n = S.route[S.route.indexOf(q) + 1]; K.stand(q.x, q.y, q.z, n ? Math.atan2(n.x - q.x, n.z - q.z) : PI); }
    burst('respawn'); ev.emit('carried'); X.stepRoute(true); yield 0.1; P.lockInput = false; ui.fade(0, 0.6); })()); };
  // whoever keeps falling at the same place is counted there, by the farthest point he was ever sent to: the falls and the seconds stay when the way steps back and forth between two points.
  // Three falls: the lantern catches him by itself. Five falls, or a minute with two: he is set down on the other side. Two minutes without any headway: the same
  let falls = 0; ev.on('respawn', () => { falls++; });
  K.rescue = ({ secs = 60, long = 110, max = 5, last = false } = {}) => {
    const r = { far: -1, falls: 0, t: 0, carries: 0, R: null, f0: falls }, plain = q => !(q.hang || q.bounce || q.wind);
    r.tick = () => {
      const R = S.route; if (R !== r.R) { r.R = R; r.far = -1; r.falls = r.t = r.carries = 0; } if (!R.length) return; if (S.routeI > r.far) { r.far = S.routeI; r.falls = 0; r.t = 0; } if (falls !== r.f0) { r.falls += falls - r.f0; r.f0 = falls; } if (S.inScene || S.waiting || P.mode === 'drive') return; r.t += G.dt;
      const T = G.tether, q = R[S.routeI], n = R[S.routeI + 1]; if ((r.falls >= 3 || r.t > 40) && T?.target && !T.flying && !P.grounded && P.vel.y < 4 && [q?.hang, n?.hang, R[r.far]?.hang].includes(T.target.id)) for (const g of P.onAttune || []) if (g()) break;
      if (!P.grounded || P.lockInput || P.recovering || !(r.falls >= max || r.falls >= 2 && r.t > secs || r.t > long)) return;
      let i = r.far; while (i < R.length - 1 && !plain(R[i])) i++; if (last && ++r.carries > 3) i = R.length - 1; r.t = secs - 25; r.falls = Math.max(0, max - 2); S.routeI = i; ev.emit('rescue', { i, far: r.far }); K.carry(R[i]);
    }; return r; };
  const burst = k => { try { K.burst(k, P.pos); } catch { /* no sparks */ } };
  K.v = v; return K;
}
