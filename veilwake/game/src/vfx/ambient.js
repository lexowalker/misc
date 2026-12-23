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
        float on=step(s4,.36)*uZ.x; float b=pow(max(.5+.5*sin(t*(.7+.9*s)+s3*60.),0.),5.)*(.72+.28*sin(t*9.+s*90.)); float low=smoothstep(7.,-1.,p.y-cameraPosition.y);
        vec3 fc=s3<.78?vec3(5.2,3.1,.55):vec3(1.1,4.8,3.6); a+=on*b*low; c+=fc*on*b*low; size=mix(size,mix(.13,.24,s),uZ.x); }
      { // Fen: rising spores, gold and cyan, some magenta. more of them as the stones wake
        float on=smoothstep(s4-.06,s4,.42+.45*uWake)*uZ.y; float b=.35+.65*pow(max(.5+.5*sin(t*(.4+.5*s)+s2*60.),0.),2.); vec3 fc=s3<.42?vec3(4.6,2.9,.7):s3<.84?vec3(.7,4.1,4.):vec3(3.7,.7,3.3);
        c+=fc*on*b*.8; a+=on*b; size=mix(size,mix(.09,.27,s*s*s),uZ.y); }
      { // Isles: embers going up and slivers of light that glint as they tumble
        float on=step(s4,.55)*uZ.z; float sh=step(s3,.34); float gl=pow(abs(sin(t*(1.1+2.*s)+s2*30.)),9.); float b=mix(.55+.45*sin(t*7.*s+s2*50.),.10+1.7*gl,sh); vec3 fc=sh>.5?mix(vec3(3.4,2.2,4.8),vec3(5.,2.2,2.6),s):vec3(5.6,1.9,.35);
        c+=fc*on*b; a+=on*b; size=mix(size,sh>.5?.20:.13,uZ.z); shape=max(shape,sh*step(.5,uZ.z)); spin+=t*(s-.5)*3.*sh; }
      { // Sanctum: star dust that falls slowly and twinkles
        float on=step(s4,.62)*uZ.w; float tw=.22+.78*pow(max(.5+.5*sin(t*(1.5+2.5*s)+s2*70.),0.),6.); vec3 fc=s3<.6?vec3(3.2,3.7,5.2):vec3(5.,3.8,1.9); c+=fc*on*tw; a+=on*tw; size=mix(size,mix(.07,.17,s*s),uZ.w); shape=max(shape,2.*step(.93,s)*step(.5,uZ.w)); if(s>.93) size*=2.2; }
      float r=vxRing(p); c*=1.+2.4*r; c+=vec3(.3,2.4,2.2)*r*.35*step(s4,.5); a=max(a,r*step(s4,.5));
      c+=vec3(1.6,.9,3.2)*uRift*uZ.w*step(s4,.7); a=step(.001,a)*edge*.62;
      ${TAIL} }`, /* glsl */`varying vec4 vC; varying vec2 vK; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q),m; if(r>1.) discard; float big=smoothstep(2.,7.,vK.y);
      if(vC.a<.5){ float f=1.-r; m=mix(1.2*f,f*f*f*.34+pow(f,mix(6.,15.,smoothstep(7.,40.,vK.y)))*3.6,big); }
      else { float cs=cos(vK.x),sn=sin(vK.x); vec2 p=vec2(q.x*cs-q.y*sn,q.x*sn+q.y*cs);
        if(vC.a<1.5){ float d=abs(p.x)*3.4+abs(p.y); m=smoothstep(.95,.55,d)*1.1+smoothstep(.14,0.,abs(p.x))*(1.-abs(p.y))*.9+pow(max(1.-r,0.),3.)*.12; }
        else { vec2 a=abs(q); float f=1.-r; m=exp(-a.y*16.)*pow(max(1.-a.x,0.),3.)+exp(-a.x*16.)*pow(max(1.-a.y,0.),3.)+pow(f,8.)*3.+f*f*.12; } }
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

// ---------------------------------------------------------------- beyond the gate
// One layer of points for all far lands: the look is a blend of four kinds. x pearl motes and rising bubbles (shore, canyon) | y spores of the lagoon | z ash that falls, embers among it | w golden dust (living land, answered sun)
// and one of broad beams of light that stand in the shallows of the shore. Lives with far/env.js.
export function createFarAir(G, core) {
  const D = G.quality?.density ?? 1, n = Math.round(1500 * (.45 + .55 * D)), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 4));
  const Z = new THREE.Vector4(), u = base({ uZ: { value: Z }, uBox: { value: new THREE.Vector3(34, 18, 34) }, uDrift: { value: new THREE.Vector3() }, uGain: { value: 1 }, uMoonCol: G.U.uMoonCol, uSkyAmb: G.U.uSkyAmb, uLow: { value: -1e3 }, uHeat: { value: 0 } });
  const m = fxMesh(g, fxMaterial({ uniforms: u, vert: 'uniform vec3 uMoonCol,uSkyAmb; uniform float uLow,uHeat;' + HEAD + /* glsl */`
    void main(){ float s=aS.w,s2=hh(s+1.),s3=hh(s+2.),s4=hh(s+3.),edge; float kind=hh(s+5.); vec3 dr=uDrift*(.55+.9*s2); if(uZ.z>.01&&s4<.13*uHeat) dr.y=-dr.y*.8; vec3 p=wrapBox(aS.xyz,dr,edge); float t=uTime;
      p+=vec3(sin(t*(.4+.5*s)+s2*40.)+.4*sin(t*1.9*s3+s*70.),.4*sin(t*(.6+.4*s3)+s*50.),cos(t*(.35+.5*s2)+s3*40.))*(.35+.35*uZ.z);
      float A=0.,size=.03,shape=0.,spin=s*6.28+t*(s-.5)*2.; vec3 c=vec3(0.); float tw=.4+.6*pow(max(.5+.5*sin(t*(.8+1.6*s)+s2*60.),0.),2.);
      { float on=step(s4,.62)*uZ.x; float bub=step(.80,kind); vec3 q=mix(uMoonCol*(.30+.5*tw)+uSkyAmb*2.,vec3(.9,1.25,1.2)*1.3,bub); c+=q*on; A+=on; size=mix(size,mix(mix(.018,.045,s*s),mix(.05,.12,s3),bub),uZ.x); shape=max(shape,3.*bub*step(.5,uZ.x)); }
      { float on=step(s4,.55)*uZ.y; vec3 q=s3<.55?vec3(.5,2.6,2.3):s3<.85?vec3(2.6,1.9,1.):vec3(2.4,.9,1.5); c+=q*on*tw*.75; A+=on*tw; size=mix(size,mix(.05,.15,s*s*s),uZ.y); }
      { float em=step(s4,.13*uHeat); vec3 q=mix((uMoonCol*.35+uSkyAmb*3.6)*(.55+.45*s),vec3(5.2,1.5,.28)*(.5+.5*sin(t*(5.+6.*s)+s2*50.)*tw+.4),em); c+=q*uZ.z; A+=uZ.z; size=mix(size,mix(mix(.028,.085,s*s),mix(.035,.08,s3),em),uZ.z); shape=max(shape,(1.-em)*step(.5,uZ.z)); }
      { float on=step(s4,.6)*uZ.w; c+=mix(vec3(3.4,2.3,.9),vec3(1.4,2.4,1.1),step(.8,s3))*on*tw*.8; A+=on*tw; size=mix(size,mix(.035,.11,s*s),uZ.w); }
      float r=vxRing(p); c*=1.+2.*r; float a=step(.001,A)*edge*smoothstep(uLow,uLow+.4,p.y); ${TAIL} }`, frag: /* glsl */`varying vec4 vC; varying vec2 vK; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q),m,al=0.; if(r>1.) discard; float f=1.-r;
      if(vC.a<.5) m=mix(f*1.3,f*f*.5+pow(f,6.)*2.4,smoothstep(2.5,9.,vK.y));
      else if(vC.a<1.5){ float cs=cos(vK.x),sn=sin(vK.x); vec2 p=vec2(q.x*cs-q.y*sn,(q.x*sn+q.y*cs)*(1.4+.9*sin(vK.x*1.7))); m=smoothstep(.95,.35,length(p)+.22*sin(atan(p.y,p.x)*5.+vK.x))*.8; al=m*.55; } // a flake of ash, it hides a little of what is behind it
      else { m=smoothstep(.70,.86,r)*smoothstep(1.,.90,r)*.8+pow(max(0.,1.-length(q-vec2(-.35,-.38))*3.2),2.)*2.2+.05; }
      gl_FragColor=vec4(vC.rgb*m,al*smoothstep(1.5,3.,vK.y)); }` }), 28, THREE.Points); m.name = 'far-air'; core.add(m);
  // beams: each a tall quad that turns to the eye, foot on the water, leaning toward the light
  const NB = 14, bg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1, 1, 6); bg.index = pl.index; bg.setAttribute('position', pl.attributes.position); const bs = new Float32Array(NB * 4); for (let i = 0; i < NB * 4; i++) bs[i] = (Math.sin(i * 91.7 + 3) * 4375.5) % 1; for (let i = 0; i < NB * 4; i++) bs[i] = Math.abs(bs[i]); bg.setAttribute('aS', new THREE.InstancedBufferAttribute(bs, 4)); bg.instanceCount = NB;
  const bu = base({ uDir: G.U.uMoonPos, uMoonCol: G.U.uMoonCol, uAmt: { value: 0 }, uB: { value: new THREE.Vector4(70, 95, 0, 0) } });
  const beams = fxMesh(bg, fxMaterial({ uniforms: bu, vert: /* glsl */`attribute vec4 aS; uniform highp float uTime; uniform highp vec3 uDir; uniform highp vec4 uB; varying vec2 vQ; varying float vF; void main(){ highp vec2 W=vec2(uB.x*2.,uB.y*2.); highp vec2 h=(fract(aS.xy-cameraPosition.xz/W)-.5)*W; float r=length(h); vec3 ax=normalize(vec3(uDir.x*.55,1.,uDir.z*.55)); highp vec3 b=vec3(cameraPosition.x+h.x,0.,cameraPosition.z+h.y); float H=(position.y+.5)*95.; highp vec3 p=b+ax*H; vec3 v=normalize(cameraPosition-p), sd=normalize(cross(ax,v)); float wd=(2.2+7.*aS.z*aS.z)*(1.-.35*(position.y+.5)); p+=sd*position.x*wd; vQ=vec2(position.x*2.,position.y+.5);
      vec2 e=smoothstep(vec2(.5),vec2(.36),abs(h/W)); vF=e.x*e.y*smoothstep(12.,34.,r)*(.30+.70*pow(max(.5+.5*sin(uTime*(.10+.12*aS.w)+aS.z*40.),0.),2.))*(.45+.55*aS.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, frag: 'varying vec2 vQ; varying float vF; uniform vec3 uMoonCol; uniform float uAmt; uniform highp float uTime; void main(){ float x=1.-vQ.x*vQ.x; float st=.65+.35*sin(vQ.x*7.+uTime*.3+vF*9.)*sin(vQ.x*13.-uTime*.21); float a=x*x*st*smoothstep(0.,.10,vQ.y)*(.35+.65*vQ.y)*smoothstep(1.,.75,vQ.y); gl_FragColor=vec4(uMoonCol*vec3(.72,1.,.96)*a*vF*uAmt,0.); }' }), 20); beams.name = 'light-shafts'; core.add(beams);
  const DR = [[.10, .16, .05], [.05, .22, .03], [.42, -.62, .12], [.16, .10, .08]]; let first = true;
  m.visible = beams.visible = false;
  return { mesh: m, beams, zone: Z, hide() { m.visible = beams.visible = false; first = true; }, update(dt) { if (G.stages?.now === 'home') return;
    const E = G.env, W = E?.weights; if (!W) return; const k = E.index ||= Object.keys(E.looks), w = q => W[k.indexOf(q)] || 0, y = G.camera.position.y; const X = w('shore') + w('shell') + w('flight'), Y = w('elder'), A = w('ash') + w('husk') * .45, B = w('living') + w('gold') + w('husk') * .25; const e = first ? 1 : 1 - Math.exp(-dt * 1.6); first = false;
    Z.x += (X - Z.x) * e; Z.y += (Y - Z.y) * e; Z.z += (A - Z.z) * e; Z.w += (B - Z.w) * e; const v = u.uDrift.value, wd = .5 + .5 * G.U.uWind.value.z; for (let i = 0; i < 4; i++) { const q = i === 0 ? Z.x : i === 1 ? Z.y : i === 2 ? Z.z : Z.w; v.x += DR[i][0] * q * dt * wd; v.y += DR[i][1] * q * dt; v.z += DR[i][2] * q * dt * wd; }
    u.uLow.value = Z.x + Z.y > .5 ? 0 : -1e3; u.uHeat.value = sstep(-4480, -4700, G.camera.position.z); m.visible = Z.x + Z.y + Z.z + Z.w > .01; bu.uAmt.value = (w('shore') + w('shell') * .9 + w('flight') * .7) * .040 + w('elder') * .045; beams.visible = bu.uAmt.value > .002 && y < 90;
  } };
}
