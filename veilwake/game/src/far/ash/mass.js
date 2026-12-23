// Stone, bone and nacre bodies made here: every part is merged into one geometry per place, one material for all of them (triplanar from the array texture).
// aS (bytes): x nacre 0..1 (0 raw rock), y occlusion, z seam that glows when alive (and holds a last ember when not), w random of the part. aH: how many metres above its root (life climbs with it)
import * as THREE from 'three';
import { surf, noise3, ridge3, tube, ico, M, sm, mix, TAU } from '../../world/structures/kit.js';
import { rng } from '../../core/noise.js';
import { ASHEN } from './shade.js';
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _m = new THREE.Matrix3();
export class Mass {
  constructor() { this.p = []; this.n = []; this.s = []; this.h = []; this.i = []; }
  add(g, m, f, { root = null, roots = 0 } = {}) { // f(x, y, z local, nx, ny, nz) -> [nacre, ao, seam, random]
    const P = g.attributes.position, N = g.attributes.normal, b = this.p.length / 3; if (m) _m.getNormalMatrix(m);
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); _v.set(x, y, z); _n.fromBufferAttribute(N, i); const s = f ? f(x, y, z, _n.x, _n.y, _n.z) : [0, 1, 0, 0]; if (m) { _v.applyMatrix4(m); _n.applyMatrix3(_m).normalize(); } this.p.push(_v.x, _v.y, _v.z); this.n.push(_n.x, _n.y, _n.z); this.s.push(...s); this.h.push(root === null ? Math.max(0, y - roots) : root); }
    const I = g.index; for (let k = 0; k < (I ? I.count : P.count); k++) this.i.push(b + (I ? I.getX(k) : k)); return this; }
  geometry() { const g = new THREE.BufferGeometry(), V = this.p.length / 3, n = new Int8Array(V * 4), s = new Uint8Array(V * 4); for (let i = 0; i < V; i++) { for (let k = 0; k < 3; k++) n[i * 4 + k] = this.n[i * 3 + k] * 127; for (let k = 0; k < 4; k++) s[i * 4 + k] = Math.max(0, Math.min(255, this.s[i * 4 + k] * 255)); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(s, 4, true)); g.setAttribute('aH', new THREE.Float32BufferAttribute(this.h, 1)); g.setIndex(V > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g; }
}
// ---------- shapes ----------
/** a slab he can stand on: flat top at y 0 with a worn rim, raw rock hanging under it. depth m, keel 0 blunt .. 1 pointed */
export function slab(r, depth, seed, { keel = 0.5, nu = 40, nv = 14, rough = 1, sides = 0 } = {}) {
  const edge = a => 1 + (noise3(Math.cos(a) * 1.4 + seed, Math.sin(a) * 1.4, seed * 3.1) * 0.10 + noise3(Math.cos(a) * 4 + seed, Math.sin(a) * 4, 7) * 0.05) * rough + (sides ? 0.03 * Math.cos(a * sides) : 0);
  return surf(nu, nv, (u, v) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a), e = r * edge(a); // v 0: middle of the top, then the rim, then down and in
    if (v < 0.30) { const k = v / 0.30, q = e * k * 0.965; return [c * q, noise3(c * q * 0.5 + seed, s * q * 0.5, 1) * 0.05 * (1 - k), s * q]; }
    const k = (v - 0.30) / 0.70, bulge = k < 0.08 ? 0.985 + k * 0.4 : 1.02 - Math.pow((k - 0.08) / 0.92, 1.25) * (0.45 + 0.55 * keel), n = ridge3(c * 1.3 + seed, k * depth * 0.22, s * 1.3, 4) - 0.5, q = Math.max(0.001, e * bulge * (1 + n * 0.30 * rough * sm(0, 0.12, k))); return [c * q, -0.02 - k * depth * (0.85 + 0.3 * noise3(c * 2 + seed, 3, s * 2) * keel), s * q]; });
}
/** the shelter: half of a great scallop, stuck in the ash with its ribbed back to the wind, curling over whoever sits in it. Opens towards +Z. v: outside up to the lip, then the smooth inside down again */
const FLIP = true;
export function hood(h, r, seed) {
  const A = 1.92; return surf(44, 26, (u, v) => { const k = u * 2 - 1, a = k * A, out = v < 0.5, t = out ? v * 2 : 2 - v * 2, end = 1 - Math.pow(Math.abs(k), 6), rib = Math.cos(a * 13), top = 1.98 - 1.02 * k * k + 0.055 * rib + 0.20 * noise3(a * 1.3 + seed, 2, seed) - (Math.abs(a - 0.55 * Math.sin(seed * 5)) < 0.13 ? 0.26 : 0), f = -0.16 + (top + 0.16) * t;
    const th = (0.05 + 0.17 * (1 - t * 0.7)) * end, R = r * (1 + 0.10 * Math.sin(f * 1.6)) + (out ? th + 0.055 * rib * sm(0.02, 0.3, t) * end : -th), cf = Math.cos(f), grow = 0.035 * Math.sin(f * 16 + noise3(a, f, seed) * 2) * (out ? 1 : 0.15);
    return [Math.sin(a) * (R + grow) * cf * (1 + 0.12 * sm(0, 1, t)), h * 0.86 * Math.sin(f) + (out ? th : -th) * Math.sin(f), -Math.cos(a) * (R + grow) * cf + 0.35 * t * t]; }, { closeU: false, flip: FLIP });
}
/** one bone of a spine, lying flat: a drum with two long wings and a crest underneath */
export function vertebra(r, seed, nu = 64, nv = 20) {
  return surf(nu, nv, (u, v) => { const a = u * TAU, c = Math.cos(a), s = Math.sin(a), wing = Math.pow(Math.abs(c), 14) * 0.85, fork = Math.pow(Math.max(0, -s), 10) * 0.35, e = r * (1 + (noise3(c * 1.8 + seed, s * 1.8, 2)) * 0.06);
    if (v < 0.28) { const k = v / 0.28; return [c * e * k, 0.02 * noise3(c * k * 3, s * k * 3, seed), s * e * k]; } const k = (v - 0.28) / 0.72, out = 1 + (wing + fork) * sm(0, 0.18, k) * sm(0.62, 0.3, k), q = e * out * (k < 0.5 ? 1.03 - 0.1 * k : 0.98 - (k - 0.5) * 1.5) * (1 + 0.05 * noise3(c * 5, k * 6, s * 5 + seed)); return [c * Math.max(0.001, q), -0.05 - k * r * 0.62 - wing * 0.5 * sm(0.1, 0.4, k) * (k < 0.6 ? 1 : 0.6), s * Math.max(0.001, q)]; });
}
export { surf, tube, ico, M, sm, mix, noise3, ridge3, rng, TAU };
// ---------- the material ----------
export function massMaterial(G, sh, { inst = false, grow = false } = {}) {
  const m = G.mat.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 }), { life: 0, wet: 0.5, rim: 0.5, uniforms: sh.u, vhead: 'attribute vec4 aS; attribute float aH; varying vec4 vS; varying float vH; varying highp vec3 vTp;' + (inst ? 'attribute vec4 aT; varying vec4 vT;' : '') + (grow ? 'attribute vec4 aG;' : ''),
    vert: `vS=aS; vH=aH; ${grow ? 'transformed=mix(aG.xyz,transformed,smoothstep(aG.w,aG.w+.22,aT.x*1.22)*(1.+.12*sin(clamp((aT.x*1.22-aG.w)*5.,0.,3.1416)))); ' : ''}${inst ? 'vT=aT; vTp=transformed+aT.zwz*13.;' : 'vTp=transformed+vec3(0.,0.,AZ);'}`.replace('AZ', '4600.'), head: sh.HEAD + ASHEN + 'varying vec4 vS; varying float vH; varying highp vec3 vTp;' + (inst ? 'varying vec4 vT;' : ''), surf: SURF.replace('/*LIFE*/', inst ? 'l.x=max(l.x,vT.x); l.z=max(l.z,vT.x*8.); float warn=vT.y;' : 'float warn=0.;') });
  m.name = grow ? 'ash bridge' : inst ? 'ash pipes' : 'ash mass'; return m;
}
const SURF = /* glsl */`{
 highp vec3 P=vTp; vec3 l=lfAt(vWPos.xz); vec2 gr=vwGrief(vWPos); /*LIFE*/ vec3 N0=normalize(vwN); float dist=distance(cameraPosition,vWPos); float na=vS.x, ao=vS.y;
 float climb=smoothstep(0.,1.2,l.z*3.2-vH*.9+1.)*l.x; float brim=climb*(1.-climb)*4.*smoothstep(.6,.95,l.x)*smoothstep(6.,3.5,l.z);
 vec3 w=pow(abs(N0),vec3(5.)); w/=w.x+w.y+w.z; vec4 a=vec4(0.); highp vec3 q=P*mix(.19,.27,na);
 vec2 sx=N0.x<0.?vec2(-1.,1.):vec2(1.); vec4 tx1=w.x>.02?texture(tT,vec3(q.z,q.y,0.)):vec4(.3,.5,.5,.5), ty=w.y>.02?texture(tT,vec3(q.xz,0.)):vec4(.3,.5,.5,.5), tz=w.z>.02?texture(tT,vec3(q.x,q.y,0.)):vec4(.3,.5,.5,.5);
 a=tx1*w.x+ty*w.y+tz*w.z; vec3 dn=vec3(0.,tx1.a-.5,tx1.b-.5)*w.x+vec3(ty.b-.5,0.,.5-ty.a)*w.y+vec3(tz.b-.5,tz.a-.5,0.)*w.z;
 float top=smoothstep(.55,.9,N0.y), n=vwWarp(P*vec3(.9,.7,.9))*.6+vwWarp(P.zxy*2.7)*.4; vec4 pv=texture(tT,vec3(P.xz*.135,1.)); float pave=top*na; float crack=smoothstep(.10,.0,pv.r)*pave;
 float line=.5+.5*sin(P.y*7.+n*2.2+(P.x+P.z)*1.1); // growth rings of shell
 vec3 rock=vec3(.17,.165,.16)*(.42+2.*a.r)*(.55+.75*a.g); vec3 shell=vec3(.34,.33,.32)*(.72+.22*line+.25*(a.r-.3)); vec3 raw=mix(rock,shell,na); raw=mix(raw,vec3(.30,.29,.285)*(.8+.4*pv.g),pave*.8); raw*=1.-.8*crack;
 vec3 V=normalize(cameraPosition-vWPos); float nv=max(dot(V,N0),0.); vec3 ir=ashIrid(nv*.55+line*.10+vS.w,.15+vS.w*.3); vec3 mo=texture(tS,vec3(P.xz*.4,0.)).rgb; mo*=mo;
 vec3 pearl=mix(vec3(.50,.44,.39),ir*vec3(.72,.62,.70),.46)*(.66+.25*line+.4*(a.r-.3)); vec3 liv=mix(rock*vec3(.8,1.,1.05),pearl,na); liv*=1.-.7*crack; float turf=smoothstep(.55,.85,N0.y+n*.3)*(1.-pave*smoothstep(-.35,.25,n))*smoothstep(1.5,4.,l.z+n); liv=mix(liv,mo*vec3(1.,1.45,1.1)*1.6+vec3(.002,.005,.004),turf);
 float dust=top+.0; vec3 A=ashen(raw*2.1,climb,N0.y,n,ao*a.g); vec3 B=liv; diffuseColor.rgb=mix(A,B,climb)*(.30+.70*ao)*(1.-.3*gr.y*(1.-climb));
 vec4 fx=texture(tS,vec3((P.xz*w.y+vec2(P.x+P.z,P.y)*(1.-w.y))*.21,2.)); float run=pow(max(.5+.5*sin(fx.z*12.566-uTime*1.4),0.),4.); vec3 seamC=mix(vec3(.10,1.,.85),vec3(1.25,.66,.22),smoothstep(-.3,.5,n+vS.w-.5));
 vec3 em=seamC*climb*(fx.x*fx.x*(.10+.7*run)*(1.-turf)*(.4+.6*(1.-na))+crack*(.25+.35*run)); em+=vec3(1.8,.95,.34)*brim*(.25+1.2*a.g*fx.x+.3*a.r);
 float s=vS.z*(.75+.25*sin(uTime*1.7+vS.w*20.)); s*=s*(.25+1.5*smoothstep(.55,.2,a.g)); em+=mix(vec3(1.5,.36,.07)*.22,mix(vec3(1.2,.72,.3),seamC,.5)*.9,climb)*s+vec3(1.9,1.15,.45)*warn*s*2.2;
 totalEmissiveRadiance+=em; roughnessFactor=mix(.95,mix(.75,.20+.25*a.g,na*(1.-turf)),climb); vec3 N=normalize(N0+dn*mix(1.25,.7,na)*smoothstep(90.,14.,dist)+vec3(pv.b-.5,0.,.5-pv.a)*pave*1.1); totalEmissiveRadiance+=doorLit(vWPos,N)*diffuseColor.rgb*1.4; normal=normalize((viewMatrix*vec4(N,0.)).xyz); }`;
