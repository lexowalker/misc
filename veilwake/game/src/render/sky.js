// Sky, moon, atmosphere. Owns: background dome, stars, aurora, far silhouettes, moon light + shadow map, environment maps, and every fog/ambient uniform per zone.
// Chapters two and three: far/env.js brings its own looks and its own sky (api.realm), render/dawn.js the morning at home (api.dawn). The blending, the light, the shadow and the lamps are here for all of them.
// Heavy shapes (nebula, ringed moon, tiling noise) are painted once into textures at load; per frame the dome only does a handful of fetches.
import * as THREE from 'three';
import { rng, noise2, smooth, clamp } from '../core/noise.js';

// ---------------------------------------------------------------- zone looks (linear light unless noted)
// fog: density, falloff, base y, noise | mist: same, a thin ground layer | sky: nebula, moon disc, clouds, stars | gobo: amount, scale, drift
// sea: void cloud sea brightness | post: exposure etc. read by post.js through G.sky.look
const Z = {
  gloam: { con: [0.46], crack: [0.12], fog: [0.0155, 0.045, 0, 1], mist: [0.055, 0.62, 0.1, 1.25], fogA: [0.0042, 0.0135, 0.0255], fogB: [0.074, 0.142, 0.220], ambS: [0.013, 0.027, 0.050], ambG: [0.0060, 0.0115, 0.0125], moon: [0.60, 0.82, 1.18], moonI: [6.6], env: [0.30], gobo: [1, 0.50, 0.05],
    sky: [0.16, 0.7, 0.75, 0.3], zen: [0.003, 0.007, 0.014], n1: [0.02, 0.12, 0.16], n2: [0.05, 0.05, 0.16], n3: [0.10, 0.10, 0.22], halo: [0.22, 0.36, 0.54], cloud: [0.014, 0.028, 0.042], seaA: [0.004, 0.009, 0.016], seaB: [0.016, 0.032, 0.048], bolt: [0], aur1: [0, 0, 0], aur2: [0, 0, 0], fill: [0.26, 0.31, 0.40], sil: [2.4],
    exposure: [2.15], bloom: [0.42], sat: [1.18], vig: [0.6], rays: [0.5], lift: [0.004, 0.008, 0.015], gamma: [1.0, 1.0, 1.02], gain: [1.0, 1.0, 1.0], sh: [-0.012, 0.003, 0.022], hi: [0.05, 0.020, -0.02] },
  pass: { con: [0.46], crack: [0.4], fog: [0.022, 0.03, 0, 0.9], mist: [0.075, 0.5, -0.4, 1.2], fogA: [0.0032, 0.0105, 0.0180], fogB: [0.040, 0.100, 0.150], ambS: [0.012, 0.025, 0.044], ambG: [0.007, 0.011, 0.013], moon: [0.58, 0.82, 1.18], moonI: [5.0], env: [0.28], gobo: [0.7, 0.3, 0.05],
    sky: [0.4, 0.8, 0.7, 0.6], zen: [0.003, 0.007, 0.014], n1: [0.02, 0.18, 0.22], n2: [0.10, 0.06, 0.24], n3: [0.22, 0.12, 0.26], halo: [0.20, 0.34, 0.50], cloud: [0.014, 0.028, 0.042], seaA: [0.004, 0.009, 0.016], seaB: [0.016, 0.032, 0.048], bolt: [0], aur1: [0.02, 0.12, 0.10], aur2: [0.05, 0.02, 0.10], fill: [0.24, 0.29, 0.38], sil: [1.8],
    exposure: [2.0], bloom: [0.42], sat: [1.12], vig: [0.7], rays: [0.9], lift: [0.004, 0.008, 0.015], gamma: [1, 1, 1.02], gain: [1, 1, 1], sh: [-0.012, 0.004, 0.022], hi: [0.04, 0.018, -0.01] },
  fen: { con: [0.52], crack: [1], fog: [0.0036, 0.017, -6, 0.85], mist: [0.026, 0.42, -6, 1.15], fogA: [0.0028, 0.0155, 0.0235], fogB: [0.034, 0.076, 0.130], ambS: [0.012, 0.028, 0.046], ambG: [0.0050, 0.0150, 0.0180], moon: [0.66, 0.84, 1.15], moonI: [3.2], env: [0.48], gobo: [0.35, 0.035, 0.03],
    sky: [1, 1, 0.5, 1], zen: [0.0022, 0.0060, 0.0150], n1: [0.02, 0.44, 0.46], n2: [0.24, 0.09, 0.56], n3: [1.15, 0.34, 0.60], halo: [0.17, 0.27, 0.42], cloud: [0.022, 0.036, 0.058], seaA: [0.003, 0.012, 0.018], seaB: [0.014, 0.046, 0.060], bolt: [0.1], aur1: [0.04, 0.72, 0.46], aur2: [0.36, 0.10, 0.70], fill: [0.22, 0.26, 0.33], sil: [0.7],
    exposure: [1.54], bloom: [0.40], sat: [1.2], vig: [0.45], rays: [0.22], lift: [0.002, 0.006, 0.013], gamma: [1.0, 1.0, 1.0], gain: [1.0, 1.0, 1.0], sh: [-0.010, 0.006, 0.020], hi: [0.035, 0.008, 0.012] },
  isles: { con: [0.5], crack: [1], fog: [0.0025, 0.017, -14, 0.8], mist: [0, 0.3, -20, 1], fogA: [0.0085, 0.0052, 0.0300], fogB: [0.130, 0.056, 0.120], ambS: [0.021, 0.019, 0.050], ambG: [0.026, 0.0085, 0.040], moon: [1.0, 0.82, 1.02], moonI: [4.2], env: [0.55], gobo: [0.8, 0.055, 0.05],
    sky: [1.0, 1.05, 0.5, 1], zen: [0.0042, 0.0034, 0.0165], n1: [0.03, 0.34, 0.50], n2: [0.20, 0.07, 0.48], n3: [1.30, 0.46, 0.42], halo: [0.34, 0.22, 0.32], cloud: [0.050, 0.025, 0.062], seaA: [0.0045, 0.0030, 0.0200], seaB: [0.170, 0.070, 0.140], bolt: [1], aur1: [0.05, 0.42, 0.55], aur2: [0.60, 0.12, 0.50], fill: [0.26, 0.23, 0.32], sil: [1.3],
    exposure: [1.55], bloom: [0.34], sat: [1.16], vig: [0.45], rays: [0.2], lift: [0.005, 0.003, 0.014], gamma: [1, 1, 1], gain: [1, 1, 1], sh: [0.004, -0.004, 0.024], hi: [0.045, 0.018, -0.01] },
  sanctum: { con: [0.5], crack: [1], fog: [0.0009, 0.014, 20, 0.6], mist: [0, 0.3, 40, 1], fogA: [0.0022, 0.0058, 0.0190], fogB: [0.026, 0.050, 0.108], ambS: [0.015, 0.026, 0.060], ambG: [0.014, 0.016, 0.042], moon: [0.88, 0.90, 1.08], moonI: [4.2], env: [0.7], gobo: [0, 0.03, 0.05],
    sky: [1.15, 1.1, 0.14, 1.7], zen: [0.0016, 0.0026, 0.0110], n1: [0.02, 0.30, 0.52], n2: [0.030, 0.075, 0.36], n3: [1.10, 0.66, 0.34], halo: [0.15, 0.17, 0.28], cloud: [0.022, 0.022, 0.050], seaA: [0.0036, 0.0036, 0.0195], seaB: [0.034, 0.052, 0.150], bolt: [0.7], aur1: [0.04, 0.34, 0.56], aur2: [0.14, 0.16, 0.62], fill: [0.27, 0.24, 0.33], sil: [2.6],
    exposure: [1.6], bloom: [0.36], sat: [1.14], vig: [0.4], rays: [0.16], lift: [0.002, 0.004, 0.012], gamma: [1, 1, 1], gain: [1, 1, 1], sh: [-0.004, 0, 0.022], hi: [0.04, 0.028, 0.0] },
};
const ORDER = ['gloam', 'pass', 'fen', 'isles', 'sanctum'];

// ---------------------------------------------------------------- bake shaders
const NOISE = /* glsl */`
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 h3(ivec3 p){ return vec3(pcg(uvec3(p+5000)))*(1./4294967295.); }
ivec3 wr(ivec3 p,int m){ return m>0?ivec3((p.xy%m+m)%m,p.z):p; }
float gn(vec3 p,int m){ ivec3 i=ivec3(floor(p)); vec3 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 #define G(a,b,c) dot(h3(wr(i+ivec3(a,b,c),m))*2.-1.,f-vec3(a,b,c))
 return mix(mix(mix(G(0,0,0),G(1,0,0),u.x),mix(G(0,1,0),G(1,1,0),u.x),u.y),mix(mix(G(0,0,1),G(1,0,1),u.x),mix(G(0,1,1),G(1,1,1),u.x),u.y),u.z); }
float fbm(vec3 p,int o){ float s=0.,a=.5; for(int i=0;i<o;i++){ s+=a*gn(p,0); p=p*2.03+vec3(7.1,3.7,1.3); a*=.5; } return s; }
float rid(vec3 p,int o){ float s=0.,a=.5,w=1.; for(int i=0;i<o;i++){ float n=1.-abs(gn(p,0))*1.9; n*=n; s+=a*n*w; w=clamp(n*1.4,0.,1.); p=p*2.07+vec3(3.1,8.7,5.3); a*=.5; } return s; }
float cell(vec3 p,out vec3 id){ ivec3 i=ivec3(floor(p)); float b=9.; for(int z=-1;z<2;z++)for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ ivec3 q=i+ivec3(x,y,z); vec3 h=h3(q),d=vec3(q)+h-p; float l=dot(d,d); if(l<b){b=l;id=h;} } return sqrt(b); }
`;
const BAKE_VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
// R soft billows, G ridged wisps, B stretched streak base, A fine grain. Tiles in both axes
const TILE_FS = `varying vec2 vUv; ${NOISE}
float tf(vec2 u,int f,int o,float z){ float s=0.,a=.5; for(int i=0;i<o;i++){ s+=a*gn(vec3(u*float(f),z+float(i)*3.7),f); f*=2; a*=.5; } return s; }
float tr(vec2 u,int f,int o,float z){ float s=0.,a=.5; for(int i=0;i<o;i++){ float n=1.-abs(gn(vec3(u*float(f),z+float(i)*2.9),f))*2.; s+=a*n*n; f*=2; a*=.5; } return s; }
void main(){ vec2 w=vec2(tf(vUv,3,3,11.),tf(vUv,3,3,23.))*.12; gl_FragColor=vec4(clamp(tf(vUv+w,4,6,1.)*1.25+.5,0.,1.),clamp(tr(vUv+w,4,5,5.)*.95,0.,1.),clamp(tf(vUv,16,3,31.)*1.5+.5,0.,1.),clamp(tf(vUv,24,3,47.)*1.4+.5,0.,1.)); }`;
// Nebula river painted over the full sphere. R teal body, G violet veil, B hot filaments, A dust lanes
const NEB_FS = `varying vec2 vUv; uniform vec3 uBand; ${NOISE}
void main(){ float az=(vUv.x-.5)*6.2831853,el=(vUv.y-.5)*3.1415927; vec3 d=vec3(cos(el)*cos(az),sin(el),cos(el)*sin(az));
 vec3 w=vec3(fbm(d*1.7+3.,4),fbm(d*1.7+19.,4),fbm(d*1.7+37.,4)); vec3 q=d+w*.62; float s=dot(q,uBand);
 float along=fbm(d*1.25+61.,3), wide=.17+.16*along;
 vec3 qq=q+vec3(fbm(q*3.3+13.,4),fbm(q*3.3+43.,4),fbm(q*3.3+83.,4))*.30;
 float big=fbm(qq*2.4+5.,6)+.5, fine=rid(qq*3.0+9.,7), thin=rid(qq*7.5+w*3.,5);
 float core=exp(-pow(abs(s)/(wide*.42),1.6)), body=exp(-pow(abs(s+.03)/(wide*1.0),2.)), veil=exp(-pow(abs(s-.20-.24*along)/(wide*1.15),2.));
 float cl=smoothstep(.34,.80,big);
 float teal=body*(.05+1.25*cl)*(.25+1.5*fine*fine)+.012*smoothstep(.5,.9,big);
 float vb=smoothstep(.40,.86,fbm(qq*2.9+71.,6)+.5);
 float vio=veil*(.03+1.15*vb)*(.35+1.1*rid(qq*2.7+33.,6))+body*.30*(1.-cl)*fine+.010*smoothstep(.5,.9,fbm(d*2.2+90.,4)+.5);
 float rose=core*(pow(fine,2.6)*1.9+pow(thin,3.)*1.1)*(.20+1.4*smoothstep(-.08,.26,along+w.y*.7))+veil*pow(fine,4.)*vb*1.2;
 float dust=clamp(smoothstep(.40,.74,rid(qq*2.1+51.,6)+.22*thin-.12*fine)*exp(-pow(abs(s+.02)/(wide*.9),2.))*1.05,0.,1.);
 gl_FragColor=vec4(sqrt(clamp(vec3(teal,vio,rose)*.5,0.,1.)),clamp(dust,0.,1.)); }`;
// The ringed moon as an impostor, premultiplied alpha. Square covers +-2.6 radii
const MOON_FS = `varying vec2 vUv; uniform float uPix; ${NOISE}
const vec3 L=vec3(-.72,.50,.36); const vec3 NR=vec3(-.335,.872,.357);
float crat(vec3 p,float f,float sz){ vec3 id; float c=cell(p*f,id); float r=sz*(.35+.65*id.z)*step(id.x,.8); float x=c/max(r,.01); return x<1.6?(smoothstep(1.,.55,x)*-1.+exp(-(((x-1.05)*5.)*((x-1.05)*5.)))*.7)*r:0.; }
float hgt(vec3 p){ float q=smoothstep(-.12,.2,fbm(p*1.1+23.,3)); return fbm(p*2.6,7)*.30+(crat(p,1.7,.34)*.34+crat(p+3.,4.2,.32)*.18+crat(p+9.,11.,.34)*.085+crat(p+17.,25.,.36)*.045)*(.25+.75*q); }
vec2 ring(float r){ float a=smoothstep(1.42,1.5,r)*smoothstep(2.46,2.38,r); float b=gn(vec3(r*9.,3.,1.),0)*.7+gn(vec3(r*31.,7.,2.),0)*.5+gn(vec3(r*90.,1.,5.),0)*.35; float gap=smoothstep(.0,.03,abs(r-2.03)-.028)*smoothstep(0.,.02,abs(r-1.71)-.010); return vec2(a*gap*clamp(.52+b*.9,.05,1.),.7+b*.5); }
void main(){ vec2 p=(vUv*2.-1.)*2.6; float r=length(p); vec3 l=normalize(L),nr=normalize(NR); vec4 o=vec4(0.);
 float z=-(dot(p,nr.xy))/nr.z; vec3 Q=vec3(p,z); float rr=length(Q); vec2 rg=ring(rr); float ql=dot(Q,l); float sh=ql<0.?smoothstep(.96,1.03,length(Q-l*ql)):1.;
 float fwd=pow(max(.5+.5*dot(normalize(Q+1e-4),normalize(vec3(l.xy,0.))),0.),2.);
 vec4 R=vec4(mix(vec3(.80,.72,.66),vec3(.72,.86,1.),smoothstep(1.5,2.4,rr))*rg.y*(.35+.75*fwd)*(sh*.95+.05),1.)*rg.x*.92;
 if(r<1.02){ float a=smoothstep(1.+uPix,1.-uPix,r); vec3 N=vec3(p,sqrt(max(0.,1.-min(r*r,1.)))); float ca=.4,cb=.3; vec3 P=vec3(N.x*cos(ca)-N.z*sin(ca),N.y,N.x*sin(ca)+N.z*cos(ca)); P=vec3(P.x,P.y*cos(cb)-P.z*sin(cb),P.y*sin(cb)+P.z*cos(cb))+vec3(2.7,5.1,1.3);
  float h=hgt(P); vec3 e=vec3(.012,0.,0.); vec3 g=vec3(hgt(P+e.xyy)-h,hgt(P+e.yxy)-h,hgt(P+e.yyx)-h)/.012; vec3 gb=g; gb=vec3(g.x,g.y*cos(cb)+g.z*sin(cb),-g.y*sin(cb)+g.z*cos(cb)); gb=vec3(gb.x*cos(ca)+gb.z*sin(ca),gb.y,-gb.x*sin(ca)+gb.z*cos(ca)); vec3 n=normalize(N-(gb-N*dot(gb,N))*.62);
  float mare=smoothstep(-.02,.24,fbm(P*1.35+4.,5)); float vein=pow(rid(P*2.6+7.,4),4.);
  float nl=dot(n,l), day=smoothstep(-.05,.35,dot(N,l)); float df=max(nl,0.)*.92+.05*day;
  vec3 alb=mix(vec3(.96,.93,.88),vec3(.33,.39,.54),mare*.9)*(.82+.5*fbm(P*9.,4)); alb=mix(alb,vec3(.55,.85,.95),vein*.35);
  float t=-dot(N,nr)/dot(l,nr); vec3 S=N+l*t; float rs=t>0.?ring(length(S)).x:0.;
  vec3 c=alb*df*(1.-rs*.72)*1.25; float fr=pow(max(1.-N.z,0.),3.); c+=vec3(.13,.30,.46)*(1.-day)*(.045+.05*mare)+vec3(.45,.68,1.)*fr*(.10+.75*max(dot(N,l),0.)); // earthshine, thin air on the limb
  vec4 B=vec4(c,1.)*a; o=R*(z>0.?0.:1.); o=B+o*(1.-B.a); if(z>0.) o=R+o*(1.-R.a);
 } else o=R;
 gl_FragColor=vec4(o.rgb*.5,o.a); }`;

// ---------------------------------------------------------------- live shaders
const SKY_VS = 'varying highp vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=vec4(p.xy,p.w*.999995,p.w); }';
const SKY_U = /* glsl */`
uniform sampler2D tNeb,tNoise,tMoon; uniform vec3 uN1,uN2,uN3,uZen,uHalo,uCloudC,uSeaA,uSeaB,uMoonR,uMoonU,uM2,uM2R,uM2U; uniform highp vec3 uRiftD,uRiftR,uRiftU; uniform vec4 uSkyP; uniform highp vec4 uBolt[2]; uniform highp vec2 uSeaP; uniform float uMoonExt;
vec3 vwNebulaL(vec3 d,float lod){ vec4 n=textureLod(tNeb,vec2(atan(d.z,d.x)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),lod); n.rgb*=n.rgb*2.; float sw=.92+.08*sin(uTime*.13+d.x*5.); return (n.r*uN1*sw+n.g*uN2+n.b*uN3)*(1.-.82*n.a)*uSkyP.x; }
vec3 vwNebula(vec3 d){ return vwNebulaL(d,0.); }
// the air at the horizon: whatever the sky is doing above that bearing, blurred and dimmed. Sky, cloud sea and far land all sink into this one colour, so no edge can show
vec3 vwHaze(vec3 d){ vec3 b=normalize(vec3(d.x,.17,d.z)); float m=max(dot(b,uMoonPos),0.); return uZen*1.7+vwNebulaL(b,5.)*.36+uCloudC*.35+uHalo*(pow(m,5.)*.10+.012)*uSkyP.y+(uDay.x>0.?vwDay(b)*uDay.x*.85:vec3(0.)); }
vec3 vwMoonDisc(vec3 c,vec3 d){ float m=dot(d,uMoonPos); if(m>.6){ vec2 p=vec2(dot(d,uMoonR),dot(d,uMoonU))/(m*uMoonExt); if(max(abs(p.x),abs(p.y))<1.){ vec4 t=textureLod(tMoon,p*.5+.5,0.); c=c*(1.-t.a)+t.rgb*2.*uSkyP.y*vec3(.66,.72,.80); } } return c; }
// the crack in the sky. x,y are angular offsets from the gate axis. It grows in stages the player can read: .15 a thread, .3 a lit seam, .5 side branches, .7 a wound that bleeds light, 1 the sky is open.
// vwRiftDark gives how much of the ordinary sky it swallows, so the light always sits in a darker bruise
float vwRiftDark(vec3 d){ float f=dot(d,uRiftD); if(f<.15) return 0.; vec2 q=vec2(dot(d,uRiftR),dot(d,uRiftU))/f; float R=clamp(uRift,0.,1.); return R*(.45+.43*R)*exp(-length(vec2(q.x*(2.6-1.2*R),(q.y-.28)*.95))*2.1); }
vec3 vwRiftSky(vec3 d){ float f=dot(d,uRiftD), vis=max(uSeaP.y,smoothstep(0.,.3,uRift)); if(f<.15||vis<.01) return vec3(0.); highp vec2 q=vec2(dot(d,uRiftR),dot(d,uRiftU))/f; float R=clamp(uRift,0.,1.);
 float y=q.y, len=.26+.80*R; float tp=smoothstep(-.20-.1*R,.05,y)*smoothstep(len,len*.25,y);
 float j1=texture(tNoise,vec2(y*.42,.13)).r-.5,j2=texture(tNoise,vec2(y*1.9,.57)).r-.5,j3=texture(tNoise,vec2(y*.9+.3,uTime*.012)).g-.4;
 float x=q.x-(j1*.34+j2*.085)*smoothstep(-.1,.35,y+.1)-j3*.02*R; float ax=abs(x);
 float w=(.0008+.010*R+.034*R*R*R)*tp*(.45+1.3*abs(j2+j1)*1.6)+1e-4;
 float flick=.86+.14*sin(uTime*7.3+y*21.)*sin(uTime*3.1);
 float core=smoothstep(w*1.25,w*.35,ax)*tp;
 vec3 edge=vec3(exp(-abs(ax-w*1.05)/(w*.32+.0011)),exp(-abs(ax-w*1.30)/(w*.32+.0011)),exp(-abs(ax-w*1.62)/(w*.36+.0013)))*tp;
 // side branches tear outward from the seam once it is half open
 float br=0.; if(R>.28){ float g=smoothstep(.28,.62,R); for(int i=0;i<4;i++){ float fi=float(i), sd=i%2==0?1.:-1., y0=.10+.135*fi, u=x*sd; float zz=(texture(tNoise,vec2(u*1.7+fi*.31,.29+fi*.17)).r-.5)*.16*smoothstep(0.,.10,u); float ln=(.16+.10*fract(fi*.618+.3))*g*(.55+.75*R); float t=u/ln; if(t>0.&&t<1.){ float dy=abs(y-y0-u*(.55+.25*sin(fi*2.4))-zz); float bw=(.0012+.0075*R*R)*(1.-t); br+=(smoothstep(bw*1.6,bw*.4,dy)*2.6+exp(-dy/(bw*2.5+.004))*.34)*(1.-t)*smoothstep(0.,.15,t+.1); } } br*=g; }
 float g1=exp(-ax/(.007+.026*R))*tp,g2=exp(-length(vec2(q.x,(y-.25)*.55))*(7.-2.6*R));
 vec2 fu=vec2(q.x*1.7+y*.25,y*.55-uTime*.006); float n=texture(tNoise,fu).g,n2=texture(tNoise,fu*2.3+.31+vec2(uTime*.004,0.)).g; float fil=pow(clamp(n*.62+n2*.55,0.,1.),9.)*exp(-ax*(9.-5.*R))*smoothstep(-.3,.1,y)*smoothstep(1.35,.4,y);
 vec3 deep=uRiftCol*vec3(.62,.42,.95);
 // inside the wound another sky shows: hot at the lips, deep and starry in the middle
 float mid=smoothstep(w*.85,w*.10,ax)*smoothstep(.55,1.,R); vec3 inn=mix(vec3(1.05,.92,1.25),mix(vec3(.10,.34,.62),vec3(.62,.26,.75),n)*(.35+1.5*n2*n2),mid*.80);
 vec3 c=inn*core*(1.5*(.35+.65*smoothstep(.40,.62,j3+.5))+7.*R)*flick+edge*vec3(1.1,.75,1.5)*(.10+2.6*R)+uRiftCol*br*(.9+1.6*R)*flick+deep*(g1*(.20+1.5*R)+g2*(.03+.075*R)*flick)+mix(deep,vec3(.16,.62,1.05),n2*n2)*fil*(.2+3.4*R);
 if(R>.5){ float k=(R-.5)*2.; float rl=length(q-vec2(0.,.18)); for(int i=0;i<2;i++){ float ph=fract(uTime*.11+float(i)*.5); float rr=ph*1.7; float b=exp(-abs(rl-rr)*(40.-14.*ph))*smoothstep(0.,.08,ph)*(1.-ph)*(1.-ph); c+=mix(uRiftCol,vec3(.6,.9,1.2),ph)*b*k*1.3*pow(clamp(n*1.3,0.,1.),2.5); } }
 return c*vis; }
`;
const DOME_FS = common => `varying highp vec3 vD; ${common} ${SKY_U}
void main(){ highp vec3 d=normalize(vD); float up=max(d.y,0.);
 float m=max(dot(d,uMoonPos),0.);
 vec3 haze=vwHaze(d), c=mix(haze,uZen*(1.6-1.1*up)+vwNebula(d),smoothstep(0.,.21,d.y)); float bruise=1.-vwRiftDark(d); c*=bruise; haze*=bruise;
 // small companion moon: a thin crescent
 float m2=dot(d,uM2); if(m2>.985){ vec2 p=vec2(dot(d,uM2R),dot(d,uM2U))/(m2*.043); float r=length(p); if(r<1.06){ float a=smoothstep(1.03,.97,r); vec3 N=vec3(p,sqrt(max(0.,1.-r*r))); float l=max(dot(N,normalize(vec3(-.80,.30,.18))),0.); float t=textureLod(tNoise,N.xy*.33+.2,0.).r; c=mix(c,(vec3(1.05,.78,.70)*l*(.55+.8*t)*1.3+vec3(.03,.04,.07)*(.5+t)+vec3(.5,.4,.55)*pow(max(1.-N.z,0.),3.)*l)*uSkyP.y,a); } }
 c=vwMoonDisc(c,d)*bruise;
 c+=uHalo*(pow(m,260.)*.20+pow(m,60.)*.17+pow(m,11.)*.07)*uSkyP.y;
 // high cloud streaks, silver near the moon
 highp vec2 q=d.xz/(up+.24); q=mat2(.86,.5,-.5,.86)*q; float n1=texture(tNoise,q*vec2(.075,.26)+vec2(uTime*.0016,0.)).r, n2=texture(tNoise,q*vec2(.19,.70)-vec2(uTime*.0024,.1)).r;
 float cl=smoothstep(.40,.80,n1*.66+n2*.40)*uSkyP.z*smoothstep(.02,.20,d.y); c=mix(c,uCloudC*bruise*(.55+.7*n2)+uHalo*(pow(m,14.)*1.1+pow(m,90.)*1.3)*(.4+n2),cl*.78);
 highp float D=1300.;
 if(d.y<.0){ // cloud sea far below: two drifting layers with moonlit relief and slow lightning
  highp float T=min((uSeaP.x-min(cameraPosition.y,1e4))/min(d.y,-.0015),4200.); highp vec2 s=cameraPosition.xz+d.xz*T; highp float t=uTime;
  float a=texture(tNoise,s*.00145+vec2(t*.0011,t*.0004)).r, b=texture(tNoise,s*.0052-vec2(t*.0009,-t*.0016)).r, a2=texture(tNoise,(s+uMoonPos.xz*46.)*.00145+vec2(t*.0011,t*.0004)).r, b2=texture(tNoise,(s+uMoonPos.xz*13.)*.0052-vec2(t*.0009,-t*.0016)).r;
  float e3=texture(tNoise,s*.0137+vec2(t*.002,0.)).g; float h=a*.66+b*.27+e3*.11, rl=clamp(.40+(h-(a2*.66+b2*.27+.05))*6.5,0.,1.8); float tops=smoothstep(.36,.66,h); { float hz=exp(-T*.00075); tops=mix(.42,tops,hz); rl=mix(.7,rl,hz); }
  vec3 sc=mix(uSeaA,uSeaB,tops*rl)+uHalo*pow(m,6.)*tops*rl*.35;
  for(int i=0;i<2;i++){ highp vec2 e=s-uBolt[i].xy; float g=exp(-min(dot(e,e)*uBolt[i].z,30.)); sc+=vec3(.62,.50,1.25)*uBolt[i].w*g*(.25+1.5*(1.-tops)+.6*b); }
  sc+=haze*tops*rl*.55*smoothstep(-.55,-.04,d.y); c=mix(sc,c,smoothstep(-.125,-.002,d.y)); D=max(1300.*smoothstep(-.06,0.,d.y),min(T,1300.)); }
 // low banks of cloud lying across the horizon, in front of the line where sky and sea meet
 if(abs(d.y)<.15&&uSeaP.y>.5){ vec2 az=normalize(d.xz); float b1=texture(tNoise,az*.47+vec2(uTime*.0005,.13)).r, b2=texture(tNoise,az*1.31+vec2(.4-uTime*.0008,d.y*1.9)).r, b3=texture(tNoise,az*2.9+vec2(uTime*.001,d.y*6.)).g; float puff=b2*.7+b3*.3;
  for(int i=0;i<2;i++){ float fi=float(i), h=mix(b1,1.-b1,fi)+(b2-.5)*.35, top=mix(-.004,-.030,fi)+mix(.115,.075,fi)*smoothstep(.36,.80,h), k=smoothstep(top+.004,top-.030,d.y+(puff-.5)*.055), low=smoothstep(mix(-.075,-.12,fi),-.012,d.y);
   float crest=smoothstep(top-.075,top-.006,d.y+(puff-.5)*.05); c=mix(c,haze*mix(.50,.42,fi)+(haze*1.15+uHalo*pow(m,5.)*.55*uSkyP.y*bruise)*crest*(.35+.9*puff),k*low*mix(.62,.55,fi)); } }
 highp vec3 P=cameraPosition+d*D; float f=1.-exp(-min(vwFogOD(P,cameraPosition)*mix(1.,.42,smoothstep(0.,-.05,d.y)),9.));
 c=c*(1.-f)+vwFogColor(d)*f+vwFogGlow(d,D,cameraPosition);
 c+=vwRiftSky(d)*(1.-f*.94);
 gl_FragColor=vec4(min(c,vec3(24.)),0.); }`;  // alpha 0 = open sky, read by the light shafts in post.js

export async function init(G) {
  const r = G.renderer, U = G.U, L = G.layout, hi = G.quality.name === 'high', V3 = THREE.Vector3, V4 = THREE.Vector4, C3 = THREE.Color, u = v => ({ value: v });
  const DEG = Math.PI / 180, dirOf = (az, el, out = new V3()) => out.set(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG)); // az 0 = -Z, positive = right
  // ---- load-time painting
  const half = !!(r.getContext().getExtension('EXT_color_buffer_float') || r.getContext().getExtension('EXT_color_buffer_half_float'));
  const bcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  function bake(frag, w, h, uniforms, o = {}) {
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: o.mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: !!o.mips, wrapS: o.wrap || THREE.ClampToEdgeWrapping, wrapT: o.wrapT || THREE.ClampToEdgeWrapping });
    const m = new THREE.ShaderMaterial({ vertexShader: BAKE_VS, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending }), q = new THREE.Mesh(bg, m); q.frustumCulled = false; const s = new THREE.Scene(); s.add(q);
    r.setRenderTarget(rt); r.render(s, bcam); r.setRenderTarget(null); m.dispose(); return rt.texture;
  }
  const bandN = new V3().crossVectors(dirOf(-62, 4), dirOf(48, 52)).normalize();
  const tNoise = bake(TILE_FS, 512, 512, {}, { mips: true, wrap: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), tNeb = bake(NEB_FS, hi ? 2048 : 1024, hi ? 1024 : 512, { uBand: u(bandN) }, { wrap: THREE.RepeatWrapping, mips: true }), ms = hi ? 1024 : 512, tMoon = bake(MOON_FS, ms, ms, { uPix: u(2.6 / ms * 2) });
  tNoise.anisotropy = 4;
  // ---- directions
  const MOON_AZ = -27, MOON_EL = 23, MOON_R = 7.6 * DEG, moonPos = dirOf(MOON_AZ, MOON_EL), sunPos = moonPos.clone(), M2 = dirOf(24, 37), up = new V3(0, 1, 0);
  U.uMoonPos.value.copy(moonPos); dirOf(MOON_AZ - 6, 41, U.uMoonDir.value);
  const basis = (d, roll = 0) => { const R = new V3().crossVectors(d, up).normalize(), Up = new V3().crossVectors(R, d); const c = Math.cos(roll), s = Math.sin(roll); return [R.clone().multiplyScalar(c).addScaledVector(Up, s), Up.clone().multiplyScalar(c).addScaledVector(R, -s)]; };
  const [mR, mU] = basis(moonPos, 0), [m2R, m2U] = basis(M2), riftD = new V3(0, 0.3, -1).normalize(), riftR = new V3(1, 0, 0), riftU = new V3(0, 1, 0), riftGlowDir = new V3();
  // ---- shared sky uniforms (safe to spread into another material that wants to reflect this sky, together with G.mat.commonUniforms())
  const S = { tNeb: u(tNeb), tNoise: u(tNoise), tMoon: u(tMoon), uN1: u(new C3()), uN2: u(new C3()), uN3: u(new C3()), uZen: u(new C3()), uHalo: u(new C3()), uCloudC: u(new C3()), uSeaA: u(new C3()), uSeaB: u(new C3()), uMoonR: u(mR), uMoonU: u(mU), uM2: u(M2), uM2R: u(m2R), uM2U: u(m2U), uRiftD: u(riftD), uRiftR: u(riftR), uRiftU: u(riftU), uSkyP: u(new V4(1, 1, 1, 1)), uBolt: u([new V4(0, 0, 1e-4, 0), new V4(0, 0, 1e-4, 0)]), uSeaP: u(new THREE.Vector2(-46, 0)), uMoonExt: u(Math.tan(MOON_R) * 2.6) };
  const A1 = u(new C3()), A2 = u(new C3()), uSil = u(1), uPx = u(1), common = G.mat.GLSL_COMMON, CU = G.mat.commonUniforms();
  // ---- dome. Drawn after everything opaque so covered pixels cost nothing
  const dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: DOME_FS(common), uniforms: { ...CU, ...S }, side: THREE.BackSide, depthWrite: false, toneMapped: false }));
  dome.frustumCulled = false; dome.renderOrder = 1000; dome.name = 'sky'; G.scene.add(dome); G.scene.background = null; let pts;
  // ---- stars: real points, so they stay needle sharp at any internal resolution
  {
    const n = hi ? 5600 : 3400, p = new Float32Array(n * 3), a = new Float32Array(n * 4), R = rng(77), v = new V3(), w = new V3(); let i = 0;
    while (i < n) { const z = R() * 2 - 1, t = R() * 6.2832, q = Math.sqrt(1 - z * z); v.set(q * Math.cos(t), z, q * Math.sin(t)); if (i > n * 0.45) { v.addScaledVector(bandN, -v.dot(bandN) * (0.72 + 0.2 * R())).normalize(); } if (v.y < -0.08) continue; w.copy(v); const mag = Math.pow(R(), 14); p.set([w.x, w.y, w.z], i * 3); a.set([1.05 + mag * 2.3 + R() * 0.35, R(), R(), 0.09 + 0.45 * Math.pow(R(), 4) + mag * 2.4], i * 4); i++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 4));
    const m = new THREE.ShaderMaterial({ uniforms: { ...CU, uSkyP: S.uSkyP, uPx, uCosM: u(Math.cos(MOON_R * 1.0)) }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false,
      vertexShader: `attribute vec4 a; uniform float uPx,uCosM; uniform vec4 uSkyP; varying vec3 vC; ${common}
      void main(){ vec3 d=normalize(position); vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.); gl_Position=vec4(p.xy,p.w*.99999,p.w);
       float tw=1.+.55*sin(uTime*(1.2+a.z*4.5)+a.z*40.)*smoothstep(.9,.1,d.y)*step(.25,a.y); vec3 t=mix(vec3(1.,.66,.42),mix(vec3(1.,.95,.9),vec3(.55,.74,1.25),smoothstep(.35,.9,a.y)),smoothstep(.0,.35,a.y));
       float ex=exp(-min(vwFogOD(cameraPosition+d*1300.,cameraPosition),20.)); vC=t*a.w*tw*ex*uSkyP.w*smoothstep(.02,.20,d.y)*step(dot(d,uMoonPos),uCosM)*(1.-.6*pow(max(dot(d,uMoonPos),0.),30.)); gl_PointSize=a.x*uPx*(1.+.12*(tw-1.)); }`,
      fragmentShader: 'varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=dot(q,q); gl_FragColor=vec4(vC*(max(0.,1.-r)*.35+2.*max(0.,1.-r*3.2)),0.); }' });
    pts = new THREE.Points(g, m); pts.name = 'stars'; pts.frustumCulled = false; pts.renderOrder = -1000; G.scene.add(pts);
  }
  // ---- aurora: two real curtains with folds, additive
  let aurora; {
    const NX = 110, NY = 5, pos = [], uv = [], idx = []; for (let c = 0; c < 2; c++) { const b = pos.length / 3; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { pos.push(i / NX, j / NY, c); uv.push(0, 0); } for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const q = b + j * (NX + 1) + i; idx.push(q, q + 1, q + NX + 1, q + 1, q + NX + 2, q + NX + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    aurora = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...CU, tNoise: S.tNoise, uA1: A1, uA2: A2 }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false,
      vertexShader: `varying vec4 vA; varying float vX; ${common}
      void main(){ float s=position.x,c=position.z,t=uTime*.05+c*9.; float az=mix(-1.75,1.55,s)+c*.35+.085*sin(s*17.+t*1.7)+.03*sin(s*41.-t*2.6)+.10*sin(s*7.-t); float el=.30+c*.16+.10*sin(s*6.3+t+c*2.)+.045*sin(s*15.-t*1.4); float h=(.20+.10*sin(s*9.+t*.8+c))*(1.+.3*c); el+=position.y*h; az+=position.y*.10;
       vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el)); vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.); gl_Position=vec4(p.xy,p.w*.99998,p.w);
       float ex=exp(-min(vwFogOD(cameraPosition+d*1300.,cameraPosition),20.)); vA=vec4(s,position.y,c,ex*smoothstep(0.,.14,s)*smoothstep(1.,.86,s)*(1.-c*.35)); vX=s*3.2; }`,
      fragmentShader: `uniform sampler2D tNoise; uniform vec3 uA1,uA2; uniform highp float uTime; varying vec4 vA; varying float vX;
      void main(){ float y=vA.y; float k=texture(tNoise,vec2(vX*1.9+uTime*.006,vA.z*.37+uTime*.010)).b, k2=texture(tNoise,vec2(vX*.55-uTime*.004,.71+vA.z*.3)).r; float str=smoothstep(.22,.9,k*.6+k2*.55); float top=.35+.65*k;
       float prof=smoothstep(0.,.13,y)*exp(-y*(2.2+2.6*(1.-k)))*smoothstep(1.,.55,y); vec3 c=mix(uA1,uA2,smoothstep(.04,.62,y)); c+=uA1*exp(-(((y-.11)*11.)*((y-.11)*11.)))*.35; gl_FragColor=vec4(c*prof*str*top*vA.w*1.15*smoothstep(.25,.6,k2),0.); }` }));
    aurora.frustumCulled = false; aurora.renderOrder = -999; G.scene.add(aurora);
  }
  // ---- far silhouettes: one merged mesh, world static, real parallax
  const far = new THREE.Group(), farMat = new THREE.ShaderMaterial({ uniforms: { ...CU, ...S, uSil }, toneMapped: false,
    vertexShader: 'attribute vec4 aGlow; attribute vec3 aCap; varying vec3 vK; varying highp vec3 vP; varying vec3 vN; varying vec4 vG; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; vN=normal; vG=aGlow; vK=aCap; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: `varying highp vec3 vP; varying vec3 vN; varying vec3 vK; varying vec4 vG; uniform float uSil; ${common} ${SKY_U}
    void main(){ highp vec3 r=vP-cameraPosition; highp float d=length(r); vec3 v=r/d; vec3 n=normalize(vN); if(dot(n,v)>0.) n=-n; vec2 uv=vec2(atan(vN.z,vN.x)*.6+vP.x*.004,vP.y*.0065); float t=texture(tNoise,uv*vec2(1.6,.45)).g, st=texture(tNoise,uv*vec2(.3,2.1)+.37).g, t2=texture(tNoise,vec2(vP.x-vP.z,vP.y)*.021).a;
     n=normalize(n+vec3(t-.5,(st-.45)*.7,t2-.5)*.75); float cav=mix(1.,smoothstep(.1,.7,t),.6);
     vec3 c=(mix(uGndAmb,uSkyAmb,n.y*.5+.5)*.12+uMoonCol*(max(dot(n,uMoonDir),0.)*.085+pow(max(1.-max(dot(n,-v),0.),0.),4.)*max(0.,.2+dot(v,uMoonPos))*.16))*cav*.8;
     float ev=.45+.8*t; if(vK.z>0.){ highp vec2 q=(vP.xz-vK.xy)*vK.z; float rr=length(q), a=atan(q.y,q.x)*mix(44.,88.,step(.5,rr))+t2*2.+sin(rr*9.+vK.x)*.8, ax=clamp(1.4-fwidth(a)*.7,0.,1.)*smoothstep(.99,.80,rr); float gill=mix(.5,pow(max(.5+.5*sin(a),0.),1.6),ax); // gills run out from the stem, the light gathers at the heart and along the lip
      ev=mix(ev,(.16+1.5*exp(-rr*3.4)+.85*smoothstep(.72,1.02,rr))*(.30+1.25*gill)*(.55+.9*st),smoothstep(.15,-.25,vN.y)); }
     float tw=.75+.25*sin(uTime*.7+vP.x*.05+vP.y*.09), sp=texture(tNoise,vec2(vP.x+vP.z,vP.y*1.2)*.0105).a; c+=vG.rgb*uGlow*(vG.a*ev+(1.-vG.a)*(smoothstep(.71,.82,sp)*4.*smoothstep(.45,.7,t2)+.05*smoothstep(.3,.7,st)*max(vN.y,0.)))*tw; c+=uRiftCol*uRift*pow(max(0.,dot(n,normalize(vec3(0.,150.,-660.)-vP))),1.5)*.10*cav;
     float f=1.-exp(-min(vwFogOD(vP,cameraPosition)*uSil,9.)); f=max(max(f,1.-exp(-d*.0023)),.8*smoothstep(26.,-40.,vP.y)); gl_FragColor=vec4(c*(1.-f)+mix(vwFogColor(v),vwHaze(v)*(1.-vwRiftDark(v)),.6*uSeaP.y)*f,smoothstep(-42.,2.,vP.y+(texture(tNoise,(vP.xz+vP.yy*.4)*.006+uTime*.0006).r-.5)*40.)); }`, transparent: true });
  far.name = 'far'; for (const g of farGeometry(hi)) { const m = new THREE.Mesh(g, farMat); m.name = 'far-land'; m.renderOrder = -1001; m.matrixAutoUpdate = false; m.userData.reflect = false; far.add(m); } G.scene.add(far); // in four regions, so what lies behind the lens is not drawn
  // ---- moon light with one texel-snapped shadow map
  const moonMap = n => { const m = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat, generateMipmaps: false }), d = m.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType); d.name = 'moon.shadowMap'; d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return m; }; // as three builds it for PCF, but the colour nobody reads takes one byte instead of four: 7 MB less, and a lighter tile on the phone
  const sun = new THREE.DirectionalLight(0xffffff, 3); const SR = G.quality.name === 'low' ? 24 : 30; { const s = sun.shadow; sun.castShadow = true; s.mapSize.set(G.quality.shadow, G.quality.shadow); const c = s.camera; c.left = c.bottom = -SR; c.right = c.top = SR; c.near = 1; c.far = 190; s.bias = -0.0006; s.normalBias = 0.045; s.radius = 2.2; s.map = moonMap(G.quality.shadow); }
  G.scene.add(sun, sun.target); U.uShadow.value.w = SR;
  const lx = new V3(), ly = new V3(), ctr = new V3(), fw = new V3(); const homeDir = U.uMoonDir.value.clone(), lastDir = new V3(), turn = () => { const d = U.uMoonDir.value; if (lastDir.distanceToSquared(d) < 1e-9) return; lastDir.copy(d); lx.crossVectors(up, d).normalize(); ly.crossVectors(d, lx).normalize(); }; turn();
  // The map is redrawn every frame only while the hero is really moving. Otherwise every other frame, on the frames the water mirror rests (water.js), which keeps frame times even.
  r.shadowMap.autoUpdate = false; const shHero = new V3(1e6, 0, 0), shCam = new V3(1e6, 0, 0), shStat = { drawn: 0, skipped: 0 };
  function placeSun() {
    const P0 = G.player?.pos || G.camera.position, step = P0.distanceTo(shHero) / Math.max(G.dt || 0.016, 0.004), jump = shCam.distanceToSquared(G.camera.position) > 9; shHero.copy(P0);
    if (!jump && step < 1.6 && !(G.frame & 1)) { shStat.skipped++; return; } shCam.copy(G.camera.position); r.shadowMap.needsUpdate = true; shStat.drawn++;
    const P = G.player?.pos, cam = G.camera; cam.getWorldDirection(fw); const near = P && P.distanceToSquared(cam.position) < 1600; ctr.copy(near ? P : cam.position); fw.y = 0; fw.normalize(); ctr.addScaledVector(fw, near ? 13 : 20);
    const tx = 2 * SR / sun.shadow.mapSize.x, a = ctr.dot(lx), b = ctr.dot(ly); ctr.addScaledVector(lx, Math.round(a / tx) * tx - a).addScaledVector(ly, Math.round(b / tx) * tx - b); // whole texels only, so edges never swim
    sun.target.position.copy(ctr); sun.position.copy(ctr).addScaledVector(U.uMoonDir.value, 110); U.uShadow.value.set(ctr.x, ctr.y, ctr.z, SR);
  }
  // ---- lamps: the four that matter most to the eye go to the shaders
  const lamps = new Map(), best = [null, null, null, null], rank = [0, 0, 0, 0];
  function lamp(id, o) { if (!o) { lamps.delete(id); return; } let l = lamps.get(id); if (!l) lamps.set(id, l = { x: 0, y: 0, z: 0, r: 12, k: 1, color: [1, 0.8, 0.5] }); Object.assign(l, o); return l; }
  function placeLamps(c) {
    best.fill(null); rank.fill(0); for (const l of lamps.values()) { if (!(l.k > 0.002)) continue; const d = Math.hypot(l.x - c.x, l.y - c.y, l.z - c.z), v = l.k * l.r / (l.r * 0.6 + Math.max(0, d - l.r)); if (d > l.r + 260) continue; for (let i = 0; i < 4; i++) if (v > rank[i]) { for (let j = 3; j > i; j--) { rank[j] = rank[j - 1]; best[j] = best[j - 1]; } rank[i] = v; best[i] = l; break; } }
    let n = 0; for (; n < 4 && best[n]; n++) { const l = best[n]; U.uLampP.value[n].set(l.x, l.y, l.z, 1 / (l.r * l.r)); U.uLampC.value[n].setRGB(l.color[0] * l.k, l.color[1] * l.k, l.color[2] * l.k); } U.uLampN.value = n;
  }
  // ---- zone blending
  const keys = Object.keys(Z.fen), cur = {}, w = [1, 0, 0, 0, 0]; for (const k of keys) cur[k] = Z.fen[k].slice();
  const look = { con: 0.3, exposure: 1.5, bloom: 0.17, sat: 1.1, vig: 0.5, rays: 0.5, lift: cur.lift, gamma: cur.gamma, gain: cur.gain, sh: cur.sh, hi: cur.hi };
  function weights(p, o) {
    const z = p.z, a = smooth(-122, -140, z), b = smooth(-154, -176, z), c = Math.max(smooth(-372, -398, z), smooth(-340, -352, z) * smooth(2, 16, p.y)), d = smooth(-478, -500, z) * smooth(48, 58, p.y) + smooth(-560, -600, z) * (1 - smooth(48, 58, p.y));
    w[0] = 1 - a; w[1] = a * (1 - b); w[2] = b * (1 - c); w[3] = b * c * (1 - d); w[4] = b * c * d;
    if (o) { const i = ORDER.indexOf(o.name), k = clamp(o.k ?? 1); if (i >= 0) for (let j = 0; j < 5; j++) w[j] = w[j] * (1 - k) + (j === i ? k : 0); }
  }
  const col = (c, a) => c.setRGB(a[0], a[1], a[2]), v4 = (v, a) => v.set(a[0], a[1], a[2], a[3] ?? 0);
  const eachKey = (zones, order, ks, W) => { for (const k of ks) { const t = cur[k]; for (let i = 0; i < t.length; i++) { let s = 0; for (let j = 0; j < order.length; j++) if (W[j] > 0) s += W[j] * zones[order[j]][k][i]; t[i] = s; } } };
  let away = false, dawn = 0; // away: the eye is beyond the gate
  function apply() {
    if (away) { eachKey(api.realm.looks, api.realm.order, api.realm.keys, api.realm.w); api.realm.tune?.(cur); } else { eachKey(Z, ORDER, keys, w); if (dawn > 0) api.day?.tune(cur, dawn, w); }
    v4(U.uFog.value, cur.fog); v4(U.uMist.value, cur.mist); v4(U.uGobo.value, cur.gobo); col(U.uFogCol.value, cur.fogA); col(U.uFogCol2.value, cur.fogB); col(U.uSkyAmb.value, cur.ambS); col(U.uGndAmb.value, cur.ambG); col(U.uMoonCol.value, cur.moon);
    col(S.uN1.value, cur.n1); col(S.uN2.value, cur.n2); col(S.uN3.value, cur.n3); col(S.uZen.value, cur.zen); col(S.uHalo.value, cur.halo); col(S.uCloudC.value, cur.cloud); col(S.uSeaA.value, cur.seaA); col(S.uSeaB.value, cur.seaB); v4(S.uSkyP.value, cur.sky); col(A1.value, cur.aur1); col(A2.value, cur.aur2); col(U.uFillCol.value, cur.fill); uSil.value = cur.sil[0]; S.uSeaP.value.y = cur.crack[0];
    col(sun.color, cur.moon); sun.intensity = cur.moonI[0]; for (const k of ['con', 'exposure', 'bloom', 'sat', 'vig', 'rays']) look[k] = cur[k][0]; look.knee = away ? cur.knee?.[0] ?? 0.5 : dawn > 0 ? 0.5 + 2.0 * smooth(0.15, 0.5, dawn) : 0.5;
    api.realm?.show(away); dome.visible = !away && !(dawn > 0.002 && api.day?.dome); aurora.visible = !away && cur.aur1[1] + cur.aur2[0] > 0.02; far.visible = !away && w[0] < 0.995; pts.visible = cur.sky[3] > 0.01; // the wood's own fog hides the far land completely
    if (away || dawn > 0) { U.uMoonPos.value.set(cur.pos[0], cur.pos[1], cur.pos[2]).normalize(); U.uMoonDir.value.set(cur.dir[0], cur.dir[1], cur.dir[2]).normalize(); moved = true; } else if (moved) { moved = false; U.uMoonPos.value.copy(moonPos); U.uMoonDir.value.copy(homeDir); U.uDay.value.set(0, 0, 0, 0); } if (api.day?.dome) api.day.dome.visible = !away && dawn > 0.002; sunPos.copy(U.uMoonPos.value); turn();
    const R = clamp(U.uRift.value); if (R > 0 && !away) { look.exposure *= 1 - 0.10 * R; look.bloom *= 1 - 0.48 * R; look.sat *= 1 + 0.06 * R; look.con = Math.min(0.62, look.con + 0.08 * R); }
  }
  let moved = false; cur.pos = moonPos.toArray(); cur.dir = homeDir.toArray();
  // ---- environment map per zone, painted from this very sky, swapped at the zone boundary while its strength dips
  const envs = {}, at = { gloam: [0, 2, 0], fen: [0, 0, -270], isles: [0, 34, -430], sanctum: [0, 64, -520] }; let pm = null; const es = new THREE.Scene(), ed = new THREE.Mesh(dome.geometry, dome.material), ep = new V3(); ed.frustumCulled = false; es.add(ed);
  const api = G.sky = { realm: null, day: null, override: null };
  /** paint a reflection map from a sky. All of them are the same size, another size would recompile every program */
  function paintEnv(name, material, pos) {
    const vo = U.uVolOn.value, n = U.uLampN.value; U.uVolOn.value = 0; try { pm ||= new THREE.PMREMGenerator(r); ed.material = material; const old = envs[name]; const rt = r.getRenderTarget(), t = pm.fromScene(es, 0, 0.1, 10, { size: 256, position: ep.set(...pos) }); envs[name] = t.texture; t.texture.userData.rt = t; old?.userData.rt?.dispose(); r.setRenderTarget(rt); } catch (e) { envs[name] = null; console.warn('[sky] environment skipped', name, e); } U.uVolOn.value = vo; U.uLampN.value = n; return envs[name];
  }
  function dropEnv(name) { const t = envs[name]; if (!t) return; delete envs[name]; if (G.scene.environment === t) { G.scene.environment = null; envName = ''; } t.userData.rt?.dispose(); }
  const homeEnv = k => { w.fill(0); w[ORDER.indexOf(k)] = 1; const d = dawn, a = away; dawn = 0; away = false; apply(); paintEnv(k, dome.material, at[k]); dawn = d; away = a; };
  for (const k of Object.keys(at)) homeEnv(k); pm?.dispose(); pm = null; r.setRenderTarget(null);
  let envName = '';
  function placeEnv() {
    if (away) { const n = api.realm.env(envs, paintEnv, apply); if (n && envs[n] && n !== envName) { envName = n; G.scene.environment = envs[n]; api.env = envs[n]; } G.scene.environmentIntensity = cur.env[0]; return; }
    if (dawn > 0.002 && api.day?.dome) { api.day.env(envs, paintEnv, dawn); if (envs.day && envName !== 'day' + api.day.count) { envName = 'day' + api.day.count; G.scene.environment = envs.day; api.env = envs.day; } G.scene.environmentIntensity = cur.env[0]; return; }
    let b = 0; for (let j = 1; j < 5; j++) if (w[j] > w[b]) b = j; const n = ORDER[b] === 'pass' ? 'gloam' : ORDER[b]; if (!envs[n] && at[n]) { homeEnv(n); weights(G.camera.position, api.override); apply(); } if (envs[n] && n !== envName) { envName = n; G.scene.environment = envs[n]; api.env = envs[n]; } G.scene.environmentIntensity = cur.env[0] * Math.min(1, 0.25 + 2.2 * Math.max(0, w[b] - 0.42)); }
  // ---- slow lightning inside the cloud sea
  const bolts = [{ t: 2, k: 0 }, { t: 5, k: 0 }], R = rng(5);
  function lightning(dt) { for (let i = 0; i < 2; i++) { const b = bolts[i], q = S.uBolt.value[i]; b.t -= dt; if (b.t < 0) { b.t = 2.2 + R() * 5; b.k = 1; b.a = 0; const an = (R() - 0.5) * 2.6, ds = 160 + R() * 620; q.x = G.camera.position.x + Math.sin(an) * ds; q.y = G.camera.position.z - Math.cos(an) * ds; q.z = 1 / (2 * (60 + R() * 90) ** 2); } if (b.k > 0) { b.a += dt; const a = b.a; b.k = a < 1.5 ? 1 : 0; q.w = cur.bolt[0] * 2.6 * (Math.exp(-(((a - 0.08) * 16) ** 2)) * 0.7 + Math.exp(-(((a - 0.34) * 9) ** 2)) + Math.exp(-Math.max(0, a - 0.34) * 4) * 0.35 * (a > 0.34 ? 1 : 0)); } else q.w = 0; } }
  const gate = new V3(L.GATE.x, L.GATE.y + 62, L.GATE.z);
  let dayP = null; Object.defineProperties(api, Object.getOwnPropertyDescriptors({
    sun, moonMap, dome, far, stars: pts, shadowStats: shStat, env: null, look, cur, weights: w, moonDir: sunPos, homeKeys: keys, uniforms: S, lamp, lamps, envs, paintEnv, dropEnv, dirOf, bake, common, homeDir,
    get away() { return away; },
    /** 0..1, the first morning. See docs/API2.md, section env */
    get dawn() { return dawn; }, set dawn(v) { v = clamp(+v || 0); if (v > 0 && !api.day) api.prepareDawn(); if (v > 0 && dawn === 0) sweep = 1; dawn = v; if (v === 0) { dropEnv('day'); envName = ''; } },
    /** fetches the morning, and at home also compiles its sky and paints its first reflection, so that nothing stops when it begins. Call it behind white or black */
    prepareDawn: () => (dayP ||= import('./dawn.js').then(m => m.createDawn(G, api, S)).then(d => { api.day = d; }).catch(e => { dayP = null; console.warn('[sky] no dawn', e); })).then(async () => {
      const d = api.day; if (!d || d.warm || away) return; d.warm = true; const v = d.dome.visible; try { d.dome.visible = true; await r.compileAsync(d.dome, G.camera, G.scene); ed.material = d.dome.material; await r.compileAsync(es, G.camera); d.env(envs, paintEnv, Math.max(dawn, 0.01)); } catch (e) { console.warn('[sky] dawn not warmed', e); } d.dome.visible = v; }),
    dawnCurve: t => { const K = [[0, 0], [8, 0.02], [34, 0.15], [62, 0.35], [80, 0.55], [103, 1]]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const u = Math.max(0, (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0])); return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * u; } return 1; },
    sunPos: (k, out = new V3()) => dirOf(18 + 16 * smooth(0.35, 1, k), -3 + 3.4 * smooth(0.1, 0.36, k) + 8 * Math.max(0, (k - 0.36) / 0.64), out),
    /** set by far/env.js: { looks, order, keys, w, weights(p, w), env(), tune(cur) } */
    setRealm(f) { for (const k of f.keys) if (!cur[k]) cur[k] = f.looks[f.order[0]][k].slice(); api.realm = f; },
    get riftAmount() { return U.uRift.value; }, set riftAmount(v) { U.uRift.value = v; }, zones: Z, riftDir: riftGlowDir,
    setZone(name, k = 1) { api.override = name ? { name, k } : null; },
    // For reflective materials: spread uniforms next to G.mat.commonUniforms() and put GLSL after G.mat.GLSL_COMMON, then call vwNebula(dir), vwMoonDisc(col, dir), vwRiftSky(dir)
    GLSL: SKY_U,
  })); let sweep = 0;
  // called by post.js right before the scene is drawn, after the camera has moved, so a cinematic cut never shows one frame of the old zone
  api.preRender = () => {
    const c = G.camera.position; G.camera.updateMatrixWorld(); away = !!api.realm && (G.stages ? G.stages.now !== 'home' : c.z < -950); if (away) api.realm.weights(c, api.realm.w); else weights(c, api.override); if (sweep) { sweep = 0; for (const k in at) dropEnv(k); } apply(); placeSun(); placeEnv(); placeLamps(c); uPx.value = Math.max(1, (G.post?.height || G.size.h) / 390);
    riftD.subVectors(gate, c); riftD.y += 0; riftD.normalize(); riftR.crossVectors(riftD, up).normalize(); riftU.crossVectors(riftR, riftD); riftGlowDir.copy(riftD).addScaledVector(riftU, 0.3).normalize();
    G.camera.getWorldDirection(fw); U.uFillPos.value.copy(c).addScaledVector(fw, -1.5); U.uFillPos.value.y += 2.2;
  };
  weights(G.camera.position); apply(); placeSun(); placeEnv();
  G.ev?.on('stage', e => { if (e.was === 'home') for (const k in at) dropEnv(k); });
  return { lateUpdate(dt) { if (!away) lightning(dt); if (!G.post) api.preRender(); } };
}

// ---------------------------------------------------------------- far geometry
// Karst spires, colossal mushrooms and broken floating land. aGlow = rgb glow, a = how evenly it glows (0 = only scattered points of light)
function farGeometry(hi) {
  const P = [], N = [], C = [], K = [], I = [], R = rng(4242), v = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), TAU = Math.PI * 2;
  // stack of rings. prof: [y, radius, glowMul, glowEven][]; flute = depth of vertical gullies, jag = vertical raggedness in metres
  const ring = (cx, cz, prof, seg, flute, jag, seed, glow, lean = [0, 0], cap = 0) => {
    const b = P.length / 3; for (let j = 0; j < prof.length; j++) for (let i = 0; i < seg; i++) { const a = i / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), [y, rad, gm = 1, ge = 0] = prof[j], t = j / (prof.length - 1); const gully = Math.abs(noise2(ca * 2.3 + seed, sa * 2.3 - seed)) * 2.0 + Math.abs(noise2(ca * 5.1 - seed, sa * 5.1 + j * 0.12)) * 1.0, big = noise2(ca * 0.9 + seed * 3, sa * 0.9 + y * 0.013); const k = 1 + flute * (0.75 - gully + big * 1.3); P.push(cx + ca * rad * k + lean[0] * t * t, y + jag * noise2(ca * 1.7 + seed, sa * 1.7 + j * 1.3) * (0.3 + t), cz + sa * rad * k + lean[1] * t * t); N.push(0, 0, 0); C.push(glow[0] * gm, glow[1] * gm, glow[2] * gm, ge); if (cap) K.push(cx, cz, 1 / cap); else K.push(0, 0, 0); }
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const q = b + j * seg + i, n = b + j * seg + (i + 1) % seg; I.push(q, q + seg, n, n, q + seg, n + seg); }
  };
  const teal = [0.05, 0.42, 0.40], vio = [0.26, 0.10, 0.55], rose = [0.55, 0.14, 0.34], gold = [0.6, 0.34, 0.10], pick = () => [teal, vio, teal, rose, gold][(R() * 5) | 0];
  const pillar = (x, z, h, rad, g, kid = 0) => { const near = Math.abs(x) < 330 && !kid, n = hi && near ? 9 : near ? 7 : 6, s = R() * 50, p = [], neck = 0.55 + R() * 0.3; for (let j = 0; j <= n; j++) { const t = j === n ? 1 : j / (n - 1) * 0.975; p.push([-60 + (h + 60) * t, rad * (1.55 - 0.75 * smooth(0, 0.5, t) + 0.10 * Math.sin(t * 17 + s) + 0.09 * (((t * 5.3 + s) % 1) - 0.5) + 0.05 * Math.sin(t * 39 + s * 3)) * (t > 0.99 ? 0.08 : 1 - neck * smooth(0.6, 1.02, t)), smooth(0.15, 0.8, t), 0]); } ring(x, z, p, hi && near ? 13 : near ? 9 : 8, 0.36, h * 0.09, s, g, [(R() - 0.5) * rad * 1.8, (R() - 0.5) * rad]); };
  // a family of pillars around one tall parent reads as eroded karst instead of a cone
  const spire = (x, z, h, rad) => { const g = pick(); pillar(x, z, h, rad, g); const m = 2 + (R() * 3 | 0); for (let k = 0; k < m; k++) { const a = R() * TAU, q = rad * (1.0 + R() * 1.1); pillar(x + Math.cos(a) * q, z + Math.sin(a) * q, h * (0.35 + R() * 0.5), rad * (0.35 + R() * 0.4), g, 1); } };
  const shroom = (x, z, h, rad, g) => { const s = R() * 50, sr = rad * 0.10, ln = [(R() - 0.5) * rad * 0.5, (R() - 0.5) * rad * 0.3]; ring(x, z, [[-50, sr * 2.4, 0.05], [h * 0.3, sr * 1.15, 0.12, 0.1], [h * 0.7, sr * 0.8, 0.35, 0.5], [h * 0.93, sr * 1.0, 1.0, 1], [h, sr * 2.2, 1.6, 1]], 9, 0.16, 0, s, g, ln);
    const X = x + ln[0], Zz = z + ln[1], cap = [[1.0, 0.16, 1.7, 1], [0.985, 0.45, 1.3, 1], [0.955, 0.74, 0.95, 1], [0.915, 0.95, 0.75, 1], [0.905, 1.0, 1.0, 0.9], [0.93, 1.02, 0.5, 0.3]].map(q => [h * q[0], rad * q[1], q[2], q[3]]); for (const [a, b, m] of [[0.07, 0.95, 0.35], [0.20, 0.78, 0.3], [0.32, 0.52, 0.3], [0.385, 0.25, 0.3], [0.40, 0.01, 0.3]]) cap.push([h * 0.94 + rad * a, rad * b, m, 0]); ring(X, Zz, cap, hi ? 40 : 28, 0.05, 0, s, g, [0, 0], rad); };
  const isle = (x, y, z, rad) => { const s = R() * 50, g = pick(), d = rad * (0.9 + R() * 1.1); ring(x, z, [[y - d, rad * 0.03, 0.2], [y - d * 0.72, rad * 0.16, 0.3], [y - d * 0.46, rad * 0.36, 0.4], [y - d * 0.22, rad * 0.62, 0.4], [y - d * 0.07, rad * 0.90, 0.7], [y, rad, 1.1], [y + rad * 0.05, rad * 0.90, 1.2], [y + rad * (0.10 + R() * 0.12), rad * 0.55, 0.8], [y + rad * (0.16 + R() * 0.3), rad * 0.16, 0.6]], hi && rad > 12 ? 13 : 9, 0.36, rad * 0.22, s, g);
    if (rad > 9) for (let k = 0; k < 4; k++) { const a = R() * TAU, q = rad * (0.2 + R() * 0.45), hh = rad * (0.25 + R() * 0.55), X = x + Math.cos(a) * q, Zz = z + Math.sin(a) * q, w = hh * (0.35 + R() * 0.3); ring(X, Zz, [[y, w * 0.12, 0.4, 0.5], [y + hh, w * 0.10, 1.4, 1], [y + hh * 0.96, w, 1.7, 1], [y + hh * 1.08, w * 0.9, 0.4, 0.2], [y + hh * 1.27, 0.02, 0.3]], 7, 0.06, 0, s + k, g); } };
  // walls of spires left and right, leaving the moon and the gate axis readable
  for (let i = 0; i < 26; i++) { const side = i % 2 ? 1 : -1, far = R(), x = side * (225 + far * 480 + R() * 60), z = 30 - (i + R()) / 26 * 1040; const az = Math.atan2(x, -(z + 270)) / Math.PI * 180, moonGap = az > -48 && az < -10 && z < -272 ? 0.45 : 1; spire(x, z, (70 + Math.pow(R(), 1.5) * 190 + far * 90) * moonGap, 10 + R() * 14 + far * 14); }
  for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 190 + (R() - 0.5) * 90; spire(x, -960 - R() * 160, 35 + Math.abs(x) * 0.22 + R() * 30, 15 + R() * 10); } // low teeth behind the gate
  for (const [x, z, h, rad, g] of [[-190, -330, 88, 58, teal], [205, -250, 112, 70, vio], [232, -395, 80, 54, teal], [-236, -205, 122, 74, rose], [-300, -470, 140, 88, vio], [318, -540, 155, 96, teal], [180, -130, 76, 46, teal], [-178, -110, 70, 42, vio], [410, -330, 180, 110, rose], [-430, -640, 180, 110, teal]]) shroom(x, z, h, rad, g);
  for (let i = 0; i < 34; i++) { const side = i % 2 ? 1 : -1, z = -400 - R() * 520, x = side * (80 + R() * 330 + (z < -560 ? 50 : 0)); isle(x, R() * 170, z, 6 + R() * R() * 38); }
  for (let j = 0; j < I.length; j += 3) { const a = I[j] * 3, b = I[j + 1] * 3, c = I[j + 2] * 3; e1.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); e2.set(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]); v.crossVectors(e1, e2); for (const q of [a, b, c]) { N[q] += v.x; N[q + 1] += v.y; N[q + 2] += v.z; } }
  for (let j = 0; j < N.length; j += 3) { v.set(N[j], N[j + 1], N[j + 2]).normalize(); N[j] = v.x; N[j + 1] = v.y; N[j + 2] = v.z; }
  const cells = new Map(); for (let j = 0; j < I.length; j += 3) { const a = I[j] * 3, key = (P[a] < 0 ? 0 : 1) + 2 * (P[a + 2] > -330 ? 0 : 1); let c = cells.get(key); if (!c) cells.set(key, c = { m: new Map(), v: [], i: [] }); for (let k = 0; k < 3; k++) { const q = I[j + k]; let t = c.m.get(q); if (t === undefined) { c.m.set(q, t = c.v.length); c.v.push(q); } c.i.push(t); } }
  return [...cells.values()].map(c => { const g = new THREE.BufferGeometry(); for (const [name, src, n] of [['position', P, 3], ['normal', N, 3], ['aCap', K, 3], ['aGlow', C, 4]]) { const o = new Float32Array(c.v.length * n); c.v.forEach((q, i) => { for (let k = 0; k < n; k++) o[i * n + k] = src[q * n + k]; }); g.setAttribute(name, new THREE.BufferAttribute(o, n)); } g.setIndex(new THREE.BufferAttribute(new Uint16Array(c.i), 1)); g.computeBoundingSphere(); return g; });
}
