// The water of the far shore, the glass floor in the husk, and the one planar mirror both of them look into. Contract: docs/API2.md, section env.
// The mirror sees layer 3: the sky, him, Nim, what was given to G.env.reflect, and slim stand-ins of the biggest things of the stage. Every other frame, turns are caught up at once.
import * as THREE from 'three';
import { makeWays, drawn } from './shore/ground.js';
import { smooth, clamp } from '../core/noise.js';
import { tile } from '../render/ground.js';
const LAYER = 3, NR = 12;
export function createMirror(G) {
  const r = G.renderer, U = G.U, scene = G.scene, W = { low: 0, med: 640, high: 896 }[G.quality?.name] ?? 640, own = new Set(), proxies = [], st = { calls: 0, tris: 0, on: false };
  const u = { tMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirOn: { value: 0 }, uRing: { value: Array.from({ length: NR }, () => new THREE.Vector4(0, 0, -99, 0)) }, uFoot: { value: new THREE.Vector4() } };
  let rt = null, plane = null, head = 0, lx = 1e9, lz = 1e9, fresh = 0; const vc = new THREE.PerspectiveCamera(), R = new THREE.Matrix4(), flip = new THREE.Matrix4().makeScale(-1, 1, 1), P = new THREE.Plane(), cp = new THREE.Vector4(), q = new THREE.Vector4(), up = new THREE.Vector3(0, 1, 0), p0 = new THREE.Vector3(), lastP = new THREE.Vector3(1e6, 0, 0), lastD = new THREE.Vector3(), dir = new THREE.Vector3(), fr = new THREE.Frustum(), pm = new THREE.Matrix4();
  const bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); vc.matrixAutoUpdate = vc.matrixWorldAutoUpdate = false; vc.layers.set(LAYER);
  const reflect = (o, { only = false } = {}) => { o?.traverse?.(x => { if (!(x.isMesh || x.isPoints)) return; if (only) x.layers.set(LAYER); else x.layers.enable(LAYER); own.add(x); }); return o; };
  const ripple = (x, z, p = 1) => { u.uRing.value[head].set(x, z, U.uTime.value, p); head = (head + 1) % NR; };
  // fewer triangles, same attributes and material: corners snapped together on a grid
  function slim(o, target) {
    const g = o.geometry, ix = g.index?.array, p = g.attributes.position, n = p.count, src = ix || Uint32Array.from({ length: n }, (_, i) => i); if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, dim = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z), rep = new Uint32Array(n); let lo = 4, hi = 200, best = null;
    for (let it = 0; it < 6; it++) { const s = (lo + hi) / 2 / dim, m = new Map(), out = []; for (let i = 0; i < n; i++) { const k = ((p.getX(i) - b.min.x) * s | 0) + 512 * (((p.getY(i) - b.min.y) * s | 0) + 512 * ((p.getZ(i) - b.min.z) * s | 0)); let v = m.get(k); if (v === undefined) m.set(k, v = i); rep[i] = v; } for (let i = 0; i < src.length; i += 3) { const A = rep[src[i]], B = rep[src[i + 1]], C = rep[src[i + 2]]; if (A !== B && B !== C && A !== C) out.push(A, B, C); } if (out.length / 3 > target) hi = (lo + hi) / 2; else { lo = (lo + hi) / 2; best = out; } }
    if (!best?.length) return null; const G2 = g.isInstancedBufferGeometry ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); for (const k in g.attributes) G2.setAttribute(k, g.attributes[k]); G2.setIndex(new THREE.BufferAttribute(new Uint32Array(best), 1)); G2.boundingSphere = g.boundingSphere;
    const x = o.isInstancedMesh ? new THREE.InstancedMesh(G2, o.material, 1) : o.isSkinnedMesh ? new THREE.SkinnedMesh(G2, o.material) : new THREE.Mesh(G2, o.material); if (o.isSkinnedMesh) { x.bind(o.skeleton, o.bindMatrix); x.bindMode = o.bindMode; } if (o.isInstancedMesh) { x.instanceMatrix = o.instanceMatrix; if (o.instanceColor) x.instanceColor = o.instanceColor; } x.frustumCulled = o.frustumCulled; x.matrixAutoUpdate = x.matrixWorldAutoUpdate = false; x.name = 'mirror:' + o.name; x.layers.set(LAYER); x.onBeforeRender = o.onBeforeRender; x.userData.mirror = true; proxies.push([x, o]); return x;
  }
  /** the biggest solid things of a stage get stand-ins, best first, until the budget is full */
  function gather(stage, { tris = 30000, max = 10, each = 4200, skip = /ground|water|shaft|gray|ribbon|fall|floor/i, within = null } = {}) {
    const list = [], s = new THREE.Sphere(); stage.root.updateMatrixWorld(true); stage.root.traverse(o => { if (!o.isMesh || o.isBatchedMesh || o.userData.mirror || own.has(o) || o.userData.reflect === false || Array.isArray(o.material) || o.material.transparent || o.material.isShaderMaterial || skip.test(o.name + (o.parent?.name || '')) || !o.geometry?.attributes.position || !o.geometry.attributes.position.array) return;
      if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); s.copy(o.boundingSphere); } else if (o.isSkinnedMesh) { if ((o.geometry.index?.count || 0) > 30000) list.push([1e4, o, 1]); return; /* a colossus: its size is in bones that have not moved yet */ } else { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); s.copy(o.geometry.boundingSphere); } s.applyMatrix4(o.matrixWorld); if (within && Math.hypot(s.center.x - within.x, s.center.z - within.z) + s.radius * .5 > within.r) return; if (s.center.y + s.radius < 4 || s.radius < (within ? 2.5 : 5)) return; const n = o.isInstancedMesh ? o.count : 1; list.push([s.radius / Math.sqrt(n), o, n]); });
    list.sort((a, b) => b[0] - a[0]); let left = tris, k = 0; for (const [, o, n] of list) { if (k >= max || left < 1500) break; const t = (o.geometry.index?.count || o.geometry.attributes.position.count) / 3, want = Math.min(o.isSkinnedMesh ? 7000 : each, left) / n; if (want < 90) continue; const x = slim(o, Math.min(t, want)); if (!x) continue; left -= x.geometry.index.count / 3 * n; stage.root.add(x); k++; }
    return { things: k, tris: tris - left };
  }
  const heroes = []; const who = () => { if (heroes.length) return; scene.traverse(o => { if (o.isMesh && !o.material.transparent) for (let a = o; a; a = a.parent) if (/^(hero|nim)$/.test(a.name)) { heroes.push(o); break; } }); };
  function shoot(cam, y) {
    if (!rt) { rt = new THREE.WebGLRenderTarget(W, Math.round(W * G.size.h / G.size.w / 2) * 2, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false }); u.tMir.value = rt.texture; } who(); for (const h of heroes) h.layers.enable(LAYER);
    R.set(1, 0, 0, 0, 0, -1, 0, 2 * y, 0, 0, 1, 0, 0, 0, 0, 1); p0.set(0, y - .04, 0); vc.projectionMatrix.copy(cam.projectionMatrix); vc.near = cam.near; vc.far = cam.far; vc.matrixWorld.multiplyMatrices(R, cam.matrixWorld).multiply(flip); vc.matrixWorldInverse.copy(vc.matrixWorld).invert(); u.uMirM.value.copy(bias).multiply(vc.projectionMatrix).multiply(vc.matrixWorldInverse);
    P.setFromNormalAndCoplanarPoint(up, p0).applyMatrix4(vc.matrixWorldInverse); cp.set(P.normal.x, P.normal.y, P.normal.z, P.constant); const e = vc.projectionMatrix.elements; q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w; vc.projectionMatrixInverse.copy(vc.projectionMatrix).invert();
    for (const [x, o] of proxies) { x.visible = o.visible; for (let a = o.parent; a && x.visible; a = a.parent) x.visible = a.visible; if (!x.visible) continue; x.count = o.count; if (o.geometry.isInstancedBufferGeometry) x.geometry.instanceCount = o.geometry.instanceCount; x.matrixWorld.copy(o.matrixWorld); if (o.isSkinnedMesh) x.bindMatrixInverse.copy(o.bindMatrixInverse); }
    const dy = 2 * (cam.position.y - y), fz = U.uFog.value.z, mz = U.uMist.value.z, sm = r.shadowMap.autoUpdate, sn = r.shadowMap.needsUpdate, tgt = r.getRenderTarget(); U.uFog.value.z -= dy; U.uMist.value.z -= dy; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false;
    const i = r.info.render, c0 = i.calls, t0 = i.triangles; try { r.setRenderTarget(rt); r.render(scene, vc); } finally { st.calls = i.calls - c0; st.tris = i.triangles - t0; r.setRenderTarget(tgt); r.shadowMap.autoUpdate = sm; r.shadowMap.needsUpdate = sn; U.uFog.value.z = fz; U.uMist.value.z = mz; }
  }
  function draw() { // called right before the picture is drawn
    const w = plane; st.on = false; st.calls = st.tris = 0; if (!W || !w || !w.stage.awake || !w.mesh.visible) return; const cam = G.camera, c = cam.position; if (c.y < w.y + .05 || c.y > 100) { u.uMirOn.value = 0; return; }
    pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); fr.setFromProjectionMatrix(pm); if (!fr.intersectsBox(w.box)) return; cam.getWorldDirection(dir); st.on = true;
    const cut = lastP.distanceToSquared(c) > 4 || lastD.dot(dir) < .985; if (!cut && (G.frame & 1) && u.uMirOn.value) return; lastP.copy(c); lastD.copy(dir); u.uMirOn.value = 1; shoot(cam, w.y);
  }
  const S = G.sky, pr = S.preRender; let bad = false; S.preRender = () => { pr?.(); if (!bad) try { draw(); } catch (e) { bad = true; u.uMirOn.value = 0; console.warn('[water2] mirror off', e); } };
  const wet = p => plane?.rings && plane.stage.awake && p && p.y < plane.y + .14 && plane.depth(p.x, p.z) > .02;
  G.ev.on('land', e => { const p = G.player?.pos; if (wet(p)) ripple(p.x, p.z, clamp((e?.speed || 6) / 3.5, 1.2, 3)); }); G.ev.on('pulse', p => { p = p?.x !== undefined ? p : G.player?.pos; if (p && plane?.rings && plane.stage.awake && p.y < plane.y + 8) ripple(p.x, p.z, 3); });
  return { u, reflect, ripple, gather, stats: st, use(p) { plane = p; u.uMirOn.value = 0; lastP.set(1e6, 0, 0); }, drop(p) { if (plane === p) plane = null; rt?.dispose(); rt = null; u.uMirOn.value = 0; for (let i = proxies.length - 1; i >= 0; i--) if (!proxies[i][0].parent) proxies.splice(i, 1); },
    update() { const p = G.player?.pos; if (wet(p)) { const d = Math.hypot(p.x - lx, p.z - lz); if (d > .85) { lx = p.x; lz = p.z; if (d < 5) ripple(p.x, p.z, 1); } u.uFoot.value.set(p.x, p.z, 1, 0); } else u.uFoot.value.z *= .9; } };
}

const VS = 'varying highp vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }';
const REFL = /* glsl */`uniform sampler2D tMir; uniform highp mat4 uMirM; uniform float uMirOn;
vec3 mirror(highp vec3 p,vec2 n,vec3 d,float dist){ vec3 r=reflect(d,normalize(vec3(n.x,1.,n.y))); r.y=max(r.y,.012); r=normalize(r); if(uMirOn<.5) return envSky(r,p); highp vec4 q=uMirM*vec4(p,1.); vec2 uv=q.xy/q.w+n*vec2(.75,1.15)*min(1.,14./dist+.10); vec3 c=textureLod(tMir,clamp(uv,.002,.998),0.).rgb*.6+textureLod(tMir,clamp(uv+n.yx*.05+vec2(.0,.012),.002,.998),0.).rgb*.4; return c/(1.+.30*max(c.r,max(c.g,c.b))); }`;
const RINGS = /* glsl */`uniform highp vec4 uRing[${NR}];
vec3 rings(highp vec2 p){ vec2 n=vec2(0.); float cr=0.; for(int i=0;i<${NR};i++){ highp float t=uTime-uRing[i].z; if(t>4.5) continue; highp vec2 d=p-uRing[i].xy; float w=uRing[i].w,l=length(d),R=t*(1.05+.12*w),e=l-R; if(abs(e)>1.3) continue; float a=exp(-e*e*(11./(1.+.5*w)))*exp(-t*.95)*min(w,4.)*smoothstep(0.,.12,t); float s=sin(e*13./(1.+.25*w)); n+=d/max(l,.05)*s*a*.20; cr+=max(s,0.)*a; } return vec3(n,cr); }`;
export async function buildShoreWater(G, stage, mir) {
  const ways = makeWays(stage.L), E = G.env, H = stage.spec.height, X0 = -128, Z0 = -2560, NX = 256, NZ = 600, D = new Uint16Array(NX * NZ), S = 1; const F = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) { for (let i = 0; i < NX; i++) { const h = H(X0 + i * S, Z0 + j * S); F[j * NX + i] = h; D[j * NX + i] = THREE.DataUtils.toHalfFloat(clamp(drawn(ways, X0 + i * S, Z0 + j * S, h), -16, 8)); /* shoreworld: the coast that is drawn */ } if (!(j & 7)) await stage.slice(); }
  const tD = new THREE.DataTexture(D, NX, NZ, THREE.RedFormat, THREE.HalfFloatType); tD.unpackAlignment = 2; tD.minFilter = tD.magFilter = THREE.LinearFilter; tD.needsUpdate = true; tD.name = 'shore depth';
  const depth = (x, z) => -H(x, z), geo = new THREE.PlaneGeometry(2400, 1900, 24, 24).rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ name: 'shore-water', uniforms: { ...E.skyUniforms, ...mir.u, tD: { value: tD } }, vertexShader: VS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, fragmentShader: `varying highp vec3 vP; uniform highp sampler2D tD; ${G.mat.GLSL_COMMON} ${E.GLSL_SKY} ${REFL} ${RINGS}
  vec2 wv(highp vec2 p,highp float t){ return texture(tNoise,p).rb-.5; }
  void main(){ highp vec3 P=vP; highp vec2 L=P.xz+vec2(0.,2240.); highp vec3 r=P-cameraPosition; highp float dist=length(r); vec3 d=r/dist; highp float t=uTime; float lag=smoothstep(-2352.,-2378.,P.z);
   highp vec2 g=(P.xz-vec2(${X0.toFixed(1)},${Z0.toFixed(1)})+.5)/vec2(${NX.toFixed(1)},${NZ.toFixed(1)}); float inb=smoothstep(0.,.04,min(min(g.x,1.-g.x),min(g.y,1.-g.y))); float dep=mix(9.,-texture(tD,clamp(g,0.,1.)).r,inb);
   // three trains of small waves. In the shallows they are quieter, on the lagoon there is hardly a breath
   float hz=1.-g.y*0.; highp vec2 a=L*.021+t*vec2(.0045,.0060),b=L.yx*.057+t*vec2(-.0085,.0050),c=L*.173+t*vec2(.021,-.017); float nr=exp(-dist*.022), md=exp(-dist*.006);
   float ea=texture(tNoise,a).r,eb=texture(tNoise,b).r,ec=texture(tNoise,c).r; vec2 n=(vec2(texture(tNoise,a+vec2(.006,0.)).r,texture(tNoise,a+vec2(0.,.006)).r)-ea)*2.6+(vec2(texture(tNoise,b+vec2(.007,0.)).r,texture(tNoise,b+vec2(0.,.007)).r)-eb).yx*1.7*md+(vec2(texture(tNoise,c+vec2(.009,0.)).r,texture(tNoise,c+vec2(0.,.009)).r)-ec)*1.7*nr;
   float calm=mix(.75+.25*smoothstep(.05,2.5,dep),.14,lag); n*=calm*.55; vec3 rg=rings(P.xz); n+=rg.xy*exp(-dist*.02);
   vec3 N=normalize(vec3(-n.x,1.,-n.y)); float nv=max(dot(N,-d),0.), F=.022+.978*pow(max(1.-nv,0.),5.); F=mix(F,.42+.58*pow(max(1.-nv,0.),1.7),lag);
   vec3 R=mirror(P,-n,d,dist);
   // the body of the water: clear over the sand, turquoise where it deepens, black where it has no floor
   float path=max(dep,0.)/max(-d.y,.16); float al=1.-exp(-path*.30); al=mix(al,1.,smoothstep(3.,8.,dep)); float ca=vwCaustic(P*vec3(1.,0.,1.));
   vec3 body=mix(vec3(.030,.330,.330),vec3(.003,.060,.085),smoothstep(.8,7.,dep)); body*=(uSkyAmb*2.0+uGndAmb*.6+uMoonCol*max(uMoonDir.y,0.)*.16)*(.75+.35*ca)*2.1; body+=vec3(.02,.30,.27)*max(dot(-d.xz,n)*2.2,0.)*.35*(1.-lag); body=mix(body,vec3(.0012,.0052,.0075),lag);
   float gl=pow(max(dot(reflect(d,N),uMoonPos),0.),mix(300.,1400.,nr)); vec3 spec=uMoonCol*gl*mix(3.,6.,nr)*(1.-lag*.4);
   // where it touches the sand: a thin bright lip that breathes, and old lace of foam behind it
   float lap=.045+.035*sin(t*.8+ea*18.)+.02*sin(t*1.7+eb*22.), lace=texture(tNoise,L*.31+n*.4).g; float edge=smoothstep(lap+.05,lap,dep)*smoothstep(-.02,.012,dep)+smoothstep(.52,.75,lace)*smoothstep(.32+lap,.06,dep)*.45; edge*=1.-lag*.7;
   float cov=smoothstep(-.012,.02,dep); float A=(al*(1.-F)+F); vec3 col=body*al*(1.-F)+R*F+spec; col+=vec3(.95,.93,.86)*(uSkyAmb*1.7+uMoonCol*.42)*edge*.8+rg.z*(R*.22+uSkyAmb*.4); A=clamp(A+edge*.55,0.,1.);
   highp float f=1.-exp(-min(vwFogOD(P,cameraPosition),9.)); float far_=smoothstep(520.,1050.,dist); col=mix(col,vwFogColor(d)*A,f); vec3 hor=envSky(normalize(vec3(d.x,.004,d.z)),cameraPosition); col=mix(col,hor*A,far_); A=mix(A,1.,far_); col=mix(col,hor,far_*far_);
   gl_FragColor=vec4(min(col,vec3(16.))*cov,A*cov); }` });
  const mesh = new THREE.Mesh(geo, m); mesh.name = 'shore-water'; mesh.position.set(0, 0, -2300); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.renderOrder = 3; mesh.frustumCulled = false; stage.add(mesh); stage.item('water', mesh);
  const pl = { stage, mesh, y: 0, rings: true, depth, box: new THREE.Box3(new THREE.Vector3(-900, -.1, -3200), new THREE.Vector3(900, .1, -1400)) }; let got = null;
  return { mesh, get mirror() { return got; }, wake() { got ||= mir.gather(stage); mir.use(pl); }, sleep() { mir.drop(pl); } };
}
/** cooled glass inside the husk: a black mirror with embers asleep in its cracks, gold when the sun is answered */
export async function buildGlassFloor(G, stage, mir) {
  const E = G.env, H = stage.L.HUSK, tex = await tile('glass_nh', G), warm = { value: 0 };
  const m = new THREE.ShaderMaterial({ name: 'glass-floor', uniforms: { ...E.skyUniforms, ...mir.u, tGl: { value: tex }, uWarm: warm, uHk: { value: new THREE.Vector4(H.x, 0, H.z, 37.5) } }, vertexShader: VS, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, fragmentShader: `varying highp vec3 vP; uniform sampler2D tGl; uniform float uWarm; uniform highp vec4 uHk; ${G.mat.GLSL_COMMON} ${E.GLSL_SKY} ${REFL}
  void main(){ highp vec3 P=vP; highp vec2 L=P.xz-uHk.xz; float rr=length(L); highp vec3 r=P-cameraPosition; highp float dist=length(r); vec3 d=r/dist; float nr=exp(-dist*.05);
   vec3 A=texture(tGl,L*.115).rgb,B=texture(tGl,L.yx*vec2(-.041,.041)+.3).rgb; vec2 n=(A.xy-.5)*.55*nr+(B.yx-.5)*vec2(.5,-.5); float cr=smoothstep(.42,.94,A.z)*.75+smoothstep(.45,.95,B.z); float deep=texture(tNoise,L*.013+vec2(uTime*.0016,0.)).r;
   vec3 N=normalize(vec3(-n.x,1.,-n.y)); float nv=max(dot(N,-d),0.),F=.24+.76*pow(max(1.-nv,0.),2.6); vec3 R=mirror(P,n*.34,d,dist);
   float pulse=.72+.28*sin(uTime*.55-rr*.23+deep*5.); vec3 hot=mix(vec3(1.,.21,.035),vec3(1.05,.60,.20),uWarm); vec3 c=mix(vec3(.0055,.0042,.0048),vec3(.030,.017,.008),uWarm)*(1.+2.*deep)+hot*(cr*cr*(.20+1.25*smoothstep(26.,3.,rr)+uWarm*.9)*pulse*(.35+deep)+smoothstep(.45,.8,deep)*.018*(1.+3.*uWarm));
   c+=vwLamps(P,N)*(.018+.05*(1.-A.z)); vec3 h=normalize(uMoonDir-d); c+=uMoonCol*pow(max(dot(N,h),0.),220.)*1.2; c=c*(1.-F)+min(R,vec3(6.))*F*.92; float rg=vwRing(P); c+=hot*rg*(.3+2.*cr);
   c=vwFogApply(c,P,cameraPosition); float al=smoothstep(uHk.w,uHk.w-1.6,rr+(A.z-.5)*1.2); gl_FragColor=vec4(min(c,vec3(16.))*al,al); }` });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(37.5, 48).rotateX(-Math.PI / 2), m); mesh.name = 'glass-floor'; mesh.position.set(H.x, 0.02, H.z); mesh.updateMatrix(); mesh.matrixAutoUpdate = false; mesh.renderOrder = -2; mesh.userData.reflect = false; stage.add(mesh); stage.item('glass', mesh); stage.own(tex);
  const pl = { stage, mesh, y: 0.02, rings: false, depth: () => -1, box: new THREE.Box3(new THREE.Vector3(H.x - 37, -.1, H.z - 37), new THREE.Vector3(H.x + 37, .1, H.z + 37)) }; let got = null;
  return { mesh, get mirror() { return got; }, wake() { got ||= mir.gather(stage, { tris: 34000, max: 9, each: 9000, within: { x: H.x, z: H.z, r: 58 } }); mir.use(pl); }, sleep() { mir.drop(pl); }, update() { warm.value = E.warm; const c = G.camera.position; mesh.visible = Math.hypot(c.x - H.x, c.z - H.z) < 90; } };
}
