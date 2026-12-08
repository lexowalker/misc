"""1. Nothing granted, and the title.

The film opens on nothing: black, then soft dust drifting up out of it, which
thins on "Begin with nothing" to a sparse scatter that drifts in. Three words gather
one under the other as they are spoken, name, face, history, and on "Set them
aside" they blow away one after another. Dark. Then the single mote, attention, alone
at the centre. Four things happen around it, one at a time, each in its own
part of the frame: a sound (ripples, left), a patch of light (a window's light
on a wall, right), a pressure (a cushion with a weight in it and no one to be
seen, below: the very place where the figure will sit), a thought (a wisp of
light that curls, above). They recur together, each on its own time and never quite the same twice (the
pressure, once it is back, stays): a field of happenings with no one in it.
Then the seated figure gathers in the middle, on that cushion, round the mote;
on "somewhere behind the eyes" the mote rises into the head, at eye level, and
everything seems to stream toward it there. The happenings thin out and the
mote brightens in the head. The figure dims to a ghost and rises (the mote with
it), the title gathers beneath it, holds, and lets go.

Nothing begins before its words. Cues (scene-local defaults in brackets):
  no.begin [3]        "Begin with nothing."          (the soft dust that came up out of the black from 1 s
                                                      thins to a sparse scatter near the centre)
  no.name [6.5]       "No name."                     (the word gathers; so with the next two)
  no.body [8]         "No face."                     (the cue has kept its old name)
  no.history [9.5]    "No history."
  no.aside [11.5]     "Set them aside for a few minutes."      (the words let go, in order)
  no.left [16.5]      "What is left?"                (the mote appears)
  no.happening [19.5] "Something is happening."      (the mote swells once and grows livelier)
  no.sound [21.5]     "A sound."
  no.light [23.5]     "A patch of light."
  no.pressure [26]    "A pressure, where you are sitting."
  no.thought [29.5]   "A thought, and then no thought."
  no.doubted [33.5]   "This much cannot be doubted while it is going on."   (the four begin to recur)
  no.occurring [37]   "Experience is occurring."     (all four are there together)
  no.someone [40]     "And it seems to be occurring to someone. To you."    (the figure gathers)
  no.self [43.5]      "To a self, somewhere behind the eyes, that receives it all."  (the mote rises into the
                      head by "eyes", 1.88 s after the cue; the streams end on it)
  no.lookfor [48]     "That self is what we are going to look for."  (the rest fades, the mote brightens)
  no.title [52.5]     the title begins to gather, the figure rises and dims
  no.title_end [61]   the title lets go
The figure lets go in the last three seconds before T, and never later than
1.5 s before it. The mote stays to the end: the dissolve hands it to scene 2.
"""
import math
import numpy as np
from engine import shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, ramp, smooth, smoother, mix
from . import common

# ---- words on screen (edit here)
WORDS = ('name', 'face', 'history')                     # shown at the cues no.name, no.body, no.history
TITLE = 'Neither the Same nor Another'
TITLE_TWO_LINES = 'Neither the Same\nnor Another'      # used only if one line does not fit

WORD_SIZE = 132
WORD_X = 960.0                                          # the three words stand one under the other,
WORD_YS = (318.0, 464.0, 610.0)                         # where scene 9 brings them back at the end of the film
WORD_IN = 0.7                                           # a word is whole and at full strength this long after its cue
WORD_HOLD = 2.8                                         # and stays so at least this long (2.5 s + 0.3 s a word)
WORD_STEP = 0.74                                        # they let go one after another, in the order they came
WORD_OUT = 2.3                                          # and each takes this long to blow away
TITLE_SIZES = (118, 110, 102, common.TITLE, 90, 84)     # the first that fits the safe area is used
TITLE_TRACK = 0.02                                      # tracking, as a fraction of the size
TITLE_AT = (960.0, 742.0)                               # under the ghost of the figure, clear of it
SAFE_X = (140.0, 1780.0)
SAFE_Y = (90.0, 990.0)

# ---- the stage (world units; the figure sits at the origin, ground at y = 0)
TGT = np.array([0.0, 0.44, 0.0])
RISE = 0.18                                   # the camera sinks this far to lift the figure clear of the title
HEAD = shapes.HEAD_CENTER
HOME = np.array([0.0, 0.46, 0.45])            # where the mote waits: the centre of the frame
FRONT = np.array([0.0, 0.74, 0.45])           # where it waits while the figure gathers round it
EYE = np.array([0.0, 1.0, 0.04])              # "somewhere behind the eyes": in the head at eye level, two-fifths
                                              # of the way down from the crown. Scene 2 takes it up from here.
EYE_WOB = 0.006                               # how far it stirs once it rests there (scene 2 uses the same, on film time)
SOUND_AT = np.array([-1.66, 0.62, -0.25])
LIGHT_AT = np.array([1.74, 0.66, -0.5])
PRESS_AT = np.array([0.0, 0.0, 0.13])         # the seat: the very place where the figure will be sitting
THOUGHT_AT = np.array([0.0, 1.44, 0.0])

SOUND_COL = Pal.gold
LIGHT_COL = mix(Pal.bone, Pal.gold, 0.22)
PRESS_COLS = (Pal.ember, Pal.rose)
PRESS_GLOW = mix(Pal.rose, Pal.bone, 0.4)
THOUGHT_COL = mix(Pal.ice, Pal.bone, 0.25)

RINGS = 4
RING_R = 0.70
CUSH_A = 0.84                 # the cushion: half width,
CUSH_H = 0.26                 # thickness with nothing on it,
CUSH_TOP = 0.08               # how far its top then stands above the ground the figure sits on (y = 0),
CUSH_N = (3.0, 5.0)           # and how square its rounded ends are, above and below (it lies flat on the floor)
DENT = (0.34, 0.68)           # the hollow a sitter presses into it: flat to the first half width, none past the second
DENT_D = 0.085                # its depth under the full weight
HAZE_H = 0.30                 # how high above the hollow the weight can be felt
FLOOR_W = 1.40                # half width of the floor line the cushion lies on
LENGTHS = (3.4, 4.0, 4.0, 2.6)        # sound, light, pressure, thought: the first of each, seconds on screen at most
# The field of happenings that recurs from "This much cannot be doubted": each kind keeps its own slightly
# irregular time, so that they never fall into step and the field never plays as one loop. When each one
# begins again, in seconds from "Experience is occurring" (the sound about every 3.3 s, the light about
# every 4.9 s, the thought about every 5.7 s; the pressure, once it is there, stays). As it is said, all
# four are there together
FIELD_STARTS = ((-2.70, 0.65, 3.80, 7.25, 10.40),
                (-2.00, 3.00, 7.75, 12.70),
                (),
                (0.10, 5.80, 11.40))
FIELD_LENGTHS = (2.85, 4.0, 4.0, 2.6)  # seconds each is on screen there (less than the least gap between its starts)
FIELD_LAST = 1.3              # nothing begins anew this close to "what we are going to look for", or after it
# and no return is quite the same as the one before:
SOUND_SHIFT = ((0.0, 0.0, 1.0), (0.07, 0.05, 0.93), (-0.03, -0.06, 1.04), (0.09, -0.02, 0.90),
               (0.03, 0.07, 0.97))                            # the ring's source moved (x, y) and its size
LIGHT_LEVELS = (1.0, 0.76, 1.12, 0.86)                        # the window's light, each time it comes
THOUGHT_SHAPES = (1, 2, 0)     # which stroke each thought draws: 1 a gentle wave, 2 a crook that curls over once;
                               # 0 is the open spiral of the first thought, and it is also the last
PRESS_LOW = 0.72              # the pressure never goes: it eases to no less than this and back, slowly,
PRESS_SWAY = (4.3, 6.9)       # at two unrelated rates (seconds), until someone sits on it
SEAT_U = 0.5                  # the point of its life the pressure stays at in the field: fully pressed in
SOUND_DOT = 0.45              # the ring's source: a small amber dot, about a third as bright as the mote, no white core
TRAIL_V = 0.80                # the mote's trail is whole at this speed (world units a second) and shrinks with it,
                              # to nothing as it settles
FIG_SPREAD = 1.4              # how far off (world units) the figure's dust begins
FIG_IN = 0.6                  # and how soon after "someone" begins that dust is at its strength
DUST_FIRST = 0.9              # the ambient dust before the first word (0.55 under the words)
DUST_IN = (1.0, 3.0)          # it comes up out of the black over these seconds, with the opening's own soft motes:
HAZE_N = 120                  # this many, larger and slower than pin-points, so that they read on a phone
HAZE_KEEP = 16                # of which these, near the centre, stay after "Begin with nothing" and gather into "name"
HAZE_V = (8.0, -3.0)          # their drift, design px per second (about 5 to 9 px a second on a 1600 px frame)
HAZE_R = (8.0, 17.0)          # radius range, design px
HAZE_E = 0.105                # brightness per square px of radius: broad peaks some 25 to 35 levels over the ground
HAZE_THIN = (2.2, 0.6, 0.35)  # the others: over how long after "Begin" they start to go, how long each takes,
                              # and how much fainter all of them grow meanwhile

_C = {}


# --------------------------------------------------------------------------
# geometry, built once
# --------------------------------------------------------------------------
def _fit_title():
    """The title on one line at the largest size that stays inside the safe area;
    failing that, on two lines (the first where the single line would have been)."""
    for text, lines in ((TITLE, 1), (TITLE_TWO_LINES, 2)):
        for s in TITLE_SIZES:
            mt = ui.MoteText(text, n=30000, style='title', size=s, tracking=s * TITLE_TRACK, cx=TITLE_AT[0],
                             cy=TITLE_AT[1] + (lines - 1) * 0.64 * s, seed=5)
            if (mt.tx.min() >= SAFE_X[0] and mt.tx.max() <= SAFE_X[1]
                    and mt.ty.min() >= SAFE_Y[0] and mt.ty.max() <= SAFE_Y[1]):
                return mt
    return mt


def _wisp_curve(m=900):
    """A quick stroke of light: a long, gently rising line that curls inward once and a half at its
    end, like a wisp of smoke. One open spiral, no repeated loops, so that it does not read as writing."""
    s = np.linspace(0.0, 1.0, m)
    th = 3.4 * math.pi * s ** 1.6                       # it winds faster as it goes in
    r = 0.30 * (1.0 - 0.80 * s ** 0.9)
    cx = -0.26 + 0.42 * (1.0 - (1.0 - s) ** 2)          # and the centre of the curl travels to the right
    x = cx - 1.45 * r * np.cos(th)
    y = 0.59 * r * np.sin(th) + 0.04 * s
    return np.stack([x - 0.5 * (x.min() + x.max()), y], 1)


def _stroke_curve(shape, m=900):
    """The strokes the later thoughts draw, each a single open curve (none crosses itself, none
    loops like a letter). 0: the open spiral of the first thought. 1: a gentle wave, drawn right
    to left. 2: a line that rises and curls over once, half a turn, at its end."""
    if shape == 0:
        return _wisp_curve(m)
    s = np.linspace(0.0, 1.0, m)
    if shape == 1:
        x = 0.46 - 0.92 * s
        y = 0.075 * np.sin(2.0 * math.pi * 1.05 * s + 0.25) + 0.08 * s - 0.02
    else:
        w = np.clip((s - 0.30) / 0.70, 0.0, 1.0)
        head = 0.12 + math.radians(195.0) * w ** 1.5        # its heading turns as it goes, tighter at the end
        sp = 1.0 - 0.45 * w
        x = np.cumsum(np.cos(head) * sp)
        y = np.cumsum(np.sin(head) * sp) * 0.55
        k = 0.84 / (x.max() - x.min())
        x, y = x * k, y * k
        y = y - 0.5 * (y.min() + y.max()) + 0.03
    return np.stack([x - 0.5 * (x.min() + x.max()), y], 1)


def _init():
    C = {}
    C['words'] = [ui.MoteText(w, n=7000, style='title', size=WORD_SIZE, cx=WORD_X, cy=WORD_YS[i], seed=21 + i)
                  for i, w in enumerate(WORDS)]
    C['title'] = _fit_title()

    # sound: rings of motes, and the point they leave from
    rng = np.random.default_rng(101)
    m = 2600
    C['ring_ang'] = [(np.arange(m) + rng.random(m)) / m * 2 * math.pi for _ in range(RINGS)]
    C['ring_nz'] = [rng.standard_normal((m, 2)) for _ in range(RINGS)]
    C['ring_tw'] = [0.5 + 1.0 * rng.random(m) ** 2 for _ in range(RINGS)]
    C['tick'] = rng.standard_normal((260, 3))

    # light: a slanted quadrilateral with the shadow of a window's bars in it
    rng = np.random.default_rng(102)
    tl, tr = np.array([-0.14, 0.66]), np.array([0.58, 0.50])
    bl, br = np.array([-0.58, -0.50]), np.array([0.20, -0.68])

    def quad(m, gap, soft):
        """m points in the patch: two panes across, three down, soft at the edges."""
        uv = rng.random((m * 2, 2))
        bars = (np.abs(uv[:, 0] - 0.5) > gap) & (np.abs(uv[:, 1] - 1 / 3) > gap * 0.7) & (np.abs(uv[:, 1] - 2 / 3) > gap * 0.7)
        uv = uv[bars][:m]
        u, v = uv[:, :1], uv[:, 1:]
        xy = (bl * (1 - u) + br * u) * (1 - v) + (tl * (1 - u) + tr * u) * v
        xy = xy + rng.standard_normal(xy.shape) * soft
        fall = 0.34 + 1.05 * (0.7 * uv[:, 1] + 0.3 * (1.0 - uv[:, 0])) ** 1.5     # strongest near the window
        return LIGHT_AT + np.concatenate([xy, np.zeros((len(xy), 1))], 1), fall
    C['light_P'], f = quad(18000, 0.030, 0.010)
    C['light_tw'] = (0.35 + 1.3 * rng.random(len(f)) ** 2) * f
    C['light_D'] = rng.standard_normal((len(f), 3)) * np.array([1.0, 0.7, 0.4])
    C['glow_P'], C['glow_f'] = quad(1500, 0.045, 0.004)       # a soft bed of light under the grain
    C['beam_P'], C['beam_f'] = quad(260, 0.03, 0.0)           # a few motes hanging in the beam

    # pressure: a cushion seen from the side, bearing a weight no one can see. Kept in resting coordinates:
    # x across, v from -1 (underside) to 1 (top) through its thickness.
    rng = np.random.default_rng(103)
    th = np.linspace(0.0, 2 * math.pi, 4001)
    ex = 2.0 / np.where(np.sin(th) >= 0, CUSH_N[0], CUSH_N[1])
    bx = CUSH_A * np.sign(np.cos(th)) * np.abs(np.cos(th)) ** ex
    bv = np.sign(np.sin(th)) * np.abs(np.sin(th)) ** ex
    cum = np.concatenate([[0.0], np.cumsum(np.hypot(np.diff(bx), np.diff(bv) * 0.5 * CUSH_H))])
    m = 7000                                                  # the skin, evenly along the outline
    a = rng.random(m) * cum[-1]
    sx, sv = np.interp(a, cum, bx), np.interp(a, cum, bv)
    m = 12000                                                 # the soft body inside
    q = rng.random((m * 2, 2)) * 2 - 1
    ex = np.where(q[:, 1] >= 0, CUSH_N[0], CUSH_N[1])
    q = q[np.abs(q[:, 0]) ** ex + np.abs(q[:, 1]) ** ex < 1.0][:m]
    fx, fv = q[:, 0] * CUSH_A, q[:, 1]
    top = (1.0 - np.minimum(np.abs(fx) / CUSH_A, 1.0) ** CUSH_N[0]) ** (1.0 / CUSH_N[0])
    C['cu_x'] = np.concatenate([sx, fx])
    C['cu_v'] = np.concatenate([sv, fv])
    C['cu_z'] = rng.standard_normal(len(C['cu_x'])) * 0.012
    # how bright each mote is at rest, and how much it answers to the weight (the top skin most of all)
    C['cu_e'] = np.concatenate([np.where(sv > 0, 0.9, 0.42), 0.10 + 0.34 * np.exp(-(top - fv) / 0.5)])
    C['cu_k'] = np.concatenate([np.where(sv > 0, 1.0, 0.0), 0.5 * np.exp(-(top - fv) / 0.35)])
    C['cu_tw'] = 0.5 + 1.0 * rng.random(len(C['cu_x'])) ** 2

    def skin(x):                                              # v of the top skin above x
        return (1.0 - np.minimum(np.abs(x) / CUSH_A, 1.0) ** CUSH_N[0]) ** (1.0 / CUSH_N[0])
    mg = 4500                                                 # the glow where the weight rests
    C['pg_xi'] = rng.random(mg) * 2 - 1
    C['pg_x'] = C['pg_xi'] * DENT[1] * 0.92
    C['pg_v'] = skin(C['pg_x'])
    C['pg_y'] = rng.standard_normal(mg) * 0.008
    C['pg_tw'] = 0.5 + 1.0 * rng.random(mg) ** 2
    mh = 5000                                                 # the weight itself: dust sinking onto the place
    xi = (rng.random(mh) + rng.random(mh) + rng.random(mh)) / 1.5 - 1.0
    C['hz_x'] = xi * DENT[1] * 0.98
    C['hz_v'] = skin(C['hz_x'])
    C['hz_dome'] = np.sqrt(np.maximum(1.0 - xi * xi, 0.0)) * (0.55 + 0.45 * rng.random(mh))
    C['hz_ph'] = rng.random(mh)
    C['hz_sp'] = 0.10 + 0.07 * rng.random(mh)
    C['hz_z'] = rng.standard_normal(mh) * 0.03
    C['hz_tw'] = 0.4 + 1.2 * rng.random(mh) ** 2
    mf = 2600                                                 # the floor it lies on
    x = (rng.random(mf) * 2 - 1) * FLOOR_W
    C['fl_P'] = PRESS_AT + np.stack([x, CUSH_TOP - CUSH_H + rng.standard_normal(mf) * 0.004, rng.standard_normal(mf) * 0.01], 1)
    C['fl_e'] = (0.5 + 1.0 * rng.random(mf) ** 2) * (1.0 - (np.abs(x) / FLOOR_W) ** 3)

    # thought: points along each stroke, spread across a broad nib (the first, the spiral, exactly as it was)
    C['th'] = []
    for shape in range(3):
        rng = np.random.default_rng(104 if shape == 0 else 140 + shape)
        cv = _stroke_curve(shape)
        seg = np.linalg.norm(np.diff(cv, axis=0), axis=1)
        cum = np.concatenate([[0.0], np.cumsum(seg)])
        m = 6500
        a = np.sort(rng.random(m))
        xs = np.interp(a * cum[-1], cum, cv[:, 0])
        ys = np.interp(a * cum[-1], cum, cv[:, 1])
        nib = np.array([math.cos(0.75), math.sin(0.75)])
        off = (rng.random(m) * 2 - 1) * 0.030 * (0.35 + 0.65 * np.sin(math.pi * a) ** 0.5)
        C['th'].append((a, THOUGHT_AT + np.stack([xs + nib[0] * off, ys + nib[1] * off, rng.standard_normal(m) * 0.004], 1),
                        0.5 + 1.0 * rng.random(m) ** 2))

    # the opening's soft dust (design px): the first HAZE_KEEP lie near the centre and stay to become "name"
    rng = np.random.default_rng(106)
    n, kk = HAZE_N, HAZE_KEEP
    hx = rng.uniform(-60.0, 1980.0, n)
    hy = rng.uniform(-40.0, 1120.0, n)
    hx[:kk] = np.clip(960.0 + rng.standard_normal(kk) * 380.0, 330.0, 1590.0)
    hy[:kk] = np.clip(500.0 + rng.standard_normal(kk) * 150.0, 280.0, 740.0)
    C['op0'] = np.stack([hx, hy], 1)
    C['op_v'] = np.asarray(HAZE_V) * (0.75 + 0.5 * rng.random(n))[:, None]
    C['op_r'] = HAZE_R[0] + (HAZE_R[1] - HAZE_R[0]) * rng.random(n)
    C['op_e'] = HAZE_E * C['op_r'] ** 2 * (0.7 + 0.6 * rng.random(n))
    C['op_ph'] = rng.random(n) * 6.2832
    C['op_off'] = rng.random(n)                     # when each of the others thins away
    cool = (rng.random(n) * 0.5)[:, None]
    C['op_col'] = Pal.gold[None, :] * (1 - cool) + Pal.dusk[None, :] * cool
    C['op_to'] = rng.integers(0, C['words'][0].n, kk)  # the letter-mote of "name" each keeper goes to
    C['op_dl'] = rng.random(kk)

    # streams toward the mote in the head: (from, control, colour, weight, which appearance). They come in
    # from the sides at about eye level (the thought from above), and end on the mote itself
    rng = np.random.default_rng(105)
    S = []
    S.append((SOUND_AT + np.array([0.25, 0.0, 0.0]), np.array([-0.72, 1.06, 0.0]), SOUND_COL, 1.0, 0))
    S.append((LIGHT_AT + np.array([-0.3, 0.05, 0.0]), np.array([0.78, 1.08, -0.05]), LIGHT_COL, 1.0, 1))
    for sx in (-1.0, 1.0):
        S.append((PRESS_AT + np.array([sx * 0.62, 0.02, 0.0]), np.array([sx * 1.02, 0.84, 0.1]), PRESS_GLOW, 0.9, 2))
    S.append((THOUGHT_AT + np.array([0.0, -0.06, 0.0]), np.array([0.05, 1.24, 0.02]), THOUGHT_COL, 0.55, 3))
    m = 900
    C['streams'] = S
    C['st_ph'] = rng.random((len(S), m))
    C['st_sp'] = 0.20 + 0.08 * rng.random((len(S), m))
    C['st_off'] = rng.standard_normal((len(S), m, 3))
    C['st_tw'] = 0.4 + 1.2 * rng.random((len(S), m)) ** 2
    _C.update(C)
    return _C


# --------------------------------------------------------------------------
# cues and camera
# --------------------------------------------------------------------------
def _cues(ctx, T):
    q = ctx.cue
    c = dict(begin=q('no.begin', 3.0), name=q('no.name', 6.5), body=q('no.body', 8.0), history=q('no.history', 9.5),
             aside=q('no.aside', 11.5), left=q('no.left', 16.5), happening=q('no.happening', 19.5),
             sound=q('no.sound', 21.5), light=q('no.light', 23.5), pressure=q('no.pressure', 26.0),
             thought=q('no.thought', 29.5), doubted=q('no.doubted', 33.5), occurring=q('no.occurring', 37.0),
             someone=q('no.someone', 40.0), self=q('no.self', 43.5), lookfor=q('no.lookfor', 48.0),
             title=q('no.title', 52.5), title_end=q('no.title_end', 61.0))
    # "To a self, somewhere behind the EYES": the word, by its measured distance from the cue on "self"
    c['eyes'] = c['self'] + 1.88
    # the figure lets go at the end of the scene (the mote stays: scene 2 takes it over)
    c['release'] = min(max(c['title_end'] + 0.5, T - 3.0), T - 1.5)
    c['gone'] = c['release'] + 3.0
    # each first appearance begins on its words, never before them, has its moment, and passes as the next one comes
    a = [c['sound'] + 0.05, c['light'], c['pressure'], c['thought'] + 0.03]   # sound, thought: on their first word, "A"
    nxt = [c['light'] + 1.3, c['pressure'] + 1.4, c['thought'] + 1.0, c['doubted'] - 0.4]
    c['first'] = [(a[i], max(a[i] + 1.4, min(a[i] + LENGTHS[i], nxt[i]))) for i in range(4)]
    # the field: when each kind begins again (nothing new close to "what we are going to look for")
    c['field'] = [np.array([c['occurring'] + d for d in FIELD_STARTS[i] if c['occurring'] + d <= c['lookfor'] - FIELD_LAST])
                  for i in range(4)]
    # the pressure stops easing and stays at its full weight as the figure comes to sit on it
    c['seated'] = c['someone'] + FIG_IN + 1.0
    return c


def _camera(t, T, c):
    u = float(np.clip(t / max(T, 1.0), -0.05, 1.05))
    rise = float(smoother((t - c['title']) / 3.2))               # the figure moves up to make room for the title
    tgt = TGT + np.array([0.0, -RISE * rise, 0.0])
    return Camera(pos=orbit(tgt, 5.0 - 0.35 * float(smooth(u)), -0.035 + 0.07 * u, 0.05), target=tgt, fov=35,
                  aperture=0.012)


# --------------------------------------------------------------------------
# the four appearances. Each is drawn for one occurrence: u runs 0..1 over
# its time on screen, and it is dark at both ends.
# --------------------------------------------------------------------------
def _sound(fr, cam, C, t, u, gain, var=-1):
    """Concentric ripples spreading from a point. var: which return in the field (-1: the first sound),
    each from a source moved a little, each a little different in size."""
    at, R = SOUND_AT, RING_R
    if var >= 0:
        sx, sy, sc = SOUND_SHIFT[var % len(SOUND_SHIFT)]
        at, R = SOUND_AT + np.array([sx, sy, 0.0]), RING_R * sc
    du = 0.13
    life = 1.0 - (RINGS - 1) * du
    for j in range(RINGS):
        w = (u - j * du) / life
        if not 0.0 < w < 1.0:
            continue
        r = R * (1.0 - (1.0 - w) ** 2.2)
        nz = C['ring_nz'][j]
        rr = r + nz[:, 0] * (0.004 + 0.012 * w)
        ang = C['ring_ang'][j]
        P = at + np.stack([rr * np.cos(ang), rr * np.sin(ang), nz[:, 1] * 0.01], 1)
        e = 0.62 * (1.0 - w) ** 1.5 * float(ramp(w, 0.0, 0.07)) * (0.88 ** j)
        fr.points(cam, P, SOUND_COL, energy=e * gain * C['ring_tw'][j], px=0.6)
        # the point it comes from, struck each time a ring leaves: a small amber dot, never as bright
        # or as white as the mote (that is the only white point on the screen)
        fr.points(cam, at + C['tick'] * 0.012, mix(Pal.ember, SOUND_COL, 0.55),
                  energy=SOUND_DOT * gain * float(ramp(w, 0.0, 0.085)) * math.exp(-w / 0.09), px=0.6)


def _light(fr, cam, C, t, u, gain, var=-1):
    """A patch of light, as from a window on a wall. It brightens and dims (in the field, to a
    different strength each time it comes)."""
    if var >= 0:
        gain = gain * LIGHT_LEVELS[var % len(LIGHT_LEVELS)]
    env = float(smooth(u / 0.34) * (1.0 - smooth((u - 0.56) / 0.44)))
    if env <= 0:
        return
    P = C['light_P']
    # the light wavers a little, as if leaves moved outside
    dap = 0.80 + 0.30 * np.sin(4.1 * P[:, 0] + 2.3 * P[:, 1] + 0.55 * t) * np.sin(3.3 * P[:, 1] - 0.4 * t + 1.0)
    Q = P + flow(P * 2.0, t, speed=0.3, octaves=2, seed=4.0) * 0.012
    Q = Q + C['light_D'] * (0.16 * (1.0 - env) ** 2)
    fr.points(cam, Q, LIGHT_COL, energy=0.78 * env * gain * C['light_tw'] * dap, px=0.7)
    fr.points(cam, C['glow_P'], LIGHT_COL, energy=7.5 * env ** 1.5 * gain * C['glow_f'], px=8.0, kind=0)
    B = C['beam_P'] + flow(C['beam_P'] * 1.3, t, speed=0.25, octaves=2, seed=5.0) * 0.06
    fr.points(cam, B, LIGHT_COL, energy=3.2 * env * gain * C['beam_f'] * motion.shimmer(len(B), t, seed=5, depth=0.9),
              px=1.0, kind=0)


def _pressure(fr, cam, C, t, u, gain, var=-1):
    """The pressure of sitting. A cushion seen from the side, with someone's weight in it
    though no one is to be seen: its top is pressed into a hollow, its sides swell, and it
    glows where the weight rests. Later the figure gathers in exactly that hollow."""
    env = float(smooth(u / 0.2) * (1.0 - smooth((u - 0.74) / 0.26)))
    if env <= 0:
        return
    press = float(smoother((u - 0.06) / 0.36) * (1.0 - smoother((u - 0.70) / 0.28)))
    throb = 1.0 + 0.08 * math.sin((u - 0.42) * 20.0) * press
    q = 0.40 + 0.60 * press * throb              # how far the top is pressed in: it is being sat on all along

    def place(x, v, lift=0.0):
        """Resting coordinates -> the world, with the weight on."""
        h = 0.5 * (v + 1.0)
        ax = np.abs(x)
        dent = 1.0 - smoother((ax - DENT[0]) / (DENT[1] - DENT[0]))
        swell = np.exp(-((ax - DENT[1] - 0.03) / 0.12) ** 2)
        y = CUSH_TOP - CUSH_H * (1.0 - h) - DENT_D * q * dent * h ** 1.2 + 0.024 * q * swell * h + lift
        xx = x * (1.0 + 0.035 * q * (1.0 - v * v))
        return xx, y, dent

    # the cushion, and the floor it lies on
    x, y, dent = place(C['cu_x'], C['cu_v'])
    P = PRESS_AT + np.stack([x, y, C['cu_z']], 1)
    P = P + flow(P * 3.0, t, speed=0.35, octaves=2, seed=6.0) * 0.005
    e = C['cu_e'] * (0.55 + 0.75 * press * dent * C['cu_k'])
    fr.points(cam, P, PRESS_COLS[1], energy=0.62 * e * env * gain * C['cu_tw'], px=0.6)
    fr.points(cam, C['fl_P'], PRESS_COLS[1], energy=0.16 * env * gain * C['fl_e'], px=0.6)

    # where the weight rests
    x, y, dent = place(C['pg_x'], C['pg_v'], C['pg_y'])
    P = PRESS_AT + np.stack([x, y, np.zeros(len(x))], 1)
    xi = C['pg_xi']
    e = 1.5 * np.sqrt(1.0 - xi * xi) * dent * (0.25 + 0.75 * press) * throb
    fr.points(cam, P, PRESS_GLOW, energy=e * env * gain * C['pg_tw'], px=0.65)

    # the weight: dust that sinks slowly onto the place and is brightest where it comes to rest
    sk = 1.0 - (C['hz_ph'] + t * C['hz_sp']) % 1.0
    x, y, dent = place(C['hz_x'], C['hz_v'], HAZE_H * C['hz_dome'] * sk ** 1.7 + 0.006)
    P = PRESS_AT + np.stack([x, y, C['hz_z']], 1)
    P = P + flow(P * 3.0, t, speed=0.35, octaves=2, seed=7.0) * 0.008
    e = (1.0 - sk) ** 1.5 * smooth(sk / 0.08) * (0.35 + 0.65 * press)
    fr.points(cam, P, PRESS_COLS[0], energy=0.75 * e * env * gain * C['hz_tw'], px=0.6)


def _thought(fr, cam, C, t, u, gain, var=-1):
    """A quick wisp of light that draws itself, curls, and is gone. The first is the open spiral;
    each return in the field draws another stroke (THOUGHT_SHAPES)."""
    a, P, tw = C['th'][THOUGHT_SHAPES[var % len(THOUGHT_SHAPES)] if var >= 0 else 0]
    age = u - 0.40 * a                    # the pen runs along the curve in the first part of the life
    live = age > 0
    if not live.any():
        return
    age = np.where(live, age, 0.0)
    fade = 1.0 - smooth((age - 0.22) / 0.36)
    loose = smooth((age - 0.18) / 0.40)
    Q = P + (flow(P * 3.0, t, speed=0.5, octaves=2, seed=8.0) * 0.07 + np.array([0.02, 0.07, 0.0])) * (loose ** 2)[:, None]
    e = (0.55 + 1.5 * np.exp(-age / 0.035)) * fade * live * float(smooth(u / 0.04))     # the pen comes down softly
    fr.points(cam, Q, THOUGHT_COL, energy=e * gain * tw, px=0.6)


KINDS = (_sound, _light, _pressure, _thought)


def _haze(fr, C, c, t):
    """The opening: soft motes come up out of the black and drift. On "Begin with nothing" they thin,
    leaving a sparse scatter near the centre that drifts in and, on "No name", goes into the word."""
    a = float(ramp(t, DUST_IN[0], DUST_IN[1]))
    if a <= 0.0 or t > c['name'] + WORD_IN + 0.3:
        return
    kk = HAZE_KEEP
    P0 = C['op0']
    x = P0[:, 0] + C['op_v'][:, 0] * (t - DUST_IN[0])
    y = P0[:, 1] + C['op_v'][:, 1] * (t - DUST_IN[0])
    w = flow(np.stack([P0[:, 0] / 350.0, P0[:, 1] / 350.0, C['op_ph']], 1), t, speed=0.25, octaves=2, seed=3.0) * 14.0
    x, y = x + w[:, 0], y + w[:, 1]
    e = C['op_e'] * a * (0.85 + 0.15 * np.sin(0.5 * t + C['op_ph']))
    r = C['op_r'].copy()
    # the others thin away as "Begin with nothing" is said: from "Begin", one by one, most of them soon
    # (clearly sparser by "nothing"), the last of them gone by about three seconds after it
    t_off = c['begin'] + HAZE_THIN[0] * C['op_off'][kk:] ** 1.5
    e[kk:] *= (1.0 - smooth((t - t_off) / HAZE_THIN[1])) * (1.0 - HAZE_THIN[2] * float(smooth((t - c['begin']) / 0.9)))
    # the keepers drift in a little toward where the word will be ...
    mt = C['words'][0]
    wx, wy = WORD_X, WORD_YS[0]
    pull = 0.06 * float(smooth((t - c['begin']) / max(c['name'] - c['begin'], 0.5)))
    x[:kk] += (wx - x[:kk]) * pull
    y[:kk] += (wy - y[:kk]) * pull
    # ... and on its cue go into it with the word's own dust, shrinking and fading as they arrive
    k = smoother((t - c['name'] - C['op_dl'] * WORD_IN * 0.45) / (WORD_IN * 0.55))
    j = C['op_to']
    x[:kk] += (mt.tx[j] - x[:kk]) * k
    y[:kk] += (mt.ty[j] - y[:kk]) * k
    r[:kk] *= 1.0 - 0.8 * k
    e[:kk] *= (1.0 - k) ** 1.5
    fr.points2d(x, y, C['op_col'], energy=e, px=r, kind=1)


def _field(c, i, tt):
    """Where appearance i is in its recurring life at time(s) tt: (u, k), u in 0..1 while it is on
    screen (2 when nothing of that kind is), k which return it is. Each kind keeps its own times
    (FIELD_STARTS); as "That self is what we are going to look for" comes near, nothing begins anew:
    what is there plays out and fades, and the field only thins. The pressure, once there, stays."""
    tt = np.asarray(tt, dtype=np.float64)
    st = c['field'][i]
    if i == 2:
        return np.full(tt.shape, SEAT_U), np.zeros(tt.shape, dtype=np.int64)
    if len(st) == 0:
        return np.full(tt.shape, 2.0), np.zeros(tt.shape, dtype=np.int64)
    k = np.searchsorted(st, tt, side='right') - 1
    kc = np.clip(k, 0, len(st) - 1)
    u = np.where(k >= 0, (tt - st[kc]) / FIELD_LENGTHS[i], 2.0)
    return u, kc


def _happening(c, i, tt):
    """How strongly appearance i is present at times tt (array), 0..1, in the recurring field."""
    u, _ = _field(c, i, tt)
    return np.where(u < 1.0, smooth(u / 0.25) * (1.0 - smooth((u - 0.6) / 0.4)), 0.0)


def _press_level(c, t):
    """How strongly the pressure is felt in the field: it eases a little and comes back, slowly and
    never in step with anything else, and is steady once someone sits on it."""
    w = (0.5 + 0.5 * math.sin(2 * math.pi * t / PRESS_SWAY[0] + 1.0)) * (0.65 + 0.35 * math.sin(2 * math.pi * t / PRESS_SWAY[1]))
    return 1.0 - (1.0 - PRESS_LOW) * w * (1.0 - float(ramp(t, c['someone'], c['seated'])))


def _streams(fr, cam, C, c, t, gain, end):
    """Faint streams from each appearance to the mote in the head (`end`). A mote sets out
    while its appearance is happening, so each occurrence sends a wave inward; each runs
    right into the point and goes out there."""
    for k, (A, B, col, wt, kind) in enumerate(C['streams']):
        sp = C['st_sp'][k]
        u = (C['st_ph'][k] + t * sp) % 1.0
        uu = u[:, None]
        P = (1 - uu) ** 2 * A + 2 * (1 - uu) * uu * B + uu ** 2 * end
        sw = (1.0 - u) ** 1.5
        P = P + C['st_off'][k] * (0.004 + 0.061 * sw)[:, None]
        P = P + flow(P * 2.5, t, speed=0.4, octaves=2, seed=11.0 + k) * (0.02 * sw)[:, None]
        e = smooth(u / 0.14) * (1.0 - smooth((u - 0.93) / 0.07)) * (0.35 + 0.9 * u)
        e = e * (0.22 + 0.78 * _happening(c, kind, t - u / sp))
        fr.points(cam, P, col, energy=0.58 * wt * gain * e * C['st_tw'][k], px=0.6)


def _mote(c, t0):
    """-> seek(tt): where the single mote is at scene time tt. Alone at the centre, drawn a little toward
    each thing that happens; the figure gathers round it; on "somewhere behind the eyes" it rises into
    the head, at eye level, and rests there (scene 2 takes it up from the same place)."""
    pts = [(c['left'], HOME)]
    for i, st in enumerate((SOUND_AT, LIGHT_AT, PRESS_AT, THOUGHT_AT)):
        d = (st - HOME) * np.array([1.0, 1.0, 0.0])
        pts.append((c['first'][i][0] + 1.7, HOME + 0.2 * d / np.linalg.norm(d)))     # it follows; it does not lead
    pts.append((min(c['doubted'] + 0.5, c['first'][3][1] + 1.2), HOME))      # "and then no thought": it comes back
    pts.append((mix(c['someone'], c['self'], 0.8), FRONT))          # the figure gathers round it
    pts.append((c['eyes'], EYE))                   # "somewhere behind the EYES": it rises into the head, and stays there
    for i in range(1, len(pts)):                   # keep the waypoints in order whatever the cues do
        pts[i] = (max(pts[i][0], pts[i - 1][0] + 0.05), pts[i][1])
    path = motion.Path(pts, glide=1.5, wobble=0.0)
    t_up = pts[-1][0]

    def seek(tt):                                  # never quite still, and livelier once something is happening;
        amp = 0.010 + 0.014 * float(ramp(tt, c['happening'], c['happening'] + 2.0))      # quieter in the head.
        amp = mix(amp, EYE_WOB, float(ramp(tt, t_up - 1.5, t_up)))
        tg = tt + t0                               # its stir runs on film time, so scene 2 can carry it on exactly
        return path(tt) + amp * np.array([math.sin(0.83 * tg), math.sin(1.21 * tg + 1.0), math.sin(0.57 * tg + 2.0)])
    return seek


# --------------------------------------------------------------------------
# the scene
# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _cues(ctx, T)
    cam = _camera(t, T, c)
    seek = _mote(c, ctx.start)

    # ---- the opening's soft dust, thinning to a scatter that goes into the first word
    _haze(fr, C, c, t)

    # ---- no name, no face, no history: each word gathers as it is spoken and stays, one under the other.
    #      On "Set them aside" they let go, one after another, in the order they came.
    for i, mt in enumerate(C['words']):
        t_in = (c['name'], c['body'], c['history'])[i]
        rel = max(c['aside'] + 0.05 + WORD_STEP * i, t_in + WORD_IN + WORD_HOLD)
        if t_in < t < rel + WORD_OUT:
            # MoteText brightens over 1.5 s; these are single spoken words, so bring them up in WORD_IN
            quick = float(ramp(t, t_in, t_in + WORD_IN)) / max(float(ramp(t, t_in, t_in + 1.5)), 1e-6)
            mt.draw(fr, t, t_in, t_in + WORD_IN, rel, rel + WORD_OUT, energy=0.40 * quick, drift=1.3)

    # ---- the four appearances: first one at a time ...
    for i, fn in enumerate(KINDS):
        a, b = c['first'][i]
        if a < t < b:
            fn(fr, cam, C, t, (t - a) / (b - a), 1.0)
    # ... then recurring together, gently: a field of happenings
    #     (they thin out, and the streams with them, as "That self is what we are going to look for" is said)
    gB = float(ramp(t, c['doubted'] + 0.1, c['doubted'] + 2.4) * (1.0 - ramp(t, c['lookfor'], c['lookfor'] + 2.4)))
    if gB > 0:
        for i, fn in enumerate(KINDS):
            u, k = _field(c, i, t)
            if 0.0 < float(u) < 1.0:
                fn(fr, cam, C, t, float(u), 0.62 * gB * (_press_level(c, t) if i == 2 else 1.0), int(k))

    # ---- someone: the figure gathers, there by "To you". Then "a self ... that receives it all":
    #      everything seems to arrive at the mote, now in its head
    t_in = c['someone']
    t_formed = max(mix(c['someone'], c['self'], 0.85), t_in + 2.0)
    ghost = float(ramp(t, c['title'], c['title'] + 2.6))
    if t_in < t < c['gone']:
        # its dust starts near and shows at once (the gather brightens over 1.5 s; here over FIG_IN)
        quick = float(ramp(t, t_in, t_in + FIG_IN)) / max(float(ramp(t, t_in, t_in + 1.5)), 1e-6)
        # at the end it only loosens, rising a little: scene 2 opens on this same view and regathers it where it sits
        common.draw_figure(fr, cam, t, t_in, t_formed, c['release'], c['gone'], energy=(1.0 - 0.78 * ghost) * quick,
                           spread=FIG_SPREAD, lift=(0.1, 0.45, 0.0))
    gS = float(ramp(t, c['self'] + 0.1, c['self'] + 2.4) * (1.0 - ramp(t, c['lookfor'] + 0.2, c['lookfor'] + 2.6)))
    if gS > 0:
        _streams(fr, cam, C, c, t, gS, seek(t))

    # ---- the single mote (see _mote)
    look = float(ramp(t, c['lookfor'], c['lookfor'] + 2.5))
    aside = float(ramp(t, c['someone'], c['someone'] + 2.0)) * (1.0 - look)      # quieter while the figure arrives
    alive = 1.0 + 0.14 * math.sin(t * 1.9) + 0.06 * math.sin(t * 4.3 + 1.0)
    stir = float(ramp(t, c['happening'], c['happening'] + 0.84)                  # "Something is happening": it swells once,
                 * (1.0 - ramp(t, c['happening'] + 0.84, c['happening'] + 2.34)))   # at its height on "happening"
    # it brightens as it is named the thing we will look for, to the strength scene 2 takes it up at (66)
    en = (26.0 + 8.0 * float(ramp(t, c['happening'], c['happening'] + 1.5)) + 24.0 * stir + 32.0 * look) * alive
    # it stays at its strength to the end: the cross-dissolve hands it to scene 2, which has it in the same place
    sg = float(ramp(t, c['left'] + 0.2, c['left'] + 2.6))
    # its trail is as long as its speed now makes it, so that none is left hanging once it stops
    v = float(np.linalg.norm(seek(t) - seek(t - 0.05))) / 0.05
    motion.draw_seeker(fr, cam, seek, t, common.SEEK_COL, energy=en * (1.0 - 0.4 * aside), px=2.0 + 0.6 * look, gain=sg,
                       trail=0.9 * float(smooth(v / TRAIL_V)))

    # ---- the title: it gathers from its cue, holds, and has blown away by the time scene 2 has faded up
    t_set = c['title'] + float(np.clip(0.45 * (c['title_end'] - c['title']), 1.2, 3.2))
    t_go = max(c['title_end'], t_set)
    C['title'].draw(fr, t, c['title'], t_set, t_go, max(min(t_go + 3.0, T + 0.6), t_go + 1.6), energy=0.5)

    # ---- the ambient dust comes up out of the black with the opening's own (DUST_IN); it thins from "Begin
    #      with nothing" as the line is said, and stays quieter under the words; more once things happen
    first = float(ramp(t, DUST_IN[0], DUST_IN[1]))
    first = first * mix(DUST_FIRST, 0.55, float(ramp(t, c['begin'], max(min(c['name'], c['begin'] + 2.5), c['begin'] + 1.0))))
    dust = first + 0.45 * float(ramp(t, c['happening'], c['occurring']))
    return dict(dust=dust)
