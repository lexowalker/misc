// THE GREY LAND (zones ash, hearts, husk): entry of the world module. Parts live in ./ash/*.js, positions in world/layout2.js, contract in docs/API2.md (ashworld).
import { createLife } from './ash/life.js';
import { shared, ASH_U } from './ash/shade.js';
import { makeTextures } from './ash/tex.js';
import { buildGround } from './ash/ground.js';
export async function init(G, stage) {
  const parts = [], X = { G, stage, parts }; if (!G.life) { G.life = createLife(G, stage); parts.push(G.life); G.life.mine = true; G.ev.on('pulse', p => { if (stage.awake) G.life.bloom(p.x, p.z, stage.L.LIFE.pulse + stage.L.LIFE.perHeart * (X.hearts?.count || 0)); }); }
  const T = X.tex = await makeTextures(G, stage); ASH_U.tT.value = T.tex; ASH_U.tS.value = T.small; X.sh = shared(G);
  X.ground = await buildGround(G, stage, X.sh); stage.item('ground', X.ground);
  for (const [name, file, f] of [['things', './ash/things.js', 'buildThings'], ['courses', './ash/courses.js', 'buildCourses'], ['husk', './ash/husk.js', 'buildHusk'], ['grow', './ash/grow.js', 'buildGrow']]) {
    if (G.params.skip.includes('ash-' + name)) continue; try { const m = await import(file); const r = await m[f](X); if (r) { X[name] = r; parts.push(r); } } catch (e) { console.error('[ash] ' + name, e); } await stage.slice(); }
  const each = (f, a, b) => { for (const p of parts) if (p[f]) try { p[f](a, b); } catch (e) { if ((p.errs = (p.errs || 0) + 1) < 4) console.error('[ash] ' + f, e); } };
  G.ashX = G.params.dev ? X : undefined;
  return { update(dt, t) { if (X.ground.north) X.ground.north.visible = !(G.story?.beat === 'homeward' || G.ride?.kind === 'homeward') || !stage.items.homeward || G.camera.position.z < -4700; each('update', dt, t); }, endFrame() { each('endFrame'); }, async wake() { await T.wake(); for (const p of parts) if (p.wake) await p.wake(); }, sleep() { each('sleep'); T.sleep(); } };
}
