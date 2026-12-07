"""4. The chariot.

The road dust streams past as we go back, and comes to rest. A king and a monk
gather, sitting face to face. The monk's name gathers in the air above him, is
called only a name, and loosens; what stays is a small label under him, like
the one under the king. The single mote looks him over. Their dust becomes a
chariot. The mote touches each part as it is named and the part is lifted
away, labelled, until the chariot lies in pieces around an empty middle. All
of them together: the parts light as one and lean in. Something apart from
them: the mote looks outside them. It comes back to the middle and finds no
chariot there. Then the parts come home, one word is set under the whole, and
the monk sits beside it with his own name under him in the same small letters.
The verse stands beneath the two of them. The chariot is not an illusion: it
rolls, the king rides in it, the monk stays where he sat, and the word goes
along underneath; on "The name still works" his own name is under him again.

Cues (scene-local defaults in brackets; every other time is derived from these in _times()):
  ch.back [2.5]        "Go back nearly nineteen centuries before Hume."   (the road streams, and slows)
  ch.king [6.0]        "In an old Buddhist dialogue, a Greek king named Milinda asks a monk his name."
                                                              (the king gathers, then the monk)
  ch.name [13.1]       "I am called Nagasena"                 (the name gathers above the monk)
  ch.onlyname [16.2]   "But that is only a name. No person is found here."   (a small label under him;
                                                              the mote looks him over; the name loosens)
  ch.howcome [30.9]    "How did you come here? By chariot."   (the two let go; the chariot gathers)
  ch.parts [36.9]      "Is it the pole?"                      (the mote comes)
  ch.pole ch.axle ch.wheels ch.body ch.yoke ch.reins
                       each part as it is named ("the frame" is ch.body); the flagstaff and the
                       goad, which the Pali list has and the voice leaves out, follow the reins
  ch.together [46.8]   "All of them together?"                (all the parts light, and lean in)
  ch.apart [49.7]      "Something apart from them?"           (the mote looks outside them)
  ch.nochariot [53.6]  "Then, ask as I may, I find no chariot."   (the mote circles the empty middle)
  ch.word [62.7]       "Because of the pole, the axle, the wheels, the word 'chariot' comes into use."
                                                              (the parts come home; the word under the whole)
  ch.verse [79.7]      the verse: lines 1 and 2
  ch.verse2 [83.1]     "So too": lines 3 and 4
  ch.verse_end [90.8]  "The chariot is not an illusion."      (the card leaves; the wheels begin to turn)
  ch.carries [92.9]    "It still carries the king home."      (rolling; the king gathers in the chariot)
  ch.deeds [95.6]      "The vows are still kept, and a killing is still a murder."   (the monk, where he sat)
Lines that have no cue of their own are placed from the nearest one: "Just so, says Nagasena,
with my name" and the two sentences after the verse hang on ch.word and ch.deeds, see _times().
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, rand3, ramp, pulse, smooth, smoother, mix
from . import common

# ---- the words on screen
NAME = 'Nāgasena'
KING = 'King Milinda'
WORD = 'chariot'
LABELS = dict(pole='pole', axle='axle', wheels='wheels', body='frame', flagstaff='flagstaff',
              yoke='yoke', reins='reins', goad='goad')
VERSE = ("When the parts come together,\nthe word “chariot” is used.\n"
         "So too, when the heaps are there,\nby convention we say “a being”.")
VERSE_BY = 'The nun Vajirā · Saṃyutta Nikāya 5.10 · rendered from the Pali'

# ---- sizes and places of the words (design px)
NAME_SIZE = 132                 # the name made of motes
NAME_RISE = 150                 # its centre stands this far above the crown of the monk's head
NAME_FORM = 1.1                 # seconds it takes to form, so that it reads as the word "Nagasena" ends
PART_SIZE = 30                  # labels on the parts and under the things that have names
VERSE_Y = 792                   # centre of the four lines: the lower third
UNDER = 62                      # a word under a thing sits this far below the ground it stands on

# ---- the world: the chariot stands at the origin, its pole toward +z, the road at y = GROUND
GROUND = -0.55
R_WHEEL = 0.55
ORDER = shapes.CHARIOT_ORDER
SPOKEN = ('pole', 'axle', 'wheels', 'body', 'yoke', 'reins')     # the six the voice names, in order
EX_YAW = -0.70                  # the camera's yaw while the parts stand apart
YAW_DRIFT = 0.0018              # it creeps round toward the side, radians per second
ROLL_YAW = 0.22                 # and comes round this much more while the chariot rolls
PITCH = 0.15


def _basis(yaw):
    """Screen-right and toward-the-camera, on the ground, for a camera at this yaw."""
    return (np.array([math.cos(yaw), 0.0, -math.sin(yaw)]),
            np.array([math.sin(yaw), 0.0, math.cos(yaw)]))


R0, F0 = _basis(EX_YAW)
UP = np.array([0.0, 1.0, 0.0])


def _scr(dx, dy, dz=0.0):
    """A world offset given as (screen right, up, toward the camera) in the exploded view."""
    return R0 * dx + UP * dy + F0 * dz


# ---- the chariot in pieces: how far each part is lifted away (screen right, up), where its
# label is pinned (a point on the part, chariot coordinates) and where the label sits (px)
APART = dict(
    pole=dict(d=(0.42, -0.82), at=(0.0, 0.07, 1.25), lab=(44, 58)),
    axle=dict(d=(-0.62, -1.28), at=(0.9, 0.0, 0.0), lab=(44, 44)),
    wheels=dict(d=(-0.80, -0.50), d_far=(-0.45, -0.50), at=(-0.8, 0.0, -0.55), lab=(-44, 26)),
    body=dict(d=(0.0, 1.0), at=(-0.52, 0.86, -0.36), lab=(26, -50)),
    flagstaff=dict(d=(-1.45, 0.0), at=(-0.5, 0.75, -0.34), lab=(46, 40)),
    yoke=dict(d=(0.57, 0.05), at=(0.3, 0.74, 2.7), lab=(40, -62)),
    reins=dict(d=(1.0, 0.8, -1.2), at=(0.34, 0.6, 2.0), lab=(40, 50)),
    goad=dict(d=(0.60, 0.30), at=(0.66, 1.62, -0.22), lab=(48, -30)),
)
HOT = dict(wheels=0.8, spokes=0.8, body=0.9)    # the dense parts need less to stand out when named
LABEL_AFTER = dict(axle=1.3)    # seconds after its cue a part's label comes (others: 0.3, or 1.0 if unspoken)
LIFT = 2.0                      # seconds a part takes to be lifted away
HOME = 1.7                      # and to come home
RETURN = dict(pole=0.46, body=0.8, axle=1.25, yoke=1.45, wheels=1.95, reins=1.7, flagstaff=2.0, goad=2.2)
STIR = 0.10                     # "Because of ...": all the parts start for home by this much, at once
SQUEEZE = 0.15                  # "all of them together": how far the parts lean in
MID = _scr(0.10, 0.50)          # the empty middle, where the chariot stood
AWAY = _scr(3.30, -0.85)        # a place apart from all of them

# ---- framings (target, distance)
CH_TGT = _scr(0.82, 0.50)       # the whole chariot
CH_DIST = 7.5
EX_TGT = _scr(0.50, 0.36)       # the chariot in pieces
EX_DIST = 8.4
PAIR_TGT = _scr(0.0, 0.40)    # the monk and the chariot, side by side
PAIR_DIST = 8.1
VERSE_TGT = _scr(0.02, -0.26)  # the same two, in the upper half, above the verse
VERSE_DIST = 10.9
LEAVE_TGT = _scr(0.50, 0.40)    # the same two, from a little further off, as the chariot pulls away
LEAVE_DIST = 11.8               # (wide enough to hold the monk and the yoke inside the frame until the catch)
TRACK = 0.50                    # the camera goes with it only this much at first, so the monk stays in view
END_TGT = _scr(0.95, 0.50)      # then it catches the chariot up: the chariot rolling on
CATCH = 5.6                     # seconds the catching up takes
END_DIST = 8.8
TALK_C = _scr(0.60, GROUND)     # the two sit either side of this point on the ground
TALK_DIST = (6.1, 5.6)          # a slow move in while they talk
TALK_UP = 0.74                  # the camera looks this far above the ground

C_SPREAD = 1.0                  # the chariot gathers from a cloud between the two seats, not the whole frame;
                                # its dust is not lifted like a figure's (76,000 motes would grain the frame)

# ---- the two who talk, and the two at the end
N_FIG = 60000
FIG_X = 1.42                    # each sits this far from the middle
FIG_SCALE = 1.15
FIG_TURN = 0.38                 # turned this much toward the viewer from pure profile
MONK_AT = _scr(-2.25, GROUND)   # where the monk sits when he comes back, beside the chariot
SEAT = np.array([0.0, 0.26, -0.03])     # where the king sits in the chariot
SEAT_SCALE = 0.98
EARLY = 1.6                     # how much brighter than usual the gathering dust is
FIG_FADE = 1.6                  # seconds the two who talked take to fade as they let go
ONSET = 0.45                    # seconds for gathering dust to come up after its cue
N_SPEECH = 260                  # motes in what one says to the other
SPEECH_FLIGHT = 3.2             # seconds they take to cross

# ---- the road
N_GROUND = 9000
BACK_V = 1.5                    # "go back": the road streams forward at this pace, slowing to rest
ROLL_V = 0.42                   # the chariot rolls at a walk, world units per second
ROLL_EASE = 2.0                 # seconds to come up to that pace
N_TRACK = 1400                  # motes in each wheel track
N_KICK = 500                    # dust lifted behind each wheel
KICK_LIFE = 1.7
KICK_E = 10.0                   # bright enough to read as a puff behind each wheel on a phone

_C = {}


def _init():
    ch = shapes.chariot(density=2.4)
    for i, (name, p) in enumerate(ch.items()):
        n = len(p['P'])
        p['tw'] = 0.5 + 1.0 * rand(n, 40 + len(name)) ** 2
        a = APART['wheels' if name == 'spokes' else name]
        p['d'] = _scr(*a['d'])
        if 'd_far' in a:        # the two wheels part company: the near one goes further
            p['near'] = (p['P'][:, 0] < 0)[:, None]
            p['d_far'] = _scr(*a['d_far'])
        p['at'] = np.asarray(a['at'], dtype=np.float64)
    _C['ch'] = ch
    # the pennant, so that it can stream behind when the chariot rolls
    Pf = ch['flagstaff']['P']
    _C['pennant'] = np.clip((-Pf[:, 0] - 0.5) / 0.5, 0.0, 1.0)
    _C['name'] = None           # built on first use: its place depends on the camera
    rng = np.random.default_rng(77)
    g = np.stack([(rng.random(N_GROUND) * 2 - 1) * 8.0, np.full(N_GROUND, GROUND),
                  (rng.random(N_GROUND) * 2 - 1) * 9.0], 1)
    _C['ground'] = g
    _C['ground_tw'] = 0.35 + 1.3 * rng.random(N_GROUND) ** 2
    _C['track'] = (rng.random(N_TRACK), rng.standard_normal(N_TRACK), 0.4 + rng.random(N_TRACK))
    _C['kick'] = (rng.random(N_KICK), rng.standard_normal((N_KICK, 3)), 0.4 + rng.random(N_KICK))
    return _C


def _times(ctx):
    c = {}
    cue = ctx.cue
    c['back'] = cue('ch.back', 2.5)
    c['king'] = cue('ch.king', 6.0)
    c['name'] = cue('ch.name', 13.1)
    c['onlyname'] = cue('ch.onlyname', 16.2)
    c['howcome'] = cue('ch.howcome', 30.9)
    c['parts'] = cue('ch.parts', 36.9)
    c['together'] = cue('ch.together', 46.8)
    c['apart'] = cue('ch.apart', 49.7)
    c['nochariot'] = cue('ch.nochariot', 53.6)
    c['word'] = cue('ch.word', 62.7)
    c['verse'] = cue('ch.verse', 79.7)
    c['verse2'] = cue('ch.verse2', c['verse'] + 3.4)
    c['verse_end'] = cue('ch.verse_end', 90.8)
    c['carries'] = cue('ch.carries', c['verse_end'] + 2.05)
    c['deeds'] = cue('ch.deeds', c['carries'] + 2.7)

    # ---- the two who talk
    c['k_in'] = c['king']                       # the king gathers on "In an old Buddhist dialogue, a Greek king"
    c['k_formed'] = c['king'] + 3.2
    c['m_formed'] = max(c['name'] - 0.8, c['king'] + 4.5)
    c['m_in'] = min(c['king'] + 3.9, c['m_formed'] - 2.2)        # the monk on "a monk"
    c['k_label'] = c['king'] + 2.85             # "... named Milinda"
    c['m_says'] = c['name'] - 0.65              # "I am called"
    c['n_rel'] = c['onlyname'] + 2.2            # the name loosens after "No person is found"
    c['look'] = c['onlyname'] + 1.15            # "No person is found here": the mote looks him over
    c['protest'] = c['onlyname'] + 4.7          # "The king protests."
    c['answers'] = c['howcome'] - 2.4           # "Nagasena answers with a question."
    c['f_rel'] = c['howcome'] + 0.9             # the two let go as the chariot gathers
    c['f_gone'] = c['howcome'] + 5.0

    # ---- the chariot and its parts
    c['c_in'] = c['howcome']
    c['c_formed'] = min(c['howcome'] + 4.4, c['parts'] - 0.4)
    tp = {}
    for i, k in enumerate(SPOKEN):
        tp[k] = cue('ch.' + k, c['parts'] + 0.35 + i * (c['together'] - 2.6 - c['parts']) / 5.0)
    gap = max(c['together'] - tp['reins'], 0.5)
    tp['flagstaff'] = tp['reins'] + min(1.15, 0.40 * gap)     # after the "No", before "All of them"
    tp['goad'] = tp['reins'] + min(1.70, 0.60 * gap)
    tp['spokes'] = tp['wheels']                 # the spokes stay in their wheels (the Pali list has none)
    c['part'] = tp
    c['first'] = min(tp.values())
    c['spread'] = tp['reins'] + 1.5             # the camera has widened by now
    c['home'] = {k: c['word'] + RETURN['wheels' if k == 'spokes' else k] for k in ORDER}
    c['whole'] = c['word'] + 3.2                # "the word 'chariot'": everything is home, or nearly
    c['sees'] = c['word'] - 1.45                # "The king sees it."

    # ---- the word, and the monk beside it
    c['mb_in'] = c['word'] + 6.05               # "Just so, says Nagasena, with my name."
    c['mb_formed'] = c['mb_in'] + 2.8
    c['mb_label'] = c['word'] + 7.3             # "... Nagasena ..."
    c['w_off'] = max(c['verse'] - 1.0, c['mb_label'] + 4.0)
    c['by'] = max(c['verse'] - 4.75, c['mb_label'] + 2.0)        # "He quotes a nun, Vajira."
    c['cam_verse'] = c['verse'] - 4.6           # the camera makes room for the verse
    c['v_times'] = [c['verse'], min(c['verse'] + 1.45, c['verse2'] - 0.4), c['verse2'], c['verse2'] + 2.05]
    c['v_off'] = c['verse_end'] + 0.7           # the card has gone

    # ---- it rolls
    c['roll'] = c['verse_end']
    c['ride'] = c['carries']                    # the king gathers in the chariot
    c['ride_formed'] = c['carries'] + 2.6
    c['works'] = c['deeds'] + 4.3               # "The name still works."
    c['catch'] = c['works'] + 1.7               # "It simply does not point ...": the camera begins to catch
                                                # the chariot up (the two stay in view through "The name still works")
    return c


# --------------------------------------------------------------------------
# small pieces of timing, as functions of time so that the mote's trail can ask for them
# --------------------------------------------------------------------------
def _out(tt, c, name):
    """0 = the part is in its place, 1 = lifted away."""
    tp = c['part'][name]
    return float(ramp(tt, tp, tp + LIFT) * (1.0 - ramp(tt, c['home'][name], c['home'][name] + HOME))
                 * (1.0 - STIR * ramp(tt, c['word'], c['word'] + 0.7)))


def _lean(tt, c):
    """Less than 1 while the parts lean in on "all of them together"."""
    return 1.0 - SQUEEZE * float(pulse(tt, c['together'] + 0.1, c['together'] + 2.7, 1.1, 1.3))


def _rolled(t, c):
    """(distance the chariot has rolled, its pace as a fraction of full pace)."""
    x = t - c['roll']
    if x <= 0:
        return 0.0, 0.0
    if x < ROLL_EASE:
        u = x / ROLL_EASE
        return ROLL_V * ROLL_EASE * (u ** 3 - 0.5 * u ** 4), u * u * (3.0 - 2.0 * u)
    return ROLL_V * (x - 0.5 * ROLL_EASE), 1.0


def _came_back(t, c):
    """How far the road has streamed forward under us while going back."""
    a, b = c['back'], c['king'] + 1.4
    u = float(np.clip((t - a) / max(b - a, 1e-3), 0.0, 1.0))
    return BACK_V * (b - a) * (u - u ** 3 + 0.5 * u ** 4)


def _camera(t, T, c):
    yaw = EX_YAW - YAW_DRIFT * (t - c['together']) - ROLL_YAW * float(smoother((t - c['verse_end']) / 15.0))
    k_ex = float(ramp(t, c['first'], c['spread']) * (1.0 - ramp(t, c['word'] + 0.2, c['word'] + 3.8)))
    k_pair = float(ramp(t, c['mb_in'] - 0.6, c['mb_in'] + 3.2))
    k_wide = float(smoother((t - c['cam_verse']) / 4.4))
    k_leave = float(smoother((t - c['verse_end'] - 0.1) / 4.0))
    k_end = float(ramp(t, c['catch'], c['catch'] + CATCH))
    k_talk = 1.0 - float(smoother((t - c['howcome']) / 4.6))
    tgt, dist = CH_TGT, CH_DIST
    tgt, dist = mix(tgt, EX_TGT, k_ex), mix(dist, EX_DIST, k_ex)
    tgt, dist = mix(tgt, PAIR_TGT, k_pair), mix(dist, PAIR_DIST, k_pair)
    if k_wide > 0:
        behind = LEAVE_TGT - np.array([0.0, 0.0, (1.0 - TRACK) * _rolled(t, c)[0]])
        tgt, dist = mix(tgt, mix(VERSE_TGT, behind, k_leave), k_wide), mix(dist, mix(VERSE_DIST, LEAVE_DIST, k_leave), k_wide)
        tgt, dist = mix(tgt, END_TGT, k_end), mix(dist, END_DIST, k_end)
    if k_talk > 0:
        d_talk = mix(TALK_DIST[0], TALK_DIST[1], float(smooth(t / max(c['howcome'], 1.0))))
        tgt, dist = mix(tgt, TALK_C + UP * TALK_UP, k_talk), mix(dist, d_talk, k_talk)
    return Camera(pos=orbit(tgt, dist, yaw, PITCH), target=tgt, fov=30, aperture=0.016), yaw


# --------------------------------------------------------------------------
# the things on screen
# --------------------------------------------------------------------------
def _onset(t, t_in, span=1.5):
    """The engine brings gathering dust up over 1.5 s. This factor brings it up in ONSET
    seconds instead, so that the dust is seen as its cue is spoken."""
    slow = float(ramp(t, t_in, t_in + min(1.5, span)))
    if slow <= 0.0 or slow >= 1.0:
        return 1.0
    return float(ramp(t, t_in, t_in + ONSET)) / slow


def _person(fr, cam, t, at, face, scale, col, t_in, t_formed, t_rel=None, t_gone=None, seed=3, glow=1.0,
            lift=(0.2, 0.5, 0.0), phase=0.0):
    """A seated figure of motes with its ground at `at`, facing the ground direction `face`."""
    P, N, tw = common.figure_cloud(N_FIG)
    b = motion.breathe(t + phase)
    chest = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    P = P + N * (chest * 0.008 * b)[:, None]
    ang = math.atan2(face[0], face[2])
    Pr = core.rot_y(P, ang) * scale + at
    Nr = core.rot_y(N, ang)
    Q, k, e = motion.gather(Pr, t, t_in, t_formed, t_rel, t_gone, seed=seed, spread=1.6, lift=lift)
    e = e * (1.0 + EARLY * (1.0 - k)) * _onset(t, t_in, t_formed - t_in)   # the dust is seen from the start
    L = shapes.lit(Nr, cam.pos, Pr, key=(-0.4, 0.8, 0.6))
    fr.points(cam, Q, col, energy=0.15 * (common.FIG_N / N_FIG) * tw * L * e * glow, px=0.55)


def _feet(at, face, scale, r_now):
    """The two ends of the ground a seated figure covers, as the camera sees it (its lap
    reaches forward of where it sits)."""
    mid = np.asarray(at) + np.asarray(face) * (0.12 * scale)
    return [mid - r_now * (0.43 * scale), mid + r_now * (0.43 * scale)]


def _named(fr, cam, t, word, pts, t0, t1, fade=1.0, gain=1.0, foot=None):
    """A word set under a thing: a fine bracket as wide as the thing, and the word in small
    capitals beneath it. pts: world points at the thing's two ends (or more). foot: the points
    it stands on, if those are not the same."""
    k = float(ramp(t, t0, t0 + fade) * (1.0 - ramp(t, t1 - fade, t1))) * gain
    if k <= 0:
        return
    sx, sy, z, _ = cam.project(np.asarray(pts, dtype=np.float64))
    if not np.all(z > 0.2):
        return
    x0, x1 = float(np.min(sx)), float(np.max(sx))
    if foot is not None:
        _, sy, _, _ = cam.project(np.asarray(foot, dtype=np.float64))
    y = float(np.max(sy)) + UNDER
    xs = np.linspace(x0, x1, max(40, int((x1 - x0) / 1.4)))
    fr.points2d(xs, np.full_like(xs, y - 34), ui.LABEL_COL, energy=0.15 * k, px=0.6)
    ys = np.linspace(y - 45, y - 34, 12)
    for xe in (x0, x1):
        fr.points2d(np.full_like(ys, xe), ys, ui.LABEL_COL, energy=0.15 * k, px=0.6)
    ui.label(fr, t, word, 0.5 * (x0 + x1), y, t0, t1, size=PART_SIZE, fade=fade, gain=gain)


def _road(fr, cam, t, c, slid, pace, apartness, verse):
    """The ground: faint dust that slides under us when we travel, the two tracks the wheels
    leave, and the dust they lift."""
    C = _C
    k_in = float(ramp(t, c['back'], c['back'] + 1.6))
    if k_in <= 0:
        return
    g = C['ground'].copy()
    g[:, 2] = (g[:, 2] - slid + 9.0) % 18.0 - 9.0
    edge = np.clip((9.0 - np.abs(g[:, 2])) / 1.5, 0.0, 1.0)            # no popping where the road wraps
    fall = np.exp(-(g[:, 0] ** 2 + (g[:, 2] - 0.8) ** 2) / 24.0)
    travelling = float(1.0 - ramp(t, c['king'] - 1.0, c['king'] + 2.5))
    gk = k_in * (1.0 + 1.3 * travelling) * (1.0 - 0.7 * apartness) * (1.0 - 0.45 * verse)
    fr.points(cam, g, mix(Pal.ember, Pal.gold, 0.3), energy=1.15 * gk * fall * edge * C['ground_tw'], px=0.7)
    s = _rolled(t, c)[0]        # how far the wheels have gone (the road's own slide includes the going back)
    if s <= 0:
        return
    # the tracks: laid where the wheels have been, left behind with the road
    u, j, tw = C['track']
    zw = u * (ROLL_V * 26.0)                       # where on the road each mote lies
    laid = zw < s
    if laid.any():
        back = (s - zw[laid])
        for sx in (-1.0, 1.0):
            P = np.stack([sx * 0.8 + 0.02 * j[laid], np.full(back.shape, GROUND + 0.004), -back], 1)
            fr.points(cam, P, mix(Pal.gold, Pal.bone, 0.25),
                      energy=1.5 * tw[laid] * np.exp(-back / 4.5) * ramp(back, 0.0, 0.12), px=0.6)
    # the dust behind each wheel
    ph, d, tw = C['kick']
    age = (t / KICK_LIFE + ph) % 1.0
    a = age * KICK_LIFE
    born = t - a > c['roll'] + 0.3
    e = pace * tw * (1.0 - age) ** 2 * ramp(a, 0.0, 0.1) * born
    for sx in (-1.0, 1.0):
        P = np.stack([sx * 0.8 + 0.05 * d[:, 0] * (0.3 + a),
                      GROUND + 0.02 + (0.16 + 0.07 * d[:, 1]) * a - 0.07 * a * a,
                      -0.12 - ROLL_V * a * (0.82 + 0.1 * d[:, 2])], 1)
        fr.points(cam, P, mix(Pal.ember, Pal.gold, 0.6), energy=KICK_E * e, px=0.8)


def _speech(fr, cam, t, a, b, t0, t1, col, seed, gain=1.0):
    """What one says to the other: a thin stream of motes from a to b, sent between t0 and t1."""
    if t < t0 or t > t1 + SPEECH_FLIGHT or gain <= 0:
        return
    s = ((t - t0) / SPEECH_FLIGHT + rand(N_SPEECH, seed)) % 1.0
    sent = t - s * SPEECH_FLIGHT
    on = (sent >= t0) & (sent <= t1)
    if not on.any():
        return
    s = s[on]
    bow = np.sin(np.pi * s)
    P = a[None, :] + (b - a)[None, :] * s[:, None] + UP[None, :] * (0.16 * bow)[:, None] \
        + rand3(N_SPEECH, seed + 1)[on] * (0.015 + 0.045 * bow)[:, None]
    P = P + flow(P * 2.0, t, speed=0.4, octaves=2, seed=float(seed)) * 0.03
    e = bow ** 1.2 * (0.35 + rand(N_SPEECH, seed + 2)[on])
    fr.points(cam, P, col, energy=2.4 * gain * e, px=0.75)


def _seek_back(t, c):
    """"Go back": the single mote flies back over the road, and its trail is left on the road
    that streams away behind it. It slows as the road slows, and rises out of the way."""
    home = TALK_C + UP * 1.0
    here = _came_back(t, c)
    t_up = c['king'] + 0.4

    def seek(tt):
        return home + np.array([0.0, 0.0, here - _came_back(tt, c)]) + UP * (0.45 * float(smooth((tt - t_up) / 3.0))) \
            + 0.012 * np.sin(tt * np.array([0.7, 0.93, 1.16]) + np.array([1.0, 3.1, 5.2]))
    return seek


def _seek_person(c, monk_at, face, toward):
    """The mote looks the monk over: from under his name down past the head to the heart, once around him."""
    h = FIG_SCALE
    t0 = c['look']
    crown = monk_at + UP * (1.1 * h)
    heart = monk_at + UP * (0.62 * h)
    path = motion.Path([(t0, crown + UP * 0.20 + toward * 0.2),       # from just under the name
                        (t0 + 1.0, crown + UP * 0.02 + toward * 0.22),
                        (t0 + 1.9, heart + toward * 0.3 + face * 0.1)], glide=1.0, wobble=0.012)
    ts = t0 + 1.9
    side = np.cross(UP, toward)

    def seek(tt):
        q = path(tt)
        if tt > ts:             # once round him, at the height of the heart
            x = tt - ts
            a = x * 1.5
            rho = 0.30 + 0.14 * float(smooth(x / 1.2))
            q = q - toward * 0.3 + (toward * math.cos(a) + side * math.sin(a)) * rho \
                - face * 0.1 * float(smooth(x / 1.0)) + UP * 0.10 * math.sin(a * 0.7)
        return q
    return seek


def _seek_chariot(c):
    """The mote goes to each part as it is named and rides it out; then the middle, then a
    place apart, then the empty middle again."""
    ch = _C['ch']
    stops = [(c['parts'], None, ch['pole']['at'] + UP * 0.5 + F0 * 0.25)]      # it comes in over the pole
    for k in SPOKEN:
        stops.append((c['part'][k] + 0.15, k, None))
    stops.append((c['together'] + 1.0, None, MID + UP * 0.05))
    stops.append((c['apart'] + 1.35, None, AWAY))
    stops.append((c['nochariot'] + 1.4, None, MID))
    stops.sort(key=lambda s: s[0])
    ts = np.array([s[0] for s in stops])
    t_away, t_mid = c['apart'] + 1.35, c['nochariot'] + 1.4

    def at(i, tt):
        _, k, p = stops[i]
        if k is None:
            return p
        return ch[k]['at'] + ch[k]['d'] * (_out(tt, c, k) * _lean(tt, c))

    def seek(tt):
        if tt <= ts[0]:
            q = at(0, tt)
        elif tt >= ts[-1]:
            q = at(len(stops) - 1, tt)
        else:
            i = int(np.searchsorted(ts, tt, side='right'))
            g = min(1.3, (ts[i] - ts[i - 1]) * 0.9)
            u = float(smoother((tt - (ts[i] - g)) / g))
            a, b = at(i - 1, tt), at(i, tt)
            q = a + (b - a) * u
        q = q + 0.014 * np.sin(tt * np.array([0.7, 0.93, 1.16]) + np.array([5.0, 7.1, 9.2]))
        if t_away < tt < c['nochariot']:          # it looks about, out there
            a = (tt - t_away) * 1.5
            r = 0.15 * float(smooth((tt - t_away) / 1.0) * (1.0 - smooth((tt - c['nochariot'] + 1.3) / 1.3)))
            q = q + r * (R0 * math.cos(a) + UP * math.sin(a))
        elif tt > t_mid:                          # it circles the place where a chariot ought to be
            a = (tt - t_mid) * 1.25
            r = 0.36 * float(smooth((tt - t_mid) / 1.4) * (1.0 - smooth((tt - t_mid - 2.0) / 1.9)))
            q = q + r * (R0 * math.cos(a) + UP * 0.62 * math.sin(a) + F0 * 0.5 * math.sin(a * 1.31))
        return q
    return seek


def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _times(ctx)
    ch = C['ch']
    cam, yaw = _camera(t, T, c)
    r_now, f_now = _basis(yaw)

    rolled, pace = _rolled(t, c)
    slid = rolled - _came_back(t, c)
    theta = rolled / R_WHEEL
    apartness = float(ramp(t, c['first'], c['spread']) * (1.0 - ramp(t, c['word'], c['word'] + 3.6)))
    verse = float(pulse(t, c['cam_verse'], c['verse_end'] + 2.5, 3.0, 2.5))
    tail = 1.0 - 0.3 * float(ramp(t, T - 3.5, T))

    _road(fr, cam, t, c, slid, pace, apartness, verse)

    # ---- "Go back": the single mote leads the way
    sg = float(pulse(t, c['back'], c['king'] + 3.0, 0.6, 1.8))
    if sg > 0:
        motion.draw_seeker(fr, cam, _seek_back(t, c), t, common.SEEK_COL, energy=70.0, px=2.6, gain=sg)

    # ---- the two who are talking: the monk on the left, the king on the right
    r_t, f_t = _basis(EX_YAW + YAW_DRIFT * c['together'] * 0.6)
    monk_at = TALK_C - r_t * FIG_X
    king_at = TALK_C + r_t * FIG_X
    monk_face = r_t * math.cos(FIG_TURN) + f_t * math.sin(FIG_TURN)
    king_face = -r_t * math.cos(FIG_TURN) + f_t * math.sin(FIG_TURN)
    if t < c['f_gone'] + 0.2:
        says_m = float(pulse(t, c['m_says'], c['onlyname'] + 3.2, 0.7, 1.4) + pulse(t, c['answers'], c['f_rel'] + 1.0, 0.7, 1.2))
        says_k = float(pulse(t, c['protest'], c['protest'] + 6.3, 0.7, 1.4))
        let_go = 1.0 - float(ramp(t, c['f_rel'], c['f_rel'] + FIG_FADE))   # they fade before they drift far
        if t > c['m_in']:
            _person(fr, cam, t, monk_at, monk_face, FIG_SCALE, Pal.gold * 1.1, c['m_in'], c['m_formed'],
                    c['f_rel'], c['f_gone'], seed=4, glow=(0.88 + 0.34 * says_m) * let_go, lift=(0.5, 0.3, 0.3),
                    phase=2.0)
        if t > c['k_in']:
            _person(fr, cam, t, king_at, king_face, FIG_SCALE, Pal.ember, c['k_in'], c['k_formed'],
                    c['f_rel'], c['f_gone'], seed=3, glow=(0.88 + 0.34 * says_k) * let_go, lift=(-0.5, 0.3, 0.3))
        _named(fr, cam, t, KING, _feet(king_at, king_face, FIG_SCALE, r_now), c['k_label'], c['f_rel'] + 1.0)
        _named(fr, cam, t, NAME, _feet(monk_at, monk_face, FIG_SCALE, r_now), c['onlyname'] + 0.1, c['f_rel'] + 1.0)
        # the name, in the air above him
        if c['name'] <= t <= c['n_rel'] + 5.2:
            if C['name'] is None:
                cam_n, _ = _camera(c['name'] + NAME_FORM, T, c)
                sx, sy, _, _ = cam_n.project((monk_at + UP * (1.09 * FIG_SCALE))[None, :])
                C['name'] = ui.MoteText(NAME, n=16000, style='title', size=NAME_SIZE,
                                        cx=float(np.clip(sx[0] + 30, 420, 1500)), cy=float(sy[0]) - NAME_RISE, seed=8)
            early = 1.0 + 1.2 * (1.0 - float(ramp(t, c['name'] + 0.3, c['name'] + NAME_FORM - 0.2)))
            C['name'].draw(fr, t, c['name'], c['name'] + NAME_FORM, c['n_rel'], c['n_rel'] + 5.0, color=Pal.bone,
                           energy=0.5 * early * _onset(t, c['name']))
        # what they say to each other
        h = FIG_SCALE
        mouth_m, chest_m = monk_at + UP * (0.95 * h) + monk_face * 0.14, monk_at + UP * (0.72 * h) + monk_face * 0.12
        mouth_k, chest_k = king_at + UP * (0.95 * h) + king_face * 0.14, king_at + UP * (0.72 * h) + king_face * 0.12
        sk = 1.0 - float(ramp(t, c['f_rel'] + 0.2, c['f_rel'] + 2.2))
        _speech(fr, cam, t, mouth_k, chest_m, c['protest'] + 0.1, c['protest'] + 5.4, mix(Pal.ember, Pal.bone, 0.35), 51, sk)
        _speech(fr, cam, t, mouth_m, chest_k, c['answers'], c['f_rel'], mix(Pal.gold, Pal.bone, 0.35), 54, sk)
        # "No person is found here": the single mote looks him over
        sg = float(pulse(t, c['look'], c['look'] + 4.6, 0.5, 1.3))
        if sg > 0:
            motion.draw_seeker(fr, cam, _seek_person(c, monk_at, monk_face, f_t), t, common.SEEK_COL,
                               energy=70.0, px=2.6, gain=sg)

    # ---- the chariot
    if t > c['c_in']:
        all_hot = 0.55 * float(pulse(t, c['together'] + 0.05, c['together'] + 2.5, 0.6, 1.2))
        named_hot = 0.35 * float(pulse(t, c['whole'], c['whole'] + 2.6, 0.5, 1.6))
        said = 0.30 * float(pulse(t, c['v_times'][1], c['verse2'] + 0.4, 0.8, 1.2))       # "the word 'chariot' is used"
        real = 0.30 * float(ramp(t, c['verse_end'], c['verse_end'] + 2.0))                 # "is not an illusion"
        lean = _lean(t, c)
        hots = {}
        for name in ORDER:
            tp = c['part'][name]
            h = float(pulse(t, tp, tp + 2.7, 0.35, 1.6))
            if name in ('pole', 'axle', 'wheels', 'spokes'):       # named again as they come home
                h = max(h, 0.8 * float(pulse(t, c['home'][name], c['home'][name] + 1.9, 0.3, 1.1)))
            hots[name] = h
        top = sorted(hots.values())
        for i, name in enumerate(ORDER):
            p = ch[name]
            P = p['P']
            if name in ('wheels', 'spokes') and theta:
                P = motion.spin_x(P, (0.0, 0.0, 0.0), theta)
            if name == 'flagstaff' and pace > 0:                   # the pennant streams behind
                u = C['pennant']
                P = P.copy()
                dx = P[:, 0] + 0.5
                phi = 0.75 * pace
                on = u > 0
                P[on, 0] = -0.5 + dx[on] * math.cos(phi)
                P[on, 2] = P[on, 2] + dx[on] * math.sin(phi) + 0.035 * pace * u[on] * np.sin(8.0 * u[on] - 5.0 * t)
                P[on, 1] = P[on, 1] + 0.012 * pace * u[on] * np.sin(6.0 * u[on] - 4.0 * t + 1.0)
            Q, k, e = motion.gather(P, t, c['c_in'], c['c_formed'], seed=20 + i, spread=C_SPREAD)
            o = _out(t, c, name) * lean
            if o > 0:
                if 'd_far' in p:
                    Q = Q + np.where(p['near'], p['d'][None, :], p['d_far'][None, :]) * o
                else:
                    Q = Q + p['d'] * o
            Q = Q + flow(Q * 3.0, t, speed=0.4, octaves=2, seed=1.0) * 0.006
            hot = max(hots[name], all_hot)
            others = top[-1] if hots[name] < top[-1] else top[-2]
            level = 0.52 * (1.0 + HOT.get(name, 1.5) * hot + named_hot + said + real) * (1.0 - 0.4 * others * (1.0 - hot))
            level *= (1.0 - 0.25 * verse * (1.0 - said / 0.30)) * tail
            col = mix(Pal.gold, Pal.bone, 0.6 * hot)
            fr.points(cam, Q, col, energy=level * p['tw'] * e, px=0.55)
            # its label, pinned to it while it stands apart
            if name in LABELS:
                tp = c['part'][name]
                # (the two the voice does not name wait until they have moved clear of the rest, and the
                # axle's waits until it has passed the pole: it is marked on its cue by lighting up)
                ui.label3d(fr, cam, t, LABELS[name], p['at'] + p['d'] * o,
                           tp + LABEL_AFTER.get(name, 0.3 if name in SPOKEN else 1.0), c['home'][name] + 0.9,
                           offset=APART[name]['lab'], size=PART_SIZE, fade=0.8)

        # ---- the single mote goes looking
        sg = float(pulse(t, c['parts'], c['word'] + 2.4, 0.5, 2.0))
        if sg > 0:
            sees = 1.0 + 0.9 * float(pulse(t, c['sees'], c['sees'] + 1.7, 0.35, 1.2))
            motion.draw_seeker(fr, cam, _seek_chariot(c), t, common.SEEK_COL, energy=70.0 * sees, px=2.6, gain=sg)

        # ---- one word for the whole
        ends = [(-0.8, 0.0, -0.55), (-0.8, 0.0, 0.55), (0.8, 0.0, -0.55), (0.8, 0.0, 0.55),
                (-0.72, 0.74, 2.7), (0.72, 0.74, 2.7)]
        foot = [(-0.8, GROUND, 0.0), (0.8, GROUND, 0.0)]
        _named(fr, cam, t, WORD, ends, c['whole'], c['w_off'], fade=1.0, foot=foot)
        _named(fr, cam, t, WORD, ends, c['works'], T - 2.4, fade=1.2, foot=foot)

    # ---- the monk, beside it; and the king, riding
    if t > c['mb_in']:
        at = MONK_AT - np.array([0.0, 0.0, rolled])                 # he stays where he sat
        face = R0 * math.cos(0.55) + F0 * math.sin(0.55)
        being = 0.30 * float(pulse(t, c['v_times'][3], c['verse_end'], 0.9, 1.5))      # "we say 'a being'"
        kept = 0.40 * float(pulse(t, c['deeds'], c['deeds'] + 3.6, 0.6, 1.5))           # "the vows are still kept"
        _person(fr, cam, t, at, face, FIG_SCALE, Pal.gold * 1.1, c['mb_in'], c['mb_formed'], seed=5,
                glow=(0.88 + being + kept) * (1.0 - 0.2 * verse * (1.0 - being / 0.30)), phase=2.0)
        _named(fr, cam, t, NAME, _feet(at, face, FIG_SCALE, r_now), c['mb_label'], c['w_off'], fade=1.0)
        # "The name still works": his name is set under him again, and has gone before he leaves the frame
        _named(fr, cam, t, NAME, _feet(at, face, FIG_SCALE, r_now), c['works'], c['catch'] + 1.0, fade=0.8)
    if t > c['ride']:
        alive = 0.40 * float(pulse(t, c['deeds'] + 1.65, c['deeds'] + 4.6, 0.6, 1.5))   # "a killing is still a murder"
        _person(fr, cam, t, SEAT, np.array([0.0, 0.0, 1.0]), SEAT_SCALE, Pal.ember, c['ride'], c['ride_formed'],
                seed=6, glow=(1.0 + alive) * tail)

    # ---- the verse
    ui.label(fr, t, VERSE_BY, 960, VERSE_Y + 1.5 * common.QUOTE_SMALL * 1.3 + 62 + common.QUOTE_SMALL * 0.35,
             c['by'], c['v_off'], size=common.LABEL, color=ui.ATTR_COL, fade=1.3, dim=0.33)
    ui.quote(fr, t, VERSE, c['verse'], c['v_off'], cy=VERSE_Y, size=common.QUOTE_SMALL, times=c['v_times'],
             fade_in=0.8, fade_out=1.3)

    return dict(dust=1.0)
