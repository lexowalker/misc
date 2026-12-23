// The lanterns. A living one within reach and roughly ahead sends a thread to him; one press of the attune button and he flies up to it on a ribbon of light,
// arms first, and leaves it upward and onward with both jumps back, so that one leads to the next. Contract: docs/API2.md, section mechanics.
// Kind to thumbs: a press up to 0.35 s early is remembered, the direction of the throw follows the way unless he clearly pushes elsewhere, the eye is led to the next one.
import * as THREE from 'three';
import * as L2 from '../world/layout2.js';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh } from '../vfx/common.js';
const T = L2.TETHER, damp = (r, dt) => 1 - Math.exp(-r * dt), cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, sm = t => { t = cl(t); return t * t * (3 - 2 * t); };
export const FEEL = { early: 0.35, reach: 0.07, side: 0.3, keep: 1.5, chain: 0.7, max: 2.4 }; // early: remembered press, keep: metres of grace for the one already chosen
export function create(G, M) {
  const P = G.player, ev = G.ev, V = () => new THREE.Vector3(), hand = V(), h2 = V(), d = V(), res = V(), at = V(), gz = V();
  const lamps = L2.TETHERS.map((t, i) => ({ id: t.id, i, t, x: t.x, y: t.y, z: t.z, stage: t.stage, chain: t.chain, side: !!t.side, dead: !!t.dead, dip: 0, dv: 0, sway: { x: 0, z: 0 }, glow: 0, life: t.dead ? 0 : 1, wakeK: 0, ready: 1, delay: -1, used: false, next: null }));
  for (const l of lamps) l.next = lamps[l.i + 1]?.chain === l.chain ? lamps[l.i + 1] : null;
  let set = [], cd = 0, want = 0, last = null, lastT = 9, grab = null, gT = 0, gV = 0, queued = false, hang = 0, mode = null, threadK = 0, ribbonK = 0, thread = null, still = 0;
  const A = M.tether = G.tether = { enabled: true, lamps, target: null, FEEL, get on() { return hang; }, get flying() { return grab; }, wake(id) { const l = lamps.find(q => q.id === id); if (l && l.life < 0.5 && l.delay < 0) l.delay = 0; }, reset() { for (const l of lamps) { l.life = l.dead ? 0 : 1; l.wakeK = 0; l.ready = 1; l.used = false; l.delay = -1; } last = null; A.target = null; } };
  const px = l => l.x + l.sway.x, py = l => l.y + l.dip, pz = l => l.z + l.sway.z, dist = l => Math.hypot(px(l) - P.pos.x, py(l) - 1 - P.pos.y, pz(l) - P.pos.z);
  function align(l, sx, sz, m) { // 1 = straight ahead of the stick or of the eye
    const dx = px(l) - P.pos.x, dz = pz(l) - P.pos.z, h = Math.hypot(dx, dz) || 1, cy = G.cam?.yaw ?? Math.PI, c = (dx * Math.sin(cy) + dz * Math.cos(cy)) / h, s = m > 0.2 ? (dx * sx + dz * sz) / h : -1; return h < 2.5 ? Math.max(0.7, c, s) : Math.max(c, s * 1.05); }
  function choose(sx, sz, m, range) {
    let b = null, bs = 1e9; for (let i = 0; i < set.length; i++) { const l = set[i]; if (l.life < 0.5 || l.ready < 1 || l === grab) continue; const q = dist(l), on = last?.next === l && lastT < 4; if (q > range + (l === A.target ? FEEL.keep : 0)) continue;
      const a = align(l, sx, sz, m); if (a < (on ? -0.45 : FEEL.side)) continue; const s = q / T.range - a * 1.1 - (on ? FEEL.chain : 0) - (l === A.target ? 0.15 : 0) + (last === l && lastT < 3 ? 0.8 : 0); if (s < bs) { bs = s; b = l; } } return b; }
  function start(l) {
    grab = l; gT = 0; gV = Math.max(6, P.vel.length() * 0.5); queued = false; want = 0; cd = T.cooldown; res.copy(P.vel).multiplyScalar(0.55); res.y = Math.max(-4, res.y); if (!l.used) { l.used = true; ev.emit('lantern', l.id); }
    ev.emit('tether', { id: l.id, what: 'grab' }); G.audio?.play?.('tether', { vol: 0.9, rate: 0.96 + (l.i % 4) * 0.05 }); G.ui?.touch?.buzz?.(12); G.vfx?.burst?.('hand', where()); M.setMode(null);
    const n = l.next; if (n) gz.set(n.x, n.y, n.z); else gz.set(l.t.next[0], l.y - 3, l.t.next[1]); G.cam?.gaze?.(gz, 1.3, 0.9); P.drive(fly, { pose: 'hang' });
  }
  function fly(dt, p, inp) {
    gT += dt; const l = grab; if (!l) return false; if (inp.attune && gT > 0.12) queued = true; if (inp.jump && gT > 0.16) { go(l, inp); return; } // a jump lets go early
    if (gT < FEEL.reach) { p.vel.copy(res); p.pos.addScaledVector(p.vel, dt); return; }
    d.set(px(l) - p.pos.x, py(l) - T.hang - p.pos.y, pz(l) - p.pos.z); const q = d.length(); gV = Math.min(T.speed, gV + T.speed / T.ease * dt); const s = Math.min(gV, Math.max(9.5, q * 9)) * dt;
    if (q <= s + 0.3 || gT > FEEL.max) { go(l, inp); return; } res.multiplyScalar(Math.exp(-7 * dt)); p.vel.copy(d).multiplyScalar(s / dt / q).addScaledVector(res, Math.min(1, q / 3)); p.pos.addScaledVector(p.vel, dt); hang = 1; aim(l, dt, p, q);
  }
  function aim(l, dt, p, q) { d.set(px(l) - p.pos.x, py(l) - 0.9 - p.pos.y, pz(l) - p.pos.z); if (d.y < 0.4) d.y = 0.4; d.normalize(); if (P.up) P.up.lerp(d, damp(q < 4 ? 9 : 16, dt)); }
  function go(l, inp) { // the throw
    let nx = l.t.next[0] - l.x, nz = l.t.next[1] - l.z, n = Math.hypot(nx, nz) || 1; nx /= n; nz /= n; if (inp && inp.m > 0.35) { const c = inp.x * nx + inp.z * nz; if (c < 0.35) { nx = inp.x; nz = inp.z; } else if (c < 0.8) { nx += inp.x * 0.5; nz += inp.z * 0.5; n = Math.hypot(nx, nz); nx /= n; nz /= n; } }
    grab = null; last = l; lastT = 0; l.ready = 0; l.dv -= 7.5; cd = T.cooldown * (queued ? 0.4 : 1); if (queued) want = FEEL.early; P.release({ vx: nx * T.on, vy: T.up, vz: nz * T.on }); P.swing?.(nx, nz);
    at.set(px(l), py(l) - 0.5, pz(l)); ev.emit('tether', { id: l.id, what: 'release' }); G.audio?.play?.('tether_release', { pos: at, vol: 0.8 }); G.audio?.play?.('jelly_chime', { pos: at, rate: 1 }); G.vfx?.burst?.('lantern', at); G.ui?.touch?.buzz?.(7);
  }
  function where() { const b = P.bones; if (b?.handR?.getWorldPosition) { b.handR.getWorldPosition(hand); if (P.pose === 'hang' && b.handL) { b.handL.getWorldPosition(h2); hand.add(h2).multiplyScalar(0.5); } } else hand.set(P.pos.x + Math.sin(P.facing) * 0.4, P.pos.y + 1.4, P.pos.z + Math.cos(P.facing) * 0.4); return hand; }
  M.taker('tether', () => { if (!A.enabled || !set.length || grab) return false; if (P.mode === 'drive') return false; if (A.target && cd <= 0) { start(A.target); return true; } if (A.target || nearly) { want = FEEL.early; return true; } return false; });
  let nearly = null; const wish = { x: 0, z: 0, m: 0 };
  ev.on('pulse', p => { for (const l of set) if (l.life < 0.5 && l.delay < 0) { const q = Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z); if (q < T.wake) l.delay = 0.12 + q / 26; } });
  ev.on('fell', () => { last = null; });

  // ---------- light: three strands and two flares in one draw
  const U = { uA: { value: V() }, uB: { value: V() }, uT: { value: new THREE.Vector4(0, 0, 0, 0) }, uG: { value: 0 } }; // uT: ribbon 0..1, thread 0..1, tension, reach. uG halo at the lantern
  const S = 44, pos = [], ix = []; for (let k = 0; k < 3; k++) { const o = pos.length / 3; for (let i = 0; i <= S; i++) for (const v of [-1, 1]) pos.push(i / S, v, k); for (let i = 0; i < S; i++) { const q = o + i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } for (const k of [3, 4]) { const o = pos.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pos.push(a, b, k); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  let geo = null, mat = null; const build = () => { geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(ix); mat = fxMaterial({ uniforms: base(U),
    vert: /* glsl */`uniform highp vec3 uA,uB; uniform highp vec4 uT; uniform highp float uTime,uPx; uniform float uG; varying vec4 vQ; varying vec2 vA; ${FOG_GLSL}
      vec3 path(float t,float k){ highp vec3 p=mix(uA,uB,t); highp float len=distance(uA,uB); float e=sin(3.14159*clamp(t,0.,1.)); float loose=1.-uT.z; vec3 D=normalize(uB-uA+vec3(1e-4)); vec3 X=normalize(cross(D,vec3(.13,1.,.21))),Y=cross(X,D);
        p.y-=loose*e*len*.075; float a=t*len*(1.1+.5*uT.z)-uTime*(5.+9.*uT.x)+k*2.094; float r=e*(.05+.10*loose+.09*uT.x)*(k<.5?1.:1.4); p+=(X*cos(a)+Y*sin(a))*r; p+=X*sin(t*7.-uTime*3.1+k)*e*loose*len*.018+Y*sin(t*11.+uTime*2.3)*e*loose*len*.012; return p; }
      void main(){ float k=position.z; if(k>2.5){ highp vec3 c=k<3.5?uB:uA; float z=length(cameraPosition-c); float s=k<3.5?mix(1.1,2.5,uG)*max(uG,uT.x):.42*uT.x; if(s<.01){ gl_Position=vec4(0.,0.,-2.,1.); return; } vec4 mv=viewMatrix*vec4(c,1.); mv.xy+=position.xy*s; mv.z+=.5; vQ=vec4(position.xy,k,0.); vA=vec2(k<3.5?max(uG*.55,uT.x*.8):uT.x,0.)*vxT(c,cameraPosition)*smoothstep(.5,2.5,z); gl_Position=projectionMatrix*mv; return; }
        float on=max(uT.x,uT.y); if(on<.01){ gl_Position=vec4(0.,0.,-2.,1.); return; } float reach=mix(uT.w,1.,uT.x); float t=1.-(1.-position.x)*reach; highp vec3 p=path(t,k),q=path(t+.012,k); highp vec3 V=cameraPosition-p; float z=length(V); vec3 N=cross(q-p,V); float l=length(N); N=l>1e-6?N/l:vec3(0.,1.,0.);
        float w=mix(k<.5?.030:.016,k<.5?.15:.05,uT.x)*mix(1.,.55+.45*sin(3.14159*t),uT.x); float m=1.15*z/uPx, w2=max(w,m); p+=N*position.y*w2; float a=on*sqrt(w/w2)*smoothstep(.25,1.2,z)*vxT(p,cameraPosition); a*=mix(smoothstep(0.,.35,position.x)*(k<.5?1.:.5),1.,uT.x); vQ=vec4(t,position.y,k,distance(uA,uB)); vA=vec2(a,position.x); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    frag: /* glsl */`varying vec4 vQ; varying vec2 vA; uniform highp vec4 uT; uniform highp float uTime; ${NOISE_GLSL}
      void main(){ vec3 pearl=vec3(1.9,1.55,1.75),sea=vec3(.28,1.7,1.75),gold=vec3(4.2,2.3,.75),rose=vec3(1.9,.62,.72);
        if(vQ.z>2.5){ float r=length(vQ.xy); if(r>1.) discard; float f=1.-r; vec2 a=abs(vQ.xy); if(vQ.z<3.5){ float rg=smoothstep(.055,0.,abs(r-.66-.03*sin(uTime*2.2)))*(.45+.55*sin(atan(vQ.y,vQ.x)*6.+uTime*1.5)); gl_FragColor=vec4((mix(sea,pearl,f)*(f*f*f*1.1)+mix(pearl,gold,.4)*rg*.55*(1.-uT.x))*vA.x,0.); } else gl_FragColor=vec4((gold*(pow(f,8.)*2.2+f*f*f*.35)+pearl*(exp(-a.y*26.)*pow(max(1.-a.x,0.),3.)))*vA.x,0.); return; }
        float v=1.-abs(vQ.y), x=vQ.x*vQ.w; float fl=vn(vec2(x*1.7-uTime*mix(2.5,11.,uT.x),vQ.y*1.3+vQ.z*7.)), bead=pow(max(0.,sin(x*2.6-uTime*mix(4.,16.,uT.x)+vQ.z*2.)),14.); float core=smoothstep(.55,1.,v);
        vec3 c=mix(sea,rose,.5+.5*sin(x*.8+vQ.z*2.1-uTime*1.4)); c=mix(c,pearl,core*.7); c=c*(v*v*(.35+1.1*fl)+core*.9)+gold*bead*(.5+core)*mix(.55,1.1,uT.x); float tip=(1.-uT.x)*exp(-vA.y*vA.y*160.); gl_FragColor=vec4((c*mix(2.1,1.25,uT.x)+gold*tip*2.2)*vA.x,0.); }` }); };
  const meshes = new Map();
  A.stage = null; const stage = s => { if (!s || !L2.TETHERS.some(t => t.stage === s.name) || !G.scene) return; if (!geo) build(); const m = fxMesh(geo, mat, 21); m.name = 'tether'; m.visible = false; s.add(m); meshes.set(s.name, m); };
  function update(dt, t, s) {
    const n = G.stages?.now; if (A.now !== n) { A.now = n; set = lamps.filter(l => l.stage === n); A.target = null; grab = null; last = null; } cd -= dt; lastT += dt; hang += ((grab ? 1 : 0) - hang) * damp(10, dt);
    for (let i = 0; i < set.length; i++) { const l = set[i]; if (l.delay >= 0 && (l.delay -= dt) < 0) { l.delay = -1; l.life = 0.5; l.wakeK = 0.01; at.set(l.x, l.y, l.z); G.vfx?.burst?.('lantern', at, { wake: 1 }); G.audio?.play?.('jelly_chime', { pos: at, rate: 0.9 + 0.08 * (i % 5) }); ev.emit('tether', { id: l.id, what: 'wake' }); const q = l.next; if (q && q.life < 0.5 && q.delay < 0 && Math.hypot(q.x - l.x, q.y - l.y, q.z - l.z) < 18.5) q.delay = 0.35; }
      if (l.wakeK > 0 && l.wakeK < 1) { l.wakeK = Math.min(1, l.wakeK + dt / 0.9); l.life = 0.5 + 0.5 * l.wakeK; } l.ready = Math.min(1, l.ready + dt / T.ready); const pull = l === grab ? -0.55 : 0; l.dv += ((pull - l.dip) * 42 - l.dv * 5.2) * dt; l.dip += l.dv * dt; const o = (i * 1.7 + G.time * 0.55); l.sway.x = Math.sin(o) * 0.22 * l.life; l.sway.z = Math.cos(o * 0.83 + 1) * 0.22 * l.life; l.glow += ((l === A.target || l === grab ? 1 : 0) - l.glow) * damp(8, dt); }
    const I = G.input?.move, cy = G.cam?.yaw ?? Math.PI; let mx = 0, mz = 0; if (I && !P.lockInput) { mx = -Math.cos(cy) * I.x + Math.sin(cy) * I.y; mz = Math.sin(cy) * I.x + Math.cos(cy) * I.y; } wish.m = Math.hypot(mx, mz); wish.x = mx / (wish.m || 1); wish.z = mz / (wish.m || 1);
    const free = A.enabled && set.length && !P.lockInput && P.mode === 'walk' && !P.recovering && !G.stages?.busy; A.target = free ? choose(wish.x, wish.z, wish.m, T.range) : null; nearly = free && !A.target ? choose(wish.x, wish.z, wish.m, T.range + 1 + Math.min(4, Math.max(0, P.speed) * FEEL.early)) : null; if (free && !nearly && !A.target && last?.next && lastT < 0.5) nearly = last.next;
    if (want > 0) { want -= dt; if (A.target && cd <= 0 && free) start(A.target); else if (want <= 0 && free && lastT > 0.6 && P.attuneCooldown <= 0) P.attune?.(); }
    M.offer(A.target ? 'tether' : null, 'tether');
  }
  function lateUpdate(dt, t, s) {
    const m = s && meshes.get(s.name); if (!m) return; const l = grab || A.target || thread; if (A.target || grab) thread = grab || A.target; if (thread && dist(thread) > T.range + 6) threadK = 0; threadK += ((A.target && !grab ? 1 : 0) - threadK) * damp(A.target ? 7 : 12, dt); ribbonK += ((grab ? 1 : 0) - ribbonK) * damp(grab ? 26 : 9, dt); if (threadK < 0.01 && !A.target) threadK = 0; if (ribbonK < 0.01 && !grab) ribbonK = 0;
    m.visible = !!l && (threadK > 0 || ribbonK > 0); if (!m.visible) return; where(); U.uA.value.copy(hand); U.uB.value.set(px(l), py(l) - 0.55, pz(l)); const far = dist(l); U.uT.value.set(ribbonK, threadK * 0.9, grab ? sm(gT / 0.18) : 0.1, grab ? 1 : cl(0.55 + 0.4 * (1 - far / T.range) + 0.07 * Math.sin(G.time * 2.3))); U.uG.value = l.glow;
  }
  return { stage, update, lateUpdate, sleep(s) { meshes.get(s.name) && (meshes.get(s.name).visible = false); if (grab) { grab = null; } A.target = null; threadK = ribbonK = 0; } };
}
