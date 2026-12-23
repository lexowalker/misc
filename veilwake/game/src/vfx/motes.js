// Ember motes: winged golden seeds. One instanced draw: a solid teardrop, three orbiting wing blades and a soft halo per mote.
import * as THREE from 'three';
import { FOG_GLSL, PULSE_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh } from './common.js';
export const MOTES = { magnet: 2.2, take: .55, drawDist: 120, gain: 1 };
// [x, z, h, mode]. h is above whatever supports it unless mode says otherwise. g ground/platform, a absolute y, b above a bouncer (h over its cap)
const list = L => {
  const o = [], g = (x, z, h = 1.05) => o.push([x, z, h, 'g']), a = (x, z, y) => o.push([x, z, y, 'a']), S = L.SHELVES, I = L.ISLES;
  // Gloamwood: lead the eye down the path, one arc over each log, two nooks off the trail
  g(1.4, -6); g(4.6, -14); g(3.4, -26.5); g(-4.6, -34); g(-10, -48, 2.7); g(-19.5, -58); g(-6.5, -65); g(1.2, -72.5); g(7, -82, 2.9); g(13.5, -89); g(17.5, -100.5); g(8.2, -106); g(2, -122, 2.9);
  g(-3, -146); g(1.2, -156, 2.2); g(1, -168);
  // Fen: shoreline, over the caps, up the shelves, along the glide line
  g(0, -196); g(0, -212); g(-9, -224); for (const [i, h] of [[0, 3.4], [1, 3.8], [2, 5.2], [3, 6]]) { const b = L.BOUNCERS[i]; if (b) o.push([b.x, b.z, h, 'b']); } g(-55, -246); g(-40, -285); g(70, -230);
  for (const i of [0, 1, 2]) if (S[i]) a(S[i].x, S[i].z, S[i].y + 1.15);
  const mid = (p, q, k, up) => a(p.x + (q.x - p.x) * k, p.z + (q.z - p.z) * k, p.y + (q.y - p.y) * k + up);
  if (S.length > 6) { mid(S[3], S[4], .5, 1.6); mid(S[4], S[5], .5, 1.5); mid(S[5], S[6], .5, 1.5); const m = L.MESAS[0]; if (m) { mid(S[6], m, .35, 1.7); mid(S[6], m, .7, 1.3); } }
  g(0, -336); if (L.LIFT) a(L.LIFT.x, L.LIFT.z, L.LIFT.top - 6);
  // Isles: one in the arc of every jump, two high in the updrafts, one behind the last rock
  for (let i = 0; i < I.length - 1; i++) mid(I[i], I[i + 1], .5, i < 4 ? 2.3 : 3); if (L.UPDRAFTS.length > 3) { const u = L.UPDRAFTS; a(u[1].x, u[1].z, u[1].y1 - 4); a(u[3].x, u[3].z, u[3].y1 - 4); }
  const C = L.SANCTUM; if (C) { g(C.x - 17, C.z - 6); g(C.x + 17, C.z - 6); g(C.x, C.z + 21); }
  return o;
};
export function createMotes(G, bursts) {
  const L = G.layout, M = [], ph = G.phys, W = L.WATER_Y;
  const support = (x, z, maxY) => { let y = ph ? ph.groundAt(x, z, maxY).y : G.terrain?.height(x, z) ?? 0; for (const p of L.SHELVES) if (Math.hypot(x - p.x, z - p.z) < p.r * .95 && p.y <= maxY) y = Math.max(y, p.y); for (const p of L.ISLES) if (Math.hypot(x - p.x, z - p.z) < p.r * .9 && p.y <= maxY) y = Math.max(y, p.y); for (const p of L.MESAS) if (Math.hypot(x - p.x, z - p.z) < p.r * .9 && p.y <= maxY) y = Math.max(y, p.y); const c = L.SANCTUM; if (c && Math.hypot(x - c.x, z - c.z) < c.r && c.y <= maxY) y = Math.max(y, c.y); if (z < -165 && z > -372) y = Math.max(y, W); return y; };
  const blocked = (x, y, z) => { if (ph) for (const c of ph.near(x, z)) { if (!c.enabled || c.thin) continue; if (c.type === 'cyl' && y > c.y0 - .3 && y < c.y1 + .35 && Math.hypot(x - c.x, z - c.z) < c.r + .55) return true; } return false; };
  const report = [];
  function place(d) { // turns a layout hint into a safe position: never buried, never inside a trunk, never on a cliff
    let [x, z, h, mode] = d, y; if (mode === 'a') { y = Math.max(h, support(x, z, h + 1.5) + .9); return [x, y, z]; }
    if (mode === 'b') { // on the flight curve of the bounce, a third of the way to its landing spot
      const b = L.BOUNCERS.find(q => q.x === x && q.z === z), s = support(x, z, W + 6), to = b?.to; if (!to) return [x, s + h, z]; const v = Math.min(40, b.power || 14), up = v / 26, apex = s + v * v / 52, T = up + Math.sqrt(2 * Math.max(.1, apex - (to[2] ?? s)) / 30), t = Math.min(up, T * .34); return [x + (to[0] - x) * t / T, s + v * t - 13 * t * t + .95, z + (to[1] - z) * t / T]; }
    const px = x, pz = z; let best = null; const top = z < -365 ? 70 : (G.terrain?.height(x, z) ?? 0) + 5; // never on a mushroom roof
    for (let r = 0; r < 6 && !best; r += .75) for (let k = 0; k < (r ? 10 : 1); k++) { const a = k * .628 + r, X = px + Math.cos(a) * r, Z = pz + Math.sin(a) * r; y = support(X, Z, top) + h; const e = 1, s1 = Math.abs(support(X + e, Z, top) - support(X - e, Z, top)), s2 = Math.abs(support(X, Z + e, top) - support(X, Z - e, top)); if (s1 + s2 < (r > 3 ? 5 : 2.6) && !blocked(X, y, Z)) { best = [X, y, Z]; break; } }
    if (!best) { report.push(d.join()); best = [px, support(px, pz, top) + h, pz]; } return best;
  }
  const defs = list(L); for (const d of defs) { const p = place(d); M.push({ home: new THREE.Vector3(...p), pos: new THREE.Vector3(...p), taken: false, pull: 0, k: 1, def: d }); }
  const N = M.length;
  // geometry: teardrop (part 0), blades (part 1), halo quad (part 2)
  const P = [], A = [], X = []; const tri = (a, b, c) => X.push(a, b, c);
  { const R = 9, Q = 9; for (let i = 0; i <= R; i++) { const v = i / R, r = .098 * Math.pow(Math.sin(Math.PI * Math.pow(v, .72)), .9) || 0, y = (v - .42) * .40; for (let j = 0; j <= Q; j++) { const t = j / Q * 6.28318; P.push(Math.cos(t) * r, y, Math.sin(t) * r); A.push(0, v, j / Q); } } for (let i = 0; i < R; i++) for (let j = 0; j < Q; j++) { const k = i * (Q + 1) + j; tri(k, k + 1, k + Q + 1); tri(k + 1, k + Q + 2, k + Q + 1); } }
  for (let b = 0; b < 3; b++) { const s0 = P.length / 3, S = 10; for (let i = 0; i <= S; i++) for (let j = 0; j < 2; j++) { const u = i / S, t = b * 2.0944 + u * 1.9, r = .10 + .30 * Math.sin(u * 1.75), w = .11 * Math.pow(Math.sin(Math.PI * Math.min(1, u * .96 + .02)), .7); P.push(Math.cos(t) * r, -.10 + .34 * u + (j - .5) * w * 1.6, Math.sin(t) * r); A.push(1, u, j * 2 - 1); } for (let i = 0; i < S; i++) { const k = s0 + i * 2; tri(k, k + 1, k + 2); tri(k + 1, k + 3, k + 2); } }
  { const s0 = P.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(a, b, 0); A.push(2, a, b); } tri(s0, s0 + 1, s0 + 2); tri(s0, s0 + 2, s0 + 3); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(X);
  const inst = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); inst.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', inst); g.instanceCount = N;
  const mesh = fxMesh(g, fxMaterial({
    uniforms: base({ uGain: { value: 1 } }),
    vert: /* glsl */`attribute vec3 aP; attribute vec4 aI; uniform float uTime,uPx; varying vec4 vA; varying vec3 vN,vV; varying float vT; ${FOG_GLSL} ${PULSE_GLSL}
      void main(){ vec3 c=aI.xyz; float s=aI.w, id=fract(c.x*.37+c.z*.73); float t=uTime+id*50.; c.y+=sin(t*1.3)*.10; vec4 mv=viewMatrix*vec4(c,1.); float z=-mv.z; if(s<.01||z>${MOTES.drawDist}.||z<-1.){ gl_Position=vec4(0.,0.,-2.,1.); return; }
        vT=vxT(c,cameraPosition)*(1.+1.5*vxRing(c))*smoothstep(${MOTES.drawDist}.,80.,z)*smoothstep(1.8,4.8,z);
        if(aP.x>1.5){ float r=max(.62*s,4.5*z/uPx); mv.xyz+=vec3(position.xy*r,.0); vA=vec4(aP,id); vT*=mix(1.,.62*s*uPx/(4.5*z),step(.62*s*uPx,4.5*z)*.6); gl_Position=projectionMatrix*mv; return; }
        float a=t*(aP.x>.5?1.9:.6); float cs=cos(a),sn=sin(a); vec3 p=position; if(aP.x>.5) p.xz*=1.+.10*sin(t*2.6); p.xz=vec2(p.x*cs-p.z*sn,p.x*sn+p.z*cs); vec3 n=normalize(vec3(p.x,p.y*.25,p.z)); if(aP.x>.5){ vec2 q=position.xz; float dr=.276*cos(aP.y*1.75); vec2 o=normalize(q); q+=dr*vec2(o.y,-o.x); n=normalize(vec3(q.x*cs-q.y*sn,0.,q.x*sn+q.y*cs)); } vec3 w=c+p*s*1.12; vN=n; vV=normalize(cameraPosition-w); vA=vec4(aP,id); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    frag: /* glsl */`varying vec4 vA; varying vec3 vN,vV; varying float vT; uniform float uTime,uGain; ${NOISE_GLSL}
      void main(){ vec3 c; float al=0.;
        if(vA.x<.5){ float nv=max(dot(normalize(vN),normalize(vV)),0.); float ve=vn(vec2(vA.z*9.+vA.y*4.,vA.y*7.-uTime*1.1)); c=mix(vec3(2.6,.55,.06),vec3(9.,5.4,1.8),pow(nv,1.4))*(.55+.8*ve); al=1.; }
        else if(vA.x<1.5){ float u=vA.y,v=abs(vA.z); float e=smoothstep(1.,.55,v); c=vec3(3.6,1.5,.22)*(.22*e+1.1*smoothstep(.72,1.,v)*e*2.2+.8*exp(-v*9.))*smoothstep(0.,.15,u)*smoothstep(1.,.55,u); c*=.7+.6*vn(vec2(u*6.-uTime*2.,vA.w*30.)); e*=smoothstep(.06,.5,abs(dot(normalize(vN.xz),normalize(vV.xz)))); c*=e; al=.25*e*smoothstep(1.,.6,u); }
        else { vec2 q=vA.yz; float r=length(q); if(r>1.) discard; float f=1.-r; float a=atan(q.y,q.x)+uTime*.25; float ray=pow(max(.5+.5*sin(a*6.+sin(uTime*.7+vA.w*9.)*1.5),0.),6.); c=vec3(2.4,1.05,.20)*(f*f*f*.55+pow(f,9.)*1.8+ray*f*f*f*f*.55); }
        gl_FragColor=vec4(c*vT*uGain,al*min(vT*vT,1.)); }`
  }), 20); G.scene.add(mesh);
  const put = i => { const m = M[i]; inst.setXYZW(i, m.pos.x, m.pos.y, m.pos.z, m.taken ? 0 : m.k); };
  const api = {
    items: M, mesh, count: 0, total: N, report,
    reset() { for (let i = 0; i < N; i++) { const m = M[i]; m.taken = false; m.pull = 0; m.k = 1; m.pos.copy(m.home); put(i); } inst.needsUpdate = true; api.count = G.stats.motes = 0; G.stats.motesTotal = N; },
    /** Re-seats every uncollected mote. Runs once when all modules are up, because platforms may register after vfx. */
    settle() { report.length = 0; for (let i = 0; i < N; i++) { const m = M[i], p = place(m.def); m.home.set(...p); if (!m.taken) m.pos.copy(m.home); put(i); } inst.needsUpdate = true; },
    update(dt) {
      const p = G.player?.pos; if (!p) return; let dirty = false; const cy = p.y + .95;
      for (let i = 0; i < N; i++) {
        const m = M[i]; if (m.taken) continue; const dx = p.x - m.pos.x, dz = p.z - m.pos.z; if (dx * dx + dz * dz > 36) { if (m.pull > 0) { m.pull = 0; m.pos.copy(m.home); put(i); dirty = true; } continue; } const dy = cy - m.pos.y, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d < MOTES.magnet || m.pull > 0) { // accelerating pull with a little orbit, so it curls into the chest
          m.pull = Math.min(1, m.pull + dt * 2.6); const s = Math.min(1, (2.5 + 17 * m.pull * m.pull) * dt / Math.max(d, .05)), o = (1 - m.pull) * dt * 2.4; m.pos.x += dx * s - dz * o; m.pos.y += dy * s + o * .5; m.pos.z += dz * s + dx * o; m.k = 1 - .45 * m.pull; dirty = true;
          if (d < MOTES.take || m.pull >= 1 && d < 1.2) { m.taken = true; api.count = Math.min(N, Math.max(api.count, G.stats.motes || 0) + 1); G.stats.motes = api.count; /* a continued save may already hold some */ bursts.burst('mote', m.pos); G.ev.emit('mote', { count: api.count, total: Math.max(N, G.stats.motesTotal || 0) }); } put(i);
        }
      }
      if (dirty) inst.needsUpdate = true;
    },
  };
  for (let i = 0; i < N; i++) put(i); G.stats.motes = 0; G.stats.motesTotal = N; G.ev.once('ready', () => { try { api.settle(); } catch (e) { console.error('[vfx] settle', e); } });
  return api;
}
