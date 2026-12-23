// Asset loading. Every lookup is safe: a missing file resolves to null and is logged once.
// Fast path: pack/geo.glb holds the geometry of every model plus small preview textures (tools/pack.py), so the world can be built after one 2.5 MB download.
// The full size textures stream in behind the loading screen and the title, one model at a time, and replace the previews in place.
// Slow path: a model whose pack is missing or older than the file is loaded from models/<name>.glb.
// Models of chapters two and three (listed in tools/pack.py) have a geometry pack per family, pack/far_<family>.glb, fetched when somebody asks for the model.
// Stages (core/stages.js) come and go: need(names) says whose full textures belong on the GPU now, chill(textures) takes textures off it, warmth(textures) puts them back.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const url = p => './assets/' + p, ORDER = 'mushroom mushroom_l gate tree tree_l manta strider bulbs hero lantern arch boulder fan nim bouncer songstone isle sage_whirl sage_stand colossus'.split(' '); // order of appearance, the title looks over the fen
const TILES = ['moss', 'soil', 'rock', 'sand'].flatMap(n => ['albedo', 'normal', 'orm'].map(k => `${n}_${k}.webp`)).concat('fx.webp');
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

// ---------- downloads that start before anything else runs ----------
// One watchdog for all of them. A phone that changes from wifi to cellular leaves connections that never answer and never fail, so when nothing at all
// has arrived for 12 s every open request is dead: it is cut and asked again. Counted in ticks, so a sleeping page or a busy main thread cannot trip it.
export const net = { got: 0, want: 7.2e6, quiet: 0, patience: 12, lost: null, code: null }; // set by main.js. lost(name): called when a file could not be had. code: resolves when every source file is in, the big textures wait for it
const waiting = new Set(); let dog = 0, seen = 0;
function guard(cut) {
  waiting.add(cut); if (!dog) { net.quiet = 0; dog = setInterval(() => { const n = performance.getEntriesByType('resource').length; if (n !== seen || document.hidden) { seen = n; net.quiet = 0; } else if (++net.quiet >= net.patience) { net.quiet = 0; for (const c of [...waiting]) c(); } }, 1000); }
  return () => { waiting.delete(cut); if (!waiting.size) { clearInterval(dog); dog = 0; } };
}
// open: the title has been reached, so nothing can be cured by loading the page again. From then on a request is repeated until it is answered.
// pause(ms): sleep between two tries, ends early on nudge(). nudge(): the phone is back on line, or the player touched: every sleeper tries now, whatever has been silent for 3 s is cut
// sick(): 'I am in trouble', returns the function that takes it back. ill: somebody is in trouble, or a request has been silent for 8 s. loading: something is under way
const sleepers = new Set(), troubled = new Set(); net.open = false; performance.setResourceTimingBufferSize?.(3000); // the watchdog counts entries
net.pause = ms => new Promise(r => { const end = () => { clearTimeout(t); sleepers.delete(end); r(); }, t = setTimeout(end, ms); sleepers.add(end); });
net.nudge = () => { for (const f of [...sleepers]) f(); if (net.quiet >= 3) { net.quiet = 0; for (const c of [...waiting]) c(); } };
net.sick = () => { const k = {}; troubled.add(k); return () => troubled.delete(k); };
Object.defineProperties(net, { ill: { get: () => troubled.size > 0 || waiting.size > 0 && net.quiet >= 8 }, loading: { get: () => waiting.size > 0 } });
addEventListener('online', () => setTimeout(net.nudge, 250));
export const patient = p => new Promise((r, j) => { const off = guard(() => { off(); j(new Error('stalled')); }); p.then(v => { off(); r(v); }, e => { off(); j(e); }); }); // for requests that cannot be cut, like imports
async function bytes(p, prio) { // three tries before the title, afterwards as many as it takes. The second has another address, so that neither a hung preload nor a bad cache entry can answer it
  let well = null; try { for (let k = 0; ; k++) {
    const c = new AbortController(), off = guard(() => c.abort()); let n = 0, gone = false;
    try {
      const r = await fetch(url(p) + (k & 1 ? '?r=' + k : ''), { signal: c.signal, ...(prio && { priority: prio }), ...(k > 1 && { cache: 'reload' }) }); if (!r.ok) { gone = !(k & 1) && r.status < 500 && r.status !== 408 && r.status !== 429; throw new Error(p + ' http ' + r.status); } if (!r.body?.getReader) return await r.arrayBuffer();
      const parts = [], rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; net.got += value.length; net.quiet = 0; } well?.(); const o = new Uint8Array(n); let at = 0; for (const q of parts) { o.set(q, at); at += q.length; } return o.buffer;
    } catch (e) { net.got -= n; if (gone || k > 1 && !net.open) { e.gone = gone; throw e; } console.warn('[assets] asking again for', p, String(e)); } finally { off(); }
    if (k) well ||= net.sick(); await net.pause(k < 2 ? 400 + 800 * k : Math.min(8000, 1000 * 2 ** (k - 1)));
  } } finally { well?.(); }
}
let first = null; const pics = new Map();
const still = async b => { try { return await createImageBitmap(b); } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i; } };
export const pic = n => { let e = pics.get(n); if (!e) { const b = bytes('tex/' + n).then(ab => new Blob([ab], { type: 'image/webp' })); pics.set(n, e = { b, p: b.then(still) }); e.p.catch(() => {}); } return e; }; // b: the file, p: the decoded picture
export function prefetch() { // called by main.js as early as possible
  if (first) return first; TILES.forEach(pic);
  const man = bytes('manifest.json').then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => null); man.then(m => { if (m?.pack?.geo) net.want = m.pack.geo + TILES.reduce((s, n) => s + (m.tex?.[n]?.bytes || 0), 0); });
  return first = { man, geo: typeof DecompressionStream === 'undefined' ? Promise.resolve(null) : bytes('pack/geo.glb').then(unzip).catch(e => { console.warn('[assets] no geometry pack', e); return null; }) };
}
const chunks = ab => { const v = new DataView(ab), n = v.getUint32(12, true); return [JSON.parse(new TextDecoder().decode(new Uint8Array(ab, 20, n))), 28 + n]; };
async function unzip(ab) {
  const [j, at] = chunks(ab), raw = await new Response(new Blob([new Uint8Array(ab, at, j.extras.z)]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const n = new DataView(raw).getUint32(0, true); return { head: JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n))), d: new Uint8Array(raw, 4 + n) };
}

// ---------- texture compression on the device (core/squeeze.js), used only after a round trip through this very GPU gave the right colours back ----------
let proven = -1; // the largest error of that round trip. The same GPU need not be asked twice
async function makeSqueezer(R) {
  const gl = R.getContext(); if (!R.extensions.has('WEBGL_compressed_texture_astc') || !R.extensions.has('WEBGL_compressed_texture_etc') || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;
  const src = new URL('./squeeze.js', import.meta.url), jobs = new Map(), W = []; let id = 0, turn = 0; const start = async u => { const w = new Worker(u); w.onmessage = e => { const j = jobs.get(e.data.id); jobs.delete(e.data.id); if (e.data.error) j?.[1](new Error(e.data.error)); else j?.[0](e.data); }; w.onerror = e => { e.preventDefault?.(); for (const [k, j] of jobs) if (j[2] === w) { jobs.delete(k); j[1](new Error('worker')); } }; return w; };
  const ask = m => new Promise((r, j) => { const w = W[turn++ % W.length], k = id++; jobs.set(k, [r, j, w]); w.postMessage({ ...m, id: k }); }), late = (p, ms) => Promise.race([p, new Promise((r, j) => setTimeout(j, ms, new Error('timeout')))]);
  const px = new Uint8Array(256); for (let i = 0; i < 64; i++) { const v = i >> 4 & 1 ? 40 : 200, h = i & 4 ? 30 : 0; px[i * 4] = v; px[i * 4 + 1] = 90 + h; px[i * 4 + 2] = 255 - v; px[i * 4 + 3] = 255; } const test = kind => late(ask({ pixels: { data: px, w: 8, h: 8 }, kind }), 9000);
  let a; try { W.push(await start(src)); a = await test('rgb'); } catch { W.length = 0; const b = URL.createObjectURL(new Blob([await (await fetch(src)).text()], { type: 'text/javascript' })); W.push(await start(b)); a = await test('rgb'); W.blob = b; } // a sandboxed frame may refuse the file but take a blob
  const xy = await test('xy'), check = () => { const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(p, x); return x; }, p = gl.createProgram(), v = sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }'), f = sh(gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float; uniform sampler2D t; out vec4 o; void main(){ o=texelFetch(t,ivec2(gl_FragCoord.xy),0); }');
  gl.linkProgram(p); const va = gl.createVertexArray(), fb = gl.createFramebuffer(), tx = [0, 1, 2].map(() => gl.createTexture()), got = new Uint8Array(256); let bad = 0; gl.bindVertexArray(va); gl.useProgram(p); gl.activeTexture(gl.TEXTURE0); while (gl.getError()) { /* clear */ }
  gl.bindTexture(gl.TEXTURE_2D, tx[2]); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 8, 8); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx[2], 0); gl.viewport(0, 0, 8, 8); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.colorMask(true, true, true, true);
  for (const [i, [d, fmt, n]] of [[a, 0x93B0, 3], [xy, 0x9272, 2]].entries()) { const [w, h, o, z] = d.lv[0]; gl.bindTexture(gl.TEXTURE_2D, tx[i]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.compressedTexImage2D(gl.TEXTURE_2D, 0, fmt, w, h, 0, d.out.subarray(o, o + z)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, got); for (let k = 0; k < 64; k++) for (let c = 0; c < n; c++) bad = Math.max(bad, Math.abs(got[k * 4 + c] - px[k * 4 + c])); }
  if (gl.getError()) bad = 999; for (const t of tx) gl.deleteTexture(t); gl.deleteFramebuffer(fb); gl.deleteVertexArray(va); gl.deleteProgram(p); gl.deleteShader(v); gl.deleteShader(f); R.resetState(); return bad; }, bad = proven = proven < 0 ? check() : proven; if (bad > 24) { W.forEach(w => w.terminate()); console.warn('[assets] compressed textures refused, error', bad); return null; }
  W.push(await start(W.blob || src)); const go = e => ask({ bytes: e.u, type: e.type, kind: e.kind, srgb: e.srgb, cap: e.cap }); go.error = bad; go.stop = () => W.forEach(w => w.terminate()); return go;
}

// ---------- geometry decoder, the mirror image of tools/pack.py ----------
function indices(r, d, out) {
  const nt = r.n / 3, V = r.v, pr = new Int32Array(V * 3), ef = new Int32Array(48), vf = new Int32Array(16); let e0 = 0, v0 = 0, next = 0, a = 0, b = 0, c = 0, ri = 0; const R = r.o + nt, nr = r.nr; // ef, vf: ring buffers, newest first
  const ref = () => { const q = R + ri++; return d[q] | d[q + nr] << 8 | d[q + nr * 2] << 16; }, seen = v => { v0 = (v0 + 15) & 15; vf[v0] = v; }, edge = (x, y, z) => { e0 = (e0 + 15) & 15; const o = e0 * 3; ef[o] = x; ef[o + 1] = y; ef[o + 2] = z; };
  for (let t = 0, o = 0; t < nt; t++) { const k = d[r.o + t], e = k >> 4, l = k & 15;
    if (e < 15) { const q = ((e0 + e) & 15) * 3; a = ef[q]; b = ef[q + 1]; const z = ef[q + 2]; if (!l) { c = next++; pr[c * 3] = a; pr[c * 3 + 1] = b; pr[c * 3 + 2] = z; seen(c); } else if (l < 15) c = vf[(v0 + l - 1) & 15]; else { c = next - 1 - ref(); seen(c); } edge(c, b, a); edge(a, c, b); }
    else { const f = [0, 0, 0]; for (let i = 0; i < 3; i++) { const x = ref(); if (x) { f[i] = next - x; seen(f[i]); } else { f[i] = next++; pr[f[i] * 3] = -1; seen(f[i]); } } [a, b, c] = f; edge(b, a, c); edge(c, b, a); edge(a, c, b); }
    out[o++] = a; out[o++] = b; out[o++] = c; }
  return pr;
}
function column(r, d, C, pr, avg, put) { // C interleaved 16 bit columns: low bytes then high bytes, zigzag residuals
  const n = r.n, tot = n * C, q = new Int32Array(n); for (let c = 0; c < C; c++) { let lo = r.o + c * n, hi = lo + tot; for (let i = 0; i < n; i++) { const z = d[lo++] | d[hi++] << 8; let g = i ? q[i - 1] : 0; if (pr) { const k = i * 3; if (pr[k] >= 0) g = avg ? (q[pr[k]] + q[pr[k + 1]]) >> 1 : q[pr[k]] + q[pr[k + 1]] - q[pr[k + 2]]; } q[i] = g + ((z >> 1) ^ -(z & 1)) & 65535; } put(c, q); }
}
function unpack(m, d) { // one packed model -> a normal GLB in memory, so GLTFLoader does the rest
  const views = [], accs = [], parts = []; let at = 0; const add = u8 => { const o = at; parts.push([o, u8]); at += u8.byteLength + 3 & ~3; views.push({ buffer: 0, byteOffset: o, byteLength: u8.byteLength }); return views.length - 1; }, pre = new Map();
  m.acc.forEach((r, i) => { if (r.k === 'i') { const o = r.c === 5125 ? new Uint32Array(r.n) : new Uint16Array(r.n); pre.set(i, [indices(r, d, o), o]); } });
  m.acc.forEach((r, i) => { const C = NC[r.t], n = r.n; let o; const pr = pre.get(r.ix)?.[0];
    if (r.k === 'i') o = pre.get(i)[1];
    else if (r.k === 'q') { o = new Float32Array(n * C); column(r, d, C, pr, false, (c, q) => { const lo = r.lo[c], s = r.s[c]; for (let i = 0, p = c; i < n; i++, p += C) o[p] = lo + q[i] * s; }); }
    else if (r.k === 'o') { o = new Float32Array(n * 3); column(r, d, 2, pr, true, (c, q) => { for (let i = 0, p = c; i < n; i++, p += 3) o[p] = q[i] / 511.5 - 1; }); for (let p = 0; p < o.length; p += 3) { let x = o[p], y = o[p + 1]; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (x < 0 ? -1 : 1); y = (1 - Math.abs(t)) * (y < 0 ? -1 : 1); } const l = 1 / Math.hypot(x, y, z); o[p] = x * l; o[p + 1] = y * l; o[p + 2] = z * l; } }
    else if (r.k === 's') { o = new Uint16Array(n * C); column(r, d, C, pr, false, (c, q) => { for (let i = 0, p = c; i < n; i++, p += C) o[p] = q[i]; }); }
    else if (r.k === 'b') { o = new Uint8Array(n * C); for (let c = 0; c < C; c++) for (let i = 0, p = c, s = r.o + c * n; i < n; i++, p += C) { const k = i * 3; o[p] = d[s++] + (pr[k] >= 0 ? o[pr[k] * C + c] : i ? o[p - C] : 0); } }
    else o = d.slice(r.o, r.o + r.z);
    accs.push({ bufferView: add(new Uint8Array(o.buffer, o.byteOffset, o.byteLength)), componentType: r.c, count: n, type: r.t, min: r.min, max: r.max, normalized: r.normalized }); });
  const j = { ...m.json, accessors: accs }; if (m.img.length) j.images = m.img.map((e, i) => ({ ...j.images[i], mimeType: e.m, bufferView: add(d.subarray(e.o, e.o + e.z)), extras: e.full === undefined ? undefined : { full: e.full } }));
  j.bufferViews = views; j.buffers = [{ byteLength: at }]; let t = new TextEncoder().encode(JSON.stringify(j)); const jl = t.length + 3 & ~3, out = new Uint8Array(28 + jl + at), v = new DataView(out.buffer); out.fill(32, 20 + t.length, 20 + jl); out.set(t, 20);
  v.setUint32(0, 0x46546C67, true); v.setUint32(4, 2, true); v.setUint32(8, out.length, true); v.setUint32(12, jl, true); v.setUint32(16, 0x4E4F534A, true); v.setUint32(20 + jl, at, true); v.setUint32(24 + jl, 0x004E4942, true); for (const [o, u] of parts) out.set(u, 28 + jl + o); return out.buffer;
}

export async function init(G) {
  const cache = new Map(), f0 = prefetch(), gl = new GLTFLoader(), live = new Map(), raw = [], ready = []; let streaming = null, left = 0, busy = 0, booted = false, squeezer = null;
  const once = (k, f) => { if (!cache.has(k)) cache.set(k, f().catch(e => { console.warn('[assets] missing', k, e || ''); if (e && !e.gone && k[0] === 'm') net.lost?.(k); return null; })); return cache.get(k); };
  const phone = matchMedia('(pointer:coarse)').matches, cap = () => squeezer || !phone ? G.quality.tex || 2048 : 1024, man = () => f0.man;
  // straight from bytes to an ImageBitmap: decoded off the main thread, no blob: fetch that a strict CSP would refuse
  const OPT = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  async function bitmap(src, w = 0) { // w: width when known, so an oversized picture is never held at full size
    let b; try { b = await createImageBitmap(src, w > cap() ? { ...OPT, resizeWidth: cap(), resizeQuality: 'high' } : OPT); } catch { b = await createImageBitmap(src); } if (b.width <= cap()) return b;
    try { const c = await createImageBitmap(b, { resizeWidth: cap(), resizeQuality: 'high' }); b.close(); return c; } catch { return b; } }
  async function picture(u8, type, w) { const b = new Blob([u8], { type }); try { return await bitmap(b, w); } catch { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); return i; } }
  const origin = new WeakMap(), flying = [], own = (q, list) => { list.push(q); q.clone = function () { return own(THREE.Texture.prototype.clone.call(this), list); }; return q; }; // own: remember every clone, they all have to see the full picture later. origin: see chill()
  gl.register(parser => {
    parser.loadImageSource = i => { const c = parser.sourceCache; if (c[i]) return c[i].then(t => t.clone()); return c[i] = (async () => {
      const s = parser.json.images[i], b = await parser.getDependency('bufferView', s.bufferView), t = new THREE.Texture(await picture(b, s.mimeType)), n = parser.options.path; t.needsUpdate = true; t.userData.mimeType = s.mimeType; const all = []; origin.set(t.source, { all, again: () => picture(b, s.mimeType), n: s.extras?.full === undefined ? undefined : n, k: s.extras?.full, name: s.name });
      if (/_nrm$/.test(s.name)) t.format = THREE.RGFormat; // three rebuilds z in the shader: half the memory, and the same shader for the compressed version
      own(t, all); if (s.extras?.full !== undefined) { if (!live.has(n)) live.set(n, []); live.get(n)[s.extras.full] = all; } return t; })(); };
    return { name: 'VEIL_images' }; });
  // workers for texture compression live while there is work, and are asked again for the next stage. The test of the GPU runs each time, it takes a few ms
  let pressing = null, idle = 0, starting = false; const press = () => { if (G.params.manual && !G.params.squeeze) return Promise.resolve(); idle = 0; if (!pressing) starting = true; return pressing ||= makeSqueezer(G.renderer).catch(e => { console.warn('[assets] no texture compression', e); return null; }).then(q => { squeezer = q; starting = false; A.stats.squeeze = q ? q.error : null; if (!q) return; const end = setInterval(() => { if (busy || raw.length && !need || left) { idle = 0; return; } if (++idle < 5) return; clearInterval(end); squeezer = null; pressing = null; q.stop(); }, 1000); }); };
  const parse = (ab, name) => new Promise((r, j) => gl.parse(ab, name, r, j));
  const packed = async (kind, n) => { const [g, m] = await Promise.all([geoOf(kind, n), man()]), e = g?.head[kind][n], b = m?.[kind === 'anim' ? 'anim' : 'models']?.[n]?.bytes; return e && (!b || b === e.src) ? [e, g.d] : null; };
  async function load(kind, n) { const p = await packed(kind, n); if (p) return parse(unpack(p[0], p[1]), n); const m = await man(); if (m?.[kind] && !m[kind][n]) throw 0; return parse(await bytes(`${kind}/${n}.glb`), n); }

  // ---------- full size textures ----------
  // compressed files wait in raw, at most six decoded pictures wait in ready: sixty at once would be 300 MB
  async function stream(n) { for (const e of await files(n)) if (!full.has(n + '#' + e.k)) { full.set(n + '#' + e.k, 1); raw.push({ ...e }); } decode(); }
  async function decode() { if (starting) return; let i = 0; while (i < raw.length && ready.length + busy < 6) { const e = raw[i]; if (!wants(e.n) && !(squeezer && ahead?.has(e.n))) { i++; continue; } raw.splice(i, 1); if (booted && !live.has(e.n)) { full.delete(e.n + '#' + e.k); continue; } busy++; flying.push(e); (squeezer ? squeezer((e.cap = G.quality.tex || 2048, e)).catch(() => picture(e.u, e.type, e.w)) : picture(e.u, e.type, e.w)).then(b => { e.b = b; e.u = null; if (wants(e.n)) ready.push(e); else park(e); }, x => { A.stats.failed.push(e.n); console.warn('[assets] keeps its preview', e.n, x); }).finally(() => { busy--; flying.splice(flying.indexOf(e), 1); decode(); }); } }
  function apply(e) {
    const list = live.get(e.n)[e.k], src = list?.[0]?.source, c = e.b.lv; if (!src) return; for (const t of list) t.dispose(); src.data = c ? { width: c[0][0], height: c[0][1], retired: true } : e.b; src.needsUpdate = true;
    for (const t of list) { if (c) { t.isCompressedTexture = true; t.generateMipmaps = false; t.format = e.kind === 'xy' ? THREE.RG11_EAC_Format : THREE.RGBA_ASTC_4x4_Format; t.mipmaps = c.map(([w, h, o, z]) => ({ width: w, height: h, data: e.b.out.subarray(o, o + z) })); } t.needsUpdate = true; G.renderer.initTexture(t); if (c) t.mipmaps = []; }
    for (const t of list) cold.delete(t); full.set(e.n + '#' + e.k, 2); retire(list[0]); e.b = null; A.stats.swapped++; }
  // the pixels live on the GPU now: free the decoded copy (4 MB for each 1024 texture), leave the size behind for anyone who asks
  function retire(t) { const b = t.source.data; if (typeof ImageBitmap === 'undefined' || !(b instanceof ImageBitmap) || !b.width) return; const p = G.renderer.properties.get(t); if (!p.__webglTexture || p.__version !== t.version) return; t.source.data = { width: b.width, height: b.height, retired: true }; b.close(); }
  // ---------- far families ----------
  const FAM = n => n.replace(/_(l|s|lods?)$/, ''), far = new Map();
  async function geoOf(kind, n) { const g = await f0.geo; if (!g || kind !== 'models' || g.head.models[n]) return g; const f = FAM(n), m = await man(); if (!m?.pack?.far?.[f]) return g; let p = far.get(f); if (!p) far.set(f, p = bytes(`pack/far_${f}.glb`).then(unzip).catch(e => { console.warn('[assets] no pack', f, e); far.delete(f); return null; })); return (await p) || g; }
  // ---------- textures on and off the GPU ----------
  // origin: how to paint a texture again once its pixels were given away. Filled where pictures are made, read by warmth()
  let need = null, ahead = null, track = null; // need: names whose full textures may be uploaded, null = everybody. ahead: names that may be unpacked in advance and wait in parked
  const vault = new Map(), parked = [], cold = new Set(), wants = n => !need || need.has(n);
  // the full textures of one model as compressed files. Kept (about 9 MB for all of chapter one), so that coming home needs no network
  function files(n) { let p = vault.get(n); if (!p) vault.set(n, p = (async () => { const e = await packed('models', n); if (!e?.[0].tex) return []; const ab = await bytes(`pack/${n}.glb`, booted ? undefined : 'low'), [j, at] = chunks(ab), m = e[0]; return m.img.flatMap((q, i) => { if (q.full === undefined) return []; const [o, z, type] = j.extras.img[q.full], nm = m.json.images[i].name; return [{ n, k: q.full, kind: /_nrm$/.test(nm) ? 'xy' : 'rgb', srgb: /_(base|emi)$/.test(nm), u: new Uint8Array(ab.slice(at + o, at + o + z)), type, w: q.w }]; }); })().catch(e => { vault.delete(n); throw e; })); return p; }
  function chill(list) { // GPU memory back, now. The textures must not be drawn again before warmth()
    const done = new Set(); for (const t of list) { if (!origin.has(t.source)) { t.dispose(); continue; } const s = t.source; for (const q of new Set([t, ...origin.get(s).all])) { if (done.has(q)) continue; done.add(q); q.dispose(); cold.add(q); if (origin.get(s).k !== undefined) full.delete(origin.get(s).n + '#' + origin.get(s).k); if (q.isCompressedTexture) { q.isCompressedTexture = false; q.mipmaps = []; q.generateMipmaps = true; q.format = /_nrm$/.test(origin.get(s).name || '') ? THREE.RGFormat : THREE.RGBAFormat; } } s.data = null; }
    for (let i = ready.length; i--;) if (!wants(ready[i].n)) park(ready.splice(i, 1)[0]); }
  function park(e) { if (ahead?.has(e.n) && e.b?.lv) parked.push(e); else { e.b?.close?.(); full.delete(e.n + '#' + e.k); } } // only compressed ones are small enough to wait
  const full = new Map(); // 'name' + image number -> 1 under way or waiting, 2 on the GPU
  async function order(names) { await Promise.all([...names].map(async n => { try { for (const e of await files(n)) if (!full.has(e.n + '#' + e.k)) { full.set(e.n + '#' + e.k, 1); raw.push({ ...e }); } } catch (x) { A.stats.failed.push(n); console.warn('[assets] keeps its preview', n, x); } })); decode(); }
  const A = G.assets = {
    /** names (Set) whose full textures belong on the GPU from now on, null = all. The others keep their previews */
    async need(names) { need = names; for (let i = parked.length; i--;) if (wants(parked[i].n)) ready.push(parked.splice(i, 1)[0]); await press(); decode(); },
    /** download, and where the GPU takes compressed textures unpack too, the full textures of a stage that is about to be entered */
    async ahead(names) { ahead = new Set(names); await press(); await order(names); }, // resolves when the files are here
    /** a picture made elsewhere that chill() may take off the GPU: again() resolves to its pixels */
    paintable(t, again) { origin.set(t.source, { all: [t], again }); return t; },
    chill, order, fetch: names => Promise.all([...names].map(n => files(n).catch(() => null))), // compressed files into memory, nothing more
    textures: n => (live.get(n) || []).flat(), // every texture with a full version that belongs to a model
    get names() { return [...live.keys()]; },
    /** paint chilled textures again: first the small previews (await this), then order() brings the full ones */
    async warmth(list) { const src = new Map(), names = new Set(); for (const t of list) if (cold.has(t) && !src.has(t.source)) { const o = origin.get(t.source); src.set(t.source, [...new Set([t, ...o.all])]); if (o.k !== undefined) names.add(o.n); }
      await Promise.all([...src].map(async ([s, ts]) => { try { const b = await origin.get(s).again(); if (s.data) return; s.data = b; for (const t of ts) { t.needsUpdate = true; cold.delete(t); } } catch (e) { console.warn('[assets] lost a picture', e); s.data = new ImageData(new Uint8ClampedArray([128, 128, 128, 255]), 1, 1); for (const t of ts) { t.needsUpdate = true; cold.delete(t); } } }));
      return [...names]; },
    /** resolves when nothing is under way any more for these names, or after ms */
    async settle(names, ms = 6000) { const end = performance.now() + ms, busyOn = e => names.has(e.n); while (performance.now() < end) { A.pump(3); if (!raw.some(busyOn) && !ready.some(busyOn) && !flying.some(busyOn)) return true; await new Promise(r => setTimeout(r, 4)); } return false; },
    /** while set, collects the names of all models asked for */
    get track() { return track; }, set track(s) { track = s; },
    manifest: man, stats: { swapped: 0, failed: [] },
    model: n => { track?.add(n); return once('m:' + n, () => load('models', n)); },   // gltf {scene, animations} or null
    anim: n => once('a:' + n, () => load('anim', n)),
    tex: (n, { srgb = false, repeat = true, aniso = 4, flipY = false } = {}) => once('t:' + n, async () => { const f = await pic(n).b; let b, own = false; try { b = await createImageBitmap(f, { ...OPT, imageOrientation: flipY ? 'flipY' : 'none' }); if (b.width > cap()) b = await createImageBitmap(b, { resizeWidth: cap(), resizeQuality: 'high' }); } catch { b = await still(f); own = true; } const t = new THREE.Texture(b); t.name = n; t.flipY = own && flipY; if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.needsUpdate = true; const all = []; own(t, all); origin.set(t.source, { all, again: () => createImageBitmap(f, { ...OPT, imageOrientation: flipY && !own ? 'flipY' : 'none' }) }); return t; }),
    // the second wave starts by itself once the first is in. Three files at a time, order of appearance. all() resolves when every file has arrived
    all() { return streaming ||= (async () => { const g = await f0.geo; await Promise.allSettled([net.code, ...[...pics.values()].map(e => e.p)]); const q = []; for (const n of new Set([...(G.params.open === 'offer' || G.params.start === 'offer' ? ['gate', 'isle', 'colossus', 'sage_stand', 'hero', 'nim'] : []), ...ORDER, ...Object.keys(g?.head.models || {})])) if (g?.head.models[n]?.tex && await packed('models', n)) q.push(n); left = q.length; A.stats.total = q.length; await press();
      const work = async () => { while (q.length) { const n = q.shift(); for (let k = 0; k < 2; k++) try { await stream(n); break; } catch (e) { if (k) { A.stats.failed.push(n); console.warn('[assets] keeps its preview', n, e); } else await new Promise(r => setTimeout(r, 800 * (k + 1))); } left--; } }; await Promise.all([work(), work(), work()]); })(); },
    pump(n = 1) { // puts waiting pictures on the GPU, called by the main loop. Pictures of a model nobody has asked for yet stay in the queue
      for (let i = 0; i < ready.length && n > 0;) { const e = ready[i]; if (!live.has(e.n) && !booted) { i++; continue; } ready.splice(i, 1); if (!wants(e.n)) park(e); else if (live.has(e.n)) { apply(e); n--; } else { e.b.close?.(); full.delete(e.n + '#' + e.k); } } if (raw.length) decode(); return A.pending; },
    get pending() { let r = 0; for (const e of raw) if (wants(e.n)) r++; return ready.length + r + busy + (need ? 0 : left); }, booted() { booted = true; for (const e of pics.values()) e.p.then(b => b.close?.(), () => {}); pics.clear(); }, retire,
    /** the tiles that are only ever read into an array texture (terrain.js, far/ash/tex.js): their decoded pictures, 54 MB, go as soon as that is done */
    tilesRead() { for (const n of TILES) { const e = pics.get(n); if (e) { pics.delete(n); e.p.then(b => b.close?.(), () => {}); } } },
  };
  if (!G.params.far) A.all(); else { need = new Set(['hero', 'nim']); press().then(() => order(need)); } return {}; // opened at a far shore: the wood and the fen keep their previews until he comes home
}
