// Finds pow() of a negative number. GLSL leaves it undefined, and Metal's powr may answer with NaN, which paints things black on a phone and not here.
// node tools/powcheck.mjs [OUTDIR] [--only=ooma,sun] [--q=high]   Loads every view twice, the second time with a pow that gives NaN for a negative base. Both pictures must be the same.
// Exit code 0 only when no view differs in more than 0.4 % of its pixels (single sparks may move). Views: name, stage, js, camera, look. Add one for every new shader.
import { open } from './lib.mjs'; import fs from 'node:fs';
const o = {}, a = []; for (const s of process.argv.slice(2)) s.startsWith('--') ? (o[s.slice(2).split('=')[0]] = s.includes('=') ? s.slice(s.indexOf('=') + 1) : '1') : a.push(s);
const dir = a[0] || '/tmp/veilwake-pow'; fs.mkdirSync(dir, { recursive: true });
const VIEWS = [
  ['ooma', 'shore', 'G.fauna.ooma.wake({instant:true})', [0, 38, -2385], [0, 42, -2440]], ['rise', 'shore', 'G.fauna.ooma.setState("sleep");G.fauna.ooma.wake()', [0, 30, -2375], [0, 38, -2440]],
  ['statue', 'ash', 'G.fauna.statues.wake("s0",{instant:true})', [12.5, 3, -4450], [9, 2, -4455]], ['sun', 'ash', 'G.fauna.sun.setState("listening",{instant:true});G.fauna.sun.word(0)', [0, 6, -4742], [0, 15, -4770]],
].filter(v => !o.only || o.only.split(',').includes(v[0]));
const seed = '{ let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; }';
const nan = `{ const P = WebGL2RenderingContext.prototype, f = P.shaderSource, F = 'precision highp float; precision highp int; ' + ['float', 'vec2', 'vec3', 'vec4'].map(t => t === 'float' ? 'highp float vwPow(highp float x,highp float y){ return x<0.?uintBitsToFloat(0x7fc00000u):pow(x,y); }' : 'highp ' + t + ' vwPow(highp ' + t + ' x,highp ' + t + ' y){ ' + t + ' r; for(int i=0;i<' + t[3] + ';i++) r[i]=vwPow(x[i],y[i]); return r; }').join(' ') + '\\n#define pow vwPow\\n';
  P.shaderSource = function (h, t) { if (/^#version 300 es/.test(t)) { const L = t.split('\\n'); let i = 1; while (i < L.length && /^\\s*(#extension|precision|#define|$)/.test(L[i])) i++; L.splice(i, 0, F); t = L.join('\\n'); } return f.call(this, h, t); }; }`;
const shots = []; let bad = 0;
for (const k of [0, 1]) { const g = await open({ query: `manual&dev&mute&q=${o.q || 'high'}`, before: seed + (k ? nan : ''), timeout: 600000 });
  for (const [n, st, js, cam, look] of VIEWS) { await g.p.evaluate(async ([st, js, cam, look]) => { const v = window.__vw, G = window.G = v.G; await G.stages.go(st, { at: cam }); (0, eval)(js); G.player.hidden = true; v.step(1 / 30, 75); G.cam.shot({ path: [cam], look: [look], dur: 1e9, fov: 55 }); v.step(1 / 30, 9); v.render(); }, [st, js, cam, look]); const b = await g.p.screenshot({ path: `${dir}/${n}_${k ? 'rule' : 'plain'}.png`, timeout: 120000 }); (shots[k] ||= []).push(b.toString('base64')); }
  if (k) for (let i = 0; i < VIEWS.length; i++) { const d = await g.p.evaluate(async q => { const I = await Promise.all(q.map(s => new Promise(r => { const m = new Image(); m.onload = () => { const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; const x = c.getContext('2d'); x.drawImage(m, 0, 0); r(x.getImageData(0, 0, m.width, m.height).data); }; m.src = 'data:image/png;base64,' + s; }))); let n = 0; for (let j = 0; j < I[0].length; j += 4) if (Math.abs(I[0][j] - I[1][j]) + Math.abs(I[0][j + 1] - I[1][j + 1]) + Math.abs(I[0][j + 2] - I[1][j + 2]) > 60) n++; return n / (I[0].length / 4); }, [shots[0][i], shots[1][i]]); const no = d > 0.004; bad += no; console.log(VIEWS[i][0], no ? 'DIFFERS' : 'same', (d * 100).toFixed(2) + ' %'); }
  await g.close(); }
process.exit(bad ? 1 : 0);
