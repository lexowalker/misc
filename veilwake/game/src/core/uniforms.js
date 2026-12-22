import * as THREE from 'three';
// Shared by every patched material. NEVER replace the {value} objects, only mutate .value
export const U = {
  uTime: { value: 0 },
  uPlayer: { value: new THREE.Vector3() },               // feet position
  uPlayerGlow: { value: 1 },                              // strength of ground glow around the player
  uPulse: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -999, 0, 0)) }, // xyz origin, w = current radius
  uPulseAmp: { value: new THREE.Vector3(0, 0, 0) },       // per pulse fade 0..1
  uMoonDir: { value: new THREE.Vector3(0.35, 0.72, 0.6).normalize() }, // toward the moon
  uMoonCol: { value: new THREE.Color(0.55, 0.75, 1.15) },
  uSkyAmb: { value: new THREE.Color(0.030, 0.050, 0.085) },
  uGndAmb: { value: new THREE.Color(0.012, 0.020, 0.024) },
  uFogCol: { value: new THREE.Color(0.030, 0.060, 0.085) },
  uFogCol2: { value: new THREE.Color(0.10, 0.18, 0.24) }, // toward moon / horizon inscatter
  uFog: { value: new THREE.Vector4(0.012, 0.09, -4, 0.7) }, // density, height falloff, base height, noise amount
  uGlow: { value: 1 },                                    // global bioluminescence multiplier
  uWake: { value: 0 },                                    // 0..1 how awake the fen is (stones)
  uRift: { value: 0 },                                    // 0..1 cataclysm intensity
  uRiftCol: { value: new THREE.Color(0.60, 0.32, 1.36) },
  uWind: { value: new THREE.Vector3(0.7, 0.3, 1) },       // dir xz, strength
  uVol: { value: null }, uVolDir: { value: null },        // light volume sampler3D (rgb irradiance / dir)
  uVolMin: { value: new THREE.Vector3(-120, -12, -570) },
  uVolSize: { value: new THREE.Vector3(240, 90, 610) },
  uVolOn: { value: 0 },
  // --- render owner additions (written by render/sky.js every frame) ---
  uMist: { value: new THREE.Vector4(0, 0.6, -4, 0.8) },   // thin ground-hugging layer: density, height falloff, base height, noise amount
  uMoonPos: { value: new THREE.Vector3(-0.47, 0.36, -0.8).normalize() }, // where the moon is SEEN (uMoonDir is where its light comes from, a little higher)
  uShadow: { value: new THREE.Vector4(0, 0, 0, 1e6) },    // shadow map centre xyz, usable radius (shadows fade out there)
  uGobo: { value: new THREE.Vector4(0, 0.4, 0.05, 0) },   // moonlight cookie (canopy or cloud gaps): amount, scale, drift speed, unused
  uFillPos: { value: new THREE.Vector3() }, uFillCol: { value: new THREE.Color(0, 0, 0) }, // hero fill, near the player only
  // --- chapters two and three (written by render/sky.js and far/env.js) ---
  uLampP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 1)) }, uLampC: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) }, uLampN: { value: 0 }, // up to four small lamps that need no THREE light: xyz, 1 / reach^2 | colour | how many
  uDay: { value: new THREE.Vector4(0, 0, 0, 0) },         // the morning at home: x how much of the sky is day, y strength of the sun's disc and glow, z height of the sun, w how much the clouds burn
  uDayZ: { value: new THREE.Color(0, 0, 0) }, uDayH: { value: new THREE.Color(0, 0, 0) }, uDayG: { value: new THREE.Color(0, 0, 0) }, // zenith, horizon, glow round the sun
  uFogWall: { value: new THREE.Vector4(0, -1, 0, 1) },       // a wall of mist across the way: z where it begins, z where it is full, strength, height it reaches
};
