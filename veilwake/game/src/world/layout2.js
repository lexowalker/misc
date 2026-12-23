// Chapters two and three: the single source of truth for where things are, same conventions as layout.js (metres, Y up, travel toward -Z, yaw PI faces -Z).
// Pure data and pure functions, no three.js, no allocation in anything that is called per frame. tools/walk2.mjs plays every hop of it with the real controller.
// y of a platform is its walkable top. y of a lantern is the centre of its bell: he hangs TETHER.hang below it.
import { noise2, smooth, clamp, rng } from '../core/noise.js';
const PI = Math.PI;

// ---------- movement numbers of the new mechanics, shared by mechanics, graybox and the walk test ----------
export const TETHER = { range: 18, speed: 24, ease: 0.16, hang: 2.4, up: 9, on: 9, cooldown: 0.25, ready: 1.2, wake: 36 }; // up / on: release speed upward and onward. wake: a pulse lights dead lanterns within this many metres
export const ECHO = { reach: 2.6, notes: [3, 4, 5], colors: [[1.0, 0.42, 0.46], [1.0, 0.76, 0.34], [0.34, 0.92, 0.86], [0.66, 0.52, 1.0]], high: [1.3, 1.9, 2.5, 3.2], hz: [330, 392, 494, 587] }; // chime 0..3: rose, gold, turquoise, violet, low to high. echo_a..d
export const WAVE = { period: 20, first: 9, speed: 6.4, from: [0, -4770], r0: 46, r1: 380, push: 5, shelter: 3.4, parry: 0.5 }; // front k has radius r0 + (clock - first - k * period) * speed, clock = seconds since the ash stage woke
export const LIFE = { pulse: 11, perHeart: 5, heart: 60, step: 1.1, x0: -160, z0: -4390, w: 320, h: 540 }; // radius of a pulse, what each heart adds, ring of a heart, footsteps. x0, z0 (the +Z edge), w, h: the land the life map covers
export const TUBE = { w: 14, h: 9 }; // full width and height of the ride

// ---------- stages and zones ----------
export const ZONES2 = [ { name: 'passage', z0: -950, z1: -1950 }, { name: 'shore', z0: -1950, z1: -2190 }, { name: 'shell', z0: -2190, z1: -2350 }, { name: 'elder', z0: -2350, z1: -2520 }, { name: 'flight', z0: -2520, z1: -4384 }, { name: 'ash', z0: -4384, z1: -4640 }, { name: 'hearts', z0: -4640, z1: -5200 } ];
export const ZONE_NAMES = ['passage', 'shore', 'shell', 'elder', 'flight', 'ash', 'hearts', 'husk', 'dawn'];
export const HUSK = { x: 0, y: 11, z: -4770, r: 45, floorR: 37, door: { x: 0, z: -4726, w: 11, yaw: 0 }, inside: { x: 0, y: 0, z: -4738 } }; // shell centre, radius, glass floor at y 0, the crack that opens toward +Z
export function zoneAt(z, x = 0) { // for every z beyond the gate. Chapter one keeps layout.js
  if (z < -4640) return (x - HUSK.x) ** 2 + (z - HUSK.z) ** 2 < (HUSK.r - 1) ** 2 ? 'husk' : 'hearts';
  for (let i = 0; i < ZONES2.length; i++) if (z > ZONES2[i].z1) return ZONES2[i].name; return 'hearts';
}
export const stageAt = z => z > -950 ? 'home' : z > -1950 ? 'passage' : z > -2520 ? 'shore' : z > -4384 ? 'flight' : 'ash';
export const SEA_Y = 0;           // water of the shore stage and of the flight
export const OCEAN_Y = 110;       // the skin of the ocean that hangs over shore and flight, seen from below. The ride breaks through it

// ---------- rails: centripetal feeling Catmull-Rom with an even speed table. at/tan write into `out` ----------
export function makeRail(pts, step = 6) { // pts: [[x,y,z], ...]
  const n = pts.length - 1, N = Math.max(8, Math.round(n * 24)), L = new Float32Array(N + 1), q = [0, 0, 0];
  const raw = (u, o) => { const x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)]; for (let k = 0; k < 3; k++) o[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f); return o; };
  { let px, py, pz; raw(0, q); [px, py, pz] = q; for (let i = 1; i <= N; i++) { raw(i / N, q); L[i] = L[i - 1] + Math.hypot(q[0] - px, q[1] - py, q[2] - pz); [px, py, pz] = q; } }
  const len = L[N], M = Math.ceil(len / step), P = new Float32Array((M + 1) * 3); let k = 1; // resampled by length, so reading it is two array lookups
  for (let j = 0; j <= M; j++) { const s = Math.min(len, j * len / M); while (k < N && L[k] < s) k++; raw((k - 1 + (s - L[k - 1]) / Math.max(1e-6, L[k] - L[k - 1])) / N, q); P.set(q, j * 3); }
  const dl = len / M;
  const R = { pts, len, step: dl, data: P, count: M + 1,
    at(s, o) { const x = clamp(s, 0, len) / dl, i = Math.min(M - 1, Math.floor(x)), f = x - i, a = Math.max(0, i - 1) * 3, b = i * 3, c = b + 3, d = Math.min(M, i + 2) * 3, f2 = f * f, f3 = f2 * f; let w0 = -0.5 * f3 + f2 - 0.5 * f, w1 = 1.5 * f3 - 2.5 * f2 + 1, w2 = -1.5 * f3 + 2 * f2 + 0.5 * f, w3 = 0.5 * f3 - 0.5 * f2; if (i === 0) { w1 += 2 * w0; w2 -= w0; w0 = 0; } if (i === M - 1) { w2 += 2 * w3; w1 -= w3; w3 = 0; } /* the ends run on straight, so the speed along the rail stays even up to the last metre */ o.x = w0 * P[a] + w1 * P[b] + w2 * P[c] + w3 * P[d]; o.y = w0 * P[a + 1] + w1 * P[b + 1] + w2 * P[c + 1] + w3 * P[d + 1]; o.z = w0 * P[a + 2] + w1 * P[b + 2] + w2 * P[c + 2] + w3 * P[d + 2]; return o; },
    tan(s, o) { R.at(Math.min(len, s + 2), o); const x = o.x, y = o.y, z = o.z; R.at(Math.max(0, s - 2), o); const dx = x - o.x, dy = y - o.y, dz = z - o.z, l = Math.hypot(dx, dy, dz) || 1; o.x = dx / l; o.y = dy / l; o.z = dz / l; return o; },
    near(x, y, z) { let b = 1e18, s = 0; for (let j = 0; j <= M; j++) { const d = (P[j * 3] - x) ** 2 + (P[j * 3 + 1] - y) ** 2 + (P[j * 3 + 2] - z) ** 2; if (d < b) { b = d; s = j; } } return s * dl; } };
  return R;
}
const speedAt = (T, s) => { for (let i = 1; i < T.length; i++) if (s <= T[i][0]) { const k = smooth(T[i - 1][0], T[i][0], s); return T[i - 1][1] + (T[i][1] - T[i - 1][1]) * k; } return T[T.length - 1][1]; };

// ---------- OFFER and DAWN, both on the Turning Ground of chapter one ----------
export const OFFER = { // the plateau is layout.SANCTUM, r 28, y 62. The palm rests on its rim beside the finale spot
  start: { x: 0, y: 62, z: -535, yaw: PI }, palm: { x: -5, y: 62.6, z: -550, r: 4.2 },
  ash: [ { x: -8.5, y: 62.5, z: -543.5, r: 5 }, { x: 0.5, y: 62.5, z: -545.5, r: 5 }, { x: -5, y: 64, z: -552, r: 6 } ], // where he stands to open his hand: thumb, fingers, wrist
  lift: { secs: 7, path: [[-5, 62.6, -550], [-5, 70, -560], [-2, 82, -590], [0, 90, -630], [0, 90, -668]] }, // the closing hand, then through the gate
};
export const DAWN = { start: { x: 0, y: 62, z: -536, yaw: PI }, edge: { x: 0, y: 62, z: -545.5, yaw: PI }, sun: [[0.42, 63.12, -546.1], [0.68, 63.6, -546], [0.95, 63.95, -546.4], [4.2, 65.3, -551.5], [9.5, 68, -563], [21, 72.5, -590], [46, 80, -656], [96, 81, -776], [208, 56, -1004]] }; // where he lets the ember go, and the way it rises

// ---------- PASSAGE: he glides down a throat of light ----------
export const PASSAGE = { x: 0, y: 0, z0: -1000, z1: -1900, r: 17, free: 9, speed: 16, // free: how far from the axis the stick can carry him
  rings: [ [0, 0, -1070], [5, 2, -1130], [-5, 4, -1190], [-6, -3, -1250], [4, -5, -1310], [6, 3, -1370], [0, 6, -1430], [-5, 0, -1490], [0, 0, -1560] ].map(([x, y, z], i) => ({ id: i, x, y, z, r: 3.4 })),
  silhouettes: [ [-60, -10, -1240], [74, 20, -1360], [-52, 34, -1480], [40, -40, -1590], [-80, 0, -1690] ], hush: -1560, white: -1840 }; // hush: the voice breaks off, the light thins. white: from here the picture goes white

// ---------- SHORE STAGE: shore, shell, elder ----------
// Land is made of soft capsules over a shallow bed: [ax, az, bx, bz, radius, y, soft]. Same list for the walk test and the drawn terrain (which may add up to 0.12 m of detail, never more).
export const PADS = [
  [0, -1998, 0, -2016, 5, -0.28, 6], [0, -2016, 5, -2028, 5.5, 0.45, 5], [5, -2028, -2, -2042, 6, 0.6, 5], [-26, -2030, -12, -2036, 4, 0.35, 5], [28, -2022, 34, -2034, 4, 0.4, 5], [-44, -2016, -30, -2026, 5, 0.3, 6],     // the waking beach
  [-2, -2137, -14, -2144, 6.5, 0.6, 5], [-14, -2144, -30, -2150, 5, 0.6, 5], [-30, -2150, -34, -2158, 5, 0.7, 5], [14, -2140, 30, -2148, 4, 0.35, 5],                                                          // coral forest, near side
  [34, -2170, 22, -2180, 6, 0.7, 5], [22, -2180, 12, -2192, 6, 0.6, 5], [-30, -2176, -18, -2186, 4.5, 0.4, 5],                                                                                                // coral forest, far side
  [12, -2192, 4, -2206, 6, 0.6, 5], [4, -2206, 0, -2222, 9, 0.7, 6], [0, -2222, -34, -2226, 5, 0.6, 5], [-37, -2227, -37, -2229, 11, 0.7, 6], [0, -2222, 30, -2220, 5, 0.6, 5],                                    // the bay before the nautilus
  [-38, -2236, -42, -2264, 4.5, 0.5, 5], [-42, -2264, -36, -2300, 4.5, 0.5, 5], [-36, -2300, -14, -2328, 5, 0.5, 5], [-14, -2328, 0, -2348, 5.5, 0.6, 5],                                                      // round the left of it
  [50, -2284, 46, -2304, 5, 0.4, 5], [46, -2304, 16, -2332, 4.5, 0.4, 5], [16, -2332, 0, -2348, 5, 0.5, 5],                                                                                                  // round the right of it
  [0, -2348, 0, -2370, 5.5, 0.6, 4], [0, -2370, 0, -2377, 4, 0.5, 3],                                                                                                                                         // the causeway to Ooma
];
// pearl terraces: plateaus that cross the whole shore, with a sheer front. {z0 (toward +Z), z1, y}
export const TERRACES = [ { z0: -2050, z1: -2068, y: 5.6 }, { z0: -2098, z1: -2110, y: 5.6 } ];
// water without a floor: whoever falls in is carried back to the last safe place. {z0, z1} across, or {x, z, r}
export const DEEP = [ { z0: -2067, z1: -2099 }, { z0: -2109, z1: -2133 }, { x: 0, z: -2446, r: 72 } ];
export const deepAt = (x, z) => { for (let i = 0; i < DEEP.length; i++) { const d = DEEP[i]; if (d.r) { if ((x - d.x) ** 2 + (z - d.z) ** 2 < d.r * d.r) return true; } else if (z <= d.z0 && z >= d.z1) return true; } return false; };
const capsule = (p, x, z) => { const dx = p[2] - p[0], dz = p[3] - p[1], l = dx * dx + dz * dz, k = l > 0 ? clamp(((x - p[0]) * dx + (z - p[1]) * dz) / l) : 0; return Math.hypot(x - p[0] - dx * k, z - p[1] - dz * k); };
export function shoreHeight(x, z) {
  let h = -0.95 + noise2(x * 0.045, (z + 2200) * 0.045) * 0.45; // shallow mirror water, ankle to knee, small sandbanks just under it
  for (let i = 0; i < PADS.length; i++) { const p = PADS[i]; if (z > Math.max(p[1], p[3]) + p[4] + p[6] || z < Math.min(p[1], p[3]) - p[4] - p[6]) continue; const d = capsule(p, x, z); if (d < p[4] + p[6]) h += (Math.max(h, p[5]) - h) * smooth(p[4] + p[6], p[4] - 0.5, d); }
  for (let i = 0; i < DEEP.length; i++) { const e = DEEP[i], d = e.r ? e.r - Math.hypot(x - e.x, z - e.z) : Math.min(e.z0 - z, z - e.z1); if (d > 0) h += (-15 - h) * smooth(0, e.r ? 7 : 3, d); }
  for (let i = 0; i < TERRACES.length; i++) { const t = TERRACES[i], f = Math.sin(x * 0.11 + i * 2) * 1.1; if (z < t.z0 + 2 && z > t.z1 - 2) h += (t.y + noise2(x * 0.08, (z + 2060) * 0.08) * 0.12 - h) * smooth(t.z0 + 0.9 + f * (i ? 0 : 0.6), t.z0 - 0.9 + f * (i ? 0 : 0.6), z) * smooth(t.z1 - 0.9, t.z1 + 0.9, z); }
  return h;
}
export const SHORE_PATH = [[0, -2004], [0, -2016], [5, -2028], [-2, -2042], [-3, -2054], [0, -2066], [2, -2100], [-2, -2110], [-2, -2137], [-14, -2144], [-30, -2150], [-34, -2158], [-20, -2163], [-3, -2166], [15, -2169], [32, -2171], [22, -2180], [12, -2192], [4, -2206], [0, -2220]];
export const SHELL_PATH = [[0, -2220], [-34, -2226], [-38, -2236], [-42, -2264], [-36, -2300], [-14, -2328], [0, -2348]];
export const ELDER_PATH = [[0, -2348], [0, -2376], [-5, -2387], [4, -2399]];

// platforms: every solid he can stand on that is not the ground. kind tells the world owner what to draw. thin: only the top is solid.
// rim: grows out of the edge of a terrace or bank, so a hand finds something to hold. r is what the body feels: drawn edges may reach 0.3 m further, never less far
export const PLATFORMS = [
  // shore: rims of the terraces (pearl shelves that stick out over the deep)
  { id: 'rim0', stage: 'shore', kind: 'rim', x: -3, z: -2054, y: 5.7, r: 5.5 }, { id: 'rim1', stage: 'shore', kind: 'rim', x: 0, z: -2066.5, y: 5.7, r: 4.5 },
  { id: 'rim2', stage: 'shore', kind: 'rim', x: 2, z: -2100.5, y: 5.7, r: 6 }, { id: 'rim3', stage: 'shore', kind: 'rim', x: -2, z: -2108.5, y: 5.7, r: 4.5 }, { id: 'rim4', stage: 'shore', kind: 'rim', x: -2, z: -2135, y: 0.9, r: 7 },
  // shore: coral shelves of the forest, reached from an anemone
  { id: 'shelf0', stage: 'shore', kind: 'shelf', x: -20, z: -2163, y: 7.5, r: 4.4 }, { id: 'shelf1', stage: 'shore', kind: 'shelf', x: -9, z: -2166, y: 8.8, r: 3.8 }, { id: 'shelf2', stage: 'shore', kind: 'shelf', x: 2, z: -2164, y: 10.4, r: 3.8 }, { id: 'shelf3', stage: 'shore', kind: 'shelf', x: 18, z: -2169, y: 8.2, r: 4.6 },
  { id: 'nook0', stage: 'shore', kind: 'shelf', x: 38, z: -2050, y: 9.5, r: 3.6, side: true }, { id: 'nook1', stage: 'shore', kind: 'shelf', x: 10, z: -2152, y: 14.6, r: 3.4, side: true }, // quiet places with motes, off the way
  // shell: nacre columns up to the second singing shell
  { id: 'col0', stage: 'shore', kind: 'column', x: 36, z: -2226, y: 2.6, r: 3.2 }, { id: 'col1', stage: 'shore', kind: 'column', x: 44, z: -2233, y: 5.1, r: 3.1 }, { id: 'col2', stage: 'shore', kind: 'column', x: 37.5, z: -2242, y: 7.6, r: 3.1 }, { id: 'col3', stage: 'shore', kind: 'column', x: 46.5, z: -2248, y: 10, r: 3.3 },
  { id: 'colB', stage: 'shore', kind: 'terrace', x: 50, z: -2271, y: 16, r: 8.2 }, { id: 'nook2', stage: 'shore', kind: 'column', x: 62, z: -2250, y: 13, r: 2.8, side: true },
  // shell: inside the mouth of the nautilus (model base at y 0, centre NAUTILUS)
  { id: 'mouth', stage: 'shore', kind: 'nautilus', x: 0, z: -2276, y: 4, r: 12.5 }, { id: 'colC', stage: 'shore', kind: 'nacre', x: 0, z: -2284, y: 14, r: 7.4 },
  { id: 'reef0', stage: 'shore', kind: 'shelf', x: 9, z: -2224, y: 2.4, r: 3.6 }, // the step under the first lantern of the mouth
  { id: 'nook3', stage: 'shore', kind: 'shelf', x: -58, z: -2262, y: 8, r: 3.6, side: true },
  // elder: her hands rise out of the black water when she wakes. They start `down` and come to y
  { id: 'quay', stage: 'shore', kind: 'rim', x: 0, z: -2374, y: 0.6, r: 4.6 }, { id: 'handL', stage: 'shore', kind: 'hand', x: -5, z: -2386, y: 2.2, down: -9, r: 5.2, off: true }, { id: 'handR', stage: 'shore', kind: 'hand', x: 4.5, z: -2399, y: 4, down: -9, r: 6, off: true },
  // ash: rocks and the bridge that grows back when life returns (without it the gap is a glide)
  { id: 'step0', stage: 'ash', kind: 'rock', x: 0, z: -4486, y: 1.4, r: 3.6 }, { id: 'step1', stage: 'ash', kind: 'rock', x: -9, z: -4487.5, y: 1.2, r: 2.8 }, { id: 'rimA', stage: 'ash', kind: 'rim', x: 11, z: -4558, y: 2.7, r: 4.5 }, { id: 'rimB', stage: 'ash', kind: 'rim', x: 14, z: -4577, y: 2.7, r: 5 },
  { id: 'grow0', stage: 'ash', kind: 'grow', x: 12.5, z: -4567.5, y: 2.6, r: 3.4, off: true, need: 0.45 }, { id: 'nook4', stage: 'ash', kind: 'rock', x: -42, z: -4524, y: 7.4, r: 3.6, side: true }, { id: 'nook5', stage: 'ash', kind: 'rock', x: -35, z: -4533, y: 4.9, r: 2.8, side: true },
  // hearts, RIBS: vertebrae inside two rib cages, reached on warm air
  { id: 'rib0', stage: 'ash', kind: 'vertebra', x: -92, z: -4750, y: 9.5, r: 5 }, { id: 'rib1', stage: 'ash', kind: 'vertebra', x: -90, z: -4783, y: 17, r: 5 }, { id: 'heart0', stage: 'ash', kind: 'heart', x: -92, z: -4817, y: 25, r: 7.6 },
  // hearts, REEF: islands in a pit without a floor
  { id: 'reefA', stage: 'ash', kind: 'reef', x: -41, z: -4870, y: 8, r: 5 }, { id: 'reefB', stage: 'ash', kind: 'reef', x: -4, z: -4893, y: 12, r: 5 }, { id: 'heart2', stage: 'ash', kind: 'heart', x: 30, z: -4880, y: 14, r: 7.6 }, { id: 'rimC', stage: 'ash', kind: 'rim', x: 0, z: -4842, y: 0.5, r: 5 },
  // hearts, PIPES: the place at the top of the moving columns
  { id: 'heart1', stage: 'ash', kind: 'heart', x: 96, z: -4811.5, y: 23.4, r: 7.6 },
];
export const platform = id => PLATFORMS.find(p => p.id === id);
export const NAUTILUS = { x: 0, y: 0, z: -2275, yaw: 0, h: 60, wall: [[-11.5, 8], [-13.5, -6], [-10, -17], [0, -22.5], [10, -17], [13.5, -6], [13.8, 4]] }; // wall: the shell seen from above (offsets from the centre), solid from y 3 to 30
export const OOMA = { x: 0, y: -1.5, z: -2440, h: 70, yaw: 0, face: { x: 0, y: 50, z: -2431 }, hold: { x: 3, y: 41, z: -2413, r: 6.5, secs: 9 } }; // hold: where the right hand ends when it lifts him, he looks up at her a little
export const BOUNCERS2 = [ // anemones, same rules as layout.BOUNCERS. on: the platform they stand on
  { id: 'an0', stage: 'shore', x: -34, z: -2158, r: 2.8, y: null, power: 24, to: [-20, -2163, 7.5] }, // into the coral canopy
  { id: 'an1', stage: 'shore', x: 2, z: -2164, r: 2.0, y: 10.4, on: 'shelf2', power: 20, to: [18, -2169, 8.2] },
  { id: 'an2', stage: 'shore', x: 30, z: -2036, r: 2.6, y: null, power: 27, to: [38, -2050, 9.5], side: true },
  { id: 'an3', stage: 'shore', x: 46.5, z: -2248, r: 2.2, y: 10, on: 'col3', power: 25, to: [50, -2266, 16] },
  { id: 'an4', stage: 'shore', x: 4, z: -2270, r: 2.4, y: 4, on: 'mouth', power: 28, to: [0, -2281, 14] }, // fell short inside the mouth: no way back needed
  { id: 'an5', stage: 'shore', x: -47, z: -2256, r: 2.6, y: null, power: 25, to: [-58, -2262, 8], side: true },
];
// lanterns to be drawn to. chain: which way they lead. dead: asleep until a pulse reaches them (TETHER.wake). next: where he is thrown after release (x, z)
export const TETHERS = [
  { id: 't0', stage: 'shore', chain: 'first', x: -3, y: 9.6, z: -2049.5, next: [-3, -2056] },
  { id: 't1', stage: 'shore', chain: 'gap', x: 1.5, y: 10.6, z: -2081, next: [2, -2100] },
  { id: 't2', stage: 'shore', chain: 'double', x: 2, y: 10.4, z: -2119.5, next: [-1, -2131] }, { id: 't3', stage: 'shore', chain: 'double', x: -2, y: 7.6, z: -2129.5, next: [-2, -2136] },
  { id: 't4', stage: 'shore', chain: 'side', x: 5, y: 16.4, z: -2158, next: [10, -2152], side: true },
  { id: 't5', stage: 'shore', chain: 'mouth', x: 5, y: 9.4, z: -2235, next: [1, -2247] }, { id: 't6', stage: 'shore', chain: 'mouth', x: 1, y: 14.2, z: -2248, next: [0, -2261] }, { id: 't7', stage: 'shore', chain: 'mouth', x: 0, y: 18.6, z: -2261, next: [0, -2281] },
  { id: 't8', stage: 'ash', chain: 'reef', dead: true, x: -12, y: 9, z: -4853, next: [-27, -4861] }, { id: 't9', stage: 'ash', chain: 'reef', dead: true, x: -27, y: 13, z: -4861.5, next: [-41, -4870] },
  { id: 't10', stage: 'ash', chain: 'reef', dead: true, x: -32, y: 14.4, z: -4880.5, next: [-19, -4888] }, { id: 't11', stage: 'ash', chain: 'reef', dead: true, x: -18.5, y: 17, z: -4888, next: [-4, -4893] },
  { id: 't12', stage: 'ash', chain: 'reef', dead: true, x: 9, y: 19, z: -4890, next: [30, -4880] },
];
// singing shells. yaw: the way the open side looks (0 = +Z). Chimes stand round it, order low to high note
const chimes = (x, y, z, r, yaw, from, to) => [0, 1, 2, 3].map(i => { const a = yaw + from + (to - from) * i / 3; return { note: i, x: +(x + Math.sin(a) * r).toFixed(2), y, z: +(z + Math.cos(a) * r).toFixed(2), h: ECHO.high[i] }; });
export const SCALLOPS = [
  { id: 0, notes: 3, x: -39, y: 0.7, z: -2231, yaw: 0.5, r: 1.5, chimes: chimes(-39, 0.7, -2231, 6.4, 0.5, -1.3, 1.3), stand: { x: -36.6, y: 0.7, z: -2226.6 } },
  { id: 1, notes: 4, x: 51.5, y: 16, z: -2275, yaw: -0.35, r: 1.5, chimes: chimes(51.5, 16, -2275, 5.6, -0.35, -1.35, 1.35), stand: { x: 50, y: 16, z: -2269 } },
  { id: 2, notes: 5, x: 0, y: 14, z: -2288, yaw: 0, r: 1.5, chimes: chimes(0, 14, -2288, 5.6, 0, -1.25, 1.25), stand: { x: 0, y: 14, z: -2282 } },
];
export const CORALS = (() => { // the forest: trees of 7 to 15 m, kept clear of the path and of every platform. s: scale of the 12 m model. deterministic
  const r = rng(77), out = [], solid = PLATFORMS.filter(p => p.stage === 'shore'); const free = (x, z, m) => { for (const P of [SHORE_PATH, SHELL_PATH, ELDER_PATH]) for (let i = 0; i < P.length - 1; i++) if (capsule([...P[i], ...P[i + 1]], x, z) < m) return false; for (const p of solid) if (Math.hypot(p.x - x, p.z - z) < p.r + m * 0.6) return false; for (const b of BOUNCERS2) if (Math.hypot(b.x - x, b.z - z) < 6) return false; for (const t of TETHERS) if (Math.hypot(t.x - x, t.z - z) < 6) return false; for (const s of SCALLOPS) if (Math.hypot(s.x - x, s.z - z) < 11) return false; for (const o of out) if (Math.hypot(o.x - x, o.z - z) < 6.5) return false; return true; };
  for (let i = 0; i < 5000 && out.length < 74; i++) { const z = -2004 - r() * 336, x = (r() * 2 - 1) * (z < -2190 ? 86 : 68), n = z < -2190; if (deepAt(x, z) || (n && Math.hypot(x, z + 2275) < 40) || (n && Math.abs(x) < 26 && z > -2240)) continue; if (!free(x, z, 5.4)) continue; out.push({ x: +x.toFixed(1), z: +z.toFixed(1), s: +(0.6 + r() * 0.65).toFixed(2), yaw: +(r() * 6.28).toFixed(2), r: 0.85, tint: Math.floor(r() * 3) }); }
  return out; })();
export const FIRST_STATUE = { x: 17, z: -2187, yaw: 2.6 }; // the one that is not a statue (w04, w05)
export const NIM_KIN = [ { x: 0, y: 2.4, z: -2022 }, { x: 9, y: 3.5, z: -2034 }, { x: -9, y: 4, z: -2038 } ]; // where the others of his kind play
export const ISURA_MOUNT = { x: 11, y: 42, z: -2411 }; // she comes alongside the lifted hand

// ---------- FLIGHT: one rail from the hand to the grey border. speed: [metres along the rail, m/s] ----------
export const RAIL = makeRail([
  [11, 42, -2411], [32, 44, -2416], [58, 45, -2436], [66, 42, -2474], [44, 36, -2518], [10, 32, -2560], [-22, 28, -2606], [-34, 26, -2660], [-8, 30, -2716], [30, 34, -2764], [44, 30, -2822], [18, 22, -2880], [-24, 20, -2932], [-40, 26, -2988], [-14, 36, -3044], [16, 44, -3094],
  [22, 30, -3146], [10, 11, -3196], [-8, 5.5, -3250], [-24, 5, -3312], [-14, 5, -3376], [16, 6, -3436], [30, 12, -3492], [18, 32, -3544], [-4, 62, -3592], [-14, 94, -3638], [-8, 124, -3686], [8, 146, -3744], [16, 154, -3812], [4, 152, -3880], [-14, 146, -3946], [-16, 134, -4008], [-2, 112, -4066], [10, 84, -4122], [10, 58, -4180], [2, 38, -4240], [-6, 24, -4300], [-4, 11, -4352], [0, 4.2, -4400] ]);
export const RAIL_SPEED = [[0, 5], [70, 11], [160, 15], [250, 22], [420, 23], [760, 22], [830, 34], [930, 36], [1130, 28], [1230, 24], [1370, 16], [1490, 13], [1750, 14], [1950, 21], [2150, 15], [RAIL.len - 60, 11], [RAIL.len, 3]];
export const railSpeed = s => speedAt(RAIL_SPEED, s);
const S0 = z => { let j = 0; while (j < RAIL.count - 1 && RAIL.data[j * 3 + 2] > z) j++; return +(j * RAIL.step).toFixed(1); }; // metres along the rail where it first passes a z
export const FLIGHT = { curtain: S0(-2536), canyon: [S0(-2548), S0(-3100)], dive: S0(-3110), skim: [S0(-3215), S0(-3470)], climb: S0(-3500), breach: S0(-3662), stars: [S0(-3690), S0(-4030)], grey: S0(-4040), end: RAIL.len, half: 25, top: 64 }; // metres along the rail. curtain: a fall of light he passes, the stages change behind it. half, top: inner half width and height of the canyon walls round the rail
const onRail = (s, ox, oy, o = { x: 0, y: 0, z: 0 }) => { const t = { x: 0, y: 0, z: 0 }; RAIL.at(s, o); RAIL.tan(s, t); const l = Math.hypot(t.x, t.z) || 1; return { x: +(o.x - t.z / l * ox).toFixed(2), y: +(o.y + oy).toFixed(2), z: +(o.z + t.x / l * ox).toFixed(2), s: +s.toFixed(1), ox, oy, yaw: +Math.atan2(t.x, t.z).toFixed(3) }; }; // ox: metres to his right, oy: up
export const RINGS = [ [250, 0, 0], [310, 4, 1], [370, -4, 2], [440, -5, -1], [505, 0, -2], [575, 5, 0], [645, 3, 2], [715, -4, 0], [850, 0, 0], [905, 0, 1], [1010, 4, 0], [1075, -4, 1], [1140, 0, 0], [1330, 0, 2], [1390, 3, 0], [1450, 0, 0], [1590, -4, 1], [1680, 4, -1], [1770, 0, 2], [1893, -3, 0], [1968, 3, 1], [2036, 0, 0], [2112, -2, 1] ].map(([s, x, y], id) => ({ id, ...onRail(s, x, y), r: 3.6 }));
export const ARCHES = [ [285, 30], [350, 34], [420, 28], [485, 36], [560, 30], [625, 34], [700, 30], [770, 40] ].map(([s, w], id) => ({ id, ...onRail(s, 0, 0), w, h: w * 0.9 })); // the rail passes through the middle of each

// ---------- ASH STAGE: ash, hearts, husk ----------
export const ASH_PATH = [[0, -4402], [-6, -4430], [3, -4456], [-3, -4482], [-4, -4500], [2, -4530], [11, -4556], [14, -4578], [8, -4604], [0, -4640], [0, -4672]];
export const HUB_PATH = [[0, -4672], [-44, -4690], [-78, -4712], [-92, -4722]]; // to the RIBS. Mirrored in x it leads to the PIPES
export const CHASM = { ax: -90, az: -4574, bx: 90, bz: -4561, half: 5.4 };   // the crack across the way, 11 m
export const REEF_PIT = [[-2, -4857, -40, -4870, 10.5], [-40, -4870, -4, -4896, 13], [-4, -4896, 34, -4880, 14]]; // capsules without a floor
export const PIPE_PIT = [84, -4730, 94, -4806, 13, -2.6, 7];
export const RIDGE = { z0: -4490, z1: -4600, y: 2.6 };
export function ashHeight(x, z) {
  const hx = x - HUSK.x, hz = z - HUSK.z, hr = Math.hypot(hx, hz), flat = smooth(58, 44, hr); // the glass floor is dead level
  let h = (noise2(x * 0.034, (z + 4600) * 0.034) * 0.75 + noise2(x * 0.11 + 7, (z + 4600) * 0.11) * 0.16) * (1 - flat);
  h += RIDGE.y * smooth(RIDGE.z0 + 1.1, RIDGE.z0 - 1.1, z + Math.sin(x * 0.13) * 1.4) * smooth(RIDGE.z1 - 22, RIDGE.z1 + 8, z);
  { const side = z > -4640 ? Math.abs(x) - 52 : hr - 140; if (side > 0 && z < -4380) h += Math.min(15, side * side * 0.05 + side * 0.18) * smooth(-4660, -4630, z) + (z > -4640 ? 0 : Math.min(15, side * side * 0.05) * smooth(-4630, -4660, z)); } // the land rises to its rim
  { const p = PIPE_PIT, d = capsule(p, x, z); if (d < p[4] + p[6]) h += (p[5] - h) * smooth(p[4] + p[6], p[4] - 2, d); }
  { const c = CHASM, k = clamp((x - c.ax) / (c.bx - c.ax)), d = c.half - Math.abs(z - (c.az + (c.bz - c.az) * k) - Math.sin(x * 0.21) * 0.7); if (d > 0) h += (-60 - h) * smooth(0, 1.6, d); }
  for (let i = 0; i < REEF_PIT.length; i++) { const p = REEF_PIT[i], d = p[4] - capsule(p, x, z); if (d > 0) h += (-60 - h) * smooth(0, 2.4, d); }
  return h;
}
export const RIBCAGES = [ { x: -92, z: -4748, h: 36, len: 39, yaw: 0 }, { x: -91, z: -4789, h: 44, len: 47, yaw: 0 }, { x: -5, z: -4470, h: 17, len: 18, yaw: 0.25 }, { x: 34, z: -4524, h: 26, len: 28, yaw: -0.7 }, { x: 58, z: -4664, h: 30, len: 32, yaw: 1.1 } ]; // base y = the ground there, tunnel along local Z. The first two hold the RIBS course, the third is the first shelter
// anything that splits a grief wave. He is safe within r, best on the side away from the husk. `statue` ones shelter only when woken (or when their id is woken)
export const SHELTERS = [ { kind: 'rib', x: -5, z: -4470, r: 7 }, { kind: 'rock', x: 7, z: -4508, r: 3.6, h: 4 }, { kind: 'rock', x: -9, z: -4536, r: 3.6, h: 3.6 }, { kind: 'rock', x: 20, z: -4590, r: 4, h: 4.4 }, { kind: 'rock', x: -10, z: -4622, r: 4, h: 5 }, { kind: 'rock', x: 14, z: -4668, r: 4, h: 5 }, { kind: 'rock', x: -40, z: -4684, r: 4, h: 5 }, { kind: 'rock', x: 40, z: -4684, r: 4, h: 5 }, { kind: 'rock', x: -76, z: -4706, r: 3.8, h: 4 }, { kind: 'rock', x: 76, z: -4706, r: 3.8, h: 4 },
  { kind: 'rock', x: -58, z: -4816, r: 4, h: 5 }, { kind: 'rock', x: 56, z: -4816, r: 4, h: 5 }, { kind: 'rock', x: 10, z: -4838, r: 3.6, h: 4 } ];
export const STATUES = [ // ash figures. w: wakes as part of the story. group: wakes with that heart (0 ribs, 1 pipes, 2 reef). hug: turned to each other in pairs
  { id: 's0', x: 9, z: -4455, yaw: 0.4, w: 'first' }, { id: 's1', x: -10, z: -4504, yaw: 1.1 }, { id: 's2', x: 6, z: -4543, yaw: 2.4 }, { id: 's3', x: 3.4, z: -4545, yaw: -0.7, hug: 's2' }, { id: 's4', x: -8, z: -4590, yaw: 0.2 }, { id: 's5', x: 10, z: -4618, yaw: 5.7 }, { id: 's6', x: -14, z: -4648, yaw: 0.9 }, { id: 's7', x: 16, z: -4650, yaw: 5.4 },
  { id: 's8', x: -60, z: -4694, yaw: 1.4, group: 0 }, { id: 's9', x: -78, z: -4728, yaw: 1.9, group: 0 }, { id: 's10', x: -104, z: -4722, yaw: 2.4, group: 0 }, { id: 's11', x: -72, z: -4790, yaw: 1.2, group: 0 }, { id: 's12', x: -110, z: -4800, yaw: 1.4, group: 0 },
  { id: 's13', x: 60, z: -4694, yaw: 4.9, group: 1 }, { id: 's14', x: 72, z: -4722, yaw: 4.4, group: 1 }, { id: 's15', x: 112, z: -4742, yaw: 4.6, group: 1 }, { id: 's16', x: 70, z: -4784, yaw: 5.0, group: 1 }, { id: 's17', x: 114, z: -4790, yaw: 4.8, group: 1 },
  { id: 's18', x: -14, z: -4838, yaw: 0.2, group: 2 }, { id: 's19', x: 24, z: -4846, yaw: 5.9, group: 2 }, { id: 's20', x: -58, z: -4850, yaw: 0.7, group: 2 }, { id: 's21', x: 62, z: -4860, yaw: 5.4, group: 2 }, { id: 's22', x: -26, z: -4826, yaw: 0.4, group: 2 },
];
export const HEARTS = [ // radius of the pulse he must hold beside it: 4. start: where the course begins
  { id: 0, name: 'ribs', x: -92, y: 25, z: -4819, start: { x: -90, z: -4720 }, stand: { x: -92, y: 25, z: -4813.5 }, color: [1, 0.55, 0.3] },
  { id: 1, name: 'pipes', x: 96, y: 23.4, z: -4813.5, start: { x: 80, z: -4720 }, stand: { x: 96, y: 23.4, z: -4808 }, color: [1, 0.72, 0.36] },
  { id: 2, name: 'reef', x: 31.5, y: 14, z: -4880, start: { x: 0, z: -4840 }, stand: { x: 26.5, y: 14, z: -4881 }, color: [0.5, 0.95, 0.85] },
];
// PIPES: each column goes between lo and hi. Even and odd ones take turns, so the next one is always down while he stands high, and lifts him in its turn
export const PIPES = { period: 7, move: 1.5, warn: 0.6, list: [ [80, -4731], [88, -4737], [95, -4744], [89, -4753], [82, -4761], [88, -4770], [96, -4777], [91, -4786], [92, -4797] ].map(([x, z], i) => ({ id: i, x, z, r: 3.3, hi: +(2.4 + i * 2.6).toFixed(2), lo: +(2.4 + i * 2.6 - 4.4).toFixed(2), odd: i & 1 })) };
export function pipeY(p, t) { // top of a column at time t of the stage clock
  const T = PIPES.period, M = PIPES.move, u = (((t + (p.odd ? T / 2 : 0)) % T) + T) % T; // goes up at 0, down at T/2
  return p.lo + (p.hi - p.lo) * (u < T / 2 ? smooth(0, M, u) : 1 - smooth(T / 2, T / 2 + M, u));
}
export const UPDRAFTS2 = [ // same rules as layout.UPDRAFTS
  { id: 'u0', stage: 'ash', x: -92, z: -4728, r: 4.4, y0: 0, y1: 17 }, { id: 'u1', stage: 'ash', x: -96, z: -4761, r: 4.2, y0: 5, y1: 25.5 }, { id: 'u2', stage: 'ash', x: -90, z: -4795, r: 4.2, y0: 12, y1: 35 },
  { id: 'u3', stage: 'shore', x: -58, z: -2273, r: 3.6, y0: 0, y1: 22, side: true }, // beside a quiet shelf: a look over the bay
];
export const SUN = { x: 0, y: 5, z: -4770, h: 24, rings: { r0: 7, r1: 38, speed: 7, high: 0.9, every: 5 }, // ember rings roll outward over the floor, he jumps them
  shelters: [ [-9, -4744], [10, -4748], [-16, -4756], [17, -4760], [-12, -4776], [13, -4780] ].map(([x, z], i) => ({ id: 'k' + i, x, z, r: 3.2, yaw: Math.atan2(-x, -4770 - z) })), // the woken who came in with him
  tears: [ { x: -13, z: -4762, y: 26 }, { x: 14, z: -4768, y: 26 }, { x: 2, z: -4751, y: 26 } ], answer: { x: 0, z: -4757, r: 5 },
  statues: Array.from({ length: 14 }, (_, i) => { const a = (i + 0.5) / 14 * PI * 2, r = 29 + (i % 3) * 1.6; return { id: 'c' + i, x: +(Math.sin(a) * r).toFixed(2), z: +(-4770 + Math.cos(a) * r).toFixed(2), yaw: +(a + PI).toFixed(3), tear: { 2: 0, 11: 1, 6: 2 }[i] }; }) }; // all of them face the centre. tear: takes that tear

// ---------- HOMEWARD: from the open husk round the land he brought back, and through the gate ----------
export const HOMEWARD = makeRail([ [0, 1.5, -4714], [6, 12, -4690], [36, 26, -4672], [84, 36, -4690], [122, 42, -4742], [124, 44, -4812], [84, 44, -4872], [20, 42, -4906], [-52, 40, -4892], [-104, 38, -4842], [-118, 34, -4776], [-96, 28, -4708], [-46, 22, -4656], [-8, 16, -4608], [10, 14, -4556], [-4, 16, -4500], [-4, 24, -4446], [0, 36, -4390], [0, 44, -4330] ]);
export const HOMEWARD_SPEED = [[0, 3], [50, 14], [160, 20], [HOMEWARD.len - 160, 19], [HOMEWARD.len, 24]];
export const homewardSpeed = s => speedAt(HOMEWARD_SPEED, s);

// additive (story): what there is to do on the way home. Rings of light and motes along HOMEWARD: [s, x to his right, y]
const onHome = (s, x, y) => { const p = HOMEWARD.at(s, {}), t = HOMEWARD.tan(s, {}), l = Math.hypot(t.x, t.z) || 1; return { s, ox: x, oy: y, x: +(p.x - t.z / l * x).toFixed(2), y: +(p.y + y).toFixed(2), z: +(p.z + t.x / l * x).toFixed(2), yaw: Math.atan2(t.x, t.z) }; };
export const RINGS_HOME = [ [92, 0, 1], [150, -4, 0], [212, 4, -1], [286, 0, 2], [362, -4, 0], [446, 3, -1], [524, -3, 1], [598, 4, 0], [676, 0, -1], [752, -3, 1] ].map(([s, x, y], id) => ({ id, ...onHome(s, x, y), r: 3.8 }));
// ---------- motes. ride: s along RAIL ----------
const R3 = (l, stage) => l.map(([x, y, z]) => ({ stage, x, y, z }));
export const MOTES2 = [
  ...R3([[3, 1, -1100], [-4, 4, -1160], [-6, 0, -1220], [2, -5, -1280], [6, -1, -1340], [3, 5, -1400]], 'passage'),
  ...R3([[-20, 1.6, -2033], [-38, 1.5, -2021], [38, 10.8, -2050], [40, 10.8, -2048.6], [1, 8.4, -2074], [2, 9.6, -2089], [0, 7.6, -2124], [25, 1.6, -2146], [-26, 9.8, -2160], [-9, 10.2, -2166], [10, 12.6, -2167], [10, 16, -2152], [11.4, 16, -2150.6], [-24, 1.7, -2181]], 'shore'),
  ...R3([[-22, 1.9, -2224.6], [44, 6.5, -2233], [49, 17.4, -2258], [62, 14.4, -2250], [2.6, 11.4, -2241.5], [0.4, 16.6, -2255], [-7, 5.4, -2280], [-58, 9.4, -2262], [-58, 18, -2273], [-40, 1.7, -2282], [31, 1.7, -2318]], 'shore'),
  ...[[280, -3, 0], [405, -5, 1], [540, 3, -1], [680, 0, 1], [875, 0, 1], [1040, 0, 1], [1110, -2, 0], [1360, 2, 1], [1540, 0, 0], [1640, 0, 1]].map(([s, x, y]) => ({ stage: 'flight', ...onRail(s, x, y) })),
  ...R3([[-22, 1.6, -4436], [-5, 2, -4470], [24, 1.7, -4474], [-42, 8.8, -4524], [34, 4.4, -4524], [12.5, 5.6, -4567], [-24, 4, -4584], [28, 1.6, -4640]], 'ash'),
  ...R3([[-92, 9, -4728], [-92, 15, -4739], [-96, 20, -4761], [-92, 22.6, -4773], [-90, 30, -4795], [-91, 30.5, -4805], [84, 5.6, -4734], [92, 11, -4749], [84.5, 14.8, -4757], [93.5, 22, -4781], [-19, 11.5, -4857], [-34, 11.6, -4866], [-25, 15.6, -4884], [2, 17.4, -4892], [18, 18.2, -4886], [110, 1.6, -4700], [-112, 1.6, -4708], [-52, 1.6, -4838], [66, 1.6, -4836]], 'ash'),
  ...R3([[-22, 1.5, -4770], [22, 1.5, -4774], [0, 1.5, -4798]], 'ash'),
  ...[[120, -2, 1], [180, 0, 0], [248, 3, 1], [324, -2, 1], [402, 0, 0], [486, 1, 0], [560, 0, 1], [636, 2, 0], [714, -2, 0], [790, 0, 0], [826, 2, 1], [860, 0, 1]].map(([s, x, y]) => { const { x: X, y: Yy, z } = onHome(s, x, y); return { stage: 'ash', x: X, y: Yy, z }; }), // the way home (at the end, so that saved ids stay what they are)
].map((m, id) => ({ id, ...m }));

// ---------- edges of the world: writes how far outside he is and the way out. d <= 0: inside ----------
export function edgeAt(stage, x, z, o) {
  o.d = -1; o.x = 0; o.z = 0;
  if (stage === 'shore') {
    if (z > -2190) { o.d = Math.abs(x) - 62; o.x = Math.sign(x); if (z + 2000 > o.d) { o.d = z + 2000; o.x = 0; o.z = 1; } }
    else { const dx = x, dz = z + 2272, r = Math.hypot(dx, dz) || 1; o.d = r - 84; o.x = dx / r; o.z = dz / r; if (z < -2340 && Math.abs(x) < 12) o.d = -1; }
  } else if (stage === 'ash') {
    if (z > -4640) { o.d = Math.abs(x) - 58; o.x = Math.sign(x); if (z + 4392 > o.d) { o.d = z + 4392; o.x = 0; o.z = 1; } }
    else { const dz = z - HUSK.z, r = Math.hypot(x, dz) || 1; o.d = r - 150; o.x = x / r; o.z = dz / r; if (z > -4660 && Math.abs(x) < 58) o.d = -1; }
  }
  return o;
}

// ---------- checkpoints and starts. Order is the way. beat: the beat he is in there ----------
export const CHECKPOINTS2 = [
  { id: 'offer', beat: 'offer', stage: 'home', x: 0, y: 62, z: -535, yaw: PI }, { id: 'passage', beat: 'passage', stage: 'passage', x: 0, y: 0, z: -1004, yaw: PI },
  { id: 'shore', beat: 'shore', stage: 'shore', x: 0, y: null, z: -2008, yaw: PI }, { id: 'terrace1', beat: 'shore', stage: 'shore', x: -2, y: 5.7, z: -2059, yaw: PI }, { id: 'terrace2', beat: 'shore', stage: 'shore', x: 0, y: 5.7, z: -2104, yaw: PI }, { id: 'forest', beat: 'shore', stage: 'shore', x: -2, y: 0.9, z: -2137, yaw: PI + 0.9 }, { id: 'statue', beat: 'shore', stage: 'shore', x: 24, y: null, z: -2178, yaw: PI - 0.7 },
  { id: 'bay', beat: 'shell', stage: 'shore', x: 2, y: null, z: -2212, yaw: PI }, { id: 'shellA', beat: 'shell', stage: 'shore', x: -32, y: null, z: -2225, yaw: PI - 0.9 + 1.8 }, { id: 'shellB', beat: 'shell', stage: 'shore', x: 50, y: 16, z: -2266, yaw: PI }, { id: 'shellC', beat: 'shell', stage: 'shore', x: 0, y: 14, z: -2280, yaw: PI },
  { id: 'elder', beat: 'elder', stage: 'shore', x: 0, y: null, z: -2352, yaw: PI }, { id: 'hold', beat: 'elder', stage: 'shore', x: 3, y: 41, z: -2412, yaw: PI, held: true }, { id: 'flight', beat: 'flight', stage: 'shore', x: 11, y: 42, z: -2411, yaw: 1.35, ride: true },
  { id: 'ash', beat: 'ash', stage: 'ash', x: 0, y: null, z: -4406, yaw: PI }, { id: 'ribs1', beat: 'ash', stage: 'ash', x: -4, y: null, z: -4478, yaw: PI }, { id: 'chasm', beat: 'ash', stage: 'ash', x: 9, y: null, z: -4550, yaw: PI }, { id: 'beyond', beat: 'ash', stage: 'ash', x: 13, y: 2.7, z: -4579, yaw: PI },
  { id: 'hearts', beat: 'hearts', stage: 'ash', x: 0, y: null, z: -4650, yaw: PI }, { id: 'heart0', beat: 'hearts', stage: 'ash', x: -90, y: null, z: -4718, yaw: PI }, { id: 'heart1', beat: 'hearts', stage: 'ash', x: 79, y: null, z: -4719, yaw: PI }, { id: 'heart2', beat: 'hearts', stage: 'ash', x: 0, y: 0.5, z: -4840, yaw: PI + 0.8 },
  { id: 'sun', beat: 'sun', stage: 'ash', x: 0, y: 0, z: -4738, yaw: PI }, { id: 'homeward', beat: 'homeward', stage: 'ash', x: 0, y: null, z: -4712, yaw: 0, ride: true }, { id: 'dawn', beat: 'dawn', stage: 'home', x: 0, y: 62, z: -536, yaw: PI },
];
export const checkpoint = id => CHECKPOINTS2.find(c => c.id === id);
export const BEATS2 = ['offer', 'passage', 'shore', 'shell', 'elder', 'flight', 'ash', 'hearts', 'sun', 'homeward', 'dawn'];
export const HASHES = { platform: 'offer', 'far-shore': 'shore', 'quiet-sun': 'ash' };
export const startOf = beat => CHECKPOINTS2.find(c => c.beat === beat) || null;

// ---------- what a stage is, for core/stages.js, physics, camera and the player ----------
// height: the ground (-1e3 = none). water: surface or null, wade: how deep he can ever sink where the water is shallow. voidY: below this he is carried back. models: packs/<name>.glb and pack/geo_<stage>.glb
const NONE = () => -1e3;
export const STAGES2 = {
  passage: { z0: -950, z1: -1950, height: NONE, water: null, voidY: -1e9, models: [] },
  shore: { z0: -1950, z1: -2530, height: shoreHeight, water: SEA_Y, wade: 1.05, surface: 'sand', deep: deepAt, voidY: -2.2, models: ['coral', 'anemone', 'jelly', 'statue', 'scallop', 'columns', 'nautilus', 'elder', 'leviathan'] },
  flight: { z0: -2400, z1: -4410, height: NONE, water: null, voidY: -1e9, models: ['leviathan', 'coral'] },
  ash: { z0: -4384, z1: -5200, height: ashHeight, water: null, surface: 'ash', voidY: -16, models: ['statue', 'ribs', 'husk', 'heart', 'jelly', 'sun', 'leviathan', 'coral', 'anemone'] },
};
export const NEXT = { home: 'passage', passage: 'shore', shore: 'flight', flight: 'ash', ash: 'home' };
