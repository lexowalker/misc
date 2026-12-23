// One pooled GPU particle system. The CPU writes a birth record, the vertex shader does the rest (drag, gravity, swirl, turbulence, stretch).
// Record: [x y z birth] [vx vy vz life] [r g b size] [r2 g2 b2 flicker] [type drag gravity turb] [stretch seed grow swirl]
import * as THREE from 'three';
import { FOG_GLSL, NOISE_GLSL, base, fxMaterial, fxMesh } from './common.js';
export const T = { GLOW: 0, SPARK: 1, RING: 2, PETAL: 3, DROP: 4, PUFF: 5, FLARE: 6, GROUND: 7 };
const N = 3072, F = 24;
const vert = /* glsl */`
attribute vec4 a0,a1,a2,a3,a4,a5; uniform float uTime,uPx; ${FOG_GLSL} ${NOISE_GLSL}
varying vec2 vUv; varying vec4 vCol; flat varying vec3 vK;
void main(){
  float t=uTime-a0.w, life=a1.w, k=t/max(life,1e-3);
  vUv=position.xy; vCol=vec4(0.); vK=vec3(0.); gl_Position=vec4(0.,0.,-2.,1.);
  if(t<0.||k>=1.||a2.w<=0.) return;
  float type=a4.x,drag=max(a4.y,1e-3),seed=a5.y; float q=(1.-exp(-drag*t))/drag;
  vec3 v0=a1.xyz; float sw=a5.w*q; float cs=cos(sw),sn=sin(sw); vec3 vv=vec3(v0.x*cs-v0.z*sn,v0.y,v0.x*sn+v0.z*cs);
  float gq=(t-q)/drag; // integral of gravity under drag
  vec3 p=a0.xyz+vv*q; p.y+=a4.z*gq;
  vec3 s=vec3(seed*31.,seed*17.,seed*53.); float tt=t*1.7, am=a4.w*min(1.,t*1.4);
  vec3 cu=vec3(sin(p.y*1.3+tt+s.x)+.5*sin(p.z*2.7-tt*1.6+s.y), .7*sin(p.x*1.1-tt*.9+s.z), cos(p.y*1.2-tt*1.1+s.y)+.5*sin(p.x*2.3+tt*1.4+s.z));
  p+=cu*am*.42;
  vec3 vel=vv*exp(-drag*t)+vec3(0.,a4.z*q,0.)+cu.zxy*a4.w*.35;
  float inK=smoothstep(0.,type>5.5?.04:.10,k), outK=1.-smoothstep(type==1.?.35:.45,1.,k);
  float size=a2.w*mix(1.,a5.z,1.-pow(max(1.-k,0.),2.2));
  if(type!=2.&&type!=7.&&type!=5.) size*=mix(.35,1.,outK);
  float fl=1.-a3.w*(.5+.5*sin(uTime*(17.+seed*19.)+seed*60.));
  vec4 mv=viewMatrix*vec4(p,1.); float z=-mv.z; if(z<.12) return;
  float minS=.9*z/uPx; float a=inK*outK*fl; if(size<minS){ a*=(size/minS); size=minS; }
  a*=smoothstep(.25,1.1+size,z);
  if(type==7.){ vec3 w=p+vec3(position.x,0.,position.y)*size; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }
  else {
    vec2 c=position.xy;
    if(type==1.||type==4.){ vec2 d=(viewMatrix*vec4(vel,0.)).xy; float l=length(d); vec2 n=l>1e-3?d/l:vec2(0.,1.); float len=size*(1.+a5.x*min(l,14.)); c=n*c.y*len+vec2(-n.y,n.x)*c.x*size; }
    else { float r=seed*6.283+(type==3.?t*(2.+4.*seed)*(seed>.5?1.:-1.):type==5.?t*.4:0.); if(type>=5.) r=0.; float C=cos(r),S=sin(r); if(type==3.) c.x*=.18+.82*abs(cos(t*(3.+3.*seed)+seed*20.)); c=vec2(c.x*C-c.y*S,c.x*S+c.y*C)*size; }
    mv.xy+=c; gl_Position=projectionMatrix*mv;
  }
  vCol=vec4(mix(a2.rgb,a3.rgb,smoothstep(.05,.8,k))*a*vxT(p,cameraPosition),k); vK=vec3(type,seed,a5.x);
}`;
const frag = /* glsl */`
varying vec2 vUv; varying vec4 vCol; flat varying vec3 vK; uniform float uTime; ${NOISE_GLSL}
void main(){
  float r=length(vUv), t=vK.x, m=0., k=vCol.a; vec3 c=vCol.rgb; if(t!=1.&&r>1.) discard;
  if(t<.5){ float f=1.-r; m=f*f*.35+pow(f,7.)*2.4; }
  else if(t<1.5){ float x=abs(vUv.x), y=vUv.y*.5+.5; float w=mix(.10,.62,y*y); float head=smoothstep(1.,.86,y); m=smoothstep(w,0.,x)*y*y*head; m+=1.6*smoothstep(w*.4,0.,x)*y*y*y*head; }
  else if(t<2.5){ float d=abs(r-.86); m=smoothstep(.10,0.,d)*.8+smoothstep(.02,0.,d)*1.6; m+=.10*smoothstep(.2,.86,r)*step(r,.86); }
  else if(t<3.5){ float y=vUv.y; float w=.46*pow(max(1.-y*y,0.),.8)*(1.-.35*y); float x=abs(vUv.x); m=smoothstep(w,w*.35,x)*.55+smoothstep(.07,0.,x)*(1.-abs(y))*1.4; m+=smoothstep(.10,0.,abs(x-w*.8))*.5*step(abs(y),.95); }
  else if(t<4.5){ float x=abs(vUv.x), y=abs(vUv.y); m=smoothstep(1.,0.,length(vec2(x*2.,y)))*1.6; }
  else if(t<5.5){ float n=fbm2(vUv*1.7+vK.y*40.+vec2(0.,-k*1.3)); m=pow(max(1.-r,0.),1.4)*smoothstep(.25+.45*k,.95,n+.22*(1.-r))*1.3*smoothstep(-.75,.25,vUv.y); }
  else if(t<6.5){ vec2 a=abs(vUv); float s=exp(-a.y*34.)*pow(max(1.-a.x,0.),3.)+.55*exp(-a.x*34.)*pow(max(1.-a.y,0.),4.); float f=1.-r; m=s*1.3+f*f*f*.5+pow(f,16.)*5.; }
  else { float an=atan(vUv.y,vUv.x); r+=.035*sin(an*3.+vK.y*40.+k*5.)+.018*sin(an*7.-vK.y*70.-k*9.); float d=abs(r-.86); float br=.65+.35*sin(an*9.+vK.y*20.)*sin(an*23.-vK.y*50.); float in1=smoothstep(.30,0.,.86-r)*step(r,.86); m=(smoothstep(.05,0.,d)*.30+smoothstep(max(.012,fwidth(r)*1.3),0.,d)*1.5)*br+in1*in1*.10*br; }
  gl_FragColor=vec4(c*max(m,0.),0.);
}`;
export function createParticles(G) {
  const data = new Float32Array(N * F), ib = new THREE.InstancedInterleavedBuffer(data, F, 1); ib.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < N; i++) data[i * F + 3] = -1e6;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (let i = 0; i < 6; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)); g.instanceCount = N;
  const mesh = fxMesh(g, fxMaterial({ uniforms: base(), vert, frag }), 30); mesh.visible = false; G.scene.add(mesh);
  let head = 0, lo = N, hi = -1, wrapped = false, until = -1;
  const S = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 1, r: 1, g: 1, b: 1, size: .1, r2: 1, g2: 1, b2: 1, flick: 0, type: 0, drag: 1, grav: 0, turb: 0, stretch: .2, grow: 1, swirl: 0, delay: 0 };
  return {
    mesh, S, capacity: N,
    /** Writes the scratch record S as one new particle. */
    emit() {
      const o = head * F, t = G.time + S.delay, d = data;
      d[o] = S.x; d[o + 1] = S.y; d[o + 2] = S.z; d[o + 3] = t; d[o + 4] = S.vx; d[o + 5] = S.vy; d[o + 6] = S.vz; d[o + 7] = S.life; d[o + 8] = S.r; d[o + 9] = S.g; d[o + 10] = S.b; d[o + 11] = S.size;
      d[o + 12] = S.r2; d[o + 13] = S.g2; d[o + 14] = S.b2; d[o + 15] = S.flick; d[o + 16] = S.type; d[o + 17] = S.drag; d[o + 18] = S.grav; d[o + 19] = S.turb; d[o + 20] = S.stretch; d[o + 21] = Math.random(); d[o + 22] = S.grow; d[o + 23] = S.swirl;
      if (head < lo) lo = head; if (head > hi) hi = head; until = Math.max(until, t + S.life); if (++head >= N) { head = 0; wrapped = true; }
    },
    flush() { // three.js clears the ranges itself after each upload, so they may pile up while nothing renders
      mesh.visible = G.time < until; if (hi < 0) return;
      if (wrapped || ib.updateRanges.length > 12) { ib.clearUpdateRanges(); ib.addUpdateRange(0, N * F); } else ib.addUpdateRange(lo * F, (hi - lo + 1) * F);
      ib.needsUpdate = true; lo = N; hi = -1; wrapped = false;
    },
    clear() { for (let i = 0; i < N; i++) data[i * F + 3] = -1e6; ib.clearUpdateRanges(); ib.addUpdateRange(0, N * F); ib.needsUpdate = true; until = -1; mesh.visible = false; },
    get live() { let n = 0; for (let i = 0; i < N; i++) { const t = G.time - data[i * F + 3]; if (t >= 0 && t < data[i * F + 7]) n++; } return n; },
  };
}
