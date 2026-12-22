// Ambient life of the air. Two point layers in a box that wraps around the camera; all motion is in the vertex shader.
// GLOW: fireflies, spores, embers, light shards, star motes. DUST: fine motes lit by the baked light volume and the moon.
// Zone character is blended by camera z. Drift velocity is integrated on the CPU so zone changes never make particles jump.
import * as THREE from 'three';
import { FOG_GLSL, PULSE_GLSL, base, fxMaterial, fxMesh, sstep, damp } from './common.js';
export const AMBIENT = { glow: 1100, dust: 1300, gain: 1, dustGain: 1 };
const HEAD = /* glsl */`
attribute vec4 aS; uniform float uTime,uPx,uRift,uWake,uGain; uniform vec4 uZ; uniform vec3 uBox,uDrift; varying vec4 vC; varying vec2 vK; ${FOG_GLSL} ${PULSE_GLSL}
vec3 wrapBox(vec3 seed,vec3 drift,out float edge){ vec3 q=fract(seed+(drift-cameraPosition)/uBox)-.5; vec3 e=smoothstep(vec3(.5),vec3(.36),abs(q)); edge=e.x*e.y*e.z; return cameraPosition+q*uBox; }
float hh(float n){ return fract(sin(n*91.345)*47453.5453); }`;
const TAIL = /* glsl */`
  vec4 mv=viewMatrix*vec4(p,1.); float z=-mv.z; float px=size*uPx/max(z,.05); float mn=2.; if(px<mn){ a*=px*px/(mn*mn); px=mn; } a*=smoothstep(.35,1.6,z); a*=mix(1.,.45,smoothstep(14.,60.,px)); px=min(px,90.);
  gl_Position=(a<.002||z<.2)?vec4(0.,0.,-2.,1.):projectionMatrix*mv; gl_PointSize=px; vC=vec4(c*a*vxT(p,cameraPosition)*uGain,shape); vK=vec2(spin,px);`;
export function createAmbient(G) {
  const D = G.quality?.density ?? 1, layers = [], Z = new THREE.Vector4(1, 0, 0, 0);
  const layer = (count, box, vert, frag, order) => {
    const n = Math.round(count * (.45 + .55 * D)), a = new Float32Array(n * 4), pos = new Float32Array(n * 3); for (let i = 0; i < n * 4; i++) a[i] = Math.random();
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 4));
    const u = base({ uZ: { value: Z }, uBox: { value: new THREE.Vector3(...box) }, uDrift: { value: new THREE.Vector3() }, uGain: { value: 1 } });
    if (vert.includes('uVol')) for (const k of ['uVol', 'uVolMin', 'uVolSize', 'uVolOn', 'uMoonCol']) u[k] = G.U[k];
    const m = fxMesh(g, fxMaterial({ uniforms: u, vert, frag }), order, THREE.Points); G.scene.add(m); layers.push({ m, u, n }); return layers[layers.length - 1];
  };
  // aS: xyz = home in the box, w = seed
  const glow = layer(AMBIENT.glow, [40, 20, 40], HEAD + /* glsl */`
    void main(){ float s=aS.w,s2=hh(s+1.),s3=hh(s+2.),s4=hh(s+3.),edge; vec3 dr=uDrift*(.45+1.1*s2);
      vec3 p=wrapBox(aS.xyz,dr,edge); float t=uTime;
      vec3 w=vec3(sin(t*(.35+.5*s)+s2*40.)+.5*sin(t*1.7*s3+s*70.),sin(t*(.5+.4*s3)+s*50.)*.6,cos(t*(.3+.5*s2)+s3*40.)+.5*cos(t*1.3*s+s4*70.)); p+=w*dot(uZ,vec4(1.1,.55,.4,.3));
      float a=0.,size=.05,shape=0.,spin=s*6.28; vec3 c=vec3(0.);
      { // Gloamwood: fireflies near the ground, slow double blink. warm, with a few cold ones
        float on=step(s4,.36)*uZ.x; float b=pow(.5+.5*sin(t*(.7+.9*s)+s3*60.),5.)*(.72+.28*sin(t*9.+s*90.)); float low=smoothstep(7.,-1.,p.y-cameraPosition.y);
        vec3 fc=s3<.78?vec3(5.2,3.1,.55):vec3(1.1,4.8,3.6); a+=on*b*low; c+=fc*on*b*low; size=mix(size,mix(.13,.24,s),uZ.x); }
      { // Fen: rising spores, gold and cyan, some magenta. more of them as the stones wake
        float on=smoothstep(s4-.06,s4,.42+.45*uWake)*uZ.y; float b=.35+.65*pow(.5+.5*sin(t*(.4+.5*s)+s2*60.),2.); vec3 fc=s3<.42?vec3(4.6,2.9,.7):s3<.84?vec3(.7,4.1,4.):vec3(3.7,.7,3.3);
        c+=fc*on*b*.8; a+=on*b; size=mix(size,mix(.09,.27,s*s*s),uZ.y); }
      { // Isles: embers going up and slivers of light that glint as they tumble
        float on=step(s4,.55)*uZ.z; float sh=step(s3,.34); float gl=pow(abs(sin(t*(1.1+2.*s)+s2*30.)),9.); float b=mix(.55+.45*sin(t*7.*s+s2*50.),.10+1.7*gl,sh); vec3 fc=sh>.5?mix(vec3(3.4,2.2,4.8),vec3(5.,2.2,2.6),s):vec3(5.6,1.9,.35);
        c+=fc*on*b; a+=on*b; size=mix(size,sh>.5?.20:.13,uZ.z); shape=max(shape,sh*step(.5,uZ.z)); spin+=t*(s-.5)*3.*sh; }
      { // Sanctum: star dust that falls slowly and twinkles
        float on=step(s4,.62)*uZ.w; float tw=.22+.78*pow(.5+.5*sin(t*(1.5+2.5*s)+s2*70.),6.); vec3 fc=s3<.6?vec3(3.2,3.7,5.2):vec3(5.,3.8,1.9); c+=fc*on*tw; a+=on*tw; size=mix(size,mix(.07,.17,s*s),uZ.w); shape=max(shape,2.*step(.93,s)*step(.5,uZ.w)); if(s>.93) size*=2.2; }
      float r=vxRing(p); c*=1.+2.4*r; c+=vec3(.3,2.4,2.2)*r*.35*step(s4,.5); a=max(a,r*step(s4,.5));
      c+=vec3(1.6,.9,3.2)*uRift*uZ.w*step(s4,.7); a=step(.001,a)*edge*.62;
      ${TAIL} }`, /* glsl */`varying vec4 vC; varying vec2 vK; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q),m; if(r>1.) discard; float big=smoothstep(2.,7.,vK.y);
      if(vC.a<.5){ float f=1.-r; m=mix(1.2*f,f*f*f*.34+pow(f,mix(6.,15.,smoothstep(7.,40.,vK.y)))*3.6,big); }
      else { float cs=cos(vK.x),sn=sin(vK.x); vec2 p=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs);
        if(vC.a<1.5){ float d=abs(p.x)*3.4+abs(p.y); m=smoothstep(.95,.55,d)*1.1+smoothstep(.14,0.,abs(p.x))*(1.-abs(p.y))*.9+pow(1.-r,3.)*.12; }
        else { vec2 a=abs(q); float f=1.-r; m=exp(-a.y*16.)*pow(1.-a.x,3.)+exp(-a.x*16.)*pow(1.-a.y,3.)+pow(f,8.)*3.+f*f*.12; } }
      gl_FragColor=vec4(vC.rgb*m,0.); }`, 28);
  const dust = layer(AMBIENT.dust, [18, 9, 18], 'uniform mediump sampler3D uVol; uniform vec3 uVolMin,uVolSize,uMoonCol; uniform float uVolOn;' + HEAD + /* glsl */`
    void main(){ float s=aS.w,s2=hh(s+1.),s3=hh(s+2.),edge; vec3 p=wrapBox(aS.xyz,uDrift*(.4+.9*s2),edge); float t=uTime;
      p+=vec3(sin(t*.31+s*50.)+.4*sin(t*1.1+s2*50.),.7*sin(t*.43+s2*40.),cos(t*.27+s3*50.)+.4*cos(t*.9+s*60.))*.55;
      vec3 vl=texture(uVol,clamp((p-uVolMin)/uVolSize,0.,1.)).rgb*uVolOn; float gl=.55+.45*sin(t*(.6+s*1.6)+s2*60.);
      vec3 c=uMoonCol*dot(uZ,vec4(.26,.10,.16,.24))+vl*dot(uZ,vec4(.9,1.1,.8,.5))+vec3(.10,.42,.40)*uZ.y*step(s3,.35)*(.6+uWake)+vec3(.55,.3,.9)*uRift*.5; c*=gl*(1.+3.*vxRing(p));
      float nb=smoothstep(2.6,.9,distance(p,cameraPosition))*step(.86,s),size=mix(.022,.055,s*s)*(1.+1.6*nb),a=edge*.9*(1.-.72*nb),shape=0.,spin=0.; ${TAIL} }`, /* glsl */`varying vec4 vC; varying vec2 vK; void main(){ float r=length(gl_PointCoord*2.-1.); if(r>1.) discard; float f=1.-r; gl_FragColor=vec4(vC.rgb*mix(f*1.4,f*f*.9+pow(f,5.)*1.6,smoothstep(2.5,8.,vK.y)),0.); }`, 27);
  // drift per zone (m/s): gloam, fen, isles, sanctum
  const DG = [[.10, .02, .06], [.12, .42, .05], [.25, 1.25, -.1], [.05, -.38, .03]], DD = [[.16, -.03, .08], [.14, .10, .1], [.4, .5, -.1], [.04, -.12, .03]], T = [1, 0, 0, 0], W = [1, 0, 0, 0]; let first = true, lz = 0;
  return {
    layers, zone: Z,
    update(dt) {
      const z = G.camera.position.z, a = sstep(-140, -176, z), b = sstep(-366, -392, z), c = sstep(-478, -500, z); T[0] = 1 - a; T[1] = a * (1 - b); T[2] = b * (1 - c); T[3] = c;
      const jump = Math.abs(z - lz) > 25; lz = z; const k = first || jump ? 1 : 1 - Math.exp(-dt * 1.4); first = false; Z.set(Z.x + (T[0] - Z.x) * k, Z.y + (T[1] - Z.y) * k, Z.z + (T[2] - Z.z) * k, Z.w + (T[3] - Z.w) * k);
      W[0] = Z.x; W[1] = Z.y; W[2] = Z.z; W[3] = Z.w; const r = G.U.uRift.value * Z.w, wind = G.U.uWind.value;
      for (let q = 0; q < 2; q++) { const d = q ? DD : DG, v = (q ? dust : glow).u.uDrift.value; for (let i = 0; i < 4; i++) { v.x += d[i][0] * W[i] * dt * (.4 + wind.x * wind.z); v.y += d[i][1] * W[i] * dt; v.z += d[i][2] * W[i] * dt; } v.z += r * 3.4 * dt; v.y += r * .5 * dt; }
      glow.u.uGain.value = AMBIENT.gain; dust.u.uGain.value = AMBIENT.dustGain;
    },
  };
}
