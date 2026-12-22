// node tools/bloomcheck.mjs [--q=med]   Proves that bloom reaches the screen: the same frame is drawn with bloom at 0, 1 and 20 and the pixels are compared.
// It exists because a line comment once swallowed the bloom mix: everything still ran, nothing glowed, and no error was logged. Exit code 1 when bloom changes nothing.
import { open } from './lib.mjs';
const q = process.argv.find(s => s.startsWith('--q='))?.slice(4) || 'low', { p, logs, close } = await open({ query: `manual&dev&mute&q=${q}`, w: 422, h: 196 });
const r = await p.evaluate(() => {
  const v = window.__vw, G = v.G, out = {}; for (const [name, x, z] of [['gloam', 2, -74], ['fen', 0, -215], ['isles', -13, -411], ['sanctum', 0, -535]]) {
    G.player.teleport(x, name === 'isles' ? 23.1 : name === 'sanctum' ? 62.1 : undefined, z, Math.PI); v.step(1 / 30, 20); const gl = G.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
    const grab = b => { G.post.grade.bloom = b; v.render(); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const diff = (a, b) => { let m = 0, s = 0; for (let i = 0; i < a.length; i++) { const d = Math.abs(a[i] - b[i]); if (d > m) m = d; s += d; } return { max: m, mean: +(s / a.length * 4 / 3).toFixed(2) }; };
    const one = grab(1), again = grab(1), off = grab(0), big = grab(20); G.post.grade.bloom = 1; out[name] = { repeat: diff(one, again), off: diff(one, off), x20: diff(one, big) };
  } return out; });
const bad = Object.entries(r).filter(([, d]) => d.off.max < 12 || d.x20.mean < 4), sh = logs.filter(l => /Shader Error|THREE.WebGLProgram/.test(l));
console.log(JSON.stringify(r, null, 1)); console.log(bad.length ? 'FAIL bloom does not reach the screen in: ' + bad.map(b => b[0]) : 'OK bloom reaches the screen', sh.length ? `, ${sh.length} shader errors` : ''); await close(); process.exit(bad.length || sh.length ? 1 : 0);
