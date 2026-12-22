// Small shared effect materials for structures.
import * as THREE from 'three';
import { NOISE } from './mats.js';
export function shader(G, o) { // ShaderMaterial with the common world uniforms already in place
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...o, uniforms: { ...G.mat.commonUniforms(), ...(o.uniforms || {}) }, vertexShader: o.vertexShader, fragmentShader: `precision highp float;\n${G.mat.GLSL_COMMON}\n${NOISE}\n${o.fragmentShader}` });
}
export const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
export const MUL = { ...ADD, blendSrc: THREE.DstColorFactor }; // dst + dst*src : acts like light falling on whatever is already there
export const OVER = { ...ADD, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor }; // src + dst*alpha (alpha = transmission)
