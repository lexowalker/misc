// The singing shells. A shell sings a phrase while its chime corals light in order; he answers by touching them, or by opening his hand near one.
// Kind to thumbs: a chime he only runs past does not count as wrong, a wrong one costs a soft low note, after two mistakes the next chime glows, and a player who stays stuck is helped to the end.
import * as THREE from 'three';
import * as L2 from '../world/layout2.js';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh } from '../vfx/common.js';
const E = L2.ECHO, damp = (r, dt) => 1 - Math.exp(-r * dt);
export const SONG = [[0, 2, 1], [1, 0, 3, 2], [2, 0, 1, 3, 1]], TIMES = { hear: 12, leave: 24, gap: [0.78, 0.7, 0.62], start: 0.9, again: 7, wrong: 1.3, touch: 1.25, linger: 0.35, hint: 2, help: 5, max: 110 }; // help: mistakes after which the glow never goes, max: seconds beside it until it finishes by itself
const SND = ['echo_a', 'echo_b', 'echo_c', 'echo_d'];
export function create(G, M) {
  const P = G.player, ev = G.ev, v = new THREE.Vector3(), rip = []; let waveN = 0;
  const shells = L2.SCALLOPS.map((s, i) => ({ id: i, def: s, x: s.x, y: s.y, z: s.z, chimes: s.chimes, song: SONG[i], state: 'off', lit: [0, 0, 0, 0], petals: 0, notes: s.notes, glow: 0, hint: -1, hintK: 0, open: 0, miss: 0, step: 0, t: 0, n: 0, quiet: 0, tired: 0, stay: 0, in: [0, 0, 0, 0], used: [false, false, false, false] }));
  const done = s => shells.filter(q => q.state === 'done').length;
  const A = G.echo = M.echo = { shells, SONG, TIMES, start(i) { for (const s of shells) if ((i == null || s.id === i) && s.state === 'off') s.state = 'idle'; return i == null ? null : wait(i); }, stop() { for (const s of shells) if (s.state !== 'done') { s.state = 'off'; s.hint = -1; } }, reset() { for (const s of shells) Object.assign(s, { state: 'off', petals: 0, step: 0, miss: 0, hint: -1, open: 0, tired: 0, stay: 0 }); }, finish(i, silent = true) { win(shells[i], silent); }, get current() { return cur; } };
  function wait(i) { const s = shells[i]; if (!s.h || s.h.done && s.state !== 'done') { s.h = M.handle({}); if (s.state === 'done') s.h.finish(true); } return s.h; }
  let cur = null; const at = (s, n) => { const c = s.chimes[n]; return v.set(c.x, s.y + c.h * 0.62, c.z); };
  function sound(s, n, vol = 1) { G.audio?.play?.(SND[n], { pos: at(s, n), vol }); s.lit[n] = 1; ripple(s, n); ev.emit('echo', { shell: s.id, what: 'note', note: n, step: s.step }); }
  function ripple(s, n) { const c = s.chimes[n]; rip[waveN++ % 6] = { x: c.x, y: s.y + 0.14, z: c.z, t: 0, c: E.colors[n], big: 0 }; G.vfx?.burst?.('ripple', at(s, n), { color: E.colors[n] }); if (s.id === 0) G.env?.ripple?.(c.x, c.z, 2); }
  function sing(s) { s.state = 'singing'; s.n = 0; s.step = 0; s.petals = 0; s.t = TIMES.start; s.quiet = 0; s.hint = -1; ev.emit('echo', { shell: s.id, what: 'sing' }); G.audio?.play?.('shell_sing', { pos: v.set(s.x, s.y + 1.5, s.z), vol: 0.8 }); if (P.speed < 3) G.cam?.gaze?.(v.set(s.x, s.y + 2.5, s.z), 1.6, 0.6); }
  function win(s, silent) {
    if (!s || s.state === 'done') return; s.state = 'done'; s.petals = s.notes; s.hint = -1; const count = done(); if (!silent) { s.fan = 0; G.audio?.play?.('echo_ok', { pos: v.set(s.x, s.y + 1.5, s.z) }); G.audio?.play?.('shell_sing', { pos: v, vol: 1 }); G.vfx?.burst?.('bloom', v, { color: [1, 0.72, 0.62], r: 0.6 }); G.vfx?.wave?.(v, { radius: 26, grow: 2.6, life: 3.8, amp: 0.7 }); G.ui?.touch?.buzz?.(45); rip[waveN++ % 6] = { x: s.x, y: s.y + 0.16, z: s.z, t: 0, c: [1, 0.8, 0.6], big: 1 }; }
    ev.emit('echo', { shell: s.id, what: 'done' }); ev.emit('shell', { id: s.id, count, silent: !!silent }); s.h?.finish(true);
  }
  function answer(s, n, soft) { // soft: only a touch in passing. Wrong ones of that kind are not counted
    if (s.state === 'singing' && s.n > 0 && s.n >= s.song.length) { s.state = 'listening'; } // he starts while the last note still rings
    if (s.state !== 'listening') return false; const want = s.song[s.step], ok = n === want; if (!ok && soft) return false; s.quiet = 0;
    if (ok) { sound(s, n); s.step++; s.petals = Math.max(s.petals, s.step); s.hint = s.miss >= TIMES.help ? s.song[s.step] ?? -1 : -1; G.ui?.touch?.buzz?.(12); ev.emit('echo', { shell: s.id, what: 'right', note: n, step: s.step }); if (s.step >= s.song.length) { s.state = 'winning'; s.t = 0.55; } return true; }
    s.miss++; s.state = 'sorry'; s.t = TIMES.wrong; s.petals = 0; s.lit[n] = 0.35; G.audio?.play?.('echo_wrong', { pos: at(s, n) }); G.ui?.touch?.buzz?.(22); ev.emit('echo', { shell: s.id, what: 'wrong', note: n, step: s.step }); return true;
  }
  function nearest(s, max) { let b = -1, bd = max; const cy = G.cam?.yaw ?? Math.PI, fx = Math.sin(P.facing), fz = Math.cos(P.facing), cx = Math.sin(cy), cz = Math.cos(cy); for (let i = 0; i < 4; i++) { const c = s.chimes[i], dx = c.x - P.pos.x, dz = c.z - P.pos.z, d = Math.hypot(dx, dz) || 1, a = d > 1.4 ? ((dx * fx + dz * fz) + (dx * cx + dz * cz)) / d * 0.7 : 1.4; if (d - a < bd) { bd = d - a; b = i; } } return b; }
  M.taker('chime', () => { const s = cur; if (!s || !M.free() || s.state !== 'listening' && !(s.state === 'singing' && s.n >= s.song.length)) return false; const n = nearest(s, 6); if (n < 0) return false; P.gesture?.(); answer(s, n, false); return true; });
  function update(dt, t, st) {
    const now = G.stages?.now === 'shore'; cur = null; if (!now) { M.offer(null, 'chime'); return; } let bd = TIMES.hear + 4;
    for (let i = 0; i < shells.length; i++) {
      const s = shells[i], d = Math.hypot(s.x - P.pos.x, s.z - P.pos.z) + Math.abs(s.y - P.pos.y) * 1.5; for (let k = 0; k < 4; k++) s.lit[k] *= 1 - damp(s.state === 'done' ? 0.9 : 2.4, dt); const busy = s.state === 'singing' || s.state === 'listening' || s.state === 'sorry' || s.state === 'winning';
      s.glow += ((s.state === 'singing' ? 1 : s.state === 'done' ? 0.7 : busy ? 0.35 : 0.12) - s.glow) * damp(3, dt); s.open += ((s.state === 'done' ? 1 : 0.18 + 0.14 * s.petals + (s.state === 'singing' ? 0.12 : 0)) - s.open) * damp(2.2, dt); s.hintK += ((s.hint >= 0 ? 1 : 0) - s.hintK) * damp(3, dt); if (s.hint >= 0) s.lit[s.hint] = Math.max(s.lit[s.hint], 0.34 + 0.2 * Math.sin(G.time * 5));
      if (s.state === 'done') { if (s.fan != null) { const o = Math.floor(s.fan * 7); s.fan += dt; if (Math.floor(s.fan * 7) !== o) s.lit[o % 4] = 1; if (s.fan > 1.7) s.fan = null; } else if (Math.random() < dt * 0.35) s.lit[(Math.random() * 4) | 0] = 0.6; continue; } if (s.state === 'off') continue;
      if (busy && d < bd) { bd = d; cur = s; } if (busy) { if (d < TIMES.hear + 4) s.stay += dt; if (d > TIMES.leave) { s.state = 'idle'; s.hint = -1; continue; } }
      if (s.state === 'idle') { if (d < TIMES.hear && P.mode === 'walk' && M.free()) sing(s); continue; }
      if (s.state === 'singing') { s.t -= dt; if (s.t <= 0) { if (s.n < s.song.length) { sound(s, s.song[s.n], 0.95); s.n++; s.t = TIMES.gap[i]; } else { s.state = 'listening'; s.quiet = 0; if (s.miss >= TIMES.hint || s.tired >= 2) s.hint = s.song[0]; } } }
      else if (s.state === 'sorry') { s.t -= dt; if (s.t <= 0) sing(s); }
      else if (s.state === 'winning') { s.t -= dt; if (s.t <= 0) win(s, false); }
      else if (s.state === 'listening') {
        s.quiet += dt; if (s.quiet > TIMES.again) { if (s.step === 0) s.tired++; else s.tired += 0.5; sing(s); continue; } if ((s.miss >= TIMES.hint || s.tired >= 2) && s.hint < 0 && s.quiet > 0.9) s.hint = s.song[s.step];
        if (s.stay > TIMES.max && s.quiet > 1) { s.quiet = 0.2; answer(s, s.song[s.step], false); continue; }
        for (let k = 0; k < 4; k++) { const c = s.chimes[k], q = Math.hypot(c.x - P.pos.x, c.z - P.pos.z), r = TIMES.touch; if (q > r + 0.7 || Math.abs(P.pos.y - s.y) > 3) { s.used[k] = false; s.in[k] = 0; } else if (q < r && !s.used[k]) { s.in[k] += dt; if (answer(s, k, !(s.in[k] > TIMES.linger && P.speed < 2.5))) s.used[k] = true; if (s.state !== 'listening') break; } }
      }
    }
    M.offer(cur && cur.state === 'listening' && nearest(cur, 6) >= 0 ? 'chime' : null, 'chime');
  }
  // ---------- light: rings that run over the ground from every note
  const N = 6, a = new Float32Array(N * 4), c = new Float32Array(N * 4); let mesh = null, ia, ic;
  function stage(s) { if (s.name !== 'shore' || !G.scene) return; const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute('aI', ia = new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aC', ic = new THREE.InstancedBufferAttribute(c, 4)); ia.setUsage(THREE.DynamicDrawUsage); ic.setUsage(THREE.DynamicDrawUsage); g.instanceCount = N;
    mesh = fxMesh(g, fxMaterial({ uniforms: base(), vert: /* glsl */`attribute vec4 aI,aC; varying vec2 vU; varying vec4 vC; ${FOG_GLSL} void main(){ float k=aC.w; if(k<=0.||k>=1.){ gl_Position=vec4(0.,0.,-2.,1.); return; } highp vec3 p=aI.xyz+position*aI.w; vU=position.xz; vC=vec4(aC.rgb*vxT(p,cameraPosition),k); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      frag: /* glsl */`varying vec2 vU; varying vec4 vC; ${NOISE_GLSL} void main(){ float r=length(vU),k=vC.w; if(r>1.) discard; float an=atan(vU.y,vU.x); float f=1.-pow(max(1.-k,0.),2.6), w=.018+.03*k, s=0.; for(int i=0;i<3;i++){ float q=f*(1.-.2*float(i))+.012*sin(an*5.+float(i)*2.+k*6.); float d=r-q; s+=exp(-d*d/(w*w))*(1.-.27*float(i)); } float in1=smoothstep(f,f*.35,r)*.05; gl_FragColor=vec4(vC.rgb*(s*1.5+in1)*pow(max(1.-k,0.),1.3)*smoothstep(0.,.05,k),0.); }` }), 12); mesh.name = 'echo'; s.add(mesh); }
  function lateUpdate(dt) { if (!mesh) return; let on = false; for (let i = 0; i < N; i++) { const q = rip[i]; if (q) { q.t += dt / (q.big ? 2.4 : 1.35); on ||= q.t < 1; } const o = i * 4; if (!q || q.t >= 1) { c[o + 3] = 0; continue; } a[o] = q.x; a[o + 1] = q.y; a[o + 2] = q.z; a[o + 3] = q.big ? 15 : 5.2; c[o] = q.c[0] * 1.7; c[o + 1] = q.c[1] * 1.7; c[o + 2] = q.c[2] * 1.7; c[o + 3] = Math.max(1e-3, q.t); } mesh.visible = on; if (on) { ia.needsUpdate = true; ic.needsUpdate = true; } }
  return { update, stage, lateUpdate, auto(s) { if (s.name === 'shore') A.start(); } };
}
