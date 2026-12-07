"""5. The five heaps.

The seated figure gathers at centre in one colour, once the chariot has gone, and is whole before the first
words. At "counted five" each of its motes takes one of five tints, and the five interleaved populations slide
apart into a row of five ghost figures, each a single tint and a fifth as dense. Each is named in the
narration's own words (BODY, TONE, RECOGNITION, INTENTIONS, KNOWING) and shows what it does: the body
breathes; washes of warmth pass through the tone; recognition sharpens into an outline and softens;
intentions lean one way and then the other; a soft light travels through the knowing, lighting what it
touches. On "even the knowing is on the list" the knowing and its name brighten together. Then the three
questions, one picture each: "does it last?" (a loosening passes along the row), "Can it satisfy?" (a
warmth fills all five and drains away again), "Does it obey you?" (a faint, still outline of the upright pose
is laid over each, and each pulls off it by itself and keeps moving off it in its own way, over its own name;
the outlines fade on "tell it how to be"). Under "you could tell it how to be" the five go on by themselves,
more strongly.
At "Try it" they hold still and their names step back, so that there are no words on screen while the
viewer listens. In the silence the score strikes a bowl, and at that moment the film's sound glyph, gold
rings spreading from a struck point on the left, crosses the row; each figure lights as it is reached,
unasked, and takes up again what it was doing. The five dim under "This is not mine", raised (and sitting a
little smaller) so that the card sits above the lower fifth of the frame with a clear space above it. Then each ghost lets go and regathers, in place and in its
own tint, as its image from the Foam discourse: a lump of foam, a bubble on rain-dimpled water, a mirage, a
banana trunk of four nested sheaths that peel from the outside in until only the fallen sheaths are left
round an empty middle, and a conjuror's flourish, a soft round cloud that billows up where the knowing sat,
out of which a small conjured figure condenses, a little to one side, and thins away again. The single
mote comes down through the trunk's empty middle without stopping, waits beside the conjuror's picture, and
on "Look closely" goes through the conjured figure to rest beyond the row; inside a picture it is never
brighter than the picture. At the end it fades beside the row, and the five loosen into five tinted streams
that come back together as the one seated figure, an even speckle of the five that settles into plain amber.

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
  he.onlist [33.4]      "Notice that even the knowing is on the list."   (the knowing and its name brighten)
  he.questions [38.4]   "Of each one he asked:"               (each of the five is looked at in turn)
  he.last               "does it last?"                       (the loosening)
  he.satisfy            "Can it satisfy?"                     (the warmth that drains away)
  he.obey               "Does it obey you?"                   (the upright pose laid over each; each moves off it)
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
  he.nocore [87.4]      "and there is no core."               (the last sheath goes on "no core"; the mote passes through)
  he.trick [89.9]       "And the knowing, a conjuror’s trick."
  he.hollow [94.3]      "Look closely ... you will find no core in any of them."   (the mote goes through
                                                               the conjured figure, dimmed, to rest beyond the row)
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
HEAPS = ['body', 'feeling', 'perception', 'intentions', 'consciousness']     # internal ids (the cue names use them)
# what is shown: the narration's own words ("the tone of each moment", "Recognition", "the knowing")
HEAP_WORDS = {'body': 'body', 'feeling': 'tone', 'perception': 'recognition', 'intentions': 'intentions',
              'consciousness': 'knowing'}
IMAGES = ['foam', 'bubble', 'mirage', 'banana trunk', 'conjuror’s trick']      # as spoken
# how they are set: the two long ones on two lines, so that neighbouring names keep a clear gutter
IMAGE_LINES = ['foam', 'bubble', 'mirage', 'banana\ntrunk', 'conjuror’s\ntrick']
NOT_MINE = ['This is not mine.', 'This is not what I am.', 'This is not my self.']
NOT_MINE_BY = 'Saṃyutta Nikāya 22.59 · rendered from the Pali'

HEAP_CUES = [('he.body', 7.6), ('he.feeling', 11.1), ('he.perception', 16.4), ('he.intentions', 21.7),
             ('he.knowing', 27.0)]
IMAGE_CUES = [('he.foam', 72.0), ('he.bubble', 75.2), ('he.mirage', 79.1), ('he.trunk', 82.4), ('he.trick', 89.9)]
# seconds from the start of each image's sentence to the image's own word ("foam", "bubble", "mirage",
# "trunk", "conjuror's"), and to "peel away", measured from the recording
IMAGE_WORD = [1.31, 1.42, 1.19, 1.25, 1.14]
PEEL_WORD = 2.93
NOCORE_WORD = 0.50              # from the cue he.nocore ("there") to "no", measured from the recording
PEEL_DT = 0.70                  # seconds between one sheath splitting and the next
FORM_IN = 0.27                  # the opening figure begins to gather (scene 4 is dark by now)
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
TRACK = common.LABEL * 0.12     # the names' tracking: a little tighter than the house 0.24, so that RECOGNITION and
                                # INTENTIONS keep a clear gutter (at least about 120 px) between them
TRACK2 = common.LABEL * 0.08    # the images' names
LABEL_LEAD = 1.28               # (line spacing of a name set on two lines)
LABEL_NUDGE = [0.0, 0.0, -14.0, 14.0, 12.0]    # design px: the middle columns of names stand a little apart
QUOTE_Y = 688                   # the card's attribution ends above 80% of the frame height (y 864)
ROW_Y = 0.275                   # camera target height for the row: its ground line sits near y = 620
QUOTE_LIFT = 0.73               # the row rises this far (world units) so its names clear the card by about 90 px ...
QUOTE_SHRINK = 0.12             # ... and the five sit a little smaller meanwhile, so that their heads stay well inside
                                # the frame

# ---- the sound that comes anyway: the film's sound glyph, concentric rings from a struck point on the left,
#      centred at the row's height, which spread across the whole row and light each figure as they reach it
SOUND_SRC = (-2.76, 0.55)       # the struck point (world x, y): chest height, just inside the left of the frame
SOUND_R0 = 0.0                  # the rings start from the point itself
SOUND_SPAN = 6.3                # how far the first ring travels: across the row and out of the frame on the right
SOUND_W = 0.20                  # how thick the lit front is where it passes through a figure
SOUND_COL = Pal.gold
RINGS = 3                       # rings, one after another ...
RING_DT = 0.17                  # ... this many seconds apart
RING_M = 9000                   # motes per ring (spread over the part of the ring that can be on screen)
RING_LINE = 150.0               # energy per world unit of ring

TURN = [0.40, -0.30, -0.42, 0.34, -0.38]       # "Does it obey you?": how far each turns aside (radians) ...
TURN_DT = [0.0, 0.16, 0.06, 0.22, 0.11]        # ... and how much later than the first it begins
SWAY_W = [1.9, 2.6, 1.5, 2.2, 3.0]             # ... and how each keeps moving off the pose, in its own way
SWAY_PH = [0.0, 2.1, 4.0, 1.2, 5.1]            #     (radians per second, and where it starts)
TELL_WORD = 2.58                # seconds from he.reason ("If it were truly you") to "tell it how to be", measured
OUTLINE_E = 0.40                # "Does it obey you?": energy of the still outline of the upright pose laid over each
OUTLINE_N = 3                   # (one mote in this many draws it)
KNOW_REST = np.array([0.0, 0.62, 0.10])        # where the knowing rests while the five hold still
AMBER_IN = 1.4                  # the last seconds of the scene, over which the one figure turns plain amber
SAT_EASE = 0.4                  # "Can it satisfy?": the warmth comes in and goes out over this long
ONL_END, ONL_FALL = 3.05, 1.65                  # "even the knowing is on the list": back to rest this long after the cue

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


# the banana trunk: four nested leaf sheaths, each a little narrower and standing a little higher than the one
# round it, so that the cut top shows four nested rims. They peel from the outside in.
TRUNK_R = np.array([0.185, 0.147, 0.109, 0.071])
TRUNK_H = np.array([0.95, 0.965, 0.98, 0.995])
TRUNK_SLANT = 0.32      # the cut top is tipped toward the viewer, so that its rims read as nested ellipses
TRUNK_SEAM = np.array([0.70, -0.80, 0.55, -0.60]) + 0.5 * math.pi     # where each sheath splits (front left, right ...)
TRUNK_PEEL_D = np.array([1.0, 1.0, 1.0, 0.40])    # seconds over which a sheath comes away (the last goes quickly)
TRUNK_FLARE = 0.24      # how far (radians) the peeled part flares out from the stem as it hangs
TRUNK_RIM = 0.16        # share of each sheath's motes on its cut rim


def _make_trunk(n, rng):
    J = len(TRUNK_R)
    w = TRUNK_R * TRUNK_H + 0.02
    j = np.sort(rng.choice(J, size=n, p=w / w.sum()))
    fib = (30 * TRUNK_R[j] / TRUNK_R[0] + 10).astype(int)            # veins round each sheath
    phi = (np.floor(rng.random(n) * fib) + 0.5 + rng.standard_normal(n) * 0.12) * _TAU / fib
    rim = rng.random(n) < TRUNK_RIM
    phi = np.where(rim, rng.random(n) * _TAU, phi)
    s = np.where(rim, 1.0 - rng.random(n) * 0.006, rng.random(n) ** 0.9)
    u, v = rng.random(n), rng.random(n)
    a = (phi - TRUNK_SEAM[j] + math.pi) % _TAU - math.pi                # angle from its seam, -pi..pi
    d = np.abs(a) / math.pi
    d = d + 0.03 * (u - 0.5)                                            # (how far round from the seam: it peels from there)
    col = np.array([mix(Pal.five[3], Pal.bone, 0.10 * jj) for jj in range(J)])[j]
    return dict(j=j, phi=phi, s=s, rim=rim, a=a, d=d, u=u, v=v, col=col,
                land=0.24 + 0.24 * v ** 0.7, tw=0.55 + 0.9 * rng.random(n) ** 2)


TRICK_SCALE = 0.60
TRICK_Y = 0.16
TRICK_NF = 0.58     # share of the motes that become the conjured figure
TRICK_SHIFT = 0.05  # the conjured figure appears a little to one side of where the knowing sat: a swap
# the flourish: a round, soft cloud that billows. It is made of puffs, each opening from a small source in its own
# direction (all the way round, a new one each time), widening and going ragged as it rises, brightest in
# mid-flight and gone at either end, so that no top, side or rim of the cloud ends at an edge
TRICK_C = np.array([0.0, 0.30, 0.0])        # where it opens from (slot-local)
TRICK_PUFFS = 11                            # puffs at once, at staggered stages
TRICK_OUT = 0.34                            # how far a puff's middle travels from the source ...
TRICK_GROW = 0.045                          # ... how wide it grows meanwhile (a soft gaussian, no edge) ...
TRICK_RISE = 0.22                           # ... and how far it rises
TRICK_DIRS = 97


def _make_trick(n, rng, P):
    nf = int(TRICK_NF * n)
    us = np.linspace(0.0, 1.0, 513)
    j = rng.integers(0, TRICK_PUFFS, n)
    # the directions the puffs leave in: all the way round, with a soft reach (about as tall as it is wide)
    arm = rng.random(TRICK_DIRS) * _TAU
    el = rng.uniform(-0.75, 0.95, TRICK_DIRS)
    reach = 0.55 + 0.45 * rng.random(TRICK_DIRS)
    dirs = np.stack([np.cos(arm) * np.sqrt(1.0 - el * el), el * 0.9, np.sin(arm) * np.sqrt(1.0 - el * el)], 1)
    return dict(nf=nf, j=j, per=rng.uniform(2.2, 3.2, TRICK_PUFFS)[j],
                ph=((np.arange(TRICK_PUFFS) + 0.5) / TRICK_PUFFS)[j] + 0.10 * rng.random(n),
                dirs=dirs * reach[:, None], g=rng.standard_normal((n, 3)), r0=rng.uniform(0.06, 0.10, n),
                tw=0.45 + 1.0 * rng.random(n) ** 2,
                sp=rng.uniform(0.6, 1.4, n), sph=rng.random(n) * _TAU, inv=(smooth(us) ** 0.8, us),       # (inverse of _go)
                TF=P[:nf] * TRICK_SCALE + np.array([TRICK_SHIFT, TRICK_Y, 0.0]))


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
    # the rings of a sound, and the point they leave from
    ra = np.random.default_rng(66)
    _C['ring'] = dict(a=(np.arange(RING_M)[None, :] + ra.random((RINGS, RING_M))) / RING_M,
                      nz=ra.standard_normal((RINGS, RING_M, 2)), tw=0.5 + 1.0 * ra.random((RINGS, RING_M)) ** 2,
                      tick=ra.standard_normal((260, 3)))
    _C['g'] = gs
    return _C


# --------------------------------------------------------------------------
# timing: everything is derived from the narration cues
# --------------------------------------------------------------------------
def _cues(ctx, T):
    q = ctx.cue
    c = dict(parts=q('he.parts', 2.0), form0=FORM_IN, five=q('he.five', 4.7), onlist=q('he.onlist', 33.4),
             questions=q('he.questions', 38.4), reason=q('he.reason', 45.1), tryit=q('he.try', 50.4),
             silence=q('he.try_silence', 53.6), say=q('he.try_end', 59.6), notmine=q('he.notmine', 61.0),
             images=q('he.images', 69.5), nocore=q('he.nocore', 87.4), end=q('he.end', 99.9))
    a = c['heap'] = [q(k, d) for k, d in HEAP_CUES]
    # the opening figure gathers only once the chariot has gone, and is whole before "And the parts of a person?"
    c['form1'] = float(np.clip(c['parts'] - 0.55, FORM_IN + 0.8, FORM_IN + 1.4))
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
    c['tell'] = c['reason'] + TELL_WORD                             # "tell it how to be": the upright pose fades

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
    # "peel away layer after layer": the outer sheath splits on "peel", the next two follow at PEEL_DT, and the
    # last, thinnest one goes on "no core"
    p0 = max(im[3] + PEEL_WORD + LEAD, im[3] + c['md'][3])
    c['peel'] = [p0, p0 + PEEL_DT, p0 + 2.0 * PEEL_DT, max(c['nocore'] + NOCORE_WORD + LEAD, p0 + 3.0 * PEEL_DT)]
    hollow = q('he.hollow', im[4] + 0.44 * max(c['end'] - im[4], 3.0))    # "look closely ... no core in any of them"
    hollow = c['hollow'] = float(np.clip(hollow, im[4] + 1.0, c['end'] - 2.0))
    c['app0'], c['app1'] = im[4] + 0.38 * (hollow - im[4]), hollow + 0.2          # the conjured figure appears
    c['pass0'] = hollow + LEAD                                     # the single mote goes through it
    c['pass1'] = min(c['pass0'] + float(np.clip(0.75 * (c['end'] - hollow), 2.5, 5.0)), c['end'] - 0.3)
    c['seek_in'] = min(c['nocore'] + LEAD, c['peel'][3] - 0.3)
    c['spark_out'] = c['end'] + 1.5                                 # it fades out here, well outside the figure

    c['braid1'] = c['end'] + float(np.clip(0.68 * (T - c['end']), 2.4, 4.2))
    # the one figure stays whole, with the single mote at its heart, until the next scene has taken over
    c['release'] = max(T + 1.0, c['braid1'] + 0.2)
    return c


def _lift(t, c):
    """0..1: how far the row is raised for the three sentences (down only once the words have gone)."""
    return float(pulse(t, c['say'] + LEAD, c['quote_end'] + 2.9, 2.2, 3.0))


def _camera(t, c, T):
    row = float(smoother((t - c['slide0']) / (c['slide1'] - c['slide0'])))
    row *= 1.0 - float(smoother((t - c['end'] - 0.3) / (c['braid1'] - c['end'] - 0.3)))
    # room for the three sentences: up as "And of each he said" begins, down again when they have gone (the card
    # sits above the lower fifth of the frame, so the row goes up a long way)
    ty = mix(0.545, ROW_Y - QUOTE_LIFT * _lift(t, c), row)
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
        w = smooth((h - P[:, 1]) / 0.3) * fx['sat_env']           # (eased in and out, never switched)
        ef = ef * (1.0 + 0.8 * w)
        col = col + (WARM - col) * (0.38 * w)[:, None]
    if fx['loosen'] > 0:
        # "does it last?"
        loosen = fx['loosen']
        F = F + flow(P * 2.2 + g, t, freq=1.0, speed=0.5, octaves=2, seed=3.0 + g) * (0.10 * loosen)
        F = F + G['J'] * (0.022 * loosen)
        ef = ef * (1.0 - 0.5 * loosen)
    if fx['turn'] != 0.0:
        # "Does it obey you?": it pulls one way, by itself, off the pose laid over it; it stays over its own name
        k = fx['turn']
        h = np.clip(F[:, 1] / 1.09, 0.0, 1.2)
        F = F - _AXIS
        F = core.rot_y(F, 0.30 * k) + _AXIS                       # a slight twist about its own middle ...
        N = core.rot_y(N, 0.30 * k)
        F[:, 0] += 0.20 * k * h ** 1.5                            # ... and the upper body is drawn aside
        ef = ef * (1.0 - 0.30 * fx['flick'])
    return F, N, ef, col, px, edge


_AXIS = np.array([0.0, 0.0, 0.086])         # the seated figure's own vertical axis (the middle of its motes)


def _obey(tau, amp, g, back):
    """ "Does it obey you?": a pull one way (0.55 s), off the upright pose laid over it, and then it keeps moving
    off that pose in its own way, swaying at its own pace, until "tell it how to be"; there it eases back by
    itself as the pose fades (tau and back are seconds from this figure's own start).
    Returns the pull (signed, about amp at most) and a flicker 0..1 for the brightness."""
    if tau <= 0.0 or tau > back + 1.6:
        return dict(turn=0.0, flick=0.0)
    pull = float(smooth(tau / 0.55))
    sway = 0.80 + 0.40 * math.sin(SWAY_W[g] * max(tau - 0.45, 0.0) + SWAY_PH[g]) * float(smooth((tau - 0.45) / 0.8))
    rest = 1.0 - float(smoother((tau - back) / 1.6))
    flick = 0.5 * float(pulse(tau, 0.25, 1.0, 0.3, 0.6))
    return dict(turn=1.7 * amp * pull * sway * rest, flick=flick)


def _sound_rings(fr, cam, t, c):
    """The film's sound glyph: whole rings of gold motes spreading from the point that was struck. Only
    the part of a ring that can be on screen is drawn, so that a large ring keeps its line."""
    R = _C['ring']
    v = SOUND_SPAN / c['sound_dur']
    src = np.array([SOUND_SRC[0], SOUND_SRC[1], 0.08])
    for j in range(RINGS):
        ts = c['sound'] + j * RING_DT
        r = v * (t - ts)
        if r <= 0.0 or r > SOUND_SPAN:
            continue
        A = math.pi if r < 0.75 else math.acos(max(-1.0, -0.75 / r))           # (the frame's left edge ...)
        if r > 2.0:
            A = min(A, math.asin(2.0 / r) + 0.06)                              # (... and its top and bottom)
        ang = (2.0 * R['a'][j] - 1.0) * A
        nz = R['nz'][j]
        rr = r + nz[:, 0] * (0.004 + 0.002 * r)
        P = src + np.stack([rr * np.cos(ang), rr * np.sin(ang), nz[:, 1] * 0.01], 1)
        strength = (min(1.0, r / 0.12) * (1.0 - float(smooth((r - SOUND_SPAN + 1.2) / 1.2)))
                    * (0.62 ** j) / (1.0 + 0.10 * r))
        col = mix(SOUND_COL, Pal.ember, 0.3 * j)
        fr.points(cam, P, col, energy=RING_LINE * (2.0 * A * r / RING_M) * strength * R['tw'][j], px=0.6)
        # the point it comes from, struck as each ring leaves
        fr.points(cam, src + R['tick'] * 0.012, mix(SOUND_COL, Pal.bone, 0.3),
                  energy=1.8 * (0.7 ** j) * math.exp(-(t - ts) / 0.10), px=0.6)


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
    # still water, dimpled by rain: a ring opens softly out of nothing and spreads. (The drop itself is not
    # drawn: at this size a falling drop is a hairline streak, and reads as a scratch on the film.)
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
        e[o:o + n_ring] = 0.42 * (1.0 - vv) ** 1.5 * float(smooth(age / 0.15))
        o += n_ring
        E[o:o + n_drop] = (sx, BUB_Y0, sz)                    # (the drop's motes rest unseen on the water)
        e[o:o + n_drop] = 0.0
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
    j, phi, s, a = k['j'], k['phi'], k['s'], k['a']
    tp = np.array(c['peel'])
    r = TRUNK_R[j] * (1.03 - 0.06 * s)
    # the seam opens first: the sheath parts along one side
    tau = t - tp[j]
    D = TRUNK_PEEL_D[j]
    gap = 0.30 * smooth(tau / (0.20 * D)) * np.exp(-np.abs(a) / 0.6)
    ph = phi + np.sign(a) * gap
    cs, sn = np.cos(ph), np.sin(ph)
    ytop = TRUNK_H[j] - TRUNK_SLANT * r * sn                  # (the cut top, tipped toward the viewer)
    y0 = s * ytop
    E = np.stack([r * cs, y0, r * sn], 1)
    # light: the near face lit from the left, the far face and the edges seen through it kept low,
    # so that it reads as a stem and not as a tube of glass
    face = np.where(sn > 0, 0.40 + 0.60 * sn, 0.30 + 0.25 * np.abs(sn)) * (0.85 - 0.25 * cs)
    # an inner sheath is hidden while one is still round it, except at its rim
    prev = np.concatenate([[-1e9], tp[:-1] + 0.15 * TRUNK_PEEL_D[:-1]])[j]
    pd = np.concatenate([[1.0], 0.6 * TRUNK_PEEL_D[:-1]])[j]
    shown = 0.20 + 0.80 * smooth((t - prev) / pd)
    e = np.where(k['rim'], 0.36 * (0.75 + 0.25 * sn), 0.15 * face * shown)
    # ... and once its time comes it peels: from the seam round to the far side, the sheath curls outward over
    # a fold that runs from its top down to the ground. Above the fold it hangs outside, upside down, flaring a
    # little; whatever reaches the ground spreads out round the foot of the stem and lies there as mist.
    q0 = np.clip((tau / D - 0.42 * k['d']) / 0.58, 0.0, 1.0)
    y_f = ytop * (1.0 - q0 ** 1.4)                              # the fold, falling faster as it goes
    off = (q0 > 0.0) & (y0 > y_f)
    if off.any():
        cb, sb = math.cos(TRUNK_FLARE), math.sin(TRUNK_FLARE)
        yo, yf = y0[off], y_f[off]
        hang = yo - yf                                          # how far below the fold this mote now hangs
        yg = 0.006 + 0.018 * k['u'][off]
        y = yf - hang * cb                                      # (it only ever goes down)
        rho = r[off] + 0.025 + hang * sb
        # on the ground: since when (in seconds), from the fold height at which it landed
        q_l = np.clip(1.0 - np.maximum((yg + yo * cb) / (1.0 + cb), 0.0) / ytop[off], 0.0, 1.0) ** (1.0 / 1.4)
        t_l = (0.42 * k['d'][off] + 0.58 * q_l) * D[off]
        sg = np.where(y <= yg, tau[off] - t_l, 0.0)
        y = np.maximum(y, yg)
        last = j[off] == len(TRUNK_R) - 1                       # (the last, thinnest sheath lands near the axis:
        spread = smooth(sg / np.where(last, 0.35, 0.9))           #  it goes straight out to the ring, so the middle
        rho = rho + (k['land'][off] - rho) * spread                #  stays dark on "core")
        x = rho * cs[off]
        z = rho * sn[off]
        E[off] = np.stack([x, y, z], 1)
        fold = np.exp(-(hang / 0.035) ** 2) * (y > yg)
        e[off] = 0.15 * (0.55 + 0.45 * np.abs(sn[off])) * (1.0 + 1.2 * fold) * (1.0 - 0.86 * smooth(sg / 0.6))
        e[off] *= np.where(last & (sg > 0), smooth((rho - 0.12) / 0.10), 1.0)
    return E, e * k['tw'], k['col']


def _trick(t, c, G, L, cam):
    k = _C['trick']
    n = _C['n']
    nf = k['nf']
    t0 = c['img'][4]
    tint = Pal.five[4]
    # a flourish: a soft, round cloud that billows out of nothing, puff after puff, and fades
    cyc = (t - t0) / k['per'] + k['ph']
    u = cyc % 1.0
    calm = float(ramp(t, c['app0'], c['app1']))
    gone = float(ramp(t, c['pass1'] - 0.4, c['pass1'] + 1.4))
    size = 1.0 - 0.22 * calm                                            # (a little smaller while the figure stands)
    m = np.floor(cyc).astype(np.int64)
    dv = k['dirs'][(k['j'] * 7 + m * 13) % TRICK_DIRS]                  # (each puff a new direction each time)
    uo = u ** 0.6
    E = (TRICK_C + dv * (TRICK_OUT * size * uo)[:, None]
         + k['g'] * (k['r0'] * 0.6 + TRICK_GROW * size * uo)[:, None])
    E[:, 1] += TRICK_RISE * size * u
    E[:, 1] = np.maximum(E[:, 1], 0.02 + 0.03 * k['sp'])               # (none of it goes below the ground)
    E = E + flow(E * 3.2 + 3.0, t, freq=1.0, speed=0.45, octaves=2, seed=11.0) * (0.10 * u)[:, None]   # (ragged)
    tw = k['tw'] * (0.7 + 0.3 * np.sin(k['sp'] * t + k['sph']))         # (a slow shimmer: loose motes, no sparkle)
    level = 0.42 * (1.0 + 1.2 * float(pulse(t, t0, c['app1'], 0.6, 1.4))) * (1.0 - 0.5 * gone)
    e = level * np.sin(math.pi * u) ** 1.5 * tw
    col = np.empty((n, 3))
    col[:] = mix(tint, KNOW, 0.45)
    # out of the sparks a small seated figure appears
    span = max(c['app1'] - c['app0'], 0.5)
    k2 = smoother((t - c['app0'] - G['u'][:nf] * span * 0.45) / (span * 0.55))
    TF = k['TF'] + np.array([0.0, 0.012 * math.sin(0.9 * t), 0.0])
    # ... and thins to nothing as the single mote goes through it
    f = np.clip((SLOTS[4, 0] + TF[:, 0] - _PASS_A[0]) / (_PASS_B[0] - _PASS_A[0]), 0.0, 1.0)
    tcross = c['pass0'] + np.interp(f, *k['inv']) * (c['pass1'] - c['pass0'])
    tcross = tcross + 0.5 * (G['u'][:nf] - 0.5)          # (a scattered thinning round the mote's passage, not a wipe)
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


# the single mote. It comes down from above the trunk as its last sheath goes, straight through the empty middle
# and out at the foot without stopping, and on, dimmed, to wait beside the conjuror's picture; on "Look closely"
# it goes through the conjured figure and comes to rest beyond the row. It never rests inside a picture, and
# inside one it is never brighter than the picture's own brightest strokes. It is gone before the five come together.
_ABOVE = SLOTS[3] + np.array([0.0, 1.55, 0.06])
_TOP = SLOTS[3] + np.array([0.0, 1.02, 0.06])
_FOOT = SLOTS[3] + np.array([0.0, -0.02, 0.06])
_UNDER = SLOTS[3] + np.array([0.24, -0.05, 0.06])
_PASS_A = SLOTS[4] + np.array([-0.60, 0.80, 0.10])        # where it waits, beside the conjuror's picture
_PASS_B = SLOTS[4] + np.array([0.55, 0.62, 0.12])         # where it rests, beyond the row
_END_REST = np.array([1.80, 1.02, 0.15])                  # (where that is once the camera has come in to the one figure:
                                                          # beside it and above the five streams)
_STRAND_A = np.array([0.0, 0.42, 0.0])      # a strand leaves the middle of its image ...
_STRAND_B = np.array([0.0, 0.56, 0.0])      # ... and arrives in the middle of the figure
# a picture's area: this far either side of its slot above the ground (the trunk: its column), this far at the
# ground (where the trunk's sheaths lie), and between these heights (from just above the names to above the tallest)
PIC_HALF = np.array([0.54, 0.50, 0.56, 0.30, 0.45])
GROUND_HALF = 0.54
PIC_Y = (-0.25, 1.15)
PIC_EDGE = 0.10                             # (the soft edge: from just inside the area to this far outside it,
PIC_EDGE_TOP = 0.30                         #  and above it, deeper, so that the mote coming down dims gradually)
SPARK_CAP = 0.04                            # the single mote's brightness inside a picture (share of its own)


def _go(u):
    """How the single mote travels through the conjured figure: off gently but without delay, in gently."""
    return smooth(u) ** 0.8


def _hermite(keys, tt):
    """Position at time tt on a smooth path through timed keys (t, position, velocity)."""
    if tt <= keys[0][0]:
        t0, p0, v0 = keys[0]
        return p0 + v0 * (tt - t0)
    for (t0, p0, v0), (t1, p1, v1) in zip(keys[:-1], keys[1:]):
        if tt <= t1:
            h = t1 - t0
            u = (tt - t0) / h
            u2, u3 = u * u, u * u * u
            return ((2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * h * v0
                    + (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * h * v1)
    return keys[-1][1]


def _seeker(c):
    t_top = c['peel'][3] + 0.32                             # (the last sheath has curled down by now)
    keys = [(c['seek_in'], _ABOVE, np.array([0.0, -0.30, 0.0])),
            (t_top, _TOP, np.array([0.0, -1.35, 0.0])),
            (t_top + 0.78, _FOOT, np.array([0.0, -1.05, 0.0])),
            (t_top + 1.30, _UNDER, np.array([0.70, 0.06, 0.0])),
            (c['word'][4], _PASS_A, np.zeros(3))]

    def seek(tt):
        q = _hermite(keys, tt)
        w = float(ramp(tt, c['word'][4], c['word'][4] + 1.0))       # (alive while it waits)
        q = q + 0.010 * w * np.array([math.sin(0.9 * tt), math.sin(1.3 * tt + 1.0), 0.0])
        u = float(_go((tt - c['pass0']) / (c['pass1'] - c['pass0'])))
        q = q + (_PASS_B - q) * u
        u = float(smoother((tt - c['end'] - 0.3) / (c['braid1'] - c['end'] - 0.3)))
        return q + (_END_REST - q) * u
    return seek


def _inside(q):
    """0..1: how far the point q is inside one of the five pictures."""
    k = 0.0
    up = float(smooth(q[1] / 0.40))
    ky = float(smooth((q[1] - PIC_Y[0]) / PIC_EDGE) * smooth((PIC_Y[1] + PIC_EDGE_TOP - q[1]) / PIC_EDGE_TOP))
    for g in range(5):
        half = GROUND_HALF + (PIC_HALF[g] - GROUND_HALF) * up
        kx = float(smooth((half + PIC_EDGE - abs(q[0] - SLOTS[g, 0])) / (PIC_EDGE + 0.05)))
        k = max(k, kx * ky)
    return k


# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _cues(ctx, T)
    cam = _camera(t, c, T)
    heap, img = c['heap'], c['img']

    dimq = float(pulse(t, c['say'] + LEAD, c['images'] + 2.4, 2.0, 2.35))         # the five dim for the three sentences
    fsc = 1.0 - QUOTE_SHRINK * _lift(t, c)                                        # (and sit a little smaller, raised)
    wait = float(ramp(t, c['images'] + LEAD, c['images'] + 2.2))                  # ... and come back for the images
    sd = c['slide1'] - c['slide0']
    bd = c['braid1'] - c['end']
    fan = float(ramp(t, c['five'] + 0.2, c['slide0']))                            # the five begin to show at the edges
    apart = float(smoother((t - c['slide0']) / sd))
    banded = 0.7 * float(ramp(t, c['five'], c['five'] + 1.0)) * (1.0 - apart)     # five tints seen in the one figure
    # the one figure comes back as an even speckle of the five tints, then settles into the film's plain amber
    amber = float(ramp(t, T - AMBER_IN, T - 0.03))
    dusty = t < c['form1'] + 0.05 or t > c['release'] - 0.05
    breath = motion.breathe(t)
    know = None
    # "you could tell it how to be": left to themselves, they go on, and more strongly
    own = float(ramp(t, c['reason'] + LEAD, c['reason'] + 1.2) * (1.0 - ramp(t, c['tryit'] + LEAD, c['tryit'] + 1.5)))
    # "Does it obey you?": the upright pose, still, is laid over each as a faint outline, and fades on "tell it how to be"
    og = float(ramp(t, c['obey'] + LEAD, c['obey'] + LEAD + 0.6) * (1.0 - ramp(t, c['tell'] + LEAD, c['tell'] + LEAD + 1.2)))
    hold = float(ramp(t, c['tryit'] + LEAD, c['tryit'] + 1.6))                    # "Try it": the five hold still
    # "Notice that even the knowing is on the list": the knowing and its name brighten together from the cue,
    # hold for a second, and ease back
    onl = float(pulse(t, c['onlist'] + LEAD, c['onlist'] + ONL_END, 0.35, ONL_FALL))
    sat_d = float(np.clip(c['obey'] - c['satisfy'] - LEAD, 1.0, 1.6))
    sat = (t - c['satisfy'] - LEAD) / sat_d
    sat_env = float(pulse(t, c['satisfy'] + LEAD, c['satisfy'] + LEAD + sat_d, SAT_EASE, SAT_EASE))
    wave = None                                                                   # the sound that comes anyway
    u = (t - c['sound']) / c['sound_dur']
    if 0.0 < u < 1.0:
        # (radius of its front, strength: at full strength all the way across, fading only as it leaves the frame)
        wave = (SOUND_R0 + SOUND_SPAN * u, min(1.0, u / 0.04) * (1.0 - float(smooth((u - 0.88) / 0.12))))

    for g in range(5):
        G = C['g'][g]
        P, N, tw = G['P'], G['N'], G['tw']
        tint = Pal.five[g]
        if g < 4:
            hot = float(pulse(t, heap[g] + LEAD, heap[g + 1] + 0.6, 0.6, 1.6))
        else:
            # the knowing stays lit through "Notice that even the knowing is on the list", and eases back after it
            hot = float(pulse(t, heap[g] + LEAD, c['onlist'] + ONL_END, 0.6, ONL_FALL))
        named = float(ramp(t, heap[g] + LEAD, heap[g] + 0.85))
        act = max(hot, (0.45 + 0.5 * own) * named) * (1.0 - 0.6 * dimq)
        # "Of each one he asked": each is looked at in turn
        ask = float(pulse(t, c['questions'] + LEAD + 0.16 * g, c['questions'] + 1.5 + 0.16 * g, 0.35, 0.9))
        called = float(pulse(t, img[g] + LEAD, img[g] + 1.3, 0.3, 0.9))       # named again, before it becomes its image
        person = float(pulse(t, c['parts'] + LEAD, c['parts'] + 2.2, 0.5, 1.4))      # "the parts of a person?"
        # ... and when the sound reaches it, it rings for a moment
        rung = float(ramp(t, c['hit'][g] - 0.25, c['hit'][g] + 0.15) * (1.0 - ramp(t, c['hit'][g] + 0.15, c['hit'][g] + 2.2)))
        level = (1.0 + 0.5 * named + 1.9 * hot + 0.4 * wait + 0.9 * ask + 0.55 * rung + 0.7 * called + 0.4 * person
                 + (1.1 * onl if g == 4 else 0.0)) * (1.0 - 0.6 * dimq)
        fx = dict(own=own, sat=sat, sat_env=sat_env,
                  still=hold * (1.0 - float(ramp(t, c['hit'][g], c['hit'][g] + 1.6))),     # until the sound reaches it
                  loosen=float(pulse(t, c['last'] + LEAD + 0.13 * g, c['last'] + 1.6 + 0.13 * g, 0.45, 0.9)),
                  **_obey(t - c['obey'] - LEAD - TURN_DT[g], TURN[g], g, c['tell'] - c['obey'] - TURN_DT[g]))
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
            W = F * fsc + SLOTS[g] * a[:, None]
            if og > 0:
                o = slice(None, None, OUTLINE_N)
                Wo = P[o] + SLOTS[g] * a[o, None]
                Lo = shapes.lit(N[o], cam.pos, Wo, rim_pow=3.0, amb=0.0, k_rim=1.0, k_key=0.0)
                fr.points(cam, Wo, mix(Pal.bone, tint, 0.2), energy=OUTLINE_E * og * Lo * tw[o], px=0.5)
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
                kp = _know_point(t, c, fx['still']) * fsc + SLOTS[4]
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
            # (each stream opens out as it arrives, over the whole figure, so that no knot of light gathers at its heart)
            Bm = _STRAND_B + (Fc - _STRAND_B) * 0.65
            strand = (SLOTS[g] + _STRAND_A) + (Bm - SLOTS[g] - _STRAND_A) * k[:, None]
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
            e = e + (ec - e) * k
            if np.ndim(col) == 2:
                col = col + (tint - col) * k[:, None]
            if amber > 0:
                col = col + (Pal.ember - col) * amber

        if dusty:
            Q, _, ge = motion.gather(Fc, t, c['form0'], c['form1'], c['release'], c['release'] + 4.5,
                                     seed=7 + 10 * g, spread=0.9)
            if t < c['form1']:
                # (the dust shows from the start of the gathering, not only as it settles, so the frame is not left empty)
                span = min(1.5, c['form1'] - c['form0'])
                ge = ge * min(6.0, float(ramp(t, c['form0'], c['form0'] + 0.5))
                              / max(float(ramp(t, c['form0'], c['form0'] + span)), 1e-3))
            W = W + (Q - Fc)
            e = e * ge
        W = W + flow(W * 4.0, t, speed=0.35, octaves=2, seed=7.0 + g) * 0.005
        fr.points(cam, W, col, energy=e, px=px)

    # ---- the knowing: a soft light inside the fifth ghost
    if know is not None:
        kp, ka = know
        vis = ka * (1.0 - float(ramp(t, img[4] + LEAD, img[4] + 1.0))) * (1.0 + 0.6 * onl)
        fr.points(cam, kp[None, :], KNOW, energy=26.0 * vis, px=7.0, kind=0)
        fr.points(cam, kp[None, :], KNOW, energy=7.0 * vis, px=1.8, kind=0)

    # ---- the sound: concentric rings from a struck point on the left, spreading across the row
    if c['sound'] - 0.05 < t < c['sound'] + c['sound_dur'] + RINGS * RING_DT:
        _sound_rings(fr, cam, t, c)

    # ---- the single mote
    sg = float(ramp(t, c['seek_in'], c['seek_in'] + 0.6)) * (1.0 - float(ramp(t, c['spark_out'], c['spark_out'] + 0.55)))
    if sg > 0:
        seek = _seeker(c)
        # (dimmed inside a picture; once the pictures have let go into the five streams there are none)
        # (a wide time average, so that it eases in and out of every picture and never flares in a frame or two)
        ins = sum(_inside(seek(t + d)) for d in np.linspace(-0.4, 0.4, 9)) / 9.0
        sg *= 1.0 - (1.0 - SPARK_CAP) * ins * (1.0 - float(ramp(t, c['end'], c['end'] + 0.8)))
        motion.draw_seeker(fr, cam, seek, t, common.SEEK_COL, energy=60.0, px=2.4, gain=sg)

    # ---- names
    t_off = c['end'] + LEAD + 0.8
    sx, sy, _, _ = cam.project(SLOTS + np.array([0.0, 0.0, 0.1]))
    # "Try it": while the viewer listens there are no words on screen. The names step back as the five
    # hold still, and return on "And of each he said".
    listen = float(pulse(t, c['tryit'] + LEAD, c['say'] + LEAD + 1.2, 1.4, 1.2))
    for g in range(5):
        shown = float(ramp(t, c['word'][g], c['word'][g] + 1.5))
        gain = (1.0 - 0.5 * dimq) * (1.0 - 0.35 * shown) * (1.0 - listen)
        if g == 4:
            # "even the knowing is on the list": its name brightens with the figure, from the cue
            gain *= 1.0 + 1.0 * onl
        x = float(sx[g]) + LABEL_NUDGE[g]
        ui.label(fr, t, HEAP_WORDS[HEAPS[g]], x, float(sy[g]) + LABEL_DY, heap[g] + 0.3, t_off,
                 size=common.LABEL, tracking=TRACK, color=mix(Pal.five[g], Pal.bone, 0.45) * 0.8, gain=gain)
        # (a name on two lines keeps its first line where the others' one line is)
        extra = IMAGE_LINES[g].count('\n') * 0.5 * round(common.LABEL * LABEL_LEAD)
        ui.label(fr, t, IMAGE_LINES[g], x, float(sy[g]) + LABEL_DY + IMAGE_DY + extra,
                 c['word'][g] + 0.03, t_off, size=common.LABEL, tracking=TRACK2,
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
