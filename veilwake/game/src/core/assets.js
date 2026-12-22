// Asset loading. Every lookup is safe: a missing file resolves to null and is logged once.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export async function init(G) {
  const cache = new Map(), gl = new GLTFLoader(), tl = new THREE.TextureLoader(); let total = 0, done = 0;
  const track = p => { total++; return p.finally(() => { done++; G.assets.onProgress?.(done / total); }); };
  const once = (k, f) => { if (!cache.has(k)) cache.set(k, track(f().catch(e => { console.warn('[assets] missing', k); return null; }))); return cache.get(k); };
  let manifest = null;
  const man = () => manifest ||= fetch('./assets/manifest.json').then(r => r.ok ? r.json() : null).catch(() => null);
  G.assets = {
    onProgress: null, manifest: man,
    model: n => once('m:' + n, async () => { const m = await man(); if (m && m.models && !m.models[n]) throw 0; const g = await gl.loadAsync(`./assets/models/${n}.glb`); return g; }),  // gltf {scene, animations}
    tex: (n, { srgb = false, repeat = true, aniso = 4, flipY = false } = {}) => once('t:' + n, async () => { const m = await man(); if (m && m.tex && !m.tex[n]) throw 0; const t = await tl.loadAsync(`./assets/tex/${n}`); t.flipY = flipY; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; }),
  };
  return {};
}
