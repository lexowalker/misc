// Every gameplay solid. Public API on G.structures, see docs/API.md. Parts live in ./structures/*.js
import * as THREE from 'three';
import { textures } from './structures/mats.js';
import * as ground from './structures/ground.js';
import * as isles from './structures/isles.js';
import * as sanctum from './structures/sanctum.js';
import * as gate from './structures/gate.js';
export async function init(G) {
  // out: shared scratch between parts. near: [object, x, z, radius] hidden when the camera is farther away than radius
  const out = { near: [], tris: 0, info: {}, falls: [], uGateOpen: { value: 0 } }, S = G.structures = { info: out.info }, live = [];
  const tex = await textures(G);
  for (const [n, m] of [['ground', ground], ['isles', isles], ['sanctum', sanctum], ['gate', gate]]) { try { live.push(await m.build(G, tex, out)); } catch (e) { console.error('[structures] ' + n, e); } }
  try { if (out.shards) isles.buildShards(G, tex, out, out.shards); if (out.falls.length) isles.buildFalls(G, out, out.falls); } catch (e) { console.error('[structures] shards', e); }
  // light column: phys lift is only registered and enabled once the stones sing
  const L = G.layout.LIFT, column = { x: L.x, z: L.z, r: L.r, y0: (out.liftBase ?? -5) - 1, y1: L.top, power: 9, auto: true, enabled: false }; let added = false;
  Object.assign(S, { stones: out.stones || [], lanterns: out.lanterns || [], bouncers: out.bouncers || [], sanctum: out.sanctum || { ringSpin: 1 }, gate: out.gate || { open: 0, setOpen() {}, pos: new THREE.Vector3(0, 40, -660), portalCenter: new THREE.Vector3(0, 84, -660) }, arch: out.arch,
    lift: { active: false, base: out.liftBase, column, setActive(on) { this.active = column.enabled = !!on; if (on && !added && G.phys) { added = true; G.phys.lifts.push(column); } } } });
  out.info.tris = Math.round(out.tris);
  return {
    update(dt, t) { for (const l of live) l.update?.(dt, t); const c = G.camera.position; for (const [o, x, z, r] of out.near) o.visible = (c.x - x) ** 2 + (c.z - z) ** 2 < r * r; },
    lateUpdate(dt, t) { for (const l of live) l.lateUpdate?.(dt, t); },
  };
}
