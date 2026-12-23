// Analytic colliders + character mover. Colliders:
// {type:'cyl', x,z,r, y0,y1, top:'flat'|'dome'|'none', dome:h, bounce:power, surface:'stone'|'shroom'|'wood'|..., enabled:true}
//   cylinder, solid on its sides between y0..y1, walkable on top (dome adds h*(1-(d/r)^2)). thin:true => only the top is solid from above (one-way platform)
// {type:'box', x,y,z, hx,hy,hz, yaw, surface}  oriented box (yaw only), walkable top
// {type:'log', x,z,y, len,r,yaw, surface}      horizontal cylinder (walk over it), y = axis height
// stage:'shore' on any collider ties it to a stage of core/stages.js: it is switched off as a whole while that stage sleeps. noSafe:true: never a place to come back to.
// place(c, x, y, z) moves a collider (y = its walkable top) and carries whoever stands on it. noCam:true on any collider lets the camera pass through it, camOnly:true (with top:'none') stops only the camera. camR overrides the radius the camera sees (trunks: r times flare when flare is given, else 1.7 r).
// Contract: a body never tunnels (sub-steps of 0.25 m), is never thrown further than it moved (overlaps relax at 5 m/s), bonks its head under
// solids instead of being shoved out sideways, and pops on top if it ever ends up deep inside something wide.
import * as THREE from 'three';
import { wrapTerrain } from './realm.js';
const RAD = 0.36, STEP = 0.55, TALL = 1.7, WADE = 1.1, STEEP = 0.64; // STEEP: normal.y below this cannot be walked up (about 50 degrees)
export async function init(G) {
  wrapTerrain(G); const far = z => z <= -950 ? G.realm.at(z) : null; // beyond the gate every stage brings its own ground and water
  const list = [], grid = new Map(), CELL = 16, WY = G.layout?.WATER_Y ?? -6;
  const key = (i, j) => i * 100003 + j;
  function add(c) {
    c.enabled ??= true; list.push(c); G.phys && G.phys.rev++;
    const R = c.type === 'cyl' ? c.r : c.type === 'box' ? Math.hypot(c.hx, c.hz) : c.len / 2 + c.r; c.R = R + 1.2; if (c.type === 'cyl' && c.surface === 'wood' && c.top === 'none') { c.camR ??= c.flare ? c.r * c.flare + 0.3 : c.r * 1.7 + 0.15; c.flare ??= 1.4; c.R = R * c.flare + 1.2; } // tree trunks: the drawn buttresses are wider than the trunk radius handed in
    if (c.type === 'cyl' && c.surface === 'coral' && c.top === 'none' && c.z < -950) { c.camR ??= c.r * 1.9 + 0.15; c.slip = true; c.R = Math.max(c.R, c.camR + 1.2); } // great corals beyond the gate: the drawn foot is almost twice the solid, and the lens steps round it
    if (c.type !== 'cyl') { c.sn = Math.sin(c.yaw || 0); c.cs = Math.cos(c.yaw || 0); }
    for (let i = Math.floor((c.x - c.R) / CELL); i <= Math.floor((c.x + c.R) / CELL); i++) for (let j = Math.floor((c.z - c.R) / CELL); j <= Math.floor((c.z + c.R) / CELL); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(c); }
    return c;
  }
  function drop(c) { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); unhook(c); G.phys.rev++; }
  function unhook(c) { for (let i = Math.floor((c.x - c.R) / CELL); i <= Math.floor((c.x + c.R) / CELL); i++) for (let j = Math.floor((c.z - c.R) / CELL); j <= Math.floor((c.z + c.R) / CELL); j++) { const l = grid.get(key(i, j)), k = l ? l.indexOf(c) : -1; if (k >= 0) l.splice(k, 1); } }
  function place(c, x, y, z) { // lifts, sinking columns, open hands. Moving sideways re-files it in the grid, moving up and down costs nothing
    const t = c.type === 'cyl' ? c.y1 : c.y + c.hy, dx = x - c.x, dz = z - c.z, dy = y - t, p = G.player; if (p && p.ground === c && p.grounded) { p.pos.x += dx; p.pos.y += dy; p.pos.z += dz; }
    if (dx || dz) { const a = Math.floor(c.x / CELL), b = Math.floor(c.z / CELL); if (a !== Math.floor(x / CELL) || b !== Math.floor(z / CELL) || Math.hypot(dx, dz) > 0.5 || c._far > 0.8) { unhook(c); c.x = x; c.z = z; c._far = 0; for (let i = Math.floor((x - c.R) / CELL); i <= Math.floor((x + c.R) / CELL); i++) for (let j = Math.floor((z - c.R) / CELL); j <= Math.floor((z + c.R) / CELL); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(c); } } else { c._far = (c._far || 0) + Math.hypot(dx, dz); c.x = x; c.z = z; } } // R has 1.2 m to spare, so small steps need no filing
    if (c.type === 'cyl') { c.y0 += dy; c.y1 += dy; } else c.y += dy; return c;
  }
  const EMPTY = [];
  const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;
  // yaw may be edited after add (rare), so the cached sin/cos are refreshed when it changed
  const trig = c => { if (c._yaw !== c.yaw) { c._yaw = c.yaw; c.sn = Math.sin(c.yaw || 0); c.cs = Math.cos(c.yaw || 0); } };
  function topOf(c, x, z, pad = 0.1) { // walkable height of a collider at x,z or -Infinity
    if (!c.enabled || c.top === 'none') return -Infinity;
    if (c.type === 'cyl') { const d2 = (x - c.x) ** 2 + (z - c.z) ** 2; if (d2 > (c.r + pad) ** 2) return -Infinity; return c.y1 + (c.dome ? c.dome * (1 - Math.min(1, d2 / (c.r * c.r))) : 0); }
    trig(c); const dx = x - c.x, dz = z - c.z, lx = dx * c.cs - dz * c.sn, lz = dx * c.sn + dz * c.cs;
    if (c.type === 'box') return Math.abs(lx) <= c.hx + pad && Math.abs(lz) <= c.hz + pad ? c.y + c.hy : -Infinity;
    if (Math.abs(lx) > c.len / 2 || Math.abs(lz) > c.r) return -Infinity; // log: axis along local x
    return c.y + Math.sqrt(Math.max(0, c.r * c.r - lz * lz));
  }
  const hit = { y: 0, c: null };
  function groundAt(x, z, maxY = 1e9) { // highest support not above maxY. Shared result object, read immediately
    let y = G.terrain ? G.terrain.height(x, z) : -1e3, c0 = null;
    const l = near(x, z); for (let i = 0; i < l.length; i++) { const t = topOf(l[i], x, z); if (t > y && t <= maxY) { y = t; c0 = l[i]; } }
    hit.y = y; hit.c = c0; return hit;
  }
  // Terrain as the player feels it: the fen bottom is never deeper than WADE under the water, so he can wade anywhere and never drown.
  const floorY = (x, z) => { const t = G.terrain ? G.terrain.height(x, z) : -1e3; if (z <= -950) { const s = far(z); return s.water != null && t < s.water - s.wade && !s.deep?.(x, z) ? s.water - s.wade : t; } return t < WY - WADE && t > WY - 7 && z < -165 && z > -368 ? WY - WADE : t; };
  function support(x, z, maxY) { const g = groundAt(x, z, maxY), f = floorY(x, z); if (f > g.y) { g.y = f; g.c = null; } return g; }

  // --- side contact: writes nx,nz (outward) and pen, returns true when the capsule at x,y,z overlaps the solid flank of c ---
  const sc = { nx: 0, nz: 0, pen: 0 };
  function side(c, x, y, z) {
    if (!c.enabled || c.thin || c.camOnly) return false;
    if (c.type === 'cyl') {
      if (y >= c.y1 - STEP || y + TALL <= c.y0) return false;
      const dx = x - c.x, dz = z - c.z, m = c.r * (c.flare || 1) + RAD, d2 = dx * dx + dz * dz; if (d2 >= m * m) return false;
      const d = Math.sqrt(d2); if (d > 1e-4) { sc.nx = dx / d; sc.nz = dz / d; } else { sc.nx = 0; sc.nz = 1; } sc.pen = m - d; return true;
    }
    trig(c); const dx = x - c.x, dz = z - c.z, lx = dx * c.cs - dz * c.sn, lz = dx * c.sn + dz * c.cs; let hx, hz;
    if (c.type === 'box') { if (y >= c.y + c.hy - STEP || y + TALL <= c.y - c.hy) return false; hx = c.hx; hz = c.hz; }
    else { // log: slice of the round trunk at the height where the body meets it
      if (y >= c.y + c.r - STEP || y + TALL <= c.y - c.r) return false; const dy = c.y < y + 0.3 ? y + 0.3 - c.y : c.y > y + TALL ? c.y - y - TALL : 0; if (dy >= c.r) return false; hz = Math.sqrt(c.r * c.r - dy * dy); hx = c.len / 2;
    }
    const px = hx + RAD - Math.abs(lx), pz = hz + RAD - Math.abs(lz); if (px <= 0 || pz <= 0) return false;
    let ax = 0, az = 0; if (px < pz) { ax = lx < 0 ? -1 : 1; sc.pen = px; } else { az = lz < 0 ? -1 : 1; sc.pen = pz; }
    sc.nx = ax * c.cs + az * c.sn; sc.nz = -ax * c.sn + az * c.cs; return true;
  }
  const bottomOf = c => c.type === 'cyl' ? c.y0 : c.type === 'box' ? c.y - c.hy : c.y - c.r;
  const topY = c => c.type === 'cyl' ? c.y1 : c.type === 'box' ? c.y + c.hy : c.y + c.r;
  const _n = new THREE.Vector3(), skin = (z, y) => { const s = far(z); return s ? s.water != null && y < s.water - 0.06 ? 'water' : s.surface || 'ground' : y < WY - 0.06 ? 'water' : 'ground'; };
  // body: {pos (feet), vel, grounded, ground, surface, slope:0..1, hitWall, wallX, wallZ, impact, depth (water over the feet)}
  function move(b, dt) {
    const steps = Math.min(24, Math.max(1, Math.ceil(b.vel.length() * dt / 0.25))), h = dt / steps; b.hitWall = false; b.impact = 0; b.bonk = false; const p = b.pos, v = b.vel;
    let glued = b.grounded && v.y <= 0.01;
    for (let s = 0; s < steps; s++) {
      const ox = p.x, oy = p.y, oz = p.z; p.x += v.x * h; p.y += v.y * h; p.z += v.z * h;
      const l = near(p.x, p.z);
      for (let q = 0; q < l.length; q++) {
        const c = l[q]; if (!side(c, p.x, p.y, p.z)) continue;
        const bot = bottomOf(c);
        if (oy + TALL <= bot + 0.12 && v.y > 0) { p.y = bot - TALL; v.y = 0; b.bonk = true; continue; } // head bump from below
        if (sc.pen > 0.75) { const t = topY(c); if (Math.min(c.r || c.hx || 1, 99) > 1.6 && t - p.y < 3) { p.y = t; v.y = Math.max(0, v.y); continue; } p.x += sc.nx * sc.pen; p.z += sc.nz * sc.pen; continue; } // started inside: never stay there
        const inward = -((p.x - ox) * sc.nx + (p.z - oz) * sc.nz), push = Math.min(sc.pen, Math.max(0, inward) + 5 * h); p.x += sc.nx * push; p.z += sc.nz * push;
        const vn = v.x * sc.nx + v.z * sc.nz; if (vn < 0) { v.x -= vn * sc.nx; v.z -= vn * sc.nz; }
        b.hitWall = true; b.wallX = sc.nx; b.wallZ = sc.nz;
      }
      const T = G.terrain, ty = floorY(p.x, p.z);
      if (T && p.y < ty + 0.25) { // steep ground acts as a wall when moving into it
        const n = T.normal(p.x, p.z, _n); if (n.y < STEEP) { const L = Math.hypot(n.x, n.z) || 1, nx = n.x / L, nz = n.z / L, vn = v.x * nx + v.z * nz;
          if (vn < 0) { p.x -= nx * vn * h; p.z -= nz * vn * h; v.x -= vn * nx; v.z -= vn * nz; b.hitWall = true; b.wallX = nx; b.wallZ = nz; } }
      }
      const g = support(p.x, p.z, Math.max(oy, p.y) + STEP), snap = glued ? 0.45 : 0.02;
      if (v.y <= 0.01 && p.y <= g.y + snap) { if (!glued) b.impact = Math.max(b.impact, -v.y); p.y = g.y; v.y = 0; b.grounded = glued = true; b.ground = g.c; b.surface = g.c ? g.c.surface || 'stone' : skin(p.z, g.y); }
      else { b.grounded = glued = false; b.ground = null; }
      const f2 = floorY(p.x, p.z); if (p.y < f2 && f2 > -60) { p.y = f2; if (v.y < 0) { b.impact = Math.max(b.impact, -v.y); v.y = 0; b.grounded = true; b.surface = skin(p.z, f2); } }
    }
    b.slope = 1; if (b.grounded && !b.ground && G.terrain) b.slope = G.terrain.normal(p.x, p.z, _n).y;
    const fs = far(p.z); if (fs) b.depth = fs.water != null && p.y < fs.water ? fs.water - p.y : 0; else b.depth = p.z < -165 && p.z > -380 && p.y < WY ? WY - p.y : 0;
  }
  // Ledge search for the mantle assist. Feet at x,y,z moving along unit (dx,dz). Finds a rim whose top is within (y+lo, y+hi) and within reach, returns shared {x,y,z,c} or null.
  const ledgeHit = { x: 0, y: 0, z: 0, c: null };
  function ledge(x, y, z, dx, dz, lo, hi, reach = 0.75) {
    let best = -Infinity; ledgeHit.c = null; const l = near(x, z);
    for (let q = 0; q < l.length; q++) {
      const c = l[q]; if (!c.enabled || c.top === 'none' || c.noLedge) continue; let tx, tz;
      if (c.type === 'cyl') { const ex = x - c.x, ez = z - c.z, d = Math.hypot(ex, ez); if (d > c.r + RAD + reach || d < c.r - 1.1 || c.r < 0.45) continue; if ((-ex * dx - ez * dz) < d * 0.25) continue; const k = Math.max(0, c.r - 0.42) / (d || 1); tx = c.x + ex * k; tz = c.z + ez * k; }
      else { tx = x; tz = z; let ok = false; for (let r = 0.25; r <= RAD + reach + 0.3; r += 0.2) { tx = x + dx * r; tz = z + dz * r; if (topOf(c, tx, tz, 0) > -Infinity) { tx += dx * 0.3; tz += dz * 0.3; ok = topOf(c, tx, tz, 0) > -Infinity; break; } } if (!ok) continue; }
      const t = topOf(c, tx, tz); if (t > y + lo && t < y + hi && t > best) { best = t; ledgeHit.x = tx; ledgeHit.y = t; ledgeHit.z = tz; ledgeHit.c = c; }
    }
    if (!ledgeHit.c) return null; const g = groundAt(ledgeHit.x, ledgeHit.z, ledgeHit.y + TALL); return g.y > ledgeHit.y + 0.3 ? null : ledgeHit; // something is standing on that rim
  }
  // --- camera ray, exact per primitive so the distance changes continuously (no marching quantisation, no pops) ---
  // Free distance from p along unit d up to max. minR: slimmer cylinders only matter when they are right at the camera end (thin trunks may cross the view).
  function rayC(c, p, d, max) {
    if (c.type === 'cyl') { // trunks flare into buttresses that are wider than what the body collides with
      let r = c.camR ?? c.r + 0.22; const ox = p.x - c.x, oz = p.z - c.z, A = d.x * d.x + d.z * d.z, B = ox * d.x + oz * d.z, R2 = ox * ox + oz * oz; if (R2 < r * r) r = Math.min(r, c.r + 0.22); const C = R2 - r * r; let t0 = -1e9, t1 = 1e9;
      if (A < 1e-7) { if (C > 0) return max; } else { const D = B * B - A * C; if (D <= 0) return max; const s = Math.sqrt(D); t0 = (-B - s) / A; t1 = (-B + s) / A; }
      const lo = (c.thin ? c.y1 - 0.5 - c.r * 0.18 : c.y0) - 0.15, hi = c.y1 + (c.dome || 0) * 0.6 + 0.2; if (Math.abs(d.y) < 1e-6) { if (p.y < lo || p.y > hi) return max; } else { let a = (lo - p.y) / d.y, b = (hi - p.y) / d.y; if (a > b) { const q = a; a = b; b = q; } t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
      return t1 > t0 && t0 > 0.05 && t0 < max ? t0 : max;
    }
    if (c.type === 'log') return max;
    trig(c); const ex = p.x - c.x, ez = p.z - c.z; let t0 = -1e9, t1 = 1e9;
    for (let a = 0; a < 3; a++) { const o = a === 0 ? ex * c.cs - ez * c.sn : a === 1 ? p.y - c.y : ex * c.sn + ez * c.cs, k = a === 0 ? d.x * c.cs - d.z * c.sn : a === 1 ? d.y : d.x * c.sn + d.z * c.cs, H = (a === 0 ? c.hx : a === 1 ? c.hy : c.hz) + 0.2;
      if (Math.abs(k) < 1e-6) { if (Math.abs(o) > H) return max; } else { let u = (-H - o) / k, w = (H - o) / k; if (u > w) { const q = u; u = w; w = q; } t0 = Math.max(t0, u); t1 = Math.min(t1, w); } }
    return t1 > t0 && t0 > 0.05 && t0 < max ? t0 : max;
  }
  // Bounce caps are chest high and wide: they would trap the boom against his neck. The lens ignores them as walls and rides just over the top; the cap itself opens a window around him (BOUNCE in structures/ground.js). h is his head.
  function lensFloor(h, x, z) {
    let y = -1e9; const l = near(h.x, h.z), dx = x - h.x, dz = z - h.z, L = Math.hypot(dx, dz); if (L < 0.5) return y;
    for (let i = 0; i < l.length; i++) { const c = l[i]; if (!c.bounce || !c.enabled || c.type !== 'cyl') continue; const top = c.y1 + (c.dome || 0); if (h.y > top + 3) continue; const r = c.r + 0.25, ex = c.x - h.x, ez = c.z - h.z, b = (ex * dx + ez * dz) / L, m2 = ex * ex + ez * ez - b * b; if (m2 >= r * r) continue;
      const w = Math.sqrt(r * r - m2), t0 = Math.max(0.35, b - w), t1 = Math.min(L + 0.6, b + w); if (t1 <= t0 || b + w < 0.3) continue; const k = Math.min(1, (t1 - t0) / 1.6), need = top + 0.9; if (need > h.y + 0.1) y = Math.max(y, h.y + 0.1 + (need - h.y - 0.1) * k * k * (3 - 2 * k)); }
    return y; }
  let stamp = 0;
  function camClear(p, d, max, minR = 0, skip = false) { // skip: ignore the slim ones altogether, lensSlip looks after them
    let best = max; stamp++;
    for (let s = 0; s <= 2; s++) { const l = near(p.x + d.x * max * s / 2, p.z + d.z * max * s / 2);
      for (let i = 0; i < l.length; i++) { const c = l[i]; if (c._st === stamp || !c.enabled || c.noCam || c.bounce) continue; c._st = stamp; const slim = c.type === 'cyl' && c.r < minR; if (slim && skip) continue; const t = rayC(c, p, d, max + (slim ? 0.5 : 0)); if (slim && t < max - 1 - c.r) continue; if (t < best) best = t; } }
    if (G.terrain) { let pt = 0; for (let t = 0.5; t < best; t += 0.5) { const y = p.y + d.y * t - 0.3 - G.terrain.height(p.x + d.x * t, p.z + d.z * t); if (y < 0) { let a = pt, b = t; for (let k = 0; k < 6; k++) { const m = (a + b) / 2; if (p.y + d.y * m - 0.3 < G.terrain.height(p.x + d.x * m, p.z + d.z * m)) b = m; else a = m; } best = Math.min(best, a); break; } pt = t; } }
    return Math.max(0.5, best - 0.12);
  }
  // slim things (r < maxR) crossing the segment p..p + d*len: returns how hard and to which side the lens should slide to clear them, -1..1 (+ = increase yaw)
  function dodge(p, d, len, maxR) {
    let best = 0; const h = Math.hypot(d.x, d.z), ux = d.x / Math.max(1e-4, h), uz = d.z / Math.max(1e-4, h), L = len * h, l = near(p.x + d.x * len * 0.5, p.z + d.z * len * 0.5);
    for (let i = 0; i < l.length; i++) { const c = l[i]; if (c.type !== 'cyl' || !c.enabled || c.noCam || c.thin || c.r >= maxR || c.r < 0.25 || c.y1 < p.y - 0.6 || c.y0 > p.y + 1) continue; const x = c.x - p.x, z = c.z - p.z, t = x * ux + z * uz; if (t < 0.5 || t > L + c.r + 0.6) continue;
      const q = x * uz - z * ux, m = c.r + 0.55, w = 1 - Math.abs(q) / m; if (w > Math.abs(best)) best = q > 0 ? -w : w; }
    return best;
  }
  // Things too slim to stop the boom (posts, pillars, stems, crystals) would sweep through the lens as it follows him. Returns the sideways step in metres, + = right of
  // the view, that leaves `gap` of air between the lens at p and every one of them. It grows while they are still ahead, so the lens drifts past like a dolly.
  // fx,fz: flat unit view direction. Which side a post is passed on is decided once and kept until it is gone.
  let slipN = 0; const slipSide = new WeakMap();
  const _r = new THREE.Vector3(); function lensSlip(p, fx, fz, gap) {
    let lo = 0, hi = 0; slipN++; const l = near(p.x, p.z);
    for (let i = 0; i < l.length; i++) {
      const c = l[i]; if (c.type !== 'cyl' || !c.enabled || c.thin || c.r >= 1 && !c.slip || c.y1 < p.y - 0.7 || c.y0 > p.y + 0.6) continue; const x = c.x - p.x, z = c.z - p.z, al = x * fx + z * fz; if (al < -c.r - 0.8 || al > 5.5) continue;
      const lat = -x * fz + z * fx, m = Math.max(c.r * 1.25, c.camR || 0) + gap + c.r * 0.6, a = Math.abs(lat); if (a >= m + 0.5) { slipSide.delete(c); continue; } let q = slipSide.get(c); if (!q) slipSide.set(c, q = { s: 0, n: 0 }); if (!q.s || slipN - q.n > 20 || (lat * q.s > 0.35 && al > 1.8)) { // the near side, unless a wall or a trunk stands there and the other side is open
        const s = lat > 0 ? -1 : 1, n1 = m - a + 0.3, n2 = m + a + 0.3; _r.set(-fz * s, 0, fx * s); q.s = s; if (camClear(p, _r, n1, 0) < n1 - 0.15) { _r.multiplyScalar(-1); if (camClear(p, _r, n2, 0) >= n2 - 0.15) q.s = -s; } } q.n = slipN;
      let k = al > 0 ? Math.min(1, (5.5 - al) / 4) : Math.max(0, 1 + (al + Math.min(0.2, c.r)) / 0.8); k = Math.min(1, k); k = k * k * (3 - 2 * k); const need = (m + lat * q.s) * k; // lat * s < 0 when it already lies on the far side
      if (need <= 0) continue; if (q.s > 0) hi = Math.max(hi, need); else lo = Math.max(lo, need);
    }
    return hi > 0 && lo > 0 ? (hi - lo) * 0.5 : hi - lo;
  }
  G.phys = { add, drop, place, dodge, lensSlip, lensFloor, list, near, groundAt, support, floorY, move, ledge, camClear, topOf, RAD, STEP, STEEP, WADE, rev: 0, lifts: [] };
  return {};
}
