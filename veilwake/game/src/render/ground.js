// Ground of the far shore: pearl sand. World space, no uv. One normal and height tile (tools/tex/far.py), colours are made here.
import * as THREE from 'three';
import { pic } from '../core/assets.js';
export async function tile(name, G, aniso = 8) {
  const t = new THREE.Texture(); t.name = name; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = G.quality?.name === 'low' ? 2 : aniso; t.colorSpace = THREE.NoColorSpace;
  try { const f = pic(name + '.webp'), file = await f.b; t.image = await f.p; t.needsUpdate = true; G.assets?.paintable?.(t, () => createImageBitmap(file)); return t; } catch (e) { console.warn('[ground] no', name, e); const d = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); d.wrapS = d.wrapT = THREE.RepeatWrapping; d.needsUpdate = true; return d; }
}
const SHORE = /* glsl */`{
 highp vec2 P=vWPos.xz+vec2(0.,2240.); float dist=distance(cameraPosition,vWPos), nr=smoothstep(42.,6.,dist), up=clamp(vwN.y,0.,1.);
 float lo=vwWarp(vec3(P.x*.071,2.,P.y*.071)), l2=vwWarp(vec3(P.y*.19+4.,1.,P.x*.19));
 highp vec2 w=vec2(lo,l2)*.35; vec3 A=texture2D(tPearl,P*.23+w).rgb, B=texture2D(tPearl,(P.yx*vec2(-1.,1.))*.071+w.yx*.4+.37).rgb; vec2 na=A.xy*2.-1., nb=(B.yx*2.-1.)*vec2(1.,-1.); // the second one turned by 90 degrees, three times larger
 float mixl=smoothstep(-.35,.45,lo+l2*.4); vec2 n=na*mix(.35,1.,mixl)*(.35+.65*nr)+nb*.75; float h=A.z*.6+B.z*.4;
 float wl=vWPos.y+.05*l2, wet=smoothstep(.40,.03,wl), under=smoothstep(.0,-.5,vWPos.y); n*=1.-.45*wet;
 vec3 sand=mix(vec3(.50,.405,.330),vec3(.84,.745,.64),smoothstep(.25,.78,h+.12*lo)); sand=mix(sand,vec3(.80,.60,.54),smoothstep(.1,.9,l2)*.30); sand=mix(sand,vec3(.56,.62,.60),smoothstep(.2,1.,-lo)*.28); // cream, blush and a breath of sea green
 // what glints in it: crushed shell
 float g1=texture2D(tPearl,P*1.37+.2).z, fl=smoothstep(.62,.80,A.z)*nr; vec3 vv=normalize(cameraPosition-vWPos); vec3 N=normalize(vwN+vec3(n.x,0.,-n.y)*.85*up);
 vec3 nac=vwNacre(N,vv,g1*2.3+lo*.4); sand=mix(sand,vec3(.90,.86,.82)*nac*nac,fl*.55+.10);
 float slope=smoothstep(.80,.56,vwN.y); if(slope>.01){ vec3 R=texture2D(tPearl,vec2((abs(vwN.x)>abs(vwN.z)?P.y:P.x)*.17,vWPos.y*.33)).rgb; float st=.5+.5*sin(vWPos.y*5.5+lo*3.+R.z*4.); vec3 rock=mix(vec3(.36,.30,.28),vec3(.78,.68,.60),R.z*.65+st*.3); rock=mix(rock,vec3(.16,.40,.39),smoothstep(.45,.8,l2*.5+R.z*.6)*.6); sand=mix(sand,rock,slope); N=normalize(mix(N,normalize(vwN+vec3(R.x-.5,R.y-.5,R.x-.5)*1.1),slope)); }
 sand*=mix(1.,.56,wet); sand=mix(sand,sand*vec3(.55,.98,.96),under); sand*=.80+.34*h; // wet sand is darker and drinks the colour of the water
 diffuseColor.rgb=sand; float ro=mix(.80-.18*h,.10+.16*(1.-h),wet); ro=mix(ro,.30,fl*.7); roughnessFactor=clamp(ro+(1.-nr)*.12*(1.-wet),.06,1.); metalnessFactor=0.;
 float gl=step(.86,fract(g1*57.3+A.z*31.7))*nr*pow(max(dot(reflect(-vv,N),uMoonDir)*.5+.5,0.),6.); totalEmissiveRadiance+=uMoonCol*gl*.10*(1.-under)*nac;
 float k=vwNear(vWPos)*.5+vwR*1.1; if(k>.01) totalEmissiveRadiance+=vec3(1.,.62,.36)*k*smoothstep(.55,.8,A.z)*.35;
 normal=normalize((viewMatrix*vec4(N,0.)).xyz); }`;
let made = null;
export async function groundMaterial(G, kind = 'shore') {
  if (made) return made; const T = { tPearl: { value: await tile('pearl_nh', G) } };
  const was = G.mat.stage; G.mat.stage = 'shore'; const m = G.mat.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), { wet: 0.5, rim: 0.05, caustics: 1, uniforms: T, head: 'uniform mediump sampler2D tPearl;', surf: SHORE }); G.mat.stage = was; m.name = 'pearl-sand'; return made = m;
}
