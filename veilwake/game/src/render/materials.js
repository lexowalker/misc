// One lighting model for the whole world. lit(mat, opts) patches a MeshStandardMaterial/MeshPhysicalMaterial.
// Works with InstancedMesh, BatchedMesh, SkinnedMesh, vertexColors and instanceColor (all native three paths are left intact).
// opts: { touch:0..n emissive boost near the player and on pulses, base:1 emissive base level, breathe:0..1 slow emissive breathing,
//         wind:amplitude in m at unit height (uses local y), trans:0..1 fake translucency (light through thin tissue), wet:0..1 gloss from the light volume,
//         wetTop:0..1 rain film on up-facing surfaces, moss:0..1 + mossCol:[r,g,b] linear, growth on up-facing surfaces,
//         rim:0..1 moon rim, vol:1 light volume strength, fog:1, fill:0.35 response to the hero fill light (use 1 on the hero),
//         hero:1 marks the hero: lamps and the first sun keep his skin from turning orange,
//         phase:true  read a per-instance float attribute 'aPhase' (0..1) instead of hashing the instance origin,
//         fade:[in0,in1,out0,out1] metres from the camera: the instance scales up from in0 to in1 and back to nothing from out0 to out1 (LOD handover without dither),
//         vert:'glsl, transformed is the final local pos', vhead:'glsl decl for the vertex shader',
//         surf:'glsl before lighting; may edit diffuseColor, roughnessFactor, metalnessFactor, normal (view space), totalEmissiveRadiance',
//         frag:'glsl before fog; may edit outgoingLight', head:'glsl decl for the fragment shader', uniforms:{} }
// Chapters two and three add (docs/API2.md, section env): mask, nacre + nacreK, coral + coralK + coralCol, caustics, life + lifeK, grow. Materials made while a stage is built get caustics (shore, flight) or life (ash) by themselves.
// Available inside surf/frag: vWPos (world), vVwPh (0..1 random per instance), vwN (world normal), vwR (pulse ring), vwV (light volume rgb here), vwD (its direction).
// surf may also set vwMK (default 1): how much moonlight finds this spot.
// Texture units: a lit material already uses 5 (volume x2, shadow, environment, three's dfg LUT). iOS allows 16, so at most 11 of your own.
import * as THREE from 'three';
import { U } from '../core/uniforms.js';
export let GLSL_COMMON = /* glsl */`
uniform highp float uTime; uniform float uGlow,uRift,uPlayerGlow,uVolOn,uWake; uniform highp vec3 uPlayer,uVolMin,uVolSize,uFillPos; uniform vec3 uMoonDir,uMoonPos,uMoonCol,uSkyAmb,uGndAmb,uFogCol,uFogCol2,uRiftCol,uPulseAmp,uFillCol; uniform highp vec4 uFog,uMist,uShadow,uGobo; uniform highp vec4 uPulse[3];
uniform mediump sampler3D uVol; uniform mediump sampler3D uVolDir;
uniform highp vec4 uLampP[4]; uniform vec3 uLampC[4]; uniform float uLampN; uniform vec4 uDay; uniform vec3 uDayZ,uDayH,uDayG; uniform highp vec4 uFogWall;
// the few lamps of G.sky.lamp: soft, no shadow, reach ends at zero
vec3 vwLamps(highp vec3 p,vec3 n){ vec3 s=vec3(0.); for(int i=0;i<4;i++){ if(float(i)>=uLampN) break; highp vec3 l=uLampP[i].xyz-p; highp float d2=dot(l,l),q=d2*uLampP[i].w; if(q>1.) continue; s+=uLampC[i]*((1.-q)*(1.-q)/(1.+q*14.))*(max(dot(n,l)*inversesqrt(d2+1e-3),0.)*.8+.2); } return s; }
// the morning sky of home without its clouds, any direction. Multiply by uDay.x
vec3 vwDay(vec3 d){ float y=max(d.y,0.),m=max(dot(d,uMoonPos),0.),h=exp(-y*(3.2+3.*uDay.z)); vec2 a=normalize(d.xz+1e-4),b=normalize(uMoonPos.xz+1e-4); float side=max(dot(a,b),0.); side*=side;
 vec3 c=mix(uDayZ,uDayH,h*(.55+.45*side)); c+=uDayG*(pow(m,6.)*.13*(h*.8+.2)+pow(m,28.)*.36+pow(m,220.)*1.3)*uDay.y+uDayG*exp(-y*15.)*side*side*.55*uDay.w; return c; }
// cheap organic noise, about -1..1. No texture unit, no hash precision trouble on Metal
float vwWarp(highp vec3 p){ return sin(p.x+1.7*sin(p.z*.83+p.y*.6))*sin(p.z*1.1+1.4*sin(p.x*.71-p.y*.5)+p.y*.37); }
float vwRing(highp vec3 p){ float s=0.; for(int i=0;i<3;i++){ if(uPulseAmp[i]>.002){ highp float d=distance(p,uPulse[i].xyz)-uPulse[i].w; s+=uPulseAmp[i]*(exp(-min(d*d*1.6,40.))+.35*smoothstep(0.,-9.,d)*exp(min(d,0.)*.12)); } } return s; }
float vwNear(highp vec3 p){ highp vec3 q=p-uPlayer; return uPlayerGlow*exp(-min(dot(q,q)*.09,40.)); }
highp vec3 vwVolUV(highp vec3 p){ return (p-uVolMin)/uVolSize; }
// alpha of the volume = share of the light here that belongs to the sleeping fen: it is dim before the stones sing and swells with every one
vec4 vwVol(highp vec3 p){ highp vec3 c=vwVolUV(p); vec3 e=smoothstep(vec3(0.),vec3(.02),c)*smoothstep(vec3(1.),vec3(.98),c); vec4 t=texture(uVol,c); return vec4(t.rgb*(e.x*e.y*e.z*uVolOn*(.35+.65*uGlow)*mix(1.,.66+1.15*uWake,t.a)),t.a); }
vec3 vwVolD(highp vec3 p){ return texture(uVolDir,vwVolUV(p)).xyz; }
// v = vwVol, d = vwVolD at the surface. |d| says how directional the light is: 0 = from everywhere, 1 = one lamp
vec3 vwAmbientV(vec3 n,vec3 v,vec3 d){ vec3 a=mix(uGndAmb,uSkyAmb,n.y*.5+.5); a+=v/(1.+.22*max(v.r,max(v.g,v.b)))*max(.07,.38+1.05*dot(n,d)); a+=uRiftCol*uRift*(.012+.13*max(0.,dot(n,vec3(0.,.41,-.912)))); return a; }
vec3 vwAmbient(highp vec3 p,vec3 n){ return vwAmbientV(n,vwVol(p+n*.6).rgb,vwVolD(p)); }
// optical depth through an exponential height layer, closed form along the ray
highp float vwLayer(highp vec3 cam,highp float ry,highp float d,highp float dens,highp float b,highp float base){ highp float y=clamp(ry*b,-24.,60.); highp float k=abs(y)>1e-3?(1.-exp(-y))/y:1.-.5*y; return dens*exp(clamp(-b*(cam.y-base),-24.,1.2))*k*d; }
highp float vwFogOD(highp vec3 p,highp vec3 cam){ highp vec3 r=p-cam; highp float d=length(r); highp vec3 q=cam+r*(min(d,34.)*.7/max(d,1e-3)); highp float t=uTime*.11;
 float n1=vwWarp(q*vec3(.105,.21,.105)+vec3(t,-t*.4,t*.7)), n2=vwWarp(p*vec3(.041,.09,.041)+vec3(-t*.6,t*.2,t)); float n=n1*.6+n2*.4;
 highp float od=vwLayer(cam,r.y,d,uFog.x,uFog.y,uFog.z)*(1.+uFog.w*.55*n);
 if(uFogWall.z>0.) od+=uFogWall.z*smoothstep(uFogWall.x,uFogWall.y,p.z+n2*7.)*smoothstep(uFogWall.x-6.,uFogWall.x+24.,cam.z)*smoothstep(uFogWall.w,uFogWall.w*.35,p.y+n1*9.);
 if(uMist.x>0.) od+=vwLayer(cam,r.y,d,uMist.x,uMist.y,uMist.z)*max(0.,1.+uMist.w*(n2*.9+n1*.5));
 return od; }
vec3 vwFogColor(vec3 dir){ float m=max(dot(dir,uMoonPos),0.),m2=m*m; vec3 c=mix(uFogCol,uFogCol2,clamp(.62*m2*m2+.55*pow(m,26.),0.,1.)); c+=uRiftCol*vec3(.62,.42,.95)*uRift*.055*pow(max(dot(dir,vec3(0.,.27,-.963)),0.),6.); return c; }
// light scattered toward the eye by glowing plants between here and there
vec3 vwFogGlow(vec3 dir,highp float d,highp vec3 cam){ if(uVolOn<.01) return vec3(0.); highp float s=min(d,46.); vec3 g=vwVol(cam+dir*s*.35).rgb+vwVol(cam+dir*s*.82).rgb; return g*(.045*(1.-exp(-s*.024))); }
vec3 vwFogApply(vec3 col,highp vec3 p,highp vec3 cam){ highp vec3 r=p-cam; highp float d=length(r); vec3 dir=r/max(d,1e-3); float f=1.-exp(-min(vwFogOD(p,cam),9.)); return col*(1.-f)+vwFogColor(dir)*f+vwFogGlow(dir,d,cam); }
// moonlight cookie: leaves in the wood, cloud gaps elsewhere
float vwGobo(highp vec3 p){ if(uGobo.x<.01) return 1.; highp vec2 q=(p.xz-uMoonDir.xz/max(uMoonDir.y,.2)*p.y)*uGobo.y; highp float t=uTime*uGobo.z; float n=vwWarp(vec3(q.x+t,t*.8,q.y))*.62+vwWarp(vec3(q.y*2.3-t,q.x*.4,q.x*2.1+t*1.6))*.38; return mix(1.,smoothstep(-.26,.55,n)*1.5,uGobo.x); }
`;
const NAMES = ['uTime', 'uGlow', 'uRift', 'uPlayerGlow', 'uVolOn', 'uWake', 'uPlayer', 'uMoonDir', 'uMoonPos', 'uMoonCol', 'uSkyAmb', 'uGndAmb', 'uFogCol', 'uFogCol2', 'uRiftCol', 'uVolMin', 'uVolSize', 'uPulseAmp', 'uFog', 'uMist', 'uShadow', 'uGobo', 'uFillPos', 'uFillCol', 'uPulse', 'uVol', 'uVolDir', 'uWind', 'uLampP', 'uLampC', 'uLampN', 'uDay', 'uDayZ', 'uDayH', 'uDayG', 'uFogWall'];
// ---------- chapters two and three ----------
export const farUniforms = { uSea: { value: null }, uCaust: { value: new THREE.Vector4(0, 0.19, 0.055, 0.42) }, uAshA: { value: new THREE.Color(0.30, 0.295, 0.29) }, uAshB: { value: new THREE.Color(0.052, 0.050, 0.049) } }; // the light net (tools/tex/far.py) | amount, scale 1/m, drift, share that also reaches the shade | ash light and dark
const nets = () => { const u = farUniforms.uSea; if (!u.value) { const t = u.value = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; } return u; };
export const GLSL_FAR = /* glsl */`
uniform mediump sampler2D uSea; uniform highp vec4 uCaust;
// real refracted light: two nets slide over each other and only where both are bright a line stays. 0..4, mean about 1
float vwNetAt(highp vec2 q,highp float t){ float a=texture(uSea,q+t*vec2(.31,.23)).r,b=texture(uSea,q.yx*1.27+vec2(.37,.11)+t*vec2(-.27,.21)).g; float m=min(a,b); return min(m*m*7.2+.18,4.5); }
float vwCaustic(highp vec3 p){ return vwNetAt((p.xz-uMoonDir.xz/max(uMoonDir.y,.3)*p.y)*uCaust.y,uTime*uCaust.z); }
// mother of pearl: thin layers, so the colour walks with the angle. A tint around 1
vec3 vwNacre(vec3 n,vec3 v,float seed){ float c=abs(dot(n,v)); float w=c*1.55+seed*.9+.22*n.y+.10*n.x; return .80+vec3(.30,.24,.30)*cos(6.2832*(w+vec3(.02,.36,.63))); }
`;
const VEIN_ATTR = 'attribute vec4 _mask,_aux; varying vec4 vMask,vAux;';
export const commonUniforms = () => { const o = {}; for (const k of NAMES) o[k] = U[k]; return o; };
// three's own light loop with two changes: the moon passes through the cookie, and its shadow fades out before the edge of the shadow map
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin
  .replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= vwGb;')
  .replace('directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap', 'directLight.color *= ( directLight.visible && receiveShadow && vwSF < 0.99 ) ? vwSF + ( 1.0 - vwSF ) * getShadow( directionalShadowMap');
export function lit(m, o = {}) {
  const st = lit.stage, hero = (o.fill ?? 0) >= 1, sea = o.caustics ?? (st === 'shore' || st === 'flight' || hero ? 1 : 0), life = o.life ?? (st === 'ash' && !hero && !o.skipLife ? 1 : 0), alive = life > 0 && lit.life?.(); const { nacre = 0, nacreK = '1.', coral = 0, coralK = '1.', coralCol = null, lifeK = null, grow = null, mask = false } = o;
  const { touch = 0, base = 1, breathe = 0, wind = 0, trans = 0, wet = 0.4, wetTop = 0, moss = 0, mossCol = [0.018, 0.034, 0.012], rim = 0, vol = 1, fog = 1, fill = 0.35, phase = false, fade = null } = o;
  m.fog = false; m.userData.vw = o;
  // numbers live in uniforms, only on/off switches are compiled in, so materials with different settings share one program
  const V4 = THREE.Vector4, own = { vwO1: { value: new V4(touch, base, breathe, trans) }, vwO2: { value: new V4(wet * 2.4, wetTop, moss, rim) }, vwO3: { value: new V4(vol, fill, wind, Math.min(0.5, wind * 6)) }, vwO4: { value: new THREE.Vector3(...mossCol) }, vwHero: { value: o.hero ? 1 : 0 }, vwO5: { value: new V4(...(fade || [0, 1, 1e5, 2e5])) } };
  const isFar = !!(sea || life || nacre || coral || grow || mask); if (isFar) { own.vwF1 = { value: new V4(sea, life, nacre, coral) }; own.vwF2 = { value: new V4(...(coralCol || [0, 0, 0]), coralCol ? 1 : 0) }; own.vwF3 = { value: new THREE.Vector2(...(grow || [0, 1])) }; }
  const hasW = wet > 0, hasT = wetTop > 0 || moss > 0, hasS = !!(rim || trans), hasG = !!(touch || breathe);
  const prev = m.onBeforeCompile, prevKey = prev && prev !== THREE.Material.prototype.onBeforeCompile ? prev.toString() : '';
  const mine = m.onBeforeCompile = (s, r) => {
    prev?.call(m, s, r); Object.assign(s.uniforms, commonUniforms(), own, o.uniforms || {}); if (isFar) { nets(); Object.assign(s.uniforms, farUniforms, alive ? alive.uniforms : null); }
    const V = s.vertexShader, F = s.fragmentShader;
    const has = (src, n) => new RegExp(`uniform[^;]*\\b${n}\\b`).test(src);   // another patch may have declared these already
    const vh = (prev ? V : '') + (o.vhead || '');
    s.vertexShader = V.replace('#include <common>', `#include <common>
      varying highp vec3 vWPos; varying float vVwPh; ${phase ? 'attribute float aPhase;' : ''}
      ${has(vh, 'uWind') ? '' : 'uniform vec3 uWind;'} ${has(vh, 'uTime') ? '' : 'uniform highp float uTime;'} ${has(vh, 'uPlayer') ? '' : 'uniform highp vec3 uPlayer;'}
      uniform vec4 vwO3; ${fade ? 'uniform vec4 vwO5;' : ''} ${mask ? VEIN_ATTR : ''} ${grow ? `uniform vec2 vwF3; ${alive ? alive.GLSL : ''}` : ''}
      ${o.vhead || ''}`)
      .replace('#include <project_vertex>', `
      mat4 vwM=modelMatrix;
      #ifdef USE_BATCHING
      vwM=vwM*batchingMatrix;
      #endif
      #ifdef USE_INSTANCING
      vwM=vwM*instanceMatrix;
      #endif
      vVwPh=${phase ? 'aPhase' : 'fract(dot(floor(vwM[3].xz*8.),vec2(.1373,.7351)))'};
      ${mask ? 'vMask=_mask; vAux=_aux;' : ''}
      ${o.vert || ''}
      ${wind ? `{ float hh=max(transformed.y,0.); float ph=vwM[3].x*.35+vwM[3].z*.27+vVwPh*1.5; float gust=.65+.35*sin(uTime*.37+vwM[3].x*.05+vwM[3].z*.04);
        float sw=(sin(uTime*1.1+ph)+.5*sin(uTime*2.7+ph*2.3+hh)+.35)*gust*hh*hh*vwO3.z*uWind.z; vec3 dw=vec3(uWind.x,0.,uWind.y)*sw;
        vec2 aw=(vwM*vec4(transformed,1.)).xz-uPlayer.xz; float dd=dot(aw,aw), dy=vwM[3].y-uPlayer.y; dw.xz+=aw/sqrt(dd+1e-3)*exp(-min(dd*1.4+dy*dy,30.))*min(hh,1.)*vwO3.w;
        transformed+=(dw*mat3(vwM))/max(length(vwM[0].xyz),1e-4); transformed.y-=.35*dot(dw,dw)/max(hh,.2); }` : ''}
      ${fade ? `{ float dc=distance(vwM[3].xyz,cameraPosition); transformed*=smoothstep(vwO5.x-.001,vwO5.y,dc)*(1.-smoothstep(vwO5.z,vwO5.w+.001,dc)); }` : ''}
      ${grow && alive ? 'transformed*=smoothstep(vwF3.x,vwF3.y+1e-3,lfRaw(vwM[3].xz)+(vVwPh-.5)*.12);' : ''}
      vWPos=(vwM*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    s.fragmentShader = F.replace('#include <common>', `#include <common>\nvarying highp vec3 vWPos; varying float vVwPh; uniform vec4 vwO1,vwO2,vwO3; uniform vec3 vwO4; uniform float vwHero; float vwMK=1.;\n${GLSL_COMMON}\n${isFar ? `${GLSL_FAR} uniform vec4 vwF1,vwF2; float vwC=1.; vec3 vwLf=vec3(1.,0.,0.); ${mask ? 'varying vec4 vMask,vAux;' : ''} ${alive ? alive.GLSL + ' uniform vec3 uAshA,uAshB;' : ''}` : ''}\n${o.head || ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float vwR=vwRing(vWPos); vec3 vwN=inverseTransformDirection(normal,viewMatrix);
      ${hasT ? 'float vwTn=vwWarp(vWPos*vec3(1.9,1.3,1.9))*.6+vwWarp(vWPos.zxy*vec3(5.3,4.1,5.3))*.4;' : ''}
      ${hasT ? `{ float up=smoothstep(.25,.8,vwN.y+.32*vwTn)*vwO2.z; diffuseColor.rgb=mix(diffuseColor.rgb,vwO4*(1.+.7*vwTn),up); roughnessFactor=mix(roughnessFactor,.92,up); }` : ''}
      ${hasT ? `{ float wt=smoothstep(.5,.95,vwN.y+.3*vwTn)*vwO2.y; diffuseColor.rgb*=1.-.45*wt; roughnessFactor=mix(roughnessFactor,.13,wt); }` : ''}
      totalEmissiveRadiance*=uGlow*(vwO1.y${hasG ? '*(1.+vwO1.z*sin(uTime*.9+vVwPh*6.283+vWPos.x*.21+vWPos.z*.17))+vwO1.x*(vwNear(vWPos)*1.6+vwR*2.2)' : ''});
      ${o.surf || ''}
      ${o.surf ? 'vwN=inverseTransformDirection(normal,viewMatrix);' : ''}
      ${coral ? `float vwTh=clamp(${coralK},0.,1.);` : ''}
      ${nacre ? `{ float k=clamp(${nacreK},0.,1.)*vwF1.z; vec3 v=normalize(cameraPosition-vWPos); float sd=vwWarp(vWPos*vec3(.9,1.3,.9))*.25+vwWarp(vWPos.yzx*3.7)*.06+vVwPh; vec3 t=vwNacre(vwN,v,sd); diffuseColor.rgb=mix(diffuseColor.rgb,min(mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),.35)*1.12+.05,vec3(.9))*t*t,k); roughnessFactor=mix(roughnessFactor,.20,k*.85); metalnessFactor=mix(metalnessFactor,.35,k); float ge=max(totalEmissiveRadiance.r,max(totalEmissiveRadiance.g,totalEmissiveRadiance.b)); totalEmissiveRadiance*=ge/(ge+.16); }` /* pearl shines by reflection: a faint even glow would only flatten it, a strong one stays */ : ''}
      ${alive ? `{ vwLf=lfAt(vWPos.xz); vwLf.z=max(vwGrief(vWPos).x,vwGrief(vWPos).y*.55); float own_=${lifeK ? `clamp(${lifeK},0.,1.)` : '0.'}; vwLf.x=max(vwLf.x,own_); float dead=(1.-vwLf.x)*vwF1.y; dead=max(dead,vwLf.z*.75*vwF1.y);
        float lum=dot(diffuseColor.rgb,vec3(.30,.59,.11)), gr=vwWarp(vWPos*vec3(2.3,1.7,2.3))*.5+vwWarp(vWPos.zxy*7.1)*.3; vec3 ash=mix(uAshB,uAshA,clamp(sqrt(lum)*.62+gr*.12+smoothstep(.25,.95,vwN.y+gr*.35)*.62-.10,0.,1.)); // dust lies on top, the undersides are charred
        diffuseColor.rgb=mix(diffuseColor.rgb,ash,dead); roughnessFactor=mix(roughnessFactor,.96,dead); metalnessFactor*=1.-dead; totalEmissiveRadiance*=1.-dead; normal=normalize(mix(normal,normalize(vNormal),dead*.25));
        totalEmissiveRadiance+=vwLf.y*vwLf.y*vwF1.y*(vec3(1.9,.86,.24)*.30+diffuseColor.rgb*.85); }` : ''}
      { vec3 nx=dFdx(normal),ny=dFdy(normal); roughnessFactor=sqrt(clamp(roughnessFactor*roughnessFactor+min((dot(nx,nx)+dot(ny,ny))*.22,.16),0.,1.)); } // normal detail finer than a pixel becomes roughness, so wet things gleam instead of glittering
      vec3 vwV=vwVol(vWPos+vwN*.7).rgb*vwO3.x, vwD=vwVolD(vWPos); float vwGb=vwGobo(vWPos)*vwMK ${sea ? '*(uCaust.x>.01?mix(1.,vwC=vwCaustic(vWPos),uCaust.x*vwF1.x):1.)' : ''}, vwSF=smoothstep(.72,1.,distance(vWPos,uShadow.xyz)/uShadow.w);`)
      .replace('#include <lights_fragment_begin>', `${LIGHTS}
      #if defined( RE_IndirectDiffuse )
      irradiance+=PI*vwAmbientV(vwN,vwV,vwD);
      if(uLampN>0.){ vec3 lp=vwLamps(vWPos,vwN); lp/=1.+.50*max(lp.r,max(lp.g,lp.b)); if(vwHero>.5) lp=mix(vec3(dot(lp,vec3(.3,.55,.15))),lp,.55)*.62; irradiance+=PI*lp; } // close to a lamp stone keeps its colour, and the hero his: skin next to an ember is lit, not painted
      ${sea ? 'irradiance+=PI*mix(uSkyAmb,uGndAmb*1.6,.5-.5*vwN.y)*(vwC-1.)*uCaust.x*uCaust.w*vwF1.x;' : ''}
      { highp vec3 fl=uFillPos-vWPos, fp=vWPos-uPlayer-vec3(0.,1.,0.); irradiance+=PI*vwO3.y*uFillCol*(max(dot(vwN,normalize(fl)),0.)*.8+.2)*exp(-min(dot(fp,fp)*.11,30.)); }
      #endif`)
      .replace('#include <opaque_fragment>', `
      if(vwHero*uDay.x>0.){ float ml=dot(uMoonCol,vec3(.3,.55,.15)); vec3 tw=mix(vec3(1.),vec3(ml)/max(uMoonCol,vec3(.02)),.45*vwHero*uDay.x); outgoingLight+=reflectedLight.directDiffuse*(tw-1.); } // the first sun is orange on stone; on his skin it is only warm
      { vec3 ds=reflectedLight.directSpecular; float dp=max(ds.r,max(ds.g,ds.b)); outgoingLight-=ds*(1.-1./(1.+.55*dp)); } // moon glints stay glints: a wet cap far away must not become a white ball once it blooms
      { vec3 vv=normalize(cameraPosition-vWPos); float nv=max(dot(vv,vwN),0.);
      #ifdef USE_AOMAP
      float vwAo=ambientOcclusion;
      #else
      float vwAo=1.;
      #endif
      ${hasW ? `{ float dl=length(vwD), gl=1.-roughnessFactor; gl*=gl; float e=mix(4.,90.,gl)*(.35+.65*dl); float ss=pow(max(dot(reflect(-vv,vwN),vwD/max(dl,.05)),0.),e)*(e+8.)*.05*min(dl*1.6,1.); vec3 f0=mix(vec3(.04),diffuseColor.rgb,metalnessFactor); outgoingLight+=vwV*(f0+(1.-f0)*pow(max(1.-nv,0.),5.)*gl)*ss*vwO2.x*vwAo; }` : ''}
      ${hasS ? `outgoingLight+=uMoonCol*vwO2.w*pow(max(1.-nv,0.),3.)*max(0.,.3+.7*dot(vwN,uMoonDir))*vwAo;` : ''}
      ${hasS ? `outgoingLight+=diffuseColor.rgb*vwO1.w*(uMoonCol*pow(max(dot(-vv,uMoonPos),0.),3.)*vwGb*.6+vwV*.6);` : ''}
      ${coral ? `{ vec3 cc=vwF2.w>.5?vwF2.rgb:diffuseColor.rgb*diffuseColor.rgb/max(max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)),.05)*1.5; float wrap=max(0.,.45-.55*dot(vwN,uMoonDir)), thru=pow(max(dot(-vv,uMoonPos),0.),2.); outgoingLight+=cc*vwF1.w*${alive ? '(1.-(1.-vwLf.x)*vwF1.y)*' : ''}(uMoonCol*(wrap*.10+thru*.55)*vwTh*vwGb+(uSkyAmb+uGndAmb)*(.18+.75*vwTh)+cc*vwTh*vwTh*.05*uGlow); }` : ''}
      outgoingLight+=(diffuseColor.rgb*1.4+.03)*vec3(.32,1.,.92)*vwR; }
      ${o.frag || ''}
      outgoingLight=clamp(outgoingLight,vec3(0.),vec3(40.));
      ${fog ? 'outgoingLight=vwFogApply(outgoingLight,vWPos,cameraPosition);' : ''}
      #include <opaque_fragment>`);
  };
  const id = JSON.stringify([hasG, wind > 0, hasW, hasT, hasS, !!fog, phase, !!fade, o.vert, o.surf, o.frag, o.head, o.vhead, ...(isFar ? [sea > 0, !!alive, alive && lifeK, nacre && nacreK, coral && coralK, !!(grow && alive), !!grow, mask] : [])]) + prevKey;
  m.customProgramCacheKey = () => m.onBeforeCompile === mine ? id : id + m.onBeforeCompile.toString();  // safe if someone wraps the patch later
  return m;
}
export async function init(G) {
  G.U = U;
  if (G.quality?.name === 'low') GLSL_COMMON = GLSL_COMMON.replace('vwVol(cam+dir*s*.35).rgb+vwVol(cam+dir*s*.82).rgb', 'vwVol(cam+dir*s*.6).rgb*2.'); // one volume tap instead of two
  lit.stage = ''; lit.life = () => G.life?.GLSL ? G.life : null; // stage: whose materials are being made (core/stages.js)
  G.mat = { lit, GLSL_COMMON, commonUniforms, GLSL_FAR, get farUniforms() { nets(); return farUniforms; }, set stage(v) { lit.stage = v || ''; }, get stage() { return lit.stage; } }; return {}; }
