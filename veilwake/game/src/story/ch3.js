// CHAPTER THREE, THE QUIET SUN: ash, hearts, sun, homeward, dawn, and the end of the whole game. Words: docs/SCRIPT2.md, places: world/layout2.js, helpers: ch2kit.js.
// The same promise as before: he is free outside of the scenes, and no wait is without an end.
export function makeCh3(X, K) {
  const { G, S, P, D, ui, ev, V3, spawn, until, objective, scene, rail, cover, setRoute, gaze, tremor, music, nim, nimState, orun, col, flat, save, shotOn } = X, { L2, F, m, pt, say, near, Y, sound, burst } = K, SH = () => K.shots, PI = Math.PI, v = new V3();
  const tryDo = g => { try { return g(); } catch (e) { console.warn('[story]', e); } }, fauna = () => G.fauna || {}, act = a => tryDo(() => nim()?.act?.(a)), once = k => { const f = F(); if (f.seen[k]) return false; f.seen[k] = true; return true; };
  const waves = where => { const w = m('waves'); if (!S.wavesOn) { S.wavesOn = where; tryDo(() => w.start({ where, first: 9 })); } }, calm = () => { if (S.wavesOn) { S.wavesOn = null; tryDo(() => m('waves').calm()); } };
  // the first waves explain themselves: where to stand, then what an open hand can do
  let told = 0; const waveHints = () => { if (S.inScene || P.mode === 'drive') return; if (ui.prompt === 'shelter' || ui.prompt === 'parry') { if ((told += G.dt) > 7) { ui.did.add(ui.prompt); ui.hint(null); } return; } told = 0; if (ui.prompt) return; /* a word of advice, not a sign that stays */ const e = G.waves?.eta ?? Infinity; if (e > 6 || e < 0.4) return; if (!ui.did.has('shelter')) ui.hint('shelter'); else if (!ui.did.has('parry')) ui.hint('parry'); };
  const lost = { i: -1, t: 0, n: 0 }, help = secs => { if (S.inScene || P.mode === 'drive') return; if (lost.i !== S.routeI) { lost.i = S.routeI; lost.t = 0; } lost.t += G.dt; if (lost.t > secs && P.grounded && S.route[S.routeI]) { lost.t = 0; if (++lost.n > 3 && S.beat === 'hearts') { lost.n = 0; K.carry(S.route[S.route.length - 1]); return; } // three times is enough: straight to the heart
      K.carry(S.route[Math.min(S.route.length - 1, S.routeI + (S.route[S.routeI].hang || S.route[S.routeI].wind ? 1 : 0))]); } };
  return {
    // ------------------------------------------------------------ no colour at all
    *ash(o) {
      const f = F(), s0 = L2.STATUES[0], is = () => fauna().isura; D.metOoma = true; S.cp2 ||= 'ash'; S.wavesOn = null; music('ash'); ui.controls(true); ui.stones(null); nimState('follow');
      if (!o.cont || S.cp2 === 'ash' && !f.seen.d01) yield* scene(function* () {
        ui.fade(0, 2.2); tryDo(() => is()?.land?.()); P.lookAt?.(null); yield* rail(SH().landing, ['k06'], { lead: 1.4, tail: 0.6 }); ev.emit('chapter', 3); ui.chapterCard('The Quiet Sun', 'Chapter Three', 5); yield* rail(SH().grey, []);
      }, () => { ui.fade(0, 0.6); if (G.cam) { G.cam.yaw = PI; G.cam.pitch = -0.05; } act('fear'); }, { quiet: true, wait: 0.1 });
      save(); act('fear'); const stat = pt(s0.x - 2.6, s0.z + 2.4, null, 2.8);
      if (!f.statue) {
        setRoute([...K.path([[0, -4414], [-5, -4430], [1, -4444]], 5), stat]); objective('Walk into the grey land'); gaze(2.4, 0.5); let t = 0, idle = 0, told = false; const awake = () => f.statue || G.statues?.woken?.('s0');
        spawn(function* () { yield* until(() => P.pos.z < -4413 || S.beat !== 'ash', 16); say('d01'); f.seen.d01 = true; yield* until(() => P.pos.z < -4424 && !D.busy, 16); for (const id of ['d02', 'd03', 'd04']) say(id); }());
        const off = ev.on('pulse', () => { if (flat(s0, P.pos) < 7.5) { f.statue = true; tryDo(() => G.statues?.wake?.('s0')); } });
        try { while (!awake()) { yield; t += G.dt; const by = flat(s0, P.pos) < 7; if (P.pos.z < -4438 && !told) { told = true; objective('Open your hand to the statue'); gaze(2, 0.7, v.set(s0.x, 2, s0.z)); } if (by && !D.speaking) { idle += G.dt; if (idle > 0.8 && !ui.prompt) { ui.did.delete('give'); ui.hint('give'); } } else if (!by && ui.prompt === 'give') ui.hint(null); if (idle > 40 || P.pos.z < -4482 && t > 12) { f.statue = true; tryDo(() => G.statues?.wake?.('s0')); } if (!by) help(120); } } finally { off(); }
        f.statue = true; ui.hint(null); objective(null); save(); yield 0.5; yield* until(() => !D.speaking, 4); D.stop?.();
        yield* scene(function* () { act('joy'); P.lookAt?.(v.set(s0.x, 2.2, s0.z)); yield* rail(SH().breath, ['d05'], { lead: 1.6, tail: 0.6 }); yield* rail(SH().glad, [], {}); }, () => { P.lookAt?.(null); act('fear'); nimState('follow'); }, { quiet: true, wait: 0.4 });
      }
      // ---- grief rolls out of the husk, and an old man says what he did
      const way = [...K.path([[-3, -4470], [-3, -4482]], 4), pt(0, -4486, 1.4, 3), ...K.path([[2, -4512], [2, -4530]], 5), K.plat('rimA', 0.7), { ...K.plat('rimB', 0.8) }, ...K.path([[8, -4604], [0, -4634], [0, -4654]], 5)];
      if (f.seen.d01) K.rest(['d02', 'd03', 'd04']); setRoute(way); if (o.cont) while (S.routeI < way.length - 1 && way[S.routeI].z > P.pos.z - 2) S.routeI++; objective('Walk toward the ember light'); gaze(2.6, 0.6); waves('land');
      const secret = spawn(function* () { yield* until(() => P.pos.z < -4494 || S.beat !== 'ash', 80); if (S.beat !== 'ash') return; yield* until(() => !D.busy && !S.inScene, 8); if (!f.seen.d08) { for (const id of ['d06', 'd07', 'd08']) say(id); f.seen.d08 = true; } }()); void secret;
      let chasm = false; while (!(P.pos.z < -4646 && P.grounded)) { yield; waveHints(); help(80); const by = P.pos.z < -4546 && P.pos.z > -4566; if (by && !chasm) { chasm = true; objective('Bring the bridge back to life'); } else if (chasm && P.pos.z < -4574 && S.objective !== 'Walk toward the ember light') objective('Walk toward the ember light'); }
      yield* until(() => !D.busy, 12); objective(null);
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
      const route = i => { const h = L2.HEARTS[i], c = course[i](), inside = P.pos.y > 7 && flat(h, P.pos) < 70 && flat(h.start, P.pos) < 75; const list = inside ? c : [...(flat(h.start, P.pos) > 26 ? ring(h.start) : []), ...c]; return [...list, pt(h.stand.x, h.stand.z, h.stand.y, 2.2)]; };
      const pend = [], get = e => { const i = e?.id ?? e; if (!(i >= 0) || f.hearts[i]) return; f.hearts[i] = true; pend.push(i); }, off = ev.on('heart', get); let cur = -1, by = 0, tt = 0;
      const words = ['Wake the last heart', 'Two hearts are still cold', 'Wake the three hearts'], place = ['Rise through the great ribs', 'Climb the pipes as they rise', 'Wake the lanterns and cross the reef'];
      try {
        tryDo(() => H().start());
        while (left() || pend.length) {
          if (pend.length) {
            const i = pend.shift(), n = 3 - left() - pend.length; marks(); save(); ui.hint(null); objective(null); yield 0.6;
            yield* scene(function* () { act('joy'); yield* rail(() => SH().ring(i), n === 1 ? ['r02'] : n === 2 ? ['r03'] : [], { lead: 1.4, tail: 0.5 }); }, () => { act(n < 3 ? null : 'hide'); }, { quiet: true, wait: 0.2 }); cur = -1; continue;
          }
          if (cur < 0 || f.hearts[cur]) { let bd = 1e9; for (let i = 0; i < 3; i++) if (!f.hearts[i]) { const d = flat(L2.HEARTS[i].start, P.pos) + (i === 2 ? 30 : i); if (d < bd) { bd = d; cur = i; } } setRoute(route(cur)); objective(words[left() - 1]); gaze(2.4, 0.7); by = tt = lost.n = 0; S.heartAt = cur; }
          else for (let i = 0; i < 3; i++) if (i !== cur && !f.hearts[i] && flat(L2.HEARTS[i].start, P.pos) < 16 && P.pos.y < 8) { cur = S.heartAt = i; setRoute(route(i)); by = tt = 0; break; } // he went another way: then that one
          const h = L2.HEARTS[cur], here = flat(h, P.pos) < 7.5 && Math.abs(P.pos.y - h.y) < 4; if (!here && flat(h.start, P.pos) < 18 && S.objective !== place[cur]) objective(place[cur]);
          if (here) { by += G.dt; if (S.objective !== 'Hold your hand to the heart') objective('Hold your hand to the heart'); if (by > 0.8 && !ui.prompt && !G.input.attuneHeld) { ui.did.delete('hold'); ui.hint('hold'); } if (by > 45) { tryDo(() => H().wake(cur)); get(cur); } } else { if (ui.prompt === 'hold') ui.hint(null); waveHints(); help(75); }
          yield;
        }
      } finally { off(); S.heartAt = -1; ui.hint(null); tryDo(() => H().stop()); }
      // ---- the star opens
      calm(); setRoute([]); objective(null); yield* until(() => !D.busy, 6); tryDo(() => m('waves').stop());
      yield* scene(function* () { ui.stones(null); if (P.pos.y > 5 || P.pos.z < -4726) { yield ui.fade(1, 0.5); K.stand(0, null, -4684, PI); shotOn(SH().husk); ui.fade(0, 0.9); } tremor(0.4); K.openHusk(); sound('husk_open'); yield* rail(SH().husk, ['r04'], { lead: 2, tail: 0.8, during: t => { if (t > 1 && t < 4 && G.cam) G.cam.shake = Math.max(G.cam.shake, 0.3); } }); }, () => { K.openHusk(true); if (P.pos.y > 5 || P.pos.z < -4726) K.stand(0, null, -4684, PI); }, { quiet: true, wait: 0.4 });
    },
    // ------------------------------------------------------------ the Quiet Sun
    *sun(o) {
      const f = F(), A = L2.SUN, sun = () => fauna().sun, face = () => SH().sunFace(), mood = s => tryDo(() => sun()?.setState?.(s)); S.cp2 = 'sun'; ui.controls(true); ui.stones(null); save(); act('hide'); f.words = [false, false, false]; f.tears = [0, 0, 0];
      if (P.pos.z > -4731) { setRoute([pt(0, -4690, null, 5), pt(0, -4712, null, 4), pt(0, -4726, 0, 4), pt(0, -4737, 0, 3)]); objective('Go inside'); say('r05'); let t = 0; while (P.pos.z > -4734) { yield; t += G.dt; if (t > 50 && P.grounded) { K.stand(0, 0, -4736, PI); break; } } }
      music('sun'); objective(null); mood('weep'); ev.emit('sun-phase', 1);
      yield* scene(function* () { P.playAnim?.('look', { hold: true, fade: 0.6 }); sound('sun_weep'); yield* rail(SH().sun1, ['b01'], { lead: 3, tail: 0.8 }); mood('look'); yield* rail(() => SH().sun2(0), ['b02'], { lead: 0.6, tail: 0.8 }); }, () => { P.stopAnim?.(0.4); if (G.cam) { G.cam.yaw = PI; G.cam.pitch = -0.2; } }, { quiet: true });
      // ---- 1: come closer. Rings of ember to jump, grief to stand out, and those who followed him in stand between
      tryDo(() => G.statues?.guards?.(true)); act('hide'); waves('husk'); tryDo(() => m('embers').start()); const near1 = [[-8, -4745], [11, -4749], [15.5, -4762], [6, -4761]].map(p => pt(p[0], p[1], 0, 2.8)); setRoute(near1); objective('Come closer to the sun'); gaze(2.4, 0.7, face());
      spawn(function* () { yield 7; if (S.beat === 'sun') { say('b03'); yield* until(() => !D.busy, 9); D.metSun = true; yield 2.5; if (S.beat === 'sun') say('b04'); } }());
      const d8 = ev.on('ember-ring', e => { if (e?.what === 'hit' && !S.inScene && !ui.prompt) { ui.did.delete('jump'); ui.hint('jump'); } }); let t = 0;
      try { while (!(S.routeI >= near1.length - 1 && near(near1[3], 3.4) && t > 16) && t < 110) { yield; t += G.dt; waveHints(); } } finally { d8(); }
      D.metSun = true; calm(); tryDo(() => m('embers').stop()); ui.hint(null); yield* until(() => !D.busy, 12);
      // ---- 2: what it weeps
      mood('weep'); ev.emit('sun-phase', 2); sound('sun_weep'); say('b05'); objective('Catch the falling tears'); const h = tryDo(() => m('tears').start()), T = () => m('tears'); let given = 0, idle = 0; t = 0;
      const d1 = ev.on('tear', e => { const w = { fall: 1, caught: 2, lost: 1, given: 3 }[e?.what]; if (w) f.tears[e.id] = w; if (e?.what === 'caught') { objective('Give the light to a statue'); sound('tear_catch'); } if (e?.what === 'given') { given++; idle = 0; objective(given < 3 ? 'Catch the falling tears' : null); if (given === 2) say('b06'); } });
      try {
        while (given < 3 && !h?.done && t < 200) { yield; t += G.dt; idle += G.dt; const c = T()?.carrying, w = c && typeof c === 'object' ? c : T()?.list?.find(q => q.state === 'carried'), n = w ? w.statue && w.statue.x != null ? w.statue : A.statues.find(s => s.tear === w.id) : T()?.list?.find(q => q.state === 'fall' || q.state === 'rest') || T()?.list?.find(q => q.state === 'wait'); if (n) { const k = (w ? 'g' : 'c') + (w || n).id; if (S.tearAt !== k) { S.tearAt = k; const l = Math.hypot(n.x, n.z - A.z) || 1, q = w ? pt(n.x * (l - 2.4) / l, A.z + (n.z - A.z) * (l - 2.4) / l, 0, 2.2) : pt(n.x, n.z, 0, 1.8); setRoute([q]); gaze(1.8, 0.6, v.set(n.x, w ? 2 : 9, n.z)); } } if (idle > 80) break; }
      } finally { d1(); S.tearAt = ''; }
      f.tears = [3, 3, 3]; tryDo(() => { for (const s of A.statues) if (s.tear != null) G.statues?.wake?.('sun:' + s.id); m('tears').stop(); }); objective(null); yield* until(() => !D.busy, 10);
      // ---- 3: it listens. Say what you came to say
      mood('listen'); ev.emit('sun-phase', 3); music('sun'); if (once('children')) yield* scene(function* () { yield* rail(() => SH().sun2(1), ['b07'], { lead: 1.4, tail: 1 }); }, () => { if (G.cam) { G.cam.yaw = Math.atan2(A.x - P.pos.x, A.z - P.pos.z); G.cam.pitch = -0.24; } }, { quiet: true, wait: 0.6 });
      const an = pt(A.answer.x, A.answer.z, 0, 2.6); setRoute([an]); objective('Go to it'); t = 0; while (!near(A.answer, 3.4)) { yield; t += G.dt; if (t > 40 && P.grounded) { K.stand(an.x, 0, an.z, PI); break; } }
      setRoute([]); objective('Answer the sun'); act('brave'); P.act?.(null); P.lockInput = true; P.facing = Math.atan2(A.x - P.pos.x, A.z - P.pos.z); P.lookAt?.(face()); shotOn({ ...SH().answer(), dur: 26 }); const Q = [['q7', 'We\'re still here', 'a7'], ['q8', 'We missed you', 'a8'], ['q9', 'You can rest now', 'a9']]; let c = null; idle = 0;
      while (f.words.some(k => !k)) {
        const open = Q.filter((q, i) => !f.words[i]); if (!c && !D.busy) { c = ui.choice(open.map(q => ({ id: q[0], label: q[1] })), true); idle = 0; } idle += c && !D.busy ? G.dt : 0; const pick = c?.done ? c.value : idle > 40 ? open[0][0] : null;
        if (pick) { ui.clearChoice(); c = null; const i = Q.findIndex(q => q[0] === pick); D.say(Q[i][0], { prio: 3 }); const a = D.say(Q[i][2], { prio: 3 }); f.words[i] = true; ev.emit('sun-word', i); tryDo(() => sun()?.word?.(i)); yield* until(() => a.done, 24); yield 0.6; } yield;
      }
      ui.clearChoice(); objective(null);
      // ---- 4: the last of its light
      yield* scene(function* () { yield* rail(() => SH().sun2(1), ['b08'], { lead: 0.4, tail: 0.7 }); yield* rail(SH().ember, ['b09'], { lead: 0.4, tail: 0.7 }); yield* rail(SH().answer, ['b10'], { lead: 0.3, tail: 0.3 }); }, () => { P.lookAt?.(face()); P.lockInput = true; if (G.cam) { G.cam.yaw = PI; G.cam.pitch = -0.3; } }, { quiet: true, wait: 0 });
      P.lockInput = true; objective('Hold out your hand'); ui.did.delete('hold'); ui.hint('hold'); shotOn(SH().answer); const hold = tryDo(() => m('hold').start({ x: A.answer.x, y: 0, z: A.answer.z, r: 8, secs: 4, kind: 'hold', always: true, color: [1, 0.66, 0.28] })); let on = false; t = 0; ev.emit('sun-phase', 4); mood('gold');
      while (hold && !hold.done && t < 45) { yield; t += G.dt; f.gold = Math.max(f.gold, hold.k * 0.5); if (!on && (G.input.attuneHeld || hold.k > 0.04)) { on = true; music('sun_full', { fade: 2.5 }); P.act?.('reach'); } } if (!on) music('sun_full', { fade: 2.5 });
      ui.hint(null); objective(null);
      yield* scene(function* () {
        let e = null; P.act?.('reach'); yield* rail(SH().bow, [], { during: s => { f.gold = Math.max(f.gold, 0.5 + 0.5 * Math.min(1, s / 5)); } }); f.gold = 1; mood('ember'); ev.emit('ember', 'take'); tryDo(() => sun()?.dissolve?.()); tryDo(() => G.life?.all?.(14));
        yield* rail(() => ({ ...SH().sun2(1), dur: 5.2 }), []); e = tryDo(() => m('ember').gather(v.copy(sun()?.headPos || face()), 4)); P.act?.('carry'); yield* rail(SH().gather, [], { during: s => { f.ember = Math.min(1, s / 4); } }); yield* until(() => !e || e.done, 4);
      }, () => { f.gold = f.ember = 1; tryDo(() => { m('ember').carry(true); G.life?.all?.(8); }); P.act?.('carry'); P.lookAt?.(null); act('brave'); if (G.cam) { G.cam.yaw = 0; G.cam.pitch = -0.08; } }, { quiet: true, wait: 0 });
      // ---- out, into colour
      P.lockInput = false; tryDo(() => fauna().isura?.come?.()); K.prepare('home'); setRoute([pt(0, -4742, 0, 4), pt(0, -4726, 0, 4), pt(0, -4714, null, 3.4)]); objective('Carry it outside'); t = 0; while (P.pos.z < -4719) { yield; t += G.dt; if (t > 60 && P.grounded) break; } objective(null); setRoute([]);
      yield* scene(function* () { yield* rail(SH().bloom, []); }, null, { quiet: true, wait: 0.3 });
    },
    // ------------------------------------------------------------ over the land he brought back
    *homeward(o) {
      const f = F(); S.cp2 = 'homeward'; f.ember = f.gold = 1; music('homeward'); ui.controls(true); ui.stones(null); setRoute([]); objective(null); save(); K.prepare('home'); tryDo(() => { G.life?.all?.(4); m('ember').carry(true); fauna().statues?.sing?.('all', 1); fauna().isura?.setState?.('ride'); });
      const h = tryDo(() => m('ride').start('homeward')), len = L2.HOMEWARD.len; let t = 0, w = false, last = 0, still = 0; ev.emit('isura', 'mount'); act('joy');
      while (!(h?.done) && t < 110) { yield; t += G.dt; const s = G.ride ? G.ride.s : K.U.ride.s; still = s > last + 0.005 ? 0 : still + G.dt; last = s; if (!w && s > len - 58) { w = true; ui.fade(1, 2.2, 'white'); } if (still > 8) break; }
      yield* K.cross('home', { colour: 'white', out: w ? 0 : 1, into: 0, then: () => { tryDo(() => m('ride').stop()); P.release?.(); X.setWorld('offer', { flags: S.flags }); K.cast('dawn'); f.ember = 1; const q = L2.DAWN.start; K.stand(q.x, q.y, q.z, q.yaw); } });
    },
    // ------------------------------------------------------------ the first morning
    *dawn(o) {
      const f = F(), E = L2.DAWN.edge, DW = G.structures?.dawn, sky = k => { f.dawn = k; if (G.sky) G.sky.dawn = k; }; S.cp2 = 'dawn'; f.ember = 1; ui.controls(true); music('offer'); sky(0); if (G.zone) G.zone.force = 'dawn';
      S.waiting = true; yield Promise.race([Promise.resolve(tryDo(() => G.sky?.prepareDawn?.())).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); S.waiting = false; save();
      tryDo(() => { m('ember').carry(true); DW?.show?.(true); G.fauna?.kin?.setState?.('watch'); }); P.act?.('carry'); try { orun()?.setState?.('whirl'); col()?.setStage?.('gate', true); } catch { /* another day */ }
      yield* scene(function* () { shotOn(SH().carryHome); ui.fade(0, 2.6); yield* rail(SH().carryHome, [], { lead: 0, tail: 0.6 }); }, () => { ui.fade(0, 0.8); if (G.cam) { G.cam.yaw = PI; G.cam.pitch = 0; } }, { quiet: true, wait: 0.1 });
      setRoute([pt(E.x, E.z, Y, 2.4)]); objective('Carry it to the edge'); let t = 0; while (!near(E, 2.6)) { yield; t += G.dt; if (t > 90 && P.grounded) { P.lockInput = true; yield P.walkTo?.(E.x, E.z, 6); break; } }
      // ---- let go
      P.lockInput = true; setRoute([]); P.walkTo?.(E.x, E.z, 2); yield 0.5; objective('Hold, and let it go'); shotOn(SH().letgo); ui.did.delete('hold'); ui.hint('hold'); const h = tryDo(() => m('hold').start({ x: E.x, y: Y, z: E.z, r: 8, secs: 3.4, kind: 'hold', always: true, color: [1, 0.66, 0.28] })); t = 0; while (h && !h.done && t < 45) { yield; t += G.dt; }
      ui.hint(null); objective(null); music('dawn', { fade: 4 }); sound('sunrise', { vol: 0.5 }); ev.emit('ember', 'release'); P.act?.(null); f.ember = 0; tryDo(() => m('ember').release(16)); act('home');
      // the clock of the morning runs by itself: seconds since he let go, the cue breaks into light at 62
      let c = 0; const curve = s => G.sky?.dawnCurve ? G.sky.dawnCurve(s) : s < 62 ? 0.35 * (s / 62) ** 1.6 : Math.min(1, 0.35 + (s - 62) / 60), clock = spawn(function* () { while (S.beat === 'dawn' || f.dawn < 1 && S.beat === 'end') { c += G.dt; sky(Math.max(f.dawn, Math.min(1, curve(c)))); yield; } }()); void clock;
      yield* scene(function* () { yield* rail(SH().release, []); yield* rail(SH().follow, []); }, () => { P.lockInput = false; if (G.cam) { G.cam.yaw = PI - 0.25; G.cam.pitch = 0.02; } }, { quiet: true, wait: 0 });
      // it gets light, very slowly, and nobody says a word. He may walk about in it
      setRoute([]); t = 0; let fal = false; while (c < 55) { yield; if (!fal && c > 34) { fal = true; orun()?.setState?.('falter'); } }
      yield* scene(function* () {
        P.lookAt?.(v.set(120, Y + 24, -900)); yield* rail(SH().long, [], { lead: 0, tail: 0 }); yield* rail(SH().warm, []); yield* rail(() => SH().sage(0), ['m01'], { lead: 0.8, tail: 0.8, during: () => {} }); P.lookAt?.(orun()?.headPos || null); yield* rail(SH().glad, ['m02'], { lead: 0.4, tail: 0.3 }); orun()?.setState?.('stopping'); yield* rail(() => SH().sage(1), ['m03'], { lead: 2.4, tail: 0.6 }); orun()?.setState?.('sit');
        yield* rail(SH().gate, ['m04'], { lead: 1, tail: 0.6 });
      }, () => { c = Math.max(c, 84); P.lookAt?.(null); try { orun()?.setState?.('sit'); } catch { /* fine */ } if (G.cam) { G.cam.yaw = PI - 0.3; G.cam.pitch = 0; } }, { quiet: true, wait: 0 });
      // the last words belong to somebody who is walking about in the first sunlight there ever was
      yield 1.6; say('m05'); const l6 = say('m06'); yield* until(() => l6.done, 26); yield 3.4;
      yield* scene(function* () { shotOn(SH().middle); K.stand(0.4, Y, -541.4, PI); yield* rail(SH().middle, ['m07'], { lead: 1.6, tail: 2.6 }); }, () => { c = Math.max(c, 100); D.stop?.(); }, { quiet: true, wait: 0.6 });
    },
    // ------------------------------------------------------------ the end of the whole game
    *end() {
      const f = F(); P.lockInput = true; ui.controls(false); ui.stones(null); objective(null); setRoute([]); if (G.zone) G.zone.force = 'dawn'; f.ember = 0; shotOn(SH().drift); if (G.sky && !(G.sky.dawn >= 0.99)) { S.waiting = true; yield Promise.race([Promise.resolve(tryDo(() => G.sky.prepareDawn?.())).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); S.waiting = false; f.dawn = 1; G.sky.dawn = 1; tryDo(() => G.structures?.dawn?.show?.(true)); } yield 0.6; if (ui.black > 0.01) ui.fade(0, 1.2);
      const e = ui.endCard({ title: 'Veilwake', over: 'The End', time: X.elapsed(), motes: Math.max(G.stats.motes || 0, S.motes?.[0] || 0), total: Math.max(G.stats.motesTotal || 0, S.motes?.[1] || 0), stay: 'Stay a while', whole: true }); ev.emit('ended'); yield e; yield ui.fade(1, 1.1); if (e.value === 'again') { for (const c of [1, 2, 3]) X.clearSave(c); X.again(); } else X.start('day'); yield 9;
    },
    // ------------------------------------------------------------ daylight, for as long as he likes
    *day() {
      const f = F(); S.waiting = true; yield Promise.race([Promise.resolve(tryDo(() => G.sky?.prepareDawn?.())).catch(() => {}), new Promise(r => setTimeout(r, 9000))]); S.waiting = false; f.dawn = 1; f.ember = 0; if (G.sky) G.sky.dawn = 1; if (G.zone) G.zone.force = 'dawn'; tryDo(() => { G.structures?.dawn?.show?.(true); m('ember').carry(false); col()?.setStage?.('gate', true); orun()?.setState?.('sit'); fauna().kin?.setState?.('play'); }); P.act?.(null); music('offer'); P.lockInput = false; ui.controls(true); objective(null); ui.fade(0, 1.6); for (;;) yield 9;
    },
  };
}
