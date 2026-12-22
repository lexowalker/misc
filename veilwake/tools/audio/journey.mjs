// node tools/audio/journey.mjs : walks the beats of chapters two and three through G.audio alone. Prints cue, ambience, decoded memory and kept files a beat, and checks stand-ins, once-only cues and the far start.
import { open } from '../lib.mjs';
const SKIP = 'skip=world/,vfx,actors,story,ui/,post,sky,camera,input,far/,stages'; let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const A = await open({ query: `manual&dev&start=offer&${SKIP}` });
const r = await A.p.evaluate(async () => {
  const G = window.__vw.G, a = G.audio, wait = ms => new Promise(f => setTimeout(f, ms)), F = await import('/src/audio/far.js'), man = (await G.assets.manifest()).audio, R = { beats: [], miss: [], peakMB: 0 };
  a.unlock(); await wait(800); const an = a._.S.ctx.createAnalyser(); an.fftSize = 2048; a._.master.connect(an); const buf = new Float32Array(2048); let pk = 0; setInterval(() => { an.getFloatTimeDomainData(buf); for (const v of buf) pk = Math.max(pk, Math.abs(v)); R.peakMB = Math.max(R.peakMB, a.state.bufferMB + a.state.roomMB); }, 30);
  for (const b of ['offer', 'passage', 'shore', 'shell', 'elder', 'flight', 'ash', 'hearts', 'sun', 'homeward', 'dawn']) {
    pk = 0; G.ev.emit('beat', b); G.ev.emit('zone', b === 'sun' ? 'husk' : b === 'offer' || b === 'dawn' ? 'sanctum' : b === 'homeward' ? 'flight' : b); await wait(3300);
    const z = F.BEAT_ZONE[b], ids = F.WARM[z]; let k = 0; for (const id of ids) { if (id.endsWith('_loop') || id === 'wind_ride') a.loop(id, true, { vol: .6 }); else a.play(id, { vol: .6 }); await wait(140); if (a.state.live || a.state.loops.length) k++; }
    const s = a.state; for (const id of s.loops) a.loop(id, false); R.beats.push([b, s.cue, s.deck?.cue, s.amb, s.bufferMB, s.roomMB, s.kept, k + '/' + ids.length, +pk.toFixed(2)]);
  }
  a.music('sun_full', { fade: .3 }); await wait(1200); R.full = a.state.deck; a.music('dawn', { fade: .3 }); await wait(1500); const d = a._.decks.find(x => x.el.currentTime > .3 && !x.el.paused && x.v > .5); if (d) d.el.currentTime = d.el.duration - 1.2; await wait(3500); R.after = [a.state.cue, a.state.deck];
  for (const z in F.VOICES) for (const id of F.VOICES[z].split(' ')) if (id && !man[id]) R.miss.push(id); for (const t of ['DEF', 'LDEF']) for (const id in F[t]) if (!man[id] && !man[id + '_1']) R.miss.push(id); for (const c in F.CUES) if (!man['mus_' + c]) R.miss.push('mus_' + c);
  R.failed = a.state.failed; return R; });
for (const b of r.beats) console.log('     ' + b.join('  ')); ok(r.beats.every(b => b[2] || b[1] === 'ash' || b[0] === 'ash'), 'every beat has music (own or borrowed)'); ok(r.beats.every(b => b[8] < 1), 'no clipping'); ok(r.peakMB < 60, `decoded sound and reverbs peak at ${r.peakMB.toFixed(1)} MB`);
console.log('     sun_full', JSON.stringify(r.full), 'after dawn', JSON.stringify(r.after)); ok(r.after[0] === 'offer', 'dawn hands over to offer'); console.log('     missing files:', r.miss.join(' ') || 'none', '| notes', JSON.stringify(r.failed)); await A.close(); console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
