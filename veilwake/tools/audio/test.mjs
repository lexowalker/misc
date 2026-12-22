// node tools/audio/test.mjs [--voices] : headless check of G.audio. Decodes every file, plays every id, times voice(), forces a music loop, checks mute mode.
// --voices plays every line in real time (about five minutes). World modules are skipped, so this only exercises the audio engine.
import { open } from '../lib.mjs';
const SKIP = 'skip=world/,vfx,actors,story,ui/,post,sky,camera,input', all = process.argv.includes('--voices'); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const A = await open({ query: `manual&dev&${SKIP}` });
const r = await A.p.evaluate(async all => {
  const G = window.__vw.G, a = G.audio, wait = ms => new Promise(f => setTimeout(f, ms)), man = (await G.assets.manifest()).audio, R = { decode: [], voice: [], env: [] };
  a.play('jump'); a.unlock(); await wait(600); R.state0 = a.state; const ctx = a._.S.ctx;
  // meter on the master output
  const an = ctx.createAnalyser(); an.fftSize = 2048; a._.master.connect(an); const buf = new Float32Array(2048), rms = () => { an.getFloatTimeDomainData(buf); let s = 0, p = 0; for (const v of buf) { s += v * v; p = Math.max(p, Math.abs(v)); } return [Math.sqrt(s / 2048), p]; };
  for (const id in man) { if (id.startsWith('mus_')) { // whole tracks are decoded once here through a low rate context, as the last resort path does
      try { const o = new OfflineAudioContext(2, 1, 24000), b = await o.decodeAudioData(await (await fetch('./assets/audio/' + man[id].file)).arrayBuffer()); R.decode.push([id, b.duration, man[id].dur, 1]); } catch (e) { R.decode.push([id, 0, man[id].dur, 0]); } continue; }
    const b = await a._.buffer(id); let p = 0; if (b) { const d = b.getChannelData(0); for (let i = 0; i < d.length; i += 7) p = Math.max(p, Math.abs(d[i])); } R.decode.push([id, b?.duration || 0, man[id].dur, p]); }
  R.buffers = a.state;
  // every sfx once through the public call, with a position on every other one
  let k = 0, peak = 0; R.played = 0; a.music(null, { fade: .05 }); await wait(300); for (const id in man) if (!/^mus_|^amb_|_loop$|^[a-z]\d\d?$/.test(id)) { a.play(id, { vol: .7, pos: k++ % 2 ? { x: 4, y: 1, z: 0 } : null }); await wait(130); if (a.state.live) R.played++; peak = Math.max(peak, rms()[1]); } R.sfxN = k; R.peak = peak;
  for (const id of ['ui', 'gate', 'colossus', 'colossus_answer', 'answer', 'column', 'fray_hit', 'orun_still', 'reveal', 'nim_fear', 'nim_come', 'nim_awe']) { a.play(id, { vol: .1 }); await wait(120); } a.play('nonsense'); a.loop('glide_loop', true); await wait(300); R.loops = a.state.loops; a.loop('glide_loop', false);
  await wait(1500);
  for (const id of all ? Object.keys(man).filter(i => /^[a-z]\d\d?$/.test(i)) : ['h01', 'q1', 'z01', 'g03']) { const t = performance.now(); let top = 0; const iv = setInterval(() => { top = Math.max(top, rms()[1]); }, 40); const v = await a.voice(id); clearInterval(iv); R.voice.push([id, (performance.now() - t) / 1000, man[id].dur, v, top]); }
  { const t = performance.now(); R.missing = [await a.voice('zz9'), performance.now() - t]; }
  { const t = performance.now(), p = a.voice('q2'); await wait(700); a.pause(true); await wait(1000); a.pause(false); await p; R.paused = [(performance.now() - t) / 1000, man.q2.dur + 1]; }
  { const t = performance.now(), p = a.voice('n03'); await wait(500); a.stopVoice(); await p; R.stopped = performance.now() - t; }
  // music: start, crossfade, forced loop
  const curve = async (n, gap) => { const o = []; for (let i = 0; i < n; i++) { o.push(+(20 * Math.log10(rms()[0] + 1e-6)).toFixed(0)); await wait(gap); } return o; };
  a.amb(null); await wait(200); a.music('sanctum', { fade: .5 }); await wait(2500); R.m1 = a.state.deck; a.music('isles', { fade: 1 }); await wait(2200); R.m2 = a.state.deck; R.volA = a._.decks.map(d => +d.v.toFixed(2));
  const L = (await import('/src/audio/tables.js')).LOOPS.isles[1], d0 = a._.decks.find(d => d.cue === 'isles'); d0.el.currentTime = L - 1.5; await wait(200); R.env = await curve(60, 80); R.m3 = a.state.deck; R.swapped = a._.decks.find(d => d.el.currentTime < 20 && !d.el.paused) !== d0; R.L = L;
  // duck
  const du = async () => { let s = 0; for (let i = 0; i < 20; i++) { s += rms()[0] ** 2; await wait(50); } return Math.sqrt(s / 20); }; const hi = await du(); a.duck(true); await wait(500); const lo = await du(); a.duck(false); R.duck = 20 * Math.log10(lo / hi);
  R.end = a.state; return R; }, all);
for (const [id, d, m, p] of r.decode) if (!(d > 0) || Math.abs(d - m) > .12 || !(p > .02)) ok(false, `decode ${id} dur ${d.toFixed(2)} manifest ${m} peak ${p}`); ok(r.decode.length > 0, `${r.decode.length} files decoded`);
ok(r.state0.ctx === 'running', 'context running after unlock'); ok(r.played === r.sfxN, `sfx started ${r.played}/${r.sfxN}, highest output peak ${r.peak.toFixed(2)}`); ok(r.peak < 1, 'no clipping at the output'); ok(r.loops.includes('glide_loop'), 'loop on');
for (const [id, t, d, v, top] of r.voice) ok(Math.abs(t - d) < .45 && top > .05, `voice ${id} resolved after ${t.toFixed(2)}s, file ${d}s, returned ${(+v).toFixed(2)}, output peak ${top.toFixed(2)}`);
ok(r.missing[0] === null && r.missing[1] < 100, 'missing voice resolves null at once'); ok(Math.abs(r.paused[0] - r.paused[1]) < .5, `pause holds the line: ${r.paused.map(v => v.toFixed(2))}`); ok(r.stopped < 700, 'stopVoice resolves');
ok(r.m1?.mode === 'graph' && r.m1.t > 1, 'music deck ' + JSON.stringify(r.m1)); ok(r.m2?.cue === 'isles' && r.m2.v > .95, 'crossfade ' + JSON.stringify(r.m2) + ' decks ' + r.volA); ok(r.swapped && r.m3.t < 20, 'looped onto the other deck ' + JSON.stringify(r.m3)); console.log('     output dB through the loop:', r.env.join(' ')); ok(Math.min(...r.env) > -60, 'no hole in the loop');
ok(r.duck < -3, `duck ${r.duck.toFixed(1)} dB (program material moves, nominal -7)`); console.log('     buffers', r.buffers.bufferMB, 'MB in', r.buffers.buffers, '| engine notes', JSON.stringify(r.end.failed), '| page errors', JSON.stringify(await A.p.evaluate(() => window.__vw.errors)).slice(0, 600)); await A.close();
const B = await open({ query: `manual&dev&mute&${SKIP}` }); const q = await B.p.evaluate(async () => { const a = window.__vw.G.audio; a.unlock(); a.play('jump'); a.music('fen'); a.amb('fen'); const t = performance.now(); await a.voice('q1'); return [(performance.now() - t) / 1000, a.state.ctx, a.duration('q1')]; }); ok(q[1] === 'none' && Math.abs(q[0] - q[2]) < .2, `mute: no context, voice resolves after ${q[0].toFixed(2)}s of ${q[2]}`); await B.close();
console.log(bad ? `${bad} FAILED` : 'ALL PASS'); process.exit(bad ? 1 : 0);
