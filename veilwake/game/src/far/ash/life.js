// Stand-in for far/life.js (mechanics), used only when that one is missing. The life map: where colour has come back, and when. One texture over the grey land (L2.LIFE), read by everything that can be alive.
// A texel knows where life is going (r), at which second it arrives (g) and what was there before (b), so a bloom is written once and then runs outward,
// grows and settles on the GPU without another upload. g counts from an epoch that is moved along, because half floats lose seconds after a while.
import * as THREE from 'three';
import { LIFE } from '../../world/layout2.js';
const half = THREE.DataUtils.toHalfFloat;
export const LIFE_U = { uLife: { value: null }, uLifeBox: { value: new THREE.Vector4() }, uLifeT: { value: new THREE.Vector4(0, 0, 1, 0) } }; // T: seconds of the epoch now, whole land 0..1, glow, unused
export const LIFE_GLSL = /* glsl */`
uniform highp sampler2D uLife; uniform highp vec4 uLifeBox,uLifeT;
// x life 0..1 with an organic front, y glow of the running front, z seconds since it came alive here (0..8). Same names and meaning as far/life.js of mechanics
vec3 lfAt(highp vec2 xz){ highp vec4 t=textureLod(uLife,(xz-uLifeBox.xy)*uLifeBox.zw,0.); highp vec2 q=xz+vec2(0.,4600.); float n=sin(q.x*1.7+1.6*sin(q.y*1.3))*sin(q.y*1.9+1.4*sin(q.x*1.1))*.6+sin(q.x*4.3+q.y*3.1)*sin(q.y*4.9-q.x*2.3)*.4;
 float age=uLifeT.x-t.g-n*.12, d=max(t.r-t.b,0.); float a=max(mix(t.b,t.r,smoothstep(0.,.55,age)),uLifeT.y); float on=step(.02,a);
 return vec3(smoothstep(.16+.3*(n*.5+.5),.42+.36*(n*.5+.5),a), d*smoothstep(-.12,.05,age)*exp(-max(age,0.)*2.1), mix(clamp(age,0.,8.),8.,step(t.r-.02,t.b))*on); }
float lfRaw(highp vec2 xz){ highp vec4 t=textureLod(uLife,(xz-uLifeBox.xy)*uLifeBox.zw,0.); return max(mix(t.b,t.r,smoothstep(0.,.55,uLifeT.x-t.g)),uLifeT.y); }
vec2 vwGrief(highp vec3 p){ return vec2(0.); }
`;
export function createLife(G, stage) {
  const L = LIFE, W = 320, H = 544, n = W * H, S = L.w / W, data = new Uint16Array(n * 4), R = new Float32Array(n), T = new Float32Array(n), B = new Float32Array(n), Z0 = L.z0 - H * S; // row 0 is the far (-Z) edge
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.name = 'life'; tex.needsUpdate = true; for (let i = 3; i < n * 4; i += 4) data[i] = half(1);
  const U = LIFE_U; U.uLife.value = tex; U.uLifeBox.value.set(L.x0, Z0, 1 / L.w, 1 / (H * S)); const live = [], later = []; let clock = 0, epoch = 0, sum = 0, whole = 0, wholeTo = 0, wholeV = 0, j0 = H, j1 = -1;
  const now = () => clock - epoch, put = i => { const k = i * 4; data[k] = half(R[i]); data[k + 1] = half(T[i]); data[k + 2] = half(B[i]); }, sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const cur = i => { const d = R[i] - B[i]; return d > 0 ? B[i] + d * sm(0, 0.55, now() - T[i]) : R[i]; }, dirty = (a, b) => { j0 = Math.min(j0, a); j1 = Math.max(j1, b); };
  function flush() { if (j1 < j0) return; tex.clearUpdateRanges(); if (j1 - j0 < H * 0.8 && G.renderer.properties.get(tex).__webglTexture) tex.addUpdateRange(j0 * W * 4, (j1 - j0 + 1) * W * 4); tex.needsUpdate = true; j0 = H; j1 = -1; }
  function settle(s) { const t = now(); for (let j = s.j0; j <= s.j1; j++) for (let i = s.i0; i <= s.i1; i++) { const q = j * W + i; if (R[q] > B[q] && t - T[q] > 3.4) { B[q] = R[q]; put(q); } } dirty(s.j0, s.j1); }
  function bloom(x, z, r, { power = 1, secs = 0, delay = 0, quiet = false } = {}) {
    if (!(r > 0)) return; const t0 = now() + delay, dur = secs || Math.max(0.35, 0.3 + r / 13), soft = Math.min(3.4, r * 0.34), m = r + 2.5;
    const s = { i0: Math.max(0, Math.floor((x - m - L.x0) / S)), i1: Math.min(W - 1, Math.ceil((x + m - L.x0) / S)), j0: Math.max(0, Math.floor((z - m - Z0) / S)), j1: Math.min(H - 1, Math.ceil((z + m - Z0) / S)), end: clock + delay + dur + 3.6 }; if (s.i1 < s.i0 || s.j1 < s.j0) return;
    for (let j = s.j0; j <= s.j1; j++) for (let i = s.i0; i <= s.i1; i++) { const dx = L.x0 + (i + 0.5) * S - x, dz = Z0 + (j + 0.5) * S - z, d = Math.sqrt(dx * dx + dz * dz); if (d > m) continue; const q = j * W + i, a = power * sm(r, r - soft, d), at = t0 + dur * Math.pow(Math.min(1.15, d / r), 1.25), old = R[q] - B[q] > 0.02 && now() - T[q] < 3.4;
      if (a > R[q] + 0.02) { if (old && R[q] > a - 0.12) { sum += a - R[q]; R[q] = a; } else { const c = cur(q); sum += a - R[q]; B[q] = c; R[q] = a; T[q] = at; } put(q); } else if (!old && R[q] - B[q] <= 0.02) { T[q] = at; put(q); } }
    dirty(s.j0, s.j1); live.push(s); if (!quiet) G.ev.emit('bloom', { x, z, r });
  }
  const at = (x, z) => { const u = (x - L.x0) / S - 0.5, v = (z - Z0) / S - 0.5; if (u < 0 || v < 0 || u >= W - 1 || v >= H - 1) return whole; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i; return Math.max(whole, (cur(k) * (1 - a) + cur(k + 1) * a) * (1 - b) + (cur(k + W) * (1 - a) + cur(k + W + 1) * a) * b); };
  const Q = { tex, uniforms: U, GLSL: LIFE_GLSL, auto: true, here: 0, radius: L.pulse, bloom, at, get total() { return Math.max(whole, Math.min(1, sum * S * S / (L.w * L.h * 0.6))); }, get whole() { return whole; },
    all(secs = 6) { if (secs <= 0) { whole = wholeTo = 1; return; } wholeTo = 1; wholeV = 1 / secs; }, reset() { R.fill(0); T.fill(0); B.fill(0); for (let i = 0; i < n; i++) put(i); whole = wholeTo = sum = 0; live.length = 0; dirty(0, H - 1); },
    /** finish everything that is still growing, for a restored save */ rest() { for (let q = 0; q < n; q++) if (R[q] > B[q]) { B[q] = R[q]; put(q); } live.length = 0; dirty(0, H - 1); },
    update(dt) { clock += dt; whole += Math.max(0, Math.min(wholeTo - whole, wholeV * dt)); for (let i = live.length - 1; i >= 0; i--) if (live[i].end < clock) { settle(live[i]); live.splice(i, 1); }
      if (now() > 90) { const s = now(); if (!live.length) { epoch = clock; } else if (s > 180) { epoch += 120; for (const l of live) for (let j = l.j0; j <= l.j1; j++) for (let i = l.i0; i <= l.i1; i++) { const q = j * W + i; if (T[q] > 60) { T[q] -= 120; put(q); } } dirty(0, H - 1); } }
      U.uLifeT.value.x = now(); U.uLifeT.value.y = whole; const p = G.player?.pos; if (p) { const k = p.z > L.z0 - L.h - 40 && p.z < L.z0 + 10 ? at(p.x, p.z) : 0; Q.here += (k - Q.here) * Math.min(1, dt * 1.4); } flush(); } };
  return Q;
}
