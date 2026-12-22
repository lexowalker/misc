// Global game context. Modules attach their public API here. See docs/DESIGN.md.
import * as THREE from 'three';
const listeners = {};
export const ev = {
  on(n, f) { (listeners[n] ||= []).push(f); return () => { listeners[n] = listeners[n].filter(g => g !== f); }; },
  once(n, f) { const off = ev.on(n, a => { off(); f(a); }); return off; },
  emit(n, a) { const l = listeners[n]; if (l) for (const f of l.slice()) { try { f(a); } catch (e) { console.error('[ev ' + n + ']', e); } } },
};
const q = new URLSearchParams(location.search), HASH = { platform: 'offer', 'far-shore': 'shore', 'quiet-sun': 'ash' }, FAR = { passage: 'passage', shore: 'shore', shell: 'shore', elder: 'shore', flight: 'flight', ash: 'ash', hearts: 'ash', sun: 'ash', homeward: 'ash' };
const plain = (() => { try { return HASH[location.hash.replace(/^#/, '').split('&').find(s => HASH[s])] || ''; } catch { return ''; } })();
export const stageOf = beat => FAR[beat] || ''; // the stage a beat of chapters two and three needs, '' = home
export const params = {
  dev: q.has('dev'),            // dev tools, no title, keyboard
  manual: q.has('manual'),      // sim only advances through __vw.step()
  start: q.get('start') || '',  // gloam | nim | fen | isles | sage | finale : jump to beat (chapter two and three: BEATS2 of world/layout2.js)
  open: plain,                  // beat behind the title: #platform offer, #far-shore shore, #quiet-sun ash. One tap on the title starts it
  far: FAR[q.get('start') || plain] || '', // stage that is built and awake before the first picture, '' = home
  quality: q.get('q') || '',    // low | med | high
  mute: q.has('mute'),
  perf: q.has('perf'),          // small frame rate and draw call readout, for testing on a real phone
  squeeze: q.has('squeeze'),    // compress textures in manual (test) runs too, always on in play
  skip: q.get('skip')?.split(',') || [], // leave out modules whose path contains one of these
};
export const G = {
  THREE, ev, params, scene: null, camera: null, renderer: null, canvas: null,
  U: null, mat: null, post: null, sky: null, terrain: null, phys: null, layout: null, flora: null, lightvol: null,
  player: null, cam: null, creatures: null, vfx: null, story: null, dialog: null, ui: null, input: null, audio: null, assets: null,
  time: 0, dt: 0, frame: 0, paused: false, timeScale: 1,
  size: { w: 844, h: 390, dpr: 1, rotated: false }, // stage size in CSS px, always landscape
  quality: { name: 'high', dpr: 1.7, shadow: 1536, msaa: 4, density: 1, bloom: 5, tex: 2048 }, // set by core/quality.js before any module runs
  governor: null, restore: null, lost: false, lighter: false, redraw: false, // runtime quality control, save carried over a reload, WebGL context gone, started lighter after such a loss, draw one frame although paused
  stats: { motes: 0, motesTotal: 0, startTime: 0 },
};
