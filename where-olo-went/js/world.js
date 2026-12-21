// Where Olo went: the island. Terrain, sky, sea, grass, scenery and every platform.
// Axes: x east, y up, z south. Units are roughly metres. The sea is at y = 0.

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- value noise ----------
function hash2(i, j) { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return lerp(lerp(hash2(i, j), hash2(i + 1, j), a), lerp(hash2(i, j + 1), hash2(i + 1, j + 1), a), b);
}
const fbm = (x, y) => noise(x, y) * .55 + noise(x * 2.1 + 9, y * 2.1 - 4) * .3 + noise(x * 4.3 - 7, y * 4.3 + 3) * .15;

// ---------- places ----------
const PLACE = {
  nest:   { x: 0,    z: 126, y: 2.6, r: 13 },
  wood:   { x: -105, z: 10,  y: 5,   r: 26, name: 'The Leaning Wood' },
  lake:   { x: 90,   z: 72,  y: -4,  r: 26, name: 'The Drowned Bells' },
  stones: { x: -72,  z: -95, y: 9,   r: 19, name: 'The Humming Stones' },
  mesas:  { x: 98,   z: -78, y: 5,   r: 30, name: 'The Windstacks' },
  peak:   { x: 0,    z: -8,  y: 4,   r: 50, name: 'The Quiet Peak' },
};
const MTN = { R: 50, W: 12, rise: 9.5, base: 4, top: 31 };
// A point on the mountain's spiral path. t counts turns from the southern foot.
function mountainPath(t, inset = .3) {
  const th = (t % 1) * TAU, r = MTN.R - MTN.W * (t + inset);
  return { x: PLACE.peak.x + Math.sin(th) * r, z: PLACE.peak.z + Math.cos(th) * r };
}
const TRAILS = [
  [0, 118, 0, 92], [0, 92, 0, 44],
  [0, 92, -48, 60], [-48, 60, -84, 22],
  [0, 92, 40, 92], [40, 92, 63, 88],
  [-100, -20, -96, -60], [-96, -60, -80, -82],
  [112, 34, 108, -10], [108, -10, 80, -50],
];
function trailDist(x, z) {
  let best = 1e9;
  for (const [ax, az, bx, bz] of TRAILS) {
    const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return best + (noise(x * .3, z * .3) - .5) * 1.6;
}

// ---------- height field ----------
function shape(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const edge = 152 + (noise(Math.cos(a) * 2.2 + 5, Math.sin(a) * 2.2 + 5) - .5) * 30;
  const land = smooth(edge, edge - 32, r);
  let h = -8 + land * (10.8 + fbm(x * .02 + 3, z * .02 + 8) * 8.5 * smooth(edge - 8, edge - 60, r));
  const flat = (p, inner, outer) => { h = lerp(p.y, h, smooth(inner, outer, Math.hypot(x - p.x, z - p.z))); };
  flat(PLACE.nest, 9, 22); flat(PLACE.wood, 20, 38); flat(PLACE.stones, 16, 30); flat(PLACE.mesas, 26, 44);
  const dl = Math.hypot(x - PLACE.lake.x, z - PLACE.lake.z);
  if (dl < 48) h = lerp(3, h, smooth(38, 48, dl));
  h = lerp(PLACE.lake.y, h, smooth(24, 34, dl));
  // the Quiet Peak: one continuous ramp wound around a cone
  const mx = x - PLACE.peak.x, mz = z - PLACE.peak.z, mr = Math.hypot(mx, mz);
  if (mr < 66) {
    h = lerp(MTN.base, h, smooth(52, 66, mr));
    let th = Math.atan2(mx, mz) / TAU; if (th < 0) th += 1;
    const u = (MTN.R - mr) / MTN.W - th, k = Math.floor(u), f = u - k;
    const climb = (k + th + smooth(.6, .98, f)) * MTN.rise;
    h = Math.max(h, MTN.base + clamp(climb, 0, MTN.top));
    if (mr < 9) h = MTN.base + MTN.top;
  }
  return h;
}
const GRID = 240, SIZE = 360, CELL = SIZE / GRID, HALF = SIZE / 2, NV = GRID + 1;
const HMAP = new Float32Array(NV * NV);
for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) HMAP[j * NV + i] = shape(i * CELL - HALF, j * CELL - HALF);
// Height of the drawn triangles, so feet always meet the ground you see.
function groundY(x, z) {
  const gx = clamp((x + HALF) / CELL, 0, GRID - .001), gz = clamp((z + HALF) / CELL, 0, GRID - .001);
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, o = j * NV + i;
  const a = HMAP[o], b = HMAP[o + 1], c = HMAP[o + NV], d = HMAP[o + NV + 1];
  return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
}
function groundNormal(x, z, out) {
  const e = .7;
  return out.set(groundY(x - e, z) - groundY(x + e, z), 2 * e, groundY(x, z - e) - groundY(x, z + e)).normalize();
}

// ---------- shared look ----------
const LOOK = {
  fog: new THREE.Color('#4d8a93'), zenith: new THREE.Color('#10344f'), glow: new THREE.Color('#f59a72'),
  time: { value: 0 }, moonlit: { value: 0 }, stars: { value: .45 }, peek: { value: 0 },
};
const MOONLOOK = { fog: new THREE.Color('#3f6f96'), zenith: new THREE.Color('#0c1f47'), glow: new THREE.Color('#f7d9b0') };
const DUSK = { fog: LOOK.fog.clone(), zenith: LOOK.zenith.clone(), glow: LOOK.glow.clone() };

function rimmed(mat, color = '#ffd9b8', k = .55) {
  const c = new THREE.Color(color);
  mat.onBeforeCompile = s => {
    s.uniforms.rimC = { value: c }; s.uniforms.rimK = { value: k }; s.uniforms.peek = mat.userData.whole ? { value: 0 } : LOOK.peek;
    // Anything between the camera and Pim dissolves in a dither, so leaves never hide you.
    s.fragmentShader = 'uniform vec3 rimC; uniform float rimK, peek;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float dz = vViewPosition.z, away = length(vViewPosition.xy) / max(.6, 2.6 * dz / max(peek, .1) + .5);
        float hide = smoothstep(peek - .9, peek - 1.8, dz) * smoothstep(1.25, .75, away) * smoothstep(1.3, .7, vViewPosition.y); // never the floor
        if (hide > fract(52.98 * fract(dot(floor(gl_FragCoord.xy), vec2(.0671, .00584)))) + .02) discard; }`).replace('#include <opaque_fragment>',
      'outgoingLight += rimC * rimK * pow(1. - saturate(dot(normalize(vViewPosition), normal)), 3.);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'rim';
  return mat;
}
const lam = (color, { rim, rimK, ...o } = {}) => rimmed(new THREE.MeshLambertMaterial({ color, ...o }), rim, rimK);

// Soft round glow, used everywhere instead of bloom.
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(.6, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
function glow(color, size, opacity = .8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  s.scale.setScalar(size); return s;
}

// Merges many small coloured shapes into one draw call.
class Builder {
  constructor() { this.p = []; this.c = []; }
  add(geo, m, color, vary = .06) {
    const g = geo.index ? geo.toNonIndexed() : geo, a = g.attributes.position, v = new V3(), base = new THREE.Color(color), t = new THREE.Color();
    for (let i = 0; i < a.count; i += 3) {
      const n = 1 + (hash2(this.p.length + i, 7) - .5) * vary * 2; t.copy(base).multiplyScalar(n);
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(a, i + k).applyMatrix4(m); this.p.push(v.x, v.y, v.z); this.c.push(t.r, t.g, t.b); }
    }
    return this;
  }
  at(geo, x, y, z, color, o = {}) {
    const s = o.s ?? 1, sc = Array.isArray(s) ? new V3(...s) : new V3(s, s, s);
    return this.add(geo, new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), sc), color, o.vary);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); return g;
  }
  mesh(mat = staticMat) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = m.receiveShadow = true; return m; }
}
const staticMat = rimmed(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), '#ffc9a0', .22);
const cyl = (rt, rb, h, n = 9, open = false) => new THREE.CylinderGeometry(rt, rb, h, n, 1, open);
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z);
const ico = (r, d = 1) => new THREE.IcosahedronGeometry(r, d);
const cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n);

// ---------- world state filled in by buildWorld ----------
const world = {
  solids: [], movers: [], drafts: [], lanterns: [], crumbs: [], keeps: [], brambles: [], singers: [],
  risers: [], stair: [], routes: {}, hushSpots: [], updaters: [],
};
// Solids are upright cylinders {x,z,r} or yawed boxes {x,z,hx,hz,yaw}; y0 and y1 are bottom and top.
function solid(o) { o.on = o.on ?? true; world.solids.push(o); return o; }

function terrainColors() {
  const C = s => new THREE.Color(s), out = new Float32Array(NV * NV * 3), mask = new Float32Array(NV * NV), n = new V3(), c = new THREE.Color();
  const sand = C('#e2c08f'), wet = C('#8b8f78'), grassA = C('#3f8f78'), grassB = C('#6fb07a'), wood = C('#3b6f63'), woodB = C('#8a6a5a'),
    heath = C('#a77f9b'), heathB = C('#6f9a86'), clay = C('#d98a5f'), clayB = C('#eab07c'), rock = C('#6d7f8c'), rockD = C('#4e6374'), pale = C('#c9d6d2'), path = C('#dcc095');
  for (let j = 0; j < NV; j++) for (let i = 0; i < NV; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, o = j * NV + i, h = HMAP[o], f = noise(x * .12, z * .12), f2 = noise(x * .5 + 40, z * .5);
    groundNormal(x, z, n);
    const near = (p, a, b) => 1 - smooth(a, b, Math.hypot(x - p.x, z - p.z) + (f - .5) * 10);
    c.copy(grassA).lerp(grassB, f * .8 + f2 * .2);
    let m = 1;
    const w = near(PLACE.wood, 26, 46); c.lerp(f2 > .6 ? woodB : wood, w * .85); m *= 1 - w * .35;
    const s = near(PLACE.stones, 20, 42); c.lerp(f2 > .45 ? heath : heathB, s * .9);
    const e = near(PLACE.mesas, 32, 48); c.lerp(f2 > .5 ? clay : clayB, e); m *= 1 - e * .93;
    const md = Math.hypot(x - PLACE.peak.x, z - PLACE.peak.z), mt = 1 - smooth(48, 54, md);
    c.lerp(rock, mt * .45); c.lerp(pale, mt * smooth(14, 34, h) * .75); m *= 1 - mt * .7;
    const tr = trailDist(x, z), onTrail = 1 - smooth(1.1, 2.6, tr); c.lerp(path, onTrail * .8); m *= 1 - onTrail;
    if (mt > .5 && n.y > .9 && h > 5 && h < 34.5) c.lerp(path, .28);
    const steep = 1 - smooth(.62, .82, n.y); c.lerp(f2 > .5 ? rock : rockD, steep * (e > .5 ? 0 : 1)); if (e > .5) c.lerp(clay, steep); m *= 1 - smooth(.05, .3, steep);
    const sh = 1 - smooth(1.3, 2.6, h + (f - .5) * 1.2); c.lerp(sand, sh); m *= 1 - sh;
    c.lerp(wet, 1 - smooth(-.5, .35, h)); if (h < -1) c.multiplyScalar(lerp(1, .5, smooth(-1, -6, h)));
    c.multiplyScalar(.94 + f2 * .12);
    out.set([c.r, c.g, c.b], o * 3); mask[o] = m * smooth(4, 6, Math.hypot(x - PLACE.nest.x, z - PLACE.nest.z));
  }
  return { out, mask };
}

function buildTerrain(scene) {
  const { out, mask } = terrainColors(), CH = 8, per = GRID / CH;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
    const pos = [], col = [], idx = [], w = per + 1; let hi = -99;
    for (let j = 0; j <= per; j++) for (let i = 0; i <= per; i++) {
      const gi = ci * per + i, gj = cj * per + j, o = gj * NV + gi;
      pos.push(gi * CELL - HALF, HMAP[o], gj * CELL - HALF); col.push(out[o * 3], out[o * 3 + 1], out[o * 3 + 2]); hi = Math.max(hi, HMAP[o]);
    }
    if (hi < -7.5) continue;
    for (let j = 0; j < per; j++) for (let i = 0; i < per; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
  }
  // Same data as textures: height and grass density for the grass and sea shaders, colour for the grass.
  const ht = new Uint16Array(NV * NV * 4), ct = new Uint8Array(NV * NV * 4), hf = THREE.DataUtils.toHalfFloat;
  for (let o = 0; o < NV * NV; o++) {
    ht[o * 4] = hf(HMAP[o]); ht[o * 4 + 1] = hf(mask[o]); ht[o * 4 + 3] = hf(1);
    for (let k = 0; k < 3; k++) ct[o * 4 + k] = clamp(Math.sqrt(out[o * 3 + k]) * 255, 0, 255); ct[o * 4 + 3] = 255;
  }
  const tex = (d, type) => { const t = new THREE.DataTexture(d, NV, NV, THREE.RGBAFormat, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
  world.hTex = tex(ht, THREE.HalfFloatType); world.cTex = tex(ct, THREE.UnsignedByteType);
  world.colors = out;
}
const MAPUV = `vec2 mapUV(vec2 p){ return ((p + ${HALF.toFixed(1)}) / ${CELL.toFixed(4)} + .5) / ${NV.toFixed(1)}; }`;

function buildSky(scene) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zen: { value: LOOK.zenith }, fogc: { value: LOOK.fog }, gl: { value: LOOK.glow }, t: LOOK.time, st: LOOK.stars, ml: LOOK.moonlit },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: `varying vec3 d; uniform vec3 zen, fogc, gl; uniform float t, st, ml;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(vec3(i,1.)),h(vec3(i+vec2(1,0),1.)),f.x),mix(h(vec3(i+vec2(0,1),1.)),h(vec3(i+vec2(1,1),1.)),f.x),f.y); }
      void main(){ vec3 v = normalize(d); float e = max(v.y, 0.);
        vec3 c = mix(fogc, zen, smoothstep(.02, .55, e));
        float w = pow(max(dot(normalize(v.xz + 1e-4), normalize(vec2(-.8, .45))), 0.), 2.5);
        c = mix(c, gl, w * exp(-e * 6.) * .8);
        vec2 q = v.xz / (v.y + .22) * 2.2 + vec2(t * .004, 0.);
        float cl = smoothstep(.52, .85, n2(q) * .6 + n2(q * 2.3) * .4) * smoothstep(.03, .22, e);
        c = mix(c, mix(fogc * 1.15, gl, .35 + w * .4), cl * .4);
        vec3 g = floor(v * 95.); float s = h(g); vec3 o = fract(v * 95.) - .5;
        float tw = .65 + .35 * sin(t * (1. + s * 3.) + s * 90.);
        c += vec3(1., .95, .85) * step(.9935, s) * smoothstep(.34, .05, length(o)) * tw * st * smoothstep(.08, .4, e) * (1. - cl);
        gl_FragColor = vec4(c, 1.); 
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(100, 24, 16), mat); m.frustumCulled = false; m.renderOrder = -10; scene.add(m);
}

function buildSea(scene) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { hT: { value: world.hTex }, t: LOOK.time, fogc: { value: LOOK.fog }, zen: { value: LOOK.zenith }, gl: { value: LOOK.glow }, ml: LOOK.moonlit },
    vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `varying vec3 w; uniform sampler2D hT; uniform float t, ml; uniform vec3 fogc, zen, gl; ${MAPUV}
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec2 p = w.xz; vec3 v = cameraPosition - w; float dist = length(v), fr = pow(1. - clamp(v.y / dist, 0., 1.), 3.);
        float inside = step(abs(p.x), ${(HALF - 1).toFixed(1)}) * step(abs(p.y), ${(HALF - 1).toFixed(1)});
        float depth = mix(8., -texture2D(hT, mapUV(p)).r, inside);
        float a = n(p * .35 + t * .25), b = n(p * .7 - t * .2);
        vec3 c = mix(vec3(.06, .33, .37), vec3(.015, .11, .19), smoothstep(0., 6., depth));
        c = mix(c, mix(fogc, zen, .35), fr * .7);
        c += (gl * .5 + ml * .25) * smoothstep(.62, .7, a * .5 + b * .5) * .22;
        float foam = smoothstep(.55, .0, abs(depth - .25 - .22 * sin(t * .9 + a * 5.)) * 2.2) * smoothstep(.35, .55, b + .15);
        c = mix(c, vec3(.75, .9, .86), foam * .7 * inside);
        float hw = pow(max(dot(normalize(-v.xz + 1e-4), normalize(vec2(-.8, .45))), 0.), 2.5); c = mix(c, mix(fogc, gl, hw * .8 * smoothstep(150., 500., dist)), smoothstep(50., 330., dist));
        gl_FragColor = vec4(c, clamp(.62 + depth * .12 + fr * .3 + foam * .3, 0., .97));
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), mat); m.rotation.x = -Math.PI / 2; m.renderOrder = -1; scene.add(m); world.sea = m; // before the glows, or the horizon slices them
}

// A square of grass that travels with the player; each blade reads the ground under it.
function buildGrass(scene, count = 9000) {
  const L = 62, g = new THREE.InstancedBufferGeometry(), r = rng(5), off = new Float32Array(count * 4);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-.09, 0, 0, .09, 0, 0, -.055, .5, 0, .055, .5, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  for (let i = 0; i < count; i++) off.set([r() * L, r() * L, r() * TAU, .55 + r() * .75], i * 4);
  g.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4)); g.instanceCount = count;
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { hT: { value: world.hTex }, cT: { value: world.cTex }, t: LOOK.time, ctr: { value: new V3() }, fogc: { value: LOOK.fog }, gl: { value: LOOK.glow }, ml: LOOK.moonlit },
    vertexShader: `attribute vec4 off; uniform sampler2D hT, cT; uniform float t; uniform vec3 ctr; varying vec3 c; varying float k, ds; ${MAPUV}
      void main(){ vec2 p = ctr.xz + mod(off.xy - ctr.xz, ${L.toFixed(1)}) - ${(L / 2).toFixed(1)};
        vec4 hm = texture2D(hT, mapUV(p)); vec3 q = texture2D(cT, mapUV(p)).rgb; c = q * q;
        float s = off.w * .85 * smoothstep(2.5, 6., distance(vec3(p.x, hm.r, p.y), cameraPosition)) * smoothstep(.35, .9, hm.g) * smoothstep(${(L / 2).toFixed(1)}, ${(L / 2 - 9).toFixed(1)}, distance(p, ctr.xz));
        k = position.y; vec2 dir = vec2(cos(off.z), sin(off.z));
        float wind = sin(t * 1.6 + p.x * .22 + p.y * .17) * .22 + sin(t * 3.1 + off.z * 4.) * .06;
        vec2 away = p - ctr.xz; float push = smoothstep(1.3, .2, length(away)) * step(abs(hm.r - ctr.y), 1.2);
        vec3 w = vec3(p.x, hm.r - .05, p.y);
        w.xz += dir * position.x * (s > .02 ? 1.4 : 0.); w.y += k * s * .78 * (1. - push * .6);
        w.xz += (vec2(wind) + normalize(away + 1e-3) * push * .7) * k * k * s;
        vec4 mv = viewMatrix * vec4(w, 1.); ds = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 c; varying float k, ds; uniform vec3 fogc, gl; uniform float ml;
      void main(){ vec3 o = c * mix(.72, 1.5, k) + gl * k * k * .1; o = mix(o, fogc, smoothstep(45., 340., ds) );
        gl_FragColor = vec4(o * (1. + ml * .15), 1.);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; scene.add(m); world.grass = m;
}

// Drifting lights that wrap around the player the same way.
function buildFireflies(scene, count = 130) {
  const r = rng(11), p = [], L = 48;
  for (let i = 0; i < count; i++) p.push(r() * L, r() * 12, r() * L);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: LOOK.time, ctr: { value: new V3() }, px: { value: 1 } },
    vertexShader: `uniform float t, px; uniform vec3 ctr; varying float a; void main(){ vec3 q = position; float s = q.x * 7. + q.z * 3.;
      q += vec3(sin(t * .4 + s), sin(t * .6 + s * 2.) * .8, cos(t * .35 + s)) * 1.6;
      q.xz = ctr.xz + mod(q.xz - ctr.xz, ${L.toFixed(1)}) - ${(L / 2).toFixed(1)}; q.y = ctr.y - 2. + mod(q.y - ctr.y, 12.);
      a = (.5 + .5 * sin(t * 1.7 + s * 5.)) * smoothstep(24., 14., distance(q.xz, ctr.xz));
      vec4 mv = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = px * 95. / max(-mv.z, 1.); }`,
    fragmentShader: `varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; float v = smoothstep(1., 0., d); gl_FragColor = vec4(vec3(.75, 1., .7) * (v * v * .5 + smoothstep(.3, .1, d)), a * .75); }`,
  });
  const m = new THREE.Points(g, mat); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); world.flies = m;
}

// ---------- shapes that are also platforms ----------
const ROCK = '#8496a0', MOSS = '#6fb58a';
function rockTop(b, x, z, top, r, o = {}) {
  const g = groundY(x, z), float = o.float, y0 = float ? top - 1.3 : Math.min(g, top) - 1.5, h = top - y0, side = o.side || ROCK, cap = o.cap || MOSS;
  b.at(cyl(r, float ? r * .82 : r * 1.06, h - .3, 11), x, y0 + (h - .3) / 2, z, side, { ry: x + z, vary: .1 });
  b.at(cyl(r * 1.02, r * 1.05, .34, 11), x, top - .17, z, cap, { ry: x + z, vary: .08 });
  if (float) b.at(cone(r * .82, r * 1.5, 9), x, y0 - r * .75 + .02, z, side, { rx: Math.PI, ry: x, vary: .14 });
  return solid({ x, z, r: r * 1.02, y0, y1: top });
}
function mushroom(b, x, z, top, r, color, bounce) {
  const g = groundY(x, z), capH = r * .62;
  b.at(cyl(r * .2, r * .32, top - capH * .6 - g + .6, 8), x, (top - capH * .6 + g - .6) / 2, z, '#ead9c0', { vary: .04 });
  if (r > 1.2) solid({ x, z, r: r * .28, y0: g - 1, y1: top - capH });
  const mesh = new Builder(); // caps squash when bounced, so they stay separate
  const dome = new THREE.SphereGeometry(r, 14, 6, 0, TAU, 0, Math.PI / 2); mesh.at(dome, 0, -capH, 0, color, { s: [1, .62, 1], vary: .05 });
  mesh.at(cyl(r, r * .3, .35, 14), 0, -capH - .17, 0, '#f3dcc0');
  mesh.at(cyl(r * .62, r * .8, .12, 14), 0, -.04, 0, color, { vary: .02 });
  for (let i = 0; i < 7; i++) { const a = i * 2.4, d = r * (.3 + (i % 3) * .2), y = Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) * capH - capH; mesh.at(ico(r * .1, 0), Math.cos(a) * d, y, Math.sin(a) * d, '#fff3dc', { s: [1, .5, 1] }); }
  const m = mesh.mesh(); m.position.set(x, top, z);
  const s = solid({ x, z, r: r * .94, y0: top - capH, y1: top, bounce, mesh: m, squash: 0 });
  world.updaters.push((t, dt) => { if (s.squash > .001) { s.squash = damp(s.squash, 0, 5, dt); const q = Math.sin(s.squash * 18) * s.squash * .35; m.scale.set(1 + q, 1 - q, 1 + q); } });
  return s;
}
function floatStep(scene, x, z, top, r, color, glowC, o = {}) {
  const b = new Builder(); b.at(cyl(r, r * .85, .5, 10), 0, -.25, 0, color); b.at(cone(r * .8, r * .9, 8), 0, -.5 - r * .44, 0, color, { rx: Math.PI, vary: .12 });
  const m = b.mesh(o.mat); m.position.set(x, top, z); scene.add(m);
  if (glowC) { const g = glow(glowC, r * 3.6, .3); g.position.y = -.4; m.add(g); }
  return solid({ x, z, r, y0: top - .7, y1: top, mesh: m, ...o.solid });
}
function mover(s, fn) { s.move = fn; s.base = { x: s.x, z: s.z, y1: s.y1, th: s.y1 - s.y0 }; s.dx = s.dy = s.dz = 0; world.movers.push(s); return s; }
function updraft(scene, x, z, r, y0, y1) {
  const n = 60, p = [], rr = rng(x * 7 + z); for (let i = 0; i < n; i++) p.push(rr() * TAU, rr(), rr());
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: LOOK.time, px: world.px },
    vertexShader: `uniform float t, px; varying float a; void main(){ float k = fract(position.y + t * (.16 + position.z * .1)); float an = position.x + t * 1.4 + k * 4.;
      vec3 q = vec3(cos(an) * ${r.toFixed(1)} * (.35 + position.z * .65), k * ${(y1 - y0).toFixed(1)}, sin(an) * ${r.toFixed(1)} * (.35 + position.z * .65)); a = sin(k * 3.14);
      vec4 mv = modelViewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = px * 150. / max(-mv.z, 1.); }`,
    fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(1., .93, .78, smoothstep(1., 0., d) * a * .55); }',
  }));
  m.position.set(x, y0, z); m.frustumCulled = false; m.renderOrder = 3; scene.add(m);
  world.drafts.push({ x, z, r, y0, y1 });
}

// ---------- the four regions, the peak, and small things ----------
function buildWood(scene, b) {
  const { x: cx, z: cz, y: g } = PLACE.wood, caps = ['#e8644f', '#f08a5d', '#d9506a'], route = [];
  for (let i = 0; i < 6; i++) { const a = .5 + i * .64, s = mushroom(b, cx + Math.cos(a) * 11, cz + Math.sin(a) * 11, g + 1.6 + i * 3.1, 2.4, caps[i % 3], 16); scene.add(s.mesh); route.push(s); }
  const top = g + 20.4, mother = mushroom(b, cx, cz, top, 6.4, '#c9455f', 0); scene.add(mother.mesh); route.push(mother); world.routes.wood = route;
  keepsake(scene, 0, cx, top + 1.1, cz);
  // leaning giants around the clearing
  const r = rng(21);
  for (let i = 0; i < 15; i++) {
    const a = i / 15 * TAU + r() * .2, d = 23 + r() * 9, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (trailDist(x, z) < 5) continue;
    const y = groundY(x, z), h = 13 + r() * 8, rad = 1.1 + r() * .7, lx = (r() - .5) * .16, lz = (r() - .5) * .16;
    b.at(cyl(rad * .7, rad * 1.5, h, 8), x, y + h / 2 - .5, z, '#5b4a52', { rx: lx, rz: lz, vary: .1 }); solid({ x, z, r: rad * 1.15, y0: y - 1, y1: y + h - 2 });
    for (let k = 0; k < 4; k++) b.at(ico(3 + r() * 1.8, 1), x + (r() - .5) * 5, y + h + (r() - .4) * 3.4, z + (r() - .5) * 5, ['#2f7a72', '#3d8f7c', '#276a69'][k % 3], { s: [1, .72, 1], ry: r() * 6 });
    for (let k = 0; k < 3; k++) b.at(cyl(.9, .5, .2, 8), x + Math.cos(k * 2.2) * rad * 1.2, y + 2 + k * 2.1, z + Math.sin(k * 2.2) * rad * 1.2, '#f2b98a');
  }
}
function buildLake(scene, b) {
  const { x: cx, z: cz } = PLACE.lake, route = [], dir = Math.atan2(56, -90);
  const pad = (d, a, fn) => {
    const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, m = new Builder(); m.at(cyl(2.1, 1.7, .3, 13), 0, -.15, 0, '#5fb487'); m.at(cyl(1.7, 1.7, .04, 13), 0, .02, 0, '#86d09a', { vary: .03 });
    m.at(cone(.42, .9, 6), .95, .4, .6, '#ffd2c2'); m.at(cone(.25, .7, 6), .95, .55, .6, '#f07f6c');
    const me = m.mesh(); scene.add(me); me.position.set(x, .45, z);
    const s = solid({ x, z, r: 2.1, y0: .0, y1: .45, mesh: me }); mover(s, fn || (t => [0, Math.sin(t * 1.1 + d) * .08, 0])); route.push(s);
  };
  pad(27, dir); pad(22, dir + .16); pad(17, dir, t => [Math.sin(t * .8) * 2.4 * Math.sin(dir), 0, -Math.sin(t * .8) * 2.4 * Math.cos(dir)]); pad(12, dir - .1);
  // the drowned bell tower
  const stone = '#a9a79c', dark = '#7f8a8c', T = 15.6;
  b.at(box(8, T + 5, 8), cx, (T - 5) / 2, cz, stone, { vary: .05 }); solid({ x: cx, z: cz, hx: 4, hz: 4, yaw: 0, y0: -6, y1: T });
  for (let y = 2; y < T; y += 4.4) b.at(box(8.3, .3, 8.3), cx, y - .4, cz, dark);
  for (const [sx, sz] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) for (const y of [5.2, 11]) b.at(box(sx ? .1 : 1.5, 2.6, sz ? .1 : 1.5), cx + sx * 4.02, y, cz + sz * 4.02, '#35545f');
  const side = [[-1, 0, 0, 1], [0, 1, 1, 0], [1, 0, 0, -1], [0, -1, -1, 0]]; // west, south, east, north: outward and along
  for (let i = 0; i < 8; i++) {
    const [ox, oz, ax, az] = side[(i >> 1) % 4], u = i % 2 ? 2.5 : -2.1, x = cx + ox * 5.4 + ax * u, z = cz + oz * 5.4 + az * u, y = .95 + i * 1.85;
    b.at(box(ox ? 2.9 : 2.6, .5, oz ? 2.9 : 2.6), x, y - .25, z, i % 2 ? '#c5bfae' : stone); b.at(box(ox ? 2 : .5, .8, oz ? 2 : .5), x - ox * .3, y - .8, z - oz * .3, dark);
    route.push(solid({ x, z, hx: ox ? 1.45 : 1.3, hz: oz ? 1.45 : 1.3, yaw: 0, y0: y - .6, y1: y }));
  }
  route.push({ x: cx, z: cz, y1: T, r: 3 }); world.routes.lake = route;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { b.at(cyl(.38, .45, 5, 7), cx + sx * 3.3, T + 2.5, cz + sz * 3.3, stone); solid({ x: cx + sx * 3.3, z: cz + sz * 3.3, r: .42, y0: T, y1: T + 5 }); }
  b.at(new THREE.ConeGeometry(6.2, 4, 4), cx, T + 6.9, cz, '#4d7480', { ry: Math.PI / 4 }); solid({ x: cx, z: cz, hx: 4, hz: 4, yaw: 0, y0: T + 5, y1: T + 6 });
  const bell = new THREE.Mesh(new THREE.LatheGeometry([[0, 1.6], [.5, 1.55], [.8, 1.1], [.95, .4], [1.3, 0], [1.2, 0], [.8, .3]].map(p => new THREE.Vector2(...p)), 16), lam('#d8a14f', { side: THREE.DoubleSide, rimK: .9 }));
  const hang = new THREE.Group(); hang.position.set(cx, T + 4.9, cz); bell.position.y = -1.9; hang.add(bell); scene.add(hang); world.bell = { hang, swing: 0 };
  world.updaters.push((t, dt) => { world.bell.swing = damp(world.bell.swing, .04, .5, dt); hang.rotation.z = Math.sin(t * 3) * world.bell.swing; });
  keepsake(scene, 1, cx, T + 1.1, cz);
  // sunken arcades
  const r = rng(8);
  for (let i = 0; i < 11; i++) { const a = dir + .6 + i * .5, d = 15 + r() * 10, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, t = .8 + r() * 4.5; b.at(cyl(.75, .85, t + 5, 8), x, (t - 5) / 2, z, stone); b.at(box(2.1, .4, 2.1), x, t, z, dark, { ry: r() }); solid({ x, z, r: .95, y0: -5, y1: t + .2 }); }
}
const NOTES = [0, 3, 5, 7, 10], TUNE = [1, 3, 4, 2]; // Olo's hum, as stones in the ring
function buildStones(scene, b) {
  const { x: cx, z: cz, y: g } = PLACE.stones, cols = ['#ff8f70', '#ffd166', '#7ce0b8', '#77c6ff', '#f59ad0'], route = [];
  b.at(cyl(3.2, 3.5, .7, 16), cx, g + .1, cz, '#b8b0a6'); solid({ x: cx, z: cz, r: 3.2, y0: g - 1, y1: g + .45 }); world.dais = { x: cx, z: cz, r: 3.2, y: g + .45 };
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + i / 5 * TAU, x = cx + Math.cos(a) * 11.5, z = cz + Math.sin(a) * 11.5, h = 4.6 + (i * 37 % 5) * .35, yaw = -a + Math.PI / 2;
    b.at(cyl(.85, 1.45, h, 6), x, g + h / 2 - .3, z, '#7b8794', { ry: yaw, s: [1, 1, .62], vary: .09, rz: (i % 2 - .5) * .07 }); solid({ x, z, r: 1.15, y0: g - 1, y1: g + h - .3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.48, .11, 6, 5 + i), new THREE.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: .4 }));
    const inx = -Math.cos(a), inz = -Math.sin(a); ring.position.set(x + inx * .98, g + 2.5, z + inz * .98); ring.lookAt(cx, g + 2.5, cz); scene.add(ring);
    const gl = glow(cols[i], 5, 0); gl.position.copy(ring.position); scene.add(gl);
    const s = { i, x, z, y: g, lit: 0, ring, gl }; world.singers.push(s);
    world.updaters.push((t, dt) => { s.lit = damp(s.lit, 0, 2.2, dt); ring.material.opacity = .4 + s.lit * .6; gl.material.opacity = s.lit * .9; ring.scale.setScalar(1 + s.lit * .35); });
  }
  for (let i = 0; i < 6; i++) {
    const a = .4 + i * .88, x = cx + Math.cos(a) * 6.3, z = cz + Math.sin(a) * 6.3, m = new Builder(), top = g + 2 + i * 1.95; m.at(cyl(1.45, 1.6, 15, 7), 0, -7.5, 0, '#8e8aa0', { vary: .09 }); m.at(cyl(1.5, 1.5, .25, 7), 0, -.1, 0, '#d8b3c8');
    const me = m.mesh(); me.position.set(x, g - .3, z); me.visible = false; scene.add(me); const s = solid({ x, z, r: 1.45, y0: g - 14, y1: g - .3, mesh: me, on: false, rise: top, low: g - .3 }); world.risers.push(s); route.push(s);
  }
  const alt = floatStep(scene, cx, cz, g + 13.6, 2.6, '#a89bb4', '#ffd9c0'); alt.on = false; alt.mesh.visible = false; world.altar = alt; route.push(alt); world.routes.stones = route;
  keepsake(scene, 2, cx, g + 14.7, cz);
}
function buildMesas(scene, b) {
  const { x: cx, z: cz, y: g } = PLACE.mesas, route = [], opt = { side: '#c9774f', cap: '#f0b67f' };
  const P = (dx, dz, t, r, o) => { const s = rockTop(b, cx + dx, cz + dz, g + t, r, { ...opt, ...o }); route.push(s); return s; };
  updraft(scene, cx - 26, cz + 20, 2.7, g, g + 14.5); route.push({ x: cx - 26, z: cz + 20, draft: g + 13 });
  P(-19, 13, 10, 4.6); P(-9.5, 7, 12, 2.7); P(-1, 13, 14, 2.6);
  const m = floatStep(scene, cx + 6.5, cz + 8, g + 14.8, 1.9, '#e0a071', '#ffd9a0'); mover(m, t => [Math.sin(t * .7) * 1.6, Math.sin(t * .9) * .9, 0]); route.push(m);
  P(12, 0, 16, 4); updraft(scene, cx + 15, cz - 9, 2.7, g, g + 31); route.push({ x: cx + 15, z: cz - 9, draft: g + 28 });
  P(7, -15, 26, 3, { float: 1 }); const m2 = floatStep(scene, cx - 2.5, cz - 13, g + 28, 1.9, '#e0a071', '#ffd9a0'); mover(m2, t => [0, Math.sin(t * .8) * 1.3, 0]); route.push(m2);
  P(-10, -7, 29.5, 2.4, { float: 1 }); P(-1, 0, 31.5, 4.6, { float: 1 }); world.routes.mesas = route;
  keepsake(scene, 3, cx - 1, g + 32.7, cz);
  const r = rng(31);
  for (let i = 0; i < 9; i++) { const a = i * .73 + .3, d = 24 + r() * 11, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (Math.hypot(x - cx + 26, z - cz - 20) < 9 || trailDist(x, z) < 5 || groundY(x, z) < 1) continue; const h = 4 + r() * 13; for (let k = 0; k < 3; k++) b.at(cyl(1.7 + r() - k * .3, 2.3 + r() - k * .3, h / 3 + .1, 8), x, groundY(x, z) + h / 3 * (k + .5) - .3, z, k % 2 ? '#e59a68' : '#bf6d4a', { ry: r() * 3 }); solid({ x, z, r: 2.3, y0: 0, y1: groundY(x, z) + h - .3 }); }
}
const PEAK_Y = MTN.base + MTN.top, CRADLE_Y = PEAK_Y + 40;
function buildPeak(scene, b) {
  const { x: cx, z: cz } = PLACE.peak, stone = '#93a5ad', gate = mountainPath(.02);
  for (const s of [-1, 1]) { b.at(cyl(.7, 1.2, 6, 6), gate.x + s * 4.2, groundY(gate.x + s * 4.2, gate.z + 4) + 2.6, gate.z + 4, stone, { rz: -s * .1 }); solid({ x: gate.x + s * 4.2, z: gate.z + 4, r: 1.1, y0: 0, y1: 11 }); }
  // four sockets for four keepsakes
  world.sockets = [];
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, x = cx + Math.cos(a) * 4.6, z = cz + Math.sin(a) * 4.6; b.at(cyl(.55, .8, 1.5, 7), x, PEAK_Y + .6, z, stone); solid({ x, z, r: .7, y0: PEAK_Y - 1, y1: PEAK_Y + 1.35 }); world.sockets.push(new V3(x, PEAK_Y + 2.1, z)); }
  b.at(cyl(3, 3.2, .3, 20), cx, PEAK_Y + .05, cz, '#cfd9d4');
  const mat = rimmed(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#33423f' }), '#fff3d0', .6), route = [];
  for (let i = 0; i < 12; i++) {
    const a = .5 + i * .74, R = 12.5, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R, s = floatStep(scene, x, z, PEAK_Y + 2.6 + i * 3.05, 2.1, '#a9b0a2', '#ffeec0', { mat });
    if (i % 4 === 3) mover(s, t => [Math.cos(a) * Math.sin(t * .8 + i) * 2, 0, Math.sin(a) * Math.sin(t * .8 + i) * 2]);
    s.on = false; s.mesh.visible = false; world.stair.push(s); route.push(s);
  }
  const cr = floatStep(scene, cx, cz, CRADLE_Y, 6, '#7f958f', '#fff0c8', { mat }); cr.on = false; cr.mesh.visible = false; world.stair.push(cr); route.push(cr); world.routes.peak = route; world.cradle = cr;
  // the moon is a paper lantern
  const moon = new THREE.Group(), pts = []; for (let i = 0; i <= 48; i++) { const p = i / 48 * Math.PI; pts.push(new THREE.Vector2(Math.max(.001, Math.sin(p) * (14 + Math.cos(i * Math.PI / 2) * .22)), -Math.cos(p) * 12.6)); }
  const paper = new THREE.ShaderMaterial({
    uniforms: { on: LOOK.moonlit, t: LOOK.time, fogc: { value: LOOK.fog }, gl: { value: LOOK.glow } },
    vertexShader: 'varying vec3 n, v, p; void main(){ p = position; vec4 m = modelViewMatrix * vec4(position, 1.); v = -m.xyz; n = normalMatrix * normal; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 n, v, p; uniform float on, t; uniform vec3 fogc, gl; void main(){ float f = clamp(abs(dot(normalize(n), normalize(v))), 0., 1.);
      float rib = smoothstep(.86, 1., abs(sin(p.y * 1.25))); float blot = sin(p.x * .5 + 2.) * sin(p.y * .4) * sin(p.z * .45 + 1.);
      vec3 dark = mix(vec3(.035, .12, .17), vec3(.05, .16, .21), rib * .6) + pow(1. - f, 2.6) * mix(fogc, gl, .6) * .9;
      vec3 lit = mix(vec3(1., .86, .6), vec3(1., .97, .86), f) - rib * vec3(.05, .1, .16) - max(blot, 0.) * vec3(.05, .08, .1);
      gl_FragColor = vec4(mix(dark, lit * (1. + .03 * sin(t * 2.)), on), 1.);
      #include <colorspace_fragment>
    }`,
  });
  moon.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 32), paper));
  const mb = new Builder(); mb.at(cyl(2.4, 3.4, 1.4, 12), 0, 12.9, 0, '#40565e'); mb.at(cyl(3.2, 2.3, 1.3, 12), 0, -12.8, 0, '#40565e'); mb.at(cyl(.09, .09, 5.6, 5), 0, -16, 0, '#d9b98a'); mb.at(ico(.5, 1), 0, -19, 0, '#f0dcb0'); mb.at(new THREE.TorusGeometry(1.7, .16, 6, 16), 0, 15, 0, '#40565e'); moon.add(mb.mesh());
  moon.position.set(cx, CRADLE_Y + 24.4, cz); scene.add(moon);
  const halo = glow('#ffe9b5', 95, 0); halo.position.copy(moon.position); scene.add(halo); const wick = glow('#ffcf8a', 3.5, .25); wick.position.set(cx, CRADLE_Y + 5.4, cz); scene.add(wick);
  world.moon = { group: moon, halo, wick };
}

const KEEPS = [
  { name: 'His red scarf', line: 'It still smells like toast. He only takes it off when he means to climb.' },
  { name: 'His walnut boat', line: 'One seat, two oars. He carved your name on the second oar.' },
  { name: 'His tin whistle', line: 'Four notes. The same four he hums when he is trying to be brave.' },
  { name: 'His paper kite', line: 'The string goes straight up. He was measuring how high it is.' },
];
function keepMesh(i) {
  const g = new THREE.Group(), add = (geo, col, x = 0, y = 0, z = 0, o = {}) => { const m = new THREE.Mesh(geo, lam(col, { side: THREE.DoubleSide, ...o })); m.position.set(x, y, z); g.add(m); return m; };
  if (i === 0) { const t = add(new THREE.TorusGeometry(.42, .16, 8, 16), '#e8413c'); t.rotation.x = 1.3; add(box(.24, .75, .08), '#e8413c', .3, -.42, .22).rotation.z = .2; add(box(.24, .12, .09), '#ffe3c0', .37, -.7, .22).rotation.z = .2; }
  if (i === 1) { add(new THREE.SphereGeometry(.55, 12, 6, 0, TAU, Math.PI / 2, Math.PI / 2), '#a5683d').scale.set(1.3, .8, .8); add(cyl(.03, .03, 1, 5), '#e8c98f', 0, .45); const s = add(new THREE.ConeGeometry(.4, .8, 3), '#fff1d6', .02, .55); s.scale.z = .1; }
  if (i === 2) { const w = add(cyl(.11, .11, 1.25, 8), '#cfe3e6', 0, 0, 0, { rimK: 1.4 }); w.rotation.z = 1; add(box(.3, .16, .24), '#f0b85a', -.5, -.32).rotation.z = 1; for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(.045, 6, 5), '#2f4a55', .05 + k * .13 - .1, .03 + k * .085 - .02, .1); }
  if (i === 3) { const k = add(new THREE.OctahedronGeometry(.62), '#ffd166'); k.scale.set(.75, 1.1, .08); const c = add(new THREE.OctahedronGeometry(.3), '#ef6a56', 0, 0, .04); c.scale.set(.75, 1.1, .1); for (let j = 0; j < 3; j++) add(box(.22, .1, .04), '#ef6a56', Math.sin(j) * .1, -.85 - j * .22).rotation.z = j; }
  return g;
}
function keepsake(scene, i, x, y, z) {
  const g = keepMesh(i); g.scale.setScalar(1.35); g.position.set(x, y, z); const gl = glow('#ffe2a8', 4.5, .55); g.add(gl); const beam = new THREE.Mesh(cyl(.5, .9, 46, 10, true), new THREE.MeshBasicMaterial({ color: '#ffe2a8', transparent: true, opacity: .1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })); beam.position.set(x, y + 23, z); scene.add(g, beam);
  world.keeps[i] = { i, x, y, z, mesh: g, beam, got: false };
}
const LANTERNS = [
  { x: 5, z: 113, name: 'The nest', line: 'Pim. If you wake up and I am gone, do not cry. Follow the crumbs. I left the good ones.' },
  { x: -4.5, z: 89, name: 'The crossroads', line: 'The moon used to hang right there, over the peak. I asked everyone. Nobody else remembers it.' },
  { x: -79, z: 25, name: 'The Leaning Wood', line: 'The red ones throw you. Hold on to your tummy and steer. I left something at the very top.' },
  { x: 60, z: 91, name: 'The Drowned Bells', line: 'The bells rang the night it went dark. Then the water came up to listen, and never went home.' },
  { x: -84, z: -77, name: 'The Humming Stones', line: 'Stand in the middle and they hum my song. Hum it back to them with fire, in the same order.' },
  { x: 77, z: -46, name: 'The Windstacks', line: 'The wind here only goes up. I think it is looking for the moon too. Open your wings and let it.' },
  { x: 5.6, z: 49, name: 'Foot of the peak', line: 'The dark things are called hushes. They were somebody\'s night lights, once. They are more sad than bad.' },
  { t: 1.5, name: 'Halfway up', line: 'Halfway. My feet hurt. I can see our nest from here. You are snoring, and it makes the smoke go in rings.' },
  { x: 0, z: -1.2, name: 'The Quiet Peak', line: 'I worked it out, Pim. It is not gone. It is only out. Four things to call the stairs down, and then up.' },
  { x: -26.5, z: 126.5, name: 'The old jetty', line: 'We sat here when I taught you to skip stones and you taught me to boil them.' },
  { x: 10, z: -136, name: 'The far shore', line: 'A very big whale told me: a lantern does not need a hero. It needs a light, and somebody who stays.' },
];
function buildLanterns(scene, b) {
  LANTERNS.forEach((L, i) => {
    if (L.t) Object.assign(L, mountainPath(L.t, .16)); const y = groundY(L.x, L.z), { x, z } = L;
    b.at(cyl(.4, .6, .5, 7), x, y + .2, z, '#8c98a0'); b.at(cyl(.1, .13, 2.3, 6), x, y + 1.4, z, '#5c4d4a'); b.at(box(.9, .1, .1), x + .3, y + 2.5, z, '#5c4d4a');
    solid({ x, z, r: .4, y0: y - 1, y1: y + 2.5, thin: true });
    const paper = new THREE.Mesh(new THREE.SphereGeometry(.36, 10, 8), lam('#56727b', { emissive: '#000', rimK: .3 })); paper.scale.y = 1.2; paper.position.set(x + .62, y + 2, z); paper.castShadow = true; scene.add(paper);
    const gl = glow('#ffb866', 1.6, .15), pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: glowTex, color: '#ff9d4d', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }));
    gl.position.copy(paper.position); scene.add(gl); const n = groundNormal(x, z, new V3()); pool.position.set(x, y + .12, z); pool.quaternion.setFromUnitVectors(new V3(0, 0, 1), n); scene.add(pool);
    world.lanterns.push({ i, x, y, z, name: L.name, line: L.line, lit: false, k: 0, paper, gl, pool });
  });
  const lit = new THREE.Color('#ff9a3d');
  world.updaters.push((t, dt) => { for (const l of world.lanterns) { l.k = damp(l.k, l.lit ? 1 : 0, 3, dt); const f = l.k * (.92 + .08 * Math.sin(t * 7 + l.i * 3)); l.paper.material.emissive.copy(lit).multiplyScalar(f * 1.1); l.gl.material.opacity = .13 + f * .75; l.gl.scale.setScalar(1.6 + f * 3.6); l.pool.material.opacity = f * .34; } });
}

function buildCrumbs(scene) {
  const add = (x, z, up = .9, y) => world.crumbs.push({ x, y: y ?? groundY(x, z) + up, z });
  const along = (ax, az, bx, bz, n) => { for (let i = 0; i < n; i++) { const t = (i + .5) / n; add(lerp(ax, bx, t) + Math.sin(i * 2.1) * .6, lerp(az, bz, t)); } };
  along(0, 118, 0, 94, 4); along(-4, 88, -48, 60, 4); along(-48, 60, -78, 28, 3); along(6, 92, 40, 92, 3); along(42, 92, 58, 88, 2); along(0, 86, 0, 52, 3); along(-100, -20, -96, -60, 3); along(110, 30, 108, -10, 3); // 25
  for (const [k, list] of [['wood', [1, 3, 5]], ['lake', [1, 6, 9]], ['mesas', [2, 5, 9]]]) for (const i of list) { const s = world.routes[k][i]; add(s.x, s.z, 0, s.y1 + 1.6); if (s.move) world.crumbs[world.crumbs.length - 1].ride = s; } // 9
  for (const t of [.35, .8, 1.25, 1.8, 2.3, 2.8]) { const p = mountainPath(t); add(p.x, p.z); } // 6
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - .94; add(PLACE.stones.x + Math.cos(a) * 11.5, PLACE.stones.z + Math.sin(a) * 11.5); } // 5
  for (const [x, z] of [[-27, 131], [10, -133], [14, -130], [-122, 25], [-60, -34], [58, -8], [62, 24], [-30, -110], [44, -112], [132, 20], [-110, -36], [-44, 104], [48, 122], [24, -72]]) add(x, z); // 14
  add(-30, 145, 0, 2.1); // the end of the jetty
  const geo = new THREE.OctahedronGeometry(.26, 0), mat = new THREE.MeshLambertMaterial({ color: '#fff0c2', emissive: '#c99a4a', flatShading: true });
  world.crumbs.forEach((c, i) => { c.i = i; c.got = false; c.mesh = new THREE.Mesh(geo, mat); c.mesh.position.set(c.x, c.y, c.z); const g = glow('#ffdf95', 1.5, .5); c.mesh.add(g); scene.add(c.mesh); });
}
function buildBrambles(scene) {
  for (const [x, z] of [[-60, -34], [58, -8], [-30, -110], [44, -112], [-122, 25], [24, -72]]) {
    const b = new Builder(), y = groundY(x, z), r = rng(Math.abs(x * z)); for (let i = 0; i < 9; i++) { const t = new THREE.TorusGeometry(.8 + r() * .9, .1 + r() * .06, 5, 9, 3 + r() * 2.4); b.at(t, (r() - .5) * 1.4, .4 + r() * .8, (r() - .5) * 1.4, i % 2 ? '#4a3346' : '#6b3f55', { rx: r() * 3, ry: r() * 3, rz: r() * 3 }); }
    const m = b.mesh(); m.position.set(x, y, z); scene.add(m); world.brambles.push({ x, y, z, mesh: m, burn: 0, gone: false, solid: solid({ x, z, r: 1.7, y0: y - 1, y1: y + 2.6 }) });
  }
}

function buildScatter(scene, b) {
  const r = rng(77), clear = (x, z, pad) => {
    if (trailDist(x, z) < 2.4 + pad) return false;
    for (const k of ['nest', 'wood', 'stones', 'mesas']) if (Math.hypot(x - PLACE[k].x, z - PLACE[k].z) < PLACE[k].r + 6 + pad) return false;
    if (Math.hypot(x - PLACE.lake.x, z - PLACE.lake.z) < 34 + pad || Math.hypot(x - PLACE.peak.x, z - PLACE.peak.z) < 53 + pad) return false;
    for (const l of [...world.lanterns, ...world.crumbs, ...world.brambles]) if (Math.hypot(x - l.x, z - l.z) < 3.5 + pad) return false;
    return true;
  };
  const inst = (builder, list) => {
    if (!list.length) return; const m = new THREE.InstancedMesh(builder.geometry(), staticMat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(p.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); const v = .88 + r() * .24; m.setColorAt(i, c.setRGB(v, v * (.95 + r() * .1), v)); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  };
  const puff = [new Builder(), new Builder(), new Builder()], greens = [['#3b8f7f', '#4fa789'], ['#e59a6c', '#efb47f'], ['#2c7a78', '#3c9187']];
  puff.forEach((t, k) => {
    t.at(cyl(.2, .4, 3.4, 7), 0, 1.5, 0, '#6b5551');
    if (k < 2) { t.at(ico(1.75, 1), 0, 4, 0, greens[k][0], { s: [1, .86, 1] }); t.at(ico(1.2, 1), 1.05, 3.3, .4, greens[k][1]); t.at(ico(1.05, 1), -.85, 4.9, -.35, greens[k][1]); }
    else for (let i = 0; i < 4; i++) t.at(cone(1.9 - i * .4, 1.9, 8), 0, 2.2 + i * 1.15, 0, greens[2][i % 2], { ry: i });
  });
  const trees = [[], [], []], placed = [];
  for (let n = 0; n < 5000 && placed.length < 230; n++) {
    const a = r() * TAU, d = Math.sqrt(r()) * 148, x = Math.cos(a) * d, z = Math.sin(a) * d, y = groundY(x, z); if (y < 2.4 || !clear(x, z, 1) || noise(x * .035, z * .035) < .42) continue;
    if (groundNormal(x, z, new V3()).y < .82 || placed.some(p => Math.hypot(p.x - x, p.z - z) < 3.6)) continue;
    const s = .85 + r() * .75, p = { x, y: y - .15, z, a: r() * TAU, s }; placed.push(p); trees[z < -30 ? 2 : r() < .14 ? 1 : 0].push(p); solid({ x, z, r: .42 * s, y0: y - 1, y1: y + 3 * s, thin: true });
  }
  puff.forEach((t, k) => inst(t, trees[k]));
  const rocks = new Builder(); rocks.at(ico(1, 1), 0, .25, 0, ROCK, { s: [1.2, .75, .95], vary: .12 }); const rl = [];
  for (let n = 0; n < 900 && rl.length < 90; n++) { const a = r() * TAU, d = 30 + Math.sqrt(r()) * 122, x = Math.cos(a) * d, z = Math.sin(a) * d, y = groundY(x, z); if (y < .2 || !clear(x, z, .6)) continue; const s = .4 + r() ** 2 * 1.5; rl.push({ x, y, z, a: r() * 6, s }); if (s > .6) solid({ x, z, r: s * 1.0, y0: y - 1, y1: y + s * .95 }); }
  inst(rocks, rl);
  const shroom = new Builder(); shroom.at(cyl(.07, .1, .5, 6), 0, .22, 0, '#efe2cc'); shroom.at(new THREE.SphereGeometry(.3, 9, 4, 0, TAU, 0, Math.PI / 2), 0, .42, 0, '#8df0cf', { s: [1, .8, 1] }); shroom.at(cyl(.05, .07, .3, 6), .3, .12, .16, '#efe2cc'); shroom.at(new THREE.SphereGeometry(.19, 8, 4, 0, TAU, 0, Math.PI / 2), .3, .25, .16, '#8df0cf'); const sl = [];
  for (let n = 0; n < 700 && sl.length < 130; n++) { const wood = n % 2, a = r() * TAU, d = Math.sqrt(r()) * (wood ? 34 : 140), x = (wood ? PLACE.wood.x : 0) + Math.cos(a) * d, z = (wood ? PLACE.wood.z : 0) + Math.sin(a) * d, y = groundY(x, z); if (y < 2 || trailDist(x, z) < 2 || groundNormal(x, z, new V3()).y < .8) continue; sl.push({ x, y, z, a: r() * 6, s: .7 + r() * 1.1 }); }
  const sm = new THREE.InstancedMesh(shroom.geometry(), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#2c6a5c' }), sl.length), o = new THREE.Object3D(); sl.forEach((p, i) => { o.position.set(p.x, p.y, p.z); o.rotation.y = p.a; o.scale.setScalar(p.s); o.updateMatrix(); sm.setMatrixAt(i, o.matrix); }); sm.frustumCulled = false; scene.add(sm);
  // the nest and the jetty
  const N = PLACE.nest, ny = groundY(N.x, N.z);
  for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; if (Math.abs(angDiff(a, -Math.PI / 2)) < .5) continue; b.at(cyl(.13, .17, 3, 5), N.x + Math.cos(a) * 3.1, ny + .3 + (i % 3) * .22, N.z + Math.sin(a) * 3.1, i % 2 ? '#8a6248' : '#b58a5e', { rz: Math.PI / 2 - .12, ry: -a + Math.PI / 2 + (i % 3 - 1) * .2 }); }
  b.at(cyl(2.8, 2.9, .16, 16), N.x, ny + .05, N.z, '#e8c98f'); b.at(new THREE.SphereGeometry(.8, 9, 6, 0, TAU, Math.PI / 2, Math.PI / 2), N.x + 1.5, ny + .75, N.z + 1.1, '#fbead0', { rz: .3 });
  for (let i = 0; i < 20; i++) { b.at(box(2.6, .16, .9), -30, 1.15, 127 + i, i % 2 ? '#a07a58' : '#8d6a4e'); if (i % 3 === 0) for (const s of [-1.2, 1.2]) b.at(cyl(.13, .13, 6, 6), -30 + s, -1.2, 127 + i, '#6b5551'); }
  solid({ x: -30, z: 136.5, hx: 1.3, hz: 10, yaw: 0, y0: .8, y1: 1.23 });
}

function buildWorld(scene) {
  world.px = { value: 1 };
  buildTerrain(scene); buildSky(scene); buildSea(scene);
  const b = new Builder();
  buildWood(scene, b); buildLake(scene, b); buildStones(scene, b); buildMesas(scene, b); buildPeak(scene, b); buildLanterns(scene, b); buildCrumbs(scene); buildBrambles(scene); buildScatter(scene, b);
  // split the merged scenery by quadrant so what is behind you is not drawn
  const q = [new Builder(), new Builder(), new Builder(), new Builder(), new Builder()];
  for (let i = 0; i < b.p.length; i += 9) { const x = b.p[i], z = b.p[i + 2], t = q[Math.hypot(x, z + 8) < 56 ? 4 : (x > 0 ? 1 : 0) + (z > 0 ? 2 : 0)]; for (let k = 0; k < 9; k++) { t.p.push(b.p[i + k]); t.c.push(b.c[i + k]); } }
  for (const t of q) if (t.p.length) scene.add(t.mesh());
  buildGrass(scene); buildFireflies(scene); world.flies.material.uniforms.px = world.px;
  world.hushSpots = [[-20, 62], [30, 62], [-66, 44], [-120, -8], [70, 40], [112, 8], [-96, -44], [-50, -84], [70, -78], [116, -58], [-14, -84], [30, -120]];
}
function moveWorld(t, dt) {
  for (const s of world.movers) { const [x, y, z] = s.move(t), nx = s.base.x + x, ny = s.base.y1 + y, nz = s.base.z + z; s.dx = nx - s.x; s.dy = ny - s.y1; s.dz = nz - s.z; s.x = nx; s.z = nz; s.y1 = ny; s.y0 = ny - s.base.th; s.mesh.position.set(nx, ny, nz); }
  for (const u of world.updaters) u(t, dt);
}
