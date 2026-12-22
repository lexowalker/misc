// Deterministic value/gradient noise and rng. Same results everywhere.
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const P = new Uint8Array(512); { const r = rng(1337), a = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const GX = [1, -1, 1, -1, 1.414, -1.414, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1.414, -1.414];
export function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10), X = xi & 255, Y = yi & 255;
  const g = (h, a, b) => GX[h & 7] * a + GY[h & 7] * b, a = P[X] + Y, b = P[X + 1] + Y;
  const l = (p, q, t) => p + (q - p) * t;
  return l(l(g(P[a], xf, yf), g(P[b], xf - 1, yf), u), l(g(P[a + 1], xf, yf - 1), g(P[b + 1], xf - 1, yf - 1), u), v) * 0.7071;
}
export function fbm(x, y, o = 4, lac = 2.03, gain = 0.5) { let s = 0, a = 1, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; a *= gain; x = x * lac + 17.3; y = y * lac - 9.1; } return s / n; }
export const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
