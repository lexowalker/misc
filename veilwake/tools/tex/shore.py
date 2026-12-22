#!/usr/bin/env python3
"""Tiles of the far shore, drawn from nothing. python3 tools/tex/shore.py [outdir]   (numpy, scipy, pillow; owner: shoreworld)
shore_reef.webp   1024 R normal x, G normal y, B height: old coral stone, polyp cups, brain folds, pores
shore_fx.webp     512  R living veins, G polyp dots, B slow cloud noise"""
import os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.normpath(os.path.join(HERE, '../../game/assets/tex')); sys.argv = sys.argv[:1]
from make import fbm, veins
N = 1024; G = lambda a, s: gaussian_filter(a, s, mode='wrap'); yy, xx = np.mgrid[0:N, 0:N]; T = 2 * np.pi
nrm = lambda a: (a - a.min()) / (np.ptp(a) + 1e-9); sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def save(a, n, q=88): Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(f'{OUT}/{n}.webp', quality=q, method=6)
def normal(h, k): return np.stack([-(np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k], 2)
def packn(h, k): n = normal(h, k); l = np.sqrt(1 + (n ** 2).sum(2)); return np.stack([n[..., 0] / l * .5 + .5, n[..., 1] / l * .5 + .5, nrm(h)], 2)

def reef():
    r = np.random.default_rng(9)
    def cells(n, seed, warp):
        p = np.random.default_rng(seed).uniform(0, N, (n, 2)); t = cKDTree(p, boxsize=N); wx, wy = fbm(N, 4, 2, seed=seed) * warp, fbm(N, 4, 2, seed=seed + 1) * warp; d, i = t.query(np.stack([(xx + wx) % N, (yy + wy) % N], -1).reshape(-1, 2), k=2); s = np.sqrt(N * N / n); return d[:, 0].reshape(N, N) / s, (d[:, 1] - d[:, 0]).reshape(N, N) / s, i[:, 0].reshape(N, N)
    a, e, i = cells(420, 1, 8); rim = np.exp(-((e - .16) / .10) ** 2); cup = sm(.42, .10, a); an = r.uniform(0, T, 420)[i]; polyp = rim * .8 - cup * .75                     # cups with raised rims
    f = fbm(N, 13, 2, .45, 21); brain = np.cos(np.clip(f, -2.6, 2.6) * 3.2); brain = np.tanh(brain * 1.4)                                                                    # winding folds
    p2, e2, _ = cells(2600, 3, 3); pore = -sm(.36, .10, p2)                                                                                                             # pin pores
    q = fbm(N, 2, 3, .5, 30); q2 = fbm(N, 2, 3, .5, 31); wa = sm(.0, .7, q); wb = sm(-.1, .6, q2) * (1 - wa); h = polyp * wa * .5 + brain * wb * .42 + pore * (1 - wa - wb * .8) * .38 + fbm(N, 3, 5, .6, 32) * .30 + fbm(N, 90, 2, .7, 33) * .035
    save(packn(h, 5.0), 'shore_reef', 88); return h

def fx():
    v, _ = veins(); r = np.random.default_rng(5); d = np.zeros((N, N)); cl = fbm(N, 3, 6, .6, seed=2)
    for _ in range(2600):
        x, y = r.integers(0, N, 2)
        if cl[y, x] < r.uniform(-1.6, 1.4): continue
        s = r.choice([2.0, 3.0, 4.6], p=[.6, .3, .1]); k = int(s * 4); q = np.exp(-(np.arange(-k, k + 1)[None] ** 2 + np.arange(-k, k + 1)[:, None] ** 2) / (2 * s * s)); I = np.ix_((np.arange(-k, k + 1) + y) % N, (np.arange(-k, k + 1) + x) % N); d[I] = np.maximum(d[I], q * r.uniform(.4, 1))
    a = np.clip(np.stack([np.clip(v * 1.15, 0, 1), d, np.clip(cl * .19 + .5, 0, 1)], 2), 0, 1); Image.fromarray((a * 255 + .5).astype('uint8')).resize((512, 512), Image.LANCZOS).save(f'{OUT}/shore_fx.webp', quality=88, method=6)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); reef(); fx(); print({f: os.path.getsize(f'{OUT}/{f}.webp') // 1024 for f in ('shore_reef', 'shore_fx')})
