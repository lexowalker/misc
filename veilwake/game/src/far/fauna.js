// The living things beyond the gate. G.fauna, contract in docs/API2.md (fauna). One creature failing never takes the others down.
import { glowBatch, useNoise } from './fauna/kit.js';
const PER = { // stage -> [name on G.fauna, file, factory]
  passage: [], shore: [['ooma', 'elder', 'createElder'], ['isura', 'isura', 'createIsura'], ['jellies', 'jellies', 'createJellies'], ['statues', 'statues', 'createStatues'], ['sky', 'skylife', 'createSkyLife'], ['shore', 'shorelife', 'createShoreLife']],
  flight: [['isura', 'isura', 'createIsura'], ['sky', 'skylife', 'createSkyLife']], ash: [['isura', 'isura', 'createIsura'], ['jellies', 'jellies', 'createJellies'], ['statues', 'statues', 'createStatues'], ['sun', 'sun', 'createSun']] };
const FILES = { elder: () => import('./fauna/elder.js'), isura: () => import('./fauna/isura.js'), jellies: () => import('./fauna/jellies.js'), kin: () => import('./fauna/kin.js'), statues: () => import('./fauna/statues.js'), skylife: () => import('./fauna/skylife.js'), shorelife: () => import('./fauna/shorelife.js'), sun: () => import('./fauna/sun.js'), gate: () => import('./fauna/gate.js') };
const built = {}; let glow = null, core = [];
function api(G) { return G.fauna ||= { stages: built, get elder() { return this.ooma; }, get statue() { return this.statues; }, get palm() { return G.creatures?.colossus?.palmApi; } }; }
const safe = (n, f) => { try { return f(); } catch (e) { const k = 'err_' + n; if ((built[k] = (built[k] || 0) + 1) < 4) console.error('[fauna] ' + n, e); } };
let part = null; export const init = G => part ||= start(G); // a reload on the last morning has no far land: actors/creatures.js asks for this by itself then
async function start(G) {
  const F = api(G); useNoise(); glow = glowBatch(G, 640); glow.mesh.name = 'fauna-glow'; glow.mesh.userData.keep = true; glow.mesh.userData.mod = 'core/fauna'; F.glow = glow;
  const point = name => { const b = built[name] || {}; for (const k of ['ooma', 'isura', 'jellies', 'statues', 'sky', 'shore', 'sun']) F[k] = b[k]?.api || null; }; G.ev.on('stage', e => point(e.now)); F.point = point;
  for (const [n, make] of [['gate', m => m.createGate(G, glow)], ['kin', m => m.createKin(G, o => { o.userData.mod = 'core/fauna'; o.userData.keep = true; G.scene.add(o); }, glow)]]) if (!G.params.skip.some(s => ('fauna/' + n).includes(s))) try { const o = await make(await FILES[n]()); if (o) { core.push({ n, o }); F[n] = o.api; } } catch (e) { console.warn('[fauna] ' + n, e); }
  return { update(dt, t) { for (const c of core) safe(c.n, () => c.o?.update?.(dt, t)); }, endFrame() { glow.flush(); } };
}
export async function stage(G, st) {
  const parts = built[st.name] = {}, list = []; const F = api(G);
  for (const [k, file, fn] of PER[st.name] || []) { if (G.params.skip.some(s => ('fauna/' + file).includes(s))) continue; try { const m = await FILES[file](); const o = await m[fn](G, st, glow); if (o) { parts[k] = o; list.push([k, o]); F[k] ||= o.api; } } catch (e) { console.error('[fauna] build ' + k, e); } await st.slice(); }
  const all = (f, a, b) => { for (const [k, o] of list) if (o[f]) safe(k, () => o[f](a, b)); };
  return { update(dt, t) { all('update', dt, t); }, lateUpdate(dt, t) { all('lateUpdate', dt, t); }, sleep() { all('sleep'); glow?.flush(); }, wake() { F.point?.(st.name); all('wake'); } };
}
