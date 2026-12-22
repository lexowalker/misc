// One array texture for everything grey and everything alive on this land, made from the tiles chapter one has already loaded plus a cracked pavement computed here.
// layers: 0 turf rgb (sRGB), height | 1 turf normal, sand normal | 2 rock grey, rock height, rock normal | 3 pavement: distance to the crack, plate id, normal | 4 veins, spores, distance along a vein, clouds | 5 ripple normal, caustics, web
import * as THREE from 'three';
import { pic } from '../../core/assets.js';
const N = 6;
export async function makeTextures(G, stage) {
  const T = G.quality.name === 'low' ? 512 : 1024, px = T * T * 4; let data = null, nacre = null;
  const tex = new THREE.DataArrayTexture(new Uint8Array(4 * N), 1, 1, N); tex.name = 'ash tiles'; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = true; tex.anisotropy = G.quality.name === 'low' ? 2 : 4;
  const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
  const get = n => pic(n + '.webp').p.catch(() => null), read = (im, sx = 0, sy = 0, sw = im.width, sh = im.height) => { cx.clearRect(0, 0, T, T); cx.drawImage(im, sx, sy, sw, sh, 0, 0, T, T); return cx.getImageData(0, 0, T, T).data; };
  async function pave() { // broken plates of mother-of-pearl: jittered cells, bevelled edges, every plate tilted a little
    if (nacre) return nacre; const C = 9, q = new Uint8Array(px), h = (i, j, k) => { const s = Math.sin(((i % C + C) % C) * 127.1 + ((j % C + C) % C) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
    const cell = []; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) cell.push([0.5 + (h(i, j, 1) - 0.5) * 0.86, 0.5 + (h(i, j, 2) - 0.5) * 0.86, h(i, j, 3), (h(i, j, 4) - 0.5) * 0.10, (h(i, j, 5) - 0.5) * 0.10]);
    for (let y = 0; y < T; y++) { for (let x = 0; x < T; x++) {
      const w = 0.09, a = x / T * Math.PI * 2, b = y / T * Math.PI * 2, u = x / T * C + w * Math.sin(b * 7 + 2 * Math.sin(a * 5)), v = y / T * C + w * Math.sin(a * 6 + 2 * Math.sin(b * 4)), iu = Math.floor(u), iv = Math.floor(v); let d1 = 9, d2 = 9, bx = 0, by = 0, cx2 = 0, cy2 = 0, best = null;
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = cell[((iv + j) % C + C) % C * C + ((iu + i) % C + C) % C], dx = i + c[0] - (u - iu), dy = j + c[1] - (v - iv), d = dx * dx + dy * dy; if (d < d1) { d2 = d1; cx2 = bx; cy2 = by; d1 = d; bx = dx; by = dy; best = c; } else if (d < d2) { d2 = d; cx2 = dx; cy2 = dy; } }
      const ex = cx2 - bx, ey = cy2 - by, l = Math.hypot(ex, ey) || 1, e = ((bx + cx2) * ex + (by + cy2) * ey) / 2 / l, k = Math.max(0, 1 - e / 0.075), o = (y * T + x) * 4; // e: distance to the nearest crack in cells
      q[o] = Math.min(255, e * 640); q[o + 1] = best[2] * 255; q[o + 2] = 127.5 + 127.5 * (ex / l * k * 0.7 + best[3]); q[o + 3] = 127.5 + 127.5 * (ey / l * k * 0.7 + best[4]);
    } if (!(y & 15)) await stage.slice(); } return nacre = q;
  }
  async function build() {
    const A = new Uint8Array(px * N), [mo, mn, mr, sn, ra, rn, rr, fx] = await Promise.all(['moss_albedo', 'moss_normal', 'moss_orm', 'sand_normal', 'rock_albedo', 'rock_normal', 'rock_orm', 'fx'].map(get)); let d; cv.width = cv.height = T;
    const put = (l, ch, im, from, fl, s) => { const o = l * px; if (im) { d = s ? read(im, ...s) : read(im); for (let i = 0; i < px; i += 4) for (let k = 0; k < ch.length; k++) A[o + i + ch[k]] = d[i + from[k]]; } else for (let i = 0; i < px; i += 4) for (let k = 0; k < ch.length; k++) A[o + i + ch[k]] = fl[k]; return stage.slice(); };
    await put(0, [0, 1, 2], mo, [0, 1, 2], [60, 84, 40]); await put(0, [3], mr, [2], [128]); await put(1, [0, 1], mn, [0, 1], [128, 128]); await put(1, [2, 3], sn, [0, 1], [128, 128]); await put(2, [0], ra, [1], [70]); await put(2, [1], rr, [2], [128]); await put(2, [2, 3], rn, [0, 1], [128, 128]); A.set(await pave(), 3 * px);
    if (fx) { const s = fx.width / 4, f = k => [(k & 3) * s, (k >> 2) * s, s, s]; for (let k = 0; k < 8; k++) await put(4 + (k >> 2), [k & 3], fx, [0], [0], f(k)); } else A.fill(0, 4 * px);
    cv.width = cv.height = 1; return A;
  }
  data = await build();
  return { tex, async wake() { const A = data || await build(); data = null; tex.image = { data: A, width: T, height: T, depth: N }; tex.needsUpdate = true; G.renderer.initTexture(tex); tex.image.data = null; tex.version0 = tex.version; }, sleep() { tex.dispose(); tex.image = { data: null, width: T, height: T, depth: N }; } };
}
