// Plays the whole game headlessly, from title to end card, with real pointer events on the touch layer, and proves it completes.
// node tools/playthrough.mjs [OUTDIR] [--start=fen] [--q=low] [--every=0] [--skip] [--order=2,0,1] [--max=2700] [--until=sage] [--w=844 --h=390] [--verbose] [--mock] [--trace=T (verbose, 0.2 s steps after T)]
//   --cine=N    save a shot every N sim seconds while a scene plays (file name carries beat, scene time and the running line)   --dsf=2  sharper shots   --touch  phone context
//   --human      a first timer: looks around, hesitates, runs slower   --wrong=S  runs away from the goal for the first S seconds of every beat
//   --still=S    does nothing for the first S seconds of every beat   --ignore  never opens the hand for Nim
//   --eager     opens the hand at Nim before being asked
//   --at=a,b,c  save a shot at these sim seconds   --end=T  stop at sim second T
//   --every=N   also save a shot every N sim seconds   --skip  tap, then hold the Skip control in every scene   --until  stop when this beat begins
//   --idle  never touches anything in chapters two and three: proves that nobody can get stuck
//   --clumsy    a player who jumps too late at every gap and never reaches for a lantern (chapters two and three)   --straight  walks straight up to the Quiet Sun
//   --hash=platform (or far-shore, quiet-sun)  the address a player gets: one tap on the title starts there. With it the way goes on to the very end card.
//   --chapter=2  picks a chapter on the title   --save='{...}'  a saved game for the title   --stop=T  wall seconds after which it reports and gives up
//   Loading of a land is counted apart (real seconds behind a white or black picture), it is not play time.
// Exit code 0 only when the end card appears and no errors were logged. Modules that are missing are mocked in here, never in the game.
import { open } from './lib.mjs'; import fs from 'node:fs';
const o = {}, a = []; for (const s of process.argv.slice(2)) s.startsWith('--') ? (o[s.slice(2).split('=')[0]] = s.includes('=') ? s.slice(s.indexOf('=') + 1) : '1') : a.push(s);
const dir = a[0] || '/tmp/veilwake-play'; fs.mkdirSync(dir, { recursive: true });
const { p, close } = await open({ query: `manual&mute&q=${o.q || 'low'}${o.start ? '&start=' + o.start : ''}${o.query ? '&' + o.query : ''}`, w: +(o.w || 844), h: +(o.h || 390), dsf: +(o.dsf || 1), touch: !!o.touch, verbose: !!o.verbose, hash: o.hash || '', before: o.save ? `try { const s = ${o.save}; localStorage.setItem('veilwake.save' + (s.c > 1 ? s.c : ''), JSON.stringify({ v: 1, ...s })); } catch {}` : null });
await p.evaluate(({ idle, chapter, mock, skip, eager, human, wrong, still: stand, ignore, clumsy, straight }) => {
  const v = window.__vw, G = v.G, L = G.layout; const $ = s => document.querySelector(s);
  // ---- stand-ins for modules that have not landed
  const mocked = []; if (mock || !G.structures?.stones) {
    mocked.push('structures'); const add = c => G.phys.add(c), gy = (x, z) => G.terrain.height(x, z), cap = (x, z, y, r, col, h = 0.6) => { const m = new G.THREE.Mesh(new G.THREE.CylinderGeometry(r, r * 0.7, h, 20), G.mat.lit(new G.THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.12 }), {})); m.position.set(x, y - h / 2, z); G.scene.add(m); };
    for (const l of L.LOGS) add({ type: 'log', x: l.x, z: l.z, y: gy(l.x, l.z) + l.r * 0.6, len: l.len, r: l.r, yaw: l.yaw, surface: 'wood' });
    for (const s of L.SHELVES) { add({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: s.y - 0.7, y1: s.y, top: 'flat', thin: true, surface: 'shroom' }); cap(s.x, s.z, s.y, s.r, 0x2a8f8a); }
    for (const s of L.MESAS) { add({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: -30, y1: s.y, top: 'flat', surface: 'stone' }); cap(s.x, s.z, s.y, s.r, 0x445566, 14); }
    for (const s of L.BOUNCERS) { const y = (s.y ?? Math.max(gy(s.x, s.z), L.WATER_Y)) + 0.7; add({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: y - 1, y1: y, top: 'flat', bounce: s.power, surface: 'shroom' }); cap(s.x, s.z, y, s.r, 0xaa3377); }
    for (const s of L.ISLES) { add({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: s.y - 2.5, y1: s.y, top: 'flat', surface: 'stone' }); cap(s.x, s.z, s.y, s.r, 0x665577, 4); }
    const S = L.SANCTUM; add({ type: 'cyl', x: S.x, z: S.z, r: S.r, y0: S.y - 6, y1: S.y, top: 'flat', surface: 'stone' }); cap(S.x, S.z, S.y, S.r, 0x334466, 6);
    const lift = { x: L.LIFT.x, z: L.LIFT.z, r: L.LIFT.r, y0: -10, y1: L.LIFT.top, power: 9, auto: true, enabled: false }; G.phys.lifts.push(lift);
    G.structures = { stones: L.STONES.map((s, i) => ({ pos: new G.THREE.Vector3(s.x, s.y ?? gy(s.x, s.z), s.z), awake: false, wake(q) { if (this.awake) return; this.awake = true; if (!q) G.ev.emit('stone', { i, count: G.structures.stones.filter(k => k.awake).length }); } })), lift: { setActive(on) { lift.enabled = on; } }, gate: { setOpen(k) { this.open = k; } }, lanterns: [] };
    G.ev.on('pulse', q => { for (const s of G.structures.stones) if (!s.awake && s.pos.distanceTo(q) < 11) s.wake(); });
  }
  // ---- fingers: synthetic pointer events on the real touch layer
  const layer = $('.touch'), T = G.ui.touch, down = new Map(); const toClient = (x, y) => G.size.rotated ? [innerWidth - y, x] : [x, y];
  const fire = (type, id, x, y) => { const [cx, cy] = toClient(x, y); layer.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: cx, clientY: cy, bubbles: true, cancelable: true })); };
  const F = { put(id, x, y) { if (down.has(id)) { fire('pointermove', id, x, y); } else { down.set(id, 1); fire('pointerdown', id, x, y); } }, lift(id) { if (down.delete(id)) fire('pointerup', id, 0, 0); } };
  const btn = r => T.buttons.find(b => b.role === r), J = 3, A = 4, ST = 1, LK = 2;
  const B = window.__bot = { mocked, log: [], beats: [], respawns: 0, nudges: 0, jumps: 0, glides: 0, scenes: 0, ended: false, t: 0, air: 0, blocked: 0, jump: 0, attuneCd: 0, lk: null, lines: [], picks: [], tried: {}, dist: 0, stones: [], maxWait: 0, control: {}, load: {}, did: {} };
  const P = G.player, last = P.pos.clone(); let jumpHold = 0, second = false, tapT = 0, holdUp = false, gAim = null, beatT = 0, busyT = 0; const quiet = B.quiet = []; let qs = 0; const mark = w => { if (B.t - qs > 14) quiet.push([Math.round(qs), Math.round(B.t), G.story.beat, w]); qs = B.t; }; for (const n of ['line', 'scene', 'stone', 'wonder', 'nudge', 'hint', 'beat', 'fray', 'mote', 'bounce']) G.ev.on(n, () => mark(n)); G.ev.on('wonder', w => B.log.push(`wonder ${w} ${B.t.toFixed(0)}s`));
  G.ev.on('beat', b => { B.beats.push({ beat: b, t: +B.t.toFixed(1) }); beatT = 0; }); G.ev.on('respawn', () => { B.respawns++; B.log.push(`respawn at ${B.t.toFixed(0)}s near ${P.pos.toArray().map(n => n.toFixed(0))} beat ${G.story.beat} route ${G.story.routeI}`); }); G.ev.on('nudge', () => { B.nudges++; B.log.push(`nudge ${B.t.toFixed(0)}s pos ${P.pos.toArray().map(n => n.toFixed(1))} -> ${G.story.target.toArray().map(n => n.toFixed(1))}`); }); G.ev.on('line', id => B.lines.push(id)); G.ev.on('glide', on => on && B.glides++); G.ev.on('jump', () => B.jumps++); G.ev.on('bounce', () => { B.bounces = (B.bounces || 0) + 1; }); G.ev.on('scene', on => on && B.scenes++); G.ev.on('stone', e => B.stones.push([e.i, Math.round(B.t)]));
  const support = (x, z, y) => G.phys.groundAt(x, z, y).y;
  // ---- what chapters two and three ask of the thumbs
  const note = k => { B.did[k] = (B.did[k] || 0) + 1; }; G.ev.on('tether', e => note('tether ' + (e?.what || 'grab'))); G.ev.on('echo', e => (e.what === 'right' || e.what === 'wrong' || e.what === 'done') && note('echo ' + e.what)); G.ev.on('wave', e => ['hit', 'split', 'parry'].includes(e?.what) && note('wave ' + e.what)); G.ev.on('ember-ring', e => e?.what !== 'born' && note('ember ' + e.what)); G.ev.on('ring', () => note('ring')); G.ev.on('surge', () => note('surge')); G.ev.on('tear', e => note('tear ' + e.what)); G.ev.on('heart', e => !e?.silent && note('heart')); G.ev.on('statue', () => note('statue')); G.ev.on('rescue', e => note('rescue')); G.ev.on('ride', e => e?.what === 'sing' && note('sing')); G.ev.on('carried', () => { note('carried'); B.log.push(`carried ${B.t.toFixed(0)}s ${G.story.beat} route ${G.story.routeI}`); }); G.ev.on('error', () => note('error'));
  let press = 0, pcd = 0; const dtN = 1 / 30; const tap = () => { if (pcd > 0) return; const b = btn('attune'); F.lift(A); F.put(A, b.x, b.y); press = 0.12; pcd = 0.7; };
  function far(dt, S) {
    pcd -= dt; if (press > 0 && (press -= dt) <= 0) F.lift(A); if (!S.isFar?.(S.beat) || S.inScene) return false;
    // holding: the last light of the sun, letting go at dawn. His feet are bound, only the hand is asked
    const h = G.hold?.current; if (h && h.always) { for (const k of [ST, LK, J]) F.lift(k); const b = btn('attune'); F.put(A, b.x, b.y); press = 0; return true; }
    const R = G.ride; if (R?.kind && P.mode === 'drive') { // riding: the thumb looks for the next ring, now and then a surge
      F.lift(LK); if (press <= 0) F.lift(A); const r = R.rings.find(q => !q.gone), W = G.size.w, sx = W * 0.2, sy = G.size.h * 0.6; const c = q => Math.max(-1, Math.min(1, q)); const mx = r ? c((r.ox - R.x) / 3) : 0, my = r ? c((r.oy - R.y) / 3) : 0; if (!down.has(ST)) F.put(ST, sx, sy); F.put(ST, sx + mx * 58, sy - my * 58); const jb = btn('jump'); if (B.t % 9 < 0.2) F.put(J, jb.x, jb.y); else F.lift(J); if (R.kind === 'homeward' && (B.t % 8 < dt * 1.5 || G.ui.prompt === 'sing')) tap(); return true; }
    if (P.mode === 'drive') { for (const k of [ST, LK, J]) F.lift(k); return !G.tether?.flying; }
    return false;
  }
  // where he wants to be instead of the next point of the way, and what the hand does meanwhile
  function wish(S) {
    const p = P.pos, D = (x, z) => Math.hypot(x - p.x, z - p.z), R = S.route[S.routeI]; B.stand = false; const tg = clumsy ? null : G.tether?.target;
    if (R?.hang && tg && (tg.id === R.hang || !P.grounded && P.vel.y < 3)) tap(); if (R?.hang) { const l = G.tether?.lamps.find(q => q.id === R.hang); if (l && l.life < 0.5 && Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) < 34 && P.grounded) { tap(); if (D(l.x, l.z) < 15) B.stand = true; } }
    if (S.echoAt >= 0 && G.echo) { const s = G.echo.shells[S.echoAt]; if (s && s.state !== 'done' && s.state !== 'off' && P.grounded && Math.abs(p.y - s.y) < 3) { if (s.state !== 'listening') { if (D(s.def.stand.x, s.def.stand.z) < 2.5) { B.stand = true; return null; } return { x: s.def.stand.x, z: s.def.stand.z }; } const c = s.chimes[s.song[s.step]]; if (D(c.x, c.z) < 1.7) { tap(); B.stand = true; } return { x: c.x, z: c.z }; } }
    if (S.heartAt >= 0 && G.hearts) { const q = G.hearts.list[S.heartAt]; if (q && !q.awake && P.grounded && Math.abs(p.y - q.y) < 3 && D(q.x, q.z) < 6) { const b = btn('attune'); F.put(A, b.x, b.y); press = 0; B.stand = B.holding = true; return null; } } if (B.holding) { B.holding = false; F.lift(A); }
    // those who were left on the way: a few steps aside, an open hand, for the pair a longer one
    if (S.beat === 'ash' && S.far.statue && P.grounded && !S.inScene) { let b = null, bd = 17; for (const s of G.layout2.STATUES.slice(1, 8)) if (!S.far.woken.includes(s.id) && (B.tried[s.id] || 0) < 16 && p.z - s.z < 15 && s.z - p.z < 7) { const d = D(s.x, s.z); if (d < bd) { bd = d; b = s; } } if (b) { B.tried[b.id] = (B.tried[b.id] || 0) + dtN; if (bd < 3.4) { if (b.hug || b.id === 's2') { const q = btn('attune'); F.put(A, q.x, q.y); press = 0; B.holding = true; } else tap(); B.stand = true; } return { x: b.x, z: b.z }; } if (B.holding) { B.holding = false; F.lift(A); } }
    if (straight && S.beat === 'sun' && S.far.sun === 1) return { x: 0, z: -4757.5 };
    if (S.beat === 'ash' && !S.far.statue && D(9, -4455) < 5) { tap(); B.stand = true; } if (S.objective === 'Bring the bridge back to life' && D(11, -4558) < 5 && p.z < -4556 && !(G.stages.get('ash')?.solid?.('grow0')?.enabled)) { tap(); B.stand = B.t % 12 < 6; }
    const e = G.waves?.eta; if (e < 0.42 && e > 0) tap(); // the golden bubble
    if (S.beat === 'sun' && G.embers?.on) for (const q of G.embers.rings) { const d = Math.hypot(p.x, p.z + 4770); if (!q.passed && d - q.r > 0 && d - q.r < 2.3 && P.grounded) B.hop = true; }
    return null;
  }
  function tick(dt) {
    const S = G.story; if (S.waiting) { for (const k of [...down.keys()]) F.lift(k); return; } B.t += dt; { const c = B.control[S.beat] ||= [0, 0]; c[S.inScene || S.answering || P.lockInput ? 1 : 0] += dt; } last.y = P.pos.y; B.dist += last.distanceTo(P.pos); last.copy(P.pos);
    if (B.t % 1 < dt) { const c = $('.choices.on button:not(.quiet)') || $('.choices.on button'); if (c && B.t - (B.pickT || -9) > 2.5) { B.pickT = B.t; B.picks.push(c.dataset.id); c.click(); return; } const t = (chapter && $(`.title.on:not(.open) .chapters button:nth-child(${chapter})`)) || $('.title.on:not(.open) .go button'); if (t && B.t > 3) { t.click(); return; } }
    if ($('.end.on')) { B.ended = true; for (const k of [...down.keys()]) F.lift(k); return; }
    if (idle && S.isFar?.(S.beat)) { for (const k of [...down.keys()]) F.lift(k); return; }
    if (far(dt, S)) return;
    if (S.answering) { const b = btn('attune'); F.put(A, b.x, b.y); return; }
    if (S.inScene || T.mode !== 'play') { for (const k of [ST, LK, J, A]) F.lift(k); if (skip && T.mode === 'cine' && S.inScene) { tapT += dt; const e = $('.skip'); if (tapT > 1.7 && !e.classList.contains('on')) { F.put(8, 420, 150); F.lift(8); tapT = 1.5; } else if (e.classList.contains('on')) { const r = e.getBoundingClientRect(), q = G.toStage(r.left + r.width / 2, r.top + r.height / 2); F.put(9, q.x, q.y); } } else if (S.inScene) F.lift(9); return; } F.lift(9); tapT = 0;
    if (!S.hasTarget) { F.lift(ST); return; } beatT += dt; if (beatT < stand) { for (const k of [ST, LK, J, A]) F.lift(k); return; }
    if (human) { const q = B.t % 11; if (P.grounded && !P.inLift && q < 2.6) { F.lift(ST); F.lift(J); F.lift(A); if (q > 0.4) { const x = G.size.w * (0.62 + 0.12 * Math.sin((q - 0.4) * 2.8)); F.put(LK, x, G.size.h * 0.4); } return; } if (q < 2.7) { F.lift(LK); B.lk = null; } }
    // --- where to
    B.stand = false; const w = S.isFar?.(S.beat) ? wish(S) : null, tg = w ? { x: w.x, y: P.pos.y + 1.3, z: w.z } : S.target, ty = tg.y - 1.3, p = P.pos; let ax = tg.x, az = tg.z; const R = S.route[S.routeI], dh = Math.hypot(tg.x - p.x, tg.z - p.z), auto = P.inLift?.auto;
    // a rising wind between here and a higher place
    if (ty > p.y + 1 && !auto) { let best = null, bs = 1e9; for (const l of G.phys.lifts) { if (!l.enabled || l.auto || l.y1 < ty - 1) continue; const s = Math.hypot(l.x - p.x, l.z - p.z) + Math.hypot(l.x - tg.x, l.z - tg.z); if (s < bs) { bs = s; best = l; } } if (best && bs < dh + 14 && p.y > best.y0) gAim = best; }
    if (gAim && (p.y > ty + 3 || (p.y > gAim.y1 - 1.5) || (P.grounded && dh < 3))) gAim = null; if (P.grounded && gAim && ty < p.y + 1) gAim = null;
    if (R?.wind && P.grounded && ty > p.y + 3) gAim = G.phys.lifts.find(l => l.enabled && Math.hypot(l.x - R.wind.x, l.z - R.wind.z) < 2) || gAim; if (gAim) { ax = gAim.x; az = gAim.z; }
    let dx = ax - p.x, dz = az - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; if (beatT < stand + wrong) { ux = -ux; uz = -uz; } const still = B.stand || !gAim && (d < 0.7 || S.beat === 'sage' && d < Math.min(3, (R?.r || 3) * 0.6)) && !R?.bounce;
    // --- sidestep when wedged
    if (P.speed < 1.2 && !still && !auto && !P.lockInput) B.blocked += dt; else B.blocked = Math.max(0, B.blocked - dt * 2);
    if (B.blocked > 1.6) { const s = Math.sin(B.t * 1.3) > 0 ? 1 : -1, nx = ux * 0.35 - uz * s, nz = uz * 0.35 + ux * s; ux = nx; uz = nz; }
    // --- stick (camera relative) and a thumb that turns the camera toward where we go
    const y = G.cam.yaw, fx = Math.sin(y), fz = Math.cos(y), mx = -fz * ux + fx * uz, my = fx * ux + fz * uz, m = still ? 0 : gAim && d < 1.5 ? 0.3 : human && P.grounded ? 0.86 : 1;
    const W = G.size.w, sx = W * 0.2, sy = G.size.h * 0.6; if (!down.has(ST)) F.put(ST, sx, sy); F.put(ST, sx + mx * 58 * m, sy - my * 58 * m);
    const want = Math.atan2(ux, uz); let e = ((want - y + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; if (Math.abs(e) > 0.25 && B.blocked < 0.5) { if (!B.lk) { B.lk = { x: W * 0.62, y: G.size.h * 0.35 }; F.put(LK, B.lk.x, B.lk.y); } B.lk.x -= Math.max(-14, Math.min(14, e * 16)); if (B.lk.x < W * 0.49 || B.lk.x > W - 14) { F.lift(LK); B.lk = null; } else F.put(LK, B.lk.x, B.lk.y); } else if (B.lk) { F.lift(LK); B.lk = null; }
    // --- jump: at gaps, at walls, toward higher ground; again near the top; then hold to glide when the landing is still far
    const jb = btn('jump'); jumpHold -= dt;
    if (P.grounded) { B.air = 0; second = false; const ah = clumsy && S.isFar?.(S.beat) ? 0.05 : 1.3, g = support(p.x + ux * ah, p.z + uz * ah, p.y + 1), gap = g < p.y - 1.6 && (ty > p.y - 3 || dh > 9), high = ty > p.y + 1.1 && dh < 7.5 && R?.air, wall = B.blocked > 0.35; B.jump -= dt;
      if (B.hop) { B.hop = false; F.lift(J); F.put(J, jb.x, jb.y); jumpHold = 0.3; B.jump = 0.5; }
      else if (R?.pipe != null && G.story.isFar(S.beat) && !gAim) { const c = G.phys?.support?.(R.x, R.z, 60); if (dh > 3.6 && gap && B.jump <= 0 && c && c.y < p.y + 2.2) { F.lift(J); F.put(J, jb.x, jb.y); jumpHold = 0.34; B.jump = 0.5; } else { if (jumpHold <= 0) F.lift(J); if (gap && (!c || c.y >= p.y + 2.2)) F.put(ST, sx, sy); } }
      else if (!still && B.jump <= 0 && !R?.bounce && (gap || high || (wall && P.airTime === 0)) || (R?.bounce && (wall || dh < R.r + 0.6) && B.jump <= 0) || (gAim && B.jump <= 0 && (gap || d < 3))) { F.lift(J); F.put(J, jb.x, jb.y); jumpHold = 0.34; B.jump = 0.5; } else if (jumpHold <= 0) F.lift(J);
    } else if (!auto) { B.air += dt; const below = p.y - support(p.x, p.z, p.y), over = dh < Math.max(1.6, (R?.r || 3) * 0.55) && p.y >= ty - 0.5, need = gAim ? true : !over && (dh > 3 || below > 6);
      if (jumpHold <= 0 && !second && P.vel.y < 1.2 && need && P.jumps < 2 && !P.gliding && (gAim || ty > p.y - 1.5 || dh > 10) && !(R?.bounce)) { F.lift(J); F.put(J, jb.x, jb.y); second = true; jumpHold = 0.3; }
      else if (jumpHold <= 0) { if (need && (P.vel.y < 0.5 || P.gliding) && (below > 2 || dh > 5)) { if (!down.has(J)) { F.put(J, jb.x, jb.y); } } else F.lift(J); }
    } else F.lift(J);
    // --- open the hand: Nim, stones, frays
    B.attuneCd -= dt; if (S.isFar?.(S.beat)) { if (B.attuneCd <= 0 && press <= 0 && !B.holding) for (const c of S.calls || []) if (Math.hypot(c.x - p.x, c.z - p.z) < 9 && !B.pulsed) { tap(); B.attuneCd = 1.6; } return; } F.lift(A); const st = G.structures.stones, nm = G.creatures?.nim; let call = false; if (S.beat === 'nim' && !ignore && (eager || S.objective === 'Open your hand')) call = Math.hypot((nm?.pos || L.NIM_SPOT).x - p.x, (nm?.pos || L.NIM_SPOT).z - p.z) < 7; for (const s of st) if (!s.awake && Math.hypot(s.pos.x - p.x, s.pos.y - p.y, s.pos.z - p.z) < 9) call = true; for (const f of G.vfx?.frays || []) if (f.alive && f.pos.distanceTo(p) < 13) call = true; for (const c of S.calls || []) if (Math.hypot(c.x - p.x, c.z - p.z) < 9) call = true;
    if (call && B.attuneCd <= 0 && !(P.attuneCooldown > 0)) { const b = btn('attune'); F.put(A, b.x, b.y); B.attuneCd = 1.6; }
  }
  B.run = async (secs, stop) => { const dt = 1 / 30, n0 = B.beats.length, sc = G.story.inScene; const t0 = performance.now(); for (let k = 0; k < secs / dt; k++) { const L0 = performance.now(); tick(dt); v.step(dt, 1); if (G.story.waiting) { const n = `${G.story.beat || 'start'}`; await new Promise(r => setTimeout(r, 25)); B.load[n] = +((B.load[n] || 0) + (performance.now() - L0) / 1000).toFixed(2); } else await 0; if (B.ended || B.beats.length !== n0 || G.story.inScene !== sc || performance.now() - t0 > 20000) break; } return { load: Math.max(0, ...Object.values(B.load)), wait: G.story.waiting, t: B.t, beat: G.story.beat, ended: B.ended, scene: G.story.inScene, line: G.dialog.speaking, pos: P.pos.toArray().map(q => +q.toFixed(1)), tgt: G.story.hasTarget ? G.story.target.toArray().map(q => +q.toFixed(1)) : null, ri: G.story.routeI, gr: P.grounded, on: P.ground?.type || null, bl: +B.blocked.toFixed(2), v: +P.speed.toFixed(1), vy: +P.vel.y.toFixed(1), jumps: P.jumps, gl: P.gliding, fresh: B.beats.length !== n0 }; };
}, { idle: !!o.idle, chapter: +(o.chapter || 0), mock: !!o.mock, skip: !!o.skip, eager: !!o.eager, human: !!o.human, wrong: +(o.wrong || 0), still: +(o.still || 0), ignore: !!o.ignore, clumsy: !!o.clumsy, straight: !!o.straight });
const shot = async (n, wait = 350) => { await p.waitForTimeout(wait); const s = await p.evaluate(() => { __vw.render(); return __vw.stats(); }); await p.screenshot({ path: `${dir}/${n}.png` }); return `${s.calls} calls ${(s.tris / 1000).toFixed(0)}k`; };
const max = +(o.max || 2700), every = +(o.every || 0); let next = every, last = '', n = 0, owed = null, r, lastT = -1, cineT = 0, sceneT = -1; const wall = Date.now(), cine = +(o.cine || 0), at = (o.at || '').split(',').filter(Boolean).map(Number);
for (;;) {
  r = await p.evaluate(s => __bot.run(s), o.trace && r && r.t > +o.trace ? 0.2 : owed ? 2.6 : cine && r?.scene ? cine : at.length && at[0] - r?.t < 5 ? Math.max(0.05, at[0] - r.t) : every ? Math.max(0.2, Math.min(5, next - r?.t || 5)) : 5);
  if (o.verbose) console.log(JSON.stringify(r));
  if (r.beat !== last) { console.log(`${String(Math.floor(r.t / 60)).padStart(2)}:${String(Math.floor(r.t % 60)).padStart(2, '0')}  ${r.beat.padEnd(8)} ${r.pos}`); last = r.beat; owed = at.length ? null : r.beat; if (o.until === r.beat) break; continue; }
  if (cine) { if (r.scene && sceneT < 0) { sceneT = r.t; cineT = 0; } else if (!r.scene) sceneT = -1; if (r.scene && !owed && r.t >= cineT) { cineT = r.t + cine - 0.02; await shot(`c${r.t.toFixed(1).padStart(6, '0')}_${r.beat}_${(r.t - sceneT).toFixed(1)}_${r.line || ''}`, 380); } }
  if (at.length && r.t >= at[0] - 0.02) { at.shift(); await shot(`a${r.t.toFixed(1).padStart(6, '0')}_${r.beat}`, 380); }
  if (owed) { console.log('       shot', owed, await shot(`${String(n++).padStart(2, '0')}_${owed}`)); owed = null; }
  if (every && r.t >= next) { next = r.t + every; await shot(`t${r.t.toFixed(1).padStart(6, '0')}_${r.beat}`, 60); }
  if (r.ended || r.t > max || o.end && r.t >= +o.end || (r.load || 0) > +(o.loadmax || 90) || o.stop && (Date.now() - wall) / 1000 > +o.stop) break;
}
if (r.ended) { await p.evaluate(async () => { for (let i = 0; i < 90; i++) { __vw.step(1 / 30, 1); await 0; } }); await shot('99_end', 2200); }
const b = await p.evaluate(() => { const B = __bot, G = __vw.G; return { mocked: B.mocked, beats: B.beats, respawns: B.respawns, nudges: B.nudges, jumps: B.jumps, glides: B.glides, bounces: B.bounces || 0, scenes: B.scenes, stones: B.stones, picks: B.picks, lines: B.lines.length, uniqueLines: new Set(B.lines).size, unsaid: G.dialog.lines && G.story.beat === 'end' ? Object.keys(G.dialog.lines).filter(k => /^([potwuekdrbm]\d\d|[qa][4-9])$/.test(k) && !/^e0[8-9]/.test(k) && !B.lines.includes(k)) : [], motes: G.stats.motes, control: Object.fromEntries(Object.entries(B.control).map(([k, c]) => [k, `${c[0].toFixed(0)} played, ${c[1].toFixed(0)} watched`])), quiet: B.quiet, far: B.did, loadSeconds: B.load, share: (() => { let a = 0, b = 0; for (const [k, c] of Object.entries(B.control)) if (k !== 'title') { a += c[0]; b += c[1]; } return +(100 * a / (a + b || 1)).toFixed(1) + ' % played'; })(), storyTime: +G.story.time.toFixed(0), log: B.log.slice(0, 60), errors: __vw.errors.slice(0, 12) }; });
console.log(JSON.stringify(b, null, 1).replace(/\n\s+(?=[\d"\]}[{])/g, ' ')); console.log(r.ended ? `COMPLETED in ${Math.floor(r.t / 60)}:${String(Math.floor(r.t % 60)).padStart(2, '0')} sim time, ${Math.round((Date.now() - wall) / 1000)} s wall` : `NOT COMPLETED: beat ${r.beat} at ${r.t.toFixed(0)} s, pos ${r.pos}, target ${r.tgt}`);
await close(); process.exit(r.ended && !b.errors.length ? 0 : 1);
