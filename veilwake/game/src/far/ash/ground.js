// The land itself: dunes of ash with a broken nacre road running through them, the crack, the pits, and the turf, veins and pools that come back.
import * as THREE from 'three';
import { fbm, noise2, smooth, clamp } from '../../core/noise.js';
import * as L from '../../world/layout2.js';
import { ASHEN } from './shade.js';
export const S = 1.2, NX = 321, NZ = 513, X0 = -192, ZN = -4340, Z0 = ZN - (NZ - 1) * S; // row 0 is the far edge
const E = { d: 0, x: 0, z: 0 }, seg = (P, x, z) => { let b = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)), qx = ax + dx * k - x, qz = az + dz * k - z; b = Math.min(b, qx * qx + qz * qz); } return Math.sqrt(b); };
const HUB2 = L.HUB_PATH.map(([x, z]) => [-x, z]), RING = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI * 2; return [Math.sin(a) * 66, -4770 + Math.cos(a) * 66]; }), DOOR = [[0, -4672], [0, -4722]], REEFW = [[0, -4836], [0, -4852]];
export const roadDist = (x, z) => Math.min(seg(L.ASH_PATH, x, z), seg(L.HUB_PATH, x, z), seg(HUB2, x, z), seg(RING, x, z) + 1.2, seg(DOOR, x, z), seg(REEFW, x, z));
/** what is drawn: the walkable height inside the edges, dunes that rise and roll outside of them where nobody can stand */
export function drawnHeight(H, x, z) { L.edgeAt('ash', x, z, E); const h = H(x, z), o = E.d - 5; if (o <= 0) return h; const k = smooth(0, 40, o), d = fbm(x * 0.011 + 3, (z + 4600) * 0.016, 4), r = 1 - Math.abs(noise2(x * 0.019 + 9, (z + 4600) * 0.013)) * 2; return h + k * (d * 13 + Math.max(0, r) * r * 9 - 2) + smooth(70, 170, o) * 8; }
export async function buildGround(G, stage, sh) {
  const H0 = stage.spec.height, H = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) H[j * NX + i] = drawnHeight(H0, X0 + i * S, Z0 + j * S); if (!(j & 7)) await stage.slice(); }
  const at = (i, j) => H[clamp(j, 0, NZ - 1) * NX + clamp(i, 0, NX - 1)], group = new THREE.Group(); group.name = 'ash ground';
  // ---- control map (normal, road, hollow) and the height map the plants stand on
  const C = new Uint8Array(NX * NZ * 4), Hh = new Uint16Array(NX * NZ), PD = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) { const k = j * NX + i, x = X0 + i * S, z = Z0 + j * S, e = 0.6; const inner = Math.abs(x) < 168; const dx = inner ? drawnHeight(H0, x - e, z) - drawnHeight(H0, x + e, z) : (at(i - 1, j) - at(i + 1, j)) / 2, dz = inner ? drawnHeight(H0, x, z - e) - drawnHeight(H0, x, z + e) : (at(i, j - 1) - at(i, j + 1)) / 2, l = 1 / Math.hypot(dx, 1.2, dz);
    const rd = PD[k] = roadDist(x, z), avg = (at(i - 6, j) + at(i + 6, j) + at(i, j - 6) + at(i, j + 6) + at(i - 4, j - 4) + at(i + 4, j + 4) + at(i + 4, j - 4) + at(i - 4, j + 4)) / 8;
    C[k * 4] = 127.5 + 127.5 * dx * l; C[k * 4 + 1] = 127.5 + 127.5 * dz * l; C[k * 4 + 2] = 255 * smooth(7.5, 1.2, rd + noise2(x * 0.19, z * 0.19) * 2.4); C[k * 4 + 3] = 255 * clamp(0.5 + (avg - H[k]) * 0.8); Hh[k] = THREE.DataUtils.toHalfFloat(H[k]); } if (!(j & 3)) await stage.slice(); }
  const lin = t => { t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }, tC = lin(new THREE.DataTexture(C, NX, NZ)), tH = new THREE.DataTexture(Hh, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); tH.unpackAlignment = 2; lin(tH); tC.name = 'ash control'; tH.name = 'ash height';
  // ---- adaptive mesh: right-triangulated irregular network, splits come in matching pairs, so there are no cracks
  const TS = 512, GS = TS + 1, ox = 96, err = new Float32Array(GS * GS), hAt = (x, y) => at(x - ox, y), inside = x => x >= ox && x < ox + NX, tolK = G.quality.name === 'low' ? 1.8 : 1;
  for (let i = TS * TS * 2 - 3, np = TS * TS - 2; i >= 0; i--) { if (!(i & 16383)) await stage.slice();
    let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = TS; else ax = ay = cy = TS;
    while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; }
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1, m = my * GS + mx; let e = 0;
    if (inside(mx)) { const k = my * NX + mx - ox, h = H[k], len = Math.abs(ax - bx) + Math.abs(ay - by), x = X0 + (mx - ox) * S, z = Z0 + my * S; L.edgeAt('ash', x, z, E); let tol = 0.05 + clamp(PD[k] / 40) * 0.12 + Math.max(0, E.d) * 0.011; if (h < -8) tol = 1.4; e = Math.abs((hAt(ax, ay) + hAt(bx, by)) / 2 - h) / (tol * tolK); if (len > (PD[k] < 6 ? 14 : 44)) e = 9; }
    if (i < np) e = Math.max(e, err[((ay + cy) >> 1) * GS + ((ax + cx) >> 1)], err[((by + cy) >> 1) * GS + ((bx + cx) >> 1)]); if (e > err[m]) err[m] = e; }
  const cells = new Map(), floorY = -46, emit = (ax, ay, bx, by, cx, cy) => {
    const gx = (ax + bx + cx) / 3 - ox, gy = (ay + by + cy) / 3; if (gx < 0 || gx > NX - 1 || Math.max(hAt(ax, ay), hAt(bx, by), hAt(cx, cy)) < floorY) return; const wx = X0 + gx * S, wz = Z0 + gy * S; if ((wx - L.HUSK.x) ** 2 + (wz - L.HUSK.z) ** 2 < 33 * 33) return; // the glass floor lies there
    const key = Math.floor((ZN - wz) / 88) * 3 + (wx < -58 ? 0 : wx > 58 ? 2 : 1); let c = cells.get(key); if (!c) cells.set(key, c = { p: [], i: [], m: new Map() });
    const v = (x, y) => { const id = y * GS + x; let q = c.m.get(id); if (q === undefined) { q = c.p.length / 3; c.m.set(id, q); c.p.push(X0 + clamp(x - ox, 0, NX - 1) * S, hAt(x, y), Z0 + y * S); } return q; }, a = v(ax, ay), b = v(bx, by), d = v(cx, cy); (bx - ax) * (cy - ay) - (by - ay) * (cx - ax) < 0 ? c.i.push(a, b, d) : c.i.push(a, d, b); };
  const split = (ax, ay, bx, by, cx, cy) => { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && err[my * GS + mx] > 1) { split(cx, cy, ax, ay, mx, my); split(bx, by, cx, cy, mx, my); } else emit(ax, ay, bx, by, cx, cy); };
  split(0, 0, TS, TS, TS, 0); await stage.slice(); split(TS, TS, 0, 0, 0, TS); await stage.slice();
  const U = { ...sh.u, tC: { value: tC }, tH: { value: tH }, uGrid: { value: new THREE.Vector4(X0 - S / 2, Z0 - S / 2, 1 / (NX * S), 1 / (NZ * S)) } };
  const mat = G.mat.lit(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 }), { life: 0, wet: 0.5, uniforms: U, head: sh.HEAD + ASHEN + HEAD, surf: SURF, frag: FRAG }); mat.name = 'ash ground'; let tris = 0;
  const geom = (p, i) => { const g = new THREE.BufferGeometry(), n = new Int8Array(p.length / 3 * 4); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); for (let k = 1; k < n.length; k += 4) n[k] = 127; g.setAttribute('normal', new THREE.BufferAttribute(n, 4, true)); g.setIndex(p.length / 3 > 65535 ? new THREE.BufferAttribute(new Uint32Array(i), 1) : new THREE.BufferAttribute(new Uint16Array(i), 1)); g.computeBoundingSphere(); return g; };
  for (const [key, c] of [...cells].sort((a, b) => a[0] - b[0])) { const m = new THREE.Mesh(geom(c.p, c.i), mat); m.name = 'ash' + key; m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); tris += c.i.length / 3; }
  // ---- the land goes on to the horizon: coarse dunes round the fine mesh
  const far = []; for (const north of [false, true]) { const p = [], ix = [], D = 26, m = new Map(), v = (i, j) => { const id = i * 4096 + j; let q = m.get(id); if (q === undefined) { const x = i * D, z = -4600 + j * D, o = Math.max(Math.abs(x) - 188, z - ZN + 4, Z0 + 4 - z), y = drawnHeight(H0, x, z) * smooth(-30, 60, o) + 5 - 16 * smooth(24, -30, o) + smooth(60, 700, o) * 26; q = p.length / 3; m.set(id, q); p.push(x, y, z); } return q; };
    for (let j = north ? 10 : -48; j < (north ? 24 : 10); j++) { for (let i = -36; i < 36; i++) { const x = (i + 0.5) * D, z = -4600 + (j + 0.5) * D; if (Math.abs(x) < 160 && z < ZN - 30 && z > Z0 + 30) continue; const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); ix.push(a, c, b, b, c, d); } await stage.slice(); }
    const o = new THREE.Mesh(geom(p, ix), mat); o.name = north ? 'ash north' : 'ash horizon'; o.matrixAutoUpdate = false; far.push(o); group.add(o); tris += ix.length / 3; }
  const h = (x, z) => { const u = clamp((x - X0) / S, 0, NX - 1.001), v = clamp((z - Z0) / S, 0, NZ - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + NX] * (1 - a) + H[k + NX + 1] * a) * b; };
  stage.add(group); return { group, mat, U, tris, height: h, north: far[1], tC, tH, H };
}
const HEAD = /* glsl */`uniform sampler2D tC; uniform highp vec4 uGrid; float gPool=0.; vec3 gN=vec3(0.,1.,0.);
vec4 tx(highp vec2 u,float l){ return texture(tT,vec3(u,l)); }
vec4 ts(highp vec2 u,float l){ return texture(tS,vec3(u,l)); }
`;
const SURF = /* glsl */`{
 highp vec3 P=vWPos; highp vec2 q=vec2(P.x,P.z+AZ); float dist=distance(cameraPosition,P); highp vec2 cu=(P.xz-uGrid.xy)*uGrid.zw; vec4 ct=texture(tC,cu); vec3 N0; N0.xz=ct.xy*2.-1.; N0.y=sqrt(max(.01,1.-dot(N0.xz,N0.xz)));
 float outer=max(step(cu.x,.004)+step(.996,cu.x)+step(cu.y,.004)+step(.996,cu.y),0.); if(outer>.5){ vec3 fx=dFdx(P),fy=dFdy(P); N0=normalize(cross(fx,fy)); N0*=sign(N0.y); ct.z=0.; ct.w=.5; }
 vec4 nn=ashN2(q); float lo=nn.x, mi=nn.y, slope=1.-N0.y, near=smoothstep(60.,8.,dist);
 vec3 l=lfAt(P.xz); vec2 gr=vwGrief(P); float k=l.x;
 // ---- the road: plates of mother-of-pearl under drifts
 highp vec2 pu=q*.082; vec4 pv=tx(pu,1.); float road=ct.z, patch_=smoothstep(.12,.42,lo*.9+mi*.25)*.8; float rk=smoothstep(.10,.30,slope+mi*.06);
 float drift=mi*.75+lo*.5+(1.-road)*1.15-.32; float plate=smoothstep(.02,.16,max(road*1.1,patch_)-drift*.62-.12)*(1.-rk); float crack=smoothstep(.10,.0,pv.r), edge=smoothstep(.34,.05,pv.r);
 vec4 ns=ts(q*vec2(.21,.27)+.1,1.), nb=ts(q.yx*.71,1.); vec2 rip=(ns.ba*2.-1.)*.75+(nb.ba*2.-1.)*.38; vec4 roc=tx(vec2(q.x+q.y*.6,P.y*1.35)*.16,0.), ro2=tx(q*.33,0.);
 // ---- ash: pale crests, dark wind shadows, grit
 float wind_=sin(dot(q,vec2(.62,1.0))*1.35+lo*5.+mi*2.2)*.5+.5; vec3 ash=vec3(.235,.230,.226)*(1.+.42*lo+.38*mi)*(.80+.34*wind_*near+.2*(1.-near)); ash*=.72+.56*ro2.g; ash+=vec3(.10,.098,.095)*smoothstep(.55,.95,ns.r*.6+ro2.r*.7)*near;
 vec3 pl=mix(vec3(.17,.17,.175),vec3(.30,.295,.29),pv.g)*(.80+.4*ro2.r); pl*=1.-.82*crack; pl=mix(pl,ash,smoothstep(.1,.7,drift+.28)*.75); vec3 rkA=vec3(.12,.118,.116)*(.55+2.2*roc.r)*(.6+.7*roc.g);
 vec3 A=mix(ash,pl,plate); float pour=tx(vec2((q.x+q.y*.7)*.31,P.y*.035+uTime*.055),0.).r*tx(vec2((q.x+q.y*.7)*.11+.3,P.y*.02+uTime*.03),0.).g; A=mix(A,mix(rkA,ash*1.25,smoothstep(.16,.42,pour)*smoothstep(-26.,-1.,P.y)*.85),rk); // ash keeps pouring over every edge
 // ---- alive: turf, wet pearl, glowing seams
 highp vec2 mu=q*.36; vec4 mo=ts(mu,0.), mb=ts(q.yx*.13+.31,0.); vec3 tf=mo.rgb*mo.rgb*(.55+1.1*mb.a); tf*=mix(vec3(.55,1.25,1.05),vec3(1.5,1.12,.62),smoothstep(-.35,.45,lo)); tf=mix(tf,tf.brg*vec3(1.5,.8,1.3)+vec3(.010,.002,.008),smoothstep(.16,.46,mi+lo*.4)*.55); tf=tf*1.7+vec3(.002,.006,.005);
 vec3 V=normalize(cameraPosition-P); float nv=max(dot(V,N0),0.); vec3 ir=ashIrid(nv*1.1+pv.g*.16+lo*.5+mi*.12,.08); vec3 pe=mix(vec3(.40,.36,.33),ir*vec3(.50,.46,.52),.16+.42*pow(max(1.-nv,0.),2.))*(.42+.35*pv.g+.55*ro2.r)*(.90+.10*sin(pv.r*46.)*smoothstep(16.,5.,dist)); pe*=1.-.75*crack; pe=mix(pe,tf,smoothstep(.0,.5,drift+mo.a*.5-.1)*.92);
 vec3 rL=mix(rkA*vec3(.75,.95,1.0),tf,smoothstep(.5,.85,N0.y+mo.a*.35));
 vec3 B=mix(tf,pe,plate); B=mix(B,rL,rk);
 // ---- water finds its way back into the hollows, some seconds after the colour
 float hol=(ct.w-.5)*2.; float pool=smoothstep(-.03,.12,hol*1.1+mi*.42+lo*.22-.12-mo.a*.10-slope*3.)*smoothstep(1.2,4.5,l.z)*k*(1.-rk)*(1.-outer); pool*=step(-3.,P.y); gPool=pool; B*=mix(1.,.42,smoothstep(0.,.35,pool)); B=mix(B,vec3(.004,.020,.022),pool*.85);
 diffuseColor.rgb=mix(A,B,k)*(1.-.25*gr.y*(1.-k));
 // ---- the running front: ash lifts as sparks, gold in every seam
 vec4 fx=ts(q*.205,2.); float run=pow(max(.5+.5*sin(fx.z*12.566-uTime*1.5+lo*9.),0.),4.); float fresh=exp(-l.z*.55)*k; float cl=smoothstep(-.1,.4,mi+lo*.6);
 vec3 gold=vec3(1.25,.62,.16), teal=vec3(.08,1.,.82), rose=vec3(1.1,.24,.46); vec3 seam=mix(teal,mix(gold,rose,smoothstep(.0,.5,mi)),smoothstep(-.1,.5,lo+pv.g*.4-.2));
 float vein=fx.x*fx.x*(1.-plate)*(1.-rk); vec3 em=seam*(vein*(.22+1.1*run+2.2*fresh)*(.35+.65*cl)+crack*plate*(.16+.3*run+1.6*fresh))*k*(1.-pool*.8); em+=mix(vec3(1.,.8,.45),seam,.4)*fx.y*fx.y*k*(.35+.65*sin(uTime*(1.+2.*fx.w)+fx.w*50.))*.8*near;
 float fr=l.y*(.35+1.5*smoothstep(.35,.75,ro2.g+mi*.3)); em+=vec3(1.7,.92,.34)*fr*(.45+2.2*fx.x+1.2*crack*plate)+vec3(.05,.42,.36)*fresh*.12;
 float cz=distance(P.xz,vec2(0.,-4770.)); float deep=smoothstep(-3.,-26.,P.y); em+=mix(vec3(1.5,.32,.06)*(.10+.5*smoothstep(.45,.8,roc.g)),vec3(.03,.55,.50)*.35,k)*deep*(.5+.5*rk);
 em+=vec3(1.,.27,.05)*crack*plate*(1.-k)*smoothstep(96.,50.,cz)*(.35+.25*sin(uTime*.8+pv.g*9.)); // near the husk the old road is still warm underneath
 totalEmissiveRadiance+=em;
 vec2 pn=(pv.ba*2.-1.); vec2 mn=(ts(mu,1.).rg*2.-1.); vec2 rn=(roc.ba*2.-1.); vec2 a2=mix(rip*(1.-plate*.6)+pn*plate*.9,vec2(rn.x,rn.y)*1.1,rk), b2=mix(mix(mn*1.15,pn*.8,plate),vec2(rn.x,rn.y),rk); vec2 dn=mix(a2,b2,k)*(1.-pool);
 vec3 N=normalize(N0+vec3(dn.x,0.,-dn.y)*mix(.42,.8,near)); if(pool>.01){ vec2 w=ts(q*.31+uTime*vec2(.012,.008),3.).rg+ts(q*.57-uTime*vec2(.010,.016),3.).rg-1.; N=normalize(mix(N,vec3(w.x*.05,1.,w.y*.05),smoothstep(.2,.8,pool))); }
 float ra=mix(.96,.55,plate*(1.-smoothstep(.1,.7,drift+.28))), rb=mix(.82,.16+.3*ro2.g,plate); roughnessFactor=mix(mix(ra,rb,k),.05,smoothstep(.3,.8,pool)); gN=N; vwMK=mix(1.,.8,k);
 { vec3 dl=doorLit(P,normalize(mix(N0,N,.8))); if(dl.x>.002){ diffuseColor.rgb*=mix(vec3(1.),vec3(.92,.66,.46),min(dl.x*1.1,1.)); vec3 H=normalize(normalize(vec3(-P.x*.7,15.-P.y,-4752.-P.z))+V); totalEmissiveRadiance+=dl*(diffuseColor.rgb*1.5+pow(max(dot(N,H),0.),40.)*mix(.03,.55,plate)); } }
 normal=normalize((viewMatrix*vec4(N,0.)).xyz); }`;
const FRAG = /* glsl */`if(gPool>.02){ vec3 V=normalize(cameraPosition-vWPos),R=reflect(-V,gN); float F=.05+.75*pow(max(1.-max(dot(V,gN),0.),0.),3.6); vec3 s=vwFogColor(R)*1.25+vec3(.05,.13,.14)*max(R.y,0.)+vec3(.9,.42,.2)*pow(max(dot(R,normalize(vec3(0.,.12,-1.))),0.),12.)*.25; outgoingLight=mix(outgoingLight,outgoingLight*.25+s*F,smoothstep(.1,.6,gPool)); }`;
