// The living things: Pim the baby dragon, Olo, the hushes and the whale.
// Every model faces +z and stands with its feet at y = 0.

const ball = (r, w = 14, h = 10) => new THREE.SphereGeometry(r, w, h);
function part(parent, geo, mat, x = 0, y = 0, z = 0, s) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (s) m.scale.set(...s); m.castShadow = true; parent.add(m); return m;
}
function eye(parent, x, y, z, r) {
  const o = new THREE.Group(), g = new THREE.Group(); o.position.set(x, y, z); parent.add(o); o.rotation.y = x > 0 ? .42 : -.42; o.add(g);
  const lid = part(o, new THREE.TorusGeometry(r * .72, r * .13, 5, 10, Math.PI), new THREE.MeshBasicMaterial({ color: '#3a1c22' }), 0, r * .3, r * .42); lid.rotation.z = Math.PI; lid.visible = false;
  part(g, ball(r), new THREE.MeshBasicMaterial({ color: '#152530' }), 0, 0, 0, [.82, 1.12, .5]);
  part(g, ball(r * .34, 8, 6), new THREE.MeshBasicMaterial({ color: '#fffdf4' }), x > 0 ? -r * .2 : r * .28, r * .42, r * .42);
  part(g, ball(r * .17, 6, 5), new THREE.MeshBasicMaterial({ color: '#fffdf4' }), x > 0 ? r * .28 : -r * .2, -r * .35, r * .42);
  return { set(open, dt) { g.scale.y = damp(g.scale.y, open ? 1 : .08, 30, dt); g.visible = g.scale.y > .3; lid.visible = !g.visible; } };
}

function makePim() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body); body.position.y = .42;
  const skin = lam('#f4795b', { rim: '#ffd0a0', rimK: .8 }), belly = lam('#ffdcae'), dark = lam('#c94f4c'), horn = lam('#fff0d0'), wingM = lam('#ffb36b', { side: THREE.DoubleSide, rimK: .9 });
  part(body, ball(.36), skin, 0, .05, 0, [1, 1.05, 1.08]); part(body, ball(.3), belly, 0, 0, .13, [.86, .95, .9]);
  // head
  const head = new THREE.Group(); head.position.set(0, .5, .12); body.add(head);
  part(head, ball(.4, 18, 14), skin, 0, .12, 0, [1.06, .95, .98]); part(head, ball(.23), skin, 0, 0, .3, [1.12, .76, .95]);
  const jaw = part(head, ball(.17), belly, 0, -.1, .3, [1.05, .5, .95]);
  for (const s of [-1, 1]) {
    part(head, ball(.026, 6, 5), dark, s * .08, .06, .515); part(head, ball(.075), lam('#ff9d86'), s * .3, .0, .26, [1, .65, .6]);
    const h = part(head, cone(.075, .26, 7), horn, s * .2, .5, -.08); h.rotation.set(-.45, 0, -s * .28);
    const f = part(head, cone(.1, .34, 5), wingM, s * .43, .2, -.12, [1, 1, .35]); f.rotation.set(-.3, 0, -s * 1.25);
  }
  const eyes = [eye(head, -.235, .16, .3, .125), eye(head, .235, .16, .3, .125)];
  for (let i = 0; i < 3; i++) { const c = part(head, cone(.07 - i * .008, .17, 5), wingM, 0, .5 - i * .1, -.12 - i * .13); c.rotation.x = -.5 - i * .45; }
  // back spikes, tail
  for (let i = 0; i < 2; i++) { const c = part(body, cone(.07, .17, 5), wingM, 0, .32 - i * .2, -.31 - i * .06); c.rotation.x = -1 - i * .4; }
  const tail = []; let prev = body; for (let i = 0; i < 5; i++) { const g = new THREE.Group(); g.position.set(0, i ? 0 : -.1, i ? -.19 : -.28); prev.add(g); part(g, ball(.2 - i * .031, 10, 8), skin, 0, 0, -.06, [1, 1, 1.25]); tail.push(g); prev = g; }
  const tip = part(tail[4], cone(.13, .26, 4), wingM, 0, 0, -.24, [1, 1, .4]); tip.rotation.x = -Math.PI / 2;
  // legs and arms
  const legs = []; for (const [x, z] of [[-.2, .02], [.2, .02]]) { const g = new THREE.Group(); g.position.set(x, -.2, z); body.add(g); part(g, ball(.15), skin, 0, -.05, 0, [1, 1.1, 1.05]); part(g, ball(.13), skin, 0, -.16, .07, [1, .5, 1.35]); for (const t of [-.06, 0, .06]) part(g, ball(.028, 5, 4), horn, t, -.17, .23); legs.push(g); }
  const arms = []; for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .3, .12, .16); body.add(g); part(g, ball(.085), skin, s * .02, -.07, .05, [.9, 1.45, .9]); arms.push(g); }
  // wings: a fingered membrane
  const wings = []; for (const s of [-1, 1]) {
    const g = new THREE.Group(); g.position.set(s * .2, .25, -.2); body.add(g);
    const v = [[0, 0, 0], [.42, .4, -.05], [.86, .34, -.12], [.78, .02, -.1], [.5, -.02, -.06], [.42, -.22, -.08], [.18, -.1, -.04]].map(p => new V3(p[0] * s, p[1], p[2])), pos = [];
    for (let i = 1; i < 6; i++) pos.push(...v[0].toArray(), ...v[i].toArray(), ...v[i + 1].toArray());
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); part(g, geo, wingM); part(g, cyl(.028, .04, .6, 5), skin, s * .21, .2, -.02).rotation.z = -s * .82; wings.push(g);
  }
  // the scarf he wears once found is Olo's, so it is kept for him; Pim carries a satchel of crumbs instead
  const strap = part(body, new THREE.TorusGeometry(.375, .03, 5, 20), lam('#5a7f86'), 0, .06, 0); strap.rotation.set(1.2, .55, 0); part(body, box(.2, .18, .1), lam('#6f98a0'), -.33, -.1, .1).rotation.y = -1.1;
  const mats = { skin, wingM };
  let blink = 2, step = 0, sq = 0;
  return {
    root, body, head, mats, mouth: new V3(), sleep: 0, flapT: 0, squash(v) { sq = v; },
    update(t, dt, s) { // s: speed 0..1, ground, vy, glide, fire, call
      step += dt * (6 + s.speed * 11) * (s.speed > .05 ? 1 : 0); const w = Math.sin(step), g = s.ground;
      this.flapT = Math.max(0, this.flapT - dt * 3.2); sq = damp(sq, 0, 9, dt);
      const breathe = Math.sin(t * 2.4) * .015, z = this.sleep;
      body.position.y = .42 + (g ? Math.abs(Math.cos(step)) * .09 * s.speed : 0) + breathe - z * .14; body.scale.set(1 - sq * .5, 1 + sq, 1 - sq * .5);
      body.rotation.x = damp(body.rotation.x, g ? s.speed * .16 : s.glide ? .55 : clamp(-s.vy * .025, -.25, .3), 10, dt); body.rotation.z = (g ? w * .06 * s.speed : 0) + (s.turn || 0) * -.22;
      legs[0].rotation.x = g ? w * .95 * s.speed : s.glide ? 1.1 : .5; legs[1].rotation.x = g ? -w * .95 * s.speed : s.glide ? 1.1 : -.3;
      arms[0].rotation.x = g ? -w * .7 * s.speed : -.9; arms[1].rotation.x = g ? w * .7 * s.speed : -.9;
      const flap = this.flapT > 0 ? Math.sin(this.flapT * Math.PI * 3) * 1.1 : 0, open = s.glide ? .15 + Math.sin(t * 9) * .1 : g ? -.85 + Math.sin(t * 2.4) * .06 : -.25 + Math.sin(t * 16) * .3;
      wings.forEach((m, i) => { const d = i ? 1 : -1; m.rotation.z = damp(m.rotation.z, d * (open + flap), 26, dt); m.rotation.y = damp(m.rotation.y, d * (s.glide ? .05 : g ? .75 : .3), 12, dt); });
      tail.forEach((m, i) => { m.rotation.y = Math.sin(t * (2.2 + s.speed * 6) - i * .6) * (.12 + s.speed * .1) + (s.turn || 0) * .15 + z * .5; m.rotation.x = g ? .1 - i * .06 : .14; });
      head.rotation.x = damp(head.rotation.x, s.fire ? -.12 : z ? .5 : s.call ? -.5 : g ? -body.rotation.x * .7 + breathe : -.3 * (s.glide ? 1 : .3), 12, dt); head.rotation.z = Math.sin(t * .9) * .05 * (1 - s.speed); head.rotation.y = s.speed < .1 && !z ? Math.sin(t * .6) * .22 : 0; head.position.y = .5 - z * .16;
      jaw.rotation.x = damp(jaw.rotation.x, s.fire || s.call ? .55 : 0, 18, dt); jaw.position.y = -.1 - (s.fire || s.call ? .07 : 0);
      blink -= dt; if (blink < 0) blink = 1.5 + Math.random() * 3.5; eyes.forEach(m => m.set(!(z || blink < .12), dt));
      head.localToWorld(this.mouth.set(0, -.02, .56));
    },
  };
}

function makeOlo() {
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const fur = lam('#fff3dc', { emissive: '#6b5a44', rim: '#fff', rimK: .9 }), inner = lam('#ffc9b3'), nose = lam('#e88b7a');
  part(body, ball(.46, 18, 14), fur, 0, .5, 0, [1.05, 1, .98]);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, y = .3 + (i % 4) * .13; part(body, ball(.15, 7, 6), fur, Math.cos(a) * .37, y, Math.sin(a) * .36); }
  const face = new THREE.Group(); face.position.set(0, .58, .3); body.add(face); part(face, ball(.26), lam('#fffaf0'), 0, -.02, .02, [1.25, .85, .7]); part(face, ball(.045, 8, 6), nose, 0, .01, .21, [1.3, .9, 1]);
  const eyes = [eye(face, -.17, .08, .13, .075), eye(face, .17, .08, .13, .075)]; for (const s of [-1, 1]) part(face, ball(.06, 8, 6), inner, s * .27, -.04, .1, [1, .6, .5]);
  const ears = []; for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * .2, .86, .02); body.add(g); part(g, ball(.13, 10, 10), fur, 0, .3, 0, [.85, 2.6, .55]); part(g, ball(.08, 8, 8), inner, 0, .3, .045, [.8, 2.7, .4]); ears.push(g); }
  const feet = []; for (const s of [-1, 1]) feet.push(part(body, ball(.14, 10, 8), fur, s * .2, .09, .16, [1, .7, 1.5])); part(body, ball(.16, 10, 8), fur, 0, .35, -.47);
  const scarf = new THREE.Group(); body.add(scarf); const red = lam('#e8413c'); const ring = part(scarf, new THREE.TorusGeometry(.4, .085, 7, 18), red, 0, .36, .04); ring.rotation.x = 1.45; const end = part(scarf, box(.15, .42, .06), red, .24, .14, .42); end.rotation.set(-.2, 0, .15); scarf.visible = false;
  const gl = glow('#fff0cc', 3.4, .35); gl.position.y = .55; root.add(gl); let hop = 0, blink = 2;
  return {
    root, scarf, asleep: 1, update(t, dt, speed = 0, air = 0) {
      const z = this.asleep; hop += dt * 9 * (speed > .05 ? 1 : 0); const h = Math.abs(Math.sin(hop)) * speed * .35;
      body.position.y = h; body.scale.set(1 + z * .1, 1 - z * .2 + Math.sin(t * (z ? 1.5 : 2.6)) * .025, 1 + z * .1); body.rotation.x = air ? -.2 : speed * .12; body.rotation.z = z * .12;
      ears.forEach((e, i) => { const d = i ? 1 : -1; e.rotation.z = -d * (.18 + z * 1.15 + Math.sin(t * 2 + i) * .04); e.rotation.x = -.15 - h * 1.6 - (air ? .6 : 0); });
      blink -= dt; if (blink < 0) blink = 1.6 + Math.random() * 3; eyes.forEach(m => m.set(!(z > .5 || blink < .12), dt)); feet.forEach((f, i) => f.position.z = .16 + Math.sin(hop + i * 3) * .1 * speed);
    },
  };
}

// A hush: a lost night light. Soft, dark, follows you, does not mean it.
function makeHush() {
  const root = new THREE.Group(), m = rimmed(new THREE.MeshLambertMaterial({ color: '#1c2c3a', transparent: true, opacity: .93 }), '#8fd0d8', .75), body = part(root, ball(.62, 14, 12), m, 0, .85, 0, [1, 1.12, 1]);
  const tails = []; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; tails.push(part(root, cone(.2, .8, 6), m, Math.cos(a) * .36, .36, Math.sin(a) * .36)); tails[i].rotation.x = Math.PI; }
  const eyeM = new THREE.MeshBasicMaterial({ color: '#dff6ea' }), eyes = [-1, 1].map(s => part(root, ball(.095, 8, 8), eyeM, s * .2, .95, .54, [.8, 1.25, .4]));
  return { root, body, update(t, k) { body.position.y = .95 + Math.sin(t * 2 + k) * .1; tails.forEach((c, i) => { c.position.y = .42 + Math.sin(t * 3 + i + k) * .1; }); const b = Math.sin(t * .7 + k * 3) > .97 ? .1 : 1; eyes.forEach(e => { e.scale.y = 1.25 * b; e.position.y = body.position.y + .08; }); } };
}

function makeWhale(scene) {
  const g = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ color: '#3c6f86', flatShading: true }), pale = new THREE.MeshLambertMaterial({ color: '#a8cfd2', flatShading: true });
  const pts = [[.01, -20], [1.2, -17], [2.6, -11], [5, -3], [6.4, 5], [6, 12], [4, 17], [.01, 19]].map(p => new THREE.Vector2(...p)); const b = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), mat); b.rotation.x = Math.PI / 2; b.scale.set(1, 1, .85); g.add(b);
  const be = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), pale); be.rotation.x = Math.PI / 2; be.scale.set(.93, .93, .72); be.position.y = -1.3; g.add(be);
  const fins = [-1, 1].map(s => { const p = new THREE.Group(); p.position.set(s * 5, -1.5, 7); const f = new THREE.Mesh(box(11, .6, 4), mat); f.position.x = s * 5; f.rotation.y = s * .5; p.add(f); g.add(p); return p; });
  const fluke = new THREE.Group(); fluke.position.z = -19; for (const s of [-1, 1]) { const f = new THREE.Mesh(box(7, .5, 3.4), mat); f.position.set(s * 3, 0, -1.6); f.rotation.y = s * .55; fluke.add(f); } g.add(fluke);
  for (let i = 0; i < 9; i++) { const s = glow('#bff7e4', 2.6, .55); s.position.set((i % 2 ? 1 : -1) * 5.6, 1 + Math.sin(i) * .8, 11 - i * 2.4); g.add(s); }
  scene.add(g); return { root: g, update(t) { const a = t * .016 + 2.2; g.position.set(Math.cos(a) * 195, 48 + Math.sin(t * .1) * 9, Math.sin(a) * 195); g.rotation.set(Math.cos(t * .1) * .08, -a, 0); fins.forEach((f, i) => f.rotation.z = Math.sin(t * .55) * .4 * (i ? 1 : -1)); fluke.rotation.x = Math.sin(t * .55) * .35; } };
}

// One pool of additive sparks for fire, dust, pickups and trails.
class Sparks {
  constructor(scene, n = 420) {
    this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0 })); this.a = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.a, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: world.px }, vertexShader: 'attribute vec4 col; attribute float size; uniform float px; varying vec4 c; void main(){ c = col; vec4 mv = viewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = size * px * 560. / max(-mv.z, .5); }', fragmentShader: 'varying vec4 c; void main(){ float d = length(gl_PointCoord - .5) * 2.; float v = smoothstep(1., 0., d); gl_FragColor = vec4(c.rgb * (.6 + v), c.a * v); }' }));
    m.frustumCulled = false; m.renderOrder = 4; scene.add(m); this.col = new THREE.Color();
  }
  add(x, y, z, vx, vy, vz, color, size, life, o = {}) { const p = this.p[this.i = (this.i + 1) % this.n]; this.col.set(color); Object.assign(p, { x, y, z, vx, vy, vz, r: this.col.r, g: this.col.g, b: this.col.b, size, life, max: life, grav: o.grav || 0, drag: o.drag ?? 1.5, grow: o.grow || 0 }); }
  burst(x, y, z, n, color, sp = 3, size = .3, life = .7, o) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.random() * 1.6 - .5, s = sp * (.4 + Math.random() * .6); this.add(x, y, z, Math.cos(a) * s, e * s + sp * .3, Math.sin(a) * s, color, size * (.6 + Math.random() * .7), life * (.6 + Math.random() * .6), o); } }
  update(dt) {
    for (let i = 0; i < this.n; i++) { const p = this.p[i]; if (p.life <= 0) { this.s[i] = 0; this.c[i * 4 + 3] = 0; continue; } p.life -= dt; const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vy = p.vy * k - p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const q = clamp(p.life / p.max, 0, 1); this.a.set([p.x, p.y, p.z], i * 3); this.c.set([p.r, p.g, p.b, q], i * 4); this.s[i] = p.size * (1 + p.grow * (1 - q)); }
    for (const k of ['position', 'col', 'size']) this.g.attributes[k].needsUpdate = true;
  }
}
