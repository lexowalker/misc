// Heightfield terrain. height() is the physics truth, the mesh is a crack-free adaptive triangulation of the very same grid.
// Look: four scanned ground sets packed into two texture arrays, height-blended by slope, path, water line and noise, plus a living
// mycelium layer that wakes under the player's feet (uStep), near the player (vwNear) and under attune pulses (vwRing).
// API: G.terrain = { height, normal, WATER_Y, grid, mesh (Group), chunks, playDist(x,z), edgeZ(x), touch(x,z,power,radius), tex:{A,B,C,H}, U:{...} }
import * as THREE from 'three';
import { pic } from '../core/assets.js';
import { fbm, noise2, smooth, lerp, clamp } from '../core/noise.js';
import { PATH, WATER_Y, STONES, NIM_SPOT, MESAS, SHELVES, BOUNCERS, pathDist } from './layout.js';
const ISLETS = [[-58, -240, 13, 1.6], [-22, -226, 7, 0.4], [0, -224, 16, 1.4], [28, -262, 9, 1.0], [0, -340, 13, 1.2], [8, -318, 6, 0.3], [-40, -285, 9, 1.4], [70, -230, 12, 2.2], [-75, -300, 14, 3], [44, -330, 10, 1.6]];
// where the fen floor breaks off into the void (z of the lip)
export const edgeZ = x => -362 + fbm(x * 0.05, 3.3, 3) * 14 + 55 * smooth(104, 152, Math.abs(x)); // the coast bends back at the sides
// rock ledges: pulls a smooth slope into uneven steps, k = how much
const ledge = (h, x, z, k, s = 3.4) => { const w = noise2(x * 0.06, z * 0.06) * 1.7, q = (h + w) / s, f = Math.floor(q), r = q - f; return lerp(h, (f + smooth(0.30, 0.92, r)) * s - w, k); };
export function rawHeight(x, z) {
  const pd = pathDist(x, z);
  // rolling base of the wood
  let gloam = fbm(x * 0.022, z * 0.022, 4) * 7 + fbm(x * 0.11, z * 0.11, 3) * 0.9 + smooth(26, 62, Math.abs(x)) * (16 + 12 * fbm(x * 0.03 + 5, z * 0.03, 3)) + smooth(14, 42, z) * 14;
  gloam = lerp(-0.4 + fbm(x * 0.06, z * 0.06, 2) * 1.2, gloam, smooth(3.5, 15, pd));
  const off = smooth(5, 11, pd); if (off > 0 && z > -145) { const r = 1 - Math.abs(noise2(x * 0.19 + 3, z * 0.19)); gloam += off * (0.75 * r * r * r * r + 0.22 * noise2(x * 0.5, z * 0.5)); } // buried roots and hummocks
  const nd = Math.hypot(x - NIM_SPOT.x, z - NIM_SPOT.z); gloam = lerp(-0.6, gloam, smooth(6, 12, nd));
  // rock pass: narrow slot between walls, broken into wet ledges
  let pass = lerp(-0.8, 26 + fbm(x * 0.05, z * 0.05, 4) * 14, smooth(3.2, 9.5, pd + noise2(x * 0.25, z * 0.25) * 0.9));
  if (z < -120 && z > -200 && pass > 0.6) pass = lerp(pass, ledge(pass, x, z, 0.72), smooth(0.6, 3, pass)) + 0.5 * noise2(x * 0.4, z * 0.4) * smooth(2, 6, pass);
  // fen bowl
  const dx = x, dz = (z + 272) / 1.02, r = Math.hypot(dx, dz);
  let fen = WATER_Y - 1.0 + fbm(x * 0.05, z * 0.05, 3) * 1.4;
  for (const [ix, iz, ir, iy] of ISLETS) { const d = Math.hypot(x - ix, z - iz) + noise2(x * 0.18, z * 0.18) * 1.6; fen = Math.max(fen, lerp(WATER_Y - 1.2, WATER_Y + iy + 0.25 * noise2(x * 0.3, z * 0.3), smooth(ir, ir * 0.55, d))); }
  fen = lerp(lerp(WATER_Y + 1.0, WATER_Y + 0.5, smooth(-190, -222, z)) + 0.2 * noise2(x * 0.25, z * 0.25), fen, smooth(2.6, 7.5, pd));
  const rim = smooth(88, 122, r + fbm(x * 0.04, z * 0.04, 3) * 14) * smooth(-400, -340, z + Math.abs(x) * 0.25);
  if (rim > 0) { fen += rim * (34 + 16 * fbm(x * 0.03, z * 0.03, 3)); if (rim > 0.03) fen = lerp(fen, ledge(fen, x, z, 0.6, 4.6), smooth(0.03, 0.12, rim)); }
  let h = lerp(gloam, pass, smooth(-126, -142, z));
  h = lerp(h, fen, smooth(-160, -184, z));
  if (z < -290) { const e = edgeZ(x); const k = smooth(e, e - 16, z); h = lerp(h, -90, k); if (k > 0.02 && k < 0.98) { const a = smooth(0.02, 0.2, k); h -= a * 9 * Math.abs(noise2(x * 0.085, z * 0.05 + 7)); h = lerp(h, ledge(h, x * 0.7, z * 0.7, 0.75, 6.5), a); } }
  return h;
}
// metres outside the area the player can reach (0 = playable), drives mesh density
export function playDist(x, z) {
  let d = Math.max(0, pathDist(x, z) - 6);
  if (z > -170) return Math.min(d, Math.max(0, Math.hypot(x - NIM_SPOT.x, z - NIM_SPOT.z) - 12));
  for (const [ix, iz, ir] of ISLETS) d = Math.min(d, Math.max(0, Math.hypot(x - ix, z - iz) - ir - 3));
  for (const l of [SHELVES, BOUNCERS, MESAS, STONES]) for (const s of l) d = Math.min(d, Math.max(0, Math.hypot(x - s.x, z - s.z) - 10));
  return Math.min(d, 0.45 * Math.max(0, Math.hypot(x, z + 275) - 60) + 6);
}

const NST = 12;
export const FOOT_GLSL = /* glsl */`
uniform highp vec4 uStep[${NST}]; uniform highp vec4 uStepB[${NST}];
// light left behind by feet: x = soft bloom, y = thin ring front, z = lingering halo
vec3 vwFeet(highp vec3 p){ vec3 o=vec3(0.); highp vec2 q=p.xz-uPlayer.xz; if(dot(q,q)>1600.) return o;
 for(int i=0;i<${NST};i++){ highp float a=uTime-uStep[i].z; if(a<0.||a>6.) continue; highp vec2 e=p.xz-uStep[i].xy; float R=uStepB[i].x, d2=dot(e,e); if(d2>R*R*42.) continue; highp float dy=p.y-uStepB[i].y; float k=uStep[i].w*exp(-min(dy*dy*.7,20.));
  float r=R*(.55+1.55*(1.-exp(-a*2.2))); float d=sqrt(d2); float in0=smoothstep(0.,.10,a);
  o.x+=k*in0*exp(-a*.62)*exp(-d2/(r*r)*1.15); float f=d-r*1.45; o.y+=k*in0*exp(-a*1.6)*exp(-f*f*(7./(R*R))); o.z+=k*in0*exp(-a*.45)*exp(-d2/(r*r*3.4)); }
 return min(o,vec3(2.2)); }
`;
const HEAD = /* glsl */`
uniform mediump sampler2DArray tA,tB; uniform mediump sampler2D tC; uniform highp vec4 uGrid; uniform float uPud; uniform mediump sampler2D tR; uniform highp mat4 uRM; uniform vec2 uMir;
${FOOT_GLSL}
float twPud=0.; vec3 twN=vec3(0.,1.,0.);
void gset(inout vec4 a,inout vec4 b,float l,highp vec2 uv,highp vec2 dx,highp vec2 dy){ a=textureGrad(tA,vec3(uv,l),dx,dy); b=textureGrad(tB,vec3(uv,l),dx,dy); b.xy=b.xy*2.-1.; }
`;
const SURF = /* glsl */`{
 highp vec3 P=vWPos; highp vec3 Vc=cameraPosition-P; float dist=length(Vc);
 vec4 ct=texture(tC,(P.xz-uGrid.xy)*uGrid.zw); vec3 N0; N0.xz=ct.xy*2.-1.; N0.y=sqrt(max(.01,1.-dot(N0.xz,N0.xz)));
 float slope=1.-N0.y, path=ct.z, cav=ct.w;
 float fen=smoothstep(-166.,-188.,P.z), pas=smoothstep(-122.,-140.,P.z)*(1.-fen); highp float up=P.y+6.;
 vec4 m1=texture(tB,vec3(P.xz*.0131,4.)), m2=texture(tB,vec3(P.xz*.071+.37,4.)); float lo=m1.a*2.-1., mi=m2.a*2.-1.;
 // ---- how much of each ground
 float wr=smoothstep(.19,.40,slope+mi*.12+pas*.10), ws=fen*smoothstep(1.35,.25,up+mi*.9+lo*.5), wp=clamp(path*1.25-.18+mi*.5+pas*.6,0.,1.);
 float wm=max(0.,1.-wp)*(1.-ws); wp*=(1.-ws*.85); wm*=1.-wr; wp*=1.-wr; ws*=1.-wr;
 wm=max(wm,fen*path*(1.-wr)*smoothstep(.02,.30,mi+lo*.4)*.9); wp=max(wp,(1.-wr)*(1.-ws)*smoothstep(.05,.6,lo+mi*.4)*.8);
 highp vec2 uv=P.xz*.40, ux=dFdx(uv), uy=dFdy(uv); vec4 a=vec4(0.),b=vec4(.0,.0,1.,1.),c,d; float best=0.; vec3 dn=vec3(0.); vec4 A=vec4(0.); float ro=0.,ao=0.,W=0.,hh=0.,s_=0.;
 // height blend: whichever material stands taller at this pixel wins, with a short soft band
 #define LAY(wgt) { float s=pow(max(wgt,0.),.8)*(.35+c.a*1.3); s*=s*s; A+=c*s; ro+=d.z*s; ao+=d.w*s; hh+=c.a*s; W+=s; s_=s; }
 if(wm>.03){ gset(c,d,0.,uv*.92,ux*.92,uy*.92); LAY(wm) dn+=vec3(d.x,0.,-d.y)*s_; }
 if(wp>.03){ highp mat2 q=mat2(.8,.6,-.6,.8); gset(c,d,1.,q*uv,q*ux,q*uy); LAY(wp) vec2 t=vec2(d.x,-d.y)*q; dn+=vec3(t.x,0.,t.y)*s_; }
 if(ws>.03){ gset(c,d,3.,uv*.85+.3,ux*.85,uy*.85); d.z=max(d.z,.62); LAY(ws) dn+=vec3(d.x,0.,-d.y)*s_*.30; }
 highp vec2 ruv=vec2(0.);
 if(wr>.03){ float ax=smoothstep(-.12,.12,abs(N0.x)-abs(N0.z)); highp vec3 Q=P*.17+vec3(0.,mi*.03,0.); highp vec2 u1=vec2(Q.x,-Q.y),u2=vec2(Q.z,-Q.y); vec4 c2,d2; vec3 rn;
  highp vec3 qx=dFdx(P)*.17,qy=dFdy(P)*.17; ruv=ax>.5?u2:u1;
  if(ax<.99){ gset(c,d,2.,u1,vec2(qx.x,-qx.y),vec2(qy.x,-qy.y)); rn=vec3(d.x,d.y,0.); } else { c=vec4(0.); d=c; rn=vec3(0.); }
  if(ax>.01){ gset(c2,d2,2.,u2,vec2(qx.z,-qx.y),vec2(qy.z,-qy.y)); c=mix(c,c2,ax); d=mix(d,d2,ax); rn=mix(rn,vec3(0.,d2.y,d2.x),ax); }
  c.rgb*=.8+.5*smoothstep(-.4,.5,sin(P.y*1.7+mi*3.+lo*4.)); LAY(wr) dn+=rn*s_*.95; ro+=.14*s_; }
 float iw=1./max(W,1e-4); A*=iw; ro*=iw; ao*=iw; dn*=iw; hh*=iw;
 // ---- macro tone: kills tiling and paints cool and warm drifts
 A.rgb*=(.78+.34*m1.a+.35*m2.a)*mix(vec3(1.),mix(vec3(.80,1.02,1.18),vec3(1.20,1.02,.80),smoothstep(-.5,.5,lo)),.55);
 A.rgb*=mix(vec3(1.),vec3(.78,.95,1.12),fen); A.rgb=mix(A.rgb,A.rgb*A.rgb*vec3(1.5,2.3,2.5)+vec3(.0016,.0040,.0044),fen*clamp(ws*1.4+path*.55,0.,.92));
 ao*=.35+.65*cav;
 // ---- water: damp ground, puddles, the wet line round every shore
 float shore=fen*smoothstep(.75,.05,up+mi*.15); float wet=clamp(path*.55+pas*mix(.5,.30,wr)+shore+.18+mi*.25,0.,1.);
 float lvl=(path-.42)*.9+mi*.95+m1.a*.4-.30-slope*7.; float pud=smoothstep(-.02,.13,lvl-hh*.42+.14)*smoothstep(.03,.008,slope)*mix(1.,step(.12,up)*.95,fen)*uPud; pud=clamp(pud,0.,1.)*(1.-wr);
 A.rgb*=mix(1.,.52,wet); ro=mix(ro,ro*.62+.12,wet*.8*(1.-.45*fen)*(1.-.4*path)); A.rgb*=mix(1.,.24,pud); ro=mix(ro,.06,smoothstep(.25,.9,pud)); ao=mix(ao,1.,pud);
 vec3 N=normalize(N0+dn*mix(.85,.55,smoothstep(6.,45.,dist))*(1.-pud));
 if(pud>.01){ highp vec2 w=P.xz*.33; vec2 rp=texture(tB,vec3(w+uTime*vec2(.013,.009),5.)).xy+texture(tB,vec3(w*1.7-uTime*vec2(.011,.017),5.)).xy-1.; N=normalize(mix(N,vec3(rp.x*.045,1.,rp.y*.045),pud)); }
 // ---- under water: light is swallowed, caustics crawl over the silt
 float dep=max(-up,0.)*fen*step(-3.,up); vec3 cau=vec3(0.);
 if(dep>.01){ A.rgb*=exp(-dep*vec3(1.5,.62,.52)); ro=.6; highp vec2 cq=P.xz*.21; float k1=texture(tB,vec3(cq+uTime*vec2(.017,.011),5.)).z, k2=texture(tB,vec3(cq*1.31-uTime*vec2(.013,.019),5.)).z; cau=vec3(.35,1.,.95)*min(k1,k2)*smoothstep(0.,.3,dep)*exp(-dep*.7); }
 // ---- living light
 vec3 ft=vwFeet(P); float nr=vwNear(P), rk=step(.5,wr); highp vec2 fu=P.xz*.205; highp vec2 fx1=dFdx(fu),fy1=dFdy(fu); if(rk>.5){ fu=ruv*1.15; fx1=vec2(dFdx(P.x+P.z),-dFdx(P.y))*.19; fy1=vec2(dFdy(P.x+P.z),-dFdy(P.y))*.19; }
 vec4 fx=textureGrad(tB,vec3(fu,4.),fx1,fy1); float edgeK=smoothstep(0.,.16,abs(wr-.5)); float ph=fx.z*6.283, run=pow(max(.5+.5*sin(ph*2.-uTime*1.7+lo*9.),0.),5.);
 float colony=smoothstep(-.05,.45,mi+lo*.7+fen*.28+pas*.10); float far=exp(-dist*.02);
 float rest=(.018+.055*run)*colony*mix(1.,1.7+3.2*uWake,fen)*(1.-pud)+uRift*.05*colony*run;       // what glows when nobody is near
 float wak=ft.x*1.6+nr*.34+vwR*1.1, tide=ft.y*2.1;
 float vein=fx.x*fx.x*(rest*4.+wak*(.55+.9*run)*2.1+tide*2.4)*edgeK*(1.-.65*ws);
 float tw=.55+.45*sin(uTime*(1.3+3.*fx.w)+fx.w*60.+P.x*2.1+P.z*1.7);
 float spore=fx.y*fx.y*(rest*5.*mix(1.,2.2,ws)+wak*2.2+tide*3.)*tw; float sp2=0.;
 if(dist<20.){ highp vec2 g=P.zx*.71; float s2=textureGrad(tB,vec3(g,4.),dFdx(P.zx)*.71,dFdy(P.zx)*.71).y; sp2=s2*s2*(ws*(.10+.9*uWake)*tw+wak*1.3*(1.-wr)+tide*1.6)*smoothstep(20.,11.,dist); }
 vec3 cA=mix(vec3(.05,.95,.72),vec3(.10,.62,1.25),smoothstep(-.3,.4,mi)), cB=mix(cA,vec3(.62,.22,1.25),clamp(uWake*.55*fen+smoothstep(.2,.6,lo)*.5+uRift*.5,0.,1.));
 vec3 hot=mix(cB,vec3(.26,1.20,.98),clamp(ft.x*.55*fx.x+tide*.4,0.,.8));
 vec3 lit=hot*vein+mix(cB,vec3(1.0,.92,.55),step(.55,fx.w)*.55)*spore*1.25+mix(vec3(.15,1.,.9),vec3(.35,.55,1.3),fx.w)*sp2;
 vec3 gA=mix(A.rgb,vec3(dot(A.rgb,vec3(.3,.5,.2))),.55); vec3 halo=(cB*(ft.z*.62+ft.x*1.25+nr*.16)+vec3(.1,.8,.75)*tide*.7)*(gA*3.0+.004)*(.35+.9*hh);      // moss lit from within
 totalEmissiveRadiance+=(lit*(.35+.65*ao)+halo)*uGlow*mix(1.,.45,smoothstep(0.,.8,dep));
 if(up<-3.){ float dn1=smoothstep(-4.,-34.,up); totalEmissiveRadiance+=A.rgb*(vec3(.30,.16,.62)*dn1*(.35+.65*max(-N0.z,0.))*(1.1+3.*uRift)+vec3(.02,.20,.22)*(1.-dn1)*(.4+uWake)); }          // the cloud sea lights the cliff from below
 totalEmissiveRadiance+=cau*A.rgb*(vwVol(P+vec3(0.,.6,0.)).rgb*2.2+uMoonCol*.35+vec3(.02,.12,.12)*uWake);
 diffuseColor.rgb=A.rgb*(.25+.75*ao)*(1.-pud*.6); roughnessFactor=clamp(ro+((1.-ao)*.25+.22*smoothstep(8.,40.,dist))*(1.-pud),.04,1.); twPud=smoothstep(.1,.9,pud); twN=N; vwMK=mix(mix(.62,1.45,path)*(1.-.55*pas),mix(.42,.30,ws),fen)*(1.-.75*pud);
 normal=normalize((viewMatrix*vec4(N,0.)).xyz); }`;

// puddles: the planar mirror shared with the fen (water.js renders it for the wood path as well)
const FRAG = /* glsl */`if(twPud>.01&&uMir.y>.5){ highp vec4 q=uRM*vec4(vWPos.x,uMir.x,vWPos.z,1.); highp vec2 uv=q.xy/q.w+twN.xz*vec2(.5,.9); vec3 vv=normalize(cameraPosition-vWPos); float F=.07+.93*pow(max(1.-max(dot(vv,twN),0.),0.),3.2);
 vec3 r=texture(tR,uv).rgb*.6+texture(tR,uv+vec2(0.,.012)).rgb*.4; outgoingLight=mix(outgoingLight,totalEmissiveRadiance*.8+outgoingLight*.22+r*F*mix(1.45,2.6,smoothstep(-166.,-188.,vWPos.z)),twPud); }
 else if(twPud>.01){ vec3 vv=normalize(cameraPosition-vWPos),R=reflect(-vv,twN); float F=.10+.90*pow(max(1.-max(dot(vv,twN),0.),0.),3.); highp vec3 q=vWPos+R*6.+vec3(0.,1.,0.); outgoingLight+=(vwFogColor(R)*.55+vwVol(q).rgb*.34)*F*twPud; }`; // no mirror on this tier: the puddle still holds the colour of the air and of the lights around it
// ---------------------------------------------------------------- textures
const loadImg = n => pic(n + '.webp').p.catch(() => { console.warn('[terrain] missing texture', n); return null; }); // core/assets.js: already on its way since the page opened, asked again when a connection hangs
async function buildArrays(G, again) { // again: the two textures of the first time, filled once more
  const T = G.quality.name === 'low' ? 512 : 1024, px = T * T * 4, cv = document.createElement('canvas'); cv.width = cv.height = T; const cx = cv.getContext('2d', { willReadFrequently: true });
  const names = ['moss', 'soil', 'rock', 'sand'], flat = [[74, 84, 52], [58, 48, 40], [62, 66, 70], [66, 64, 60]];
  const files = await Promise.all([...names.flatMap(n => [loadImg(n + '_albedo'), loadImg(n + '_normal'), loadImg(n + '_orm')]), loadImg('fx')]);
  const A = new Uint8Array(px * 4), B = new Uint8Array(px * 6);
  const read = (im, sx, sy, sw, sh) => { cx.clearRect(0, 0, T, T); cx.drawImage(im, sx, sy, sw, sh, 0, 0, T, T); return cx.getImageData(0, 0, T, T).data; };
  for (let l = 0; l < 4; l++) {
    const o = l * px, [al, no, orm] = files.slice(l * 3, l * 3 + 3); let d;
    if (al) { d = read(al, 0, 0, al.width, al.height); A.set(d, o); } else for (let i = 0; i < px; i += 4) for (let k = 0; k < 3; k++) A[o + i + k] = flat[l][k];
    if (no) { d = read(no, 0, 0, no.width, no.height); for (let i = 0; i < px; i += 4) { B[o + i] = d[i]; B[o + i + 1] = d[i + 1]; } } else for (let i = 0; i < px; i += 4) B[o + i] = B[o + i + 1] = 128;
    if (orm) { d = read(orm, 0, 0, orm.width, orm.height); for (let i = 0; i < px; i += 4) { B[o + i + 3] = d[i]; B[o + i + 2] = d[i + 1]; A[o + i + 3] = d[i + 2]; } } else for (let i = 0; i < px; i += 4) { B[o + i + 3] = 230; B[o + i + 2] = 200; A[o + i + 3] = 128; }
  }
  const fx = files[12]; for (let k = 0; k < 8; k++) { const o = (4 + (k >> 2)) * px + (k & 3); if (fx) { const s = fx.width / 4, d = read(fx, (k & 3) * s, (k >> 2) * s, s, s); for (let i = 0; i < px; i += 4) B[o + i] = d[i]; } else for (let i = 0; i < px; i += 4) B[o + i] = k < 2 || k === 6 ? 0 : 128; }
  cv.width = cv.height = 1;
  const mk = (data, n, srgb) => { const t = again?.[srgb ? 0 : 1] || new THREE.DataArrayTexture(data, T, T, n); t.image.data = data; t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = G.quality.name === 'low' ? 2 : 4; t.needsUpdate = true;
    G.renderer.initTexture(t); t.image.data = null; return t; }; // pixels live on the GPU now, give the 40 MB back
  return [mk(A, 4, true), mk(B, 6, false)];
}

export async function init(G) {
  // cache on a grid for speed; bilinear sampling. x -150..150, z 60..-400
  const X0 = -150, Z0 = -400, S = 0.75, NX = 401, NZ = 615, H = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = rawHeight(X0 + i * S, Z0 + j * S);
  const height = (x, z) => { let u = (x - X0) / S, v = (z - Z0) / S; if (v < 0) return -90; u = clamp(u, 0, NX - 1.001); v = clamp(v, 0, NZ - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + NX] * (1 - a) + H[k + NX + 1] * a) * b; };
  const normal = (x, z, out) => { const e = 0.6; return out.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); };
  const group = new THREE.Group(); group.name = 'terrain';
  const TR = G.terrain = { height, normal, WATER_Y, grid: { X0, Z0, S, NX, NZ, H }, mesh: group, chunks: [], playDist, edgeZ, tex: {}, U: null, touch() {} };
  // ---- control map: per-texel normal xz, path mask, cavity. Lets coarse triangles keep fine shading
  const C = new Uint8Array(NX * NZ * 4), Hh = new Uint16Array(NX * NZ), PD = new Float32Array(NX * NZ), at = (i, j) => H[clamp(j, 0, NZ - 1) * NX + clamp(i, 0, NX - 1)];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const k = j * NX + i, x = X0 + i * S, z = Z0 + j * S, dx = at(i - 1, j) - at(i + 1, j), dz = at(i, j - 1) - at(i, j + 1), l = 1 / Math.hypot(dx, 2 * S, dz), pd = pathDist(x, z); PD[k] = playDist(x, z);
    const nd = Math.hypot(x - NIM_SPOT.x, z - NIM_SPOT.z), m = Math.max(smooth(4.6, 0.8, pd + noise2(x * 0.3, z * 0.3) * 1.2), 0.5 * smooth(9, 4, nd)), avg = (at(i - 5, j) + at(i + 5, j) + at(i, j - 5) + at(i, j + 5) + at(i - 2, j - 2) + at(i + 2, j + 2) + at(i + 2, j - 2) + at(i - 2, j + 2)) / 8;
    C[k * 4] = 127.5 + 127.5 * dx * l; C[k * 4 + 1] = 127.5 + 127.5 * dz * l; C[k * 4 + 2] = 255 * m; C[k * 4 + 3] = 255 * clamp(1 - Math.max(0, avg - H[k]) * 0.28); Hh[k] = THREE.DataUtils.toHalfFloat(H[k]);
  }
  const lin = t => { t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  const tC = lin(new THREE.DataTexture(C, NX, NZ)), tH = new THREE.DataTexture(Hh, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); tH.unpackAlignment = 2; lin(tH);
  const [tA, tB] = await buildArrays(G); TR.tex = { A: tA, B: tB, C: tC, H: tH };

  // ---- adaptive mesh: right-triangulated irregular network over the 0.75 m grid. Splits always happen in matching pairs, so there are no cracks
  const TS = 1024, GS = TS + 1, ox = 312, oz = 205, err = new Float32Array(GS * GS), hAt = (x, y) => at(x - ox, y - oz), inside = (x, y) => x >= ox && x < ox + NX && y >= oz && y < oz + NZ;
  const tolK = G.quality.name === 'low' ? 1.8 : 1;
  for (let i = TS * TS * 2 - 3, np = TS * TS - 2; i >= 0; i--) {
    let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = TS; else ax = ay = cy = TS;
    while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; }
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1, m = my * GS + mx; let e = 0;
    if (inside(mx, my)) { const k = (my - oz) * NX + mx - ox, d = PD[k], h = H[k], len = Math.abs(ax - bx) + Math.abs(ay - by); let tol = 0.022 + d * 0.0105; if (h < WATER_Y - 0.5 && h > -12) tol = Math.max(tol, 0.16); if (h < -14) tol = 0.9; e = Math.abs((hAt(ax, ay) + hAt(bx, by)) / 2 - h) / (tol * tolK); if (len > (d < 4 ? 8 : 28)) e = 9; }
    if (i < np) e = Math.max(e, err[((ay + cy) >> 1) * GS + ((ax + cx) >> 1)], err[((by + cy) >> 1) * GS + ((bx + cx) >> 1)]);
    if (e > err[m]) err[m] = e;
  }
  const slab = 46, cells = new Map(), idx = new Map();
  const emit = (ax, ay, bx, by, cx, cy) => {
    const gx = (ax + bx + cx) / 3 - ox, gy = (ay + by + cy) / 3 - oz; if (gx < 0 || gx > NX - 1 || gy < 0 || gy > NZ - 1 || Math.max(hAt(ax, ay), hAt(bx, by), hAt(cx, cy)) < -58) return;
    const key = Math.floor((60 - (Z0 + gy * S)) / slab) * 2 + (gx > NX / 2 ? 1 : 0); let c = cells.get(key); if (!c) { c = { p: [], n: [], i: [], m: new Map() }; cells.set(key, c); }
    const v = (x, y) => { const id = y * GS + x; let q = c.m.get(id); if (q === undefined) { q = c.p.length / 3; c.m.set(id, q); const i = clamp(x - ox, 0, NX - 1), j = clamp(y - oz, 0, NZ - 1), k = (j * NX + i) * 4; c.p.push(X0 + (x - ox) * S, H[k / 4], Z0 + (y - oz) * S); const nx = C[k] / 127.5 - 1, nz = C[k + 1] / 127.5 - 1; c.n.push(nx * 127, Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)) * 127, nz * 127, 0); } return q; };
    const a = v(ax, ay), b = v(bx, by), d = v(cx, cy); (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0 ? c.i.push(a, b, d) : c.i.push(a, d, b);
  };
  const split = (ax, ay, bx, by, cx, cy) => { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && err[my * GS + mx] > 1) { split(cx, cy, ax, ay, mx, my); split(bx, by, cx, cy, mx, my); } else emit(ax, ay, bx, by, cx, cy); };
  split(0, 0, TS, TS, TS, 0); split(TS, TS, 0, 0, 0, TS);
  // ---- material
  const step = Array.from({ length: NST }, () => new THREE.Vector4(0, 0, -99, 0)), stepB = Array.from({ length: NST }, () => new THREE.Vector4(1, 0, 0, 0));
  const TU = TR.U = { tA: { value: tA }, tB: { value: tB }, tC: { value: tC }, uGrid: { value: new THREE.Vector4(X0 - S / 2, Z0 - S / 2, 1 / (NX * S), 1 / (NZ * S)) }, uPud: { value: 1 }, tR: { value: null }, uRM: { value: new THREE.Matrix4() }, uMir: { value: new THREE.Vector2(0, 0) }, uStep: { value: step }, uStepB: { value: stepB } };
  const mat = TR.material = G.mat.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0 }), { wet: 0.75, head: HEAD, surf: SURF, frag: FRAG, uniforms: TU }); mat.name = 'terrain';
  let tris = 0;
  for (const [key, c] of [...cells].sort((a, b) => a[0] - b[0])) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(c.n), 4, true)); g.setIndex(c.p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(c.i), 1) : new THREE.BufferAttribute(new Uint16Array(c.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = new THREE.Mesh(g, mat); m.name = 'terrain' + key; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); tris += c.i.length / 3; TR.chunks.push({ mesh: m, z0: g.boundingBox.max.z, z1: g.boundingBox.min.z, tris: c.i.length / 3 });
  }
  TR.tris = tris; G.scene.add(group); if (G.params.dev) console.log('[terrain]', tris, 'tris', TR.chunks.length, 'chunks', TR.chunks.map(c => c.tris).join(' '));

  // ---- footsteps
  let head = 0, lx = 1e9, lz = 1e9, side = 1;
  TR.touch = (x, z, power = 1, radius = 1, y = height(x, z)) => { step[head].set(x, z, G.U.uTime.value, power); stepB[head].set(radius, y, 0, 0); head = (head + 1) % NST; };
  G.ev.on('land', e => { const p = G.player?.pos; if (p && Math.abs(p.y - height(p.x, p.z)) < 0.5) TR.touch(p.x, p.z, clamp((e?.speed || 6) / 7, 0.7, 2), 1.9); });
  return {
    sleep() { tA.dispose(); tB.dispose(); }, // core/stages.js: 53 MB back while he is far away
    wake: () => buildArrays(G, [tA, tB]),
    update() {
      const p = G.player?.pos; if (!p) return; const d = Math.hypot(p.x - lx, p.z - lz);
      if (d > 6) { lx = p.x; lz = p.z; } else if (d > 1.05 && G.player.grounded !== false && p.y - height(p.x, p.z) < 0.35) { const k = side * 0.16 / d; TR.touch(p.x - (p.z - lz) * k, p.z + (p.x - lx) * k, 1.1, 1.05); side = -side; lx = p.x; lz = p.z; }
    },
    endFrame() { // the pass walls hide the wood from the fen and the fen from the wood
      const c = G.camera.position, high = c.y > 22; for (const q of TR.chunks) q.mesh.visible = high || !((c.z > -120 && q.z0 < -196) || (c.z < -196 && q.z1 > -128));
    },
  };
}
