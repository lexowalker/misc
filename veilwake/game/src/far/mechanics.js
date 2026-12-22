// Every mechanic of chapters two and three in one place. Core file: lives from the first land beyond the gate to the end. Contract: docs/API2.md, section mechanics.
import { createLife } from './life.js';
// order = order of update. hold: the holding gesture, hearts, statues. catch: motes, rings, warm air
const FILES = { hold: './hold.js', tether: './tether.js', echo: './echo.js', ride: './ride.js', wave: './wave.js', tears: './tears.js', catch: './catch.js' };
const RANK = ['hold', 'heart', 'give', 'chime', 'tether', 'statue']; // what a press of the attune button means when several things are near
const breath = () => new Promise(r => setTimeout(r));
/** something that finishes: {done, value, then}. Can be awaited, polled, or given to the story's `until` */
export function handle(x = {}) { const l = []; return Object.assign(x, { done: false, value: undefined, finish(v) { if (x.done) return; x.done = true; x.value = v; for (const f of l.splice(0)) f(v); }, then(f) { if (typeof f !== 'function') return; if (x.done) f(x.value); else l.push(f); } }); }
export async function init(G, core) {
  const M = G.mech ||= { auto: true }, mods = [], err = (n, e) => console.error('[mech] ' + n, e), wants = {}, takers = []; let mode = null; M.core = core; M.handle = handle; M.mods = mods;
  M.offer = (m, who) => { wants[who] = m; };                                                         // each frame: what a press would do for me now, or null
  M.taker = (who, f) => { takers.push({ who, f, k: RANK.indexOf(who) }); takers.sort((a, b) => a.k - b.k); }; // f(pos) true = I used the press
  M.setMode = m => { if (m === mode) return; mode = m; G.ev.emit('attune-mode', m); G.ui?.attuneMode?.(m); };
  M.free = () => !!G.player && !G.player.lockInput && !G.player.recovering && !G.stages?.busy && !G.story?.inScene; // his thumbs are his own
  M.ground = (x, z, y = 1e3) => { const s = G.phys?.support?.(x, z, y); return s && Number.isFinite(s.y) ? s.y : 0; };
  G.player?.onAttune.push(p => { for (let i = 0; i < takers.length; i++) if (takers[i].f(p) === true) return true; return false; });
  M.life = createLife(G);
  for (const n in FILES) { if (G.params?.skip?.some(s => ('far/' + n).includes(s))) continue; try { const m = await import(FILES[n]); const r = await m.create(G, M); if (r) { r.name = n; mods.push(r); } } catch (e) { err(n, e); } await breath(); }
  const far = () => G.stages?.stage || null, run = (f, dt, t, s) => { for (const m of mods) if (m[f]) try { m[f](dt, t, s); } catch (e) { if ((m.errs = (m.errs || 0) + 1) < 4) err(`${f} ${m.name}`, e); } };
  return {
    update(dt, t) { M.life.awake = G.stages?.now === 'ash'; run('update', dt, t, far()); M.life.update(dt); let b = null; if (M.free()) for (const r of RANK) if (wants[r]) { b = wants[r]; break; } M.setMode(b); },
    lateUpdate(dt, t) { run('lateUpdate', dt, t, far()); },
  };
}
// built once for each land, together with its world. Returns what has to happen when that land falls asleep or wakes
export async function stage(G, s) {
  const M = G.mech; if (!M?.mods) return null; for (const m of M.mods) if (m.stage) { try { await m.stage(s); } catch (e) { console.error(`[mech] stage ${m.name} ${s.name}`, e); } await breath(); }
  const all = f => { for (const m of M.mods) try { m[f]?.(s); } catch (e) { console.error(`[mech] ${f} ${m.name}`, e); } };
  return { sleep() { all('sleep'); }, wake() { all('wake'); if (M.auto && (!G.story || G.story.beat === 'dev')) all('auto'); } };
}
