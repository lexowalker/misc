"""8. What changes.

The seated figure gathers out of the dark, the same figure as in scenes 1 to
3 and 5, seen from the front. The single mote looks through it once more and
nothing is missing: the figure warms, whole; the light of a window falls on a
wall (seeing) and a sound spreads in gold rings (hearing), drawn as scene 1
drew them. Two other people gather close, turned toward the one in the middle,
in the pale gold of Nagasena: one about as tall, one a little further back
(the people you love). The near one calls and the figure answers (the name);
a thread of light runs from hand to hand and draws up on "bind" (the
promises). In the pause that follows the light on the two eases down to a low
glow, and the thread to a steady low light that is kept through the weight and
its release; it goes with the turn to Hume. They stay where they are, seated
and breathing, to the end.

Then a weight: on "a weight" a small cairn of five flat stones appears whole
above the head, in the dull cool grey of the stone in scene 6, narrower than the
shoulders, and comes down onto the crown in one short eased descent; the head
dips a little as it lands, and the camera eases back. The strain is carried in
the body: the shoulders are drawn down, the trunk settles a little, the upper
back rounds and the head nods a little, but the head is never pushed down into
the shoulders. It bears down harder at "defending" and at "the same"; on "the
same" the figure tries to straighten, and the weight presses it down again,
three times, less each time. At "the five heaps" each stone takes its own
heap's colour where it lies, scene 5's colours from body at the top to knowing
at the foot, whole by "a burden". From "Craving picks it up" the strain builds:
the shoulders sink, the figure dims. At "laid down" the cairn is lifted up off
the crown and out to the side, clear of the head, then carried on in a high arc
up and to the left, well clear above the head of the one at the left, and only
beyond that one's outline brought straight down (it passes over no shoulder, arm
or lap) and set on the open ground to the left of the one at the left, its foot
on the line that one sits on, an upright, square stack, with a short settle; it
touches no one. It rests there, dims slowly and fades with the thread as Hume is
named. The figure straightens and turns toward gold. It is whole throughout:
what goes is the weight.

Hume: the gold goes out of the figure ("no such release") and his name comes up
under it, as scene 2 set it, until "what rescued him"; the framing holds, and at
"left him low" the three sink a little, the two dim a little and the glow of the
one in the middle sinks by about a third. At "what rescued him"
the camera rises and draws back until it looks down on the three as on a
table, and the two come round to sit at either end of where the board will
be; at "but dinner" the three warm again, a candle gathers between them and
cups stand at the far side. With the quotation the board grows out from the
candle's place in front of the three; the dice turn and two checkers slide to
make a point, and Hume's sentence sits under it. At the end the board lets go,
the words fade, and the light goes down on three people still sitting
together.

Cues (scene-local defaults in brackets; a missing cue follows the one before
it at the default spacing):
  wc.look [2]              "And if you look, and find no owner?"   (the figure is whole by then)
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
Moments with no cue of their own are placed from the cue before them by the
measured time of the word (LOVE_W, PROMISE_W, BIND_W, WEIGHT_W, CRAVE_W, LOW_W,
RESCUE_W, DINNER_W), or as fractions of the cue interval they fall in (FIVE_AT,
FRIENDS_AT, LINE2_AT, MERRY_AT).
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
QUOTE_CY = 736          # lower third: the attribution's last pixel sits at y 863 (80% of the frame); the table is kept above it
Q_FADE_IN = 0.8
Q_FADE_OUT = 1.1
Q_READ = 2.5 + 0.3 * 16 + 0.2   # seconds the whole card stays at full strength (16 words, and a little over)
# the one in the middle has been "you"; on "Hume claimed" it is named, as scene 2 names Hume (the same
# label, size, fine bracket as wide as the lap and gap below the ground; the drawing is duplicated here),
# and the name is gone before "what rescued him", long before the quotation card or the candle
NAME = 'David Hume'
NAME_SIZE = 30
UNDER = 62
FEET_ENDS = np.array([[-0.43, 0.0, 0.12], [0.43, 0.0, 0.12]])   # the ground the seated figure covers (as scene 2)
NAME_W = 0.17           # it begins to come up this long after wc.hume ("Hume", at 0.05)
NAME_FADE = 1.0

# ---- the single mote: set to False to leave it out of the opening
SEEKER_LOOKS = True     # "if you look": it passes through the figure once more

# ---- words inside a clip with no cue of their own: seconds after the cue before them, as recorded
LOVE_W = 0.72           # "love"             (after wc.love)
PROMISE_W = 2.95        # "promises"         (after wc.name)
BIND_W = 4.03           # "bind"
LOW_W = 4.39            # "left him low"     (after wc.hume)
RESCUE_W = 5.71         # "what rescued him"
DINNER_W = 8.11         # "but dinner"
CRAVE_W = 1.36          # "Craving picks it up" (after wc.burden; the word is at 1.12): the strain begins to build

# ---- colours (all from the house palette)
COL_FIG = Pal.ember                         # the one who sits: the figure of scenes 1, 2, 3 and 5
COL_LOVED = Pal.gold * 1.1                  # the people round it: the pale gold Nagasena has in scene 4
COL_TABLE = mix(Pal.gold, Pal.ember, 0.4)   # the same two at Hume's table, warmer, one company with the third
LIGHT_COL = mix(Pal.bone, Pal.gold, 0.22)   # seeing: the window's light of scene 1
SOUND_COL = Pal.gold                        # hearing: the rings of scene 1
COL_CALL = mix(Pal.gold, Pal.bone, 0.5)
COL_THREAD = mix(Pal.gold, Pal.bone, 0.45)
COL_CANDLE = mix(Pal.gold, Pal.bone, 0.35)
COL_CUP = mix(Pal.gold, Pal.bone, 0.55)
COL_WEIGHT = mix(Pal.ember, Pal.rose, 0.3) * 0.8
COL_BOARD = Pal.gold
COL_FILL = Pal.ember
COL_CK_A = mix(Pal.gold, Pal.bone, 0.7)       # the pale checkers
COL_CK_B = mix(Pal.ember, Pal.rose, 0.5)      # the red checkers
COL_DICE = Pal.bone

# ---- seeing and hearing, drawn as scene 1 drew them; placed in (right, up) from the
# figure's chest as the camera sees it
LIGHT_AT = (-1.42, 0.28)    # the window's light, to screen left
SOUND_AT = (1.45, 0.45)     # the rings, to screen right
RINGS = 4
RING_R = 0.62               # scene 1's 0.70, seen here from nearer: the same size on screen
RING_LEN = 3.4              # seconds the rings take from first to last, as in scene 1
WINDOW_SCALE = 0.90         # the window's light, likewise

HEAD = shapes.HEAD_CENTER
HEART = shapes.HEART_CENTER
TGT = np.array([0.0, 0.62, 0.0])

# ---- camera. Until Hume: in front of the figure, as in scenes 1, 2, 3 and 5,
# level with its chest, drifting very slowly from YAW0 to YAW_H. Things placed
# "screen left" or "screen right" in that part are set out in camera space
# (right, up, toward the camera). It holds while Hume is low; from "what rescued
# him" it rises and eases back to the table view, and comes to rest there early in
# the quotation's first line. The table view keeps the board and the three above
# the quotation card.
YAW0, YAW_H, YAW1 = 0.05, -0.04, -0.22
DIST0 = 4.6
PULL = 1.15             # while the weight is carried the camera eases back this far
PITCH0 = 0.07
TABLE_PITCH = 0.50
TABLE_DIST = 7.85
TABLE_TGT = np.array([-0.02, -0.56, 1.25])
APERTURE0, TABLE_APERTURE = 0.012, 0.004

# ---- the figure: it gathers from FORM_IN and is whole by "And if you look"
FORM_IN = 0.14          # (scene 7 is dark by then: the two scenes' people never share the frame)
# the strain is carried in the body, not by pushing the head down into it: the
# head nods a little and the neck leans a little forward; the shoulders are
# drawn down and forward, the upper back rounds a little and the trunk settles
# (a small squash). The head never sinks into the shoulders: its drop against
# the shoulder line is capped, and any of the body that is behind the head
# inside its outline is hidden by it.
NOD = 0.15              # radians the head nods forward at full weight, about the top of the neck
NECK_LEAN = 0.15        # radians the neck leans forward from its base
BACK_BOW = 0.12         # radians the upper back rounds, about the middle of the back
ROUND = 0.05            # how far the shoulders come forward
SHOULDER_DOWN = 0.035   # how far the shoulders are drawn down (the upper arms follow, the hands stay)
HEAD_FOLLOW = 0.6       # and how much of that the head and neck go down with them
SQUASH = 0.050          # the trunk settles: its height above the hips shrinks by this fraction
HEAD_CAP = 0.012        # the most the head may sink against the shoulder line (world units)
HIDE = 1.0              # how much of what lies behind the head, inside its outline, it hides

# ---- the weight: a small cairn of five flat stones, one for each heap, in scene 5's
# order from the top down (body, tone, recognition, intentions, knowing), the widest
# at the foot, narrower than the shoulders. It is a load from its first frame: it
# appears whole above the head on "a weight", in the dull cool grey of the stone in
# scene 6, comes down onto the crown in one short eased descent and is held there.
# On "the five heaps" each stone takes its own heap's colour where it lies.
WEIGHT_W = 1.46                     # "a weight" (after wc.weight): it appears
DROP_WAIT, DROP_LEN = 0.12, 0.70    # it hangs whole for a moment, then comes down onto the head in this long
DROP_H = 0.25                       # from this far above the crown
APPEAR = 0.30                       # it comes up to full light, its motes drawn in, in this long
CAIRN_H, CAIRN_GAP = 0.060, 0.013   # each stone's thickness, and the dark gap between two
CAIRN_W = (0.225, 0.205, 0.188, 0.167, 0.147)   # half-widths across, from the foot up (the foot about 3/4 of the shoulders)
CAIRN_D = 0.72                      # depth against width
CAIRN_N = 14000                     # motes in it, spread evenly over its five stones
CAIRN_E = 0.37                      # light per mote, coloured (the same light per area as it was first drawn)
CAIRN_LUM = (1.08, 1.23, 0.80, 0.88, 1.15)   # light per heap (body .. knowing): five colours read as equally strong
STONE_COL = mix(Pal.dusk, Pal.bone, 0.42) * 0.8   # scene 6's stone (duplicated here, not imported)
STONE_LEVEL = 0.72                  # the grey stone's light against the coloured stones'
HEAD_TOP = 0.106                    # the head's centre to where the cairn rests on it (the crown, less the
                                    # foot stone's dark lower edge, so that it is seen to rest on the head)
STRAIN, STRAIN_PERIOD = 0.07, 4.4    # the effort of carrying it: how far the back gives, and how often
SETTLE = 0.10                       # as it lands the head dips a little past where it then rests
# "staying the same": from wc.same it tries to straighten, and the weight presses it down again
EFFORT_EVERY = 2.75                 # seconds between tries
EFFORT_UP, EFFORT_DOWN = 0.8, 1.2   # how long it lifts, how long it is pressed down
EFFORT_LIFT = (0.45, 0.32, 0.20)    # how much of the bow each try takes back: less each time
FIVE_AT = 0.664                     # "the five heaps": fraction of wc.same .. wc.burden; the colours begin
FIVE_STEP, FIVE_LEN = 0.30, 0.70    # each stone in turn from the top, and how long each takes
# "it is laid down": lifted up off the crown and out to the side, clear of the head; then carried on
# in a high arc up and to the left, well above the head of the one at the left, and only beyond that
# one's outline brought straight down, so that it passes over no shoulder, arm or lap; set on the
# open ground to the left of the one at the left, its foot on the line that one sits on, as an
# upright, square stack (the stones that were laid by hand not quite level are set square on the
# way down), with a short settle; it rests there, dims slowly, and fades with the thread as Hume is
# named. It touches no one, and is put in no one's lap.
REST_AT = np.array([-1.65, 0.0, -0.35])  # where it is set down (world; its foot on the ground): left of the
                                    # one at the left, about 60 px clear of its outline, the foot stone's
                                    # front edge on the same ground line as that one's crossed legs
LIFT_UP = 0.08                      # it is first lifted this far off the crown (by 0.3 of the carry), as it
                                    # sets off to screen left ...
ARC_UP, ARC_PEAK = 0.16, 0.38       # ... and rises this much higher, at the top of the arc by this part of the carry;
OVER = 0.64                         # it goes left from the start, in one even ease, above the open ground by this part,
DOWN_FROM = 0.38                    # and starts down only after this part (it comes straight down at the last)
BACK = (0.10, 0.62)                 # it goes back to the ground line of the one at the left over this part
SQUARE = (0.35, 0.90)               # the stones are set square over this part of the carry
LAY_CARRY = 2.7                     # seconds from "it is laid" until it is on the ground
REST_DIM = 0.30                     # how far it dims while it rests
SETTLE_DOWN = 0.006                 # the stones settle onto each other as it lands (world units, at the top stone)
# "Craving picks it up ... and when craving ends": the strain builds until "it is laid down"
CRAVE_DROP = 0.016                  # the shoulders, and the head with them, sink this far (the cairn rides on the head)
CRAVE_BOW = 0.06                    # the figure bows a little further
CRAVE_DIM = 0.12                    # the figure dims a little further
CRAVE_GLOW = 0.30                   # and the five colours glow a little more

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
LOW_BOW = 0.36          # "left him low": the three sink a little
LOW_DIM = 0.22          # and the two dim this much
LOW_GLOW = 0.62         # the glow of the one in the middle sinks by this much of its light (about a third, as seen)
LOW_SINK = 0.022        # and the shoulders and head of the one in the middle sink this far
FRIENDS_AT = 0.564      # "and what rescued him": fraction of wc.hume .. wc.backgammon
LINE2_AT = 0.260        # "I converse": fraction of wc.backgammon .. wc.backgammon_end
MERRY_AT = 0.339        # "and am merry with my friends"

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


def _build_cairn():
    """The cairn, in its own frame (the underside of the foot stone at y = 0, centred
    over the origin): five flat stones from the foot up (knowing at the foot, body at
    the top), each an uneven six-sided slab with chamfered edges, so that its outline
    is a few straight facets, laid not quite level. The motes are spread evenly over
    the stones' surfaces; each knows its stone (its heap), the normal there, and the
    light its heap's colour needs to read as strong as the others'."""
    rng = np.random.default_rng(823)
    K = 6
    stones = []
    yb = 0.0
    for j in range(5):                            # j = 0 is the foot
        g = 4 - j                                 # its heap
        h = CAIRN_H * (1.0 + 0.13 * rng.uniform(-1, 1))
        yt = yb + h
        wx = CAIRN_W[j]
        wz = wx * CAIRN_D
        a = 2 * math.pi * (np.arange(K) + 0.30 * rng.uniform(-1, 1, K)) / K + rng.uniform(0, 2 * math.pi)
        r = 1.0 + 0.15 * rng.uniform(-1, 1, K)
        o = np.array([(0.026 if j else 0.006) * rng.uniform(-1, 1), 0.012 * rng.uniform(-1, 1)])
        V = np.stack([wx * r * np.cos(a), wz * r * np.sin(a)], 1) + o
        E = np.roll(V, -1, axis=0) - V
        Ln = np.linalg.norm(E, axis=1)
        A = V - o
        B = np.roll(V, -1, axis=0) - o
        face = 0.5 * np.abs(A[:, 0] * B[:, 1] - A[:, 1] * B[:, 0]).sum()
        tilt = (0.0, 0.0) if j == 0 else tuple(0.055 * rng.uniform(-1, 1, 2))     # the foot lies flat
        stones.append(dict(g=g, yb=yb, yt=yt, V=V, E=E, Ln=Ln, o=o, tilt=tilt, side=Ln.sum() * h, area=Ln.sum() * h + 2 * face))
        yb = yt + CAIRN_GAP
    area = np.array([s['area'] for s in stones])
    side = np.array([s['side'] for s in stones])
    count = np.round(CAIRN_N * area / area.sum()).astype(int)
    P, N, heap, lum, lift, square = [], [], [], [], [], []
    for s, m, A_, S_ in zip(stones, count, area, side):
        g, yb, yt, V, E, Ln, o, tilt = s['g'], s['yb'], s['yt'], s['V'], s['E'], s['Ln'], s['o'], s['tilt']
        c = 0.27 * (yt - yb)                      # chamfer height
        ins = 0.085                               # how far the faces are inset at the chamfer
        ms, mt = int(0.64 * m), int(0.25 * m)
        mb = m - ms - mt
        # the sides: an edge by its length, a place along it and a height
        e = rng.choice(K, ms, p=Ln / Ln.sum())
        u = rng.random(ms)
        y = yb + (yt - yb) * rng.random(ms)
        lo, hi = (c - (y - yb)) / c, (c - (yt - y)) / c
        sc = 1.0 - ins * np.clip(np.maximum(lo, hi), 0.0, 1.0)
        xz = o + ((V[e] + E[e] * u[:, None]) - o) * sc[:, None]
        ne = np.stack([E[e][:, 1], -E[e][:, 0]], 1) / Ln[e][:, None]
        ne *= np.sign(((V[e] + 0.5 * E[e] - o) * ne).sum(1))[:, None]     # outward
        apo = np.abs(((V[e] - o) * ne).sum(1))
        slope = np.where(lo > 0, -1.0, np.where(hi > 0, 1.0, 0.0)) * ins * apo / c
        Ns = np.stack([ne[:, 0], slope, ne[:, 1]], 1)
        Ns /= np.linalg.norm(Ns, axis=1, keepdims=True)
        Ps = np.stack([xz[:, 0], y, xz[:, 1]], 1)

        def face(k, yy, up):
            """k points spread evenly over the stone's top (or underside), inset at the chamfer."""
            A, B = V - o, np.roll(V, -1, axis=0) - o
            w = np.abs(A[:, 0] * B[:, 1] - A[:, 1] * B[:, 0])
            tri = rng.choice(K, k, p=w / w.sum())
            a1, a2 = rng.random(k), rng.random(k)
            flip = a1 + a2 > 1.0
            a1[flip], a2[flip] = 1.0 - a1[flip], 1.0 - a2[flip]
            p = o + ((V[tri] - o) * a1[:, None] + (np.roll(V, -1, axis=0)[tri] - o) * a2[:, None]) * (1.0 - ins)
            return np.stack([p[:, 0], np.full(k, yy), p[:, 1]], 1), np.tile([0.0, up, 0.0], (k, 1))
        Pt, Nt = face(mt, yt, 1.0)
        Pb, Nb = face(mb, yb, -1.0)
        Pk = np.vstack([Ps, Pt, Pb])
        Nk = np.vstack([Ns, Nt, Nb])
        Pk = Pk - Nk * (0.004 * rng.random(m) ** 2)[:, None]        # a little depth under the skin
        # the same stone set square: level, and centred over the middle of the stack
        Pq = Pk - np.array([0.5 * (Pk[:, 0].min() + Pk[:, 0].max()), 0.0, 0.5 * (Pk[:, 2].min() + Pk[:, 2].max())])
        if tilt[0] or tilt[1]:                    # laid by hand: not quite level
            ctr = np.array([o[0], 0.5 * (yb + yt), o[1]])
            Pk = core.rot_x(core.rot_z(Pk - ctr, tilt[0]), tilt[1]) + ctr
            Nk = core.rot_x(core.rot_z(Nk, tilt[0]), tilt[1])
        P.append(Pk)
        square.append(Pq - Pk)
        N.append(Nk)
        heap.append(np.full(m, g))
        # equal light per area for every stone, then the heap's own balance (as the cairn was first lit)
        lum.append(np.full(m, CAIRN_LUM[g] * (S_ / side.mean()) ** 0.6 * (area.mean() / A_)))
        lift.append(np.full(m, (4 - g) / 4.0))     # 0 at the foot, 1 at the top: how far it settles as it lands
    P, N, heap = np.vstack(P), np.vstack(N), np.concatenate(heap)
    lum = np.concatenate(lum)
    lum /= lum.mean()
    return dict(P=P, N=N, heap=heap, five=Pal.five[heap], lum=lum, level=np.concatenate(lift), square=np.vstack(square),
                idx=[np.nonzero(heap == g)[0] for g in range(5)],
                tw=0.55 + 0.9 * rng.random(len(P)) ** 2, jit=rng.standard_normal((len(P), 3)))


def _build_window():
    """Seeing: the patch of light scene 1 draws, as from a window on a wall: a
    slanted quadrilateral leaning to the right, with the shadow of the window's
    bars in it, two panes across and three down, warm. The same drawing as
    s01_nothing (duplicated here, not imported), in units of (right, up) of the
    camera that sees it; placed at draw time."""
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
        return xy, fall
    W = {}
    W['P'], f = quad(18000, 0.030, 0.010)
    W['tw'] = (0.35 + 1.3 * rng.random(len(f)) ** 2) * f
    W['D'] = rng.standard_normal((len(f), 3)) * np.array([1.0, 0.7, 0.4])
    W['glow_P'], W['glow_f'] = quad(1500, 0.045, 0.004)       # a soft bed of light under the grain
    W['beam_P'], W['beam_f'] = quad(260, 0.03, 0.0)           # a few motes hanging in the beam
    return W


def _build_rings():
    """Hearing: scene 1's sound, concentric rings of motes and the point they leave from
    (the same drawing as s01_nothing, duplicated here)."""
    rng = np.random.default_rng(101)
    m = 2600
    return dict(ang=[(np.arange(m) + rng.random(m)) / m * 2 * math.pi for _ in range(RINGS)],
                nz=[rng.standard_normal((m, 2)) for _ in range(RINGS)],
                tw=[0.5 + 1.0 * rng.random(m) ** 2 for _ in range(RINGS)],
                tick=rng.standard_normal((260, 3)))


def _build_dinner():
    """A candle (a short stem and a flame) and what stands at the far side of the board:
    two cups and a plate, drawn in motes on the ground plane (y up)."""
    rng = np.random.default_rng(840)

    def cup(r, h, n):
        P = [shapes.circle((0, h, 0), r, n, rng, axis='y', tube=0.003),
             shapes.circle((0, 0.004, 0), r * 0.8, n // 2, rng, axis='y', tube=0.003)]
        for a in np.linspace(0.0, 2 * math.pi, 9)[:-1]:
            P.append(shapes.line((r * 0.8 * math.cos(a), 0.004, r * 0.8 * math.sin(a)),
                                 (r * math.cos(a), h, r * math.sin(a)), n // 10, rng, tube=0.002))
        return np.vstack(P)
    plate = np.vstack([shapes.circle((0, 0.006, 0), 0.13, 700, rng, axis='y', tube=0.003),
                       shapes.circle((0, 0.01, 0), 0.075, 380, rng, axis='y', tube=0.003)])
    stem = shapes.line((0, 0.0, 0), (0, 0.11, 0), 160, rng, tube=0.006)
    flame = rng.standard_normal((260, 3)) * np.array([0.010, 0.022, 0.010]) + np.array([0.0, 0.15, 0.0])
    m = 900
    rr = 0.30 * np.sqrt(rng.random(m))
    aa = rng.random(m) * 2 * math.pi
    pool = np.stack([rr * np.cos(aa), np.full(m, 0.004), rr * np.sin(aa)], 1)
    return dict(cup=cup(0.052, 0.085, 520), plate=plate, stem=stem, flame=flame,
                pool=pool, pool_e=np.exp(-(rr / 0.13) ** 2) * (0.4 + 0.9 * rng.random(m) ** 2),
                tw=0.5 + 1.0 * rng.random(2000) ** 2)


def _init():
    P, N, tw = common.figure_cloud()
    _C['chest'] = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    # 1 on the head's own motes (the cranium and the jaw), 0 on the neck and the rest of the body
    hy = HEAD[1]
    d_head = np.minimum(shapes.sd_ellipsoid(P, (0, hy, 0.01), (0.097, 0.118, 0.11)),
                        shapes.sd_ellipsoid(P, (0, hy - 0.062, 0.042), (0.072, 0.075, 0.076)))
    d_neck = shapes.sd_capsule2(P, (0, 0.78, -0.012), (0, 0.885, 0.004), 0.058, 0.05)
    _C['headw'] = smooth((d_neck - d_head) / 0.02 + 0.5) * smooth((P[:, 1] - 0.80) / 0.03)
    _C['board'] = _build_board()
    _C['cairn'] = _build_cairn()
    _C['window'] = _build_window()
    _C['rings'] = _build_rings()
    _C['dinner'] = _build_dinner()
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

    # the figure: it gathers only once scene 7 has gone dark, and is whole by "And if you look"
    c['f_in'] = FORM_IN
    c['f_formed'] = max(c['look'], FORM_IN + 1.0)
    # the mote comes to rest in the chest after "Nothing has been taken from you", and opens out into
    # the figure before "Seeing goes on"
    c['dis0'] = c['nothing'] + 1.66     # (0.06 s after "you" ends)
    c['dis1'] = max(min(c['dis0'] + 0.8, c['seeing'] - 0.2), c['dis0'] + 0.4)
    # the loved ones: they begin to gather on "The people you love" and can be read by "love";
    # the light on them eases down in the pause after "your promises still bind", and is
    # low (never out) before the weight is named
    c['lv_formed'] = c['love'] + max(0.9, 1.6 * LOVE_W)
    c['lv_rel'] = max(min(c['name'] + 4.70, c['weight'] - 2.2), c['name'] + 1.5)     # (0.20 s after "bind" ends)
    c['lv_low'] = max(c['weight'] - 0.4, c['lv_rel'] + 1.5)
    c['promise'] = c['name'] + PROMISE_W
    c['bind'] = c['name'] + BIND_W
    # the weight: it appears whole above the head on "a weight", hangs for a moment and comes
    # down onto the crown; the head dips a little as it lands
    c['w_app'] = c['weight'] + WEIGHT_W
    c['w_drop'] = c['w_app'] + DROP_WAIT
    c['w_land'] = c['w_drop'] + DROP_LEN
    # "staying the same": it tries to straighten from wc.same, every EFFORT_EVERY seconds,
    # each try over before "a burden"
    c['efforts'] = [c['same'] + i * EFFORT_EVERY for i in range(len(EFFORT_LIFT))
                    if c['same'] + i * EFFORT_EVERY + EFFORT_UP + EFFORT_DOWN <= c['burden'] + 0.3]
    # "the five heaps": each stone takes its colour in turn, from the top
    c['five'] = c['same'] + FIVE_AT * (c['burden'] - c['same'])
    # the weight: lifted from "it is laid down" and set on the ground; it rests there and
    # fades with the thread as Hume is named
    c['crave0'] = c['burden'] + CRAVE_W
    c['crave1'] = max(c['laid'] - 0.1, c['crave0'] + 1.0)
    c['lay'] = min(2.0, max(1.5, 0.5 * (c['hume'] - c['laid'])))
    c['w_rest'] = c['laid'] + min(LAY_CARRY, max(c['lay'], c['hume'] - c['laid'] - 1.0))     # it is on the ground
    c['out0'] = c['hume'] + 0.05            # the thread and the stones go together
    c['out1'] = c['hume'] + 0.95
    # Hume: "left him low", and "but dinner"
    c['low'] = c['hume'] + LOW_W
    c['dinner'] = c['hume'] + DINNER_W
    # his name under the one in the middle: up on "Hume claimed", gone as "what rescued him" begins
    c['nm0'] = c['hume'] + NAME_W
    c['nm1'] = c['hume'] + RESCUE_W + 0.3
    # the camera holds while he is low; from "what rescued him" it rises and draws back to make
    # room for the board, and comes to rest early in the quotation's first line
    c['cr0'] = c['hume'] + RESCUE_W
    c['cr1'] = max(c['cr0'] + 4.0, c['bg'] + 2.2)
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
    """How hard the weight bears down, 0..1: it lands (the head dips a little past where it
    then rests), it bears down harder at "defending" and at "the same", and is named.
    Carrying it is work: the back gives a little and recovers, over and over."""
    u = (t - c['w_land'] + 0.05) / 0.7
    dip = SETTLE * math.sin(math.pi * u) if 0.0 < u < 1.0 else 0.0
    p = float(0.5 * smooth((t - c['w_land'] + 0.05) / 0.9) + dip + 0.25 * ramp(t, c['defended'] + 0.15, c['defended'] + 2.2)
              + 0.25 * ramp(t, c['same'] + 0.15, c['same'] + 2.2) + 0.08 * ramp(t, c['burden'], c['burden'] + 1.6)
              + 0.06 * ramp(t, c['burden'] + 1.06, c['burden'] + 2.10))     # ("Craving picks it up": it settles deeper)
    return p * (1.0 + STRAIN * math.sin(6.2832 * (t - c['w_land']) / STRAIN_PERIOD))


def _effort(t, c):
    """"Staying the same": how much of the bow a try to straighten takes back. Each try
    lifts the head and shoulders over EFFORT_UP seconds; then the weight sinks with
    them and presses them down again, a little past where they were, over EFFORT_DOWN."""
    out = 0.0
    for i, t0 in enumerate(c['efforts']):
        u = t - t0
        if u <= 0.0 or u >= EFFORT_UP + EFFORT_DOWN:
            continue
        a = EFFORT_LIFT[i]
        if u < EFFORT_UP:
            out += a * float(smooth(u / EFFORT_UP))
        else:
            v = (u - EFFORT_UP) / EFFORT_DOWN
            out += a * ((1.0 - float(smoother(v))) - 0.12 * math.sin(math.pi * v))
    return out


def _laid(t, c):
    """0 while the weight is carried, 1 when it has been set down."""
    return float(smooth((t - c['laid']) / c['lay']))


def _crave(t, c):
    """"Craving picks it up ... and when craving ends": 0..1, the strain that builds,
    slowly at first, until "it is laid down", and goes with the weight."""
    u = (t - c['crave0']) / max(c['crave1'] - c['crave0'], 0.5)
    if u <= 0.0:
        return 0.0
    return float(smooth(u)) ** 1.5 * (1.0 - _laid(t, c))


def _carry(t, c):
    """How far the weight bows the figure, 0..1."""
    return _press(t, c) * (1.0 - _laid(t, c)) * (1.0 - _effort(t, c)) + CRAVE_BOW * _crave(t, c)


def _low(t, c):
    """"Left him low": 0..1, until "but dinner"."""
    return float(ramp(t, c['low'], c['low'] + 1.0) * (1.0 - ramp(t, c['dinner'], c['dinner'] + 1.4)))


def _merry(t, c):
    return float(ramp(t, c['bg'] + MERRY_AT * c['span'], c['bg'] + MERRY_AT * c['span'] + 1.4))


# --------------------------------------------------------------------------
# the figure, and the people round it
# --------------------------------------------------------------------------
def _bow_core(P, amt, drop, lift):
    """The posture of _bowed for the points P: (Q, total turn about x per point).
    `lift` raises the head and neck (world units), for the cap."""
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    wh = smooth((y - 0.845) / 0.05)              # the head
    # the head and neck (the slope of the shoulders beside the neck is not neck: it goes with the shoulders)
    w2 = np.maximum(wh, smooth((y - 0.76) / 0.10) * (1.0 - smooth((np.abs(x) - 0.065) / 0.04)))
    # the head nods a little, about the top of the neck
    an = NOD * amt * wh
    ca, sa = np.cos(an), np.sin(an)
    yy, zz = y - 0.875, z
    y1 = 0.875 + yy * ca - zz * sa
    z1 = yy * sa + zz * ca
    # the neck leans a little forward from its base
    a2 = NECK_LEAN * amt * w2
    c2, s2 = np.cos(a2), np.sin(a2)
    yy, zz = y1 - 0.78, z1 + 0.02
    y1 = 0.78 + yy * c2 - zz * s2
    z1 = -0.02 + yy * s2 + zz * c2
    # the shoulders are drawn down and a little forward; the upper arms follow along their
    # length (no crease), the hands stay on the knees, the head and neck do not go with them
    sh = smooth((y - 0.40) / 0.38) * (1.0 - w2)
    y1 = y1 - SHOULDER_DOWN * amt * (sh + HEAD_FOLLOW * w2)
    z1 = z1 + ROUND * amt * sh * smooth((np.abs(x) - 0.05) / 0.15)
    y1 = y1 + lift * w2
    # the upper back rounds a little, about the middle of the back
    w = smooth((y - 0.38) / 0.40)
    a1 = BACK_BOW * amt * w
    c1, s1 = np.cos(a1), np.sin(a1)
    yy, zz = y1 - 0.38, z1 + 0.03
    Q = np.empty_like(P)
    Q[:, 0] = x
    Q[:, 1] = 0.38 + yy * c1 - zz * s1
    Q[:, 2] = -0.03 + yy * s1 + zz * c1
    # the trunk settles: a small squash above the hips
    Q[:, 1] -= SQUASH * amt * np.maximum(Q[:, 1] - 0.25, 0.0)
    if drop:                                     # the shoulders, and the head on them, sink under the strain
        Q[:, 1] -= drop * smooth((y - 0.45) / 0.25)
    return Q, a1 + a2 + an


# where the head's lower outline and the shoulder line are measured, for the cap
_CAP_HEAD = np.array([[0.0, 0.848, 0.052],       # the underside of the jaw
                      [0.0, 0.870, 0.110],       # the point of the chin
                      [0.0, 0.870, -0.010]])     # the back of the jaw
_CAP_SHOULDER = np.array([[0.12, 0.836, -0.02]])   # the top of the shoulder's slope, beside the neck
_CAP_REF = np.vstack([_CAP_HEAD, _CAP_SHOULDER])


def _bowed(P, N, amt, drop=0.0):
    """Bowed under a weight, the weight carried in the body: the head nods a little
    and the neck leans a little forward, the shoulders are drawn down and forward,
    the upper back rounds a little and the trunk settles. The head is never pushed
    down into the shoulders: if its lower outline would sink against the shoulder
    line by more than HEAD_CAP, the head and neck are held up by the difference.
    The hands stay on the knees."""
    R, _ = _bow_core(_CAP_REF, amt, drop, 0.0)
    nh = len(_CAP_HEAD)
    sink = (_CAP_HEAD[:, 1].min() - R[:nh, 1].min()) - (_CAP_SHOULDER[0, 1] - R[nh, 1])
    lift = max(0.0, sink - HEAD_CAP)
    Q, a = _bow_core(P, amt, drop, lift)
    ca, sa = np.cos(a), np.sin(a)
    M = np.empty_like(N)
    M[:, 0] = N[:, 0]
    M[:, 1] = N[:, 1] * ca - N[:, 2] * sa
    M[:, 2] = N[:, 1] * sa + N[:, 2] * ca
    return Q, M


def _bow_pt(p, amt, drop=0.0):
    """Where a point of the figure (figure coordinates) goes when it bows by amt."""
    p = np.asarray(p, dtype=np.float64)[None, :]
    return _bowed(p, np.array([[0.0, 1.0, 0.0]]), amt, drop)[0][0]


def _hider(cam, amt, drop=0.0):
    """The bowed head's outline as the camera sees it (the cranium and the jaw under
    it, as one ellipse), to hide what lies behind it: (x, y, depth, half width px,
    half height px, strength), or None."""
    k = HIDE * min(1.0, amt / 0.25)
    if k <= 0.01:
        return None
    H = _bow_pt(HEAD + np.array([0.0, -0.0095, 0.0]), amt, drop)
    sx, sy, z, kk = cam.project(H[None, :])
    if not np.isfinite(sx[0]):
        return None
    return float(sx[0]), float(sy[0]), float(z[0]), 0.098 * float(kk[0]), 0.128 * float(kk[0]), k


def _hidden(cam, Q, hd, own=None):
    """Light factor for the motes Q: those behind the front of the head and inside its
    outline are hidden by it, so that no line of the neck or shoulders crosses the face
    (own: 0..1 per mote, 1 for the head's own motes, which are never hidden)."""
    sx, sy, z, _ = cam.project(Q)
    d = np.hypot((sx - hd[0]) / hd[3], (sy - hd[1]) / hd[4])
    inside = 1.0 - smooth((d - 0.86) / 0.12)
    behind = smooth((z - hd[2] + 0.07) / 0.04)
    h = np.nan_to_num(inside * behind) * hd[5]
    if own is not None:
        h = h * (1.0 - own)
    return 1.0 - h


def _figure(fr, cam, t, c, cr, fin, occ=None):
    """The one who sits: the figure of scenes 1, 2, 3 and 5, seen from the front.
    It gathers as the scene opens and is whole from then on: under the weight,
    with the weight down, and at the table."""
    P, N, tw = common.figure_cloud()
    b = motion.breathe(t)
    Pb = P + N * (_C['chest'] * 0.006 * b)[:, None]
    Nb = N
    low = _low(t, c)
    bow = _carry(t, c) + LOW_BOW * low
    crave = _crave(t, c)
    drop = CRAVE_DROP * crave + LOW_SINK * low      # (and while he is low its shoulders sink a little)
    if bow > 1e-3:
        Pb, Nb = _bowed(Pb, N, bow, drop)
    if t < c['f_formed'] + 0.05:
        Q, k, e = motion.gather(Pb, t, c['f_in'], c['f_formed'], seed=7, spread=1.3, lift=(0.0, 0.5, 0.0))
        # the gather brings its dust up over 1.5 s; here it is seen to begin at once
        e = e * float(ramp(t, c['f_in'], c['f_in'] + 0.6)) / max(float(ramp(t, c['f_in'], c['f_in'] + 1.5)), 1e-6)
    else:
        Q, e = Pb, 1.0
    Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.005
    L = _lit(Nb, cam.pos, Pb)
    # nothing has been taken: it is whole while the mote looks through it, and as the mote opens
    # out into it the whole figure brightens a little, for about half a second, and settles
    whole = float(ramp(t, c['nothing'], c['nothing'] + 0.9) * (1.0 - ramp(t, c['dis1'] - 0.1, c['dis1'] + 1.6)))
    taken_in = float(pulse(t, c['dis0'] + 0.15, c['dis1'] + 0.35, 0.35, 0.55))
    answer = float(pulse(t, c['name'] + 1.08, c['name'] + 3.88, 0.7, 1.8))     # (from just after "answers" begins)
    # under the weight it is dull; with the burden down it turns toward gold. Hume claimed no such
    # release: from his name the gold goes back to the plain warm colour of the one at the table,
    # it dims while he is low, and it warms again with dinner
    rel = float(ramp(t, c['laid'] + 0.3, c['laid'] + c['lay'] + 1.0) * (1.0 - ramp(t, c['hume'], c['hume'] + 1.5)))
    warm = float(ramp(t, c['dinner'], c['dinner'] + 1.4))
    level = (1.0 - 0.25 * min(bow, 1.2) + 0.15 * rel + 0.3 * whole + 0.22 * taken_in + 0.3 * answer + 0.12 * warm
             + 0.15 * _merry(t, c) - CRAVE_DIM * crave) * (1.0 - LOW_GLOW * low) * _far(cam, TGT) * fin
    col = mix(COL_FIG, Pal.gold, 0.7 * rel + 0.2 * answer + 0.3 * whole + 0.15 * taken_in + 0.3 * warm)
    en = 0.15 * tw * L * e * level
    u = (t - c['dis0']) / (c['dis1'] + 0.6 - c['dis0'])
    if 0.0 < u < 1.0:       # the mote's light spreads out from the chest through the figure, and settles
        r = 0.07 + 0.62 * float(smooth(u))
        A = 0.9 * float(smooth(u / 0.22)) * (1.0 - float(smooth((u - 0.25) / 0.75)))
        d2 = ((Pb - HEART - np.array([0.0, 0.0, 0.06])) ** 2).sum(1)
        en = en * (1.0 + A * np.exp(-d2 / (r * r)))
    hd = _hider(cam, bow, drop) if t > c['f_formed'] else None
    if hd is not None:
        en = en * _hidden(cam, Q, hd, _C['headw'])
    if occ is not None:
        en = en * _behind_cairn(cam, Q, occ)
    en, keep = _thin(en, float(ramp(cr, 0.35, 0.85)))    # seen from far off
    fr.points(cam, Q[keep], col, energy=en[keep], px=0.55)


# the people you love: one about as tall as the one in the middle, one set a little back
# (higher in the frame and smaller); both turned three-quarters toward the middle.
# x: to screen left or right; back: away from the camera; turn: radians toward the middle
LOVED = {-1.0: dict(x=-1.06, back=0.62, scale=0.84, turn=0.85),
         1.0: dict(x=1.12, back=0.0, scale=0.95, turn=0.80)}
LOVED_SPREAD = 0.35     # how far off their dust begins: near, so that they can be read almost at once
LOVED_E = 0.52          # their light per mote, against the one in the middle


def _loved_place(c, side):
    """Where one of the loved ones sits, the way it faces, and its size."""
    cs = _camera(c['love'], c)[0]
    L = LOVED[side]
    fwd = cs.fwd * np.array([1.0, 0.0, 1.0])
    fwd = fwd / np.linalg.norm(fwd)
    at = cs.right * L['x'] + fwd * L['back']
    at[1] = 0.0
    return at, _yaw(c['love'], c) - side * L['turn'], L['scale']


def _loved_pt(c, side, p):
    """A point of the figure (figure coordinates) on one of the loved ones, where they first sit."""
    at, ang, sc = _loved_place(c, side)
    return core.rot_y(np.asarray(p, dtype=np.float64)[None, :], ang)[0] * sc + at


def _friend_at(side):
    return np.array([side * FRIEND_X, 0.0, FRIEND_Z])


def _loved(fr, cam, t, c, fin, occ=None):
    """Two other people, close on either side, turned toward the one in the middle:
    the people you love, and Hume's friends. They do not leave. While the weight
    is carried the light on them is low; at "what rescued him" it comes back and
    the same two come round to sit at either end of where the board will be."""
    if t < c['love']:
        return
    P, N, tw = common.figure_cloud(FRIEND_N)
    span = c['lv_formed'] - c['love']
    thin = float(1.0 - ramp(t, c['love'] + 0.4 * span, c['love'] + 0.6 * span))
    # their light: down, mote by mote, to LOVED_LOW; up again with "what rescued him", whole with "dinner"
    down = smooth((t - c['lv_rel']) / (c['lv_low'] - c['lv_rel']) * 1.6 - 0.6 * rand(len(P), 905))
    back = 0.5 * float(ramp(t, c['fr_in'], c['dinner'])) + 0.5 * float(ramp(t, c['dinner'], c['dinner'] + 1.4))
    light = 1.0 - (1.0 - LOVED_LOW) * down * (1.0 - back)
    go = float(smoother((t - c['fr_in']) / (c['fr_formed'] - c['fr_in'])))      # to the table
    merry = _merry(t, c)
    low = _low(t, c)
    col = mix(mix(COL_LOVED, COL_TABLE, go), Pal.gold, 0.35 * merry)
    for side, seed in ((-1.0, 3), (1.0, 4)):
        at0, ang0, sc0 = _loved_place(c, side)
        at = mix(at0, _friend_at(side), go)
        turn = mix(ang0, -side * (math.pi / 2 - FRIEND_TURN[side]), go)     # at the table they face the board
        b = motion.breathe(t, period=6.5, phase=2.0 + side)
        Pr = P * np.array([1.0, 1.0 + 0.004 * b, 1.0])
        Nr = N
        if low > 1e-3:
            Pr, Nr = _bowed(Pr, N, LOW_BOW * low)
        Pr = core.rot_y(Pr, turn) * mix(sc0, FRIEND_SCALE, go) + at
        Nr = core.rot_y(Nr, turn)
        if t < c['lv_formed']:     # (little wander, and shallow in depth: dust near the lens would speckle the frame)
            Q, k, e = motion.gather(Pr, t, c['love'], c['lv_formed'], seed=seed, spread=LOVED_SPREAD,
                                    wander=0.25, flatten=(1.0, 0.7, 0.45), lift=(side * 0.5, 0.45, 0.0))
        else:
            Q, e = Pr, 1.0
        Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=float(seed)) * 0.005
        L = _lit(Nr, cam.pos, Pr, key=(-0.5 * side, 0.8, 0.6))
        level = 0.15 * (common.FIG_N / len(P)) * LOVED_E * (1.0 + 0.25 * merry) * (1.0 - LOW_DIM * low) \
            * _far(cam, at) * fin * _soon(t, c['love'], span, boost=0.3)
        en = tw * L * e * light * level
        if occ is not None:
            en = en * _behind_cairn(cam, Q, occ)
        en, keep = _thin(en, thin)
        fr.points(cam, Q[keep], col, energy=en[keep], px=0.55)


# --------------------------------------------------------------------------
# the beats
# --------------------------------------------------------------------------
def _seeker(fr, cam, path, t, t0, color, energy, px, gain, spread=0.0, trail=0.9, n=140):
    """The single mote, drawn as motion.draw_seeker draws it (duplicated here), with two
    differences: its tail begins where it set off and tapers to nothing there, so that
    from its first frame it is one point with a tail (where the mote waited before it moved,
    the tail is not piled up into a second point: its light goes by the distance travelled,
    except under the point itself); and `spread` (0..1) opens the point out into a soft glow
    as it goes into the figure."""
    if gain <= 0:
        return
    us = np.linspace(0.0, 1.0, n)
    ts = t - us * trail
    pts = np.array([path(x) for x in ts])
    seg = np.r_[0.0, np.linalg.norm(np.diff(pts, axis=0), axis=1)]
    under = np.linalg.norm(pts - pts[0], axis=1) < 0.012
    w = np.where(under, 1.0, np.clip(seg / 0.003, 0.0, 1.0))
    en = energy * 0.018 * (1.0 - us) ** 2.2 * w * smooth((ts - t0) / 0.45)   # the tail thins to nothing where it set off
    en[0] = energy
    rad = np.full(n, px * 0.55)
    rad[0] = px * (1.0 + 1.2 * spread)
    fr.points(cam, pts, color, energy=en * gain, px=rad, kind=0)
    fr.points(cam, pts[:1], color, energy=energy * 2.5 * gain, px=px * 5.0 * (1.0 + 2.0 * spread), kind=0)


def _look(fr, cam, t, c):
    """The mote goes through once more. Nothing is missing. It comes to rest in the chest
    and opens out into the figure's own light (the figure brightens as it does)."""
    if not SEEKER_LOOKS or t < c['look']:
        return
    d = max(c['nothing'] - c['look'], 1.0)
    path = motion.Path([(c['look'], np.array([1.35, 0.9, 1.3])), (c['look'] + 0.45 * d, np.array([0.03, 0.66, 0.2])),
                        (c['look'] + 0.75 * d, HEAD + np.array([0.0, -0.02, 0.06])),
                        (c['nothing'] + 0.2, np.array([-0.06, 0.4, 0.12])), (c['nothing'] + 1.66, HEART + np.array([0, 0, 0.08]))],     # (at dis0, after "you")
                       glide=1.4, wobble=0.012)
    if t > c['dis1']:
        return
    sp = float(smooth((t - c['dis0']) / (c['dis1'] - c['dis0'])))
    g = float(ramp(t, c['look'], c['look'] + 0.9)) * (1.0 - sp) ** 1.5
    _seeker(fr, cam, path, t, c['look'], common.SEEK_COL, 55.0, 2.3, g, spread=sp)


def _seeing(fr, cam, t, c):
    """Seeing goes on: the light of a window on a wall, drawn as scene 1 draws it
    (two panes across, three down, leaning to the right, warm), to screen left."""
    t1 = min(c['seeing'] + 6.0, max(c['love'] + 0.69, c['seeing'] + 2.6))     # (out just before "love")
    env = float(pulse(t, c['seeing'], t1, 1.1, min(2.2, 0.5 * (t1 - c['seeing']))))
    if env <= 0:
        return
    W = _C['window']
    cs = _camera(c['seeing'], c)[0]
    R, U, F = cs.right, cs.up, -cs.fwd
    o = TGT + R * LIGHT_AT[0] + U * LIGHT_AT[1] - F * 0.3

    def place(xy):
        return o + (xy[:, :1] * R + xy[:, 1:2] * U) * WINDOW_SCALE
    xy = W['P']
    # the light wavers a little, as if leaves moved outside
    gx, gy = xy[:, 0] + 1.74, xy[:, 1] + 0.66
    dap = 0.80 + 0.30 * np.sin(4.1 * gx + 2.3 * gy + 0.55 * t) * np.sin(3.3 * gy - 0.4 * t + 1.0)
    P = place(xy)
    Q = P + flow(P * 2.0, t, speed=0.3, octaves=2, seed=4.0) * 0.012
    D = W['D']
    Q = Q + (D[:, :1] * R + D[:, 1:2] * U + D[:, 2:3] * F) * (0.16 * (1.0 - env) ** 2)
    fr.points(cam, Q, LIGHT_COL, energy=0.78 * env * W['tw'] * dap, px=0.7)
    fr.points(cam, place(W['glow_P']), LIGHT_COL, energy=7.5 * env ** 1.5 * W['glow_f'], px=8.0, kind=0)
    B = place(W['beam_P'])
    B = B + flow(B * 1.3, t, speed=0.25, octaves=2, seed=5.0) * 0.06
    fr.points(cam, B, LIGHT_COL, energy=3.2 * env * W['beam_f'] * motion.shimmer(len(B), t, seed=5, depth=0.9),
              px=1.0, kind=0)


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
    """Hearing goes on: scene 1's sound, gold rings spreading from a struck point,
    with the same spacing, to screen right."""
    u = (t - c['hearing']) / RING_LEN
    if not 0.0 < u < 1.0:
        return
    G = _C['rings']
    cs = _camera(c['hearing'], c)[0]
    R, U, F = cs.right, cs.up, -cs.fwd
    o = TGT + R * SOUND_AT[0] + U * SOUND_AT[1]
    du = 0.13
    life = 1.0 - (RINGS - 1) * du
    out = 1.0 - float(ramp(t, c['love'], c['love'] + 0.5))     # (out before the loved ones can be read: no halo)
    for j in range(RINGS):
        w = (u - j * du) / life
        if not 0.0 < w < 1.0:
            continue
        r = RING_R * (1.0 - (1.0 - w) ** 2.2)
        nz = G['nz'][j]
        rr = r + nz[:, 0] * (0.004 + 0.012 * w)
        ang = G['ang'][j]
        P = o + (rr * np.cos(ang))[:, None] * R + (rr * np.sin(ang))[:, None] * U + (nz[:, 1] * 0.01)[:, None] * F
        e = 0.62 * (1.0 - w) ** 1.5 * float(ramp(w, 0.0, 0.07)) * (0.88 ** j)
        fr.points(cam, P, SOUND_COL, energy=e * out * G['tw'][j], px=0.6)
        # the point it comes from, struck each time a ring leaves
        fr.points(cam, o + G['tick'] * 0.012, mix(SOUND_COL, Pal.bone, 0.5),
                  energy=2.4 * out * float(ramp(w, 0.0, 0.085)) * math.exp(-w / 0.09), px=0.6)


def _name(fr, cam, t, c):
    """The near one of the loved ones calls; the figure answers."""
    if t < c['name'] or t > c['name'] + 5.0:
        return
    cs = _camera(c['name'], c)[0]
    R, U = cs.right, cs.up
    caller = _loved_pt(c, 1.0, HEAD)
    caller = caller + (HEAD - caller) * 0.12
    d = HEAD - caller
    ang = math.atan2(float(d @ U), float(d @ R))
    reach = 0.8 * float(np.linalg.norm(d))
    _rings(fr, cam, t, caller, R, U, c['name'], 3, 0.4, 1.6, reach, COL_CALL, 1.1, 340, toward=ang, half=0.6)
    _rings(fr, cam, t, HEAD - d * 0.12, R, U, c['name'] + 1.58, 2, 0.45, 1.7, reach, Pal.bone, 1.0, 350,
           toward=ang + math.pi, half=0.6)     # (the answer: just after "answers" ends)


THREAD_N = 1800
THREAD_HALO = 260
THREAD_SAG = (0.17, 0.12)       # how far the middle hangs below the hands: as it runs out, and drawn up on "bind"
THREAD_LOW = 0.45               # the light it keeps after "bind", through the weight and its release


def _thread(fr, cam, t, c):
    """"Your promises still bind": a thread of light strung from the hand of the one in the
    middle to the hand of the near one. It runs out on "promises", draws up on "bind" and
    brightens once; then it eases to a steady low light and is held, through the weight and
    its release (the promise is not what falls away), and goes with the turn to Hume."""
    t_out = c['out1']
    if t < c['promise'] or t > t_out:
        return
    a = np.array([0.40, 0.215, 0.30])                       # the hand on the knee, screen right
    b = _loved_pt(c, 1.0, np.array([-0.40, 0.215, 0.30]))  # the near one's hand toward it
    run = float(smoother((t - c['promise']) / 0.7))
    tight = float(smoother((t - c['bind']) / 0.6))
    sag = THREAD_SAG[0] + (THREAD_SAG[1] - THREAD_SAG[0]) * tight
    s = np.linspace(0.0, 1.0, THREAD_N) * run
    mid = 0.5 * (a + b) + np.array([0.0, -2.0 * sag, 0.04])

    def curve(s):
        return ((1 - s) ** 2)[:, None] * a + (2 * (1 - s) * s)[:, None] * mid + (s * s)[:, None] * b
    sway = flow(mid[None, :] * 3.0, t, speed=0.3, octaves=1, seed=9.0)[0] * 0.006 * (1.0 - 0.6 * tight)
    bend = (4.0 * s * (1.0 - s))[:, None]                    # (the ends stay in the hands)
    P = curve(s) + bend * sway + rand3(THREAD_N, 870) * 0.0042
    glow = 1.0 + 0.9 * float(pulse(t, c['bind'], c['bind'] + 1.6, 0.25, 1.2))      # once, on "bind"
    k = float(ramp(t, c['promise'], c['promise'] + 0.3)) * (1.0 - float(ramp(t, c['out0'], t_out))) \
        * (1.0 - (1.0 - THREAD_LOW) * float(ramp(t, c['bind'] + 1.4, c['bind'] + 2.8)))
    if k <= 0.0:
        return
    tip = np.exp(-((s - run) / 0.04) ** 2) * (1.0 - tight)          # the end that is still running out
    fr.points(cam, P, COL_THREAD, energy=0.62 * k * glow * (1.0 + 2.5 * tip) * rand(THREAD_N, 871, 'u') ** 0.5,
              px=0.6)
    # a soft halo round it, so that it reads as a thread and not a glint
    sh = np.linspace(0.0, 1.0, THREAD_HALO) * run
    H = curve(sh) + (4.0 * sh * (1.0 - sh))[:, None] * sway
    fr.points(cam, H, mix(COL_THREAD, Pal.gold, 0.4), energy=0.55 * k * glow * np.ones(THREAD_HALO), px=3.6, kind=0)


def _cairn_seat(t, c):
    """Where the foot of the cairn sits while it is carried: on the crown of the head."""
    carry = _carry(t, c)
    H = _bow_pt(HEAD, carry, CRAVE_DROP * _crave(t, c))
    return np.array([H[0], H[1] + HEAD_TOP, H[2] - 0.01])


def _cairn_state(t, c):
    """Where the cairn is now (its motes, world), and how much of it is there:
    a dict, or None when it is not in the frame."""
    if t < c['w_app'] or t > c['out1']:
        return None
    M = _C['cairn']
    # on the crown, after one short eased descent from just above it
    seat = _cairn_seat(t, c)
    fall = 1.0 - float(smooth((t - c['w_drop']) / DROP_LEN))
    p0 = seat + np.array([0.0, DROP_H * fall, 0.0])
    # laid down: first lifted off the crown and taken out to screen left, clear of the head
    # (it follows the head as it straightens); then on, higher, in an arc over the head of the
    # one at the left, and only when it is past that one's outline straight down to the ground
    s = (t - c['laid']) / (c['w_rest'] - c['laid'])
    sq = 0.0
    if s > 0.0:
        up = float(smooth(s / 0.30))                            # up off the crown
        hi = float(smooth(s / ARC_PEAK))                        # up into the arc
        ex = float(smooth(s / OVER))                            # to screen left, to above where it is set down
        ey = float(smoother((s - DOWN_FROM) / (1.0 - DOWN_FROM)))   # down
        ez = float(smoother((s - BACK[0]) / (BACK[1] - BACK[0])))   # and back, to the ground the one at the left sits on
        C = np.array([p0[0] + (REST_AT[0] - p0[0]) * ex,
                      (p0[1] + LIFT_UP * up + ARC_UP * hi) * (1.0 - ey) + REST_AT[1] * ey,
                      p0[2] + (REST_AT[2] - p0[2]) * ez])
        sq = float(smoother((s - SQUARE[0]) / (SQUARE[1] - SQUARE[0])))
    else:
        C = p0
    P = M['P'] + C
    if sq > 0.0:                    # set square on the way down: upright, level, centred
        P = P + M['square'] * sq
    # as it reaches the ground the stones settle onto each other, a little
    v = (t - c['w_rest'] + 0.15) / 0.45
    if 0.0 < v < 1.0:
        P[:, 1] -= SETTLE_DOWN * math.sin(math.pi * v) * M['level']
    # it appears whole: its motes drawn in, in a moment
    k_in = float(smooth((t - c['w_app']) / APPEAR))
    if k_in < 1.0:
        P = P + M['jit'] * (0.035 * (1.0 - k_in) ** 2)
    # set down, it rests, dims slowly, and goes with the thread
    rest = float(smooth((t - c['w_rest']) / max(c['out0'] - c['w_rest'], 0.5)))
    out = 1.0 - float(ramp(t, c['out0'], c['out1']))
    vis = float(ramp(t, c['w_app'], c['w_app'] + 0.6 * APPEAR)) * out
    if vis <= 0.0:
        return None
    return dict(P=P, C=C, vis=vis, k=vis * (1.0 - REST_DIM * rest))


def _occluder(cam, st):
    """The cairn's five stones as the camera sees them, to hide what is behind them:
    a list of (x0, x1, y0, y1, depth of the front, strength), or None."""
    if st is None:
        return None
    M = _C['cairn']
    sx, sy, z, _ = cam.project(st['P'])
    out = []
    for g in range(5):
        i = M['idx'][g]
        out.append((float(sx[i].min()), float(sx[i].max()), float(sy[i].min()), float(sy[i].max()),
                    float(np.percentile(z[i], 8)), st['vis']))
    return out


def _behind_cairn(cam, Q, occ, sx=None, sy=None, z=None):
    """Light factor for the motes Q: those behind one of the cairn's stones are hidden by it."""
    if occ is None:
        return 1.0
    if sx is None:
        sx, sy, z, _ = cam.project(Q)
    x0 = min(o[0] for o in occ)
    x1 = max(o[1] for o in occ)
    y0 = min(o[2] for o in occ)
    y1 = max(o[3] for o in occ)
    near = np.nonzero((sx > x0 - 4) & (sx < x1 + 4) & (sy > y0 - 4) & (sy < y1 + 4))[0]
    f = np.ones(len(Q))
    if len(near) == 0:
        return f
    px, py, pz = sx[near], sy[near], z[near]
    h = np.zeros(len(near))
    for a0, a1, b0, b1, zf, k in occ:
        inside = smooth((px - a0) / 3.0) * smooth((a1 - px) / 3.0) * smooth((py - b0) / 3.0) * smooth((b1 - py) / 3.0)
        h = np.maximum(h, np.nan_to_num(inside * smooth((pz - zf) / 0.03)) * k)
    f[near] = 1.0 - 0.95 * h
    return f


def _weight(fr, cam, t, c, st):
    """The weight: a small grey cairn that comes down onto the head, takes the five
    colours when the heaps are named, and at wc.laid is set down on the ground."""
    if st is None:
        return
    M = _C['cairn']
    crave = _crave(t, c)
    P = st['P'] + flow(st['P'] * 2.5, t, speed=0.16, octaves=2, seed=4.0) * 0.0015
    # lit from above and in front, the side turned away dim (enough light left on it that it still
    # reads as stone where it hides what is behind it): a solid thing with crisp edges
    Nm = M['N']
    V = cam.pos - P
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    nv = (Nm * V).sum(1)
    key = np.array([-0.45, 0.8, 0.4])
    lam = np.clip(Nm @ (key / np.linalg.norm(key)), 0.0, 1.0)
    L = smooth(nv / 0.35 + 0.15) * (0.16 + 1.0 * lam ** 1.4 + 0.3 * (1.0 - np.clip(nv, 0, 1)) ** 3)
    # "the five heaps": each stone takes its own heap's colour where it lies, from the top down
    if t > c['five']:
        tm = smooth((t - c['five'] - (M['heap'] * FIVE_STEP)) / FIVE_LEN)
    else:
        tm = np.zeros(len(P))
    col = STONE_COL[None, :] * (1.0 - tm[:, None]) + M['five'] * tm[:, None]
    glow = (1.0 + 0.35 * tm + CRAVE_GLOW * crave * tm) * (1.0 + (M['lum'] - 1.0) * tm)
    level = STONE_LEVEL + (glow - STONE_LEVEL) * tm
    en = CAIRN_E * _far(cam, st['C']) * st['k'] * M['tw'] * L * level
    fr.points(cam, P, col, energy=en, px=1.0, kind=0)


# ---- Hume's dinner: a candle, and two cups and a plate at the far side of the board
CANDLE_MID = BOARD_AT + np.array([0.0, 0.0, 0.0])                # the middle of the three, where the board will be
CANDLE_AT = BOARD_AT + np.array([0.62, 0.0, -1.30]) * BS         # and, once the board is there, at its far side
DISHES = (('cup', (-1.20, -1.24)), ('plate', (-0.84, -1.27)), ('cup', (1.12, -1.26)))   # board-plane x, z


def _dinner(fr, cam, t, c, fin):
    """"But dinner": a small warm light gathers in the middle of the three, and two cups
    and a plate at the far side. With the quotation the board grows from where the
    light stood, and the light goes to stand beside the cups. They stay to the end."""
    if t < c['dinner']:
        return
    D = _C['dinner']
    span = min(1.4, max(0.8, c['bg'] - c['dinner'] - 0.2))
    mv = float(smoother((t - c['bg'] - 0.15) / 1.7))
    at = mix(CANDLE_MID, CANDLE_AT, mv)
    flick = 1.0 + 0.10 * math.sin(7.3 * t) + 0.07 * math.sin(12.1 * t + 1.0) + 0.05 * math.sin(19.7 * t + 2.0)
    stem = D['stem'] + at
    Q, k, e = motion.gather(stem, t, c['dinner'], c['dinner'] + span, seed=71, spread=0.35, lift=(0.0, 0.3, 0.0))
    fr.points(cam, Q, COL_CANDLE, energy=0.30 * e * fin, px=0.6)
    fl = D['flame'] + at + flow(D['flame'] * 30.0, t, speed=1.5, octaves=1, seed=7.0) * np.array([0.004, 0.006, 0.004])
    kf = float(ramp(t, c['dinner'] + 0.1, c['dinner'] + 0.9)) * fin
    fr.points(cam, fl, mix(COL_CANDLE, Pal.bone, 0.4), energy=0.55 * kf * flick * D['tw'][:len(fl)], px=0.6)
    fr.points(cam, (at + np.array([0.0, 0.15, 0.0]))[None, :], COL_CANDLE, energy=20.0 * kf * flick, px=4.5, kind=0)
    fr.points(cam, (at + np.array([0.0, 0.13, 0.0]))[None, :], Pal.gold, energy=110.0 * kf * flick, px=24.0, kind=0)
    # the light it throws on the ground round it
    pool = D['pool'] + at
    fr.points(cam, pool, Pal.gold, energy=0.5 * kf * flick * D['pool_e'], px=0.6)
    for i, (kind, (bx, bz)) in enumerate(DISHES):
        q = D[kind] + BOARD_AT + np.array([bx, 0.0, bz]) * BS
        t0 = c['dinner'] + 0.25 + 0.2 * i
        Q, k, e = motion.gather(q, t, t0, t0 + span, seed=73 + i, spread=0.3, lift=(0.0, 0.3, 0.0))
        fr.points(cam, Q, COL_CUP, energy=0.42 * e * fin * D['tw'][:len(q)], px=0.6)


def _board(fr, cam, t, c):
    """The board on the ground in front of the three, and the game in play."""
    if t < c['bg'] or t > c['b_gone']:
        return
    B = _C['board']

    def place(P):
        return P * BS + BOARD_AT

    def arrive(P, seed):    # it grows out from the middle, where the candle stood; it lets go gently, and does not drift far
        Q, k, e = motion.gather(P, t, c['bg'], c['b_formed'], c['bg_end'], c['b_gone'], seed=seed,
                                spread=0.3 if t < c['bg_end'] else 0.8, lift=(0.05, 0.6, 0.1))
        if t < c['b_formed'] + 0.05:
            Q = Q + (CANDLE_MID - P) * (0.85 * (1.0 - k))[:, None]
        return Q, k, e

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


def _named(fr, cam, t, word, pts, t0, t1, fade=1.0):
    """A name set under the figure as scene 2 (and scene 4) set their names: a fine bracket as wide as
    the figure's lap, and the word in small capitals beneath it. pts: the two ends of the ground it
    covers. (Duplicated from s02_search, not imported.)"""
    k = float(ramp(t, t0, t0 + fade) * (1.0 - ramp(t, t1 - fade, t1)))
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
    ui.label(fr, t, word, 0.5 * (x0 + x1), y, t0, t1, size=NAME_SIZE, fade=fade)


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

    st = _cairn_state(t, c)         # the weight, first: what is behind it is hidden by it
    occ = _occluder(cam, st)

    _figure(fr, cam, t, c, cr, fin, occ)
    _look(fr, cam, t, c)
    _seeing(fr, cam, t, c)
    _hearing(fr, cam, t, c)
    _loved(fr, cam, t, c, fin, occ)
    _name(fr, cam, t, c)
    _thread(fr, cam, t, c)
    _weight(fr, cam, t, c, st)
    _dinner(fr, cam, t, c, fin)
    _board(fr, cam, t, c)
    _named(fr, cam, t, NAME, FEET_ENDS, c['nm0'], c['nm1'], fade=NAME_FADE)
    _card(fr, t, c)
    return dict(dust=1.0)
