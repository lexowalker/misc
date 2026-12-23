// CHAPTER THREE, THE QUIET SUN: ash, hearts, sun, homeward, dawn, and the end of the whole game. Words: docs/SCRIPT2.md, places: world/layout2.js, helpers: ch2kit.js.
// The same promise as before: he is free outside of the scenes, and no wait is without an end.
import { SUNSPOT } from './shots2.js';
export function makeCh3(X, K) {
  const { G, S, P, D, ui, ev, V3, spawn, until, objective, scene, rail, cover, setRoute, gaze, tremor, music, nim, nimState, orun, col, flat, save, shotOn } = X, { L2, F, m, pt, say, near, Y, sound, burst } = K, SH = () => K.shots, PI = Math.PI, v = new V3();
  const tryDo = g => { try { return g(); } catch (e) { console.warn('[story]', e); } }, fauna = () => G.fauna || {}, act = a => tryDo(() => nim()?.act?.(a)), once = k => { const f = F(); if (f.seen[k]) return false; f.seen[k] = true; return true; };
  const waves = where => { const w = m('waves'); if (!S.wavesOn) { S.wavesOn = where; tryDo(() => w.start({ where, first: 9 })); } }, calm = () => { if (S.wavesOn) { S.wavesOn = null; tryDo(() => m('waves').calm()); } };
  // the first waves explain themselves: where to stand, then what an open hand can do
  let told = 0; const waveHints = () => { if (S.inScene || P.mode === 'drive') return; if (ui.prompt === 'shelter' || ui.prompt === 'parry') { if ((told += G.dt) > 7) { ui.did.add(ui.prompt); ui.hint(null); } return; } told = 0; if (ui.prompt) return; /* a word of advice, not a sign that stays */ const e = G.waves?.eta ?? Infinity; if (e > 6 || e < 0.4) return; if (!ui.did.has('shelter')) ui.hint('shelter'); else if (!ui.did.has('parry')) ui.hint('parry'); };
  // before the Quiet Sun: on the spot, turned to her, the eyes up at her face
  const stand = () => { const A = L2.SUN; if (!near(A.answer, 0.7)) K.stand(A.answer.x, 0, A.answer.z, PI); P.facing = Math.atan2(A.x - P.pos.x, A.z - P.pos.z); P.lookAt?.(SH().sunFace()); }; let cutShort = false; ev.on('sceneskip', () => { cutShort = true; }); ev.on('scene', on => { if (on) cutShort = false; }); const skipped = () => cutShort;
  // the seven who were left on the way. Nobody has to, and each of them adds a voice
  const SEVEN = L2.STATUES.slice(1, 8), EMBER = 'Toward the ember light. Wake those who were left';
  return {
    // ------------------------------------------------------------ no colour at all
    *ash(o) {
      const f = F(), s0 = L2.STATUES[0], is = () => fauna().isura; D.metOoma = true; S.cp2 ||= 'ash'; S.wavesOn = null; music('ash'); ui.controls(true); ui.stones(null); nimState('follow');
      if (!o.cont || S.cp2 === 'ash' && !f.seen.d01) yield* scene(function* () {
        ui.fade(0, 2.2); tryDo(() => is()?.land?.()); P.lookAt?.(null); yield* rail(SH().landing, ['k06'], { lead: 1.4, tail: 0.6 }); ev.emit('chapter', 3); ui.chapterCard('The Quiet Sun', 'Chapter Three', 5); yield* rail(SH().grey, []);
      }, () => { ui.fade(0, 0.6); if (G.cam) { G.cam.yaw = PI; G.cam.pitch = -0.05; } act('fear'); }, { quiet: true, wait: 0.1 });
      save(); act('fear'); const stat = pt(s0.x - 2.6, s0.z + 2.4, null, 2.8);
      if (!f.statue) {
        setRoute([...K.path([[0, -4414], [-5, -4430], [1, -4444]], 5), stat]); objective('Walk into the grey land'); gaze(2.4, 0.5); let t = 0, idle = 0, told = false; const lost = K.rescue({ long: 130 }), awake = () => f.statue || G.statues?.woken?.('s0');
        spawn(function* () { yield* until(() => P.pos.z < -4413 || S.beat !== 'ash', 16); say('d01'); f.seen.d01 = true; yield* until(() => P.pos.z < -4424 && !D.busy, 16); for (const id of ['d02', 'd03', 'd04']) say(id); }());
        const off = ev.on('pulse', () => { if (flat(s0, P.pos) < 7.5) { f.statue = true; tryDo(() => G.statues?.wake?.('s0')); } });
        try { while (!awake()) { yield; t += G.dt; const by = flat(s0, P.pos) < 7; if (P.pos.z < -4438 && !told) { told = true; objective('Open your hand to the statue'); gaze(2, 0.7, v.set(s0.x, 2, s0.z)); } if (by && !D.speaking) { idle += G.dt; if (idle > 0.8 && !ui.prompt) { ui.did.delete('give'); ui.hint('give'); } } else if (!by && ui.prompt === 'give') ui.hint(null); if (idle > 40 || P.pos.z < -4482 && t > 12) { f.statue = true; tryDo(() => G.statues?.wake?.('s0')); } if (!by) lost.tick(); } } finally { off(); }
        f.statue = true; ui.hint(null); objective(null); save(); yield 0.5; yield* until(() => !D.speaking, 4); D.stop?.();
        yield* scene(function* () { act('joy'); P.lookAt?.(v.set(s0.x, 2.2, s0.z)); yield* rail(SH().breath, ['d05'], { lead: 1.6, tail: 0.6 }); yield* rail(SH().glad, [], {}); }, () => { P.lookAt?.(null); act('fear'); nimState('follow'); }, { quiet: true, wait: 0.4 });
      }
      // ---- grief rolls out of the husk, and an old man says what he did
      const way = [...K.path([[-3, -4470], [-3, -4482]], 4), pt(0, -4486, 1.4, 3), ...K.path([[2, -4512], [2, -4530]], 5), K.plat('rimA', 0.7), { ...K.plat('rimB', 0.8) }, ...K.path([[8, -4604], [0, -4634], [0, -4654]], 5)];
      if (f.seen.d01) K.rest(['d02', 'd03', 'd04']); setRoute(way); if (o.cont) while (S.routeI < way.length - 1 && way[S.routeI].z > P.pos.z - 2) S.routeI++; objective(EMBER); const lost = K.rescue({ long: 120 }), up = id => f.woken.includes(id), marks = () => ui.stones(SEVEN.map(s => up(s.id)), 'statue'); marks(); gaze(2.6, 0.6); waves('land');
      const secret = spawn(function* () { yield* until(() => P.pos.z < -4494 || S.beat !== 'ash', 80); if (S.beat !== 'ash') return; yield* until(() => !D.busy && !S.inScene, 8); if (!f.seen.d08) { for (const id of ['d06', 'd07', 'd08']) say(id); f.seen.d08 = true; } }()); void secret;
      let chasm = false, asked = 0, hug = null, lit = {}; const ST = () => fauna().statues, voices = () => { for (const id of f.woken) tryDo(() => ST()?.sing?.(id, 0.75)); }; voices();
      const off = ev.on('statue', e => { const id = e?.id; if (!SEVEN.some(s => s.id === id) || up(id)) return; f.woken.push(id); marks(); voices(); lost.t = 0; asked = 0; if (ui.prompt === 'call') ui.hint(null); act('joy'); spawn(function* () { yield 2.6; if (S.beat === 'ash') act('fear'); }()); save(); if (f.woken.length === 7) spawn(function* () { yield 2; yield* until(() => !D.busy, 12); if (S.beat === 'ash') say('j02', { stale: 14 }); }()); });
      // two of them hold each other: they need his hand one after the other
      const pair = ['s2', 's3'].map(id => SEVEN.find(s => s.id === id)), embrace = () => { const by = flat(pair[0], P.pos) < 18, s = pair.find(q => !up(q.id)), E = ST(); if (!by || !s) { if (hug) { const h = hug.h; hug = null; h.cancel?.(); if (ui.prompt === 'hold') ui.hint(null); } if (E) E.auto = true; return; } if (E) E.auto = false; if (!hug || hug.id !== s.id) { const y = K.ground(s.x, s.z), h = tryDo(() => m('hold').start({ x: s.x, y, z: s.z, r: 4.6, secs: 2.2, kind: 'hold', idle: 30, color: [1, 0.78, 0.5] })); hug = h ? { id: s.id, h } : null; h?.then?.(ok => { if (ok) { tryDo(() => G.statues?.wake?.(s.id, 0.2)); f.woken.includes(s.id) || (lit[s.id] = 1); } }); } if (hug?.h.near && !ui.prompt && !G.input.attuneHeld) { ui.did.delete('hold'); ui.hint('hold'); } else if (ui.prompt === 'hold' && !hug?.h.near) ui.hint(null); };
      let late = 0; const last2 = () => P.pos.z < -4646 && (f.woken.length === 7 || up('s6') && up('s7') || P.pos.z < -4664 || (late += G.dt) > 16); // the last two stand at the end of the way: nobody is hurried past them
      try { while (!(last2() && P.grounded)) {
        yield; waveHints(); lost.tick(); embrace(); const by = P.pos.z < -4546 && P.pos.z > -4566; if (by && !chasm) { chasm = true; objective('Bring the bridge back to life'); } else if (chasm && P.pos.z < -4574 && S.objective !== EMBER) objective(EMBER);
        // the nearest one who still sleeps: the eye finds him once, the hand is asked when he is close
        if (S.inScene || P.mode === 'drive') continue; let s = null, d = 28; for (const q of SEVEN) if (!up(q.id) && !q.hug && q.id !== 's2') { const k = flat(q, P.pos); if (k < d) { d = k; s = q; } } if (s && !lit[s.id] && d < 26 && !D.speaking) { lit[s.id] = 1; gaze(1.8, 0.6, v.set(s.x, K.ground(s.x, s.z) + 1.8, s.z)); tryDo(() => nim()?.chirp?.('curious')); } if (s && d < 4.9) { asked += G.dt; if (asked > 0.5 && !ui.prompt) { ui.did.delete('call'); ui.hint('call'); } } else if (ui.prompt === 'call') { ui.hint(null); asked = 0; }
      } } finally { off(); if (hug) hug.h.cancel?.(); if (ST()) ST().auto = true; ui.hint(null); }
      yield* until(() => !D.busy, 12); objective(null); ui.stones(null);
    },
    // ------------------------------------------------------------ three hearts, in any order
    *hearts(o) {
      const f = F(), left = () => f.hearts.filter(k => !k).length, marks = () => ui.stones(f.hearts.slice(), 'heart'), H = () => m('hearts'); S.cp2 = L2.checkpoint(S.cp2)?.beat === 'hearts' ? S.cp2 : 'hearts'; music('hearts'); ui.controls(true); marks(); save(); if (!o.cont) say('r01'); act('fear'); waves('land');
      // round the husk on the short side, always on the ring where nothing stands
      const R = 63, HX = L2.HUSK.x, HZ = L2.HUSK.z, ring = to => { const a0 = Math.atan2(P.pos.x - HX, P.pos.z - HZ), a1 = Math.atan2(to.x - HX, to.z - HZ); let d = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)); const n = Math.floor(Math.abs(d) / 0.42), out = []; for (let i = 1; i <= n; i++) { const a = a0 + d * i / (n + 1); out.push(pt(HX + Math.sin(a) * R, HZ + Math.cos(a) * R, null, 7)); } return out; };
      const course = [
        () => [pt(-88, -4719, null, 4), K.up('u0', 'rib0'), K.up('u1', 'rib1'), K.up('u2', 'heart0')],
        () => [pt(79, -4722, null, 4), ...L2.PIPES.list.map((p, i) => ({ ...pt(p.x, p.z, p.hi, 2.4, { air: true, pipe: i }) })), K.plat('heart1', 0.6)],
        () => [pt(0, -4841, 0.5, 3.2), K.lamp('t8'), K.lamp('t9'), K.plat('reefA'), K.lamp('t10'), K.lamp('t11'), K.plat('reefB'), K.lamp('t12'), K.plat('heart2', 0.6)] ];
      const route = i => { const h = L2.HEARTS[i], c = course[i](), inside = P.pos.y > 7 && flat(h, P.pos) < 70 && flat(h.start, P.pos) < 75; const list = inside ? c : [...(flat(h.start, P.pos) > 26 ? ring(h.start) : []), ...c]; return [...(P.pos.z > -4664 && Math.abs(P.pos.x) > 6 ? [pt(Math.sign(P.pos.x) * 3, -4660, null, 4)] : []), ...list, pt(h.stand.x, h.stand.z, h.stand.y, 2.2)]; }; // the first leg: round the rock that stands beside the end of the way
      const pend = [], get = e => { const i = e?.id ?? e; if (!(i >= 0) || f.hearts[i]) return; f.hearts[i] = true; pend.push(i); }, off = ev.on('heart', get); let cur = -1, by = 0, tt = 0; const lost = K.rescue({ long: 85, last: true });
      const words = ['Wake the last heart', 'Two hearts are still cold', 'Wake the three hearts'], place = ['Rise through the great ribs', 'Climb the pipes as they rise', 'Wake the lanterns and cross the reef'];
      try {
        tryDo(() => H().start());
        while (left() || pend.length) {
          if (pend.length) {
            const i = pend.shift(), n = 3 - left() - pend.length; marks(); save(); ui.hint(null); objective(null); yield 0.6;
            yield* scene(function* () { act('joy'); yield* rail(() => SH().ring(i), n === 1 ? ['r02'] : n === 2 ? ['r03'] : [], { lead: 1.4, tail: 0.5 }); }, () => { act(n < 3 ? null : 'hide'); }, { quiet: true, wait: 0.2 }); cur = -1; continue;
          }
          if (cur < 0 || f.hearts[cur]) { let bd = 1e9; for (let i = 0; i < 3; i++) if (!f.hearts[i]) { const d = flat(L2.HEARTS[i].start, P.pos) + (i === 2 ? 30 : i); if (d < bd) { bd = d; cur = i; } } setRoute(route(cur)); objective(words[left() - 1]); gaze(2.4, 0.7); by = tt = 0; S.heartAt = cur; }
          else for (let i = 0; i < 3; i++) if (i !== cur && !f.hearts[i] && flat(L2.HEARTS[i].start, P.pos) < 16 && P.pos.y < 8) { cur = S.heartAt = i; setRoute(route(i)); by = tt = 0; break; } // he went another way: then that one
          const h = L2.HEARTS[cur], here = flat(h, P.pos) < 7.5 && Math.abs(P.pos.y - h.y) < 4; if (!here && flat(h.start, P.pos) < 18 && S.objective !== place[cur]) objective(place[cur]);
          if (here) { by += G.dt; if (S.objective !== 'Hold your hand to the heart') objective('Hold your hand to the heart'); if (by > 0.8 && !ui.prompt && !G.input.attuneHeld) { ui.did.delete('hold'); ui.hint('hold'); } if (by > 45) { tryDo(() => H().wake(cur)); get(cur); } } else { if (ui.prompt === 'hold') ui.hint(null); waveHints(); lost.tick(); }
          yield;
        }
      } finally { off(); S.heartAt = -1; ui.hint(null); tryDo(() => H().stop()); }
      // ---- the star opens
      calm(); setRoute([]); objective(null); yield* until(() => !D.busy, 6); tryDo(() => m('waves').stop());
      yield* scene(function* () { ui.stones(null); if (P.pos.y > 5 || P.pos.z < -4726) { yield ui.fade(1, 0.5); K.stand(0, null, -4684, PI); shotOn(SH().husk); ui.fade(0, 0.9); } tremor(0.4); K.openHusk(); sound('husk_open'); yield* rail(SH().husk, ['r04'], { lead: 2, tail: 0.8, during: t => { if (t > 1 && t < 4 && G.cam) G.cam.shake = Math.max(G.cam.shake, 0.3); } }); }, () => { K.openHusk(true); if (P.pos.y > 5 || P.pos.z < -4726) K.stand(0, null, -4684, PI); }, { quiet: true, wait: 0.4 });
    },
    // ------------------------------------------------------------ the Quiet Sun
    *sun(o) {
      const f = F(), A = L2.SUN, sun = () => fauna().sun, face = () => SH().sunFace(), mood = s => tryDo(() => sun()?.setState?.(s)), at = o.cont ? f.sun | 0 : 0, phase = n => { f.sun = n; save(); }; S.cp2 = 'sun'; ui.controls(true); ui.stones(null); act('hide'); if (!at) { f.words = [false, false, false]; f.tears = [0, 0, 0]; } save(); let t = 0;
      // taken up again later: what she has given and heard already stays given and heard
      if (at) { D.metSun = true; music(at > 4 ? 'sun_full' : 'sun'); tryDo(() => { G.statues?.guards?.(true); f.tears.forEach((k, i) => { if (k === 3 || at > 2) m('tears').give?.(i, true); }); if (at < 5) mood(at > 2 ? 'listen' : 'weep'); f.words.forEach((k, i) => { if (k) { ev.emit('sun-word', i); sun()?.word?.(i); } }); if (at > 2) f.tears = [3, 3, 3]; }); }
      if (!at) {
        if (P.pos.z > -4731) { setRoute([pt(0, -4690, null, 5), pt(0, -4712, null, 4), pt(0, -4726, 0, 4), pt(0, -4737, 0, 3)]); objective('Go inside'); say('r05'); while (P.pos.z > -4734) { yield; t += G.dt; if (t > 50 && P.grounded) { K.stand(0, 0, -4736, PI); break; } } }
        music('sun'); objective(null); mood('weep'); ev.emit('sun-phase', 1);
        yield* scene(function* () { P.playAnim?.('look', { hold: true, fade: 0.6 }); sound('sun_weep'); yield* rail(SH().sun1, ['b01'], { lead: 3, tail: 0.8 }); mood('look'); yield* rail(() => SH().sun2(0), ['b02'], { lead: 0.6, tail: 0.8 }); }, () => { P.stopAnim?.(0.4); if (G.cam) { G.cam.yaw = PI; G.cam.pitch = -0.2; } }, { quiet: true });
        phase(1);
      }
      // ---- 1: come closer. Rings of ember to jump, grief to stand out, and those who followed him in stand between. Whoever simply walks up to her has come close enough
      if (at < 2) {
        tryDo(() => G.statues?.guards?.(true)); act('hide'); waves('husk'); tryDo(() => m('embers').start({ first: 1.2 })); setRoute([[-8, -4745], [11, -4749], [0, -4757.5]].map(p => pt(p[0], p[1], 0, 2.8))); objective('Come closer to the sun'); gaze(2.4, 0.7, face()); let hops = 0;
        spawn(function* () { yield 5; if (S.beat === 'sun') { say('b03'); yield* until(() => !D.busy, 9); D.metSun = true; yield 1.5; if (S.beat === 'sun') say('b04'); } }());
        const d8 = ev.on('ember-ring', e => { if (e?.what === 'jump') hops++; if (e?.what === 'hit' && !S.inScene && !ui.prompt) { ui.did.delete('jump'); ui.hint('jump'); } }); t = 0;
        try { while (!(t > 16 && (near(A, 13.4) || hops >= 3)) && t < 35) { yield; t += G.dt; waveHints(); } } finally { d8(); }
        D.metSun = true; calm(); tryDo(() => m('embers').stop()); ui.hint(null); yield* until(() => !D.busy, 12); phase(2);
      }
      // ---- 2: what it weeps
      if (at < 3) {
        mood('weep'); ev.emit('sun-phase', 2); sound('sun_weep'); if (!f.tears.includes(3)) say('b05'); objective('Catch the falling tears'); let given = f.tears.filter(k => k === 3).length, idle = 0; const h = tryDo(() => m('tears').start()), T = () => m('tears'); t = 0;
        const d1 = ev.on('tear', e => { const w = { fall: 1, caught: 2, lost: 1, given: 3 }[e?.what]; if (w) f.tears[e.id] = w; if (e?.what === 'caught') { objective('Give the light to a statue'); sound('tear_catch'); } if (e?.what === 'given' && !e.silent) { given = f.tears.filter(k => k === 3).length; idle = 0; objective(given < 3 ? 'Catch the falling tears' : null); if (given === 2) say('b06'); save(); } });
        try {
          while (given < 3 && !h?.done && t < 200) { yield; t += G.dt; idle += G.dt; const c = T()?.carrying, w = c && typeof c === 'object' ? c : T()?.list?.find(q => q.state === 'carried'), n = w ? w.statue && w.statue.x != null ? w.statue : A.statues.find(s => s.tear === w.id) : T()?.list?.find(q => q.state === 'fall' || q.state === 'rest') || T()?.list?.find(q => q.state === 'wait'); if (n) { const k = (w ? 'g' : 'c') + (w || n).id; if (S.tearAt !== k) { S.tearAt = k; const l = Math.hypot(n.x, n.z - A.z) || 1, q = w ? pt(n.x * (l - 2.4) / l, A.z + (n.z - A.z) * (l - 2.4) / l, 0, 2.2) : pt(n.x, n.z, 0, 1.8); setRoute([q]); gaze(1.8, 0.6, v.set(n.x, w ? 2 : 9, n.z)); } } if (idle > 80) break; }
        } finally { d1(); S.tearAt = ''; }
        f.tears = [3, 3, 3]; tryDo(() => { for (const s of A.statues) if (s.tear != null) G.statues?.wake?.('sun:' + s.id); m('tears').stop(); }); objective(null); yield* until(() => !D.busy, 10); phase(3);
      }
      // ---- 3: it listens. Say what you came to say
      if (at < 4) {
        mood('listen'); ev.emit('sun-phase', 3); music('sun'); if (once('children')) yield* scene(function* () { yield* rail(() => SH().sun2(1), ['b07'], { lead: 1.4, tail: 1 }); }, () => { if (G.cam) { G.cam.yaw = Math.atan2(A.x - P.pos.x, A.z - P.pos.z); G.cam.pitch = -0.24; } }, { quiet: true, wait: 0.6 });
        const an = pt(A.answer.x, A.answer.z, 0, 2.6); setRoute([an]); objective('Go to it'); t = 0; while (!near(A.answer, 3.4)) { yield; t += G.dt; if (t > 40 && P.grounded) { K.stand(an.x, 0, an.z, PI); break; } }
        setRoute([]); objective('Answer the sun'); act('brave'); P.act?.(null); P.lockInput = true; stand(); shotOn(SH().answer(26)); const Q = [['q7', 'We\'re still here', 'a7'], ['q8', 'We missed you', 'a8'], ['q9', 'You can rest now', 'a9']]; let c = null, idle = 0;
        while (f.words.some(k => !k)) {
          const open = Q.filter((q, i) => !f.words[i]); if (!c && !D.busy) { c = ui.choice(open.map(q => ({ id: q[0], label: q[1] })), true); idle = 0; } idle += c && !D.busy ? G.dt : 0; const pick = c?.done ? c.value : idle > 40 ? open[0][0] : null;
          if (pick) { ui.clearChoice(); c = null; const i = Q.findIndex(q => q[0] === pick); D.say(Q[i][0], { prio: 3 }); const a = D.say(Q[i][2], { prio: 3 }); f.words[i] = true; ev.emit('sun-word', i); tryDo(() => sun()?.word?.(i)); save(); yield* until(() => a.done, 24); yield 0.6; } yield;
        }
        ui.clearChoice(); objective(null); phase(4);
      }
      // ---- 4: the last of its light
      if (at < 5) {
        stand(); yield* scene(function* () { stand(); yield* rail(() => SH().sun2(1), ['b08'], { lead: 0.4, tail: 0.7 }); yield* rail(SH().ember, ['b09'], { lead: 0.4, tail: 0.7 }); yield* rail(() => SH().answer(8), ['b10'], { lead: 0.3, tail: 0.3 }); }, () => { P.lookAt?.(face()); P.lockInput = true; if (G.cam) { G.cam.yaw = PI; G.cam.pitch = -0.3; } }, { quiet: true, wait: 0 });
        P.lockInput = true; stand(); objective('Hold out your hand'); ui.did.delete('hold'); ui.hint('hold'); shotOn(SH().answer(8)); const hold = tryDo(() => m('hold').start({ x: A.answer.x, y: 0, z: A.answer.z, r: 8, secs: 4, kind: 'hold', always: true, act: null, color: [1, 0.66, 0.28] })); let on = false; t = 0; ev.emit('sun-phase', 4); mood('gold'); const full = () => { if (!on) { on = true; X.M.audio?.music?.('sun_full', { fade: 2.5 }); P.act?.('reach'); } };
        while (hold && !hold.done && t < 45) { yield; t += G.dt; f.gold = Math.max(f.gold, hold.k * 0.5); if (G.input.attuneHeld || hold.k > 0.04) full(); } full();
        ui.hint(null); objective(null);
        yield* scene(function* () {
          let e = null; K.stand(A.answer.x, 0, A.answer.z - 2.8, PI); P.lookAt?.(face()); P.act?.('reach'); yield* rail(SH().bow, [], { during: s => { f.gold = Math.max(f.gold, 0.5 + 0.5 * Math.min(1, s / 5)); } }); f.gold = 1; mood('ember'); ev.emit('ember', 'take'); tryDo(() => sun()?.dissolve?.());
          yield* rail(() => ({ ...SH().sun2(1), dur: 5.2 }), []); e = tryDo(() => m('ember').gather(v.copy(sun()?.headPos || face()), 4)); P.act?.('carry'); yield* rail(SH().gather, [], { during: s => { f.ember = Math.min(1, s / 4); } }); yield* until(() => !e || e.done, 4);
        }, () => { f.gold = f.ember = 1; if (sun()?.state !== 'gone' && skipped()) mood('gone'); }, { quiet: true, wait: 0 });
        phase(5);
      } else mood('gone');
      f.gold = f.ember = 1; tryDo(() => m('ember').carry(true)); P.act?.('carry'); P.lookAt?.(null); act('brave'); if (G.cam) { G.cam.yaw = 0; G.cam.pitch = -0.08; }
      // ---- out. The land outside is still grey, and stays so until he stands in it
      P.lockInput = false; K.prepare('home'); setRoute([pt(0, -4742, 0, 4), pt(0, -4726, 0, 4), pt(0, -4710, null, 3.4)]); objective('Carry it outside'); t = 0; while (P.pos.z < -4714) { yield; t += G.dt; if (t > 60 && P.grounded) break; } objective(null); setRoute([]); if (P.pos.z < -4716) K.stand(0, null, -4711, 0);
      const x = P.pos.x, z = P.pos.z; tryDo(() => { G.life.bloom(x, z, 34, { secs: 3.6, delay: 1, kind: 'all' }); G.life.bloom(x, z, L2.HUSK.r * 3.6, { secs: 8, delay: 2.6, kind: 'all', quiet: true }); }); sound('life_bloom', { vol: 1 });
      yield* scene(function* () { P.facing = 0; P.lookAt?.(v.set(x, 3, z + 30)); let k = 0; yield* rail(SH().bloom, [], { during: s => { if (s > 1.0 && !k) { k = 1; tremor(0.12); sound('life_bloom', { vol: 1 }); } if (s > 6.5 && k < 3) { k = 3; tryDo(() => fauna().isura?.come?.()); } if (s > 3 && k < 2) { k = 2; sound('statue_wake', { vol: 0.8 }); tryDo(() => fauna().statues?.sing?.('all', 0.8)); } } }); }, null, { quiet: true, wait: 0 });
    },
    // ------------------------------------------------------------ over the land he brought back
    *homeward(o) {
      const f = F(); S.cp2 = 'homeward'; f.ember = f.gold = 1; music('homeward'); ui.controls(true); ui.stones(null); setRoute([]); objective(null); save(); K.prepare('home'); const st = () => fauna().statues; if (o.first) tryDo(() => G.life?.bloom?.(0, -4710, 162, { secs: 0.1, quiet: true })); tryDo(() => { m('ember').carry(true); st()?.sing?.('all', 0.5); fauna().isura?.setState?.('ride'); });
      const h = tryDo(() => m('ride').start('homeward')), H = L2.HOMEWARD, len = H.len, q = { x: 0, y: 0, z: 0 }; let t = 0, w = false, last = 0, still = 0, fresh = 0, songs = 0; ev.emit('isura', 'mount'); act('joy');
      // the land beyond the husk still sleeps. Colour follows under her wings, and a song runs far ahead of them: whoever stands below lifts a hand and sings back
      const wake = (r, secs) => { H.at(Math.min(len, (G.ride?.s ?? 0) + 24), q); G.life?.bloom?.(q.x, q.z, r, { secs, quiet: true }); };
      const off = ev.on('ride', e => { if (e?.what !== 'sing' || S.beat !== 'homeward') return; songs++; tryDo(() => { wake(96, 3.4); const l = (st()?.list || []).filter(s => s.shown && Math.hypot(s.x - P.pos.x, s.z - P.pos.z) < 85).sort((a, b) => a.d - b.d).slice(0, 5); st()?.sing?.('all', 1); spawn(function* () { yield 0.5; sound('isura_call_2', { vol: 0.8 }); for (const s of l) { yield 0.22; burst('bloom', v.set(s.x, s.y + 1.4, s.z), { color: [1, 0.75, 0.45] }); sound('statue_wake', { vol: 0.5, pos: v }); } yield 3; tryDo(() => fauna().sky?.pass?.()); yield 2.5; tryDo(() => st()?.sing?.('all', 0.5)); }()); }); });
      const ring = ev.on('ring', () => { if (S.beat === 'homeward') tryDo(() => wake(52, 2.2)); });
      spawn(function* () { yield 6; if (S.beat !== 'homeward') return; say('j01', { stale: 6 }); yield* until(() => songs > 0 || S.beat !== 'homeward', 3); if (!songs && S.beat === 'homeward') { ui.did.delete('sing'); ui.hint('sing'); yield* until(() => songs > 0 || S.beat !== 'homeward', 14); if (ui.prompt === 'sing') ui.hint(null); } }());
      try { while (!(h?.done) && t < 110) { yield; t += G.dt; const s = G.ride ? G.ride.s : K.U.ride.s; if ((fresh -= G.dt) < 0) { fresh = 1.1; tryDo(() => wake(40, 2.6)); } still = s > last + 0.005 ? 0 : still + G.dt; last = s; if (!w && s > len - 58) { w = true; ui.hint(null); ui.fade(1, 2.2, 'white'); } if (still > 8) break; } } finally { off(); ring(); }
      yield* K.cross('home', { colour: 'white', out: w ? 0 : 1, into: 0, then: () => { tryDo(() => m('ride').stop()); P.release?.(); X.setWorld('offer', { flags: S.flags }); K.cast('dawn'); f.ember = 1; const q = L2.DAWN.start; K.stand(q.x, q.y, q.z, q.yaw); } });
    },
    // ------------------------------------------------------------ the first morning
    *dawn(o) {
      const f = F(), E = L2.DAWN.edge, DW = G.structures?.dawn, sky = k => { f.dawn = k; if (G.sky) G.sky.dawn = k; }; S.cp2 = 'dawn'; f.ember = 1; ui.controls(true); music('offer'); sky(0); if (G.zone) G.zone.force = 'dawn';
      S.waiting = true; yield Promise.race([Promise.resolve(tryDo(() => G.sky?.prepareDawn?.())).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); S.waiting = false; save();
      tryDo(() => { m('ember').carry(true); DW?.show?.(true); G.fauna?.kin?.setState?.('watch'); }); P.act?.('carry'); try { orun()?.setState?.('whirl'); col()?.setStage?.('gate', true); } catch { /* another day */ }
      yield* scene(function* () { shotOn(SH().carryHome); ui.fade(0, 2.6); yield* rail(SH().carryHome, [], { lead: 0, tail: 0.6 }); }, () => { ui.fade(0, 0.8); if (G.cam) { G.cam.yaw = PI; G.cam.pitch = 0; } }, { quiet: true, wait: 0.1 });
      // the ring of stones has been dark for ninety years. He may carry the light past them, and each one answers. Whoever goes straight to the edge and stands there is not kept
      const C = X.L.SANCTUM, SQ = G.structures?.sanctum, mono = i => { const a = (i + 0.5) / 12 * PI * 2, q = SQ?.monoliths?.[i]; return v.set(q?.x ?? C.x + Math.sin(a) * 25.6, Y + 2.6, q?.z ?? C.z + Math.cos(a) * 25.6); }; let t = 0;
      if (!f.seen.ring) {
        const on = Array(12).fill(false), six = () => ui.stones([0, 2, 4, 6, 8, 10].map(i => on[i]), 'ember'), at = i => { mono(i); return pt(C.x + (v.x - C.x) * 0.86, C.z + (v.z - C.z) * 0.86, Y, 3); }; let cur = -1, n = 0, rest = 0; six(); objective('Carry the light past the stones');
        while (n < 6 && t < 75) {
          yield; t += G.dt; for (let i = 0; i < 12; i++) if (!on[i] && flat(mono(i), P.pos) < 5.4) { on[i] = true; burst('stone', v); sound('stone_wake_' + (1 + i % 3), { vol: 0.6, rate: 0.84 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14][n] / 12), pos: v }); ui.touch?.buzz?.(18); if (i % 2 === 0) { n++; six(); cur = -1; if (n === 3) act('joy'); } }
          if (cur < 0 && n < 6) { let bd = 1e9; for (let i = 0; i < 12; i += 2) if (!on[i]) { const d = flat(mono(i), P.pos); if (d < bd) { bd = d; cur = i; } } setRoute([at(cur)]); }
          rest = near(E, 2.4) && P.speed < 0.6 && t > 5 ? rest + G.dt : 0; if (rest > 1.6) break;
        }
        f.seen.ring = true; ui.stones(null); if (n === 6) { tryDo(() => SQ?.setAll?.(1)); sound('stone_wake_3', { vol: 1 }); G.vfx?.wave?.(v.set(C.x, Y + 0.3, C.z), { radius: 28, grow: 2.2, life: 3, amp: 0.7 }); }
      }
      setRoute([pt(E.x, E.z, Y, 2.4)]); objective('Carry it to the edge'); t = 0; while (!near(E, 2.6)) { yield; t += G.dt; if (t > 90 && P.grounded) { P.lockInput = true; yield P.walkTo?.(E.x, E.z, 6); break; } }
      // ---- let go
      P.lockInput = true; setRoute([]); P.walkTo?.(E.x, E.z, 2); yield 0.5; objective('Hold, and let it go'); shotOn(SH().letgo); ui.did.delete('hold'); ui.hint('hold'); const h = tryDo(() => m('hold').start({ x: E.x, y: Y, z: E.z, r: 8, secs: 3.4, kind: 'hold', always: true, color: [1, 0.66, 0.28] })); t = 0; while (h && !h.done && t < 45) { yield; t += G.dt; }
      const song = (from, fade) => X.M.audio?.music?.('dawn', { fade, from, restart: from > 0 }); ui.hint(null); objective(null); song(0, 4); sound('sunrise', { vol: 0.5 }); ev.emit('ember', 'release'); P.act?.(null); f.ember = 0; tryDo(() => m('ember').release(16)); act('home'); tryDo(() => fauna().kin?.setState?.('hide'));
      // the morning waits for him. c: seconds since he let go, on the clock of the music, whose light comes at 62. to: how far the sky may be
      let c = 0, to = 0.04, rate = 0.01; const clock = spawn(function* () { while (S.beat === 'dawn' || f.dawn < 1 && S.beat === 'end') { c += G.dt; if (f.dawn < to) sky(Math.min(to, f.dawn + rate * G.dt)); else if (!f.dawn) sky(0.0001); yield; } }()); void clock;
      yield* scene(function* () { yield* rail(SH().release, []); yield* rail(SH().follow, []); }, () => { P.lockInput = false; if (G.cam) { G.cam.yaw = PI - 0.25; G.cam.pitch = 0.02; } }, { quiet: true, wait: 0 });
      // he lifts the light with his own hand: as far as he holds, the night goes back, and one stone after another round the circle answers. Left alone, it rises by itself
      setRoute([]); objective('Hold up the light'); ui.did.delete('hold'); ui.hint('hold'); const lift = tryDo(() => m('hold').start({ x: E.x, y: Y, z: E.z, r: 60, secs: 15, kind: 'hold', always: true, idle: 14, act: null, drain: 0, color: [1, 0.7, 0.4] })); let lit = 0, fal = false, up = false; t = 0;
      while (lift && !lift.done && t < 60) { yield; t += G.dt; const k = lift.k; to = Math.max(to, 0.04 + 0.16 * k); rate = 0.03; const on = G.input.attuneHeld; if (on !== up) { up = on; P.act?.(on ? 'reach' : null); if (on && ui.prompt === 'hold') ui.hint(null); } if (lit < 12 && k > (lit + 0.6) / 12.5) { const i = [6, 5, 7, 4, 8, 3, 9, 2, 10, 1, 11, 0][lit++]; burst('stone', mono(i)); sound('stone_wake_' + (1 + lit % 3), { vol: 0.34, rate: 0.9 + lit * 0.03, pos: v }); } if (!fal && k > 0.55) { fal = true; orun()?.setState?.('falter'); } }
      lift?.cancel?.(); P.act?.(null); ui.hint(null); objective(null); if (!fal) orun()?.setState?.('falter'); if (Math.abs(c - 58) > 5) { song(58, 1.6); c = 58; }
      yield* scene(function* () {
        // first the sun alone, unbroken, and nobody says a word
        K.stand(SUNSPOT.x, Y, SUNSPOT.z, PI - 0.33); P.lookAt?.(v.set(150, Y + 24, -940)); const J = [[0, 0.2], [2.6, 0.235], [9, 0.40], [15, 0.50], [99, 0.51]]; let hit = false; yield* rail(SH().sunrise, [], { lead: 0, tail: 0, during: s => { let i = 0; while (s > J[i + 1][0]) i++; to = J[i][1] + (J[i + 1][1] - J[i][1]) * (s - J[i][0]) / (J[i + 1][0] - J[i][0]); rate = 1; if (s > 3.4 && !hit) { hit = true; sound('sunrise', { vol: 0.9 }); ui.touch?.buzz?.(60); } } });
        to = 0.555; rate = 0.0016; yield* rail(SH().warm, []); K.stand(E.x, Y, E.z, PI - 0.314); yield* rail(() => SH().sage(0), ['m01'], { lead: 0.8, tail: 0.8 }); P.lookAt?.(orun()?.headPos || null); yield* rail(SH().glad, ['m02'], { lead: 0.4, tail: 0.3 }); orun()?.setState?.('stopping'); yield* rail(() => SH().sage(1), ['m03'], { lead: 2.4, tail: 0.6 }); orun()?.setState?.('sit'); tryDo(() => fauna().kin?.setState?.('watch'));
        yield* rail(SH().gate, ['m04'], { lead: 1, tail: 0.6 }); to = 1; rate = 0.02; yield* rail(SH().wide, [], { lead: 0, tail: 0 });
      }, () => { to = 1; rate = 0.028; if (f.dawn < 0.5) sky(0.5); c = Math.max(c, 84); P.lookAt?.(null); try { orun()?.setState?.('sit'); fauna().kin?.setState?.('watch'); } catch { /* fine */ } if (G.cam) { G.cam.yaw = PI - 0.3; G.cam.pitch = 0; } }, { quiet: true, wait: 0 });
      // the last words belong to somebody who is walking about in the first sunlight there ever was
      yield 1.6; say('m05'); const l6 = say('m06'); yield* until(() => l6.done, 26); yield 3.4;
      yield* scene(function* () { shotOn(SH().middle); K.stand(0.4, Y, -541.4, PI); yield* rail(SH().middle, ['m07'], { lead: 1.6, tail: 2.6 }); }, () => { rate = 0.2; D.stop?.(); tryDo(() => SQ?.setAll?.(null)); }, { quiet: true, wait: 0.6 });
    },
    // ------------------------------------------------------------ the end of the whole game
    *end() {
      const f = F(); P.lockInput = true; ui.controls(false); ui.stones(null); objective(null); setRoute([]); if (G.zone) G.zone.force = 'dawn'; f.ember = 0; shotOn(SH().drift); if (G.sky && !(G.sky.dawn >= 0.99)) { S.waiting = true; yield Promise.race([Promise.resolve(tryDo(() => G.sky.prepareDawn?.())).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); S.waiting = false; f.dawn = 1; G.sky.dawn = 1; tryDo(() => G.structures?.dawn?.show?.(true)); } yield 0.6; if (ui.black > 0.01) ui.fade(0, 1.2);
      const e = ui.endCard({ title: 'Veilwake', over: 'The End', time: X.elapsed(), motes: Math.max(G.stats.motes || 0, S.motes?.[0] || 0), total: S.moteTotal?.() || G.stats.motesTotal || 0, stay: 'Stay a while', whole: true }); ev.emit('ended'); yield e; yield ui.fade(1, 1.1); if (e.value === 'again') { for (const c of [1, 2, 3]) X.clearSave(c); X.again(); } else X.start('day'); yield 9;
    },
    // ------------------------------------------------------------ daylight, for as long as he likes
    *day() {
      const f = F(); S.waiting = true; yield Promise.race([Promise.resolve(tryDo(() => G.sky?.prepareDawn?.())).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); S.waiting = false; f.dawn = 1; f.ember = 0; if (G.sky) G.sky.dawn = 1; if (G.zone) G.zone.force = 'dawn'; tryDo(() => { G.structures?.dawn?.show?.(true); m('ember').carry(false); col()?.setStage?.('gate', true); orun()?.setState?.('sit'); fauna().kin?.setState?.('play'); }); P.act?.(null); music('offer'); P.lockInput = false; ui.controls(true); objective(null); ui.fade(0, 1.6); for (;;) yield 9;
    },
  };
}
