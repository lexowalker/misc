"""7. The honest part.

A breath after scene 6 has gone, dust gathers out of a soft cloud in the middle of
the dark, brightening as it nears its place, into a long cloud in which nothing can be read; on
"there is no self" it closes into those words, set as a saying, in quotation
marks. On "Neither" they will not hold: they loosen from the left and are
carried off, and are gone before Hume is named. On "Within two years" a
seven-circuit labyrinth begins to be drawn on the ground the way it is drawn by
hand, the seed first, then the arcs. The single mote goes in at the mouth and
walks the one path, turning back on itself, while Hume's confession stands
underneath, line by line as each line's words are spoken; the mote is still
inside when, on "A wandering ascetic", the walls let go, all at once, into dust.

As they go, a man gathers out of dust from the left and sits, whole as his name
is said; facing him, on "the Buddha", the one he has come to ask. Their names
are set under them, as Nāgasena's and the king's were. A question, and nothing
but a breath. A second question, and nothing; the question and the two names
go together, and the silence holds only the two who sit. Then the man leaves:
he draws back to the left, his light going out gently as he goes, well inside
the frame; the one who stayed stays as he is.

What he explains is shown where the questions hung. "Yes": one solid light,
gathered out of dust in the same warm gold as the one who sits, breathing
slowly. "Of all things, not one is self": its gold gives way where it is, and
it was only ever a loose cluster of small lights in the five tints of the heaps.
It stays so, where it was and hardly wider, drifting a little, through "To say
no ... had lost it" and the silence after: nothing bursts, nothing was taken.
On "he once had a self" an outline traces itself round it, well clear of it; on
"had lost it" the outline breaks into a few motes that drift off and fade, while
every light stays where it is. "Of each thing
in turn": the small lights go from the cluster by tint into five, each in its
turn. "To be seen": the single mote comes out of the one who sits; "Look at
each thing" it visits the five; "whether it really is you" it rests at the last
of them, drifts a little way on into the open and goes out there. It does not
go back behind his eyes. In the long silence after the last words everything
fades, so that the next scene begins on an empty ground.

Cues (scene-local time in the recording in brackets; these are also the defaults):
  ho.easy [2.0]            "It would be easy to stop here, and call it a doctrine:"   (dust begins to gather)
  ho.slogan [5.4]          "there is no self."                 (the cloud closes into the words)
  ho.neither [7.9]         "Neither Hume nor the Buddha leaves it there."   (the words loosen and are carried off)
  ho.hume [12.4]           "Within two years, Hume went back over his account."   (the labyrinth is drawn,
                                                                then the mote goes in)
  ho.labyrinth [25.1]      "I find myself involved in such a labyrinth,"   (quotation, a line at a time)
  ho.labyrinth_end [38.0]  the next sentence begins            (the quotation has gone; the walls let go)
  ho.wanderer [38.0]       "A wandering ascetic, Vacchagotta, once asked the Buddha outright:"   (the man
                                                                gathers as the walls go, named on his
                                                                name; the other on "the Buddha")
  ho.q1 [42.6]             "Is there a self?"                  (first question on screen)
  ho.silent1 [45.2]        "The Buddha was silent."            (the question hangs; a breath begins)
  ho.q2 [48.7]             "Then is there no self?"            (second question on screen)
  ho.silent2 [51.8]        "Silent again."                     (the question hangs; a breath begins)
  ho.explained [57.0]      "When the man had left, the Buddha explained."   (the man draws back and goes;
                                                                "yes", "of all things" and the next clip's
                                                                "he once had a self", "had lost it" are timed
                                                                from it)
  ho.taught [73.7]         "What he did say, he said of each thing in turn: this is not self."
                                                               (the small lights gather by tint into five)
  ho.notbelief [80.1]      "It is meant to be seen, not only believed."   (the single mote comes out of him)
  ho.look [83.8]           "Look at each thing you take yourself to be,"   (it visits the five)
  ho.really [86.9]         "and see whether it really is you."   (it rests at the last of the five, then
                                                                drifts on a little and goes out)

A few moments fall on words that no cue names (the lines of the quotation,
"Vacchagotta", "the Buddha", "yes", "of all things", "he once had a self", "had lost it"). They are placed by the
measured distance from the cue before them, see AT_* below. Everything else is
derived from the cues, see _times().
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, ramp, pulse, smooth, smoother, mix
from . import common

# ---- the words on screen
SLOGAN = '“There is no self.”'          # a saying, marked as the film marks sayings: not the film's thesis
HUME =("“I find myself involved in such a labyrinth,\nthat, I must confess,\n"
        "I neither know how to correct my former opinions,\nnor how to render them consistent.”")
HUME_BY = 'David Hume · Appendix to the Treatise, 1740'
Q1 = '“Is there a self?”'
Q2 = '“Then is there no self?”'
NAME_ASKS = 'Vacchagotta'        # set under each of the two as scene 4 names Nāgasena and King Milinda
NAME_ASKED = 'the Buddha'

CUES = [('ho.easy', 2.0), ('ho.slogan', 5.4), ('ho.neither', 7.9), ('ho.hume', 12.4), ('ho.labyrinth', 25.1),
        ('ho.labyrinth_end', 38.0), ('ho.wanderer', 38.0), ('ho.q1', 42.6), ('ho.silent1', 45.2), ('ho.q2', 48.7),
        ('ho.silent2', 51.8), ('ho.explained', 57.0), ('ho.taught', 73.7), ('ho.notbelief', 80.1),
        ('ho.look', 83.8), ('ho.really', 86.9)]

# ---- words inside a clip that no cue names: seconds after the cue before them, measured from the recording
HUME_LINES = (0.03, 2.73, 4.42, 7.20)   # after ho.labyrinth: the first word of each line of the quotation
                                        # ("I find", "that,", "I neither know", "nor how")
AT_VACCHAGOTTA = 1.40           # after ho.wanderer:  "Vacchagotta"
AT_BUDDHA = 3.00                #                     "the Buddha"
AT_YES = 3.30                   # after ho.explained: "yes"
AT_ALL = 6.14                   #                     "of all things,"
AT_HE = 12.72                   #                     "he once had a self" (the next clip): the outline traces
                                #                     itself round
AT_LOST = 14.13                 #                     "had lost it": the outline breaks and drifts off

# ---- where the words sit (design px)
SLOGAN_XY = (960, 480)
SLOGAN_SIZE = 116               # a little smaller than scene 1's name / face / history (132), never larger
SLOGAN_E = 0.19                 # brightness of the motes that make the words (no brighter than scene 1's words)
SLOGAN_HAZE = (120.0, 64.0)     # how far from its letter a mote hangs while the words are still a cloud
SLOGAN_CLOUD = (300.0, 105.0)   # where its dust starts: a soft cloud about the words, thinning to nothing outward
SLOGAN_SET = 0.7                # seconds for the cloud to close into the words
SLOGAN_EARLY = 0.95             # the dust is there this long before "It would be easy" (a dark breath after scene 6)
SLOGAN_FIRST = 0.85             # and from the first it glows this much (share of a mote in place), so it is seen
WIND = (190.0, -42.0)           # what carries them off, design px per second^1.6
WIND_FAN = 52.0                 # and how much they fan out
HUME_Y = 682                    # centre of the four lines: the lower third, the attribution no lower than 80%
HUME_BY_Y = 853                 # the attribution, where ui.quote would put it under four lines
HUME_BY_FADE = 0.3               # the attribution fades in and out this quickly, to be held as long as it can
Q1_XY = (760, 392)              # beside the head of the one who asks
Q2_XY = (820, 392)
Q_IN, Q_OUT = 0.8, 1.1          # a question fades in and out over this long
NAME_SIZE = 30                  # the two names: scene 4's name labels exactly (its PART_SIZE)
UNDER = 62                      # a name sits this far below the ground its figure sits on (scene 4's UNDER)

# ---- the labyrinth
LAB_S = 0.36                    # world units per unit of the seed grid (one corridor width)
LAB_C = (-0.5, 2.75)            # the grid point that sits on the world origin (middle of the whole figure)
WALL_DENSITY = 1300             # motes per world unit of wall
WALL_E = 0.45 * 1650.0 / WALL_DENSITY   # each mote's brightness: the lines stay as bright whatever the density
MOTE_Y = 0.03                   # the mote travels just above the ground
V_MOTE = 1.9                    # its pace, world units per second
N_WAKE = 9000                   # the dust it leaves behind on the path
WAKE_TAU = 5.0                  # seconds for that dust to fade
LAB_DIST, LAB_PITCH = 12.4, 0.50   # far enough back that the whole figure stands clear above the quotation
LAB_ZT = 2.75                   # the camera looks at the ground this far in front of the middle
LAB_YAW0, LAB_SWEEP = -0.09, 0.18
LAB_SPREAD = 1.1                # its dust starts this far (gaussian, world units) from where it will lie
LAB_PULL = 0.45                 # and drawn this much in toward the middle: one soft cloud, thin at its edges
SEED_DRAW = 1.8                 # seconds to draw the seed, from "Within two years"
WALL_GO = 2.2                   # seconds for the walls to let go, from "A wandering ascetic": seen at once ...
WALL_STAGGER = 0.2              # ... because the motes set off within this share of it of one another
WALL_SCATTER = 0.22             # and each comes away from its line this far (world units, gaussian)
ARC_DRAW = 0.45                 # each arc takes this share of the drawing, after the seed has begun

# ---- the two who sit
N_ASKS, N_ASKED = 60000, 90000  # motes in the one who asks, and in the one who is asked (seen closer at the end)
FIG_X = 2.0                     # each sits this far from the middle
FIG_SCALE = 1.2
FIG_TURN = 0.30                 # turned this much toward the viewer (radians) from pure profile
FIG_TGT = np.array([0.0, 0.62, 0.0])
FIG_DIST, FIG_PITCH = 6.3, 0.06
END_TGT = np.array([0.85, 0.70, 0.0])       # the last framing: the one who stayed, the five lights, the mote
END_DIST = 5.1
BREATH_DEPTH = 0.02             # how far the chest of the one who is asked moves, in figure units
HERE = 0.42                     # how much brighter he is for a breath when the voice says he is silent
ASK_BREATH, ASK_DEPTH = 4.4, 0.011          # the one who asks breathes quicker and shallower
ARRIVE = (-0.6, 0.05, 0.0)      # the dust of the one who asks comes in from this side, from close by
ASK_AFTER = 0.55                # he begins to gather this long after the walls begin to let go
ASK_FORM = 1.54                 # and is whole this long after that, as his name is said ("Vacchagotta")
ASK_SPREAD = 0.9                # out of a soft cloud this wide about him (world units), not over half the frame
GO_T = 2.3                      # "When the man had left": his light goes out over this long, eased in and out
GO_DRIFT = 0.5                  # as he draws back this far to the left (world units, about 150 px), still inside
GO_BACK = 0.12                  # and a little away from the viewer
GO_EASE = 0.15                  # share of the time he takes to get under way (he is well on his way while still
                                # clearly seen); then he keeps going
GO_SLOW = 0.5                   # and his pace slackens to this share of it as the last of his light goes
GO_LOOSE = 0.6                  # the last part of the fade (this share on) loosens him into a soft cloud
GO_LAG = 0.1                    # the loosest of his motes trail this many seconds behind him

# ---- what is explained: one solid light, the many things, the five
ORB_AT = np.array([-0.36, 0.95, 0.2])       # where the questions hung, a little nearer the middle of the frame
ORB_R = 0.165                   # the one light: a ball of motes this big (world units; about 55 px, read on a phone)
LIGHT_R = 0.030                 # and each of the small lights it turns out to be made of
ORB_IN = 1.4                    # seconds for it to gather, seen gathering, out of warm dust
ORB_SPREAD = 0.5                # how far off (world units, gaussian) that dust starts
ORB_COL = Pal.gold * 1.12       # the same warm gold as the one who sits: made of the same light as the people
BALL_E = 0.50                   # brightness of each of its motes while it is one light (a fine grain, no flat disc)
ORB_GLOW = 33.0                 # and of its soft halo
ORB_GLOW_PX = 36.0              # (its radius, design px)
ORB_BREATH = 2.8                # it breathes, slowly (seconds a breath: one whole breath while it is one light) ...
ORB_SWELL = 0.10                # ... swelling this much (share of its size), its light rising with it
ORB_LOOSEN = 0.30               # how much wider it is once it has shown what it is made of: it stays where it was,
                                # well inside 1.5 times its own size, until "What he did say"
ORB_E = 0.80                    # brightness of each mote of the small lights
HOLD_DRIFT = 0.014              # while it holds, each small light drifts this much about its place (world units)
RING = 2.0                      # "he once had a self": an outline about it, this many times the light's size (about
                                # 1.6 times the cluster's own radius, so a band of dark sky shows between the two)
RING_N = 1500                   # motes on it, close enough to read as one fine line even on a phone
RING_E = 0.27                   # brightness of each mote of the line
RING_GLOW = 0.85                # and of the soft glow about it
RING_COL = mix(ORB_COL, Pal.bone, 0.12)     # warm gold, a little lighter than the people (never the white mote)
RING_TRACE = 1.1                # seconds for it to trace itself round, from "he"
RING_BEADS = 11                 # "had lost it": it breaks into this handful of motes ...
RING_SNAP = 0.4                 # ... (the line gathers into them over this long) ...
RING_GO = 0.85                  # ... which drift outward and fade over this long, while every mote of the
RING_DRIFT = 0.30               #     cluster stays where it is; they drift out this share of its radius
REVEAL = 1.5                    # "of all things": seconds for its gold to give way to the tints it was made of
N_THINGS = 50                   # "all things": this many small lights, ten in each of the five tints
N_PER = 72                      # motes in each
FIELD_C, FIELD_R = (-0.75, 1.07), (1.8, 0.92)     # (an evenly scattered field; each small light's place in the
FIELD_Z = (-0.9, 0.5)           #  cluster lies the way one point of it lies from the middle)
FIELD_GAP = 0.22
FIELD_CLEAR = 0.12
FIELD_HOLE = (-0.5, 1.06)       # (kept as it was, so the random draws after it stay as they were)
HEAP_X = (-0.8, 0.6)            # the row of five runs from here to here (world x), body first
HEAP_Y, HEAP_Z = 0.96, 0.35     # at the height of his heart, a little toward the viewer
HEAP_RISE = 0.10                # the middle of the row stands this much higher
HEAP_R = 0.05                   # radius of each of the five, world units
HEAP_T = 1.8                    # seconds for a small light to go from the cluster to its heap
HOVER = (-0.02, 0.30, 0.08)     # where the single mote waits, from the first of the five
SEEK_OUT = 2.9                  # seconds it takes to come out of the head of the one who sits to that place
SEEK_ARC = 0.10                 # on its way it goes in a low arc, clear above the five
SEEK_REST = 1.5                 # at the end it rests at the last of the five, then drifts on over this long, and its
                                # light goes out as it goes: it does not go back into the one who sits
SEEK_ON = (0.17, 0.03, 0.04)    # how far it drifts on, past the last of the five, into the open (world units; the
                                # one who sits is more than four times as far)
FADE_END = 2.3                  # in the silence at the end everything fades over this long ...
FADE_DONE = 0.36                # ... and is gone this long before the scene's end (the next scene forms after it)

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
    # the slogan, and the cloud its motes hang in before the words are said
    mt = ui.MoteText(SLOGAN, n=24000, style='title', size=SLOGAN_SIZE, cx=SLOGAN_XY[0], cy=SLOGAN_XY[1], seed=17)
    _C['slogan'] = mt
    _C['sl_haze'] = rng.standard_normal((mt.n, 2)) * np.array(SLOGAN_HAZE)
    _C['sl_d2'] = rng.random(mt.n)
    # where the slogan's dust starts: a soft cloud about the words (gaussian, so it thins to nothing outward)
    r2 = np.random.default_rng(727)
    _C['sl_from'] = (np.stack([mt.tx * 0.35 + SLOGAN_XY[0] * 0.65, mt.ty * 0.35 + SLOGAN_XY[1] * 0.65], 1)
                     + r2.standard_normal((mt.n, 2)) * np.array(SLOGAN_CLOUD))
    _init_things(np.random.default_rng(717))
    _C['ask_lag'] = GO_LAG * rand(N_ASKS, 211) ** 4
    # the head of the one who stayed (world): the single mote comes out of it and goes back into it
    P, _, _ = common.figure_cloud(N_ASKED)
    hd = P[P[:, 1] > 0.92].mean(0)
    _C['head'] = core.rot_y(hd[None, :], -(math.pi / 2 - FIG_TURN))[0] * FIG_SCALE + np.array([FIG_X, 0.0, 0.0])
    return _C


def _field_point(rng):
    """A place for one of the small lights: in the ellipse, and well inside the frame as the two are seen."""
    cam = Camera(pos=orbit(FIG_TGT, FIG_DIST, 0.0, FIG_PITCH), target=FIG_TGT, fov=30)
    while True:
        r, a = math.sqrt(rng.random()), rng.random() * 2 * math.pi
        p = np.array([FIELD_C[0] + FIELD_R[0] * r * math.cos(a), FIELD_C[1] + FIELD_R[1] * r * math.sin(a),
                      rng.uniform(*FIELD_Z)])
        sx, sy, _, _ = cam.project(p[None, :])
        if 200.0 < sx[0] < 1400.0 and 120.0 < sy[0] < 930.0:
            return p


def _init_things(rng):
    """The motes of what is explained. The same 3600 are, in turn, one gold ball, a loose cluster of
    fifty small tinted lights where the ball was, and the five lights of the row."""
    m = N_THINGS
    pts = []
    for _ in range(60000):                              # scattered evenly, apart from each other
        if len(pts) == m:
            break
        p = _field_point(rng)
        if (p[0] - FIELD_HOLE[0]) ** 2 + (p[1] - FIELD_HOLE[1]) ** 2 < FIELD_CLEAR ** 2:
            continue
        if any((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 < FIELD_GAP ** 2 for q in pts):
            continue
        pts.append(p)
    while len(pts) < m:                                 # (never, with these numbers)
        pts.append(_field_point(rng))
    at = np.array(pts)
    _C['th_tint'] = np.arange(m) % 5
    _C['th_jit'] = rng.random(m)
    _C['th_ph'] = rng.random((m, 2))
    _C['th_size'] = 0.55 + 0.8 * rng.random(m)          # some of the small lights are larger than others
    n = m * N_PER
    _C['th_of'] = np.repeat(np.arange(m), N_PER)        # which small light each mote belongs to
    g = rng.standard_normal((n, 3))
    rr = rng.random(n)
    v = rng.standard_normal((n, 3))
    v /= np.linalg.norm(v, axis=1, keepdims=True)
    rad = np.where(rng.random(n) < 0.45, 0.94 + 0.06 * rng.random(n), rng.random(n) ** (1.0 / 3.0))
    _C['th_orb'] = v * (ORB_R * rad)[:, None]           # its place in the white ball: nearly half lie on the skin
    _C['th_fld'] = g * (LIGHT_R * (0.4 + 0.9 * rr) * np.repeat(_C['th_size'], N_PER))[:, None]   # in its small light
    _C['th_heap'] = g * (HEAP_R * (0.35 + 0.9 * rr))[:, None]   # in its heap
    _C['th_rr'] = rr
    _C['th_tw'] = 0.4 + 1.2 * rng.random(n) ** 2
    k5 = np.arange(5)
    _C['heap_at'] = np.stack([np.linspace(HEAP_X[0], HEAP_X[1], 5),
                              HEAP_Y + HEAP_RISE * (1.0 - ((k5 - 2) / 2.0) ** 2), np.full(5, HEAP_Z)], 1)
    # where each small light sits in the loose cluster the ball turns out to be (all through the disc it
    # covers, in no order of tint)
    r2 = np.random.default_rng(737)
    k = r2.permutation(m)                                             # an even, seamless disc (sunflower spacing)
    ang = k * 2.39996 + 0.3 * r2.random(m)
    rad = ORB_R * 0.95 * np.sqrt((k + 0.5) / m)                       # filling the disc the ball covers
    _C['th_seed'] = np.stack([rad * np.cos(ang), rad * np.sin(ang), (r2.random(m) - 0.5) * ORB_R * 1.2], 1)
    nr = RING_N                                         # the outline about it, on "he once had a self"
    _C['ring_a'] = (np.arange(nr) + r2.random(nr)) * (2 * math.pi / nr)      # angle, from the top, clockwise
    _C['ring_j'] = r2.standard_normal(nr) * 0.006       # how far off the line (share of its radius): a fine line
    _C['ring_tw'] = 0.7 + 0.6 * r2.random(nr)
    # "had lost it": the handful of motes it breaks into (a little uneven), and which of them each mote joins
    nb = RING_BEADS
    ba = (np.arange(nb) + 0.5 + 0.35 * (r2.random(nb) - 0.5)) * (2 * math.pi / nb)
    _C['bead_a'] = ba
    d = np.abs(((_C['ring_a'][:, None] - ba[None, :]) + math.pi) % (2 * math.pi) - math.pi)
    _C['ring_b'] = np.argmin(d, axis=1)
    _C['bead_out'] = 0.7 + 0.6 * r2.random(nb)         # some drift out farther than others
    _C['bead_e'] = 0.75 + 0.5 * r2.random(nb)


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


def _ease(x, p):
    """0..1 over x in 0..1: sets off at once (the more so the smaller p), and settles slowly."""
    return smoother(np.clip(x, 0.0, 1.0) ** p)


def _read(words):
    """Seconds a line of this many words is held at full strength."""
    return 2.5 + 0.3 * words


# --------------------------------------------------------------------------
# timing: everything hangs on the narration cues
# --------------------------------------------------------------------------
def _times(ctx, T):
    c = {name[3:]: ctx.cue(name, d) for name, d in CUES}
    c['T'] = T
    # the slogan: dust from "It would be easy", the words on the words, let go on "Neither"
    c['s_in'] = min(c['easy'] - SLOGAN_EARLY, c['slogan'] - 2.0)
    c['s_formed'] = c['slogan'] + SLOGAN_SET
    c['s_rel'] = max(c['neither'], c['s_formed'] + 0.6)
    c['s_gone'] = c['s_rel'] + float(np.clip(c['hume'] - 0.8 - c['s_rel'], 3.0, 3.4))
    c['s_life'] = min(1.5, 0.45 * (c['s_gone'] - c['s_rel']))      # a mote is seen this long once it has let go
    c['s_swept'] = c['s_gone'] - c['s_life']                       # the last letter has let go
    # Hume's sentence: each line as its first word is spoken; all of it gone before the next sentence
    c['hq'] = [c['labyrinth'] + d for d in HUME_LINES]
    c['hq1'] = max(c['labyrinth_end'] - 0.07, c['hq'][-1] + 3.0)
    c['by0'] = c['hq'][-1] + 0.8        # the attribution: just after the last line is whole, never ahead of it
    # the labyrinth (its lines must not brighten under words that are still standing)
    c['l_in'] = max(c['hume'], c['s_swept'] + 0.3)
    c['l_formed'] = max(c['l_in'] + 3.0, min(c['hume'] + 5.5, c['labyrinth'] - 1.5))
    c['l_rel'] = max(c['wanderer'] + 0.05, c['l_formed'] + 2.0, c['hq1'])
    c['l_gone'] = c['l_rel'] + WALL_GO                  # the walls are seen to let go at once, on "A wandering"
    c['l_cam'] = c['l_rel'] + 3.2                       # (the camera's slow orbit keeps its own pace)
    c['m0'] = c['l_formed'] - 1.5                       # the mote sets off, outside the mouth
    c['m1'] = max(c['l_rel'] + 0.8, c['m0'] + 5.0)      # and comes to rest as the walls let go
    total = _C['path'][1][-1]
    c['v'] = min(V_MOTE, 0.97 * total / (c['m1'] - c['m0'] - 1.75))
    # the two who sit: the one who asks gathers on "A wandering ascetic", the other is there on "the Buddha"
    c['f_in'] = c['l_rel'] + ASK_AFTER                  # once the walls are loosening, so he is not seen inside them
    c['f_formed'] = max(c['f_in'] + 1.5, min(c['f_in'] + ASK_FORM, c['q1'] - 0.6))    # whole just after his name
    c['b_in'] = max(c['f_in'] + 0.5, min(c['wanderer'] + AT_BUDDHA, c['q1'] - 1.5))
    c['b_formed'] = max(c['b_in'] + 1.3, c['q1'] - 0.2)
    c['breath'] = float(np.clip(c['silent2'] - c['silent1'], 5.0, 8.0))    # a breath begins on each "silent"
    # the camera comes down from the labyrinth to sit with them, and has settled when the question is asked
    c['cam0'] = c['l_rel']
    c['cam1'] = max(c['cam0'] + 3.5, c['q1'] - 0.3)
    # the questions: each from its first word, held long enough to be read, through the silence that answers it
    c['q1_0'] = max(c['q1'], c['f_formed'] - 0.5)
    c['q1_1'] = min(max(c['q1_0'] + Q_IN + _read(4), c['silent1'] + 1.5) + Q_OUT, c['q2'] - 0.3)
    c['q2_0'] = max(c['q2'], c['q1_1'] + 0.3)
    c['q2_1'] = min(max(c['q2_0'] + Q_IN + _read(5), c['silent2'] + 1.5) + Q_OUT, c['explained'] - 1.0)
    # their names: his once his name has been said and he is all but whole; the other's on "the Buddha", both
    # in place before the first question appears. Both go with the second question, so the silence holds only
    # the two who sit.
    c['n_asks'] = min(max(c['f_formed'] - 0.3, c['wanderer'] + AT_VACCHAGOTTA + 0.45), c['q1_0'] - 1.0)
    c['n_asked'] = c['q1_0'] - 1.05
    c['n_off'] = c['q2_1'] - 0.3
    # "When the man had left": he draws back and his light goes out; gone well before "yes"
    c['yes'] = c['explained'] + AT_YES
    c['w_rel'] = max(c['explained'] + 0.05, c['q2_1'] + 0.3)
    c['w_gone'] = c['w_rel'] + GO_T
    # what the Buddha explains, on its words
    c['yes'] = max(c['yes'], c['w_gone'] + 0.3)
    c['all'] = max(c['explained'] + AT_ALL, c['yes'] + ORB_IN + 0.5)
    c['shown'] = c['all'] + REVEAL              # the light has shown what it was made of; the cluster holds
    c['he'] = c['explained'] + AT_HE            # "he once had a self": the outline traces itself round
    c['lost'] = max(c['explained'] + AT_LOST, c['he'] + RING_TRACE + 0.2)     # "had lost it": it breaks
    # "of each thing in turn": the small lights gather by tint, one tint after another, from where they are
    c['e0'] = max(c['taught'] + 0.05, c['shown'] + 1.0)
    c['e_dt'] = 0.6
    c['e_set'] = HEAP_T + 0.35                          # a heap is whole this long after its lights set off
    # and the camera goes in to sit nearer the one who stayed
    c['ce0'] = c['e0']
    c['ce1'] = max(c['ce0'] + 6.0, c['look'] - 0.3)
    # "to be seen": the single mote comes out of the head of the one who sits. "Look at each thing": it
    # visits the five. "whether it really is you": it rests at the last of them, then drifts a little way on,
    # into the open, and its light goes out there. It does not go back into him.
    c['k_in'] = max(c['notbelief'] + 0.25, c['e0'] + 4.0 * c['e_dt'] + c['e_set'])
    c['k_out'] = c['k_in'] + 0.25
    c['k_look'] = max(c['look'], c['k_out'] + SEEK_OUT + 0.3)
    p0 = c['k_look'] + 0.6
    p4 = max(c['really'] - 0.25, p0 + 4 * 0.45)
    c['p'] = [p0 + (p4 - p0) * i / 4.0 for i in range(5)]
    c['k_go'] = max(c['really'] + 0.65, p4 + 0.9)
    c['k_end'] = c['k_go'] + SEEK_REST
    # the long silence after the last words: everything fades, and is gone before the next scene forms
    c['out1'] = T - FADE_DONE
    c['out0'] = min(max(c['out1'] - FADE_END, c['k_end'] + 2.2), c['out1'] - 1.0)
    return c


def _camera(t, c):
    # the labyrinth: a low, slow orbit; it sits in the upper part of the frame, clear of the words
    u = float(np.clip((t - c['l_in']) / (c['l_cam'] - c['l_in']), 0.0, 1.0))
    yaw = LAB_YAW0 + LAB_SWEEP * u
    pos_l = orbit((0.0, 0.0, 0.0), LAB_DIST, yaw, LAB_PITCH)
    tgt_l = np.array([math.sin(yaw) * LAB_ZT, 0.0, math.cos(yaw) * LAB_ZT])
    # the two who sit: level, square on, all but still; nearer the one who stayed for the last part
    ke = float(smoother((t - c['ce0']) / (c['ce1'] - c['ce0'])))
    tgt_f = mix(FIG_TGT, END_TGT, ke)
    yaw_f = -0.025 + 0.05 * float(np.clip((t - c['f_in']) / max(c['T'] - c['f_in'], 1.0), 0.0, 1.0))
    pos_f = orbit(tgt_f, mix(FIG_DIST, END_DIST, ke), yaw_f, FIG_PITCH)
    # between the two the camera comes down to sit with them: a long ease, begun as the walls let go
    kc = float(smoother((t - c['cam0']) / (c['cam1'] - c['cam0'])))
    pos = mix(pos_l, pos_f, kc)
    tgt = mix(tgt_l, tgt_f, kc)
    focus = float(np.linalg.norm(pos - mix(np.zeros(3), tgt_f, kc)))
    return Camera(pos=pos, target=tgt, fov=30, focus=focus, aperture=0.014)


# --------------------------------------------------------------------------
# the parts
# --------------------------------------------------------------------------
def _slogan(fr, t, c):
    """Warm dust gathers out of a soft cloud about the middle (thin and dim at its edges, each mote
    brightening only as it nears its place) and hangs as a long cloud; on the words it closes into
    the letters, firm and white; then they will not hold: from "Neither" they loosen from the left
    and the wind takes them."""
    C = _C
    mt = C['slogan']
    if t < c['s_in'] or t > c['s_gone']:
        return
    n = mt.n
    firm = 1.0 + 0.45 * float(pulse(t, c['slogan'], c['s_rel'] + 0.5, SLOGAN_SET, 0.5))
    E = SLOGAN_E * firm
    if t <= c['s_rel']:
        span = max(c['slogan'] - c['s_in'], 1e-3)
        ka = smoother((t - c['s_in'] - mt.delay * span * 0.45) / (span * 0.55))         # into the cloud
        kb = smoother((t - c['slogan'] - C['sl_d2'] * SLOGAN_SET * 0.3) / (SLOGAN_SET * 0.7))   # into the letters
        P = np.stack([mt.tx / 300.0, mt.ty / 300.0, np.full(n, 52.7)], 1)
        wob = flow(P, t, freq=1.4, speed=0.35, octaves=2, seed=17.0)
        hx = mt.tx + (C['sl_haze'][:, 0] + wob[:, 0] * 36.0) * (1.0 - kb)
        hy = mt.ty + (C['sl_haze'][:, 1] + wob[:, 1] * 36.0) * (1.0 - kb)
        sx, sy = C['sl_from'][:, 0], C['sl_from'][:, 1]
        x = sx + (hx - sx) * ka + wob[:, 0] * (1.0 - ka) * 60.0
        y = sy + (hy - sy) * ka + wob[:, 1] * (1.0 - ka) * 60.0
        white = float(ramp(t, c['slogan'], c['s_formed']))
        near = 0.08 + 0.92 * ka ** 1.2                  # a mote brightens as it nears its place
        near = near + SLOGAN_FIRST * (1.0 - ka)         # (but the soft cloud is seen from the first)
        e = E * mt.tw * near * (0.25 + 0.75 * kb) * float(ramp(t, c['s_in'], c['s_in'] + 0.9))
        fr.points2d(x, y, mix(Pal.gold * 0.85, Pal.bone, white), energy=e, px=0.6)
        return
    # the same motes. On "Neither" the whole line loses its firmness at once: it warms and trembles,
    # and the motes begin to let go, one by one from the left, and are carried off.
    life = c['s_life']
    soft = float(ramp(t, c['s_rel'], c['s_rel'] + 0.35))
    x0, x1 = float(mt.tx.min()), float(mt.tx.max())
    u = (mt.tx - x0) / max(x1 - x0, 1.0)
    start = c['s_rel'] + (c['s_swept'] - c['s_rel']) * (0.78 * u + 0.22 * mt.delay)
    a = np.maximum(t - start, 0.0)                    # seconds since each mote let go
    jx, jy, jz = rand(n, 171), rand(n, 172, 'n'), rand(n, 173)
    P = np.stack([mt.tx / 110.0, mt.ty / 110.0, 2.3 + 2.5 * jz], 1)
    w = flow(P, t, freq=1.0, speed=0.5, octaves=2, seed=17.0)
    shake = 5.0 * soft + 34.0 * a
    g = 0.6 * a + a ** 1.6
    x = mt.tx + w[:, 0] * shake + WIND[0] * g * (0.25 + 1.5 * jx)
    y = mt.ty + w[:, 1] * shake + (WIND[1] + WIND_FAN * jy) * g
    gone = smooth((a - 0.15 * life) / (0.85 * life))
    warm = np.maximum(smooth(a / 0.7), 0.5 * soft)[:, None]
    col = Pal.bone[None, :] + (Pal.gold - Pal.bone)[None, :] * warm
    fr.points2d(x, y, col, energy=E * mt.tw * (1.0 - gone) ** 1.5, px=0.6)


def _let_go(P, Q, e, t, t0, t1):
    """The walls letting go: the release motion.gather gives, made to be seen at once. Every mote sets
    off within a short time of the first (WALL_STAGGER), and its share of the way out grows from the
    moment it sets off (not slowly, as the square of it), so the lines are seen to loosen on the first
    words and are mostly gone a second and a half later."""
    n = len(P)
    span = max(t1 - t0, 1e-3)
    r = np.clip((t - t0 - rand(n, 61) * span * WALL_STAGGER) / (span * (1.0 - WALL_STAGGER)), 0.0, 1.0)
    w = flow(P * 0.9 + 3.1, t, freq=0.9, speed=0.25, octaves=3, seed=33.5)
    Q = Q + (w * 1.3 + np.array([0.15, 0.7, -0.2])) * (r * LAB_SPREAD * 0.6)[:, None]
    Q = Q + core.rand3(n, 62) * (WALL_SCATTER * np.sqrt(r))[:, None]     # the lines break into dust at once
    return Q, e * (1.0 - r) ** 2.2


def _labyrinth(fr, cam, t, c):
    C = _C
    P = C['walls']
    # it gathers the way it is drawn: the seed first, from "Within two years", then the arcs, from the
    # inside out. The dust comes out of one soft cloud about the middle, and a mote brightens only as
    # it nears its place, so the frame is never covered in an even speckle.
    Q = np.empty_like(P)
    e = np.empty(len(P))
    span = c['l_formed'] - c['l_in']
    arc_t = ARC_DRAW * span
    for g, (i0, i1) in enumerate(C['walls_grp']):
        if g == 0:
            g_in, g_set = c['l_in'], c['l_in'] + SEED_DRAW
        else:
            g_in = c['l_in'] + 0.5 * SEED_DRAW + (span - 0.5 * SEED_DRAW - arc_t) * (g - 1) / 7.0
            g_set = g_in + arc_t
        Q[i0:i1], k, e[i0:i1] = motion.gather(P[i0:i1], t, g_in, g_set, seed=31 + g, spread=LAB_SPREAD,
                                              wander=0.6, flatten=(1.0, 0.45, 1.0))
        if t < g_set:
            Q[i0:i1] -= (1.0 - k)[:, None] * P[i0:i1] * LAB_PULL
            e[i0:i1] = (0.05 + 0.95 * k ** 1.5) * float(ramp(t, g_in, g_in + 0.6))
    # on "A wandering ascetic" the walls let go, all of them at once
    if t > c['l_rel']:
        Q, e = _let_go(P, Q, e, t, c['l_rel'], c['l_gone'])
    # the mote and where it is now
    m0, m1, v = c['m0'], c['m1'], c['v']
    # (it and its thread go as the walls go, before the one who asks is seen where they lay)
    sg = float(ramp(t, m0 - 1.2, m0 + 0.3) * (1.0 - ramp(t, c['l_rel'] + 0.3, c['l_rel'] + 1.2)))
    pm = _on_path(_walked(t, m0, m1, v))
    # its light falls on the walls beside it
    d2 = (P[:, 0] - pm[0]) ** 2 + (P[:, 2] - pm[2]) ** 2
    hot = np.exp(-d2 / (2 * 0.24 ** 2)) * sg
    col = Pal.gold[None, :] + (Pal.bone - Pal.gold)[None, :] * (0.6 * hot)[:, None]
    fr.points(cam, Q, col, energy=WALL_E * C['walls_tw'] * e * (1.0 + 1.8 * hot), px=0.55)
    # the ground
    gk = float(ramp(t, c['l_in'] + 1.0, c['l_in'] + 4.0) * (1.0 - ramp(t, c['l_rel'], c['l_gone'] - 0.5)))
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


def _drawn(u):
    """How far he has drawn back (0..1) when u (0..1) of his going is over: under way within GO_EASE,
    so that most of his going is seen while he is still clearly there, then still going, a little
    slower (to GO_SLOW of his pace) as the last of his light goes out. Scalar or array."""
    u = np.clip(u, 0.0, 1.0)
    a, b = GO_EASE, GO_SLOW
    w = np.maximum(u - a, 0.0)
    d = np.where(u < a, u * u / (2.0 * a), a / 2.0 + w - (1.0 - b) * w * w / (2.0 * (1.0 - a)))
    return d / (a / 2.0 + (1.0 - a) * (1.0 + b) / 2.0)


def _going(t, c):
    """(u, d): how far through his going the one who asks is (0..1), and how far he has drawn back
    (0..1), as his light goes out."""
    u = float(np.clip((t - c['w_rel']) / GO_T, 0.0, 1.0))
    return u, float(_drawn(u))


def _asker(fr, cam, t, c):
    """The one who asks (ember, left). He gathers out of a soft cloud of dust that comes in from the
    left, each mote brightening only as it nears its place; he sits and waits; when he has had no
    answer he leaves. He does not turn: still as he sat, he draws back to the left and a little away,
    well inside the frame, and his light goes out gently as he goes; in the last part of it his motes
    loosen into a soft cloud that keeps drifting the way he went.
    Returns (gain, shift): how much of him is still seen, and how far he has moved (world)."""
    P, N, tw = common.figure_cloud(N_ASKS)
    b = motion.breathe(t - c['q1'], period=ASK_BREATH)
    chest = np.exp(-((P[:, 1] - 0.56) / 0.24) ** 2)
    P = P + N * (chest * ASK_DEPTH * b)[:, None]
    ang = math.pi / 2 - FIG_TURN
    home = np.array([-FIG_X, 0.0, 0.0])
    Pr = core.rot_y(P, ang) * FIG_SCALE + home
    Nr = core.rot_y(N, ang)
    if t < c['f_formed']:
        Q, k, _ = motion.gather(Pr, t, c['f_in'], c['f_formed'], seed=43, spread=ASK_SPREAD)
        Q = Q + (1.0 - k)[:, None] * np.array(ARRIVE)
        e = (0.05 + 0.95 * k ** 1.5) * float(ramp(t, c['f_in'], c['f_in'] + 0.6))   # bright only near his place
    else:
        Q, e = Pr.copy(), 1.0
    gain, shift = 1.0, np.zeros(3)
    if t > c['w_rel']:
        u, d = _going(t, c)
        gain = 1.0 - float(smoother(u))                     # his light goes out, eased in and out
        shift = np.array([-GO_DRIFT * d, 0.0, -GO_BACK * d])
        lag = np.clip((t - c['w_rel'] - _C['ask_lag']) / GO_T, 0.0, 1.0)      # the loosest motes trail a little
        dm = _drawn(lag)
        Q[:, 0] -= GO_DRIFT * dm
        Q[:, 2] -= GO_BACK * dm
        loose = float(smooth((u - GO_LOOSE) / (1.0 - GO_LOOSE)))
        if loose > 0:                                       # the last of him: a soft cloud, still drifting left
            w = flow(Pr * 2.2, t, freq=1.0, speed=0.4, octaves=2, seed=47.0)
            Q += w * (0.16 * loose)
            Q[:, 0] -= (0.05 + 0.12 * rand(N_ASKS, 213)) * loose
    if gain <= 0.0:
        return 0.0, shift
    L = shapes.lit(Nr, cam.pos, Pr + shift, key=(0.3, 0.8, 0.7))
    fr.points(cam, Q, Pal.ember, energy=0.15 * (common.FIG_N / N_ASKS) * tw * L * e * gain, px=0.55)
    return gain, shift


def _feet(at, face, scale):
    """The two ends of the ground a seated figure covers, as the camera sees it (scene 4's _feet:
    its lap reaches forward of where it sits). The camera here looks all but straight down -z."""
    mid = np.asarray(at) + np.asarray(face) * (0.12 * scale)
    r = np.array([1.0, 0.0, 0.0])
    return [mid - r * (0.43 * scale), mid + r * (0.43 * scale)]


def _named(fr, cam, t, word, pts, t0, t1, fade=1.0, gain=1.0):
    """A name set under a figure, exactly as scene 4 sets Nāgasena's and the king's: a fine bracket as
    wide as the figure, and the name in small capitals beneath it."""
    k = float(ramp(t, t0, t0 + fade) * (1.0 - ramp(t, t1 - fade, t1))) * gain
    if k <= 0:
        return
    sx, sy, z, _ = cam.project(np.asarray(pts, dtype=np.float64))
    if not np.all(z > 0.2):
        return
    x0, x1 = float(np.min(sx)), float(np.max(sx))
    y = float(np.max(sy)) + UNDER
    xs = np.linspace(x0, x1, max(40, int((x1 - x0) / 1.4)))
    fr.points2d(xs, np.full_like(xs, y - 34), ui.LABEL_COL, energy=0.15 * k, px=0.6)
    ys = np.linspace(y - 45, y - 34, 12)
    for xe in (x0, x1):
        fr.points2d(np.full_like(ys, xe), ys, ui.LABEL_COL, energy=0.15 * k, px=0.6)
    ui.label(fr, t, word, 0.5 * (x0 + x1), y, t0, t1, size=NAME_SIZE, fade=fade, gain=gain)


def _asked(fr, cam, t, c, out=1.0):
    """The one who is asked (gold, right). He is simply there when he is named, and he breathes; a
    breath begins on each "silent". He stays whole to the end of the scene; in its last silence his
    light fades with everything else (out), so the next scene begins on an empty ground."""
    if out <= 0.0:
        return
    P, N, tw = common.figure_cloud(N_ASKED)
    b = motion.breathe(t - c['silent1'], period=c['breath'])
    chest = np.exp(-((P[:, 1] - 0.56) / 0.24) ** 2)
    P = P + N * (chest * BREATH_DEPTH * b)[:, None]
    P = P * np.array([1.0, 1.0 + 0.6 * BREATH_DEPTH * b, 1.0])
    ang = -(math.pi / 2 - FIG_TURN)
    Pr = core.rot_y(P, ang) * FIG_SCALE + np.array([FIG_X, 0.0, 0.0])
    Nr = core.rot_y(N, ang)
    if t < c['b_formed']:
        Q, _, e = motion.gather(Pr, t, c['b_in'], c['b_formed'], seed=44, spread=0.3, wander=0.2)
    else:
        Q, e = Pr, 1.0
    # on each "silent" the light in him rises with the breath and settles again: he is there, and says nothing
    here = float(pulse(t, c['silent1'] + 0.05, c['silent1'] + 3.2, 1.0, 2.0)
                 + pulse(t, c['silent2'] + 0.05, c['silent2'] + 3.2, 1.0, 2.0))
    L = shapes.lit(Nr, cam.pos, Pr, key=(-0.3, 0.8, 0.7))
    fr.points(cam, Q, Pal.gold * 1.12,
              energy=0.15 * (common.FIG_N / N_ASKED) * tw * L * e * (1.0 + 0.16 * b + HERE * here) * out, px=0.55)


def _things(fr, cam, t, c, kg, out=1.0):
    """What is explained. "Yes": one solid light, gathered out of warm dust in the gold of the one who
    sits; it breathes. "Of all things, not one is self": its gold gives way where it is, and it shows
    itself a loose cluster of small lights in the five tints. Through "no ... had lost it" and the silence
    after it the cluster stays as it is, where it was, hardly wider than the light was, drifting a little;
    only an outline about it traces itself round on "he once had a self" and breaks on "had lost it".
    "Of each thing in turn": the small lights go from the cluster, by tint, into the five of the row;
    each of the five is bright as it becomes whole, and again while the single mote is looking at it.
    kg: how present the mote is. out: the fade at the end of the scene."""
    C = _C
    if t < c['yes'] or out <= 0.0:
        return
    of, tint = C['th_of'], C['th_tint']
    # the gold gives way to the tints (rv); later each small light goes to its heap (k2)
    rv = float(ramp(t, c['all'], c['all'] + REVEAL))
    t2 = c['e0'] + tint * c['e_dt'] + C['th_jit'] * 0.35
    k2 = _ease((t - t2) / HEAP_T, 0.75)
    # it breathes: fully while it is one light, a little still as the cluster holds
    b = motion.breathe(t - c['yes'], period=ORB_BREATH)
    swell = 1.0 + ORB_SWELL * (b - 0.5) * (1.0 - 0.6 * rv)
    hold = flow(C['th_seed'] * 6.0 + 5.0, t, speed=0.22, octaves=2, seed=23.0) * (HOLD_DRIFT * rv)
    S0 = ORB_AT + C['th_seed'] * ((1.0 + ORB_LOOSEN * rv) * swell) + hold     # each small light's place in the cluster
    H = C['heap_at'][tint]
    ctr = S0 + (H - S0) * k2[:, None]
    # the five: how bright each is
    level = np.empty(5)
    whole = np.empty(5)
    for i in range(5):
        ti = c['e0'] + i * c['e_dt']
        turn = float(pulse(t, ti + c['e_set'] - 0.8, ti + c['e_set'] + 1.4, 0.8, 1.4))
        seen = float(ramp(t, c['p'][i] - 0.35, c['p'][i]) * (1.0 - ramp(t, c['p'][i] + 0.3, c['p'][i] + 1.5))) * kg
        level[i] = 0.5 + 0.5 * max(turn, seen)
        whole[i] = float(ramp(t, ti + c['e_set'] - 0.8, ti + c['e_set']))
    shim = 0.80 + 0.20 * np.sin(t * (0.5 + 0.5 * C['th_ph'][:, 0]) + 6.2832 * C['th_ph'][:, 1])
    lvl = shim + (level[tint] - shim) * k2
    # the motes
    rr = C['th_rr']
    k2m = _ease((t - t2[of] - 0.08 * rr) / HEAP_T, 0.75)
    rvm = smoother(np.clip((t - c['all'] - 0.25 * rr) / (REVEAL * 0.8), 0.0, 1.0))
    A = ORB_AT + C['th_orb'] * ((1.0 + ORB_LOOSEN * rv) * swell)                 # the one light
    R = S0[of] + C['th_fld'] * 0.55                                            # the same motes, by small light
    B = A + (R - A) * rvm[:, None]
    Q = B + (H[of] + C['th_heap'] - B) * k2m[:, None]
    e = 1.0
    if t < c['yes'] + ORB_IN + 0.05:
        G, k, _ = motion.gather(A, t, c['yes'], c['yes'] + ORB_IN, seed=81, spread=ORB_SPREAD, wander=0.25)
        Q = Q + (G - A)
        e = (0.25 + 0.75 * k) * float(ramp(t, c['yes'], c['yes'] + 0.3))     # its dust is there on the word
    if t > c['e0']:
        Q = Q + flow(Q * 3.0, t, speed=0.5, octaves=2, seed=9.0) * (0.010 * k2m)[:, None]
    # each mote takes its own tint quickly, one after another (so the light is seen to be made of coloured
    # motes, never a washed-out mixture of them)
    kc = smoother(np.clip((t - c['all'] - 0.55 * REVEAL * rr) / (0.3 * REVEAL), 0.0, 1.0))[:, None]
    col = ORB_COL[None, :] + (Pal.five[tint[of]] - ORB_COL[None, :]) * kc
    lift = 1.0 + 0.35 * (b - 0.5) * (1.0 - rv)                                # its light rises with its breath
    base = BALL_E * lift + (ORB_E - BALL_E * lift) * rvm                       # one light, then small lights
    fr.points(cam, Q, col, energy=C['th_tw'] * (base + (1.0 - base) * k2m) * lvl[of] * e * out, px=0.6)
    # the soft halo of the one light, the glow of each small light, and of each of the five
    ok = float(ramp(t, c['yes'] + 0.3, c['yes'] + ORB_IN) * (1.0 - ramp(t, c['all'], c['all'] + REVEAL)))
    if ok > 0:
        fr.points(cam, ORB_AT[None, :], ORB_COL, energy=ORB_GLOW * lift * ok * out, px=ORB_GLOW_PX * swell,
                  kind=0)
    gk = (0.25 + 0.4 * rv) * rv * (1.0 - k2) * shim * C['th_size'] * out
    if gk.max() > 0:
        tc = Pal.five[tint]
        fr.points(cam, ctr, tc + (Pal.bone[None, :] - tc) * 0.3, energy=3.4 * gk, px=2.0, kind=0)
        fr.points(cam, ctr, tc, energy=10.0 * gk, px=11.0, kind=0)
    # "he once had a self": an outline traces itself round the cluster; "had lost it": it breaks into a
    # handful of motes that drift outward and fade. Nothing in the cluster moves or dims for it.
    _ring(fr, cam, t, c, out)
    for i in range(5):
        k = whole[i] * level[i] * out
        if k > 0:
            at = C['heap_at'][i][None, :]
            fr.points(cam, at, mix(Pal.five[i], Pal.bone, 0.3), energy=16.0 * k, px=1.8, kind=0)
            fr.points(cam, at, Pal.five[i], energy=34.0 * k, px=11.0, kind=0)


def _ring(fr, cam, t, c, out=1.0):
    """The outline the confused man imagined about the cluster. On "he once had a self" it traces itself
    round, a fine warm line with a soft glow, well clear of the cluster so dark sky shows between them;
    on "had lost it" it breaks into a handful of motes that drift outward and fade. The loss belongs only
    to the outline: the cluster inside is drawn elsewhere and nothing in it changes."""
    C = _C
    t0, tb = c['he'], c['lost']
    if t < t0 or t > tb + RING_GO + 0.1 or out <= 0.0:
        return
    R = ORB_R * RING
    a = C['ring_a']                                     # from the top, clockwise as seen
    x = float(np.clip((t - t0) / RING_TRACE, 0.0, 1.0))
    prog = (x - 0.3 * math.sin(2.0 * math.pi * x) / (2.0 * math.pi)) * 2.0 * math.pi   # how far round it has been
                                                        # traced: an even stroke, a little gentler at each end
    vis = np.ones_like(a) if x >= 1.0 else np.clip((prog - a) / 0.10, 0.0, 1.0)
    # "had lost it": the line gathers into its handful of motes (kb), which drift outward (kd) and fade
    kb = float(smoother((t - tb) / RING_SNAP))
    kd = float(smooth((t - tb) / RING_GO))
    fade = 1.0 - float(smoother((t - tb - 0.25) / (RING_GO - 0.2)))
    b = C['ring_b']
    ba = C['bead_a'][b]
    da = (a - ba + math.pi) % (2.0 * math.pi) - math.pi
    aa = ba + da * (1.0 - kb)
    live = 1.0 + 0.012 * np.sin(3.0 * a + 0.7 * t)      # a slight life in it while it holds
    out_b = 1.0 + RING_DRIFT * kd * C['bead_out']
    rad = R * (live + C['ring_j'] * (1.0 - kb)) * out_b[b]
    ang = 0.5 * math.pi - aa
    P = ORB_AT + np.stack([rad * np.cos(ang), rad * np.sin(ang), np.zeros_like(ang)], 1)
    el = C['ring_tw'] * vis * (1.0 - kb) ** 1.5 * out
    if el.max() > 0:
        fr.points(cam, P, RING_COL, energy=RING_E * el, px=1.0, kind=0)
        fr.points(cam, P[::3], RING_COL, energy=3.0 * RING_GLOW * el[::3], px=5.0, kind=0)
    # the tip that traces it: a soft warm point, gone as the line closes
    tip = float(ramp(t, t0, t0 + 0.12)) * (1.0 - float(smoother((x - 0.75) / 0.25))) * out
    if tip > 0:
        g = 0.5 * math.pi - prog
        pt = ORB_AT + np.array([[R * math.cos(g), R * math.sin(g), 0.0]])
        fr.points(cam, pt, RING_COL, energy=9.0 * tip, px=2.2, kind=0)
        fr.points(cam, pt, RING_COL, energy=14.0 * tip, px=9.0, kind=0)
    # the handful of motes it breaks into
    eb = kb * fade * out
    if eb > 0:
        g = 0.5 * math.pi - C['bead_a']
        rb = R * out_b
        Pb = ORB_AT + np.stack([rb * np.cos(g), rb * np.sin(g), np.zeros_like(g)], 1)
        fr.points(cam, Pb, RING_COL, energy=8.0 * eb * C['bead_e'], px=2.2, kind=0)
        fr.points(cam, Pb, RING_COL, energy=16.0 * eb * C['bead_e'], px=7.0, kind=0)


def _seeker(fr, cam, t, c, kg, out=1.0):
    """An invitation to look: the single mote comes out of the head of the one who sits, waits above
    the first of the five, and goes along the row. At the last of them it rests a moment, then drifts a
    little way on into the open, toward no one, and its light goes out there. Nothing goes back to sit
    behind his eyes: the looking was not a sixth thing."""
    gain = kg * (1.0 - float(ramp(t, c['k_go'] + 0.3, c['k_end']))) * out
    if gain <= 0:
        return
    at = _C['heap_at']
    near = np.array([0.0, 0.0, 0.08])
    hover = at[0] + np.array(HOVER)
    head = _C['head']
    on = np.array(SEEK_ON)
    pts = [(c['k_in'], hover), (c['k_look'], hover)]
    pts += [(c['p'][i], at[i] + near) for i in range(5)]
    path = motion.Path(pts, glide=1.6, wobble=0.012)
    up = np.array([0.0, 1.0, 0.0])

    def where(tt):
        q = path(tt)
        u = float(smoother((tt - c['k_out']) / SEEK_OUT))              # out of his head, to wait above the first
        q = q + (head - hover) * (1.0 - u) + up * (SEEK_ARC * math.sin(math.pi * u))
        v = float(smoother((tt - c['k_go']) / SEEK_REST))              # from the last, a little way on
        return q + on * v
    motion.draw_seeker(fr, cam, where, t, common.SEEK_COL, energy=70.0, px=2.6, gain=gain)


def render(fr, t, T, ctx):
    if not _C:
        _init()
    c = _times(ctx, T)
    cam = _camera(t, c)

    # ---- the slogan: firm for a moment, then it will not hold
    _slogan(fr, t, c)

    # ---- the labyrinth, the mote walking it, and Hume's confession underneath
    if c['l_in'] < t < c['l_gone'] + 0.5:
        _labyrinth(fr, cam, t, c)
    ui.quote(fr, t, HUME, c['hq'][0], c['hq1'], cy=HUME_Y, size=common.QUOTE_SMALL, times=c['hq'], fade_in=0.7,
             fade_out=0.65)
    ui.label(fr, t, HUME_BY, 960, HUME_BY_Y, c['by0'], c['hq1'], size=common.LABEL, color=ui.ATTR_COL,
             fade=HUME_BY_FADE, dim=0.33)

    # ---- the two who sit, named; two questions; nothing; the one who asked leaves
    out = 1.0 - float(ramp(t, c['out0'], c['out1']))
    face_asks = core.rot_y(np.array([[0.0, 0.0, 1.0]]), math.pi / 2 - FIG_TURN)[0]
    face_asked = core.rot_y(np.array([[0.0, 0.0, 1.0]]), -(math.pi / 2 - FIG_TURN))[0]
    if c['f_in'] < t < c['w_gone'] + 0.4:
        g_asks, shift = _asker(fr, cam, t, c)
        # (both names go with the second question, so the silence after it holds only the two who sit)
        _named(fr, cam, t, NAME_ASKS, _feet(np.array([-FIG_X, 0.0, 0.0]) + 0.6 * shift, face_asks, FIG_SCALE),
               c['n_asks'], c['n_off'], gain=g_asks ** 1.5)
    if t > c['b_in']:
        _asked(fr, cam, t, c, out)
        _named(fr, cam, t, NAME_ASKED, _feet(np.array([FIG_X, 0.0, 0.0]), face_asked, FIG_SCALE),
               c['n_asked'], c['n_off'])
    ui.quote(fr, t, Q1, c['q1_0'], c['q1_1'], cx=Q1_XY[0], cy=Q1_XY[1], size=common.QUOTE, fade_in=Q_IN,
             fade_out=Q_OUT)
    ui.quote(fr, t, Q2, c['q2_0'], c['q2_1'], cx=Q2_XY[0], cy=Q2_XY[1], size=common.QUOTE, fade_in=Q_IN,
             fade_out=Q_OUT)

    # ---- what he explains; of each thing in turn; an invitation to look
    kg = float(ramp(t, c['k_in'], c['k_in'] + 1.2))
    _things(fr, cam, t, c, kg, out)
    _seeker(fr, cam, t, c, kg, out)

    # ---- fewer motes in the air while the two sit and nothing is said
    quiet = float(pulse(t, c['f_in'] + 0.5, c['yes'] + 2.0, 3.0, 3.0))
    return dict(dust=1.0 - 0.5 * quiet)
