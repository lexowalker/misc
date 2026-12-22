// Boot order, main loop, debug API. Keep this file small.
import * as THREE from 'three';
import { G, ev, params } from './core/ctx.js';
import * as layout from './world/layout.js';
G.layout = layout; window.G = params.dev || params.manual ? G : undefined;
const $ = s => document.querySelector(s), bar = $('#boot-bar i'), msg = $('#boot-msg');
const errors = []; const log = (m, e) => { errors.push(`${m}: ${e?.stack || e}`); console.error('[veilwake]', m, e); };
addEventListener('error', e => errors.push(String(e.message))); addEventListener('unhandledrejection', e => errors.push(String(e.reason?.stack || e.reason)));
// quality tier
const Q = { low: { name: 'low', dpr: 1.0, shadow: 1024, msaa: 2, density: 0.5, bloom: 4 }, med: { name: 'med', dpr: 1.35, shadow: 1024, msaa: 4, density: 0.75, bloom: 5 }, high: { name: 'high', dpr: 1.7, shadow: 1536, msaa: 4, density: 1, bloom: 5 } };
G.quality = { ...(Q[params.quality] || Q.high) };
G.canvas = $('#gl');
const renderer = G.renderer = new THREE.WebGLRenderer({ canvas: G.canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.js does the output transform
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false;
G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(58, 2.16, 0.12, 1400); G.camera.position.set(0, 3, 14); G.scene.add(G.camera);
const mods = [];
// [label, path]. Order matters: data first, then world, actors, presentation.
const LIST = [
  ['Gathering light', './render/materials.js'], ['', './core/assets.js'], ['', './core/input.js'], ['', './render/lightvolume.js'],
  ['Shaping the land', './world/terrain.js'], ['', './core/physics.js'], ['Lighting the sky', './render/sky.js'], ['Raising the water', './world/water.js'],
  ['Waking the forest', './world/flora.js'], ['', './world/structures.js'], ['', './vfx/vfx.js'], ['Calling your name', './actors/player.js'], ['', './core/camera.js'], ['Stirring the creatures', './actors/creatures.js'],
  ['', './render/post.js'], ['Tuning the stones', './audio/audio.js'], ['', './ui/ui.js'], ['', './story/dialog.js'], ['', './story/director.js'],
];
const only = new URLSearchParams(location.search).get('skip')?.split(',') || [];
function layoutStage() {
  // Always present a landscape stage. If the page is portrait on a touch device, rotate the stage 90 degrees.
  const W = innerWidth, H = innerHeight, rot = H > W && matchMedia('(pointer:coarse)').matches, st = $('#stage');
  const w = rot ? H : W, h = rot ? W : H; st.style.width = w + 'px'; st.style.height = h + 'px'; st.style.transform = rot ? `translate(${W}px,0) rotate(90deg)` : 'none'; st.classList.toggle('rotated', rot);
  Object.assign(G.size, { w, h, rotated: rot }); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); for (const m of mods) m.resize?.(w, h);
}
// client (screen) coords -> stage coords, handles the rotated stage
G.toStage = (cx, cy) => G.size.rotated ? { x: cy, y: innerWidth - cx } : { x: cx, y: cy };
let last = 0, slow = 0, fast = 0;
function sim(dt) { G.dt = dt; G.time += dt; G.U.uTime.value = G.time; for (const m of mods) if (m.update) try { m.update(dt, G.time); } catch (e) { fail(m, e); } for (const m of mods) if (m.lateUpdate) try { m.lateUpdate(dt, G.time); } catch (e) { fail(m, e); } for (const m of mods) m.endFrame?.(); }
function fail(m, e) { m.errs = (m.errs || 0) + 1; if (m.errs < 4) log('update ' + m.name, e); }
function render() { G.frame++; renderer.info.reset(); if (G.post) G.post.render(); else renderer.render(G.scene, G.camera); }
function loop(t) {
  requestAnimationFrame(loop); const raw = Math.min(0.1, (t - last) / 1000 || 0.016); last = t; if (G.paused) { return; }
  sim(Math.min(raw, 0.05) * G.timeScale); render();
  // dynamic resolution: react to sustained slow or fast frames
  if (G.time > 4 && !params.dev) { if (raw > 0.0215) { slow++; fast = 0; } else if (raw < 0.0175) { fast++; slow = Math.max(0, slow - 1); } if (slow > 45) { slow = 0; G.post?.scaleRes?.(0.88); } if (fast > 900) { fast = 0; G.post?.scaleRes?.(1.08); } }
}
(async () => {
  let i = 0; const progress = (f, m) => { bar.style.width = Math.round(f * 100) + '%'; if (m) msg.textContent = m; };
  for (const [label, path] of LIST) {
    if (only.some(o => path.includes(o))) { i++; continue; }
    progress(i / LIST.length, label); const t0 = performance.now();
    try { const m = await import(path); const r = (await m.init(G)) || {}; r.name = path; mods.push(r); } catch (e) { log('init ' + path, e); }
    if (params.dev || params.manual) console.log('[init]', path, Math.round(performance.now() - t0) + 'ms'); i++; await new Promise(r => setTimeout(r));
  }
  try { G.lightvol?.bake(); } catch (e) { log('bake', e); }
  layoutStage(); let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layoutStage, 60); }); addEventListener('orientationchange', () => setTimeout(layoutStage, 250));
  document.addEventListener('visibilitychange', () => { G.paused = document.hidden; G.ev.emit('visible', !document.hidden); last = performance.now(); });
  progress(1, 'Opening your eyes');
  sim(0.016); try { await renderer.compileAsync?.(G.scene, G.camera); } catch (e) { log('compile', e); } render();
  const boot = $('#boot'); boot.style.opacity = 0; setTimeout(() => boot.remove(), params.manual ? 0 : 1300);
  G.ready = true; ev.emit('ready');
  if (!params.manual) requestAnimationFrame(t => { last = t; loop(t); });
  // Debug API used by tools/*.mjs
  window.__vw = { G, errors, ready: true, step(dt = 1 / 30, n = 1) { for (let k = 0; k < n; k++) sim(dt); }, render, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, geo: renderer.info.memory.geometries, pos: G.player?.pos?.toArray().map(v => +v.toFixed(2)), beat: G.story?.beat, time: +G.time.toFixed(2), errors: errors.length }) };
})();
