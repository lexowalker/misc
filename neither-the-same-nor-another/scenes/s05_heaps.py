"""5. The five heaps.

The seated figure gathers at centre in one colour. At "counted five" each of
its motes takes one of five tints, and the five interleaved populations slide
apart into a row of five ghost figures, each a single tint and a fifth as
dense. Each is named and shows what it does: the body breathes; washes of
warmth pass through feeling; perception sharpens into an outline and softens;
intentions lean one way and then the other; a soft light travels through the
knowing, lighting what it touches. The names are read off once more ("even
the knowing is on the list"). Then the three questions, one picture each:
"does it last?" (a loosening passes along the row), "Can it satisfy?" (a
warmth fills all five and drains away again), "Does it obey you?" (each turns
aside, its own way). Under "you could tell it how to be" the five go on by
themselves, more strongly. At "Try it" they hold still and their names step
back, so that there are no words on screen while the viewer listens. In the silence the
score strikes a bowl, and at that moment one wide ring of sound comes in from
the left and passes through all five; each lights as it is reached, unasked,
and takes up again what it was doing. The five dim under "This is not mine".
Then each ghost lets go and regathers, in place and in its own tint, as its
image from the Foam discourse: a lump of foam, a bubble on rain-dimpled
water, a mirage, a banana trunk that peels to nothing (the single mote comes
down into the place where its core would be), a conjured figure that thins
away when the single mote passes through it. At the end the five loosen into
five tinted streams that braid back into the one seated figure, with the
single mote at its heart.

The same 150,000 motes are on screen from the first frame to the last.

Cues (the defaults in brackets are the recorded times, so the scene can be
previewed alone; every other time is derived from these):
  he.parts [2.0]        "And the parts of a person?"          (the figure has gathered)
  he.five [4.7]         "five heaps"                          (five tints, then the row)
  he.body [7.6]         "The body, and the world it meets."
  he.feeling [11.1]     "The tone of each moment:"
  he.pleasant he.unpleasant he.neither
                        "pleasant, painful, or neither"       (three washes)
  he.perception [16.4]  "Recognition:"
  he.face he.bell       "this is a face, that is a bell"      (two moments of sharpness)
  he.intentions [21.7]  "Intentions, leaning toward one thing and away from another."
  he.knowing [27.0]     "And the knowing itself: of a sight, a sound, a thought."
  he.onlist [33.4]      "Notice that even the knowing is on the list."   (the five names light in turn)
  he.questions [38.4]   "Of each one he asked:"               (each of the five is looked at in turn)
  he.last               "does it last?"                       (the loosening)
  he.satisfy            "Can it satisfy?"                     (the warmth that drains away)
  he.obey               "Does it obey you?"                   (each turns its own way)
  he.reason [45.1]      "If it were truly you ... you could tell it how to be."   (they go on by themselves)
  he.try [50.4]         "Try it. Tell the next sound not to be heard."   (the five hold still; their names step back)
  he.try_silence [53.6] six seconds without voice; the bowl is struck BOWL_AFTER seconds in (audio/score.py)
  he.try_end [59.6]     "And of each he said:"                (the names return; the row rises and dims for the words)
  he.notmine [61.0]     "This is not mine."                   (the three sentences, each on its cue)
  he.iamnot he.notself  "This is not what I am." "This is not my self."
  he.images [69.5]      "He gave each a picture."             (the words leave; the five come back)
  he.foam [72.0]        "The body, a lump of foam."
  he.bubble [75.2]      "The tone of the moment, a bubble on the water."
  he.mirage [79.1]      "Recognition, a mirage."
  he.trunk [82.4]       "Intentions, the trunk of a banana tree: peel away layer after layer,"
  he.nocore [87.4]      "and there is no core."               (the last sheath opens on nothing; the mote comes)
  he.trick [89.9]       "And the knowing, a conjuror’s trick."
  he.hollow [94.3]      "Look closely ... you will find no core in any of them."   (the mote goes through
                                                               the conjured figure)
  he.end [99.9]         the five braid back into one figure
The cues of the five images mark the start of each sentence. The image's own word comes a little
later; IMAGE_WORD holds that delay, measured from the recording, so that each image is whole, and
its name appears, as its word is spoken.
"""
import math
import numpy as np
from engine import core, shapes, text, ui, motion
from engine.core import Camera, Pal, flow, orbit, ramp, pulse, smooth, smoother, mix
from . import common

# ---- words on screen
HEAPS = ['body', 'feeling', 'perception', 'intentions', 'consciousness']
IMAGES = ['foam', 'bubble', 'mirage', 'banana trunk', 'conjuror’s\ntrick']      # as spoken; the last on two lines
NOT_MINE = ['This is not mine.', 'This is not what I am.', 'This is not my self.']
NOT_MINE_BY = 'Saṃyutta Nikāya 22.59 · rendered from the Pali'

HEAP_CUES = [('he.body', 7.6), ('he.feeling', 11.1), ('he.perception', 16.4), ('he.intentions', 21.7),
             ('he.knowing', 27.0)]
IMAGE_CUES = [('he.foam', 72.0), ('he.bubble', 75.2), ('he.mirage', 79.1), ('he.trunk', 82.4), ('he.trick', 89.9)]
# seconds from the start of each image's sentence to the image's own word ("foam", "bubble", "mirage",
# "trunk", "conjuror's"), and to "peel away", measured from the recording
IMAGE_WORD = [1.31, 1.42, 1.19, 1.25, 1.14]
PEEL_WORD = 2.93
LEAD = 0.05                     # nothing begins before its cue: the voice starts a few hundredths after it
BOWL_AFTER = 2.3                # the score strikes its bowl this long into the silence (audio/score.py)

# ---- layout
SLOT_DX = 1.07                  # world units between neighbours (313 px when the row is open)
SLOTS = np.array([[(g - 2) * SLOT_DX, 0.0, 0.0] for g in range(5)])
FOV = 26.0
DIST_ONE = 5.5                  # camera distance for the single figure
DIST_ROW = 8.0                  # ... and for the row: 292 px per world unit; the row stays inside x 140..1780
PITCH = 0.17
LABEL_DY = 66                   # heap label, design px below the ground point of its slot
IMAGE_DY = 44                   # image label, below the heap label
LINE_DY = 36                    # from one line of a two-line label to the next (text.sprite: 1.28 * LABEL)
TRACK = common.LABEL * 0.16     # a little tighter than usual: CONSCIOUSNESS must fit its slot
QUOTE_Y = 812
ROW_Y = 0.275                   # camera target height for the row: its ground line sits near y = 620
QUOTE_LIFT = 0.30               # the row rises this far (world units) to leave the lower third to the words

# ---- the sound that comes anyway: one wide ring, from off screen on the left
SOUND_SRC = (-5.3, 0.55)        # where it comes from (world x, y): chest height, two units outside the frame
SOUND_R0 = 1.95                 # its radius as the bowl is struck: the front is at the edge of the frame
SOUND_SPAN = 6.9                # ... and how far it travels: across the frame and out on the right
SOUND_E = 0.60
SOUND_W = 0.20                  # how thick the lit front is where it passes through a figure
ARC_N = 12000

TURN = [0.40, -0.30, -0.42, 0.34, -0.38]       # "Does it obey you?": how far each turns aside (radians) ...
TURN_DT = [0.0, 0.16, 0.06, 0.22, 0.11]        # ... and how much later than the first it begins
KNOW_REST = np.array([0.0, 0.62, 0.10])        # where the knowing rests while the five hold still

FIG_E = 0.15                    # energy per mote of the figure (as in common.draw_figure)
WARM = mix(Pal.gold, Pal.bone, 0.35)
KNOW = mix(Pal.ice, Pal.bone, 0.5)

_C = {}
_TAU = 2.0 * math.pi


# --------------------------------------------------------------------------
# static geometry, built once
# --------------------------------------------------------------------------
def _dirs(rng, n):
    v = rng.standard_normal((n, 3))
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def _make_foam(n, rng):
    """A heap of bubbles: big ones in the middle, small ones clinging on."""
    radii = [0.200, 0.165, 0.150, 0.130, 0.120, 0.110, 0.100, 0.095, 0.090, 0.085, 0.080, 0.075,
             0.070, 0.065, 0.060, 0.060, 0.055, 0.050, 0.050, 0.045, 0.040, 0.040]
    cs = [np.array([0.03, radii[0] * 0.62, 0.0])]
    rs = [radii[0]]
    for r in radii[1:]:
        for _ in range(6000):
            x = rng.uniform(-0.46, 0.46)
            if abs(x) + r > 0.50:
                continue
            z = rng.uniform(-0.15, 0.15)
            top = 0.64 * (1.0 - (x / 0.54) ** 2)
            y = rng.uniform(0.45 * r, max(0.5 * r, top - 0.6 * r))
            p = np.array([x, y, z])
            d = np.linalg.norm(np.array(cs) - p, axis=1)
            s = r + np.array(rs)
            if np.all(d > 0.70 * s) and np.any(d < 0.97 * s):
                cs.append(p)
                rs.append(r)
                break
    cs, rs = np.array(cs), np.array(rs)
    n_w = int(0.13 * n)
    nb = n - n_w
    w = rs ** 1.7
    return dict(c=cs, r=rs, bi=rng.choice(len(rs), size=nb, p=w / w.sum()), d=_dirs(rng, nb),
                wx=rng.uniform(-0.54, 0.54, n_w), wz=rng.uniform(-0.12, 0.12, n_w),
                ph=rng.random(len(rs)) * _TAU, tw=0.5 + rng.random(n) ** 2, nb=nb)


BUB_Y0 = 0.02       # the water
BUB_R = 0.44        # the bubble at its largest
BUB_PER = 4.6       # seconds from one burst to the next
BUB_SITES = 6


def _make_bubble(n, rng):
    n_s = int(0.14 * n)
    n_ring = int(0.032 * n)
    n_drop = 70
    n_h = int(0.045 * n)
    n_b = n - n_s - BUB_SITES * (n_ring + n_drop) - n_h
    # the shell, with a denser crescent at the upper left where the light catches it
    th = rng.uniform(0.45, 1.25, n_h)
    rho = 0.80 + rng.standard_normal(n_h) * 0.012
    dh = np.stack([-rho * np.sin(th), rho * np.cos(th), np.sqrt(np.maximum(1.0 - rho * rho, 0.0))], 1)
    d = np.vstack([_dirs(rng, n_b), dh])
    a = rng.random(n_s) * _TAU
    rr = np.sqrt(rng.random(n_s))
    still = np.stack([0.54 * rr * np.cos(a), np.zeros(n_s), 0.30 * rr * np.sin(a)], 1)
    sa = rng.random(BUB_SITES) * _TAU
    sr = 0.25 + 0.75 * np.sqrt((np.arange(BUB_SITES) + 0.5) / BUB_SITES)
    site = np.stack([0.40 * sr * np.cos(sa), 0.22 * sr * np.sin(sa)], 1)
    return dict(d=d, still=still, site=site, per=rng.uniform(2.1, 3.3, BUB_SITES), ph=rng.random(BUB_SITES),
                ra=rng.random((BUB_SITES, n_ring)) * _TAU, du=rng.random((BUB_SITES, n_drop)),
                tw=0.5 + rng.random(n) ** 2, n_b=len(d), n_s=n_s, n_ring=n_ring, n_drop=n_drop,
                wob=rng.random(3) * _TAU, fly=rng.random(len(d)), drop=rng.random(len(d)))


MIR_YH = 0.46       # the horizon
MIR_ZMAX = 7.0      # how far the ground is drawn (the near edge is at 1)
MIR_LINES = 12      # ripples in the sand
MIR_SPEED = 0.32    # how fast the ground comes toward you
MIR_BAND_Y = np.array([0.040, 0.078, 0.116, 0.154])      # the bands of "water", above the horizon
MIR_BAND_W = np.array([0.30, 0.42, 0.38, 0.23])
MIR_SUN = (0.0, 0.90, 0.07)


def _make_mirage(n, rng):
    n_h = int(0.06 * n)
    n_l = int(0.022 * n)
    n_d = int(0.13 * n)
    n_s = int(0.09 * n)
    n_b = n - n_h - MIR_LINES * n_l - n_d - n_s
    a = rng.random(n_s) * _TAU
    rr = np.where(rng.random(n_s) < 0.45, 1.0 + rng.standard_normal(n_s) * 0.02, np.sqrt(rng.random(n_s)))
    return dict(hx=rng.uniform(-0.53, 0.53, n_h), hy=rng.standard_normal(n_h) * 0.0025,
                lx=rng.uniform(-0.53, 0.53, (MIR_LINES, n_l)), lph=rng.random(MIR_LINES) * _TAU,
                gX=rng.uniform(-1.0, 1.0, n_d) * 0.53 * MIR_ZMAX, gZ=rng.uniform(1.0, MIR_ZMAX, n_d),
                bj=rng.choice(4, size=n_b, p=MIR_BAND_W / MIR_BAND_W.sum()), bu=rng.uniform(-1.0, 1.0, n_b),
                bn=rng.standard_normal(n_b) * 0.003, bph=rng.random((4, 4)) * _TAU,
                sx=rr * np.cos(a), sy=rr * np.sin(a), tw=0.5 + rng.random(n) ** 2,
                n_h=n_h, n_l=n_l, n_d=n_d, n_b=n_b, n_s=n_s)


TRUNK_R = np.array([0.175, 0.142, 0.109, 0.076, 0.043])
TRUNK_H = 1.0
TRUNK_PEEL = 2.4    # seconds for one sheath to bend away and come apart


def _make_trunk(n, rng):
    J = len(TRUNK_R)
    w = TRUNK_R + 0.04
    j = rng.choice(J, size=n, p=w / w.sum())
    fib = (26 * TRUNK_R[j] / TRUNK_R[0] + 9).astype(int)            # fibres round each sheath
    phi = (np.floor(rng.random(n) * fib) + 0.5 + rng.standard_normal(n) * 0.10) * _TAU / fib
    s = rng.random(n)
    rim = rng.random(n)
    s = np.where(rim < 0.15, 1.0 - rng.random(n) * 0.012, s)       # the cut top shows the rings
    s = np.where(rim > 0.95, rng.random(n) * 0.012, s)
    phi = np.where((rim < 0.15) | (rim > 0.95), rng.random(n) * _TAU, phi)
    return dict(j=j, phi=phi, s=s, u=rng.random(n), v=rng.random(n), zn=rng.standard_normal(n),
                tw=0.5 + rng.random(n) ** 2)


TRICK_SCALE = 0.60
TRICK_Y = 0.16
TRICK_NF = 0.58     # share of the motes that become the conjured figure
GLINTS = 9          # four-pointed glints that come and go around it
GLINT_N = 150
GLINT_LEN = 0.10


def _make_trick(n, rng, P):
    nf = int(TRICK_NF * n)
    ng = GLINTS * GLINT_N
    us = np.linspace(0.0, 1.0, 513)
    return dict(nf=nf, ng=ng, per=rng.uniform(1.6, 2.8, n), ph=rng.random(n), v=0.35 + 0.65 * rng.random(n),
                arm=rng.integers(0, 2, n) * math.pi + rng.standard_normal(n) * 0.35,
                h=rng.uniform(0.25, 0.95, n), tw=0.3 + 1.4 * rng.random(n) ** 2,
                sp=rng.uniform(2.0, 5.0, n), sph=rng.random(n) * _TAU, inv=(smooth(us) ** 0.8, us),       # (inverse of _go)
                TF=P[:nf] * TRICK_SCALE + np.array([0.0, TRICK_Y, 0.0]),
                ga=rng.uniform(-1.0, 1.0, (GLINTS, GLINT_N)), gd=rng.integers(0, 2, (GLINTS, GLINT_N)),
                gper=rng.uniform(1.2, 2.1, GLINTS), gph=rng.random(GLINTS))


def _init():
    P, N, tw = common.figure_cloud()
    n = len(P) // 5
    rng = np.random.default_rng(55)
    perm = rng.permutation(len(P))[:n * 5].reshape(5, n)
    gs = []
    for g in range(5):
        i = perm[g]
        Pg = P[i].copy()
        gs.append(dict(P=Pg, N=N[i].copy(), tw=tw[i].copy(), chest=np.exp(-((Pg[:, 1] - 0.6) / 0.22) ** 2),
                       d_tint=rng.random(n), d_slide=rng.random(n), d_morph=rng.random(n),
                       d_braid=rng.random(n), u=rng.random(n), J=rng.standard_normal((n, 3))))
    _C['n'] = n
    _C['foam'] = _make_foam(n, np.random.default_rng(61))
    _C['bubble'] = _make_bubble(n, np.random.default_rng(62))
    _C['mirage'] = _make_mirage(n, np.random.default_rng(63))
    _C['trunk'] = _make_trunk(n, np.random.default_rng(64))
    _C['trick'] = _make_trick(n, np.random.default_rng(65), gs[4]['P'])
    # the ring of a sound: a bright front and two fainter ones behind it, all of faint motes
    ra = np.random.default_rng(66)
    m = ARC_N
    k = np.arange(m) % 6
    back = np.where(k < 3, 0.0, np.where(k < 5, 0.20, 0.40))            # which front a mote belongs to
    soft = ra.random(m) < 0.3                                           # a little haze round each front
    a = ra.uniform(-0.30, 0.52, m)                                      # angle above the horizontal
    _C['arc'] = dict(a=a, j=ra.standard_normal(m) * np.where(soft, 0.045, 0.010) - back,
                     z=ra.standard_normal(m) * 0.05,
                     tw=((0.4 + 1.2 * ra.random(m) ** 2) * np.where(soft, 0.45, 1.0)
                         * np.where(k < 3, 1.0, np.where(k < 5, 0.55, 0.3)) * (1.0 - smooth((a - 0.22) / 0.30))))
    _C['g'] = gs
    return _C


# --------------------------------------------------------------------------
# timing: everything is derived from the narration cues
# --------------------------------------------------------------------------
def _cues(ctx, T):
    q = ctx.cue
    c = dict(parts=q('he.parts', 2.0), five=q('he.five', 4.7), onlist=q('he.onlist', 33.4),
             questions=q('he.questions', 38.4), reason=q('he.reason', 45.1), tryit=q('he.try', 50.4),
             silence=q('he.try_silence', 53.6), say=q('he.try_end', 59.6), notmine=q('he.notmine', 61.0),
             images=q('he.images', 69.5), nocore=q('he.nocore', 87.4), end=q('he.end', 99.9))
    a = c['heap'] = [q(k, d) for k, d in HEAP_CUES]
    im = c['img'] = [q(k, d) for k, d in IMAGE_CUES]

    # the five tints, then the slide apart, which should be over as the body is named
    gap = max(a[0] - c['five'], 1.0)
    c['tint_dt'] = min(0.28, gap / 12.0)
    c['slide0'] = c['five'] + min(1.5, 0.43 * gap)
    c['slide1'] = max(c['slide0'] + 1.4, min(c['slide0'] + 3.0, a[0] + 0.3))

    sp = float(np.clip(a[2] - a[1], 2.0, 7.0))
    c['wash'] = [q('he.pleasant', a[1] + 0.34 * sp), q('he.unpleasant', a[1] + 0.48 * sp),
                 q('he.neither', a[1] + 0.62 * sp)]
    sp = float(np.clip(a[3] - a[2], 2.0, 7.0))
    c['sharp'] = [q('he.face', a[2] + 0.34 * sp), q('he.bell', a[2] + 0.64 * sp)]
    c['lean_per'] = float(np.clip(a[4] - a[3], 4.0, 8.0))

    # the three questions
    sp = max(c['reason'] - c['questions'], 2.0)
    c['last'] = q('he.last', c['questions'] + 0.25 * sp)
    c['satisfy'] = q('he.satisfy', c['questions'] + 0.43 * sp)
    c['obey'] = q('he.obey', c['questions'] + 0.64 * sp)

    # "Tell the next sound not to be heard": the sound comes anyway, with the bowl in the score.
    # One ring crosses the row before the voice returns; hit[g] is when its front reaches ghost g.
    c['sound'] = c['silence'] + BOWL_AFTER
    c['sound_dur'] = float(np.clip(c['say'] - 0.3 - c['sound'], 2.2, 3.6))
    c['hit'] = [c['sound'] + c['sound_dur'] * (math.hypot(SLOTS[g, 0] - SOUND_SRC[0], 0.6 - SOUND_SRC[1]) - SOUND_R0)
                / SOUND_SPAN for g in range(5)]

    # the three sentences, each on its own cue; they leave as "He gave each a picture" begins
    st = min(1.75, max(c['images'] - c['notmine'], 3.0) / 5.0)
    c['says'] = [c['notmine'], q('he.iamnot', c['notmine'] + st), q('he.notself', c['notmine'] + 2.0 * st)]
    c['quote_end'] = max(c['says'][2] + 3.0, c['images'] + 1.5)

    # each ghost becomes its image as its sentence begins, and is whole as the image's own word is said
    c['word'] = [im[g] + IMAGE_WORD[g] for g in range(5)]
    c['md'] = [float(np.clip(IMAGE_WORD[g] + 0.55, 1.4, 2.6)) for g in range(5)]
    c['burst'] = im[1] + c['md'][1] + float(np.clip(0.3 * (im[2] - im[1]), 0.7, 1.2))   # whole for a breath, then gone
    # "peel away layer after layer": the first sheath goes on "peel", the last opens on "there is no core"
    c['peel0'] = float(np.clip(im[3] + PEEL_WORD, im[3] + c['md'][3] - 0.1, max(c['nocore'] - 1.2, im[3] + 1.0)))
    c['peel1'] = max(c['peel0'] + 1.2, c['nocore'] - 0.3)
    hollow = q('he.hollow', im[4] + 0.44 * max(c['end'] - im[4], 3.0))    # "look closely ... no core in any of them"
    hollow = c['hollow'] = float(np.clip(hollow, im[4] + 1.0, c['end'] - 2.0))
    c['app0'], c['app1'] = im[4] + 0.38 * (hollow - im[4]), hollow + 0.2          # the conjured figure appears
    c['pass0'] = hollow + LEAD                                     # the single mote goes through it
    c['pass1'] = min(c['pass0'] + float(np.clip(0.75 * (c['end'] - hollow), 2.5, 5.0)), c['end'] - 0.3)
    c['seek_in'] = min(c['nocore'] + LEAD, c['pass0'] - 2.0)
    c['seek_at'] = min(c['seek_in'] + 2.2, c['pass0'] - 0.2)

    c['braid1'] = c['end'] + float(np.clip(0.68 * (T - c['end']), 2.4, 4.2))
    # the one figure stays whole, with the single mote at its heart, until the next scene has taken over
    c['release'] = max(T + 1.0, c['braid1'] + 0.2)
    return c


def _camera(t, c, T):
    row = float(smoother((t - c['slide0']) / (c['slide1'] - c['slide0'])))
    row *= 1.0 - float(smoother((t - c['end'] - 0.3) / (c['braid1'] - c['end'] - 0.3)))
    # room for the three sentences: up as "And of each he said" begins, down again when they have gone
    lift = float(pulse(t, c['say'] + LEAD, c['images'] + 3.5, 3.0, 3.2))
    ty = mix(0.545, ROW_Y - QUOTE_LIFT * lift, row)
    tgt = np.array([0.0, ty, 0.0])
    yaw = -0.04 + 0.08 * t / max(T, 1.0)                     # a slow drift of four or five degrees
    return Camera(pos=orbit(tgt, mix(DIST_ONE, DIST_ROW, row), yaw, PITCH), target=tgt, fov=FOV, aperture=0.012)


# --------------------------------------------------------------------------
# the five ghosts: what each one does
# --------------------------------------------------------------------------
def _pose(g, t, c, G, act, dimq, fx):
    """Figure-local positions and normals of ghost g, an energy factor per mote,
    its colour, its mote size, and how far it is drawn as a bare outline
    (perception only). act 0..1 is how strongly it shows its own behaviour.
    fx: own (left to itself, it does more), still (it holds still), loosen,
    sat (the warmth that fills it and drains, as a phase 0..1), turn (radians)."""
    P, N = G['P'], G['N']
    n = len(P)
    tint = Pal.five[g]
    a_cue = c['heap'][g]
    live = 1.0 - fx['still']
    more = (0.7 + 0.9 * fx['own']) * live
    b = motion.breathe(t)
    amp, lift_y = 0.006 * live, 0.004 * live
    ef = np.ones(n)
    col = tint
    px = 0.55
    edge = 0.0
    if g == 0 and act > 0:
        # the body: solid, lit, breathing
        b2 = motion.breathe(t - a_cue + 0.6, period=4.4)
        b = mix(b, b2, min(1.0, act * 1.5))
        amp += 0.030 * act * live
        lift_y += 0.016 * act * live
        ef = ef * (1.0 + 0.45 * act * b * live)
    F = P + N * (G['chest'] * amp * b)[:, None]
    F = F * np.array([1.0, 1.0 + lift_y * b, 1.0])

    if g == 1:
        # feeling: slow washes pass through it, warm, then cool, then neither
        y = P[:, 1]
        w = np.zeros((3, n))
        for j, tj in enumerate(c['wash']):
            u = (t - tj - LEAD) / 2.3
            if 0.0 < u < 1.0:
                w[j] = np.exp(-((y - (-0.05 + 1.45 * u)) / 0.27) ** 2) * math.sin(math.pi * u) ** 0.5
        idle = float(ramp(t, c['heap'][2] + 1.0, c['heap'][2] + 3.0)) * (1.0 - 0.75 * dimq) * more
        if idle > 0:
            u = ((t - c['heap'][2]) / 6.5) % 1.0 / 0.42
            if u < 1.0:
                w[0] += 0.45 * idle * np.exp(-((y - (-0.3 + 1.7 * u)) / 0.27) ** 2) * math.sin(math.pi * u) ** 0.5
        u = (t - c['reason'] - LEAD) / 2.6                     # (and one more, unasked, as the five are left to themselves)
        if 0.0 < u < 1.0:
            w[0] += 0.75 * live * np.exp(-((y - (-0.05 + 1.45 * u)) / 0.27) ** 2) * math.sin(math.pi * u) ** 0.5
        if w.any():
            col = (tint[None, :] + (WARM - tint)[None, :] * (0.85 * w[0])[:, None]
                   + (Pal.violet - tint)[None, :] * (0.85 * w[1])[:, None]
                   + (Pal.bone - tint)[None, :] * (0.45 * w[2])[:, None])
            ef = ef * (1.0 + 2.1 * w[0] + 0.5 * w[1] + 1.1 * w[2])
    elif g == 2:
        # perception: soft, then for a moment a crisp outline, then soft again
        soft = float(pulse(t, a_cue + LEAD, c['heap'][3] + 0.8, 0.6, 1.2))
        sharp = max(float(pulse(t, ts + LEAD, ts + 1.5, 0.4, 0.8)) for ts in c['sharp'])
        idle = float(ramp(t, c['heap'][3] + 1.0, c['heap'][3] + 3.0)) * (1.0 - 0.75 * dimq) * more
        idle *= 1.0 - float(ramp(t, c['img'][2], c['img'][2] + 1.0))          # (crisp again before it becomes its image)
        blur = soft * (1.0 - sharp) + 0.55 * idle * (0.5 - 0.5 * math.cos(_TAU * (t - c['heap'][3]) / 6.5))
        if blur > 0:
            F = F + G['J'] * (0.040 * blur)
            px = 0.55 + 1.5 * blur
            ef = ef * (1.0 + 0.5 * blur)
        edge = sharp * soft
    elif g == 3 and act > 0:
        # intentions: lean one way, then the other, with stragglers streaming ahead
        per = c['lean_per']
        tl = t - a_cue - 0.2 - 0.3 * G['u'] ** 2
        lean = np.where(tl > 0, np.sin(_TAU * tl / per), 0.0) * (act * live)
        h = np.clip(F[:, 1] / 1.09, 0.0, 1.2)
        reach = np.where(G['d_tint'] < 0.22, G['u'] ** 3 * 0.16, 0.0) * np.abs(lean)
        F[:, 0] -= lean * (0.27 * h ** 1.5 + reach * (0.2 + h))
        F[:, 1] -= lean * lean * 0.05 * h ** 2
        ef = ef * (1.0 + 0.8 * np.clip(reach / 0.02, 0.0, 1.0))
    elif g == 4 and act > 0:
        # consciousness: a soft light travels through it, lighting what it touches
        W = _know_point(t, c, fx['still'])
        d2 = ((P - W) ** 2).sum(1)
        glow = np.exp(-d2 / (2.0 * 0.17 ** 2)) * act
        ef = ef * (1.0 - 0.45 * act * (1.0 - dimq) + 7.0 * glow)
        col = tint[None, :] + (KNOW - tint)[None, :] * (0.7 * np.minimum(glow, 1.0))[:, None]

    if 0.0 < fx['sat'] < 1.0:
        # "Can it satisfy?": a warmth rises through it, fills it, and drains away again
        h = -0.3 + 1.6 * math.sin(math.pi * fx['sat'])
        w = smooth((h - P[:, 1]) / 0.3)
        ef = ef * (1.0 + 1.0 * w)
        col = col + (WARM - col) * (0.38 * w)[:, None]
    if fx['loosen'] > 0:
        # "does it last?"
        loosen = fx['loosen']
        F = F + flow(P * 2.2 + g, t, freq=1.0, speed=0.5, octaves=2, seed=3.0 + g) * (0.10 * loosen)
        F = F + G['J'] * (0.022 * loosen)
        ef = ef * (1.0 - 0.5 * loosen)
    if fx['turn'] != 0.0:
        # "Does it obey you?": it turns aside
        F = core.rot_y(F, fx['turn'])
        N = core.rot_y(N, fx['turn'])
    return F, N, ef, col, px, edge


def _know_point(t, c, still=0.0):
    """Where the knowing is, in figure coordinates: it wanders through the body,
    and comes to rest while the five hold still."""
    tau = t - c['heap'][4]
    q = np.array([0.30 * math.sin(0.85 * tau + 0.3), 0.56 + 0.42 * math.sin(0.62 * tau - 0.9),
                  0.08 + 0.08 * math.cos(0.5 * tau)])
    return q + (KNOW_REST - q) * still


# --------------------------------------------------------------------------
# the five images. Each returns slot-local positions, energy per mote and,
# when it needs one, a colour per mote.
# --------------------------------------------------------------------------
def _film(d, centre, cam, lo, hi, power):
    """Brightness of a mote on a bubble: a thin film is brightest seen edge-on."""
    v = cam.pos - centre
    v = v / np.linalg.norm(v, axis=-1, keepdims=True)
    return lo + hi * (1.0 - np.abs((d * v).sum(-1))) ** power


def _foam(t, c, G, L, cam):
    f = _C['foam']
    nb, bi = f['nb'], f['bi']
    cb = core.rot_y(f['c'], 0.45 * math.sin(0.11 * t))
    cb[:, 1] += 0.012 * np.sin(0.8 * t + f['ph'])
    cb[:, 0] += 0.03 * math.sin(0.23 * t)
    r = f['r'] * (1.0 + 0.035 * np.sin(1.1 * t + 2.0 * f['ph']))
    B = cb[bi] + f['d'] * r[bi][:, None]
    wx = f['wx']
    wy = 0.010 * np.sin(8.0 * wx - 1.0 * t) + 0.005 * np.sin(15.0 * wx + 1.6 * t)
    E = np.vstack([B, np.stack([wx, wy, f['wz']], 1)])
    e = np.empty(len(E))
    e[:nb] = np.where(B[:, 1] > 0.0, 0.17, 0.03) * _film(f['d'], (cb + SLOTS[0])[bi], cam, 0.55, 1.2, 2.0)
    e[nb:] = 0.16 * np.sqrt(np.maximum(1.0 - (wx / 0.54) ** 2, 0.0))
    return E, e * f['tw'], None


def _bubble(t, c, G, L, cam):
    k = _C['bubble']
    n = _C['n']
    n_b, n_s, n_ring, n_drop = k['n_b'], k['n_s'], k['n_ring'], k['n_drop']
    E = np.empty((n, 3))
    e = np.empty(n)
    d = k['d']
    # one large bubble swells, bursts into motes, and another forms from them
    cyc = math.floor((t - c['burst']) / BUB_PER)
    tau = (t - c['burst']) - cyc * BUB_PER
    x_old, x_new = 0.07 * math.sin(2.4 * cyc), 0.07 * math.sin(2.4 * (cyc + 1))
    # (the film tears open from the top, and every mote of it flies its own way and falls)
    v = np.clip((tau - 0.10 * (1.0 - d[:, 1])) / 0.6, 0.0, 1.0)
    ctr = np.array([x_old, BUB_Y0 + 0.6 * BUB_R, 0.0])
    Pb = ctr + d * (BUB_R * (1.0 + (0.06 + 0.42 * k['fly']) * (1.0 - (1.0 - v) ** 3)))[:, None]
    Pb[:, 1] -= (0.25 + 0.75 * k['drop']) * v * v
    eb = (1.0 - v) ** 1.3 * (1.0 + 1.6 * np.exp(-((v - 0.12) / 0.10) ** 2)) + 0.07
    w = (tau - 0.7) / (BUB_PER - 0.7)
    if w > 0:
        r = 0.05 + (BUB_R - 0.05) * (1.0 - (1.0 - w) ** 2.2)
        wob = k['wob']
        rr = r * (1.0 + 0.022 * (np.sin(3.0 * d[:, 1] + 2.1 * t + wob[0]) + np.sin(4.0 * d[:, 0] - 1.7 * t + wob[1])))
        c_new = np.array([x_new, BUB_Y0 + 0.6 * r, 0.0])
        s = float(smooth((tau - 0.75) / 0.9))
        Pb = Pb + (c_new + d * rr[:, None] - Pb) * s
        ctr = ctr + (c_new - ctr) * s
        eb = eb * (1.0 - s) + s
    Pb[:, 1] = np.maximum(Pb[:, 1], BUB_Y0 - 0.02)
    E[:n_b] = Pb
    wet = np.where(d[:, 1] < -0.6, 0.12, 1.0)                 # the part of the film that is under the water
    e[:n_b] = 0.36 * eb * wet * _film(d, ctr + SLOTS[1], cam, 0.22, 1.7, 2.5)
    # still water, dimpled by rain: a drop falls, a ring spreads
    E[n_b:n_b + n_s] = k['still'] + np.array([0.0, BUB_Y0, 0.0])
    e[n_b:n_b + n_s] = 0.10
    o = n_b + n_s
    for j in range(BUB_SITES):
        per = k['per'][j]
        age = (((t / per) + k['ph'][j]) % 1.0) * per          # seconds since this site's drop landed
        vv = min(age / 1.6, 1.0)
        rho = 0.012 + 0.15 * vv ** 0.8
        sx, sz = k['site'][j]
        a = k['ra'][j]
        E[o:o + n_ring, 0] = sx + rho * np.cos(a)
        E[o:o + n_ring, 1] = BUB_Y0
        E[o:o + n_ring, 2] = sz + rho * 0.8 * np.sin(a)
        e[o:o + n_ring] = 0.42 * (1.0 - vv) ** 1.5
        o += n_ring
        dt = per - age                                        # seconds until the next one lands
        fall = dt < 0.42
        E[o:o + n_drop, 0] = sx
        E[o:o + n_drop, 1] = BUB_Y0 + (2.3 * dt + 0.10 * k['du'][j] if fall else 0.0)
        E[o:o + n_drop, 2] = sz
        e[o:o + n_drop] = 0.5 * float(ramp(dt, 0.42, 0.34)) if fall else 0.0
        o += n_drop
    return E, e * k['tw'], None


def _mirage(t, c, G, L, cam):
    k = _C['mirage']
    n = _C['n']
    n_h, n_l, n_d, n_b = k['n_h'], k['n_l'], k['n_d'], k['n_b']
    span = MIR_ZMAX - 1.0
    E = np.zeros((n, 3))
    e = np.empty(n)
    # a flat horizon
    E[:n_h, 0] = k['hx']
    E[:n_h, 1] = MIR_YH + k['hy']
    e[:n_h] = 0.11 * np.sqrt(np.maximum(1.0 - (k['hx'] / 0.53) ** 2, 0.0))
    # the ground comes toward you all the time: ripples in the sand ...
    o = n_h
    for m in range(MIR_LINES):
        Z = 1.0 + (m * span / MIR_LINES - MIR_SPEED * t) % span
        x = k['lx'][m]
        Zx = Z + 0.16 * np.sin(1.3 * x * Z + k['lph'][m]) + 0.07 * np.sin(3.1 * x * Z - k['lph'][m])
        E[o:o + n_l, 0] = x
        E[o:o + n_l, 1] = MIR_YH * (1.0 - 1.0 / np.maximum(Zx, 0.9))
        fade = min((Z - 1.0) / 0.4, (MIR_ZMAX - Z) / 1.4, 1.0)
        e[o:o + n_l] = 0.17 * fade * min(1.0, 1.7 / Z) * np.sqrt(np.maximum(1.0 - (x / 0.53) ** 2, 0.0))
        o += n_l
    # ... and grains
    Z = 1.0 + (k['gZ'] - 1.0 - MIR_SPEED * t) % span
    x = k['gX'] / Z
    E[o:o + n_d, 0] = np.clip(x, -0.56, 0.56)
    E[o:o + n_d, 1] = MIR_YH * (1.0 - 1.0 / Z)
    e[o:o + n_d] = (0.16 * np.clip((0.53 - np.abs(x)) / 0.05, 0.0, 1.0) * np.clip((Z - 1.0) / 0.4, 0.0, 1.0)
                    * np.clip((MIR_ZMAX - Z) / 1.4, 0.0, 1.0))
    # and the water stays where it was: shimmering bands that hang over the horizon
    o += n_d
    j = k['bj']
    ph = k['bph']
    xb = k['bu'] * MIR_BAND_W[j] * (1.0 + 0.06 * np.sin(0.5 * t + ph[j, 3]))
    E[o:o + n_b, 0] = xb
    E[o:o + n_b, 1] = (MIR_YH + MIR_BAND_Y[j] + 0.008 * np.sin(12.0 * xb + 1.5 * t + ph[j, 0])
                       + 0.004 * np.sin(27.0 * xb - 2.2 * t + ph[j, 1]) + k['bn'])
    glint = 0.25 + 0.75 * (0.5 + 0.5 * np.sin(7.0 * xb - 1.2 * t * (1.0 + 0.25 * j) + ph[j, 2])) ** 2
    waver = 0.62 + 0.38 * np.sin(0.55 * t + ph[j, 3])
    e[o:o + n_b] = 0.30 * glint * waver * np.sqrt(np.maximum(1.0 - k['bu'] ** 2, 0.0))
    # high noon
    o += n_b
    sx, sy, sr = MIR_SUN
    E[o:, 0] = sx + sr * k['sx']
    E[o:, 1] = sy + sr * k['sy']
    e[o:] = 0.085
    return E, e * k['tw'], None


def _trunk(t, c, G, L, cam):
    k = _C['trunk']
    J = len(TRUNK_R)
    j, phi, s = k['j'], k['phi'], k['s']
    r = TRUNK_R[j] * (1.10 - 0.18 * s)
    cs = np.cos(phi)
    side = np.where(cs >= 0, 1.0, -1.0)
    z = r * np.sin(phi)
    # each sheath, from the outside in, parts down the middle and bends away like a peel
    tj = c['peel0'] + (c['peel1'] - c['peel0']) * (j / (J - 1.0))
    p = np.clip((t - tj) / TRUNK_PEEL, 0.0, 1.0)
    th = np.maximum(1.2 * smooth(p) ** 0.75 * s, 1e-4)         # the bend grows along the sheath
    R = TRUNK_H * s / th
    off = r * (1.0 - np.abs(cs))                               # how far inside the hinge line this mote is
    x = side * (r + (R + off) * (1.0 - np.cos(th)) - off)
    y = (R + off) * np.sin(th)
    # ... and comes apart from the tip down, to lie as faint dust round an empty middle
    q = smooth((p - 0.46 - 0.16 * (1.0 - s) - 0.08 * k['u']) / 0.30)
    rf = 0.13 + 0.37 * k['v'] ** 0.7
    af = phi + 0.6 * k['zn']
    xf = rf * np.cos(af)
    zf = 0.75 * rf * np.sin(af)
    yf = 0.006 + 0.02 * k['u']
    E = np.stack([x + (xf - x) * q, y + (yf - y) * q ** 1.5, z + (zf - z) * q], 1)
    e = 0.17 * (1.0 + 0.5 * (s > 0.98)) * (1.0 - 0.955 * q) * k['tw']
    return E, e, None


def _hash(a, b, s):
    x = math.sin(a * 12.9898 + b * 78.233 + s * 37.719) * 43758.5453
    return x - math.floor(x)


def _trick(t, c, G, L, cam):
    k = _C['trick']
    n = _C['n']
    nf, ng = k['nf'], k['ng']
    t0 = c['img'][4]
    tint = Pal.five[4]
    # a flourish: two arms of sparks wheel up out of nothing and fall back
    u = ((t - t0) / k['per'] + k['ph']) % 1.0
    calm = float(ramp(t, c['app0'], c['app1']))
    gone = float(ramp(t, c['pass1'] - 0.4, c['pass1'] + 1.4))
    ang = 2.2 * (t - t0 - u * k['per']) + k['arm'] + 0.9 * u
    rho = 0.04 + 0.42 * k['v'] * u ** 0.8
    y = 0.04 + k['h'] * (1.0 - 0.5 * calm) * (4.0 * u * (1.0 - u)) ** 0.85
    E = np.stack([rho * np.cos(ang), y, 0.7 * rho * np.sin(ang)], 1)
    tw = k['tw'] * (0.25 + 0.75 * (0.5 + 0.5 * np.sin(k['sp'] * t + k['sph'])) ** 2)
    level = 0.55 * (1.0 + 1.2 * float(pulse(t, t0, c['app1'], 0.6, 1.4))) * (1.0 - 0.5 * gone)
    e = level * (1.0 - u) ** 1.3 * np.minimum(u / 0.06, 1.0) * tw
    col = np.empty((n, 3))
    col[:] = mix(tint, KNOW, 0.45)
    # four-pointed glints come and go around the place
    g_on = float(ramp(t, t0 + 0.4, t0 + 1.4)) * (1.0 - 0.65 * gone)
    o = n - ng
    for j in range(GLINTS):
        x = t / k['gper'][j] + k['gph'][j]
        m = math.floor(x)
        w = math.sin(math.pi * (x - m)) ** 1.5
        th = -0.5 + (math.pi + 1.0) * _hash(j, m, 1)
        rr = 0.26 + 0.20 * _hash(j, m, 2)
        size = GLINT_LEN * (0.6 + 0.6 * _hash(j, m, 3)) * w
        a, up = k['ga'][j], k['gd'][j] == 1
        sl = slice(o + j * GLINT_N, o + (j + 1) * GLINT_N)
        E[sl, 0] = rr * math.cos(th) + np.where(up, 0.0, a * size)
        E[sl, 1] = 0.50 + 0.92 * rr * math.sin(th) + np.where(up, 1.3 * a * size, 0.0)
        E[sl, 2] = 0.12
        e[sl] = 1.5 * g_on * w * (1.0 - np.abs(a)) ** 2.2
        col[sl] = KNOW
    # out of the sparks a small seated figure appears
    span = max(c['app1'] - c['app0'], 0.5)
    k2 = smoother((t - c['app0'] - G['u'][:nf] * span * 0.45) / (span * 0.55))
    TF = k['TF'] + np.array([0.0, 0.012 * math.sin(0.9 * t), 0.0])
    # ... and thins to nothing as the single mote goes through it
    f = np.clip((SLOTS[4, 0] + TF[:, 0] - _PASS_A[0]) / (_PASS_B[0] - _PASS_A[0]), 0.0, 1.0)
    tcross = c['pass0'] + np.interp(f, *k['inv']) * (c['pass1'] - c['pass0'])
    thin = smooth((t - tcross - 0.05) / 1.0)
    drift = flow(TF * 3.0, t, freq=1.0, speed=0.5, octaves=2, seed=9.0) * 0.07 + np.array([0.10, 0.03, 0.0])
    E[:nf] = E[:nf] + (TF - E[:nf]) * k2[:, None] + drift * (thin * thin)[:, None]
    ef = FIG_E * 2.1 * G['tw'][:nf] * L[:nf]
    e[:nf] = (e[:nf] + (ef - e[:nf]) * k2) * (1.0 - thin) ** 1.5
    col[:nf] = col[:nf] + (tint - col[:nf]) * k2[:, None]
    return E, e, col


IMAGE_FN = [_foam, _bubble, _mirage, _trunk, _trick]


def _image_level(t, c, g):
    """An image is brightest while it is being spoken of."""
    img = c['img']
    nxt = img[g + 1] if g < 4 else c['end']
    return 0.78 + 0.34 * float(pulse(t, img[g], nxt + 1.0, 1.0, 2.0))


def _bands(g, P, t):
    """Each tint leads in turn along slow bands that climb the body, so that
    the one figure is seen to be five. The five factors add up to five."""
    ph = _TAU * (0.95 * P[:, 1] + 0.30 * P[:, 0]) - 0.9 * t - _TAU * g / 5.0
    return 4.8 * np.maximum(np.cos(ph), 0.0) ** 3


# the single mote: it waits in the hollow of the trunk, then goes through the conjured figure
_HOLLOW = SLOTS[3] + np.array([0.0, 0.50, 0.0])
_ABOVE = SLOTS[3] + np.array([0.0, 1.32, 0.25])
_PASS_A = _HOLLOW
_PASS_B = SLOTS[4] + np.array([0.52, 0.66, 0.12])
_HEART = np.array([0.0, 0.76, 0.22])
_STRAND_A = np.array([0.0, 0.42, 0.0])      # a strand leaves the middle of its image ...
_STRAND_B = np.array([0.0, 0.56, 0.0])      # ... and arrives in the middle of the figure


def _go(u):
    """How the single mote travels through the conjured figure: off gently but without delay, in gently."""
    return smooth(u) ** 0.8


def _seeker(c):
    def seek(tt):
        u = float(smoother((tt - c['seek_in']) / (c['seek_at'] - c['seek_in'])))
        q = _ABOVE + (_HOLLOW - _ABOVE) * u
        q = q + 0.012 * u * np.array([math.sin(0.9 * tt), math.sin(1.3 * tt + 1.0), 0.0])
        u = float(_go((tt - c['pass0']) / (c['pass1'] - c['pass0'])))
        q = q + (_PASS_B - q) * u
        u = float(smoother((tt - c['end']) / (c['braid1'] - c['end'])))
        return q + (_HEART - q) * u
    return seek


# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _cues(ctx, T)
    cam = _camera(t, c, T)
    heap, img = c['heap'], c['img']

    dimq = float(pulse(t, c['say'] + LEAD, c['images'] + 2.4, 2.0, 2.35))         # the five dim for the three sentences
    wait = float(ramp(t, c['images'] + LEAD, c['images'] + 2.2))                  # ... and come back for the images
    sd = c['slide1'] - c['slide0']
    bd = c['braid1'] - c['end']
    fan = float(ramp(t, c['five'] + 0.2, c['slide0']))                            # the five begin to show at the edges
    apart = float(smoother((t - c['slide0']) / sd))
    banded = 0.7 * float(ramp(t, c['five'], c['five'] + 1.0)) * (1.0 - apart)     # five tints seen in the one figure
    rebanded = 0.7 * float(ramp(t, c['end'] + 0.45 * bd, c['braid1']))
    dusty = t < c['parts'] + 1.0 or t > c['release'] - 0.05
    breath = motion.breathe(t)
    know = None
    # "you could tell it how to be": left to themselves, they go on, and more strongly
    own = float(ramp(t, c['reason'] + LEAD, c['reason'] + 1.2) * (1.0 - ramp(t, c['tryit'] + LEAD, c['tryit'] + 1.5)))
    hold = float(ramp(t, c['tryit'] + LEAD, c['tryit'] + 1.6))                    # "Try it": the five hold still
    sat = (t - c['satisfy'] - LEAD) / float(np.clip(c['obey'] - c['satisfy'] - LEAD, 1.0, 1.6))
    wave = None                                                                   # the sound that comes anyway
    u = (t - c['sound']) / c['sound_dur']
    if 0.0 < u < 1.0:
        # (radius of its front, strength: at full strength all the way across, fading only as it leaves the frame)
        wave = (SOUND_R0 + SOUND_SPAN * u, min(1.0, u / 0.04) * (1.0 - float(smooth((u - 0.88) / 0.12))))

    for g in range(5):
        G = C['g'][g]
        P, N, tw = G['P'], G['N'], G['tw']
        tint = Pal.five[g]
        nxt = heap[g + 1] if g < 4 else c['onlist']
        hot = float(pulse(t, heap[g] + LEAD, nxt + 0.6, 0.6, 1.6))
        named = float(ramp(t, heap[g] + LEAD, heap[g] + 0.85))
        act = max(hot, (0.45 + 0.5 * own) * named) * (1.0 - 0.6 * dimq)
        # "Of each one he asked": each is looked at in turn
        ask = float(pulse(t, c['questions'] + LEAD + 0.16 * g, c['questions'] + 1.5 + 0.16 * g, 0.35, 0.9))
        called = float(pulse(t, img[g] + LEAD, img[g] + 1.3, 0.3, 0.9))       # named again, before it becomes its image
        person = float(pulse(t, c['parts'] + LEAD, c['parts'] + 2.2, 0.5, 1.4))      # "the parts of a person?"
        # ... and when the sound reaches it, it rings for a moment
        rung = float(ramp(t, c['hit'][g] - 0.25, c['hit'][g] + 0.15) * (1.0 - ramp(t, c['hit'][g] + 0.15, c['hit'][g] + 2.2)))
        level = (1.0 + 0.5 * named + 1.9 * hot + 0.4 * wait + 0.9 * ask + 0.55 * rung + 0.7 * called + 0.4 * person) * (1.0 - 0.6 * dimq)
        fx = dict(own=own, sat=sat,
                  still=hold * (1.0 - float(ramp(t, c['hit'][g], c['hit'][g] + 1.6))),     # until the sound reaches it
                  loosen=float(pulse(t, c['last'] + LEAD + 0.13 * g, c['last'] + 1.6 + 0.13 * g, 0.45, 0.9)),
                  turn=TURN[g] * float(pulse(t, c['obey'] + LEAD + TURN_DT[g], c['obey'] + 2.3, 0.6, 1.0)))
        m0, md = img[g] + LEAD, c['md'][g]

        # ---- the figure this population belongs to, breathing at centre
        Fc = (P + N * (G['chest'] * 0.006 * breath)[:, None]) * np.array([1.0, 1.0 + 0.004 * breath, 1.0])
        px = 0.55
        col = tint

        if t < m0 + md:
            # ---- as a ghost in the row
            F, Nn, ef, col, px, edge = _pose(g, t, c, G, act, dimq, fx)
            a = smoother((t - c['slide0'] - G['d_slide'] * sd * 0.03) / (sd * 0.97))
            a = a + 0.05 * fan * (1.0 - a)
            W = F + SLOTS[g] * a[:, None]
            L = shapes.lit(Nn, cam.pos, W)
            if g == 0 and act > 0:
                L = L + (shapes.lit(Nn, cam.pos, W, k_key=1.5, amb=0.16) - L) * act
            if edge > 0:
                L = L + (shapes.lit(Nn, cam.pos, W, rim_pow=3.0, amb=0.02, k_rim=4.2, k_key=0.1) - L) * edge
                col = mix(tint, Pal.bone, 0.35 * edge)
            e = FIG_E * tw * L * ef * level
            if banded > 0:
                e = e * (1.0 - banded + banded * _bands(g, P, t))
            # the five tints arrive one after another, each with a flash: one, two, three, four, five
            tg = c['five'] + c['tint_dt'] * g
            if t < tg + 1.5:
                if np.ndim(col) == 1:
                    kt = smooth((t - tg - 0.15 * G['d_tint']) / 0.35)
                    col = Pal.ember[None, :] + (col - Pal.ember)[None, :] * kt[:, None]
                fl = float(pulse(t, tg, tg + 0.9, 0.2, 0.7))
                e = e * (1.0 + 2.4 * fl)
                col = col + (Pal.bone - col) * (0.4 * fl)
            if wave is not None:
                # (the front of the sound passes through, and each of the five answers it, unasked)
                r, amp = wave
                dx, dy = W[:, 0] - SOUND_SRC[0], W[:, 1] - SOUND_SRC[1]
                d = np.hypot(dx, dy)
                f = amp * np.exp(-((d - r) / SOUND_W) ** 2)
                e = e * (1.0 + 4.2 * f)
                W[:, 0] += 0.016 * f * dx / d
                W[:, 1] += 0.016 * f * dy / d
            if g == 4 and act > 0:
                kp = _know_point(t, c, fx['still']) + SLOTS[4]
                if wave is not None:
                    r, amp = wave
                    act = act * (1.0 + 1.2 * amp * math.exp(
                        -((math.hypot(kp[0] - SOUND_SRC[0], kp[1] - SOUND_SRC[1]) - r) / 0.3) ** 2))
                know = (kp, act)
            if t > m0:
                # ---- it lets go and regathers, in place, as its image
                E, eE, cE = IMAGE_FN[g](t, c, G, L, cam)
                k = smoother((t - m0 - G['d_morph'] * md * 0.4) / (md * 0.6))
                loose = np.maximum(np.sin(math.pi * k), 0.0)
                turb = flow(P * 1.3 + 2.0 * g, t, freq=0.9, speed=0.3, octaves=2, seed=20.0 + g)
                W = W + (E + SLOTS[g] - W) * k[:, None] + (turb * 0.16 + np.array([0.0, 0.05, 0.0])) * loose[:, None]
                e = (e + (eE * _image_level(t, c, g) - e) * k) * (1.0 - 0.4 * loose)
                if cE is not None or np.ndim(col) == 2:
                    col = col + ((tint if cE is None else cE) - col) * k[:, None]
        else:
            L = shapes.lit(N, cam.pos, Fc + SLOTS[g]) if g == 4 else None
            E, eE, cE = IMAGE_FN[g](t, c, G, L, cam)
            W = E + SLOTS[g]
            e = eE * _image_level(t, c, g)
            if cE is not None:
                col = cE

        if t > c['end']:
            # ---- five streams braid back into the one figure
            k = smoother((t - c['end'] - G['d_braid'] * bd * 0.45) / (bd * 0.55))
            loose = np.maximum(np.sin(math.pi * k), 0.0)
            strand = (SLOTS[g] + _STRAND_A) + (_STRAND_B - SLOTS[g] - _STRAND_A) * k[:, None]
            psi = _TAU * 1.15 * k + _TAU * g / 5.0
            rad = 0.20 * loose ** 1.2
            if g == 2:
                strand[:, 0] += 0.8 * rad * np.cos(psi)
            else:
                strand[:, 1] += rad * np.cos(psi)
            strand[:, 2] += rad * np.sin(psi)
            W = W + (Fc - W) * k[:, None]
            W = strand + (W - strand) * (1.0 - 0.86 * loose ** 0.8)[:, None] + G['J'] * (0.018 * loose)[:, None]
            e = e * (1.0 - 0.45 * loose)
            ec = FIG_E * tw * shapes.lit(N, cam.pos, Fc)
            if rebanded > 0:
                ec = ec * (1.0 - rebanded + rebanded * _bands(g, P, t))
            e = e + (ec - e) * k
            if np.ndim(col) == 2:
                col = col + (tint - col) * k[:, None]

        if dusty:
            Q, _, ge = motion.gather(Fc, t, c['parts'] - 5.0, c['parts'] + 0.6, c['release'], c['release'] + 4.5,
                                     seed=7 + 10 * g, spread=1.8)
            W = W + (Q - Fc)
            e = e * ge
        W = W + flow(W * 4.0, t, speed=0.35, octaves=2, seed=7.0 + g) * 0.005
        fr.points(cam, W, col, energy=e, px=px)

    # ---- the knowing: a soft light inside the fifth ghost
    if know is not None:
        kp, ka = know
        vis = ka * (1.0 - float(ramp(t, img[4] + LEAD, img[4] + 1.0)))
        fr.points(cam, kp[None, :], KNOW, energy=26.0 * vis, px=7.0, kind=0)
        fr.points(cam, kp[None, :], KNOW, energy=7.0 * vis, px=1.8, kind=0)

    # ---- the sound: one wide ring from the left, crossing above the names
    if wave is not None:
        A = C['arc']
        r, amp = wave
        rr = r + A['j']
        X, Y = SOUND_SRC[0] + rr * np.cos(A['a']), SOUND_SRC[1] + rr * np.sin(A['a'])
        fr.points(cam, np.stack([X, Y, A['z']], 1), Pal.bone,
                  energy=SOUND_E * amp * (r / 5.0) * A['tw'] * smooth((Y - 0.02) / 0.3), px=0.75)

    # ---- the single mote
    sg = float(ramp(t, c['seek_in'], c['seek_in'] + 1.4)) * (1.0 - float(ramp(t, c['release'], c['release'] + 1.5)))
    sg *= 1.0 + 0.9 * float(pulse(t, c['hollow'] + LEAD, c['hollow'] + 2.2, 0.35, 1.6))       # "Look closely"
    motion.draw_seeker(fr, cam, _seeker(c), t, common.SEEK_COL, energy=60.0, px=2.4, gain=sg)

    # ---- names
    t_off = c['end'] + LEAD + 0.8
    sx, sy, _, _ = cam.project(SLOTS + np.array([0.0, 0.0, 0.1]))
    # "Try it": while the viewer listens there are no words on screen. The names step back as the five
    # hold still, and return on "And of each he said".
    listen = float(pulse(t, c['tryit'] + LEAD, c['say'] + LEAD + 1.2, 1.4, 1.2))
    for g in range(5):
        shown = float(ramp(t, c['word'][g], c['word'][g] + 1.5))
        gain = (1.0 - 0.5 * dimq) * (1.0 - 0.35 * shown) * (1.0 - listen)
        # "even the knowing is on the list": the five names are read off, and the fifth stays lit a little longer
        tl0 = c['onlist'] + LEAD + 0.22 * g
        gain *= 1.0 + 0.9 * float(pulse(t, tl0, tl0 + (2.4 if g == 4 else 1.0), 0.3, 0.7))
        ui.label(fr, t, HEAPS[g], float(sx[g]), float(sy[g]) + LABEL_DY, heap[g] + 0.3, t_off,
                 size=common.LABEL, tracking=TRACK, color=mix(Pal.five[g], Pal.bone, 0.45) * 0.8, gain=gain)
        # (a two-line name is centred on the middle of its two lines: its first line sits level with the rest)
        ui.label(fr, t, IMAGES[g], float(sx[g]), float(sy[g]) + LABEL_DY + IMAGE_DY + 0.5 * LINE_DY * IMAGES[g].count('\n'),
                 c['word'][g] + 0.03, t_off, size=common.LABEL, tracking=TRACK,
                 color=mix(Pal.five[g], Pal.bone, 0.6) * 0.92)

    # ---- "This is not mine. This is not what I am. This is not my self."
    ui.quote(fr, t, '\n'.join(NOT_MINE), c['notmine'], c['quote_end'], cy=QUOTE_Y, size=common.QUOTE,
             times=c['says'], fade_in=1.1, fade_out=1.4)
    # where it comes from, in with the third sentence and a little faster, so that it can be read before the words leave
    a, _ = text.sprite(NOT_MINE_BY, style='label', size=common.LABEL, S=fr.S, tracking=common.LABEL * 0.24, upper=True)
    k = float(ramp(t, c['says'][2], c['says'][2] + 0.6) * (1.0 - ramp(t, c['quote_end'] - 1.4, c['quote_end'])))
    fr.sprite(a, 960.0, QUOTE_Y + (len(NOT_MINE) - 1) / 2.0 * common.QUOTE * 1.3 + 62 + common.QUOTE * 0.35,
              color=ui.ATTR_COL, opacity=k, dim=0.33)
    return dict(dust=1.0)
