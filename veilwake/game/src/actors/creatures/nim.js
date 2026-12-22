// NIM. A small floating spirit. All personality is motion: he darts, hesitates, tilts, looks back.
import * as THREE from 'three';
import { TAU, clamp, lerp, sm, damp, wrap, rng, bakeGLTF, decimate, sdfGeo, cap, ell, smin, tube, merge, sparkPool } from './util.js';
const V = () => new THREE.Vector3();
// mood: linear rgb, halo strength
const MOOD = { fear: [.38, .36, 1.1, .85], calm: [.22, .85, 1.0, 1], glad: [.55, .95, .85, 1.25], lead: [.42, .95, 1.0, 1.7], awe: [.95, .80, 1.25, 2.2] };

function standIn() { // teardrop body, leaf ears, long tail: only used when nim.glb is missing
  const f = (x, y, z) => { const ax = Math.abs(x); let d = ell(x, y, z, [0, .085, .012], [.118, .108, .108]); d = smin(d, ell(x, y, z, [0, -.03, -.005], [.07, .1, .066]), .09); d = smin(d, cap(x, y, z, [0, -.1, -.01], [0, -.2, -.05], .036, .015), .05); d = smin(d, cap(x, y, z, [0, -.2, -.05], [0, -.268, -.02], .015, .006), .02); d = smin(d, cap(ax, y, z, [.068, .15, -.01], [.125, .235, -.07], .034, .008), .035); return smin(d, cap(ax, y, z, [.06, -.02, .03], [.1, -.065, .07], .018, .012), .03); };
  const g = sdfGeo(f, [-.17, -.29, -.15], [.17, .28, .15], .0105, (x, y, z, nx, ny, nz, o) => { const t = sm(.05, -.26, y), e = sm(.14, .25, y); o[0] = lerp(.30, .20, t) + e * .25; o[1] = lerp(.52, .22, t) + e * .1; o[2] = lerp(.62, .70, t); }); return g;
}
function rootProp(G) { // the gnarled root he hides behind
  const L = G.layout.NIM_SPOT, y = (x, z) => G.terrain?.height(x, z) ?? 0, R = rng(5), list = [], X = L.x - .5, Z = L.z - 1.4;
  const arc = (x0, z0, x1, z1, h, r, tw) => { const p = []; for (let i = 0; i <= 6; i++) { const t = i / 6, x = lerp(x0, x1, t) + Math.sin(t * 5 + tw) * .18, z = lerp(z0, z1, t) + Math.cos(t * 4 + tw) * .16; p.push([x, y(x, z) - .25 + Math.sin(t * Math.PI) ** .8 * h, z]); } list.push(tube(p, r, r * .55, 9, [1, 1, 1])); };
  arc(X - 2.1, Z - .3, X + 1.7, Z + .25, 1.15, .3, 0); arc(X - 1.2, Z - .9, X + 2.3, Z - .4, .85, .19, 2); arc(X - .4, Z + .7, X + .9, Z - 1.6, .7, .13, 4); for (let i = 0; i < 5; i++) { const a = R() * TAU, q = .8 + R(); arc(X + Math.cos(a) * .3, Z + Math.sin(a) * .3, X + Math.cos(a) * (1.4 + q), Z + Math.sin(a) * (1 + q), .35 + R() * .35, .07 + R() * .06, i * 1.3); }
  const g = merge(list), m = G.mat.lit(new THREE.MeshStandardMaterial({ color: 0x3a2c22, roughness: .72 }), { wet: .8, rim: .5, head: 'float cH(vec3 p){ return sin(p.x*9.+sin(p.y*13.+p.z*7.)*1.4)*sin(p.y*17.+p.x*5.)*.5+.5; }', frag: 'outgoingLight*=.55+.75*cH(vWPos*1.7); outgoingLight+=vec3(.05,.5,.34)*pow(cH(vWPos*3.1+4.),9.)*.35*uGlow*smoothstep(.1,.9,vwN.y);' });
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'nim-root'; G.scene.add(mesh); return { mesh, x: X, z: Z, y: y(X, Z) };
}

export async function createNim(G, glow) {
  const src = bakeGLTF(await G.assets?.model?.('nim')), real = !!src, geo = real ? decimate(src.geo, 9000) : standIn();
  const U = { uTail: { value: new THREE.Vector4(0, .06, 0, 0) }, uMood: { value: new THREE.Vector4(.3, .9, 1, 1) }, uBlink: { value: 0 }, uShiver: { value: 0 } };
  const mat = real ? src.mat.clone() : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38 }); if (real) mat.emissiveIntensity = Math.max(1, mat.emissiveIntensity) * 1.15;
  G.mat.lit(mat, { uniforms: U, wet: .9, trans: .25, base: 1.0001, head: 'uniform vec4 uMood; uniform float uBlink; varying vec3 vNo;', vhead: 'uniform vec4 uTail; uniform float uShiver; varying vec3 vNo;',
    vert: `vNo=position; { float t=max(smoothstep(.03,-.27,transformed.y),smoothstep(-.08,-.34,transformed.z)); float s=t*t; transformed.x+=sin(uTail.x+transformed.y*12.-transformed.z*7.)*uTail.y*s; transformed.z+=cos(uTail.x*.71+transformed.y*9.)*uTail.y*.6*s; transformed.xz+=uTail.zw*s; float e=smoothstep(.12,.27,transformed.y); transformed.x+=sin(uTail.x*.5+transformed.y*8.)*.012*e; transformed.z-=e*length(uTail.zw)*.25; transformed+=normal*uShiver*sin(uTime*71.+position.y*40.)*.004; }`,
    frag: `{ float fr=pow(1.-abs(dot(vv2,vwN)),2.4); ${real ? 'outgoingLight+=(diffuseColor.rgb*.9+.03)*uMood.rgb*uMood.a*(.8+.5*nd0);' : ''} outgoingLight+=uMood.rgb*uMood.a*(fr*${real ? '.6+.01' : '1.5+.16'}); float tl=smoothstep(-.02,-.26,vNo.y); outgoingLight+=mix(uMood.rgb,vec3(.8,.35,1.3),.55)*uMood.a*tl*(.32+.25*sin(vNo.y*60.+uTime*5.));
      ${real ? '' : `vec2 q=vec2(abs(vNo.x)-.05,vNo.y-.092); q.y/=max(.08,1.-uBlink); float e=length(q*vec2(1.,.82)); if(vNo.z>.05){ float in_=smoothstep(.0335,.030,e); outgoingLight=mix(outgoingLight,vec3(.004,.008,.02),in_); outgoingLight+=uMood.rgb*(smoothstep(.0345,.031,e)*smoothstep(.026,.031,e)*2.2+in_*smoothstep(.03,.0,length(q-vec2(0.,-.014)))*.9); outgoingLight+=vec3(3.5)*smoothstep(.0085,.004,length(vec2(vNo.x-sign(vNo.x)*.05-.009,vNo.y-.105)))*(1.-uBlink); }`} }`.replace('{', '{ vec3 vv2=normalize(cameraPosition-vWPos); float nd0=abs(dot(vv2,vwN));') });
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
    chirp, look: null };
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

  function update(dt, t) {
    const P = G.player, on = N.state !== 'hidden' && !!P; S.vis = damp(S.vis, on ? 1 : 0, on ? 5 : 8, dt); root.visible = S.vis > .02; prop.mesh.visible = G.camera.position.z > -150 && G.camera.position.z < -50; sparks.update(dt, t);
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
        tmp.set(F.x + .6, G.layout.SANCTUM.y + 4.6, F.z - 7.5); if (!h) tmp.copy(head); else tmp.lerp(h, w); const a = t * 1.1, r = lerp(1.1, 2.4, w); tgt.set(tmp.x + Math.cos(a) * r, tmp.y + lerp(0, 4.2, w) + Math.sin(t * .8) * .6, tmp.z + Math.sin(a) * r); if (S.t < 2.2) tgt.lerp(shoulder(tmp), 1 - sm(.8, 2.2, S.t)); k = 3.2; z = 1; max = 9; look.copy(S.t < 2.2 ? head : c?.headPos || head); break; }
      case 'guide': if (guiding) { M = MOOD.lead; const run = pv > 2, L = clamp(6.5 + pv * .75, 7, 11), dA = Math.hypot(anchor.x - P.pos.x, anchor.z - P.pos.z), dy = Math.abs(P.pos.y - S.fwd);
        if (S.hold <= 0 && (run || dA < 5.6 || dA > 12.5 || S.t < .1 || dy > 3)) { ahead(anchor, L); S.fwd = P.pos.y; S.hold = run ? .22 + R() * .4 : .55 + R() * .6; if (!run || S.wait > 1) S.sqV += 3; S.wait = 0; S.ox = damp(S.ox, (R() - .5) * 2.6, 9, .1); } S.wait += dt; tgt.copy(anchor); tgt.x += S.ox * .6; if (run) { tgt.x += P.vel.x * .45; tgt.z += P.vel.z * .45; tgt.y += .35 * Math.sin(t * 2.7); }
        if (S.wait > 1.6 && pv < 3) { const q = (S.wait - 1.6) % 3.4; tmp.subVectors(P.pos, anchor).setY(0).normalize(); const b = sm(0, .4, q) * sm(1.5, .7, q); tgt.addScaledVector(tmp, b * 1.7); tgt.y += Math.abs(Math.sin(q * 8)) * .25 * sm(1.6, .4, q); if (S.chirpIn < 0) { chirp('come'); S.chirpIn = 6 + R() * 4; } } // beckons: comes a little closer, hops, returns
        if (air && dP < 7) { k = 14; } else k = 26; max = 15 + pv; break; }
      // falls through: guide with no target behaves like follow
      default: { M = MOOD.glad; if (air || P.gliding) { shoulder(tgt); tgt.x += Math.sin(t * 2.3) * .08; k = 60; z = .85; max = 40; bob = .03; S.hold = 0; } else if (S.idle > 3.5) { S.orbit += dt * (1.5 + Math.sin(t * .6) * .6); const r = 1.55 + .25 * Math.sin(t * .9); frame(tgt, Math.sin(S.orbit) * r, 1.55 + .45 * Math.sin(S.orbit * .5 + 1), Math.cos(S.orbit) * r); k = 14; }
        else { if (S.hold <= 0) { S.hold = .7 + R() * 1.7; const side = R() < .7 ? 1 : -1; S.ox = side * (.95 + R() * .8); S.oy = 1.45 + R() * .8; S.oz = (pv > 2 ? 1.2 : -.1) + R() * 1.6; S.sqV += 1.5; } frame(tgt, S.ox, S.oy, S.oz); k = 24; max = 9 + pv * 1.4; } }
    }
    if (dP > 55 && N.state !== 'goto' && N.state !== 'reunite' && N.state !== 'scared') { shoulder(pos); pos.y += 2; vel.set(0, 0, 0); S.hold = 0; } // lifted or respawned: rejoin quietly
    avoid(tgt, .55); tgt.y += Math.sin(t * 2.2) * bob + Math.sin(t * 3.7 + 1) * bob * .4;
    // flight: spring with hesitation, semi-implicit, two substeps for stability
    for (let q = 0; q < 2; q++) { const h = dt * .5, c = 2 * Math.sqrt(k) * z; vel.x += ((tgt.x - pos.x) * k - vel.x * c) * h; vel.y += ((tgt.y - pos.y) * k - vel.y * c) * h; vel.z += ((tgt.z - pos.z) * k - vel.z * c) * h; const s = vel.length(); if (s > max) vel.multiplyScalar(max / s); pos.addScaledVector(vel, h); }
    avoid(pos, .38); tmp.subVectors(pos, G.camera.position); const cd = tmp.length(); if (cd < 1.5 && cd > 1e-3) pos.addScaledVector(tmp, (1.5 - cd) / cd * Math.min(1, dt * 8)); // never in the lens
    { const c = G.camera.position, hx = head.x - c.x, hz = head.z - c.z, hl = Math.hypot(hx, hz) || 1, px = pos.x - c.x, pz = pos.z - c.z, al = (px * hx + pz * hz) / hl; // nor between the lens and the player's head: slides out to the nearer side
      if (al > 0 && al < hl + .1 && Math.abs(pos.y - head.y) < 1.1) { const la = (px * hz - pz * hx) / hl, need = .85 * al / hl; if (Math.abs(la) < need) { const u = ((la < 0 ? -need : need) - la) * Math.min(1, dt * 7); pos.x += hz / hl * u; pos.z -= hx / hl * u; } } }
    // where he looks
    const sp = vel.length(), hs = Math.hypot(vel.x, vel.z); if (S.glanceIn < 0) { S.glance = S.glance ? 0 : (R() - .5) * 2.4; S.glanceIn = S.glance ? .5 + R() * .7 : 1.8 + R() * 3.5; }
    if (N.look) look.copy(N.look); let yw = Math.atan2(look.x - pos.x, look.z - pos.z) + (N.state === 'scared' || N.look ? S.glance * .25 : S.glance); if (hs > 2.6) yw = Math.atan2(vel.x, vel.z);
    const ky = 90, dy = wrap(yw - S.yaw); S.yawV += (dy * ky - S.yawV * 13) * dt; S.yaw += S.yawV * dt; const lp = Math.atan2(look.y - pos.y, Math.hypot(look.x - pos.x, look.z - pos.z) + .3); S.pitch = damp(S.pitch, hs > 2.6 ? clamp(hs * .05, 0, .6) - clamp(vel.y * .06, -.5, .5) : -lp * .7, 7, dt);
    if (S.tiltIn < 0) { S.tiltIn = .9 + R() * 2.4; S.rollT = R() < .35 ? 0 : (R() < .5 ? -1 : 1) * (.18 + R() * .42); } const rt = hs > 2.6 ? clamp(-S.yawV * .08, -.6, .6) : S.rollT; S.rollV += ((rt - S.roll) * 120 - S.rollV * 12) * dt; S.roll += S.rollV * dt;
    S.sqV += (-S.sq * 160 - S.sqV * 11) * dt; S.sq += S.sqV * dt; const st = clamp(sp * .018 + S.sq * .35, -.3, .35); S.size = damp(S.size, N.state === 'reunite' ? 2 + 1.2 * (G.creatures?.colossus?.reach || 0) : 1.25, .8, dt); const s = (.35 + .65 * S.vis) * S.size;
    root.position.copy(pos); if (tremble) { root.position.x += Math.sin(t * 83) * .006 * tremble; root.position.y += Math.sin(t * 67) * .005 * tremble; } root.rotation.set(S.pitch, S.yaw, S.roll); root.scale.set(s * (1 - st * .45), s * (1 - st * .45), s * (1 + st)); if (hs < 2) root.scale.set(s * (1 - st * .5), s * (1 + st), s * (1 - st * .5)); U.uShiver.value = tremble;
    S.phase += dt * (4 + Math.min(sp, 10) * 1.1); const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), lx = vel.x * cy - vel.z * sy, lz = vel.x * sy + vel.z * cy, bk = clamp(sp / 5) * .22 / (sp + .5); const T = U.uTail.value; T.x = S.phase; T.y = damp(T.y, .035 + Math.min(sp, 8) * .006, 6, dt); T.z = damp(T.z, -lx * bk, 6, dt); T.w = damp(T.w, -lz * bk, 6, dt);
    if (S.blinkIn < 0) { S.blink = 1; S.blinkIn = R() < .25 ? .22 : 1.6 + R() * 3.6; } S.blink = Math.max(0, S.blink - dt * 7); U.uBlink.value = Math.max(S.blink > .5 ? 1 : S.blink * 2, tremble > .9 ? .35 : 0);
    // glow
    S.pulse *= Math.exp(-dt * 2.2); const breathe = N.state === 'scared' ? .75 + .25 * Math.sin(t * 9) * Math.sin(t * 3.1) : .88 + .12 * Math.sin(t * 2.4), kk = 1 - Math.exp(-dt * 3.5); mood.r += (M[0] - mood.r) * kk; mood.g += (M[1] - mood.g) * kk; mood.b += (M[2] - mood.b) * kk; mood.a += (M[3] - mood.a) * kk; const A = mood.a * breathe * S.vis * (1 + S.pulse * 1.5); U.uMood.value.set(mood.r, mood.g, mood.b, A * .42);
    const hd = sm(2, 10, pos.distanceTo(G.camera.position)), hk = A * lerp(.13, .42, hd) * (N.state === 'scared' ? 4 : 1); glow.set(halo, pos.x, pos.y, pos.z, (.8 + S.pulse * .6 + hd * .5) * S.size, mood.r * hk, mood.g * hk, mood.b * hk, 0); glow.set(halo + 1, pos.x, pos.y - .02, pos.z, .34 * S.size, mood.r * A * .12, mood.g * A * .12, mood.b * A * .12, 0);
    const gy = ground(pos.x, pos.z, pos.y + .2), gh = pos.y - gy; if (gh < 5) { const g = A * (N.state === 'scared' ? .5 : .16) * sm(5, .3, gh); glow.set(halo + 2, pos.x, gy + .1, pos.z, 1.1 + gh * .55, mood.r * g, mood.g * g, mood.b * g, 2); } else glow.off(halo + 2);
    const goldK = N.state === 'guide' ? .6 : N.state === 'scared' ? 0 : .2; S.emit += dt * (N.state === 'scared' ? 2 : 5 + Math.min(sp, 10) * 3.2); while (S.emit > 1) { S.emit--; const j = .07; sparks.spawn(pos.x + (R() - .5) * j, pos.y - .16 + (R() - .5) * j, pos.z + (R() - .5) * j, vel.x * .12 + (R() - .5) * .35, vel.y * .1 + (R() - .3) * .3, vel.z * .12 + (R() - .5) * .35, .7 + R() * 1.1, (.02 + R() * .035) * (R() < .1 ? 2 : 1), ...(R() < goldK ? [4.4, 2.7, .9] : [mood.r * 3.4, mood.g * 3.2, mood.b * 3.2])); }
  }
  return { api: N, update };
}
