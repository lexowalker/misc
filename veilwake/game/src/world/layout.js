// Single source of truth for where things are. Units metres. Player travels toward -Z.
export const WATER_Y = -6;
export const SPAWN = { x: 0, z: 8, yaw: Math.PI };      // yaw PI faces -Z
export const ZONES = [
  { name: 'gloam', z0: 60, z1: -138 }, { name: 'pass', z0: -138, z1: -172 },
  { name: 'fen', z0: -172, z1: -384 }, { name: 'isles', z0: -384, z1: -488 }, { name: 'sanctum', z0: -488, z1: -900 },
];
// main path through the wood, pass and into the fen (x,z). Terrain is flattened and cleared of trees along it.
export const PATH = [[0, 14], [0, 0], [6, -18], [-7, -38], [-12, -56], [2, -74], [13, -92], [6, -112], [0, -130], [-3, -146], [2, -160], [0, -174], [0, -196], [0, -222]];
export const LANTERNS = [[3.2, -4], [2, -24], [-11, -40], [-8, -62], [6, -76], [17, -92], [9, -116], [-4, -132]];
export const NIM_SPOT = { x: 10, z: -97 };               // small clearing in the gloamwood
export const LOGS = [                                     // fallen trunks to hop: x,z,len,radius,yaw
  { x: -10, z: -48, len: 11, r: 0.75, yaw: 0.25 }, { x: 7, z: -82, len: 12, r: 0.95, yaw: -0.35 }, { x: 2, z: -122, len: 12, r: 1.0, yaw: 0.1 } ];
export const STONES = [ // songstones
  { id: 0, x: -58, z: -240, y: null },                   // on a ground islet (terrain height)
  { id: 1, x: 62, z: -276, y: 13.5 },                    // top of the shelf mushrooms
  { id: 2, x: -40, z: -334, y: 6 },                      // rock mesa reached by glide
];
// bounce caps launch the player. y null = terrain or water surface. power = launch speed (gravity 26: height = power^2 / 52).
// to: [x, z, y] optional landing spot, the player module gently steers the flight there unless the stick disagrees
export const BOUNCERS = [
  { x: -22, z: -226, r: 2.6, y: null, power: 15, to: [-36, -232, -5] }, { x: -36, z: -232, r: 2.8, y: null, power: 15, to: [-49, -238, -5] },
  { x: 33, z: -262, r: 3.0, y: null, power: 24, to: [40, -270, 4.6] },
  { x: 8, z: -318, r: 3.2, y: null, power: 30, to: [-12, -314, 8.4] },
];
// walkable mushroom shelves / platforms: flat-domed discs. x,z,top y, radius, stem radius
export const SHELVES = [
  { x: 40, z: -270, y: 4.6, r: 4.2 }, { x: 49, z: -262.5, y: 7.6, r: 3.9 }, { x: 58, z: -266, y: 10.6, r: 3.8 }, { x: 62, z: -276, y: 13.5, r: 6.0 },
  { x: 34, z: -290, y: 11.0, r: 4.6 }, { x: 12, z: -302, y: 9.4, r: 4.6 }, { x: -12, z: -314, y: 8.4, r: 4.2 },
];
export const MESAS = [{ x: -40, z: -334, y: 6, r: 8.5 }]; // rock mesa carrying stone 2, sheer sides
export const LIFT = { x: 0, z: -352, r: 5, top: 17 };      // light column after all stones
export const ISLES = [ // floating islands: x,z, top y, radius
  { x: 0, z: -372, y: 14, r: 9 }, { x: 10, z: -387, y: 15.6, r: 5.2 }, { x: 3, z: -400.5, y: 18.4, r: 5.5 }, { x: -13, z: -411, y: 23, r: 6 },
  { x: -25.5, z: -422.5, y: 25.2, r: 5.4 }, { x: -20, z: -441, y: 33, r: 6.5 }, { x: 2, z: -450, y: 38, r: 6 }, { x: 20, z: -458, y: 44, r: 6 },
  { x: 14, z: -474, y: 52, r: 6.5 },
];
export const UPDRAFTS = [ { x: -23.5, z: -432.5, r: 4, y0: 10, y1: 40 }, { x: -9, z: -446, r: 4, y0: 16, y1: 46 }, { x: 11, z: -454, r: 4, y0: 20, y1: 50 }, { x: 18, z: -466, r: 4, y0: 24, y1: 60 }, { x: 8, z: -486, r: 4.5, y0: 30, y1: 72 },
  { x: -4.5, z: -406, r: 3.6, y0: 4, y1: 29 } ]; // last one: isle 2 to isle 3, the first updraft the player meets
export const FRAYS = [ { x: -20, z: -417, y: 27.5 }, { x: 2, z: -455, y: 40 }, { x: 14.6, z: -479.2, y: 54 }, { x: 30, z: -300, y: 1 }, { x: -20, z: -300, y: 0 } ];
export const SANCTUM = { x: 0, z: -520, y: 62, r: 28 };
export const ORUN_SPOT = { x: 0, z: -522 };
export const GATE = { x: 0, y: 40, z: -660, height: 110 };
export const FINALE_SPOT = { x: 0, z: -543 };             // edge of the sanctum facing the gate
export const CHECKPOINTS = [ // x,z,(y null = ground), yaw
  { x: 0, z: 8, yaw: Math.PI }, { x: 2, z: -74, yaw: Math.PI }, { x: 0, z: -130, yaw: Math.PI }, { x: 0, z: -178, yaw: Math.PI },
  { x: 0, z: -224, yaw: Math.PI }, { x: -50, z: -238, yaw: Math.PI }, { x: 28, z: -262, yaw: Math.PI }, { x: 62, z: -272, y: 13.5, yaw: Math.PI }, { x: -40, z: -330, y: 6, yaw: Math.PI },
  { x: 0, z: -340, yaw: Math.PI }, { x: 0, z: -372, y: 14, yaw: Math.PI }, { x: -13, z: -411, y: 23, yaw: Math.PI }, { x: -20, z: -441, y: 33, yaw: Math.PI },
  { x: 15.2, z: -470.6, y: 52, yaw: Math.PI }, { x: 0, z: -500, y: 62, yaw: Math.PI },
];
export const VOID_Y = -24;  // respawn below this in isles; in fen deep water is only wading depth
export function zoneAt(z) { for (const s of ZONES) if (z <= s.z0 && z > s.z1) return s.name; return z > 0 ? 'gloam' : 'sanctum'; }
export function pathDist(x, z) { // distance to the main path polyline
  let best = 1e9;
  for (let i = 0; i < PATH.length - 1; i++) {
    const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], dx = bx - ax, dz = bz - az;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - ax - dx * k, z - az - dz * k));
  }
  return best;
}
