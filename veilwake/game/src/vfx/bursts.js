// Art direction of every one-shot effect. Colours are linear HDR. Each recipe layers: one flash, a few hero shapes, many fine sparks.
import { T } from './particles.js';
const R = (a = 0, b = 1) => a + Math.random() * (b - a), TAU = Math.PI * 2;
export function createBursts(G, P) {
  const S = P.S; let D = 1; // D: density multiplier for the quality tier
  const shape = (type, size, life, drag = 1, grav = 0, turb = 0, stretch = .12, grow = 1, swirl = 0, flick = 0) => { S.type = type; S.size = size; S.life = life; S.drag = drag; S.grav = grav; S.turb = turb; S.stretch = stretch; S.grow = grow; S.swirl = swirl; S.flick = flick; S.delay = 0; };
  const col = (r, g, b, r2 = r, g2 = g, b2 = b) => { S.r = r; S.g = g; S.b = b; S.r2 = r2; S.g2 = g2; S.b2 = b2; };
  const at = (p, dx = 0, dy = 0, dz = 0) => { S.x = p.x + dx; S.y = p.y + dy; S.z = p.z + dz; };
  const vel = (x, y, z) => { S.vx = x; S.vy = y; S.vz = z; };
  const ballVel = (lo, hi, up = 0) => { const a = R(0, TAU), c = R(-1, 1), s = Math.sqrt(1 - c * c), v = R(lo, hi); vel(Math.cos(a) * s * v, c * v + up, Math.sin(a) * s * v); };
  const n = (x, o) => Math.max(1, Math.round(x * D * (o?.n ?? 1)));
  const gold = k => col(8 * k, 4.4 * k, 1.1 * k, 2.6 * k, .32 * k, .05 * k), teal = k => col(1.6 * k, 6 * k, 5.6 * k, .1 * k, .9 * k, 1.1 * k), white = k => col(7 * k, 7 * k, 6.4 * k, 1.2 * k, 1.7 * k, 2.4 * k);
  const L = { d: 1e3, x: 0, z: 1 }, lens = p => { const c = G.camera?.position; if (!c) return L; const x = c.x - p.x, z = c.z - p.z, h = Math.hypot(x, z) || 1; L.d = Math.hypot(h, c.y - p.y - 1.6); L.x = x / h; L.z = z / h; return L; }; // where the lens stands, seen from the thing
  const kinds = {
    // the ring itself lives in pulse.js; these are the motes it lifts out of the ground as it passes
    attune(p) {
      const h = G.terrain?.height, y0 = p.y;
      for (let i = 0, m = n(190); i < m; i++) {
        const r = 1.2 + 23 * Math.pow(Math.random(), .75), a = R(0, TAU), x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; let y = G.phys ? G.phys.groundAt(x, z, y0 + 3).y : h ? h(x, z) : y0; if (y < y0 - 5) { if (Math.random() < .6) continue; y = y0 - R(.5, 2.5); }
        const near = 1 - r / 26; shape(i % 5 === 0 ? T.PETAL : T.GLOW, i % 5 === 0 ? R(.05, .10) : R(.03, .075), R(1.1, 2.4), .9, .35, .7, .1, .5, R(-.5, .5), .35); S.delay = 1.3 * (1 - Math.cbrt(Math.max(0, 1 - r / 26.6)));
        S.x = x; S.y = y + .05; S.z = z; vel(Math.cos(a) * R(.3, 1.1), R(.8, 2.6) * (.5 + near), Math.sin(a) * R(.3, 1.1)); if (i % 4 === 0) gold(.7); else teal(.75); P.emit();
      }
    },
    hand(p) {
      shape(T.FLARE, .50, .5, 1, 0, 0, 0, 1.5); at(p); vel(0, 0, 0); col(5, 6, 5.4, .6, 1.8, 1.8); P.emit();
      shape(T.GLOW, .9, .7, 1, 0, 0, 0, 1.7); at(p); col(.7, 1.5, 1.4, .1, .5, .55); P.emit();
      for (let i = 0, m = n(22); i < m; i++) { shape(T.SPARK, R(.008, .018), R(.25, .6), 5, -1, .3, .55); at(p); ballVel(2, 7); i & 1 ? gold(1) : teal(1.2); P.emit(); }
    },
    stone(p) {
      shape(T.FLARE, 3.4, 1.5, 1, 0, 0, 0, 1.5); at(p, 0, 2.8, 0); vel(0, 0, 0); col(4, 8, 7.4, .3, 1.6, 2.2); P.emit();
      for (let i = 0, m = n(150); i < m; i++) { const a = R(0, TAU), r = R(.8, 2.2); shape(i % 3 ? T.GLOW : T.PETAL, i % 3 ? R(.04, .10) : R(.08, .17), R(1.8, 3.8), .5, .5, .9, .1, .4, R(.8, 1.9), .3); at(p, Math.cos(a) * r, R(0, 4), Math.sin(a) * r); S.delay = R(0, .7); vel(Math.cos(a) * R(.4, 2.4), R(1.5, 6), Math.sin(a) * R(.4, 2.4)); i % 4 ? teal(.9) : col(6, 4.6, 2, 2.4, .5, 1.6); P.emit(); }
      for (let i = 0, m = n(46); i < m; i++) { shape(T.SPARK, R(.02, .04), R(.5, 1.1), 2.6, -2, 0, .4); at(p, 0, 2.6, 0); ballVel(7, 17, 2); white(1); P.emit(); }
    },
    jump(p) { // second jump: air ripple plus embers thrown down by the wings
      shape(T.GROUND, .55, .55, 1, 0, 0, 0, 2.7); at(p, 0, .1, 0); vel(0, -.8, 0); col(2.6, 1.3, .4, 1, .18, .03); P.emit();
      for (let i = 0, m = n(34); i < m; i++) { const a = R(0, TAU); shape(i % 4 ? T.SPARK : T.PETAL, i % 4 ? R(.010, .022) : R(.05, .09), R(.45, 1.1), 2.4, -3.5, .8, .3, .5, 0, .2); at(p, Math.cos(a) * .3, R(.2, 1.3), Math.sin(a) * .3); vel(Math.cos(a) * R(1, 4.5), R(-4.5, 1), Math.sin(a) * R(1, 4.5)); gold(R(.7, 1.2)); P.emit(); }
    },
    land(p, o) {
      const k = Math.min(1, (o?.speed ?? 8) / 16), wet = o?.surface === 'water';
      for (let i = 0, m = n(7 + 12 * k); i < m; i++) { const a = R(0, TAU); shape(T.PUFF, R(.22, .5) * (.6 + k), R(.6, 1.1), 3, .25, .2, 0, 2.1); at(p, 0, .2, 0); vel(Math.cos(a) * R(1, 3.6) * (.4 + k), R(.1, .6), Math.sin(a) * R(1, 3.6) * (.4 + k)); wet ? col(.02, .07, .08) : col(.018, .024, .029); P.emit(); }
      if (k > .3) for (let i = 0, m = n(14 * k); i < m; i++) { const a = R(0, TAU); shape(T.DROP, R(.012, .026), R(.4, .8), 1, -7, 0, .1, .6); at(p, 0, .06, 0); vel(Math.cos(a) * R(.8, 2.8), R(1, 3.4), Math.sin(a) * R(.8, 2.8)); col(.6, 1.7, 1.6, .05, .3, .35); P.emit(); }
    },
    bounce(p) {
      for (let i = 0; i < 2; i++) { shape(T.GROUND, 1.5, .75 + .2 * i, 1, 0, 0, 0, 2.6); at(p, 0, .15 + .1 * i, 0); vel(0, 1.1, 0); S.delay = i * .09; i ? col(2.4, .5, 2.1, .4, .03, .8) : col(.9, 3, 2.7, .05, .4, .7); P.emit(); }
      for (let i = 0, m = n(80); i < m; i++) { const a = R(0, TAU), r = R(.3, 1.9); shape(i % 6 ? T.GLOW : T.PETAL, i % 6 ? R(.025, .07) : R(.07, .13), R(.9, 2.1), 1.5, -.7, 1.1, .1, .4, R(-1, 1), .3); at(p, Math.cos(a) * r, .1, Math.sin(a) * r); vel(Math.cos(a) * R(.5, 2.6), R(2.5, 10) * (1.2 - r * .35), Math.sin(a) * R(.5, 2.6)); i % 3 === 0 ? col(5, 1.3, 4.4, .8, .06, 1.2) : i % 3 === 1 ? teal(.9) : col(5, 3.6, 1, 1.2, .5, .1); P.emit(); }
    },
    mote(p) {
      // the seed goes INTO him: a small spark at the chest and light running outward along the ground, never a disc in front of the hero
      shape(T.FLARE, .30, .34, 1, 0, 0, 0, 1.3); at(p); vel(0, 0, 0); col(3.4, 2.0, .7, 1, .22, .04); P.emit();
      shape(T.GROUND, .30, .85, 1, 0, 0, 0, 4.6); at(p, 0, -.86, 0); col(1.9, .95, .26, .5, .09, .02); P.emit();
      for (let i = 0, m = n(24); i < m; i++) { shape(i % 4 ? T.SPARK : T.GLOW, i % 4 ? R(.008, .016) : R(.025, .05), R(.45, 1.05), 3.2, 1.6, .7, .4, .5, R(-3, 3)); at(p); ballVel(1.2, 5, .8); gold(1.1); P.emit(); }
    },
    fray(p) { // darkness comes apart into rising petals
      shape(T.FLARE, 2.4, .8, 1, 0, 0, 0, 1.5); at(p); vel(0, 0, 0); col(5, 3.6, 7.5, 1.2, .3, 2); P.emit();
      shape(T.RING, .7, .55, 1, 0, 0, 0, 3); at(p); col(.7, .35, 1.3, .1, .01, .25); P.emit();
      for (let i = 0, m = n(120); i < m; i++) { const u = R(-1, 1), a = R(0, TAU), w = .75 * (1 - u * u); shape(i % 5 ? T.PETAL : T.GLOW, i % 5 ? R(.05, .13) : R(.03, .06), R(1.5, 3.4), 1.1, .95, 1.2, .1, .55, R(-1.4, 1.4), .15); at(p, Math.cos(a) * w, u * 1.25, Math.sin(a) * w); S.delay = R(0, .45); vel(Math.cos(a) * R(.4, 2.6), R(.1, 2.2), Math.sin(a) * R(.4, 2.6)); const c = Math.random(); c < .4 ? col(3.4, 1.1, 5.4, 4.6, 2.4, .8) : c < .75 ? col(5.4, 1.4, 3, 3, 1.5, .5) : col(6, 4.4, 1.8, 2.6, .5, .1); P.emit(); }
    },
    frayhit(p) {
      for (let i = 0, m = n(30); i < m; i++) { shape(i % 3 ? T.SPARK : T.PETAL, i % 3 ? R(.010, .02) : R(.05, .09), R(.35, .9), 3, -1, 1, .35, .5); at(p, 0, 1, 0); ballVel(2, 8, 1); i & 1 ? col(2.4, .8, 6, .4, .05, 1.4) : col(4.5, .8, 3, .8, .05, .5); P.emit(); }
    },
    splash(p, o) {
      const k = o?.k ?? 1;
      shape(T.GROUND, .5, 1.1, 1, 0, 0, 0, 3.6 * k); at(p, 0, .04, 0); vel(0, 0, 0); col(.35, 1.2, 1.25, .04, .22, .3); P.emit();
      for (let i = 0, m = n(26 * k); i < m; i++) { const a = R(0, TAU); shape(T.DROP, R(.012, .035), R(.4, .9), .5, -9.8, 0, .1, .7); at(p, 0, .03, 0); vel(Math.cos(a) * R(.4, 2.2) * k, R(1.4, 4.4) * k, Math.sin(a) * R(.4, 2.2) * k); col(.7, 2, 2.1, .2, .7, .9); P.emit(); }
    },
    step(p) {
      shape(T.GROUND, .16, 1.0, 1, 0, 0, 0, 3.4); at(p, 0, .05, 0); vel(0, 0, 0); col(.22, .85, .8, .02, .15, .2); P.emit();
      for (let i = 0; i < 5; i++) { const a = R(0, TAU); shape(T.GLOW, R(.016, .034), R(.7, 1.5), 1.6, .5, .4, .1, .5); at(p, 0, .06, 0); vel(Math.cos(a) * .5, R(.3, .9), Math.sin(a) * .5); i ? col(.8, 2.8, 2.6, .05, .4, .5) : col(3, 2, .5, .5, .1, .02); P.emit(); }
    },
    respawn(p) { // the body gathers itself out of falling light
      for (let i = 0, m = n(110); i < m; i++) { const a = R(0, TAU), r = R(1.2, 2.6), l = R(.5, .95); shape(i % 3 ? T.SPARK : T.GLOW, i % 3 ? R(.010, .02) : R(.03, .05), l, .01, 0, 0, .28, .4, .5 / l); at(p, Math.cos(a) * r, R(.1, 2.6), Math.sin(a) * r); const q = -.9 / l; vel(Math.cos(a) * r * q, (R(.5, 1.4) - (S.y - p.y)) / l, Math.sin(a) * r * q); S.delay = R(0, .35); gold(.9); P.emit(); }
      shape(T.FLARE, 1.5, .8, 1, 0, 0, 0, 1.4); at(p, 0, 1, 0); vel(0, 0, 0); S.delay = .72; col(6, 4, 1.8, 1.6, .4, .1); P.emit();
      shape(T.GROUND, .8, 1, 1, 0, 0, 0, 3); at(p, 0, .1, 0); S.delay = .72; col(2.4, 1.3, .5, .5, .1, .03); P.emit();
    },
    reveal(p, o) { // a slow wide exhale of light for story beats
      const s = o?.scale ?? 1;
      for (let i = 0, m = n(230); i < m; i++) { const a = R(0, TAU), r = R(.5, 9) * s; shape(i % 4 ? T.GLOW : T.PETAL, i % 4 ? R(.04, .10) : R(.08, .16), R(3, 6), .35, .3, 1.3, .1, .5, R(-.25, .25), .3); at(p, Math.cos(a) * r, R(-.5, 2.5) * s, Math.sin(a) * r); S.delay = r * .09; vel(Math.cos(a) * R(.5, 3), R(.5, 3.4), Math.sin(a) * R(.5, 3)); i % 3 === 0 ? col(5, 3.4, 1.1, 1.6, .4, .1) : i % 3 === 1 ? teal(.8) : col(2.6, 1.4, 4.6, .4, .1, 1.1); P.emit(); }
    },
    // ---- chapters two and three
    lantern(p, o) { // the bell gives a push of light: a ring that opens round it, pearl drops shaken off, a few long sparks down the thread
      const w = o?.wake; shape(T.FLARE, w ? 2.6 : 1.7, .55, 1, 0, 0, 0, 1.4); at(p); vel(0, 0, 0); col(2.6, 3.4, 3.2, .3, 1.1, 1.2); P.emit();
      for (let i = 0; i < 2; i++) { shape(T.GROUND, .9, .8 + .25 * i, 1, 0, 0, 0, 3.4); at(p, 0, -.5 - .3 * i, 0); vel(0, -1.6, 0); S.delay = i * .08; i ? col(1.5, .7, .8, .2, .06, .1) : col(.5, 1.9, 1.9, .04, .3, .4); P.emit(); }
      for (let i = 0, m = n(w ? 90 : 46); i < m; i++) { const a = R(0, TAU), q = R(.3, 1.1); shape(i % 5 ? T.GLOW : T.PETAL, i % 5 ? R(.02, .06) : R(.05, .09), R(.8, 2), 1.4, -.9, .9, .2, .5, R(-1, 1), .3); at(p, Math.cos(a) * q, R(-.6, .3), Math.sin(a) * q); vel(Math.cos(a) * R(.8, 3.4), R(-1.5, 1.8), Math.sin(a) * R(.8, 3.4)); i % 3 === 0 ? gold(.8) : i % 3 === 1 ? teal(.8) : col(4.4, 2.2, 2.8, .7, .2, .5); P.emit(); }
    },
    ripple(p, o) { const c = o?.color || [1, .7, .3];
      shape(T.FLARE, 1.0, .5, 1, 0, 0, 0, 1.5); at(p); vel(0, 0, 0); col(c[0] * 5, c[1] * 5, c[2] * 5, c[0], c[1] * .7, c[2] * .6); P.emit();
      for (let i = 0, m = n(26); i < m; i++) { const a = R(0, TAU); shape(i % 3 ? T.GLOW : T.SPARK, i % 3 ? R(.02, .05) : R(.008, .016), R(.6, 1.6), 1.8, .7, .8, .3, .5, R(-2, 2), .2); at(p, Math.cos(a) * .3, R(-.8, .5), Math.sin(a) * .3); vel(Math.cos(a) * R(.4, 2.2), R(.4, 2.6), Math.sin(a) * R(.4, 2.2)); col(c[0] * 5, c[1] * 5, c[2] * 5, c[0] * 1.2, c[1] * .5, c[2] * .5); P.emit(); }
    },
    bloom(p, o) { // something great opens: petals of light in three wreaths, a fountain of seeds
      const c = o?.color || [1, .7, .35], s = o?.r ?? 1, e = lens(p), fl = Math.min(5.5 * s, e.d * .24), q0 = Math.min(1, Math.max(0, (e.d - 3) / 5)); if (q0 > .02) { shape(T.FLARE, fl, 1.5, 1, 0, 0, 0, 1.2); at(p, 0, 1.6 * s, 0); vel(0, 0, 0); const g = 3.4 * q0; col(g * c[0], g * c[1], g * c[2], c[0] * q0, c[1] * .5 * q0, c[2] * .4 * q0); P.emit(); } // never more than a quarter of the picture, and gone when the lens stands close
      for (let k = 0; k < 3; k++) for (let i = 0, m = n(56 * (s < 1 ? .7 : 1)); i < m; i++) { const a = i / m * TAU + k * .4 + R(-.05, .05), v = (3.5 + k * 3.4) * s * (e.d < 16 && Math.cos(a) * e.x + Math.sin(a) * e.z > .72 ? .22 : 1); shape(T.PETAL, R(.10, .22) * (s < 1 ? .7 : 1), R(2.2, 4), .8, .12, .7, .1, .5, .5, .1); at(p, Math.cos(a) * .7 * s, (.6 + k * .5) * s, Math.sin(a) * .7 * s); S.delay = k * .16; vel(Math.cos(a) * v, R(1.4, 3.6) * (1.3 - k * .3), Math.sin(a) * v); col(5.5 * c[0], 5.5 * c[1], 5.5 * c[2], 2.4 * c[0], 1.1 * c[1], .8 * c[2]); P.emit(); }
      for (let i = 0, m = n(90); i < m; i++) { const a = R(0, TAU), q = R(.1, 1.1) * s; shape(i % 3 ? T.GLOW : T.SPARK, i % 3 ? R(.03, .08) : R(.012, .024), R(1.6, 3.6), .6, -.5, 1.1, .3, .5, R(-1, 1), .3); at(p, Math.cos(a) * q, .8, Math.sin(a) * q); vel(Math.cos(a) * R(.3, 2), R(4, 11) * s, Math.sin(a) * R(.3, 2)); i & 1 ? gold(1) : col(5 * c[0], 5 * c[1], 5 * c[2], c[0], c[1], c[2]); P.emit(); }
    },
    ashlift(p, o) { // ash lets go of what it covered and leaves as light
      const s = o?.r ?? 1.6; for (let i = 0, m = n(o?.n ?? 90); i < m; i++) { const a = R(0, TAU), q = s * Math.sqrt(Math.random()), hot = i % 3 === 0; shape(hot ? T.GLOW : T.PETAL, hot ? R(.02, .05) : R(.03, .08), R(1.4, 3.2), .8, .7, 1.4, .1, .5, R(-.8, .8), .2); at(p, Math.cos(a) * q, R(0, .5), Math.sin(a) * q); S.delay = q / s * .7; vel(Math.cos(a) * R(0, .6), R(.5, 2.2), Math.sin(a) * R(0, .6)); hot ? gold(.8) : col(.5, .46, .48, 2.6, 1.3, .5); P.emit(); }
    },
    statue(p) { // a figure breathes again: the crust flies off in flakes that turn to gold on the way up
      shape(T.GLOW, 2.6, 1.6, 1, 0, 0, 0, 1.4); at(p, 0, 1.6, 0); vel(0, 0, 0); col(1.5, .75, .28, .4, .12, .04); P.emit(); shape(T.GROUND, 1.1, 1.6, 1, 0, 0, 0, 4.2); at(p, 0, .12, 0); col(1.9, 1.1, .4, .3, .1, .03); P.emit();
      for (let i = 0, m = n(130); i < m; i++) { const a = R(0, TAU), h = R(.1, 3), q = .75 * (1 - h * .16), hot = i % 4 === 0; shape(hot ? T.GLOW : T.PETAL, hot ? R(.025, .055) : R(.04, .11), R(1.6, 3.6), 1, .45, 1.3, .1, .5, R(-1.2, 1.2), .15); at(p, Math.cos(a) * q, h, Math.sin(a) * q); S.delay = (3 - h) * .22 + R(0, .2); vel(Math.cos(a) * R(.4, 2.4), R(.1, 1.8), Math.sin(a) * R(.4, 2.4)); hot ? gold(1) : col(.42, .39, .41, 3.2, 1.6, .55); P.emit(); }
    },
    tear(p) { shape(T.FLARE, 1.5, .7, 1, 0, 0, 0, 1.5); at(p); vel(0, 0, 0); col(6.5, 3.8, 1.2, 1.6, .4, .06); P.emit(); for (let i = 0, m = n(60); i < m; i++) { shape(i % 3 ? T.SPARK : T.GLOW, i % 3 ? R(.008, .018) : R(.02, .05), R(.5, 1.6), 2, i % 2 ? .8 : -3, .8, .4, .5, 0, .3); at(p); ballVel(1, 5.5, 1); gold(1.1); P.emit(); } },
    parry(p) { // the wave breaks on him
      shape(T.FLARE, 2.2, .45, 1, 0, 0, 0, 1.5); at(p); vel(0, 0, 0); col(3.2, 2, .7, .8, .2, .03); P.emit(); for (let i = 0; i < 2; i++) { shape(T.GROUND, 1.5, .8 + i * .3, 1, 0, 0, 0, 4.5 + i); at(p, 0, -.8, 0); S.delay = i * .1; col(3, 1.6, .5, .5, .1, .02); P.emit(); }
      for (let i = 0, m = n(170); i < m; i++) { const u = R(-.35, 1), a = R(0, TAU), c = Math.sqrt(1 - u * u), v = R(3, 13), h = i % 3; shape(h ? T.SPARK : T.PETAL, h ? R(.010, .024) : R(.06, .13), R(.6, 1.9), 1.6, h ? -2.5 : .3, 1, .35, .5, 0, .2); at(p, Math.cos(a) * c * 2.2, u * 2.2, Math.sin(a) * c * 2.2); vel(Math.cos(a) * c * v, u * v + 1, Math.sin(a) * c * v); gold(R(.8, 1.3)); P.emit(); }
    },
    ashhit(p, o) { // caught in the open: grey flies past him, the way the front goes
      const l = Math.hypot(o?.x || 0, o?.z || 1) || 1, x = (o?.x || 0) / l, z = (o?.z ?? 1) / l, hot = o?.hot; for (let i = 0, m = n(hot ? 70 : 100); i < m; i++) { const v = R(4, 13), k = i % 4; shape(k ? T.PETAL : T.SPARK, k ? R(.04, .12) : R(.01, .02), R(.6, 1.7), 1.7, -.8, 1.7, .3, .6, 0, .1); at(p, R(-.7, .7), R(-.8, .9), R(-.7, .7)); vel(x * v + R(-2, 2), R(-.5, 3), z * v + R(-2, 2)); k && !hot ? col(.34, .31, .33, .10, .09, .10) : gold(.9); P.emit(); }
    },
    ring(p, o) { // the hoop opens and lets go of its leaves. They fly on with him
      const y = o?.yaw ?? Math.PI, nx = Math.sin(y), nz = Math.cos(y), r = o?.r ?? 3.6; shape(T.FLARE, 2.4, .4, 1, 0, 0, 0, 1.6); at(p); vel(nx * 14, 0, nz * 14); col(3, 2.2, 1.1, .5, .3, .1); P.emit();
      for (let i = 0, m = n(84); i < m; i++) { const a = i / m * TAU, c = Math.cos(a), s = Math.sin(a), ux = nz * c, uz = -nx * c, v = R(1, 6), f = R(6, 20); shape(i % 3 ? T.SPARK : T.PETAL, i % 3 ? R(.018, .035) : R(.10, .20), R(.6, 1.5), 1, 0, .9, .3, .5, 0, .2); at(p, ux * r, s * r, uz * r); vel(ux * v + nx * f, s * v, uz * v + nz * f); i % 2 ? gold(1) : i % 4 ? teal(.8) : col(5, 2, 2.8, .8, .2, .5); P.emit(); }
    },
    feather(p, o) { // one ember shed by a wing (called by wings.js)
      shape(Math.random() < .16 ? T.PETAL : T.SPARK, S.size, R(.6, 1.5), 1.5, -.5, .9, .22, .4, 0, .35); if (S.type === T.PETAL) S.size = R(.04, .075); else S.size = R(.008, .017); at(p); vel(o.x + R(-.5, .5), o.y + R(-.6, .5), o.z + R(-.5, .5)); gold(R(.6, 1.1)); P.emit();
    },
  };
  return { kinds, setDensity(d) { D = d; }, burst(kind, pos, opts) { const f = kinds[kind]; if (f && pos) f(pos, opts); } };
}
