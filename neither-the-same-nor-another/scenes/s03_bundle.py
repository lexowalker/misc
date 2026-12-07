"""3. The bundle and the theatre.

The seated figure loosens. Its motes are combed out sideways into a wide
current in which small tinted blooms, perceptions, flare and fade. The
current draws together into a sheaf: straight strands of differently tinted
motes passing close together through a waist, light racing along each one.
Many things held together, not one thing. The sheaf loosens and a proscenium
gathers around the flux: arch, swagged curtains, a floor with footlights.
Blooms enter from the wing, pass, re-pass, glide away. Then the theatre lets
go into dust and the blooms go on appearing in the open dark. A few rows of
empty seats gather for a moment and disperse. Only the appearances are left.

Cues (scene-local defaults in brackets):
  bu.conclusion [1.5]   "From this, Hume drew a conclusion"   (the figure loosens)
  bu.bundle [8]         "nothing but a bundle or collection"   (sheaf; quotation on screen)
  bu.rapidity [14]      "with an inconceivable rapidity"       (the light on the strands quickens)
  bu.flux [17.5]        "in a perpetual flux and movement"     (the sheaf sways and turns)
  bu.image [21.5]       "He reached for an image."             (sheaf loosens, quotation leaves)
  bu.theatre [23.5]     "The mind is a kind of theatre"        (proscenium gathers)
  bu.appear [27]        "make their appearance, pass, re-pass, glide away"
  bu.away [33]          "And then he took the theatre away."   (arch, curtains, floor let go)
  bu.mislead [36.5]     "The comparison of the theatre must not mislead us."  (quotation)
  bu.only [41]          "They are the successive perceptions only"
  bu.nostage [46.5]     "No stage."
  bu.noseats [48]       "No one in the seats."                 (empty seats, for a moment)
  bu.onlyplay [50.5]    "Only the play."
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, ramp, pulse, smooth, smoother, mix, ease_out
from . import common

BUNDLE = "\u201cnothing but a bundle or collection\nof different perceptions\u201d"
BUNDLE_BY = 'David Hume \u00b7 Treatise 1.4.6'
MISLEAD = "\u201cThe comparison of the theatre\nmust not mislead us.\u201d"

# heat, cold, light, shade, love, pain, pleasure
TINTS = np.array([Pal.ember, Pal.ice, Pal.bone, Pal.dusk, Pal.rose, Pal.violet, Pal.gold])
TINT_GAIN = np.array([1.0, 0.9, 0.75, 1.5, 1.1, 1.45, 0.9])
TINT_ORDER = [0, 1, 4, 3, 6, 5, 2]          # the order in which blooms take their tints
PLAY_TINT = [4, 1, 6, 5, 2, 3]              # the players on the stage: rose, ice, gold, violet, bone, dusk

# ---- the current and the sheaf
W = 3.3                 # half length of the current; it wraps off screen
YC = 0.62               # height of its axis
K = 21                  # strands
BAND = (0.44, 0.30)     # half height and half depth of the loose current
RW = 0.18               # radius of the sheaf at its waist
BETA = 0.30             # how fast the strands fan out away from the waist
SIG = (0.009, 0.0082)   # thickness of a strand: loose, drawn tight
REED = (1.65, 2.25)      # half length of the strands while they are a sheaf

# ---- the theatre (proscenium plane at z = 0, stage running back from it)
YF = -0.34              # stage floor
XI, XO = 1.95, 2.13     # inner and outer edge of the arch
YS = 1.16               # where the arch springs from the pillars
RI, RO = 0.50, 0.64     # rise of the inner and outer arch
ZA = 0.45               # front of the apron
XA = XO + 0.03          # half width of the apron
TH_COL = Pal.gold
DRAPE_COL = mix(Pal.gold, Pal.ember, 0.55)

ORDER = ['conclusion', 'bundle', 'rapidity', 'flux', 'image', 'theatre', 'appear', 'away', 'mislead', 'only',
         'nostage', 'noseats', 'onlyplay']

_C = {}


# --------------------------------------------------------------------------
# geometry, built once
# --------------------------------------------------------------------------
def _stroke(out, rng, pts, dens, w=1.0, tube=0.004):
    pts = np.asarray(pts, dtype=np.float64)
    L = float(np.linalg.norm(np.diff(pts, axis=0), axis=1).sum())
    n = max(6, int(L * dens))
    out.append((shapes.polyline(pts, n, rng, tube=tube), np.full(n, w)))


def _pack(lst, seed, col):
    P = np.vstack([a for a, _ in lst])
    w = np.concatenate([b for _, b in lst])
    return dict(P=P, w=w * (0.5 + 1.0 * rand(len(P), seed) ** 2), col=col)


def _arch_y(x, xr=XI, rise=RI):
    return YS + rise * np.sqrt(np.clip(1.0 - (np.asarray(x, dtype=np.float64) / xr) ** 2, 0.0, 1.0))


def _apron(x):
    return ZA + 0.12 * (1.0 - (np.asarray(x, dtype=np.float64) / XA) ** 2)


def _fold(u, side):
    """One fold of a tied-back curtain, from the rail under the arch to the tie.
    u = 0 is the edge toward the middle of the stage, 1 the edge by the pillar."""
    xt = mix(0.42, XI - 0.05, u)
    p0 = np.array([xt, float(_arch_y(xt)) - 0.03, -0.06])
    p3 = np.array([1.60 + mix(-0.09, 0.10, u), 0.50 + mix(-0.02, 0.02, u), -0.06])
    p1 = p0 + np.array([0.02, -mix(0.62, 0.45, u), 0.0])
    p2 = p3 + np.array([-mix(0.50, 0.0, u), mix(0.20, 0.42, u), 0.0])
    B = shapes.bezier(p0, p1, p2, p3, 40)
    B[:, 0] *= side
    return B


def _fall(w, side):
    """One fold of the curtain below its tie, down to the floor."""
    p0 = np.array([1.60 + mix(-0.09, 0.10, w), 0.47, -0.06])
    p3 = np.array([mix(1.36, 1.93, w), YF, -0.06])
    B = shapes.bezier(p0, p0 + np.array([-0.03, -0.28, 0.0]), p3 + np.array([0.0, 0.32, 0.0]), p3, 24)
    B[:, 0] *= side
    return B


def _build_theatre():
    rng = np.random.default_rng(303)
    th = {}

    # arch: two pillars, a low elliptical arch, a little body between the lines
    A = []
    a = np.linspace(0.0, math.pi, 90)
    for xr, rise, w in ((XI, RI, 1.0), (XO, RO, 1.0)):
        _stroke(A, rng, np.stack([xr * np.cos(a), YS + rise * np.sin(a), np.zeros_like(a)], 1), 1500, w)
        for sx in (-1, 1):
            _stroke(A, rng, [(sx * xr, YF, 0), (sx * xr, YS, 0)], 1500, w)
    for sx in (-1, 1):
        for y, e in ((YS, 0.035), (YS + 0.045, 0.05), (YF + 0.08, 0.035), (YF, 0.05)):
            _stroke(A, rng, [(sx * (XI - e), y, 0), (sx * (XO + e), y, 0)], 1500, 0.9)
    m = 5200
    f = rng.random(m)
    ang = rng.random(m) * math.pi
    body = np.stack([mix(XI, XO, f) * np.cos(ang), YS + mix(RI, RO, f) * np.sin(ang), np.zeros(m)], 1)
    A.append((body, np.full(m, 0.22)))
    m = 3400
    f = rng.random(m)
    body = np.stack([np.where(rng.random(m) < 0.5, -1, 1) * mix(XI, XO, f), mix(YF, YS, rng.random(m)), np.zeros(m)], 1)
    A.append((body, np.full(m, 0.22)))
    th['arch'] = _pack(A, 311, TH_COL)

    # drapes: a scalloped valance under the arch and two tied-back curtains
    D = []
    ns = 6
    hx = np.linspace(-XI, XI, ns + 1)
    u = np.linspace(0.0, 1.0, 30)
    for i in range(ns):
        x = mix(hx[i], hx[i + 1], u)
        for drop, dens, w in ((0.21, 1400, 0.9), (0.12, 650, 0.5)):
            y = _arch_y(x) - 0.02 - drop * 4.0 * u * (1.0 - u)
            _stroke(D, rng, np.stack([x, y, np.full_like(x, -0.03)], 1), dens, w)
    for side in (-1, 1):
        for i, uu in enumerate(np.linspace(0.0, 1.0, 8)):
            edge = i in (0, 7)
            _stroke(D, rng, _fold(uu, side), 1500 if edge else 650, 1.0 if edge else 0.5)
        for i, ww in enumerate(np.linspace(0.0, 1.0, 6)):
            edge = i in (0, 5)
            _stroke(D, rng, _fall(ww, side), 1500 if edge else 650, 1.0 if edge else 0.5)
        a2 = np.linspace(0.0, 2 * math.pi, 40)
        _stroke(D, rng, np.stack([side * (1.605 + 0.125 * np.cos(a2)), 0.485 + 0.036 * np.sin(a2),
                                  np.full_like(a2, -0.05)], 1), 1500, 1.0)
        xh = np.linspace(1.36, 1.93, 40)
        _stroke(D, rng, np.stack([side * xh, YF + 0.014 * np.abs(np.sin((xh - 1.36) * 27.5)), np.full_like(xh, -0.06)], 1),
                1200, 0.8)
        # a little cloth between the folds
        m = 4200
        uu, tt = rng.random(m), rng.random(m)
        cloth = np.empty((m, 3))
        for q in range(m):
            cloth[q] = _fold(uu[q], side)[int(tt[q] * 39.999)]
        D.append((cloth + rng.standard_normal((m, 3)) * np.array([0.012, 0.012, 0.004]), np.full(m, 0.2)))
        m = 1500
        uu, tt = rng.random(m), rng.random(m)
        cloth = np.empty((m, 3))
        for q in range(m):
            cloth[q] = _fall(uu[q], side)[int(tt[q] * 23.999)]
        D.append((cloth + rng.standard_normal((m, 3)) * np.array([0.012, 0.012, 0.004]), np.full(m, 0.2)))
    th['drape'] = _pack(D, 312, DRAPE_COL)

    # floor: a curved apron, its riser, boards running upstage, the back edge
    F = []
    xa = np.linspace(-XA, XA, 60)
    _stroke(F, rng, np.stack([xa, np.full_like(xa, YF), _apron(xa)], 1), 1500, 1.0)
    _stroke(F, rng, np.stack([xa, np.full_like(xa, YF - 0.13), _apron(xa)], 1), 900, 0.6)
    for sx in (-1, 1):
        _stroke(F, rng, [(sx * XA, YF, ZA), (sx * XA, YF - 0.13, ZA)], 900, 0.6)
        _stroke(F, rng, [(sx * XI, YF, ZA), (sx * XI, YF, -1.7)], 800, 0.6)
    for xb in np.linspace(-1.56, 1.56, 9):
        _stroke(F, rng, [(xb, YF, float(_apron(xb))), (xb, YF, -1.7)], 520, 0.38, tube=0.004)
    _stroke(F, rng, [(-XI, YF, -1.7), (XI, YF, -1.7)], 800, 0.6)
    # footlights: a row of small shells along the apron
    fx = np.linspace(-1.76, 1.76, 9)
    fz = _apron(fx) - 0.03
    a3 = np.linspace(0.0, math.pi, 24)
    for x0, z0 in zip(fx, fz):
        _stroke(F, rng, np.stack([x0 + 0.075 * np.cos(a3), YF + 0.075 * np.sin(a3), np.full_like(a3, z0)], 1), 1500, 1.0)
        _stroke(F, rng, [(x0 - 0.075, YF, z0), (x0 + 0.075, YF, z0)], 1500, 1.0)
    th['floor'] = _pack(F, 313, TH_COL)
    th['lamps'] = np.stack([fx, np.full_like(fx, YF + 0.03), fz - 0.02], 1)
    return th


def _build_seats():
    """Three rows of empty seats seen from behind: only the rounded backs.
    Rows alternate odd and even counts, so the seats stand staggered."""
    rng = np.random.default_rng(404)
    Sx = []
    wd, gap, rc, top = 0.40, 0.085, 0.10, 0.05
    for z, count, drop in ((1.50, 7, 0.30), (0.95, 8, 0.17), (0.40, 9, 0.135)):
        for i in range(count):
            x0 = (i - (count - 1) / 2.0) * (wd + gap)
            a = np.linspace(0.0, math.pi / 2, 10)
            xr = x0 + wd / 2 - rc + rc * np.cos(a)
            yr = top - rc + rc * np.sin(a)
            xt = np.linspace(x0 + wd / 2 - rc, x0 - wd / 2 + rc, 8)
            yt = top + 0.012 * (1.0 - ((xt - x0) / (wd / 2 - rc)) ** 2)
            xs = np.concatenate([[x0 + wd / 2], xr, xt[1:-1], (2 * x0 - xr)[::-1], [x0 - wd / 2]])
            ys = np.concatenate([[top - drop], yr, yt[1:-1], yr[::-1], [top - drop]])
            for dz, dens, w in ((0.0, 1500, 1.0), (-0.07, 800, 0.5)):
                _stroke(Sx, rng, np.stack([xs, ys, np.full_like(xs, z + dz)], 1), dens, w)
            m = 260
            fxx = x0 + (rng.random(m) - 0.5) * (wd - 0.05)
            fyy = top - 0.03 - rng.random(m) * (drop - 0.03)
            Sx.append((np.stack([fxx, fyy, np.full(m, z)], 1), np.full(m, 0.16)))
    return _pack(Sx, 414, TH_COL)


def _init():
    P, N, tw = common.figure_cloud()
    n = len(P)
    rng = np.random.default_rng(3103)
    S = dict(n=n)
    # strands: a disc of them, each mote going to the strand at its own height,
    # so the body is combed out sideways
    j = np.arange(K)
    rho = np.sqrt((j + 0.5) / K)
    phi = j * 2.39996323
    by_height = np.argsort(rho * np.cos(phi))
    hs = np.clip(((P[:, 1] + 0.035 * rng.standard_normal(n)) / 1.10 * K).astype(int), 0, K - 1)
    sj = by_height[hs]
    S['rho'], S['phi'] = rho[sj], phi[sj]
    S['jit'] = rng.standard_normal((n, 2))
    S['even'] = np.clip((n / float(K)) / np.maximum(np.bincount(sj, minlength=K), 1), 0.45, 2.6)[sj]
    # where along the current each mote is headed (left of the body goes left)
    xr = np.argsort(np.argsort(P[:, 0] + 0.22 * rng.standard_normal(n)))
    S['xs'] = ((xr + rng.random(n)) / n * 2.0 - 1.0) * W
    S['v'] = (0.45 + 0.40 * rng.random(K))[sj] * (0.9 + 0.2 * rng.random(n))
    # the body thins everywhere at once, a little sooner at its edges; the heart goes last
    xm = np.zeros(K)
    np.maximum.at(xm, hs, np.abs(P[:, 0]))
    xn = np.abs(P[:, 0]) / xm[hs]
    r = np.linalg.norm(P - shapes.HEART_CENTER, axis=1)
    lf = 0.12 * (1.0 - xn) + 0.18 * (1.0 - r / r.max()) + 0.70 * rng.random(n)
    S['lf'] = np.argsort(np.argsort(lf)) / float(n)
    S['tw2'] = 0.22 + 2.3 * rng.random(n) ** 3
    S['uc'] = (np.arange(n) + 0.5) / n
    S['tint'] = TINTS[j % 7][sj]
    S['tg'] = TINT_GAIN[j % 7][sj]
    # light racing along each strand
    lam = 1.7 + 1.4 * rng.random(K)
    cp = 0.9 + 0.6 * rng.random(K)
    S['kx'] = (2 * math.pi / lam)[sj]
    S['wp'] = (2 * math.pi * cp / lam)[sj]
    S['ph'] = (rng.random(K) * 2 * math.pi)[sj]
    S['len'] = (REED[0] + (REED[1] - REED[0]) * rng.random(K))[sj]
    _C['S'] = S
    _C['th'] = _build_theatre()
    _C['seats'] = _build_seats()
    return _C


# --------------------------------------------------------------------------
# timing: everything is derived from the cues
# --------------------------------------------------------------------------
def _fint(u):
    """Integral of smoothstep: 0 below 0, u^3 - u^4/2 on 0..1, then u - 1/2."""
    u = max(u, 0.0)
    return u ** 3 - 0.5 * u ** 4 if u < 1.0 else u - 0.5


def _times(ctx, T):
    def q(name, default):
        return ctx.cue('bu.' + name, default)
    c = dict(conclusion=q('conclusion', 1.5), bundle=q('bundle', 8.0), rapidity=q('rapidity', 14.0),
             flux=q('flux', 17.5), image=q('image', 21.5), theatre=q('theatre', 23.5), appear=q('appear', 27.0),
             away=q('away', 33.0), mislead=q('mislead', 36.5), only=q('only', 41.0), nostage=q('nostage', 46.5),
             noseats=q('noseats', 48.0), onlyplay=q('onlyplay', 50.5), T=T)
    prev = 0.0                                # whatever the timeline says, the beats stay in order
    for k in ORDER:
        prev = c[k] = max(c[k], prev + 0.2)
    # the figure loosens: first mote leaves, last mote leaves, seconds each takes to join
    c['go'] = c['conclusion'] + 0.6
    c['left'] = max(c['go'] + 2.0, c['bundle'] - 2.2)
    c['join'] = float(np.clip(c['bundle'] + 0.8 - c['left'], 2.0, 3.6))
    # the sheaf: drawn together, held, loosened
    c['sh0'] = c['bundle'] - 0.6
    c['sh1'] = max(c['sh0'] + 2.5, min(c['bundle'] + 3.4, c['rapidity'] - 1.0))
    c['sh2'] = c['image'] - 0.2
    c['sh3'] = max(c['sh2'] + 2.0, min(c['image'] + 3.0, c['appear'] - 0.5))
    # quotations (lower third): the first leaves before the stage floor arrives,
    # the second waits until the floor has gone
    c['q1a'] = c['bundle'] + 0.3
    c['q1b'] = max(c['q1a'] + 4.5, c['image'] + 0.3)
    # the theatre
    c['th0'] = max(c['image'] + 0.3, c['q1b'] - 1.2)
    c['th1'] = max(c['th0'] + 2.2, min(c['theatre'] + 2.6, c['appear'] - 0.2))
    c['th2'] = max(c['away'] + 0.2, c['th0'] + 1.0)
    c['th3'] = max(c['th2'] + 2.5, min(c['th2'] + 4.5, c['mislead'] + 0.8))
    c['q2a'] = max(c['mislead'], c['th2'] + 1.2)
    c['q2b'] = max(c['q2a'] + 4.0, min(c['only'] + 4.2, c['nostage'] - 1.0))
    # the players on the stage
    c['p0'] = c['appear'] - 0.5
    c['pgap'] = float(np.clip((c['away'] - c['appear']) / 4.5, 0.8, 1.7))
    c['pdur'] = float(np.clip((c['away'] - c['appear']) * 1.05, 5.0, 8.5))
    # the seats
    c['s0'] = max(c['nostage'] - 1.3, c['q2b'] - 0.8)
    c['s1'] = max(c['s0'] + 1.6, c['noseats'] + 0.3)
    c['s2'] = max(c['s1'] + 0.6, 0.5 * (c['noseats'] + c['onlyplay']))
    c['s3'] = max(c['s2'] + 1.8, c['onlyplay'] + 1.2)
    return c


def _camera(t, c):
    """Opens where the search ended. Draws back as the figure becomes a current,
    a little further for the theatre, and comes in again for the open dark."""
    wide = float(ramp(t, c['conclusion'], c['bundle'] + 2.0))
    house = float(ramp(t, c['th0'], c['th1']) * (1.0 - ramp(t, c['th2'], c['th3'] + 2.0)))
    close = float(ramp(t, c['onlyplay'] - 2.0, c['onlyplay'] + 7.0))
    tgt = np.array([0.0, 0.60 + 0.02 * wide, 0.0])
    dist = 3.905 + 0.80 * wide + 0.28 * house - 0.30 * close
    return Camera(pos=orbit(tgt, dist, 0.0021 * t, 0.0512 - 0.008 * wide), target=tgt, fov=35, aperture=0.013)


# --------------------------------------------------------------------------
# the figure, the current it becomes, and the sheaf
# --------------------------------------------------------------------------
def _stream(fr, cam, t, c, S):
    # the current thins as the theatre gathers and is gone once the players are on
    gain = 1.0 - float(ramp(t, c['th1'] - 1.5, max(c['appear'] + 1.0, c['th1'] - 0.3)))
    if gain <= 0.0:
        return
    keep = 1.0 - 0.6 * float(ramp(t, c['sh2'] - 0.5, c['sh2'] + 1.2))
    P, N, tw = common.figure_cloud()
    n = S['n']
    m = min(n, int(math.ceil((keep + 0.1) * n)))
    P, N, tw = P[:m], N[:m], tw[:m]
    b = motion.breathe(t)
    chest = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    Pb = P + N * (chest * 0.006 * b)[:, None]
    if t < 1.3:
        Qf, _, ef = motion.gather(Pb, t, -1.0, 1.0, seed=7, spread=1.8)
    else:
        Qf, ef = Pb, 1.0

    tau = c['go'] + S['lf'][:m] * (c['left'] - c['go'])
    a = t - tau
    s = smoother(a / c['join'])
    g = float(ramp(t, c['sh0'], c['sh1']) * (1.0 - ramp(t, c['sh2'], c['sh3'])))
    te = t + 0.9 * 2.5 * _fint((t - c['rapidity']) / 2.5)          # the current quickens at "rapidity"
    X = S['xs'][:m] + S['v'][:m] * (te - tau)
    x = Qf[:, 0] + (X - Qf[:, 0]) * s
    x = (x + W) % (2 * W) - W

    # each strand is a straight line through the waist; loose, they run side by side
    spin = 0.05 * max(0.0, t - c['sh0']) + 0.22 * math.sin(0.45 * (t - c['flux'])) * float(ramp(t, c['flux'] - 1.5, c['flux'] + 2.5))
    ang = S['phi'][:m] + g * (np.arctan(BETA * x / RW) + spin)
    A = np.sqrt(RW * RW + (BETA * x) ** 2)
    sig = SIG[0] * (SIG[1] / SIG[0]) ** g
    ly = S['rho'][:m] * np.cos(ang) * mix(BAND[0], A, g) + S['jit'][:m, 0] * sig
    lz = S['rho'][:m] * np.sin(ang) * mix(BAND[1], A, g) + S['jit'][:m, 1] * sig
    Q = np.empty((m, 3))
    Q[:, 0] = x
    Q[:, 1] = Qf[:, 1] + (YC + ly - Qf[:, 1]) * s
    Q[:, 2] = Qf[:, 2] + (lz - Qf[:, 2]) * s
    Q += flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.005
    if t > c['go']:
        Q += flow(Q * 1.3, t, freq=1.0, speed=0.3, octaves=2, seed=4.0) * (mix(0.085, 0.004, g) * s)[:, None]

    # brightness: lit body -> sparse sparks of the current -> strands with light racing along them
    se = smooth(a / 1.2)
    e = np.zeros(m)
    if t < c['left'] + 1.3:
        with np.errstate(invalid='ignore'):
            L = shapes.lit(N, cam.pos, Pb)
        L = np.nan_to_num(L, nan=0.5)        # lit() gives NaN for a normal that faces the camera exactly
        e += 0.15 * tw * L * ef * (1.0 - se)
    if t > c['go']:
        tp = t + 1.3 * 2.5 * _fint((t - c['rapidity']) / 2.5)
        run = np.exp(5.0 * (np.cos(S['kx'][:m] * x - S['wp'][:m] * tp + S['ph'][:m]) - 1.0))
        es = 0.21 * S['tw2'][:m] * S['even'][:m] * (0.5 + 1.3 * run)
        if g > 0.0:
            reed = 1.0 - smooth((np.abs(x) - S['len'][:m] + 0.55) / 0.55)      # a sheaf has ends
            es = es * (1.0 - g) + 0.34 * S['tw2'][:m] * S['even'][:m] * S['tg'][:m] * (0.35 + 2.0 * run) * reed * g
        e += es * se
        house = float(ramp(t, c['th0'], c['th0'] + 2.5))
        if house > 0.0:                      # inside the proscenium the flux keeps to the stage
            e *= 1.0 - house * smooth((np.abs(x) - 1.25) / 0.6)
    cg = float(ramp(t, c['sh0'] - 1.0, c['sh1'] - 0.5))
    col = Pal.ember[None, :] + (S['tint'][:m] - Pal.ember[None, :]) * cg
    e *= np.clip((keep + 0.1 - S['uc'][:m]) / 0.1, 0.0, 1.0) * (gain / keep ** 0.6)
    fr.points(cam, Q, col, energy=e, px=0.55)


# --------------------------------------------------------------------------
# appearances
# --------------------------------------------------------------------------
def _bloom(fr, cam, t, t0, pos, vel, tint, seed, life=2.0, r=0.2, m=700, energy=1.0, gain=1.0):
    """A perception: a small bloom of motes that flares, opens and is gone.
    Dense and bright at the heart, thinning outward."""
    u = (t - t0) / life
    if not (0.0 < u < 1.0) or gain <= 0.0:
        return
    k = seed % 12
    d = core.sphere_dirs(m, 700 + k)
    q = rand(m, 720 + k)
    rr = r * (0.10 + 0.90 * float(ease_out(u))) * (0.04 + 0.96 * q)
    c0 = np.asarray(pos) + np.asarray(vel) * (t - t0)
    Pp = c0 + d * rr[:, None]
    Pp = Pp + flow(Pp * 5.0, t, speed=0.5, octaves=1, seed=float(k)) * (0.02 * u)
    env = (1.0 - u) ** 1.8 * float(ramp(u, 0.0, 0.07)) * gain * TINT_GAIN[tint]
    tw = 0.45 + 1.6 * rand(m, 740 + k) ** 2
    fr.points(cam, Pp, TINTS[tint], energy=energy * env * tw * (1.25 - q), px=0.6)
    heart = mix(TINTS[tint], Pal.bone, 0.35)
    fr.points(cam, c0[None, :], heart, energy=34.0 * (r / 0.2) * env * (1.0 - u), px=6.0 + 6.0 * u, kind=0)


def _keys(tt, ts, vs):
    i = np.clip(np.searchsorted(ts, tt, side='right') - 1, 0, len(ts) - 2)
    u = smooth((tt - ts[i]) / (ts[i + 1] - ts[i]))
    return vs[i] + (vs[i + 1] - vs[i]) * u


PLAY_Y = [0.20, 0.58, 0.34, 0.52, 0.78, 0.62]
PLAY_Z = [-0.5, -0.9, -0.3, -0.7, -0.4, -0.8]
PLAY_X1 = [1.15, 0.85, 1.25, 0.70, 1.10, 0.90]
PLAY_X2 = [-0.70, -1.05, -0.35, -0.90, -0.55, -0.20]


def _player(fr, cam, t, c, i, stage):
    """A bloom that enters from the wing, passes, re-passes and glides away.
    It keeps opening as it goes, and its older motes trail a little behind."""
    t0 = c['p0'] + i * c['pgap']
    dur = c['pdur']
    if t < t0 or t > t0 + dur:
        return
    tint = PLAY_TINT[i % 6]
    y0 = PLAY_Y[i]
    if t0 + dur > c['q2a'] - 0.5:            # it will still be about when the words come: keep it high
        y0 = max(y0, 0.56)
    ts = t0 + dur * np.array([0.0, 0.36, 0.66, 1.0])
    kx = np.array([-1.9, PLAY_X1[i], PLAY_X2[i], 2.1])
    ky = np.array([y0, y0 + 0.07, y0 - 0.04, y0 + 0.45])
    kz = np.array([PLAY_Z[i] - 0.1, PLAY_Z[i], PLAY_Z[i] + 0.15, PLAY_Z[i] - 0.2])

    def path(tt):
        tt = np.clip(tt, ts[0], ts[-1])
        return np.stack([_keys(tt, ts, kx), _keys(tt, ts, ky) + 0.03 * np.sin(1.7 * tt + i), _keys(tt, ts, kz)], 1)
    live = float(pulse(t, t0, t0 + dur, 0.7, 1.5)) * TINT_GAIN[tint]
    m, cyc, r = 2100, 1.4, 0.25
    a = ((t - t0) / cyc + rand(m, 800 + i)) % 1.0
    q = rand(m, 820 + i)
    rr = r * (0.10 + 0.90 * ease_out(a)) * (0.04 + 0.96 * q)
    Pp = path(t - a * cyc * 0.10) + core.sphere_dirs(m, 810 + i) * rr[:, None]
    en = (1.0 - a) ** 1.8 * ramp(a, 0.0, 0.07) * (1.25 - q) * (0.45 + 1.6 * rand(m, 830 + i) ** 2)
    fr.points(cam, Pp, TINTS[tint], energy=1.15 * live * en, px=0.6)
    head = path(np.array([t]))
    heart = mix(TINTS[tint], Pal.bone, 0.35)
    fr.points(cam, head, heart, energy=110.0 * live, px=9.0, kind=0)
    fr.points(cam, head, heart, energy=24.0 * live, px=2.4, kind=0)
    if stage > 0.0:                          # its light on the boards
        m2 = 420
        ang = rand(m2, 840 + i) * 2 * math.pi
        rad = 0.40 * np.sqrt(rand(m2, 850 + i))
        Pf = np.stack([head[0, 0] + rad * np.cos(ang), np.full(m2, YF), head[0, 2] + rad * np.sin(ang)], 1)
        fr.points(cam, Pf, TINTS[tint], energy=0.42 * live * stage * (1.0 - rad / 0.40) ** 1.5, px=0.7)


def _frac(x):
    return x - math.floor(x)


# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _times(ctx, T)
    cam = _camera(t, c)
    S, th = C['S'], C['th']

    # ---- the figure loosens into a current; the current draws into a sheaf
    _stream(fr, cam, t, c, S)

    # ---- perceptions flaring along the current, in quick succession
    b0 = c['go'] + 1.0
    step = 0.3
    nb = int(max(0.0, c['sh0'] + 1.6 - b0) / step) + 1
    for i in range(max(0, int((t - 2.0 - b0) / step)), min(nb, int((t - b0) / step) + 1)):
        tb = b0 + i * step
        reach = mix(0.45, 2.3, float(ramp(tb, c['go'], c['go'] + 4.0)))
        pos = np.array([(2 * _frac(i * 0.618 + 0.3) - 1) * reach, YC + (2 * _frac(i * 0.755 + 0.1) - 1) * 0.36,
                        (2 * _frac(i * 0.37) - 1) * 0.2])
        vel = np.array([0.45 if pos[0] > -0.2 else 0.25, 0.03, 0.0])
        gain = 1.0 - float(ramp(tb, c['sh0'] - 0.4, c['sh0'] + 1.6))
        _bloom(fr, cam, t, tb, pos, vel, TINT_ORDER[i % 7], i, life=1.9, r=0.20 + 0.10 * _frac(i * 0.43), m=800,
               energy=1.5, gain=gain)

    # ---- the theatre: arch, drapes, floor and footlights gather around the flux
    stage = 0.0
    if c['th0'] < t < c['th3'] + 0.5:
        floor_gone = c['th2'] + 0.8 * (c['th3'] - c['th2'])
        for name, dt, seed in (('arch', 0.0, 31), ('floor', 0.25, 33), ('drape', 0.5, 32)):
            p = th[name]
            Q, k, e = motion.gather(p['P'], t, c['th0'] + dt, c['th1'] + 0.5 * dt, c['th2'],
                                    floor_gone if name == 'floor' else c['th3'], seed=seed, spread=1.7, lift=(0.15, 0.4, 0.0))
            if name == 'drape':
                Q[:, 0] += 0.012 * np.sin(0.7 * t + 3.0 * p['P'][:, 1]) * k
            Q = Q + flow(Q * 3.0, t, speed=0.4, octaves=2, seed=1.0) * 0.006
            fr.points(cam, Q, p['col'], energy=0.55 * p['w'] * e, px=0.55)
        stage = float(ramp(t, c['th1'] - 1.2, c['th1'] + 0.4) * (1.0 - ramp(t, c['th2'], c['th2'] + 1.4)))
        if stage > 0:
            fl = stage * (0.92 + 0.08 * np.sin(t * 2.3 + np.arange(len(th['lamps'])) * 1.9))
            fr.points(cam, th['lamps'], mix(Pal.gold, Pal.bone, 0.4), energy=55.0 * fl, px=5.0, kind=0)
            fr.points(cam, th['lamps'], Pal.bone, energy=9.0 * fl, px=1.5, kind=0)

    # ---- on the stage: they make their appearance, pass, re-pass, glide away
    for i in range(6):
        _player(fr, cam, t, c, i, stage)

    # ---- and in the open dark they go on appearing
    #      (kept clear of the lower third until the words and the seats have gone)
    for o0, step, salt in ((c['away'] + 0.6, 0.62, 0), (c['onlyplay'] - 0.8, 1.05, 31)):
        for i in range(max(0, int((t - 4.8 - o0) / step)), int((t - o0) / step) + 1):
            tb = o0 + i * step
            if tb > c['T'] - 0.2 or t < tb:
                continue
            n = i + salt
            y_lo = mix(0.55, -0.02, float(ramp(tb, c['s2'] + 0.3, c['s3'])))
            r = 0.20 + 0.18 * _frac(n * 0.43)
            pos = np.array([(2 * _frac(n * 0.618 + 0.55) - 1) * 2.05, y_lo + _frac(n * 0.755 + 0.2) * (1.36 - y_lo),
                            (2 * _frac(n * 0.37 + 0.1) - 1) * 0.5 - 0.2])
            vel = np.array([0.06 * (2 * _frac(n * 0.29) - 1), 0.04, 0.0])
            _bloom(fr, cam, t, tb, pos, vel, TINT_ORDER[(n + 3) % 7], n + 5, life=3.0 + 1.6 * _frac(n * 0.53), r=r,
                   m=int(1000 * r / 0.2), gain=0.6 + 0.4 * float(ramp(tb, o0, o0 + 2.5)))

    # ---- no one in the seats
    if c['s0'] < t < c['s3'] + 0.5:
        p = C['seats']
        Q, k, e = motion.gather(p['P'], t, c['s0'], c['s1'], c['s2'], c['s3'], seed=41, spread=1.2,
                                lift=(0.1, 0.35, 0.0), flatten=(1.0, 0.5, 0.6))
        fr.points(cam, Q, p['col'], energy=0.5 * p['w'] * e, px=0.55)

    # ---- the words
    ui.quote(fr, t, BUNDLE, c['q1a'], c['q1b'], cy=820, size=common.QUOTE, stagger=1.7,
             attribution=BUNDLE_BY, attr_size=common.LABEL)
    ui.quote(fr, t, MISLEAD, c['q2a'], c['q2b'], cy=850, size=common.QUOTE, stagger=1.6, fade_out=1.8)
    return dict(dust=1.0)
