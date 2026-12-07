"""8. What changes.

The seated figure, calm. The single mote looks through it once more and
nothing is missing: the figure warms, whole; a patch of pale light still
brightens (seeing), ripples still spread (hearing), two smaller figures
gather close (the people you love), one of them calls and the figure answers
(the name). In the pause that follows the light on the two eases down to a
low glow. They stay where they are, seated and breathing, to the end.

Then a weight: a dense, dark mass gathers on the shoulders and the figure
bows under it; more is added, twice, and the camera eases back. At "the five
heaps" its five packed parts begin to show; named a burden, they take their
colours. At "laid down" it is lifted off, carried over and set on the ground
beyond the one at the right, where it comes undone and rises as dust. The
figure straightens and turns toward gold. It is whole throughout: what goes
is the weight.

Hume: the camera rises slowly, until it looks down on the figure as on a
table, and half of the gold goes out of the figure ("no such release ... left
him low"). At "what rescued him" the light comes back to the two and they
come round to sit at either end of where the board will be; the gold
returns. With the quotation a backgammon board forms in front of the three;
the dice turn and two checkers slide to make a point, and Hume's sentence
sits in the lower third. At the end the board lets go, the words fade, and
the light goes down on three people still sitting together.

Cues (scene-local defaults in brackets; a missing cue follows the one before
it at the default spacing):
  wc.look [2]              "And if you look, and find no owner?"
  wc.nothing [5.7]         "Nothing has been taken from you."
  wc.seeing [8.4]          "Seeing goes on."
  wc.hearing [10.1]        "Hearing goes on."
  wc.love [12.4]           "The people you love are still loved."
  wc.name [15.7]           "Your name still answers when it is called, and your promises still bind."
  wc.weight [22.6]         "What can fall away is a weight."
  wc.defended [25.8]       "The effort of defending a self."
  wc.same [28.3]           "The effort of staying the same tomorrow as yesterday."
  wc.burden [36.7]         "(The Buddha called the five heaps, held as me and mine,) a burden."
  wc.laid [41.7]           "(And when craving ends,) it is laid down."
  wc.hume [45.5]           "Hume claimed no such release. ... what rescued him was not more reasoning, but dinner."
  wc.backgammon [55.3]     the quotation, spoken and on screen
  wc.backgammon_end [65.6] five seconds after the quotation: the board lets go
Four moments have no cue of their own and are placed as fractions of the cue
interval they fall in (measured from the recording): FIVE_AT, FRIENDS_AT,
LINE2_AT and MERRY_AT.
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, rand3, ramp, pulse, smooth, smoother, mix
from . import common

# ---- words on screen. Hume's sentence runs on after "friends" (a semicolon
# follows), so the quotation closes without a full stop.
HUME = "“I dine, I play a game of backgammon,\nI converse, and am merry with my friends”"
HUME_BY = 'David Hume · A Treatise of Human Nature, 1739'
QUOTE_CY = 856          # lower third; the table is kept above it
Q_FADE_IN = 0.8
Q_FADE_OUT = 1.1
Q_READ = 2.5 + 0.3 * 16 + 0.2   # seconds the whole card stays at full strength (16 words, and a little over)

# ---- the single mote: set to False to leave it out of the opening
SEEKER_LOOKS = True     # "if you look": it passes through the figure once more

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

HEAD = shapes.HEAD_CENTER
HEART = shapes.HEART_CENTER
TGT = np.array([0.0, 0.62, 0.0])

# ---- camera. Until Hume: a slow drift round the figure, from YAW0 to YAW_H,
# level with its chest. Things placed "screen left" or "screen right" in that
# part are set out in camera space (right, up, toward the camera). From
# wc.hume it rises and eases back to the table view, and comes to rest there
# as the quotation begins.
YAW0, YAW_H, YAW1 = -0.52, -0.40, -0.22
DIST0 = 4.6
PULL = 1.15             # while the weight is carried the camera eases back this far: room to set it down
PITCH0 = 0.07
TABLE_PITCH = 0.50
TABLE_DIST = 6.45
TABLE_TGT = np.array([-0.02, -0.26, 1.25])
APERTURE0, TABLE_APERTURE = 0.012, 0.004

# ---- the weight: a boulder of packed motes, lit as a solid thing. It arrives
# with "a weight" and is added to at "defending" and at "the same".
MASS_R = np.array([0.50, 0.38, 0.42])
MASS_GROW = (0.80, 0.12, 0.12)      # its size at first, and what each addition adds
MASS_SHARE = (0.5, 0.25, 0.25)      # how many of its motes come with each
MASS_BASE = 0.26                    # centre to underside, at full size
STRAIN, STRAIN_PERIOD = 0.07, 4.4    # the effort of carrying it: how far the back gives, and how often
FIVE_MIX = 0.66                     # how far it takes the five heaps' colours at "a burden"
FIVE_AT = 0.65                      # "the five heaps": fraction of wc.same .. wc.burden; its five parts begin to show
MASS_REST = 2.05                    # where it is set down: this far to screen right, beyond the one who sits there

# ---- the table: the figure stays where it has been all along; the board
# lies on the ground in front of it and a friend sits at either end.
BS = 0.9                # world units per board unit
BOARD_AT = np.array([0.0, 0.03, 1.66])
FRIEND_X = 1.82         # how far to either side of the board's middle the friends sit
FRIEND_Z = 1.52
FRIEND_SCALE = 0.86
FRIEND_TURN = {-1.0: 0.75, 1.0: 0.40}     # they face the board, turned this far toward the viewer (left, right)
FRIEND_N = 42000
LOVED_LOW = 0.25        # the light left on the two while the weight is carried
FRIENDS_AT = 0.575      # "and what rescued him": fraction of wc.hume .. wc.backgammon
LINE2_AT = 0.262        # "I converse": fraction of wc.backgammon .. wc.backgammon_end
MERRY_AT = 0.355        # "and am merry with my friends"

# ---- the backgammon board, in its own plane (x across, z toward the near player, y up)
BW = 0.2                # width of one point
BAR = 0.18
BD = 2.06               # playing depth
BORDER = 0.09
PT_LEN = 0.86
CK_R = 0.079
CK_D = 0.172
DIE = 0.2
BOARD_DENSITY = 0.55    # motes in the board, as a fraction of the first drawing (light is kept the same)
BOARD_LEVEL = 0.5       # its light: it is drawn smaller than it was first set out
PIPS = {1: [(0, 0)], 2: [(-1, -1), (1, 1)], 3: [(-1, -1), (0, 0), (1, 1)],
        4: [(-1, -1), (1, -1), (-1, 1), (1, 1)], 5: [(-1, -1), (1, -1), (0, 0), (-1, 1), (1, 1)],
        6: [(-1, -1), (-1, 0), (-1, 1), (1, -1), (1, 0), (1, 1)]}
START_A = {24: 2, 13: 5, 8: 3, 6: 5}          # pale checkers: point -> how many
START_B = {1: 2, 12: 5, 17: 3, 19: 5}         # red checkers
MOVES = [((13, 4), (7, 0)), ((8, 2), (7, 1))]   # a six and a one: make the bar point
DICE = [dict(at=(0.56, 0.02), turn=0.25, was=4, now=6), dict(at=(0.93, -0.03), turn=-0.4, was=2, now=1)]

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
    side turned away from the camera can be left dark: it must not look hollow.
    Each mote also belongs to one of five heaps, packed side by side as the
    camera sees them; they show their colours when the burden is named."""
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
    # five uneven lumps on the side that faces the camera, with a dark seam where two meet
    e1 = np.array([math.cos(YAW_H), 0.0, -math.sin(YAW_H)])
    v = np.array([math.sin(YAW_H), 0.0, math.cos(YAW_H)])
    at = ((-0.72, 0.30), (-0.08, 0.20), (0.58, 0.56), (0.66, -0.36), (-0.26, -0.66))
    seeds = np.array([0.5 * v + a * e1 + np.array([0.0, b, 0.0]) for a, b in at])
    seeds /= np.linalg.norm(seeds, axis=1, keepdims=True)
    warp = 0.10 * np.sin(5.0 * d[:, [1, 2, 0]] + 1.0) + 0.03 * rng.standard_normal((n, 3))
    score = (d + warp) @ seeds.T
    heap = np.argmax(score, axis=1)
    top = np.sort(score, axis=1)
    gap = top[:, -1] - top[:, -2]
    seam = 0.25 + 0.75 * smooth(gap / 0.09)
    seam0 = 0.08 + 0.92 * smooth(gap / 0.22)      # before the colours come the seams alone must tell the parts apart
    part = rng.choice(3, n, p=MASS_SHARE)
    return dict(P=q * depth[:, None] * MASS_R, N=N, sel=[np.nonzero(part == i)[0] for i in range(3)],
                tw=0.55 + 0.9 * rng.random(n) ** 2, five=Pal.five[heap] * 0.8, seam=seam, seam0=seam0)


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


def _init():
    P, N, tw = common.figure_cloud()
    _C['chest'] = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    _C['board'] = _build_board()
    _C['mass'] = _build_mass()
    _C['patch'] = _build_patch()
    return _C


# --------------------------------------------------------------------------
# timing: everything from the cues
# --------------------------------------------------------------------------
def _cues(ctx, T):
    g = ctx.cue
    c = {'T': T}
    c['look'] = g('wc.look', 2.0)
    c['nothing'] = g('wc.nothing', c['look'] + 3.7)
    c['seeing'] = g('wc.seeing', c['nothing'] + 2.7)
    c['hearing'] = g('wc.hearing', c['seeing'] + 1.7)
    c['love'] = g('wc.love', c['hearing'] + 2.3)
    c['name'] = g('wc.name', c['love'] + 3.3)
    c['weight'] = g('wc.weight', c['name'] + 7.0)
    c['defended'] = g('wc.defended', c['weight'] + 3.2)
    c['same'] = g('wc.same', c['defended'] + 2.4)
    c['burden'] = g('wc.burden', c['same'] + 8.4)
    c['laid'] = g('wc.laid', c['burden'] + 5.0)
    c['hume'] = g('wc.hume', c['laid'] + 3.8)
    c['bg'] = g('wc.backgammon', c['hume'] + 9.8)
    c['bg_end'] = g('wc.backgammon_end', c['bg'] + 10.3)

    # the loved ones: formed before the name is called; the light on them eases
    # down in the pause after "your promises still bind", and is low (never out)
    # before the weight is named
    c['lv_formed'] = c['love'] + min(3.2, max(1.5, c['name'] - c['love'] - 0.2))
    c['lv_rel'] = max(min(c['name'] + 4.6, c['weight'] - 2.2), c['name'] + 1.5)
    c['lv_low'] = max(c['weight'] - 0.4, c['lv_rel'] + 1.5)
    # the weight: set down from "it is laid down", at rest before Hume is named, then undone
    c['lay'] = min(2.8, max(1.5, 0.72 * (c['hume'] - c['laid'])))
    c['m_rel'] = c['laid'] + c['lay'] + 0.4
    c['m_gone'] = c['m_rel'] + 3.2
    # the camera rises through Hume's sentence and comes to rest as the quotation begins
    c['cr0'] = c['hume']
    c['cr1'] = max(c['hume'] + 4.0, c['bg'] + 1.0)
    # the friends: from "what rescued him" the two come round to the table, seated before the quotation
    c['fr_in'] = c['hume'] + FRIENDS_AT * (c['bg'] - c['hume'])
    c['fr_formed'] = min(c['fr_in'] + 3.6, max(c['bg'] - 0.3, c['fr_in'] + 2.0))
    # the board: gathers with the quotation, in play through the silence, lets go at its end
    c['span'] = max(c['bg_end'] - c['bg'], 4.0)
    c['b_formed'] = c['bg'] + min(2.5, 0.3 * c['span'])
    c['b_gone'] = c['bg_end'] + 2.6
    # the card: its second line with "I converse"; whole for Q_READ seconds, gone before the scene is
    c['q2'] = c['bg'] + LINE2_AT * c['span']
    c['q_out'] = min(max(c['bg_end'] + 0.3, c['q2'] + Q_FADE_IN + Q_READ) + Q_FADE_OUT, max(T - 0.7, c['bg_end'] + 1.5))
    # the end: the light goes down on the three, through the join
    c['dim0'] = c['bg_end'] + 1.0
    c['dim1'] = max(T + 0.75, c['dim0'] + 1.5)
    return c


def _crane(t, c):
    return float(smoother((t - c['cr0']) / (c['cr1'] - c['cr0'])))


def _yaw(t, c):
    if t <= c['hume']:
        return YAW0 + (YAW_H - YAW0) * t / c['hume']
    return YAW_H + (YAW1 - YAW_H) * (0.75 * _crane(t, c) + 0.25 * min((t - c['hume']) / max(c['T'] - c['hume'], 1.0), 1.2))


def _camera(t, c):
    cr = _crane(t, c)
    up = 0.10 * float(ramp(t, c['weight'], c['weight'] + 4.0) * (1.0 - ramp(t, c['laid'] + 0.5, c['laid'] + c['lay'] + 2.0)))
    tgt = TGT + np.array([0.0, up, 0.0])
    tgt = tgt + (TABLE_TGT - tgt) * cr
    back = PULL * float(smoother((t - c['weight']) / (c['laid'] - c['weight'])))
    dist = (DIST0 - 0.25 * min(max(t / c['hume'], 0.0), 1.0) + back) * (1.0 - cr) + TABLE_DIST * cr
    pitch = PITCH0 + (TABLE_PITCH - PITCH0) * cr
    ap = APERTURE0 + (TABLE_APERTURE - APERTURE0) * cr
    return Camera(pos=orbit(tgt, dist, _yaw(t, c), pitch), target=tgt, fov=35, aperture=ap), cr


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


def _soon(t, t_in, span, boost=0.8):
    """motion.gather brings its dust up over 1.5 s. Multiplying by this brings
    it up in half a second, and a little brighter at first (by `boost`), so
    that a thing can be seen to begin when it is named."""
    a = float(ramp(t, t_in, t_in + min(1.5, span)))
    if a < 1e-6:
        return 0.0
    return float(ramp(t, t_in, t_in + 0.5)) / a * (1.0 + boost * (1.0 - float(ramp(t, t_in + 0.5, t_in + 0.6 * span))))


def _far(cam, at):
    """Light per mote that keeps a thing equally bright as the camera draws back from it."""
    return float((DIST0 / max(np.linalg.norm(cam.pos - at), DIST0)) ** 1.4)


def _press(t, c):
    """How hard the weight bears down, 0..1: it arrives, is added to twice, and is named.
    Carrying it is work: the back gives a little and recovers, over and over."""
    p = float(0.5 * ramp(t, c['weight'] + 0.8, c['weight'] + 3.0) + 0.25 * ramp(t, c['defended'] + 0.15, c['defended'] + 2.2)
              + 0.25 * ramp(t, c['same'] + 0.15, c['same'] + 2.2) + 0.08 * ramp(t, c['burden'], c['burden'] + 1.6))
    return p * (1.0 + STRAIN * math.sin(6.2832 * (t - c['weight']) / STRAIN_PERIOD))


def _laid(t, c):
    """0 while the weight is carried, 1 when it has been set down."""
    return float(smooth((t - c['laid']) / c['lay']))


def _merry(t, c):
    return float(ramp(t, c['bg'] + MERRY_AT * c['span'], c['bg'] + MERRY_AT * c['span'] + 1.4))


# --------------------------------------------------------------------------
# the figure, and the people round it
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


def _figure(fr, cam, t, c, cr, fin):
    """The one who sits. It gathers as the scene opens and is whole from then
    on: under the weight, with the weight down, and at the table."""
    P, N, tw = common.figure_cloud()
    b = motion.breathe(t)
    Pb = P + N * (_C['chest'] * 0.006 * b)[:, None]
    Nb = N
    bow = _press(t, c) * (1.0 - _laid(t, c))
    if bow > 1e-3:
        Pb, Nb = _bowed(Pb, N, bow)
    if t < 2.6:
        Q, k, e = motion.gather(Pb, t, -3.0, 2.5, seed=7, spread=1.8, lift=(0.0, 0.5, 0.0))
    else:
        Q, e = Pb, 1.0
    Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.005
    L = _lit(Nb, cam.pos, Pb)
    whole = float(pulse(t, c['nothing'], c['nothing'] + 3.0, 0.9, 1.8))          # nothing has been taken
    answer = float(pulse(t, c['name'] + 1.0, c['name'] + 3.8, 0.7, 1.8))
    # under the weight it is dull; with the burden down it turns toward gold.
    # Hume claimed no such release: half of the gold goes while he is low, and
    # comes back with his friends
    gold = float(ramp(t, c['laid'] + 0.3, c['laid'] + c['lay'] + 1.5))
    gold *= 1.0 - 0.5 * float(ramp(t, c['hume'] + 0.5, c['fr_in']) * (1.0 - ramp(t, c['fr_in'], c['fr_formed'])))
    level = (1.0 - 0.25 * bow + 0.15 * gold + 0.3 * whole + 0.3 * answer + 0.15 * _merry(t, c)) * _far(cam, TGT) * fin
    col = mix(COL_FIG, Pal.gold, 0.7 * gold + 0.2 * answer + 0.3 * whole)
    en, keep = _thin(0.15 * tw * L * e * level, float(ramp(cr, 0.35, 0.85)))    # seen from far off
    fr.points(cam, Q[keep], col, energy=en[keep], px=0.55)


LOVED_AT = 0.96         # how far to screen left and right the loved ones sit
LOVED_SCALE = 0.78
LOVED_TURN = 0.45
LOVED_SPREAD = 0.75     # how far off their dust begins: near enough to read as two clouds from the start


def _loved_at(c, side):
    return _camera(c['love'], c)[0].right * (side * LOVED_AT) + np.array([0.0, 0.0, 0.04])


def _friend_at(side):
    return np.array([side * FRIEND_X, 0.0, FRIEND_Z])


def _loved(fr, cam, t, c, fin):
    """Two smaller figures, close on either side, turned a little inward: the
    people you love, and Hume's friends. They do not leave. While the weight is
    carried the light on them is low; at "what rescued him" it comes back and
    the same two come round to sit at either end of where the board will be."""
    if t < c['love']:
        return
    P, N, tw = common.figure_cloud(FRIEND_N)
    span = c['lv_formed'] - c['love']
    thin = float(1.0 - ramp(t, c['love'] + 0.4 * span, c['love'] + 0.6 * span))
    # their light: down, mote by mote, to LOVED_LOW; up again with "what rescued him"
    down = smooth((t - c['lv_rel']) / (c['lv_low'] - c['lv_rel']) * 1.6 - 0.6 * rand(len(P), 905))
    light = 1.0 - (1.0 - LOVED_LOW) * down * (1.0 - float(ramp(t, c['fr_in'], c['fr_formed'])))
    go = float(smoother((t - c['fr_in']) / (c['fr_formed'] - c['fr_in'])))      # to the table
    merry = _merry(t, c)
    col = mix(COL_LOVED, Pal.gold, 0.35 * merry)
    for side, seed in ((-1.0, 3), (1.0, 4)):
        at = mix(_loved_at(c, side), _friend_at(side), go)
        turn = -side * mix(LOVED_TURN, math.pi / 2 - FRIEND_TURN[side], go)     # at the table they face the board
        b = motion.breathe(t, period=6.5, phase=2.0 + side)
        Pr = P * np.array([1.0, 1.0 + 0.004 * b, 1.0])
        Pr = core.rot_y(Pr, turn) * mix(LOVED_SCALE, FRIEND_SCALE, go) + at
        Nr = core.rot_y(N, turn)
        if t < c['lv_formed']:     # (little wander, and shallow in depth: dust near the lens would speckle the frame)
            Q, k, e = motion.gather(Pr, t, c['love'], c['lv_formed'], seed=seed, spread=LOVED_SPREAD,
                                    wander=0.3, flatten=(1.0, 0.7, 0.45), lift=(side * 0.5, 0.45, 0.0))
        else:
            Q, e = Pr, 1.0
        Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=float(seed)) * 0.005
        L = _lit(Nr, cam.pos, Pr, key=(-0.5 * side, 0.8, 0.6))
        level = 0.15 * (common.FIG_N / len(P)) * 0.62 * (1.0 + 0.25 * merry) * _far(cam, at) * fin \
            * _soon(t, c['love'], span, boost=0.3)
        en, keep = _thin(tw * L * e * light * level, thin)
        fr.points(cam, Q[keep], col, energy=en[keep], px=0.55)


# --------------------------------------------------------------------------
# the beats
# --------------------------------------------------------------------------
def _look(fr, cam, t, c):
    """The mote goes through once more. Nothing is missing."""
    if not SEEKER_LOOKS or t < c['look']:
        return
    d = max(c['nothing'] - c['look'], 1.0)
    path = motion.Path([(c['look'], np.array([1.35, 0.9, 1.3])), (c['look'] + 0.45 * d, np.array([0.03, 0.66, 0.2])),
                        (c['look'] + 0.75 * d, HEAD + np.array([0.0, -0.02, 0.06])),
                        (c['nothing'] + 0.2, np.array([-0.06, 0.4, 0.12])), (c['nothing'] + 1.6, HEART + np.array([0, 0, 0.08]))],
                       glide=1.4, wobble=0.012)
    g = float(pulse(t, c['look'], max(c['seeing'] - 0.2, c['nothing'] + 2.2), 0.9, 1.4))
    motion.draw_seeker(fr, cam, path, t, common.SEEK_COL, energy=55.0, px=2.3, gain=g)


def _seeing(fr, cam, t, c):
    """A slanted patch of pale light, with the shaft that carries it."""
    t1 = min(c['seeing'] + 6.0, max(c['love'] + 1.2, c['seeing'] + 2.6))
    k = float(pulse(t, c['seeing'], t1, 1.1, min(2.2, 0.5 * (t1 - c['seeing']))))
    if k <= 0:
        return
    A = _C['patch']
    cs = _camera(c['seeing'], c)[0]
    R, U = cs.right, cs.up
    o = TGT + R * -2.02 + U * -0.2 - cs.fwd * 0.3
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
    if t < c['hearing'] or t > last + 2.7:
        return
    cs = _camera(c['hearing'], c)[0]
    o = TGT + cs.right * 1.52 + cs.up * 0.5
    # (no ring reaches as far as the head of the one who gathers beside them)
    _rings(fr, cam, t, o, cs.right, cs.up, c['hearing'], count, gap, 2.6, 0.55, COL_HEARING, 0.95, 300)
    k = float(pulse(t, c['hearing'], last + 1.4, 0.3, 1.6))
    beat = 0.6 + 0.4 * math.cos((t - c['hearing']) / gap * 6.2832)
    fr.points(cam, o[None, :] + rand3(160, 330) * 0.012, COL_HEARING, energy=1.2 * k * beat, px=0.8)


def _name(fr, cam, t, c):
    """One of the loved ones calls; the figure answers."""
    if t < c['name'] or t > c['name'] + 5.0:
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
    """The weight: gathered on the shoulders, named, and at wc.laid set down."""
    if t < c['weight'] or t > c['m_gone']:
        return
    M = _C['mass']
    press = _press(t, c)
    arrive = 1.0 - float(ramp(t, c['weight'], c['weight'] + 2.6))
    size = MASS_GROW[0] + MASS_GROW[1] * float(ramp(t, c['defended'], c['defended'] + 2.0)) \
        + MASS_GROW[2] * float(ramp(t, c['same'], c['same'] + 2.0))
    # on the shoulders, behind the bowed head; it follows the back down
    p0 = np.array([0.0, 1.07 + MASS_BASE * size - 0.30 * press + 0.3 * arrive, -0.07 + 0.12 * press])
    # laid down: up off the shoulders, over the head of the one at the right, and slowly to the ground beyond
    rest = _camera(c['laid'], c)[0].right * MASS_REST + np.array([0.0, MASS_BASE * size, 0.05])
    m = _laid(t, c)
    p1, p2 = 0.4 * rest + np.array([0.0, 1.64, 0.0]), rest + np.array([0.0, 1.25, 0.0])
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
    # "the five heaps": its five packed parts show, dark seams between them; "a burden": they take their colours
    t5 = c['same'] + FIVE_AT * (c['burden'] - c['same'])
    parts = float(ramp(t, t5, t5 + 1.5))
    named = float(ramp(t, c['burden'], c['burden'] + 1.5))
    five = FIVE_MIX * named
    col = COL_WEIGHT[None, :] * (1.0 - five) + M['five'] * five
    L = L * (1.0 - parts * (1.0 - mix(M['seam0'], M['seam'], named)))
    thin = float(ramp(t, c['m_rel'] + 0.3, c['m_rel'] + 1.5))
    for i, t_in in enumerate((c['weight'], c['defended'], c['same'])):     # more of it arrives each time it is named
        if t < t_in:
            continue
        sel = M['sel'][i]
        Q, k, e = motion.gather(P[sel], t, t_in, t_in + 2.6, c['m_rel'], c['m_gone'], seed=61 + i, spread=1.0,
                                lift=(0.2, 1.6, 0.0), flatten=(1.0, 0.6, 1.0), turbulence=1.8)
        lit = L[sel] * k + 0.6 * (1.0 - k)          # loose dust is not shaded
        en, keep = _thin(0.62 * (1.0 + 0.35 * five) * _far(cam, C) * _soon(t, t_in, 2.6) * M['tw'][sel] * lit * e, thin)
        fr.points(cam, Q[keep], col[sel][keep], energy=en[keep], px=(0.55 + 0.5 * k)[keep], kind=0)


def _board(fr, cam, t, c):
    """The board on the ground in front of the three, and the game in play."""
    if t < c['bg'] or t > c['b_gone']:
        return
    B = _C['board']

    def place(P):
        return P * BS + BOARD_AT

    def arrive(P, seed):    # it gathers from all round the table; it lets go gently, and does not drift far
        return motion.gather(P, t, c['bg'], c['b_formed'], c['bg_end'], c['b_gone'], seed=seed,
                             spread=1.5 if t < c['bg_end'] else 0.8, lift=(0.05, 0.6, 0.1))

    Q, k, e = arrive(place(B['P']), 31)
    Q = Q + flow(Q * 3.0, t, speed=0.4, octaves=2, seed=1.0) * 0.004
    fr.points(cam, Q, B['col'], energy=BOARD_LEVEL * B['en'] * e, px=0.55)

    span = c['span']
    # the dice turn
    Pd, ed = B['die']
    t_roll, d_roll = c['bg'] + 0.30 * span, min(1.4, 0.2 * span)
    for i, D in enumerate(DICE):
        u = float(np.clip((t - t_roll - 0.12 * i) / d_roll, 0.0, 1.0))
        hop = 0.42 * math.sin(math.pi * u) ** 1.2
        v = float(smoother(u))

        def tumble(P):
            P = core.rot_y(core.rot_x(P, 2 * math.pi * v), D['turn'] - 1.9 * (1.0 - v))
            return place(P + np.array([D['at'][0], DIE / 2 + hop, D['at'][1]]))
        Q, k, e = arrive(tumble(Pd), 33 + i)
        fr.points(cam, Q, COL_DICE, energy=0.5 * BOARD_LEVEL * ed * e, px=0.55)
        for face, w in ((D['was'], 1.0 - float(ramp(u, 0.0, 0.3))), (D['now'], float(ramp(u, 0.72, 1.0)))):
            if w > 0:
                Q, k, e = arrive(tumble(B['pips'][face]), 36 + i)
                fr.points(cam, Q, COL_DICE, energy=0.45 * BOARD_LEVEL * w * e, px=0.6)
    # two checkers slide to make a point
    Pm, em = B['mover']
    for i, ((k0, j0), (k1, j1)) in enumerate(MOVES):
        a, b = _ck(k0, j0), _ck(k1, j1)
        t0 = c['bg'] + (0.50 + 0.20 * i) * span
        dur = min(1.7 - 0.5 * i, 0.2 * span)
        u = float(np.clip((t - t0) / dur, 0.0, 1.0))
        v = float(smoother(u))
        # a long slide goes by way of the middle of the board
        mid = np.array([a[0] * 0.35 + b[0] * 0.65, 0.0, 0.12 * a[2] + 0.12 * b[2]]) if i == 0 else 0.5 * (a + b)
        q = ((1 - v) ** 2) * a + 2 * (1 - v) * v * mid + v * v * b
        q = q + np.array([0.0, 0.05 * math.sin(math.pi * u), 0.0])
        hot = math.sin(math.pi * u) ** 0.7
        Q, k, e = arrive(place(Pm + q), 40 + i)
        fr.points(cam, Q, mix(COL_CK_A, Pal.bone, 0.6 * hot), energy=0.62 * BOARD_LEVEL * (1.0 + 1.2 * hot) * em * e, px=0.55)


def _card(fr, t, c):
    ui.quote(fr, t, HUME, c['bg'], c['q_out'], cy=QUOTE_CY, size=common.QUOTE, times=[c['bg'], c['q2']],
             fade_in=Q_FADE_IN, fade_out=Q_FADE_OUT, attribution=HUME_BY, attr_size=common.LABEL, attr_gap=54)


# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    if not _C:
        _init()
    c = _cues(ctx, T)
    cam, cr = _camera(t, c)
    fin = 1.0 - float(ramp(t, c['dim0'], c['dim1']))

    _figure(fr, cam, t, c, cr, fin)
    _look(fr, cam, t, c)
    _seeing(fr, cam, t, c)
    _hearing(fr, cam, t, c)
    _loved(fr, cam, t, c, fin)
    _name(fr, cam, t, c)
    _weight(fr, cam, t, c)
    _board(fr, cam, t, c)
    _card(fr, t, c)
    return dict(dust=1.0)
