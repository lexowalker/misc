// What stands about on the grey land: the dead coral forest, the ribs of leviathans, the shelters, steps and rims.
import * as THREE from 'three';
import { Herd, levels, indoors } from './herd.js';
import { Mass, slab, hood, massMaterial, M, noise3, rng, sm } from './mass.js';
import { ASHEN } from './shade.js';
import { roadDist } from './ground.js';
import { noise2 } from '../../core/noise.js';
const PI = Math.PI;
// how a model of the library dies and lives. climb: seconds a full height of 1 takes. aT: x hue 0..1, y phase, z how broken 0..1, w unused
export function livingMaterial(G, sh, src, { wind = 0, sway = 0, kind = 'coral', rim = 0.5, fade = null }) {
  const m = src; m.metalness = 0; m.metalnessMap = null; m.emissive?.setScalar(0); m.emissiveMap = null; m.side = THREE.FrontSide;
  const vhead = `attribute vec4 _mask,_aux,aT; varying vec4 vK,vX,vT; varying vec3 vL; ${sh.VERT}`, coral = kind === 'coral';
  const vert = coral ? `vK=_mask; vX=_aux; vT=aT; vL=lfAt(vwM[3].xz); float gk=vL.x*smoothstep(0.,1.6,vL.z-_mask.w*1.6); { float sz=length(vwM[1].xyz); vec2 g=vwGrief(vwM[3].xyz); float t=uTime*.8+aT.y*6.283; vec3 s=vec3(sin(t+position.y*.35),0.,cos(t*.83+position.y*.3))*_mask.x*(.10+.16*sin(t*.31+position.x))*gk; s+=vec3(.0,-.3,.55)*_mask.x*_mask.x*g.x; transformed+=s; transformed+=normal*(gk*.05*(1.+.35*sin(uTime*1.3-position.y*.7+aT.y*6.283))-.035*(1.-gk))*_mask.x; }`
    : `vK=_mask; vX=_aux; vT=aT; vL=vec3(0.);`;
  return G.mat.lit(m, { life: 0, wet: 0.5, rim, fade, trans: coral ? 0.35 : 0, uniforms: sh.u, vhead, vert, head: sh.HEAD + ASHEN + 'varying vec4 vK,vX,vT; varying vec3 vL;', surf: coral ? CORAL : BONE });
}
const CORAL = /* glsl */`{ vec3 l=vL; float n=vwWarp(vWPos*vec3(1.1,.9,1.1)+vec3(0.,0.,460.))*.6+vwWarp(vWPos.zxy*3.1)*.4; float c=l.z-vK.w*1.7+n*.16; float k=l.x*smoothstep(0.,.35,c); float brim=l.x*exp(-abs(c-.12)*5.)*step(l.z,7.9);
 vec3 al=diffuseColor.rgb; float h=vT.x; vec3 tint=h<.34?vec3(1.):h<.56?vec3(1.05,.95,.38):h<.78?vec3(.50,.55,1.7):vec3(.28,1.25,1.15); vec3 col=h<.34?al*vec3(1.05,.78,.86):mix(al,vec3(dot(al,vec3(.5,.3,.2))),.75)*tint*1.35; col=mix(col,vec3(.95,.82,.74),vK.y*.55);
 float ao=mix(.35,1.,vX.y); vec3 A=ashen(al*.8,0.,vwN.y,n,vX.y); A*=mix(1.,.62,smoothstep(.2,.7,n)*(1.-vK.y)); col*=mix(vec3(.34,.30,.42),vec3(.95),smoothstep(.0,.75,vK.x*.6+vK.y*.6+.15*n)); diffuseColor.rgb=mix(A,col*(.35+.65*vX.y),k);
 float run=pow(.5+.5*sin(vK.w*16.-uTime*2.1+vT.y*6.283),5.); vec3 vc=h<.34?vec3(.10,.95,.95):h<.56?vec3(1.2,.36,.30):h<.78?vec3(1.,.42,1.1):vec3(1.2,.8,.25); vec3 tc=h<.34?vec3(1.3,.46,.34):h<.56?vec3(1.3,.86,.30):h<.78?vec3(.55,.50,1.5):vec3(.25,1.2,1.);
 totalEmissiveRadiance=vc*vK.z*(.16+1.5*run+2.*brim)*k+tc*vK.y*vK.y*(.42+.35*sin(uTime*1.1+vX.z*9.))*k+al*vX.x*.10*k+vec3(1.9,1.0,.36)*brim*(.5+.9*smoothstep(-.1,.5,n));
 roughnessFactor=mix(.95,mix(.42,.30,vX.x),k); }`;
const BONE = /* glsl */`{ vec3 l=lfAt(vWPos.xz); vec2 g=vwGrief(vWPos); float n=vwWarp(vWPos*vec3(.33,.27,.33)+vec3(0.,0.,1518.))*.6+vwWarp((vWPos.zxy+vec3(4600.,0.,0.))*1.1)*.4; float hh=vK.x*vT.w*.055; float c=l.z-hh-.2+n*.35; float k=l.x*smoothstep(0.,.8,c); float brim=smoothstep(.6,.95,l.x)*exp(-abs(c-.25)*3.)*step(l.z,7.9);
 vec3 al=diffuseColor.rgb; float up=vwN.y; vec3 A=ashen(al*.95,0.,up,n,vX.y); A*=.80+.35*smoothstep(-.3,.6,n); vec4 fx=texture(tS,vec3(vec2(vK.x*7.+vK.w*3.1,(vWPos.x+vWPos.z+4600.)*.11),2.)); vec3 mo=texture(tS,vec3((vWPos.xz+vec2(0.,AZ))*.33,0.)).rgb; mo*=mo;
 vec3 V=normalize(cameraPosition-vWPos); vec3 ir=ashIrid(max(dot(V,vwN),0.)*.6+vK.x*.8,.1); vec3 B=al*mix(vec3(1.25,1.10,.92),ir*1.5,.28); float turf=smoothstep(.25,.75,up+n*.45)*smoothstep(1.5,4.,l.z+n)*(1.-vK.x*.6); B=mix(B,mo*vec3(1.05,1.5,1.05)*1.7,turf); diffuseColor.rgb=mix(A,B*(.4+.6*vX.y),k)*(1.-.3*g.y*(1.-k));
 float run=pow(.5+.5*sin(vK.x*11.-uTime*1.3+vK.w*7.),6.); float script=fx.x*fx.x*vK.z; totalEmissiveRadiance+=mix(vec3(.12,1.05,.90),vec3(1.3,.72,.26),smoothstep(.2,.8,vK.x))*script*(.30+1.8*run)*k*(1.-turf)+vec3(1.8,.95,.34)*brim*(.12+1.4*fx.x);
 roughnessFactor=mix(.95,.42,k*(1.-turf)); }`;

export async function buildThings(X) {
  const { G, stage, sh, ground } = X, L = stage.L, H = ground.height, herds = [], add = o => { herds.push(new Herd(G, stage, o)); return herds[herds.length - 1]; };
  // ---------- ribs: the five of the layout and a few giants on the rim ----------
  const RB = await levels(stage, 'ribs', [0.95, 1e9], [2, 20]);
  if (RB) { const it = L.RIBCAGES.map((r, i) => ({ m: M(r.x, H(r.x, r.z) - r.h * 0.012, r.z, r.yaw, [r.h, r.h, r.len / 1.095]), a: [0, i * 0.37 % 1, 0, r.h] })); for (const [x, z, h, yaw, sink] of [[-128, -4486, 74, 0.5, 9], [122, -4448, 60, -0.35, 6], [138, -4612, 96, 0.25, 14], [168, -4790, 78, 0.9, 12], [-40, -4964, 104, 1.45, 18], [-176, -4850, 92, -0.7, 14]]) it.push({ m: M(x, H(x, z) - sink, z, yaw, [h, h, h], 0, (x % 3) * 0.05), a: [0, 0.3, 0, h] });
    add({ name: 'ribs', lods: RB.lods, mat: livingMaterial(G, sh, RB.mat, { kind: 'bone' }), items: it, shadow: 0 }); stage.item('ribs'); }
  // ---------- the forest ----------
  const CO = await levels(stage, 'coral', [2.2 * 12, 7.5 * 12, 1e9], [2, 14, 90]);
  if (CO) { const R = rng(4417), it = [], solid = [], E = { d: 0 }, bad = (x, z, r) => { if (H(x, z) < -1.6 || Math.hypot(x, z + 4770) < 60 + r) return true; for (const p of L.PLATFORMS) if (p.stage === 'ash' && Math.hypot(p.x - x, p.z - z) < p.r + 4 + r) return true; for (const p of [...L.SHELTERS, ...L.STATUES]) if (Math.hypot(p.x - x, p.z - z) < 4.5 + r) return true; for (const p of L.MOTES2) if (p.stage === 'ash' && Math.hypot(p.x - x, p.z - z) < 3 + r) return true;
      for (const p of L.RIBCAGES) if (Math.hypot(p.x - x, p.z - z) < p.len * 0.62 + r * 0.6) return true; for (const p of L.PIPES.list) if (Math.hypot(p[0] - x || p.x - x, p.z - z) < 13) return true; for (const e of it) if (Math.hypot(e.x - x, e.z - z) < (e.s + r) * 2.1) return true; return false; };
    for (let k = 0; k < 2600 && it.length < 118; k++) { const x = (R() * 2 - 1) * 152, z = -4396 - R() * 540, s = 0.42 + R() * R() * 1.25, d = roadDist(x, z); L.edgeAt('ash', x, z, E); if (d < 5.5 + s * 5 || E.d > 26) continue; const den = noise2(x * 0.021 + 5, (z + 4600) * 0.021) + (d < 26 ? 0.16 : 0); if (den < 0.02 + R() * 0.25 || bad(x, z, s * 2)) continue;
      it.push({ x, z, s, m: M(x, H(x, z) - 0.25 * s, z, R() * 7, [s, s * (0.85 + R() * 0.4), s], (R() - 0.5) * 0.16, (R() - 0.5) * 0.16), a: [Math.min(0.99, Math.max(0, (noise2(x * 0.017 + 40, z * 0.017) + 0.5) * 0.9 + (R() - 0.5) * 0.35)), R(), R(), s * 12] }); if (E.d < 1) solid.push([x, z, s]); }
    for (const [x, z, s] of solid) { const y = H(x, z); stage.collider({ type: 'cyl', x, z, r: 0.95 * s, y0: y - 1, y1: y + 5 * s, top: 'none', surface: 'coral', noLedge: true }); }
    X.corals = add({ name: 'coral', lods: CO.lods, mat: livingMaterial(G, sh, CO.mat, { kind: 'coral' }), items: it, shadow: 26, far: 235 }); X.coralItems = it; }
  // ---------- shelters, steps, rims: one geometry for the near land, one for the hub ----------
  const near = new Mass(), hub = new Mass(), west = new Mass(), east = new Mass(), of = (z, x) => z > -4640 ? near : z > -4700 && Math.abs(x) < 30 ? hub : x < 0 ? west : east, top = (r, seed) => (x, y, z, nx, ny) => { const d = Math.hypot(x, z) / r; return [y > -0.12 ? 0.75 : 0.1, y > -0.12 ? 0.75 + 0.25 * d : 0.55 + 0.35 * noise3(x, y, z), y < -0.05 && y > -0.35 ? 0.35 : 0, seed % 1]; };
  L.SHELTERS.forEach((s, i) => { if (s.kind !== 'rock') return; const y = H(s.x, s.z), yaw = Math.atan2(s.x - 0, s.z + 4770); const r = s.r * 0.70; of(s.z, s.x).add(hood(s.h, r, i * 1.7), M(s.x, y - 0.1, s.z, yaw), (x, yy, z, nx, ny, nz) => { const q = Math.hypot(x, z) / r, ins = x * nx + z * nz + (yy - 0.5) * ny < 0; return [ins ? 1 : 0.55, ins ? 0.72 + 0.28 * sm(0.2, 2.6, yy) : 0.5 + 0.5 * sm(0, 1.6, yy), 0, (i * 0.37) % 1]; });
    const old = stage.solid('rock' + i); if (old) { old.enabled = false; for (let k = -2; k <= 2; k++) { const a = yaw + Math.PI + k * 0.72; stage.collider({ type: 'box', x: s.x + Math.sin(a) * r, z: s.z + Math.cos(a) * r, y: y + s.h * 0.4 - 0.5, hx: r * 0.40, hy: s.h * 0.4 + 0.5, hz: 0.22, yaw: a, top: 'none', surface: 'stone', noLedge: true }); } }
    G.env?.lamp?.('nook' + i, { x: s.x + Math.sin(yaw) * 0.4, y: y + 0.9, z: s.z + Math.cos(yaw) * 0.4, r: 4.2, color: [1, 0.66, 0.36], k: 1.5 });
    const lx = s.x + Math.sin(yaw) * 0.9, lz = s.z + Math.cos(yaw) * 0.9; G.life?.bloom?.(lx, lz, 2.4, { power: 0.9, secs: 0.05, quiet: true, kind: 'step' }); }); stage.item('rocks');
  for (const p of L.PLATFORMS) { if (p.stage !== 'ash' || !(p.kind === 'rim' || p.kind === 'rock')) continue; const s = Math.abs(p.x * 1.3 + p.z * 0.7) % 9; of(p.z, p.x).add(slab(p.r * 1.02, p.kind === 'rim' ? 9 : 5 + p.y * 0.4, s, { keel: p.kind === 'rim' ? 0.35 : 0.1, nu: 44, nv: 16 }), M(p.x, p.y, p.z, s), top(p.r, s), { roots: -4 }); stage.item(p.id); }
  await stage.slice(); const mat = X.mass = massMaterial(G, sh); X.massMeshes = []; for (const [n, g] of [['near', near], ['hub', hub], ['west', west], ['east', east]]) { if (!g.i.length) continue; const m = new THREE.Mesh(g.geometry(), mat); m.name = 'ash:' + n; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; stage.add(m); X.massMeshes.push(m); }
  return { herds, endFrame() { const deep = indoors(G.camera); for (const m of X.massMeshes) { m.visible = !deep || m.name === 'ash:hub'; if (m.name === 'ash:west' || m.name === 'ash:east') m.castShadow = Math.abs(G.camera.position.x) > 30; } for (let i = 0; i < herds.length; i++) herds[i].frame(G.camera); }, wake() { for (const h of herds) { h.dirty = true; } }, update() { if (!this.seeded && stage.clock > 0.2) this.seeded = true; } };
}
