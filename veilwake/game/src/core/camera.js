// Follow camera + cinematic shots.
import * as THREE from 'three';
import { clamp, lerp } from './noise.js';
export async function init(G) {
  const cam = G.camera, tgt = new THREE.Vector3(), pos = new THREE.Vector3(), d = new THREE.Vector3(), look = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const C = G.cam = { yaw: Math.PI, pitch: 0.16, dist: 4.6, want: 4.6, fov: 58, shake: 0, shotState: null, idle: 0, sens: 0.0042, side: 0.35, height: 1.55,
    snap() { const p = G.player.pos; tgt.set(p.x, p.y + C.height, p.z); C.dist = C.want; },
    // rail: shot({path:[[x,y,z],...], look:[[x,y,z],...] , dur, fov:[a,b], ease, hold}) => Promise. positions/looks may be functions (t)=>Vector3
    shot(s) { return new Promise(res => { C.shotState = { ...s, t: 0, res }; }); },
    cut() { const s = C.shotState; C.shotState = null; s?.res?.(); C.snap(); },
  };
  const spline = (pts, t, out) => { if (typeof pts === 'function') return out.copy(pts(t)); if (pts.length === 1) return out.fromArray(pts[0]); const n = pts.length - 1, u = clamp(t) * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, P = j => pts[clamp(j, 0, n)]; for (let q = 0; q < 3; q++) { const p0 = P(i - 1)[q], p1 = P(i)[q], p2 = P(i + 1)[q], p3 = P(i + 2)[q]; out.setComponent(q, 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f)); } return out; };
  function lateUpdate(dt) {
    const s = C.shotState;
    if (s) {
      s.t += dt; const raw = clamp(s.t / s.dur), t = s.ease === 'lin' ? raw : raw * raw * (3 - 2 * raw); spline(s.path, t, pos); spline(s.look, t, look); cam.position.copy(pos); cam.lookAt(look);
      const f = Array.isArray(s.fov) ? lerp(s.fov[0], s.fov[1], t) : s.fov || C.fov; setFov(f); shake(dt); if (s.t >= s.dur + (s.hold || 0)) { C.shotState = null; s.res(); if (!C.shotState) C.snap(); } return;
    }
    const P = G.player; if (!P) return; const I = G.input;
    C.yaw -= I.look.dx * C.sens; C.pitch = clamp(C.pitch + I.look.dy * C.sens * 0.8, -0.5, 1.15); C.idle = I.look.dx || I.look.dy ? 0 : C.idle + dt;
    const sp = Math.hypot(P.vel.x, P.vel.z);
    if (C.idle > 1.1 && sp > 2.5) { const want = Math.atan2(-P.vel.x, -P.vel.z) + Math.PI; let dy = ((want - C.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; if (Math.abs(dy) < 2.2) C.yaw += dy * Math.min(1, dt * 0.9); C.pitch += (0.17 - C.pitch) * Math.min(1, dt * 0.5); }
    const k = 1 - Math.exp(-dt * 12), ky = 1 - Math.exp(-dt * (P.grounded ? 9 : 6)); a.set(P.pos.x, P.pos.y + C.height, P.pos.z);
    tgt.x += (a.x - tgt.x) * k; tgt.z += (a.z - tgt.z) * k; tgt.y += (a.y - tgt.y) * ky; if (tgt.distanceToSquared(a) > 60) tgt.copy(a);
    const cp = Math.cos(C.pitch); d.set(-Math.sin(C.yaw) * cp, Math.sin(C.pitch), -Math.cos(C.yaw) * cp);
    b.set(tgt.x + Math.cos(C.yaw) * -C.side, tgt.y, tgt.z + Math.sin(C.yaw) * C.side);
    const free = G.phys.camClear(b, d, C.want); C.dist += (free - C.dist) * (free < C.dist ? 1 - Math.exp(-dt * 22) : 1 - Math.exp(-dt * 3));
    cam.position.copy(b).addScaledVector(d, C.dist); if (G.terrain) { const ty = G.terrain.height(cam.position.x, cam.position.z) + 0.3; if (cam.position.y < ty) cam.position.y = ty; }
    cam.lookAt(b.x, b.y + 0.12, b.z); setFov(C.fov + clamp(sp - 6, 0, 6) * 0.9); shake(dt);
  }
  const setFov = f => { f = lerp(cam.fov, f, 0.15); if (Math.abs(f - cam.fov) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); } };
  const shake = dt => { if (C.shake > 0.001) { const t = G.time * 31, s = C.shake * 0.12; cam.position.x += Math.sin(t) * s * 0.6; cam.position.y += Math.sin(t * 1.3 + 2) * s; cam.rotateZ(Math.sin(t * 0.9) * s * 0.15); C.shake *= Math.exp(-dt * 1.6); } };
  // yaw convention: camera looks along (sin yaw, cos yaw). yaw = PI looks toward -Z
  return { lateUpdate };
}
