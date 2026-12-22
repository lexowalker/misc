// The life map: where colour has come back to the grey land. Written on the CPU (cheap, 2 m cells), read by every shader of the ash stage and by the game.
// R how alive (0..1), G how fresh (1 when the front passes, gone after two seconds), B seconds since it came alive / 8. Never goes back.
// Contract: docs/API2.md, section mechanics. uGrief is filled by wave.js and lives here so that one chunk of GLSL is enough for everything that feels the land.
import * as THREE from 'three';
import { LIFE } from '../world/layout2.js';
const CELL = 2, W = LIFE.w / CELL, H = LIFE.h / CELL, X0 = LIFE.x0, Z0 = LIFE.z0 - LIFE.h, data = new Uint8Array(W * H * 4);
export const lifeUniforms = {
  uLife: { value: Object.assign(new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.UnsignedByteType), { name: 'life', minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, generateMipmaps: false, needsUpdate: true }) },
  uLifeR: { value: new THREE.Vector4(X0, Z0, LIFE.w, LIFE.h) },
  uGrief: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, // centre x, z, radius, strength
};
export const LIFE_GLSL = /* glsl */`
#ifndef LF_LIFE
#define LF_LIFE
uniform sampler2D uLife; uniform highp vec4 uLifeR; uniform highp vec4 uGrief[4];
float lfRaw(highp vec2 p){ return texture2D(uLife,(p-uLifeR.xy)/uLifeR.zw).r; }
// x: life with a crisp organic front, y: glow on the running front, z: seconds since colour came here (0..8)
vec3 lfAt(highp vec2 p){ highp vec2 q=p-uLifeR.xy; vec4 t=texture2D(uLife,q/uLifeR.zw); if(t.r<.004) return vec3(0.);
 float n=.5+.19*sin(q.x*.83+1.9*sin(q.y*.57+1.))+.11*sin(q.y*2.1+1.5*sin(q.x*1.7+q.y*.4))+.06*sin(q.x*5.3-1.3*sin(q.y*4.7));
 float f=smoothstep(n-.13,n+.13,t.r*1.02); float e=1.-abs(f*2.-1.); return vec3(f,clamp(t.g*(e*1.4+f*.30),0.,1.),t.b*8.); }
// x: 1 where a grief front stands now, y: the dark breath behind it, fading over some 30 m
vec2 vwGrief(highp vec3 p){ vec2 o=vec2(0.); for(int i=0;i<4;i++){ highp vec4 g=uGrief[i]; if(g.w<.01) continue; highp float d=distance(p.xz,g.xy)-g.z; o=max(o,vec2(exp(-min(d*d*.11,30.)),smoothstep(.5,-2.5,d)*exp(clamp(d*.075,-20.,0.)))*g.w); } return o; }
#endif
`;
const sm = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
export function createLife(G) {
  const N = W * H, lev = new Float32Array(N), fresh = new Float32Array(N), age = new Float32Array(N), run = [], pool = [], ev = G.ev, tex = lifeUniforms.uLife.value, box = { x0: 0, x1: -1, z0: 0, z1: -1 };
  let warm = 0, acc = 0, sum = 0, area = 0, mask = null, stepT = 0, moved = false; // warm: seconds the box still changes (glow fades, age runs)
  const hold = (x0, x1, z0, z1) => { if (warm <= 0) { box.x0 = x0; box.x1 = x1; box.z0 = z0; box.z1 = z1; } else { box.x0 = Math.min(box.x0, x0); box.x1 = Math.max(box.x1, x1); box.z0 = Math.min(box.z0, z0); box.z1 = Math.max(box.z1, z1); } warm = 9; };
  const lim = (v, n) => v < 0 ? 0 : v > n - 1 ? n - 1 : v;
  const A = G.life = {
    auto: false, steps: true, here: 0, uniforms: lifeUniforms, GLSL: LIFE_GLSL, tex, hearts: 0, awake: false,
    get total() { return area ? sum / area : 0; }, get coverage() { return A.total; }, get radius() { return LIFE.pulse + A.hearts * LIFE.perHeart; },
    /** Colour runs outward from here to radius r and stays */
    bloom(x, z, r, { power = 1, secs = Math.max(0.5, r / 11), delay = 0, kind = 'bloom', quiet = false } = {}) {
      const b = pool.pop() || {}; b.x = x; b.z = z; b.r = r; b.k = Math.min(1, power); b.d = Math.max(0.01, secs); b.t = -delay; b.kind = kind; b.quiet = quiet; b.told = false; run.push(b); return b; },
    paint(p, r, strength = 1, o = {}) { return A.bloom(p.x, p.z, r, { power: strength, ...o }); },
    all(secs = 6) { return A.bloom(0, -4660, 330, { secs, kind: 'all' }); },
    /** 0..1 now, bilinear, any place */
    at(x, z) { const fx = (x - X0) / CELL - 0.5, fz = (z - Z0) / CELL - 0.5; if (fx < 0 || fz < 0 || fx >= W - 1 || fz >= H - 1) return 0; const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * W + i; return (lev[k] * (1 - u) + lev[k + 1] * u) * (1 - v) + (lev[k + W] * (1 - u) + lev[k + W + 1] * u) * v; },
    fill(v = 1) { lev.fill(v); fresh.fill(0); age.fill(v > 0.5 ? 8 : 0); run.length = 0; hold(0, W - 1, 0, H - 1); flush(0); tally(); },
    reset() { A.fill(0); A.hearts = 0; walked = false; }, update,
  }; A.sample = A.at; let walked = false;
  function tally() { if (!mask) { mask = new Uint8Array(N); const L = G.layout2, o = {}; area = 0; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + (i + 0.5) * CELL, z = Z0 + (j + 0.5) * CELL; if (!L || L.edgeAt('ash', x, z, o).d < 0) { mask[j * W + i] = 1; area++; } } } sum = 0; for (let i = 0; i < N; i++) if (mask[i]) sum += lev[i]; }
  function grow(b, dt) { // one patch: raise every cell the front has passed
    b.t += dt; if (b.t < 0) return false; if (!b.told) { b.told = true; if (!b.quiet) ev.emit('bloom', { x: b.x, z: b.z, r: b.r, secs: b.d, k: b.k, kind: b.kind }); }
    const u = Math.min(1, b.t / b.d), f = (b.r + 1.6) * (1 - (1 - u) ** 2.1), i0 = lim(Math.floor((b.x - f - X0) / CELL), W), i1 = lim(Math.ceil((b.x + f - X0) / CELL), W), j0 = lim(Math.floor((b.z - f - Z0) / CELL), H), j1 = lim(Math.ceil((b.z + f - Z0) / CELL), H), soft = Math.min(4.2, 0.6 + f * 0.5);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = X0 + (i + 0.5) * CELL - b.x, dz = Z0 + (j + 0.5) * CELL - b.z, d = Math.sqrt(dx * dx + dz * dz), v = b.k * sm((f - d) / soft); if (v <= 0) continue; const k = j * W + i, o = lev[k]; if (v > o + 0.002) { fresh[k] = Math.min(1, fresh[k] + (v - o) * 1.9); lev[k] = v; } }
    hold(i0, i1, j0, j1); moved = true; return u >= 1;
  }
  function flush(dt) { // glow fades, age runs, bytes go out. Only the box that is still warm
    const q = Math.exp(-dt * 1.25); for (let j = box.z0; j <= box.z1; j++) for (let i = box.x0; i <= box.x1; i++) { const k = j * W + i, l = lev[k]; if (l <= 0) { data[k * 4] = 0; continue; } fresh[k] *= q; if (l > 0.35) age[k] = Math.min(8, age[k] + dt); const o = k * 4; data[o] = l * 255; data[o + 1] = fresh[k] * 255; data[o + 2] = age[k] * 31.8; data[o + 3] = 255; } tex.needsUpdate = true;
  }
  function update(dt) {
    acc += dt; stepT -= dt; for (let i = run.length - 1; i >= 0; i--) if (grow(run[i], dt)) { pool.push(run[i]); run.splice(i, 1); }
    if (warm > 0 && (run.length || acc > 0.05)) { warm -= acc; flush(acc); acc = 0; if (moved && !run.length) { moved = false; tally(); } } else if (warm <= 0) acc = 0;
    const p = G.player?.pos; if (p) A.here += ((A.awake ? A.at(p.x, p.z) : 0) - A.here) * (1 - Math.exp(-2.5 * dt));
  }
  ev.on('pulse', p => { if (!A.awake) return; walked = true; A.bloom(p.x, p.z, A.radius, { secs: 1.25, kind: 'pulse' }); if (A.here < 0.6) G.audio?.play?.('life_bloom', { pos: p, vol: 0.8 }); });
  ev.on('step', () => { const p = G.player?.pos; if (!A.awake || !A.steps || !walked || stepT > 0 || !p || A.at(p.x, p.z) > 0.4) return; stepT = 0.18; A.bloom(p.x, p.z, LIFE.step, { power: 0.42, secs: 0.45, kind: 'step', quiet: true }); });
  return A;
}
