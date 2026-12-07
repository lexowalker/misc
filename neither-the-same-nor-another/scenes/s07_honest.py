"""7. The honest part.

The slogan gathers as words of light, firm for a moment, and will not hold:
it loosens from one end and is carried off. Its dust settles as a seven-circuit
labyrinth lying on the ground, drawn the way it is drawn by hand: the seed
first, then the arcs. The single mote goes in at the mouth and walks the one
path, turning back on itself, while Hume's confession stands underneath; it is
still inside when the walls let go. Two figures sit far apart, facing each
other. A question, and nothing. A second question, and nothing. The one who
asked lets go into dust. The one who stayed is left alone, breathing. Five
lights in the five tints gather one by one in front of him ("of each thing in
turn"), the single mote returns, looks at each, and comes to rest.

Cues (scene-local defaults in brackets):
  ho.easy [1.5]            "It would be easy to stop here, and call it a doctrine:"   (dust begins to gather)
  ho.slogan [5.5]          "there is no self."                 (the words stand, firm)
  ho.neither [8.5]         "Neither Hume nor the Buddha leaves it there."   (the words loosen and blow away)
  ho.hume [12.5]           "Within two years, Hume went back over his account."   (the labyrinth gathers,
                                                                the mote goes in)
  ho.labyrinth [18]        "I find myself involved in such a labyrinth,"   (quotation on screen)
  ho.labyrinth_end [31]    the next sentence begins            (the quotation fades, the walls let go)
  ho.wanderer [33]         "A wandering ascetic, Vacchagotta, once asked the Buddha outright:"   (two figures)
  ho.q1 [36.5]             "Is there a self?"                  (first question on screen)
  ho.silent1 [38.5]        "The Buddha was silent."            (the question fades; nothing)
  ho.q2 [42]               "Then is there no self?"            (second question on screen)
  ho.silent2 [44.5]        "Silent again."                     (the question fades; nothing)
  ho.explained [notbelief + 1.6]   "When the man had left, the Buddha explained."   (the one who asked has
                                                                let go just before this)
  ho.taught [notbelief + 0.5]      "What he did say, he said of each thing in turn: this is not self."
                                                               (five tinted lights, one by one)
  ho.notbelief [48.5]      "It is meant to be seen, not only believed."
  ho.look [52]             "Look at each thing you take yourself to be,"   (the single mote returns)
  ho.really [57]           "and see whether it really is you."   (the mote comes to rest)

ho.explained and ho.taught are in the recorded narration but were not in the
draft this scene was first built to, so their defaults are placed from
ho.notbelief: with the draft timings alone the scene plays as the draft did.
Everything else is derived from these cues, see _times().
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, ramp, pulse, smooth, smoother, mix
from . import common

# ---- the words on screen
SLOGAN = 'There is no self.'
HUME = ("“I find myself involved in such a labyrinth,\nthat, I must confess, I neither know\n"
        "how to correct my former opinions,\nnor how to render them consistent.”")
HUME_BY = 'David Hume · Appendix to the Treatise, 1740'
Q1 = '“Is there a self?”'
Q2 = '“Then is there no self?”'

# ---- where they sit (design px)
SLOGAN_XY = (960, 480)
SLOGAN_SIZE = 132
SLOGAN_E = 0.5                  # brightness of the motes that make the words
WIND = (150.0, -34.0)           # what carries them off, design px per second^1.6
WIND_FAN = 46.0                 # and how much they fan out
HUME_Y = 794                    # centre of the four lines: the lower third
Q1_XY = (760, 392)              # beside the head of the one who asks
Q2_XY = (820, 392)

CUES = [('ho.easy', 1.5), ('ho.slogan', 5.5), ('ho.neither', 8.5), ('ho.hume', 12.5), ('ho.labyrinth', 18.0),
        ('ho.labyrinth_end', 31.0), ('ho.wanderer', 33.0), ('ho.q1', 36.5), ('ho.silent1', 38.5), ('ho.q2', 42.0),
        ('ho.silent2', 44.5), ('ho.notbelief', 48.5), ('ho.look', 52.0), ('ho.really', 57.0)]

# ---- the labyrinth
LAB_S = 0.36                    # world units per unit of the seed grid (one corridor width)
LAB_C = (-0.5, 2.75)            # the grid point that sits on the world origin (middle of the whole figure)
WALL_DENSITY = 1300             # motes per world unit of wall
WALL_E = 0.45 * 1650.0 / WALL_DENSITY   # each mote's brightness: the lines stay as bright whatever the density
MOTE_Y = 0.03                   # the mote travels just above the ground
V_MOTE = 1.9                    # its pace, world units per second
N_WAKE = 9000                   # the dust it leaves behind on the path
WAKE_TAU = 5.0                  # seconds for that dust to fade
LAB_DIST, LAB_PITCH = 9.9, 0.50
LAB_ZT = 2.0                    # the camera looks at the ground this far in front of the middle
LAB_YAW0, LAB_SWEEP = -0.09, 0.18

# ---- the two who sit
N_ASKS, N_ASKED = 60000, 90000  # motes in the one who asks, and in the one who is asked (seen closer at the end)
FIG_X = 2.0                     # each sits this far from the middle
FIG_SCALE = 1.2
FIG_TURN = 0.30                 # turned this much toward the viewer (radians) from pure profile
FIG_TGT = np.array([0.0, 0.62, 0.0])
FIG_DIST, FIG_PITCH = 6.3, 0.06
END_TGT = np.array([1.02, 0.70, 0.0])       # the last framing: the one who stayed, and the mote
END_DIST = 5.1
# ---- "of each thing in turn": five lights in the five tints, in front of the one who stayed
EACH_IN_TURN = True             # False: no five lights; the mote simply returns and comes to rest
HEAP_X = (-0.8, 0.6)            # the row runs from here to here (world x), body first
HEAP_Y, HEAP_Z = 0.96, 0.35     # at the height of his heart, a little toward the viewer
HEAP_RISE = 0.10                # the middle of the row stands this much higher
N_HEAP = 700                    # motes in each light
HEAP_R = 0.05                   # its radius, world units
REST = (-0.70, 0.08, 0.35)      # where the mote comes to rest, from the heart of the one who stayed
BREATH = 6.0                    # seconds for one breath of the one who is asked
BREATH_DEPTH = 0.02             # how far the chest moves, in figure units

_C = {}


# --------------------------------------------------------------------------
# the classical seven-circuit labyrinth
# --------------------------------------------------------------------------
def _arc(c, r, a0, a1):
    m = max(4, int(abs(a1 - a0) * r / 0.04) + 2)
    a = np.linspace(a0, a1, m)
    return np.stack([c[0] + r * np.cos(a), c[1] + r * np.sin(a)], 1)


def _labyrinth_grid():
    """The Cretan labyrinth drawn the old way, from its seed: a cross, an angle
    in each of its four corners, and a dot in each angle (grid -2..2, +y up,
    the mouth at the bottom). The sixteen loose ends are joined in pairs by
    eight arcs that all pass over the top: the top of the cross to the nearest
    end on its left, the next end on the right to the next on the left, and so
    on. Arc k is a half circle of radius k - 1/2 about (-1/2, 2), brought down
    to its two ends by quarter circles about the upper dots (and, for the last
    two, about the lower dots). Walls are one unit apart everywhere.

    Returns (walls, path): lists of (m,2) polylines. `path` is the middle of
    the one corridor, from outside the mouth to the centre. It runs the
    circuits in the classical order 3 2 1 4 7 6 5 and then the goal."""
    H = math.pi / 2
    CT, PL, PR, BL, BR = (-0.5, 2.0), (-2.0, 2.0), (2.0, 2.0), (-2.0, -2.0), (2.0, -2.0)
    walls = [np.array([[0.0, -2.0], [0.0, 2.0]]), np.array([[-2.0, 0.0], [2.0, 0.0]])]
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            walls.append(np.array([[sx, 2 * sy], [sx, sy], [2 * sx, sy]]))
    for k in range(1, 9):
        seg = []
        if k == 8:
            seg.append(_arc(BR, 1.0, 2 * H, 3 * H))
        if k >= 4:
            seg.append(_arc(PR, k - 3.0, -H, 0.0))
        seg.append(_arc(CT, k - 0.5, 0.0, 2 * H))
        if k >= 3:
            seg.append(_arc(PL, k - 2.0, 2 * H, 3 * H))
        if k >= 7:
            seg.append(_arc(BL, k - 6.0, 3 * H, 4 * H))
        walls.append(np.vstack(seg))

    def ln(a, b):
        return np.array([a, b], dtype=np.float64)
    path = [
        ln((0.5, -4.5), (0.5, -1.0)), _arc((1, -1), 0.5, 2 * H, H), ln((1, -0.5), (2, -0.5)),      # in at the mouth
        _arc(PR, 2.5, -H, 0), _arc(CT, 5.0, 0, 2 * H), _arc(PL, 3.5, 2 * H, 3 * H),                  # circuit 3
        _arc(BL, 0.5, H, -H),                                                                       # back round a dot
        _arc(PL, 4.5, 3 * H, 2 * H), _arc(CT, 6.0, 2 * H, 0), _arc(PR, 3.5, 0, -H),                  # circuit 2
        _arc(BR, 0.5, H, 3 * H),
        _arc(PR, 4.5, -H, 0), _arc(CT, 7.0, 0, 2 * H), _arc(PL, 5.5, 2 * H, 3 * H),                  # circuit 1
        _arc(BL, 1.5, 3 * H, 4 * H),
        ln((-0.5, -2), (-0.5, -1)), _arc((-1, -1), 0.5, 0, H), ln((-1, -0.5), (-2, -0.5)),
        _arc(PL, 2.5, 3 * H, 2 * H), _arc(CT, 4.0, 2 * H, 0), _arc(PR, 1.5, 0, -H),                  # circuit 4
        ln((2, 0.5), (1, 0.5)), _arc((1, 1), 0.5, -H, -2 * H), ln((0.5, 1), (0.5, 2)),
        _arc(CT, 1.0, 0, 2 * H),                                                                    # circuit 7
        _arc(PL, 0.5, 0, -2 * H),
        _arc(CT, 2.0, 2 * H, 0),                                                                    # circuit 6
        _arc(PR, 0.5, 2 * H, 4 * H),
        _arc(CT, 3.0, 0, 2 * H), _arc(PL, 1.5, 2 * H, 3 * H),                                        # circuit 5
        ln((-2, 0.5), (-1, 0.5)), _arc((-1, 1), 0.5, -H, 0), ln((-0.5, 1), (-0.5, 1.95)),           # the centre
    ]
    return walls, path


def _to_world(p):
    """Seed grid -> the ground plane. The mouth faces the viewer (+z)."""
    return np.stack([(p[:, 0] - LAB_C[0]) * LAB_S, np.zeros(len(p)), -(p[:, 1] - LAB_C[1]) * LAB_S], 1)


def _init():
    rng = np.random.default_rng(707)
    walls, path = _labyrinth_grid()
    Pw, group = [], []
    for i, w in enumerate(walls):
        ww = _to_world(w)
        L = float(np.linalg.norm(np.diff(ww, axis=0), axis=1).sum())
        Pw.append(shapes.polyline(ww, int(L * WALL_DENSITY), rng, tube=0.006))
        group.append(np.full(len(Pw[-1]), max(0, i - 5)))       # 0 the seed, 1..8 the arcs from the inside out
    dots = _to_world(np.array([[-2.0, 2.0], [2.0, 2.0], [-2.0, -2.0], [2.0, -2.0]]))
    for d in dots:                                              # the four dots of the seed
        Pw.append(d + rng.standard_normal((160, 3)) * np.array([0.011, 0.004, 0.011]))
        group.append(np.zeros(160, dtype=np.int64))
    Pw = np.vstack(Pw)
    group = np.concatenate(group)
    order = np.argsort(group, kind='stable')
    Pw, group = Pw[order], group[order]
    _C['walls'] = Pw
    _C['walls_tw'] = 0.5 + 1.0 * rand(len(Pw), 71) ** 2
    _C['walls_grp'] = [(int(np.searchsorted(group, g)), int(np.searchsorted(group, g, side='right'))) for g in range(9)]
    pp = _to_world(np.vstack(path))
    pp[:, 1] = MOTE_Y
    step = np.linalg.norm(np.diff(pp, axis=0), axis=1)
    pp = pp[np.concatenate([[True], step > 1e-9])]
    cs = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(pp, axis=0), axis=1))])
    _C['path'] = (pp, cs)
    # the ground the labyrinth lies on: sparse dust, thinning away from it
    m = 6000
    r = 4.4 * np.sqrt(rng.random(m))
    a = rng.random(m) * 2 * math.pi
    _C['ground'] = np.stack([r * np.cos(a), np.full(m, -0.01), r * np.sin(a)], 1)
    _C['ground_e'] = np.exp(-(r / 2.7) ** 2) * (0.4 + 1.2 * rng.random(m) ** 2)
    # the dust the mote leaves on the path: when (0..1 of the walk) each grain is dropped, and how far off the line
    _C['wake_u'] = (np.arange(N_WAKE) + rng.random(N_WAKE)) / N_WAKE
    _C['wake_j'] = rng.standard_normal((N_WAKE, 3)) * np.array([0.012, 0.004, 0.012])
    _C['wake_tw'] = 0.4 + 1.2 * rng.random(N_WAKE) ** 2
    _C['heap'] = rng.standard_normal((N_HEAP, 3)) * HEAP_R * (0.35 + 0.9 * rng.random((N_HEAP, 1)))
    _C['heap_tw'] = 0.4 + 1.2 * rng.random(N_HEAP) ** 2
    k5 = np.arange(5)
    _C['heap_at'] = np.stack([np.linspace(HEAP_X[0], HEAP_X[1], 5),
                              HEAP_Y + HEAP_RISE * (1.0 - ((k5 - 2) / 2.0) ** 2), np.full(5, HEAP_Z)], 1)
    _C['slogan'] = ui.MoteText(SLOGAN, n=24000, style='title', size=SLOGAN_SIZE, cx=SLOGAN_XY[0], cy=SLOGAN_XY[1],
                               seed=17)
    return _C


def _on_path(s):
    """World position at distance s along the path (scalar -> (3,), array -> (n,3))."""
    pp, cs = _C['path']
    s = np.clip(s, 0.0, cs[-1])
    return np.stack([np.interp(s, cs, pp[:, k]) for k in range(3)], -1)


def _pace(t, m0, m1):
    """The mote's speed as a fraction of its full pace: sets off gently at m0, comes to rest at m1."""
    tau = np.asarray(t, dtype=np.float64) - m0
    return smooth(tau / 1.5) - smooth((tau - (m1 - m0 - 2.0)) / 2.0)


def _walked(t, m0, m1, v):
    """Distance walked by time t (the integral of the pace)."""
    a, b = 1.5, 2.0
    tau = np.asarray(t, dtype=np.float64) - m0
    x = np.clip(tau / a, 0.0, 1.0)
    up = a * (x ** 3 - 0.5 * x ** 4) + np.maximum(tau - a, 0.0)
    y = np.clip((tau - (m1 - m0 - b)) / b, 0.0, 1.0)
    dn = b * (y ** 3 - 0.5 * y ** 4) + np.maximum(tau - (m1 - m0), 0.0)
    return v * (up - dn)


# --------------------------------------------------------------------------
# timing: everything hangs on the narration cues
# --------------------------------------------------------------------------
def _times(ctx, T):
    c = {name[3:]: ctx.cue(name, d) for name, d in CUES}
    c['explained'] = ctx.cue('ho.explained', c['notbelief'] + 1.6)
    c['taught'] = ctx.cue('ho.taught', c['notbelief'] + 0.5)
    # the slogan
    c['s_in'] = min(c['easy'] - 0.5, c['slogan'] - 3.0)
    c['s_formed'] = c['slogan'] + 0.5
    c['s_rel'] = max(c['neither'] + 0.2, c['s_formed'] + 0.6)
    c['s_gone'] = c['s_rel'] + float(np.clip(c['hume'] + 2.5 - c['s_rel'], 3.6, 6.5))
    c['s_loose'] = min(1.0, 0.25 * (c['s_gone'] - c['s_rel']))     # a mote trembles this long before it goes
    c['s_life'] = min(2.6, 0.45 * (c['s_gone'] - c['s_rel']))      # and is seen this long once it has let go
    c['s_swept'] = c['s_gone'] - c['s_life']                       # the last letter has let go
    # Hume's sentence: the lines come a little ahead of the voice, and stay to be read
    c['hq0'] = c['labyrinth']
    c['hq_stagger'] = float(np.clip((c['labyrinth_end'] - c['labyrinth']) * 0.17, 1.0, 2.4))
    c['hq1'] = max(c['labyrinth_end'] + 0.9, c['hq0'] + 3.0 * c['hq_stagger'] + 5.0)
    # the labyrinth (its lines must not brighten under words that are still standing)
    c['l_in'] = max(c['hume'] - 1.2, c['s_rel'] + 0.8, c['s_swept'] - 1.3)
    c['l_formed'] = max(c['l_in'] + 3.0, min(c['hume'] + 5.5, c['labyrinth'] - 1.5))
    c['l_rel'] = max(c['labyrinth_end'] + 0.4, c['l_formed'] + 2.0, c['hq1'] - 1.2)
    c['l_gone'] = c['l_rel'] + float(np.clip(c['wanderer'] + 2.5 - c['l_rel'], 3.2, 5.0))
    c['m0'] = c['l_formed'] - 1.5                       # the mote sets off, outside the mouth
    c['m1'] = max(c['l_rel'] + 0.8, c['m0'] + 5.0)      # and comes to rest as the walls let go
    total = _C['path'][1][-1]
    c['v'] = min(V_MOTE, 0.97 * total / (c['m1'] - c['m0'] - 1.75))
    # the two who sit
    c['f_in'] = c['l_rel']
    c['f_formed'] = max(c['f_in'] + 3.2, min(c['wanderer'] + 3.0, c['q1'] - 0.4))
    # the one who asked lets go: after a real stretch of nothing, and so that he has gone when "had left" is said
    c['w_rel'] = max(c['silent2'] + 2.4, c['explained'] - 3.0)
    c['w_gone'] = c['w_rel'] + float(np.clip(c['explained'] + 1.4 - c['w_rel'], 3.5, 5.5))
    c['q1_0'] = max(c['q1'] - 0.1, c['f_formed'] - 0.5)
    c['q1_1'] = min(max(c['silent1'] + 0.9, c['q1_0'] + 2.4), c['q2'] - 0.8)
    c['q2_0'] = max(c['q2'] - 0.1, c['q1_1'] + 0.4)
    c['q2_1'] = min(max(c['silent2'] + 0.9, c['q2_0'] + 2.4), c['w_rel'] - 0.3)
    # the camera comes down from the labyrinth to sit with them, and has settled when the question is asked
    c['cam0'] = c['l_rel'] - 1.0
    c['cam1'] = min(max(c['l_rel'] + 5.5, c['f_formed'] + 0.8), max(c['q1_0'] + 1.0, c['l_rel'] + 4.0))
    # "of each thing in turn": the five lights gather one after another
    c['e0'] = c['taught'] + 1.2
    c['e_dt'] = (max(c['e0'] + 1.5, min(c['e0'] + 2.4, c['look'] - 1.0)) - c['e0']) / 4.0
    # the mote returns
    c['k_in'] = max(c['look'] - 0.8, c['w_rel'] + 1.0)
    if EACH_IN_TURN:                                    # it looks at each of the five, then comes to rest
        p0 = max(c['look'] + 0.6, c['k_in'] + 1.2, c['e0'] + 4.0 * c['e_dt'] + 1.0)
        dp = float(np.clip((c['really'] + 0.8 - p0) / 4.0, 0.45, 0.9))
        c['p'] = [p0 + i * dp for i in range(5)]
        c['k_rest'] = max(c['really'] + 1.5, c['p'][-1] + 1.5)
    else:
        c['k_near'] = max(c['k_in'] + 3.2, c['look'] + 2.4)
        c['k_rest'] = max(c['really'] + 0.5, c['k_near'] + 2.0)
    # the end: the one who stayed lets go as the scene dissolves
    c['b_rel'] = max(T - 3.5, c['k_in'] + 3.0)
    c['b_gone'] = c['b_rel'] + 5.0
    return c


def _camera(t, c):
    # the labyrinth: a low, slow orbit; it sits in the upper part of the frame, clear of the words
    u = float(np.clip((t - c['l_in']) / (c['l_gone'] - c['l_in']), 0.0, 1.0))
    yaw = LAB_YAW0 + LAB_SWEEP * u
    pos_l = orbit((0.0, 0.0, 0.0), LAB_DIST, yaw, LAB_PITCH)
    tgt_l = np.array([math.sin(yaw) * LAB_ZT, 0.0, math.cos(yaw) * LAB_ZT])
    # the two who sit: level, square on, all but still
    ke = float(smoother((t - (c['w_rel'] + 1.0)) / (c['k_rest'] + 0.5 - (c['w_rel'] + 1.0))))
    tgt_f = mix(FIG_TGT, END_TGT, ke)
    yaw_f = -0.025 + 0.05 * float(np.clip((t - c['f_in']) / max(c['b_gone'] - c['f_in'], 1.0), 0.0, 1.0))
    pos_f = orbit(tgt_f, mix(FIG_DIST, END_DIST, ke), yaw_f, FIG_PITCH)
    # between the two the camera comes down to sit with them: a long ease, begun before the walls let go
    kc = float(smoother((t - c['cam0']) / (c['cam1'] - c['cam0'])))
    pos = mix(pos_l, pos_f, kc)
    tgt = mix(tgt_l, tgt_f, kc)
    focus = float(np.linalg.norm(pos - mix(np.zeros(3), tgt_f, kc)))
    return Camera(pos=pos, target=tgt, fov=30, focus=focus, aperture=0.014)


# --------------------------------------------------------------------------
# the parts
# --------------------------------------------------------------------------
def _labyrinth(fr, cam, t, c):
    C = _C
    P = C['walls']
    # it gathers the way it is drawn: the seed first, then the arcs, from the inside out
    Q = np.empty_like(P)
    e = np.empty(len(P))
    span = c['l_formed'] - c['l_in']
    for g, (i0, i1) in enumerate(C['walls_grp']):
        g_in = c['l_in'] + 0.45 * span * g / 8.0
        Q[i0:i1], _, e[i0:i1] = motion.gather(P[i0:i1], t, g_in, g_in + 0.55 * span, c['l_rel'], c['l_gone'],
                                              seed=31 + g, spread=1.5, wander=0.6, lift=(0.15, 0.7, -0.2),
                                              flatten=(1.0, 0.45, 1.0))
    # the mote and where it is now
    m0, m1, v = c['m0'], c['m1'], c['v']
    sg = float(ramp(t, m0 - 1.2, m0 + 0.3) * (1.0 - ramp(t, c['l_rel'] + 0.8, c['l_rel'] + 3.0)))
    pm = _on_path(_walked(t, m0, m1, v))
    # its light falls on the walls beside it
    d2 = (P[:, 0] - pm[0]) ** 2 + (P[:, 2] - pm[2]) ** 2
    hot = np.exp(-d2 / (2 * 0.24 ** 2)) * sg
    col = Pal.gold[None, :] + (Pal.bone - Pal.gold)[None, :] * (0.6 * hot)[:, None]
    fr.points(cam, Q, col, energy=WALL_E * C['walls_tw'] * e * (1.0 + 1.8 * hot), px=0.55)
    # the ground
    gk = float(ramp(t, c['l_in'] + 1.0, c['l_formed']) * (1.0 - ramp(t, c['l_rel'], c['l_gone'] - 0.5)))
    if gk > 0:
        fr.points(cam, C['ground'], mix(Pal.ember, Pal.gold, 0.35), energy=0.7 * gk * C['ground_e'], px=0.7)
    if sg <= 0:
        return
    # the dust it leaves behind: dropped where it has been, fading where it lies
    td = m0 + C['wake_u'] * (m1 - m0)
    age = t - td
    on = age > 0
    if on.any():
        Pk = _on_path(_walked(td[on], m0, m1, v)) + C['wake_j'][on]
        ek = np.exp(-age[on] / WAKE_TAU) * ramp(age[on], 0.0, 0.25) * _pace(td[on], m0, m1) * C['wake_tw'][on]
        ek *= (m1 - m0) * v / 32.0        # the same light per length of path whatever the timing
        fr.points(cam, Pk, mix(Pal.gold, Pal.bone, 0.55), energy=1.1 * ek * sg, px=0.6)
    motion.draw_seeker(fr, cam, lambda tt: _on_path(_walked(tt, m0, m1, v)), t, common.SEEK_COL, energy=110.0,
                       px=3.0, gain=sg)


def _figure(fr, cam, t, c, side):
    """side -1: the one who asks (ember, left). side +1: the one who is asked (gold, right, breathing)."""
    n = N_ASKS if side < 0 else N_ASKED
    P, N, tw = common.figure_cloud(n)
    glow = 1.0
    if side > 0:
        b = motion.breathe(t - c['silent1'], period=BREATH)      # a breath begins as the silence does
        chest = np.exp(-((P[:, 1] - 0.56) / 0.24) ** 2)
        P = P + N * (chest * BREATH_DEPTH * b)[:, None]
        P = P * np.array([1.0, 1.0 + 0.6 * BREATH_DEPTH * b, 1.0])
        glow = 1.0 + 0.16 * b
    ang = -side * (math.pi / 2 - FIG_TURN)
    Pr = core.rot_y(P, ang) * FIG_SCALE + np.array([side * FIG_X, 0.0, 0.0])
    Nr = core.rot_y(N, ang)
    if side < 0:
        Q, k, e = motion.gather(Pr, t, c['f_in'], c['f_formed'], c['w_rel'], c['w_gone'], seed=43, spread=1.6,
                                lift=(-0.9, 0.4, 0.15))
        col = Pal.ember
    else:
        Q, k, e = motion.gather(Pr, t, c['f_in'], c['f_formed'], c['b_rel'], c['b_gone'], seed=44, spread=1.6,
                                lift=(0.3, 0.6, 0.0))
        col = Pal.gold * 1.12
    L = shapes.lit(Nr, cam.pos, Pr, key=(-0.3 * side, 0.8, 0.7))
    fr.points(cam, Q, col, energy=0.15 * (common.FIG_N / n) * tw * L * e * glow, px=0.55)


def _heaps(fr, cam, t, c, kg):
    """Five lights in the five tints (body, feeling, perception, intentions, consciousness). Each
    gathers in its turn, bright while it is the one spoken of, then settles; each brightens again
    while the single mote is looking at it. kg: how present the mote is."""
    C = _C
    for i in range(5):
        t_i = c['e0'] + i * c['e_dt']
        if t < t_i:
            continue
        at = C['heap_at'][i]
        Q, k, e = motion.gather(at + C['heap'], t, t_i, t_i + 1.4, c['b_rel'], c['b_gone'], seed=60 + i, spread=0.45,
                                wander=0.25, lift=(0.1, 0.35, 0.0))
        Q = Q + flow(Q * 3.0, t, speed=0.5, octaves=2, seed=9.0 + i) * 0.010
        turn = float(pulse(t, t_i + 0.4, t_i + 2.8, 0.8, 1.6))
        seen = float(ramp(t, c['p'][i] - 0.5, c['p'][i]) * (1.0 - ramp(t, c['p'][i] + 0.4, c['p'][i] + 1.8))) * kg
        level = 0.5 + 0.5 * max(turn, seen)
        tint = Pal.five[i]
        fr.points(cam, Q, tint, energy=1.0 * C['heap_tw'] * e * level, px=0.6)
        core = float(ramp(t, t_i + 0.5, t_i + 1.5) * (1.0 - ramp(t, c['b_rel'], c['b_rel'] + 2.5))) * level
        fr.points(cam, at[None, :], mix(tint, Pal.bone, 0.3), energy=16.0 * core, px=1.8, kind=0)
        fr.points(cam, at[None, :], tint, energy=34.0 * core, px=11.0, kind=0)


def _returning(fr, cam, t, c):
    """An invitation to look: the single mote comes back, in front of the one who stayed."""
    if t <= c['k_in']:
        kg = 0.0
    else:
        kg = float(ramp(t, c['k_in'], c['k_in'] + 1.5) * (1.0 - ramp(t, c['b_rel'] + 2.0, c['b_gone'])))
    heart = np.array([FIG_X, 0.80 * FIG_SCALE, 0.0])
    rest = heart + np.array(REST)                       # nearer him than the row is spaced: not a sixth light
    if EACH_IN_TURN:
        _heaps(fr, cam, t, c, kg)
        pts = [(c['k_in'], np.array([HEAP_X[0] - 0.7, HEAP_Y - 0.04, HEAP_Z + 0.08]))]
        pts += [(c['p'][i], _C['heap_at'][i] + np.array([0.0, 0.0, 0.08])) for i in range(5)]
        pts.append((c['k_rest'], rest))
        path = motion.Path(pts, glide=1.6, wobble=0.012)
    else:
        path = motion.Path([(c['k_in'], np.array([-0.9, 0.86, 0.35])), (c['k_near'], rest + np.array([-0.28, 0.0, 0.0])),
                            (c['k_rest'], rest)], glide=6.0, wobble=0.012)
    if kg > 0:
        motion.draw_seeker(fr, cam, path, t, common.SEEK_COL, energy=70.0, px=2.6, gain=kg)


def _slogan(fr, t, c):
    """The words gather out of warm dust, stand firm and white, and then will
    not hold: they loosen from the left and the wind takes them."""
    mt = _C['slogan']
    if t < c['s_in'] or t > c['s_gone']:
        return
    firm = 1.0 + 0.45 * float(pulse(t, c['slogan'] - 0.4, c['s_rel'] + 0.6, 0.9, 1.2))
    E = SLOGAN_E * firm
    if t <= c['s_rel']:
        white = float(ramp(t, c['s_formed'] - 2.2, c['s_formed'] - 0.2))
        mt.draw(fr, t, c['s_in'], c['s_formed'], c['s_gone'] + 1.0, c['s_gone'] + 2.0,
                color=mix(Pal.gold * 0.85, Pal.bone, white), energy=E)
        return
    # the same motes, let go one by one. MoteText's own release is a puff in all directions; here
    # they have to be carried off, so its motes (tx, ty, tw, delay) are moved by hand from the
    # moment it would have released them. At t = s_rel this draws exactly what MoteText.draw drew.
    n = mt.n
    loose, life = c['s_loose'], c['s_life']
    x0, x1 = float(mt.tx.min()), float(mt.tx.max())
    u = (mt.tx - x0) / max(x1 - x0, 1.0)
    start = c['s_rel'] + loose + (c['s_swept'] - c['s_rel'] - loose) * (0.78 * u + 0.22 * mt.delay)
    a = np.maximum(t - start, 0.0)                    # seconds since each mote let go
    jx, jy, jz = rand(n, 171), rand(n, 172, 'n'), rand(n, 173)
    P = np.stack([mt.tx / 110.0, mt.ty / 110.0, 2.3 + 2.5 * jz], 1)
    w = flow(P, t, freq=1.0, speed=0.5, octaves=2, seed=17.0)
    shake = smooth((t - (start - loose)) / loose) * 4.0 + 34.0 * a
    g = a ** 1.6
    x = mt.tx + w[:, 0] * shake + WIND[0] * g * (0.25 + 1.5 * jx)
    y = mt.ty + w[:, 1] * shake + (WIND[1] + WIND_FAN * jy) * g
    gone = smooth((a - 0.15 * life) / (0.85 * life))
    warm = smooth(a / 0.7)[:, None]
    col = Pal.bone[None, :] + (Pal.gold - Pal.bone)[None, :] * warm
    fr.points2d(x, y, col, energy=E * mt.tw * (1.0 - gone) ** 1.5, px=0.6)


def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _times(ctx, T)
    cam = _camera(t, c)

    # ---- the slogan: firm for a moment, then it will not hold
    _slogan(fr, t, c)

    # ---- the labyrinth, the mote walking it, and Hume's confession underneath
    if c['l_in'] < t < c['l_gone'] + 0.5:
        _labyrinth(fr, cam, t, c)
    ui.quote(fr, t, HUME, c['hq0'], c['hq1'], cy=HUME_Y, size=common.QUOTE_SMALL,
             times=[c['hq0'] + i * c['hq_stagger'] for i in range(4)], attribution=HUME_BY,
             attr_size=common.LABEL, attr_gap=56)

    # ---- the two who sit; two questions; nothing
    if t > c['f_in']:
        if t < c['w_gone'] + 0.5:
            _figure(fr, cam, t, c, -1.0)
        _figure(fr, cam, t, c, 1.0)
    ui.quote(fr, t, Q1, c['q1_0'], c['q1_1'], cx=Q1_XY[0], cy=Q1_XY[1], size=common.QUOTE, fade_in=0.9,
             fade_out=1.2)
    ui.quote(fr, t, Q2, c['q2_0'], c['q2_1'], cx=Q2_XY[0], cy=Q2_XY[1], size=common.QUOTE, fade_in=0.9,
             fade_out=1.2)

    # ---- "of each thing in turn"; an invitation to look: the single mote returns
    _returning(fr, cam, t, c)

    # ---- fewer motes in the air while nothing is said, and while the one who stayed explains
    quiet = float(pulse(t, c['f_in'] + 0.5, max(c['w_rel'] + 2.5, c['taught'] + 1.0), 3.0, 3.0))
    return dict(dust=1.0 - 0.5 * quiet)
