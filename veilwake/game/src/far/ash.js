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
  // sky.js asks for a shadow window of 30 m each way, but three only takes that over when it makes the shadow map itself, and here the map is made by hand: it stayed at 5 m and nobody stood on his own shadow. Right for this land, put back when it sleeps
  let kept = null; const shade = on => { const c = G.sky?.sun?.shadow?.camera; if (!c) return; if (on && !kept) { kept = [c.projectionMatrix.clone(), c.projectionMatrixInverse.clone()]; c.updateProjectionMatrix(); } else if (!on && kept) { c.projectionMatrix.copy(kept[0]); c.projectionMatrixInverse.copy(kept[1]); kept = null; } };
  G.ashX = G.params.dev ? X : undefined;
  return { update(dt, t) { if (X.ground.north) X.ground.north.visible = !(G.story?.beat === 'homeward' || G.ride?.kind === 'homeward') || !stage.items.homeward || G.camera.position.z < -4700; each('update', dt, t); }, endFrame() { each('endFrame'); }, async wake() { shade(true); await T.wake(); for (const p of parts) if (p.wake) await p.wake(); }, sleep() { shade(false); each('sleep'); T.sleep(); } };
}
