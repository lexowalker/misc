// Everything he can stand on, bump into or be lifted by beyond the gate, built from world/layout2.js and nothing else. No three.js: tools/walk2.mjs plays on exactly these.
// The world modules only DRAW. What they draw should cover the solid and reach at most 0.3 m past it. Ask for one with stage.solid(id): platforms and bouncers by their id,
// 'pipe0'..'pipe8', 'coral0'.., 'statue:s0', 'rock0'.. (index in SHELTERS), 'shell0'..2, 'chime0:0'.., 'husk' (list), 'huskDoor', 'nautilus' (list), 'ribs0'.. (lists), 'sun:k0', 'sun:c0'
// Move one with G.phys.place(collider, x, topY, z). Turn it off with .enabled = false.
import * as L from '../world/layout2.js';
const BOT = { rim: 7, column: 14, terrace: 18, nautilus: 4, hand: 4, rock: 5, vertebra: 3, heart: 4, reef: 9 }, THIN = { shelf: 1, nacre: 1, grow: 1 }, SURF = { rim: 'stone', shelf: 'coral', column: 'shell', terrace: 'shell', nautilus: 'shell', nacre: 'shell', hand: 'stone', rock: 'stone', vertebra: 'bone', heart: 'stone', reef: 'stone', grow: 'coral' };
export function buildSolids(G, stage) {
  const ph = G.phys, by = new Map(), all = [], lifts = [], H = L.STAGES2[stage].height, W = L.STAGES2[stage].water ?? -1e3, put = (id, c) => { c.stage = stage; ph.add(c); all.push(c); const e = by.get(id); if (e === undefined) by.set(id, c); else if (Array.isArray(e)) e.push(c); else by.set(id, [e, c]); return c; };
  const ground = (x, z) => Math.max(H(x, z), W), post = (id, x, z, y, h, r, o) => put(id, { type: 'cyl', x, z, r, y0: y - 1, y1: y + h, top: 'none', surface: 'stone', ...o });
  const wall = (id, ax, az, bx, bz, y0, y1, t, o) => { const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz); return put(id, { type: 'box', x: (ax + bx) / 2, z: (az + bz) / 2, y: (y0 + y1) / 2, hx: l / 2 + t * 0.5, hy: (y1 - y0) / 2, hz: t, yaw: Math.atan2(-dz, dx), surface: 'stone', noLedge: true, ...o }); };
  for (const p of L.PLATFORMS) if (p.stage === stage) { const y = p.off && p.down != null ? p.down : p.y, c = put(p.id, { type: 'cyl', x: p.x, z: p.z, r: p.r, y0: y - (BOT[p.kind] ?? 1), y1: y, surface: SURF[p.kind] || 'stone' }); if (THIN[p.kind]) { c.thin = true; c.safe = p.kind === 'nacre'; } if (p.off) { c.enabled = false; c.noSafe = p.kind === 'hand'; } }
  for (const b of L.BOUNCERS2) if (b.stage === stage) { const y = b.y ?? ground(b.x, b.z); put(b.id, { type: 'cyl', x: b.x, z: b.z, r: b.r, y0: y - 1, y1: y + 0.5, dome: 0.25, bounce: b.power, to: b.to, surface: 'coral' }); }
  for (const u of L.UPDRAFTS2) if (u.stage === stage) { const l = { id: u.id, x: u.x, z: u.z, r: u.r, y0: u.y0, y1: u.y1, power: 7.5, auto: false, enabled: true, updraft: true, stage }; ph.lifts.push(l); lifts.push(l); by.set(u.id, l); }
  if (stage === 'shore') {
    L.CORALS.forEach((c, i) => post('coral' + i, c.x, c.z, H(c.x, c.z), 5 * c.s, c.r * c.s, { surface: 'coral' }));
    const N = L.NAUTILUS, w = N.wall; for (let i = 0; i < w.length - 1; i++) wall('nautilus', N.x + w[i][0], N.z + w[i][1], N.x + w[i + 1][0], N.z + w[i + 1][1], -2, 30, 0.7);
    for (const s of L.SCALLOPS) { post('shell' + s.id, s.x, s.z, s.y, 1.5, 1.15); for (const c of s.chimes) post(`chime${s.id}:${c.note}`, c.x, c.z, s.y, c.h * 0.8, 0.32, { noCam: true }); }
    post('statue:first', L.FIRST_STATUE.x, L.FIRST_STATUE.z, ground(L.FIRST_STATUE.x, L.FIRST_STATUE.z), 2.6, 0.85);
  }
  if (stage === 'ash') {
    for (const p of L.PIPES.list) { const y = L.pipeY(p, 0); put('pipe' + p.id, { type: 'cyl', x: p.x, z: p.z, r: p.r, y0: y - 30, y1: y, surface: 'bone', noSafe: true }); }
    L.SHELTERS.forEach((s, i) => { if (s.kind === 'rock') put('rock' + i, { type: 'cyl', x: s.x, z: s.z, r: s.r * 0.5, y0: H(s.x, s.z) - 2, y1: H(s.x, s.z) + s.h, surface: 'stone', noLedge: true }); });
    for (const s of L.STATUES) post('statue:' + s.id, s.x, s.z, H(s.x, s.z), 2.6, 0.8); for (const s of L.SUN.shelters) post('sun:' + s.id, s.x, s.z, 0, 2.6, 0.8, { enabled: false }); for (const s of L.SUN.statues) post('sun:' + s.id, s.x, s.z, 0, 2.6, 0.8);
    L.RIBCAGES.forEach((r, i) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw), o = r.h * 0.4, l = r.len * 0.48, y = H(r.x, r.z); for (const k of [-1, 1]) { const x = r.x + c * o * k, z = r.z - s * o * k; wall('ribs' + i, x - s * l, z - c * l, x + s * l, z + c * l, y - 2, y + r.h * 0.13, r.h * 0.045, { surface: 'bone', noLedge: false }); } });
    const K = L.HUSK, n = 36, half = Math.asin(K.door.w / 2 / K.r); for (let i = 0; i < n; i++) { const a0 = half + (Math.PI * 2 - half * 2) * i / n, a1 = half + (Math.PI * 2 - half * 2) * (i + 1) / n, R = K.r - 1.5; wall('husk', K.x + Math.sin(a0) * R, K.z + Math.cos(a0) * R, K.x + Math.sin(a1) * R, K.z + Math.cos(a1) * R, -4, 44, 1.5); }
    for (const h of L.HEARTS) put('shrine' + h.id, { type: 'cyl', x: h.x, z: h.z, r: 3.3, camR: 3.5, y0: h.y - 1, y1: h.y + 5.5, top: 'none', noLedge: true, noSafe: true, camOnly: true, surface: 'stone' }); // the lens never goes in among the petals
    const R = K.r - 1.5; wall('huskDoor', K.x - Math.sin(half) * R, K.z + Math.cos(half) * R, K.x + Math.sin(half) * R, K.z + Math.cos(half) * R, -4, 44, 1.5);
  }
  return { by, all, lifts, stage,
    tick(clock) { if (stage !== 'ash') return; for (let i = 0; i < L.PIPES.list.length; i++) { const p = L.PIPES.list[i], c = by.get('pipe' + p.id); ph.place(c, c.x, L.pipeY(p, clock), c.z); } },
    awake(on) { for (const c of all) { if (on) { if (c.asleep) { c.enabled = c.asleep.was; c.asleep = null; } } else if (!c.asleep) { c.asleep = { was: c.enabled }; c.enabled = false; } } for (const l of lifts) l.enabled = on; ph.rev++; },
    drop() { for (const c of all) ph.drop(c); for (const l of lifts) { const i = ph.lifts.indexOf(l); if (i >= 0) ph.lifts.splice(i, 1); } } };
}
