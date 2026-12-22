// VFX entry. Builds every layer, wires events, exposes G.vfx. Each layer is isolated so one failure cannot take down the rest.
import { createParticles } from './particles.js';
import { createBursts } from './bursts.js';
import { createPulse, PULSE } from './pulse.js';
import { createAmbient } from './ambient.js';
import { createWings } from './wings.js';
import { createMotes } from './motes.js';
import { createFrays } from './frays.js';
import { createColumns } from './columns.js';
import { createTrails } from './trails.js';
import { createWoodAir } from './woodair.js';
export async function init(G) {
  const P = createParticles(G), B = createBursts(G, P), layers = []; B.setDensity(G.quality?.name === 'low' ? .6 : 1);
  for (const o of G.scene.children) o.userData.mod ??= 'vfx/core'; // particles. core/stages.js needs to know what may sleep
  const make = (name, f) => { try { const r = f(); layers.push(r); for (const o of G.scene.children) o.userData.mod ??= 'vfx/' + name; return r; } catch (e) { console.error('[vfx] ' + name, e); return null; } };
  const pulse = make('pulse', () => createPulse(G, P, B)), ambient = make('ambient', () => createAmbient(G)), wings = make('wings', () => createWings(G, B)),
    frays = make('frays', () => createFrays(G, B)), motes = make('motes', () => createMotes(G, B)), columns = make('columns', () => createColumns(G, B)), trails = make('trails', () => createTrails(G, B, wings)), woodair = make('woodair', () => createWoodAir(G));
  const ev = G.ev, tmp = { x: 0, y: 0, z: 0 };
  G.vfx = {
    pulse(p) { pulse?.pulse(p || G.player.pos); frays?.onPulse?.(p || G.player.pos); },
    wave(p, o) { pulse?.wave(p, o); }, // bare wavefront, opts {radius, grow, life, amp}
    burst(kind, pos, o) { B.burst(kind, pos, o); if (kind === 'reveal') pulse?.wave(pos, { radius: 34 * (o?.scale ?? 1), grow: 3, life: 4.4, amp: .6 }); }, kinds: Object.keys(B.kinds),
    motes, frays: frays?.list || [], resetFrays() { frays?.reset?.(); }, wings, tune: { pulse: PULSE }, layers: { pulse, ambient, wings, motes, frays, columns, trails, woodair },
    beam(on) { columns?.beam(on); }, riftSpill(k) { trails?.riftSpill(k); }, orunTrails(on) { trails?.orunTrails(on); }, particles: P,
    reset() { motes?.reset?.(); frays?.reset?.(); },
  };
  ev.on('pulse', p => G.vfx.pulse(p));
  ev.on('jump', e => { if ((e?.n ?? e) === 2) { wings?.flare?.(); const p = G.player.pos; tmp.x = p.x; tmp.y = p.y; tmp.z = p.z; B.burst('jump', tmp); } });
  ev.on('land', e => { const s = e?.speed ?? e ?? 0; if (s > 5) B.burst('land', G.player.pos, typeof e === 'object' ? e : undefined); });
  ev.on('bounce', p => B.burst('bounce', p?.isVector3 || p?.x != null ? p : G.player.pos));
  ev.on('respawn', () => { B.burst('respawn', G.player.pos); });
  ev.on('stone', e => { const p = G.structures?.stones?.[e?.i ?? e]?.pos; if (p) { B.burst('stone', p); pulse?.wave(p, { radius: 62, grow: 3.4, life: 5, amp: .85 }); } });
  ev.on('step', () => { if (G.U.uWake.value > .2 && G.player.pos.z < -165 && G.player.pos.z > -372) B.burst('step', G.player.pos); });
  ev.on('beat', b => { const n = b?.name ?? b; if (n === 'intro' || n === 'title') G.vfx.reset(); }); // a new journey starts whole
  ev.on('beat', b => { if ((b?.name ?? b) === 'dawn' && !G.mech) G.stages?.loadCore?.()?.then(() => { if (G.story?.far?.ember && G.ember && !G.ember.on) G.ember.carry(true); }).catch(e => console.warn('[vfx] dawn', e)); }); // taken up again at dawn: the hand, the hold and the ember were never loaded
  const run = (name, dt, t) => { for (const l of layers) if (l[name]) try { l[name](dt, t); } catch (e) { if ((l.errs = (l.errs || 0) + 1) < 3) console.error('[vfx ' + name + ']', e); } };
  const HOME = [ambient, motes, frays, columns, woodair]; // bound to chapter one: they rest while it sleeps (core/stages.js)
  return { sleep() { for (const l of HOME) { const i = layers.indexOf(l); if (i >= 0) layers.splice(i, 1); } }, wake() { for (const l of HOME) if (l && !layers.includes(l)) layers.push(l); }, update(dt, t) { run('update', dt, t); }, lateUpdate(dt, t) { run('lateUpdate', dt, t); P.flush(); } };
}
