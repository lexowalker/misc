// A bot that plays the game through the same inputs a thumb would use.
// Run from the project folder:  python3 -m http.server 8123 &  then  node test/play.js
const { chromium } = require('playwright');
const bot = () => {
  const B = window.BOT = { log: [] };
  B.sim = n => { for (let i = 0; i < n; i++) step(1 / 60); };
  B.skip = () => { let g = 0; while ((cine || P.lost) && g++ < 4000) step(1 / 60); };
  B.steer = (x, z, k = 1) => { const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz) || 1, s = Math.sin(cam.yaw), c = Math.cos(cam.yaw), m = Math.min(1, d * k); input.mx = (dx * c - dz * s) / d * m; input.my = (dx * s + dz * c) / d * m; return d; };
  B.stop = () => { input.mx = input.my = 0; input.jump = input.fire = false; };
  // walk a list of ground points
  B.walk = (pts, tol = 1.6) => { for (const [x, z] of pts) { let n = 0; while (Math.hypot(x - P.x, z - P.z) > tol) { B.steer(x, z); if (n % 40 === 39 && Math.hypot(P.vx, P.vz) < 1.5) { input.jump = input.jumpHit = true; } else if (n % 40 === 10) input.jump = false; step(1 / 60); if (++n > 2400) { B.stop(); return `stuck walking to ${x.toFixed()},${z.toFixed()} at ${P.x.toFixed(1)},${P.y.toFixed(1)},${P.z.toFixed(1)}`; } } } B.stop(); return ''; };
  // jump along a route of platforms with human-ish timing
  B.route = (list, flapsAllowed = 9) => {
    const falls = []; for (let i = 0; i < list.length; i++) {
      const s = list[i]; let n = 0, fl = 0, was = P.ground;
      for (;;) {
        if (cine) return falls; if (++n > 1500) return [...falls, `FAIL TIMEOUT at step ${i} pos ${P.x.toFixed(1)},${P.y.toFixed(1)},${P.z.toFixed(1)} target ${s.x.toFixed(1)},${(s.y1 ?? s.draft).toFixed(1)},${s.z.toFixed(1)}`];
        const d = B.steer(s.x, s.z, .5); input.jump = false; if (!s.draft && s.y1 > P.y + .2 && d < (s.r ?? 1.3) + 1.7 && !P.ground && P.y > (list[i - 1]?.y1 ?? -99)) { input.mx *= -1; input.my *= -1; }
        if (!s.draft && P.ground && i && P.on !== list[i - 1] && P.y < s.y1 - 4) { falls.push('retry ' + i); if (falls.length > 6) return falls; i = Math.max(-1, list[0].draft && i < 5 ? -1 : i - 2); while (i >= 0 && list[i].y1 > P.y + 3.3) i--; break; }
        if (s.draft) { if (P.y > s.draft) break; if (d > 3 && P.ground && n % 25 === 0) input.jumpHit = true; if (!P.ground && P.vy < 0 && P.flaps > 0 && n % 12 === 0 && P.y < s.draft - 3 && d > 2) input.jumpHit = true; input.jump = !P.ground; step(1 / 60); continue; }
        if (P.on === s || (P.ground && Math.abs(P.y - s.y1) < .3 && d < (s.r || 1.3))) break;
        if (s.bounce && P.vy > 9 && d < s.r + 1 && P.y - s.y1 < 1.5 && P.y > s.y1 - .1) break;
        const reach = (s.r ?? 1.3); if (P.ground && d < 13) { if (n > 6) { input.jump = input.jumpHit = true; fl = 0; } }
        else if (!P.ground) { input.jump = P.vy > 0 || (d > reach * .6); if (P.vy < 1 && P.y < s.y1 + .8 && P.flaps > 0 && fl < flapsAllowed) { input.jumpHit = input.jump = true; fl++; } }
        step(1 / 60);
        if (P.lost || P.y < s.y1 - 14) { falls.push(`fell at ${i}`); return falls; }
      }
    } B.stop(); return falls;
  };
  B.breathe = (x, z, frames = 30) => { P.yaw = Math.atan2(x - P.x, z - P.z); input.mx = input.my = 0; for (let i = 0; i < frames; i++) { input.fire = true; step(1 / 60); } input.fire = false; };
};
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await p.route(/fonts\.g/, r => r.abort()); await p.goto(process.env.URL || 'http://localhost:8123/'); await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 90000 }); await p.evaluate(bot);
  const out = await p.evaluate(() => {
    world.reach = world.crumbs.filter(c => c.y < .3).map(c => c.i);
    window.frame = () => {}; const B = BOT, L = [], say = (n, v) => L.push(`${v && v.length ? 'FAIL' : 'ok  '} ${n}${v && v.length ? ': ' + v : ''}`), Z = PLACE; govern = () => {}; const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
    begin(true); B.skip(); say('no crumb under the sea', world.reach.join()); say('no lantern under the sea', world.lanterns.filter(l => l.y < .5).map(l => l.name).join()); say('sixty crumbs', world.crumbs.length === 60 ? '' : String(world.crumbs.length)); say('intro ends', mode === 'play' ? '' : mode);
    say('walk to first lantern', B.walk([[0, 118], [3, 114.5]])); B.breathe(5, 113); say('lantern lights', world.lanterns[0].lit ? '' : 'unlit');
    say('walk nest to wood', B.walk([[0, 92], [-48, 60], [-84, 22], [-93, 17]])); say('climb wood', B.route(world.routes.wood).filter(x => !x.startsWith('retry'))); B.walk([[-105, 10]]); B.sim(5); say('scarf', state.keeps[0] ? '' : 'not taken'); B.skip();
    say('walk wood to stones', B.walk([[-103, -6], [-100, -20], [-96, -60], [-80, -82], [-72, -95]])); B.sim(260);
    for (const i of TUNE) { const s = world.singers[i], a = Math.atan2(s.x - Z.stones.x, s.z - Z.stones.z); say('to stone ' + i, B.walk([[Z.stones.x + Math.sin(a) * 7, Z.stones.z + Math.cos(a) * 7]])); B.sim(50); B.breathe(s.x, s.z, 80); B.sim(5); } say('tune solved', state.solved ? '' : 'no'); B.sim(300);
    say('climb stones', B.route(world.routes.stones)); B.sim(5); say('whistle', state.keeps[2] ? '' : 'not taken'); B.skip();
    goTo(world.lanterns[0]); return L;
  });
  await p.waitForTimeout(900);
  out.push(...await p.evaluate(() => { const B = BOT, L = [], Z = PLACE, say = (n, v) => L.push(`${v && v.length ? 'FAIL' : 'ok  '} ${n}${v && v.length ? ': ' + v : ''}`);
    B.sim(30); say('walk nest to lake', B.walk([[0, 92], [40, 92], [59, 89]])); say('climb bell tower', B.route(world.routes.lake)); B.walk([[90, 72]]); B.sim(5); say('boat', state.keeps[1] ? '' : 'not taken'); B.skip(); goTo(world.lanterns[0]); return L; }));
  await p.waitForTimeout(900);
  out.push(...await p.evaluate(() => { const B = BOT, L = [], Z = PLACE, say = (n, v) => L.push(`${v && v.length ? 'FAIL' : 'ok  '} ${n}${v && v.length ? ': ' + v : ''}`);
    B.sim(30); P.x = 108; P.z = 10; P.y = groundY(108, 10); say('walk to windstacks', B.walk([[108, -10], [80, -50], [74, -56]])); say('climb windstacks', B.route(world.routes.mesas)); B.walk([[97, -78]]); B.sim(5); say('kite', state.keeps[3] ? '' : 'not taken'); B.skip(); goTo(world.lanterns[0]); return L; }));
  await p.waitForTimeout(900);
  out.push(...await p.evaluate(() => { const B = BOT, L = [], Z = PLACE, say = (n, v) => L.push(`${v && v.length ? 'FAIL' : 'ok  '} ${n}${v && v.length ? ': ' + v : ''}`);
    B.sim(30); say('to the foot', B.walk([[0, 92], [0, 48]])); const pts = []; for (let t = .06; t < 3.2; t += .04) { const q = mountainPath(t); pts.push([q.x, q.z]); } pts.push([0, -8]); say('walk up the spiral', B.walk(pts)); B.sim(10); say('stairs open', state.stair ? '' : 'no, y=' + P.y.toFixed(1)); B.skip();
    say('climb the stairs', B.route(world.routes.peak)); B.sim(20); B.breathe(0, -8, 10); B.skip(); say('moon lit', state.done ? '' : 'no'); say('end card', mode === 'end' ? '' : mode); document.getElementById('stay').onclick(); B.sim(60);
    say('walk with Olo', Math.hypot(O.x - P.x, O.z - P.z) < 9 ? '' : 'far'); save(); say('save', loadSave().d ? '' : 'bad'); L.push('     game time ' + Math.round(state.secs) + ' s, crumbs ' + crumbCount() + ', flaps ' + maxFlaps()); return L; }));
  console.log(out.join('\n')); if (errs.length) console.log('PAGE ERRORS', errs); await b.close(); process.exit(errs.length || out.some(x => x.startsWith('FAIL')) ? 1 : 0);
})();
