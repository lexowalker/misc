// Bands of light that hang in the air behind a moving point: wing tips of Isura, his hands in the passage. One draw for all strands.
// const r = createRibbons({strands: 2, points: 44, width: .3, secs: 1.6}); parent.add(r.mesh); each frame r.push(i, x, y, z); r.update(dt, gain)
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh } from './common.js';
export function createRibbons({ strands = 2, points = 44, width = 0.3, secs = 1.5, a = [2.4, 1.5, 1.0], b = [0.25, 1.1, 1.4], step = 0.028, near = [0.6, 3], curl = 0 } = {}) {
  const N = strands * points, pos = new Float32Array(N * 2 * 3), nxt = new Float32Array(N * 2 * 3), inf = new Float32Array(N * 2 * 3), ix = [], H = Array.from({ length: strands }, () => ({ p: new Float32Array(points * 4), n: 0, t: 0, x: 0, y: 0, z: 0 }));
  for (let s = 0; s < strands; s++) for (let i = 0; i < points - 1; i++) { const q = (s * points + i) * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } for (let i = 0; i < N; i++) { inf[i * 6] = -1; inf[i * 6 + 3] = 1; inf[i * 6 + 2] = inf[i * 6 + 5] = Math.floor(i / points); }
  const g = new THREE.BufferGeometry(), at = (n, d) => { const q = new THREE.BufferAttribute(d, 3); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; }, ap = at('position', pos), an = at('aN', nxt), ai = at('aI', inf); g.setIndex(ix);
  const U = { uGain: { value: 0 }, uW: { value: width }, uA: { value: new THREE.Vector3(...a) }, uB: { value: new THREE.Vector3(...b) }, uNear: { value: new THREE.Vector3(near[0], near[1], curl) } }; // near: metres before the lens where a band ends and where it is whole, curl: how far it wanders off its own line
  const mesh = fxMesh(g, fxMaterial({ uniforms: base(U), vert: /* glsl */`attribute vec3 aN,aI; uniform float uW; uniform vec3 uNear; uniform highp float uTime; uniform highp float uPx; varying vec3 vI; varying float vT; ${FOG_GLSL}
    void main(){ if(aI.y>=1.){ gl_Position=vec4(0.,0.,-2.,1.); return; } float c=uNear.z*aI.y, ph=aI.z*2.7-uTime*3.; highp vec3 P=position+vec3(sin(aI.y*7.+ph),cos(aI.y*9.+ph*1.3),0.)*c; highp vec3 V=cameraPosition-P; float z=length(V); vec3 D=aN-position; vec3 S=cross(D,V); float l=length(S); S=l>1e-5?S/l:vec3(0.,1.,0.); float w=uW*sin(3.14159*pow(clamp(1.-aI.y,0.,1.),.6)*.5)*(.35+.65*smoothstep(0.,.25,aI.y)), m=.8*z/uPx, q=max(w,m); vI=aI; vT=sqrt(w/q)*vxT(P,cameraPosition)*smoothstep(uNear.x,uNear.y,z); gl_Position=projectionMatrix*viewMatrix*vec4(P+S*aI.x*q,1.); }`,
    frag: /* glsl */`varying vec3 vI; varying float vT; uniform float uGain; uniform highp float uTime; uniform vec3 uA,uB; ${NOISE_GLSL}
    void main(){ float v=1.-abs(vI.x), k=vI.y; float n=vn(vec2(k*9.-uTime*1.4,vI.x*1.6+vI.z*11.)); vec3 c=mix(uA,uB,smoothstep(0.,.8,k)); float e=v*v*(.25+.9*n)+pow(v,9.)*1.3; gl_FragColor=vec4(c*e*(1.-k)*(1.-k)*vT*uGain,0.); }` }), 19); mesh.visible = false; let gain = 0;
  return { mesh, U, clear() { for (const h of H) { h.n = 0; h.t = 0; } },
    push(s, x, y, z) { const h = H[s]; h.x = x; h.y = y; h.z = z; },
    update(dt, want = 1) {
      gain += (want - gain) * (1 - Math.exp(-3 * dt)); U.uGain.value = gain; mesh.visible = gain > 0.01; if (!mesh.visible) { for (const h of H) h.n = 0; return; }
      for (let s = 0; s < strands; s++) { const h = H[s], p = h.p; for (let i = 0; i < h.n; i++) p[i * 4 + 3] += dt / secs; h.t -= dt; if (h.t <= 0 || !h.n) { h.t = step; p.copyWithin(4, 0, (points - 1) * 4); h.n = Math.min(points, h.n + 1); } p[0] = h.x; p[1] = h.y; p[2] = h.z; p[3] = 0;
        for (let i = 0; i < points; i++) { const j = Math.min(i, h.n - 1), k = Math.min(i + 1, h.n - 1), o = (s * points + i) * 6, dead = i >= h.n; for (let q = 0; q < 2; q++) for (let c = 0; c < 3; c++) { pos[o + q * 3 + c] = p[j * 4 + c]; nxt[o + q * 3 + c] = j === k && j > 0 ? 2 * p[j * 4 + c] - p[(j - 1) * 4 + c] : p[k * 4 + c]; } inf[o + 1] = inf[o + 4] = dead ? 1 : p[j * 4 + 3]; } }
      ap.needsUpdate = an.needsUpdate = ai.needsUpdate = true;
    } };
}
