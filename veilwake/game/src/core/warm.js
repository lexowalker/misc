// Shader warm-up, so that nothing compiles or uploads in the middle of play.
// 1. kick(): after each module, hand its materials to the driver; linking runs on other threads while the next module builds. 2. compileAsync for the rest.
// 3. rehearse(): the real frame (shadow map, mirror, scene, bloom, shafts, composite) at thumbnail size with every hidden thing switched on, because a GPU
//    only builds its final pipelines, and only receives textures and vertex data, at the first draw.
import * as THREE from 'three';
export function kick(G) { if (!G.scene.environment) { try { G.sky?.preRender?.(); } catch { /* not ready */ } if (!G.scene.environment) return; } try { G.renderer.compile(G.scene, G.camera); } catch (e) { console.warn('[warm]', e); } }
const breath = () => new Promise(r => setTimeout(r));
export function texturesOf(G, f, roots) { // roots: only these objects, without the shared uniforms
  const seen = new Set(), t = x => { if (x?.isTexture && !x.isRenderTargetTexture && !seen.has(x)) { seen.add(x); f(x); } }, u = o => { for (const k in o) { const v = o[k]?.value; if (v?.isTexture) t(v); else if (Array.isArray(v)) v.forEach(t); } };
  if (!roots) u(G.U); for (const r of roots || [G.scene]) r.traverse(o => { for (const m of [].concat(o.material || [], o.customDepthMaterial || [])) { for (const k in m) if (m[k]?.isTexture) t(m[k]); if (m.uniforms) u(m.uniforms); if (m.userData?.vw?.uniforms) u(m.userData.vw.uniforms); } }); return seen;
}
export async function upload(G, tick) { // textures one by one, giving the page a breath, so the progress line keeps moving
  const l = []; texturesOf(G, t => { if (t.version > 0 && t.image) l.push(t); }); let t0 = performance.now();
  for (let i = 0; i < l.length; i++) { try { G.renderer.initTexture(l[i]); } catch (e) { console.warn('[warm] texture', l[i].name, e); } if (performance.now() - t0 > 24) { tick?.(i / l.length); await breath(); t0 = performance.now(); } } return l.length;
}
// Every variant of three's one depth material (plain or instanced, one or two sided, with a picture or without), drawn into the shadow map only: the material is 'invisible' until the
// shadow pass has begun, so the picture itself never asks for a program. Without this a variant would link at the first caster of its kind, in play.
function casters(G) {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(0.01, 0.01), first = []; let on = false; const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), mats = [[0, 0], [2, 0], [0, 1], [2, 1]].map(([side, pic]) => { const m = new THREE.MeshBasicMaterial({ side, map: pic ? white : null }); Object.defineProperty(m, 'visible', { get: () => on, set() {} }); return m; });
  for (let k = 0; k < 2; k++) for (const m of mats) for (const inst of [false, true]) { const o = inst ? new THREE.InstancedMesh(geo, m, 1) : new THREE.Mesh(geo, m); if (inst) o.setMatrixAt(0, new THREE.Matrix4()); o.castShadow = true; o.frustumCulled = false; g.add(o); }
  G.scene.traverse(o => { if (o.isMesh && o.castShadow) first.push([o, Object.hasOwn(o, 'onBeforeShadow'), o.onBeforeShadow]); }); for (const [o, , f] of first) o.onBeforeShadow = function (...a) { on = true; f.apply(this, a); };
  G.scene.add(g); return { off() { on = false; }, done() { for (const [o, own, f] of first) if (own) o.onBeforeShadow = f; else delete o.onBeforeShadow; G.scene.remove(g); geo.dispose(); for (const o of g.children) o.dispose?.(); for (const m of mats) m.dispose(); white.dispose(); } };
}
export function rehearse(G, mods, spots, roots = [G.scene]) { // roots: a stage that has just been added, the rest has been seen before
  const R = G.renderer, post = G.post, P = G.player?.pos, cam = G.camera, s = { ...G.size }, un = [], cast = [], keep = [cam.position.clone(), cam.quaternion.clone(), P?.clone()];
  const size = (w, h) => { G.size.w = w; G.size.h = h; if (post) mods.find(m => m.name.includes('post'))?.resize?.(w, h); };
  const cs = casters(G);
  try {
    size(96, 44);
    const show = () => { for (const r of roots) r.traverse(o => {
      if (o.isLight || o.isScene || o.isCamera) return; un.push([o, o.visible, o.frustumCulled, o.count, o.geometry, o.geometry?.instanceCount]); o.visible = true; o.frustumCulled = false; // culled or sleeping things must be drawn once too
      if (o.isInstancedMesh && !o.count) o.count = 1; if (o.geometry?.isInstancedBufferGeometry && o.geometry.instanceCount === 0) o.geometry.instanceCount = 1; }); };
    const only2 = () => { for (const r of roots) r.traverse(o => { if (o.isMesh && o.castShadow && !o.isSkinnedMesh && o.material.side !== 2) { cast.push(o); o.castShadow = false; } }); }; // three shares one depth material, so its variant depends on who was drawn just before: the skinned hero followed by a two-sided caster is a case of its own
    const back = () => { for (const o of cast.splice(0)) o.castShadow = true; for (const [o, v, f, c, g, i] of un.splice(0)) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = c; if (g?.isInstancedBufferGeometry) g.instanceCount = i; } };
    for (const [i, [x, y, z]] of spots.entries()) { cam.position.set(x, y, z); cam.lookAt(x, y - 0.6, z - 10); cam.updateMatrixWorld(true); P?.set(x, y - 1.6, z - 4); if (!i) show(); else if (i === spots.length - 1) { show(); only2(); } R.shadowMap.needsUpdate = true; cs.off(); try { if (post) post.render(); else R.render(G.scene, cam); } finally { back(); } }
  } finally { cs.done(); cam.position.copy(keep[0]); cam.quaternion.copy(keep[1]); cam.updateMatrixWorld(true); if (P && keep[2]) P.copy(keep[2]); size(s.w, s.h); Object.assign(G.size, s); }
}
