// What the second and the last chapter need on the Turning Ground. Everything here is hidden and still until the beats offer and dawn, so chapter one never sees it.
// G.structures.offer {palm {collider, pos, r, enable(on), k(0..1)}, spots[i] {pos, r, k 1..0, clear(instant)}}   G.structures.dawn {seat {pos, yaw, y}, show(on), calm(k), light(k)}
import * as THREE from 'three';
import { Soup, noise3, rng, sm, M } from './kit.js';
import { stone } from './mats.js';
import { SLATE, stoneCol, slab, boulder, tint } from './parts.js';
import { shader, OVER } from './effects.js';
import { mesh } from './ground.js';
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
export async function build(G, tex, out, S) {
  const L2 = await import('../layout2.js'), OF = L2.OFFER, C = G.layout.SANCTUM, scene = G.scene, V = (x, y, z) => new THREE.Vector3(x, y, z);
  // ---------- the open palm: something to stand on. fauna draws the hand
  const pa = OF.lift.path, pt = (k, o) => { const x = clamp(k) * (pa.length - 1), i = Math.min(pa.length - 2, Math.floor(x)), w = x - i, a = pa[i], b = pa[i + 1]; return o.set(a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w); }, P0 = OF.palm, q = V(0, 0, 0);
  const col = { type: 'cyl', x: P0.x, z: P0.z, r: P0.r, y0: P0.y - 1.2, y1: P0.y, top: 'flat', surface: 'stone', noCam: true, noSafe: true, enabled: false }; let added = false, kNow = 0;
  const palm = { collider: null, pos: V(P0.x, P0.y, P0.z), r: P0.r, enable(on = true) { if (on && !added && G.phys) { added = true; G.phys.add(col); } col.enabled = !!on; palm.collider = on ? col : null; if (on) palm.k(kNow); }, k(k) { if (k === undefined) return kNow; kNow = clamp(k); pt(kNow, q); palm.pos.copy(q); if (added && col.enabled) G.phys.place(col, q.x, q.y, q.z); return kNow; } };
  // ---------- ash that lies on the mirror where he stands to open his hand
  const spots = OF.ash.map((a, i) => ({ pos: V(a.x, a.y, a.z), r: a.r, k: 1, to: 1, i, clear(instant) { this.to = 0; if (instant) this.k = 0; } })), uK = { value: V(1, 1, 1) }, uA = { value: spots.map(s => new THREE.Vector4(s.pos.x, s.pos.z, s.r * 0.86, s.i * 7.3)) };
  const g = new THREE.CircleGeometry(C.r - 0.6, 64); g.rotateX(-Math.PI / 2); g.translate(C.x, C.y + 0.012, C.z);
  const ash = mesh(g, shader(G, { ...OVER, uniforms: { uK, uA }, vertexShader: 'varying highp vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `varying highp vec3 vP; uniform vec3 uK; uniform highp vec4 uA[3]; void main(){ float a=0.,hot=0.; highp vec2 p=vP.xz; float n=fb(p*.9),n2=fb(p*3.7+n*2.);
    for(int i=0;i<3;i++){ float k=i==0?uK.x:i==1?uK.y:uK.z; if(k<.004) continue; highp vec2 q=p-uA[i].xy; float an=atan(q.y,q.x),l=length(q)/uA[i].z; float edge=.62+.30*sin(an*3.+uA[i].w)*.4+.34*(n-.5)*2.; float d=smoothstep(edge+.16,edge-.22,l); float gone=smoothstep(k*1.5-.45,k*1.5,n2*.7+l*.4); hot+=(1.-abs(gone*2.-1.))*d*step(k,.995); a=max(a,d*(1.-gone)*(.80+.20*smoothstep(.3,.6,n2))); }
    if(a+hot<.004) discard; vec3 amb=vwAmbient(vP,vec3(0.,1.,0.)); vec3 c=mix(vec3(.16,.155,.155),vec3(.50,.48,.465),smoothstep(.25,.75,n2))*(uMoonCol*max(uMoonDir.y,0.)*.6+amb*2.0)+vec3(1.,.74,.36)*hot*1.4; c=mix(uFogCol,c,exp(-distance(vP,cameraPosition)*.004)); gl_FragColor=vec4(c,clamp(a*.94+hot*.6,0.,1.)); }` }), scene, { recv: false, order: 2 }); ash.name = 'offer-ash'; ash.visible = false;
  // ---------- a stone for Orun beside the edge, worn by nobody yet, and three smaller ones
  const E = L2.DAWN.edge, sun = V(0.62, 0, -0.78).normalize(), sx = E.x + 3.3, sz = E.z + 2.2, H = 0.52, yaw = Math.atan2(sun.x, sun.z), B = new Soup(), r = rng(9), cs = stoneCol(tint(SLATE, 1.15), 0.5);
  B.add(slab(2.0, H + 0.25, 1.25, 911, 0.09, 3, 1.2), M(sx, C.y + H / 2 - 0.13, sz, yaw), { col: cs, surf: [0.3, 0, 0, 0] }); for (let i = 0; i < 4; i++) { const a = 1 + i * 1.7, s = 0.18 + 0.2 * r(); B.add(boulder(920 + i, 1), M(sx + Math.cos(a) * 1.45, C.y + s * 0.3, sz + Math.sin(a) * 1.1, r() * 6, [s * 1.4, s, s]), { col: cs, surf: [0.2, 0, 0, 0] }); }
  const bench = mesh(B.geometry(), stone(G, tex, {}), scene, { cast: true }); bench.name = 'dawn-seat'; bench.visible = false; bench.castShadow = true; out.tris += B.tris;
  const seatCol = { type: 'box', x: sx, y: C.y + H / 2, z: sz, hx: 1.0, hy: H / 2, hz: 0.62, yaw, surface: 'stone', enabled: false }; let seatIn = false, shown = false, calmTo = null, lightTo = null;
  const dawn = { seat: { pos: V(sx, C.y + H, sz), yaw, y: C.y + H }, show(on = true) { shown = !!on; bench.visible = shown; if (shown && !seatIn && G.phys) { seatIn = true; G.phys.add(seatCol); } seatCol.enabled = shown; }, calm(k) { calmTo = k == null ? null : clamp(k); }, light(k) { lightTo = k == null ? null : clamp(k); } };
  S.offer = { palm, spots }; S.dawn = dawn; G.ev.on('far-ash', i => spots[i]?.clear()); let was = '';
  const reset = b => { if (b === 'offer') { for (const s of spots) { s.to = s.k = G.story?.far?.ash?.[s.i] ? 0 : 1; } palm.enable(true); palm.k(G.story?.far?.lift || 0); } else if (was === 'offer') palm.enable(false); if (b === 'dawn' || b === 'end' || b === 'day') dawn.show(true); else if (shown) dawn.show(false); was = b; };
  return { update(dt) {
    const b = G.story?.beat || ''; if (b !== was) reset(b); const home = G.camera.position.z > -950; if (!home) return;
    if (added && col.enabled && G.story?.far?.lift > kNow + 1e-4) palm.k(G.story.far.lift);
    let any = 0; for (const s of spots) { s.k += Math.sign(s.to - s.k) * Math.min(Math.abs(s.to - s.k), dt / 2.2); any = Math.max(any, s.k); } uK.value.set(spots[0].k, spots[1].k, spots[2].k); ash.visible = any > 0.004 && b === 'offer' && G.camera.position.y > C.y;
    const d = Math.max(G.story?.far?.dawn || 0, G.sky?.dawn || 0), wc = calmTo ?? sm(0.12, 0.6, d), wl = lightTo ?? sm(0.10, 0.45, d), e = 1 - Math.exp(-dt * 1.5); out.calm += (wc - out.calm) * e; if (out.calm < 1e-4) out.calm = 0; if (out.calm) out.uCalmT.value += dt * out.calm; out.uDawnF.value = wl;
  } };
}
