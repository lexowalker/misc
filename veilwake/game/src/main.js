// Boot order, main loop, debug API. Loading, warm-up and quality live in core/assets.js, core/warm.js and core/quality.js.
import * as THREE from 'three';
import { G, ev, params, stageOf } from './core/ctx.js';
import * as layout from './world/layout.js';
import { prefetch, net, patient } from './core/assets.js';
import { pickTier, governor } from './core/quality.js';
import { kick, upload, rehearse, texturesOf } from './core/warm.js';
import { back, watch } from './core/lost.js';
const V = window.__veil || { tries: 9, fail() {} }; V.main = true; // the watch in index.html: knows how to reload, and what to say when the network fails
const TEST = params.manual || params.dev; if (TEST) net.patience = 120; prefetch();
G.layout = layout; window.G = params.dev || params.manual ? G : undefined;
const $ = s => document.querySelector(s), bar = $('#boot-bar i'), msg = $('#boot-msg'), T0 = performance.now(), B = { times: {}, marks: [], tier: null, start: Math.round(T0), steps: {} };
const errors = [], log = (m, e) => { errors.push(`${m}: ${e?.stack || e}`); console.error('[veilwake]', m, e); };
addEventListener('error', e => errors.push(String(e.message))); addEventListener('unhandledrejection', e => errors.push(String(e.reason?.stack || e.reason)));
// [label, path]. Order matters: data first, then world, actors, presentation.
const LIST = [
  ['Gathering light', './render/materials.js'], ['', './core/assets.js'], ['', './core/input.js'], ['', './render/lightvolume.js'],
  ['Shaping the land', './world/terrain.js'], ['', './core/physics.js'], ['Lighting the sky', './render/sky.js'], ['Raising the water', './world/water.js'],
  ['Waking the forest', './world/flora.js'], ['', './world/structures.js'], ['', './vfx/vfx.js'], ['', './actors/herobody.js'], ['Calling your name', './actors/player.js'], ['', './core/camera.js'], ['Stirring the creatures', './actors/creatures.js'], ['', './core/stages.js'],
  ['', './render/post.js'], ['Tuning the stones', './audio/audio.js'], ['', './ui/ui.js'], ['', './story/dialog.js'], ['', './story/director.js'],
];
const only = params.skip, OPTIONAL = /lightvolume|water|flora|vfx|creatures|audio|dialog/; // without one of these the game is poorer but can be played to the end
// A browser remembers a module that failed, so asking again does not help: the page reloads by itself, twice at most. After that the player is asked, unless the game can do without the file.
const broken = (p, e) => { log('load ' + p, e); if (TEST || !V.done || (V.tries > 1 && OPTIONAL.test(p))) return {}; V.fail(p); return new Promise(() => {}); };
const code = LIST.map(([, p]) => only.some(o => p.includes(o)) ? null : (V.tries > 1 && !OPTIONAL.test(p) ? import(p) : patient(import(p))).then(m => ({ m }), e => broken(p, e))); // all files at once, not one round trip after another
net.code = Promise.all(code); net.lost = k => { if (V.tries < 2 && !TEST) V.fail(k); }; // a model that could not be had, neither packed nor plain
G.canvas = $('#gl'); let renderer;
try { renderer = G.renderer = new THREE.WebGLRenderer({ canvas: G.canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); } catch (e) { msg.textContent = 'Veilwake needs WebGL 2, which this browser does not offer.'; throw e; }
renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // post.js does the output transform
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.info.autoReset = false; renderer.debug.checkShaderErrors = params.dev || params.manual; // the check forces every compile to finish on the spot
G.quality = pickTier(renderer, params, back); G.lighter = !!back; B.tier = `${G.quality.name} (probe ${G.quality.probe})`; G.restore = back?.save || null; if (stageOf(G.restore?.beat) && !params.start) params.far = stageOf(G.restore.beat); watch(G);
G.scene = new THREE.Scene(); G.camera = new THREE.PerspectiveCamera(58, 2.16, 0.12, 1400); G.camera.position.set(0, 3, 14); G.scene.add(G.camera);
const mods = [], gov = G.governor = governor(G);
function layoutStage(force) {
  // Always present a landscape stage. If the page is portrait on a touch device, rotate the stage 90 degrees.
  const W = innerWidth, H = innerHeight; if (!W || !H) return; const rot = H > W && matchMedia('(pointer:coarse)').matches, st = $('#stage'), w = rot ? H : W, h = rot ? W : H; if (force !== true && G.size.w === w && G.size.h === h && G.size.rotated === rot) return;
  st.style.width = w + 'px'; st.style.height = h + 'px'; st.style.transform = rot ? `translate(${W}px,0) rotate(90deg)` : 'none'; st.classList.toggle('rotated', rot); gov.hold = Math.max(gov.hold, 1.5);
  Object.assign(G.size, { w, h, rotated: rot }); G.camera.aspect = w / h; G.camera.updateProjectionMatrix(); for (const m of mods) m.resize?.(w, h); G.redraw = true;
}
// client (screen) coords -> stage coords, handles the rotated stage
G.toStage = (cx, cy) => G.size.rotated ? { x: cy, y: innerWidth - cx } : { x: cx, y: cy };
function fail(m, e) { m.errs = (m.errs || 0) + 1; if (m.errs < 4) log('update ' + m.name, e); }
function sim(dt) { G.dt = dt; G.time += dt; G.U.uTime.value = G.time; for (const m of mods) if (m.update && !m.asleep) try { m.update(dt, G.time); } catch (e) { fail(m, e); } for (const m of mods) if (m.lateUpdate && !m.asleep) try { m.lateUpdate(dt, G.time); } catch (e) { fail(m, e); } for (const m of mods) if (m.endFrame && !m.asleep) try { m.endFrame(); } catch (e) { fail(m, e); } }
function render() { if (G.lost) return; G.redraw = false; G.frame++; renderer.info.reset(); if (G.post) G.post.render(); else renderer.render(G.scene, G.camera); }
let last = 0, lastRaf = 0, per = 16.7, beat = 16.7, hud = null;
function loop(t) {
  requestAnimationFrame(loop); const gap = t - lastRaf; lastRaf = t; if (G.paused) { last = t; if (G.redraw && !document.hidden) render(); return; } // a new canvas size empties the picture, also behind the settings panel
  if (gap > 3 && gap < 40) per += (gap - per) * (gap < per ? 0.15 : 0.02); // refresh interval of the display
  const d = t - last; if (d <= 0 || (per < 10.5 && d < 16.67 - per * 0.5)) return; last = t; // 120 Hz screens: draw every second refresh, 60 is the target
  gov.frame(d); let s = Math.min(d, 100); const n = Math.round(s / beat); if (n > 0 && n < 5 && Math.abs(s - n * beat) < beat * 0.25) { beat += (s / n - beat) * 0.04; s = n * beat; } // timestamps are coarse on iOS, step by whole refreshes for even motion
  s /= 1000; const steps = Math.max(1, Math.ceil(s / 0.0338)); for (let i = 0; i < steps; i++) sim(s / steps * G.timeScale); // never a physics step longer than about 1/30 s
  if (G.frame & 1) G.assets?.pump?.(1); render(); if (hud) hud(d);
}
const breath = () => new Promise(r => setTimeout(r)), step = n => { B.steps[n] = Math.round(performance.now()); };
const mark = name => B.marks.push({ name, tex: new THREE.Texture().id, geo: new THREE.BufferGeometry().id }); // tools/perf.mjs: who made which texture
(async () => {
  // the line of light follows real work: downloads 40 %, building the world 35 %, shaders and textures 25 %
  let built = 0, warm = 0, shown = 0; const progress = m => { const dl = Math.min(1, net.got / net.want), f = Math.max(shown, 0.4 * dl + 0.35 * built + 0.25 * warm); shown = f; bar.style.width = (f * 100).toFixed(1) + '%'; if (m) V.label = m; if (!V.slow) msg.textContent = V.label; };
  const tick = setInterval(progress, 120); layoutStage(true);
  for (let i = 0; i < LIST.length; i++) {
    const [label, path] = LIST[i], name = path.slice(2); if (!code[i]) continue; progress(label); await breath(); if (V.dead) return; const { m } = await code[i]; if (!m?.init) continue;
    mark(name); const t0 = performance.now(); try { const r = (await m.init(G)) || {}; r.name = path; mods.push(r); for (const o of G.scene.children) o.userData.mod ??= name; } catch (e) { log('init ' + path, e); }
    B.times[name] = Math.round(performance.now() - t0); built = (i + 1) / LIST.length; if (/sky|water|flora|structures|vfx|player|creatures/.test(path)) kick(G);
  }
  V.built = net.open = true; mark('runtime'); step('built'); if (G.post?.setQuality) { const f = G.post.setQuality; G.post.setQuality = q => { f(q); G.redraw = true; }; } try { G.lightvol?.bake(); } catch (e) { log('bake', e); } step('baked'); if (G.stages) { G.stages.mods = mods; G.stages.render = render; }
  if (params.far && G.stages) { progress('Crossing over'); try { await G.stages.startAt(params.start || params.open || G.restore?.beat, { boot: true }); } catch (e) { log('far start', e); } step('far'); }
  layoutStage(true); let rt; const relayout = () => { clearTimeout(rt); rt = setTimeout(layoutStage, 60); }; addEventListener('resize', relayout); visualViewport?.addEventListener('resize', relayout); addEventListener('orientationchange', () => { for (const ms of [120, 400, 900]) setTimeout(layoutStage, ms); }); // iOS reports the old size for a while after turning
  const seen = () => { G.paused = document.hidden || !!G.lost; ev.emit('visible', !document.hidden); last = performance.now(); gov.hold = Math.max(gov.hold, 1); G.redraw = true; }; document.addEventListener('visibilitychange', seen); addEventListener('pageshow', e => { if (e.persisted) seen(); });
  for (const n of ['pointerup', 'touchend', 'keydown']) addEventListener(n, gov.wake, { capture: true, passive: true });
  G.assets?.booted?.(); G.ready = true; ev.emit('ready'); sim(0.016); warm = 0.1; progress('Opening your eyes');
  if (params.manual) { await G.assets?.all?.(); while (G.assets?.pending) { G.assets.pump(8); await breath(); } } else { const end = performance.now() + 1200; while (G.assets?.pump?.(2) && performance.now() < end) await breath(); } // whatever has arrived goes in now, the rest follows behind the title
  step('textures'); await upload(G, k => { warm = 0.1 + 0.3 * k; }); warm = 0.4; step('uploaded'); try { await renderer.compileAsync?.(G.scene, G.camera); } catch (e) { log('compile', e); } warm = 0.8; step('compiled'); await breath();
  try { rehearse(G, mods, G.stages?.spots[G.stages.now] || [[0, 6, -206], [0, 6, 8], [0, 66, -500]]); } catch (e) { log('rehearsal', e); } step('rehearsed'); texturesOf(G, t => G.assets?.retire?.(t)); warm = 1; clearInterval(tick); progress(); render(); step('ready'); V.done?.(); if (G.stages) setTimeout(() => G.stages.code.early(), 1500); // chapters two and three, 0.7 MB of source, while the title stands
  const boot = $('#boot'); if (params.manual) boot.remove(); else { boot.style.opacity = 0; boot.style.pointerEvents = 'none'; /* an early tap belongs to the title */ setTimeout(() => boot.remove(), 1300); requestAnimationFrame(t => { last = lastRaf = t; loop(t); }); }
  if (navigator.wakeLock) { let lock = null; const hold = () => { if (lock || document.hidden) return; navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener('release', () => { lock = null; }); }, () => {}); }; addEventListener('pointerup', hold); } // scenes run longer than the iPhone's auto-lock
  if (params.perf) { const e = document.createElement('pre'); e.style.cssText = 'position:fixed;left:50%;top:4px;z-index:60;font:11px/1.3 monospace;color:#9f9;background:#000a;padding:4px 8px;pointer-events:none'; document.body.append(e); let k = 0, a = 0, w = 0; hud = d => { k++; a += d; w = Math.max(w, d); if (a < 500) return; const i = renderer.info.render; e.textContent = `${(1000 * k / a).toFixed(0)} fps  worst ${w.toFixed(0)} ms  ${B.tier} step ${gov.level}  ${G.post?.width}x${G.post?.height}\n${i.calls} calls ${(i.triangles / 1000).toFixed(0)}k tris  ${renderer.info.programs.length} prog  boot ${(B.steps.ready / 1000).toFixed(1)} s  errors ${errors.length}`; k = a = w = 0; }; }
  // Debug API used by tools/*.mjs
  window.__vw = { G, errors, boot: B, ready: true, step(dt = 1 / 30, n = 1) { for (let k = 0; k < n; k++) sim(dt); }, render, stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, tex: renderer.info.memory.textures, geo: renderer.info.memory.geometries, pos: G.player?.pos?.toArray().map(v => +v.toFixed(2)), beat: G.story?.beat, time: +G.time.toFixed(2), errors: errors.length }) };
})();
