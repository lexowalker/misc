// Which land is he in? Chapter one lies at z > -950 and is never touched by anything here. Beyond it the stages of world/layout2.js follow each other down the same axis,
// so a position alone says which ground, which water and which rules hold. Pure functions, no three.js: the movement tests use this file as it is.
//   G.realm.at(z) -> entry of STAGES2, or null in chapter one     G.realm.far(z) -> true beyond the gate
//   G.zone(x?, y?, z?) -> zone name (default: where he stands). G.zone.force = 'dawn' overrides it, null gives it back
//   G.waterAt(x, z) -> height of the water surface there, -1e3 when there is none
//   G.terrain.height / normal answer for every z once wrapTerrain(G) has run (physics.js does it). A stage may set a finer ground with stage.setHeight(fn)
import * as L2 from '../world/layout2.js';
export function wrapTerrain(G) {
  const T = G.terrain, S = L2.STAGES2; G.layout2 = L2; let forced = null;
  const at = z => z > -950 ? null : S[L2.stageAt(z)]; G.realm = { at, far: z => z <= -950, name: L2.stageAt };
  G.zone = (x, y, z) => { if (forced) return forced; if (z === undefined) { const p = G.player?.pos; if (!p) return 'gloam'; x = p.x; y = p.y; z = p.z; } return z <= -950 ? L2.zoneAt(z, x) : y > G.layout.SANCTUM.y - 6 && z < -488 ? 'sanctum' : G.layout.zoneAt(z); };
  Object.defineProperty(G.zone, 'force', { get: () => forced, set: v => { forced = v || null; } });
  G.waterAt = (x, z) => { const s = at(z); return s ? s.water ?? -1e3 : z < -165 && z > -380 ? G.layout.WATER_Y : -1e3; };
  if (!T || T.far) return; const h0 = T.height, n0 = T.normal; T.far = true;
  T.height = (x, z) => z > -950 ? h0(x, z) : S[L2.stageAt(z)].height(x, z);
  T.normal = (x, z, out) => { if (z > -950) return n0(x, z, out); const h = S[L2.stageAt(z)].height, e = 0.5; return out.set(h(x - e, z) - h(x + e, z), 2 * e, h(x, z - e) - h(x, z + e)).normalize(); };
}
