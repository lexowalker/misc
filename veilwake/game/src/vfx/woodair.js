// The air of the Gloamwood: low mist in depth layers between the trunks, and moonlight falling through holes in the canopy.
// One instanced draw, premultiplied: mist covers (alpha), shafts only add. Everything fades before it can touch the lens or cut into the ground.
import * as THREE from 'three';
import { fxMaterial, fxMesh } from './common.js';
import { rng, noise2 } from '../core/noise.js';
export const WOODAIR = { mist: 1, shaft: 1 };
export function createWoodAir(G) {
  const L = G.layout, H = G.terrain?.height, tB = G.terrain?.U?.tB; if (!H || !tB) return {};
  const R = rng(911), A = [], B = [], low = G.quality.name === 'low';
  const at = (s, o) => { // point s metres along the path, o metres to the side
    for (let i = 0; i < L.PATH.length - 1; i++) { const [ax, az] = L.PATH[i], [bx, bz] = L.PATH[i + 1], d = Math.hypot(bx - ax, bz - az); if (s <= d) { const ux = (bx - ax) / d, uz = (bz - az) / d; return [ax + ux * s - uz * o, az + uz * s + ux * o]; } s -= d; } return null; };
  // mist: x,z,width,height | kind 0, seed
  for (let s = 6, k = 0; s < 176; s += low ? 11 : 7, k++) { const side = k % 2 ? 1 : -1, off = side * (5 + 11 * R()), p = at(s, off); if (!p || p[1] < -150) continue; const y = H(p[0], p[1]); A.push(p[0], Math.min(y, 1.5) - 0.5, p[1], 17 + 12 * R()); B.push(0, R(), 2.0 + 2.2 * R(), 0.75 + 0.25 * R()); }
  // shafts: foot position, half width | kind 1, seed, length, brightness
  for (let s = 9, k = 0; s < 150; s += 8.5, k++) { const off = (k % 3 ? 1 : 0.25) * (k % 2 ? 1 : -1) * (2.5 + 7 * R()), p = at(s + 3 * R(), off); if (!p || p[1] < -146) continue; if (L.LANTERNS.some(l => Math.hypot(l[0] - p[0], l[1] - p[1]) < 4.5)) continue; const n = 1 + (R() * 2.4 | 0); for (let j = 0; j < n; j++) { const x = p[0] + (R() - 0.5) * 4, z = p[1] + (R() - 0.5) * 3; A.push(x, H(x, z) - 0.2, z, 0.55 + 1.1 * R() * (j ? 0.6 : 1)); B.push(1, R(), 17 + 6 * R(), 0.45 + 0.55 * R()); } }
  // a last blade of light at the mouth of the pass
  A.push(0.4, H(0.4, -165) - 0.2, -165, 1.7); B.push(1, 0.4, 24, 1.1);
  for (const [x, z] of L.LANTERNS) G.lightvol?.addSource({ x, y: H(x, z) + 1.9, z, r: 1.0, g: 0.40, b: 0.085, rad: 18, soft: 4.6, down: 0.4 }); // the wide soft edge of each lantern pool
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
  const uG = { value: new THREE.Vector2(1, 1) };
  const mesh = fxMesh(g, fxMaterial({
    uniforms: { ...G.mat.commonUniforms(), tB, uG },
    vert: /* glsl */`attribute vec4 aA,aB; varying vec2 vQ; varying vec3 vK; varying highp vec3 vP; uniform highp float uTime; uniform vec3 uMoonDir;
void main(){ vQ=position.xy; vec3 p; float a; vec3 c=aA.xyz;
 if(aB.x<.5){ c.x+=sin(uTime*.05+aB.y*17.)*3.; vec2 e=cameraPosition.xz-c.xz; float ds=length(e); vec2 d=e/max(ds,.1); p=c+vec3(d.y,0.,-d.x)*position.x*aA.w*.5+vec3(0.,position.y*aB.z,0.); a=smoothstep(5.,15.,ds)*smoothstep(72.,48.,ds); }
 else { p=c+uMoonDir*position.y*aB.z; vec3 v=cameraPosition-p; vec3 s=normalize(cross(uMoonDir,v)); float ds=length(cameraPosition.xz-c.xz-uMoonDir.xz*clamp(cameraPosition.y-c.y,0.,8.)); p+=s*position.x*aA.w*(1.-.35*position.y); a=smoothstep(1.4,7.,ds)*smoothstep(80.,55.,ds); }
 vP=p; vK=vec3(aB.x,aB.y,a*aB.w); gl_Position=a<.004?vec4(0.,0.,-2.,1.):projectionMatrix*viewMatrix*vec4(p,1.); }`,
    frag: /* glsl */`varying vec2 vQ; varying vec3 vK; varying highp vec3 vP; uniform mediump sampler2DArray tB; uniform vec2 uG; ${G.mat.GLSL_COMMON}
void main(){ highp float t=uTime; vec3 c; float al=0.;
 if(vK.x<.5){ vec2 q=vec2(vQ.x*.5+vK.y*7.,vQ.y*.22); float a=texture(tB,vec3(q*vec2(.55,1.)+vec2(t*.008,-t*.004),4.)).a,b=texture(tB,vec3(q*vec2(1.6,2.2)-vec2(t*.011,t*.007),4.)).a;
  float e=smoothstep(1.,.25,abs(vQ.x))*smoothstep(0.,.18,vQ.y)*smoothstep(1.,.12,vQ.y+(.5-a)*.7); al=e*smoothstep(.34,.76,a*.62+b*.42)*vK.z*.62*uG.x; if(al<.004) discard;
  vec3 dir=normalize(vP-cameraPosition); float m=max(dot(dir,uMoonPos),0.); c=vwVol(vP+vec3(0.,.5,0.)).rgb*.34+mix(uFogCol*1.6,uFogCol2*.62,.25+.75*m*m)*(.55+.9*vQ.y)*(.6+.8*vwGobo(vP)*.6); c=vwFogApply(c,vP,cameraPosition)*al; }
 else { float x=abs(vQ.x), y=vQ.y; float st=texture(tB,vec3(vQ.x*.11+vK.y*3.,vK.y*5.+t*.004,4.)).a, s2=texture(tB,vec3(vQ.x*.31-vK.y*2.,vK.y*9.-t*.007,4.)).a, du=texture(tB,vec3(vP.xz*.05+vec2(t*.006,vP.y*.07-t*.01),4.)).a;
  float f=pow(max(1.-x*x,0.),1.6)*(.30+1.15*smoothstep(.32,.72,st*.6+s2*.45))*smoothstep(0.,.10,y)*smoothstep(1.,.45,y)*(.5+.9*du); float ex=exp(-min(vwFogOD(vP,cameraPosition)*.55,9.));
  c=uMoonCol*vec3(.060,.082,.105)*f*vK.z*ex*uG.y; }
 gl_FragColor=vec4(c,al); }`,
  }), 4); mesh.name = 'woodair'; mesh.userData.reflect = false; G.scene.add(mesh);
  return { mesh, update() { const c = G.camera.position; mesh.visible = c.z > -176 && c.y < 30; uG.value.set(WOODAIR.mist, WOODAIR.shaft); } };
}
