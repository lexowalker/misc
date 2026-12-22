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
  // ---- portraits. Everything is measured from the real head bone, so the lens always finds the face whatever pose he is in.
  const hb = V(), heroHead = v => { const b = P.bones?.head; if (b) { b.getWorldPosition(v); if (v.distanceTo(P.pos) < 2.6) return v.setY(v.y + 0.1); } return v.set(P.pos.x, P.pos.y + 1.68, P.pos.z); };
  const sageHead = v => { const o = orun(); return o?.headPos ? v.copy(o.headPos) : v.set(L.ORUN_SPOT.x, S.y + 1.62, L.ORUN_SPOT.z); };
  // az: angle off his nose (rad, + to his left). d, up, fov, az may be [from, to]. low: how far below the eyes the lens aims, as a share of the picture (the words sit at the bottom)
  const portrait = ({ who = heroHead, yaw = () => P.facing, az = 0.4, d = 1.6, up = 0, fov = [30, 26], low = 0.2, side = 0, dur = 6, ease = 'lin', follow = 5 }) => {
    const k2 = (a, t) => Array.isArray(a) ? a[0] + (a[1] - a[0]) * t : a, h = V(), n = V(); let y0 = null, f = 0;
    const track = () => { who(n); if (y0 == null) { h.copy(n); y0 = yaw(); f = G.time; } const dt = Math.min(0.1, G.time - f); f = G.time; h.lerp(n, 1 - Math.exp(-follow * dt)); };
    const at = (v, t) => { const a = y0 + k2(az, t), r = k2(d, t); return v.set(h.x + Math.sin(a) * r, h.y + k2(up, t), h.z + Math.cos(a) * r); };
    return { path: live((v, t) => { track(); return sway(at(v, t), 0.012 * k2(d, t)); }), look: live((v, t) => { if (y0 == null) track(); const a = y0 + k2(az, t), r = k2(d, t), w = 2 * r * Math.tan(k2(fov, t) * Math.PI / 360); return v.set(h.x + Math.cos(a) * w * side, h.y - w * low, h.z - Math.sin(a) * w * side); }), dur, fov, ease, breathe: 0.5 }; };
  const sageYaw = () => { const o = orun()?.pos || L.ORUN_SPOT; return Math.atan2(P.pos.x - o.x, P.pos.z - o.z); };
  return {
    head, hand, portrait,
    title: () => ({ path: live((v) => { const a = G.time * 0.034; v.set(Math.sin(a) * 26 + 6, 4.5 + Math.sin(a * 1.7) * 1.8, -206 + Math.cos(a) * 12); }), look: live(v => { const a = G.time * 0.034; v.set(Math.sin(a) * -10, 13, -400); }), dur: 1e7, fov: 46 }),
    // --- intro
    // first image after the tap: up along the stone guardian's sword to the hood, the shut door dark behind him
    guardian: () => ({ path: [[-17, 60, -617], [-16, 82, -611]], look: [[-37, 71, -655], [-33, 99.5, -657]], dur: 9, fov: [40, 33], ease: 'inout' }),
    // square on, falling back from the seam as it catches fire
    gateSil: () => ({ path: [[0, 64, -604], [0, 70, -578], [0, 76, -548]], look: [[0, 84, -660], [0, 84, -660]], dur: 6.4, fov: [42, 50], ease: 'out' }),
    stars: () => ({ path: [[0, 96, -470], [0, 90, -479]], look: [[-26, 250, -640], [0, 176, -660]], dur: 5, fov: [50, 44] }),
    // down out of the branches to the forest floor
    under: () => ({ path: [[1.4, 8.5, 3.5], [1.5, 4.6, -1], [1.7, 2.3, -9], [1.8, 2, -14]], look: [[1.5, 3, -14], [1.7, 2.2, -20], [2, 2.1, -26], [2.3, 2.1, -28]], dur: 6, fov: [56, 46], ease: 'out' }),
    lantern: () => { const [x, z] = L.LANTERNS[1] || [2, -24], y = hAt(x, z); return { path: [[x - 2.7, y + 1.1, z + 4.2], [x - 1.9, y + 1.45, z + 3.1]], look: [[x + 0.3, y + 1.5, z], [x + 0.3, y + 1.72, z]], dur: 5.5, fov: [36, 32] }; },
    // bowed head from low in front of him, creeping in; then he looks up and we rise with his face
    wake: () => portrait({ az: [0.62, 0.36], d: [1.75, 1.3], up: [-0.5, -0.42], fov: [36, 30], low: 0.17, dur: 9 }),
    waking: () => portrait({ az: [0.36, 0.55], d: [1.35, 1.5], up: [-0.36, 0.04], fov: [32, 30], low: 0.14, dur: 4.4, ease: 'inout', follow: 4 }),
    rise: () => { const { x, y, z } = P.pos; return { path: [[x + 1.9, y + 0.7, z - 2.3], [x + 2.8, y + 1.35, z - 0.2], [x + 2.2, y + 2, z + 2.6], [x + 0.9, y + 2.5, z + 4.6]], look: [[x, y + 1.35, z], [x, y + 1.45, z - 0.4], [x + 0.2, y + 1.7, z - 1.6], [x + 0.5, y + 2, z - 5]], dur: 5.6, fov: [40, 54] }; },
    // --- Nim
    // the small thing trembling behind its root, seen the way he sees it
    nimPeek: () => { const n = nim() || { x: L.NIM_SPOT.x, y: hAt(L.NIM_SPOT.x, L.NIM_SPOT.z) + 0.9, z: L.NIM_SPOT.z }, dx = P.pos.x - n.x, dz = P.pos.z - n.z, d = Math.hypot(dx, dz) || 1, u = V().set(dx / d, 0, dz / d), c = V().set(n.x, n.y + 0.25, n.z); let a = 0, bd = -1; for (const o of [0.35, -0.35, 0.8, -0.8, 1.3, -1.3, 0]) { const r = V().set(u.x * Math.cos(o) - u.z * Math.sin(o), 0.08, u.z * Math.cos(o) + u.x * Math.sin(o)), f = Math.min(3.4, G.phys?.camClear?.(c, r, 3.4, 0) ?? 3.4) - Math.abs(o) * 0.25; if (f > bd) { bd = f; a = o; } }
      const ux = u.x * Math.cos(a) - u.z * Math.sin(a), uz = u.z * Math.cos(a) + u.x * Math.sin(a), l = V().copy(n), r = Math.max(1.7, Math.min(3, bd)); return { path: live((v, t) => sway(v.set(n.x + ux * r * (1 - t * 0.2), n.y + 0.22 - t * 0.12, n.z + uz * r * (1 - t * 0.2)), 0.02)), look: live(v => { l.lerp(nim() || n, 0.07); v.set(l.x, l.y - 0.1, l.z); }), dur: 5, fov: [34, 28], ease: 'lin' }; },
    // from his side of the root: him in the foreground, the stranger beyond
    nimSee: () => { const n = nim() || { x: L.NIM_SPOT.x, y: hAt(L.NIM_SPOT.x, L.NIM_SPOT.z) + 0.9, z: L.NIM_SPOT.z }, dx = P.pos.x - n.x, dz = P.pos.z - n.z, d = Math.hypot(dx, dz) || 1, u = V().set(dx / d, 0, dz / d), q = side(V().set(n.x, n.y + 0.4, n.z), V().copy(u).negate(), 3, 0.2) * -1, at = (f, s, h) => [n.x + u.x * f - u.z * s * q, n.y + h, n.z + u.z * f + u.x * s * q], l = V().copy(n);
      return { path: [at(-1.7, 1.5, 0.55), at(-1.2, 1.25, 0.4)], look: live(v => { l.lerp(nim() || n, 0.08); heroHead(v); const k = 0.45; v.set(l.x + (v.x - l.x) * k, l.y * (1 - k) + (v.y - 0.35) * k, l.z + (v.z - l.z) * k); }), dur: 7, fov: [42, 33] }; },
    // his open hand, the light coming to it, his face above
    nimHand: () => { const f = P.facing, u = V().set(Math.sin(f), 0, Math.cos(f)), c = V().set(P.pos.x + u.x * 0.45, P.pos.y + 1.3, P.pos.z + u.z * 0.45), q = -1, l = V().copy(c); // his right side: that is the hand he offers
      return { path: live((v, t) => { const a = 1.15 - t * 0.35, r = 2.5 - t * 0.5; return sway(v.set(c.x + (u.x * Math.cos(a) + u.z * Math.sin(a) * q) * r, c.y - 0.12 + t * 0.12, c.z + (u.z * Math.cos(a) - u.x * Math.sin(a) * q) * r), 0.02); }), look: live(v => { const m = nim() || c; heroHead(v); l.lerp(v.set(v.x * 0.5 + (c.x * 0.6 + m.x * 0.4) * 0.5, v.y - 0.24, v.z * 0.5 + (c.z * 0.6 + m.z * 0.4) * 0.5), 0.08); return v.copy(l); }), dur: 5, fov: [38, 32], ease: 'inout' }; },
    nimCalm: () => portrait({ az: [-1.32, -1.02], d: [2.5, 1.95], up: [-0.04, 0], fov: [36, 30], low: 0.13, side: 0.32, dur: 7, ease: 'inout' }), // nose to nose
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
    // the first true look at him: a slow push into the hood
    sage: (k = 0) => portrait({ who: sageHead, yaw: sageYaw, az: [0.3, 0.16], d: k ? [1.9, 1.6] : [2.4, 1.8], up: [-0.1, -0.14], fov: k ? [29, 26] : [32, 27], low: 0.17, dur: k ? 10 : 12 }),
    // side: 0 on Orun over the hero's shoulder, 1 on the hero, 2 a slow two-shot
    talk: side => { const o = orun()?.pos || { x: L.ORUN_SPOT.x, y: S.y, z: L.ORUN_SPOT.z }, p = P.pos, dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, rx = -uz, rz = ux, y = S.y + 1.55;
      if (side === 1) return portrait({ yaw: () => Math.atan2(-dx, -dz), az: [-0.5, -0.36], d: [1.8, 1.6], up: [-0.02, -0.04], fov: [31, 28], low: 0.16, dur: 9 });
      if (side === 2) return { path: [[o.x + ux * d / 2 + rx * 5.4, y - 0.5, o.z + uz * d / 2 + rz * 5.4], [o.x + ux * d / 2 + rx * 4.3, y - 0.2, o.z + uz * d / 2 + rz * 4.3]], look: [[o.x + ux * d / 2, y - 0.28, o.z + uz * d / 2]], dur: 9, fov: [36, 33], ease: 'lin' };
      return { path: [[p.x + ux * 0.75 + rx * 0.72, y + 0.2, p.z + uz * 0.75 + rz * 0.72], [p.x + ux * 0.25 + rx * 0.66, y + 0.14, p.z + uz * 0.25 + rz * 0.66]], look: [[o.x + rx * 0.12, y - 0.2, o.z + rz * 0.12], [o.x + rx * 0.08, y - 0.14, o.z + rz * 0.08]], dur: 9, fov: [30, 25], ease: 'lin' }; },
    // --- finale
    edge: () => ({ path: [[F.x + 3.4, S.y + 0.9, F.z + 8], [F.x + 1.4, S.y + 1.9, F.z + 6.2]], look: [[0, S.y + 6, -640], [0, S.y + 30, -660]], dur: 9, fov: [46, 58] }),
    emerge: () => ({ path: [[-58, S.y - 6, -556], [-40, S.y + 4, -550]], look: [[0, S.y + 14, -640], [0, S.y + 26, -630]], dur: 11, fov: [48, 56] }),
    face: () => ({ path: live((v, t) => sway(v.set(F.x + 1.7 - t * 0.5, S.y + 1.1, F.z + 4.8 - t * 0.6), 0.04)), look: live((v, t) => v.set(0, S.y + 8, -620).lerp(head(), Math.min(1, 0.25 + sm(t) * 0.75)).setY(v.y * 0.92 + S.y * 0.08)), dur: 9, fov: [50, 56] }),
    answer: () => ({ path: live(v => sway(v.set(F.x + 1.15, S.y + 1.35, F.z + 4.1), 0.05)), look: live(v => { const h = head(); v.set(h.x * 0.6, S.y + (h.y - S.y) * 0.55, h.z); }), dur: 1e6, fov: 58 }),
    // his face as the sky opens
    awe: () => portrait({ yaw: () => Math.PI, az: [0.62, 0.45], d: [1.85, 1.5], up: [-0.34, -0.28], fov: [36, 30], low: 0.1, dur: 4.6 }),
    // close enough to feel the light on the skin of it
    visage: () => { const l = V().copy(head()); return { path: live((v, t) => { l.lerp(head(), 0.06); return sway(v.set(l.x + 17 - t * 5, l.y - 15 + t * 5, l.z + 46 - t * 13), 0.12); }), look: live((v, t) => v.set(l.x, l.y - 5 + t * 1.5, l.z)), dur: 6, fov: [40, 33], ease: 'soft' }; },
    // over the fingertips of the great hand: Nim above the palm, the bowed light behind him
    reunite: () => { const s = V().copy(nim() || hand()); return { path: live((v, t) => { const h = hand(); return sway(v.set(h.x - 8.6 + t * 2.2, h.y - 0.2 + t * 2, h.z + 19.5 - t * 6), 0.06); }), look: live(v => { const n = nim() || hand(), h = hand(); s.lerp(v.set(n.x * 0.75 + h.x * 0.25, Math.max(h.y + 1.5, n.y - 0.9), n.z), 0.035); return v.copy(s); }), dur: 9, fov: [40, 25], ease: 'soft' }; },
    // the answer to it all, on his face
    hero: () => portrait({ yaw: () => Math.PI, az: [-0.6, -0.42], d: [1.75, 1.42], up: [-0.12, -0.12], fov: [32, 27], low: 0.14, dur: 5 }),
    kneel: () => ({ path: [[F.x + 2.5, S.y + 0.5, F.z + 3.4], [F.x + 1.7, S.y + 1.1, F.z + 5.4]], look: live((v, t) => { const h = head(); v.set(h.x * 0.5, S.y + Math.max(4, (h.y - S.y) * 0.5), (h.z + F.z) / 2 - 10); }), dur: 9, fov: [56, 60] }),
    last: () => ({ path: [[-10, S.y + 5, F.z + 30], [-26, S.y + 18, F.z + 56], [-44, S.y + 34, F.z + 92]], look: [[0, S.y + 20, -620], [0, S.y + 22, -630], [0, S.y + 24, -640]], dur: 16, fov: [46, 52] }),
    drift: () => ({ path: live(v => { const a = G.time * 0.05; v.set(-44 + Math.sin(a) * 9, S.y + 34 + Math.sin(a * 1.3) * 3, F.z + 92); }), look: [[0, S.y + 24, -640]], dur: 1e7, fov: 52 }),
  };
}
