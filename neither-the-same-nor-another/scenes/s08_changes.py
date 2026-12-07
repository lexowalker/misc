"""8. What changes.

The seated figure, calm. The single mote looks through it once more and
nothing is missing: a patch of pale light still brightens (seeing), ripples
still spread (hearing), two smaller figures gather close (the people you
love), one of them calls and the figure answers (the name).

Then a weight: a dense, dark mass gathers on the shoulders and the figure
bows under it. It is laid down beside the figure, comes undone and rises as
dust. The figure straightens and turns toward gold.

The figure's dust becomes a backgammon board. The dice turn, two checkers
slide to make a point, Hume's sentence sits in the lower third.

The board lets go and the figure returns. The mote draws a chalk line around
it; the line loosens while motes cross it freely. Air flows in at the face
and down into the chest and out again. Fine threads arrive at the head from
far away. The camera eases back: the figure is one denser region in a single
field, tied by threads to other dense regions.

Cues (scene-local defaults in brackets; a missing cue follows the one before
it at the default spacing):
  wc.look [1.5]            "And if you look, and find no owner?"
  wc.nothing [5]           "Nothing has been taken from you."
  wc.seeing [8]            "Seeing goes on."
  wc.hearing [10]          "Hearing goes on."
  wc.love [12]             "The people you love are still loved."
  wc.name [15.5]           "The name still answers when it is called."
  wc.weight [19.5]         "What can fall away is a weight."
  wc.defended [22.5]       "The one who had to be defended."
  wc.same [25]             "The one who had to be the same tomorrow as yesterday."
  wc.burden [29]           "The early texts call it laying the burden down."
  wc.hume [34]             "Hume, for his part, closed his books, went to dinner,"
  wc.backgammon [38.5]     "and played backgammon with his friends."  (quotation on screen)
  wc.backgammon_end [46]   the quotation and the board let go
  wc.line [47.5]           "And the line you drew around yourself"
  wc.convenience [50.5]    "turns out to be a line of convenience."
  wc.breath [53]           "The breath in your chest was, a moment ago, the air of the room."
  wc.words [58]            "Your words were given to you by others."
  wc.leans [62]            "This moment of you leans on everything that is not you."
"""
import math
import numpy as np
import cv2
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, rand3, ramp, pulse, smooth, smoother, mix
from . import common

# ---- words on screen
HUME = "“I dine, I play a game of backgammon,\nI converse, and am merry with my friends.”"
HUME_BY = 'David Hume · Treatise 1.4.7'
QUOTE_CY = 846          # lower third; the board is kept above it

# ---- the single mote: set either to False to leave it out of that beat
SEEKER_LOOKS = True     # "if you look": it passes through the figure once more
SEEKER_DRAWS = True     # "the line you drew": it is the chalk

# ---- colours (all from the house palette)
COL_FIG = Pal.ember
COL_LOVED = mix(Pal.rose, Pal.gold, 0.5)
COL_SEEING = mix(Pal.bone, Pal.gold, 0.12)
COL_HEARING = mix(Pal.dusk, Pal.ice, 0.55)
COL_CALL = mix(Pal.gold, Pal.bone, 0.5)
COL_WEIGHT = mix(Pal.ember, Pal.rose, 0.3) * 0.8
COL_BOARD = Pal.gold
COL_FILL = Pal.ember
COL_CK_A = mix(Pal.gold, Pal.bone, 0.7)       # the pale checkers
COL_CK_B = mix(Pal.ember, Pal.rose, 0.5)      # the red checkers
COL_DICE = Pal.bone
COL_CHALK = Pal.bone
COL_AIR = mix(Pal.ice, Pal.bone, 0.3)
COL_THREAD = mix(Pal.gold, Pal.bone, 0.45)

HEAD = shapes.HEAD_CENTER
HEART = shapes.HEART_CENTER
TGT = np.array([0.0, 0.62, 0.0])

# ---- camera: a slow drift round the figure, from YAW0 at the start to YAW1
# eight seconds after the last cue. Things placed "screen left" or "screen
# right" are set out in camera space (right, up, toward the camera).
YAW0, YAW1 = -0.52, -0.30
YAW_BREATH = -0.36      # about where the camera is for the breath
PULL = 3.8              # how far the camera eases back at the end

# ---- the weight: a boulder of packed motes, lit as a solid thing. It arrives
# with "a weight" and is added to at "defended" and at "the same".
MASS_R = np.array([0.50, 0.38, 0.42])
MASS_GROW = (0.80, 0.12, 0.12)      # its size at first, and what each addition adds
MASS_SHARE = (0.5, 0.25, 0.25)      # how many of its motes come with each
MASS_BASE = 0.26                    # centre to underside, at full size

# ---- the backgammon board, in its own plane (x across, z toward the player, y up)
BW = 0.2                # width of one point
BAR = 0.18
BD = 2.06               # playing depth
BORDER = 0.09
PT_LEN = 0.86
CK_R = 0.079
CK_D = 0.172
BOARD_C = np.array([0.0, 1.07, 0.0])
BOARD_TILT = 0.66       # tipped toward the viewer: seen as if from above
BOARD_YAW = 0.30        # and turned a little, relative to the camera
BOARD_SHIFT = -0.14     # toward screen left, so that it sits centred over the quotation
DIE = 0.2
BOARD_DENSITY = 0.7     # motes in the board, as a fraction of the first drawing (light is kept the same)
PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)],
        4: [(-1, -1), (1, -1), (-1, 1), (1, 1)], 5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)],
        6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
START_A = {24: 2, 13: 5, 8: 3, 6: 5}          # pale checkers: point -> how many
START_B = {1: 2, 12: 5, 17: 3, 19: 5}         # red checkers
MOVES = [((13, 4), (7, 0)), ((8, 2), (7, 1))]   # a six and a one: make the bar point
DICE = [dict(at=(0.56, 0.02), turn=0.25, was=4, now=6), dict(at=(0.93, -0.03), turn=-0.4, was=2, now=1)]

# ---- breath
NOSE = np.array([0.0, 0.94, 0.13])
THROAT = np.array([0.0, 0.74, 0.03])
S_NOSE = 0.5            # fraction of an air mote's path that lies outside the body
TRAVEL = 0.55           # how far along its path one breath carries it
BREATH_PERIOD = 6.0

# ---- everything that is not you: other dense regions, far away. Camera space
# of the final wide view, relative to the figure; all are off screen until then.
REGIONS = core.rot_y(np.array([[-3.6, 2.2, -1.5], [3.7, 2.4, -2.0], [-4.0, -0.2, 0.6], [4.1, 0.2, -0.6],
                               [0.6, 3.1, -3.0], [2.4, -1.9, 1.0], [-2.4, -2.2, -1.2]]), YAW1) + TGT
N_WORDS = 5             # the first five send threads to the head ("your words")

_C = {}


# --------------------------------------------------------------------------
# geometry, built once
# --------------------------------------------------------------------------
def _pt_u(k):
    """Across-board position of point k (1..24, numbered for the near player)."""
    if k <= 6:
        return BAR / 2 + (6 - k) * BW + BW / 2
    if k <= 12:
        return -(BAR / 2 + (k - 7) * BW + BW / 2)
    if k <= 18:
        return -(BAR / 2 + (18 - k) * BW + BW / 2)
    return BAR / 2 + (k - 19) * BW + BW / 2


def _ck(k, j):
    """Board-plane position of the j-th checker (0 at the rail) on point k."""
    sg = 1.0 if k <= 12 else -1.0
    return np.array([_pt_u(k), 0.0, sg * (BD / 2 - (j + 0.5) * CK_D)])


def _dn(n):
    return int(round(n * BOARD_DENSITY))


def _checker(rng, pale):
    """One checker at the origin: a ring, and a second mark so the two sides
    differ in shape as well as in tint."""
    n1, n2, n3 = _dn(520), _dn(260), _dn(220)
    P = [shapes.circle((0, 0, 0), CK_R, n1, rng, axis='y', tube=0.0035)]
    e = [np.full(n1, 1.0)]
    if pale:
        P.append(shapes.circle((0, 0, 0), CK_R * 0.52, n2, rng, axis='y', tube=0.003))
        e.append(np.full(n2, 0.8))
    else:
        P.append(shapes.disk((0, 0, 0), CK_R * 0.9, n3, rng, axis='y'))
        e.append(np.full(n3, 0.3))
    return np.vstack(P), np.concatenate(e) / BOARD_DENSITY


def _build_board():
    rng = np.random.default_rng(830)
    P, col, en = [], [], []

    def add(pts, c, e):
        P.append(pts)
        col.append(np.broadcast_to(c, (len(pts), 3)))
        en.append(np.broadcast_to(np.asarray(e, dtype=np.float64) / BOARD_DENSITY, (len(pts),)))

    hw, hd = BAR / 2 + 6 * BW, BD / 2
    for w, d, n, e in ((hw, hd, 12500, 0.42), (hw + BORDER, hd + BORDER, 15500, 0.6)):
        add(shapes.polyline([(-w, 0, -d), (w, 0, -d), (w, 0, d), (-w, 0, d)], _dn(n), rng, tube=0.004, closed=True),
            COL_BOARD, e)
    for sx in (-1, 1):
        add(shapes.line((sx * BAR / 2, 0, -hd), (sx * BAR / 2, 0, hd), _dn(2900), rng, tube=0.004), COL_BOARD, 0.5)
    for k in range(1, 25):
        sg = 1.0 if k <= 12 else -1.0
        u, base, tip = _pt_u(k), sg * hd, sg * (hd - PT_LEN)
        add(shapes.polyline([(u - BW / 2, 0, base), (u, 0, tip), (u + BW / 2, 0, base)], _dn(1500), rng, tube=0.003),
            COL_BOARD, 0.34)
        if k % 2:       # alternate points are drawn dense
            a, b = rng.random(_dn(1500)), rng.random(_dn(1500))
            s = np.sqrt(a)
            q = (1 - s)[:, None] * np.array([u, 0, tip]) + (s * (1 - b))[:, None] * np.array([u - BW / 2, 0, base]) \
                + (s * b)[:, None] * np.array([u + BW / 2, 0, base])
            add(q, COL_FILL, 0.3)
    moving = [m[0] for m in MOVES]
    for start, c, pale in ((START_A, COL_CK_A, True), (START_B, COL_CK_B, False)):
        for k, cnt in start.items():
            for j in range(cnt):
                if (k, j) in moving:
                    continue
                q, e = _checker(rng, pale)
                add(q + _ck(k, j), c, e * (0.62 if pale else 0.7) * BOARD_DENSITY)     # (_checker has scaled e already)
    P, col, en = np.vstack(P), np.vstack(col), np.concatenate(en)
    tw = 0.55 + 0.9 * rng.random(len(P)) ** 2
    out = dict(P=P, col=col, en=en * tw)
    out['mover'] = _checker(rng, True)

    # a die: the top face is drawn firmly, the rest of the cube lightly
    h = DIE / 2
    c8 = np.array([[x, y, z] for y in (-h, h) for x, z in ((-h, -h), (h, -h), (h, h), (-h, h))])
    Pd, ed = [], []
    for i in range(4):
        j = (i + 1) % 4
        Pd.append(shapes.line(c8[4 + i], c8[4 + j], 330, rng, tube=0.003))
        ed.append(np.full(330, 0.75))
        Pd.append(shapes.line(c8[i], c8[j], 130, rng, tube=0.003))
        ed.append(np.full(130, 0.28))
        Pd.append(shapes.line(c8[i], c8[4 + i], 130, rng, tube=0.003))
        ed.append(np.full(130, 0.28))
    out['die'] = (np.vstack(Pd), np.concatenate(ed))
    pips = {}
    for v, spots in PIPS.items():
        q = [shapes.disk((sx * DIE * 0.27, h, sz * DIE * 0.27), 0.017, 90, rng, axis='y') for sx, sz in spots]
        pips[v] = np.vstack(q)
    out['pips'] = pips
    return out


def _mass_rho(d):
    """Radius of the boulder in direction d (unit vectors): lumps, and a flatter underside."""
    x, y, z = d[:, 0], d[:, 1], d[:, 2]
    lump = (0.16 * np.sin(2.6 * x + 1.3) * np.cos(2.1 * y - 0.4) + 0.12 * np.sin(3.4 * z + 1.8 * x + 0.7)
            + 0.08 * np.cos(4.6 * y + 2.7 * z) + 0.05 * np.sin(7.0 * x - 4.0 * z + 1.0) * np.cos(5.0 * y))
    return (1.0 + lump) * (1.0 - 0.32 * smooth(-y / 0.7))


def _build_mass():
    """The boulder's skin, with true normals of the lumpy surface so that the
    side turned away from the camera can be left dark: it must not look hollow."""
    rng = np.random.default_rng(823)
    n = 46000
    d = rng.standard_normal((n, 3))
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    q = d * _mass_rho(d)[:, None]

    def f(p):
        r = np.linalg.norm(p, axis=1)
        return r - _mass_rho(p / r[:, None])
    N = np.empty_like(q)
    for a in range(3):
        h = np.zeros(3)
        h[a] = 0.01
        N[:, a] = f(q + h) - f(q - h)
    N /= MASS_R
    N /= np.linalg.norm(N, axis=1, keepdims=True)
    depth = 1.0 - 0.1 * rng.random(n) ** 2
    return dict(P=q * depth[:, None] * MASS_R, N=N, part=rng.choice(3, n, p=MASS_SHARE),
                tw=0.55 + 0.9 * rng.random(n) ** 2)


def _build_patch():
    """Light through a window, fallen on a wall: four soft panes, slanted.
    In units of (right, up) of the camera that sees it; placed at draw time."""
    rng = np.random.default_rng(801)
    n = 15000
    u, v = rng.random(n), rng.random(n)

    def pane(a):
        b = np.where(a < 0.5, a / 0.47, (a - 0.53) / 0.47)
        return smooth(np.minimum(b, 1.0 - b) / 0.14)
    soft = pane(u) * pane(v)
    keep = soft > 0.01
    u, v, soft = u[keep], v[keep], soft[keep]
    m = len(u)
    return dict(u=u, v=v, soft=soft, lam=rng.random(m) ** 1.6, tw=0.35 + 2.0 * rng.random(m) ** 3)


def _build_breath():
    rng = np.random.default_rng(850)
    n = 6500
    # the air of the room: one broad, loose stream from screen left that
    # narrows as it nears the face, and comes in at the front
    src = core.rot_y(np.array([[-1.7, 0.22, 0.3]]), YAW_BREATH)[0]
    sag = core.rot_y(np.array([[0.0, -0.44, 0.1]]), YAW_BREATH)[0]
    A = NOSE + src + rng.standard_normal((n, 3)) * np.array([0.4, 0.38, 0.32])
    C1 = NOSE + src * 0.5 + sag + rng.standard_normal((n, 3)) * 0.16
    C2 = NOSE + np.array([0.0, -0.04, 0.16]) + src * 0.06 + rng.standard_normal((n, 3)) * 0.05
    nose = NOSE + rng.standard_normal((n, 3)) * 0.018
    throat = THROAT + rng.standard_normal((n, 3)) * 0.018
    side = np.where(rng.random(n) < 0.5, -1.0, 1.0)
    L = shapes.ball((0, 0, 0), 1.0, n, rng) * np.array([0.078, 0.145, 0.06]) + np.stack(
        [side * 0.092, np.full(n, 0.58), np.full(n, 0.02)], 1)
    return dict(A=A, C1=C1, C2=C2, nose=nose, throat=throat, L=L, a=rng.random(n) * (1.0 - TRAVEL),
                tw=0.5 + rng.random(n) ** 2)


def _breath_at(B, s):
    """Positions of the air motes at path parameter s (0 far in the room,
    S_NOSE at the nostrils, 1 deep in the chest)."""
    u = np.clip(s / S_NOSE, 0.0, 1.0)[:, None]
    room = ((1 - u) ** 3) * B['A'] + 3 * ((1 - u) ** 2) * u * B['C1'] + 3 * (1 - u) * u * u * B['C2'] \
        + (u ** 3) * B['nose']
    v = (np.clip((s - S_NOSE) / (1.0 - S_NOSE), 0.0, 1.0) ** 0.7)[:, None]
    inner = ((1 - v) ** 2) * B['nose'] + 2 * (1 - v) * v * B['throat'] + (v * v) * B['L']
    return np.where(s[:, None] < S_NOSE, room, inner)


def _thread(a, b, bend, n, rng, tube=0.003):
    """A fine curved thread from a to b. Returns (P, s, length), s 0 at a, 1 at b."""
    a, b = np.asarray(a, dtype=np.float64), np.asarray(b, dtype=np.float64)
    d = b - a
    L = np.linalg.norm(d)
    side = np.cross(d / L, (0.0, 0.0, 1.0))
    side /= max(np.linalg.norm(side), 1e-6)
    p1 = a + d * 0.33 + side * (bend * L) + np.array([0.0, 0.0, 0.3 * bend * L])
    p2 = a + d * 0.70 - side * (0.5 * bend * L)
    s = (np.arange(n) + rng.random(n)) / n
    t = s[:, None]
    P = ((1 - t) ** 3) * a + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + (t ** 3) * b
    return P + rng.standard_normal((n, 3)) * tube, s, L


def _build_web():
    rng = np.random.default_rng(860)
    P, S, LEN, kind, delay, ph = [], [], [], [], [], []

    def add(a, b, bend, n, kd, dl):
        p, s, L = _thread(a, b, bend, n, rng)
        P.append(p)
        S.append(s)
        LEN.append(np.full(n, L))
        kind.append(np.full(n, kd))
        delay.append(np.full(n, dl))
        ph.append(np.full(n, rng.random()))

    bends = [0.16, -0.13, -0.10, 0.12, 0.15, 0.1, -0.12]
    for i in range(N_WORDS):            # words: from far away, to the head
        R = REGIONS[i]
        d = (R - HEAD) / np.linalg.norm(R - HEAD)
        add(R, HEAD + d * 0.10 + rng.standard_normal(3) * 0.01, bends[i], 1900, 0, 0.5 * i)
    for i in range(N_WORDS, len(REGIONS)):      # leaning: from the body, out to the rest
        add(np.array([0.0, 0.42, 0.0]) + rng.standard_normal(3) * np.array([0.14, 0.14, 0.05]), REGIONS[i],
            bends[i], 1700, 1, 0.6 * (i - N_WORDS))
    n = len(np.concatenate(S))
    return dict(P=np.vstack(P), s=np.concatenate(S), L=np.concatenate(LEN), kind=np.concatenate(kind),
                delay=np.concatenate(delay), ph=np.concatenate(ph), tw=0.4 + 1.2 * rng.random(n) ** 2)


def _build_field():
    """One continuous field. It thickens round the figure and round each of
    the other regions, and has no edge anywhere."""
    rng = np.random.default_rng(880)
    box = (rng.random((22000, 3)) * 2 - 1) * np.array([8.5, 5.0, 5.5]) + np.array([0.0, 0.7, -3.0])
    near = rng.standard_normal((9000, 3)) * np.array([1.5, 1.1, 1.3]) + np.array([0.0, 0.55, -0.1])
    m = 3600
    R = np.repeat(REGIONS, m, axis=0)
    rad = (0.2 + 0.75 * rng.random(len(R)) ** 1.5)[:, None]
    far = R + rng.standard_normal((len(R), 3)) * rad * np.array([1.0, 0.8, 1.0])
    P = np.vstack([box, near, far])
    n = len(P)
    cool = (rng.random(n) * 0.45)[:, None]
    cool[len(box):] *= 0.4
    col = Pal.gold[None, :] * (1 - cool) + Pal.dusk[None, :] * cool
    warm = (rng.random(n) * 0.6)[:, None]
    warm[:len(box)] = 0.0
    col = col * (1 - warm) + Pal.ember[None, :] * warm
    br = rng.random(n) ** 3
    return dict(P=P, col=col, en=0.1 + 1.5 * br, ph=rng.random(n) * 6.283, n_room=len(box) + len(near))


def _init():
    P, N, tw = common.figure_cloud()
    n = len(P)
    _C['chest'] = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    _C['loose'] = rand3(n, 901) * (rand(n, 902) ** 4 * 1.5)[:, None]
    _C['board'] = _build_board()
    _C['mass'] = _build_mass()
    _C['patch'] = _build_patch()
    _C['breath'] = _build_breath()
    _C['web'] = _build_web()
    _C['field'] = _build_field()
    # motes that will wander across the chalk line: half belong to the body's
    # surface and stray out, half belong to the room and stray in
    d = shapes.figure_sdf(P[:44000])
    idx = np.nonzero(d > -0.012)[0][:13000]
    rng = np.random.default_rng(840)
    m = len(idx)
    room = rng.random(m) < 0.45
    _C['cross'] = dict(idx=idx, room=room, amp=np.where(room, 0.16 + 0.5 * rng.random(m) ** 1.5, 0.05 + 0.34 * rng.random(m) ** 2),
                       om=0.5 + 0.6 * rng.random(m), ph=rng.random(m) * 6.283, tw=0.5 + rng.random(m),
                       col=np.where(room[:, None], mix(Pal.gold, Pal.dusk, 0.35)[None, :], mix(COL_FIG, Pal.gold, 0.7)[None, :]))
    return _C


def _outline(cam):
    """The figure's silhouette as this camera sees it, pushed out a little and
    laid back into the world as a closed curve: the chalk line."""
    key = ('outline',) + tuple(np.round(cam.pos, 3)) + tuple(np.round(cam.target, 3))
    hit = _C.get(key)
    if hit is not None:
        return hit
    P, N, tw = common.figure_cloud()
    sx, sy, z, k = cam.project(P)
    W, H = core.DW, core.DH
    msk = np.zeros((H, W), np.float32)
    msk[np.clip(np.round(sy).astype(int), 0, H - 1), np.clip(np.round(sx).astype(int), 0, W - 1)] = 1.0
    msk = (cv2.GaussianBlur(msk, (0, 0), 3.0) > 0.2).astype(np.uint8)
    depth = float((TGT + np.array([0.0, -0.05, 0.0]) - cam.pos) @ cam.fwd)
    r = int(round(0.034 * cam.f / depth))
    msk = cv2.dilate(msk, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * r + 1, 2 * r + 1)))
    msk = (cv2.GaussianBlur(msk.astype(np.float32), (0, 0), 5.0) > 0.5).astype(np.uint8)
    cnts = cv2.findContours(msk, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)[-2]
    cn = max(cnts, key=cv2.contourArea)[:, 0, :].astype(np.float64) + 0.5
    # smooth the pixel chain, start at the left knee and go up and over the head
    pad = 40
    g = np.exp(-0.5 * (np.arange(-pad, pad + 1) / 9.0) ** 2)
    g /= g.sum()
    cn = np.stack([np.convolve(np.concatenate([cn[-pad:, a], cn[:, a], cn[:pad, a]]), g, mode='valid')
                   for a in (0, 1)], 1)
    i0 = int(np.argmin(cn[:, 0]))
    cn = np.roll(cn, -i0, axis=0)
    if cn[len(cn) // 8, 1] > cn[0, 1]:
        cn = np.roll(cn[::-1], 1, axis=0)
    seg = np.linalg.norm(np.diff(np.vstack([cn, cn[:1]]), axis=0), axis=1)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    K = 1400
    q = np.arange(K) / K * cum[-1]
    x = np.interp(q, cum, np.append(cn[:, 0], cn[0, 0]))
    y = np.interp(q, cum, np.append(cn[:, 1], cn[0, 1]))
    curve = cam.pos + depth * (cam.fwd[None, :] + cam.right[None, :] * ((x - W / 2) / cam.f)[:, None]
                               - cam.up[None, :] * ((y - H / 2) / cam.f)[:, None])
    rng = np.random.default_rng(870)
    n = 15000
    s = np.sort(rng.random(n))
    Pc = _curve_at(curve, s) + rng.standard_normal((n, 3)) * np.where(rng.random(n) < 0.85, 0.0035, 0.013)[:, None]
    hit = dict(curve=curve, P=Pc, s=s, tw=0.45 + 1.1 * rng.random(n) ** 2)
    _C[key] = hit
    return hit


def _curve_at(curve, s):
    K = len(curve)
    f = (np.asarray(s, dtype=np.float64) % 1.0) * K
    i = np.floor(f).astype(int) % K
    w = (f - np.floor(f))[..., None]
    return curve[i] * (1 - w) + curve[(i + 1) % K] * w


# --------------------------------------------------------------------------
# timing: everything from the cues
# --------------------------------------------------------------------------
def _cues(ctx, T):
    g = ctx.cue
    c = {}
    c['look'] = g('wc.look', 1.5)
    c['nothing'] = g('wc.nothing', c['look'] + 3.5)
    c['seeing'] = g('wc.seeing', c['nothing'] + 3.0)
    c['hearing'] = g('wc.hearing', c['seeing'] + 2.0)
    c['love'] = g('wc.love', c['hearing'] + 2.0)
    c['name'] = g('wc.name', c['love'] + 3.5)
    c['weight'] = g('wc.weight', c['name'] + 4.0)
    c['defended'] = g('wc.defended', c['weight'] + 3.0)
    c['same'] = g('wc.same', c['defended'] + 2.5)
    c['burden'] = g('wc.burden', c['same'] + 4.0)
    c['hume'] = g('wc.hume', c['burden'] + 5.0)
    c['bg'] = g('wc.backgammon', c['hume'] + 4.5)
    c['bg_end'] = g('wc.backgammon_end', c['bg'] + 7.5)
    c['line'] = g('wc.line', c['bg_end'] + 1.5)
    c['conv'] = g('wc.convenience', c['line'] + 3.0)
    c['breath'] = g('wc.breath', c['conv'] + 2.5)
    c['words'] = g('wc.words', c['breath'] + 5.0)
    c['leans'] = g('wc.leans', c['words'] + 4.0)

    # the loved ones: formed before the name is called, gone as the weight comes
    c['lv_formed'] = c['love'] + min(3.2, max(1.5, c['name'] - c['love'] - 0.2))
    c['lv_rel'] = max(c['weight'] - 1.3, c['name'] + 1.5)
    # the weight: laid down in the first half of the gap before Hume, then undone
    c['lay'] = min(2.8, max(1.5, 0.5 * (c['hume'] - c['burden'])))
    c['m_rel'] = c['burden'] + c['lay'] + 0.3
    # the board: there when backgammon is named, gone as the figure returns
    c['b_in'] = c['hume'] - 0.4
    c['b_formed'] = min(c['hume'] + 4.2, max(c['hume'] + 2.0, c['bg'] - 0.3))
    c['m_gone'] = max(c['m_rel'] + 2.0, min(c['m_rel'] + 4.4, c['b_formed']))
    c['b_rel'] = c['bg_end'] - 0.3
    c['b_gone'] = c['b_rel'] + 2.4
    c['f_rel'] = c['hume'] - 0.3
    c['f_back'] = max(c['bg_end'] - 1.0, c['hume'] + 2.0)       # not behind the quotation while it can be read
    c['f_gone'] = min(c['hume'] + 3.6, c['f_back'])
    c['f_formed'] = max(c['line'] + 0.3, c['f_back'] + 2.0)
    # the chalk line: drawn before "convenience", loose before the breath is under way
    c['draw0'] = c['line'] + 0.1
    c['draw'] = min(3.0, max(1.2, c['conv'] - c['line'] - 0.5))
    c['ch_gone'] = max(c['conv'] + 2.0, min(c['conv'] + 3.6, c['breath'] + 1.5))
    # the end: the camera eases back, and everything lets go
    c['pull'] = min(8.0, max(4.5, T - c['leans'] - 2.5))
    c['out'] = max(T - 2.6, c['leans'] + 3.0)
    return c


def _yaw(t, c):
    return YAW0 + (YAW1 - YAW0) * t / (c['leans'] + 8.0)


def _camera(t, c):
    u = min(max(t / (c['leans'] + 8.0), 0.0), 1.0)
    back = float(smoother((t - (c['leans'] - 0.5)) / c['pull']))
    up = 0.10 * float(ramp(t, c['weight'] - 1.0, c['weight'] + 3.0) * (1.0 - ramp(t, c['burden'] + 1.0, c['hume'])))
    tgt = TGT + np.array([0.0, up, 0.0])
    dist = 4.6 - 0.25 * u + PULL * back
    return Camera(pos=orbit(tgt, dist, _yaw(t, c), 0.07), target=tgt, fov=35, aperture=0.012), back


def _lit(N, cam_pos, P, **kw):
    """shapes.lit, guarded: where a normal points exactly at the camera its
    rim term can round to a negative number raised to a power."""
    with np.errstate(invalid='ignore'):
        return np.nan_to_num(shapes.lit(N, cam_pos, P, **kw), nan=0.1)


def _thin(en, a):
    """Loose dust, or a thing far away, looks the same with half the motes.
    a 0..1 hands the light of every second mote to its neighbour; at 1 the
    emptied ones are dropped. Returns (energy, which motes to draw)."""
    if a <= 0.0:
        return en, slice(None)
    ev = np.arange(len(en)) % 2 == 0
    return en * np.where(ev, 1.0 + a, 1.0 - a), (ev if a >= 1.0 else slice(None))


def _breath(t, c):
    """0..1, an in-breath beginning exactly at wc.breath."""
    return motion.breathe(t - c['breath'] + 100 * BREATH_PERIOD, period=BREATH_PERIOD)


def _press(t, c):
    """How hard the weight bears down, 0..1: it arrives, then is added to twice."""
    return float(0.5 * ramp(t, c['weight'] + 0.6, c['weight'] + 2.8) + 0.25 * ramp(t, c['defended'] + 0.4, c['defended'] + 2.2)
                 + 0.25 * ramp(t, c['same'] + 0.4, c['same'] + 2.2))


# --------------------------------------------------------------------------
# the figure
# --------------------------------------------------------------------------
def _bowed(P, N, amt):
    """Lean the upper body forward from the hips and let the head hang."""
    y = P[:, 1]
    w2 = smooth((y - 0.80) / 0.10)               # the head, about the base of the neck
    a2 = 0.55 * amt * w2
    c2, s2 = np.cos(a2), np.sin(a2)
    yy, zz = y - 0.82, P[:, 2] + 0.01
    y1 = 0.82 + yy * c2 - zz * s2
    z1 = -0.01 + yy * s2 + zz * c2
    w = smooth((y - 0.26) / 0.60)                # the trunk, about the hips
    a1 = 0.48 * amt * w
    c1, s1 = np.cos(a1), np.sin(a1)
    yy, zz = y1 - 0.24, z1 + 0.03
    Q = np.empty_like(P)
    Q[:, 0] = P[:, 0] * (1.0 - 0.06 * amt * w)   # the shoulders draw in
    Q[:, 1] = 0.24 + yy * c1 - zz * s1 - 0.05 * amt * w
    Q[:, 2] = -0.03 + yy * s1 + zz * c1
    a = a1 + a2
    ca, sa = np.cos(a), np.sin(a)
    M = np.empty_like(N)
    M[:, 0] = N[:, 0]
    M[:, 1] = N[:, 1] * ca - N[:, 2] * sa
    M[:, 2] = N[:, 1] * sa + N[:, 2] * ca
    return Q, M


def _figure(fr, cam, t, c, back):
    P, N, tw = common.figure_cloud()
    b = _breath(t, c)
    deep = float(ramp(t, c['breath'] - 1.0, c['breath'] + 1.5))
    Pb = P + N * (_C['chest'] * (0.006 + 0.008 * deep) * b)[:, None]
    Nb = N
    bow = _press(t, c) * (1.0 - float(smoother((t - c['burden'] - 0.2) / c['lay'])))
    if bow > 1e-3:
        Pb, Nb = _bowed(Pb, N, bow)
    if t < c['f_back']:     # it sits through the first half, and becomes the board
        Q, k, e = motion.gather(Pb, t, -3.0, 2.5, c['f_rel'], c['f_gone'], seed=7, spread=1.8, lift=(0.0, 0.5, 0.0))
    else:                   # it returns as the board lets go, and lets go itself at the end
        Q, k, e = motion.gather(Pb, t, c['f_back'], c['f_formed'], c['out'], c['out'] + 3.8, seed=8, spread=1.8)
    loose = float(ramp(t, c['conv'], c['conv'] + 5.0)) * 0.2 + 0.7 * back
    if loose > 0:           # its edge stops being an edge
        Q = Q + _C['loose'] * loose
    Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.005
    L = _lit(Nb, cam.pos, Pb)
    # under the weight it is dull; with the burden down it turns toward gold
    gold = float(ramp(t, c['burden'] + 0.4, c['burden'] + 0.4 + c['lay'] + 1.5))
    answer = float(pulse(t, c['name'] + 1.0, c['name'] + 3.8, 0.7, 1.8))
    level = (1.0 - 0.25 * bow + 0.15 * gold + 0.3 * answer) * (4.6 / (4.6 + PULL * back)) ** 1.4
    col = mix(COL_FIG, Pal.gold, 0.7 * gold + 0.2 * answer)
    a = float(ramp(back, 0.15, 0.7))                # far away,
    if t < c['f_back']:                             # or let go into the board's dust
        a = max(a, float(ramp(t, c['f_rel'] + 0.8, c['f_rel'] + 2.0)))
    en, keep = _thin(0.15 * tw * L * e * level, a)
    fr.points(cam, Q[keep], col, energy=en[keep], px=0.55)


LOVED_AT = 0.96         # how far to screen left and right the loved ones sit
LOVED_SCALE = 0.78
LOVED_TURN = 0.45


def _loved_at(c, side):
    return _camera(c['love'], c)[0].right * (side * LOVED_AT) + np.array([0.0, 0.0, 0.04])


def _loved(fr, cam, t, c):
    """Two smaller figures, close on either side, turned a little inward."""
    if t < c['love'] - 0.5 or t > c['lv_rel'] + 3.6:
        return
    P, N, tw = common.figure_cloud(42000)
    t_in = c['love'] - 0.4
    span = c['lv_formed'] - t_in
    thin = float(max(1.0 - ramp(t, t_in + 0.4 * span, t_in + 0.6 * span), ramp(t, c['lv_rel'] + 0.2, c['lv_rel'] + 1.2)))
    for side, seed in ((-1.0, 3), (1.0, 4)):
        b = motion.breathe(t, period=6.5, phase=2.0 + side)
        Pr = P * np.array([1.0, 1.0 + 0.004 * b, 1.0])
        Pr = core.rot_y(Pr, -side * LOVED_TURN) * LOVED_SCALE + _loved_at(c, side)
        Nr = core.rot_y(N, -side * LOVED_TURN)
        Q, k, e = motion.gather(Pr, t, t_in, c['lv_formed'], c['lv_rel'], c['lv_rel'] + 3.5, seed=seed,
                                spread=1.5, lift=(side * 0.5, 0.45, 0.0))
        Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=float(seed)) * 0.005
        L = _lit(Nr, cam.pos, Pr, key=(-0.5 * side, 0.8, 0.6))
        en, keep = _thin(0.15 * (common.FIG_N / len(P)) * 0.62 * tw * L * e, thin)
        fr.points(cam, Q[keep], COL_LOVED, energy=en[keep], px=0.55)


# --------------------------------------------------------------------------
# the beats
# --------------------------------------------------------------------------
def _look(fr, cam, t, c):
    """The mote goes through once more. Nothing is missing."""
    if not SEEKER_LOOKS:
        return
    d = max(c['nothing'] - c['look'], 1.0)
    path = motion.Path([(c['look'] - 0.8, np.array([1.35, 0.9, 1.3])), (c['look'] + 0.45 * d, np.array([0.03, 0.66, 0.2])),
                        (c['look'] + 0.75 * d, HEAD + np.array([0.0, -0.02, 0.06])),
                        (c['nothing'] + 0.2, np.array([-0.06, 0.4, 0.12])), (c['nothing'] + 1.6, HEART + np.array([0, 0, 0.08]))],
                       glide=1.4, wobble=0.012)
    g = float(pulse(t, c['look'] - 0.8, max(c['seeing'] - 0.2, c['nothing'] + 2.2), 1.2, 1.4))
    motion.draw_seeker(fr, cam, path, t, common.SEEK_COL, energy=55.0, px=2.3, gain=g)


def _seeing(fr, cam, t, c):
    """A slanted patch of pale light, with the shaft that carries it."""
    t1 = min(c['seeing'] + 6.0, max(c['love'] + 1.2, c['seeing'] + 2.6))
    k = float(pulse(t, c['seeing'] - 0.5, t1, 1.4, min(2.2, 0.5 * (t1 - c['seeing']))))
    if k <= 0:
        return
    A = _C['patch']
    cs = _camera(c['seeing'], c)[0]
    R, U = cs.right, cs.up
    o = TGT + R * -2.12 + U * -0.2 - cs.fwd * 0.3
    P = o + A['u'][:, None] * (R * 0.9) + A['v'][:, None] * (R * 0.4 + U * 0.98)
    P = P + flow(P * 2.0, t, speed=0.3, octaves=2, seed=2.0) * 0.012
    sh = motion.shimmer(len(P), t, seed=41, rate=1.0, depth=0.7)
    lit = k * A['soft'] * (0.5 + 0.5 * A['v'])
    g = slice(0, None, 3)
    fr.points(cam, P[g], COL_SEEING, energy=1.8 * lit[g], px=2.2, kind=0)         # the soft light itself
    fr.points(cam, P, COL_SEEING, energy=0.4 * lit * A['tw'] * sh, px=0.6)        # dust turning in it
    # the shaft: the same motes strung back along the light, thinning
    beam = R * -0.42 + U * 0.8 - cs.fwd * 0.3
    m = slice(0, 7000)
    lam = A['lam'][m]
    fr.points(cam, P[m] + lam[:, None] * beam * 1.3, COL_SEEING, energy=0.4 * lit[m] * (1.0 - lam) ** 1.3 * sh[m],
              px=1.3, kind=0)


def _rings(fr, cam, t, center, R, U, t0, count, gap, life, rmax, col, energy, seed, toward=None, half=3.1416):
    """Rings spreading from a point in the plane (R, U). With `toward` (an
    angle in that plane) only an arc of half-width `half` is drawn: a call."""
    for j in range(count):
        a = (t - t0 - j * gap) / life
        if a <= 0.0 or a >= 1.0:
            continue
        n = 1500 if toward is None else 600
        w = rand(n, seed + j, 's')
        ang = w * half + (toward or 0.0)
        r = rmax * a ** 0.8 + rand(n, seed + 20 + j, 'n') * 0.005
        P = center + (R[None, :] * np.cos(ang)[:, None] + U[None, :] * np.sin(ang)[:, None]) * r[:, None]
        soft = 1.0 if toward is None else (1.0 - w * w) ** 0.7
        fr.points(cam, P, col, energy=energy * soft * (1.0 - a) ** 1.6 * float(ramp(a, 0.0, 0.12)), px=0.6)


def _hearing(fr, cam, t, c):
    """Ripples spreading from a point."""
    gap = 0.55
    count = int(min(9, max(4, round((c['love'] - c['hearing'] + 0.8) / gap))))     # they go on until love is named
    last = c['hearing'] + (count - 1) * gap
    if t < c['hearing'] - 0.5 or t > last + 2.7:
        return
    cs = _camera(c['hearing'], c)[0]
    o = TGT + cs.right * 1.62 + cs.up * 0.5
    _rings(fr, cam, t, o, cs.right, cs.up, c['hearing'], count, gap, 2.6, 0.76, COL_HEARING, 0.95, 300)
    k = float(pulse(t, c['hearing'] - 0.2, last + 1.4, 0.3, 1.6))
    beat = 0.6 + 0.4 * math.cos((t - c['hearing']) / gap * 6.2832)
    fr.points(cam, o[None, :] + rand3(160, 330) * 0.012, COL_HEARING, energy=1.2 * k * beat, px=0.8)


def _name(fr, cam, t, c):
    """One of the loved ones calls; the figure answers."""
    if t < c['name'] - 0.2 or t > c['name'] + 5.0:
        return
    cs = _camera(c['name'], c)[0]
    R, U = cs.right, cs.up
    caller = _loved_at(c, 1.0) + core.rot_y(HEAD[None, :], -LOVED_TURN)[0] * LOVED_SCALE
    caller = caller + (HEAD - caller) * 0.12
    d = HEAD - caller
    ang = math.atan2(float(d @ U), float(d @ R))
    reach = 0.8 * float(np.linalg.norm(d))
    _rings(fr, cam, t, caller, R, U, c['name'], 3, 0.4, 1.6, reach, COL_CALL, 1.1, 340, toward=ang, half=0.6)
    _rings(fr, cam, t, HEAD - d * 0.12, R, U, c['name'] + 1.5, 2, 0.45, 1.7, reach, Pal.bone, 1.0, 350,
           toward=ang + math.pi, half=0.6)


def _weight(fr, cam, t, c):
    if t < c['weight'] - 0.9 or t > c['m_gone']:
        return
    M = _C['mass']
    press = _press(t, c)
    arrive = 1.0 - float(ramp(t, c['weight'] - 0.5, c['weight'] + 2.2))
    size = MASS_GROW[0] + MASS_GROW[1] * float(ramp(t, c['defended'], c['defended'] + 2.0)) \
        + MASS_GROW[2] * float(ramp(t, c['same'], c['same'] + 2.0))
    # on the shoulders, behind the bowed head; it follows the back down
    p0 = np.array([0.0, 1.07 + MASS_BASE * size - 0.30 * press + 0.3 * arrive, -0.07 + 0.12 * press])
    # laid down: up off the shoulders, across, and slowly to the ground at screen right
    rest = _camera(c['burden'], c)[0].right * 1.25 + np.array([0.0, MASS_BASE * size, 0.05])
    m = float(smoother((t - c['burden']) / c['lay']))
    p1, p2 = 0.4 * rest + np.array([0.0, 1.38, 0.0]), rest + np.array([0.0, 0.85, 0.0])
    C = ((1 - m) ** 3) * p0 + 3 * ((1 - m) ** 2) * m * p1 + 3 * (1 - m) * m * m * p2 + (m ** 3) * rest
    P = M['P'] * size + C
    P = P + flow(P * 2.5, t, speed=0.16, octaves=2, seed=4.0) * 0.006
    # lit from above and in front; the far side dark
    V = cam.pos - P
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    nv = (M['N'] * V).sum(1)
    key = np.array([-0.45, 0.8, 0.4])
    lam = np.clip(M['N'] @ (key / np.linalg.norm(key)), 0.0, 1.0)
    L = smooth(nv / 0.35 + 0.15) * (0.07 + 1.0 * lam ** 1.4 + 0.3 * (1.0 - np.clip(nv, 0, 1)) ** 3)
    thin = float(ramp(t, c['m_rel'] + 0.3, max(c['m_rel'] + 0.8, min(c['m_rel'] + 1.5, c['b_in']))))
    for i, t_in in enumerate((c['weight'], c['defended'], c['same'])):     # more of it arrives each time it is named
        if t < t_in - 0.9:
            continue
        sel = M['part'] == i
        Q, k, e = motion.gather(P[sel], t, t_in - 0.9, t_in + 2.0, c['m_rel'], c['m_gone'], seed=61 + i, spread=1.4,
                                lift=(0.15, 1.2, 0.0), flatten=(1.0, 0.6, 1.0), turbulence=1.3)
        lit = L[sel] * k + 0.45 * (1.0 - k)         # loose dust is not shaded
        en, keep = _thin(0.62 * M['tw'][sel] * lit * e, thin)
        fr.points(cam, Q[keep], COL_WEIGHT, energy=en[keep], px=(0.55 + 0.5 * k)[keep], kind=0)


def _board(fr, cam, t, c):
    if t < c['b_in'] or t > c['b_gone']:
        return
    B = _C['board']
    yaw = BOARD_YAW + _yaw(c['bg'], c)
    at = BOARD_C + _camera(c['bg'], c)[0].right * BOARD_SHIFT

    def place(P):
        return core.rot_y(core.rot_x(P, BOARD_TILT), yaw) + at

    def arrive(P, seed):
        return motion.gather(P, t, c['b_in'], c['b_formed'], c['b_rel'], c['b_gone'], seed=seed, spread=1.7)

    Q, k, e = arrive(place(B['P']), 31)
    Q = Q + flow(Q * 3.0, t, speed=0.4, octaves=2, seed=1.0) * 0.005
    fr.points(cam, Q, B['col'], energy=B['en'] * e, px=0.55)

    span = max(c['bg_end'] - c['bg'], 2.0)
    # the dice turn
    Pd, ed = B['die']
    t_roll, d_roll = c['bg'] + 0.10 * span, min(1.4, 0.2 * span)
    for i, D in enumerate(DICE):
        u = float(np.clip((t - t_roll - 0.12 * i) / d_roll, 0.0, 1.0))
        hop = 0.42 * math.sin(math.pi * u) ** 1.2
        v = float(smoother(u))

        def tumble(P):
            P = core.rot_y(core.rot_x(P, 2 * math.pi * v), D['turn'] - 1.9 * (1.0 - v))
            return place(P + np.array([D['at'][0], DIE / 2 + hop, D['at'][1]]))
        Q, k, e = arrive(tumble(Pd), 33 + i)
        fr.points(cam, Q, COL_DICE, energy=0.5 * ed * e, px=0.55)
        for face, w in ((D['was'], 1.0 - float(ramp(u, 0.0, 0.3))), (D['now'], float(ramp(u, 0.72, 1.0)))):
            if w > 0:
                Q, k, e = arrive(tumble(B['pips'][face]), 36 + i)
                fr.points(cam, Q, COL_DICE, energy=0.45 * w * e, px=0.6)
    # two checkers slide to make a point
    Pm, em = B['mover']
    for i, ((k0, j0), (k1, j1)) in enumerate(MOVES):
        a, b = _ck(k0, j0), _ck(k1, j1)
        t0 = c['bg'] + (0.33 + 0.27 * i) * span
        dur = min(1.7 - 0.5 * i, 0.2 * span)
        u = float(np.clip((t - t0) / dur, 0.0, 1.0))
        v = float(smoother(u))
        # a long slide goes by way of the middle of the board
        mid = np.array([a[0] * 0.35 + b[0] * 0.65, 0.0, 0.12 * a[2] + 0.12 * b[2]]) if i == 0 else 0.5 * (a + b)
        q = ((1 - v) ** 2) * a + 2 * (1 - v) * v * mid + v * v * b
        q = q + np.array([0.0, 0.05 * math.sin(math.pi * u), 0.0])
        hot = math.sin(math.pi * u) ** 0.7
        Q, k, e = arrive(place(Pm + q), 40 + i)
        fr.points(cam, Q, mix(COL_CK_A, Pal.bone, 0.6 * hot), energy=0.62 * (1.0 + 1.2 * hot) * em * e, px=0.55)

    ui.quote(fr, t, HUME, c['bg'], c['bg_end'], cy=QUOTE_CY, size=common.QUOTE, stagger=min(1.9, 0.25 * span),
             fade_out=min(1.4, 0.3 * span), attribution=HUME_BY, attr_size=common.LABEL, attr_gap=54)


def _chalk(fr, cam, t, c):
    """The line you drew around yourself, and what becomes of it."""
    if t < c['draw0'] - 1.2 or t > c['ch_gone'] + 0.2:
        return
    O = _outline(_camera(c['line'], c)[0])
    t0, dur = c['draw0'], c['draw']

    def prog(tt):
        return float(smoother((tt - t0) / dur))
    p = prog(t)
    if p > 0:
        Q, k, e = motion.gather(O['P'], t, -50.0, -40.0, c['conv'], c['ch_gone'], seed=71, spread=0.9,
                                lift=(0.25, 0.1, 0.0), turbulence=1.2)
        drawn = np.clip((p * 1.004 - O['s']) / 0.006, 0.0, 1.0)
        fresh = 1.0 + 1.5 * np.exp(-np.maximum(p - O['s'], 0.0) / 0.03) * (1.0 - float(ramp(t, t0 + dur, t0 + dur + 0.6)))
        fr.points(cam, Q, COL_CHALK, energy=0.2 * O['tw'] * drawn * fresh * e, px=0.55)
    if SEEKER_DRAWS:
        start = O['curve'][0]

        def pen(tt):    # out from the heart, once round, and still
            w = float(smoother((tt - (t0 - 1.0)) / 1.0))
            return (HEART + np.array([0.0, 0.0, 0.1])) * (1.0 - w) + (_curve_at(O['curve'], prog(tt)) if tt > t0 else start) * w
        g = float(pulse(t, t0 - 1.0, t0 + dur + 1.0, 0.6, 0.9))
        motion.draw_seeker(fr, cam, pen, t, common.SEEK_COL, energy=50.0, px=2.3, trail=0.5, gain=g)


def _crossing(fr, cam, t, c, fin):
    """Motes of the body's surface wander out across where the line was, and
    motes of the room wander in. There was never anything there to stop them."""
    k = float(ramp(t, c['conv'] - 0.4, c['conv'] + 2.6)) * fin
    if k <= 0 or t < c['f_back']:
        return
    X = _C['cross']
    P, N, tw = common.figure_cloud()
    P, N = P[X['idx']], N[X['idx']]
    d = X['amp'] * (np.where(X['room'], 0.42, 0.3) + np.sin(X['om'] * (t - c['conv']) + X['ph'])) * k
    Q = P + N * d[:, None] + flow(P * 2.0, t, speed=0.3, octaves=2, seed=6.0) * (0.06 * k)
    away = np.clip(np.abs(d) / 0.07, 0.0, 1.0)
    fr.points(cam, Q, X['col'], energy=0.26 * k * X['tw'] * (0.3 + 0.7 * away), px=0.55)


def _air(fr, cam, t, c, back, fin):
    """The air of the room goes in at the face, down into the chest, and out."""
    k = float(ramp(t, c['breath'] - 0.6, c['breath'] + 1.2)) * fin * (1.0 - 0.7 * back)
    if k <= 0:
        return
    B = _C['breath']
    s = B['a'] + TRAVEL * _breath(t, c)
    P = _breath_at(B, s)
    out = s < S_NOSE
    u = np.clip(s / S_NOSE, 0.0, 1.0)
    P = P + flow(P * 1.1, t, speed=0.3, octaves=2, seed=8.0) * np.where(out, 0.012 + 0.2 * (1.0 - u) ** 1.3, 0.005)[:, None]
    v = np.clip((s - S_NOSE) / (1.0 - S_NOSE), 0.0, 1.0)
    en = np.where(out, (0.12 + 0.3 * np.sin(np.pi * u) ** 0.7) * (1.0 - 0.72 * u * u), 0.07 + 0.36 * v ** 1.2)
    fr.points(cam, P, COL_AIR, energy=en * k * B['tw'], px=0.6)


def _web(fr, cam, t, c, fin):
    """Threads: words arriving at the head, and then everything it leans on."""
    if t < c['words'] - 0.6:
        return
    Wb = _C['web']
    s, dl = Wb['s'], Wb['delay']
    words = Wb['kind'] == 0
    pw = 0.3 + 0.7 * smoother((t - (c['words'] - 0.3) - dl) / 3.0)        # the far end is off screen: start part way
    pl = smoother((t - c['leans'] - dl) / 4.0)
    vis = np.where(words, np.clip((pw - s) / 0.02, 0, 1) * (pw > 0.3001) * np.clip((1.0 - s) / 0.03, 0, 1),
                   np.clip((pl - s) / 0.03, 0, 1) * np.clip(s / 0.05, 0, 1))
    lam = 1.3
    bead = np.exp(-(((s * Wb['L'] / lam - np.where(words, 0.45, -0.45) * t / lam + Wb['ph']) % 1.0 - 0.5) / 0.045) ** 2)
    en = (0.085 + 0.7 * bead) * vis * Wb['tw'] * fin
    fr.points(cam, Wb['P'], COL_THREAD, energy=en, px=0.6)


def _field(fr, cam, t, c, fin):
    """The one field: faint as soon as the line loosens, plain as the camera eases back."""
    F = _C['field']
    k = (0.3 * float(ramp(t, c['conv'], c['conv'] + 4.0)) + 0.7 * float(ramp(t, c['leans'] - 1.0, c['leans'] + 4.0))) * fin
    kr = float(ramp(t, c['words'] - 1.0, c['words'] + 2.5)) * fin
    if k <= 0:
        return
    m = len(F['P']) if kr > 0 else F['n_room']      # the other regions come up with the threads
    P = F['P'][:m] + np.array([0.03, 0.012, 0.0]) * (t - c['leans'])
    P = P + flow(P * 0.3, t, speed=0.12, octaves=2, seed=5.0) * 0.3
    tw = 0.55 + 0.45 * np.sin(t * 0.5 + F['ph'][:m])
    lev = np.where(np.arange(m) < F['n_room'], k, 0.8 * kr)
    fr.points(cam, P, F['col'][:m], energy=F['en'][:m] * tw * lev, px=0.6, max_px=22.0)


# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    if not _C:
        _init()
    c = _cues(ctx, T)
    cam, back = _camera(t, c)
    fin = 1.0 - float(ramp(t, c['out'], c['out'] + 3.4))

    if t < c['f_gone'] or t >= c['f_back']:
        _figure(fr, cam, t, c, back)
    _look(fr, cam, t, c)
    _seeing(fr, cam, t, c)
    _hearing(fr, cam, t, c)
    _loved(fr, cam, t, c)
    _name(fr, cam, t, c)
    _weight(fr, cam, t, c)
    _board(fr, cam, t, c)
    _chalk(fr, cam, t, c)
    _crossing(fr, cam, t, c, fin)
    _air(fr, cam, t, c, back, fin)
    _web(fr, cam, t, c, fin)
    _field(fr, cam, t, c, fin)
    return dict(dust=1.0)
