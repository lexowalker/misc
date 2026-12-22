// Shader warm-up, so that nothing compiles or uploads in the middle of play.
// 1. kick(): after each module, hand its materials to the driver; linking runs on other threads while the next module builds. 2. compileAsync for the rest.
// 3. rehearse(): the real frame (shadow map, mirror, scene, bloom, shafts, composite) at thumbnail size with every hidden thing switched on, because a GPU
//    only builds its final pipelines, and only receives textures and vertex data, at the first draw.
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
export function rehearse(G, mods, spots, roots = [G.scene]) { // roots: a stage that has just been added, the rest has been seen before
  const R = G.renderer, post = G.post, P = G.player?.pos, cam = G.camera, s = { ...G.size }, un = [], cast = [], keep = [cam.position.clone(), cam.quaternion.clone(), P?.clone()];
  const size = (w, h) => { G.size.w = w; G.size.h = h; if (post) mods.find(m => m.name.includes('post'))?.resize?.(w, h); };
  try {
    size(96, 44);
    const show = () => { for (const r of roots) r.traverse(o => {
      if (o.isLight || o.isScene || o.isCamera) return; un.push([o, o.visible, o.frustumCulled, o.count, o.geometry, o.geometry?.instanceCount]); o.visible = true; o.frustumCulled = false; // culled or sleeping things must be drawn once too
      if (o.isInstancedMesh && !o.count) o.count = 1; if (o.geometry?.isInstancedBufferGeometry && o.geometry.instanceCount === 0) o.geometry.instanceCount = 1; }); };
    const only2 = () => { for (const r of roots) r.traverse(o => { if (o.isMesh && o.castShadow && !o.isSkinnedMesh && o.material.side !== 2) { cast.push(o); o.castShadow = false; } }); }; // three shares one depth material, so its variant depends on who was drawn just before: the skinned hero followed by a two-sided caster is a case of its own
    const back = () => { for (const o of cast.splice(0)) o.castShadow = true; for (const [o, v, f, c, g, i] of un.splice(0)) { o.visible = v; o.frustumCulled = f; if (o.isInstancedMesh) o.count = c; if (g?.isInstancedBufferGeometry) g.instanceCount = i; } };
    for (const [i, [x, y, z]] of spots.entries()) { cam.position.set(x, y, z); cam.lookAt(x, y - 0.6, z - 10); cam.updateMatrixWorld(true); P?.set(x, y - 1.6, z - 4); if (!i) show(); else if (i === spots.length - 1) { show(); only2(); } R.shadowMap.needsUpdate = true; try { if (post) post.render(); else R.render(G.scene, cam); } finally { back(); } }
  } finally { cam.position.copy(keep[0]); cam.quaternion.copy(keep[1]); cam.updateMatrixWorld(true); if (P && keep[2]) P.copy(keep[2]); size(s.w, s.h); Object.assign(G.size, s); }
}
