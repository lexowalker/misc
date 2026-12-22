#!/usr/bin/env python3
"""Ground texture builder. python3 tools/tex/make.py   (needs numpy, scipy, pillow)
src/<name>.jpg (flat-lit scan look) -> seamless 1024 tile -> game/assets/tex/<name>_{albedo,normal,orm}.webp
Also draws fx.webp: a 4x2 grey atlas of 1024 tiles used by terrain.js and water.js:
  0 mycelium veins | 1 spore dots | 2 distance along the vein (light travels on it) | 3 fbm
  4 ripple normal x | 5 ripple normal y | 6 caustics | 7 ridged foam noise
orm = occlusion, roughness, HEIGHT in blue (used for height blending; harmless as a metalness map because metalness is 0)."""
import os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.normpath(os.path.join(HERE, '../../game/assets/tex')); os.makedirs(OUT, exist_ok=True)
N = 1024; R = np.random.default_rng(7)
G = lambda a, s: gaussian_filter(a, (s, s) + (0,) * (a.ndim - 2), mode='wrap')
nrm = lambda a: (a - a.min()) / (np.ptp(a) + 1e-9)
def fbm(n, f0, octaves=5, gain=.55, seed=0):  # periodic noise by filtering in Fourier space
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp = 1
    fx = np.fft.fftfreq(n) * n; fr = np.hypot(*np.meshgrid(fx, fx))
    for o in range(octaves):
        f = f0 * 2 ** o; w = np.exp(-((fr - f) / (f * .45)) ** 2); a = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * w).real; out += amp * a / a.std(); amp *= gain
    return out / out.std()

def seamless(img, seed):
    """Lay 4 big patches on a torus, choose the cut where they already agree, blend in frequency bands."""
    H, W, _ = img.shape; P = min(H, 704); r = np.random.default_rng(seed); can = [], []
    yy, xx = np.mgrid[0:N, 0:N]; layers = []; cost = []
    spots = [(0, 0, 0), (W - P, 0, 0), (W // 2 - P // 2, 1, 1), (0, 1, 0)]
    wob = fbm(N, 5, 4, seed=seed) * 26
    for i, (sx, fl, fv) in enumerate(spots):
        cx, cy = (i % 2) * N // 2 + N // 4, (i // 2) * N // 2 + N // 4
        dx = (xx - cx + N // 2) % N - N // 2; dy = (yy - cy + N // 2) % N - N // 2
        u = np.clip(dx + P // 2, 0, P - 1); v = np.clip(dy + P // 2, 0, P - 1); p = img[0:P, sx:sx + P]
        if fl: p = p[:, ::-1]
        if fv and seed != 3: p = p[::-1]            # never turn the cliff upside down
        layers.append(p[v, u]); cost.append(np.maximum(abs(dx), abs(dy)) + (1e4 * (np.maximum(abs(dx), abs(dy)) > P // 2 - 3)))
    L = np.stack(layers); C = np.stack(cost) + 0.
    mean = L.mean(0); C = C + np.stack([G(abs(l - np.median(L, 0)).mean(2), 7) for l in layers]) * 140 + np.stack([np.roll(wob, i * 251, (0, 1)) for i in range(4)]) * (C < 5e3)
    idx = C.argmin(0); M = np.stack([(idx == i).astype(float) for i in range(4)])
    out = np.zeros((N, N, 3)); cur = L.copy(); mk = M.copy()
    for s in (1.2, 2.5, 5, 11, 24, None):            # multiband: fine detail switches sharply, tone blends widely
        lo = np.stack([G(l, s) for l in cur]) if s else np.zeros_like(cur)
        w = np.stack([G(m, (s or 40) * .9) for m in mk]); w /= w.sum(0); out += ((cur - lo) * w[..., None]).sum(0); cur = lo
    return out

def lin(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)
def save(a, name, q): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(f'{OUT}/{name}.webp', quality=q, method=6)

SETS = {  # tint, saturation, target mean luminance (linear), normal strength, band weights (sigma, w), roughness lo..hi, source seed
    'moss': dict(tint=(.80, 1.0, .86), sat=.95, lum=.052, ns=9, bands=((1.5, .5), (4, .8), (12, 1.3), (36, 1.6)), rough=(.72, .98), seed=1),
    'soil': dict(tint=(.98, .98, 1.02), sat=.85, lum=.055, ns=9, bands=((1.5, .7), (4, 1.), (10, 1.1), (28, 1.0)), rough=(.42, .92), seed=2),
    'rock': dict(tint=(.94, 1.0, 1.08), sat=.70, lum=.050, ns=11, bands=((1.5, .5), (4, .9), (12, 1.3), (32, 1.3)), rough=(.30, .78), seed=3),
    'sand': dict(tint=(.92, 1.0, 1.04), sat=.85, lum=.055, ns=7, bands=((1.5, .5), (4, .9), (12, 1.), (30, .8)), rough=(.30, .80), seed=4),
}
def build(name, c):
    im = np.asarray(Image.open(f'{HERE}/src/{name}.jpg').convert('RGB')) / 255.; a = lin(seamless(im, c['seed']).clip(0, 1))
    Y = a @ (.2126, .7152, .0722); flat = G(Y, 90); a = a * ((Y.mean() / flat) ** .8)[..., None]                      # flatten tone so tiling never shows as blotches
    Y = a @ (.2126, .7152, .0722); a = Y[..., None] + (a - Y[..., None]) * c['sat']; a = np.maximum(a * c['tint'], .0015); a *= c['lum'] / (a @ (.2126, .7152, .0722)).mean()
    g = np.sqrt(Y); h = np.zeros((N, N)); prev = g
    for s, w in c['bands']: b = G(g, s); d = prev - b; h += w * d / (d.std() + 1e-6) * s ** .75; prev = b                  # bright = near, per scale
    h = np.tanh(h / h.std() * .55); h = nrm(G(h, .7)); hx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)); hy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)); n = np.stack([-hx * c['ns'], hy * c['ns'], np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True)
    ao = np.clip(1 - 2.2 * np.maximum(0, G(h, 14) - h), .15, 1) * np.clip(1 - 2 * np.maximum(0, G(h, 4) - h), .3, 1)
    lo, hi = c['rough']; ro = lo + (hi - lo) * nrm(G(1 - h, 2) * .6 + .4 * nrm(G(abs(g - G(g, 2)), 5)))
    save(srgb(a), name + '_albedo', 86); save(n * .5 + .5, name + '_normal', 84)
    orm = Image.fromarray((np.clip(np.stack([ao, ro, h], 2), 0, 1) * 255).astype('uint8')).resize((512, 512), Image.LANCZOS); orm.save(f'{OUT}/{name}_orm.webp', quality=84, method=6)
    print(name, 'height', h.mean().round(2), 'ao', ao.mean().round(2), 'rough', ro.mean().round(2))

def veins():
    """Space colonisation on a torus: threads grow toward free ground, like real mycelium or a leaf. Width follows how much hangs on a thread."""
    r = np.random.default_rng(21); cl = fbm(256, 3, 3, seed=11); pts = r.uniform(0, N, (9000, 2)); keep = cl[(pts[:, 1] / N * 256).astype(int) % 256, (pts[:, 0] / N * 256).astype(int) % 256] > r.uniform(-2.2, 1.1, len(pts)); att = pts[keep]
    seeds = r.uniform(0, N, (11, 2)); P = [*seeds]; par = [-1] * len(seeds); dist = [0.] * len(seeds); step, kill, reach = 4., 9., 110.
    for it in range(900):
        if len(att) == 0: break
        t = cKDTree(np.array(P) % N, boxsize=N); d, k = t.query(att % N); alive = d > kill; att, d, k = att[alive], d[alive], k[alive]; ok = d < reach
        if not ok.any(): break
        A = np.array(P); v = (att[ok] - A[k[ok]] + N / 2) % N - N / 2; v /= np.linalg.norm(v, axis=1, keepdims=True) + 1e-9; S = np.zeros((len(P), 2)); np.add.at(S, k[ok], v); act = np.unique(k[ok]); new = 0
        for i in act:
            s = S[i]; l = np.hypot(*s)
            if l < .15: continue
            q = s / l + r.normal(0, .42, 2); q /= np.hypot(*q); p = A[i] + q * step
            P.append(p); par.append(i); dist.append(dist[i] + step); new += 1
        if not new: break
    n = len(P); w = np.zeros(n); kids = np.zeros(n)
    for i in range(n - 1, -1, -1):
        if kids[i] == 0: w[i] = 1.
        if par[i] >= 0: w[par[i]] += w[i]; kids[par[i]] += 1
    rad = 1.05 * w ** .30; S = 2; im = Image.new('L', (N * S, N * S)); ph = Image.new('F', (N, N)); D = ImageDraw.Draw(im); E = ImageDraw.Draw(ph)
    for i in np.argsort(rad):
        if par[i] < 0: continue
        a, b = P[i], P[par[i]]; o = np.floor(a / N) * N; a = a - o; b = b - o; val = int(np.clip(70 + 46 * np.log2(rad[i] + .6), 60, 255))
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                q = [(a[0] + ox) * S, (a[1] + oy) * S, (b[0] + ox) * S, (b[1] + oy) * S]
                if max(q[0], q[2]) < -20 or min(q[0], q[2]) > N * S + 20 or max(q[1], q[3]) < -20 or min(q[1], q[3]) > N * S + 20: continue
                D.line(q, fill=val, width=max(2, int(round(rad[i] * S)))); E.line([c / S for c in q], fill=float(dist[i] + 1), width=7)
    v = np.asarray(im.resize((N, N), Image.BOX)) / 255.; v = np.clip(G(v, .6) * 1.25, 0, 1); p = np.asarray(ph); m = (p > 0).astype(float); p2 = np.where(m > 0, p, G(p, 12) / (G(m, 12) + 1e-6)); p2 = abs((p2 / 260) % 2 - 1); print('veins', n, 'nodes, max radius', rad.max().round(1))
    return np.clip(v * .9 + G(v, 4) * .55 + G(v, 12) * .45, 0, 1), G(p2, 1)
def dots():
    im = np.zeros((N, N)); r = np.random.default_rng(5); cl = fbm(N, 4, 3, seed=31); n = 0
    while n < 1500:
        x, y = r.integers(0, N, 2)
        if cl[y, x] < r.uniform(-1.2, 1.6): continue
        s = r.choice([1.0, 1.5, 2.3], p=[.62, .3, .08]); k = 9; v = r.uniform(.45, 1); q = np.exp(-(np.arange(-k, k + 1)[None] ** 2 + np.arange(-k, k + 1)[:, None] ** 2) / (2 * s * s)); I = np.ix_((np.arange(-k, k + 1) + y) % N, (np.arange(-k, k + 1) + x) % N); im[I] = np.maximum(im[I], q * v); n += 1
    return np.clip(im + G(im, 5) * 1.2, 0, 1)
def ripples():
    r = np.random.default_rng(3); yy, xx = np.mgrid[0:N, 0:N] / N * 2 * np.pi; gx = np.zeros((N, N)); gy = gx.copy()
    for i in range(110):
        k = r.uniform(3, 46); a = r.normal(.5, 1.1); kx, ky = round(k * np.cos(a)), round(k * np.sin(a)); kk = np.hypot(kx, ky)
        if kk < 2: continue
        ph = kx * xx + ky * yy + r.uniform(0, 6.28); s = np.cos(ph + .35 * np.sin(ph)) / kk ** .35; gx += s * kx / kk; gy += s * ky / kk
    s = max(gx.std(), gy.std()) * 3.4; return gx / s * .5 + .5, gy / s * .5 + .5
def caustic():
    def cells(n, seed):
        p = np.random.default_rng(seed).uniform(0, N, (n, 2)); t = cKDTree(p, boxsize=N); wx, wy = fbm(N, 3, 2, seed=seed) * 14, fbm(N, 3, 2, seed=seed + 1) * 14; yy, xx = np.mgrid[0:N, 0:N]
        d, _ = t.query(np.stack([(xx + wx) % N, (yy + wy) % N], -1).reshape(-1, 2), k=2); return (d[:, 1] - d[:, 0]).reshape(N, N) / np.sqrt(N * N / n)
    a = np.exp(-cells(70, 1) * 9) + .55 * np.exp(-cells(190, 5) * 8); return np.clip(a / 1.35, 0, 1) ** 1.25
def fx():
    v, p = veins(); rx, ry = ripples(); f = np.clip(fbm(N, 3, 6, .62, seed=2) * .17 + .5, 0, 1); ridge = np.clip(1 - abs(fbm(N, 5, 5, .55, seed=8)) * .8, 0, 1)
    A = np.vstack([np.hstack([v, dots(), p, f]), np.hstack([rx, ry, caustic(), ridge])]); Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8'), 'L').save(f'{OUT}/fx.webp', quality=88, method=6)
if __name__ == '__main__':
    want = sys.argv[1:] or [*SETS, 'fx']
    for k in want: fx() if k == 'fx' else build(k, SETS[k])
    print('total', sum(os.path.getsize(f'{OUT}/{f}') for f in os.listdir(OUT) if f.endswith('.webp')) // 1024, 'KB')
