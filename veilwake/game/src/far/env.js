// Light, sky and air of everything beyond the gate. Core file: lives from the first far stage to the end of the game.
// The blending machine is render/sky.js. Here are the looks of the far zones, the one shader that is every far sky (ocean overhead, stars above it, ash), the switches (G.env), grounds and particles.
// Contract: docs/API2.md, section env.
import * as THREE from 'three';
import { smooth, clamp } from '../core/noise.js';
import { createFarAir } from '../vfx/ambient.js';
import { createMirror, buildShoreWater, buildGlassFloor } from './water2.js';
import { groundMaterial } from '../render/ground.js';
import { pic } from '../core/assets.js';

const DEG = Math.PI / 180, dir = (az, el) => [Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG)]; // az 0 = -Z (the way he walks), positive = right
// ---------------------------------------------------------------- looks (linear). Keys of render/sky.js, plus:
// pos where the light is seen, dir where it falls from | env4: ocean, stars, ash, life of the sky | oc1 deep, oc2 water, oc3 light net, och the horizon (sky and land meet in it) | emb: ember glow at the horizon rgb | caust amount | knee: how bright a thing must be before it glows (render/post.js), so lit sand does not turn into haze
const base = { con: [0.40], knee: [2.5], crack: [0], fog: [0.0040, 0.020, 0, 0.7], mist: [0, 0.4, 0, 1], fogA: [0.2, 0.2, 0.2], fogB: [0.4, 0.4, 0.4], ambS: [0.1, 0.1, 0.1], ambG: [0.05, 0.05, 0.05], moon: [1, 0.95, 0.86], moonI: [3], env: [0.5], gobo: [0, 0.05, 0.03],
  sky: [0, 0, 0, 0], zen: [0.004, 0.01, 0.02], n1: [0, 0, 0], n2: [0, 0, 0], n3: [0, 0, 0], halo: [0.3, 0.3, 0.3], cloud: [0, 0, 0], seaA: [0, 0, 0], seaB: [0, 0, 0], bolt: [0], aur1: [0, 0, 0], aur2: [0, 0, 0], fill: [0.10, 0.10, 0.10], sil: [1],
  exposure: [1], bloom: [0.3], sat: [1.1], vig: [0.4], rays: [0.4], lift: [0.002, 0.004, 0.008], gamma: [1, 1, 1], gain: [1, 1, 1], sh: [0, 0.004, 0.012], hi: [0.02, 0.01, 0],
  pos: dir(-14, 27), dir: dir(-48, 50), env4: [0, 0, 0, 0], oc1: [0, 0, 0], oc2: [0, 0, 0], oc3: [0, 0, 0], och: [0, 0, 0], emb: [0, 0, 0], caust: [0] };
const look = o => ({ ...base, ...o });
const SHORE = look({ fog: [0.0019, 0.012, 0, 0.6], mist: [0.0042, 0.6, 0, 1.2], fogA: [0.012, 0.098, 0.130], fogB: [0.175, 0.225, 0.185], ambS: [0.030, 0.125, 0.155], ambG: [0.062, 0.078, 0.070], moon: [1.0, 0.90, 0.74], moonI: [3.3], env: [0.46], fill: [0.15, 0.13, 0.11], halo: [0.62, 0.62, 0.50],
  env4: [1, 0, 0, 0], oc1: [0.001, 0.026, 0.055], oc2: [0.008, 0.180, 0.235], oc3: [0.50, 0.95, 0.80], och: [0.036, 0.175, 0.205], caust: [0.58], exposure: [0.98], bloom: [0.26], knee: [3.0], sat: [1.16], vig: [0.44], rays: [0.22], con: [0.5], lift: [-0.004, 0.0, 0.003], sh: [-0.016, 0.004, 0.018], hi: [0.026, 0.012, -0.008] });
export const LOOKS = {
  passage: look({ fog: [0.0042, 0.0001, 0, 0.2], fogA: [0.026, 0.014, 0.110], fogB: [0.40, 0.25, 0.74], ambS: [0.060, 0.046, 0.150], ambG: [0.040, 0.030, 0.110], moon: [0.95, 0.80, 1.25], moonI: [2.6], env: [0.5], fill: [0.24, 0.18, 0.34], pos: [0, 0.02, -1], dir: [0.25, 0.75, -0.5], exposure: [1.12], bloom: [0.40], sat: [1.18], vig: [0.5], rays: [0], con: [0.5], halo: [0.6, 0.5, 0.9], och: [0.05, 0.03, 0.16], sh: [0.004, -0.004, 0.02], hi: [0.02, 0.0, 0.01] }),
  shore: SHORE,
  shell: look({ ...SHORE, fogA: [0.012, 0.090, 0.122], fogB: [0.190, 0.170, 0.125], ambG: [0.046, 0.060, 0.058], moon: [1.0, 0.88, 0.70], moonI: [2.6], pos: dir(-10, 25), dir: dir(-58, 44) }),
  elder: look({ fog: [0.0024, 0.016, 0, 0.7], mist: [0.0070, 0.55, 0, 1.3], fogA: [0.010, 0.056, 0.078], fogB: [0.110, 0.200, 0.190], ambS: [0.024, 0.086, 0.110], ambG: [0.040, 0.052, 0.048], moon: [0.78, 1.0, 0.92], moonI: [2.6], env: [0.8], fill: [0.12, 0.13, 0.13], halo: [0.36, 0.60, 0.55], pos: dir(8, 34), dir: dir(35, 52),
    env4: [1, 0, 0, 0], oc1: [0.0004, 0.010, 0.022], oc2: [0.003, 0.070, 0.095], oc3: [0.30, 0.74, 0.66], och: [0.018, 0.085, 0.108], caust: [0.34], exposure: [1.12], bloom: [0.34], sat: [1.14], vig: [0.5], rays: [0.25], con: [0.5], sh: [-0.010, 0.006, 0.020], hi: [0.02, 0.016, -0.004] }),
  flight: look({ ...SHORE, fog: [0.0030, 0.012, 0, 0.6], mist: [0.006, 0.4, 0, 1.2], fogA: [0.014, 0.112, 0.158], fogB: [0.300, 0.270, 0.200], oc1: [0.001, 0.026, 0.055], oc2: [0.007, 0.180, 0.235], moon: [1.0, 0.88, 0.70], moonI: [3.5], pos: dir(-10, 24), dir: dir(-62, 40), exposure: [1.0], rays: [0.25] }),
  stars: look({ fog: [0.0002, 0.0001, 0, 0], fogA: [0.010, 0.020, 0.046], fogB: [0.05, 0.05, 0.09], ambS: [0.030, 0.040, 0.085], ambG: [0.030, 0.140, 0.150], moon: [1.0, 0.86, 0.78], moonI: [3.4], env: [0.8], fill: [0.26, 0.24, 0.30], sky: [1.5, 1, 0, 2.2], zen: [0.0012, 0.0020, 0.0075], n1: [0.02, 0.42, 0.55], n2: [0.30, 0.09, 0.62], n3: [1.5, 0.60, 0.42], halo: [0.6, 0.42, 0.36], pos: dir(24, 15), dir: dir(52, 30),
    env4: [1, 1, 0, 0], oc1: [0.0010, 0.012, 0.026], oc2: [0.010, 0.190, 0.220], oc3: [0.42, 1.0, 0.90], och: [0.030, 0.070, 0.095], caust: [0], exposure: [1.25], bloom: [0.42], sat: [1.18], vig: [0.42], rays: [0.4], con: [0.5], sh: [-0.004, 0.0, 0.020], hi: [0.04, 0.02, 0.0] }),
  ash: look({ fog: [0.0064, 0.022, 0, 0.9], mist: [0.022, 0.42, 0, 1.3], fogA: [0.046, 0.047, 0.056], fogB: [0.330, 0.135, 0.062], ambS: [0.066, 0.069, 0.082], ambG: [0.020, 0.017, 0.016], moon: [0.88, 0.92, 1.0], moonI: [1.75], env: [0.22], fill: [0.20, 0.18, 0.17], halo: [0.42, 0.20, 0.11], pos: dir(0, 5), dir: dir(-64, 40),
    env4: [0, 0, 1, 0], och: [0.054, 0.054, 0.062], emb: [1.25, 0.36, 0.085], exposure: [1.30], bloom: [0.30], knee: [1.6], sat: [1.16], vig: [0.58], rays: [0.35], con: [0.5], lift: [0.003, 0.003, 0.005], sh: [-0.002, 0.001, 0.008], hi: [0.018, 0.005, -0.006] }),
  living: look({ fog: [0.0024, 0.020, 0, 0.7], mist: [0.011, 0.42, 0, 1.2], fogA: [0.075, 0.150, 0.250], fogB: [0.900, 0.480, 0.200], ambS: [0.085, 0.145, 0.240], ambG: [0.080, 0.075, 0.045], moon: [1.0, 0.76, 0.48], moonI: [5.2], env: [0.62], fill: [0.18, 0.15, 0.12], halo: [1.0, 0.62, 0.30], pos: dir(20, 11), dir: dir(46, 27),
    env4: [0, 0, 1, 1], och: [0.20, 0.24, 0.30], emb: [0.5, 0.2, 0.06], exposure: [1.0], bloom: [0.30], knee: [2.5], sat: [1.30], vig: [0.42], rays: [0.8], con: [0.5], lift: [-0.002, 0.001, 0.005], sh: [-0.010, 0.004, 0.020], hi: [0.035, 0.016, -0.012] }),
  husk: look({ fog: [0.0085, 0.020, 0, 0.7], mist: [0.028, 0.5, 0, 1.2], fogA: [0.040, 0.016, 0.009], fogB: [0.300, 0.105, 0.030], ambS: [0.026, 0.015, 0.012], ambG: [0.072, 0.028, 0.012], moon: [0.75, 0.66, 0.62], moonI: [0.55], env: [0.9], fill: [0.20, 0.13, 0.09], halo: [0.6, 0.25, 0.1], pos: dir(0, 14), dir: dir(-20, 62),
    env4: [0, 0, 1, 0], och: [0.040, 0.018, 0.010], emb: [1.3, 0.36, 0.08], exposure: [1.3], bloom: [0.40], knee: [0.7], sat: [1.14], vig: [0.62], rays: [0], con: [0.5], lift: [0.007, 0.003, 0.002], sh: [0.012, 0.000, -0.004], hi: [0.03, 0.01, -0.012] }),
  gold: look({ fog: [0.0066, 0.020, 0, 0.6], mist: [0.016, 0.5, 0, 1.2], fogA: [0.036, 0.018, 0.009], fogB: [0.460, 0.230, 0.075], ambS: [0.034, 0.022, 0.015], ambG: [0.085, 0.045, 0.018], moon: [1.0, 0.82, 0.58], moonI: [0.8], env: [0.9], fill: [0.22, 0.17, 0.12], halo: [1, 0.7, 0.35], pos: dir(0, 14), dir: dir(-20, 62),
    env4: [0, 0, 1, 0.7], och: [0.036, 0.018, 0.009], emb: [1.5, 0.75, 0.25], exposure: [1.06], bloom: [0.36], knee: [1.6], sat: [1.14], vig: [0.60], rays: [0], con: [0.5], lift: [0.0, 0.0, 0.0], sh: [0.006, 0.001, -0.003], hi: [0.03, 0.016, -0.012] }),
  white: look({ fog: [0.0065, 0.0001, 0, 0], fogA: [2.6, 2.4, 2.9], fogB: [3.4, 3.1, 3.6], ambS: [0.9, 0.85, 1.0], ambG: [0.7, 0.66, 0.8], moon: [1, 1, 1.1], moonI: [2], och: [2.6, 2.4, 2.9], exposure: [1.2], bloom: [0.5], rays: [0] }),
};
LOOKS.white.env4 = [0, 0, 0, 0]; const ORDER = Object.keys(LOOKS), IX = Object.fromEntries(ORDER.map((k, i) => [k, i])), KEYS = Object.keys(base);
const BAKES = { passage: ['passage'], shore: ['shore', 'elder'], flight: ['flight', 'stars', 'ash'], ash: ['ash', 'living', 'husk'] }, SAME = { shell: 'shore', gold: 'husk', white: 'passage' }, AT = { passage: [0, 0, -1300], shore: [0, 3, -2150], elder: [0, 12, -2420], flight: [0, 30, -2900], stars: [0, 150, -3800], ash: [0, 4, -4560], living: [0, 4, -4560], husk: [0, 8, -4740] };

// ---------------------------------------------------------------- the sky. Needs GLSL_COMMON, GLSL_FAR and sky.js's SKY_U before it
const SKIN = 110, EDGE = [-4000, -4110]; // the ocean ends where colour ends
export const GLSL_ENV = /* glsl */`
uniform vec4 uEnv4; uniform vec3 uOc1,uOc2,uOc3,uOcH,uEmb; uniform highp vec4 uHuskD; uniform vec3 uWR,uWU,uWD,uW2R,uW2U,uW2D,uG1R,uG1U,uG1D; uniform vec4 uEnvK;
// the ocean over the land, seen from below
vec3 envOcean(vec3 d,highp vec3 eye){ float y=max(d.y,.004); highp float T=min((${SKIN.toFixed(1)}-eye.y)/y,2600.); highp vec2 s=eye.xz+d.xz*T+vec2(0.,2300.); highp float t=uTime; vec2 L=normalize(uMoonPos.xz);
 vec2 dr=t*vec2(.0021,.0013), dq=t*vec2(-.0042,.0030); float a=texture(tNoise,s*.00125+dr).r, b=texture(tNoise,s*.0053+dq).r, a2=texture(tNoise,(s+L*40.)*.00125+dr).r, b2=texture(tNoise,(s+L*11.)*.0053+dq).r, w0=texture(tNoise,s*.0021+vec2(b*.05)-dr).g;
 float h=a*.62+b*.38, sl=clamp((a-a2)*4.6+(b-b2)*3.4,-1.,1.); // rolling swells and the side of them that meets the light
 float m=max(dot(d,uMoonPos),0.), wide=pow(m,4.), near=pow(m,18.), fr=exp(-T*.0026), fn=exp(-T*.0060);
 vec2 w=vec2(b,a)*1.1+vec2(a-a2,b-b2)*1.4; float n1=vwNetAt(s*.0105+w*.30,t*.020), n2=vwNetAt(s*.036+w*.8,t*.045); float net=mix(1.,n1,.25+.75*fr)*.55+mix(1.,n2,fn)*.45;
 vec3 c=mix(uOc1,uOc2,smoothstep(.30,.74,h+sl*.42))*(.62+1.5*wide); c+=uOc2*max(sl,0.)*(.35+1.3*wide); c+=uOc3*max(net-.72,0.)*(.045+.42*wide+.50*near)*(.35+1.1*max(sl+.25,0.));
 float cl_=exp(-T*.011); if(cl_>.02){ float n3=vwNetAt(s*.115+w*1.6,t*.09); c=mix(c,c*(.45+.55*min(n3,2.2))+uOc3*max(n3-1.1,0.)*(.05+.25*wide),cl_); }
 // light falling through the water: beams that fan out from the bright place and wander
 vec2 p=vec2(dot(d,uMoonR),dot(d,uMoonU))/max(m,.15)+vec2(0.,-.05); float an=atan(p.x,-p.y), r=length(p); float ray=texture(tNoise,vec2(an*.34+t*.0016,.31+t*.0010)).r*.6+texture(tNoise,vec2(an*.93-t*.0025,.77)).r*.4; ray=smoothstep(.50,.76,ray);
 c+=uOc3*ray*(exp(-r*1.9)*.30+.02)*smoothstep(.03,.22,r); c+=uHalo*(near*.42+pow(m,90.)*.9)*(.25+.75*net);
 // whales pass far above: long shapes that dim the light
 for(int i=0;i<2;i++){ float fi=float(i); highp vec2 o=vec2(mix(-170.,210.,fi)+sin(t*.021+fi*2.)*90.,mod(-t*mix(2.6,-1.9,fi)+fi*260.,900.)-650.)-(s-vec2(eye.x,eye.z+2300.)); o=mat2(.94,.34,-.34,.94)*o; float u=o.y/mix(62.,44.,fi)*mix(1.,-1.,fi); if(abs(u)<1.){ float wv=sin(u*2.6-t*.55+fi)*4.5*(1.-u)*.5; float hw=(u>-.35?sqrt(max(0.,1.-(((u-.05)/.95)*((u-.05)/.95))))*8.5:mix(8.,1.,(-.35-u)/.65)); hw+=smoothstep(-.84,-1.,u)*13.*(1.-smoothstep(.97,1.,-u)); hw+=smoothstep(.10,.0,abs(u-.34))*13.; float e=smoothstep(hw,hw-5.,abs(o.x+wv)); c*=1.-e*.55*(.35+.65*fr); } }
 float gz=1.-y; gz*=gz; gz*=gz; float mir=gz*gz*(.35+.65*smoothstep(.40,.66,h+sl*.3)); vec3 hor=uOcH*(.80+1.0*wide)+uHalo*wide*.10; c=mix(c,hor*1.25,mir*.45); // at a shallow angle the skin mirrors the pale land
 return mix(hor,c,smoothstep(.015,.26,y)*.35+.65*exp(-T*.0011)); }
// a planet with rings out of the painted moon, any place, size and colour
vec4 envWorld(vec3 d,vec3 D,vec3 R,vec3 Up,float ext,vec3 tint){ float m=dot(d,D); if(m<.35) return vec4(0.); vec2 p=vec2(dot(d,R),dot(d,Up))/(m*ext); if(max(abs(p.x),abs(p.y))>=1.) return vec4(0.); vec4 t=textureLod(tMoon,p*.5+.5,0.); return vec4(t.rgb*2.*tint,t.a); }
vec3 envGalaxy(vec3 d,vec3 D,vec3 R,vec3 Up,float size,float tilt,vec3 c1,vec3 c2){ float m=dot(d,D); if(m<.5) return vec3(0.); vec2 p=vec2(dot(d,R),dot(d,Up))/(m*size); p.y/=tilt; float r=length(p); if(r>1.6) return vec3(0.); float a=atan(p.y,p.x); float arm=.5+.5*cos(2.*(a-3.1*log(r+.06))+.6); float n=texture(tNoise,p*.31+.2).g,n2=texture(tNoise,p*1.07).g; float disc=exp(-r*3.0)*smoothstep(1.55,.6,r);
 float dust=smoothstep(.45,.75,n2)*(1.-exp(-r*5.)); vec3 c=mix(c1,c2,smoothstep(.05,.5,r))*disc*(.16+1.5*arm*arm*(.35+1.1*n))*(1.-.65*dust*arm); c+=c1*(exp(-r*17.)*2.2+exp(-r*r*900.)*5.); c+=c2*pow(n2,7.)*arm*disc*7.; return c; }
// the open sky above the ocean
vec3 envStars(vec3 d){ float up=d.y; vec3 c=uZen*(1.6-1.0*max(up,0.))+vwNebula(normalize(d+vec3(0.,.12,0.))); float m=max(dot(d,uMoonPos),0.);
 c+=envGalaxy(d,uG1D,uG1R,uG1U,.34,.46,vec3(1.5,1.05,.72),vec3(.30,.52,1.25))*1.15;
 vec4 w=envWorld(d,uWD,uWR,uWU,1.02,vec3(1.30,.98,.80)); c=c*(1.-w.a)+w.rgb; vec4 w2=envWorld(d,uW2D,uW2R,uW2U,.17,vec3(.62,.95,1.10)); c=c*(1.-w2.a)+w2.rgb;
 c+=uHalo*(pow(m,420.)*9.+pow(m,40.)*.30+pow(m,7.)*.07); return c; }
// the same ocean from above: a dark glass continent, lit from the land below it
vec3 envGlass(vec3 d,highp vec3 eye){ highp float T=min((eye.y-${SKIN.toFixed(1)})/max(-d.y,.002),5200.); highp vec2 g=eye.xz+d.xz*T, s=g+vec2(0.,3700.); highp float t=uTime; float a=texture(tNoise,s*.00105+t*vec2(.0011,.0007)).r,b=texture(tNoise,s*.0041-t*vec2(.0026,-.0019)).r,c3=texture(tNoise,s*.019+t*vec2(.006,.004)).r;
 vec2 e=vec2(texture(tNoise,(s+vec2(9.,0.))*.0041-t*vec2(.0026,-.0019)).r-b,texture(tNoise,(s+vec2(0.,9.))*.0041-t*vec2(.0026,-.0019)).r-b); float k=exp(-T*.0016); vec3 n=normalize(vec3(e.x*1.4*k,1.,e.y*1.4*k)+vec3(c3-.5,0.,b-.5)*.16*k); float nv=max(dot(n,-d),0.),F=.03+.97*pow(max(1.-nv,0.),4.);
 vec3 R=reflect(d,n); R.y=abs(R.y); vec3 sk=envStars(R); float shelf=smoothstep(.40,.66,a*.7+b*.3); // shallows glow, trenches are black
 float net=vwNetAt(s*.0078+vec2(b,a)*.5,t*.014)*mix(1.,vwNetAt(s*.031+vec2(a,b),t*.03),.6*k); vec3 deep=mix(uOc1,uOc2,shelf*shelf); vec3 col=deep*(.30+.85*shelf)+uOc3*(.012+.30*shelf*shelf)*max(net-.35,0.)*mix(.5,1.,k)*(1.-.75*(1.-nv));
 col=col*(1.-F)+sk*F; col+=uHalo*pow(max(dot(R,uMoonPos),0.),180.)*2.2; col=mix(col,uOcH*1.2+envStars(normalize(vec3(d.x,.05,d.z)))*.35,1.-exp(-T*.00042)); return mix(col,uFogCol,smoothstep(${EDGE[0].toFixed(1)},${EDGE[1].toFixed(1)},g.y)); }
// the dead sky, and what becomes of it
vec3 envAsh(vec3 d,highp vec3 eye){ float y=max(d.y,0.); highp float t=uTime; vec2 q=d.xz/(y+.20); float a=texture(tNoise,q*.115+t*vec2(.0011,.0016)).r,b=texture(tNoise,q*vec2(.37,.31)-t*vec2(.0021,-.0026)+a*.35).r,c3=texture(tNoise,q*1.15+t*vec2(.004,.002)).g; float h=a*.58+b*.34+c3*.10; float a2=texture(tNoise,(q-uMoonDir.xz*.5)*.115+t*vec2(.0011,.0016)).r; float rel=clamp((a-a2)*2.4,-.6,.9);
 float m=max(dot(d,uMoonPos),0.), em=max(dot(d,uHuskD.xyz),0.); float low=exp(-y*6.5);
 vec3 grey=mix(uFogCol*.42,uFogCol*1.75,smoothstep(.30,.74,h+rel*.25)); grey=mix(grey,uFogCol*1.25,low*.7);
 // ember light leaks along the edge of the world and paints the bellies of the clouds
 float hot=pow(em,3.2)*low+pow(em,9.)*exp(-y*3.)*.8; vec3 c=grey+uEmb*uHuskD.w*hot*(.10+.62*smoothstep(.42,.78,h+rel*.3)+.55*pow(em,30.)*exp(-y*13.))*.62;
 float L=uEnv4.w; if(L>.004){ float op=smoothstep(.62,.36,h+rel*.12-.12*L); vec3 blue=mix(vec3(.30,.40,.52),vec3(.035,.19,.50),smoothstep(0.,.50,y)); vec3 lit=mix(vec3(.10,.13,.24),vec3(1.30,.72,.40),smoothstep(.05,.95,rel+.25+pow(m,4.)*.55))*(.45+.7*h); vec3 l=mix(lit,blue,op*.92); l=mix(l,uFogCol*1.3+uFogCol2*.62*pow(m,6.),low*.72); l+=uHalo*(pow(m,14.)*.22+pow(m,110.)*.9)*(.35+.65*op); c=mix(c,l,L); }
 return c; }
vec3 envSky(highp vec3 d,highp vec3 eye){ vec3 c=vec3(0.); float oc=uEnv4.x, up=smoothstep(${(SKIN - 1).toFixed(1)},${(SKIN + 1).toFixed(1)},eye.y);
 if(oc>.5&&up<.5) d=normalize(vec3(d.x,max(d.y,.004),d.z)); // under the ocean everything below the horizon is the horizon, exactly what the far water fades to, so no edge can show
 if(oc>.004){ vec3 o; if(up<.5) o=d.y>0.?envOcean(d,eye):uOcH; else o=d.y>0.?envStars(d):envGlass(d,eye); c+=o*oc; }
 if(uEnv4.z>.004) c+=(d.y>-.02?envAsh(d,eye):uFogCol)*uEnv4.z;
 float r=1.-min(oc+uEnv4.z,1.); if(r>.004) c+=mix(uFogCol,uFogCol2,pow(max(dot(d,uMoonPos),0.),6.))*r;
 // the same air as everything else, so sky and land sink into one colour
 if(up<.5||uEnv4.z>.5){ highp vec3 P=eye+d*1100.; float f=1.-exp(-min(vwFogOD(P,eye)*mix(1.,.55,oc),9.)); c=mix(c,vwFogColor(d),f*smoothstep(.45,-.02,d.y)); }
 if(uFogWall.z>0.&&d.z<-.02){ highp float T=(eye.z-uFogWall.y+30.)/-d.z; if(T>0.){ highp float h=eye.y+d.y*T; float n=vwWarp(vec3(eye.x+d.x*T,h,0.)*.041+vec3(-uTime*.066,uTime*.022,0.)); c=mix(c,vwFogColor(d),1.-exp(-uFogWall.z*smoothstep(uFogWall.w,uFogWall.w*.35,h+n*6.)*smoothstep(uFogWall.x-6.,uFogWall.x+24.,eye.z))); } } // the wall of mist hides the sky as well, or whatever stands in it would show as a cut-out
 if(uEnv4.w>.004&&d.y>-.004){ float m=max(dot(d,uMoonPos),0.); c+=uHalo*uEnv4.z*uEnv4.w*(smoothstep(.99955,.99972,m)*16.+pow(m,900.)*2.2)*smoothstep(-.004,.006,d.y); } // the sun he gave back: a disc, low over the land
 return mix(c,uEnvK.rgb,uEnvK.a); }
`;
const SKY_VS = 'varying highp vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=vec4(p.xy,p.w*.999995,p.w); }';

export async function init(G, core) {
  const U = G.U, S = G.sky, M = G.mat, F = M.farUniforms, u = v => ({ value: v }), V3 = THREE.Vector3, up = new V3(0, 1, 0), L2 = G.layout2, ev = G.ev;
  // ---------- the light net
  { const t = new THREE.Texture(); t.name = 'sea'; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.userData.keep = true; const e = pic('sea.webp'); e.p.then(i => { t.image = i; t.needsUpdate = true; F.uSea.value = t; }).catch(x => console.warn('[env] no light net', x)); await Promise.race([e.p.catch(() => {}), new Promise(r => setTimeout(r, 6000))]); }
  // ---------- sky
  const frame = (az, el, roll = 0) => { const d = new V3(...dir(az, el)), R = new V3().crossVectors(d, up).normalize(), Up = new V3().crossVectors(R, d), c = Math.cos(roll), s = Math.sin(roll); return [d, R.clone().multiplyScalar(c).addScaledVector(Up, s), Up.clone().multiplyScalar(c).addScaledVector(R, -s)]; };
  const w1 = frame(-27, 17, -0.35), w2 = frame(41, 33, 0.7), g1 = frame(9, 41, 0.5), C = () => u(new THREE.Color(0, 0, 0)), mR = new V3(1, 0, 0), mU = new V3(0, 1, 0);
  const SU = { ...S.uniforms, uMoonR: u(mR), uMoonU: u(mU), uEnv4: u(new THREE.Vector4()), uOc1: C(), uOc2: C(), uOc3: C(), uOcH: C(), uEmb: C(), uHuskD: u(new THREE.Vector4(0, 0, -1, 1)), uWD: u(w1[0]), uWR: u(w1[1]), uWU: u(w1[2]), uW2D: u(w2[0]), uW2R: u(w2[1]), uW2U: u(w2[2]), uG1D: u(g1[0]), uG1R: u(g1[1]), uG1U: u(g1[2]), uEnvK: u(new THREE.Vector4()) };
  const GLSL_SKY = M.GLSL_FAR + S.GLSL + GLSL_ENV, skyUniforms = { ...M.commonUniforms(), ...F, ...SU };
  const domeMat = new THREE.ShaderMaterial({ name: 'far-sky', vertexShader: SKY_VS, uniforms: skyUniforms, side: THREE.BackSide, depthWrite: false, toneMapped: false, fragmentShader: `varying highp vec3 vD; ${M.GLSL_COMMON} ${GLSL_SKY} void main(){ highp vec3 d=normalize(vD); gl_FragColor=vec4(clamp(envSky(d,cameraPosition),vec3(0.),vec3(24.)),0.); }` });
  const dome = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), domeMat); dome.name = 'far-sky'; dome.frustumCulled = false; dome.renderOrder = 1000; dome.userData.reflect = true; dome.visible = false; dome.layers.enable(3); core.add(dome); if (S.stars) S.stars.layers.enable(3);

  // ---------- which look, how much
  const want = { awake: 0, husk: 0, warm: 0, grief: 0, white: 0, dusk: 0 }, is = { ...want }, W = new Float32Array(ORDER.length); let life = 0, lifeTo = 0, forced = null, forcedK = 0, breach = 0, side = 0, stage = null;
  function weights(p) {
    W.fill(0); const z = p.z, y = p.y; if (forced && forcedK >= 1) { W[IX[forced]] = 1; return; }
    if (G.stages?.now === 'passage' || z > -1950 && G.stages?.now !== 'flight' && G.stages?.now !== 'ash' && G.stages?.now !== 'shore') { const k = Math.max(smooth(-1660, L2.PASSAGE.white + 20, z), smooth(-1010, -975, z)) ; W[IX.passage] = 1 - k; W[IX.white] = k; }
    else if (G.stages?.now === 'shore' || z > -2520 && G.stages?.now !== 'flight' && G.stages?.now !== 'ash') { const a = smooth(-2170, -2215, z), b = smooth(-2322, -2356, z) * (0.25 + 0.75 * is.awake), c = smooth(38, 46, y) * smooth(-2400, -2440, z) * 0; W[IX.shore] = (1 - a) * (1 - b); W[IX.shell] = a * (1 - b); W[IX.elder] = b * (1 - c); W[IX.flight] = b * c; }
    else if (z > -4384 && G.stages?.now !== 'ash') { const g = smooth(-4004, -4120, z), s = y > SKIN ? 1 : 0; W[IX.stars] = s * (1 - g); W[IX.flight] = (1 - s) * (1 - g); W[IX.ash] = g; }
    else { const H = L2.HUSK, r = Math.hypot(p.x - H.x, p.z - H.z), i = smooth(H.r + 2, H.r - 7, r) * (y < 58 ? 1 : 0), g = is.warm; W[IX.ash] = (1 - i) * (1 - life); W[IX.living] = (1 - i) * life; W[IX.husk] = i * (1 - g); W[IX.gold] = i * g; }
    if (forced) for (let i = 0; i < W.length; i++) W[i] = W[i] * (1 - forcedK) + (i === IX[forced] ? forcedK : 0);
  }
  const c4 = (c, a) => c.setRGB(a[0], a[1], a[2]), last = new V3(1e6, 0, 0);
  const realm = { looks: LOOKS, order: ORDER, keys: KEYS, w: W, weights,
    show(on) { dome.visible = on; if (!on) { W.fill(0); E.air?.hide(); } }, // this file's things live in the core group, which stays in the scene at home
    tune(cur) { // called after the blend, before the numbers go to the shaders
      SU.uEnv4.value.set(cur.env4[0], cur.env4[1], cur.env4[2], cur.env4[3]); c4(SU.uOc1.value, cur.oc1); c4(SU.uOc2.value, cur.oc2); c4(SU.uOc3.value, cur.oc3); c4(SU.uOcH.value, cur.och); c4(SU.uEmb.value, cur.emb); F.uCaust.value.x = cur.caust[0];
      const c = G.camera.position; mR.set(cur.pos[0], cur.pos[1], cur.pos[2]).normalize(); mU.copy(mR); mR.cross(up).normalize(); mU.crossVectors(mR, mU); { const h = SU.uHuskD.value; h.set(-c.x, 0, L2.HUSK.z - c.z, 0); const l = Math.hypot(h.x, h.z) || 1; h.x /= l; h.z /= l; if (l < 60) { h.x = 0; h.z = -1; } h.y = 0; h.w = 1 - 0.55 * is.warm; }
      if (W[IX.passage] > 0.01 && c.z < -1150) { // three acts of the throat: violet, the dark stretch, the light of the shore to come (far/passage.js draws the same three)
        const k = W[IX.passage], n = smooth(-1185, -1265, c.z) * (1 - smooth(-1420, -1500, c.z)) * k, h = smooth(-1430, -1540, c.z) * k, m = (a, b) => { for (let i = 0; i < 3; i++) a[i] += (b[i] - a[i]) * h; };
        m(cur.fogA, [0.006, 0.090, 0.120]); m(cur.fogB, [0.42, 0.42, 0.36]); m(cur.ambS, [0.034, 0.110, 0.130]); m(cur.ambG, [0.100, 0.055, 0.045]); m(cur.moon, [1.05, 0.86, 0.70]); m(cur.halo, [0.9, 0.7, 0.55]); m(cur.fill, [0.26, 0.20, 0.18]);
        for (const q of [cur.fogA, cur.fogB, cur.ambS, cur.ambG]) for (let i = 0; i < 3; i++) q[i] *= 1 - (q === cur.fogB ? 0.86 : 0.72) * n; cur.moonI[0] *= 1 - 0.45 * n; cur.sat[0] += 0.08 * n; }
      if (is.dusk > 0.002) { const k = is.dusk * Math.max(W[IX.gold], W[IX.husk]); for (let i = 0; i < 3; i++) { cur.fogB[i] *= 1 - 0.62 * k; cur.fogA[i] *= 1 - 0.45 * k; cur.ambS[i] *= 1 - 0.35 * k; cur.ambG[i] *= 1 - 0.45 * k; } cur.vig[0] += 0.12 * k; } // the sun has gone into his hands: the room sinks into amber dusk and the ember is the only bright thing in it
      const g = is.grief; if (g > 0.002) { cur.sat[0] *= 1 - 0.82 * g; cur.exposure[0] *= 1 - 0.30 * g; cur.vig[0] += 0.5 * g; for (let i = 0; i < 3; i++) cur.fogA[i] *= 1 - 0.35 * g; }
      SU.uEnvK.value.set(2.7, 2.5, 3.0, is.white); if (is.white > 0) for (let i = 0; i < 3; i++) { const v = [2.7, 2.5, 3.0][i]; cur.fogA[i] += (v - cur.fogA[i]) * is.white; cur.fogB[i] += (v - cur.fogB[i]) * is.white; }
      const wall = U.uFogWall.value; if (c.z < -1950 && c.z > -2520 && G.stages?.now === 'shore') { wall.set(-2353, -2392, 5.5 * (1 - is.awake), 92); } else wall.z = 0; },
    env(envs, paint, apply) { let b = 0; for (let j = 1; j < W.length; j++) if (W[j] > W[b]) b = j; let n = ORDER[b]; n = SAME[n] || n; if (envs[n] === undefined) { const keep = W.slice(), k = is.white; is.white = 0; W.fill(0); W[IX[n]] = 1; apply(); paint(n, domeMat, AT[n]); is.white = k; W.set(keep); apply(); } return n; },
  };

  // ---------- G.env
  const E = G.env = {
    looks: LOOKS, dome, domeMat, GLSL_SKY, skyUniforms, state: is, weights: W,
    lamp: (id, o) => S.lamp(id, o), get life() { return life; },
    look(name, k = 1) { forced = name && IX[name] !== undefined ? name : null; forcedK = k; },
    get breach() { return breach; },
    async ground(kind, o) { return groundMaterial(G, kind, o); },
    /** jump to the present state without easing (after a load, a teleport) */
    settle() { follow(); for (const k in want) is[k] = want[k]; life = lifeTo; }, bakes: BAKES,
  };
  for (const k of ['awake', 'husk', 'warm', 'grief', 'white']) Object.defineProperty(E, k, { get: () => is[k], set: v => { v = clamp(+v || 0); want[k] = v; if (k === 'grief' || k === 'white') is[k] = v; } });
  const mirror = E.mirror = createMirror(G); E.reflect = mirror.reflect; E.ripple = (x, z, p) => mirror.ripple(x, z, p);
  const air = createFarAir(G, core); E.air = air;
  S.setRealm(realm);
  const follow = () => { // the story and the mechanics tell where we are, nobody has to call
    const f = G.story?.far, b = G.story?.beat; if (f) { if (f.wake > 0) want.awake = Math.max(want.awake, f.wake); if (['elder', 'flight', 'ash', 'hearts', 'sun', 'homeward'].includes(b)) want.awake = 1; want.warm = b === 'homeward' ? 0 : clamp(f.gold || 0); if (f.hearts?.every?.(Boolean)) want.husk = 1; if (f.dawn !== undefined && S.dawn !== f.dawn && (f.dawn > 0 || S.dawn > 0) && !S.away) S.dawn = f.dawn; }
    const l = G.life, p = G.player?.pos; if (l && p && p.z < -4380) { const at = l.at?.(p.x, p.z) || 0, all = l.total || 0, out = b === 'homeward' || f?.ember >= 1; lifeTo = clamp(at * (out ? 0.8 : 0.42) + smooth(0.02, 0.75, all) * 0.75 + (b === 'homeward' ? 0.8 : 0)); want.dusk = f?.ember > 0 && b === 'sun' ? 1 : 0; } else { lifeTo = 0; want.dusk = 0; }
  };
  ev.on('ooma', w => { if (w === 'wake') want.awake = 1; }); ev.on('ooma-open', () => { want.awake = 1; }); ev.on('husk-open', () => { want.husk = 1; }); ev.on('wave', e => { if (e?.what === 'hit') E.grief = 1; });
  ev.on('stage', e => { stage = e.now; for (const n in BAKES) if (n !== e.now) for (const k of BAKES[n]) if (!BAKES[e.now]?.includes(k)) S.dropEnv(k); E.settle(); });
  if (S.stars) S.stars.userData.keep = true;
  if (!S.day) setTimeout(() => import('../render/dawn.js').catch(() => {}), 4000); // only fetched. Building and painting it costs up to half a second, so that waits for the white of the way home (story/ch3.js, prepareDawn)
  return {
    update(dt) {
      follow(); const ease = (k, r) => { const d = want[k] - is[k]; is[k] += Math.sign(d) * Math.min(Math.abs(d), dt * r); }; ease('awake', 1 / 9); ease('husk', 1 / 4); ease('warm', 1 / 2.5); ease('dusk', 1 / 2.2); want.grief = 0; ease('grief', 1 / 1.1); if (want.white !== is.white) ease('white', 1);
      life += (lifeTo - life) * (1 - Math.exp(-dt * 0.8));
      const y = G.camera.position.y, far = G.stages?.now === 'flight', s = y > SKIN ? 1 : -1; breach = far && G.camera.position.z > -4000 ? Math.max(0, 1 - Math.abs(y - SKIN) / 4) : 0; side = s; air.update(dt); mirror.update(dt);
    },
  };
}
// things of the single stages that belong to the light
export async function stage(G, st) {
  if (st.name === 'shore') return buildShoreWater(G, st, G.env.mirror); if (st.name === 'ash') return buildGlassFloor(G, st, G.env.mirror); return null;
}
