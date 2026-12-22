// One lighting model for the whole world. lit(mat, opts) patches a MeshStandardMaterial/MeshPhysicalMaterial.
// opts: { touch:0..n emissive boost near the player and on pulses, base:1 emissive base level, breathe:0..1 slow emissive breathing,
//         wind:amplitude in m at unit height (uses local y), trans:0..1 fake translucency (light through thin tissue), wet:0..1 extra gloss from glow lights,
//         vert:'glsl run after transformed is final local pos', frag:'glsl run before fog; may edit outgoingLight', head:'extra glsl decl for frag', vhead, uniforms:{},
//         rim:0..1 moon rim, vol:1 light volume strength, fog:1 }
import * as THREE from 'three';
import { U } from '../core/uniforms.js';
export const GLSL_COMMON = /* glsl */`
uniform float uTime,uGlow,uRift,uPlayerGlow,uVolOn,uWake; uniform vec3 uPlayer,uMoonDir,uMoonCol,uSkyAmb,uGndAmb,uFogCol,uFogCol2,uRiftCol,uVolMin,uVolSize,uPulseAmp; uniform vec4 uFog; uniform vec4 uPulse[3];
uniform mediump sampler3D uVol; uniform mediump sampler3D uVolDir;
float vwRing(vec3 p){ float s=0.; for(int i=0;i<3;i++){ float d=distance(p,uPulse[i].xyz)-uPulse[i].w; s+=uPulseAmp[i]*(exp(-d*d*1.6)+0.35*smoothstep(0.,-9.,d)*exp(min(d,0.)*.12)*step(d,0.)); } return s; }
float vwNear(vec3 p){ vec3 q=p-uPlayer; return uPlayerGlow*exp(-dot(q,q)*.09); }
vec3 vwVolUV(vec3 p){ return (p-uVolMin)/uVolSize; }
vec4 vwVol(vec3 p){ vec3 c=vwVolUV(p); vec3 e=smoothstep(vec3(0.),vec3(.02),c)*smoothstep(vec3(1.),vec3(.98),c); return texture(uVol,c)*e.x*e.y*e.z*uVolOn*(.35+.65*uGlow); }
vec3 vwAmbient(vec3 p,vec3 n){ vec3 a=mix(uGndAmb,uSkyAmb,n.y*.5+.5); vec4 v=vwVol(p+n*.6); vec3 d=texture(uVolDir,vwVolUV(p)).xyz; a+=v.rgb*max(.0,.55+.85*dot(n,d)); a+=uRiftCol*uRift*(.03+.12*max(0.,dot(n,normalize(vec3(0.,.45,-1.))))); return a; }
vec3 vwFogApply(vec3 col,vec3 p,vec3 cam){ vec3 r=p-cam; float d=length(r); vec3 dir=r/max(d,1e-3); float b=uFog.y; float dy=r.y*b; float k=abs(dy)>1e-3?(1.-exp(-dy))/dy:1.; float od=uFog.x*exp(-b*(cam.y-uFog.z))*k*d; float f=1.-exp(-min(od,8.));
 vec3 fc=mix(uFogCol,uFogCol2,pow(max(dot(dir,uMoonDir),0.),5.)); fc+=uRiftCol*uRift*.12*pow(max(dot(dir,normalize(vec3(0.,.28,-1.))),0.),3.);
 float reach=min(d,46.); vec3 g=vwVol(cam+dir*reach*.3).rgb+vwVol(cam+dir*reach*.65).rgb+vwVol(cam+dir*reach).rgb; vec3 glow=g*.33*(1.-exp(-reach*.022));
 return col*(1.-f)+fc*f+glow*.22; }
`;
export const commonUniforms = () => { const o = {}; for (const k of ['uTime', 'uGlow', 'uRift', 'uPlayerGlow', 'uVolOn', 'uWake', 'uPlayer', 'uMoonDir', 'uMoonCol', 'uSkyAmb', 'uGndAmb', 'uFogCol', 'uFogCol2', 'uRiftCol', 'uVolMin', 'uVolSize', 'uPulseAmp', 'uFog', 'uPulse', 'uVol', 'uVolDir', 'uWind']) o[k] = U[k]; return o; };
const f1 = x => Number(x).toFixed(4);
export function lit(m, o = {}) {
  const { touch = 0, base = 1, breathe = 0, wind = 0, trans = 0, wet = 0.4, rim = 0, vol = 1, fog = 1 } = o;
  m.fog = false; m.userData.vw = o;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, commonUniforms(), o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform vec3 uWind; ${wind || (o.vhead || '').includes('VWALL') ? '' : ''}\n#define VW_V 1\nuniform float uTime; uniform vec3 uPlayer;\n${(o.vhead || '')}`)
      .replace('#include <project_vertex>', `
      ${o.vert || ''}
      ${wind ? `{ vec4 wp0=vec4(0.,0.,0.,1.);
        #ifdef USE_INSTANCING
        wp0=instanceMatrix*wp0;
        #endif
        wp0=modelMatrix*wp0; float hh=max(transformed.y,0.); float ph=wp0.x*.35+wp0.z*.27; float sw=(sin(uTime*1.1+ph)+.5*sin(uTime*2.7+ph*2.3+hh))*hh*hh*${f1(wind)}*uWind.z; transformed.xz+=uWind.xy*sw;
        vec2 aw=wp0.xz-uPlayer.xz; float dd=dot(aw,aw); transformed.xz+=normalize(aw+1e-4)*exp(-dd*1.4)*min(hh,1.)*${f1(Math.min(0.5, wind * 6))}; }` : ''}
      vec4 vwP=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      vwP=instanceMatrix*vwP;
      #endif
      vWPos=(modelMatrix*vwP).xyz;
      #include <project_vertex>`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos;\n${GLSL_COMMON}\n${o.head || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float vwR=vwRing(vWPos); ${touch || base !== 1 || breathe ? `totalEmissiveRadiance*=uGlow*(${f1(base)}*(1.+${f1(breathe)}*sin(uTime*.9+vWPos.x*.21+vWPos.z*.17))+${f1(touch)}*(vwNear(vWPos)*1.6+vwR*2.2));` : ''}`)
      .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
      vec3 vwN=inverseTransformDirection(normal,viewMatrix);
      #if defined( RE_IndirectDiffuse )
      irradiance+=${f1(vol)}*3.14159*vwAmbient(vWPos,vwN);
      #endif`)
      .replace('#include <opaque_fragment>', `
      { vec3 vv=normalize(cameraPosition-vWPos); ${wet ? `vec4 vl=vwVol(vWPos+vwN*.8); vec3 vd=texture(uVolDir,vwVolUV(vWPos)).xyz; float gl=1.-roughnessFactor; vec3 rr=reflect(-vv,vwN); float ss=pow(max(dot(rr,normalize(vd+1e-4)),0.),mix(3.,40.,gl*gl)); float fr=.04+.96*pow(1.-max(dot(vv,vwN),0.),5.); outgoingLight+=vl.rgb*ss*gl*${f1(wet)}*(1.5+6.*fr)*length(vd);` : ''}
      ${rim ? `outgoingLight+=uMoonCol*${f1(rim)}*pow(1.-max(dot(vv,vwN),0.),3.)*max(0.,.3+.7*dot(vwN,uMoonDir));` : ''}
      ${trans ? `outgoingLight+=diffuseColor.rgb*${f1(trans)}*(uMoonCol*pow(max(dot(-vv,uMoonDir),0.),2.)*.5+vwVol(vWPos).rgb*.6);` : ''}
      outgoingLight+=vec3(.25,.8,.75)*vwR*.05; }
      ${o.frag || ''}
      ${fog ? 'outgoingLight=vwFogApply(outgoingLight,vWPos,cameraPosition);' : ''}
      #include <opaque_fragment>`);
  };
  const id = JSON.stringify([touch, base, breathe, wind, trans, wet, rim, vol, fog, o.vert, o.frag, o.head, o.vhead]);
  const pk = m.customProgramCacheKey?.bind(m); m.customProgramCacheKey = () => id; return m;
}
export async function init(G) { G.U = U; G.mat = { lit, GLSL_COMMON, commonUniforms }; return {}; }
