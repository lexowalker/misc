// Ember wings. One merged mesh: per side 9 primaries, 6 secondaries, 9 coverts, every feather a curved strip shaped entirely in the vertex shader.
// Local frame at the upper spine: x to the character's side, y up along the spine, z forward. Feathers fan in the xy plane and sweep back with speed.
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh, damp, sat, sstep } from './common.js';
export const WINGS = { scale: 1, gain: 1, sparks: 46, openRate: 7.5, closeRate: 6 };
const rad = Math.PI / 180, mix = (a, b, t) => a + (b - a) * t;
const FEATHERS = []; // [arm position, angle deg (0 = straight out, 90 = up), length, width, curl, layer]
for (let i = 0; i < 6; i++) { const t = i / 5; FEATHERS.push([mix(.10, .62, t), mix(-86, -42, t), mix(.72, 1.22, t), mix(.15, .19, t), mix(.05, -.10, t), 0]); }
for (let i = 0; i < 9; i++) { const t = i / 8; FEATHERS.push([mix(.68, 1, t), mix(-32, 63, Math.pow(t, .92)), mix(1.38, 1.95, Math.sin(t * 2.2) * .9), mix(.2, .15, t), mix(-.14, -.34, t), 1]); }
for (let i = 0; i < 9; i++) { const t = i / 8; FEATHERS.push([mix(.06, .99, t), mix(-74, 40, t * t * .7 + t * .3), mix(.34, .62, t), mix(.12, .13, t), -.10, 2]); }
export function createWings(G, bursts) {
  const SEG = 14, ROW = 3, pos = [], aF = [], aG = [], idx = []; let n = 0;
  for (const side of [-1, 1]) FEATHERS.forEach((f, i) => {
    const seed = (i * .6180339 + (side > 0 ? .37 : 0)) % 1;
    for (let s = 0; s <= SEG; s++) for (let r = 0; r < ROW; r++) { pos.push(s / SEG, r - 1, side); aF.push(f[0], f[1] * rad, f[2], f[3]); aG.push(f[4], f[5], seed); }
    for (let s = 0; s < SEG; s++) for (let r = 0; r < ROW - 1; r++) { const k = n + s * ROW + r; idx.push(k, k + 1, k + ROW, k + 1, k + ROW + 1, k + ROW); }
    n += (SEG + 1) * ROW;
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aF', new THREE.Float32BufferAttribute(aF, 4)); g.setAttribute('aG', new THREE.Float32BufferAttribute(aG, 3)); g.setIndex(idx);
  const U = base({ uM: { value: new THREE.Matrix4() }, uOpen: { value: 0 }, uFlap: { value: 0 }, uFlare: { value: 0 }, uSweep: { value: 0 }, uGain: { value: 1 }, uLag: { value: new THREE.Vector3() } });
  const mesh = fxMesh(g, fxMaterial({
    uniforms: U,
    vert: /* glsl */`attribute vec4 aF; attribute vec3 aG; uniform mat4 uM; uniform float uOpen,uFlap,uFlare,uSweep,uTime; uniform vec3 uLag; varying vec4 vF; varying vec4 vH; ${FOG_GLSL}
      void main(){
        float u=position.x,v=position.y,side=position.z,arm=aF.x,L=aF.z,layer=aG.y,seed=aG.z; float o=uOpen; float op=smoothstep(0.,1.,o);
        vec3 S=vec3(.05,.06,-.10),E=vec3(mix(.16,.46,op),mix(.30,.40,op),-.24),W=vec3(mix(.20,.92,op),mix(.42,.60,op),-.17); float ia=1.-arm; vec3 B=S*ia*ia+E*2.*arm*ia+W*arm*arm;
        float ang=mix(mix(-1.45,-1.15,arm),aF.y,smoothstep(.05,1.,o)); // folded feathers hang down, then fan open
        float ph=uTime*3.1-u*2.4-arm*1.3+seed*2.; float flut=(sin(ph)*.045+sin(uTime*8.3+seed*30.-u*4.)*.016)*(1.+uSweep)*u*u;
        ang+=flut*.7; vec2 d=vec2(cos(ang),sin(ang)),pn=vec2(-d.y,d.x); float len=L*mix(.55,1.,op)*(1.+.12*uFlare); float curl=aG.x+uFlap*.22;
        vec3 p=B; p.xy+=d*len*u+pn*curl*len*u*u; 
        float w=aF.w*(1.+.15*uFlare)*pow(u+.015,.42)*pow(max(1.-u,0.),.52)*1.75; float tw=.45+.25*sin(seed*40.)-flut*3.;
        p+=vec3((pn+d*.35*abs(v))*cos(tw),-sin(tw))*v*w; p.z-=len*u*u*(.16+.42*uSweep)+abs(v)*w*.25-flut*len*.9+layer*.012-.05*uFlap*u; p.z-=seed*.03;
        float ds=length(p.xy); float fa=uFlap*(.35+.4*min(ds,2.)); float cf=cos(fa),sf=sin(fa); p.xy=vec2(p.x*cf-p.y*sf,p.x*sf+p.y*cf);
        float fold=(1.-op)*.9; p.xz=vec2(p.x*cos(fold)+p.z*sin(fold)*.3,p.z*cos(fold)-p.x*sin(fold)); p.x*=side;
        vec4 wp=uM*vec4(p,1.); wp.xyz+=uLag*ds*ds*.10; gl_Position=projectionMatrix*viewMatrix*wp;
        vF=vec4(u,v,seed,layer); vH=vec4(arm,len,ds,vxT(wp.xyz,cameraPosition)*smoothstep(.35,1.3,distance(wp.xyz,cameraPosition))); }`,
    frag: /* glsl */`varying vec4 vF; varying vec4 vH; uniform float uTime,uOpen,uFlare,uGain; ${NOISE_GLSL}
      vec3 ember(float h){ vec3 c=mix(vec3(.20,.004,.012),vec3(1.15,.055,.02),smoothstep(0.,.32,h)); c=mix(c,vec3(2.9,.62,.07),smoothstep(.26,.58,h)); c=mix(c,vec3(5.2,2.35,.42),smoothstep(.52,.84,h)); return mix(c,vec3(8.5,5.8,2.5),smoothstep(.84,1.15,h)); }
      void main(){ float u=vF.x,v=vF.y,av=abs(v),seed=vF.z,layer=vF.w,L=vH.y;
        float x=u*L; float flow=fbm2(vec2(x*3.1-uTime*1.25-seed*9.,v*1.15+seed*23.)); float fine=vn(vec2(x*15.-uTime*2.6,v*3.4+seed*51.));
        float bp=x*74.-av*24.+flow*7.; float barb=mix(.6,.55+.45*sin(bp),smoothstep(2.6,.7,fwidth(bp))); float gap=smoothstep(.62,.9,vn(vec2(x*7.5-av*2.1+seed*31.,seed*77.+sign(v)*5.))); // split vanes
        float edge=1.-av; float tip=smoothstep(.45,1.,u);
        float body=smoothstep(.0,.26,edge*1.15+flow*.62-.44-tip*(.50+.75*fine)-gap*av*.8); 
        float rach=exp(-av*(11.+9.*u))*(1.-tip*.8);
        float grow=uOpen*1.55-(vH.z*.42+flow*.35); float dis=smoothstep(0.,.16,grow); float seam=smoothstep(.0,.05,grow)*smoothstep(.26,.05,grow)*step(uOpen,.985);
        float ro=1.-smoothstep(.0,.62,vH.z*.52); float heat=-.02+.40*ro+.30*(1.-u)*(1.-u)*(1.-.4*av)+1.05*(flow-.42)+rach*.50+.10*barb*(1.-tip)+uFlare*.24; heat-=tip*(.14+.25*rach)+av*.10;
        float rim=4.*body*(1.-body);
        vec3 c=ember(heat)*(.42+.58*barb*(.6+.4*fine))*body; c+=vec3(6.5,3.2,.8)*rach*rach*(.18+1.5*smoothstep(.42,.72,flow))*body; c+=vec3(1.7,.16,.04)*rim*.42; c+=vec3(7.,3.6,1.)*seam*body;
        float a=body*dis*vH.w; c*=dis*vH.w*uGain*(1.+.9*uFlare)*.40; gl_FragColor=vec4(max(c,0.),clamp(a*(layer>1.5?.72:.58),0.,1.)); }`
  }), 24); mesh.visible = false; G.scene.add(mesh);
  const o = new THREE.Vector3(), up = new THREE.Vector3(), f = new THREE.Vector3(), x = new THREE.Vector3(), q = new THREE.Quaternion(), wv = new THREE.Vector3(), tip = new THREE.Vector3(); let k = 0, flare = 0, flap = 0, flapV = 0, lastYaw = 0, roll = 0, acc = 0, phase = 0;
  const W = {
    mesh, force: 0, get open() { return k; }, // force 0..1 holds the wings open (cinematics, tests)
    flare() { flare = 1; flapV -= 9; },
    /** World position of a wing tip. side -1 | 1, j 0..1 inner to outer feather. */
    tip(side, j, out) { const a = mix(-60, 52, j) * rad, l = mix(1.1, 1.75, j), fa = flap * .8; let X = .75 + Math.cos(a) * l, Y = .5 + Math.sin(a) * l - .15 * l; const c = Math.cos(fa), s = Math.sin(fa), nx = X * c - Y * s; Y = X * s + Y * c; X = nx; return out.set(X * side, Y, -.5).applyMatrix4(U.uM.value); },
    lateUpdate(dt, t) {
      const p = G.player; if (!p) return; flare = Math.max(0, flare - dt * 1.9);
      const want = p.hidden ? 0 : Math.max(W.force, sat(p.wingK ?? (p.gliding ? 1 : 0)), sstep(0, .35, flare)); k = damp(k, want, want > k ? WINGS.openRate : WINGS.closeRate, dt); if (want === 0 && k < .004) k = 0; if (want > .99 && k > .995) k = 1;
      mesh.visible = k > .01; if (!mesh.visible) return;
      // frame: feet, facing, lean of the spine
      const b = p.bones?.spine; up.set(0, 1, 0); f.set(Math.sin(p.facing || 0), 0, Math.cos(p.facing || 0));
      if (b?.getWorldPosition) { b.getWorldPosition(o); b.getWorldQuaternion(q); x.set(0, 1, 0).applyQuaternion(q); if (x.dot(up) > -.2) up.lerp(x, .7).normalize(); o.addScaledVector(up, .12); } else o.set(p.pos.x, p.pos.y + 1.32, p.pos.z);
      let dy = (p.facing || 0) - lastYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); lastYaw = p.facing || 0; roll = damp(roll, Math.max(-.5, Math.min(.5, -dy / Math.max(dt, 1e-3) * .16)), 5, dt);
      x.crossVectors(up, f).normalize(); up.addScaledVector(x, Math.sin(roll)).normalize(); x.crossVectors(up, f).normalize(); f.crossVectors(x, up); const s = WINGS.scale; U.uM.value.makeBasis(x, up, f).scale(tip.set(s, s, s)).setPosition(o);
      const v = p.vel || wv.set(0, 0, 0), sp = Math.hypot(v.x, v.z); phase += dt * (1.5 + Math.max(0, v.y) * .5); // slow soaring beat, faster while rising
      const target = .10 * Math.sin(phase) + Math.max(-.3, Math.min(.2, -v.y * .03)) - .06; flapV += ((target - flap) * 95 - flapV * 13) * dt; flap = Math.max(-.9, Math.min(.8, flap + flapV * dt));
      U.uOpen.value = k; U.uFlap.value = flap; U.uFlare.value = flare * flare; U.uSweep.value = damp(U.uSweep.value, sat(sp / 9), 4, dt); U.uGain.value = WINGS.gain; wv.copy(v).multiplyScalar(-.022); U.uLag.value.lerp(wv, 1 - Math.exp(-6 * dt));
      acc += dt * WINGS.sparks * k * (G.quality?.density ?? 1); wv.copy(v).multiplyScalar(.25); while (acc > 1) { acc--; W.tip(Math.random() < .5 ? -1 : 1, Math.random(), tip); bursts.kinds.feather(tip, wv); }
    },
  };
  return W;
}
