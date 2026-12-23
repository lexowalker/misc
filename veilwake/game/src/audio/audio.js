// G.audio: WebAudio engine. Buses music, amb, sfx, voice -> compressor -> master. Music streams through two <audio> decks, everything else is AudioBuffers.
// Emits nothing, throws nothing. Promises from voice() always resolve. See docs/API.md for the contract.
import { LOOPS } from './tables.js';
import * as FAR from './far.js'; // chapters two and three: cues, zones, spaces, levels, stand-ins
const DIR = './assets/audio/', CUES = { title: 'gloam', gloam: 'gloam', fen: 'fen', isles: 'isles', sanctum: 'sanctum', finale: 'finale', ...FAR.CUES }; // cue -> reverb space
const ZONE_CUE = { gloam: 'gloam', pass: 'gloam', fen: 'fen', isles: 'isles', sanctum: 'sanctum', ...FAR.ZONE_CUE }, BEAT_ZONE = { title: 'gloam', intro: 'gloam', gloam: 'gloam', nim: 'gloam', pass: 'pass', fen: 'fen', lift: 'fen', isles: 'isles', sage: 'sanctum', finale: 'finale', end: 'finale', ...FAR.BEAT_ZONE };
const ZONE_AMB = { gloam: 'gloam', pass: 'gloam', fen: 'fen', isles: 'isles', sanctum: 'sanctum', finale: 'isles', ...FAR.ZONE_AMB };
// names used elsewhere in the game -> file ids
const ALIAS = { ui: 'ui_choice', tap: 'ui_tap', gate: 'rift_open', colossus: 'colossus_voice_1', colossus_answer: 'colossus_voice_2', answer: 'stone_wake_3', column: 'attune', fray_hit: 'attune_hit', frayhit: 'attune_hit', orun_still: 'respawn', stone: 'stone_wake_1',
  nim_fear: 'nim_scared', nim_come: 'nim_call', nim_awe: 'nim_curious', step: 'step_soft', land: 'land_soft', stone_wake: 'stone_wake_1', colossus_voice: 'colossus_voice_1', splash: 'step_water', ...FAR.ALIAS };
const VARIANTS = { step_soft: 3, step_stone: 2, step_water: 2, ...FAR.VARIANTS };
// id: [volume, hearing range m, reverb send, random pitch]
const DEF = { step_soft: [.34, 14, .05, .09], step_stone: [.4, 14, .16, .08], step_water: [.42, 16, .12, .09], jump: [.5, 14, .08, .05], double_jump: [.6, 16, .16, .05], land_soft: [.5, 14, .08, .07], land_heavy: [.7, 18, .14, .05], bounce: [.8, 24, .25, .03],
  attune: [.72, 40, .3, .02], attune_hit: [.55, 30, .3, .05], stone_wake_1: [.8, 160, .4, 0], stone_wake_2: [.8, 160, .4, 0], stone_wake_3: [.85, 160, .4, 0], lantern: [.55, 22, .2, .06], mote: [.45, 24, .25, 0], fray: [.7, 26, .3, .06], reveal: [.75, 90, .3, 0],
  nim_curious: [.6, 26, .22, .06], nim_happy: [.6, 26, .22, .06], nim_scared: [.5, 26, .22, .06], nim_call: [.7, 40, .3, .04], manta_call: [.6, 90, .4, .08], strider_low: [.5, 70, .3, .1], tremor: [.85, 400, .2, .04], rift_open: [.85, 400, .2, 0],
  colossus_voice_1: [.75, 400, .25, 0], colossus_voice_2: [.6, 400, .25, 0], colossus_step: [1, 300, .3, .06], respawn: [.6, 30, .2, .02], ui_tap: [.5, 9, 0, .02], ui_choice: [.6, 9, .05, .02], ...FAR.DEF };
const LDEF = { glide_loop: [.5, 20], fray_loop: [.5, 14], whirl_loop: [.6, 22], portal_loop: [.75, 150], column_loop: [.7, 34], ...FAR.LDEF };
const FALL = [.6, 40, .15, .04], LIMIT = 16, DUCK = .447, BUS = { music: .6, amb: .55, sfx: .8, voice: 1 }, BUDGET = 46e6;
const SPACES = { gloam: [1.1, 2600, .012, .5], pass: [2.0, 3200, .02, .8], fen: [2.4, 3600, .045, .6], isles: [3.4, 2400, .07, .7], sanctum: [2.9, 4200, .025, .9], finale: [3.8, 3000, .05, .85], ...FAR.SPACES }; // seconds, tone Hz, pre-delay, wet
const WARM = { any: ['step_soft_1', 'step_soft_2', 'step_soft_3', 'step_stone_1', 'step_stone_2', 'jump', 'double_jump', 'land_soft', 'land_heavy', 'attune', 'mote', 'respawn', 'ui_choice', 'glide_loop'],
  gloam: ['lantern', 'nim_scared', 'nim_curious', 'nim_happy', 'nim_call', 'tremor'], pass: ['reveal', 'nim_call'], fen: ['step_water_1', 'step_water_2', 'bounce', 'stone_wake_1', 'stone_wake_2', 'stone_wake_3', 'manta_call', 'strider_low', 'nim_call', 'fray', 'column_loop'],
  isles: ['fray', 'fray_loop', 'tremor', 'attune_hit'], sanctum: ['whirl_loop', 'portal_loop', 'tremor'], finale: ['rift_open', 'colossus_voice_1', 'colossus_voice_2', 'colossus_step', 'portal_loop', 'stone_wake_3'], ...FAR.WARM };
const VOICES = { gloam: 'n01 n02 n03 n04 h01 g01 g02 h02 g03 g04 h03 g05', pass: 'g05 h04 f01 f02', fen: 'h04 f01 f02 f03 f04 f05 f06', isles: 'f06 i01 i02', sanctum: 's01 s02 s03 q1 a1 q2 a2 q3 a3 s04 s05', finale: 'z01 z02 h08 z03 z04 z05', ...FAR.VOICES };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, now = () => performance.now() / 1000, est = 3;

export async function init(G) {
  const mute = !!G.params?.mute, base = f => new URL(DIR + f, document.baseURI).href;
  let man = {}; try { man = (await G.assets?.manifest?.())?.audio || {}; } catch { /* no manifest */ }
  if (!Object.keys(man).length) try { man = (await (await fetch('./assets/manifest.json')).json()).audio || {}; } catch { /* still none */ }
  const S = { ctx: null, unlocked: false, vol: 1, cue: null, zone: 'gloam', ambZone: null, ducked: false, speaking: null, held: false, cueAt: -99, ambAt: -99, failed: [], log: null };
  const safe = f => (...a) => { try { return f(...a); } catch (e) { if (S.failed.length < 40) S.failed.push(String(e?.message || e)); return undefined; } };
  const dur = id => man[id]?.dur || 0, has = id => !!man[id], stand = (id, pre = '') => { let k = id; for (let i = 0; i < 4 && k && !has(pre + k); i++) k = FAR.STAND[pre + k]; return k && has(pre + k) ? k : null; }; // a missing file borrows a relative

  // ---------- files: compressed bytes are kept (small), decoded buffers are a budgeted LRU ----------
  const bytes = new Map(), bufs = new Map(); let held = 0, jobs = 0, warmTok = 0; const waiting = [];
  function slot(id, f, urgent) { return new Promise((r, j) => { const go = () => { jobs++; f().then(r, j).finally(() => { jobs--; if (jobs < 4) waiting.shift()?.(); }); }; go.id = id; jobs < 4 || urgent ? go() : waiting.push(go); }); }
  function fetchBytes(id, urgent) { // urgent (a line about to be spoken) jumps the queue
    if (urgent) { const i = waiting.findIndex(g => g.id === id); if (i >= 0) waiting.splice(i, 1)[0](); }
    if (!bytes.has(id)) bytes.set(id, slot(id, async () => { const r = await fetch(base(man[id]?.file || id + '.mp3')); if (!r.ok) throw new Error('http ' + r.status + ' ' + id); return r.arrayBuffer(); }, urgent).catch(e => { bytes.delete(id); S.failed.push(String(e.message)); return null; }));
    return bytes.get(id);
  }
  function decode(ctx, ab) { return new Promise((r, j) => { const p = ctx.decodeAudioData(ab, r, j); p?.catch?.(j); }); }
  function buffer(id, urgent) {
    let e = bufs.get(id); if (e) { e.used = now(); if (urgent && !e.b) fetchBytes(id, true); return e.p; } if (!S.ctx || !has(id)) return Promise.resolve(null);
    e = { b: null, used: now(), playing: 0, size: 0, p: null }; bufs.set(id, e);
    e.p = fetchBytes(id, urgent).then(ab => ab && S.ctx ? decode(S.ctx, ab.slice(0)) : null).then(b => { if (!b) { bufs.delete(id); return null; } e.b = b; e.size = b.length * b.numberOfChannels * 4; held += e.size; trim(id); return b; }).catch(x => { bufs.delete(id); S.failed.push('decode ' + id + ' ' + (x?.message || x)); return null; });
    return e.p;
  }
  function drop(id) { const e = bufs.get(id); if (e?.b && !e.playing) { held -= e.size; bufs.delete(id); } }
  function trim(keep) { while (held > BUDGET) { let o = null, k = null; for (const [id, e] of bufs) if (id !== keep && e.b && !e.playing && (!o || e.used < o.used)) { o = e; k = id; } if (!k) return; drop(k); } }
  // Compressed bytes and decoded buffers of zones that lie behind are let go: only the current zone, its neighbours and the everyday sounds stay.
  const zoneIds = z => [...(WARM[z] || []), ...(VOICES[z] || '').split(' '), 'amb_' + (ZONE_AMB[z] || z), 'mus_' + (ZONE_CUE[z] || z)];
  function release(zone) {
    const i = FAR.ORDER.indexOf(zone); if (i < 0) return; const keep = new Set(WARM.any); for (let k = Math.max(0, i - 1); k < Math.min(FAR.ORDER.length, i + 3); k++) for (const id of zoneIds(FAR.ORDER[k])) keep.add(id); if (S.cue) keep.add('mus_' + S.cue);
    for (const id of [...bytes.keys()]) if (!keep.has(id)) bytes.delete(id); for (const id of [...bufs.keys()]) if (!keep.has(id)) drop(id);
    for (const [z, r] of rooms) if (!r.on && !r.wired && !near(z, zone)) rooms.delete(z); for (const z of [...cooked.keys()]) if (!near(z, zone)) cooked.delete(z); setTimeout(cook, 300); setTimeout(furnish, 900);
  }
  const near = (z, zone) => { const i = FAR.ORDER.indexOf(zone), n = FAR.ORDER.map((o, k) => FAR.HOME_SPACE[o] || o); return i < 0 ? !FAR.SPACES[z] : n.slice(Math.max(0, i - 1), i + 2).includes(z); };
  function prefetch(zone) { zone = FAR.NAME[zone] || zone; if (mute || !zone) return Promise.resolve(0); const ids = zoneIds(zone).filter(has); return Promise.all(ids.map(id => fetchBytes(id))).then(a => a.filter(Boolean).length); }
  function warm(zone) {
    if (mute) return; const ids = [...WARM.any, ...(WARM[zone] || [])], v = (VOICES[zone] || '').split(' ');
    for (const id of [...v, ...ids]) if (has(id)) fetchBytes(id);
    if (S.ctx) { const my = ++warmTok, list = [...v.slice(0, 3), ...ids].filter(has); (async () => { for (const id of list) { if (my !== warmTok) return; await buffer(id); } })(); } // one decode at a time leaves room for urgent ones
    const cue = ZONE_CUE[zone] || zone; if (has('mus_' + cue) && cue !== S.cue && !urls.has(cue)) fetchBytes('mus_' + cue);
    const n = FAR.ORDER[FAR.ORDER.indexOf(zone) + 1]; if (FAR.ORDER.includes(zone)) { release(zone); if (n) setTimeout(safe(() => prefetch(n)), 6000); }
  }

  // ---------- graph ----------
  let master, comp, duck, bus = {}, sendIn, space = null, dry;
  const ramp = (p, v, tc = .1) => { const t = S.ctx.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.setTargetAtTime(v, t, Math.max(.005, tc)); };
  const node = (v, to) => { const g = S.ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  function build() {
    const c = S.ctx; master = node(S.vol, c.destination); comp = c.createDynamicsCompressor(); comp.threshold.value = -15; comp.knee.value = 18; comp.ratio.value = 3; comp.attack.value = .008; comp.release.value = .28; comp.connect(master);
    dry = node(1, comp); duck = node(1, comp); bus = { music: node(BUS.music, duck), amb: node(BUS.amb, duck), sfx: node(BUS.sfx, dry), voice: node(BUS.voice, comp) }; sendIn = node(1);
  }
  const rooms = new Map(), cooked = new Map(), SR = 48000; let cooking = null;
  function* impulse([sec, tone, pre]) { // generated impulse: decaying noise, darker with time, a few early taps. Pauses every 4096 samples so it can be made in slices
    const sr = SR, n = Math.floor(sec * sr), p = Math.floor(pre * sr), b = [new Float32Array(n + p), new Float32Array(n + p)];
    for (let ch = 0; ch < 2; ch++) { const d = b[ch]; let y = 0, z = 0; for (let i = 0; i < n; i++) { if (!(i & 4095)) yield; const t = i / n, a = 1 - Math.exp(-6.283 * tone * (1 - .7 * t) / sr); y += a * ((Math.random() * 2 - 1) - y); z += .015 * (y - z); d[p + i] = (y - z) * Math.exp(-6.9 * t) * Math.min(1, i / (sr * .02)); }
      for (let k = 0; k < 5; k++) { const i = p + Math.floor(sr * (.011 + .017 * k * (1 + .23 * ch))); if (i < d.length) d[i] += (k % 2 ? -.5 : .5) / (k + 1); } }
    return b;
  }
  function cookNow(z) { const g = impulse(SPACES[z]); for (;;) { const r = g.next(); if (r.done) return r.value; } }
  function cook() { // about 2 ms at a time while the title is up
    if (!cooking) { const z = Object.keys(SPACES).find(k => !cooked.has(k) && !rooms.has(k) && near(k, S.zone)); if (!z) return; cooking = { z, g: impulse(SPACES[z]) }; }
    const t = performance.now(); while (performance.now() - t < 1.6) { const r = cooking.g.next(); if (r.done) { if (!rooms.has(cooking.z)) cooked.set(cooking.z, r.value); cooking = null; break; } } setTimeout(cook, 12);
  }
  // Every space owns a convolver that is loaded once, during the title fade. Crossing a border afterwards only connects a node and moves two gains.
  function room(z) { let r = rooms.get(z); if (r) return r; const c = S.ctx, k = cooked.get(z) || cookNow(z), b = c.createBuffer(2, k[0].length, c.sampleRate); b.copyToChannel(k[0], 0); b.copyToChannel(k[1], 1); cooked.delete(z); const conv = c.createConvolver(); conv.normalize = true; conv.buffer = b; r = { conv, g: node(0, dry), on: false, wired: false, t: 0 }; conv.connect(r.g); rooms.set(z, r); return r; }
  function setSpace(z) {
    z = SPACES[z] ? z : FAR.HOME_SPACE[z] || z; if (!S.ctx || space === z || !SPACES[z]) return; space = z; const nu = room(z); clearTimeout(nu.t); if (!nu.wired) { sendIn.connect(nu.conv); nu.wired = true; } nu.on = true; ramp(nu.g.gain, SPACES[z][3], .5);
    for (const old of rooms.values()) if (old !== nu && old.on) { old.on = false; ramp(old.g.gain, 0, .5); old.t = setTimeout(safe(() => { if (!old.on && old.wired) { old.wired = false; sendIn.disconnect(old.conv); } }), 3500); }
  }
  function furnish() { const z = Object.keys(SPACES).find(k => !rooms.has(k) && near(k, S.zone)); if (!z || !S.ctx) return; if (cooked.has(z)) safe(room)(z); setTimeout(furnish, cooked.has(z) || rooms.has(z) ? 260 : 60); } // one at a time, spread over the fade to black
  const mixDuck = () => { if (!S.ctx) return; const on = S.ducked || S.speaking; ramp(duck.gain, on ? DUCK : 1, on ? .12 : .45); };

  // ---------- one shots ----------
  const live = [], last = {}; let ord = 0;
  function spatial(pos, range, out) { // distance gain and pan against the camera
    out.g = 1; out.p = 0; const m = G.camera?.matrixWorld?.elements; if (!pos || !m || typeof pos.x !== 'number') return out;
    const dx = pos.x - m[12], dy = pos.y - m[13], dz = pos.z - m[14], d = Math.hypot(dx, dy, dz) || 1e-3, r = Math.max(0, d - 5) / range; out.g = 1 / (1 + 6 * r * r); if (d > range * 3.5) out.g = 0; out.p = clamp((dx * m[0] + dy * m[1] + dz * m[2]) / d, -1, 1) * .75 * clamp((d - 1) / 6); return out;
  }
  const sp = { g: 1, p: 0 };
  function panner(v) { const c = S.ctx; if (!c.createStereoPanner) return null; const p = c.createStereoPanner(); p.pan.value = v; return p; }
  function resolve(id) { let k = ALIAS[id] || id; if (VARIANTS[k]) { const n = VARIANTS[k]; let i = 1 + Math.floor(Math.random() * n); if (i === last['v' + k]) i = i % n + 1; last['v' + k] = i; return [k, `${k}_${i}`]; } return [k.replace(/^(step_[a-z]+)_\d$/, '$1'), k]; }
  function play(id, { vol = 1, rate = 1, pos = null, delay = 0 } = {}) {
    if (mute || !S.ctx || S.held || document.hidden || S.ctx.state !== 'running') return; const [k, file] = resolve(id), D = DEF[k] || FALL, t = now(); if (!has(file)) { const o = stand(file); if (o && o !== id) play(o, { vol: vol * .8, rate, pos, delay }); return; }
    if (t - (last[k] ?? -9) < .11) return; last[k] = t; spatial(pos, D[1], sp); const g = vol * D[0] * sp.g, pan = sp.p; if (g < .004) return;
    buffer(file).then(safe(b => { if (!b || now() - t > .9) return; // too late to make sense
      if (live.length >= LIMIT) { let w = 0; for (let i = 1; i < live.length; i++) if (live[i].g < live[w].g) w = i; if (live[w].g > g) return; stop(live[w], .03); }
      const c = S.ctx, s = c.createBufferSource(), a = node(g), p = panner(pan); s.buffer = b; s.playbackRate.value = clamp(rate * (1 + (Math.random() * 2 - 1) * D[3]), .25, 4); s.connect(a); if (p) { a.connect(p); p.connect(bus.sfx); } else a.connect(bus.sfx);
      let w = null; if (D[2]) { w = node(D[2] * (pos ? 1.25 : 1)); a.connect(w); w.connect(sendIn); } const e = bufs.get(file), v = { s, a, p, w, g, n: ord++ }; if (e) e.playing++; live.push(v);
      s.onended = () => { const i = live.indexOf(v); if (i >= 0) live.splice(i, 1); if (e) e.playing--; try { a.disconnect(); p?.disconnect(); w?.disconnect(); } catch { /* gone */ } }; s.start(c.currentTime + Math.max(0, delay)); }));
  }
  function stop(v, f = .05) { ramp(v.a.gain, 0, f / 3); try { v.s.stop(S.ctx.currentTime + f); } catch { /* already ended */ } }

  // ---------- loops: buffers whose content is periodic past loopEnd, so encoder padding cannot click ----------
  const loops = new Map();
  function loopNode(id, to, g0 = 0) {
    const c = S.ctx, L = { id, g: node(g0, null), p: panner(0), s: null, want: 0, on: true }; if (L.p) { L.g.connect(L.p); L.p.connect(to); } else L.g.connect(to);
    buffer(id).then(safe(b => { if (!b || !L.on) return; const e = bufs.get(id), s = L.s = c.createBufferSource(), T = LOOPS[id]; s.buffer = b; s.loop = true; if (T) { s.loopStart = T[0]; s.loopEnd = Math.min(b.duration, T[0] + T[1]); } if (e) e.playing++; s.onended = () => { if (e) e.playing--; }; s.connect(L.g); s.start(0, (T?.[0] || 0) + Math.random() * (T?.[1] || 0) * .6); })); return L;
  }
  function loopOff(L, f = .6) { if (!L.on) return; L.on = false; ramp(L.g.gain, 0, f / 4); try { L.s?.stop(S.ctx.currentTime + f * 1.2); } catch { /* not started */ } setTimeout(safe(() => { L.g.disconnect(); L.p?.disconnect(); }), f * 1300 + 200); }
  function loop(id, on = true, { vol = 1, pos = null, rate = 1 } = {}) {
    if (mute || !S.ctx) return; const D = LDEF[id] || [.5, 30]; let L = loops.get(id); if (!on || vol <= 0) { if (!has(id)) { const o = stand(id); if (o && o !== id) loop(o, false); } if (L) { loops.delete(id); loopOff(L); } return; } if (!has(id)) { const o = stand(id); if (o) loop(o, on, { vol, pos, rate }); return; }
    spatial(pos, D[1], sp); const g = vol * D[0] * sp.g; if (!L) { if (g < .004) return; loops.set(id, L = loopNode(id, bus.sfx)); L.want = -1; } if (g < .002) { loops.delete(id); loopOff(L); return; }
    if (Math.abs(g - L.want) > .01) { L.want = g; ramp(L.g.gain, g, .15); } if (L.p && Math.abs(sp.p - (L.pan || 0)) > .02) { L.pan = sp.p; ramp(L.p.pan, sp.p, .1); } if (L.s && Math.abs(rate - (L.rate || 1)) > .02) { L.rate = rate; ramp(L.s.playbackRate, rate, .2); }
  }

  // ---------- ambience ----------
  let ambL = null;
  function amb(zone, { fade = 2.5 } = {}) { S.ambAt = now(); setAmb(zone, fade); }
  function setAmb(zone, fade = 2.5) { zone = FAR.NAME[zone] || zone; if (zone && (SPACES[zone] || FAR.HOME_SPACE[zone])) S.zone = zone; S.ambZone = zone || null; if (!S.ctx) { warm(zone); return; } if (zone) { setSpace(zone); warm(zone); } const id = zone && 'amb_' + (stand(ZONE_AMB[zone] || zone, 'amb_') || zone);
    if (ambL?.id === id) return; if (ambL) { const o = ambL; loopOff(o, fade); setTimeout(() => drop(o.id), fade * 1300 + 600); ambL = null; } if (!id || !has(id)) return; ambL = loopNode(id, bus.amb); ramp(ambL.g.gain, 1, fade / 3); }

  // ---------- music: two decks. mode 'graph' (element into WebAudio) -> 'plain' (element volume) -> 'buffer' (low rate decode) ----------
  const decks = []; let cur = null, silent = null, mTok = 0, pend = null;
  const urls = new Map();
  async function urlFor(cue) { if (!urls.has(cue)) { const ab = await fetchBytes('mus_' + cue); if (!ab) return base('mus_' + cue + '.mp3'); if (!urls.has(cue)) urls.set(cue, URL.createObjectURL(new Blob([ab], { type: 'audio/mpeg' }))); bytes.delete('mus_' + cue); } return urls.get(cue); }
  function wav(sec = .5) { const n = Math.floor(8000 * sec), b = new DataView(new ArrayBuffer(44 + n)), w = (o, s) => { for (let i = 0; i < s.length; i++) b.setUint8(o + i, s.charCodeAt(i)); }; w(0, 'RIFF'); b.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, 8000, true); b.setUint32(28, 8000, true); b.setUint16(32, 1, true); b.setUint16(34, 8, true); w(36, 'data'); b.setUint32(40, n, true); for (let i = 0; i < n; i++) b.setUint8(44 + i, 128); return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' })); }
  function makeDeck() {
    const el = new Audio(); el.preload = 'auto'; el.playsInline = true; el.setAttribute('playsinline', ''); const d = { el, node: null, g: null, an: null, mode: 'plain', cue: null, v: 0, from: 0, to: 0, t0: 0, len: 0, quiet: 0, buf: null, blob: true };
    try { d.node = S.ctx.createMediaElementSource(el); d.g = node(0, bus.music); d.an = S.ctx.createAnalyser(); d.an.fftSize = 512; d.node.connect(d.an); d.an.connect(d.g); d.mode = 'graph'; } catch { /* volume fallback */ }
    el.addEventListener('error', safe(() => { if (!d.cue || el.src === silent) return; if (d.blob) { d.blob = false; el.src = base('mus_' + d.cue + '.mp3'); if (d === cur) kick(d); } else if (d === cur) toBuffer(d); })); return d;
  }
  function kick(d) { if (d.mode === 'buffer') return; const p = d.el.play(); p?.catch?.(e => { if (e?.name === 'NotAllowedError') S.needTouch = true; }); }
  function level(d, v, secs, lin) { d.from = d.v; d.to = v; d.t0 = now(); d.len = Math.max(.02, secs); if (d.g) { const t = S.ctx.currentTime, p = d.g.gain, a = d.v; p.cancelScheduledValues(t); p.setValueAtTime(a, t); for (let i = 1; i <= 12; i++) p.linearRampToValueAtTime(a + (v - a) * (lin ? i / 12 : v > a ? Math.sin(i / 12 * Math.PI / 2) : 1 - Math.cos(i / 12 * Math.PI / 2)), t + d.len * i / 12); } }
  function park(d) { d.cue = null; d.v = d.to = 0; if (d.buf) { try { d.buf.stop(); } catch { /* ended */ } d.buf = null; if (d.g) { d.mode = 'graph'; } } if (!d.el.paused) d.el.pause(); d.el.playbackRate = 1; }
  async function toBuffer(d) { // last resort: whole cue decoded at 24 kHz (about 22 MB for two minutes)
    const cue = d.cue; if (d.mode === 'buffer' || !cue) return; d.mode = 'buffer'; d.el.pause(); try { const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, o = new O(2, 1, 24000), ab = await (await fetch(base('mus_' + cue + '.mp3'))).arrayBuffer(), b = await decode(o, ab); if (d.cue !== cue || d.buf) return;
      const s = d.buf = S.ctx.createBufferSource(), T = LOOPS[cue]; s.buffer = b; if (T) { s.loop = true; s.loopStart = .1; s.loopEnd = Math.min(b.duration, .1 + T[1]); } if (!d.g) d.g = node(d.v, bus.music); s.connect(d.g); s.start(); } catch (e) { S.failed.push('music ' + cue + ' ' + (e?.message || e)); }
  }
  async function music(cue, { fade = 3, restart = false, from = 0 } = {}) { if (cue === undefined) return; S.cueAt = now(); return setMusic(cue, fade, restart, from); }
  async function setMusic(cue, fade = 3, restart = false, from = 0) {
    if (cue === S.cue && !restart) return; S.cue = cue; const tok = ++mTok; if (mute) return; S.after = null; if (cue) { const asked = cue; cue = stand(cue, 'mus_'); S.after = FAR.AFTER[asked]; } if (cue && has('mus_' + cue)) fetchBytes('mus_' + cue); if (!S.ctx) return; if (cue === 'finale' && !FAR.ORDER.includes(S.zone)) setSpace('finale');
    if (cue && !has('mus_' + cue)) cue = null; const u = cue ? await urlFor(cue) : null; if (tok !== mTok) return; const old = cur; if (!cue) { cur = null; if (old) level(old, 0, fade); return; }
    const d = decks.find(x => x !== old && x.v < .02) || decks.find(x => x !== old) || decks[0]; park(d); d.cue = cue; d.quiet = 0; d.blob = u.startsWith('blob:'); d.el.loop = false; d.el.src = u; if (from > 0) try { d.el.currentTime = from; } catch { /* starts at the top */ } if (from > 0) d.el.addEventListener('loadedmetadata', () => { if (d.cue === cue && d.el.currentTime < from - 1) try { d.el.currentTime = from; } catch { /* starts at the top */ } }, { once: true }); cur = d; if (old && old !== d) level(old, 0, fade); d.v = 0; level(d, 1, old ? fade : Math.min(fade, 1.2)); if (!document.hidden) kick(d);
    for (const [k, v] of urls) if (k !== cue && k !== old?.cue) { URL.revokeObjectURL(v); urls.delete(k); }
  }
  const probe = new Float32Array(512); let wrap = null;
  function tickMusic() { // runs on a timer so it also works while the sim is paused
    const t = now(); for (const d of decks) { const k = clamp((t - d.t0) / (d.len || 1)); d.v = d.from + (d.to - d.from) * k; if (!d.g) try { d.el.volume = clamp(d.v * BUS.music * S.vol * (S.ducked || S.speaking ? DUCK : 1)); } catch { /* read only on iPhone */ } if (d !== cur && d !== wrap?.n && d.cue && k >= 1 && d.to === 0) park(d); }
    const d = cur; if (!d || document.hidden || d.mode === 'buffer') return; const T = LOOPS[d.cue], ct = d.el.currentTime;
    if (d.an && !d.el.paused && ct > .4 && S.ctx.state === 'running') { d.an.getFloatTimeDomainData(probe); let m = 0; for (let i = 0; i < 512; i++) m = Math.max(m, Math.abs(probe[i])); d.quiet = m > 1e-6 ? -1e9 : d.quiet + 1; if (d.quiet > 25) { d.quiet = 0; toBuffer(d); return; } } // blocked media reads as pure zeros
    if (!T) { if (S.after && (d.el.ended || d.el.duration - ct < .4) && ct > 5) setMusic(S.after, 4); return; } const L = T[1], n = decks[0] === d ? decks[1] : decks[0];
    if (ct < L - 1 && wrap) wrap = null;
    if (!wrap && ct >= L && n && !n.buf && (n.v < .02 || !n.cue)) { park(n); n.cue = d.cue; n.quiet = 0; n.blob = d.blob; n.el.src = d.el.src; n.v = n.from = n.to = 0; if (n.g) { n.g.gain.cancelScheduledValues(0); n.g.gain.value = 0; } kick(n); wrap = { n, st: 0 }; }
    else if (wrap && wrap.n === n && n.cue === d.cue) { // B starts muted, catches up with A (same material one period later), then they swap
      if (wrap.st === 0 && !n.el.paused && n.el.currentTime > .12) { const o = ct - L - n.el.currentTime; if (Math.abs(o) < .5) n.el.playbackRate = clamp(1 + o / .8, .5, 1.7); wrap.at = t; wrap.st = 1; } else if (wrap.st === 1 && t - wrap.at > .8) { n.el.playbackRate = 1; n.from = 0; level(n, 1, .4, true); level(d, 0, .4, true); cur = n; wrap = null; return; } }
    if (ct > L + 2.6 || d.el.ended) { d.el.currentTime = Math.max(0, Math.min(ct, L + 2.9) - L); if (wrap) { park(n); wrap = null; } if (d.el.paused) kick(d); } // second deck refused: seek one period back
  }

  // ---------- voice ----------
  let vo = null;
  function voice(id, at = 0) { // at: start this many seconds into the clip
    const d = Math.max(0, dur(id) - at), t0 = now(); stopVoice();
    return new Promise(res => { const v = vo = { id, res: null, s: null, a: null, off: at, at: 0, b: null, timer: 0, end: 0 }; let done = false;
      v.res = x => { if (done) return; done = true; clearTimeout(v.timer); clearTimeout(v.lost); if (vo === v) { vo = null; S.speaking = null; safe(mixDuck)(); } res(x); };
      if (!d && !has(id)) { v.res(null); return; } const len = d || est; v.timer = setTimeout(() => v.res(d), len * 1000); if (mute || !S.ctx || S.ctx.state !== 'running') return;
      S.speaking = id; safe(mixDuck)(); buffer(id, true).then(safe(b => { if (done || vo !== v) return; if (!b) return; v.b = b; clearTimeout(v.timer); if (!S.held) speak(v); const next = [...Object.values(VOICES)].join(' ').split(' '), i = next.indexOf(id); if (next[i + 1]) buffer(next[i + 1]); S.lag = now() - t0; })); });
  }
  function speak(v) { const c = S.ctx, s = v.s = c.createBufferSource(), a = v.a = node(1, bus.voice), near = FAR.LIVE(v.id); s.buffer = v.b; s.connect(a); if (near) { const w = node(.07, sendIn); a.connect(w); } v.at = c.currentTime; const id = v.id; s.onended = () => { if (v.s !== s) return; v.res(v.b.duration); setTimeout(() => drop(id), 1500); }; s.start(0, v.off); clearTimeout(v.lost); v.lost = setTimeout(() => { if (S.ctx.state !== 'running') v.res(v.b.duration); }, (v.b.duration - v.off + .4) * 1000); }
  function hush(v, f) { if (!v.s) return; const s = v.s; v.s = null; ramp(v.a.gain, 0, f / 3); try { s.stop(S.ctx.currentTime + f); } catch { /* ended */ } }
  function stopVoice() { if (!vo) return; const v = vo; safe(() => hush(v, .08))(); v.res(0); }

  // ---------- unlock, interruption ----------
  let hum = null;
  function unlock() {
    if (mute) return; if (S.ctx) { revive(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older iOS */ }
    S.ctx = new A({ latencyHint: 'interactive' }); build(); S.ctx.resume?.()?.catch?.(() => {}); const s = S.ctx.createBufferSource(); s.buffer = S.ctx.createBuffer(1, 128, S.ctx.sampleRate); s.connect(S.ctx.destination); s.start();
    silent = wav(); hum = new Audio(silent); hum.loop = true; hum.setAttribute('playsinline', ''); hum.play()?.catch?.(() => {}); // a playing media element keeps the page audible with the ring switch off
    for (let i = 0; i < 2; i++) { const d = makeDeck(); decks.push(d); d.el.src = silent; d.el.play()?.then?.(() => { if (!d.cue) d.el.pause(); })?.catch?.(() => {}); } // both elements get their permission inside this gesture
    S.ctx.onstatechange = () => { S.needTouch = S.ctx.state !== 'running'; }; S.unlocked = true; setInterval(safe(tickMusic), 60);
    const cue = S.cue; S.cue = null; if (cue) setMusic(cue, 1.5); setSpace(S.zone); setTimeout(furnish, 700); warm(S.zone); setAmb(S.ambZone || S.zone, 3);
  }
  function revive() { if (!S.ctx || document.hidden) return; if (S.ctx.state !== 'running') S.ctx.resume?.()?.catch?.(() => {}); if (hum?.paused) hum.play()?.catch?.(() => {}); if (cur && cur.mode !== 'buffer' && cur.el.paused) kick(cur); S.needTouch = false; }
  function sleep() { if (!S.ctx) return; for (const d of decks) if (!d.el.paused) d.el.pause(); hum?.pause(); S.ctx.suspend?.()?.catch?.(() => {}); }
  if (!mute) { // any touch both unlocks (dev starts, resumed pages) and repairs an interrupted session
    const touch = safe(() => { if (!S.ctx) unlock(); else if (S.needTouch || S.ctx.state !== 'running' || (cur && cur.el.paused && cur.mode !== 'buffer')) revive(); });
    for (const e of ['pointerup', 'touchend', 'keydown', 'click']) addEventListener(e, touch, { capture: true, passive: true });
    document.addEventListener('visibilitychange', safe(() => document.hidden ? sleep() : revive())); addEventListener('pageshow', safe(revive));
  }
  function pause(on) { // settings panel: the world and the voice hold, music stays (ducked) so the volume slider can be heard
    if (S.held === !!on) return; S.held = !!on; if (!S.ctx) return; ramp(bus.sfx.gain, on ? 0 : BUS.sfx, .05); ramp(bus.amb.gain, on ? 0 : BUS.amb, .1);
    if (vo?.b) { if (on && vo.s) { vo.off += S.ctx.currentTime - vo.at; clearTimeout(vo.lost); hush(vo, .05); } else if (!on && !vo.s) { if (vo.off < vo.b.duration - .02) speak(vo); else vo.res(vo.b.duration); } }
  }

  // ---------- events ----------
  const on = (n, f) => G.ev?.on?.(n, safe(f)); let gliding = false, stoneN = 0, stridT = 9, moteT = 0, moteN = 0;
  const SCALE = [1, 1.1225, 1.2599, 1.4983, 1.6818, 2]; // D major pentatonic: quick motes climb
  on('step', e => { const s = e?.surface, f = FAR.STEP[s], k = f ? f[0] : s === 'water' ? 'step_water' : s === 'stone' || s === 'ledge' ? 'step_stone' : 'step_soft', v = clamp((e?.speed ?? 3) / 5.5, .4, 1); play(k, { vol: (.5 + .5 * v) * (f ? f[2] : 1), rate: f ? f[1] : s === 'wood' ? 1.15 : s === 'shroom' ? .82 : 1 }); });
  on('jump', e => play((e?.n ?? e) >= 2 || e?.n === 'double' || e?.n === 'air' ? 'double_jump' : 'jump'));
  on('land', e => { const s = e?.speed ?? 4, w = e?.surface === 'water'; if (w) play('step_water', { vol: 1.5, rate: .8 }); play(e?.heavy || s > 13 ? 'land_heavy' : 'land_soft', { vol: clamp(.45 + s / 16, .4, 1.1) * (w ? .5 : 1) }); });
  on('glide', v => { gliding = !!v; if (v) play('jump', { vol: .5, rate: .7 }); }); on('bounce', p => play('bounce', { pos: p, vol: 1 })); on('pulse', () => play('attune')); on('answerpulse', () => play('attune'));
  on('stone', e => { if (e?.silent) return; stoneN = e?.count ?? stoneN + 1; play('stone_wake_' + clamp(stoneN || (e?.i ?? 0) + 1, 1, 3)); });
  on('mote', () => { moteN = now() - moteT < 2.2 ? Math.min(moteN + 1, 5) : 0; moteT = now(); play('mote', { rate: SCALE[moteN] }); }); on('fray', e => play('fray', { pos: e?.pos })); on('frayhit', () => play('fray_hit')); on('tremor', k => play('tremor', { vol: .5 + .5 * (typeof k === 'number' ? k : 1) })); on('respawn', () => play('respawn'));
  on('colossus', e => { const s = e?.stage || e; if (s === 'emerge') for (let i = 0; i < 3; i++) setTimeout(() => play('colossus_step', { vol: .75 + .12 * i }), 900 + 2100 * i); else if (s === 'kneel') setTimeout(() => play('colossus_step', { rate: .85 }), 1600); });
  const auto = f => { const t = now(); setTimeout(safe(() => f(t)), 2000); }; // the director speaks first: only fill in when no explicit cue came within 2 s of the event
  on('zone', z => { z = FAR.NAME[z] || z; if (FAR.HOMEBOUND[S.beat] && !FAR.ORDER.includes(z)) return; warm(z); auto(t => { if (S.ambAt < t - 2) setAmb(z); if (S.cueAt < t - 2 && !G.story?.inScene && S.cue !== 'title' && (S.cue !== 'finale' || FAR.CUES[z]) && ZONE_CUE[z]) setMusic(ZONE_CUE[z], 4); }); });
  on('beat', b => { S.beat = b; const z = BEAT_ZONE[b]; if (!z) return; warm(z); auto(t => { if (S.ambAt < t - 2 && FAR.ORDER.includes(z)) setAmb(z); if (S.cueAt < t - 2 && (CUES[z] || ZONE_CUE[z])) setMusic(b === 'title' || b === 'intro' ? 'title' : FAR.ZONE_CUE[z] || z, 4); }); });

  const api = G.audio = { unlock: safe(unlock), play: safe(play), loop: safe(loop), voice: (id, o) => { try { return voice(id, o?.at || 0); } catch { return Promise.resolve(null); } }, stopVoice: safe(stopVoice), music: (c, o) => music(c, o).catch(e => { S.failed.push(String(e?.message || e)); }), amb: safe(amb),
    duck: safe(v => { S.ducked = !!v; mixDuck(); }), pause: safe(pause), setVolume: safe(v => { S.vol = clamp(+v || 0); if (S.ctx) ramp(master.gain, S.vol, .04); }), space: safe(setSpace), duration: dur, prefetch: z => prefetch(z).catch(() => 0), release: safe(release),
    get state() { return { ctx: S.ctx?.state || 'none', cue: S.cue, zone: S.zone, amb: ambL?.id || null, deck: cur && { cue: cur.cue, mode: cur.mode, t: +cur.el.currentTime.toFixed(2), v: +cur.v.toFixed(2), paused: cur.el.paused }, live: live.length, loops: [...loops.keys()], speaking: S.speaking, bufferMB: +(held / 1e6).toFixed(1), roomMB: +([...rooms.values()].reduce((n, r) => n + r.conv.buffer.length * 8, 0) / 1e6).toFixed(1), kept: bytes.size, buffers: bufs.size, lag: S.lag, failed: S.failed.slice() }; }, _: { decks, buffer, S, get master() { return master; } } };
  if (!mute) { G.ev?.once?.('ready', () => { const z = FAR.opening(G); for (const c of z ? ['title'] : ['title', 'gloam']) if (has('mus_' + c)) fetchBytes('mus_' + c); if (z) S.zone = z; warm(z || 'gloam'); setTimeout(cook, 400); }); }

  // world loops follow their sources, checked ten times a second
  let acc = 0; const lift = { x: G.layout?.LIFT?.x ?? 0, y: 4, z: G.layout?.LIFT?.z ?? 0 }; const O = { vol: 1, pos: null, rate: 1 };
  const feed = (id, vol, pos, rate = 1) => { O.vol = vol; O.pos = pos; O.rate = rate; loop(id, vol > .01, O); };
  return { update(dt) {
    if (!S.ctx || (acc += dt) < .1) return; const step = acc; acc = 0; if (S.held) return;
    try { const P = G.player, sv = P?.vel ? Math.hypot(P.vel.x, P.vel.y, P.vel.z) : 0; feed('glide_loop', gliding || P?.gliding ? clamp(.45 + sv / 18, 0, 1.2) : 0, null, .9 + clamp(sv / 40, 0, .3));
      const o = G.creatures?.orun; feed('whirl_loop', o?.pos && o.state !== 'farewell' ? clamp(o.spin ?? 0) : 0, o?.pos, .8 + .3 * clamp(o?.spin ?? 0));
      const g = G.structures?.gate; feed('portal_loop', g?.open > .02 ? clamp(.25 + g.open) : 0, g?.portalCenter); const l = G.structures?.lift; feed('column_loop', l?.active || l?.on ? 1 : 0, lift);
      let f = null, best = 400; for (const r of G.vfx?.frays || []) if (r.alive && P?.pos) { const d = (r.pos.x - P.pos.x) ** 2 + (r.pos.y - P.pos.y) ** 2 + (r.pos.z - P.pos.z) ** 2; if (d < best) { best = d; f = r; } } feed('fray_loop', f ? 1 : 0, f?.pos);
      if (S.zone === 'fen' && (stridT -= step) < 0) { stridT = 14 + Math.random() * 16; const a = Math.random() * 6.28; play('strider_low', { vol: .8, pos: { x: P.pos.x + Math.cos(a) * 45, y: 2, z: P.pos.z + Math.sin(a) * 45 } }); } } catch (e) { if (S.failed.length < 40) S.failed.push('update ' + (e?.message || e)); }
  } };
}
