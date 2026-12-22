// Morning at home: Ooma's face looks through the open Gate, vast and calm. The small sculpt of her with small pictures, fetched only when the way home begins.
import * as THREE from 'three';
import { V, clamp, lerp, sm, damp, meshOf, noiseU, useNoise } from './kit.js';
export async function createGate(G, glow) {
  let root = null, want = false, U = null, k = 0, open = 0, sp = 0, gl = glow.alloc(1); const slit = V(0, .69, .025), E = { k: 0, set: null, headPos: V(0, 84, -690), show(v = 1) { E.set = v; if (v > 0) build(); return E; }, speak(v) { E.want = v; } };
  async function build() {
    if (want) return; want = true; const src = meshOf(await (G.assets?.model?.('elder_l') || null)); if (!src) return; useNoise(); U = { ...noiseU, uK: { value: new THREE.Vector4(0, 0, 0, 0) } }; const m = src.material.clone(); m.emissiveIntensity = 1; m.transparent = false;
    G.mat.lit(m, { life: 0, caustics: 0, wet: 0, rim: .3, fill: 0, uniforms: U, vhead: 'attribute vec4 _mask; varying highp vec3 vOb; varying vec4 vMk; uniform vec4 uK; ', vert: '{ vOb=position; vMk=_mask; float w=smoothstep(.55,.66,position.y); vec3 q=transformed-vec3(0.,.6,-.09); float a=uK.w*w,c=cos(a),s=sin(a); transformed=vec3(q.x,c*q.y-s*q.z,s*q.y+c*q.z)+vec3(0.,.6,-.09); }', head: 'uniform mediump sampler3D uNoi; uniform vec4 uK; varying highp vec3 vOb; varying vec4 vMk;',
      surf: `{ float n=texture(uNoi,vOb*4.).r*.6+texture(uNoi,vOb*13.).g*.4; float ed=(1.-uK.x)*1.25-.12+smoothstep(.62,.45,vOb.y)*.9; if(n<ed) discard; totalEmissiveRadiance*=1.6; }`,
      frag: `{ vec2 q=vOb.xy-vec2(0.,.69); float w=.0085*uK.y*sqrt(max(0.,1.-pow(q.y/.085,2.))); float core=smoothstep(w,w*.3,abs(q.x))*step(.0002,w)*step(0.,vOb.z+.02)*smoothstep(.55,.60,vOb.y); vec3 lc=vec3(1.,.82,.58); outgoingLight=mix(outgoingLight,vec3(0.),core*.8)+lc*core*(5.+5.*uK.z)+lc*exp(-abs(q.x)*55.)*exp(-pow(q.y/.08,2.))*uK.y*(.18+.3*uK.z)*step(-.02,vOb.z)*(1.-vMk.x); float haze=1.-smoothstep(.0,1.,uK.x); outgoingLight=mix(outgoingLight,uFogCol2*1.1,.18+.5*haze); }` });
    const o = new THREE.Mesh(src.geometry, m); o.frustumCulled = false; root = new THREE.Group(); root.name = 'ooma-gate'; root.add(o); root.userData.keep = true; root.userData.mod = 'core/fauna'; root.visible = false; const s = 118, F = G.layout.GATE; root.scale.setScalar(s); root.position.set(F.x, F.y + 42 - slit.y * s, F.z - 34); try { root.visible = true; await G.renderer.compileAsync(root, G.camera, G.scene); } catch { /* later */ } root.visible = false; G.scene.add(root);
  }
  function update(dt, t) {
    const st = G.story?.far, home = G.stages?.now === 'home' || !G.stages, beat = G.story?.beat; if (!want && (beat === 'homeward' || beat === 'dawn' || beat === 'day')) build(); const to = E.set ?? (beat === 'dawn' ? sm(.62, .85, st?.dawn || 0) : beat === 'end' || beat === 'day' ? 1 : 0); k = damp(k, home ? to : 0, .5, dt); E.k = k; if (!root) return; root.visible = home && k > .01; if (!root.visible) { glow.off(gl); return; }
    open = damp(open, k > .8 ? 1 : 0, .7, dt); const id = G.dialog?.speaking; sp = damp(sp, id === 'm04' || E.want ? .55 + .45 * Math.abs(Math.sin(t * 5.1) * Math.sin(t * 2.2)) : 0, 7, dt); const q = U.uK.value; q.set(k, open * (Math.sin(t * .9) > .985 ? .3 : 1), sp, .16 + .05 * Math.sin(t * .3) + .04 * sp); const s = root.scale.x; E.headPos.set(root.position.x, root.position.y + (slit.y - .01) * s, root.position.z + .05 * s); const f = open * (.5 + .7 * sp); glow.set(gl, E.headPos.x, E.headPos.y, E.headPos.z + 6, 17, .16 * f, .11 * f, .065 * f, 3);
  }
  return { api: E, update };
}
