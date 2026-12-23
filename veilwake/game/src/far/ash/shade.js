// What all surfaces of this land share: how ash looks, how living nacre looks, and how colour climbs back into a thing.
import * as THREE from 'three';
import { LIFE_GLSL, LIFE_U } from './life.js';
export const ASH_U = { tT: { value: null }, tS: { value: null }, uDoor: { value: new THREE.Vector4(0, 0, 0, 0.1) } };
export function shared(G) { // life map of mechanics when it is there, the stand-in otherwise
  const L = G.life || {}, u = { ...(L.uniforms || LIFE_U), tT: ASH_U.tT, tS: ASH_U.tS, uDoor: ASH_U.uDoor }; let life = L.GLSL || LIFE_GLSL; if (!/vwGrief/.test(life)) life += '\nvec2 vwGrief(highp vec3 p){ return vec2(0.); }\n';
  // the chunk may be pasted next to one that has uTime already (lit materials do)
  const HEAD = `precision highp sampler2DArray; uniform highp sampler2DArray tT,tS; uniform vec4 uDoor;\n${life}\n` + /* glsl */`
#define AZ 4600.
vec3 ashIrid(float a,float ph){ return .5+.5*cos(6.283*(vec3(.0,.33,.60)*.9+a+ph)); } // mother-of-pearl: colour slides with the angle
vec3 ashLum(vec3 c){ return vec3(dot(c,vec3(.30,.56,.14))); }
vec4 ashN2(highp vec2 q){ return vec4(texture(tS,vec3(q*.0131,2.)).a,texture(tS,vec3(q*.071+.37,2.)).a,0.,0.)*2.-1.; }
// the light that pours out of the open husk over the land in front of it: a wedge that the edges of the gap cut into long rays. uDoor: strength, flash of the first seconds, ember 0 .. gold 1, half width of the gap (metres across per metre out)
vec3 doorLit(highp vec3 P,vec3 N){ if(uDoor.x<.004) return vec3(0.); highp float d=P.z+4758.; if(d<26.) return vec3(0.); float s=P.x/d, w=uDoor.w+.05*sin(s*17.)+.03*sin(s*41.+1.3); float m=smoothstep(w+.07,w-.10,abs(s-.02))*smoothstep(26.,40.,d)*smoothstep(175.,60.,d); if(m<=0.) return vec3(0.);
 float a=s*34.+.25*sin(uTime*.23), r=sin(a+1.7*sin(a*.41))*.6+sin(a*2.7-uTime*.17)*.4; m*=.10+1.15*smoothstep(-.35,.6,r); vec3 L=normalize(vec3(-P.x*.7,15.-P.y,-4752.-P.z)); m*=(.22+.95*max(dot(N,L),0.))/(1.+d*d*.00042); vec3 c=mix(vec3(1.75,.44,.075),vec3(1.5,.98,.46),uDoor.z)+uDoor.y*vec3(1.6,.80,.30); return c*(m*uDoor.x); }
`;
  const VERT = life; // vertex shaders read the map too
  return { u, HEAD, VERT };
}
// albedo of a thing: k = 0 ash, 1 alive. n: noise, up: how much it looks at the sky, ao: 1 open
export const ASHEN = /* glsl */`
vec3 ashen(vec3 c,float k,float up,float n,float ao){ float lm=dot(c,vec3(.30,.56,.14)); vec3 g=vec3(.115,.113,.112)+lm*vec3(.30,.295,.29); float d=smoothstep(.15,.85,up+n*.35)*(.55+.45*ao); g=mix(g,vec3(.40,.392,.385)*(.86+.28*n),d*.85); return mix(g,c,k); }
`;
export const EMBER = '#ff5a1e';
