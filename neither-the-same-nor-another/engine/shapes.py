"""Point-cloud shapes. Everything in the film is drawn from points, so a shape
here is just an (N,3) array of positions sampled once (seeded) and then moved
around by a scene. Units are metres-ish; +y is up, +z faces the viewer."""
import math
import os
import numpy as np


# --------------------------------------------------------------------------
# curves
# --------------------------------------------------------------------------
def polyline(pts, n, rng, tube=0.0, closed=False):
    """n points spread evenly (by arc length, jittered) along a polyline.
    tube: gaussian thickness around the line."""
    pts = np.asarray(pts, dtype=np.float64)
    if closed:
        pts = np.vstack([pts, pts[:1]])
    seg = np.diff(pts, axis=0)
    L = np.linalg.norm(seg, axis=1)
    cum = np.concatenate([[0], np.cumsum(L)])
    total = cum[-1]
    s = (np.arange(n) + rng.random(n)) / n * total
    i = np.clip(np.searchsorted(cum, s, side='right') - 1, 0, len(L) - 1)
    f = (s - cum[i]) / np.maximum(L[i], 1e-12)
    P = pts[i] + seg[i] * f[:, None]
    if tube > 0:
        P = P + rng.standard_normal((n, 3)) * tube
    return P


def line(a, b, n, rng, tube=0.0):
    return polyline([a, b], n, rng, tube)


def bezier(p0, p1, p2, p3, m=48):
    t = np.linspace(0, 1, m)[:, None]
    p0, p1, p2, p3 = [np.asarray(p, dtype=np.float64) for p in (p0, p1, p2, p3)]
    return ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + (t ** 3) * p3


def circle(center, radius, n, rng, axis='z', tube=0.0, a0=0.0, a1=2 * math.pi):
    """Circle (or arc a0..a1) in the plane perpendicular to `axis`."""
    ang = a0 + (np.arange(n) + rng.random(n)) / n * (a1 - a0)
    c, s = np.cos(ang) * radius, np.sin(ang) * radius
    z = np.zeros(n)
    if axis == 'z':
        P = np.stack([c, s, z], 1)
    elif axis == 'y':
        P = np.stack([c, z, s], 1)
    else:
        P = np.stack([z, c, s], 1)
    P = P + np.asarray(center, dtype=np.float64)
    if tube > 0:
        P = P + rng.standard_normal((n, 3)) * tube
    return P


def sphere_shell(center, radius, n, rng, thick=0.0):
    v = rng.standard_normal((n, 3))
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    r = radius + (rng.standard_normal(n) * thick if thick > 0 else 0.0)
    return np.asarray(center, dtype=np.float64) + v * np.reshape(r, (-1, 1))


def ball(center, radius, n, rng):
    v = rng.standard_normal((n, 3))
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    return np.asarray(center, dtype=np.float64) + v * (radius * rng.random(n) ** (1 / 3))[:, None]


def disk(center, radius, n, rng, axis='y'):
    r = radius * np.sqrt(rng.random(n))
    a = rng.random(n) * 2 * math.pi
    c, s, z = r * np.cos(a), r * np.sin(a), np.zeros(n)
    P = np.stack([c, z, s], 1) if axis == 'y' else np.stack([c, s, z], 1)
    return P + np.asarray(center, dtype=np.float64)


# --------------------------------------------------------------------------
# signed distance fields (for the body)
# --------------------------------------------------------------------------
def sd_capsule(P, a, b, r):
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    pa = P - a
    ba = b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0.0, 1.0)
    return np.linalg.norm(pa - h[:, None] * ba, axis=1) - r


def sd_capsule2(P, a, b, ra, rb):
    """Capsule whose radius tapers from ra at a to rb at b."""
    a = np.asarray(a, dtype=np.float64)
    b = np.asarray(b, dtype=np.float64)
    pa = P - a
    ba = b - a
    h = np.clip((pa @ ba) / (ba @ ba), 0.0, 1.0)
    return np.linalg.norm(pa - h[:, None] * ba, axis=1) - (ra + (rb - ra) * h)


def sd_ellipsoid(P, c, r):
    q = (P - np.asarray(c, dtype=np.float64)) / np.asarray(r, dtype=np.float64)
    k0 = np.linalg.norm(q, axis=1)
    k1 = np.linalg.norm(q / np.asarray(r, dtype=np.float64), axis=1)
    return k0 * (k0 - 1.0) / np.maximum(k1, 1e-9)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b + (a - b) * h - k * h * (1.0 - h)


def sample_sdf(sdf, lo, hi, n, rng, shell_frac=0.6, shell=0.012, batch=400000):
    """Sample n points inside sdf < 0. A fraction sits in a thin shell just under
    the surface so that silhouettes and limbs read clearly as light."""
    lo = np.asarray(lo, dtype=np.float64)
    hi = np.asarray(hi, dtype=np.float64)
    n_shell = int(n * shell_frac)
    n_in = n - n_shell
    got_s, got_i = [], []
    cs = ci = 0
    for _ in range(200):
        P = lo + rng.random((batch, 3)) * (hi - lo)
        d = sdf(P)
        if cs < n_shell:
            m = (d < 0) & (d > -shell)
            got_s.append(P[m])
            cs += int(m.sum())
        if ci < n_in:
            m = d < -shell * 0.5
            got_i.append(P[m])
            ci += int(m.sum())
        if cs >= n_shell and ci >= n_in:
            break
    S = np.vstack(got_s)[:n_shell] if n_shell else np.zeros((0, 3))
    I = np.vstack(got_i)[:n_in] if n_in else np.zeros((0, 3))
    P = np.vstack([S, I])
    rng.shuffle(P, axis=0)
    return P


# --------------------------------------------------------------------------
# the seated figure
# --------------------------------------------------------------------------
def figure_sdf(P):
    """A person sitting cross-legged, hands resting on the knees. Ground at
    y = 0, crown of the head near y = 1.09. Facing +z."""
    d = sd_ellipsoid(P, (0, 0.17, 0.0), (0.215, 0.16, 0.175))            # pelvis
    d = smin(d, sd_ellipsoid(P, (0, 0.45, -0.015), (0.17, 0.27, 0.12)), 0.06)     # belly
    d = smin(d, sd_ellipsoid(P, (0, 0.645, -0.01), (0.2, 0.15, 0.12)), 0.05)      # chest
    d = smin(d, sd_capsule(P, (-0.2, 0.74, -0.015), (0.2, 0.74, -0.015), 0.06), 0.04)   # shoulders
    for sx in (-1.0, 1.0):                                                  # trapezius
        d = smin(d, sd_capsule2(P, (sx * 0.03, 0.835, -0.02), (sx * 0.19, 0.755, -0.02), 0.05, 0.045), 0.04)
    d = smin(d, sd_capsule2(P, (0, 0.78, -0.012), (0, 0.885, 0.004), 0.058, 0.05), 0.03)  # neck
    # head: cranium, jaw, a hint of nose and brow so that it reads in profile
    hy = 0.985
    hd = sd_ellipsoid(P, (0, hy, 0.01), (0.097, 0.118, 0.11))
    hd = smin(hd, sd_ellipsoid(P, (0, hy - 0.062, 0.042), (0.072, 0.075, 0.076)), 0.03)   # jaw
    hd = smin(hd, sd_ellipsoid(P, (0, hy - 0.02, 0.118), (0.016, 0.03, 0.022)), 0.018)    # nose
    hd = smin(hd, sd_ellipsoid(P, (0, hy + 0.02, 0.098), (0.06, 0.016, 0.02)), 0.02)      # brow
    d = smin(d, hd, 0.02)
    for sx in (-1.0, 1.0):
        sh = (sx * 0.235, 0.725, -0.015)
        el = (sx * 0.325, 0.46, 0.02)
        ha = (sx * 0.405, 0.225, 0.25)
        d = smin(d, sd_capsule2(P, sh, el, 0.056, 0.046), 0.035)        # upper arm
        d = smin(d, sd_capsule2(P, el, ha, 0.045, 0.036), 0.03)         # forearm
        d = smin(d, sd_ellipsoid(P, (sx * 0.415, 0.2, 0.285), (0.05, 0.03, 0.055)), 0.02)  # hand on knee
        hip = (sx * 0.12, 0.14, 0.06)
        kn = (sx * 0.43, 0.1, 0.30)
        an = (-sx * 0.13, 0.075, 0.39)
        d = smin(d, sd_capsule2(P, hip, kn, 0.1, 0.075), 0.05)          # thigh
        d = smin(d, sd_capsule2(P, kn, an, 0.07, 0.048), 0.04)          # shin
    return d


FIG_LO = (-0.6, -0.02, -0.25)
FIG_HI = (0.6, 1.13, 0.5)
HEAD_CENTER = np.array([0.0, 0.985, 0.02])
HEART_CENTER = np.array([0.0, 0.62, 0.02])

_FIG_CACHE = {}
_CACHE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build', 'cache')


def sdf_normals(sdf, P, eps=0.004):
    n = np.empty_like(P)
    for k in range(3):
        d = np.zeros(3)
        d[k] = eps
        n[:, k] = sdf(P + d) - sdf(P - d)
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    return n


def figure(n, seed=7, shell_frac=0.62):
    """(P, N): n points in the seated body and the outward surface normal at
    each (for rim and key lighting). Cached on disk after the first call."""
    key = (n, seed, shell_frac)
    hit = _FIG_CACHE.get(key)
    if hit is None:
        os.makedirs(_CACHE_DIR, exist_ok=True)
        path = os.path.join(_CACHE_DIR, 'figure_%d_%d_%d.npz' % (n, seed, int(shell_frac * 100)))
        if os.path.exists(path):
            z = np.load(path)
            hit = (z['P'], z['N'])
        else:
            rng = np.random.default_rng(seed)
            P = sample_sdf(figure_sdf, FIG_LO, FIG_HI, n, rng, shell_frac=shell_frac)
            N = sdf_normals(figure_sdf, P)
            np.savez(path, P=P.astype(np.float32), N=N.astype(np.float32))
            hit = (P.astype(np.float32), N.astype(np.float32))
        _FIG_CACHE[key] = hit
    return hit[0].astype(np.float64), hit[1].astype(np.float64)


def lit(N, cam_pos, P, key=(-0.5, 0.8, 0.6), rim_pow=2.2, amb=0.10, k_rim=1.5, k_key=0.7):
    """Per-point brightness for a point cloud with normals: a soft key light
    plus a rim that brightens surfaces seen edge-on. Makes dust read as form."""
    V = np.asarray(cam_pos, dtype=np.float64) - P
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    L = np.asarray(key, dtype=np.float64)
    L = L / np.linalg.norm(L)
    nv = np.abs((N * V).sum(1))
    rim = np.clip(1.0 - nv, 0.0, 1.0) ** rim_pow     # nv can exceed 1 by rounding
    lam = np.clip(N @ L, 0.0, 1.0)
    return amb + k_rim * rim + k_key * lam


# --------------------------------------------------------------------------
# the chariot, in named parts
# --------------------------------------------------------------------------
def chariot(density=1.0, seed=11):
    """A two-wheeled chariot as named parts. Origin at the middle of the axle,
    which sits 0.55 above the ground (y = -0.55 is the road). Pole points to +z.
    Returns {name: dict(P=(N,3), anchor=(3,), out=(3,))} where `anchor` is a
    good place for a label and `out` the direction the part moves when the
    chariot is taken apart."""
    rng = np.random.default_rng(seed)
    d = density
    parts = {}
    R = 0.55
    X = 0.80

    def add(name, P, anchor, out):
        parts[name] = dict(P=np.asarray(P), anchor=np.asarray(anchor, dtype=np.float64),
                           out=np.asarray(out, dtype=np.float64))

    # wheels: rim (felloe), tyre edge, hub
    Pw = []
    for sx in (-1, 1):
        c = (sx * X, 0, 0)
        Pw.append(circle(c, R, int(2600 * d), rng, axis='x', tube=0.006))
        Pw.append(circle(c, R - 0.055, int(1700 * d), rng, axis='x', tube=0.005))
        Pw.append(circle(c, 0.085, int(500 * d), rng, axis='x', tube=0.006))
        Pw.append(circle((sx * (X + 0.05), 0, 0), 0.05, int(260 * d), rng, axis='x', tube=0.004))
    add('wheels', np.vstack(Pw), (X + 0.02, R + 0.1, 0.0), (1.0, 0.1, 0.0))

    Ps = []
    for sx in (-1, 1):
        for k in range(8):
            a = k * math.pi / 4 + 0.2
            p0 = (sx * X, math.cos(a) * 0.085, math.sin(a) * 0.085)
            p1 = (sx * X, math.cos(a) * (R - 0.055), math.sin(a) * (R - 0.055))
            Ps.append(line(p0, p1, int(300 * d), rng, tube=0.005))
    add('spokes', np.vstack(Ps), (-X - 0.02, -0.02, 0.0), (-1.0, 0.0, 0.0))

    add('axle', line((-X - 0.1, 0, 0), (X + 0.1, 0, 0), int(1500 * d), rng, tube=0.008),
        (0.0, -0.06, 0.0), (0.0, -1.0, 0.0))

    # body: floor frame and a curved breastwork, open at the back
    Pb = []
    yf = 0.1
    hw, zb, zf = 0.52, -0.36, 0.34
    for xx in np.linspace(-hw, hw, 7):
        Pb.append(line((xx, yf, zb), (xx, yf, zf), int(170 * d), rng, tube=0.004))
    for zz in np.linspace(zb, zf, 5):
        Pb.append(line((-hw, yf, zz), (hw, yf, zz), int(230 * d), rng, tube=0.004))

    def rail(y, bulge):
        t = np.linspace(0, math.pi, 40)
        x = -hw * np.cos(t)
        z = zf * 0.2 + bulge * np.sin(t)
        return np.stack([x, np.full_like(t, y), z], 1)
    top = np.vstack([[[-hw, 0.86, zb]], rail(0.9, 0.5), [[hw, 0.86, zb]]])
    mid = np.vstack([[[-hw, 0.5, zb]], rail(0.52, 0.46), [[hw, 0.5, zb]]])
    Pb.append(polyline(top, int(1500 * d), rng, tube=0.006))
    Pb.append(polyline(mid, int(1000 * d), rng, tube=0.005))
    rt, rb = rail(0.9, 0.5), rail(yf, 0.4)
    for i in range(0, 40, 3):
        Pb.append(line(rb[i], rt[i], int(230 * d), rng, tube=0.004))
    for sx in (-1, 1):
        Pb.append(line((sx * hw, yf, zb), (sx * hw, 0.86, zb), int(240 * d), rng, tube=0.005))
    add('body', np.vstack(Pb), (0.0, 1.0, 0.3), (0.0, 1.0, -0.15))

    pole = bezier((0, 0.06, 0.3), (0, 0.02, 1.1), (0, 0.35, 1.9), (0, 0.72, 2.7))
    add('pole', polyline(pole, int(1900 * d), rng, tube=0.008), (0.0, 0.3, 1.75), (0.0, -0.25, 1.0))

    Py = [line((-0.72, 0.74, 2.7), (0.72, 0.74, 2.7), int(900 * d), rng, tube=0.008)]
    for sx in (-1, 1):
        fork = bezier((sx * 0.3, 0.74, 2.7), (sx * 0.3, 0.44, 2.72), (sx * 0.58, 0.44, 2.72), (sx * 0.58, 0.74, 2.7))
        Py.append(polyline(fork, int(420 * d), rng, tube=0.006))
    add('yoke', np.vstack(Py), (0.0, 0.88, 2.7), (0.0, 0.35, 1.0))

    Pr = []
    for sx in (-1, 1):
        rein = bezier((sx * 0.14, 0.9, 0.5), (sx * 0.2, 0.52, 1.2), (sx * 0.34, 0.56, 2.0), (sx * 0.44, 0.76, 2.7))
        Pr.append(polyline(rein, int(700 * d), rng, tube=0.004))
    add('reins', np.vstack(Pr), (0.3, 0.64, 1.5), (0.55, 0.75, 0.2))

    Pg = [line((0.4, 0.14, -0.1), (0.66, 1.62, -0.22), int(520 * d), rng, tube=0.004)]
    hook = bezier((0.66, 1.62, -0.22), (0.68, 1.72, -0.22), (0.78, 1.72, -0.2), (0.78, 1.63, -0.2), 14)
    Pg.append(polyline(hook, int(110 * d), rng, tube=0.003))
    add('goad', np.vstack(Pg), (0.72, 1.76, -0.22), (0.7, 0.8, -0.6))

    Pf = [line((-0.5, 0.1, -0.34), (-0.5, 2.05, -0.34), int(640 * d), rng, tube=0.004)]
    m = int(520 * d)
    u, v = rng.random(m), rng.random(m)
    Pf.append(np.stack([-0.5 - 0.5 * u * (1 - v * 0.0), 2.02 - 0.3 * v * (1 - u) - 0.0 * u, np.full(m, -0.34) + 0.02 * np.sin(u * 9)], 1)[(v < 1 - u * 0.0)])
    add('flagstaff', np.vstack(Pf), (-0.5, 2.16, -0.34), (-0.6, 0.9, -0.5))
    return parts


CHARIOT_ORDER = ['pole', 'axle', 'wheels', 'spokes', 'body', 'flagstaff', 'yoke', 'reins', 'goad']
