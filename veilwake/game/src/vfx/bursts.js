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
    feather(p, o) { // one ember shed by a wing (called by wings.js)
      shape(Math.random() < .16 ? T.PETAL : T.SPARK, S.size, R(.6, 1.5), 1.5, -.5, .9, .22, .4, 0, .35); if (S.type === T.PETAL) S.size = R(.04, .075); else S.size = R(.008, .017); at(p); vel(o.x + R(-.5, .5), o.y + R(-.6, .5), o.z + R(-.5, .5)); gold(R(.6, 1.1)); P.emit();
    },
  };
  return { kinds, setDensity(d) { D = d; }, burst(kind, pos, opts) { const f = kinds[kind]; if (f && pos) f(pos, opts); } };
}
