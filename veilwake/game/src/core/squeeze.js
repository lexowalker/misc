// Worker: picture bytes in, GPU compressed blocks with all mips out. A 2048 texture drops from 21 MB to 5 MB of GPU memory and samples faster.
// kind 'rgb' -> ASTC 4x4 (one line through colour space per block, 8 steps along it), averaged in linear light when srgb is set.
// kind 'xy'  -> EAC RG11 (x and y of a normal map, each with its own 8 steps; the shader rebuilds z).
// Runs as a classic worker without imports, so it can also start from a blob when the frame has no origin of its own.
const LIN = new Float32Array(256), ENC = new Uint8Array(4097); for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; } for (let i = 0; i <= 4096; i++) { const c = i / 4096; ENC[i] = Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)); }
function half(s, w, h, srgb) { // box filter to the next mip
  const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8ClampedArray(W * H * 4), dx = w > 1 ? 4 : 0, dy = h > 1 ? w * 4 : 0;
  for (let y = 0, q = 0; y < H; y++) { let p = y * 2 * w * 4 * (h > 1 ? 1 : 0); for (let x = 0; x < W; x++, p += 8, q += 4) for (let c = 0; c < 3; c++) { const a = s[p + c], b = s[p + dx + c], d = s[p + dy + c], e = s[p + dx + dy + c]; o[q + c] = srgb ? (Math.abs(a - b) + Math.abs(a - d) + Math.abs(a - e) < 6 ? (a + b + d + e + 2) >> 2 : ENC[(LIN[a] + LIN[b] + LIN[d] + LIN[e]) * 1024 + 0.5 | 0]) : (a + b + d + e + 2) >> 2; } }
  return [o, W, H];
}
const R = new Float32Array(16), Gr = new Float32Array(16), Bl = new Float32Array(16), Wt = new Uint8Array(16);
function astc(s, w, h, out, o0) {
  let o = o0; const bw = (w + 3) >> 2, bh = (h + 3) >> 2, cl = v => v < 0 ? 0 : v > 255 ? 255 : v + 0.5 | 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 16) {
    let mr = 0, mg = 0, mb = 0; for (let y = 0, k = 0; y < 4; y++) { const yy = by * 4 + y, y0 = (yy < h ? yy : h - 1) * w + bx * 4; for (let x = 0; x < 4; x++, k++) { const p = (y0 + (x < w ? x : w - 1)) * 4; mr += R[k] = s[p]; mg += Gr[k] = s[p + 1]; mb += Bl[k] = s[p + 2]; } } mr /= 16; mg /= 16; mb /= 16;
    let rr = 0, gg = 0, bb = 0, rg = 0, rb = 0, gb = 0; for (let k = 0; k < 16; k++) { const a = R[k] - mr, b = Gr[k] - mg, c = Bl[k] - mb; rr += a * a; gg += b * b; bb += c * c; rg += a * b; rb += a * c; gb += b * c; }
    let ax, ay, az; if (rr >= gg && rr >= bb) { ax = rr; ay = rg; az = rb; } else if (gg >= bb) { ax = rg; ay = gg; az = gb; } else { ax = rb; ay = gb; az = bb; } // main direction by power iteration
    for (let i = 0; i < 4; i++) { const x = rr * ax + rg * ay + rb * az, y = rg * ax + gg * ay + gb * az, z = rb * ax + gb * ay + bb * az, l = 1 / (Math.abs(x) + Math.abs(y) + Math.abs(z) + 1e-9); ax = x * l; ay = y * l; az = z * l; }
    let l2 = ax * ax + ay * ay + az * az, r0, g0, b0, r1, g1, b1; if (l2 < 1e-12) { r0 = r1 = cl(mr); g0 = g1 = cl(mg); b0 = b1 = cl(mb); Wt.fill(0); }
    else {
      let lo = 1e9, hi = -1e9; l2 = 1 / l2; for (let k = 0; k < 16; k++) { const t = ((R[k] - mr) * ax + (Gr[k] - mg) * ay + (Bl[k] - mb) * az) * l2; if (t < lo) lo = t; if (t > hi) hi = t; }
      let pr = mr + ax * lo, pg = mg + ay * lo, pb = mb + az * lo, qr = mr + ax * hi, qg = mg + ay * hi, qb = mb + az * hi;
      for (let pass = 0; ; pass++) {
        r0 = cl(pr); g0 = cl(pg); b0 = cl(pb); r1 = cl(qr); g1 = cl(qg); b1 = cl(qb); if (r1 + g1 + b1 < r0 + g0 + b0) { let t = r0; r0 = r1; r1 = t; t = g0; g0 = g1; g1 = t; t = b0; b0 = b1; b1 = t; } // the format wants the brighter end second
        const dr = r1 - r0, dg = g1 - g0, db = b1 - b0, d2 = dr * dr + dg * dg + db * db, id = d2 ? 7 / d2 : 0; let saa = 0, sab = 0, sbb = 0, ar = 0, ag = 0, ab = 0, br = 0, bg = 0, bb2 = 0;
        for (let k = 0; k < 16; k++) { let t = ((R[k] - r0) * dr + (Gr[k] - g0) * dg + (Bl[k] - b0) * db) * id + 0.5 | 0; if (t < 0) t = 0; else if (t > 7) t = 7; Wt[k] = t; if (!pass) { const f = t / 7, e = 1 - f; saa += e * e; sab += e * f; sbb += f * f; ar += e * R[k]; ag += e * Gr[k]; ab += e * Bl[k]; br += f * R[k]; bg += f * Gr[k]; bb2 += f * Bl[k]; } }
        if (pass) break; const det = saa * sbb - sab * sab; if (det < 1e-3) break; const q = 1 / det; pr = (ar * sbb - br * sab) * q; pg = (ag * sbb - bg * sab) * q; pb = (ab * sbb - bb2 * sab) * q; qr = (br * saa - ar * sab) * q; qg = (bg * saa - ag * sab) * q; qb = (bb2 * saa - ab * sab) * q; // least squares ends, once
      }
    }
    // bits: mode 0x53 (4x4 grid, 3 bit weights), one partition, endpoint mode 8 (RGB direct), six bytes of ends from bit 17, weights from the top down
    const lo32 = (0x53 | 8 << 13 | r0 << 17 | (r1 & 127) << 25) >>> 0; out[o] = lo32; out[o + 1] = lo32 >>> 8; out[o + 2] = lo32 >>> 16; out[o + 3] = lo32 >>> 24;
    const m = r1 >> 7 | g0 << 1 | g1 << 9 | b0 << 17 | (b1 & 127) << 25; out[o + 4] = m; out[o + 5] = m >>> 8; out[o + 6] = m >>> 16; out[o + 7] = m >>> 24; out[o + 8] = b1 >> 7; out[o + 9] = 0;
    for (let q = 0; q < 2; q++) { let v = 0; for (let k = 0; k < 8; k++) { const t = Wt[q * 8 + k]; v = v << 3 | (t & 1) << 2 | t & 2 | t >> 2; } out[o + 15 - q * 3] = v >> 16; out[o + 14 - q * 3] = v >> 8; out[o + 13 - q * 3] = v; } // each weight bit reversed, first texel at the very top
  }
  return o;
}
const I = new Int32Array(16);
function eac(s, w, h, c, bx, by, out, o) { // one channel of one 4x4 block
  let lo = 255, hi = 0; for (let x = 0, k = 0; x < 4; x++) { let p = (by * 4 * w + bx * 4 + (x < w ? x : w - 1)) * 4 + c; for (let y = 0; y < 4; y++, k++) { const v = s[p]; I[k] = v; if (v < lo) lo = v; if (v > hi) hi = v; if (y + 1 < h) p += w * 4; } }
  const r = hi - lo; let base, mul, tab, a = 0, b = 0;
  if (r <= 5) { mul = 1; tab = 13; base = lo + 3; if (base > 255) base = 255; for (let k = 0; k < 16; k++) { const d = I[k] - base, i = d < 0 ? -d - 1 : d + 4; if (k < 8) a = a << 3 | i; else b = b << 3 | i; } } // table 13: -1 -2 -3 -10 0 1 2 9, steps of one
  else { mul = (r + 16) / 17 | 0; tab = 15; base = (lo + hi + mul + 1) >> 1; if (base > 255) base = 255; const q = 0.5 / mul; for (let k = 0; k < 16; k++) { const d = (I[k] - base) * q; let i; if (d < -0.25) { i = d + 5 | 0; i = i > 3 ? 0 : d < -5 ? 3 : 3 - i; } else { i = d + 3.5 | 0; if (i < 4) i = 4; else if (i > 7) i = 7; } if (k < 8) a = a << 3 | i; else b = b << 3 | i; } } // table 15: -3 -5 -7 -9 2 4 6 8
  out[o] = base; out[o + 1] = mul << 4 | tab; out[o + 2] = a >> 16; out[o + 3] = a >> 8; out[o + 4] = a; out[o + 5] = b >> 16; out[o + 6] = b >> 8; out[o + 7] = b;
}
function encode(s, w, h, kind, srgb) {
  let tot = 0; const lv = []; for (let a = w, b = h; ; a >>= 1, b >>= 1) { a = Math.max(1, a); b = Math.max(1, b); const z = ((a + 3) >> 2) * ((b + 3) >> 2) * 16; lv.push([a, b, tot, z]); tot += z; if (a === 1 && b === 1) break; }
  const out = new Uint8Array(tot); for (const [a, b, at] of lv) { if (a !== w || b !== h) { [s, w, h] = half(s, w, h, srgb); } if (kind === 'rgb') astc(s, a, b, out, at); else { let o = at; const bw = (a + 3) >> 2, bh = (b + 3) >> 2; for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++, o += 16) { eac(s, a, b, 0, x, y, out, o); eac(s, a, b, 1, x, y, out, o + 8); } } }
  return [out, lv];
}
let cv = null, cx = null;
self.onmessage = async e => { const { id, bytes, type, kind, srgb, cap, pixels } = e.data; try {
  let s, w, h; if (pixels) { s = pixels.data; w = pixels.w; h = pixels.h; } else {
    const b = await createImageBitmap(new Blob([bytes], { type }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), k = Math.min(1, cap / Math.max(b.width, b.height)); w = Math.round(b.width * k); h = Math.round(b.height * k); if (!cv) { cv = new OffscreenCanvas(w, h); cx = cv.getContext('2d', { willReadFrequently: true }); } if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    cx.globalCompositeOperation = 'copy'; cx.drawImage(b, 0, 0, w, h); b.close(); s = cx.getImageData(0, 0, w, h).data; }
  const [out, lv] = encode(s, w, h, kind, srgb); self.postMessage({ id, out, lv }, [out.buffer]);
} catch (x) { self.postMessage({ id, error: String(x) }); } };
