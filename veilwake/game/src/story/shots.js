// Camera rails for every scene. Pure data plus a few live targets, so they can be tuned without touching the story logic.
// Each entry is a function returning {path, look, dur, fov, ease}. Positions are world metres.
import * as THREE from 'three';
export function makeShots(G) {
  const V = () => new THREE.Vector3(), P = G.player, L = G.layout, sm = t => t * t * (3 - 2 * t), hAt = (x, z) => G.terrain?.height(x, z) ?? 0;
  const live = f => { const v = V(); return t => f(v, t) || v; };                  // reusable output vector per rail
  const nim = () => G.creatures?.nim?.pos, col = () => G.creatures?.colossus, orun = () => G.creatures?.orun;
  const gate = [L.GATE.x, L.GATE.y + 46, L.GATE.z], S = L.SANCTUM, F = L.FINALE_SPOT;
  const headV = V(), head = () => { const c = col(); return c?.headPos && c.headPos.y > S.y + 6 ? headV.copy(c.headPos) : headV.set(0, S.y + 52, -640); };
  const handV = V(), hand = () => { const c = col(); return c?.handPos && c.handPos.y > S.y - 30 ? handV.copy(c.handPos) : handV.set(0, S.y + 16, -585); };
  let w = 0; // slow handheld sway for long holds
  const sway = (v, k = 0.1) => { w = G.time; v.x += Math.sin(w * 0.31) * k; v.y += Math.sin(w * 0.43 + 1) * k * 0.7; return v; };
  // pick whichever side of a subject has the clearer view, so no trunk or root fills the frame
  const side = (c, u, dist, rise) => { let best = 1, bd = -1; for (const q of [1, -1]) { const d = V().set(u.x * 0.55 - u.z * q, rise, u.z * 0.55 + u.x * q).normalize(), f = G.phys?.camClear?.(c, d, dist, 0) ?? dist; if (f > bd + 0.3) { bd = f; best = q; } } return best; };
  return {
    head, hand,
    title: () => ({ path: live((v) => { const a = G.time * 0.034; v.set(Math.sin(a) * 26 + 6, 4.5 + Math.sin(a * 1.7) * 1.8, -206 + Math.cos(a) * 12); }), look: live(v => { const a = G.time * 0.034; v.set(Math.sin(a) * -10, 13, -400); }), dur: 1e7, fov: 46 }),
    // --- intro
    stars: () => ({ path: [[0, 96, -470], [0, 88, -482]], look: [[-30, 330, -640], [0, 190, -660]], dur: 9, fov: [50, 42] }),
    gateSil: () => ({ path: [[-84, 34, -558], [-50, 46, -570]], look: [[4, 98, -660], [0, 92, -660]], dur: 6, fov: [52, 46] }),
    // over the crowns toward the trembling horizon, sinking; a blink of dark; then down out of the leaves to the forest floor
    canopy: () => ({ path: [[-4, 47, 46], [-1, 41.5, 18], [0, 38, 2]], look: [[2, 45, -60], [1, 38, -50], [1, 18, -20]], dur: 5.6, fov: [54, 50], ease: 'lin' }),
    under: () => ({ path: [[1.4, 8.5, 3.5], [1.5, 4.6, -1], [1.7, 2.3, -9], [1.8, 2, -14]], look: [[1.5, 3, -14], [1.7, 2.2, -20], [2, 2.1, -26], [2.3, 2.1, -28]], dur: 6, fov: [56, 46], ease: 'out' }),
    lantern: () => { const [x, z] = L.LANTERNS[1] || [2, -24], y = hAt(x, z); return { path: [[x - 3.4, y + 1.5, z - 3.6], [x - 2.7, y + 2, z - 2.9]], look: [[x, y + 1.8, z], [x, y + 2.15, z]], dur: 5.5, fov: [36, 32] }; },
    wake: () => { const { x, y, z } = P.pos; return { path: [[x + 1.25, y + 0.28, z - 1.9], [x + 0.95, y + 0.5, z - 1.75]], look: [[x + 0.05, y + 0.92, z], [x, y + 1.02, z]], dur: 6, fov: [46, 40] }; },
    rise: () => { const { x, y, z } = P.pos; return { path: [[x + 1.9, y + 0.7, z - 2.3], [x + 2.8, y + 1.35, z - 0.2], [x + 2.2, y + 2, z + 2.6], [x + 0.9, y + 2.5, z + 4.6]], look: [[x, y + 0.9, z], [x, y + 1.4, z - 0.4], [x + 0.2, y + 1.7, z - 1.6], [x + 0.5, y + 2, z - 5]], dur: 6.5, fov: [40, 54] }; },
    // --- Nim
    // from his side of the root: the small thing trembling close to us, the stranger beyond
    nimSee: () => { const n = nim() || { x: L.NIM_SPOT.x, y: hAt(L.NIM_SPOT.x, L.NIM_SPOT.z) + 0.9, z: L.NIM_SPOT.z }, dx = P.pos.x - n.x, dz = P.pos.z - n.z, d = Math.hypot(dx, dz) || 1, u = V().set(dx / d, 0, dz / d), q = side(V().set(n.x, n.y + 0.4, n.z), V().copy(u).negate(), 3, 0.2) * -1, at = (f, s, h) => [n.x + u.x * f - u.z * s * q, n.y + h, n.z + u.z * f + u.x * s * q], l = V().copy(n);
      return { path: [at(-1.9, 2.7, 0.7), at(-1.2, 2.1, 0.35)], look: live(v => { l.lerp(nim() || n, 0.08); v.set(l.x + u.x * 0.7, l.y + 0.02, l.z + u.z * 0.7); }), dur: 7, fov: [44, 34] }; },
    nimCalm: () => { const n = nim() || P.pos, f = P.facing, u = V().set(Math.sin(f), 0, Math.cos(f)), c = V().set(P.pos.x, P.pos.y + 1.4, P.pos.z), q = side(c, u, 4, 0.15), l = V().set((n.x + c.x) / 2, c.y, (n.z + c.z) / 2);
      return { path: live((v, t) => { const a = 1.5 - t * 0.5, r = 2.9 - t * 0.45; sway(v.set(c.x + (u.x * a - u.z * q) * r * 0.8, c.y + 0.05 + t * 0.15, c.z + (u.z * a + u.x * q) * r * 0.8), 0.02); }), look: live(v => { const m = nim() || c; l.lerp(v.set(c.x * 0.6 + m.x * 0.4, c.y + 0.1, c.z * 0.6 + m.z * 0.4), 0.05); v.copy(l); }), dur: 7, fov: [38, 32] }; },
    // --- fen
    reveal: () => ({ path: [[2.6, hAt(0, -169) + 2.2, -165.5], [1.8, 1.5, -174], [0, 7, -186], [-4, 15, -200]], look: [[0, 1.5, -190], [0, 3, -230], [0, 14, -340], [0, 34, -520]], dur: 12, fov: [44, 60] }),
    // low behind the hero while a sky-grazer passes over his head and out across the fen (creatures.flyover takes 12 s)
    manta: () => { const { x, y, z } = P.pos; return { path: [[x - 1.7, y + 0.5, z + 3.4], [x - 1.2, y + 1.1, z + 2.4]], look: [[x + 0.6, y + 7.5, z - 9], [x + 2, y + 9, z - 26], [x + 7, y + 10, z - 48], [x + 9, y + 6, z - 70]], dur: 8, fov: [62, 54], ease: 'soft' }; },
    water: i => { // over the open water from the stone toward the middle of the fen, on whichever line has the longest clear view
      const s = L.STONES[i], a0 = Math.atan2(-s.x, -(s.z + 285)); let best = a0, bd = -1; for (const o of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9]) { const a = a0 + o, d = V().set(Math.sin(a), 0.03, Math.cos(a)), f = [-1.6, 0, 1.6].reduce((m, w) => Math.min(m, G.phys?.camClear?.(V().set(s.x + d.x * 13 + d.z * w, -3.2, s.z + d.z * 13 - d.x * w), d, 45, 0) ?? 45), 45) - Math.abs(o) * 6; if (f > bd) { bd = f; best = a; } }
      const ux = Math.sin(best), uz = Math.cos(best), x = s.x + ux * 13, z = s.z + uz * 13, r = Math.min(20, Math.max(5, bd * 0.6));
      return { path: [[x, -3.6, z], [x + ux * r * 0.5, -2.4, z + uz * r * 0.5], [x + ux * r, 1.5, z + uz * r]], look: [[x + ux * 30, -5, z + uz * 30], [x + ux * 50, -3.5, z + uz * 50], [x * 0.3, 3, -340]], dur: 6, fov: [50, 60] }; },
    dive: () => ({ path: [[4, -3.2, -258], [0, -2.4, -266]], look: [[8, 24, -290], [-6, 8, -306]], dur: 6.2, fov: [54, 62] }),
    column: () => ({ path: [[17, -2, -326], [11, 3, -322]], look: [[0, -4, -352], [0, 24, -352]], dur: 6.4, fov: [44, 60] }),
    // --- isles
    isles: () => ({ path: [[-4, 18, -352], [-22, 24, -368], [-36, 36, -392]], look: [[2, 20, -400], [0, 34, -440], [2, 58, -520]], dur: 7.5, fov: [52, 58] }),
    // --- turning ground
    circle: () => ({ path: [[15, S.y + 1.1, S.z + 23], [6, S.y + 3.4, S.z + 19], [-8, S.y + 7.5, S.z + 15]], look: [[0, S.y + 2, S.z - 2], [0, S.y + 2.2, S.z - 2], [0, S.y + 6, S.z - 30]], dur: 9, fov: [38, 52] }),
    orunStop: () => ({ path: [[-3.2, S.y + 0.7, S.z + 3.2], [-2.2, S.y + 1.3, S.z + 2]], look: [[0, S.y + 1.3, S.z - 2], [0, S.y + 1.55, S.z - 2]], dur: 6, fov: [40, 32] }),
    // side: 0 on Orun over the hero's shoulder, 1 on the hero, 2 a slow two-shot
    talk: side => { const o = orun()?.pos || { x: L.ORUN_SPOT.x, y: S.y, z: L.ORUN_SPOT.z }, p = P.pos, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, rx = -uz, rz = ux, y = S.y + 1.55;
      if (side === 1) return { path: [[o.x + ux * 0.7 + rx * 1, y + 0.1, o.z + uz * 0.7 + rz * 1], [o.x + ux * 1 + rx * 0.9, y + 0.05, o.z + uz * 1 + rz * 0.9]], look: [[p.x, y - 0.12, p.z], [p.x, y - 0.1, p.z]], dur: 9, fov: [30, 27], ease: 'lin' };
      if (side === 2) return { path: [[o.x + ux * d / 2 + rx * 6.5, y - 0.5, o.z + uz * d / 2 + rz * 6.5], [o.x + ux * d / 2 + rx * 5.4, y - 0.3, o.z + uz * d / 2 + rz * 5.4]], look: [[o.x + ux * d / 2, y - 0.1, o.z + uz * d / 2]], dur: 4, fov: [34, 32], ease: 'lin' };
      return { path: [[p.x + ux * 0.9 + rx * 0.75, y + 0.18, p.z + uz * 0.9 + rz * 0.75], [p.x + ux * 0.5 + rx * 0.7, y + 0.12, p.z + uz * 0.5 + rz * 0.7]], look: [[o.x, y - 0.24, o.z], [o.x, y - 0.18, o.z]], dur: 4, fov: [32, 27], ease: 'lin' }; },
    // --- finale
    edge: () => ({ path: [[F.x + 3.4, S.y + 0.9, F.z + 8], [F.x + 1.4, S.y + 1.9, F.z + 6.2]], look: [[0, S.y + 6, -640], [0, S.y + 30, -660]], dur: 9, fov: [46, 58] }),
    emerge: () => ({ path: [[-58, S.y - 6, -556], [-40, S.y + 4, -550]], look: [[0, S.y + 14, -640], [0, S.y + 26, -630]], dur: 11, fov: [48, 56] }),
    face: () => ({ path: live((v, t) => sway(v.set(F.x + 1.7 - t * 0.5, S.y + 1.1, F.z + 4.8 - t * 0.6), 0.04)), look: live((v, t) => v.set(0, S.y + 8, -620).lerp(head(), Math.min(1, 0.25 + sm(t) * 0.75)).setY(v.y * 0.92 + S.y * 0.08)), dur: 9, fov: [50, 56] }),
    answer: () => ({ path: live(v => sway(v.set(F.x + 1.15, S.y + 1.35, F.z + 4.1), 0.05)), look: live(v => { const h = head(); v.set(h.x * 0.6, S.y + (h.y - S.y) * 0.55, h.z); }), dur: 1e6, fov: 58 }),
    // the great hand comes to rest beyond the edge at about (-6.7, S.y + 3.4, F.z - 20); Nim circles it, the bowed head behind
    reunite: () => { const s = V().set(F.x - 4, S.y + 3.6, F.z - 19); return { path: [[F.x + 2.2, S.y + 1.8, F.z + 3.8], [F.x + 1.3, S.y + 2.1, F.z + 0.6], [F.x - 0.8, S.y + 3.6, F.z - 9]], look: live(v => { const n = nim(); if (n && Math.hypot(n.x + 6.7, n.z - F.z + 20) < 9) s.lerp(v.set(n.x * 0.7 - 1.2, Math.max(S.y + 2.8, n.y * 0.62 + (S.y + 2.8) * 0.38), n.z), 0.03); v.copy(s); }), dur: 9, fov: [44, 30] }; },
    // the answer to it all, on his face
    hero: () => ({ path: live((v, t) => sway(v.set(F.x - 1.75 + t * 0.35, S.y + 1.5, F.z - 3.1 + t * 0.5), 0.02)), look: [[F.x + 0.25, S.y + 1.5, F.z], [F.x + 0.2, S.y + 1.56, F.z]], dur: 5, fov: [36, 32] }),
    kneel: () => ({ path: [[F.x + 2.5, S.y + 0.5, F.z + 3.4], [F.x + 1.7, S.y + 1.1, F.z + 5.4]], look: live((v, t) => { const h = head(); v.set(h.x * 0.5, S.y + Math.max(4, (h.y - S.y) * 0.5), (h.z + F.z) / 2 - 10); }), dur: 9, fov: [56, 60] }),
    last: () => ({ path: [[-10, S.y + 5, F.z + 30], [-26, S.y + 18, F.z + 56], [-44, S.y + 34, F.z + 92]], look: [[0, S.y + 20, -620], [0, S.y + 22, -630], [0, S.y + 24, -640]], dur: 16, fov: [46, 52] }),
    drift: () => ({ path: live(v => { const a = G.time * 0.05; v.set(-44 + Math.sin(a) * 9, S.y + 34 + Math.sin(a * 1.3) * 3, F.z + 92); }), look: [[0, S.y + 24, -640]], dur: 1e7, fov: 52 }),
  };
}
