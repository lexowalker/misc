// CHAPTER TWO, THE FAR SHORE: offer, passage, shore, shell, elder, flight. Words: docs/SCRIPT2.md, places: world/layout2.js, helpers: ch2kit.js.
// He is free to run in all of it except in the scenes. Every wait has an end: whoever stands still, or misses something, is carried on kindly.
export function makeCh2(X, K) {
  const { G, S, P, D, ui, ev, V3, spawn, until, objective, scene, rail, cover, setRoute, gaze, tremor, music, nim, nimState, orun, col, flat, save } = X, { L2, F, m, pt, say, near, Y, sound, burst } = K, H = K, SH = () => K.shots, PI = Math.PI;
  const O = L2.OOMA, OF = L2.OFFER, tryDo = g => { try { return g(); } catch (e) { console.warn('[story]', e); } }, once = k => { const f = F(); if (f.seen[k]) return false; f.seen[k] = true; return true; }, fauna = () => G.fauna || {}, act = a => tryDo(() => nim()?.act?.(a));
  const v = new V3(), q0 = { x: 0, y: 0, z: 0 }, HIDE = [[-9, 1.2, -2024], [11, 1.3, -2031], [-8, 1.3, -2039]]; // where the three little ones hide on the first beach
  return {
    // ------------------------------------------------------------ the open hand
    *offer(o) {
      const f = F(), O3 = OF.ash, palm = () => G.structures?.offer?.palm; f.lift = 0; S.cp2 = 'offer'; setRift1(); music('offer'); P.lockInput = false; ui.controls(true); K.prepare('passage'); tryDo(() => { palm()?.k?.(0); palm()?.enable?.(true); });
      try { col()?.setStage?.('kneel'); col()?.setStage?.('offer', !!o.first); orun()?.setState?.('stand'); } catch (e) { console.warn('[story] offer', e); }
      const home = pt(OF.palm.x + 1.4, OF.palm.z + 4.6, Y, 3.2), left = () => f.ash.filter(k => !k).length; let told = 0; const said = [], talk = id => { const h = say(id); said.push([id, h]); return h; };
      if (!o.cont) yield* scene(function* () { ui.chapterCard('The Far Shore', 'Chapter Two', 4.6); yield* rail(SH().hand, ['p01'], { lead: 2.2, tail: 0.4 }); }, () => { if (P.pos.z < -541 || !o.first) K.stand(0, Y, -535, PI); if (G.cam) { G.cam.yaw = PI + 0.06; G.cam.pitch = -0.04; } nimState('follow'); }, { quiet: true }); else D.say('p01', { prio: 2 });
      ev.emit('chapter', 2); save(); setRoute([home]); objective('Go to the open hand'); say('p02'); gaze(2.6, 0.6, v.set(OF.palm.x, Y + 2, OF.palm.z));
      yield* until(() => P.pos.z < -540.5 || near(home, 6), 60);
      // ---- three wounds. He opens his hand over each
      if (left() && once('hurt')) { talk('o01'); P.lookAt?.(new V3(OF.palm.x, Y + 1.5, OF.palm.z)); gaze(2.4, 0.8, v.set(OF.palm.x, Y + 1.4, OF.palm.z)); spawn(function* () { yield 4; P.lookAt?.(null); }()); }
      const reach = i => i === 2 ? 6.4 : 4.4, spot = i => G.structures?.offer?.spots?.[i]?.pos || O3[i]; let cur = -1, idle = 0, tt = 0;
      const clean = i => { if (f.ash[i]) return; f.ash[i] = true; ev.emit('far-ash', i); burst('ashlift', v.set(O3[i].x, O3[i].y + 0.6, O3[i].z)); burst('bloom', v); sound('life_bloom', { pos: v }); if (left() < 2) sound('colossus_voice_2', { vol: 0.5, rate: 0.9 }); ui.touch?.buzz?.(24); ui.hint(null); told++; save(); if (told === 1) talk('p03'); if (told === 2) { talk('p04'); talk('o02'); } };
      if (G.cam) G.cam.floorAt = (x, z) => S.beat === 'offer' && z < -546 && Math.abs(x - OF.palm.x) < 12 ? Y + 0.6 + 4.4 * Math.min(1, (-546 - z) / 2.6) : -1e3; // the lens passes over the great hand, never through it
      const off = ev.on('pulse', () => { if (S.inScene) return; let b = -1, bd = 1e9; for (let i = 0; i < 3; i++) if (!f.ash[i]) { const d = flat(spot(i), P.pos); if (d < reach(i) && d < bd) { bd = d; b = i; } } if (b >= 0) clean(b); });
      try {
        while (left()) {
          tt += G.dt; if (cur < 0 || f.ash[cur]) { let bd = 1e9; for (let i = 0; i < 3; i++) if (!f.ash[i]) { const d = flat(spot(i), P.pos); if (d < bd) { bd = d; cur = i; } } const s = spot(cur); setRoute([pt(Math.max(-14, s.x), Math.max(-546.6, s.z), Y, 1.6)]); objective(left() === 3 ? 'Open your hand over the ash' : left() === 2 ? 'Two patches of ash are left' : 'One patch of ash is left'); if (told) gaze(1.8, 0.6, v.set(s.x, Y + 1, s.z)); idle = 0; }
          const by = flat(spot(cur), P.pos) < reach(cur) - 0.2; S.calls.length = 0; if (by) S.calls.push(S.target); idle += by ? G.dt : 0; if (by && idle > 0.7 && !ui.prompt) { ui.did.delete('ash'); ui.hint('ash'); } else if (!by && ui.prompt === 'ash') ui.hint(null); if (idle > 40 || tt > 140) clean(cur); yield;
        }
      } finally { off(); S.calls.length = 0; ui.hint(null); }
      // ---- goodbye. He may walk back to the old man, or not: the words reach him anyway
      setRoute([home]); objective('Step into the open hand'); orun()?.setState?.('gesture'); talk('p05'); let bye = 0; const step = () => near(OF.palm, OF.palm.r + 0.9) || P.pos.z < -546.8 && near(OF.palm, 6.6);
      while (!step()) { const op = orun()?.pos; if (op && flat(op, P.pos) < 6 && bye < 1) { bye = 1; P.lookAt?.(orun()?.headPos || null); gaze(3, 0.7, orun()?.headPos); } else if (bye === 1 && flat(op, P.pos) > 9) { bye = 2; P.lookAt?.(null); } tt += G.dt; if (tt > 190 && P.grounded) { yield* until(() => !P.lockInput, 2); P.lockInput = true; yield P.walkTo?.(-2.4, -546.4, 3); P.lockInput = false; break; } yield; }
      if (G.cam) G.cam.floorAt = null;
      P.lookAt?.(null); setRoute([]); objective(null);
      // ---- it closes, gently, and lifts
      const rest = said.filter(([id, h]) => h && !h.done && D.speaking !== id).map(q => q[0]); let c = null, t = 0; const pa = OF.lift.path, len = OF.lift.secs, pose = () => { const k = Math.min(1, t / len), u = k * k * (3 - 2 * k), x = u * (pa.length - 1), i = Math.min(pa.length - 2, Math.floor(x)), w = x - i, a = pa[i], b = pa[i + 1]; return v.set(a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w); };
      yield* scene(function* () {
        P.walkTo?.(OF.palm.x + 0.4, OF.palm.z + 0.9, 2.4);
        // whatever the old man still has to say is heard over what he says it about. It does not close before he has said goodbye
        const see = { o01: SH().wrist, p03: SH().wrist, p04: SH().turning, o02: SH().listens, p05: SH().turning }; for (const id of rest) { if (id === 'o02') P.lookAt?.(orun()?.headPos || null); yield* rail(() => ({ ...see[id](), dur: 1 }), [id], { lead: 0.3, tail: 0.35 }); } orun()?.setState?.('stand');
        yield* rail(SH().small, ['o03'], { lead: 1.3, tail: 0.5, during: () => P.lookAt?.(SH().giant()) }); try { col()?.setStage?.('close'); } catch { /* none */ } sound('colossus_voice_1', { vol: 0.8 }); tremor(0.15); yield 0.9; try { col()?.setStage?.('lift'); } catch { /* none */ }
        orun()?.setState?.('whirl'); X.M.vfx?.orunTrails?.(true); P.playAnim?.('look', { hold: true, fade: 0.6 }); act('fear'); const x0 = P.pos.x - OF.palm.x, z0 = P.pos.z - OF.palm.z;
        P.drive((dt, p) => { t = Math.min(len + 6, t + dt); const u = Math.min(1, t / len); f.lift = u * u * (3 - 2 * u); const pk = palm(); tryDo(() => pk?.k?.(f.lift)); const s = pk?.collider; if (s && s.y1 != null) p.pos.set(s.x + x0 * 0.6, s.y1 + 0.02, s.z + z0 * 0.6); else { pose(); p.pos.set(v.x + x0 * 0.6, v.y, v.z + z0 * 0.6); } p.vel.set(0, 0, 0); p.facing = PI; }, { pose: 'stand' });
        c = true; yield* rail(SH().lift1, []); ui.fade(1, 3.4, 'white'); X.setRift(1, 0.1); yield* rail(() => ({ ...SH().lift2(), dur: 3.5 }), []);
      }, () => { P.stopAnim?.(0.2); void c; }, { quiet: true, wait: 0 });
      f.lift = 1; objective(null);
      yield* K.cross('passage', { at: 'passage', colour: 'white', out: ui.white > 0.9 ? 0 : 0.6, into: 1.6, then: () => { P.release?.(); K.stand(0, 0, L2.PASSAGE.z0 - 4, PI); try { orun()?.setState?.('whirl'); } catch { /* asleep */ } } });
    },
    // ------------------------------------------------------------ falling through light
    *passage(o) {
      const A = L2.PASSAGE; music('passage'); ui.controls(true); objective(null); setRoute([]); S.hasTarget = false; nimState('follow'); K.prepare('shore'); const h = tryDo(() => m('ride').start('passage')); let t = 0, z = P.pos.z, still = 0, cut = false, w = false;
      spawn(function* () { yield 1.6; if (!ui.did.has('ride')) ui.hint('ride'); yield 7; if (ui.prompt === 'ride') ui.hint(null); }());
      while (P.pos.z > A.white + 60 && !(h?.done) && t < 95) {
        yield; t += G.dt; if (!cut && P.pos.z < A.hush + 62) { cut = true; say('t01'); spawn(function* () { yield* until(() => P.pos.z < A.hush, 6); if (D.speaking === 't01') D.skip(); yield 0.9; say('t02'); }()); }
        still = z - P.pos.z > 0.01 ? 0 : still + G.dt; z = P.pos.z; if (still > 6) break; // nobody carries him: do not leave him hanging
      }
      if (!w) { w = true; ui.fade(1, 3.4, 'white'); } yield* until(() => P.pos.z < A.white - 8, 4.5); yield* until(() => !D.busy, 3); ui.hint(null);
      yield* K.cross('shore', { at: 'shore', out: 0, into: 0, then: () => { tryDo(() => m('ride').stop()); P.release?.(); K.stand(0, null, -2008, PI); } });
    },
    // ------------------------------------------------------------ the shore: an ocean where the sky should be
    *shore(o) {
      const f = F(), L = L2; S.cp2 ||= 'shore'; music('shore'); ui.controls(true); nimState('follow');
      if (!o.cont || S.cp2 === 'shore') yield* scene(function* () {
        P.playAnim?.('kneel', { hold: true, fade: 0 }); yield 0.2; X.shotOn(SH().wake); ui.fade(0, 3.2); let up = false; yield* rail(SH().wake, [], { during: t => { if (t > 1.6 && !up) { up = true; P.playAnim?.('wake', { fade: 0.4 }); } } });
        P.playAnim?.('look', { hold: true, fade: 0.8 }); let c = false; tryDo(() => fauna().sky?.pass?.()); yield* rail(SH().ocean, ['w01'], { lead: 3.2, tail: 1.2, during: t => { if (t > 1 && !c) { c = true; sound('reveal', { vol: 0.7 }); } } });
      }, () => { ui.fade(0, 0.8); P.stopAnim?.(0.4); if (G.cam) G.cam.pitch = -0.06; act('joy'); }, { quiet: true, wait: 0.1 });
      save(); act('joy'); const way = [...K.path([[0, -2016], [5, -2028], [-2, -2042]], 4), pt(-3, -2047.5, null, 2.6), H.lamp('t0'), H.plat('rim0'), pt(0, -2066, 5.7, 2.6, { air: true }), H.lamp('t1'), H.plat('rim2'), pt(-1.6, -2109, 5.7, 2.6, { air: true }), H.lamp('t2'), H.lamp('t3'), H.plat('rim4'), ...K.path([[-14, -2144], [-30, -2150]], 4), H.cap('an0'), H.plat('shelf0'), H.plat('shelf1'), H.plat('shelf2', 0.8), H.cap('an1'), H.plat('shelf3'), pt(25, -2177.5, null, 4), pt(L.FIRST_STATUE.x + 1.5, L.FIRST_STATUE.z + 4.5, null, 3.6)];
      setRoute(way); objective(P.pos.z > -2030 ? 'Walk toward the singing' : P.pos.z > -2130 ? 'Follow the lanterns' : 'Through the coral'); gaze(2.6, 0.5); let t = 0; const lost = K.rescue({ long: 100 });
      if (!o.cont) spawn(function* () { yield* until(() => P.pos.z < -2019, 14); say('w02', { stale: 12 }); tryDo(() => fauna().kin?.setState?.('play')); sound('nim_happy'); }());
      // ---- his kin are shy, and this is a game they play: three of them hide in the coral, and an open hand finds them. Then they light the lanterns for him. Whoever walks on is not kept
      if (P.pos.z > -2040 && !f.seen.kin) {
        f.seen.kin = true; const kin = fauna().kin, list = kin?.list || [], hid = [...HIDE], home = list.map(k => k.home.clone()), out = [false, false, false], marks = () => ui.stones(out.slice(), 'kin'), lamps = (G.tether?.lamps || []).filter(l => ['t0', 't1', 't2', 't3'].includes(l.id)); let i = -1, by = 0, k = 0;
        if (list.length === 3) {
          tryDo(() => { kin.setState('play'); list.forEach((q, n) => { q.home.set(...hid[n]); q.pos.copy(q.home); q.vel.set(0, 0, 0); }); for (const l of lamps) { l.life = 0; l.wakeK = 0; l.delay = -1; } }); marks(); objective('Find the little ones who hide');
          const got = n => { if (out[n]) return; out[n] = true; k++; marks(); list[n].sq = 1; i = -1; burst('bloom', v.copy(list[n].pos), { r: 0.4, color: [1, 0.8, 0.7] }); sound('nim_happy', { pos: v, vol: 1, rate: 1.05 + n * 0.12 }); act('joy'); ui.touch?.buzz?.(24); if (ui.prompt === 'call') ui.hint(null); }, off = ev.on('pulse', () => { let b = -1, bd = 8.5; for (let n = 0; n < 3; n++) if (!out[n]) { const d = flat(list[n].pos, P.pos); if (d < bd) { bd = d; b = n; } } if (b >= 0) got(b); });
          try {
            while (k < 3 && t < 80 && P.pos.z > -2050) {
              yield; t += G.dt; if (k >= 3) break; for (let n = 0; n < 3; n++) list[n].shy = out[n] ? 0 : 1; if (i < 0) { let bd = 1e9; for (let n = 0; n < 3; n++) if (!out[n]) { const d = flat(list[n].home, P.pos); if (d < bd) { bd = d; i = n; } } const h = list[i].home; setRoute([pt(h.x, h.z, null, 2.6)]); if (k) { gaze(1.8, 0.6, v.copy(h)); objective(k === 2 ? 'One is still hiding' : 'Two are still hiding'); } by = 0; }
              S.calls.length = 0; if (flat(list[i].home, P.pos) < 6.5) { S.calls.push(S.target); by += G.dt; if (by > 0.6 && !ui.prompt) { ui.did.delete('call'); ui.hint('call'); } if (by > 14) got(i); } else if (ui.prompt === 'call') { ui.hint(null); by = 0; }
            }
          } finally { off(); S.calls.length = 0; if (ui.prompt === 'call') ui.hint(null); list.forEach((q, n) => { q.home.copy(home[n]); q.shy = 0; }); ui.stones(null); let n = 0; for (const l of lamps) { l.wakeK = 0; l.delay = 0.5 + 0.5 * n++; } }
          if (k === 3) { objective(null); gaze(3, 0.9, v.set(lamps[0]?.x ?? 0, (lamps[0]?.y ?? 10), lamps[0]?.z ?? -2055)); yield 2.6; }
          setRoute(way); objective('Follow the lanterns'); t = 0;
        }
      }
      const gone = () => P.pos.z < -2172 && P.grounded && P.pos.y < 4;
      while (!gone()) {
        yield; t += G.dt; if (!S.inScene && P.pos.z < -2040 && P.pos.z > -2050 && P.grounded && S.objective !== 'Reach for the lantern') objective('Reach for the lantern'); else if (S.objective === 'Reach for the lantern' && P.pos.z < -2053) objective('Follow the lanterns');
        if (S.hung && once('w03')) { spawn(function* () { yield 1.4; say('w03', { stale: 10 }); }()); } if (P.pos.z < -2137 && S.objective === 'Follow the lanterns') objective('Through the coral');
        // nobody is kept at a lantern: after three falls it catches him, after five he is carried over
        lost.tick();
      }
      // ---- someone left a statue here
      objective(null); setRoute([way[way.length - 1]]); const st = L.FIRST_STATUE; gaze(2.6, 0.9, v.set(st.x, 1.6, st.z)); say('w04'); yield* until(() => flat(st, P.pos) < 6 && !D.speaking || flat(st, P.pos) < 3.2 || P.pos.z < -2196, 40); music(null);
      yield* scene(function* () { P.lookAt?.(v.set(st.x, 2.1, st.z)); act('fear'); yield* rail(SH().statue, [], { during: () => {} }); yield* rail(SH().grief, ['w05'], { lead: 0.5, tail: 1.2 }); }, () => { P.lookAt?.(null); f.statue0 = true; music('shore'); nimState('follow'); }, { quiet: true, wait: 1 }); ev.emit('statue-first'); save();
    },
    // ------------------------------------------------------------ three singing shells
    *shell(o) {
      const f = F(), L = L2, E = () => m('echo'), left = () => f.shells.filter(k => !k).length; S.cp2 = S.cp2 && L.checkpoint(S.cp2)?.beat === 'shell' ? S.cp2 : 'bay'; if (!o.cont) setRoute([pt(4, -2206, null, 5), pt(1, -2216, null, 6)]); const marks = () => ui.stones(f.shells.slice(), 'shell'); marks();
      if (!o.cont || !f.seen.nautilus) { objective('Follow the light'); yield* until(() => P.pos.z < -2203, 60); f.seen.nautilus = true; yield* scene(function* () { nimState('follow'); let c = false; yield* rail(SH().nautilus, ['u01'], { lead: 2.6, tail: 0.8, during: t => { if (!c && t > 0.8) { c = true; sound('shell_sing', { vol: 0.8 }); } } }); }, null, { quiet: true }); }
      if (left() === 3) say('u02'); save(); const shelf = (n, a = {}) => H.plat(n, 0.7, a);
      const route = i => { const s = L.SCALLOPS[i], end = pt(s.stand.x, s.stand.z, s.stand.y, 2.4, { air: i > 0, shell: i }); if (i === 0) return [pt(-20, -2224.5, null, 4), pt(-32, -2225.5, null, 3.4), end]; if (i === 1) return [pt(18, -2220.5, null, 4), pt(30, -2220.5, null, 3), shelf('col0'), shelf('col1'), shelf('col2'), shelf('col3', { r: 1.6 }), H.cap('an3'), shelf('colB', { r: 4 }), end];
        return P.pos.z < -2262 && P.pos.y > 3 && P.pos.y < 9 && Math.abs(P.pos.x) < 13 ? [H.cap('an4'), H.plat('colC', 0.5), end] : [pt(6, -2220, null, 4), shelf('reef0'), H.lamp('t5'), H.lamp('t6'), H.lamp('t7'), H.plat('colC', 0.5), end]; };
      const get = e => { const i = e?.id ?? e; if (!(i >= 0) || f.shells[i]) return; f.shells[i] = true; pend.push(i); }, pend = [], offs = [ev.on('shell', get)]; let cur = -1, near0 = 0, tt = 0, in4 = false; const lost = K.rescue({ long: 130 });
      try {
        tryDo(() => E().start());
        while (left() || pend.length) {
          if (pend.length) { pend.shift(); marks(); save(); const n = 3 - left() - pend.length; ui.hint(null); yield 1.1; if (n === 1) say('u03'); if (n === 2) say('u04'); if (n < 3) { cur = -1; } continue; }
          if (cur < 0 || f.shells[cur]) { let bd = 1e9; for (let i = 0; i < 3; i++) if (!f.shells[i]) { const s = L.SCALLOPS[i], d = flat(s, P.pos) + (i === 0 ? -12 : i === 2 ? 24 : 0) + Math.max(0, s.y - P.pos.y) * 2; if (d < bd) { bd = d; cur = i; } } setRoute(route(cur)); objective(['Answer the last singing shell', 'Two shells still wait for an answer', 'Answer the three singing shells'][left() - 1]); gaze(2.6, 0.8); near0 = tt = 0; in4 = false; }
          else { // another one is clearly nearer and he stands in it: that one, then
            const o2 = L.SCALLOPS.findIndex((s, i) => i !== cur && !f.shells[i] && flat(s, P.pos) < 9 && Math.abs(s.y - P.pos.y) < 3); if (o2 >= 0) { cur = o2; setRoute(route(cur)); near0 = tt = 0; } }
          if (cur === 2 && !in4 && P.grounded && P.pos.z < -2264 && P.pos.y > 3 && P.pos.y < 9) { in4 = true; setRoute(route(2)); } else if (in4 && P.pos.z > -2262) { in4 = false; setRoute(route(2)); }
          const s = L.SCALLOPS[cur], e = E().shells?.[cur], by = flat(s, P.pos) < 11 && Math.abs(P.pos.y - s.y) < 3.5; if (by) { near0 += G.dt; if (e?.state === 'listening' && !ui.did.has('echo') && !ui.prompt) ui.hint('echo'); } else { if (near0 > 0 && ui.prompt === 'echo') ui.hint(null); tt += G.dt; }
          S.echoAt = by ? cur : -1; if (near0 > 100) tryDo(() => E().finish(cur)); if (near0 > 104) get(cur); if (by) lost.t = 0; lost.tick(); yield;
        }
      } finally { for (const g of offs) g(); S.echoAt = -1; ui.hint(null); tryDo(() => E().stop()); }
      // ---- the ground hums
      objective(null); setRoute([]); K.prepare('flight'); yield* until(() => !D.busy, 4); yield* scene(function* () {
        ui.stones(null); music(null); tremor(0.5); sound('ooma_wake'); act('hide'); G.env && (G.env.awake = 1); ev.emit('ooma', 'wake'); f.wake = 1; tryDo(() => fauna().ooma?.wake?.()); yield* rail(SH().rise1, [], { during: t => { if (t > 1.5 && t < 5 && G.cam) G.cam.shake = Math.max(G.cam.shake, 0.35); if (t > 2.5 && !f.seen.elderMusic) { f.seen.elderMusic = true; music('elder'); } } }); yield* rail(SH().rise2, ['u05'], { lead: 0.8, tail: 0.8 });
      }, () => { f.wake = 1; D.metOoma = true; tryDo(() => { if (fauna().ooma?.state === 'sleep') fauna().ooma.wake({ instant: true }); }); if (G.env) G.env.awake = 1; music('elder'); nimState('follow'); }, { quiet: true, wait: 0 });
    },
    // ------------------------------------------------------------ Ooma
    *elder(o) {
      const f = F(), oo = () => fauna().ooma; D.metOoma = true; f.wake = 1; music('elder'); K.prepare('flight'); const held = o.cont && S.cp2 === 'hold'; if (!held) S.cp2 = 'elder'; save();
      if (!held) {
        const far = P.pos.z > -2340; if (far) { const s = L2.SHELL_PATH, right = P.pos.x > 16; setRoute(right ? [pt(40, -2312, null, 5), pt(16, -2332, null, 5), pt(0, -2349, null, 4), pt(0, -2362, null, 4), pt(0, -2373.6, 0.6, 2.6)] : [...(P.pos.y > 3 && Math.abs(P.pos.x) < 14 ? [pt(-8, -2262, 4, 4, { any: true }), pt(-26, -2250, null, 6)] : []), ...K.path(s.slice(3), 5), pt(0, -2362, null, 4), pt(0, -2373.6, 0.6, 2.6)]); } else setRoute([pt(0, -2360, null, 4), pt(0, -2373.6, 0.6, 2.6)]);
        objective('Go down to Ooma'); gaze(3, 0.6); let t = 0; if (P.pos.z > -2300) say('e01'); while (!(P.pos.z < -2368.5 && near({ x: 0, z: -2374 }, 7))) { yield; t += G.dt; if (t > 130 && P.grounded) { t = 60; carry(S.route[Math.min(S.route.length - 1, S.routeI + 1)]); } }
        // ---- she holds out her hands
        objective(null); const S0 = G.stages?.get('shore'), hl = S0?.solid?.('handL'), hr = S0?.solid?.('handR'), pl = L2.platform('handL'), pr = L2.platform('handR'); let raised = null;
        const raise = secs => { ev.emit('ooma', 'hands'); if (oo()?.raiseHands) { raised = tryDo(() => oo().raiseHands()); spawn(function* () { let k = 0; while (k < secs + 1) { k += G.dt; f.hands = Math.min(1, k / secs); yield; } }()); } else spawn(function* () { let k = 0; while (k < 1) { k = Math.min(1, k + G.dt / secs); f.hands = k; const e = k * k * (3 - 2 * k); for (const [c, p] of [[hl, pl], [hr, pr]]) if (c) { c.enabled = true; G.phys?.place?.(c, p.x, p.down + (p.y - p.down) * e, p.z); } yield; } }()); };
        yield* scene(function* () { const p = P.pos; if (!near({ x: 0, z: -2373 }, 3)) K.stand(0, 0.6, -2372.5, PI); P.playAnim?.('look', { hold: true, fade: 0.5 }); raise(4.6); sound('ooma_move'); tremor(0.35); void p; yield* rail(SH().hands, [], {}); }, () => { P.stopAnim?.(0.3); if (f.hands < 1 && !raised) { /* the coroutine goes on */ } }, { quiet: true, wait: 1 });
        setRoute([pt(0, -2375, 0.6, 2.4), H.plat('handL', 0.6), H.plat('handR', 0.5)]); objective('Climb into her hands'); t = 0; const on = () => P.grounded && near(pr, pr.r - 0.6) && P.pos.y > 2.6; yield* until(on, 60); if (!on()) K.stand(pr.x, pr.y, pr.z, PI);
        // ---- lifted to her face
        objective(null); setRoute([]); const A = O.hold, a0 = new V3(pr.x, pr.y, pr.z), dx = P.pos.x - pr.x, dz = P.pos.z - pr.z; let k = 0, own = !oo()?.liftUp, h = null;
        yield* scene(function* () {
          nimState('follow'); act('joy'); ev.emit('ooma', 'lift'); sound('ooma_move', { rate: 0.9 }); P.playAnim?.('look', { hold: true, fade: 0.6 }); h = own ? null : tryDo(() => oo().liftUp());
          P.drive((dt, p) => { k = Math.min(1, k + dt / A.secs); const e = k * k * (3 - 2 * k); f.hold = e; if (own) { v.set(a0.x + (A.x - a0.x) * e, a0.y + (A.y - a0.y) * (e * e * 0.35 + e * 0.65), a0.z + (A.z - a0.z) * e); if (hr) G.phys?.place?.(hr, v.x, v.y, v.z); p.pos.set(v.x + dx * 0.5, v.y, v.z + dz * 0.5); } else if (hr) p.pos.set(hr.x + dx * (1 - e * 0.5), hr.y1 + 0.01, hr.z + dz * (1 - e * 0.5)); p.vel.set(0, 0, 0); p.facing += Math.atan2(Math.sin(PI - p.facing), Math.cos(PI - p.facing)) * Math.min(1, dt * 2); }, { pose: 'stand' });
          yield* rail(SH().carry, ['e02', 'o04'], { lead: 1.4, tail: 0.6 }); yield* until(() => k >= 1, 3);
        }, () => { P.stopAnim?.(0.3); if (own && hr) G.phys?.place?.(hr, A.x, A.y, A.z); else if (h && !h.done) tryDo(() => oo().lift?.(1)); P.release?.({ vx: 0, vy: 0, vz: 0, grounded: true }); f.hold = 1; K.stand(A.x, A.y, A.z + 1, PI); }, { quiet: true });
      } else { f.hands = f.hold = 1; if (oo()?.raiseHands) { tryDo(() => oo().hands?.(1)); tryDo(() => oo().lift?.(1)); } else { const hr = G.stages?.get('shore')?.solid?.('handR'); if (hr) { hr.enabled = true; G.phys?.place?.(hr, O.hold.x, O.hold.y, O.hold.z); } } K.stand(O.hold.x, O.hold.y, O.hold.z + 1, PI); }
      // ---- what fell
      const A = O.hold; S.cp2 = 'hold'; f.hold = 1; save(); ev.emit('ooma', 'talk'); tryDo(() => oo()?.setState?.('talk')); const look = () => P.lookAt?.(SH().face());
      if (!f.seen.told) yield* scene(function* () { yield* cover('e03', [[() => SH().ooma(0)], [SH().pair, 1]], { lead: 0.6, tail: 0.5, during: look }); yield* rail(SH().sad, ['e04'], { lead: 0.2, tail: 0.3, during: look }); yield* rail(SH().up, ['o05'], { lead: 0.5, tail: 0.6, during: look }); }, () => { f.seen.told = true; P.lookAt?.(null); if (G.cam) { G.cam.yaw = PI + 0.1; G.cam.pitch = -0.28; } }, {});
      // ---- ask her, in your own time
      if (once('e05')) { say('e05'); if (G.cam) gazeUp(5); }
      const Q = [['q4', 'Are they gone?', 'a4'], ['q5', 'What was it that fell?', 'a5'], ['q6', 'Why did you come to us?', 'a6']], asked = new Set(); let c = null, idle = 0; objective('Ask what you came to ask'); G.cam?.ease?.({ want: 4.2, height: 1.5, fov: 56, side: 0.95 }, 1.4);
      while (asked.size < 3) {
        look(); if (P.pos.y < A.y - 4) K.stand(A.x, A.y, A.z + 1, PI); if (!c && !D.busy) { c = ui.choice([...Q.filter(q => !asked.has(q[0])).map(q => ({ id: q[0], label: q[1] })), ...(asked.size ? [{ id: 'go', label: 'I am ready', quiet: true }] : [])], true); idle = 0; } idle += D.busy ? 0 : G.dt; if (idle > 45) break;
        if (c?.done) { if (c.value === 'go') break; const q = Q.find(k => k[0] === c.value); c = null; asked.add(q[0]); D.say(q[0], { prio: 3 }); D.say(q[2], { prio: 3 }); gaze(3, 0.6, SH().face()); if (asked.size === 3) yield* until(() => !D.busy, 40); } yield;
      }
      ui.clearChoice(); objective(null); G.cam?.ease?.(X.FOLLOW, 1.6); yield* until(() => !D.busy, 14); P.lookAt?.(null);
      // ---- Isura comes down out of the ocean
      const is = () => fauna().isura; ev.emit('isura', 'come'); let come = tryDo(() => is()?.come?.()); if (!come) tryDo(() => is()?.setState?.('come')); sound('isura_call_1'); say('e06');
      if (once('isura')) { yield* until(() => fauna().isura?.pos && fauna().isura.pos.y < A.y + 34, 4.5); yield* scene(function* () { act('joy'); yield* rail(() => ({ ...SH().come(), dur: 5.6 }), [], { lead: 0, tail: 0 }); }, null, { wait: 0 }); }
      const M = L2.ISURA_MOUNT, edge = pt(A.x + 3.9, A.z + 0.4, A.y, 2.2); setRoute([edge]); S.target.set(M.x, A.y + 1.3, M.z); objective('Go to Isura'); say('e07'); let t = 0; while (!(P.pos.x > A.x + 2.6 && P.grounded && t > 1.2 && (!come || come.done || t > 7)) && t < 45) { t += G.dt; if (P.pos.y < A.y - 4) K.stand(A.x, A.y, A.z + 1, PI); yield; } objective(null); setRoute([]); yield* until(() => !D.busy, 7); tryDo(() => is()?.setState?.('wait'));
    },
    // ------------------------------------------------------------ the ride
    *flight(o) {
      const FL = L2.FLIGHT, R = () => m('ride'), f = F(), sAt = () => G.ride ? G.ride.s : L2.RAIL.near(P.pos.x, P.pos.y, P.pos.z); f.hold = 1; tryDo(() => { if (o.first && o.cont) fauna().ooma?.lift?.(1); }); S.cp2 = 'flight'; music('flight'); ui.controls(true); setRoute([]); K.prepare('flight'); if (!o.cont) save(); ev.emit('isura', 'mount'); tryDo(() => fauna().ooma?.setState?.('farewell')); nimState('follow');
      const there = G.stages?.now === 'flight', h = tryDo(() => R().start('flight', there ? { s: FL.curtain } : undefined)) || { done: true, short: true };
      spawn(function* () { yield 2.4; say('k01'); yield 2.6; if (!ui.did.has('ride')) ui.hint('ride'); yield* until(() => ui.did.has('ride'), 8); if (ui.prompt === 'ride') ui.hint(null); yield 2; if (!ui.did.has('surge')) ui.hint('surge'); yield 6; if (ui.prompt === 'surge') ui.hint(null); }());
      if (!there) { if (!h.short) yield* until(() => sAt() >= FL.curtain - 26, 34); yield ui.fade(1, 1.0, 'white'); if (!h.short) yield* until(() => sAt() >= FL.curtain - 2, 4); const c = L2.RAIL.at(FL.curtain, q0); yield* K.reach('flight', h.short ? { at: [c.x, c.y, c.z] } : {}, 'white'); ui.fade(0, 1.6); }
      K.prepare('ash'); let t = 0; const said = {}, line = (id, s) => { if (!said[id] && sAt() > s) { said[id] = 1; say(id, { stale: 9 }); } }, end = L2.RAIL.len; let last = sAt(), still = 0;
      while (!(h.done && !h.short) && sAt() < end - 12 && t < 210) { yield; t += G.dt; line('k02', FL.climb - 20); line('k03', FL.grey - 30); line('k04', FL.grey + 30); line('k05', FL.grey + 120); const s = sAt(); still = s > last + 0.01 ? 0 : still + G.dt; last = s; if (still > 8) break; }
      ui.hint(null); ui.fade(1, 1.8, 'black'); yield* until(() => !D.busy, 4); yield 0.6; tryDo(() => R().stop()); yield* K.cross('ash', { at: 'ash', colour: 'black', out: 0.3, into: 0, then: () => { P.release?.(); K.stand(0, null, -4406, PI); } });
    },
  };
  function gazeUp(s) { G.cam?.gaze?.(K.shots.face(), s, 0.7); }
  function setRift1() { X.setRift(1, 2); }
  function carry(q) { K.carry(q); }
}
