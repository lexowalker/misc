// VEILWAKE movement test. Scripted thumbs drive the real controller and the numbers a player would feel are measured.
//   node tools/feel.mjs            fast: physics + player + input only, plain node, stub world built from layout.js (about 2 s)
//   node tools/feel.mjs --browser  the whole game in headless Chromium through __vw.step, colliders from world/structures.js (missing ones are stubbed)
//   --only=<substring>  run matching tests   --log  print traces of failures   --dt=0.0333  sim step
import { fileURLToPath, pathToFileURL } from 'node:url'; import path from 'node:path'; import { registerHooks } from 'node:module';
const o = {}; for (const s of process.argv.slice(2)) if (s.startsWith('--')) o[s.slice(2).split('=')[0]] = s.includes('=') ? s.slice(s.indexOf('=') + 1) : '1';
const GAME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../game');

// Adds plain colliders for whatever gameplay solid is not registered yet (structures module missing or partial)
function stubWorld(G) {
  const L = G.layout, ph = G.phys, H = (x, z) => Math.max(G.terrain.height(x, z), L.WATER_Y); let n = 0;
  const has = (x, z, y, tol = 1.5) => ph.list.some(c => c.type === 'cyl' && c.top !== 'none' && Math.hypot(c.x - x, c.z - z) < 1 && Math.abs(c.y1 + (c.dome || 0) - y) < tol), add = c => { ph.add(c); n++; };
  for (const s of L.SHELVES) if (!has(s.x, s.z, s.y)) add({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: s.y - 1.2, y1: s.y - 0.3, dome: 0.3, thin: true, top: 'dome', surface: 'shroom', _stub: 1 });
  for (const s of L.MESAS) if (!has(s.x, s.z, s.y)) add({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: -20, y1: s.y, surface: 'stone' });
  for (const s of L.ISLES) if (!has(s.x, s.z, s.y)) add({ type: 'cyl', x: s.x, z: s.z, r: s.r, y0: s.y - s.r * 0.9, y1: s.y, surface: 'stone' });
  if (!has(L.SANCTUM.x, L.SANCTUM.z, L.SANCTUM.y)) add({ type: 'cyl', x: L.SANCTUM.x, z: L.SANCTUM.z, r: L.SANCTUM.r, y0: L.SANCTUM.y - 18, y1: L.SANCTUM.y, surface: 'water' });
  for (const b of L.BOUNCERS) if (!ph.list.some(c => c.bounce && Math.hypot(c.x - b.x, c.z - b.z) < 1)) { const y = b.y ?? H(b.x, b.z); add({ type: 'cyl', x: b.x, z: b.z, r: b.r, y0: y - 1, y1: y + 0.5, dome: 0.25, bounce: b.power, surface: 'shroom' }); }
  for (const l of L.LOGS) if (!ph.list.some(c => c.type !== 'cyl' && Math.hypot(c.x - l.x, c.z - l.z) < 2)) add({ type: 'log', x: l.x, z: l.z, y: G.terrain.height(l.x, l.z) + l.r * 0.72, len: l.len, r: l.r, yaw: l.yaw, surface: 'wood' });
  if (!ph.lifts.some(l => l.auto)) ph.lifts.push({ x: L.LIFT.x, z: L.LIFT.z, r: L.LIFT.r, y0: -8, y1: L.LIFT.top, power: 6.5, auto: true, enabled: false });
  return n;
}

// Runs inside node or inside the page. Returns [{name, ok, val, want}]
function scenarios(G, simStep, opt) {
  const P = G.player, I = G.input, L = G.layout, out = [], dt = opt.dt, st = { x: 0, y: 0, held: false }, trace = [];
  if (G.story && opt.browser) { G.story.freeze?.(true); }
  const KNOCK = P.knock; if (opt.browser) P.knock = () => { }; // the frays near isles 3, 6 and 8 throw him off his line on purpose: these tests measure the jumps, not the frays
  P.lockInput = false; const lift = G.phys.lifts.find(l => l.auto);
  function step() { P.lockInput = false; I._tm.x = st.x; I._tm.y = st.y; I._tj = st.held; if (G.cam && !opt.browser) G.cam.yaw = Math.PI; simStep(dt); trace.push([P.pos.x, P.pos.y, P.pos.z, P.vel.y, P.state]); if (trace.length > 600) trace.shift(); }
  const run = (s, f) => { for (let t = 0; t < s; t += dt) { if (f?.(t)) return t; step(); } return s; };
  const press = () => { I.jump = true; st.held = true; }, rel = () => { st.held = false; }, stop = () => { st.x = st.y = 0; st.held = false; };
  // steer the stick so that he heads for a world point, whatever the camera does
  const aim = (x, z, m = 1) => { const dx = x - P.pos.x, dz = z - P.pos.z, d = Math.hypot(dx, dz) || 1, y = G.cam?.yaw ?? Math.PI, fx = Math.sin(y), fz = Math.cos(y); st.x = (dx * -fz + dz * fx) / d * m; st.y = (dx * fx + dz * fz) / d * m; return d; };
  const put = (x, y, z, yaw = Math.PI) => { stop(); for (const l of G.phys.lifts) if (l.auto) l.enabled = false; P.teleport(x, y, z, yaw); run(0.2); trace.length = 0; };
  const T = (name, f) => { if (opt.only && !name.includes(opt.only)) return; let r; try { r = f(); } catch (e) { r = { ok: false, val: String(e.stack || e) }; } out.push({ name, ...r, tr: r.ok ? null : trace.filter((_, i) => i % 6 === 0).map(a => a.map(v => typeof v === 'number' ? +v.toFixed(1) : v).join(' ')) }); stop(); };
  const rng = (v, a, b, w) => ({ ok: v >= a && v <= b, val: +v.toFixed(2), want: w || `${a}..${b}` });
  const FX = -300, flat = { type: 'box', x: FX, y: 199, z: 0, hx: 60, hy: 1, hz: 60, surface: 'stone' }; const tmp = []; const add = c => { const q = G.phys.add(c); tmp.push(q); return q; }; add(flat); const Y = 200;
  const apex = f => { let m = -1e9; run(3, t => { f(t); m = Math.max(m, P.pos.y); return t > 0.3 && P.grounded; }); return m; };

  // --- core numbers ---
  T('run speed', () => { put(FX, Y, 40); st.y = 1; run(1.5); return rng(P.speed, 6.5, 7.1); });
  T('run-up time to 90%', () => { put(FX, Y, 40); st.y = 1; return rng(run(1, () => P.speed > 6.1), 0.08, 0.25); });
  T('stop distance', () => { put(FX, Y, 40); st.y = 1; run(1); const z = P.pos.z; stop(); run(0.8); return rng(z - P.pos.z, 0.2, 1.1); });
  T('half stick walks', () => { put(FX, Y, 40); st.y = 0.5; run(1.5); return rng(P.speed, 1.6, 3.6); });
  T('single jump height', () => { put(FX, Y, 0); press(); const h = apex(() => { }) - Y; return rng(h, 1.5, 1.8); });
  T('tap jump height', () => { put(FX, Y, 0); press(); const h = apex(t => { if (t > 0.05) rel(); }) - Y; return rng(h, 0.5, 1.1); });
  for (const at of [0.1, 0.22, 0.34]) T(`double jump height, second tap at ${at}`, () => { put(FX, Y, 0); press(); let d = 0; const h = apex(t => { if (t > at - 0.05 && !d) { rel(); d = 1; } if (t > at && d === 1) { press(); d = 2; } }) - Y; return rng(h, 2.3, 3.3); });
  T('jump distance, single', () => { put(FX, Y, 40); st.y = 1; run(0.6); press(); const z = P.pos.z; run(0.1); run(3, () => P.grounded); return rng(z - P.pos.z, 4, 6.5); });
  T('no wings on a plain hop', () => { put(FX, Y, 40); st.y = 1; press(); let g = false; run(1.2, () => { g ||= P.gliding; }); return { ok: !g, val: g, want: false }; });
  T('coyote jump', () => { put(FX, Y, 0); add({ type: 'box', x: FX, y: Y + 9, z: -20, hx: 3, hy: 1, hz: 3, surface: 'stone' }); P.teleport(FX, Y + 10, -20, Math.PI); st.y = 1; run(2, () => !P.grounded); run(0.08); press(); step(); step(); return { ok: P.vel.y > 5 && P.jumps === 1, val: `vy ${P.vel.y.toFixed(1)} jumps ${P.jumps}`, want: 'ground jump' }; });
  T('jump buffer', () => { put(FX, Y, 0); P.teleport(FX, Y + 1.2, 0, Math.PI); P.grounded = false; P.jumps = 2; run(1, () => P.pos.y < Y + 0.6); press(); run(0.05); rel(); let up = false; run(0.4, () => { up ||= P.vel.y > 4; }); return { ok: up, val: up, want: true }; });
  T('glide sink rate', () => { put(FX, Y + 30, 40); P.grounded = false; st.held = true; st.y = 1; run(1.6); const y = P.pos.y; run(1); return rng(y - P.pos.y, 1.7, 2.1); });
  T('glide ratio', () => { put(FX, Y + 30, 40); P.grounded = false; st.held = true; st.y = 1; run(1.6); const y = P.pos.y, z = P.pos.z; run(2); return rng((z - P.pos.z) / (y - P.pos.y), 4.5, 5.5); });
  T('glide 180 turn time', () => { put(FX, Y + 40, 0); P.grounded = false; st.held = true; st.y = 1; run(1.6); aim(P.pos.x, P.pos.z + 500); return rng(run(4, () => { aim(P.pos.x, P.pos.z + 500); return P.vel.z > 7; }), 0.5, 2); });

  // --- physics audit ---
  const flatLog = { type: 'log', x: FX, z: 20, y: Y + 0.68, len: 12, r: 0.95, yaw: 0.35, surface: 'wood' };
  T('log blocks walking', () => { add(flatLog); put(FX, Y, 24); st.y = 1; run(1.2); return { ok: P.pos.z > 20.5, val: +P.pos.z.toFixed(2), want: '> 20.5' }; });
  T('log: hop over', () => { put(FX, Y, 25); st.y = 1; run(0.35); press(); run(2.2); return { ok: P.pos.z < 18, val: +P.pos.z.toFixed(2), want: '< 18' }; });
  T('low log is a step', () => { add({ type: 'log', x: FX + 20, z: 20, y: Y - 0.3, len: 12, r: 0.8, yaw: 0, surface: 'wood' }); put(FX + 20, Y, 24); st.y = 1; run(1.4); return { ok: P.pos.z < 17, val: +P.pos.z.toFixed(2), want: '< 17' }; });
  T('waist high box is vaulted', () => { add({ type: 'box', x: FX - 20, y: Y + 0.45, z: 20, hx: 2, hy: 0.45, hz: 2, yaw: 0.4 }); put(FX - 20, Y, 25); st.y = 1; run(0.95); return { ok: P.pos.y > Y + 0.8, val: +P.pos.y.toFixed(2), want: 'on top' }; });
  T('steps 0.4 m', () => { for (let i = 0; i < 6; i++) add({ type: 'box', x: FX + 40, y: Y + 0.2 * (i + 1), z: 20 - i, hx: 3, hy: 0.2 * (i + 1), hz: 0.5 }); put(FX + 40, Y, 24); st.y = 1; let m = 0; run(1.7, () => { m = Math.max(m, P.pos.y); }); return rng(m - Y, 2.3, 2.5); });
  T('wall: no jitter, no pass', () => { add({ type: 'cyl', x: FX, z: -30, r: 5, y0: Y, y1: Y + 20 }); put(FX + 0.6, Y, -20); st.y = 1; run(1); let j = 0, px = P.pos.x, pz = P.pos.z, dx = 0, dz = 0, inside = 0; run(1, () => { const ex = P.pos.x - px, ez = P.pos.z - pz; if (ex * dx + ez * dz < -1e-5) j++; dx = ex; dz = ez; px = P.pos.x; pz = P.pos.z; if (Math.hypot(P.pos.x - FX, P.pos.z + 30) < 5.2) inside++; }); return { ok: j < 2 && !inside, val: `reversals ${j}, inside ${inside}`, want: '0' }; });
  T('corner between two trunks', () => { add({ type: 'cyl', x: FX - 40, z: 0, r: 1, y0: Y, y1: Y + 20 }); add({ type: 'cyl', x: FX - 38.2, z: 0, r: 1, y0: Y, y1: Y + 20 }); put(FX - 39.1, Y, 4); st.y = 1; run(1); let m = 0, z = P.pos.z, x = P.pos.x; run(0.5, () => { m = Math.max(m, Math.abs(P.pos.z - z) + Math.abs(P.pos.x - x)); }); const ok1 = P.pos.z > 0 && m < 0.05; st.y = -1; run(0.6); return { ok: ok1 && P.pos.z > 3, val: `wobble ${m.toFixed(3)}, backs out ${P.pos.z.toFixed(1)}`, want: '< 0.05' }; });
  T('head bump under a slab', () => { add({ type: 'cyl', x: FX, z: 50, r: 6, y0: Y + 2.4, y1: Y + 5 }); put(FX + 1, Y, 50); press(); const h = apex(() => { }) - Y; return { ok: h < 0.75 && Math.abs(P.pos.x - FX - 1) < 0.2, val: `${h.toFixed(2)} drift ${(P.pos.x - FX - 1).toFixed(2)}`, want: '< 0.75, no shove' }; });
  T('thin disc: up through, land on top', () => { add({ type: 'cyl', x: FX + 20, z: -20, r: 4, y0: Y + 1, y1: Y + 2, dome: 0.3, thin: true, top: 'dome' }); put(FX + 20, Y, -20); press(); run(0.3); rel(); run(0.03); press(); run(1.5); return { ok: P.grounded && Math.abs(P.pos.y - Y - 2.3) < 0.1, val: +(P.pos.y - Y).toFixed(2), want: 2.3 }; });
  T('dome top follows the curve', () => { put(FX + 20, Y + 3, -17); st.y = 1; let e = 0; run(0.2); run(0.6, () => { const d = Math.hypot(P.pos.x - FX - 20, P.pos.z + 20); if (d < 3.9 && P.grounded) e = Math.max(e, Math.abs(P.pos.y - (Y + 2 + 0.3 * (1 - d * d / 16)))); }); return { ok: e < 0.12, val: +e.toFixed(3), want: '< 0.12' }; });
  T('60 m/s fall does not tunnel', () => { put(FX + 20, Y + 40, -20); P.grounded = false; P.vel.y = -60; let mn = 1e9; run(2, () => { if (P.vel.y < 0 && !P.grounded) P.vel.y = -60; mn = Math.min(mn, P.pos.y); }); return { ok: mn > Y + 1.9, val: +(mn - Y).toFixed(2), want: '>= 2' }; });
  T('starts inside a big solid', () => { put(FX, Y, 0); P.teleport(FX + 2, Y + 19, -30); run(0.5); const a = P.pos.y; P.teleport(FX + 2, Y + 5, -30); run(1); const d = Math.hypot(P.pos.x - FX, P.pos.z + 30); return { ok: a >= Y + 19.9 && d > 5.2, val: `top ${(a - Y).toFixed(1)} side ${d.toFixed(2)}`, want: 'out both times' }; });
  T('heavy landing event', () => { let h = 0; const off = G.ev.on('land', e => { h = e.speed; }); put(FX - 20, Y + 14, -20); P.grounded = false; run(3, () => P.grounded); step(); off(); return { ok: h > 15, val: +h.toFixed(1), want: '> 15' }; });
  T('knock', () => { put(FX, Y, 0); KNOCK({ x: 0, z: 1 }, 9); run(1); return rng(P.pos.z, 1.5, 8); });

  // --- the world: terrain ---
  T('walk the whole main path', () => { put(0, undefined, 12); let k = 1, stuck = 0, hops = 0; const t = run(80, () => { const q = L.PATH[k]; if (aim(q[0], q[1]) < 2.5 && ++k >= L.PATH.length) return true; if (P.speed < 1.5) stuck += dt; else stuck = 0; if (stuck > 0.25 && !st.held) { press(); hops++; } if (P.airTime > 0.45) rel(); if (P.grounded && stuck === 0) rel(); }); return { ok: k >= L.PATH.length, val: `${t.toFixed(1)} s, ${hops} hops, reached ${k}/${L.PATH.length}`, want: 'end' }; });
  T('wade the fen, never drown, never stuck', () => { let bad = 0, deep = 0; for (let a = 0; a < 12; a++) { const A = a / 12 * 6.283, x = Math.cos(A) * 45, z = -275 + Math.sin(A) * 45; put(x, undefined, z); const bx = P.pos.x, bz = P.pos.z; run(2.2, () => { aim(bx + Math.cos(A * 3 + 1) * 90, bz + Math.sin(A * 3 + 1) * 90); deep = Math.max(deep, P.depth); }); if (Math.hypot(P.pos.x - bx, P.pos.z - bz) < 4) bad++; } return { ok: bad <= 1 && deep < 1.16, val: `blocked ${bad}/12, depth ${deep.toFixed(2)}`, want: '<= 1.1 m' }; });
  T('random walk in the wood is never stuck', () => { let bad = 0; for (let a = 0; a < 16; a++) { put(((a * 37) % 90) - 45, undefined, -((a * 53) % 120)); let far = 0; const bx = P.pos.x, bz = P.pos.z; for (let q = 0; q < 6 && far < 3; q++) { const x = P.pos.x, z = P.pos.z; run(1.2, t => { aim(x + Math.cos(q * 1.05) * 60, z + Math.sin(q * 1.05) * 60); if (P.speed < 0.5 && P.grounded) press(); else if (t > 0.6) rel(); }); far = Math.max(far, Math.hypot(P.pos.x - bx, P.pos.z - bz)); } if (far < 3) bad++; } return { ok: !bad, val: `stuck ${bad}/16`, want: 0 }; });

  // --- traversal: a clumsy thumb. Runs at the target, jumps near the edge, taps again a bit late, holds to glide if he is not there yet ---
  const topAt = (x, z) => { const g = G.phys.groundAt(x, z); return g.y; };
  // style: 'single' | 'double' | 'glide'. lateness of taps in s. Returns seconds or -1
  function hop(a, b, style, late = 0, off = 0) {
    const ay = topAt(a.x, a.z); put(a.x, ay + 0.05, a.z); run(0.3); const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), px = -dz / d * off, pz = dx / d * off; let ph = 0, tj = 0;
    const t = run(14, tt => { const D = aim(b.x + px, b.z + pz, 1), out = Math.hypot(P.pos.x - a.x, P.pos.z - a.z); if (D < 1.2 && P.grounded) st.x = st.y = 0;
      if (ph === 0 && out > a.r - 0.9 + late * 3) { press(); ph = 1; tj = tt; } else if (ph === 1 && tt - tj > 0.28 + late) { rel(); ph = 2; } else if (ph === 2 && tt - tj > 0.34 + late && style !== 'single') { press(); ph = 3; }
      return ph > 0 && P.grounded && tt - tj > 0.2 && Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < b.r + 0.3 && Math.abs(P.pos.y - topAt(b.x, b.z)) < 1.2 || P.pos.y < ay - 26 || (ph > 0 && P.grounded && tt - tj > 0.5); });
    const ok = P.grounded && Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < b.r + 0.3 && P.pos.y > topAt(b.x, b.z) - 1.2; return ok ? t : -1;
  }
  const many = (a, b, style) => { const v = []; for (const [l, off] of [[0, 0], [0.06, 1.2], [0.1, -1.2], [-0.06, 0.6], [0.14, 0]]) v.push(hop(a, b, style, l, off)); const n = v.filter(x => x > 0).length; return { ok: n >= 4, val: `${n}/5 (${v.map(x => x.toFixed(1)).join(' ')})`, want: '>= 4/5' }; };
  const Sh = L.SHELVES, Is = L.ISLES;
  T('bouncer 2 to shelf 0', () => { const v = [], b = L.BOUNCERS[2]; for (const m of [0, 1]) { const y = topAt(b.x, b.z); put(b.x - 6, undefined, b.z + 1.5); let on = 0; run(6, () => { if (!on) { aim(b.x, b.z); if (P.speed < 0.6 && P.grounded) press(); else rel(); if (P.vel.y > 15) on = 1; } else if (m) aim(Sh[0].x, Sh[0].z); else stop(); return on && P.grounded; }); v.push(Math.hypot(P.pos.x - Sh[0].x, P.pos.z - Sh[0].z) < Sh[0].r + 0.3 && P.pos.y > Sh[0].y - 1 ? 1 : 0); } return { ok: v[0] && v[1], val: `no input ${v[0]}, steering ${v[1]}`, want: 'both' }; });
  for (const [i, j] of [[0, 1], [1, 2], [2, 3]]) T(`shelf ${i} to ${j}`, () => many(Sh[i], Sh[j], 'double'));
  for (const [i, j] of [[3, 4], [4, 5], [5, 6]]) T(`glide shelf ${i} to ${j}`, () => many(Sh[i], Sh[j], 'glide'));
  T('glide shelf 6 to mesa', () => many(Sh[6], L.MESAS[0], 'glide'));
  T('bouncer 3 to shelf 6', () => { const b = L.BOUNCERS[3]; put(b.x, topAt(b.x, b.z) + 3, b.z); P.grounded = false; let on = 0; run(7, () => { if (P.vel.y > 15) on = 1; return on && P.grounded; }); const d = Math.hypot(P.pos.x - Sh[6].x, P.pos.z - Sh[6].z); return { ok: d < Sh[6].r + 0.3 && P.pos.y > 7, val: `${d.toFixed(1)} m off, y ${P.pos.y.toFixed(1)}`, want: 'on shelf 6' }; });
  T('bouncers 0, 1 hop towards stone 0', () => { const b = L.BOUNCERS[0]; put(b.x, topAt(b.x, b.z) + 2, b.z); P.grounded = false; let n = 0; const off = G.ev.on('bounce', () => n++); run(5, () => P.grounded && n > 1); off(); return { ok: n >= 2, val: `${n} bounces, x ${P.pos.x.toFixed(0)}`, want: '>= 2' }; });
  const liftRide = push => { put(L.LIFT.x + 2.5, undefined, L.LIFT.z + 1); lift.enabled = true; run(5, () => P.pos.y > L.LIFT.top - 2); const y = P.pos.y; if (push) run(5, () => { aim(Is[0].x, Is[0].z); return P.grounded; }); else run(4); return y; };
  T('light column lifts and hovers', () => { liftRide(false); const d = Math.hypot(P.pos.x - L.LIFT.x, P.pos.z - L.LIFT.z); return { ok: P.pos.y > L.LIFT.top - 2.5 && d < 1.5, val: `y ${P.pos.y.toFixed(1)} off axis ${d.toFixed(2)}`, want: 'top, centred' }; });
  T('light column to isle 0, stick only', () => { liftRide(true); const d = Math.hypot(P.pos.x - Is[0].x, P.pos.z - Is[0].z); return { ok: P.grounded && d < Is[0].r && P.pos.y > Is[0].y - 1, val: `y ${P.pos.y.toFixed(1)} d ${d.toFixed(1)}`, want: 'on isle 0' }; });
  if (lift) lift.enabled = false;
  T('isle 0 to 1', () => many(Is[0], Is[1], 'double')); T('isle 1 to 2', () => many(Is[1], Is[2], 'double')); T('isle 3 to 4', () => many(Is[3], Is[4], 'double'));
  // updraft hops: glide into the column, ride until above the target, glide out
  function ride(a, u, b, late = 0) {
    const by = topAt(b.x, b.z); put(a.x, topAt(a.x, a.z) + 0.05, a.z); run(0.3); let ph = 0, tj = 0, up = 0; const t = run(22, tt => {
      if (P.pos.y > by + 2.2 || up) { up = 1; const D = aim(b.x, b.z); if (D < 1 && P.grounded) st.x = st.y = 0; } else { const D = aim(u.x, u.z); if (D < 1) { st.x *= 0.2; st.y *= 0.2; } }
      if (ph === 0 && (Math.hypot(P.pos.x - a.x, P.pos.z - a.z) > a.r - 0.8 + late * 3)) { press(); ph = 1; tj = tt; } else if (ph === 1 && tt - tj > 0.3 + late) { rel(); ph = 2; } else if (ph === 2 && tt - tj > 0.4 + late) { press(); ph = 3; }
      return P.pos.y < u.y0 - 8 || up && P.grounded; });
    return P.grounded && Math.hypot(P.pos.x - b.x, P.pos.z - b.z) < b.r + 0.3 && P.pos.y > by - 1 ? t : -1;
  }
  const rides = (a, u, b) => { const v = [0, 0.08, 0.14, -0.05].map(l => ride(a, u, b, l)), n = v.filter(x => x > 0).length; return { ok: n >= 4, val: `${n}/4 (${v.map(x => x.toFixed(1)).join(' ')})`, want: '4/4' }; }, U = L.UPDRAFTS, SA = L.SANCTUM;
  T('updraft isle 2 to 3', () => rides(Is[2], U[5], Is[3])); T('updraft isle 4 to 5', () => rides(Is[4], U[0], Is[5])); T('updraft isle 5 to 6', () => rides(Is[5], U[1], Is[6]));
  T('updraft isle 6 to 7', () => rides(Is[6], U[2], Is[7])); T('updraft isle 7 to 8', () => rides(Is[7], U[3], Is[8])); T('updraft isle 8 to sanctum', () => rides(Is[8], U[4], { x: SA.x, z: SA.z, r: SA.r }));
  T('late press off isles 0 and 1 still makes the hop', () => { const v = []; for (const i of [0, 1]) for (const late of [0.05, 0.1, 0.18, 0.25]) { const q = Is[i], n = Is[i + 1]; put(q.x, topAt(q.x, q.z), q.z); let air = 0, n0 = 0, ok = 0; run(6, () => { aim(n.x, n.z); if (P.grounded) { if (air && Math.hypot(P.pos.x - n.x, P.pos.z - n.z) < n.r + 0.5) { ok = 1; return true; } } else { air += dt; if (!n0 && air >= late) { press(); n0 = 1; } else if (n0 === 1 && P.vel.y < 2 && air > late + 0.2) { rel(); n0 = 2; } else if (n0 === 2) { press(); n0 = 3; } } return P.pos.y < Math.min(q.y, n.y) - 12; }); v.push(ok); } const n = v.filter(Boolean).length; return { ok: n === v.length, val: `${n}/${v.length}`, want: 'all, pressed 0.05 to 0.25 s after the edge' }; });
  T('a missed hop gives up fast', () => { const old = G.story, q = Is[0], n = Is[1]; let hit = 0; G.story = { inScene: false, respawn() { hit = 1; } }; put(q.x, topAt(q.x, q.z), q.z); let air = 0; run(12, () => { aim(n.x, n.z); if (!P.grounded) air += dt; return hit; }); G.story = old; return { ok: !!hit && air < 2.5, val: hit ? `${air.toFixed(2)} s after the edge` : 'never', want: 'under 2.5 s' }; });
  T('fall into the void comes back', () => { put(Is[2].x, Is[2].y, Is[2].z); P.teleport(-40, 0, -470); P.safe.set(Is[2].x, topAt(Is[2].x, Is[2].z), Is[2].z); P.grounded = false; run(8, t => t > 1 && P.grounded); return { ok: P.grounded && P.pos.y > -30, val: `y ${P.pos.y.toFixed(1)}`, want: 'respawned' }; });
  T('sanctum: shore to Orun to the finale edge', () => { put(0, SA.y + 0.1, -500); run(9, () => aim(L.FINALE_SPOT.x + (P.pos.z > -526 ? 4 : 0), L.FINALE_SPOT.z) < 1); const d = Math.hypot(P.pos.x - L.FINALE_SPOT.x, P.pos.z - L.FINALE_SPOT.z); return { ok: d < 1.2 && P.pos.y > SA.y - 1, val: `${d.toFixed(1)} m off, y ${P.pos.y.toFixed(1)}`, want: '< 1.2' }; });
  T('ninety seconds of random thumbs', () => { let s = 7, bad = '', idle = 0, worst = 0; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (const c of L.CHECKPOINTS) { put(c.x, c.y ?? undefined, c.z, c.yaw); let a = 0, m = 1, nx = 0; run(6, t => { if (t > nx) { nx = t + 0.2 + rnd() * 0.7; a += (rnd() - 0.5) * 3; m = 0.3 + rnd(); st.x = Math.sin(a) * Math.min(1, m); st.y = Math.cos(a) * Math.min(1, m); if (rnd() < 0.5) press(); else rel(); } if (!Number.isFinite(P.pos.x + P.pos.y + P.pos.z + P.vel.y)) bad = 'NaN'; idle = P.speed < 0.3 && Math.abs(P.vel.y) < 0.1 && P.state !== 'mantle' ? idle + dt : 0; worst = Math.max(worst, idle); }); } return { ok: !bad && worst < 1.5, val: `${bad || 'finite'}, longest standstill ${worst.toFixed(1)} s`, want: '< 1.5 s' }; });
  T('walkTo', () => { put(FX, Y, 0); let done = 0; P.walkTo(FX + 5, 3, 2.5).then(() => { done = 1; }); const t = run(6, () => P.speed < 0.3 && Math.hypot(P.pos.x - FX - 5, P.pos.z - 3) < 0.4); return { ok: t < 3.5, val: `${t.toFixed(1)} s`, want: '< 3.5 s' }; });
  for (const c of tmp) c.enabled = false; stop(); return out;
}

function report(res, t0) { let bad = 0; for (const r of res) { if (!r.ok) bad++; console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name.padEnd(44)} ${String(r.val)}${r.ok ? '' : `   (want ${r.want})`}`); if (!r.ok && o.log && r.tr) console.log('      ' + r.tr.join('\n      ')); } console.log(`${res.length - bad}/${res.length} passed in ${((Date.now() - t0) / 1000).toFixed(1)} s`); process.exitCode = bad ? 1 : 0; }
const opt = { dt: +(o.dt || 1 / 30), only: o.only || '', browser: !!o.browser };
if (!o.browser) {
  registerHooks({ resolve: (s, c, n) => s === 'three' ? { url: pathToFileURL(GAME + '/vendor/three.module.js').href, shortCircuit: true } : s.startsWith('three/addons/') ? { url: pathToFileURL(GAME + '/vendor/jsm/' + s.slice(13)).href, shortCircuit: true } : n(s, c) });
  globalThis.addEventListener ||= () => { }; globalThis.location ||= { search: '' }; const load = f => import(pathToFileURL(`${GAME}/src/${f}`).href), t0 = Date.now();
  const { G } = await load('core/ctx.js'), { U } = await load('core/uniforms.js'), L = await load('world/layout.js'), T = await load('world/terrain.js'); G.U = U; G.layout = L; G.canvas = null;
  const X0 = -150, Z0 = -400, S = 0.75, NX = 401, NZ = 615, H = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = T.rawHeight(X0 + i * S, Z0 + j * S);
  const cl = (v, m) => Math.max(0, Math.min(m, v)), height = (x, z) => { let u = (x - X0) / S, v = (z - Z0) / S; if (v < 0) return -90; u = cl(u, NX - 1.001); v = cl(v, NZ - 1.001); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + NX] * (1 - a) + H[k + NX + 1] * a) * b; };
  G.terrain = { height, normal: (x, z, q) => { const e = 0.6; return q.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize(); } };
  const mods = []; for (const f of ['core/input.js', 'core/physics.js', 'actors/player.js']) mods.push(await (await load(f)).init(G)); G.cam = { yaw: Math.PI, pitch: 0, shake: 0, snap() { } };
  console.log('stub colliders', stubWorld(G)); report(scenarios(G, dt => { G.dt = dt; G.time += dt; for (const m of mods) m.update?.(dt, G.time); for (const m of mods) m.endFrame?.(); }, opt), t0);
} else {
  const { open } = await import('./lib.mjs'), t0 = Date.now(), { p, close } = await open({ query: 'manual&dev&mute&q=low' + (o.query ? '&' + o.query : ''), w: 320, h: 150 });
  const r = await p.evaluate(({ a, b, opt }) => { const v = window.__vw, G = v.G; const n = (0, eval)(`(${a})`)(G); return { n, res: (0, eval)(`(${b})`)(G, dt => v.step(dt, 1), opt), err: v.errors }; }, { a: stubWorld.toString(), b: scenarios.toString(), opt });
  console.log('stub colliders added', r.n); report(r.res, t0); if (r.err.length) console.log('page errors', JSON.stringify(r.err).slice(0, 1500)); await close();
}
