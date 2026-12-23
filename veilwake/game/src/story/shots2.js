// Camera rails of chapters two and three. Same rules as shots.js: functions that return {path, look, dur, fov, ease}. Portraits are measured from his real head bone.
import * as THREE from 'three';
export const SUNSPOT = { x: 12.6, z: -542.8 }; // the open gap in the ring of stones: from here the first sun clears the gate
export function makeShots2(G, SH, K) {
  const L2 = G.layout2, P = G.player, V = () => new THREE.Vector3(), Y = G.layout.SANCTUM.y, O = L2.OOMA, SU = L2.SUN, sm = t => t * t * (3 - 2 * t), PI = Math.PI;
  const live = f => { const v = V(); return t => f(v, t) || v; }, sway = (v, k = 0.06) => { const w = G.time; v.x += Math.sin(w * 0.31) * k; v.y += Math.sin(w * 0.43 + 1) * k * 0.7; return v; }, mix = (a, b, t) => a + (b - a) * t;
  const col = () => G.creatures?.colossus, orun = () => G.creatures?.orun, ooma = () => G.ooma || G.fauna?.ooma, isura = () => G.isura || G.fauna?.isura, sun = () => G.quiet || G.fauna?.sun, portrait = SH.portrait;
  // ---- places of faces, live when the creature tells us, else from the layout
  const fV = V(), ofV = V(), sfV = V(), iV = V();
  const giant = () => { const h = col()?.headPos; return h && h.y > Y + 6 ? fV.copy(h) : fV.set(0, Y + 30, -632); };
  const face = () => { const h = ooma()?.headPos; return h ? ofV.copy(h) : ofV.set(O.face.x, O.face.y, O.face.z); };
  const sunFace = () => { const h = sun()?.headPos; return h ? sfV.copy(h) : sfV.set(SU.x, SU.y + SU.h * 0.814, SU.z + 2.4); };
  const she = () => { const h = G.ride?.mount?.on ? G.ride.mount.pos : isura()?.pos; return h ? iV.copy(h) : iV.set(L2.ISURA_MOUNT.x, L2.ISURA_MOUNT.y, L2.ISURA_MOUNT.z); };
  // over his shoulder toward something large. side: +1 lens to his right. The point moves softly
  const over = ({ to, back = 4.4, side = 1.4, up = 1.7, dur = 5, fov = [52, 48], aim = 1, drift = 0.8 }) => { const l = V(); let on = false; return { path: live((v, t) => { const q = to(), a = Math.atan2(q.x - P.pos.x, q.z - P.pos.z), b = back - t * drift; return sway(v.set(P.pos.x - Math.sin(a) * b - Math.cos(a) * side, P.pos.y + up, P.pos.z - Math.cos(a) * b + Math.sin(a) * side), 0.04); }), look: live((v, t) => { v.copy(to()); v.y = mix(P.pos.y + 1.6, v.y, aim); if (!on) { on = true; l.copy(v); } else l.lerp(v, 0.06); return v.copy(l); }), dur, fov }; };
  return {
    face, sunFace, giant, over,
    // behind the title: he waits on the platform, the great head bowed over him
    title_offer: () => ({ path: live(v => { const a = G.time * 0.05; return v.set(Math.sin(a) * 0.9, Y + 1.25 + Math.sin(a * 1.3) * 0.3, -527.6 + Math.cos(a) * 1.2); }), look: live(v => { const a = G.time * 0.05; return v.set(Math.sin(a) * 0.5, Y + 15.5, -600); }), dur: 1e7, fov: 50 }),
    title_shore: () => ({ path: live(v => { const a = G.time * 0.04; return v.set(6 + Math.sin(a) * 7, 2.6 + Math.sin(a * 1.4) * 0.7, -1998 + Math.cos(a) * 4); }), look: live(v => { const a = G.time * 0.04; return v.set(-6 + Math.sin(a) * -8, 17, -2090); }), dur: 1e7, fov: 52 }),
    title_ash: () => ({ path: live(v => { const a = G.time * 0.035; return v.set(-5 + Math.sin(a) * 6, 3.4 + Math.sin(a * 1.6), -4399 + Math.cos(a) * 3); }), look: live(v => v.set(4, 9, -4560)), dur: 1e7, fov: 50 }),

    // --- offer
    // along the great fingers to the small figure they were laid down for
    hand: () => ({ path: [[1.8, Y + 6.4, -561], [2.4, Y + 4.4, -554], [2.6, Y + 2.7, -546.5]], look: [[-3.5, Y + 1.4, -548], [-1.6, Y + 1.6, -541], [-0.2, Y + 1.5, -535]], dur: 6, fov: [48, 40], ease: 'inout' }),
    hurt: () => portrait({ az: [0.62, 0.48], d: [1.9, 1.6], up: [-0.1, -0.14], fov: [34, 30], low: 0.14, dur: 3.2 }),
    small: () => portrait({ yaw: () => PI, az: [0.62, 0.46], d: [2.1, 1.7], up: [-0.3, -0.26], fov: [38, 33], low: 0.1, dur: 3.6 }),
    // while the last words are said: the old man turning, the healed wrist and the open hand, the face that listens
    turning: () => { const o = orun()?.headPos || V().set(0, Y + 1.6, -522); return { path: [[o.x + 5.2, Y + 0.9, o.z - 4.6], [o.x + 4.2, Y + 1.2, o.z - 5]], look: [[o.x, Y + 1.5, o.z], [o.x, Y + 1.6, o.z]], dur: 7, fov: [40, 34], ease: 'lin' }; },
    wrist: () => { const a = L2.OFFER.ash[2], p = L2.OFFER.palm; return { path: [[p.x + 9, Y + 6.4, p.z + 7], [p.x + 7, Y + 5.2, p.z + 8]], look: [[p.x, Y + 1.2, p.z - 1], [mix(p.x, a.x, 0.4), Y + 1.6, mix(p.z, a.z, 0.4)]], dur: 7, fov: [52, 46], ease: 'lin' }; },
    listens: () => { const h = giant(); return { path: [[P.pos.x + 4.4, Y + 1.1, P.pos.z + 5.6], [P.pos.x + 3.4, Y + 1.4, P.pos.z + 5]], look: live(v => v.set(mix(P.pos.x, h.x, 0.6), mix(Y + 1.6, h.y, 0.46), mix(P.pos.z, h.z, 0.6))), dur: 7, fov: [58, 52], ease: 'lin' }; },
    // the palm rises: from under his shoulder up to the bowed light, then far off, a spark in a hand before the open gate
    lift1: () => ({ path: live((v, t) => sway(v.set(P.pos.x + 3.4 - t * 0.8, P.pos.y + 0.9 + t * 0.7, P.pos.z + 5.4 + t * 1.6), 0.03)), look: live((v, t) => { const h = giant(); return v.set(mix(P.pos.x, h.x, 0.3 + t * 0.25), mix(P.pos.y + 1.8, h.y, 0.42 + t * 0.2), mix(P.pos.z, h.z, 0.5)); }), dur: 4, fov: [54, 60] }),
    lift2: () => ({ path: [[25, Y + 13, -536], [34, Y + 25, -530]], look: live((v, t) => v.set(P.pos.x * 0.6, P.pos.y + 4 + t * 4, P.pos.z - 14)), dur: 4.5, fov: [58, 64], ease: 'lin' }),

    // --- shore
    wake: () => portrait({ az: [0.75, 0.5], d: [1.9, 1.5], up: [-0.42, -0.34], fov: [36, 31], low: 0.12, dur: 4.4 }),
    // the head goes back and back, and there is no sky
    ocean: () => { const { x, y, z } = P.pos; return { path: [[x + 1.5, y + 0.75, z + 4.4], [x + 1.1, y + 0.65, z + 4], [x + 0.9, y + 0.5, z + 3.4]], look: [[x - 0.5, y + 1.6, z - 18], [x, y + 12, z - 30], [x, y + 48, z - 32], [x + 1, y + 70, z - 24]], dur: 7.5, fov: [52, 72], ease: 'soft' }; },
    statue: () => { const s = L2.FIRST_STATUE, a = Math.atan2(P.pos.x - s.x, P.pos.z - s.z), y = K.ground(s.x, s.z), b = a + 0.95; return { path: [[s.x + Math.sin(b) * 4.3, y + 1.5, s.z + Math.cos(b) * 4.3], [s.x + Math.sin(b - 0.25) * 3.3, y + 2, s.z + Math.cos(b - 0.25) * 3.3]], look: [[s.x, y + 1.7, s.z], [s.x, y + 2.2, s.z]], dur: 4, fov: [42, 34] }; },
    grief: () => portrait({ az: [0.5, 0.36], d: [1.7, 1.42], up: [-0.04, -0.08], fov: [32, 28], low: 0.14, dur: 3.6 }),

    // --- shell and Ooma
    nautilus: () => ({ path: [[4, 2.4, -2206], [-18, 9, -2207], [-46, 17, -2216]], look: [[4, 14, -2275], [1, 23, -2275], [2, 27, -2276]], dur: 8, fov: [50, 54], ease: 'inout' }),
    // the ground hums, the mist opens: she has been the mountain behind the shell all the time
    rise1: () => ({ path: [[7, 9, -2352], [-2, 12, -2352]], look: [[0, 10, -2436], [0, 30, -2440], [0, 48, -2434]], dur: 7.5, fov: [54, 60], ease: 'inout' }),
    rise2: () => { const l = V().copy(face()); return { path: live((v, t) => { l.lerp(face(), 0.05); return sway(v.set(l.x + 15 - t * 6, l.y - 9 + t * 4, l.z + 38 - t * 13), 0.1); }), look: live(v => v.set(l.x, l.y - 1, l.z)), dur: 5, fov: [40, 34], ease: 'soft' }; },
    hands: () => ({ path: [[P.pos.x + 3.2, 1.7, P.pos.z + 6.5], [P.pos.x + 4.4, 3.1, P.pos.z + 7.6]], look: [[-2, 0.8, -2388], [0, 10, -2406]], dur: 6.4, fov: [52, 62] }),
    // carried up her: he looks at the face that comes nearer
    carry: () => ({ path: live((v, t) => sway(v.set(P.pos.x + mix(-5.5, -3.4, t), P.pos.y + mix(9, 6.2, t), P.pos.z + mix(14, 10.5, t)), 0.05)), look: live((v, t) => { const f = face(); return v.set(mix(P.pos.x, f.x, 0.45), mix(P.pos.y + 1.6, f.y, 0.3 + 0.25 * t), mix(P.pos.z, f.z, 0.5)); }), dur: 9, fov: [58, 54], ease: 'inout' }),
    ooma: (k = 0) => { const l = V().copy(face()); return { path: live((v, t) => { l.lerp(face(), 0.05); return sway(v.set(l.x + mix(k ? -13 : 15, k ? -10.5 : 12, t), l.y + mix(0.5, 1.6, t), l.z + mix(13.5, 10.5, t)), 0.05); }), look: live(v => v.set(l.x, l.y - 0.7, l.z)), dur: 9, fov: k ? [36, 32] : [42, 36], ease: 'lin' }; },
    pair: () => ({ path: live((v, t) => { const f = face(); return sway(v.set(f.x + 34 - t * 5, f.y - 3 + t, (f.z + P.pos.z) / 2 + 4), 0.08); }), look: live(v => { const f = face(); return v.set((f.x + P.pos.x) / 2, (f.y + P.pos.y) / 2 + 1.5, (f.z + P.pos.z) / 2); }), dur: 9, fov: [40, 37], ease: 'lin' }), // the two of them in profile, one hand high
    up: () => portrait({ yaw: () => PI, az: [0.55, 0.42], d: [1.75, 1.5], up: [-0.22, -0.24], fov: [32, 28], low: 0.12, dur: 4 }),
    sad: () => portrait({ yaw: () => PI, az: [-0.62, -0.5], d: [1.7, 1.42], up: [-0.02, -0.06], fov: [31, 27], low: 0.15, dur: 4 }),
    come: () => over({ to: she, back: 4.8, side: -1.6, up: 1.5, dur: 5, fov: [56, 50] }),

    // --- ash
    landing: () => { // both of them: her great face on one side, he on the other, seen from across the line between them
      const { x, y, z } = P.pos, g = { x: 9, z: -4402, y: y + 2 }, e = { ...g }; return { path: live((v, t) => { const h = isura()?.headPos || she(), k = Math.hypot(h.x - x, h.z - z) < 30; e.x = k ? h.x : 9; e.y = k ? h.y : y + 2; e.z = k ? h.z : -4402; for (const c of ['x', 'y', 'z']) g[c] += (e[c] - g[c]) * 0.08; const dx = g.x - x, dz = g.z - z, l = Math.hypot(dx, dz) || 1, s = dx > 0 ? 1 : -1, r = l * 0.7 + 5.5 - t * 0.9; return v.set(x + dx * 0.4 + s * dz / l * r, y + 1.25 + t * 0.3, z + dz * 0.4 - s * dx / l * r); }), look: live(v => v.set(mix(x, g.x, 0.42), y + 1.2 + Math.min(3, Math.max(0, g.y - y - 1.6) * 0.45), mix(z, g.z, 0.42))), dur: 4.5, fov: [50, 44] }; },
    grey: () => { const { x, y, z } = P.pos; return { path: [[x + 0.5, y + 2.4, z + 6], [x + 1, y + 9, z + 13], [x + 1, y + 21, z + 22]], look: [[x, y + 2, z - 12], [x, y + 3, z - 40], [x, y + 2, z - 60]], dur: 7.5, fov: [46, 58], ease: 'inout' }; }, // one red coat in all of it
    breath: () => { const s = L2.STATUES[0], a = Math.atan2(P.pos.x - s.x, P.pos.z - s.z), y = K.ground(s.x, s.z), b = a + 1.0; return { path: [[s.x + Math.sin(b) * 5, y + 1.2, s.z + Math.cos(b) * 5], [s.x + Math.sin(b - 0.25) * 4.1, y + 1.7, s.z + Math.cos(b - 0.25) * 4.1]], look: [[mix(s.x, P.pos.x, 0.5), y + 1.6, mix(s.z, P.pos.z, 0.5)], [mix(s.x, P.pos.x, 0.42), y + 1.8, mix(s.z, P.pos.z, 0.42)]], dur: 5, fov: [50, 46] }; },
    glad: () => portrait({ az: [-0.95, -0.8], d: [2.3, 2.05], up: [-0.12, -0.14], fov: [33, 30], low: 0.13, dur: 3.6 }),
    // --- hearts: the ring of colour rolls over the land. From beyond the heart, back toward the husk
    ring: i => { const h = L2.HEARTS[i], a = Math.atan2(h.x - L2.HUSK.x, h.z - L2.HUSK.z), s = Math.sin(a), c = Math.cos(a), q = i === 0 ? -1 : 0.5; /* the ribs: from the open end, or they stand in the lens */ return { path: [[h.x + (s + c * q) * 13, h.y + 5, h.z + (c - s * q) * 13], [h.x + (s + c * q) * 31, h.y + 20, h.z + (c - s * q) * 31]], look: [[h.x, h.y + 1.5, h.z], [h.x - s * 24, h.y - 6, h.z - c * 24]], dur: 5.4, fov: [50, 64], ease: 'out' }; },
    husk: () => ({ path: [[-9, 2.2, -4668], [-3, 4, -4680]], look: [[0, 11, -4730], [0, 14, -4740]], dur: 6, fov: [54, 60] }),
    // --- sun
    sun1: () => ({ path: [[7, 1.3, -4731], [3.5, 1.2, -4735]], look: [[0, 3, -4760], [0, 13, -4768], [0, 20, -4768]], dur: 6.5, fov: [56, 66], ease: 'inout' }),
    sun2: (k = 0) => { const l = V().copy(sunFace()); return { path: live((v, t) => { l.lerp(sunFace(), 0.05); return sway(v.set(l.x + mix(k ? -6 : 7, k ? -4 : 4.5, t), l.y - mix(5, 3, t), l.z + mix(17, k ? 11 : 13, t)), 0.05); }), look: live(v => v.set(l.x, l.y - 0.8, l.z)), dur: 6, fov: [44, 36], ease: 'lin' }; },
    // he stands before it, small, the ring of light over him
    // from behind and low: he stands in the lower left third, waist up over the words, the great ring above him, the right side free for the answers and the thumb
    answer: (dur = 8) => { const at = V(); let e = null; return { path: live((v, t) => at.copy(sway(v.set(P.pos.x + 3 - t * 0.2, P.pos.y + 0.5, P.pos.z + 5 - t * 0.3), 0.04))), look: live(v => { const h = sunFace(), lo = Math.atan2(P.pos.y + 1.05 - at.y, Math.hypot(at.x - P.pos.x, at.z - P.pos.z)), hi = Math.atan2(h.y - at.y, Math.hypot(at.x - h.x, at.z - h.z)), m = lo + (hi - lo) * 0.47; e = e == null ? m : e + (m - e) * 0.05; return v.set(at.x - 0.6, at.y + Math.tan(e) * 20, at.z - 20); }), dur, fov: [75, 73] }; },
    // from the side, both in profile: he is small, and the great head comes down to him until the hands almost touch
    bow: () => { const l = V().copy(sunFace()); return { path: live((v, t) => sway(v.set(P.pos.x + mix(19, 13, t), P.pos.y + mix(3, 1.9, t), P.pos.z + mix(-6, -3.4, t)), 0.05)), look: live((v, t) => { l.lerp(sunFace(), 0.06); return v.set(P.pos.x, mix(P.pos.y + 1.6, l.y, mix(0.5, 0.46, t)), P.pos.z - mix(5, 3.6, t)); }), dur: 7.5, fov: [65, 61], ease: 'inout' }; },
    gather: () => portrait({ yaw: () => P.facing, az: [1.3, 1.12], d: [3.1, 2.7], up: [-0.26, -0.22], fov: [38, 34], low: 0.2, side: 0.3, dur: 5.6 }), // from the side: the light comes to his hands and does not cross his face
    ember: () => portrait({ yaw: () => P.facing, az: [0.62, 0.5], d: [2.9, 2.4], up: [-0.3, -0.26], fov: [36, 32], low: 0.2, dur: 5 }),
    // out of the crack behind him, into the grey, and up, just ahead of the colour that runs out from his feet
    bloom: () => { const { x, z } = P.pos, y = Math.max(0, P.pos.y); return { path: [[x + 1.6, y + 1.5, z - 5.2], [x + 1.8, y + 2.6, z - 6.2], [x + 2.4, y + 11, z - 6], [x + 3, y + 24, z - 1], [x + 3.4, y + 35, z + 5]], look: [[x - 0.6, y + 1.9, z + 14], [x - 0.6, y + 2.2, z + 20], [x, y + 3, z + 34], [x, y + 3, z + 48], [x - 2, y + 4, z + 62]], dur: 9.6, fov: [52, 66], ease: 'inout' }; },

    // --- dawn
    carryHome: () => ({ path: [[3.4, Y + 1.1, -542], [2.2, Y + 1.5, -541]], look: [[0, Y + 1.3, -536], [0, Y + 1.4, -535.6]], dur: 5, fov: [46, 40] }),
    letgo: () => ({ path: live(v => sway(v.set(P.pos.x + 1.5, P.pos.y + 1.45, P.pos.z + 3.9), 0.04)), look: live(v => v.set(P.pos.x + 0.5, P.pos.y + 1.9, P.pos.z - 14)), dur: 1e6, fov: 52 }),
    release: () => portrait({ yaw: () => PI, az: [-0.62, -0.5], d: [3, 2.6], up: [-0.16, -0.24], fov: [36, 34], low: 0.12, dur: 5 }),
    follow: () => { const p = V().set(P.pos.x + 1, P.pos.y + 1.8, P.pos.z - 9); return { path: live((v, t) => sway(v.set(P.pos.x + 2.4 - t, P.pos.y + 1.1 + t * 0.9, P.pos.z + 5.4 + t * 2.4), 0.04)), look: live((v, t) => { const e = G.ember?.pos; if (e && t < 0.55) p.lerp(v.copy(e), 0.06); else p.lerp(v.set(60, Y + 18, -760), 0.012); return v.copy(p); }), dur: 9, fov: [48, 60] }; },
    // the first sun there ever was: low behind him at the edge, his back dark on the left, the open east on the right. Nothing cuts away until it stands clear of the edge
    sunrise: () => { const x = SUNSPOT.x, z = SUNSPOT.z; return { path: live((v, t) => sway(v.set(x + 0.85 - t * 0.2, Y + 0.42 + t * 0.14, z + 5.2 - t * 0.6), 0.02)), look: live((v, t) => v.set(x + 0.85 + 0.235 * 40, Y + 0.42 + mix(5.4, 5.8, t), z + 5 - 39)), dur: 15.5, fov: [41, 38], ease: 'lin' }; },
    // all of it: the two of them, the gate, the sun
    wide: () => ({ path: [[4.6, Y + 1.8, -522], [2.6, Y + 4.4, -513]], look: [[16, Y + 5.5, -580], [15, Y + 7, -580]], dur: 7.5, fov: [54, 60], ease: 'inout' }),
    warm: () => portrait({ yaw: () => PI, az: [0.72, 0.5], d: [1.8, 1.5], up: [-0.1, -0.12], fov: [32, 28], low: 0.14, dur: 7 }), // the first sunlight that ever reached that face
    long: () => ({ path: [[-13, Y + 1.2, -525], [-10, Y + 2.4, -522]], look: [[14, Y + 8, -600], [22, Y + 13, -640]], dur: 9, fov: [54, 60], ease: 'lin' }), // over the mirror floor, between the stones, into the light
    sage: (k = 0) => { const o = orun(), h = live(v => o?.headPos ? v.copy(o.headPos) : v.set(0, Y + 1.6, -522)); return { path: live((v, t) => { const q = h(0); return sway(v.set(q.x + mix(k ? -1.6 : 2.6, k ? -1.3 : 2, t), q.y + 0.12, q.z - mix(k ? 1.9 : 2.8, k ? 1.6 : 2.3, t)), 0.02); }), look: live(v => { const q = h(0); return v.set(q.x + (k ? 0 : 0.2), q.y - 0.18, q.z); }), dur: 7, fov: k ? [32, 28] : [38, 33], ease: 'lin' }; },
    gate: () => ({ path: [[5, Y + 1.4, -533], [3.5, Y + 2, -536]], look: [[0, Y + 14, -650], [0, Y + 20, -655]], dur: 6, fov: [50, 42] }),
    middle: () => ({ path: [[1.2, Y + 1.5, -535], [1, Y + 2.6, -528], [0.6, Y + 6, -515]], look: [[0, Y + 9, -640], [0, Y + 12, -640], [6, Y + 12, -640]], dur: 11, fov: [50, 58], ease: 'inout' }),
    drift: () => { const t0 = G.time; return { path: live(v => { const a = (G.time - t0) * 0.05; return v.set(1 + Math.sin(a) * 2, Y + 6 + Math.sin(a * 1.3) * 0.5, -514); }), look: live(v => { const k = Math.min(1, (G.time - t0) / 8); return v.set(6 - 48 * sm(k), Y + 13, -640); }), dur: 1e7, fov: 58 }; },
  };
}
