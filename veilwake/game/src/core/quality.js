// How much the device can carry. A quick timed GPU probe picks the starting tier while the page loads, real frame times take over from there.
import * as THREE from 'three';
export const TIERS = {
  low: { name: 'low', dpr: 1.0, shadow: 1024, msaa: 2, density: 0.5, bloom: 4, tex: 1024 },
  med: { name: 'med', dpr: 1.35, shadow: 1024, msaa: 4, density: 0.75, bloom: 5, tex: 1024 },
  high: { name: 'high', dpr: 1.7, shadow: 1536, msaa: 4, density: 1, bloom: 5, tex: 2048 },
};
// Rough shader speed in billions of operations a second. An iPhone 13 has about 1200 on paper and should land well above 220 here even with a sleepy clock.
export function probe(renderer) {
  const gl = renderer.getContext(), N = 256, L = 384, sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; let best = 0;
  try {
    const p = gl.createProgram(), vs = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }');
    const fs = sh(gl.FRAGMENT_SHADER, `#version 300 es\nprecision highp float; uniform vec4 k; out vec4 o; void main(){ vec4 a=gl_FragCoord*.001,b=a.yzwx; for(int i=0;i<${L};i++){ a=a*k+b; b=b*k.wzyx+a; } o=a+b; }`);
    gl.attachShader(p, vs); gl.attachShader(p, fs); gl.linkProgram(p); const t = gl.createTexture(), f = gl.createFramebuffer(), va = gl.createVertexArray(), px = new Uint8Array(4);
    gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, N, N); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.bindVertexArray(va); gl.useProgram(p); gl.uniform4f(gl.getUniformLocation(p, 'k'), .5, .4, .3, .2);
    const run = n => { const t0 = performance.now(); for (let i = 0; i < n; i++) gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return performance.now() - t0; }; // readPixels waits for the GPU
    gl.viewport(0, 0, N, N); run(1); let n = 2, spent = 0, ms = 0; while (spent < 90) { ms = run(n); spent += ms; if (ms >= 8) best = Math.max(best, n * N * N * L * 16 / ms / 1e6); if (ms < 14) n *= ms < 4 ? 4 : 2; } // timers can be 1 ms coarse, so aim for long runs; the clock speeds up as it goes
    gl.deleteProgram(p); gl.deleteShader(vs); gl.deleteShader(fs); gl.deleteTexture(t); gl.deleteFramebuffer(f); gl.deleteVertexArray(va);
  } catch { /* keep 0 */ }
  renderer.resetState(); return Math.round(best);
}
export function pickTier(renderer, params, lost) {
  if (TIERS[params.quality]) return { ...TIERS[params.quality], probe: 0 };
  const g = probe(renderer), mem = navigator.deviceMemory || 8, T = ['low', 'med', 'high']; let n = !g || g >= 220 ? 'high' : g >= 80 ? 'med' : 'low'; if (mem < 4 && n === 'high') n = 'med';
  if (lost) { const was = T.indexOf(lost.q), top = lost.n > 1 ? 0 : was < 0 ? 1 : Math.max(0, was - 1); n = T[Math.min(T.indexOf(n), top)]; } // the page ran out of memory before: one step lighter than it was then, never heavier than the probe says
  return { ...TIERS[n], probe: g };
}

// Runtime control. Steps down quickly when frames are late, comes back slowly, and gives up on a step that failed, so it can never swing back and forth.
// If even the lowest step brings no gain the limit is not the GPU load (iPhone low power mode locks pages to 30 fps): the best looking step wins then.
export function governor(G) {
  const STEPS = [[1, 1, 1], [0.88, 1, 1], [0.78, 1, 0.667], [0.7, 0.5, 0.667]]; // resolution, msaa, shadow map
  const S = { level: 0, ms: 16.7, hold: 3, log: [] }, mean = [], bad = [0, 0, 0, 0]; let base = null, name = '', sum = 0, n = 0, good = 0, wait = 75, ups = 0, awake = false;
  function set(l, why) {
    if (!base) return; S.level = l; const [k, m, s] = STEPS[l], q = G.quality; S.log.push([Math.round(G.time), l, Math.round(S.ms * 10) / 10, why]); if (S.log.length > 40) S.log.shift();
    const msaa = Math.max(2, Math.round(base.msaa * m)), sh = Math.round(base.shadow * s / 256) * 256; if (q.msaa !== msaa) G.post?.setQuality?.({ msaa }); if (G.post?.scaleRes) G.post.scaleRes(base.dpr * k / G.post.scale);
    const L = G.sky?.sun?.shadow; if (L && L.mapSize.x !== sh) { L.mapSize.set(sh, sh); L.map?.depthTexture?.dispose(); L.map?.dispose(); L.map = G.sky.moonMap?.(sh) || null; } S.hold = 1.5; sum = n = good = 0;
  }
  S.set = set; S.reset = () => { name = ''; };
  // Safari holds a page inside a frame at 30 fps until it is touched, so nothing measured before that says anything about the device. main.js calls wake() at the first touch
  S.wake = () => { if (awake) return; awake = true; mean.length = 0; bad.fill(0); wait = 75; ups = sum = n = good = 0; S.dir = 0; S.hold = Math.max(S.hold, 2); };
  S.frame = ms => { // called once per drawn frame with the real time since the last one
    if (G.quality.name !== name) { name = G.quality.name; const t = TIERS[name] || G.quality; base = { dpr: t.dpr, msaa: t.msaa, shadow: t.shadow }; mean.length = 0; bad.fill(0); ups = 0; S.level = 0; set(0, 'tier ' + name); }
    if (!awake || ms > 150) return; if (S.hold > 0) { S.hold -= ms / 1000; return; }
    sum += ms; if (++n < 45 || sum < 900) return; const m = S.ms = sum / n; sum = n = 0; const l = S.level; mean[l] = m;
    if (m > 18.6) { good = 0; if (S.was === l && S.dir > 0) { bad[l]++; S.dir = 0; }
      if (l < STEPS.length - 1) { S.dir = -1; set(Math.min(STEPS.length - 1, l + (m > 30 ? 2 : 1)), 'slow'); }
      else { let p = 0; while (p < l && !(mean[p] <= m * 1.1)) p++; if (p < l) { set(p, 'no gain below'); } S.hold = wait; wait = 900; mean.length = 0; } }
    else if (l && m < 17.6 && bad[l - 1] < 2 && ups < 6) { good += m / 1000 * 45; if (good > (bad[l - 1] ? 150 : 14)) { ups++; S.was = l - 1; S.dir = 1; set(l - 1, 'room'); } }
  };
  return S;
}
