// What all surfaces of this land share: how ash looks, how living nacre looks, and how colour climbs back into a thing.
import { LIFE_GLSL, LIFE_U } from './life.js';
export const ASH_U = { tT: { value: null }, uAshK: { value: null } };
export function shared(G) { // life map of mechanics when it is there, the stand-in otherwise
  const L = G.life || {}, u = { ...(L.uniforms || LIFE_U), tT: ASH_U.tT }; let life = L.GLSL || LIFE_GLSL; if (!/vwGrief/.test(life)) life += '\nvec2 vwGrief(highp vec3 p){ return vec2(0.); }\n';
  // the chunk may be pasted next to one that has uTime already (lit materials do)
  const HEAD = `precision highp sampler2DArray; uniform highp sampler2DArray tT;\n${life}\n` + /* glsl */`
#define AZ 4600.
vec3 ashIrid(float a,float ph){ return .5+.5*cos(6.283*(vec3(.0,.33,.60)*.9+a+ph)); } // mother-of-pearl: colour slides with the angle
vec3 ashLum(vec3 c){ return vec3(dot(c,vec3(.30,.56,.14))); }
vec4 ashN2(highp vec2 q){ return vec4(texture(tT,vec3(q*.0131,4.)).a,texture(tT,vec3(q*.071+.37,4.)).a,0.,0.)*2.-1.; }
`;
  const VERT = life; // vertex shaders read the map too
  return { u, HEAD, VERT };
}
// albedo of a thing: k = 0 ash, 1 alive. n: noise, up: how much it looks at the sky, ao: 1 open
export const ASHEN = /* glsl */`
vec3 ashen(vec3 c,float k,float up,float n,float ao){ float lm=dot(c,vec3(.30,.56,.14)); vec3 g=vec3(.115,.113,.112)+lm*vec3(.30,.295,.29); float d=smoothstep(.15,.85,up+n*.35)*(.55+.45*ao); g=mix(g,vec3(.40,.392,.385)*(.86+.28*n),d*.85); return mix(g,c,k); }
`;
export const EMBER = '#ff5a1e';
