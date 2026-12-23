// NIM. A small floating spirit. All personality is motion: he darts, hesitates, tilts, looks back.
import * as THREE from 'three';
import { TAU, clamp, lerp, sm, damp, wrap, rng, bakeGLTF, sdfGeo, cap, ell, smin, tube, merge, sparkPool, noiseVolume } from './util.js';
import { geodesic, bindSpine, tailChain, GLSL_SPINE } from './body.js';
const V = () => new THREE.Vector3();
// mood: linear rgb, halo strength
const MOOD = { fear: [.30, .30, 1.15, .8], calm: [.42, .62, 1.2, 1], glad: [.80, .56, 1.2, 1.2], lead: [.62, .74, 1.25, 1.6], awe: [1.5, .84, .44, 1.35] };

function standIn() { // teardrop body, leaf ears, long tail: only used when nim.glb is missing
  const f = (x, y, z) => { const ax = Math.abs(x); let d = ell(x, y, z, [0, .085, .012], [.118, .108, .108]); d = smin(d, ell(x, y, z, [0, -.03, -.005], [.07, .1, .066]), .09); d = smin(d, cap(x, y, z, [0, -.1, -.01], [0, -.2, -.05], .036, .015), .05); d = smin(d, cap(x, y, z, [0, -.2, -.05], [0, -.268, -.02], .015, .006), .02); d = smin(d, cap(ax, y, z, [.068, .15, -.01], [.125, .235, -.07], .034, .008), .035); return smin(d, cap(ax, y, z, [.06, -.02, .03], [.1, -.065, .07], .018, .012), .03); };
  const g = sdfGeo(f, [-.17, -.29, -.15], [.17, .28, .15], .0105, (x, y, z, nx, ny, nz, o) => { const t = sm(.05, -.26, y), e = sm(.14, .25, y); o[0] = lerp(.30, .20, t) + e * .25; o[1] = lerp(.52, .22, t) + e * .1; o[2] = lerp(.62, .70, t); }); return g;
}
function rootProp(G) { // the gnarled root he hides behind
  const L = G.layout.NIM_SPOT, y = (x, z) => G.terrain?.height(x, z) ?? 0, R = rng(5), list = [], X = L.x - .5, Z = L.z - 1.4; if (G.scene.getObjectByName('flora:roots')) return { x: X, z: Z, y: y(X, Z) }; // world/flora/place.js grew it from real bark; the tubes below only stand in when flora is missing
  const arc = (x0, z0, x1, z1, h, r, tw) => { const p = []; for (let i = 0; i <= 6; i++) { const t = i / 6, x = lerp(x0, x1, t) + Math.sin(t * 5 + tw) * .18, z = lerp(z0, z1, t) + Math.cos(t * 4 + tw) * .16; p.push([x, y(x, z) - .25 + Math.sin(t * Math.PI) ** .8 * h, z]); } list.push(tube(p, r, r * .55, 9, [1, 1, 1])); };
  arc(X - 2.1, Z - .3, X + 1.7, Z + .25, 1.15, .3, 0); arc(X - 1.2, Z - .9, X + 2.3, Z - .4, .85, .19, 2); arc(X - .4, Z + .7, X + .9, Z - 1.6, .7, .13, 4); for (let i = 0; i < 5; i++) { const a = R() * TAU, q = .8 + R(); arc(X + Math.cos(a) * .3, Z + Math.sin(a) * .3, X + Math.cos(a) * (1.4 + q), Z + Math.sin(a) * (1 + q), .35 + R() * .35, .07 + R() * .06, i * 1.3); }
  const g = merge(list), m = G.mat.lit(new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: .72 }), { wet: .8, rim: .5, head: 'float cH(vec3 p){ return sin(p.x*9.+sin(p.y*13.+p.z*7.)*1.4)*sin(p.y*17.+p.x*5.)*.5+.5; }', frag: 'outgoingLight*=.55+.75*cH(vWPos*1.7); outgoingLight+=vec3(.05,.5,.34)*pow(cH(vWPos*3.1+4.),9.)*.35*uGlow*smoothstep(.1,.9,vwN.y);' });
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'nim-root'; G.scene.add(mesh); return { mesh, x: X, z: Z, y: y(X, Z) };
}

// ---- the sculpt made to live: head on a neck, tail on a chain, fronds that know how far they are from the skull ----
const HEAD_YAW = -.50, NECK = [-.034, -.005, .075], NODES = 10;
const EYES = [[.022, .053, .182], [-.044, .053, .220]];
const headW = (x, y, z) => sm(-.03, .075, (y + .01) * .75 + (z - .075) * .6);
function rigNim(g) { // measured on nim.glb: nose at +Z, only front legs, the body itself is the tail
  const P = g.attributes.position.array, N = g.attributes.normal.array, n = P.length / 3; let nz = -1; for (let i = 0; i < n; i++) if (P[i * 3 + 1] < .06) nz = Math.max(nz, P[i * 3 + 2]);
  const D = geodesic(g, (x, y, z) => z > nz - .006 && y < .06), use = i => D[i] > .37 && (P[i * 3 + 2] < -.045 || D[i] > .5) && P[i * 3 + 1] < .1; let far = 0; for (let i = 0; i < n; i++) if (use(i)) far = Math.max(far, D[i]);
  const sp = bindSpine(g, D, use, .37, far), S = g.attributes.aSp.array, F = new Float32Array(n * 2); // F: frond 0 root .. 1 tip, weight of the head
  const turn = (o, i, w, piv) => { const a = HEAD_YAW * w, c = Math.cos(a), s = Math.sin(a), x = o[i] - piv[0], z = o[i + 2] - piv[2]; o[i] = piv[0] + x * c + z * s; o[i + 2] = piv[2] - x * s + z * c; };
  for (let i = 0; i < n; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (S[i * 4] >= 0) continue; const w = headW(x, y, z); F[i * 2 + 1] = w; turn(P, i * 3, w, NECK); turn(N, i * 3, w, [0, 0, 0]); const X = P[i * 3] + .03; F[i * 2] = Math.max(sm(.13, .27, y), z > .0 && y > .005 ? sm(.078, .165, Math.abs(X)) : 0) * sm(.3, .8, w); }
  g.setAttribute('aFr', new THREE.BufferAttribute(F, 2)); const eyes = EYES.map(e => { const q = [...e]; turn(q, 0, headW(...e), NECK); return new THREE.Vector3(...q); }); return { sp, eyes };
}
export async function createNim(G, glow) {
  const src = bakeGLTF(await G.assets?.model?.('nim')), real = !!src, geo = real ? src.geo : standIn(), rig = real ? rigNim(geo) : null;
  const U = { uTail: { value: new THREE.Vector4(0, .06, 0, 0) }, uMood: { value: new THREE.Vector4(.3, .9, 1, 1) }, uBlink: { value: 0 }, uShiver: { value: 0 }, uHead: { value: new THREE.Vector3() }, uSp: { value: null }, uEyeA: { value: rig?.eyes[0] || new THREE.Vector3(9, 9, 9) }, uEyeB: { value: rig?.eyes[1] || new THREE.Vector3(9, 9, 9) }, uNoi: { value: noiseVolume() }, uHue: { value: new THREE.Vector3(1, 1, 1) } };
  const chain = rig && tailChain(NODES, rig.sp.len, rig.sp.start, rig.sp.dir); if (chain) U.uSp.value = chain.nodes;
  const mat = real ? src.mat.clone() : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 });
  let dress = null; // the look of this kind, also worn by the kin of the far shore (far/fauna/kin.js)
  if (real) { mat.emissiveMap = null; mat.emissive.setRGB(0, 0, 0); mat.envMapIntensity = 1.4;
    dress = U => ({ uniforms: U, wet: 1.1, rim: .9, trans: .5,
      vhead: `${GLSL_SPINE(NODES)} attribute vec2 aFr; uniform vec4 uTail; uniform vec3 uHead; uniform float uShiver; varying vec3 vOb; varying vec4 vB;
        vec3 vwTurn(vec3 v,vec3 a){ vec3 c=cos(a),s=sin(a); v=vec3(v.x*c.z-v.y*s.z,v.x*s.z+v.y*c.z,v.z); v=vec3(v.x,v.y*c.x-v.z*s.x,v.y*s.x+v.z*c.x); return vec3(v.x*c.y+v.z*s.y,v.y,v.z*c.y-v.x*s.y); }`,
      vert: `{ vOb=position; float s=max(aSp.x,0.); vB=vec4(s,aFr.x,smoothstep(.0,.03,aSp.z-mix(.056,.012,s))*smoothstep(-.5,0.,aSp.x),aFr.y); vec3 nr=normal; vwSpine(transformed,nr);
        const vec3 NK=vec3(${NECK.map(x => x.toFixed(4)).join(',')}); vec3 ha=uHead*aFr.y; transformed=NK+vwTurn(transformed-NK,ha); nr=vwTurn(nr,ha);
        float f2=aFr.x*aFr.x; transformed+=vec3(sin(uTail.x*.55+position.y*17.+position.x*5.),0.,cos(uTail.x*.43+position.y*14.))*.011*f2; transformed.xz+=uTail.zw*f2*.5;
        if(position.y<-.05&&aSp.x<0.){ float l=smoothstep(-.05,-.17,position.y); transformed.z+=(sin(uTail.x*.6+(position.x>-.035?0.:2.2))*.022-.03*uTail.y*8.)*l; transformed.y+=.012*sin(uTail.x*.6+1.+(position.x>-.035?0.:2.2))*l; }
        transformed+=nr*uShiver*sin(uTime*71.+position.y*40.)*.0025; vNormal=normalize(normalMatrix*nr); }`,
      head: `uniform vec4 uMood; uniform float uBlink; uniform vec3 uEyeA,uEyeB,uHue; uniform mediump sampler3D uNoi; varying vec3 vOb; varying vec4 vB; float vwEy=0.,vwLid=0.;
        float eyeD(vec3 e){ return length((vOb-e)*vec3(1.,1.05,1.)); }
        vec3 fleck(highp vec3 p,float f){ highp vec3 c=floor(p*f),q=fract(p*f); highp vec3 h=fract(sin(vec3(dot(c,vec3(127.1,311.7,74.7)),dot(c,vec3(269.5,183.3,246.1)),dot(c,vec3(113.5,271.9,124.6))))*43758.5453); float d=length(q-.25-.5*h); return vec3(step(.62,h.x)*smoothstep(.13,.02,d)*(.35+.65*pow(max(.5+.5*sin(uTime*(1.+h.y*3.)+h.z*40.),0.),3.)),h.yz); }`,
      surf: `{ float e=min(eyeD(uEyeA),eyeD(uEyeB)); float lit=dot(diffuseColor.rgb,vec3(.33)); vwEy=smoothstep(.0145,.0105,e)*smoothstep(.45,.75,lit); float ey=vOb.y-uEyeA.y; vwLid=smoothstep(-.003,.003,ey-mix(.017,-.016,uBlink)); 
        diffuseColor.rgb*=mix(vec3(.62,.50,.92),vec3(1.,.95,1.),smoothstep(.30,.90,lit)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.19,.36),vwEy*vwLid*.9); roughnessFactor=mix(roughnessFactor*1.1,.06,vwEy*(1.-vwLid)); }`,
      frag: `{ vec3 v2=normalize(cameraPosition-vWPos); float nd=min(1.,abs(dot(v2,vwN))),fr=1.-nd,s=vB.x,fd=vB.y; vec3 alb=diffuseColor.rgb; float n=texture(uNoi,vOb*2.3+vec3(0.,0.,-uTime*.03)).r;
        vec3 vio=mix(vec3(.50,.34,1.10),uMood.rgb,.45); float A=uMood.a;
        outgoingLight*=mix(1.,.8,max(fd,smoothstep(.7,1.,s)));
        vec3 tone=mix(vec3(1.10,.80,1.02),vec3(.70,.80,1.32),smoothstep(-.5,.7,vwN.y+(n-.5)*.9)); outgoingLight+=alb*mix(vio,tone,.72)*A*(.34+.95*fr*fr+.55*smoothstep(.40,.70,n)); // light carried inside thin flesh
        vec3 ir=.5+.5*cos(6.2832*(fr*1.15+n*.55+vec3(.0,.36,.68))); outgoingLight+=ir*vec3(.70,.85,1.25)*A*pow(fr,1.7)*.62; // mother of pearl
        vec3 st=fleck(vOb,27.); float body=(1.-fd)*(1.-vwEy)*smoothstep(.05,.30,s+smoothstep(.02,-.08,vOb.z)*.5+smoothstep(.02,-.06,vOb.y)*.3); outgoingLight+=mix(vec3(.75,.85,1.5),vec3(1.5,.95,1.2),step(.6,st.y))*st.x*body*A*5.5;
        float warm=smoothstep(1.2,1.5,uMood.r); outgoingLight+=warm*(vec3(2.6,1.25,.42)*pow(fr,2.4)*.85); // home: lit from behind by his own gold
        float run=pow(max(.5+.5*sin(fd*5.5-uTime*2.6+vOb.x*9.),0.),4.); vec3 fc=mix(vec3(.55,.32,1.15),mix(vec3(.45,.95,1.15),vec3(1.25,.72,1.05),.5+.5*sin(vOb.y*31.+vOb.x*23.)),smoothstep(.15,.9,fd)); outgoingLight+=fc*A*fd*(.35+2.1*fd*fd+1.5*run*fd)*(.6+.8*fr); // fronds: light runs out to the tips
        float tf=smoothstep(.74,.93,s),cr=vB.z*(1.-tf*.5); vec3 tc=mix(vec3(.42,.40,1.25),vec3(1.2,.62,1.05),smoothstep(.6,1.,s+.1*sin(uTime*.7))); outgoingLight+=tc*A*((.10+.2*fr)*smoothstep(.15,.75,s)+cr*(.8+1.2*pow(max(.5+.5*sin(s*22.-uTime*3.4),0.),3.))+tf*(1.0+.9*fr+1.1*pow(max(.5+.5*sin(s*60.-uTime*3.),0.),6.)));
        outgoingLight*=uHue; outgoingLight=mix(outgoingLight,vec3(3.4,2.75,1.75)*(.75+.35*A),vwEy*(1.-vwLid)*(.55+.45*nd)); outgoingLight+=vec3(.9,.62,.3)*A*.5*(1.-uBlink)*exp(-pow(min(eyeD(uEyeA),eyeD(uEyeB))*55.,2.))*(1.-vwEy); }` }); G.mat.lit(mat, dress(U));
  } else G.mat.lit(mat, { uniforms: U, wet: .9, trans: .25, head: 'uniform vec4 uMood; uniform float uBlink; varying vec3 vNo;', vhead: 'uniform vec4 uTail; uniform float uShiver; varying vec3 vNo;',
    vert: 'vNo=position; { float t=max(smoothstep(.03,-.27,transformed.y),smoothstep(-.08,-.34,transformed.z)),s=t*t; transformed.x+=sin(uTail.x+transformed.y*12.-transformed.z*7.)*uTail.y*s; transformed.xz+=uTail.zw*s; }',
    frag: '{ vec3 v2=normalize(cameraPosition-vWPos); float fr=pow(max(0.,1.-abs(dot(v2,vwN))),2.4); outgoingLight+=uMood.rgb*uMood.a*(fr*1.5+.16); vec2 q=vec2(abs(vNo.x)-.05,vNo.y-.092); q.y/=max(.08,1.-uBlink); if(vNo.z>.05) outgoingLight=mix(outgoingLight,vec3(4.,3.2,2.),smoothstep(.03,.022,length(q))); }' });
  const chainEase = i => 26 - 17 * i / (NODES - 1);
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'nim'; mesh.frustumCulled = false; mesh.castShadow = false; const root = new THREE.Object3D(); root.rotation.order = 'YXZ'; root.add(mesh); root.visible = false; G.scene.add(root);
  const prop = rootProp(G), halo = glow.alloc(3), sparks = sparkPool(glow, 84), R = Math.random;
  const pos = V(), vel = V(), tgt = V(), anchor = V(), look = V(), tmp = V(), tmp2 = V(), guideTo = V(), way = V(); let guiding = false;
  const S = { t: 0, hold: 0, ox: 1.2, oy: 1.9, oz: .4, yaw: Math.PI, yawV: 0, roll: 0, rollV: 0, rollT: 0, pitch: 0, tiltIn: 0, glance: 0, glanceIn: 2, fear: .85, slot: 0, idle: 0, orbit: 0, sq: 0, sqV: 0, pulse: 0, phase: 0, chirpIn: 3, emit: 0, blink: 0, blinkIn: 2, wait: 0, vis: 0, fwd: 0, size: 1.25 };
  const mood = { r: .3, g: .8, b: 1, a: 0 }; let gotoRes = null, gotoT = 0;
  const N = { pos, vel, state: 'hidden', object: root, real,
    setState(s) { if (s === N.state) return; const was = N.state; N.state = s; S.t = 0; S.hold = 0; S.wait = 0; if (s !== 'goto' && gotoRes) { const r = gotoRes; gotoRes = null; r(); }
      if (was === 'hidden' && s !== 'hidden') { if (s === 'scared') { hideSpot(tgt); pos.copy(tgt); } else if (G.player) { shoulder(tgt); pos.copy(tgt); pos.y += 1.5; } vel.set(0, 0, 0); }
      if (s === 'scared') { S.fear = .85; S.slot = 0; } if (s === 'curious') chirp('curious'); if (s === 'reunite') chirp('awe'); },
    guide(v) { guiding = !!v; if (v) { guideTo.set(v.x, v.y ?? G.phys.groundAt(v.x, v.z).y, v.z); S.hold = 0; if (N.state === 'hidden' || N.state === 'follow' || N.state === 'curious') N.setState('guide'); } else if (N.state === 'guide') N.setState('follow'); },
    goto(v) { gotoRes?.(); if (N.state !== 'goto') { N.setState('goto'); } way.copy(v); gotoT = 0; return new Promise(r => { gotoRes = r; }); },
    chirp, look: null, kit: real ? { geo, mat: src.mat, dress, rig, NODES, chainEase: i => 26 - 17 * i / (NODES - 1) } : null,
    act(a = null) { if (a === N.acting) return; N.acting = a; S.at = 0; if (a === 'joy') chirp('happy'); if (a === 'fear' || a === 'hide') S.sqV -= 3; if (a === 'brave') chirp('come'); }, acting: null, get size() { return S.size; } }; let auto = null;
  function chirp(kind = 'happy') { S.pulse = 1; S.sqV += kind === 'fear' ? -3 : 4; if (kind === 'happy' || kind === 'come') vel.y += 1.6; G.audio?.play?.('nim_' + kind, { pos, vol: .7, rate: .95 + R() * .12 }); for (let i = 0; i < 9; i++) { const a = R() * TAU, u = R() * 1.4 - .4; sparks.spawn(pos.x, pos.y, pos.z, Math.cos(a) * 1.3, u + .5, Math.sin(a) * 1.3, .6 + R() * .5, .05 + R() * .04, mood.r * 5, mood.g * 5, mood.b * 5); } }
  const ground = (x, z, y) => Math.max(G.terrain?.height(x, z) ?? 0, G.phys?.groundAt(x, z, y).y ?? 0);
  function frame(o, x, y, z) { const P = G.player, f = P.facing, s = Math.sin(f), c = Math.cos(f); return o.set(P.pos.x - c * x + s * z, P.pos.y + y, P.pos.z + s * x + c * z); } // x right, z forward
  const shoulder = o => frame(o, .62, 1.72, -.12);
  function hideSpot(o) { const P = G.player.pos; let dx = prop.x - P.x, dz = prop.z - P.z; const l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) + [-1.0, .9, -1.7][S.slot % 3], r = 1.25 + .45 * (S.slot > 0); o.set(prop.x + Math.sin(a) * r, 0, prop.z + Math.cos(a) * r); o.y = ground(o.x, o.z, prop.y + 2) + .78; return o; }
  // a point `L` metres further along the way toward the guide target
  function ahead(o, L) {
    const P = G.player.pos, d = Math.hypot(guideTo.x - P.x, guideTo.z - P.z), W = G.layout.PATH;
    if (d < L + 2) { o.copy(guideTo); o.y += 1.7; return o; }
    if (P.z > -214 && guideTo.z < P.z + 2 && G.layout.pathDist(P.x, P.z) < 16 && G.layout.pathDist(guideTo.x, guideTo.z) < 14) { let bi = 0, bk = 0, bd = 1e9; for (let i = 0; i < W.length - 1; i++) { const a = W[i], b = W[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((P.x - a[0]) * dx + (P.z - a[1]) * dz) / (dx * dx + dz * dz)), q = Math.hypot(P.x - a[0] - dx * k, P.z - a[1] - dz * k); if (q < bd) { bd = q; bi = i; bk = k; } }
      let left = L; while (bi < W.length - 1) { const a = W[bi], b = W[bi + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), rem = l * (1 - bk); if (left <= rem || bi === W.length - 2) { const k = Math.min(1, bk + left / l); o.set(lerp(a[0], b[0], k), 0, lerp(a[1], b[1], k)); break; } left -= rem; bi++; bk = 0; } }
    else { const k = L / d; o.set(lerp(P.x, guideTo.x, k), 0, lerp(P.z, guideTo.z, k)); }
    const yl = lerp(P.y, guideTo.y, L / d), g = ground(o.x, o.z, Math.max(P.y, yl) + 5); o.y = Math.max(yl, g > -40 ? g : -40) + 1.75; return o;
  }
  function avoid(p, pad) { const ty = (G.terrain?.height(p.x, p.z) ?? -99) + .45; if (p.y < ty) { p.y = ty; if (p === pos && vel.y < 0) vel.y *= -.3; }
    if (G.phys) for (const c of G.phys.near(p.x, p.z)) { if (!c.enabled || c.type !== 'cyl' || c.thin) continue; const m = c.r + pad; if (p.y < c.y0 - .3 || p.y > c.y1 + (c.dome || 0) + .3) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d < m) { if (p.y > c.y1 - .5 && c.top !== 'none') { p.y = c.y1 + (c.dome || 0) + .35; continue; } const n = d > 1e-3 ? m / d : 1; p.x = c.x + dx * n + (d < 1e-3 ? m : 0); p.z = c.z + dz * n; } } }
  G.ev.on('pulse', p => { if (N.state === 'hidden') return; const d = Math.hypot((p?.x ?? 0) - pos.x, (p?.z ?? 0) - pos.z); if (N.state === 'scared') { if (d < 9) { S.fear = 0; N.setState('curious'); G.ev.emit('nim'); } } else if (d < 26) { S.pulse = 1; S.sqV += 3; } });
  G.ev.on('stone', () => { if (N.state !== 'hidden') setTimeout(() => chirp('happy'), 700); });

  // Keeps him off the player's head on the picture, whether he flies in front of it or behind it: he stays on the side he is on, and changes sides over the top.
  let side = 1;
  function clearHead(v, head, w, body) { const c = G.camera.position, hx = head.x - c.x, hz = head.z - c.z, hl = Math.hypot(hx, hz); if (hl < .8) return; const px = v.x - c.x, pz = v.z - c.z, al = (px * hx + pz * hz) / hl; if (al < .3 || al > hl + 7) return;
    const r = al / hl, up = c.y + (v.y - c.y) / r - head.y, la = (px * hz - pz * hx) / hl, full = (.62 + .42 / Math.max(r, .45)) * r * sm(hl + 7, hl + 4, al), sd = la < 0 ? -1 : 1; if (body && Math.abs(la) > full * .3) side = sd;
    if (!body && sd !== side && Math.abs(la) < full * 3) { v.y += Math.max(0, 1.25 - up) * r; return; } // he wants to the other side: up and over
    if (Math.abs(la) >= full || up > 1.05) return; if (up > .5) { v.y += (1.05 - up) * r * w; return; } const u = ((body ? side : sd) * full - la) * w; v.x += hz / hl * u; v.z -= hx / hl * u; }
  function update(dt, t) {
    const P = G.player, on = N.state !== 'hidden' && !!P; S.vis = damp(S.vis, on ? 1 : 0, on ? 5 : 8, dt); root.visible = S.vis > .02; if (prop.mesh) prop.mesh.visible = G.camera.position.z > -150 && G.camera.position.z < -50; sparks.update(dt, t);
    if (!root.visible) { glow.off(halo, 3); return; } if (!P) return; S.t += dt; S.hold -= dt; S.tiltIn -= dt; S.glanceIn -= dt; S.blinkIn -= dt; S.chirpIn -= dt;
    const pv = Math.hypot(P.vel.x, P.vel.z), air = !P.grounded, head = tmp2.copy(P.pos); head.y += 1.6; const dP = pos.distanceTo(head); S.idle = pv < .5 && !air ? S.idle + dt : 0;
    let k = 20, z = .72, max = 13, bob = .07, tremble = 0, M = MOOD.calm; look.copy(head);
    switch (N.state) {
      case 'scared': { M = MOOD.fear; const near = dP < 11; if (near) { if (pv > 3.4) S.fear += dt * .9; else if (pv < .6) S.fear -= dt * .13; else S.fear += dt * .04; } else S.fear = damp(S.fear, .85, .3, dt); S.fear = clamp(S.fear, .12, 1);
        if (S.fear > .97 && dP < 4.5 && S.wait <= 0) { S.slot++; S.wait = 1.6; S.fear = .9; chirp('fear'); } S.wait -= dt; hideSpot(tgt); const c = sm(.6, .15, S.fear); // courage: rise, peek over the root, then drift out
        if (c > 0) { tmp.set(P.pos.x - prop.x, 0, P.pos.z - prop.z); const l = tmp.length() || 1; const reach = Math.min(l - 2.4, 2.6) * sm(.55, 1, c); tmp.multiplyScalar(1 / l); tgt.y += sm(0, .5, c) * .85; tgt.x = lerp(tgt.x, prop.x + tmp.x * Math.max(0, reach), sm(.4, 1, c)); tgt.z = lerp(tgt.z, prop.z + tmp.z * Math.max(0, reach), sm(.4, 1, c)); }
        k = 12; tremble = .35 + S.fear * .8; bob = .03; max = 7; break; }
      case 'curious': { S.orbit += dt * (S.t < 1.2 ? 0 : .9 + .5 * Math.sin(t * .7)); const w = sm(1, 3, S.t), r = lerp(1.05, 1.35, w), h = P.bones?.handR; frame(tgt, Math.sin(S.orbit + .5) * r, 1.5 + .28 * Math.sin(t * 1.3), Math.cos(S.orbit + .5) * r); if (h && S.t > 1 && S.t < 3.4) { h.getWorldPosition(tmp); tgt.lerp(tmp, .75); tgt.y += .22; look.copy(tmp); } k = 9; z = .8; M = S.t > 2 ? MOOD.glad : MOOD.calm; break; }
      case 'goto': { gotoT += dt; tgt.copy(way); k = 16; z = .9; if ((pos.distanceTo(way) < .7 || gotoT > 9) && gotoRes) { const r = gotoRes; gotoRes = null; r(); } break; }
      case 'reunite': { M = MOOD.awe; const c = G.creatures?.colossus, h = c?.handPos, F = G.layout.FINALE_SPOT, w = h ? sm(.35, .95, c.reach || 0) : 0; // first he hangs in the air between the two of them, then settles over the open palm
        tmp.set(F.x + .6, G.layout.SANCTUM.y + 4.6, F.z - 7.5); if (!h) tmp.copy(head); else { tmp.lerp(h, w); tmp.x += 2.7 * w; tmp.z += 4 * w; } const a = t * 1.1, r = lerp(1.1, .35, w); tgt.set(tmp.x + Math.cos(a) * r, tmp.y + lerp(0, 2.5, w) + Math.sin(t * .8) * lerp(.6, .18, w), tmp.z + Math.sin(a) * r); S.home = w > .9 ? (S.home || 0) + dt : 0; if (S.t < 2.2) tgt.lerp(shoulder(tmp), 1 - sm(.8, 2.2, S.t)); k = lerp(3.2, 5, w); z = 1; max = 14; look.copy(S.t < 2.2 || S.home > 1.6 ? head : c?.headPos || head); if (S.home > 1.6) { look.x += 9 + 2 * Math.sin(t * .4); look.y += 1; } if (w > .5) S.glance *= .3; break; } // he looks up at the great one, then turns round to the friend he brought
      case 'guide': if (guiding) { M = MOOD.lead; const run = pv > 2, L = clamp(6.5 + pv * .75, 7, 11), dA = Math.hypot(anchor.x - P.pos.x, anchor.z - P.pos.z), dy = Math.abs(P.pos.y - S.fwd);
        if (S.hold <= 0 && (run || dA < 5.6 || dA > 12.5 || S.t < .1 || dy > 3)) { ahead(anchor, L); S.fwd = P.pos.y; S.hold = run ? .22 + R() * .4 : .55 + R() * .6; if (!run || S.wait > 1) S.sqV += 3; S.wait = 0; S.ox = damp(S.ox, (R() - .5) * 2.6, 9, .1); } S.wait += dt; tgt.copy(anchor); tgt.x += S.ox * .6; if (run) { tgt.x += P.vel.x * .45; tgt.z += P.vel.z * .45; tgt.y += .35 * Math.sin(t * 2.7); }
        if (S.wait > 1.6 && pv < 3) { const q = (S.wait - 1.6) % 3.4; tmp.subVectors(P.pos, anchor).setY(0).normalize(); const b = sm(0, .4, q) * sm(1.5, .7, q); tgt.addScaledVector(tmp, b * 1.7); tgt.y += Math.abs(Math.sin(q * 8)) * .25 * sm(1.6, .4, q); if (S.chirpIn < 0) { chirp('come'); S.chirpIn = 6 + R() * 4; } } // beckons: comes a little closer, hops, returns
        if (air && dP < 7) { k = 14; } else k = 26; max = 15 + pv; break; }
      // falls through: guide with no target behaves like follow
      default: { M = MOOD.glad; if (air || P.gliding) { shoulder(tgt); tgt.x += Math.sin(t * 2.3) * .08; k = 60; z = .85; max = 40; bob = .03; S.hold = 0; } else if (S.idle > 3.5) { S.orbit += dt * (1.5 + Math.sin(t * .6) * .6); const r = 1.55 + .25 * Math.sin(t * .9); frame(tgt, Math.sin(S.orbit) * r, 1.55 + .45 * Math.sin(S.orbit * .5 + 1), Math.cos(S.orbit) * r); k = 14; }
        else { if (S.hold <= 0) { S.hold = .7 + R() * 1.7; const side = R() < .7 ? 1 : -1; S.ox = side * (.95 + R() * .8); S.oy = 1.45 + R() * .8; S.oz = (pv > 2 ? 1.2 : -.1) + R() * 1.6; S.sqV += 1.5; } frame(tgt, S.ox, S.oy, S.oz); k = 24; max = 9 + pv * 1.4; } }
    }
    // far lands: how he feels about where they are (N.act, else by zone). Never against guide with a goal or goto
    let act = N.acting, big = 1.25, spin = 0; if (!act && G.stages && G.stages.now !== 'home') { const z = P.pos.z; auto = z < -4390 ? (G.life?.total ?? 0) > .45 || G.story?.beat === 'homeward' ? null : z < -4722 ? 'hide' : 'fear' : null; act = auto; } S.at = (S.at || 0) + dt; const mayAct = act && (N.state === 'follow' || N.state === 'guide' && (!guiding || act === 'hide' || act === 'fear'));
    if (mayAct) switch (act) {
      case 'joy': { M = MOOD.glad; big = 1.4; const w = S.at % 7.4, a = S.at * 4.4, up = sm(0, 1.5, w) * sm(4.6, 3.4, w); // three loops before his face, then round him, then up again
        frame(tgt, Math.sin(t * .9) * 1.5 * (1 - up * .4), 1.95 + up * (.9 - .85 * Math.cos(a)), 1.7 * (1 - up) * Math.cos(t * .9) + up * (1.9 + .85 * Math.sin(a))); k = lerp(18, 60, up); z = .8; max = 16; spin = up; if (S.chirpIn < 0) { chirp('happy'); S.chirpIn = 3.5 + R() * 3; } S.hold = 0; break; }
      case 'play': { M = MOOD.glad; const c = G.fauna?.kin?.centre, w = S.at % 9; if (c && w > 2.2) { const a = t * 1.9; tgt.set(c.x + Math.sin(a) * 2.2, c.y + .6 * Math.sin(a * 1.6), c.z + Math.cos(a) * 2.2); k = 22; max = 13; big = 1.35; } break; }
      case 'fear': case 'hide': { const hid = act === 'hide'; M = MOOD.fear; tmp.set(P.pos.x, 0, P.pos.z + 4770); const l = Math.hypot(tmp.x, tmp.z) || 1, ax = l > 60 ? tmp.x / l : Math.sin(P.facing + Math.PI), az = l > 60 ? tmp.z / l : Math.cos(P.facing + Math.PI), peek = Math.max(0, Math.sin(t * .43)) ** 6 * (hid ? .22 : .5); // on the side away from the black star, and now and then a look past the shoulder
        const rr = hid ? .34 : .62, sx = az * (.26 + peek), sz = -ax * (.26 + peek); tgt.set(P.pos.x + ax * rr + sx, P.pos.y + (hid ? 1.42 : 1.62) + peek * .25, P.pos.z + az * rr + sz); k = air ? 70 : 42; z = .9; max = 14 + pv * 2; bob = .02; tremble = hid ? .55 : .4; big = hid ? .8 : 1.02; S.hold = 0; S.glance *= .5; if (S.chirpIn < 0) { chirp('fear'); S.chirpIn = 13 + R() * 9; } break; }
      case 'brave': { M = MOOD.lead; big = 1.45; frame(tgt, .75 * Math.sin(t * .6), 2.0 + .15 * Math.sin(t * 1.1), 1.9); k = 20; max = 10 + pv * 1.4; S.hold = 0; look.copy(G.fauna?.sun?.headPos && P.pos.z < -4640 ? G.fauna.sun.headPos : head); if (S.at > 6 && S.at % 5 < 1.5) look.copy(head); break; }
      case 'home': { M = MOOD.awe; big = 1.5; const a = t * .55; frame(tgt, Math.sin(a) * 1.7, 2.1 + .35 * Math.sin(t * .4), Math.cos(a) * 1.7); k = 9; break; } }
    if (dP > 55 && N.state !== 'goto' && N.state !== 'reunite' && N.state !== 'scared') { shoulder(pos); pos.y += 2; vel.set(0, 0, 0); S.hold = 0; } // lifted or respawned: rejoin quietly
    const free = N.state !== 'goto' && N.state !== 'reunite' && N.state !== 'scared' && !(mayAct && (act === 'hide' || act === 'fear')); if (free) clearHead(tgt, head, 1);
    avoid(tgt, .55); tgt.y += Math.sin(t * 2.2) * bob + Math.sin(t * 3.7 + 1) * bob * .4;
    // flight: spring with hesitation, semi-implicit, two substeps for stability
    for (let q = 0; q < 2; q++) { const h = dt * .5, c = 2 * Math.sqrt(k) * z; vel.x += ((tgt.x - pos.x) * k - vel.x * c) * h; vel.y += ((tgt.y - pos.y) * k - vel.y * c) * h; vel.z += ((tgt.z - pos.z) * k - vel.z * c) * h; const s = vel.length(); if (s > max) vel.multiplyScalar(max / s); pos.addScaledVector(vel, h); }
    avoid(pos, .38); tmp.subVectors(pos, G.camera.position); const cd = tmp.length(); if (cd < 1.5 && cd > 1e-3) pos.addScaledVector(tmp, (1.5 - cd) / cd * Math.min(1, dt * 8)); // never in the lens
    if (free) clearHead(pos, head, Math.min(1, dt * 9), true);
    // where he looks
    const sp = vel.length(), hs = Math.hypot(vel.x, vel.z); if (S.glanceIn < 0) { S.glance = S.glance ? 0 : (R() - .5) * 2.4; S.glanceIn = S.glance ? .5 + R() * .7 : 1.8 + R() * 3.5; }
    if (N.look) look.copy(N.look); let yw = Math.atan2(look.x - pos.x, look.z - pos.z) + (N.state === 'scared' || N.look ? S.glance * .25 : S.glance); if (hs > 2.6) yw = Math.atan2(vel.x, vel.z);
    const ky = 90, dy = wrap(yw - S.yaw); S.yawV += (dy * ky - S.yawV * 13) * dt; S.yaw += S.yawV * dt; const lp = Math.atan2(look.y - pos.y, Math.hypot(look.x - pos.x, look.z - pos.z) + .3); S.pitch = damp(S.pitch, hs > 2.6 ? clamp(hs * .05, 0, .6) - clamp(vel.y * .06, -.5, .5) : -lp * .7, 7, dt);
    if (S.tiltIn < 0) { S.tiltIn = .9 + R() * 2.4; S.rollT = R() < .35 ? 0 : (R() < .5 ? -1 : 1) * (.18 + R() * .42); } const rt = hs > 2.6 ? clamp(-S.yawV * .08, -.6, .6) : S.rollT; S.rollV += ((rt - S.roll) * 120 - S.rollV * 12) * dt; S.roll += S.rollV * dt;
    S.sqV += (-S.sq * 160 - S.sqV * 11) * dt; S.sq += S.sqV * dt; const st = clamp(sp * .018 + S.sq * .35, -.3, .35); S.size = damp(S.size, N.state === 'reunite' ? 2 + 4 * (G.creatures?.colossus?.reach || 0) : mayAct ? big : 1.25, 1.1, dt); const s = (.35 + .65 * S.vis) * S.size;
    root.position.copy(pos); if (tremble) { root.position.x += Math.sin(t * 83) * .006 * tremble; root.position.y += Math.sin(t * 67) * .005 * tremble; } S.somer = spin > .02 ? (S.somer || 0) + dt * 4.4 * spin : damp(wrap(S.somer || 0), 0, 5, dt); root.rotation.set(S.pitch + S.somer, S.yaw, S.roll); root.scale.set(s * (1 - st * .45), s * (1 - st * .45), s * (1 + st)); if (hs < 2) root.scale.set(s * (1 - st * .5), s * (1 + st), s * (1 - st * .5)); U.uShiver.value = tremble;
    S.phase += dt * (4 + Math.min(sp, 10) * 1.1); const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), lx = vel.x * cy - vel.z * sy, lz = vel.x * sy + vel.z * cy, bk = clamp(sp / 5) * .22 / (sp + .5); const T = U.uTail.value; T.x = S.phase; T.y = damp(T.y, .035 + Math.min(sp, 8) * .006, 6, dt); T.z = damp(T.z, -lx * bk, 6, dt); T.w = damp(T.w, -lz * bk, 6, dt);
    if (S.blinkIn < 0) { S.blink = 1; S.blinkIn = R() < .25 ? .22 : 1.6 + R() * 3.6; } S.blink = Math.max(0, S.blink - dt * 7); U.uBlink.value = Math.max(S.blink > .5 ? 1 : S.blink * 2, tremble > .9 ? .35 : 0);
    root.updateMatrixWorld(true);
    if (chain) { const k1 = clamp(sp / 5), side = Math.sin(t * .37) * .5; chain.update(dt, root, S.size * (.35 + .65 * S.vis), (i, o) => { const u = i / (NODES - 1), w = Math.sin(S.phase * .8 - i * .78) * (.10 + .34 * u) * lerp(.75, 1, k1), v = Math.cos(S.phase * .53 - i * .62 + 1) * .16 * u; const h = side * .30 * u + w + clamp(-S.yawV * .06, -.5, .5) * u, d = lerp(-.34 + .75 * u * u, -.05, k1) + v; // hangs in a soft S at rest, streams out in flight
        o.set(-Math.sin(h) * (1 - k1 * .4), d, -1); return i < 2 ? o.lerp(rig.sp.dir, i ? .35 : .75) : o; }, chainEase); }
    // the head leads: it finds the thing he looks at before the body does
    { const lp2 = Math.atan2(look.y - pos.y, Math.hypot(look.x - pos.x, look.z - pos.z) + .3), hy = clamp(wrap(Math.atan2(look.x - pos.x, look.z - pos.z) + S.glance * .6 - S.yaw), -.85, .85), hv = U.uHead.value; hv.y = damp(hv.y, hy, 7, dt); hv.x = damp(hv.x, clamp(-lp2 - S.pitch, -.6, .6) * .8, 6, dt); hv.z = damp(hv.z, S.rollT * .3 + .05 * Math.sin(t * 1.1), 5, dt); }
    // glow
    S.pulse *= Math.exp(-dt * 2.2); const breathe = N.state === 'scared' ? .75 + .25 * Math.sin(t * 9) * Math.sin(t * 3.1) : .88 + .12 * Math.sin(t * 2.4), kk = 1 - Math.exp(-dt * 3.5); mood.r += (M[0] - mood.r) * kk; mood.g += (M[1] - mood.g) * kk; mood.b += (M[2] - mood.b) * kk; mood.a += (M[3] - mood.a) * kk; const A = mood.a * breathe * S.vis * (1 + S.pulse * 1.5); U.uMood.value.set(mood.r, mood.g, mood.b, A * .42);
    const hd = sm(2, 10, pos.distanceTo(G.camera.position)), hk = A * lerp(.06, .20, hd) * (N.state === 'scared' ? 4 : 1) * (N.state === 'reunite' ? lerp(1, .22, sm(1.5, 4, S.size)) : 1); glow.set(halo, pos.x, pos.y, pos.z, (.72 + S.pulse * .6 + hd * .35) * S.size, mood.r * hk, mood.g * hk, mood.b * hk, 0); glow.set(halo + 1, pos.x, pos.y, pos.z, .42 * S.size, mood.r * A * .08, mood.g * A * .08, mood.b * A * .08, 0);
    const gy = ground(pos.x, pos.z, pos.y + .2), gh = pos.y - gy; if (gh < 5) { const g = A * (N.state === 'scared' ? .5 : .16) * sm(5, .3, gh); glow.set(halo + 2, pos.x, gy + .1, pos.z, 1.1 + gh * .55, mood.r * g, mood.g * g, mood.b * g, 2); } else glow.off(halo + 2);
    const goldK = N.state === 'guide' ? .6 : N.state === 'scared' ? 0 : .2; S.emit += dt * (N.state === 'scared' ? 2 : 5 + Math.min(sp, 10) * 3.2); while (S.emit > 1) { S.emit--; const j = .07; sparks.spawn(pos.x + (R() - .5) * j, pos.y - .16 + (R() - .5) * j, pos.z + (R() - .5) * j, vel.x * .12 + (R() - .5) * .35, vel.y * .1 + (R() - .3) * .3, vel.z * .12 + (R() - .5) * .35, .7 + R() * 1.1, (.02 + R() * .035) * (R() < .1 ? 2 : 1), ...(R() < goldK ? [4.4, 2.7, .9] : [mood.r * 3.4, mood.g * 3.2, mood.b * 3.2])); }
  }
  return { api: N, update };
}
