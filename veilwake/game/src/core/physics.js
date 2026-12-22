// Analytic colliders + character mover. Colliders:
// {type:'cyl', x,z,r, y0,y1, top:'flat'|'dome'|'none', dome:h, bounce:power, surface:'stone'|'shroom'|'wood'|..., enabled:true}
//   cylinder, solid on its sides between y0..y1, walkable on top (dome adds h*(1-(d/r)^2)). thin:true => only the top is solid from above (one-way platform)
// {type:'box', x,y,z, hx,hy,hz, yaw, surface}  oriented box (yaw only), walkable top
// {type:'log', x,z,y, len,r,yaw, surface}      horizontal cylinder (walk over it)
import * as THREE from 'three';
const RAD = 0.38, STEP = 0.55;
export async function init(G) {
  const list = [], grid = new Map(), CELL = 16;
  const key = (i, j) => i * 100003 + j;
  function add(c) {
    c.enabled ??= true; list.push(c);
    const R = c.type === 'cyl' ? c.r : c.type === 'box' ? Math.hypot(c.hx, c.hz) : c.len / 2 + c.r; c.R = R + 1;
    for (let i = Math.floor((c.x - c.R) / CELL); i <= Math.floor((c.x + c.R) / CELL); i++) for (let j = Math.floor((c.z - c.R) / CELL); j <= Math.floor((c.z + c.R) / CELL); j++) { const k = key(i, j); (grid.get(k) || grid.set(k, []).get(k)).push(c); }
    return c;
  }
  const EMPTY = [];
  const near = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;
  function topOf(c, x, z) { // walkable height of a collider at x,z or -Infinity
    if (!c.enabled) return -Infinity;
    if (c.type === 'cyl') { if (c.top === 'none') return -Infinity; const d2 = (x - c.x) ** 2 + (z - c.z) ** 2; if (d2 > (c.r + 0.12) ** 2) return -Infinity; return c.y1 + (c.dome ? c.dome * (1 - Math.min(1, d2 / (c.r * c.r))) : 0); }
    const s = Math.sin(c.yaw || 0), k = Math.cos(c.yaw || 0), dx = x - c.x, dz = z - c.z, lx = dx * k - dz * s, lz = dx * s + dz * k;
    if (c.type === 'box') return Math.abs(lx) <= c.hx + 0.1 && Math.abs(lz) <= c.hz + 0.1 ? c.y + c.hy : -Infinity;
    if (Math.abs(lx) > c.len / 2 || Math.abs(lz) > c.r) return -Infinity; // log: axis along local x
    return c.y + Math.sqrt(Math.max(0, c.r * c.r - lz * lz));
  }
  const hit = { y: 0, c: null };
  function groundAt(x, z, maxY = 1e9) { // highest support not above maxY
    let y = G.terrain ? G.terrain.height(x, z) : 0, c0 = null; if (y > maxY + 1.2) y = Math.min(y, y);
    for (const c of near(x, z)) { const t = topOf(c, x, z); if (t > y && t <= maxY) { y = t; c0 = c; } }
    hit.y = y; hit.c = c0; return hit;
  }
  // body: {pos (feet), vel, grounded, ground, surface, height}
  function move(b, dt) {
    const steps = Math.max(1, Math.ceil(b.vel.length() * dt / 0.3)), h = dt / steps; b.hitWall = false; const wasG = b.grounded;
    for (let s = 0; s < steps; s++) {
      const oy = b.pos.y; b.pos.addScaledVector(b.vel, h);
      for (const c of near(b.pos.x, b.pos.z)) { // side push-out
        if (!c.enabled || c.thin) continue;
        if (c.type === 'cyl') {
          const dx = b.pos.x - c.x, dz = b.pos.z - c.z, d = Math.hypot(dx, dz), m = c.r + RAD;
          if (d < m && b.pos.y < c.y1 - STEP + (c.dome || 0) * 0 && b.pos.y + 1.7 > c.y0) { const n = d > 1e-4 ? 1 / d : 0, nx = dx * n, nz = dz * n; b.pos.x = c.x + nx * m; b.pos.z = c.z + nz * m; const vn = b.vel.x * nx + b.vel.z * nz; if (vn < 0) { b.vel.x -= vn * nx; b.vel.z -= vn * nz; } b.hitWall = true; }
        } else if (c.type === 'box') {
          if (b.pos.y >= c.y + c.hy - STEP || b.pos.y + 1.7 < c.y - c.hy) continue;
          const sn = Math.sin(c.yaw || 0), k = Math.cos(c.yaw || 0), dx = b.pos.x - c.x, dz = b.pos.z - c.z; let lx = dx * k - dz * sn, lz = dx * sn + dz * k;
          const px = c.hx + RAD - Math.abs(lx), pz = c.hz + RAD - Math.abs(lz);
          if (px > 0 && pz > 0) { if (px < pz) lx += Math.sign(lx || 1) * px; else lz += Math.sign(lz || 1) * pz; b.pos.x = c.x + lx * k + lz * sn; b.pos.z = c.z - lx * sn + lz * k; b.hitWall = true; }
        }
      }
      // steep terrain blocks when walking uphill
      if (G.terrain) { const n = G.terrain.normal(b.pos.x, b.pos.z, _n), ty = G.terrain.height(b.pos.x, b.pos.z); if (n.y < 0.62 && b.pos.y < ty + 0.3) { const l = Math.hypot(n.x, n.z) || 1, nx = n.x / l, nz = n.z / l, vn = b.vel.x * nx + b.vel.z * nz; if (vn < 0) { b.pos.x -= b.vel.x * h; b.pos.z -= b.vel.z * h; b.vel.x -= vn * nx; b.vel.z -= vn * nz; b.pos.x += b.vel.x * h + nx * 0.02; b.pos.z += b.vel.z * h + nz * 0.02; } } }
      const g = groundAt(b.pos.x, b.pos.z, Math.max(oy, b.pos.y) + STEP);
      if (b.vel.y <= 0.01 && b.pos.y <= g.y + (wasG && b.vel.y > -6 ? 0.45 : 0.02)) { b.impact = b.grounded ? 0 : -b.vel.y; b.pos.y = g.y; b.vel.y = 0; b.grounded = true; b.ground = g.c; b.surface = g.c ? g.c.surface || 'stone' : 'ground'; }
      else { b.grounded = false; b.ground = null; }
      if (G.terrain) { const ty = G.terrain.height(b.pos.x, b.pos.z); if (b.pos.y < ty && ty > -30) { b.pos.y = ty; if (b.vel.y < 0) b.vel.y = 0; b.grounded = true; } }
    }
  }
  const _n = new THREE.Vector3();
  // cheap camera ray: returns shortest free distance from p along dir (unit) up to max
  function camClear(p, d, max) {
    for (let t = 0.6; t < max; t += 0.45) { const x = p.x + d.x * t, y = p.y + d.y * t, z = p.z + d.z * t; if (G.terrain && y < G.terrain.height(x, z) + 0.35) return t - 0.4;
      for (const c of near(x, z)) { if (!c.enabled || c.noCam) continue; if (c.type === 'cyl') { if (c.thin) continue; const r = c.r + 0.25; if (y > c.y0 && y < c.y1 + 0.2 && (x - c.x) ** 2 + (z - c.z) ** 2 < r * r) return Math.max(0.8, t - 0.5); } else if (c.type === 'box' && Math.abs(y - c.y) < c.hy && topOf(c, x, z) > -Infinity) return Math.max(0.8, t - 0.5); } }
    return max;
  }
  G.phys = { add, list, near, groundAt, move, camClear, topOf, RAD };
  return {};
}
