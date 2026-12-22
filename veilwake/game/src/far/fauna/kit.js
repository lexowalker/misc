// Small shared things for the creatures beyond the gate: promises that a generator can poll, geometry helpers, eased parameters.
import * as THREE from 'three';
import { noiseVolume, clamp, lerp, sm, damp, wrap, TAU, rng, bakeGeo, glowBatch, sparkPool, merge, tube, GLSL_TRANS } from '../../actors/creatures/util.js';
export { noiseVolume, clamp, lerp, sm, damp, wrap, TAU, rng, bakeGeo, glowBatch, sparkPool, merge, tube, GLSL_TRANS };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// a promise with .done and .value, for `yield* until(() => h.done)`
export function later() { let res; const p = new Promise(r => { res = r; }); p.done = false; p.finish = v => { if (p.done) return; p.done = true; p.value = v; res(v); }; return p; }
export const ready = v => { const p = later(); p.finish(v); return p; };
// an action that runs over time: go(secs) starts, step(dt) returns 0..1 (raw), .p is the handle
export function action() { const a = { on: false, k: 0, T: 1, p: ready(), go(T) { a.p.finish(); a.on = true; a.k = 0; a.T = T; return a.p = later(); }, set(k) { a.on = false; a.k = k; a.p.finish(); }, step(dt) { if (a.on) { a.k = Math.min(1, a.k + dt / a.T); if (a.k >= 1) { a.on = false; a.p.finish(); } } return a.k; } }; return a; }
export const meshOf = gltf => { let m = null; gltf?.scene?.traverse(o => { if (o.isMesh) m ||= o; }); return m; };
// geometry that shares all arrays with the asset but may carry extra attributes. The asset itself is never touched
export function borrow(src) { const g = new THREE.BufferGeometry(); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); g.boundingBox = src.boundingBox; g.boundingSphere = src.boundingSphere; return g; }
export const noiseU = { uNoi: { value: null } }; export const useNoise = () => { noiseU.uNoi.value ||= noiseVolume(); return noiseU; };
// GLSL shared by several bodies: thin film colours of nacre
export const GLSL_NACRE = 'vec3 nacre(float x){ return .5+.5*cos(6.2832*(x+vec3(.0,.34,.67))); }';
