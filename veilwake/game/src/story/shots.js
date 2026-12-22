// Camera rails for every scene. Pure data plus a few live targets, so they can be tuned without touching the story logic.
// Each entry is a function returning {path, look, dur, fov, ease}. Positions are world metres.
import * as THREE from 'three';
export function makeShots(G) {
  const V = () => new THREE.Vector3(), P = G.player, L = G.layout, sm = t => t * t * (3 - 2 * t), hAt = (x, z) => G.terrain?.height(x, z) ?? 0;
  const live = f => { const v = V(); return t => f(v, t) || v; };                  // reusable output vector per rail
  // the follow camera's own resting pose, so a scene can land exactly where play begins
  function follow(out, look) { const C = G.cam, y = C.yaw, cp = Math.cos(C.pitch), h = C.height ?? 1.55, d = C.want ?? 4.6, bx = P.pos.x - Math.cos(y) * C.side, bz = P.pos.z + Math.sin(y) * C.side; out?.set(bx - Math.sin(y) * cp * d, P.pos.y + h + Math.sin(C.pitch) * d, bz - Math.cos(y) * cp * d); look?.set(bx, P.pos.y + h + 0.12, bz); return out || look; }
  const settle = (from, lookFrom, dur, fov = 40) => { const e = V(), l = V(), a = V().fromArray(from), b = V().fromArray(lookFrom); return { path: live((v, t) => v.lerpVectors(a, follow(e, null), t).setY(v.y + Math.sin(t * Math.PI) * 0.3)), look: live((v, t) => v.lerpVectors(b, follow(null, l), t)), dur, fov: [fov, G.cam.fov || 58] }; };
  const nim = () => G.creatures?.nim?.pos, col = () => G.creatures?.colossus, orun = () => G.creatures?.orun;
  const gate = [L.GATE.x, L.GATE.y + 46, L.GATE.z], S = L.SANCTUM, F = L.FINALE_SPOT;
  const headV = V(), head = () => { const c = col(); return c?.headPos && c.headPos.y > S.y + 6 ? headV.copy(c.headPos) : headV.set(0, S.y + 52, -640); };
  const handV = V(), hand = () => { const c = col(); return c?.handPos && c.handPos.y > S.y - 30 ? handV.copy(c.handPos) : handV.set(0, S.y + 16, -585); };
  let w = 0; // slow handheld sway for long holds
  const sway = (v, k = 0.1) => { w = G.time; v.x += Math.sin(w * 0.31) * k; v.y += Math.sin(w * 0.43 + 1) * k * 0.7; return v; };
  return {
    follow, settle, head, hand,
    title: () => ({ path: live((v) => { const a = G.time * 0.034; v.set(Math.sin(a) * 26 + 6, 4.5 + Math.sin(a * 1.7) * 1.8, -206 + Math.cos(a) * 12); }), look: live(v => { const a = G.time * 0.034; v.set(Math.sin(a) * -10, 13, -400); }), dur: 1e7, fov: 46 }),
    // --- intro
    stars: () => ({ path: [[0, 96, -470], [0, 88, -482]], look: [[-30, 330, -640], [0, 190, -660]], dur: 9, fov: [50, 42] }),
    gateSil: () => ({ path: [[-84, 34, -558], [-50, 46, -570]], look: [[4, 98, -660], [0, 92, -660]], dur: 6, fov: [52, 46] }),
    canopy: () => ({ path: [[-26, 34, -96], [-16, 19, -76], [-7, 6, -58], [-5.5, 2.6, -46]], look: [[0, 6, -60], [-2, 5, -46], [-6, 3, -34], [-6, 2.2, -28]], dur: 12, fov: [52, 48] }),
    lantern: () => { const [x, z] = L.LANTERNS[1] || [2, -24], y = hAt(x, z); return { path: [[x - 3.4, y + 1.5, z - 3.6], [x - 2.7, y + 2, z - 2.9]], look: [[x, y + 1.8, z], [x, y + 2.15, z]], dur: 5.5, fov: [36, 32] }; },
    wake: () => { const { x, y, z } = P.pos; return { path: [[x + 1.5, y + 0.24, z - 2.1], [x + 1.2, y + 0.42, z - 1.9]], look: [[x + 0.1, y + 0.45, z], [x, y + 0.75, z]], dur: 6, fov: [32, 30] }; },
    rise: () => { const { x, y, z } = P.pos; return { path: [[x + 2.4, y + 0.7, z - 2.6], [x + 3.4, y + 1.5, z + 0.4], [x + 1.9, y + 2.3, z + 3.6]], look: [[x, y + 1.1, z], [x, y + 1.4, z - 0.6], [x, y + 1.7, z - 3]], dur: 6, fov: [36, 48] }; },
    // --- Nim
    nimSee: () => { const n = nim() || { x: L.NIM_SPOT.x, y: hAt(L.NIM_SPOT.x, L.NIM_SPOT.z) + 0.9, z: L.NIM_SPOT.z }, dx = P.pos.x - n.x, dz = P.pos.z - n.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; return { path: [[n.x + ux * 4.6 - uz * 1.6, n.y + 0.9, n.z + uz * 4.6 + ux * 1.6], [n.x + ux * 3 - uz * 0.8, n.y + 0.5, n.z + uz * 3 + ux * 0.8]], look: live(v => v.copy(nim() || n)), dur: 6, fov: [42, 34] }; },
    nimCalm: () => { const n = nim() || P.pos, dx = n.x - P.pos.x, dz = n.z - P.pos.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; return { path: live((v, t) => sway(v.set(P.pos.x + ux * 0.9 - uz * (3.4 - t * 0.5), P.pos.y + 1.15 + t * 0.2, P.pos.z + uz * 0.9 + ux * (3.4 - t * 0.5)), 0.03)), look: live(v => { const m = nim() || P.pos; v.set((m.x + P.pos.x) / 2, P.pos.y + 1.25, (m.z + P.pos.z) / 2); }), dur: 7, fov: [40, 36] }; },
    // --- fen
    reveal: () => ({ path: [[2.6, hAt(0, -169) + 2.2, -165.5], [1.8, 1.5, -174], [0, 7, -186], [-4, 15, -200]], look: [[0, 1.5, -190], [0, 3, -230], [0, 14, -340], [0, 34, -520]], dur: 12, fov: [44, 60] }),
    manta: () => ({ path: [[-10, -2.2, -214], [-4, -1.6, -224]], look: live((v, t) => { const e = sm(t); v.set(-26 + 46 * e, 14 + 8 * Math.sin(t * 3.14), -282 - 10 * e); }), dur: 7, fov: [56, 50] }),
    water: i => { const s = L.STONES[i], k = Math.hypot(s.x, s.z + 280) || 1, ux = -s.x / k, uz = -(s.z + 280) / k, x = s.x + ux * 16, z = s.z + uz * 16; return { path: [[x, -3.9, z], [x + ux * 12, -2.6, z + uz * 12], [x + ux * 24, 1.5, z + uz * 24]], look: [[x + ux * 30, -5.5, z + uz * 30], [x + ux * 50, -4.5, z + uz * 50], [0, 1, -352]], dur: 6, fov: [50, 60] }; },
    dive: () => ({ path: [[4, -3.2, -258], [0, -2.4, -266]], look: [[8, 24, -290], [-6, 8, -306]], dur: 6.2, fov: [54, 62] }),
    column: () => ({ path: [[17, -2, -326], [11, 3, -322]], look: [[0, -4, -352], [0, 24, -352]], dur: 6.4, fov: [44, 60] }),
    // --- isles
    isles: () => ({ path: [[-4, 18, -352], [-22, 24, -368], [-36, 36, -392]], look: [[2, 20, -400], [0, 34, -440], [2, 58, -520]], dur: 7.5, fov: [52, 58] }),
    // --- turning ground
    circle: () => ({ path: [[15, S.y + 1.1, S.z + 23], [6, S.y + 3.4, S.z + 19], [-8, S.y + 7.5, S.z + 15]], look: [[0, S.y + 2, S.z - 2], [0, S.y + 2.2, S.z - 2], [0, S.y + 6, S.z - 30]], dur: 9, fov: [38, 52] }),
    orunStop: () => ({ path: [[-3.2, S.y + 0.7, S.z + 3.2], [-2.2, S.y + 1.3, S.z + 2]], look: [[0, S.y + 1.3, S.z - 2], [0, S.y + 1.55, S.z - 2]], dur: 6, fov: [40, 32] }),
    // side: 0 on Orun over the hero's shoulder, 1 on the hero, 2 a slow two-shot
    talk: side => { const o = orun()?.pos || { x: L.ORUN_SPOT.x, y: S.y, z: L.ORUN_SPOT.z }, p = P.pos, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, rx = -uz, rz = ux, y = S.y + 1.55;
      if (side === 1) return { path: [[o.x + ux * 0.7 + rx * 1, y + 0.1, o.z + uz * 0.7 + rz * 1], [o.x + ux * 1 + rx * 0.9, y + 0.05, o.z + uz * 1 + rz * 0.9]], look: [[p.x, y - 0.02, p.z], [p.x, y, p.z]], dur: 9, fov: [30, 27], ease: 'lin' };
      if (side === 2) return { path: [[o.x + ux * d / 2 + rx * 6.5, y - 0.5, o.z + uz * d / 2 + rz * 6.5], [o.x + ux * d / 2 + rx * 5.4, y - 0.3, o.z + uz * d / 2 + rz * 5.4]], look: [[o.x + ux * d / 2, y - 0.1, o.z + uz * d / 2]], dur: 14, fov: [34, 32], ease: 'lin' };
      return { path: [[p.x + ux * 0.9 + rx * 0.75, y + 0.18, p.z + uz * 0.9 + rz * 0.75], [p.x + ux * 0.5 + rx * 0.7, y + 0.12, p.z + uz * 0.5 + rz * 0.7]], look: [[o.x, y + 0.02, o.z], [o.x, y + 0.06, o.z]], dur: 14, fov: [32, 27], ease: 'lin' }; },
    // --- finale
    edge: () => ({ path: [[F.x + 3.4, S.y + 0.9, F.z + 8], [F.x + 1.4, S.y + 1.9, F.z + 6.2]], look: [[0, S.y + 6, -640], [0, S.y + 30, -660]], dur: 8, fov: [46, 58] }),
    emerge: () => ({ path: [[-58, S.y - 6, -556], [-40, S.y + 4, -550]], look: [[0, S.y + 14, -640], [0, S.y + 26, -630]], dur: 9, fov: [48, 56] }),
    face: () => ({ path: live((v, t) => sway(v.set(F.x + 1.7 - t * 0.5, S.y + 1.1, F.z + 4.8 - t * 0.6), 0.04)), look: live((v, t) => v.set(0, S.y + 8, -620).lerp(head(), Math.min(1, 0.25 + sm(t) * 0.75)).setY(v.y * 0.92 + S.y * 0.08)), dur: 9, fov: [50, 56] }),
    answer: () => ({ path: live(v => sway(v.set(F.x + 1.15, S.y + 1.35, F.z + 4.1), 0.05)), look: live(v => { const h = head(); v.set(h.x * 0.6, S.y + (h.y - S.y) * 0.55, h.z); }), dur: 1e6, fov: 58 }),
    reunite: () => { const s = V().set(F.x, S.y + 2.4, F.z - 1.5); return { path: [[F.x - 2.6, S.y + 1.5, F.z + 2.4], [F.x - 3.2, S.y + 3.2, F.z + 3]], look: live((v, t) => { const n = nim(); if (n) s.lerp(n, 0.06); v.copy(s); }), dur: 9, fov: [38, 44] }; },
    kneel: () => ({ path: [[14, S.y + 1.4, F.z + 14], [9, S.y + 2.6, F.z + 11]], look: live((v, t) => { const h = head(); v.set(h.x * 0.5, S.y + Math.max(4, (h.y - S.y) * 0.5), (h.z + F.z) / 2 - 10); }), dur: 9, fov: [52, 58] }),
    last: () => ({ path: [[-10, S.y + 5, F.z + 30], [-26, S.y + 18, F.z + 56], [-44, S.y + 34, F.z + 92]], look: [[0, S.y + 20, -620], [0, S.y + 22, -630], [0, S.y + 24, -640]], dur: 16, fov: [46, 52] }),
    drift: () => ({ path: live(v => { const a = G.time * 0.05; v.set(-44 + Math.sin(a) * 9, S.y + 34 + Math.sin(a * 1.3) * 3, F.z + 92); }), look: [[0, S.y + 24, -640]], dur: 1e7, fov: 52 }),
  };
}
