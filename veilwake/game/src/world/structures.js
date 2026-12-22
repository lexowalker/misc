// Every gameplay solid. Public API on G.structures, see docs/API.md. Parts live in ./structures/*.js
import * as THREE from 'three';
import { textures } from './structures/mats.js';
import * as ground from './structures/ground.js';
import * as isles from './structures/isles.js';
import * as sanctum from './structures/sanctum.js';
import * as gate from './structures/gate.js';
import * as dawn from './structures/dawn.js'; // additive: the open palm, the ash on the floor, the seat and the calm of the first morning
export async function init(G) {
  // out: shared scratch between parts. lods: Lods sets. swap: [near mesh, far mesh, x, z, radius, zMax, cull distance]. near: [object, x, z, radius, zMax, shadow radius, zMin] hidden when the camera is farther away than radius, or outside zMin..zMax (the pass hides everything beyond it)
  const out = { near: [], lods: [], swap: [], tris: 0, info: {}, falls: [], uGateOpen: { value: 0 }, uCalmT: { value: 0 }, uDawnF: { value: 0 }, calm: 0 }, S = G.structures = { info: out.info }, live = [];
  const before = new Set(G.scene.children), tex = await textures(G);
  for (const [n, m] of [['ground', ground], ['isles', isles], ['sanctum', sanctum], ['gate', gate]]) { try { live.push(await m.build(G, tex, out)); } catch (e) { console.error('[structures] ' + n, e); } }
  try { if (out.shards) isles.buildShards(G, tex, out, out.shards); if (out.falls.length) isles.buildFalls(G, out, out.falls); } catch (e) { console.error('[structures] shards', e); }
  try { live.push(await dawn.build(G, tex, out, S)); } catch (e) { console.error('[structures] dawn', e); }
  // light column: phys lift is only registered and enabled once the stones sing
  const L = G.layout.LIFT, column = { x: L.x, z: L.z, r: L.r, y0: (out.liftBase ?? -5) - 1, y1: L.top, power: 9, auto: true, enabled: false }; let added = false;
  Object.assign(S, { stones: out.stones || [], lanterns: out.lanterns || [], bouncers: out.bouncers || [], sanctum: out.sanctum || { ringSpin: 1 }, gate: out.gate || { open: 0, setOpen() {}, pos: new THREE.Vector3(0, 40, -660), portalCenter: new THREE.Vector3(0, 84, -660) }, arch: out.arch,
    lift: { active: false, base: out.liftBase, column, setActive(on) { this.active = column.enabled = !!on; if (on && !added && G.phys) { added = true; G.phys.lifts.push(column); } } } });
  out.info.tris = Math.round(out.tris); const mine = new Set(G.scene.children.filter(o => !before.has(o))); S._own = o => mine.has(o); S._lods = out.lods; // for the test tools
  return {
    update(dt, t) { for (const l of live) l.update?.(dt, t); const c = G.camera.position; for (let i = 0; i < out.near.length; i++) { const n = out.near[i]; n[0].visible = (c.x - n[1]) ** 2 + (c.z - n[2]) ** 2 < n[3] * n[3] && !(c.z > n[4]) && !(c.z < n[6]); if (n[5]) n[0].castShadow = (c.x - n[1]) ** 2 + (c.z - n[2]) ** 2 < n[5] * n[5]; }
      for (let i = 0; i < out.swap.length; i++) { const s = out.swap[i], d = (c.x - s[2]) ** 2 + (c.z - s[3]) ** 2, on = !(c.z > s[5]) && !(d > s[6] * s[6]), hi = on && d < s[4] * s[4]; s[0].visible = hi; s[1].visible = on && !hi; } },
    lateUpdate(dt, t) { for (const l of live) l.lateUpdate?.(dt, t); },
    endFrame() { for (let i = 0; i < out.lods.length; i++) out.lods[i].frame(G.camera); }, // culling and detail follow the final camera of this frame
  };
}
