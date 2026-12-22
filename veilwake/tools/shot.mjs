// node tools/shot.mjs OUTDIR "name|x,z[,y]|yaw|pitch[|js to run first][|settle steps]" ...   options: --q=high --w=844 --h=390 --dsf=1 --query=extra --hash=far-shore --verbose
// Chapters two and three: --query=start=shore (any beat of layout2.BEATS2) opens with that stage awake. In the js part: await G.stages.go('ash', {at: 'hearts'})
// Teleports the player, settles the sim, renders one frame per shot. Free camera: name|cam:x,y,z|look:x,y,z[|js][|steps]
import { open } from './lib.mjs'; import fs from 'node:fs';
const o = {}, a = []; for (const s of process.argv.slice(2)) s.startsWith('--') ? (o[s.slice(2).split('=')[0]] = s.includes('=') ? s.slice(s.indexOf('=') + 1) : '1') : a.push(s);
const dir = a.shift(); fs.mkdirSync(dir, { recursive: true });
const { p, close } = await open({ query: `manual&dev&mute&q=${o.q || 'med'}${o.query ? '&' + o.query : ''}`, w: +(o.w || 844), h: +(o.h || 390), dsf: +(o.dsf || 1), hash: o.hash || '', verbose: !!o.verbose });
for (const s of a) {
  const [name, A, B, C, D, E] = s.split('|'); const t = Date.now();
  const st = await p.evaluate(async ({ A, B, C, D, E }) => { const v = window.__vw, G = v.G; let js, n;
    if (A.startsWith('cam:')) { js = C; n = +(D || 6); const cp = A.slice(4).split(',').map(Number), lk = B.slice(5).split(',').map(Number); G.player?.teleport(cp[0], undefined, cp[2]); if (js) await (0, eval)(`(async()=>{${js}})()`); v.step(1 / 30, n); G.cam.shot({ path: [cp], look: [lk], dur: 1e9, fov: G.cam.fov }); v.step(1 / 30, 12); v.render(); const r = v.stats(); G.cam.shotState = null; return r; }
    const [x, z, y] = A.split(',').map(Number); js = D; n = +(E || 40); G.player.teleport(x, isNaN(y) ? undefined : y, z, +B * Math.PI / 180); G.cam.pitch = +(C || 9) * Math.PI / 180; if (js) await (0, eval)(`(async()=>{${js}})()`); v.step(1 / 30, n); v.render(); return v.stats(); }, { A, B, C, D, E });
  await p.screenshot({ path: `${dir}/${name}.png` }); console.log(name, JSON.stringify(st), Date.now() - t + 'ms');
}
console.log('errors', JSON.stringify(await p.evaluate(() => window.__vw.errors)).slice(0, 3000)); await close();
