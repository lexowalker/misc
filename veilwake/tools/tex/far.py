#!/usr/bin/env python3
"""Textures of chapters two and three. python3 tools/tex/far.py [sea|pearl|glass ...]   (numpy, scipy, pillow)
sea.webp 512    R, G two light nets of real refracted light (photons through a wavy surface), stored as sqrt(value / 4).
<name>_nh.webp 1024   R, G normal xy, B height. All tile in both axes. Colours of these grounds are made in the shader (render/ground.js)."""
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.normpath(os.path.join(HERE, '../../game/assets/tex'))
G = lambda a, s: gaussian_filter(a, s, mode='wrap')
nrm = lambda a: (a - a.min()) / (np.ptp(a) + 1e-9)
def fbm(n, f0, octaves=5, gain=.55, seed=0, lac=2):
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp = 1; fx = np.fft.fftfreq(n) * n; fr = np.hypot(*np.meshgrid(fx, fx))
    for o in range(octaves):
        f = f0 * lac ** o; w = np.exp(-((fr - f) / (f * .45)) ** 2); a = np.fft.ifft2(np.fft.fft2(r.standard_normal((n, n))) * w).real; out += amp * a / a.std(); amp *= gain
    return out / out.std()
def waves(n, k0, k1, m, seed, p=1.2, aim=None):  # sum of sines with whole wave numbers, so it tiles
    r = np.random.default_rng(seed); y, x = np.mgrid[0:n, 0:n] / n * 2 * np.pi; h = np.zeros((n, n))
    for i in range(m):
        k = r.uniform(k0, k1); a = r.uniform(0, 6.283) if aim is None else r.normal(aim, .8); kx, ky = round(k * np.cos(a)), round(k * np.sin(a)); kk = np.hypot(kx, ky)
        if kk < 1: continue
        h += np.cos(kx * x + ky * y + r.uniform(0, 6.283)) / kk ** p
    return h / h.std()
def net(n, seed, k0, k1, f):
    M = n * 6; s = 1024; h = waves(s, k0, k1, 60, seed, 1.6); gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s / 2 / (2 * np.pi); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s / 2 / (2 * np.pi)
    g = np.hypot(gx, gy).std(); gx /= g; gy /= g; from scipy.ndimage import zoom
    acc = np.zeros((n, n)); r = np.random.default_rng(seed + 9)
    for q in range(14):  # photons start on a jittered lattice and land where the surface bends them
        u = (np.arange(s)[None] + r.random((s, s))) / s; v = (np.arange(s)[:, None] + r.random((s, s))) / s; X = ((u + gx * f) % 1 * n).astype(int) % n; Y = ((v + gy * f) % 1 * n).astype(int) % n; acc += np.bincount((Y * n + X).ravel(), minlength=n * n).reshape(n, n)
    acc /= acc.mean(); return G(acc, .8)
def put(ch, name, q): Image.fromarray((np.clip(np.stack(ch, 2), 0, 1) * 255 + .5).astype('uint8')).save(f'{OUT}/{name}.webp', quality=q, method=6); print(name, os.path.getsize(f'{OUT}/{name}.webp') // 1024, 'KB')
def sea():
    a, b = net(512, 3, 3, 9, .030), net(512, 8, 4, 13, .021)
    print('net max', a.max().round(1), np.percentile(a, 99).round(2)); put([np.sqrt(np.clip(a / 4, 0, 1)), np.sqrt(np.clip(b / 4, 0, 1)), np.full_like(a, .5)], 'sea', 90)
def nh(h, k, name, q=86):
    h = nrm(h); hx = np.roll(h, -1, 1) - np.roll(h, 1, 1); hy = np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.stack([-hx * k, hy * k, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True); put([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, h], name + '_nh', q)
def worley(n, m, seed, k=2, wob=0):
    r = np.random.default_rng(seed); p = r.uniform(0, n, (m, 2)); t = cKDTree(p, boxsize=n); yy, xx = np.mgrid[0:n, 0:n].astype(float)
    if wob: xx = xx + fbm(n, 5, 4, seed=seed + 1) * wob; yy = yy + fbm(n, 5, 4, seed=seed + 2) * wob
    d, i = t.query(np.stack([xx % n, yy % n], -1).reshape(-1, 2), k=k); u = np.sqrt(n * n / m); return d.reshape(n, n, k) / u, i.reshape(n, n, k)
def pearl():  # wind and tide ripples of fine sand, half buried pearls and shell flakes, crumbs
    N = 1024; y, x = np.mgrid[0:N, 0:N] / N * 2 * np.pi; w = fbm(N, 2, 3, .5, 41) * .55; ph = 13 * y + 3 * x + w * 2.2 + fbm(N, 7, 2, .5, 42) * .35; rip = (1 - np.abs(np.sin(ph / 1))) ** 1.4; rip = G(rip, 2)
    amp = np.clip(fbm(N, 2, 3, .5, 43) * .4 + .62, .1, 1); h = rip * amp * .55 + fbm(N, 3, 4, .5, 44) * .09
    h += fbm(N, 120, 2, .7, 45) * .010 + fbm(N, 50, 2, .6, 46) * .012
    r = np.random.default_rng(47)
    for i in range(420):  # pearls and round pebbles
        cx, cy = r.integers(0, N, 2); s = r.choice([3, 4.5, 7, 12], p=[.5, .3, .15, .05]) * r.uniform(.8, 1.3); k = int(s + 2); a = np.arange(-k, k + 1); d2 = (a[None] ** 2 + a[:, None] ** 2) / s ** 2; dome = np.sqrt(np.clip(1 - d2, 0, 1)) * s / 60; I = np.ix_((a + cy) % N, (a + cx) % N); base = h[cy, cx]; h[I] = np.where(d2 < 1, np.maximum(h[I], base - .02 + dome), h[I])
    for i in range(300):  # flakes: tilted little plates
        cx, cy = r.integers(0, N, 2); s = r.uniform(5, 16); k = int(s + 1); a = np.arange(-k, k + 1); X, Y = np.meshgrid(a, a); t = r.uniform(0, 6.28); e = r.uniform(.45, .9); u, v = X * np.cos(t) + Y * np.sin(t), (-X * np.sin(t) + Y * np.cos(t)) / e; in_ = u * u + v * v < s * s; I = np.ix_((a + cy) % N, (a + cx) % N); h[I] = np.where(in_, h[cy, cx] + .03 + u / s * r.uniform(.01, .05) + .008 * np.sin(np.hypot(u + s, v) * 1.3), h[I])
    nh(h, 13, 'pearl')
def glass():  # a cooled mirror: long curved cracks in plates, bubbles, ripples where it ran. B = nearness to a crack
    N = 1024; d, i = worley(N, 26, 61, 2, 42); e = d[..., 1] - d[..., 0]; d2, _ = worley(N, 120, 63, 2, 26); e2 = d2[..., 1] - d2[..., 0]; pick = fbm(N, 3, 2, .5, 64) > .55
    c = np.exp(-e * 60) + np.exp(-e2 * 70) * .45 * pick; glow = np.clip(np.exp(-e * 26) + np.exp(-e2 * 40) * .4 * pick, 0, 1); flow = fbm(N, 3, 3, .5, 65) * .10; h = flow - np.clip(c, 0, 1) * .5
    hx = np.roll(h, -1, 1) - np.roll(h, 1, 1); hy = np.roll(h, -1, 0) - np.roll(h, 1, 0); n = np.stack([-hx * 7, hy * 7, np.ones_like(h)], 2); n /= np.linalg.norm(n, axis=2, keepdims=True); put([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, glow], 'glass_nh', 88)
if __name__ == '__main__':
    for k in sys.argv[1:] or ['sea', 'pearl', 'glass']: globals()[k]()
