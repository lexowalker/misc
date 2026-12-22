// Every living thing that is not the player. See docs/API.md (G.creatures) and actors/creatures/*.js
import { glowBatch } from './creatures/util.js';
import { createNim } from './creatures/nim.js';
import { createOrun } from './creatures/orun.js';
import { createColossus } from './creatures/colossus.js';
import { createSkyLife, createSmallLife } from './creatures/ambient.js';
export async function init(G) {
  const glow = glowBatch(G, 384), parts = {}, C = G.creatures = { glow, parts };
  // each creature stands alone: one failing never takes the others down
  for (const [k, f] of [['nim', createNim], ['orun', createOrun], ['colossus', createColossus], ['sky', createSkyLife], ['small', createSmallLife]]) try { const p = await f(G, glow); parts[k] = p; C[k] = p.api; } catch (e) { console.error('[creatures] ' + k, e); }
  C.flyover = p => C.sky?.flyover(p); C.dive = (p, s) => C.sky?.dive(p, s); C.mantas = C.sky?.mantas; C.striders = C.sky?.striders;
  const list = Object.entries(parts);
  return { update(dt, t) { for (const [k, p] of list) try { p.update(dt, t); } catch (e) { if (!(p.err = (p.err || 0) + 1) || p.err < 3) console.error('[creatures] update ' + k, e); } glow.flush(); } };
}
