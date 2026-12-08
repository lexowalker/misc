"""3. The bundle and the theatre.

The seated figure sits as the search left it, and once the dissolve from the search is over it
breathes, slowly, its motes twinkling a little. At "If you find more" the single
mote comes back beside it, alone, and stays: for the first sentence that is
all there is to look at. At "But the rest of mankind" the figure loosens. Its
motes are combed out sideways into a wide current in which small tinted
blooms, perceptions, flare and fade, and the mote is carried off in it like
the rest. With "nothing but a bundle" the current draws together into a
sheaf: straight strands of differently tinted motes passing close together
through a waist, light racing along each one. Many things held together, not
one thing. The sheaf loosens and a proscenium draws itself around the flux, line
by line on the dark: arch, swagged curtains, a floor with footlights. Blooms enter from the wing, pass,
re-pass, glide away. Then the theatre lets go into dust and the blooms go on
appearing in the open dark. The mote comes back to look: a faint trace of the
floor comes up where the boards were, and it comes apart wherever the mote goes
along it; rows of empty seats gather, the mote rises clear of them, looks across them in one
quick arc and waits just above them (never riding along the backs, where it would read as someone
sitting there); then the seats let go, it rises among the blooms, and where it comes to rest a bloom
opens round it. Only the appearances are left.

Cues (scene-local times on the recorded timeline in brackets; they are also the defaults):
  bu.conclusion [2.00]  "If you find more, Hume allowed, you may be right."   (the mote returns and stays)
  bu.rest [6.34]        "But the rest of mankind, he ventured, are"  (the figure is combed out into a current)
  bu.bundle [8.90]      "nothing but a bundle or collection"   (sheaf; quotation on screen)
  bu.rapidity [13.73]   "inconceivable rapidity"               (the flow along the strands surges, then runs on quicker)
  bu.flux [16.22]       "perpetual flux and movement"          (the sheaf sways and turns; a few strands swing
                        through the crossing onto the other diagonal)
  bu.image [20.58]      "He reached for an image."             (the quotation has left; the sheaf loosens)
  bu.theatre [22.82]    "The mind is a kind of theatre"        (proscenium gathers)
  bu.appear [25.01]     "where several perceptions successively make their appearance; pass, re-pass,
                        glide away"                            (the players come on, one after another)
  bu.away [33.04]       "And then he took the theatre away."   (arch, curtains, floor let go)
  bu.mislead [35.92]    "The comparison of the theatre must not mislead us."  (quotation, with its attribution)
  bu.only [38.96]       "They are the successive perceptions only"   (a second run of appearances begins
                        on the words, and from here they come at full strength)
  bu.nostage [44.84]    "He could find no stage,"              (the quotation has left; a trace of the floor
                        comes up, and comes apart as the mote goes along it)
  bu.noseats [46.65]    "no one in the seats."                 (empty seats; the mote looks across them in one arc)
  bu.onlyplay [49.02]   "Only the play."                       (a third run of appearances begins on the words;
                        the seats let go on them and are gone as "play" ends; the mote lifts from just
                        above the seats on "Only", rises and ends as one of them)

Moments inside a clip that have no cue of their own are placed from the nearest
cue by the measured time of the word (see _times).
"""
import math
import numpy as np
from engine import core, shapes, ui, motion, text
from engine.core import Camera, Pal, flow, orbit, rand, ramp, pulse, smooth, smoother, mix, ease_out
from . import common

# ---- the words on screen (Hume, Treatise 1.4.6.4; see script/SOURCES.md Q2 and Q4)
# The first is cut short where the source has a comma, so nothing stands before its closing mark.
# The second is a whole sentence of Hume's, so its full stop is inside the mark.
BUNDLE = "\u201cnothing but a bundle or collection\nof different perceptions\u201d"
BUNDLE_BY = 'David Hume \u00b7 A Treatise of Human Nature, 1739'       # the same form as in the scene before
MISLEAD = "\u201cThe comparison of the theatre\nmust not mislead us.\u201d"
MISLEAD_BY = BUNDLE_BY  # the same passage of the Treatise
CARD_IN = 0.9           # seconds a line takes to come up
CARD_Y = 726            # centre of both cards: the foot of the attribution stays above 80% of the frame (y 864)
LIFT = 0.19             # how far (world units) the picture rides up while the first card is on screen

# ---- the figure's breath while nothing is said: it comes in once the dissolve from the scene before is over
#      (that scene leaves the figure exactly as this one opens on it), so the join stays seamless
BREATH_IN = (0.75, 2.6)                   # seconds: from no breath to its full depth
BREATH_T = 4.6                            # seconds a breath takes
BREATH_AMP = np.array([0.007, 0.012, 0.007])   # how far the figure swells on the in-breath (about the seat)
SHIMMER = 0.16                            # depth of a slow twinkle in its motes

# ---- the single mote
REST = np.array([0.47, 0.86, 0.40])      # beside the figure, clear of the body: where the search left it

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
QUICK = 1.6             # seconds the light on the strands takes to quicken
REED = (1.65, 2.25)      # half length of the strands while they are a sheaf
SURGE = (2.2, 1.6, 2.6)  # "inconceivable rapidity": seconds the surge lasts; extra speed of the motes, of the light
TWIST = {6: 1.2, 10: 1.2, 11: 1.5, 13: -1.2}    # "perpetual flux": a few strands inside the outline turn about
TWIST_AT = {6: 0.0, 10: 0.5, 11: 0.25, 13: 0.8}  # the axis (radians), so each swings through the crossing onto
TWIST_SPAN = 2.8         # the other diagonal; seconds after the cue each starts, and seconds each takes

# ---- the theatre (proscenium plane at z = 0, stage running back from it)
YF = -0.34              # stage floor
XI, XO = 1.95, 2.13     # inner and outer edge of the arch
YS = 1.16               # where the arch springs from the pillars
RI, RO = 0.50, 0.64     # rise of the inner and outer arch
ZA = 0.45               # front of the apron
XA = XO + 0.03          # half width of the apron
TH_COL = Pal.gold
DRAPE_COL = mix(Pal.gold, Pal.ember, 0.55)

# cue names (each is asked for as 'bu.' + name), with their scene-local times on the recorded timeline
ORDER = ['conclusion', 'rest', 'bundle', 'rapidity', 'flux', 'image', 'theatre', 'appear', 'away', 'mislead', 'only',
         'nostage', 'noseats', 'onlyplay']
RECORDED = dict(conclusion=2.00, rest=6.34, bundle=8.90, rapidity=13.73, flux=16.22, image=20.58, theatre=22.82,
                appear=25.01, away=33.04, mislead=35.92, only=38.96, nostage=44.84, noseats=46.65, onlyplay=49.02)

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
    wd, gap, rc, top = 0.38, 0.08, 0.10, 0.05
    for z, count, drop in ((1.25, 7, 0.26), (0.70, 8, 0.17), (0.15, 9, 0.135)):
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


def _arrival_plan(name, P, seed):
    """How the theatre draws itself out of the flux. Each mote sets out a short way from its place,
    on the side of the strand band (so nothing starts out in the empty dark around the picture),
    and the lines come in order: the pillars up from the floor and over the arch to the keystone,
    the floor from the footlights back and out, the drapes down from the rail."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    rng = np.random.default_rng(seed + 900)
    band = np.stack([x, np.full_like(y, YC), 0.3 * z], 1)
    D = (band - P) * 0.30 + rng.standard_normal(P.shape) * np.array([0.045, 0.045, 0.03])
    if name == 'arch':
        g = np.where(y < YS, 0.5 * (y - YF) / (YS - YF),
                     0.5 + np.arctan2((y - YS) / RO, np.abs(x) / XO) / math.pi)
    elif name == 'floor':
        g = 0.6 * (ZA + 0.12 - z) / (ZA + 0.12 + 1.7) + 0.4 * np.abs(x) / XA
    else:
        g = (YS + RI - y) / (YS + RI - YF)
    g = np.clip(g, 0.0, 1.0)
    return dict(D=D, order=0.6 * g + 0.4 * rand(len(P), seed + 950))


def _seat_plan(P, seed):
    """How the seats draw themselves: each mote sets out a little below its place, toward
    where the boards were, and the rows come in from the front back."""
    rng = np.random.default_rng(seed + 900)
    D = np.stack([np.zeros(len(P)), YF - P[:, 1], np.zeros(len(P))], 1) * 0.30 \
        + rng.standard_normal(P.shape) * 0.04
    g = np.clip((P[:, 2] - 0.15) / 1.1, 0.0, 1.0)
    return dict(D=D, order=0.6 * g + 0.4 * rand(len(P), seed + 950))


def _arrive(p, t, t_in, t_formed):
    """Positions and formedness (0 far, 1 in place) of a part of the theatre while it gathers.
    The order of arrival takes 55% of the time, the flight of each mote the rest, so every
    mote is in place by t_formed."""
    span = max(t_formed - t_in, 1e-3)
    k = smoother((t - t_in - p['order'] * span * 0.55) / (span * 0.45))
    inv = (1.0 - k)[:, None]
    Q = p['P'] + (p['D'] + flow(p['P'] * 1.5, t, speed=0.3, octaves=1, seed=2.0) * 0.03) * inv
    return Q, k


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
    tw_a, tw_at = np.zeros(K), np.zeros(K)
    for jj, v in TWIST.items():
        tw_a[jj], tw_at[jj] = v, TWIST_AT[jj]
    S['twist'], S['twist_at'] = tw_a[sj], tw_at[sj]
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
    S['sh_ph'] = rand(n, 3131) * 2 * math.pi          # the slow twinkle of the breathing figure
    S['sh_w'] = 2 * math.pi * (0.14 + 0.22 * rand(n, 3137))    # (its own draws: the strands keep theirs)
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
    for name, seed in (('arch', 31), ('floor', 33), ('drape', 32)):
        _C['th'][name].update(_arrival_plan(name, _C['th'][name]['P'], seed))
    _C['seats'] = _build_seats()
    _C['seats'].update(_seat_plan(_C['seats']['P'], 41))
    return _C


# --------------------------------------------------------------------------
# timing: everything is derived from the cues
# --------------------------------------------------------------------------
def _bump(t, t0, d):
    """A sin^2 bump of height 1 over [t0, t0 + d], and its integral (which ends at d/2)."""
    u = min(max((t - t0) / d, 0.0), 1.0)
    return math.sin(math.pi * u) ** 2, d * (u / 2.0 - math.sin(2.0 * math.pi * u) / (4.0 * math.pi))


def _fint(u):
    """Integral of smoothstep: 0 below 0, u^3 - u^4/2 on 0..1, then u - 1/2."""
    u = max(u, 0.0)
    return u ** 3 - 0.5 * u ** 4 if u < 1.0 else u - 0.5


def _times(ctx, T):
    c = dict((k, ctx.cue('bu.' + k, RECORDED[k])) for k in ORDER)
    c['T'] = T
    prev = 0.0                                # whatever the timeline says, the beats stay in order
    for k in ORDER:
        prev = c[k] = max(c[k], prev + 0.2)
    # words without a cue of their own, by their measured distance from the nearest cue
    c['right'] = c['conclusion'] + 2.35       # "YOU may be right"
    c['of'] = c['bundle'] + 2.04              # "OF different perceptions"
    c['must'] = c['mislead'] + 1.39           # "MUST not mislead us"
    # the single mote comes back at "If you find more" and stays
    c['m0'] = c['conclusion'] + 0.05
    # the figure loosens at "But the rest of mankind": first mote leaves, last mote leaves,
    # seconds each takes to join the current
    c['go'] = c['rest']
    c['left'] = max(c['go'] + 1.8, c['bundle'] - 0.5)
    c['join'] = float(np.clip(c['bundle'] + 1.6 - c['left'], 2.0, 3.6))
    # the sheaf: drawn together (not before "nothing but a bundle"), held, loosened
    c['sh0'] = c['bundle']
    c['sh1'] = max(c['sh0'] + 2.4, min(c['bundle'] + 3.0, c['rapidity'] - 1.0))
    c['sh2'] = c['image']
    c['sh3'] = max(c['sh2'] + 2.0, min(c['image'] + 2.4, c['appear'] - 0.5))
    # the first quotation (lower third), each line on its own words: twelve words, so 6.1 s at
    # full strength, and gone before "He reached for an image"
    c['q1'] = [c['bundle'] + 0.05, max(c['bundle'] + 1.0, c['of'])]
    c['q1b'] = max(c['q1'][1] + CARD_IN + 6.1 + 1.6, c['image'] - 0.15)
    # the theatre gathers at "The mind is a kind of theatre" and stands when "theatre" has been said
    c['th0'] = max(c['theatre'], c['q1b'] - 1.2)
    c['th1'] = max(c['th0'] + 2.0, min(c['theatre'] + 2.13, c['appear'] + 0.3))   # 0.29 s after "theatre" ends
    c['th2'] = max(c['away'], c['th1'] + 1.0)
    c['th3'] = max(c['th2'] + 2.5, min(c['th2'] + 4.5, c['mislead'] + 0.8))
    # the second quotation waits until the floor has gone: nine words, so 5.2 s at full strength,
    # and gone before "He could find no stage"
    q2a = max(c['mislead'] + 0.07, c['th2'] + 1.2)       # first line just as "The comparison" begins
    c['q2'] = [q2a, max(q2a + 1.0, c['must'])]
    c['q2b'] = max(c['q2'][1] + CARD_IN + 5.2 + 1.1, c['nostage'] - 0.2)
    # the players on the stage
    c['p0'] = c['appear']
    c['pgap'] = float(np.clip((c['away'] - c['appear']) / 4.5, 0.8, 1.7))
    c['pdur'] = float(np.clip((c['away'] - c['appear']) * 1.05, 5.0, 8.5))
    # the seats: there for "no one in the seats", formed quickly so they hold a while;
    # they let go on "Only the play": mostly broken up by "play" and gone as it ends
    c['s0'] = max(c['noseats'], c['q2b'] + 0.1)
    c['s1'] = c['s0'] + 0.85
    c['s2'] = max(c['s1'] + 0.8, c['onlyplay'] - 0.11)    # the first motes stir as "Only" is said
    c['s3'] = c['s2'] + 0.99                              # gone just as "play" ends
    # the mote comes back to look: along where the boards were, over the seats, up among the blooms
    c['k0'] = max(c['nostage'] + 0.05, c['q2b'])
    c['k1'] = max(c['k0'] + 1.2, c['s0'] - 0.45)         # it has gone along the line of the boards (and rises
                                                          # before the front row has drawn itself, not through it)
    # a faint trace of the floor comes up where the boards were; the mote's passing scatters it,
    # and what the mote does not reach has let go by the time the seats begin to stand
    c['ns0'] = max(c['nostage'], c['q2b'])
    c['ns1'] = max(c['k1'], c['s0']) + 0.4
    c['k2'] = c['k1'] + 0.7                               # up, clear above the right end of the rows
    c['k2b'] = c['k2'] + 0.81 + (c['s0'] - 0.1 - c['k1'])   # one quick look across them, on "seats"
    c['k3'] = max(c['k2b'] + 0.5, c['onlyplay'] + 0.04)   # it waits just above them, and lifts on "Only"
    c['k4'] = c['k3'] + 2.0                               # among the blooms
    return c


def _camera(t, c):
    """Opens where the search ended and holds there through the first sentence. Draws back as
    the figure becomes a current, a little further for the theatre, and comes in again for the
    open dark."""
    wide = float(ramp(t, c['rest'], c['bundle'] + 2.6))
    house = float(ramp(t, c['th0'], c['th1']) * (1.0 - ramp(t, c['th2'], c['th3'] + 2.0)))
    close = float(ramp(t, c['onlyplay'], c['onlyplay'] + 7.0))
    # while the first quotation is up, the picture rides a little higher so the strands keep clear
    # of the words; it settles again before the theatre gathers
    lift = float(ramp(t, c['rest'], c['bundle'] + 1.0) * (1.0 - ramp(t, c['q1b'] - 0.4, c['th0'] + 0.3)))
    tgt = np.array([0.0, 0.60 + 0.02 * wide - LIFT * lift, 0.0])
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
    keep = 1.0 - 0.6 * float(ramp(t, c['sh2'], c['sh2'] + 1.7))
    P, N, tw = common.figure_cloud()
    n = S['n']
    m = min(n, int(math.ceil((keep + 0.1) * n)))
    P, N, tw = P[:m], N[:m], tw[:m]
    b = motion.breathe(t)
    chest = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    Pb = P + N * (chest * 0.006 * b)[:, None]
    Qf, ef = Pb, 1.0                          # the figure is there from the first frame, as the search left it
    inb = float(smooth((t - BREATH_IN[0]) / (BREATH_IN[1] - BREATH_IN[0])))
    if inb > 0.0 and t < c['left'] + c['join']:   # then it breathes, slowly, and its motes twinkle a little
        b2 = motion.breathe(t - BREATH_IN[0], period=BREATH_T)
        Pb = Pb * (1.0 + inb * b2 * BREATH_AMP)
        Qf = Pb
        ef = 1.0 + inb * (0.05 * b2 + SHIMMER * np.sin(S['sh_w'][:m] * t + S['sh_ph'][:m]))

    tau = c['go'] + S['lf'][:m] ** 1.5 * (c['left'] - c['go'])       # many leave early, the last few late
    a = t - tau
    s = smoother(a / c['join'])
    g = float(ramp(t, c['sh0'], c['sh1']) * (1.0 - ramp(t, c['sh2'], c['sh3'])))
    # at "inconceivable rapidity" the flow along the strands surges for a couple of seconds,
    # then runs on a little quicker than before
    surge, surged = _bump(t, c['rapidity'], SURGE[0])
    te = t + 0.9 * QUICK * _fint((t - c['rapidity']) / QUICK) + SURGE[1] * surged
    X = S['xs'][:m] + S['v'][:m] * (te - tau)
    x = Qf[:, 0] + (X - Qf[:, 0]) * s
    x = (x + W) % (2 * W) - W

    # each strand is a straight line through the waist; loose, they run side by side
    spin = 0.05 * max(0.0, t - c['sh0']) + 0.22 * math.sin(0.6 * max(0.0, t - c['flux'])) * float(ramp(t, c['flux'], c['flux'] + 1.2))
    phi = S['phi'][:m]
    if t > c['flux']:                         # "perpetual flux": a few strands slowly change their angle
        phi = phi + S['twist'][:m] * smooth((t - c['flux'] - S['twist_at'][:m]) / TWIST_SPAN)
    ang = phi + g * (np.arctan(BETA * x / RW) + spin)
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
        tp = t + 1.3 * QUICK * _fint((t - c['rapidity']) / QUICK) + SURGE[2] * surged
        run = np.exp(5.0 * (np.cos(S['kx'][:m] * x - S['wp'][:m] * tp + S['ph'][:m]) - 1.0))
        es = 0.21 * S['tw2'][:m] * S['even'][:m] * (0.5 + 1.3 * run)
        if g > 0.0:
            reed = 1.0 - smooth((np.abs(x) - S['len'][:m] + 0.55) / 0.55)      # a sheaf has ends
            es = es * (1.0 - g) + 0.34 * S['tw2'][:m] * S['even'][:m] * S['tg'][:m] * (0.35 + (2.0 + 0.8 * surge) * run) * reed * g
        e += es * se
        house = float(ramp(t, c['th0'], c['th0'] + 2.5))
        if house > 0.0:                      # inside the proscenium the flux keeps to the stage
            e *= 1.0 - house * smooth((np.abs(x) - 1.25) / 0.6)
    cg = float(ramp(t, c['sh0'], c['sh1'] - 0.4))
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
    if t0 + dur > c['q2'][0] - 0.5:          # it will still be about when the words come: keep it high
        y0 = max(y0, 0.56)
    ts = t0 + dur * np.array([0.0, 0.36, 0.62, 1.0])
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
# the single mote
# --------------------------------------------------------------------------
def _mote_stays(c):
    """Beside the figure, where the search left it: it stays. When the figure loosens it is
    carried off in the current like the rest."""
    def path(tt):
        q = REST + 0.006 * np.array([math.sin(0.83 * tt), math.sin(1.21 * tt + 1.0), math.sin(0.57 * tt + 2.0)])
        a = tt - c['go'] - 0.25
        if a > 0.0:
            k = float(smooth(a / 2.4))
            q = q + np.array([0.62 * 1.4 * _fint(a / 1.4), -0.10 * k, -0.25 * k])
        return q
    return path


LOOK_A = np.array([-0.95, YF + 0.05, 0.30])     # along the line where the boards were
LOOK_B = np.array([0.75, YF + 0.05, 0.30])
LOOK_C = np.array([0.80, 0.30, 0.70])           # just above the rows, at their right
LOOK_D = np.array([-0.70, 0.34, 0.70])          # the far side of its look across them: it waits here,
LOOK_D2 = np.array([-0.74, 0.37, 0.70])         # drifting a little, clear above the backs (not among them)
LOOK_E = np.array([-0.25, 0.80, -0.10])         # among the blooms


def _mote_looks(c):
    """The mote comes back to look for the stage and for someone in the seats: a smooth
    flight through timed points (cubic Hermite), at rest at both ends. Over the seats it does
    not ride along the backs (it would read as someone sitting there): it rises clear of them,
    looks across the empty rows in one quick arc, and waits just above them until "Only"."""
    ts = np.array([c['k0'], c['k1'], c['k2'], c['k2b'], c['k3'], c['k4']])
    ps = np.array([LOOK_A, LOOK_B, LOOK_C, LOOK_D, LOOK_D2, LOOK_E])
    m = np.zeros_like(ps)
    m[1:-1] = (ps[2:] - ps[:-2]) / (ts[2:] - ts[:-2])[:, None]
    m[3] = 0.0             # the look across ends at rest
    m[4, 0] = 0.0          # it lifts off without a hook, and gently, so the wait does not dip toward the backs
    m[4] *= 0.5

    def path(tt):
        if tt <= ts[0]:
            q = ps[0]
        elif tt >= ts[-1]:
            q = ps[-1]
        else:
            i = int(np.searchsorted(ts, tt, side='right')) - 1
            h = ts[i + 1] - ts[i]
            u = (tt - ts[i]) / h
            u2, u3 = u * u, u * u * u
            q = ((2 * u3 - 3 * u2 + 1) * ps[i] + (u3 - 2 * u2 + u) * h * m[i]
                 + (3 * u2 - 2 * u3) * ps[i + 1] + (u3 - u2) * h * m[i + 1])
        return q + 0.006 * np.array([math.sin(0.83 * tt), math.sin(1.21 * tt + 1.0), math.sin(0.57 * tt + 2.0)])
    return path


def _attribution(fr, t, by, lines, t_last, t1, fade_out):
    """The attribution under a card, drawn as ui.quote draws it (same type, colour, place), but coming
    up with the last line a little sooner than ui.quote brings it, so that a card with little time
    before the next words still holds its attribution long enough to read."""
    if t < t_last or t > t1 + 0.05:
        return
    k = float(ramp(t, t_last + 0.35, t_last + 1.3)) * (1.0 - float(ramp(t, t1 - fade_out, t1)))
    if k <= 0.0:
        return
    size, leading = common.QUOTE, 1.3                    # as the card above it
    n = len(lines.split('\n'))
    a, _ = text.sprite(by, style='label', size=common.LABEL, S=fr.S, tracking=common.LABEL * 0.24, upper=True)
    yb = CARD_Y + (n - 1) / 2.0 * size * leading + 62 + size * 0.35
    fr.sprite(a, 960.0, yb, color=ui.ATTR_COL, opacity=k, dim=0.55 * 0.6)


# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _times(ctx, T)
    cam = _camera(t, c)
    S, th = C['S'], C['th']

    # ---- the figure loosens into a current; the current draws into a sheaf
    _stream(fr, cam, t, c, S)

    # ---- perceptions flaring along the current, in quick succession
    b0 = c['go'] + 0.8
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
            if t < c['th2']:
                # it draws itself on the dark: a mote is all but unseen until it is nearly in place,
                # then comes up quickly, so the lines appear and no dust fills the frame
                # (their unseen flight starts a little before the words, so the first lines show on them)
                Q, k = _arrive(p, t, c['th0'] + dt - 0.5, c['th1'] + 0.5 * dt)
                e = 0.008 + 0.992 * smooth((k - 0.72) / 0.24)
            else:                             # taken away: it lets go into dust, as before
                Q, k, e = motion.gather(p['P'], t, c['th0'] + dt, c['th1'] + 0.5 * dt, c['th2'],
                                        floor_gone if name == 'floor' else c['th3'], seed=seed, spread=1.7,
                                        lift=(0.15, 0.4, 0.0), turbulence=0.65)
                e = e * (1.0 - 0.5 * float(ramp(t, c['th2'] + 0.2, c['th2'] + 1.0)))   # (no haze over the frame)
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
    #      Three runs of them: quiet ones from the moment the theatre goes; at "They are the successive
    #      perceptions only" these come to full strength and a second run joins them, its first on the
    #      words; and a third from "Only the play", its first on the words too.
    #      (first birth, seconds between births, salt, last birth, when the run is at full strength)
    for o0, step, salt, o1, full in ((c['away'] + 0.6, 0.62, 0, c['T'], c['only']),
                                     (c['only'], 1.5, 57, c['onlyplay'] - 0.5, c['only'] - 1.0),
                                     (c['onlyplay'], 1.05, 31, c['T'], c['onlyplay'] - 1.0)):
        for i in range(max(0, int((t - 4.8 - o0) / step)), int((t - o0) / step) + 1):
            tb = o0 + i * step
            if tb > min(o1, c['T'] - 0.2) or t < tb:
                continue
            n = i + salt
            y_lo = mix(0.55, -0.02, float(ramp(tb, c['s2'] + 0.3, c['s3'])))
            r = 0.20 + 0.18 * _frac(n * 0.43)
            pos = np.array([(2 * _frac(n * 0.618 + 0.55) - 1) * 2.05, y_lo + _frac(n * 0.755 + 0.2) * (1.36 - y_lo),
                            (2 * _frac(n * 0.37 + 0.1) - 1) * 0.5 - 0.2])
            vel = np.array([0.06 * (2 * _frac(n * 0.29) - 1), 0.04, 0.0])
            _bloom(fr, cam, t, tb, pos, vel, TINT_ORDER[(n + 3) % 7], n + 5, life=3.0 + 1.6 * _frac(n * 0.53), r=r,
                   m=int(1000 * r / 0.2), gain=0.5 + 0.5 * float(ramp(tb, full, full + 1.0)))

    # ---- no one in the seats
    if c['s0'] < t < c['s3'] + 0.5:
        p = C['seats']
        if t < c['s2']:                       # they draw themselves on the dark, front row first, as the theatre did
            Q, k = _arrive(p, t, c['s0'] - 0.3, c['s1'])
            e = 0.008 + 0.992 * smooth((k - 0.72) / 0.24)
        else:                                 # a quick letting go, so a gentle one: they lift a little and loosen
            Q, k, e = motion.gather(p['P'], t, c['s0'], c['s1'], c['s2'], c['s3'], seed=41, spread=1.2,
                                    lift=(0.03, 0.22, 0.0), flatten=(1.0, 0.5, 0.6), turbulence=0.45)
        fr.points(cam, Q, p['col'], energy=0.5 * p['w'] * e, px=0.55)

    # ---- no stage: a faint trace of the old floor, which comes apart where the mote passes
    if c['ns0'] < t < c['ns1'] + 0.1:
        p = th['floor']
        look = _mote_looks(c)
        mx = max(look(tt)[0] for tt in np.linspace(c['k0'], min(t, c['k2']), 16))   # the furthest it has come
        X = p['P'][:, 0]
        jit = rand(len(X), 61)
        lead = smooth((X - LOOK_A[0] + 0.4) / 0.4)           # the boards from where it sets out
        behind = smooth((t - c['k0'] - 0.6 - 0.45 * (LOOK_A[0] - X) - 0.25 * jit) / 0.6)   # those behind it
        rest = smooth(((t - c['ns1'] + 0.8) / 0.8 - 0.35 * jit) / 0.65)                 # those it never reaches
        passed = smooth((mx - X - 0.2 * jit) / 0.45)           # those it has gone over
        gone = np.maximum(np.maximum(lead * passed, (1.0 - lead) * behind), rest)
        Q = p['P'] + (flow(p['P'] * 2.0, t, speed=0.4, octaves=2, seed=6.0) * 0.2 + np.array([0.0, 0.06, 0.0])) * gone[:, None]
        e = 0.16 * p['w'] * float(ramp(t, c['ns0'], c['ns0'] + 0.5)) * (1.0 - gone ** 1.5)
        fr.points(cam, Q, p['col'], energy=e, px=0.55)

    # ---- the single mote
    alive = 1.0 + 0.12 * math.sin(t * 1.9) + 0.05 * math.sin(t * 4.3 + 1.0)
    #      "If you find more": it comes back beside the figure, alone, and stays; then the current takes it
    g1 = float(ramp(t, c['m0'], c['m0'] + 0.9) * (1.0 - ramp(t, c['go'] + 0.5, c['go'] + 2.7)))
    if g1 > 0.0:
        g1 *= 1.0 + 0.3 * float(pulse(t, c['right'], c['right'] + 1.9, 0.5, 0.9))
        motion.draw_seeker(fr, cam, _mote_stays(c), t, common.SEEK_COL, energy=66.0 * alive, px=2.5, gain=g1)
    #      "He could find no stage, and no one in the seats": it looks, and ends as one more appearance
    g2 = float(ramp(t, c['k0'], c['k0'] + 0.45) * (1.0 - ramp(t, c['k4'] - 0.2, c['k4'] + 1.0)))
    if g2 > 0.0:
        motion.draw_seeker(fr, cam, _mote_looks(c), t, common.SEEK_COL, energy=66.0 * alive, px=2.5, gain=g2)
    #      where it comes to rest a bloom opens round it, the colour of light, and it goes out in that
    _bloom(fr, cam, t, c['k4'] - 0.1, LOOK_E, np.zeros(3), 2, 9, life=3.4, r=0.26, m=1300)

    # ---- the words (lower third), each line on its own words
    ui.quote(fr, t, BUNDLE, c['q1'][0], c['q1b'], cy=CARD_Y, size=common.QUOTE, times=c['q1'], fade_in=CARD_IN,
             fade_out=1.6, attribution=BUNDLE_BY, attr_size=common.LABEL)
    ui.quote(fr, t, MISLEAD, c['q2'][0], c['q2b'], cy=CARD_Y, size=common.QUOTE, times=c['q2'], fade_in=CARD_IN,
             fade_out=1.1)
    _attribution(fr, t, MISLEAD_BY, MISLEAD, c['q2'][1], c['q2b'], 1.1)
    return dict(dust=1.0)
