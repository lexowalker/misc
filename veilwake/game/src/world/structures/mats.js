// Structure materials: one triplanar "stone" uber shader (rock, carved script, moss, wood, crystals) and GLSL noise shared by the custom effects.
import * as THREE from 'three';
import { noise2, rng } from '../../core/noise.js';
import { pic } from '../../core/assets.js';
export const NOISE = /* glsl */`
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fb(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+3.1; a*=.5; } return s; }
`;
// Flowing carved script. One glyph per unit cell, baseline runs along +x. Returns 0..1 stroke mask (wide = soft halo).
export const SCRIPT = /* glsl */`
float sgH(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float sgSeg(vec2 p,vec2 a,vec2 b){ vec2 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.)); }
float glyphD(vec2 uv){ vec2 c=floor(uv),p=fract(uv)-.5; float a=sgH(c+.3),b=sgH(c+7.7),e=sgH(c+13.1),g=sgH(c+29.9);
  float d=sgSeg(p,vec2(mix(-.22,.1,a),-.3),vec2(mix(-.1,.24,a),mix(.08,.4,b)));
  vec2 q=p-vec2(mix(-.14,.16,b),mix(-.16,.1,e)); float r=mix(.13,.24,g),t=atan(q.y,q.x)+a*19.; d=min(d,abs(length(q)-r)+.5*smoothstep(.55,.7,cos(t)));
  if(e>.35){ vec2 s=p-vec2(mix(.2,-.2,b),mix(.1,.24,a)); d=min(d,abs(length(s)-.1)+.5*smoothstep(-.1,.1,s.y*(b>.5?1.:-1.))); }
  if(g>.45) d=min(d,(abs(p.x-mix(-.25,.25,e))+abs(p.y-.38))*.8-.015);
  if(b>.25) d=min(d,abs(p.y+.32+.05*sin(p.x*6.+a*6.))+.4*smoothstep(.36,.5,abs(p.x)));
  return d; }
vec2 scriptM(vec2 uv){ float d=glyphD(uv),w=max(fwidth(uv.x),fwidth(uv.y)); float k=clamp(1.4-w*2.2,0.,1.); return vec2(smoothstep(.034+w*.8,.016,d)*k+.13*(1.-k),exp(-max(d,0.)*9.)); }
`;
// Tileable fallback textures (only when the ground module is missing). R,G = slope, B = height
function tile(seed, kind, S = 256) {
  const h = new Float32Array(S * S), T = 8, w = (x, y, f) => { // blend 4 shifted copies for tiling
    const n = (a, b) => noise2(a * f + seed, b * f - seed), u = x / T, v = y / T; return (n(x, y) * (1 - u) + n(x - T, y) * u) * (1 - v) + (n(x, y - T) * (1 - u) + n(x - T, y - T) * u) * v; };
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = i / S * T, y = j / S * T; let s = 0;
    if (kind === 'rock') { s = 0.5 - Math.abs(w(x, y, 0.7)) * 1.6 + (0.5 - Math.abs(w(x, y, 1.6))) * 0.5 + w(x, y, 3.3) * 0.4 + w(x, y, 7) * 0.22 + w(x, y, 14) * 0.13; const c = Math.abs(w(x + 1.7, y, 0.9)); s -= 0.7 * Math.exp(-c * 34); }
    else { s = w(x, y, 1.2) * 0.5 + (0.5 - Math.abs(w(x, y, 5))) * 0.6 + (0.5 - Math.abs(w(x, y, 11))) * 0.5 + w(x, y, 22) * 0.3; }
    h[j * S + i] = s; }
  let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const al = new Uint8Array(S * S * 4), nm = new Uint8Array(S * S * 4), k = kind === 'rock' ? 3.2 : 4.5;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const o = (j * S + i) * 4, H = (a, b) => h[((b + S) % S) * S + (a + S) % S], v = (h[j * S + i] - lo) / (hi - lo), c = Math.round(255 * Math.min(1, 0.12 + v * 0.8)); al[o] = al[o + 1] = al[o + 2] = c; al[o + 3] = 255; nm[o] = 128 - 127 * Math.max(-1, Math.min(1, (H(i + 1, j) - H(i - 1, j)) * k)); nm[o + 1] = 128 - 127 * Math.max(-1, Math.min(1, (H(i, j + 1) - H(i, j - 1)) * k)); nm[o + 2] = 200; nm[o + 3] = 255; }
  return [al, nm];
}
const meanOf = t => { try { const c = document.createElement('canvas'); c.width = c.height = 4; const x = c.getContext('2d'); x.drawImage(t.image, 0, 0, 4, 4); const d = x.getImageData(0, 0, 4, 4).data; let r = 0, g = 0, b = 0; for (let i = 0; i < 64; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; } const f = v => Math.max(0.02, (v / 16 / 255) ** 2.2); return new THREE.Vector3(f(r), f(g), f(b)); } catch { return new THREE.Vector3(0.2, 0.2, 0.2); } };
// Rock and moss live in the arrays the ground already owns (world/terrain.js: layer 0 moss, 2 rock), so every stone shares them instead of holding 21 MB of its own copies. sRockM, sMossM: mean colours
export async function textures(G) {
  const T = G.terrain?.tex, mean = async n => meanOf({ image: await pic(n + '_albedo.webp').p.catch(() => null) });
  if (T?.A && T?.B) { const [r, m] = await Promise.all([mean('rock'), mean('moss')]); return { sTA: { value: T.A }, sTB: { value: T.B }, sRockM: { value: r }, sMossM: { value: m } }; }
  const S = 256, r = tile(3.7, 'rock', S), m = tile(9.1, 'moss', S), [A, B] = [0, 1].map(k => { const d = new Uint8Array(S * S * 12); d.set(m[k], 0); d.set(r[k], S * S * 8); const t = new THREE.DataArrayTexture(d, S, S, 3); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }), h = () => ({ value: new THREE.Vector3(0.5, 0.5, 0.5) });
  return { sTA: { value: A }, sTB: { value: B }, sRockM: h(), sMossM: h() };
}
export const TILES = 'uniform mediump sampler2DArray sTA,sTB; vec3 sgAlb(highp vec2 u,float l){ return texture(sTA,vec3(u,l)).rgb; } vec2 sgNrm(highp vec2 u,float l){ return texture(sTB,vec3(u,l)).xy*2.-1.; }';
// extends the program key so materials with different injected code never share a program
const cache = (m, k) => { const f = m.customProgramCacheKey; m.customProgramCacheKey = () => k + '|' + f.call(m); return m; };
export { cache };
/* The uber material. Needs Soup attributes. opts:
   inst: InstancedMesh with instanceMatrix | spin: instanced attribute aAxis vec4 (axis, speed) and aBob vec2 | ring: aRing attr + uRing vec4 (angles of rings 1..4) + uTilt
   seq: script intensity follows uSeq (angle 0..1) and uSeqAll | haze: far landmark, ignores fog and uses its own haze | clip: discard below-floor mirror outside radius, vec4(x,z,r,y)
   lit: extra options for G.mat.lit, uniforms, scale: texture tiles per metre */
export function stone(G, tex, o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, side: o.side ?? THREE.FrontSide }), uni = { ...tex, ...(o.uniforms || {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uni);
    const V = o.inst ? 'mat3(modelViewMatrix)*mat3(instanceMatrix)' : 'mat3(modelViewMatrix)';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 aCol,aGlow,aSurf; attribute vec2 aSuv; attribute vec3 aTp; varying vec3 vCol,vGl,vTp,vTN; varying vec4 vSf; varying vec2 vSu; ${o.inst ? 'varying mat3 vO2V;' : ''}
      ${o.spin ? 'attribute vec4 aAxis; attribute vec2 aBob; attribute vec3 aTint; uniform highp float uCalmT;' : ''} ${o.ring ? 'attribute float aRing; uniform vec4 uRing; uniform vec4 uTilt;' : ''}
      mat3 vwRot(vec3 a,float t){ float c=cos(t),s=sin(t),k=1.-c; return mat3(c+a.x*a.x*k,a.y*a.x*k+a.z*s,a.z*a.x*k-a.y*s, a.x*a.y*k-a.z*s,c+a.y*a.y*k,a.z*a.y*k+a.x*s, a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,c+a.z*a.z*k); }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vCol=aCol.rgb*aCol.rgb; vGl=aGlow.rgb*aGlow.rgb*10.; vSf=aSurf-vec4(0.,.5,0.,0.); vSu=aSuv; vTp=aTp; vTN=objectNormal;
      ${o.spin ? 'mat3 rM=vwRot(aAxis.xyz,(uTime-uCalmT)*aAxis.w+aBob.x*6.); objectNormal=rM*objectNormal; vCol*=aTint; vGl*=aTint; vTp=position*length(instanceMatrix[0].xyz)+aBob.x*17.;' : ''}
      ${o.ring ? `int rI=int(aRing+.5); mat3 rM=mat3(1.); if(rI>0){ float ra=rI==1?uRing.x:rI==2?uRing.y:rI==3?uRing.z:uRing.w; float ti=rI==1?uTilt.x:rI==2?uTilt.y:rI==3?uTilt.z:uTilt.w; rM=vwRot(vec3(1.,0.,0.),ti)*vwRot(vec3(0.,1.,0.),ra); } objectNormal=rM*objectNormal;` : ''}
      ${o.inst ? `vO2V=mat3(normalize((${V})[0]),normalize((${V})[1]),normalize((${V})[2]));` : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      ${o.spin ? 'transformed=rM*transformed; transformed.y+=sin((uTime-uCalmT)*.35+aBob.x*6.28)*aBob.y/length(instanceMatrix[1].xyz);' : ''}${o.ring ? 'transformed=rM*(transformed-uRingC)+uRingC;' : ''}`);
    if (o.ring) s.vertexShader = s.vertexShader.replace('uniform vec4 uTilt;', 'uniform vec4 uTilt; uniform vec3 uRingC;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      ${TILES} uniform vec3 sRockM,sMossM; varying vec3 vCol,vGl,vTp,vTN; varying vec4 vSf; varying vec2 vSu; ${o.inst ? 'varying mat3 vO2V;' : ''} ${o.seq ? 'uniform float uSeq,uSeqAll;' : ''} ${o.clip ? 'uniform vec4 uClip;' : ''}
      vec3 sgG; float sgMoss,sgH1,sgCarve,sgWet,sgAlg=0.; ${SCRIPT}`)
      .replace('#include <map_fragment>', `
      ${o.clip ? '{ vec3 cv=vWPos-cameraPosition; float ct=(uClip.w-cameraPosition.y)/cv.y; vec2 cp=cameraPosition.xz+cv.xz*ct-uClip.xy; if(cameraPosition.y<uClip.w||dot(cp,cp)>uClip.z*uClip.z) discard; }' : ''}
      vec3 tN=normalize(vTN),tw=pow(abs(tN),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec3 tp=vTp*${(o.scale || 0.3).toFixed(3)};
      vec3 ra=sgAlb(tp.zy,2.)*tw.x+sgAlb(tp.xz,2.)*tw.y+sgAlb(tp.xy,2.)*tw.z;
      vec2 nx=sgNrm(tp.zy,2.),ny=sgNrm(tp.xz,2.),nz=sgNrm(tp.xy,2.);
      sgG=tw.x*vec3(0.,nx.y,nx.x)+tw.y*vec3(ny.x,0.,ny.y)+tw.z*vec3(nz.x,nz.y,0.);
      vec3 macro=sgAlb(tp.xz*.17+tp.yy*.11,2.)/sRockM; ra/=sRockM; float lum=dot(ra,vec3(.3333)); sgH1=lum;
      vec3 rc=vCol*mix(vec3(1.),ra,.85)*mix(vec3(1.),macro,.45);
      sgCarve=0.; vec2 sm2=vec2(0.); if(vSf.z>.01){ float sb=step(0.,vSu.y)*step(vSu.y,1.)*step(.5,vSf.z); float sw=fwidth(vSu.y); sm2=scriptM(vSu)*sb; float sl=abs(vSu.y-.5)-.62; sm2.x=max(sm2.x,.7*smoothstep(.022+sw,.012,abs(sl))*step(.5,vSf.z)*clamp(1.3-sw*4.,0.,1.)); sm2*=.45+.75*sgH(vec2(floor(vSu.x),7.)); sgCarve=sm2.x; rc*=1.-.7*min(1.,sm2.x); }
      vec3 ma=sgAlb(tp.xz*1.15,0.)/sMossM; float ml=dot(ma,vec3(.3333));
      sgMoss=vSf.x*smoothstep(.12,.55,tN.y)*smoothstep(.40,.70,tN.y*.80+(lum-1.)*.12+(macro.g-1.)*.38+(ml-1.)*.12+vSf.x*.14);
      // second scale and bare soil, so a meadow never reads as one repeated two-tone print
      float m2=dot(sgAlb(mat2(.80,.60,-.60,.80)*tp.xz*.29+.37,0.)/sMossM,vec3(.3333)),wa=vwWarp(vTp*vec3(.62,.9,.62)),wb=vwWarp(vTp.zyx*vec3(1.9,1.3,1.9)+4.); float bare=smoothstep(.10,.42,wa*.75+wb*.38+(lum-1.)*.16-(ml-1.)*.12)*smoothstep(.5,.9,tN.y);
      rc=mix(rc,vec3(.090,.066,.052)*(.45+.55*lum)*(.8+.5*wb),bare*step(.3,vSf.x)*.85); sgMoss*=1.-.88*bare;
      vec2 mn=sgNrm(tp.xz*1.15,0.); sgG=mix(sgG,vec3(mn.x,0.,mn.y)*.55,sgMoss);
      vec3 mc=mix(vec3(.016,.056,.044),vec3(.058,.112,.046),clamp(.42+.55*wa+.35*(m2-1.)+.22*(ml-1.),0.,1.))*(.55+.25*ml+.20*m2);
      // the fen leaves its mark: soaked black below, a pale tide line, a breath of algae light
      sgWet=0.; float tide=vWPos.y-(-6.)-.10*sin(vWPos.x*1.7+vWPos.z*1.3)-.16*(lum-1.); if(vWPos.z<-168.&&vWPos.z>-384.&&tide<1.4){ sgWet=smoothstep(.62,.30,tide); sgMoss*=1.-.8*sgWet; rc*=mix(vec3(1.),vec3(.30,.36,.36),sgWet); rc+=vec3(.035,.05,.045)*exp(-(((tide-.66)*7.)*((tide-.66)*7.)))*(.4+.6*lum); sgAlg=exp(-(((tide-.20)*4.5)*((tide-.20)*4.5)))*(.25+.75*smoothstep(.75,1.35,lum*.4+macro.g*.7)); }
      diffuseColor.rgb*=mix(rc,mc,sgMoss);`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(mix(mix(.42,.8,clamp(sgH1-.35,0.,1.)),.92,sgMoss)+vSf.y-.34*sgWet,.08,1.);`)
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal+${o.inst ? 'vO2V' : 'mat3(viewMatrix)'}*sgG*${(o.bump ?? 0.6).toFixed(2)}*(1.-.6*sgCarve));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float sgP=vSf.w; float sgA=uGlow*(1.+.10*sin(uTime*.8+sgP*6.28)+1.1*vwNear(vWPos)+1.8*vwRing(vWPos));
        ${o.seq ? 'float sd=fract(uSeq-sgP); sgA*=mix(.14+2.6*exp(-sd*7.)*(1.-exp(-sd*60.)),1.25,uSeqAll);' : ''}
        float sgS=mix(1.,sgCarve+.10*sm2.y,step(.01,vSf.z)); if(vSf.y<-.4){ float nv=abs(dot(normal,normalize(vViewPosition))); sgS*=.22+1.5*pow(max(1.-nv,0.),1.7)+.35*step(.965,nv); } // crystals: bright edges, dark hearts
        totalEmissiveRadiance+=vGl*sgS*sgA*(1.-sgMoss);
        totalEmissiveRadiance+=vec3(.03,.26,.22)*sgAlg*(.35+1.4*vwNear(vWPos)+2.*vwRing(vWPos));
        totalEmissiveRadiance+=vec3(.02,.13,.11)*sgMoss*smoothstep(1.7,2.9,ml)*smoothstep(1.0,1.4,m2)*smoothstep(.5,.85,tN.y)*(.35+1.6*vwNear(vWPos)+2.5*vwRing(vWPos)); }`);
  };
  G.mat.lit(m, { wet: 0.55, rim: 0.18, uniforms: uni, ...(o.haze ? { fog: 0, vol: 0, wet: 0, rim: 0.5, frag: HAZE } : {}), ...(o.lit || {}) });
  return cache(m, 'stone' + JSON.stringify([o.inst, o.spin, o.ring, o.seq, o.haze, o.clip, o.scale, o.bump]));
}
// Landmark haze: the gate must read as a silhouette from the fen, half dissolved in luminous air, denser toward its base.
export const HAZE = /* glsl */`{ float hd=distance(vWPos,cameraPosition); float hh=clamp((vWPos.y+30.)/190.,0.,1.); float hk=(1.-exp(-hd*mix(.0042,.0014,hh)))*.97; vec3 hv=normalize(vWPos-cameraPosition);
  vec3 hc=mix(uFogCol,uFogCol2,.55)*mix(1.25,.8,hh)+uRiftCol*uRift*.10; outgoingLight=mix(outgoingLight,hc,hk); }`;
