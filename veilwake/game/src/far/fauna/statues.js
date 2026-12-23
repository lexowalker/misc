// The ones who are not statues. Kneeling figures of ash, one hand still raised. When life reaches them the crust breaks off as light, colour runs out from the heart,
// they breathe, lift the head, look at him, rise a little off their stone and sing. Any number of them, three draws: one per level of detail, all instanced.
import * as THREE from 'three';
import { V, clamp, lerp, sm, damp, wrap, TAU, rng, meshOf, noiseU, useNoise, sparkPool } from './kit.js';
const NECK = [-.05, 2.27, -.22], SHO = [.36, 2.02, 0], HERO = 10, MID = 46; // pivots of the sculpt (3 m tall), metres for the two finer levels
const HUES = [[.56, .31, .27], [.24, .40, .46], [.60, .48, .33], [.38, .33, .52], [.30, .40, .34], [.52, .36, .43]]; // the colour each robe had
function material(G, src, U) {
  const m = src.clone(); m.roughness = 1; m.metalness = 1;
  return G.mat.lit(m, { life: 0, uniforms: { ...noiseU, ...U }, wet: .25, rim: .3, trans: .06, fill: .4,
    vhead: `attribute vec4 _mask,_aux,iS,iL,iC; uniform highp float uSing; varying highp vec3 vOb; varying vec4 vMk,vS; varying vec3 vHue; varying float vAy;
      vec3 rX(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z); } vec3 rY(vec3 p,float a){ float c=cos(a),s=sin(a); return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); }`,
    vert: `{ vOb=position; vMk=_mask; vS=vec4(iS.xyz,iL.z); vHue=iC.rgb; vAy=_aux.y; float k=iS.y,ph=iS.z*6.283,body=1.-_mask.x; vec3 p=transformed,n=normal;
      float br=sin(uTime*(1.25+.3*iS.z)+ph)*k; vec3 cp=p-vec3(0.,1.62,.05); p+=n*body*exp(-dot(cp,cp)*3.2)*(.012+.020*br); p.y+=body*smoothstep(1.2,2.2,p.y)*.012*br;
      float hw=smoothstep(2.18,2.42,p.y)*smoothstep(.55,.35,abs(p.x+.12))*(1.-_mask.w)*smoothstep(.34,.12,p.z-.0); hw=max(hw,_mask.z); vec3 N=vec3(${NECK}); vec3 q=rY(rX(p-N,(1.-k)*.50+iL.y*k),iL.x*k); p=mix(p,q+N,hw); n=normalize(mix(n,rY(rX(n,(1.-k)*.50+iL.y*k),iL.x*k),hw));
      vec3 S=vec3(${SHO.map(x => x.toFixed(2))}); float aw=_mask.w*_mask.w*(3.-2.*_mask.w); float an=(1.-k)*.62+k*(.95*fract(iS.z*7.31)-.05-.08*sin(uTime*.8+ph)-iS.w*(.18+.45*fract(iS.z*7.31))); q=rX(p-S,an); p=mix(p,q+S,aw); n=normalize(mix(n,rX(n,an),aw));
      float dr=_mask.y*k; p.x+=dr*.030*sin(uTime*1.1+position.y*4.+ph)*(2.2-position.y); p.z+=dr*.030*cos(uTime*.9+position.y*3.+ph)*(2.2-position.y); p.y+=body*iL.z*(1.+.10*sin(uTime*.7+ph)); p.x+=body*iL.z*.05*sin(uTime*.5+ph);
      transformed=p*iC.w; vNormal=normalize(normalMatrix*(mat3(instanceMatrix)*n)); }`,
    head: `uniform mediump sampler3D uNoi; varying highp vec3 vOb; varying vec4 vMk,vS; varying vec3 vHue; varying float vAy; float sE=0.,sK=0.,sSeam=0.; float fsq(float x){ return x*x; }`,
    surf: `{ if(vS.w>.012){ float bc=texture(uNoi,vOb*3.3).g*.5+texture(uNoi,vOb*9.).b*.3; if(vMk.x>mix(1.1,.02,smoothstep(.0,.16,vS.w-.10*bc))) discard; } // he has left his stone: it crumbles, and nothing holds the hem any more
        float n1=texture(uNoi,vOb*1.35+vS.z*3.).r,n2=texture(uNoi,vOb*5.1).g,n3=texture(uNoi,vOb*17.).b; float lum=dot(diffuseColor.rgb,vec3(.3,.59,.11));
        float d=distance(vOb,vec3(.0,1.7,.25))+(n1-.5)*1.3+(n2-.5)*.35; float R=vS.x*3.9-.55; float x=R-d; sK=smoothstep(0.,.10,x); sE=exp(-fsq((x-.03)*8.5))*step(.001,vS.x)*smoothstep(1.,.93,vS.x);
        vec3 ash=mix(vec3(.15,.143,.142),vec3(.74,.71,.69),clamp(sqrt(lum)*.55+.45*smoothstep(.1,.9,vwN.y+(n2-.5)*.6)+(n3-.5)*.35-.12,0.,1.)); ash=mix(ash,vec3(.022,.020,.021),smoothstep(.62,.70,n1)*.7); float crack=smoothstep(.035,.0,abs(n1-.5))*smoothstep(.45,.6,n2); ash*=1.-.75*crack;
        float robe=smoothstep(.10,.45,vMk.y),stone=smoothstep(.4,.6,vMk.x); vec3 skin=mix(vec3(.56,.42,.37),vec3(.74,.63,.58),smoothstep(.2,.7,lum+.25*n2)); vec3 cl=vHue*vHue*(.62+1.25*sqrt(lum))*(.66+.34*smoothstep(.1,1.5,vOb.y)); cl=mix(cl,vec3(.42,.38,.31)*(.5+.7*sqrt(lum)),smoothstep(.57,.61,n1)*.45); vec3 live=mix(skin,cl,robe); live=mix(live,mix(vec3(.10,.17,.10),vec3(.32,.40,.20),n2),stone);
        diffuseColor.rgb=mix(ash,live,sK); roughnessFactor=mix(.97,mix(.34,.62,max(robe,stone)),sK); metalnessFactor=0.; if(sK<.5) normal=normalize(normal+(n3-.5)*.35);
        sSeam=smoothstep(.016,.003,abs(n1-.5+.02*sin(vOb.y*9.)))*(1.-stone)*sK; totalEmissiveRadiance=vec3(0.); }`,
    frag: `{ vec3 v2=normalize(cameraPosition-vWPos); float nd=clamp(dot(v2,vwN),0.,1.),fr=pow(1.-nd,2.5); float pu=.55+.45*sin(uTime*1.7+vOb.y*2.2-vS.z*9.); vec3 gold=vec3(1.7,.95,.36);
        outgoingLight+=gold*sE*4.2+gold*sSeam*(.10+.30*pu*vS.w+.05*pu); outgoingLight+=mix(vHue,vec3(1.,.85,.7),.4)*fr*sK*.14; vec3 hc=vOb-vec3(0.,1.75,.30); outgoingLight+=gold*exp(-dot(hc,hc)*14.)*sK*(.05+.16*vS.w*pu)+gold*exp(-dot(hc,hc)*16.)*smoothstep(0.,.10,vS.x)*smoothstep(.55,.2,vS.x)*1.8; }` });
}
export async function createStatues(G, stage, glow) {
  const L = stage.L, ash = stage.name === 'ash', hi = meshOf(await stage.model('statue')); if (!hi) return null; const mid = meshOf(await stage.model('statue_l')) || hi, lo = meshOf(await stage.model('statue_s')) || mid; useNoise();
  const Hh = (x, z) => { const y = stage.spec?.height?.(x, z); return Number.isFinite(y) ? y : 0; }, R = rng(77), src = [];
  if (ash) {
    for (const s of L.STATUES) src.push({ ...s, y: Hh(s.x, s.z), size: 1, solid: 'statue:' + s.id }); for (const s of L.SUN.statues) src.push({ ...s, id: 'sun:' + s.id, y: 0, size: 1.12, solid: 'sun:' + s.id, sun: true }); for (const s of L.SUN.shelters) src.push({ ...s, id: 'sun:' + s.id, y: 0, size: 1.15, solid: 'sun:' + s.id, sun: true, hidden: true });
    // the crowd: a second ring in the husk, and lone ones on the slopes, turned to where the light used to be
    let n = 0; for (let i = 0; i < 18; i++) { const a = (i + .5) / 18 * TAU + .06, r = 33.6 + R() * 1.6, x = L.HUSK.x + Math.sin(a) * r, z = L.HUSK.z + Math.cos(a) * r; if (Math.cos(a) > .93) continue; src.push({ id: 'x' + n++, x, z, y: 0, yaw: a + Math.PI + (R() - .5) * .3, size: .9 + R() * .35, sun: true, crowd: true }); }
    const block = [...L.STATUES, ...L.SHELTERS, ...L.PIPES.list, ...L.HEARTS, ...L.HEARTS.map(h => h.start)]; for (let t = 0; t < 900 && n < 52; t++) { const a = R() * TAU, far = R(), x = Math.sin(a) * lerp(56, 128, far), z = L.HUSK.z + Math.cos(a) * lerp(56, 110, far); if (z > -4660 && Math.abs(x) < 40) continue; if (block.some(b => Math.hypot(b.x - x, b.z - z) < 9) || src.some(b => Math.hypot(b.x - x, b.z - z) < 6)) continue; const y = Hh(x, z), sl = Math.hypot(Hh(x + 1.5, z) - y, Hh(x, z + 1.5) - y); if (sl > .8 || y < -6) continue; src.push({ id: 'x' + n++, x, z, y: y - .08, yaw: Math.atan2(-x, L.HUSK.z - z) + (R() - .5) * .5, size: .85 + R() * .4, crowd: true }); }
  } else { const s = L.FIRST_STATUE; src.push({ id: 'first', x: s.x, z: s.z, yaw: s.yaw, y: Math.max(0, Hh(s.x, s.z)), size: 1, solid: 'statue:first' }); }
  const n = src.length, U = { uSing: { value: 0 } }, mat = material(G, hi.material, U), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), at = V(), one = V(1, 1, 1);
  const list = src.map((s, i) => { M4.compose(at.set(s.x, s.y, s.z), q.setFromAxisAngle(up, s.yaw || 0), one); return { id: s.id, i, x: s.x, y: s.y, z: s.z, yaw: s.yaw || 0, group: s.group ?? null, hug: s.hug || null, crowd: !!s.crowd, sun: !!s.sun, size: s.size, solid: s.solid ? stage.solid(s.solid) : null, shown: !s.hidden, awake: false, k: 0, T: 0, pose: 0, song: 0, singT: 0, hy: 0, hp: 0, hover: 0, rise: s.crowd ? .5 + R() * 1.6 : s.sun ? .45 + R() * .5 : .22 + R() * .3, ph: R(), hue: HUES[(R() * HUES.length) | 0], delay: -1, m: M4.clone(), lv: 2, d: 1e9, silent: false }; });
  const by = new Map(list.map(s => [s.id, s])); for (const s of list) if (s.sun && !by.has(s.id.slice(4))) by.set(s.id.slice(4), s); for (const s of list) if (s.hug) { const o = by.get(s.hug); if (o) o.hug = s.id; } if (!ash) by.set('statue:first', list[0]);
  const lods = [[hi, 3], [mid, Math.min(n, 26)], [lo, n]].map(([src, cap], j) => { cap = Math.min(cap, n); const g = new THREE.BufferGeometry(); for (const k in src.geometry.attributes) g.setAttribute(k, src.geometry.attributes[k]); g.setIndex(src.geometry.index); const at = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, iS = at('iS'), iL = at('iL'), iC = at('iC'); const o = new THREE.InstancedMesh(g, mat, cap); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.castShadow = j < 2; o.receiveShadow = true; o.count = 0; o.name = 'statues' + j; stage.add(o); return { o, cap, iS, iL, iC, k: 0 }; });
  const spark = glow ? sparkPool(glow, ash ? 150 : 60) : null; if (spark) { spark.grav = .55; spark.drag = 1.1; }
  const E = { list, count: 0, auto: true, real: true, SCALE: 1, get: id => by.get(id) || null, get first() { const s = by.get(ash ? 's0' : 'first'); return s && { pos: at.set(s.x, s.y, s.z), ...s }; }, get woken() { return E.count; },
    wake(id, o = {}) { const s = by.get(id); if (typeof o === 'number') o = { delay: o }; if (!s || s.awake || s.delay >= 0) return; s.silent = !!o.silent; if (o.instant) { s.awake = true; s.k = s.pose = 1; s.T = 9; s.hover = s.rise; E.count++; return; } s.delay = o.delay || 0; },
    wakeGroup(g, o = {}) { for (const s of list) if (s.group === g) E.wake(s.id, { delay: s.ph * 2.4, ...o }); }, wakeAll(o) { for (const s of list) if (s.shown) E.wake(s.id, { delay: s.ph * 4, silent: s.crowd, ...o }); },
    show(id, on) { const s = by.get(id); if (!s) return; s.shown = on; const c = s.solid; for (const q of Array.isArray(c) ? c : c ? [c] : []) q.enabled = on; if (G.phys) G.phys.rev++; }, sing(id, k = 1) { if (id === 'all') { for (const s of list) s.singT = k; } else { const s = by.get(id); if (s) s.singT = k; } },
    ash(id, k) { const s = by.get(id); if (s) { s.awake = k < .5; s.k = s.pose = 1 - k; s.T = (1 - k) * 4; s.delay = -1; } }, reset() { for (const s of list) { s.awake = false; s.k = s.pose = s.T = s.hover = s.song = s.singT = 0; s.delay = -1; } E.count = 0; } };
  stage.item('statues', E); if (!ash) stage.item('statue:first', E);
  G.ev.on('heart', e => { if (ash && stage.awake) E.wakeGroup(e?.id ?? e); }); G.ev.on('statue-first', () => { if (!ash && stage.awake) E.wake('first'); });
  G.ev.on('sun-phase', p => { if (ash && p >= 4) for (const s of list) if (s.sun && s.shown) { E.wake(s.id, { delay: .3 + s.ph * 3, silent: s.crowd }); s.singT = 1; } });
  let look = 0; const e = V(); let songs = 0;
  function start(s) { s.awake = true; s.T = 0; E.count++; if (!s.silent) { G.ev.emit('statue', { id: s.id, x: s.x, y: s.y, z: s.z, count: E.count }); if (!s.crowd || s.d < 40) G.audio?.play?.('statue_wake', { pos: e.set(s.x, s.y + 1.6, s.z), vol: s.crowd ? .5 : 1, rate: .94 + s.ph * .14 }); } }
  function update(dt, t) {
    const c = G.camera.position, P = G.player.pos, fx = -G.camera.matrixWorld.elements[8], fy = -G.camera.matrixWorld.elements[9], fz = -G.camera.matrixWorld.elements[10], life = G.life;
    if (ash && E.auto && life) for (let q = 0; q < 6; q++) { const s = list[look = (look + 1) % n]; if (!s.awake && s.delay < 0 && s.shown && (life.at ? life.at(s.x, s.z) : 0) > .5) E.wake(s.id, { delay: s.ph * .6, silent: s.crowd }); }
    for (const l of lods) l.k = 0; let moved = 0; songs = 0;
    for (let i = 0; i < n; i++) { const s = list[i]; if (!s.shown) continue; const dx = s.x - c.x, dy = s.y + 1.5 - c.y, dz = s.z - c.z, d = s.d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (s.delay >= 0 && (s.delay -= dt) < 0) { s.delay = -1; start(s); }
      if (s.awake) { s.T += dt; s.k = Math.min(1, s.T / 2.9); s.pose = sm(1.5, 4.2, s.T); s.hover = damp(s.hover, s.rise * sm(3, 8, s.T), 1, dt); s.song = damp(s.song, s.singT || (G.story?.beat === 'homeward' ? 1 : 0), .8, dt); if (s.song > .3) songs++;
        if (spark && s.T < 3 && d < 70 && Math.random() < dt * (s.crowd ? 14 : 34)) { const a = Math.random() * TAU, r = .35 + Math.random() * .35, h = .4 + Math.random() * 2.4; spark.spawn(s.x + Math.sin(a) * r, s.y + h, s.z + Math.cos(a) * r, Math.sin(a) * .5, .25 + Math.random() * .7, Math.cos(a) * .5, 1.4 + Math.random() * 1.6, .12 + Math.random() * .12, 1.5, .85, .34); }
        // the look: at him when he is near, at the one it holds, or back to the light in the middle
        let tx = P.x, ty = P.y + 1.4, tz = P.z; const near = Math.hypot(P.x - s.x, P.z - s.z); if (s.hug && s.T < 9 || s.hug && near > 9) { const o = by.get(s.hug); if (o) { tx = o.x; ty = o.y + 2.4; tz = o.z; } } else if (s.sun && near > 7) { tx = 0; ty = s.song > .3 ? 15 : 11; tz = L.HUSK.z; } else if (near > 32) { tx = s.x + Math.sin(s.yaw) * 9; ty = s.y + 6; tz = s.z + Math.cos(s.yaw) * 9; }
        const yaw = clamp(wrap(Math.atan2(tx - s.x, tz - s.z) - s.yaw), -.95, .95), pit = clamp(-Math.atan2(ty - s.y - 2.6 - s.hover, Math.max(1.5, Math.hypot(tx - s.x, tz - s.z))), -.5, .4) - s.song * .16; s.hy = damp(s.hy, yaw, 1.7, dt); s.hp = damp(s.hp, pit, 1.7, dt); }
      if (dx * fx + dy * fy + dz * fz < -5 && d > 9) continue; let j = d < HERO * (s.lv === 0 ? 1.12 : 1) ? 0 : d < MID * (s.lv === 1 ? 1.08 : 1) ? 1 : 2; if (s.crowd && !j) j = 1; while (j < 2 && lods[j].k >= lods[j].cap) j++; const l = lods[j]; if (l.k >= l.cap) continue; s.lv = j; const o = l.k++ * 4; s.m.toArray(l.o.instanceMatrix.array, o * 4);
      const a = l.iS.array, b = l.iL.array, h = l.iC.array; a[o] = s.k; a[o + 1] = s.pose; a[o + 2] = s.ph; a[o + 3] = s.song; b[o] = s.hy; b[o + 1] = s.hp; b[o + 2] = s.hover; b[o + 3] = 0; h[o] = s.hue[0]; h[o + 1] = s.hue[1]; h[o + 2] = s.hue[2]; h[o + 3] = s.size; }
    for (const l of lods) { l.o.count = l.k; l.o.visible = l.k > 0; if (l.k) for (const a of [l.o.instanceMatrix, l.iS, l.iL, l.iC]) { a.clearUpdateRanges(); a.addUpdateRange(0, l.k * a.itemSize); a.needsUpdate = true; } }
    spark?.update(dt, t); G.audio?.loop?.('woken_loop', songs > 0, { vol: Math.min(.9, .3 + songs * .05) });
  }
  return { api: E, update, sleep() { G.audio?.loop?.('woken_loop', false); } };
}
