// Where Olo went: play. Input, movement, camera, story and the on-screen controls.
const $ = id => document.getElementById(id);
const SAVE_KEY = 'where-olo-went-1', KEEP_ZONE = ['wood', 'lake', 'stones', 'mesas'];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let renderer, scene, camera, sun, hemi, fireLight, pim, olo, whale, sparks, shadowBlob, hushes = [], moths = [];
let mode = 'title', time = 0, cine = null, saveT = 0;
const state = { keeps: [0, 0, 0, 0], solved: false, stair: false, done: false, last: 0, secs: 0, gold: false };
const P = { x: 0, y: 3, z: 126, vx: 0, vy: 0, vz: 0, yaw: Math.PI, ground: true, on: null, coyote: 0, buffer: 0, flaps: 1, glide: false, fire: 0, out: 0, inv: 0, call: 0, safe: { x: 0, y: 3, z: 124 }, safeT: 0, air: 0, stairs: false, turn: 0, stepT: 0, draft: false };
const cam = { yaw: 0, pitch: .3, dist: 8.5, manual: 9, tx: 0, ty: 4, tz: 126, pos: new V3(), look: new V3() };
const input = { mx: 0, my: 0, jump: false, jumpHit: false, fire: false, callHit: false, keys: {} };
const maxFlaps = () => 1 + state.keeps.reduce((a, b) => a + b, 0);
const crumbCount = () => world.crumbs.reduce((n, c) => n + (c.got ? 1 : 0), 0);

// ---------- saving ----------
function save() {
  if (mode === 'title') return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ k: state.keeps, s: state.solved, st: state.stair, d: state.done, last: state.last, t: Math.round(state.secs), l: world.lanterns.filter(l => l.lit).map(l => l.i), c: world.crumbs.filter(c => c.got).map(c => c.i), b: world.brambles.map(b => b.gone ? 1 : 0) })); } catch (e) { /* private mode: play on without saving */ }
}
function loadSave() { try { const d = JSON.parse(localStorage.getItem(SAVE_KEY)); return d && Array.isArray(d.k) && Array.isArray(d.l) && Array.isArray(d.c) ? d : null; } catch (e) { return null; } }
function applySave(d) {
  state.keeps = [0, 1, 2, 3].map(i => d.k[i] ? 1 : 0); state.solved = !!d.s; state.done = !!d.d; state.stair = !!d.st; state.last = world.lanterns[d.last] ? d.last : 0; state.secs = d.t || 0;
  d.l.forEach(i => { if (world.lanterns[i]) world.lanterns[i].lit = true; }); d.c.forEach(i => { const c = world.crumbs[i]; if (c) { c.got = true; c.mesh.visible = false; } }); (d.b || []).forEach((g, i) => { if (g && world.brambles[i]) killBramble(world.brambles[i]); });
  world.keeps.forEach(k => { if (state.keeps[k.i]) hideKeep(k); }); if (state.solved) raiseStones(true); if (state.stair) showStairs(12); if (state.done) { moonOn(1); for (const h of hushes) { h.gone = true; h.m.root.visible = false; for (let i = 0; i < 3; i++) moths.push(makeMoth(h.hx, h.y + 1, h.hz, i)); } } if (crumbCount() >= 40) goldPim();
}

// ---------- words on screen ----------
let sayT = 0, sayQ = [];
function say(text, secs = 0, who = '') { sayQ = []; put(text, secs, who); }
function sayNext(text, secs = 0, who = '') { if (sayT > 0) sayQ.push([text, secs, who]); else put(text, secs, who); }
function put(text, secs, who) { $('who').textContent = who; $('line').textContent = text; $('say').classList.add('on'); sayT = secs || 2.2 + text.length * .055; }
function hud() {
  $('crumbs').textContent = crumbCount(); state.keeps.forEach((k, i) => $('k' + i).classList.toggle('on', !!k)); $('wings').innerHTML = Array.from({ length: maxFlaps() }, (_, i) => `<i class="${i < P.flaps ? 'on' : ''}"></i>`).join('');
}
function fade(fn) { const f = $('fade'); f.classList.add('on'); setTimeout(() => { fn(); setTimeout(() => f.classList.remove('on'), 120); }, 380); }

// ---------- story ----------
function hideKeep(k) { k.got = true; k.mesh.visible = k.beam.visible = false; }
function killBramble(b) { b.gone = true; b.mesh.visible = false; b.solid.on = false; }
function raiseStones(now) { world.risers.forEach((s, i) => { s.on = true; s.mesh.visible = true; s.delay = now ? 0 : i * .35; if (now) { s.y1 = s.rise; s.mesh.position.y = s.rise; } }); world.altar.on = world.altar.mesh.visible = true; }
function showStairs(n) { world.stair.forEach((s, i) => { const v = i < n || n >= 12; if (v && !s.on) { s.on = true; s.mesh.visible = true; if (n < 12 || cine) sparks.burst(s.x, s.y1, s.z, 14, '#ffe9b5', 4, .5, 1); } }); olo.root.visible = n >= 12 || state.done; }
function moonOn(k) {
  LOOK.moonlit.value = k; for (const n of ['fog', 'zenith', 'glow']) LOOK[n].copy(DUSK[n]).lerp(MOONLOOK[n], k); LOOK.stars.value = lerp(.45, 1, k);
  world.moon.halo.material.opacity = k * .3; world.moon.wick.material.opacity = .25 + k * .7; world.moon.wick.scale.setScalar(3.5 + k * 5); sun.color.set('#ffbe92').lerp(new THREE.Color('#fff2d2'), k); sun.intensity = lerp(2.5, 2.7, k); hemi.intensity = lerp(2.1, 2.2, k);
}
function goldPim() { if (state.gold) return; state.gold = true; pim.mats.wingM.color.set('#ffe27a'); pim.mats.wingM.emissive.set('#7a5310'); }
function startCine(dur, fn, caps = [], done) { cine = { t: 0, dur, fn, caps: caps.slice(), done, skip: false }; document.body.classList.add('cine'); P.vx = P.vz = 0; }
function endCine() { const c = cine; cine = null; document.body.classList.remove('cine'); cam.manual = 0; c.done?.(); }
function takeKeep(k) {
  state.keeps[k.i] = 1; hideKeep(k); Sound.keep(); sparks.burst(k.x, k.y, k.z, 46, '#ffe2a8', 6, .5, 1.3); if (k.i === 1) { world.bell.swing = .5; setTimeout(() => Sound.bell(), 500); } P.flaps = maxFlaps(); save(); hud();
  $('findName').textContent = KEEPS[k.i].name; $('findLine').textContent = KEEPS[k.i].line; $('find').classList.add('on'); const a0 = k.i === 1 ? Math.round(Math.atan2(P.x - k.x, P.z - k.z) / (Math.PI / 2)) * Math.PI / 2 - .2 : cam.yaw, n = state.keeps.reduce((a, b) => a + b, 0), prop = keepMesh(k.i); prop.scale.setScalar(.8); scene.add(prop);
  startCine(5.2, t => { const a = a0 + t * (k.i === 1 ? .08 : .35); prop.position.set(P.x, P.y + 2.3 + Math.sin(t * 3) * .06, P.z); prop.rotation.y = t * 1.6; P.yaw = a + .2; cam.pos.set(P.x + Math.sin(a) * 5, P.y + 2.1, P.z + Math.cos(a) * 5); cam.look.set(P.x, P.y + (camera.aspect > 1 ? .25 : 1.35), P.z); }, [], () => {
    scene.remove(prop); $('find').classList.remove('on'); say(n < 4 ? `Your wings feel stronger. You can flap ${n + 1} times now.` : 'Four things. Something woke on the Quiet Peak. Your wings can take you straight up its side now.', 5);
  });
}
function openStairs() {
  state.stair = true; save(); let shown = 0; const c = PLACE.peak, props = [0, 1, 2, 3].map(i => { const m = keepMesh(i); scene.add(m); return m; });
  startCine(8.5, t => {
    props.forEach((m, i) => { const k = smooth(i * .3, 1.2 + i * .3, t), s = world.sockets[i]; m.position.set(lerp(P.x, s.x, k), lerp(P.y + 1, s.y, k) + Math.sin(k * Math.PI) * 2.5, lerp(P.z, s.z, k)); m.rotation.y = t * 2; });
    const n = Math.floor(clamp((t - 2.4) / .4, 0, 12)); if (n > shown) { shown = n; Sound.hum(TUNE[n % 4], { t: 0 }); showStairs(n >= 12 ? 11 : n); } if (t > 7.4 && shown < 13) { shown = 13; showStairs(12); Sound.keep(); }
    const a = .4 + t * .13, h = smooth(2.4, 7.5, t); cam.pos.set(c.x + Math.sin(a) * (17 + h * 17), PEAK_Y + 6 + h * 8, c.z + Math.cos(a) * (17 + h * 17)); cam.look.set(c.x, PEAK_Y + 2 + h * 26, c.z);
  }, [[.2, 'Scarf. Boat. Whistle. Kite.'], [3.4, 'Four notes, and the dark answers with a staircase.']], () => { showStairs(12); say('He is up there. Climb.', 4); });
}
function lightMoon() {
  const c = PLACE.peak, mx = c.x, mz = c.z; let bang = 0, wake = 0; P.x = mx + .1; P.z = mz + 1.1; P.y = CRADLE_Y; P.vy = 0; $('fire').classList.remove('down');
  startCine(27, t => {
    if (t > 1.4 && !bang) { bang = 1; Sound.bell(); Sound.keep(); sparks.burst(mx, CRADLE_Y + 5.4, mz, 90, '#ffe9b5', 9, .8, 2); hushes.forEach(h => { if (!h.gone) freeHush(h); }); }
    moonOn(smooth(1.4, 5.5, t)); olo.asleep = 1 - smooth(9, 10, t); if (t > 9.4 && !wake) { wake = 1; olo.scarf.visible = true; Sound.chirp(); Sound.tune({ t: .8 }); sparks.burst(olo.root.position.x, CRADLE_Y + 1, olo.root.position.z, 24, '#ffd0b0', 3, .4, 1.2); }
    const ox = olo.root.position.x, oz = olo.root.position.z; P.yaw = t < 8 ? Math.PI * .9 : Math.atan2(ox - P.x, oz - P.z) - smooth(11.6, 12.6, t) * .95; if (t > 11 && t < 12) { P.x = damp(P.x, ox - .85, 5, .016); P.z = damp(P.z, oz + .1, 5, .016); } olo.root.rotation.y = lerp(.7, Math.atan2(P.x - ox, P.z - oz) + .95, smooth(9.6, 10.6, t)); if (t > 17) { P.yaw = 0; olo.root.rotation.y = 0; }
    if (t < 7.8) { const a = .3 + t * .05; cam.pos.set(mx + Math.sin(a) * 34, CRADLE_Y - 3 + t * .5, mz + Math.cos(a) * 34); cam.look.set(mx, CRADLE_Y + 12, mz); }
    else if (t < 17) { const a = .2 + (t - 8) * .04, x = (P.x + ox) / 2, z = (P.z + oz) / 2, tall = camera.aspect < 1, q = tall ? 4.4 : 4.8; cam.pos.set(x + Math.sin(a) * q, CRADLE_Y + 1, z + Math.cos(a) * q); cam.look.set(x, CRADLE_Y + (tall ? 1.5 : .8), z); }
    else { const k = smooth(17, 27, t); cam.pos.set(mx + 6 - k * 12, CRADLE_Y + 5 + k * 9, mz + 11 + k * 46); cam.look.set(mx, CRADLE_Y + 3 + k * 5, mz); }
  }, [[2.2, 'A lantern does not need a hero.'], [5, 'It needs a light, and somebody who stays.'], [9.6, 'Pim! You brought the fire.', 'Olo'], [13, 'I got all the way up and I had no way to light it. So I kept it company until you woke up.', 'Olo'], [19, 'The moon had gone out. Someone small had to sit with it in the dark.']], () => {
    state.done = true; save(); const s = Math.round(state.secs), left = world.crumbs.length - crumbCount(); $('endStats').textContent = `${Math.floor(s / 60)} min ${s % 60} s. ${crumbCount()} of ${world.crumbs.length} crumbs, ${world.lanterns.filter(l => l.lit).length} of ${world.lanterns.length} lanterns.`; $('endMore').textContent = left ? 'Olo will come with you now. Call, and he will help you find the crumbs you missed.' : 'You found every last crumb. Olo says you can keep them.'; mode = 'end'; $('end').classList.add('on');
  });
}
function freeHush(h) { h.gone = true; h.m.root.visible = false; for (let i = 0; i < 3; i++) moths.push(makeMoth(h.x, h.y + 1, h.z, i)); sparks.burst(h.x, h.y + 1, h.z, 26, '#e8fff2', 4, .4, 1); }
function makeMoth(x, y, z, i) { const g = glow('#e9fff0', .9, .8); g.position.set(x, y, z); scene.add(g); return { g, x, y, z, k: Math.random() * 9 + i, t: 0 }; }

// Where the next call should point.
function goal() {
  if (!world.lanterns[0].lit) return world.lanterns[0];
  if (state.done) { let best = null, d = 1e9; for (const c of world.crumbs) if (!c.got) { const q = Math.hypot(c.x - P.x, c.z - P.z); if (q < d) { d = q; best = c; } } return best || olo.root.position; }
  if (state.keeps.every(k => k)) return { x: PLACE.peak.x, y: state.stair ? CRADLE_Y : PEAK_Y, z: PLACE.peak.z, peak: 1 };
  let best = null, d = 1e9; for (const k of world.keeps) if (!k.got) { const q = Math.hypot(k.x - P.x, k.z - P.z); if (q < d) { d = q; best = k; } } return best;
}
let wisp = null, calls = 0;
function callOut() {
  if (P.call > 0) return; P.call = 2.2; Sound.chirp(); pim.squash(.12); const g = goal(), dx = g.x - P.x, dz = g.z - P.z, d = Math.hypot(dx, dz), side = Math.sin(Math.atan2(dx, dz) - cam.yaw - Math.PI);
  wisp = { x: P.x, y: P.y + 1.4, z: P.z, t: 0, g, dx: dx / (d || 1), dz: dz / (d || 1), len: Math.min(d, 34) }; Sound.tune({ t: .7, pan: -side * .8, v: clamp(.17 - d * .0007, .05, .16) });
  if (state.done) { if (calls++ < 2) say(world.crumbs.some(c => !c.got) ? 'There! I dropped one over there.' : 'I am right here, silly.', 3, 'Olo'); } else if (calls++ < 2) say(d > 90 ? 'Far away, someone hums four notes. The light goes that way.' : d > 25 ? 'Closer now. Four notes, over there.' : g.y > P.y + 6 ? 'It is right here. Above you.' : 'It is right here somewhere.', 4);
  world.singers.forEach(s => { if (d < 40) s.lit = .5; });
}

// ---------- fire ----------
let singAt = 0, singI = 9, tuneI = 0, singCool = 0, stoneHold = 0, lastStone = -1, ringShow = 0;
function sing() { if (state.solved || singCool > 0) return; singI = 0; singAt = 1; singCool = 5; tuneI = 0; lastStone = -1; ringShow = 5.4; say('Watch the stones. Remember the order.', 4); }
function breathe(dt) {
  const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), m = pim.mouth, big = crumbCount() >= 20 ? 1.35 : 1;
  for (let i = 0; i < 3; i++) { const s = (9 + Math.random() * 4) * big, w = () => (Math.random() - .5) * 2.4; sparks.add(m.x, m.y, m.z, fx * s + w() + P.vx * .7, w() * .8 + .6, fz * s + w() + P.vz * .7, ['#ff7a2e', '#ffb13d', '#ffe08a'][i], .22 * big, .42 + Math.random() * .2, { drag: 2.6, grow: 3.4, grav: -3 }); }
  const reach = 5.4 * big, hit = (x, y, z, r = reach, cone = .45) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz); return d < r && Math.abs(y - P.y - .8) < 4 && (d < 1.4 || (dx * fx + dz * fz) / d > cone); };
  for (const l of world.lanterns) if (hit(l.x, l.y + 1, l.z, 4.6, .3)) { if (!l.lit) { l.lit = true; state.last = l.i; Sound.lantern(); sparks.burst(l.x, l.y + 2, l.z, 30, '#ffb866', 4, .4, 1); say(l.line, 0, l.name); save(); } else if (sayT <= 0) { state.last = l.i; say(l.line, 0, l.name); } }
  for (const b of world.brambles) if (!b.gone && hit(b.x, b.y + .8, b.z)) { b.burn += dt; sparks.add(b.x + Math.random() * 2 - 1, b.y + Math.random() * 1.6, b.z + Math.random() * 2 - 1, 0, 2, 0, '#ff8a3d', .5, .6); b.mesh.scale.setScalar(1 - b.burn * .8); if (b.burn > .7) { killBramble(b); sparks.burst(b.x, b.y + 1, b.z, 40, '#ff9d4d', 5, .5, 1); Sound.puffHush(); save(); } }
  for (const h of hushes) if (!h.gone && hit(h.x, h.y + .6, h.z)) { h.heat += dt; if (h.heat > .22) { freeHush(h); Sound.puffHush(); if (!breathe.told) { breathe.told = 1; say('It was only a night light that had forgotten how.', 4); } } }
  if (!state.solved && stoneHold <= 0 && singI > 3) for (const s of world.singers) if (s.i !== lastStone && hit(s.x, s.y + 1.5, s.z, 6, .72)) {
    lastStone = s.i; stoneHold = .75; s.lit = 1; Sound.hum(s.i); sparks.burst(s.ring.position.x, s.ring.position.y, s.ring.position.z, 16, '#ffe9c0', 3, .3, .8);
    if (s.i === TUNE[tuneI]) { tuneI++; if (tuneI === 4) { state.solved = true; save(); raiseStones(); Sound.keep(); say('The stones remember him. Something is rising.', 4); } } else { const first = s.i === TUNE[0]; tuneI = first ? 1 : 0; if (!first) { setTimeout(() => Sound.wrong(), 250); singCool = 0; say('Not that one. Stand in the middle and listen again.', 3.5); } } break;
  }
  if (state.stair && !state.done && P.y > CRADLE_Y - 1 && Math.hypot(P.x - PLACE.peak.x, P.z - PLACE.peak.z) < 7) lightMoon();
}

// ---------- movement ----------
const RAD = .42, TALL = 1.15, nrm = new V3();
function over(s, x, z, pad) { if (s.r !== undefined) { const dx = x - s.x, dz = z - s.z, q = s.r + pad; return dx * dx + dz * dz < q * q; } return Math.abs(x - s.x) < s.hx + pad && Math.abs(z - s.z) < s.hz + pad; }
function pushOut(s) {
  if (s.r !== undefined) { let dx = P.x - s.x, dz = P.z - s.z, d = Math.hypot(dx, dz) || .001; const q = s.r + RAD; if (d >= q) return; dx /= d; dz /= d; P.x = s.x + dx * q; P.z = s.z + dz * q; const v = P.vx * dx + P.vz * dz; if (v < 0) { P.vx -= dx * v; P.vz -= dz * v; } return; }
  const dx = P.x - s.x, dz = P.z - s.z, ox = s.hx + RAD - Math.abs(dx), oz = s.hz + RAD - Math.abs(dz); if (ox <= 0 || oz <= 0) return;
  if (ox < oz) { P.x += Math.sign(dx) * ox; if (P.vx * dx < 0) P.vx = 0; } else { P.z += Math.sign(dz) * oz; if (P.vz * dz < 0) P.vz = 0; }
}
function rescue(x, y, z, msg) { P.inv = 2; P.vx = P.vz = P.vy = 0; P.lost = 1; fade(() => { P.x = x; P.y = y + .1; P.z = z; P.vx = P.vy = P.vz = 0; P.lost = 0; P.ground = false; cam.tx = x; cam.ty = y + 1.2; cam.tz = z; if (msg) say(msg, 3); }); }
function movePlayer(dt) {
  if (P.lost) return;
  const live = mode === 'play' && !cine; let mx = live ? input.mx : 0, my = live ? input.my : 0; const len = Math.hypot(mx, my); if (len > 1) { mx /= len; my /= len; }
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), wx = mx * c + my * s, wz = -mx * s + my * c, mag = Math.min(1, len), top = P.glide ? 9.2 : 8.6, acc = P.ground ? (mag > .08 ? 52 : 44) : 26;
  const tx = wx * top, tz = wz * top, ddx = tx - P.vx, ddz = tz - P.vz, dd = Math.hypot(ddx, ddz), a = Math.min(dd, acc * dt * (P.ground || mag > .08 ? 1 : .35)); if (dd > .001) { P.vx += ddx / dd * a; P.vz += ddz / dd * a; }
  if (mag > .08) { const want = Math.atan2(wx, wz), d = angDiff(P.yaw, want); P.turn = damp(P.turn, clamp(d * 1.4, -1, 1), 10, dt); P.yaw += d * (1 - Math.exp(-13 * dt)); } else P.turn = damp(P.turn, 0, 10, dt);
  // jump, flap, glide
  P.buffer -= dt; P.coyote -= dt; if (live && input.jumpHit) P.buffer = .14; input.jumpHit = false;
  if (P.buffer > 0) {
    if (P.coyote > 0) { P.vy = 11.4; P.ground = false; P.coyote = P.buffer = 0; P.on = null; P.cut = true; Sound.jump(); pim.squash(.25); sparks.burst(P.x, P.y + .1, P.z, 5, '#cfe8dc', 1.6, .16, .4); }
    else if (P.flaps > 0 && P.air > .06) { P.flaps--; P.vy = Math.max(P.vy, Math.max(P.vy, 0) * .25 + 9.4); P.buffer = 0; P.cut = false; Sound.flap(maxFlaps() - P.flaps); pim.flapT = 1; pim.squash(.18); sparks.burst(P.x, P.y + .3, P.z, 9, '#ffd9a8', 2.4, .22, .5); hud(); }
  }
  const held = live && input.jump; if (P.cut && !held && P.vy > 6.5) { P.vy = 6.5; P.cut = false; } if (P.vy < 0) P.cut = false;
  P.draft = false; for (const d of world.drafts) if (Math.hypot(P.x - d.x, P.z - d.z) < d.r + .3 && P.y > d.y0 - 1 && P.y < d.y1) { P.draft = true; const lift = lerp(1.5, 13, smooth(d.y1, d.y1 - 4, P.y)); P.vy = damp(P.vy, lift, 4.5, dt); P.flaps = maxFlaps(); P.ground = false; P.coyote = 0; if (P.y < d.y1 - 1.5 && P.on === null) P.air = .3; }
  const was = P.glide; P.glide = !P.ground && held && P.vy < -.5 && P.air > .2 && !P.draft; if (P.glide && !was) Sound.puff(600, .25, .1, 900);
  if (!P.draft) P.vy -= (P.vy > 0 ? 27 : 33) * dt; if (P.glide) P.vy = Math.max(P.vy, damp(P.vy, -2.5, 14, dt)); P.vy = Math.max(P.vy, -24);
  // ride whatever is underfoot
  if (P.ground && P.on?.move) { P.x += P.on.dx; P.z += P.on.dz; P.y += P.on.dy; }
  const oy = P.y, ox = P.x, oz = P.z, wasGround = P.ground; P.x += P.vx * dt; P.z += P.vz * dt;
  // steep ground is a wall
  let g = groundY(P.x, P.z); groundNormal(P.x, P.z, nrm); const steep = nrm.y < .6;
  if (g > P.y + (wasGround ? .02 : .25) && steep) { const l = Math.hypot(nrm.x, nrm.z) || 1, nx = nrm.x / l, nz = nrm.z / l, v = (P.x - ox) * nx + (P.z - oz) * nz; if (v < 0) { P.x -= nx * v; P.z -= nz * v; const q = P.vx * nx + P.vz * nz; if (q < 0) { P.vx -= nx * q; P.vz -= nz * q; } } g = groundY(P.x, P.z); if (g > P.y + .3) { P.x = ox; P.z = oz; g = groundY(ox, oz); } }
  P.y += P.vy * dt;
  let floor = g, on = null; const STEP = .5, near = [];
  for (const q of world.solids) { if (!q.on || Math.abs(q.x - P.x) > 14 || Math.abs(q.z - P.z) > 14) continue; if (!over(q, P.x, P.z, RAD)) continue; near.push(q); if (q.y1 <= Math.max(oy, P.y) + STEP && q.y1 >= floor && over(q, P.x, P.z, RAD * .55)) { floor = q.y1; on = q; } }
  for (const q of near) if (q !== on && q.y1 > P.y + STEP && q.y0 < P.y + TALL) { if (P.vy > 0 && q.y0 > oy + TALL - .35) { P.vy = 0; P.y = Math.min(P.y, q.y0 - TALL); } else pushOut(q); }
  const snap = wasGround && P.vy <= 0 ? .55 : 0;
  if (P.vy <= 0.01 && P.y <= floor + snap && !(on === null && steep && g < oy - .02 && !wasGround && false)) {
    const hard = P.vy; P.y = floor;
    if (on?.bounce) { P.vy = held || P.buffer > 0 ? on.bounce * 1.12 : on.bounce; P.buffer = 0; P.ground = false; P.on = null; P.flaps = maxFlaps(); P.coyote = 0; P.cut = false; P.air = .1; on.squash = 1; Sound.bounce(); pim.squash(.35); sparks.burst(P.x, P.y, P.z, 16, '#ffd0b8', 3.5, .3, .7); hud(); }
    else if (on === null && steep) { P.vy = -4; P.vx += nrm.x * 40 * dt; P.vz += nrm.z * 40 * dt; P.ground = false; P.on = null; P.air += dt; }
    else {
      if (!wasGround) { if (hard < -7) { Sound.land(); pim.squash(clamp(hard * .022, -.4, 0)); sparks.burst(P.x, P.y + .1, P.z, 7, '#cfe0cf', 2.2, .18, .45); } if (P.flaps !== maxFlaps()) { P.flaps = maxFlaps(); hud(); } }
      P.vy = 0; P.ground = true; P.on = on; P.coyote = .13; P.air = 0; P.flaps = maxFlaps(); if (world.stair.includes(on)) P.stairs = true; else if (P.y > PEAK_Y - 1) P.stairs = false;
      P.safeT -= dt; if (P.safeT <= 0 && !on?.move && P.y > .7 && (on || !steep)) { P.safeT = .25; P.safe = { x: P.x, y: P.y, z: P.z }; }
    }
  } else { P.ground = false; P.on = null; P.air += dt; }
  const sp = Math.hypot(P.vx, P.vz); if (P.ground && sp > 2) { P.stepT -= dt * sp; if (P.stepT < 0) { P.stepT = 2.4; Sound.step(); } }
  if (P.y < -.95) { Sound.splash(); for (let i = 0; i < 26; i++) sparks.add(P.x, .1, P.z, Math.random() * 6 - 3, 3 + Math.random() * 5, Math.random() * 6 - 3, '#a8e6e0', .28, .8, { grav: 12 }); const q = P.safe; rescue(q.x, q.y, q.z, movePlayer.wet ? '' : 'Dragon babies and deep water do not mix.'); movePlayer.wet = 1; }
  if (P.stairs && !state.done && P.y < PEAK_Y - 4) { P.stairs = false; const l = world.lanterns[8]; if (Math.hypot(P.x, P.z + 8) < 48) rescue(l.x + 1.5, l.y, l.z + .5, 'Again. He is still up there.'); }
}

function moveHushes(t, dt) {
  for (const h of hushes) {
    if (h.gone) continue; const dx = P.x - h.x, dz = P.z - h.z, d = Math.hypot(dx, dz), far = d > 75; h.m.root.visible = !far; if (far) continue;
    h.heat = Math.max(0, h.heat - dt * .3); const home = Math.hypot(h.x - h.hx, h.z - h.hz), chase = mode === 'play' && !cine && d < 12 && home < 26 && P.inv <= 0 && Math.abs(P.y - h.y) < 5; let tx, tz, sp;
    if (chase) { tx = dx / d; tz = dz / d; sp = 4.7; } else { const a = t * .3 + h.k * 5, gx = h.hx + Math.cos(a) * 5 - h.x, gz = h.hz + Math.sin(a) * 5 - h.z, l = Math.hypot(gx, gz) || 1; tx = gx / l; tz = gz / l; sp = Math.min(2.2, l); }
    h.vx = damp(h.vx, tx * sp, 2.5, dt); h.vz = damp(h.vz, tz * sp, 2.5, dt); h.x += h.vx * dt; h.z += h.vz * dt; h.y = damp(h.y, Math.max(groundY(h.x, h.z), 0) + .15, 6, dt);
    h.m.root.position.set(h.x, h.y, h.z); h.m.root.rotation.y += angDiff(h.m.root.rotation.y, Math.atan2(h.vx, h.vz)) * (1 - Math.exp(-5 * dt)); h.m.update(t, h.k);
    if (chase && d < 1.05 && P.y < h.y + 1.7 && P.y > h.y - 1) { P.inv = 2.5; P.out = 3; P.vx = dx / d * 13; P.vz = dz / d * 13; P.vy = 7; P.ground = false; P.coyote = 0; Sound.hush(); pim.squash(-.3); $('dim').classList.add('on'); setTimeout(() => $('dim').classList.remove('on'), 1600); if (!moveHushes.told) { moveHushes.told = 1; say('It blew your spark out. Give it a moment, then breathe on it.', 4); } }
  }
  for (const m of moths) { m.t += dt; const a = m.t * .8 + m.k; m.g.position.set(m.x + Math.cos(a) * (1.5 + m.k * .2), m.y + Math.min(m.t * .6, 4) + Math.sin(a * 2.3) * .6, m.z + Math.sin(a) * (1.5 + m.k * .2)); m.g.material.opacity = .5 + .3 * Math.sin(m.t * 9 + m.k); }
}

const O = { x: 0, y: 0, z: 0, vy: 0, yaw: .7 };
function moveOlo(t, dt) {
  if (!state.done || cine || mode === 'title') { olo.update(t, dt, 0); return; }
  olo.asleep = 0; olo.scarf.visible = true; const sx = Math.cos(cam.yaw) * 1.5 + P.vx * .42, sz = -Math.sin(cam.yaw) * 1.5 + P.vz * .42, dx = P.x + sx - O.x, dz = P.z + sz - O.z, d = Math.hypot(dx, dz); let sp = d > 1 ? clamp((d - .6) * 2.6, 1.5, 11) : 0;
  if (d > 28 || Math.abs(P.y - O.y) > 14 || (P.ground && Math.abs(P.y - O.y) > 3 && d < 6)) { O.x = P.x - Math.sin(P.yaw) * .9; O.z = P.z - Math.cos(P.yaw) * .9; O.y = P.y + 1.5; O.vy = 0; sparks.burst(O.x, O.y, O.z, 14, '#fff0cc', 3, .35, .8); sp = 0; }
  if (sp) { O.x += dx / d * sp * dt; O.z += dz / d * sp * dt; } if (sp || d > .4) O.yaw += angDiff(O.yaw, Math.atan2(dx, dz)) * (1 - Math.exp(-8 * dt));
  let f = groundY(O.x, O.z); for (const s of world.solids) if (s.on && s.y1 <= O.y + .9 && s.y1 > f && over(s, O.x, O.z, .3)) f = s.y1; if (f < .1) f = Math.max(f, .1); const air = O.y > f + .1;
  O.vy -= 26 * dt; O.y += O.vy * dt; if (O.y <= f) { O.y = f; O.vy = 0; if (P.y > O.y + 1 && d < 7) O.vy = 10; } else if (P.y > O.y - .5 && O.vy < -3) O.vy = -3;
  olo.root.position.set(O.x, O.y, O.z); olo.root.rotation.y = O.yaw; olo.update(t, dt, clamp(sp / 8, 0, 1), air);
}

// ---------- everything that happens each step ----------
let tip = 0, tipT = 0; const touchy = matchMedia('(pointer: coarse)').matches;
const TIPS = [
  [touchy ? 'Slide your left thumb to walk.' : 'Walk with W A S D or the arrow keys.', () => tipT > 1.2],
  [touchy ? 'Slide anywhere on the right to look around.' : 'Drag the mouse to look around.', () => cam.looked > .5 || tipT > 7],
  [touchy ? 'Tap jump. Tap again in the air to flap. Hold it to glide.' : 'Space jumps. Press it again in the air to flap. Hold it to glide.', () => P.glide],
  [touchy ? 'Lost? Call for him. He always hums back.' : 'Lost? Press E to call for him. He always hums back.', () => calls > 0],
  [touchy ? 'Stand close to a dark lantern and hold fire.' : 'Stand close to a dark lantern and hold F.', () => world.lanterns.some(l => l.lit), () => world.lanterns.some(l => !l.lit && Math.hypot(l.x - P.x, l.z - P.z) < 9)],
];
const Z1 = new V3(0, 0, 1), blobN = new V3();
function step(dt) {
  time += dt; LOOK.time.value = time; const t = time; moveWorld(t, dt);
  for (const s of world.risers) if (s.on && s.y1 < s.rise) { s.delay -= dt; if (s.delay <= 0) { s.y1 = Math.min(s.rise, s.y1 + dt * 5); s.mesh.position.y = s.y1; if (Math.random() < .4) sparks.add(s.x + Math.random() * 3 - 1.5, groundY(s.x, s.z) + .2, s.z + Math.random() * 3 - 1.5, 0, 1.5, 0, '#e8d5c0', .4, .8); } }
  if (mode === 'play' && !cine) state.secs += dt;
  if (cine) { cine.t += dt; cine.fn(cine.t); while (cine.caps.length && cine.t >= cine.caps[0][0]) { const c = cine.caps.shift(); say(c[1], 0, c[2] || ''); } if (cine.t >= cine.dur || cine.skip) { if (cine.skip) cine.fn(cine.dur); endCine(); } }
  P.fire = Math.max(0, P.fire - dt); P.out = Math.max(0, P.out - dt); P.inv = Math.max(0, P.inv - dt); P.call = Math.max(0, P.call - dt); singCool -= dt; stoneHold -= dt; if (!input.fire) lastStone = -1;
  if (mode !== 'title') movePlayer(dt);
  const live = mode === 'play' && !cine && !P.lost; if (live && input.fire && P.out <= 0) { P.fire = .12; breathe(dt); } else if (live && input.fire && Math.random() < .2) sparks.add(pim.mouth.x, pim.mouth.y, pim.mouth.z, 0, .8, 0, '#8aa0a8', .2, .6, { grow: 2 });
  if (live && input.callHit) callOut(); input.callHit = false;
  if (live) {
    for (const c of world.crumbs) if (!c.got) { const y = P.y + .6; if (Math.abs(c.x - P.x) < 1.5 && Math.abs(c.z - P.z) < 1.5 && Math.abs(c.y - y) < 1.7) { c.got = true; c.mesh.visible = false; const n = crumbCount(); Sound.crumb(n); sparks.burst(c.x, c.y, c.z, 12, '#ffdf95', 3, .3, .6); hud(); save(); if (n === 1) sayNext('A moon crumb. He leaves these when he wants to be followed.', 4); if (n === 20) say('Twenty crumbs. Your belly is warm. Your fire reaches further.', 4); if (n === 40) { goldPim(); say('Forty crumbs. Your wings have started to shine.', 4); } if (n === world.crumbs.length) say('That is every crumb there is.', 4); } }
    for (const k of world.keeps) if (!k.got && Math.hypot(k.x - P.x, k.z - P.z) < 1.7 && Math.abs(k.y - P.y - .7) < 1.7) { takeKeep(k); break; }
    const D = world.dais; if (P.ground && !state.solved) { // sings once per visit; mid-tune it waits until you stand still
      const mid = Math.hypot(P.x - D.x, P.z - D.z) < D.r && Math.abs(P.y - D.y) < .3; step.still = mid && Math.hypot(P.vx, P.vz) < 1 ? (step.still || 0) + dt : 0;
      if (!mid || singCool < -6) step.heard = false; if (mid && !step.heard && singCool <= 0 && (tuneI === 0 || step.still > .7)) { step.heard = true; sing(); }
    }
    if (state.stair && !state.done && P.y > CRADLE_Y - 1) { step.top = (step.top || 0) + dt; if (step.top > .6) { step.top = -11; say(`Olo is fast asleep under the dark moon. The wick is cold. ${touchy ? 'Hold fire.' : 'Hold F.'}`, 5); } } else step.top = 0;
    if (!state.stair && state.keeps.every(k => k) && P.ground && P.y > PEAK_Y - .5 && Math.hypot(P.x - PLACE.peak.x, P.z - PLACE.peak.z) < 5.5) openStairs();
    if (tip < TIPS.length) { if (sayT <= 0 && !tipT && (!TIPS[tip][2] || TIPS[tip][2]())) { $('tip').textContent = TIPS[tip][0]; $('tip').classList.add('on'); tipT = .001; } if (tipT) { const go = tip === 0 ? Math.hypot(P.vx, P.vz) > 2 : true; if (go) tipT += dt; if (TIPS[tip][1]() || (tip > 0 && tipT > 9)) { tip++; tipT = 0; $('tip').classList.remove('on'); } } }
  }
  if (!state.solved) for (let i = 0; i < tuneI; i++) { const s = world.singers[TUNE[i]]; s.lit = Math.max(s.lit, .45); }
  for (const s of world.singers) s.gl.material.depthTest = s.lit < .1;
  if (singI < 4) { singAt -= dt; if (singAt <= 0) { const s = world.singers[TUNE[singI]]; s.lit = 1.3; Sound.hum(s.i); singI++; singAt = .95; } }
  moveHushes(t, dt); moveOlo(t, dt); whale.update(t);
  for (const c of world.crumbs) if (!c.got) { if (c.ride) { c.x = c.ride.x; c.z = c.ride.z; } if (Math.abs(c.x - P.x) + Math.abs(c.z - P.z) < 110) { c.mesh.visible = true; c.mesh.position.set(c.x, c.y + Math.sin(t * 2 + c.i) * .12, c.z); c.mesh.rotation.y = t * 1.5 + c.i; } else c.mesh.visible = false; }
  for (const k of world.keeps) if (!k.got) { k.mesh.position.y = k.y + Math.sin(t * 1.6 + k.i) * .16; k.mesh.rotation.y = t * .8; k.beam.material.opacity = .09 + .03 * Math.sin(t * 2); }
  if (wisp) { wisp.t += dt; const k = wisp.t * 13; if (k > wisp.len || wisp.t > 3.4) wisp = null; else { const x = P.x + wisp.dx * k, z = P.z + wisp.dz * k, q = k / wisp.len, y = lerp(P.y + 1.5, Math.max(groundY(x, z) + 1.8, lerp(P.y + 2, Math.min(wisp.g.y ?? P.y, P.y + 14), q)), Math.min(1, q * 3)); for (let i = 0; i < 2; i++) sparks.add(x + Math.sin(wisp.t * 9) * .4, y + Math.cos(wisp.t * 11) * .3, z + Math.cos(wisp.t * 9) * .4, 0, .2, 0, i ? '#fff4cf' : '#ffd98a', .5, 1.6, { drag: 3 }); } }
  if (P.stairs && P.ground === false && Math.random() < .3) sparks.add(P.x, P.y, P.z, 0, 0, 0, '#ffe9b5', .25, .8);
  if (state.gold && Math.hypot(P.vx, P.vz) > 4 && Math.random() < .35) sparks.add(P.x, P.y + .5, P.z, 0, .3, 0, '#ffe27a', .2, .8);
  if (mode === 'title') { const sleepy = Math.floor(t * .7) !== Math.floor((t - dt) * .7); if (sleepy) sparks.add(P.x, P.y + .8, P.z + .4, .1, .8, 0, '#bcd3d6', .3, 2, { grow: 2, drag: .4 }); }
  pim.sleep = mode === 'title' ? 1 : damp(pim.sleep, 0, 6, dt); if (pim.sleep < .02) pim.sleep = 0;
  pim.root.position.set(P.x, P.y, P.z); pim.root.rotation.y = P.yaw; pim.root.visible = !!cine || !(P.inv > 0 && P.inv < 2 && Math.sin(t * 32) > .3); pim.update(t, dt, { speed: clamp(Math.hypot(P.vx, P.vz) / 8.6, 0, 1), ground: P.ground, vy: P.vy, glide: P.glide || P.draft, fire: P.fire > 0, call: P.call > 1.7, turn: P.turn });
  sparks.update(dt); fireLight.position.set(P.x + Math.sin(P.yaw) * 2, P.y + 1.6, P.z + Math.cos(P.yaw) * 2); fireLight.intensity = damp(fireLight.intensity, P.fire > 0 ? 42 + Math.random() * 14 : 0, 14, dt);
  const gy = groundY(P.x, P.z); let fl = gy; for (const s of world.solids) if (s.on && s.y1 <= P.y + .4 && s.y1 > fl && over(s, P.x, P.z, 0)) fl = s.y1; if (fl === gy && gy > 0) groundNormal(P.x, P.z, blobN); else blobN.set(0, 1, 0); shadowBlob.quaternion.setFromUnitVectors(Z1, blobN); fl = Math.max(fl, 0); shadowBlob.position.set(P.x, fl + .06, P.z); const hi = P.y - fl; shadowBlob.scale.setScalar(clamp(1 - hi * .03, .55, 1)); shadowBlob.material.opacity = P.ground ? .28 : .5; shadowBlob.visible = mode !== 'title';
  if (sayT > 0) { sayT -= dt; if (sayT <= 0) { $('say').classList.remove('on'); if (sayQ.length) put(...sayQ.shift()); } }
  Sound.update(t, { speed: P.ground ? 0 : clamp(Math.hypot(P.vx, P.vy, P.vz) / 14, 0, 1), fire: P.fire > 0, moon: LOOK.moonlit.value > .5, height: clamp(P.y / 60, 0, 1) });
  saveT += dt; if (saveT > 10) { saveT = 0; save(); }
  moveCamera(dt);
}

// The sun's shadow map moves in whole texels, so edges do not crawl.
const SD = new V3(-34, 40, 22).normalize(), SX = new V3(0, 1, 0).cross(SD).normalize(), SU = SD.clone().cross(SX), SF = new V3(), TX = 52 / 1024, ringV = new V3();
function moveCamera(dt) {
  if (mode === 'title') { const a = .55 + Math.sin(time * .07) * .2, tall = camera.aspect < 1, q = tall ? 5.4 : 5.2; cam.pos.set(P.x + Math.sin(a) * q, P.y + 1.7, P.z + Math.cos(a) * q); cam.look.set(P.x + (tall ? .1 : -1.6), P.y + (tall ? 2.05 : 1.5), P.z - .5); }
  else if (!cine && mode !== 'end') {
    cam.manual += dt; const sp = Math.hypot(P.vx, P.vz);
    // mid-climb, turn gently towards the next platform
    if (P.ground) { cam.next = null; if (P.on) for (const z in world.routes) { const r = world.routes[z], i = r.indexOf(P.on), k = KEEP_ZONE.indexOf(z); if (i >= 0 && !(k < 0 ? state.done : state.keeps[k])) cam.next = r[i + 1] || null; } }
    const N = cam.next, nd = N ? Math.hypot(N.x - P.x, N.z - P.z) : 0;
    if (N && nd > 1.5 && cam.manual > 1 && mode === 'play') { cam.yaw += angDiff(cam.yaw, Math.atan2(P.x - N.x, P.z - N.z)) * (1 - Math.exp(-2.2 * dt)); cam.pitch = damp(cam.pitch, P.stairs ? .02 : .12, 1.5, dt); }
    else if (cam.manual > 1 && sp > 3 && mode === 'play') { const d = angDiff(cam.yaw, P.yaw + Math.PI), side = Math.sin(d); if (Math.abs(d) < 2.5) cam.yaw += side * dt * 1.15 * clamp(sp / 8, 0, 1); cam.pitch = damp(cam.pitch, P.stairs ? .16 : .3, .6, dt); }
    cam.tx = damp(cam.tx, P.x, 16, dt); cam.tz = damp(cam.tz, P.z, 16, dt); cam.ty = damp(cam.ty, P.y + 1.35, P.ground || P.vy < -9 || P.draft ? 9 : 4.5, dt);
    const want = camera.aspect < 1 ? 9.6 : 8.2, cp = Math.cos(cam.pitch), dx = Math.sin(cam.yaw) * cp, dy = Math.sin(cam.pitch), dz = Math.cos(cam.yaw) * cp; let free = want;
    for (let i = 1; i <= 10; i++) { const d = want * i / 10, x = cam.tx + dx * d, y = cam.ty + dy * d, z = cam.tz + dz * d; let hit = false; for (const s of world.solids) if (s.on && !s.thin && !(s.r < 1.9) && y > s.y0 - .2 && y < s.y1 + .2 && over(s, x, z, .3)) { hit = true; break; } if (hit) { free = Math.max(3.4, d - want / 10); break; } }
    cam.dist = damp(cam.dist, free, free < cam.dist ? 18 : 3, dt); cam.pos.set(cam.tx + dx * cam.dist, cam.ty + dy * cam.dist, cam.tz + dz * cam.dist); cam.look.set(cam.tx, cam.ty, cam.tz);
    let lift = 0; for (let i = 2; i <= 6; i++) { const q = i / 6, x = lerp(cam.tx, cam.pos.x, q), z = lerp(cam.tz, cam.pos.z, q); lift = Math.max(lift, (groundY(x, z) + .5 + q * 1.1 - lerp(cam.ty, cam.pos.y, q)) / q); } // clear the brow of any hill
    cam.lift = damp(cam.lift || 0, Math.min(lift, 9), 9, dt); cam.pos.y = Math.max(cam.pos.y + cam.lift, groundY(cam.pos.x, cam.pos.z) + .8, .7);
    // while the stones sing, look down on the whole ring
    ringShow -= dt; const D = world.dais, up = ringShow > 0 && Math.hypot(P.x - D.x, P.z - D.z) < D.r + 1; cam.ring = damp(cam.ring || 0, up ? 1 : 0, 4, dt);
    if (cam.ring > .01) { cam.pos.lerp(ringV.set(D.x + Math.sin(cam.yaw) * 26, D.y + 34, D.z + Math.cos(cam.yaw) * 26), cam.ring); cam.look.lerp(ringV.set(D.x, D.y + 1, D.z), cam.ring); }
  }
  camera.position.copy(cam.pos); camera.lookAt(cam.look); LOOK.peek.value = mode === 'play' && !cine && !(cam.ring > .05) ? cam.dist : 0; const f = mode === 'title' ? P : cam.look;
  SF.copy(f); const sa = SF.dot(SX), sb = SF.dot(SU); SF.addScaledVector(SX, Math.round(sa / TX) * TX - sa).addScaledVector(SU, Math.round(sb / TX) * TX - sb); sun.position.set(SF.x - 34, SF.y + 40, SF.z + 22); sun.target.position.copy(SF); sun.target.updateMatrixWorld(); world.sea.position.set(f.x, 0, f.z);
  world.grass.material.uniforms.ctr.value.set(P.x, P.y, P.z); world.flies.material.uniforms.ctr.value.set(P.x, P.y, P.z);
}

// ---------- drawing, with a quality governor for warm phones ----------
let ratio = 1, level = 0, win = [], warm = 120, probe = 0, limit = 22;
function resize() { const w = innerWidth, h = innerHeight; if (!w || !h) return; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = w < h ? 66 : 54; camera.updateProjectionMatrix(); world.px.value = h * ratio / 900 / Math.tan(camera.fov * Math.PI / 360) * .6; }
function setLevel(n) { level = n; ratio = Math.min(devicePixelRatio || 1, [2, 1.5, 1.15, 1][n]); world.grass.geometry.instanceCount = n > 1 ? 5000 : 9000; sun.castShadow = n < 3; resize(); }
// Judge the median of 90 frames of real play. If cheaper pixels do not shorten the frame, the display
// itself is capped (Low Power Mode): give the quality back and raise the bar.
function govern(ms) {
  if (mode !== 'play' || cine) { win.length = 0; return; } if (warm-- > 0 || ms > 200 || win.push(ms) < 90) return;
  const med = win.sort((a, b) => a - b)[45]; win.length = 0;
  if (probe) { if (med > probe * .85) { limit = probe * 1.35; setLevel(0); } probe = 0; }
  else if (med > limit && level < 3) { if (!level) { probe = med; setLevel(2); } else setLevel(level + 1); }
}
let prev = 0, dark = false; const quiet = () => Sound.sleep(dark || document.hidden || mode === 'pause');
function frame(now) { requestAnimationFrame(frame); const ms = now - prev; prev = now; if (dark || mode === 'pause' || document.hidden || ms > 1000) return; let dt = Math.min(ms / 1000, .066); const n = dt > .02 ? Math.ceil(dt / .0167) : 1; for (let i = 0; i < n; i++) step(dt / n); govern(ms); renderer.render(scene, camera); }

// ---------- controls ----------
function setupInput() {
  const stick = $('stick'), nub = $('nub'); let move = null, look = null, mxy = [0, 0], lxy = [0, 0]; const R = 52, cv = $('c');
  const rest = () => { move = null; input.mx = input.my = 0; stick.classList.remove('on'); };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); if (mode !== 'play') return; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    if (e.pointerType !== 'mouse' && e.clientX < innerWidth * .5 && move === null) { move = e.pointerId; mxy = [e.clientX, e.clientY]; stick.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; nub.style.transform = ''; stick.classList.add('on'); } else if (look === null) { look = e.pointerId; lxy = [e.clientX, e.clientY]; }
  });
  cv.addEventListener('pointermove', e => {
    if (e.pointerId === move) { let dx = e.clientX - mxy[0], dy = e.clientY - mxy[1], d = Math.hypot(dx, dy); if (d > R * 1.5) { const k = (d - R * 1.5) / d; mxy[0] += dx * k; mxy[1] += dy * k; stick.style.transform = `translate(${mxy[0]}px,${mxy[1]}px)`; dx = e.clientX - mxy[0]; dy = e.clientY - mxy[1]; d = Math.hypot(dx, dy); } const m = Math.min(1, d / R), q = m < .14 ? 0 : (m - .14) / .86; d = d || 1; input.mx = dx / d * q; input.my = dy / d * q; nub.style.transform = `translate(${dx / d * m * R}px,${dy / d * m * R}px)`; }
    else if (e.pointerId === look) { const dx = e.clientX - lxy[0], dy = e.clientY - lxy[1]; lxy = [e.clientX, e.clientY]; cam.yaw -= dx * .0062; cam.pitch = clamp(cam.pitch + dy * .0045, -.35, 1.15); cam.manual = 0; cam.looked = (cam.looked || 0) + Math.abs(dx) * .006; }
  });
  const up = e => { if (e.pointerId === move) rest(); if (e.pointerId === look) look = null; }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(n, up);
  const hold = (id, on, off) => { const b = $(id); b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { b.setPointerCapture(e.pointerId); } catch (_) {} b.classList.add('down'); if (mode === 'play' && !cine) on(); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { b.classList.remove('down'); off(); }); };
  hold('jump', () => { input.jump = input.jumpHit = true; }, () => { input.jump = false; }); hold('fire', () => { input.fire = true; }, () => { input.fire = false; }); hold('call', () => { input.callHit = true; }, () => {});
  const K = input.keys, keys = () => { if (move !== null) return; input.mx = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); input.my = (K.KeyS || K.ArrowDown ? 1 : 0) - (K.KeyW || K.ArrowUp ? 1 : 0); };
  addEventListener('keydown', e => { if (e.code === 'Escape' && (mode === 'play' || mode === 'pause')) return pause(mode === 'play'); if (mode !== 'play') return; if (/Arrow|Space/.test(e.code)) e.preventDefault(); if (cine) return; K[e.code] = 1; keys(); if (e.repeat) return; if (e.code === 'Space') input.jump = input.jumpHit = true; if (e.code === 'KeyF') input.fire = true; if (e.code === 'KeyE') input.callHit = true; });
  addEventListener('keyup', e => { K[e.code] = 0; keys(); if (e.code === 'Space') input.jump = false; if (e.code === 'KeyF') input.fire = false; });
  const drop = () => { rest(); look = null; input.jump = input.fire = false; input.keys = {}; for (const k in K) K[k] = 0; for (const b of ['jump', 'fire', 'call']) $(b).classList.remove('down'); }; addEventListener('blur', drop);
  document.addEventListener('visibilitychange', () => { drop(); quiet(); if (document.hidden) save(); }); addEventListener('pagehide', save);
  // iOS: no pinch, no double-tap zoom, no pull-to-close, no text callout while playing
  document.addEventListener('touchmove', e => { if (!e.target.closest?.('.scroll')) e.preventDefault(); }, { passive: false }); for (const n of ['gesturestart', 'contextmenu', 'dblclick', 'selectstart']) document.addEventListener(n, e => e.preventDefault());
  addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 250)); document.addEventListener('pointerup', () => { if (mode !== 'pause' && !dark && Sound.ctx && Sound.ctx.state !== 'running') Sound.start(); });
  $('c').addEventListener('webglcontextlost', e => { e.preventDefault(); dark = true; save(); quiet(); setTimeout(() => { if (dark) $('lost').classList.add('on'); }, 1500); });
  $('c').addEventListener('webglcontextrestored', () => { dark = false; $('lost').classList.remove('on'); resize(); renderer.render(scene, camera); quiet(); }); $('reload').onclick = () => location.reload();
}

// ---------- menus ----------
function drawMap() {
  const c = $('map'), n = NV, g = c.getContext('2d'); c.width = c.height = n; const im = g.createImageData(n, n);
  for (let o = 0; o < n * n; o++) { const h = HMAP[o], sh = clamp((HMAP[Math.max(0, o - n - 1)] - h) * .22, -.25, .25), k = h < 0 ? [38 + h * 2, 96 + h * 5, 108 + h * 5] : [0, 1, 2].map(q => (Math.sqrt(world.colors[o * 3 + q]) * (.95 - sh)) * 255); im.data.set([k[0], k[1], k[2], 255], o * 4); }
  g.putImageData(im, 0, 0); const at = (x, z) => [(x + HALF) / CELL, (z + HALF) / CELL], dot = (x, z, r, col, ring) => { const [a, b] = at(x, z); g.beginPath(); g.arc(a, b, r, 0, TAU); g.fillStyle = col; g.fill(); if (ring) { g.lineWidth = 1.4; g.strokeStyle = ring; g.stroke(); } };
  for (const l of world.lanterns) if (l.lit) dot(l.x, l.z, 3.2, '#ffb14d', '#3a2418'); for (const k of world.keeps) if (k.got) dot(k.x, k.z, 4, '#fff3dc', '#d8453f');
  const [a, b] = at(P.x, P.z); g.save(); g.translate(a, b); g.rotate(-P.yaw + Math.PI); g.beginPath(); g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(0, 3); g.lineTo(-5.5, 6); g.closePath(); g.fillStyle = '#ff6a4a'; g.strokeStyle = '#fff6e6'; g.lineWidth = 1.6; g.fill(); g.stroke(); g.restore();
}
function pause(v) {
  if (v) { if (cine || P.lost) return; mode = 'pause'; save(); Sound.sleep(true); drawMap(); const lit = world.lanterns.filter(l => l.lit); $('travel').innerHTML = lit.map(l => `<button data-l="${l.i}">${l.name}</button>`).join(''); $('travelHint').textContent = lit.length ? 'Fly back to a lantern you have lit' : 'Light a lantern and you can fly back to it from here.'; $('menu').classList.add('on'); $('sure').classList.remove('on'); }
  else { mode = 'play'; Sound.start(); $('menu').classList.remove('on'); input.mx = input.my = 0; input.jump = input.fire = false; }
}
function goTo(l) { P.stairs = false; state.last = l.i; rescue(l.x + 1.4, groundY(l.x + 1.4, l.z + 1.2), l.z + 1.2); }
function begin(fresh) {
  Sound.start(); if (fresh) { try { localStorage.removeItem(SAVE_KEY); } catch (e) {} } else { const d = loadSave(); if (d) { applySave(d); tip = 99; const l = world.lanterns[state.last]; if (l.lit) { P.x = l.x + 1.4; P.z = l.z + 1.2; P.y = groundY(P.x, P.z); P.safe = { x: P.x, y: P.y, z: P.z }; } if (state.done) { O.x = P.x + 1; O.z = P.z; O.y = P.y; } } }
  $('title').classList.remove('on'); document.body.classList.add('playing'); mode = 'play'; hud(); cam.yaw = 0; cam.tx = P.x; cam.ty = P.y + 1.35; cam.tz = P.z;
  if (fresh) { const m = world.moon.group.position; startCine(calm ? 3 : 9.5, t => { const k = calm ? 1 : smooth(2.6, 9, t); cam.pos.set(lerp(14, 0, k), lerp(26, P.y + 3.9, k), lerp(64, P.z + 9, k)); cam.look.set(lerp(m.x, P.x, k), lerp(m.y - 6, P.y + 1.35, k), lerp(m.z, P.z, k)); }, [[.3, 'Last night the moon went out.'], [4, 'This morning there was no morning. And Olo\'s side of the nest was cold.']], () => { sayT = Math.min(sayT, 2.5); }); }
}
function setupMenus() {
  const s = loadSave(); $('go').textContent = s ? 'Keep looking' : 'Wake up'; if (s) $('fresh').hidden = false; $('go').onclick = () => begin(!s); let armed = 0; $('fresh').onclick = () => { const n = performance.now(); if (armed && n - armed < 4000) { if (n - armed > 400) begin(true); return; } armed = n; $('fresh').textContent = 'Forget everything? Tap again'; setTimeout(() => { armed = 0; $('fresh').textContent = 'Start over'; }, 4000); };
  $('skip').onclick = () => { if (cine && cine.t > 1.2) cine.skip = true; };
  const pz = () => { if (mode === 'play') pause(true); }; $('pause').onclick = pz; $('pause').addEventListener('pointerdown', e => { e.preventDefault(); pz(); }); // a second finger never makes a click
  $('resume').onclick = () => pause(false); $('travel').onclick = e => { const b = e.target.closest('button'); if (b) { pause(false); goTo(world.lanterns[+b.dataset.l]); } };
  const snd = $('snd'), show = () => { snd.textContent = Sound.on ? 'Sound is on' : 'Sound is off'; snd.setAttribute('aria-pressed', Sound.on); }; try { Sound.on = localStorage.getItem(SAVE_KEY + '-snd') !== '0'; } catch (e) {} show(); snd.onclick = () => { Sound.toggle(!Sound.on); try { localStorage.setItem(SAVE_KEY + '-snd', Sound.on ? '1' : '0'); } catch (e) {} show(); };
  $('restart').onclick = () => $('sure').classList.add('on'); $('no').onclick = () => $('sure').classList.remove('on'); $('yes').onclick = () => { mode = 'title'; try { localStorage.removeItem(SAVE_KEY); } catch (e) {} location.reload(); };
  $('stay').onclick = () => { $('end').classList.remove('on'); mode = 'play'; O.x = olo.root.position.x; O.y = olo.root.position.y; O.z = olo.root.position.z; cam.yaw = 0; cam.tx = P.x; cam.ty = P.y + 1.3; cam.tz = P.z; hud(); };
}

function boot() {
  const cv = $('c'); renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; ratio = Math.min(devicePixelRatio || 1, 2);
  scene = new THREE.Scene(); scene.fog = new THREE.Fog(0, 45, 340); scene.fog.color = LOOK.fog; camera = new THREE.PerspectiveCamera(60, 1, .2, 700);
  hemi = new THREE.HemisphereLight('#bfe6ea', '#7a6a62', 2.1); sun = new THREE.DirectionalLight('#ffbe92', 2.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 120 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06; fireLight = new THREE.PointLight('#ff9a4a', 0, 16, 1.6); scene.add(hemi, sun, sun.target, fireLight);
  buildWorld(scene); sparks = new Sparks(scene); pim = makePim(); scene.add(pim.root); olo = makeOlo(); scene.add(olo.root); for (const m of [pim, olo]) m.root.traverse(o => { if (o.material) o.material.userData.whole = true; }); whale = makeWhale(scene); O.x = PLACE.peak.x + 1.6; O.y = CRADLE_Y; O.z = PLACE.peak.z + .6; olo.root.position.set(O.x, O.y, O.z); olo.root.rotation.y = .7; olo.root.visible = false;
  shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(.62, 20), new THREE.MeshBasicMaterial({ map: glowTex, color: '#04141c', transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); shadowBlob.rotation.x = -Math.PI / 2; shadowBlob.renderOrder = 2; scene.add(shadowBlob);
  hushes = world.hushSpots.map(([x, z], i) => { const m = makeHush(); scene.add(m.root); return { m, x, z, hx: x, hz: z, y: Math.max(groundY(x, z), 0), vx: 0, vz: 0, k: i * 1.7, heat: 0, gone: false }; });
  P.y = groundY(P.x, P.z) + .1; P.yaw = .75; moonOn(0); resize(); setupInput(); setupMenus(); step(.016); renderer.render(scene, camera); document.body.classList.add('ready'); requestAnimationFrame(frame);
}
setTimeout(() => { try { boot(); } catch (e) { console.error(e); $('loading').textContent = 'This game needs WebGL, and it did not start here. Try opening the page in Safari.'; } }, 30);
