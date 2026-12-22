// Shared GLSL and material helpers for every VFX layer.
import * as THREE from 'three';
import { U } from '../core/uniforms.js';

// Cheap transmittance that matches vwFogApply in render/materials.js, for additive layers (they fade out, they never add fog colour).
export const FOG_GLSL = /* glsl */`
uniform vec4 uFog;
float vxT(vec3 p,vec3 cam){ vec3 r=p-cam; float d=length(r); float b=uFog.y; float dy=r.y*b; float k=abs(dy)>1e-3?(1.-exp(-dy))/dy:1.; float od=uFog.x*exp(-b*(cam.y-uFog.z))*k*d; return exp(-min(od,8.)); }
`;
export const PULSE_GLSL = /* glsl */`
uniform vec4 uPulse[3]; uniform vec3 uPulseAmp;
float vxRing(vec3 p){ float s=0.; for(int i=0;i<3;i++){ float d=distance(p,uPulse[i].xyz)-uPulse[i].w; s+=uPulseAmp[i]*(exp(-d*d*.5)+.35*smoothstep(0.,-9.,d)*step(d,0.)); } return s; }
`;
export const NOISE_GLSL = /* glsl */`
float h11(float n){ return fract(sin(n*127.1)*43758.5453); }
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h21(p); return vec2(n,h21(p+n+17.13)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm2(vec2 p){ return vn(p)*.6+vn(p*2.13+7.7)*.28+vn(p*4.31+3.1)*.12; }
`;
export const V = { uPx: { value: 400 }, uTan: { value: 0.55 } }; // uPx: pixels per (metre / metre of depth) of the CURRENT render target
const pick = (...k) => { const o = {}; for (const n of k) o[n] = U[n]; return o; };
export const base = extra => ({ ...pick('uTime', 'uFog', 'uPulse', 'uPulseAmp', 'uRift', 'uWake', 'uGlow'), ...V, ...extra });

const _s = new THREE.Vector2();
/** onBeforeRender hook: keeps point and minimum-width sizes right for whatever target post.js renders into. */
export function sizeHook(renderer, scene, camera) {
  const rt = renderer.getRenderTarget(), h = rt ? rt.height : renderer.getDrawingBufferSize(_s).y;
  V.uPx.value = h * 0.5 * camera.projectionMatrix.elements[5]; this.material.uniformsNeedUpdate = true;
}
/** Emissive material. `solid` in the fragment alpha: premultiplied, alpha 0 = pure light, alpha 1 = opaque. */
export function fxMaterial({ uniforms, vert, frag, side = THREE.DoubleSide, depthTest = true, defines }) {
  return new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: vert, fragmentShader: frag, side, depthTest, depthWrite: false, transparent: true, fog: false, toneMapped: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  });
}
export function fxMesh(geo, mat, order = 10, Type = THREE.Mesh) {
  const m = new Type(geo, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = order; m.castShadow = m.receiveShadow = false; m.onBeforeRender = sizeHook; m.userData.vfx = true; return m;
}
export const ease = { outCubic: x => 1 - (1 - x) ** 3, outQuart: x => 1 - (1 - x) ** 4, inOut: x => x * x * (3 - 2 * x) };
export const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
export const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
