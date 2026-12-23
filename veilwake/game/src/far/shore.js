// The far shore: beach, pearl terraces, coral forest, the bay with the nautilus, the black lagoon. Owner: shoreworld. Everything it draws stands where world/layout2.js says; contract in docs/API2.md, shoreworld.
//   shore/look.js materials, shore/build.js mesh kit, shore/ground.js sand and terrace fronts, shore/structure.js stone, shore/props.js nautilus, shells, chimes, anemones, shore/life.js small life, shore/fx.js falls, rays, petals
import * as THREE from 'three';
import { makeLook } from './shore/look.js';
import { makeWays, buildGround } from './shore/ground.js';
import { buildStone } from './shore/structure.js';
import { buildLife } from './shore/life.js';
import { buildProps, levels } from './shore/props.js';
import { buildFx } from './shore/fx.js';
export async function init(G, stage) {
  const M = await makeLook(G, stage), L = stage.L, T = {}, t0 = performance.now(), cam = new THREE.Vector3(), lap = n => { T[n] = Math.round(performance.now() - t0); };
  const part = async (n, f) => { try { const r = await f(); lap(n); return r; } catch (e) { console.error('[shore] ' + n, e); return null; } }; // one broken part never takes the others with it
  const ground = await part('ground', () => buildGround(G, stage, M, makeWays(L))); if (ground) stage.item('ground', { height: ground.height }); if (!ground) return {};
  const big = []; const stone = await part('stone', () => buildStone(G, stage, ground)); if (stone) { stage.item('platforms'); for (const n in stone.soups) { const s = stone.soups[n], cut = { bay: 48, forest: 56, lagoon: 86, gap: 75, beach: 75, far: 260 }[n] || 0; for (const g of s.parts(cut)) { const m = new THREE.Mesh(g, M.reef); m.name = 'shore-' + n; m.matrixAutoUpdate = false; m.receiveShadow = true; m.castShadow = n !== 'far'; m.userData.seen = s.seen; big.push(m); stage.add(m); } T[n + ' tris'] = s.tris | 0; await stage.slice(); } }
  const gl = async n => { const g = await stage.model(n); let r = null; g?.scene?.traverse(q => { if (q.isMesh && !r) r = q.geometry; }); return r; }, cg = await stage.model('coral'), coral = cg ? { a: await gl('coral'), b: await gl('coral_l') || await gl('coral'), c: await gl('coral_s') || await gl('coral_l') || await gl('coral'), mat: M.coral(cg) } : {}; const far = coral.b && levels(coral.b); if (far) [coral.c, coral.d, coral.e] = far; else if (coral.b) console.warn('[shore] coral levels do not fit the model: node tools/pipeline/shore_lods.mjs');
  const life = await part('life', () => buildLife(G, stage, M, ground, stone || { polyps: [], corals: [], strands: [] }, coral)); if (life && coral.a) stage.item('corals');
  const props = await part('props', () => buildProps(G, stage, M, ground)), fx = await part('fx', () => buildFx(G, stage, stone?.falls || [], M));
  if (props?.nautilus) stage.item('nautilus', { light(k) { props.nautilus.light = k; } }); if (props?.scallops) stage.item('scallops', props.scallops); if (props?.chimes) stage.item('chimes', props.chimes); if (props?.anemones) stage.item('bouncers', props.anemones);
  const N = L.NAUTILUS, lamp = (id, o) => { try { (G.env?.lamp || G.sky?.lamp)?.(id, o); } catch { /* no lamps yet */ } };
  const lamps = on => { lamp('shell:mouth', on && { x: N.x, y: 9, z: N.z - 6, r: 28, color: [1, .60, .48], k: 1.0 }); lamp('shell:up', on && { x: N.x, y: 23, z: N.z - 11, r: 28, color: [1, .60, .60], k: .75 }); L.SCALLOPS.forEach((s, i) => { if (!on) lamp('scallop' + i, null); }); };
  if (G.params?.dev || G.params?.manual) console.log('[shore]', JSON.stringify(T), life && JSON.stringify(life.counts));
  return { times: T, life, ground,
    update(dt, t) { cam.copy(G.camera.position); for (const m of big) { const [a, b] = m.userData.seen; m.visible = cam.y > 17 || cam.z < a && cam.z > b; } /* what the terraces hide is not drawn */ if (props) for (const f of props.update) f(dt, t, cam); if (props?.scallops) for (let i = 0; i < 3; i++) { const s = props.scallops[i], q = L.SCALLOPS[i], on = s.glow > .2; if (on || s.was) lamp('scallop' + i, on ? { x: q.x, y: q.y + 2, z: q.z, r: 13, color: [1, .64, .46], k: 2.6 * s.glow } : null); s.was = on; } if (fx?.rays && props?.nautilus) fx.rays.value = props.nautilus.light; },
    endFrame() { life?.endFrame(); }, wake() { lamps(true); }, sleep() { lamps(false); } };
}
