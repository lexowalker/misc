"""6. Then why does it feel like one?

Nine seated figures gather in a row, child to adult, each almost the same as
its neighbour. A pale likeness, a memory, looks back along the row and fits
each earlier moment it comes to. A flare of light is handed on from each figure
to the next. A thread is strung through them, the single mote glides along it,
and behind the mote the separate figures smear into one streak: a succession
taken for one thing. When the king asks his question the child and the adult
stand clear at the two ends of the streak. Then it pours down into a small clay
lamp, the thread becomes its wick, and the mote lights it. The flame burns
through the night while the stars turn and every mote in it is replaced. Asked
whether there were three lamps, the picture shows three, one for each hour, and
they slide back into the one lamp. A stone gathers beside it, stays whole, and
dims away. The flame takes the shape of the seated figure, and goes on burning.

Cues (all 'fl.' + name; scene-local time on the recorded timeline in brackets):
  why [2.00]          "Then why does it feel like one thing,"   (the child is there, the row is gathering)
  childhood [5.33]    "the same from childhood until now?"      (the child warms; the row is whole just after "now")
  answer [8.92]       "Hume's answer:"                          (no event: the row is whole by now)
  resembles [11.05]   "each memory resembles the moment it recalls,"   (a pale likeness looks back along the row)
  gives [14.44]       "and each moment gives rise to the next." (a flare handed on, child to adult)
  memory [16.94]      "Memory shows us the chain,"              (the thread)
  glides [19.50]      "and the mind glides along it so smoothly"   (the single mote, there on "mind"; the figures smear behind it)
  single [23.00]      "that it takes the many links for a single thing."   (one streak, one colour)
  milinda [26.60]     "King Milinda asks whether a person, once born, stays the same, or becomes another."
                                                                (the child and the adult stand clear at the two ends)
  lamp [34.35]        "Nāgasena points to a lamp,"              (the streak has poured down: it settles as the lamp)
  allnight [35.52]    "burning all night."                      (the flame is lit on "burning"; the stars begin to turn)
  w1 [37.65]          "The flame at dusk,"                      (mark, then the word Dusk; at each hour the flame sheds a
                                                                little from its tip and settles a touch differently)
  w2 [38.93]          "the flame at midnight,"                  (mark, then Midnight)
  w3 [40.16]          "the flame near dawn: is it the same flame?"   (mark, then Near dawn)
  notsame [43.44]     "It is not."                              (a warm-white front rises from wick to tip in about a second;
                                                                the old flame above it peels off the tip as sparks)
  notanother [45.32]  "Then were there three lamps?"            (the camera steps back; on "three lamps" two more slide out of it)
  onelamp [48.03]     "No. One lamp, all night through."        (they slide back onto it; on "all night" one line through the hours)
  neither [52.14]     "Neither the same nor another."           (quotation and source on screen; 3.5 s of quiet)
  neither_end [57.71] the card is held through "Less like a stone" and gone before "More like"
  stone [57.71]       "Less like a stone."                      (the stone gathers)
  flame [59.24]       "More like that flame."                   (the flame draws itself up)
  notthing [61.65]    "Not a thing that lasts."                 (after "lasts" the stone, still whole, dims away)
  burning [64.12]     "A burning that continues."               (the flame takes the seated figure's shape, and stays)
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, rand3, ramp, pulse, smooth, smoother, mix
from . import common

NEITHER = '“Neither the same nor another.”'
NEITHER_BY = 'The Questions of King Milinda · tr. T. W. Rhys Davids, 1890'
WATCHES = ['Dusk', 'Midnight', 'Near dawn']
RELATIONS = ['resemblance', 'causation', 'memory']     # Hume's three; set to [] to drop the labels

# where the words sit (design px)
QUOTE_Y = 220
BY_Y = QUOTE_Y + 62 + 0.35 * common.TITLE      # where ui.quote would put the attribution
CARD_OUT = 0.8                                  # seconds the card takes to let go
WATCH_Y = 962
MARK_Y = 918
WORD_LAG = 0.38                 # from "the flame" (the cue) to the hour's own word, about half a second later
REL_X = [585, 960, 1300]
REL_Y = 842

# every name is 'fl.' + name in script/timeline.json; the defaults are the recorded times, for previews
CUES = [('why', 2.00), ('childhood', 5.33), ('answer', 8.92), ('resembles', 11.05), ('gives', 14.44),
        ('memory', 16.94), ('glides', 19.50), ('single', 23.00), ('milinda', 26.60), ('lamp', 34.35),
        ('allnight', 35.52), ('w1', 37.65), ('w2', 38.93), ('w3', 40.16), ('notsame', 43.44),
        ('notanother', 45.32), ('onelamp', 48.03), ('neither', 52.14), ('neither_end', 57.71), ('stone', 57.71),
        ('flame', 59.24), ('notthing', 61.65), ('burning', 64.12)]

# ---- the row of figures
ROW = 9
N_FIG = 16000                   # motes in each figure
N_ROW = ROW * N_FIG
N_GHOST = 5000                  # the pale likeness: a memory
MEM_OFF = np.array([-0.05, 0.085, -0.10])   # it floats a little above and behind the moment it recalls (figure units)
MEM_REST = 4                    # the earlier figure the memory comes to rest on, outline on outline
N_THREAD = 2600
S0, S1 = 0.48, 1.0              # scale of the child and of the adult
PITCH = 1.03                    # spacing between neighbours, in figure widths
HEAD_K = 0.30                   # a child's head is larger for its body
CHILD_HEAD = 0.28               # the first figures are children: a larger head still,
CHILD_TORSO = 0.26              # a shorter trunk and shorter arms (trunk and arms drawn up toward the hips),
CHILD_W = 0.10                  # narrower shoulders and shorter legs; adult by the fifth figure
NECK = np.array([0.0, 0.84, 0.0])
X_OFF = -0.5 * (PITCH * (8.0 * S0 + 4.0 * (S1 - S0)) + 0.5 * S1 - 0.5 * S0)
TH_C0, TH_C1 = -0.6, 8.45       # the thread overshoots the row a little at both ends
SMEAR = 0.6                     # how far (in figures) each mote slides when the row smears
SM_DUR = 1.2
FIG_SPAN = 3.2                  # seconds for one figure to gather
JOIN_IN = 0.35                  # the child begins to gather this long after the scene's start
E_FIG = 0.5

# ---- the lamp, the flame, the stone
FB = np.array([0.0, -1.0, 0.0])             # the tip of the wick: where the flame is born
N_LAMP = 36000                              # N_ROW must be a whole multiple of this
MULT = N_ROW // N_LAMP
LAMP_S = 0.56                               # world radius of the bowl
LAMP_YAW = math.radians(28.0)               # the spout turns this far toward the viewer
LAMP_H = 0.58                               # rim height, in bowl radii
FOOT = 0.42
WICK_TIP = np.array([1.86, 0.72, 0.0])      # lamp coordinates
LAMP_COL = Pal.gold
N_FLAME = 90000
FLAME_H = 1.25
FLAME_W = 0.225
N_STONE = 22000
STONE_AT = np.array([-2.95, 0.0, -0.35])    # x, -, z (it rests on the ground)
STONE_COL = mix(Pal.dusk, Pal.bone, 0.42) * 0.8
EMBER_OLD = core.srgb(0.80, 0.30, 0.10)      # deep ember: a small spark at the end of its life
EMBER_DULL = core.srgb(0.86, 0.48, 0.18)     # dull amber: a spark just off the tip
SPARK_E = 2.2                               # energy of a spark leaving the tip
SPARK_LIFE = 0.55                           # how long a spark lasts, in flame lifetimes
RENEW_B, RENEW_DUR = 0.75, 1.25             # the flame draws a little faster while it is replaced
RENEW_RISE = 1.0                            # "It is not": the front of the new flame takes this long from wick to tip
FRONT_W, FRONT_E = 0.085, 1.3               # its width (in flame heights) and how much brighter it is
FRONT_COL = mix(Pal.bone, Pal.gold, 0.22)   # warm white
SHED_B, SHED_DUR = 0.40, 0.45               # the small renewals at each hour of the night
SETTLE = [(1.05, 0.040), (0.95, -0.035), (1.03, 0.020)]   # (height, lean) the flame settles to at each hour
WATCH_COL = mix(ui.LABEL_COL, Pal.bone * 0.85, 0.6)     # the hours: a little brighter than a plain label
FIG_S = 1.5                                 # scale of the figure the flame becomes
N_PLUME = 1800                              # motes rising off the head flame, thinning out a head-height above it
PLUME_Y0, PLUME_H = 1.12, 0.44              # where the stream leaves the head flame, and how far it rises (figure units)
LAMP_D = 2.5                                # "were there three lamps?": how far apart the three stand
TR_OUT = 0.55                               # the two others slide out of the lamp, and brighten, in this long
TR_IN = 0.8                                 # on "One lamp" they slide back onto it in this long
TR_HOLD = 0.7                               # at full strength for this much of the way back (about 84% in); then they fade
LN_DUR = 1.02                               # the line through the three hours, drawn on "all night through"
LAMP_CX = -0.66                             # the middle of lamp and flame together, from the wick tip
N_GROUND = 5000
N_STAR = 640
STAR_TRAIL = 12
STAR_DT = 0.0225                            # seconds between the samples of a trail
STAR_E = 0.08
STAR_POLE = np.array([760.0, -900.0])       # the sky turns about a pole above the frame (design px)

# ---- camera
TGT_ROW = np.array([0.0, 0.46, 0.0])
TGT_LAMP = FB + np.array([-0.28, 0.90, 0.0])
TGT_FIG = FB + np.array([0.0, 0.50, 0.0])
D_ROW, D_LAMP, D_FIG = 9.0, 7.2, 7.0
STONE_SHIFT = 1.05
D_THREE = 2.5                               # the camera steps back this far to hold three lamps

_C = {}


# --------------------------------------------------------------------------
# geometry, built once
# --------------------------------------------------------------------------
def _row_s(c):
    return S0 + (S1 - S0) * c / 8.0


def _row_x(c):
    return PITCH * (S0 * c + (S1 - S0) * c * c / 16.0) + X_OFF


def _row_c(x):
    """Inverse of _row_x: which (fractional) figure stands at world x."""
    a, b = (S1 - S0) / 16.0, S0
    return (-b + np.sqrt(np.maximum(b * b + 4.0 * a * (x - X_OFF) / PITCH, 0.0))) / (2.0 * a)


def _row_map(c, p, wh):
    """Figure coordinates p -> world, for the figure standing at (fractional)
    place c in the row: scale, position, and a child's proportions (a larger
    head, a shorter trunk and arms), easing to the adult's by the fifth figure."""
    ch = smooth(1.0 - c / 4.0)
    hs = HEAD_K * np.clip(1.0 - c / 8.0, 0.0, 1.1) + CHILD_HEAD * ch
    q = p + (p - NECK) * (hs * wh)[:, None]
    q[:, 1] -= CHILD_TORSO * ch * np.clip(p[:, 1] - 0.28, 0.0, 0.54)
    nw = 1.0 - CHILD_W * ch * (1.0 - wh)
    q[:, 0] *= nw
    q[:, 2] *= nw
    q = q * _row_s(c)[:, None]
    q[:, 0] += _row_x(c)
    return q


def _thread(c):
    c = np.atleast_1d(np.asarray(c, dtype=np.float64))
    s = _row_s(c)
    return np.stack([_row_x(c), 0.62 * s, 0.15 * s], 1)


def _glide(q):
    """The single mote's progress along the thread: nearly even, eased at the ends."""
    q = np.clip(q, 0.0, 1.0)
    return 0.4 * q + 0.6 * q * q * (3.0 - 2.0 * q)


def _wrap(th):
    return (th + np.pi) % (2.0 * np.pi) - np.pi


def _rim_r(th):
    th = _wrap(th)
    return 1.0 + 0.80 * np.exp(-(th / 0.38) ** 2) - 0.05 * np.exp(-((np.abs(th) - 0.78) / 0.25) ** 2)


def _rim_y(th):
    return LAMP_H * (1.0 + 0.10 * np.exp(-(_wrap(th) / 0.35) ** 2))


def _hull(th, v):
    v = np.clip(v, 0.0, 1.0)
    r = FOOT + (_rim_r(th) - FOOT) * (1.0 - (1.0 - v) ** 2.0)
    return np.stack([r * np.cos(th), _rim_y(th) * v ** 1.35, r * np.sin(th)], 1)


def _lamp_world(P):
    return core.rot_y(np.asarray(P, dtype=np.float64) * LAMP_S, -LAMP_YAW) + LAMP_AT


LAMP_AT = FB - core.rot_y(WICK_TIP[None, :] * LAMP_S, -LAMP_YAW)[0]     # foot of the lamp
GROUND_Y = float(LAMP_AT[1])
FIG_AT = np.array([FB[0], GROUND_Y, FB[2]])


def _wprof(s):
    """Teardrop: half-width of the flame at height fraction s (0 wick, 1 tip)."""
    s = np.clip(s, 0.0, 1.0)
    return s ** 0.45 * (1.0 - s) ** 1.1 / 0.3931


STONE_R = np.array([0.68, 0.42, 0.52])


def _stone_sdf(P):
    """A boulder: a lumpy ellipsoid with a dozen flats knocked off it."""
    d = shapes.sd_ellipsoid(P, (0.0, 0.34, 0.0), STONE_R)
    d = d + 0.02 * np.sin(7.0 * P[:, 0] + 5.0) * np.sin(6.0 * P[:, 1] + 2.0) * np.sin(8.0 * P[:, 2] + 0.5)
    for nrm, off in _C['planes']:
        d = -shapes.smin(-d, -(P @ nrm - off), 0.035)
    return np.maximum(d, -P[:, 1])


def _init():
    C = _C
    rng = np.random.default_rng(606)

    # ---- the row: one figure, nine times
    P, N, _ = common.figure_cloud(N_FIG, seed=7)
    idx = np.repeat(np.arange(ROW), N_FIG).astype(np.float64)
    p = np.tile(P, (ROW, 1))
    wh = np.tile(smooth((P[:, 1] - 0.80) / 0.10), ROW)
    xi = rand(N_ROW, 601, 's')
    # the end figures smear inward only, so the streak is no longer than the row
    lo, hi = np.maximum(-1.0, (-0.15 - idx) / SMEAR), np.minimum(1.0, (ROW - 0.85 - idx) / SMEAR)
    xi = lo + (xi + 1.0) * 0.5 * (hi - lo)
    Pform = _row_map(idx, p, wh)
    qs = np.linspace(0.0, 1.0, 400)
    u = (_row_c(Pform[:, 0]) - TH_C0) / (TH_C1 - TH_C0)
    k = (0.25 + 0.75 * idx / 8.0)[:, None]
    Pstreak = _row_map(idx + xi * SMEAR, p, wh)
    waist = FB + np.array([-0.35, 1.15, 0.0]) + rand3(N_ROW, 603) * np.array([0.30, 0.22, 0.30])
    C['row'] = dict(
        p=p, N=np.tile(N, (ROW, 1)), wh=wh, idx=idx, xi=xi, Pform=Pform, Pstreak=Pstreak,
        q=np.interp(u, _glide(qs), qs),                 # when the single mote passes each mote
        es=E_FIG * _row_s(idx) ** 2 * (0.55 + 0.9 * rand(N_ROW, 602) ** 2),
        col=Pal.gold[None, :] * (1 - k) + Pal.ember[None, :] * k,
        tj=rng.permutation(N_ROW) % N_LAMP,             # the lamp point each mote will become
        pd=0.55 * rand(N_ROW, 604) + 0.45 * np.clip(np.abs(Pstreak[:, 0]) / 3.5, 0.0, 1.0),
        waist=waist)

    # ---- the thread of memory, which becomes the wick
    ut = (np.arange(N_THREAD) + rng.random(N_THREAD)) / N_THREAD
    th = _thread(TH_C0 + (TH_C1 - TH_C0) * ut) + rng.standard_normal((N_THREAD, 3)) * 0.0025
    uw = ut[:, None]
    w0, w1, w2 = np.array([0.45, 0.24, 0.04]), np.array([1.05, 0.28, 0.08]), np.array([1.55, 0.50, 0.0])
    wick = ((1 - uw) ** 3 * w0 + 3 * (1 - uw) ** 2 * uw * w1 + 3 * (1 - uw) * uw * uw * w2 + uw ** 3 * WICK_TIP)
    wick = _lamp_world(wick + rng.standard_normal((N_THREAD, 3)) * 0.013)
    C['thread'] = dict(u=ut, P=th, wick=wick, d=0.72 * (1.0 - ut) + 0.28 * rng.random(N_THREAD),
                       waist=FB + np.array([0.25, 1.0, 0.1]) + rng.standard_normal((N_THREAD, 3)) * 0.05)

    # ---- the lamp: rim, inner rim, foot, the clay of the bowl, the oil
    tha = np.linspace(-np.pi, np.pi, 1500, endpoint=False)
    rim = np.stack([_rim_r(tha) * np.cos(tha), _rim_y(tha), _rim_r(tha) * np.sin(tha)], 1)
    inner = rim * np.array([0.90, 1.0, 0.85]) - np.array([0.0, 0.04, 0.0])
    n_ro, n_ri, n_ft, n_oil = 6500, 3200, 2000, 2500
    n_hu = N_LAMP - n_ro - n_ri - n_ft - n_oil
    parts = [shapes.polyline(rim, n_ro, rng, tube=0.007, closed=True),
             shapes.polyline(inner, n_ri, rng, tube=0.006, closed=True),
             shapes.circle((0, 0, 0), FOOT, n_ft * 2 // 3, rng, axis='y', tube=0.006),
             shapes.circle((0, 0.012, 0), FOOT * 0.88, n_ft - n_ft * 2 // 3, rng, axis='y', tube=0.005)]
    seed_th = shapes.polyline(rim, n_hu, rng, closed=True)       # spread around the rim by arc length
    thh = np.arctan2(seed_th[:, 2], seed_th[:, 0])
    vh = 0.04 + 0.95 * rng.random(n_hu) ** 0.85
    hull = _hull(thh, vh)
    nh = np.cross(_hull(thh, vh + 1e-3) - _hull(thh, vh - 1e-3), _hull(thh + 1e-3, vh) - _hull(thh - 1e-3, vh))
    nh /= np.maximum(np.linalg.norm(nh, axis=1, keepdims=True), 1e-9)
    flip = (nh[:, 0] * hull[:, 0] + nh[:, 2] * hull[:, 2] - 0.4 * nh[:, 1]) < 0
    nh[flip] *= -1.0
    tho = rng.random(n_oil) * 2 * np.pi
    ro = 0.86 * np.sqrt(rng.random(n_oil)) * _rim_r(tho)
    oil = np.stack([ro * np.cos(tho), np.full(n_oil, 0.55 * LAMP_H), ro * np.sin(tho)], 1)
    Pl = np.vstack(parts + [hull, oil])
    Nl = np.zeros((N_LAMP, 3))
    Nl[:, 1] = 1.0
    a0 = n_ro + n_ri + n_ft
    Nl[a0:a0 + n_hu] = nh
    kind = np.zeros(N_LAMP, dtype=np.int64)       # 0 line, 1 clay, 2 oil
    kind[a0:a0 + n_hu] = 1
    kind[a0 + n_hu:] = 2
    wline = np.concatenate([np.full(n_ro, 0.60), np.full(n_ri, 0.24), np.full(n_ft, 0.30),
                            np.zeros(n_hu), np.full(n_oil, 0.04)])
    Pw = _lamp_world(Pl)
    dfl = np.linalg.norm(Pw - FB, axis=1)
    C['lamp'] = dict(P=Pw, N=core.rot_y(Nl, -LAMP_YAW), kind=kind, w=wline,
                     tw=0.55 + 0.9 * rng.random(N_LAMP) ** 2, near=np.exp(-(dfl / 0.55) ** 2))

    # ---- the flame, and the seated figure it becomes (the same motes)
    n = N_FLAME
    lay = np.searchsorted(np.cumsum([0.42, 0.36, 0.14, 0.05]), rng.random(n))   # mantle, body, core, cup, sparks
    tab = lambda v: np.asarray(v, dtype=np.float64)[lay]
    uu = rng.random(n)
    rho = np.select([lay == 0, lay == 3], [0.84 + 0.16 * uu ** 0.6, 0.90 + 0.12 * uu], np.sqrt(uu))
    A, NA, _ = common.figure_cloud(n, seed=7)
    # licks that rise off the head and shoulders, and off the knees and elbows
    tongue = (rng.random(n) < 0.22) & ((A[:, 1] > 0.62) | (np.abs(A[:, 0]) > 0.34))
    C['fl'] = dict(
        lay=lay, ph=rng.random(n), al=rng.random(n) * 2 * np.pi, rho=rho * tab([1.0, 0.84, 0.44, 1.0, 0.9]),
        rate=tab([0.46, 0.46, 0.58, 0.80, 0.22]) * (1.0 + 0.5 * rng.random(n)),
        s0=tab([0.0, 0.0, 0.03, 0.0, 0.62]), s1=tab([1.0, 0.94, 0.56, 0.20, 0.6]),
        pw=tab([1.15, 1.10, 1.0, 1.0, 1.0]), sn=tab([1.0, 1.0, 0.60, 1.0, 1.0]),
        x0=tab([0.24, 0.06, 0.0, 0.3, 0.75]), x1=tab([0.76, 0.84, 0.45, 0.3, 0.25]),
        E=tab([0.85, 0.52, 0.85, 1.1, 1.0]) * np.where((lay == 4) & (rng.random(n) > 0.3), 0.0, 1.0),
        fin=tab([0.10, 0.20, 0.24, 0.2, 0.05]),
        gam=tab([1.1, 1.2, 1.0, 1.0, 1.5]), drift=rng.standard_normal((n, 2)),
        tw=0.6 + 0.8 * rng.random(n) ** 2,
        A=A, NA=NA, ph2=rng.random(n), rate2=0.34 + 0.30 * rng.random(n), tongue=tongue,
        core=np.clip(-shapes.figure_sdf(A) / 0.09, 0.0, 1.0), pin=0.35 + 0.45 * rng.random(n),
        far=np.clip(np.linalg.norm((A - np.array([0.0, 0.40, 0.04])) * np.array([1.0, 0.85, 1.0]), axis=1) / 0.62, 0.0, 1.2),
        L=np.where(tongue, (0.18 + 0.5 * rng.random(n) ** 1.5) * np.where(A[:, 1] > 0.62, 1.0, 0.55),
                   0.07 + 0.17 * rng.random(n) ** 2),
        md=rng.random(n), rd=rng.random(n))

    # ---- the thin stream of motes that rises off the burning figure's head flame
    prng = np.random.default_rng(626)
    C['plume'] = dict(ph=prng.random(N_PLUME), rate=0.55 + 0.35 * prng.random(N_PLUME),
                      j=prng.standard_normal((N_PLUME, 2)), tw=0.5 + 1.0 * prng.random(N_PLUME) ** 2,
                      spark=prng.random(N_PLUME) < 0.06)

    # ---- the stone: a faceted lump that does not change
    srng = np.random.default_rng(5)
    C['planes'] = []
    for _ in range(12):
        v = srng.standard_normal(3) + np.array([0.0, 0.35, 0.15])
        v /= np.linalg.norm(v)
        C['planes'].append((v, float(np.linalg.norm(STONE_R * v)) * (0.70 + 0.2 * srng.random()) + 0.34 * v[1]))
    Ps = shapes.sample_sdf(_stone_sdf, (-0.75, 0.0, -0.6), (0.75, 0.85, 0.6), N_STONE, srng,
                           shell_frac=0.9, shell=0.02, batch=200000)
    Ns = shapes.sdf_normals(_stone_sdf, Ps)
    C['stone'] = dict(P=Ps * 1.05 + np.array([STONE_AT[0], GROUND_Y, STONE_AT[2]]), N=Ns,
                      tw=0.6 + 0.8 * srng.random(N_STONE) ** 2)

    # ---- the ground the lamp stands on, and the night sky behind
    g = shapes.disk((-1.0, GROUND_Y, -0.2), 4.2, N_GROUND, rng)
    C['ground'] = dict(P=g, tw=0.4 + 1.2 * rng.random(N_GROUND) ** 2)
    # stars spread evenly over the part of the sky that crosses the frame while it turns
    srng = np.random.default_rng(616)
    r0, r1 = 840.0, 2360.0
    C['stars'] = dict(r=np.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * srng.random(N_STAR)),
                      a=-2.99 + 2.35 * srng.random(N_STAR),
                      br=0.25 + 2.6 * srng.random(N_STAR) ** 3, warm=srng.random(N_STAR))
    return C


# --------------------------------------------------------------------------
# time
# --------------------------------------------------------------------------
def _times(ctx, T):
    c = {k: ctx.cue('fl.' + k, d) for k, d in CUES}
    # the row gathers left to right, child first (there by "why"), and is whole as "until now" is said
    # nothing gathers until the last figure of the scene before has all but gone (it fades
    # by 0.75 s), so the two scenes' figures never share the frame; the child gathers
    # a little faster than the rest and is whole as "why" is said
    g0 = min(JOIN_IN, c['why'] - 1.2)
    done = max(g0 + FIG_SPAN + 1.0, min(c['childhood'] + 1.78, c['answer'] - 0.3, c['resembles'] - 0.5))   # just after "now"
    c['fig_in'] = [g0 + (done - FIG_SPAN - g0) * i / (ROW - 1.0) for i in range(ROW)]
    c['fig_span'] = [max(1.2, min(FIG_SPAN, c['why'] + 0.28 - g0))] + [FIG_SPAN] * (ROW - 1)   # whole as "why" begins
    c['row_done'] = done
    # "each memory resembles the moment it recalls": a pale likeness looks back along the row
    c['mem0'] = max(c['resembles'] + 0.05, done)
    c['mem1'] = max(c['mem0'] + 1.6, c['gives'] - 0.25)
    # "each moment gives rise to the next": a flare is handed on, child to adult; at figure i at tau[i]
    p0 = max(c['gives'] + 0.05, c['mem0'] + 1.2)
    p_end = max(p0 + 1.4, c['memory'] - 0.45)
    c['tau'] = p0 + (p_end - p0) * np.arange(ROW) / (ROW - 1.0)
    # the thread, then the single mote along it
    c['th0'] = max(c['memory'], p0 + 0.6)
    c['th1'] = max(c['th0'] + 0.8, min(c['th0'] + 1.71, c['glides'] - 0.44))   # drawn as "chain" ends; done before "mind"
    c['gl'] = max(c['glides'], c['th0'] + 0.5)
    c['se1'] = max(c['gl'] + 1.6, c['single'] - 0.3)
    c['fuse'] = max(c['single'], c['gl'] + 1.0)
    # the king's question: the child, then the adult, stand clear at the two ends of the streak
    c['q0'] = max(c['milinda'] + 0.1, c['se1'] + SM_DUR)
    c['q1'] = c['q0'] + 1.43                                    # the adult on "person"
    # the streak pours into the lamp, which settles as "a lamp" is said; the mote lights it
    c['po1'] = max(c['lamp'] + 0.84, c['q1'] + 3.0)             # (so fk0 falls just before "burning")
    c['po0'] = max(c['q1'] + 1.0, c['po1'] - 3.05)              # the pour sets out just after "another"
    c['fk0'] = c['po1'] - 0.35
    c['fk1'] = c['fk0'] + 2.6
    # the night: the sky turns from "all night"; each hour is named on its own cue
    c['st_a'] = max(c['allnight'], c['fk0'] + 0.2)
    w1 = max(c['w1'], c['fk0'] + 0.8)
    w2 = max(c['w2'], w1 + 0.5)
    c['w'] = [w1, w2, max(c['w3'], w2 + 0.5)]
    c['dye'] = max(c['notsame'] + 0.03, c['w'][2] + 0.6)        # "It is not": the front sets out from the wick
    # "were there three lamps?": the camera steps back on "Then were there" and is still again
    # before the two others come out of the lamp on "three lamps"; on "One lamp" they slide
    # back onto it, bowl on bowl and flame on flame, and on "all night through" one line is
    # drawn through the three hours. The camera comes back in once the hours have gone.
    c['tr0'] = max(c['notanother'] + 0.84, c['dye'] + 0.8)      # on "three"
    c['tr1'] = max(c['onelamp'] + 0.02, c['tr0'] + TR_OUT + 0.6)
    c['ln0'] = max(c['onelamp'] + 0.99, c['tr1'] + TR_IN)       # "all night through"
    c['cam3'] = (max(c['notanother'], c['dye'] + 1.2), c['tr0'])
    c['w_end'] = max(c['neither'] - 0.1, c['ln0'] + 2.2)        # the hours and their line are gone before the card
    c['cam3_back'] = max(c['w_end'], c['ln0'] + LN_DUR + 0.4)      # (once the hours have gone)
    c['st_b'] = max(c['neither_end'] + 0.5, c['st_a'] + 5.0)
    # the card: in on the spoken line, held through the quiet and through "Less like a stone"
    # (its gloss), and gone before "More like that flame"; the source needs ~5.8 s to read
    c['card0'] = max(c['neither'], c['w_end'] - 0.2)
    c['card1'] = max(min(c['neither_end'] + 1.52, c['flame'] - 0.05), c['card0'] + 3.0)   # (cap: just before "More")
    # the stone, and the flame that is a person
    c['sn_in'] = max(c['stone'], c['card0'] + 2.0)
    c['sn_formed'] = max(c['sn_in'] + 1.2, min(c['sn_in'] + 1.4, c['notthing'] - 0.3))
    c['flare'] = max(c['flame'], c['sn_in'] + 0.8)
    c['sn_rel'] = max(c['notthing'], c['sn_formed'] + 0.3)
    # "Not a thing that lasts": the stone stays whole through "lasts", then dims away, still whole,
    # while the lamp slides to the middle of the frame (0.2 s after "lasts" to just after "A burning" begins)
    c['sn_fade'] = (max(c['notthing'] + 1.71, c['sn_formed'] + 0.5), max(c['notthing'] + 2.84, c['sn_formed'] + 1.6))
    c['to_fig'] = c['sn_fade'][0] - 0.6
    c['m0'] = max(c['burning'], c['sn_rel'] + 0.4)
    c['m1'] = c['m0'] + 2.6
    c['l0'] = c['m0'] + 0.1
    return c


def _three(t, c):
    """(sep, gain) of the two extra lamps: how far out they stand (0..1) and how bright.
    They come out of the middle lamp, starting exactly on it, and slide to their places
    as they brighten from nothing. On "One lamp" they slide all the way back onto it,
    eased in and out, at full strength until they already overlap it, and fade only over
    the last few tenths of a second. The middle lamp does not move."""
    if t <= c['tr0'] or t >= c['tr1'] + TR_IN:
        return 0.0, 0.0
    u = float(np.clip((t - c['tr0']) / TR_OUT, 0.0, 1.0))
    v = float(np.clip((t - c['tr1']) / TR_IN, 0.0, 1.0))
    back = float(smoother(v))
    sep = float(smooth(u)) * (1.0 - back)
    gain = float(smooth(u)) * (1.0 - float(smooth((v - TR_HOLD) / (1.0 - TR_HOLD))))   # fades over the last ~0.24 s, already overlapping
    return sep, gain


def _camera(t, c, T):
    u_l = float(smoother((t - (c['po0'] + 0.4)) / (c['po1'] + 1.6 - (c['po0'] + 0.4))))     # row -> lamp
    u_p = float(smoother((t - c['to_fig']) / 3.2))                                          # -> the figure
    u_s = float(smoother((t - (c['sn_in'] - 0.3)) / 3.2)) * (1.0 - u_p)                     # room for the stone
    a3, b3 = c['cam3']                                  # room for three lamps: still while they stand
    u_3 = float(smoother((t - a3) / (b3 - a3)) * (1.0 - smoother((t - c['cam3_back']) / 3.0)))
    tgt = mix(TGT_ROW, TGT_LAMP, u_l) + np.array([-STONE_SHIFT * u_s, 0.0, 0.0])
    tgt = tgt + np.array([LAMP_CX - (TGT_LAMP[0] - FB[0]), 0.26, 0.0]) * u_3
    tgt = mix(tgt, TGT_FIG, u_p)
    dist = mix(D_ROW, D_LAMP, u_l) - 0.35 * float(ramp(t, c['fk1'], max(c['neither'], c['fk1'] + 3.0)))
    dist = mix(dist + D_THREE * u_3, D_FIG, u_p)
    yaw = -0.045 + 0.09 * t / max(T, 1.0)
    return Camera(pos=orbit(tgt, dist, yaw, mix(0.08, 0.23, u_l)), target=tgt, fov=30, aperture=0.015)


_WX = {}


def _watch_x(c, T):
    """Where the three hours are written (design px): each directly under one of the
    three flames as the three lamps stand apart."""
    key = (round(c['tr0'], 3), round(c['tr1'], 3), round(T, 3))
    if key not in _WX:
        cam = _camera(c['tr0'] + TR_OUT, c, T)
        P = np.array([FB + np.array([i * LAMP_D, 0.42 * FLAME_H, 0.0]) for i in (-1.0, 0.0, 1.0)])
        _WX.clear()
        _WX[key] = [float(round(x)) for x in cam.project(P)[0]]
    return _WX[key]


# --------------------------------------------------------------------------
# the pieces
# --------------------------------------------------------------------------
def _lamp_now(C, cam, t, glow):
    """Positions and energies of the lamp's motes at this instant."""
    Lp = C['lamp']
    Q = Lp['P'] + flow(Lp['P'] * 3.0, t, speed=0.4, octaves=2, seed=1.0) * 0.004
    V = cam.pos - Lp['P']
    nv = np.abs((Lp['N'] * V).sum(1)) / np.linalg.norm(V, axis=1)
    e = np.where(Lp['kind'] == 1, 0.035 + 0.6 * (1.0 - nv) ** 3.2, Lp['w']) * Lp['tw']      # clay: edges catch the light
    e = e * (1.0 + (1.6 + 5.0 * (Lp['kind'] == 2)) * Lp['near'] * glow)      # warmed by its own flame
    return Q, e


def _side(fr, cam, side, P, col, en, px):
    """The two extra lamps of "were there three lamps?": the same motes again, to
    the left and to the right (every other mote, at twice the energy)."""
    sep, g = side
    if g <= 0:
        return
    col = np.asarray(col)
    c2 = col[::2] if col.ndim == 2 else col
    e2 = np.broadcast_to(np.asarray(en, dtype=np.float64), (len(P),))[::2] * (2.0 * g)
    for sg in (-1.0, 1.0):
        fr.points(cam, P[::2] + np.array([sg * sep * LAMP_D, 0.0, 0.0]), c2, energy=e2, px=px)


def _row(fr, cam, t, c, C, lampQ, lampE):
    R = C['row']
    # "gives rise to the next": each figure flares as the one before it hands on, and stays a little brighter
    x = t - c['tau']
    fl = smooth(x / 0.2) * (0.10 + 0.90 * np.exp(-np.clip(x - 0.2, 0.0, None) / 0.5))
    # "from childhood": the child, first in the row, warms for a moment as it is named
    xc = t - c['childhood']
    fl[0] = fl[0] + 0.4 * float(smooth(xc / 0.35)) * math.exp(-max(xc - 0.35, 0.0) / 0.9)
    en = R['es'] * shapes.lit(R['N'], cam.pos, R['Pform']) * (1.0 + 3.0 * np.repeat(fl, N_FIG))
    col = R['col']
    pale = 0.7 * np.clip((fl - 0.10) / 0.90, 0.0, 1.0)
    if pale.max() > 0.0:                         # the flare is paler than the figure it passes through
        col = col + (mix(Pal.bone, Pal.gold, 0.45) - col) * np.repeat(pale, N_FIG)[:, None]
    if t < c['fig_in'][-1] + FIG_SPAN:
        Q = np.empty((N_ROW, 3))
        e = np.empty(N_ROW)
        for i in range(ROW):
            sl = slice(i * N_FIG, (i + 1) * N_FIG)
            Q[sl], _, e[sl] = motion.gather(R['Pform'][sl], t, c['fig_in'][i], c['fig_in'][i] + c['fig_span'][i],
                                            seed=60 + i, spread=1.5 * math.sqrt(_row_s(i)))
        Q = Q + flow(R['Pform'] * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.004
        en = en * e
    elif t < c['gl']:
        Q = R['Pform'] + flow(R['Pform'] * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.004
    else:
        # behind the single mote the figures slide into each other
        sm = smoother((t - (c['gl'] + R['q'] * (c['se1'] - c['gl']))) / SM_DUR)
        Q = R['Pstreak'].copy() if t >= c['se1'] + SM_DUR else _row_map(R['idx'] + R['xi'] * (SMEAR * sm), R['p'], R['wh'])
        # "a single thing": the streak takes one colour and swells; slow bands of light glide along it
        fz = float(ramp(t, c['fuse'], c['fuse'] + 0.9))
        swell = float(ramp(t, c['fuse'], c['fuse'] + 0.5)) * math.exp(-max(t - c['fuse'] - 0.5, 0.0) / 1.2)
        one = sm * (0.35 + 0.65 * fz)
        gq = 1.0
        if t > c['q0']:
            # the king's question: the child, then the adult, stand clear at the two ends
            gq = np.full(N_ROW, 1.0 - 0.5 * float(smoother((t - c['q0']) / 2.0)))
            for i, tq in ((0, c['q0']), (ROW - 1, c['q1'])):
                sl = slice(i * N_FIG, (i + 1) * N_FIG)
                q = float(smoother((t - tq) / 1.6))
                if q > 0:
                    Q[sl] = R['Pform'][sl] if q >= 1.0 else _row_map(R['idx'][sl] + R['xi'][sl] * (SMEAR * (1.0 - q)),
                                                                     R['p'][sl], R['wh'][sl])
                    one[sl] *= 1.0 - q
                gq[sl] = 1.0 + 0.6 * q
        Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.004
        streak = mix(Pal.gold, Pal.ember, 0.5)
        col = col + (streak - col) * (0.75 * one)[:, None]
        en = en * (1.0 + 0.35 * one + 0.45 * swell * sm) * gq
        en = en * (1.0 + 0.22 * one * np.sin(4.2 * R['q'] * (TH_C1 - TH_C0) * 0.35 - 1.5 * t))
        if t > c['po0']:
            # the streak pours down through a narrow waist and becomes the lamp
            span = c['po1'] - c['po0']
            k = smoother((t - c['po0'] - R['pd'] * span * 0.35) / (span * 0.65))     # they arrive close together
            k1 = k[:, None]
            Q = (1 - k1) ** 2 * Q + 2 * (1 - k1) * k1 * R['waist'] + k1 ** 2 * lampQ[R['tj']]
            Q = Q + flow(R['Pstreak'] * 0.8 + 2.0, t, freq=0.9, speed=0.3, octaves=2, seed=6.5) * (0.7 * k * (1 - k))[:, None]
            col = col + (LAMP_COL - col) * k1
            en = en + (lampE[R['tj']] / MULT - en) * k
    fr.points(cam, Q, col, energy=en, px=0.55)


def _memory(fr, cam, t, c, C):
    """A memory: a pale likeness. It appears over the adult, the one who
    remembers, a little above and behind like a double exposure, and looks back
    along the row. On "the moment it recalls" it comes to rest exactly on one
    earlier figure, outline on outline, and brightens as they coincide; then it
    travels on, fitting each earlier moment it comes to."""
    g = float(ramp(t, c['mem0'], c['mem0'] + 0.5) * (1.0 - ramp(t, c['mem1'] + 0.1, c['mem1'] + 0.8)))
    if g <= 0:
        return
    tA0 = c['mem0'] + 0.35
    tA1 = max(tA0 + 0.5, min(c['resembles'] + 1.03, c['mem1'] - 1.91))   # it arrives on "moment"
    tA2 = tA1 + 0.53                                                     # and rests through "it recalls"
    if t < tA2:
        cg = (ROW - 1.0) - (ROW - 1.0 - MEM_REST) * float(smoother((t - tA0) / (tA1 - tA0)))
    else:
        hops = MEM_REST * float(np.clip((t - tA2) / max(c['mem1'] - tA2, 0.5), 0.0, 1.0))
        i = math.floor(hops)
        f = hops - i
        cg = MEM_REST - (i + 0.4 * f + 0.6 * float(smoother(f)))        # a short rest on each figure
    co = float(ramp(t, tA1 - 0.3, tA1) * (1.0 - ramp(t, tA2, tA2 + 0.3)))   # outline on outline
    R = C['row']
    Q = _row_map(np.full(N_GHOST, cg), R['p'][:N_GHOST], R['wh'][:N_GHOST]) + MEM_OFF * (float(_row_s(cg)) * (1.0 - co))
    L = shapes.lit(R['N'][:N_GHOST], cam.pos, Q)
    fr.points(cam, Q, mix(Pal.bone, Pal.gold, 0.2), energy=1.7 * (1.0 + 0.9 * co) * float(_row_s(cg)) ** 2 * L * g, px=0.6)


def _thread_wick(fr, cam, t, c, C, glow, side):
    Th = C['thread']
    if t < c['th0'] or t > c['l0'] + 4.0:
        return
    u = Th['u']
    rev = float(smooth((t - c['th0']) / (c['th1'] - c['th0']))) * 1.05
    e = 1.0 * smooth((rev - u) / 0.05)
    col = mix(Pal.bone, Pal.gold, 0.25)
    P = Th['P']
    px = 0.6
    if t > c['po0']:
        span = c['po1'] - c['po0']
        k = smoother((t - c['po0'] - Th['d'] * span * 0.5) / (span * 0.5))
        k1 = k[:, None]
        P = (1 - k1) ** 2 * P + 2 * (1 - k1) * k1 * Th['waist'] + k1 ** 2 * Th['wick']
        ew = 0.30 + 1.3 * u ** 6 * (0.4 + 0.6 * glow)        # the charred tip glows
        e = e + (ew - e) * k
        col = col[None, :] + (mix(Pal.gold, Pal.ember, 0.4) - col)[None, :] * k1
    if t > c['l0']:
        P, k, er = motion.gather(P, t, -100.0, -99.0, c['l0'], c['l0'] + 3.8, seed=44, spread=1.4, lift=(0.1, 0.5, 0.0))
        P = P + rand3(N_THREAD, 45) * (0.5 * (1.0 - k) ** 2)[:, None]
        e = e * er
    fr.points(cam, P, col, energy=e, px=px)
    if side is not None:
        _side(fr, cam, side, P, col, e, px)


def _seeker(fr, cam, t, c, C):
    a, b = _thread(TH_C0)[0] + np.array([0.0, 0.0, 0.06]), _thread(TH_C1)[0] + np.array([0.0, 0.0, 0.06])
    start = a + np.array([0.12, 0.42, 0.20])           # it comes down onto the near end of the thread
    t_in = c['gl'] - 0.44           # "and the mind": it is there just as it is named, and sets out on "glides"

    def seek(tt):
        if tt <= c['gl']:
            q = start + (a - start) * float(smoother((tt - t_in) / (c['gl'] - t_in)))
        elif tt <= c['se1']:
            q = _thread(TH_C0 + (TH_C1 - TH_C0) * float(_glide((tt - c['gl']) / (c['se1'] - c['gl']))))[0]
            q = q + np.array([0.0, 0.0, 0.06])
        else:               # down to the wick
            v = float(smoother((tt - c['po0']) / (c['fk0'] - c['po0'])))
            q = (1 - v) ** 2 * b + 2 * (1 - v) * v * (FB + np.array([0.9, 1.5, 0.2])) + v * v * (FB + np.array([0.0, 0.03, 0.0]))
        still = 1.0 - float(ramp(tt, c['fk0'] - 1.0, c['fk0']))
        return q + 0.012 * still * np.sin(tt * np.array([0.7, 0.93, 1.16]) + np.array([5.0, 7.1, 9.2]))
    sg = float(ramp(t, t_in, t_in + 0.44) * (1.0 - ramp(t, c['fk0'] + 0.3, c['fk0'] + 1.8)))   # (fully there on "glides")
    # the trail follows the mote's own speed: on the way down it shortens as the mote slows,
    # and is nothing as it lands on the thread; from there it is drawn along the thread only
    TRAIL = 0.9                     # (draw_seeker's own trail, in seconds)
    back = max(t_in, t - (c['gl'] - t)) if t <= c['gl'] else max(c['gl'], t - TRAIL)
    sq = float(np.clip((t - back) / TRAIL, 0.0, 1.0))      # the trail spans [back, t], evenly
    motion.draw_seeker(fr, cam, lambda tt: seek(t - (t - tt) * sq), t, common.SEEK_COL, energy=60.0, px=2.4, gain=sg)


def _flame_light(t):
    return 1.0 + 0.07 * math.sin(5.3 * t) + 0.05 * math.sin(8.1 * t + 1.0) + 0.04 * math.sin(2.9 * t + 2.0)


def _grow(t, c):
    """How tall the flame has grown, 0..1: it catches quickly and takes its time to fill out."""
    return float(smooth(np.clip((t - c['fk0']) / (c['fk1'] - c['fk0']), 0.0, 1.0) ** 0.75))


def _flare(t, c):
    """ "More like that flame": the flame draws itself up, and settles a little higher.
    It swells once more on "A burning", as it begins to take the figure's shape."""
    a = float(ramp(t, c['flare'], c['flare'] + 0.5)) * (0.35 + 0.65 * math.exp(-max(t - c['flare'] - 0.5, 0.0) / 1.5))
    b = float(ramp(t, c['m0'], c['m0'] + 0.3)) * math.exp(-max(t - c['m0'] - 0.3, 0.0) / 0.9)
    return a + 0.9 * b


def _S1(x):
    """Integral of smooth(clip(u, 0, 1)) from 0 to x."""
    x = max(x, 0.0)
    return x ** 3 - 0.5 * x ** 4 if x < 1.0 else x - 0.5


def _renewals(c):
    """(start, extra speed, duration, sparks from motes older than) of each renewal of the
    flame: a small one at each hour of the night, the whole flame on "It is not"."""
    return [(w, SHED_B, SHED_DUR, 0.74) for w in c['w']] + [(c['dye'], RENEW_B, RENEW_DUR, 0.0)]


def _phi(t, c):
    """The flame's own clock. It runs a little faster while the flame is being
    replaced, so the motes stream up and the new flame climbs from the wick."""
    e = 0.25
    out = t
    for a, B, dur, _ in _renewals(c):
        b = a + dur
        out += B * e * (_S1((t - a) / e) - _S1((t - b) / e))
    return out


def _front(t, c):
    """ "It is not": (height, strength) of the front of the new flame, in flame heights
    from the wick: it rises to the tip in RENEW_RISE seconds and goes as it leaves the tip."""
    u = float(np.clip((t - c['dye']) / RENEW_RISE, 0.0, 1.2))
    sf = -0.04 + 1.10 * float(smooth(min(u, 1.0))) + 0.3 * max(u - 1.0, 0.0)
    return sf, float(smooth(u / 0.12)) * (1.0 - float(smooth((sf - 0.90) / 0.16)))


def _settle(t, c):
    """(height, lean) of the flame: at each hour it sheds a little from its tip and
    settles a touch higher or lower, leaning a touch one way or the other; it is
    upright again once it has been replaced."""
    h, ln = 1.0, 0.0
    for (hk, lk), w in zip(SETTLE, c['w']):
        k = float(smoother((t - w - 0.1) / 0.9))
        h, ln = h + (hk - h) * k, ln + (lk - ln) * k
    k = float(smoother((t - c['dye'] - 0.3) / 1.2))
    return h + (1.0 - h) * k, ln * (1.0 - k)


def _flame(fr, cam, t, c, C, side):
    """The flame. Every mote is born at the wick, rises, cools and vanishes;
    its age is (t * rate + phase) mod 1, so the shape stays and nothing in it
    does. Later the same motes stream up through the seated figure instead,
    and go on streaming: the scene ends on the burning figure."""
    if t < c['fk0']:
        return
    F = C['fl']
    n = N_FLAME
    lay = F['lay']
    morph = t > c['m0']
    m_all = t >= c['m1']
    col = en = W = None
    if not m_all:
        grow = _grow(t, c)
        fu = _flare(t, c)
        size = (0.10 + 0.90 * grow) * (1.0 + 0.16 * fu)
        hk, lean = _settle(t, c)
        tf = _phi(t, c)
        a = (tf * F['rate'] + F['ph']) % 1.0
        s = F['s0'] + F['s1'] * a ** F['pw']
        wp = _wprof(s / F['sn'])
        H = FLAME_H * size * hk * (1.0 + 0.04 * math.sin(2.3 * t + 0.5) + 0.025 * math.sin(3.7 * t) + 0.015 * math.sin(6.1 * t + 2.0))
        r = FLAME_W * size * F['rho'] * wp
        over = np.clip(s - 0.9, 0.0, None)                       # sparks, once free of the tip
        bend = s ** 1.6
        X = r * np.cos(F['al']) + H * bend * (0.050 * np.sin(1.3 * t - 2.4 * s) + 0.028 * np.sin(2.1 * t - 3.6 * s + 1.0)
                                              + 0.020 * math.sin(0.47 * t + 2.0) + lean) + F['drift'][:, 0] * over * 0.4
        Z = r * np.sin(F['al']) + H * bend * (0.030 * np.sin(1.1 * t - 2.0 * s + 2.0) + 0.018 * np.sin(1.9 * t - 3.1 * s))
        Z = Z + F['drift'][:, 1] * over * 0.4
        Pl = np.stack([X, H * s, Z], 1)
        Pl = Pl + flow(Pl * 3.0, t, speed=0.7, octaves=2, seed=4.0) * (0.035 * size * s)[:, None]
        W = FB + Pl
        x = F['x0'] + F['x1'] * a
        k1 = smooth((x - 0.12) / 0.35)[:, None]
        k2 = smooth((x - 0.50) / 0.40)[:, None]
        col = (Pal.bone * (1 - k1) + Pal.gold * k1) * (1 - k2) + Pal.ember * k2
        cup = (lay == 3)[:, None]
        col = np.where(cup, Pal.dusk * (1 - 0.5 * a[:, None]) + Pal.gold * 0.5 * a[:, None], col)
        en = F['E'] * F['tw'] * smooth(a / F['fin']) * (1.0 - a) ** F['gam']
        en = en * np.where(lay == 4, smooth((s - 0.85) / 0.2) * 0.8, wp ** 0.6) * float(ramp(t, c['fk0'], c['fk0'] + 1.2))
        en = en * (1.0 + 0.35 * fu)
        # "It is not": from the wick up, the flame is replaced.
        if c['dye'] < t < c['dye'] + RENEW_RISE + 0.5:
            # a band of fresh warm-white light rises from the wick to the tip; above it the old
            # flame keeps its colour, a touch dimmer, and is carried up and off the tip as sparks
            sf, gf = _front(t, c)
            sl = s - sf - 0.07 * (1.0 - F['rho'] ** 2) - 0.03 * (F['md'] - 0.5)     # (a soft dome, higher at the middle)
            band = gf * np.exp(-(sl / FRONT_W) ** 2) * (lay != 3)
            col = col + (FRONT_COL - col) * (0.75 * band)[:, None]
            en = en * (1.0 + FRONT_E * band) * (1.0 - 0.12 * gf * smooth(sl / 0.08))
        if side is not None:
            _side(fr, cam, side, W, col, en, 0.6)
        # sparks: motes that were near the top when a renewal began carry on up past the tip
        for t_r, _, dur, a_min in _renewals(c):
            if not (t_r < t < t_r + dur + 1.6 / 0.46):
                continue
            pr = _phi(t_r, c)
            a_r = (pr * F['rate'] + F['ph']) % 1.0
            ac = a_r + (tf - pr) * F['rate'] - 1.0                  # how far past the tip
            whole = a_min == 0.0                # "It is not": the whole flame is replaced
            frac = 0.005 if whole else 0.018
            sel = (ac > 0.0) & (ac < SPARK_LIFE) & (a_r >= a_min) & (lay <= 1) & (F['rd'] < frac)
            if whole:
                # only the old flame, carried off the tip while the new front climbs to it
                tl = pr + (1.0 - a_r) / F['rate']                   # when each left the tip, on the flame's clock
                sel &= (tl > _phi(t_r + 0.15, c)) & (tl < _phi(t_r + RENEW_RISE + 0.1, c))
            if not sel.any():
                continue
            u = ac[sel] / SPARK_LIFE
            ss = (F['s0'] + F['s1'])[sel] - 0.03 + 1.2 * u * SPARK_LIFE
            dr = F['drift'][sel]
            bs = ss ** 1.6
            spread = H * ((0.02 + 0.06 * u) if whole else (0.025 + 0.12 * u))
            Xs = H * bs * (0.050 * np.sin(1.3 * t - 2.4 * ss) + 0.028 * np.sin(2.1 * t - 3.6 * ss + 1.0)
                           + 0.020 * math.sin(0.47 * t + 2.0) + lean) + dr[:, 0] * spread
            Zs = dr[:, 1] * spread
            Ws = FB + np.stack([Xs, H * ss, Zs], 1)
            Ws = Ws + flow(Ws * 3.0, t, speed=0.7, octaves=2, seed=4.5) * (0.05 * size * u)[:, None]
            if whole:                           # bright warm sparks that cool to ember as they go
                cs = mix(FRONT_COL, Pal.gold, 0.5)[None, :] * (1.0 - u[:, None]) + Pal.ember[None, :] * u[:, None]
            else:
                cs = EMBER_DULL[None, :] * (1.0 - u[:, None]) + EMBER_OLD[None, :] * u[:, None]
            es = SPARK_E * F['tw'][sel] * smooth(u / 0.15) * (1.0 - u) ** 1.5 * float(ramp(t, c['fk0'], c['fk0'] + 1.2))
            fr.points(cam, Ws, cs, energy=es * (1.8 if whole else 1.0), px=0.9 if whole else 0.8)
    if morph:
        # the seated figure, burning: motes stream up through the body and are replaced
        b = (t * F['rate2'] + F['ph2']) % 1.0
        A = F['A']
        tg = F['tongue']
        hgt = np.clip(A[:, 1] / 1.09, 0.0, 1.0)
        G = A.copy()
        G[:, 1] += F['L'] * (b ** 1.1 - 0.15 * (~tg))
        pinch = np.where(tg, 1.0 - F['pin'] * b, 1.0)            # licks draw in toward a tip above the crown
        G[:, 0] = G[:, 0] * pinch + (0.2 + hgt) * 0.010 * np.sin(1.1 * t - 4.0 * hgt + 1.0)
        G[:, 0] += tg * b * 0.05 * np.sin(1.3 * t - 3.0 * b + 6.283 * F['ph'])
        G[:, 2] *= pinch
        G = G + flow(A * 3.0 + 1.3, t, speed=0.6, octaves=2, seed=8.0) * (0.03 * b)[:, None]
        head = tg & (A[:, 1] > 0.86)                               # the flame over the head sways as one
        G[:, 0] += head * b ** 1.5 * _sway(t)
        G = G * FIG_S + FIG_AT
        Lr = shapes.lit(F['NA'], cam.pos, A * FIG_S + FIG_AT, amb=0.30, k_rim=1.5, k_key=0.3)
        # hottest in the belly, cooling toward the head, the knees and the skin
        xg = np.where(tg, 0.50 + 0.45 * b, 0.17 + 0.18 * b + 0.62 * F['far'] ** 1.4 - 0.14 * F['core'])
        k1 = smooth((xg - 0.12) / 0.35)[:, None]
        k2 = smooth((xg - 0.50) / 0.40)[:, None]
        cg = (mix(Pal.bone, Pal.gold, 0.4) * (1 - k1) + Pal.gold * k1) * (1 - k2) + Pal.ember * k2
        eg = F['tw'] * smooth(b / 0.09) * np.where(tg, 1.2 * (1.0 - b) ** 2.2,
                                                   (1.2 + 2.0 * np.exp(-(F['far'] / 0.42) ** 2)) * Lr * (1.0 - b) ** 1.3)
        # it goes on burning: the head flame flickers slowly, the body a little with it
        fk = _flicker(t)
        lit = tg & (A[:, 1] > 0.80)                                # every tongue above the shoulders
        eg = eg * np.where(lit, 1.25 * (1.0 + 2.5 * (fk - 1.0)), 1.0 + 0.3 * (fk - 1.0))   # (strong enough to show at 640)
        if m_all:
            W, col, en = G, cg, eg
        else:
            span = c['m1'] - c['m0']
            m = smooth((t - c['m0'] - F['md'] * span * 0.45) / (span * 0.55)) ** 0.6       # a quick start, a soft landing
            m1 = m[:, None]
            W = W + (G - W) * m1
            col = col + (cg - col) * m1
            en = en + (eg - en) * m
    fr.points(cam, W, col, energy=en, px=0.6)
    if morph:
        _plume(fr, cam, t, c, C)


def _flicker(t):
    """A slow flicker of the burning figure's flame: about 13% either way, 0.6 to 2 Hz."""
    return 1.0 + 0.13 * (0.55 * math.sin(7.85 * t) + 0.30 * math.sin(11.6 * t + 1.3) + 0.15 * math.sin(3.8 * t + 0.4))


def _sway(t):
    """How far (figure units) the head flame leans as one, slowly."""
    return 0.035 * math.sin(1.7 * t + 0.6) + 0.015 * math.sin(2.9 * t + 2.0)


def _plume(fr, cam, t, c, C):
    """A thin, steady stream of motes rising off the head flame, thinning out about
    a head-height above it, with now and then a spark."""
    g = float(ramp(t, c['m0'] + 1.2, c['m1'] + 0.4))
    if g <= 0:
        return
    Pm = C['plume']
    b = (t * Pm['rate'] + Pm['ph']) % 1.0
    y = PLUME_Y0 + PLUME_H * b * np.where(Pm['spark'], 1.2, 1.0)
    w = 0.008 + 0.040 * b ** 1.3                     # it widens a little as it rises
    x = _sway(t) * (1.0 + 0.8 * b) + 0.018 * np.sin(2.2 * t - 9.0 * b + 1.0) * b + Pm['j'][:, 0] * w
    z = Pm['j'][:, 1] * w
    P = np.stack([x, y, z], 1)
    P = P + flow(P * 3.0 + 2.0, t, speed=0.6, octaves=2, seed=9.0) * (0.03 * b)[:, None]
    P = P * FIG_S + FIG_AT
    k1 = smooth((b - 0.15) / 0.55)[:, None]
    col = Pal.gold[None, :] * (1 - k1) + Pal.ember[None, :] * k1
    # out of the head flame (faint while still inside it), brightest just above it, then thinning
    e = Pm['tw'] * smooth((b - 0.05) / 0.30) * (1.0 - b) ** 1.6 * np.where(Pm['spark'], 3.0, 1.0)
    fr.points(cam, P, col, energy=0.40 * e * g * (1.0 + 2.5 * (_flicker(t) - 1.0)), px=0.6)


def _stars(fr, cam, t, c, C):
    k = float(pulse(t, c['st_a'], c['st_b'] + 2.0, 2.5, 2.5))
    if k <= 0:
        return
    St = C['stars']

    def turn(tt):       # one slow turn of the sky, most of it while the watches pass
        return 0.55 * float(smoother((tt - c['st_a']) / max(c['neither'] + 0.5 - c['st_a'], 4.0))) + 0.006 * (tt - c['st_a'])
    js = np.arange(STAR_TRAIL)
    ang = np.array([turn(t - STAR_DT * j) for j in js])
    A = St['a'][:, None] + ang[None, :]
    X = STAR_POLE[0] + St['r'][:, None] * np.cos(A)          # concentric arcs about one pole, off the frame
    Y = STAR_POLE[1] - St['r'][:, None] * np.sin(A)
    fall = (1.0 - js / STAR_TRAIL) ** 1.6
    fall[0] = 4.0
    e = STAR_E * St['br'][:, None] * fall[None, :] * np.clip((1010.0 - Y) / 380.0, 0.12, 1.0)
    wm = St['warm'][:, None, None]
    col = Pal.ice[None, None, :] * (1 - 0.6 * wm) + Pal.bone[None, None, :] * 0.6 * wm
    col = np.broadcast_to(col, X.shape + (3,)).reshape(-1, 3)
    fr.points2d(X.ravel(), Y.ravel(), col, energy=e.ravel() * k, px=0.75)


def _watches(fr, t, c, T):
    """The hours of the night, each named on its own cue: a mark and a word. At
    "One lamp, all night through" one line is drawn through all three."""
    w = c['w']
    t1 = c['w_end']
    if t < w[0] or t > t1:
        return
    out = 1.0 - float(ramp(t, t1 - 0.6, t1))
    xs = _watch_x(c, T)
    all3 = float(ramp(t, c['tr0'] + 0.3, c['tr0'] + 1.3))           # three lamps: three hours, all lit
    for i, name in enumerate(WATCHES):
        k = float(ramp(t, w[i], w[i] + 0.6))
        if k <= 0:
            continue
        nxt = w[i + 1] if i + 1 < len(w) else 1e9
        now = max(1.0 - 0.65 * float(ramp(t, nxt, nxt + 0.8)), all3)   # the mark of the present hour is the bright one
        fr.points2d([xs[i]], [MARK_Y], WATCH_COL, energy=(4.0 + 14.0 * now) * k * out, px=1.6)
        fr.points2d([xs[i]], [MARK_Y], WATCH_COL, energy=30.0 * now * k * out, px=7.0)
        # the mark lights on "The flame", the word follows onto "dusk", "midnight", "near dawn"
        ui.label(fr, t, name, xs[i], WATCH_Y, w[i] + WORD_LAG, t1, size=common.LABEL, fade=0.6, color=WATCH_COL)
    # "One lamp, all night through": one line through all three
    kl = float(smooth((t - c['ln0']) / LN_DUR))
    if kl > 0:
        lx = np.linspace(xs[0], xs[-1], 900)
        u = (lx - lx[0]) / (lx[-1] - lx[0])
        fr.points2d(lx, np.full_like(lx, MARK_Y), WATCH_COL, energy=0.22 * out * smooth((kl * 1.06 - u) / 0.06), px=0.6)


def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _times(ctx, T)
    cam = _camera(t, c, T)
    grow = _grow(t, c)
    burn = float(ramp(t, c['m0'], c['m1']))                    # the flame has become the figure
    glow = grow * _flame_light(t) * (1.0 - burn) * (1.0 + 0.4 * _flare(t, c))
    sep, sg = _three(t, c)
    side = (sep, sg) if sep > 0 else None

    # ---- the night sky, behind everything
    _stars(fr, cam, t, c, C)

    # ---- the row, the memory, the streak, the pour
    lampQ, lampE = _lamp_now(C, cam, t, glow) if c['po0'] < t < c['l0'] + 4.0 else (None, None)
    if t < c['po1']:
        _row(fr, cam, t, c, C, lampQ, lampE)
        _memory(fr, cam, t, c, C)
    _thread_wick(fr, cam, t, c, C, glow, side)
    _seeker(fr, cam, t, c, C)

    # ---- the lamp, standing on lit ground
    if c['po1'] <= t < c['l0'] + 4.0:
        Q, e = lampQ, lampE
        if t > c['l0']:
            Q, k, er = motion.gather(Q, t, -100.0, -99.0, c['l0'], c['l0'] + 3.8, seed=41, spread=1.5, lift=(0.1, 0.45, 0.0))
            Q = Q + rand3(N_LAMP, 42) * (0.5 * (1.0 - k) ** 2)[:, None]
            e = e * er
        fr.points(cam, Q, LAMP_COL, energy=e, px=0.55)
        if side is not None:
            _side(fr, cam, side, Q, LAMP_COL, e, 0.55)
    gk = float(ramp(t, c['po1'] - 1.5, c['po1'] + 2.0))
    if gk > 0:
        G = C['ground']
        gz2 = (G['P'][:, 2] - FB[2]) ** 2
        pool = np.exp(-((G['P'][:, 0] - FB[0]) ** 2 + gz2) / 1.6)
        lit = 0.04 + (0.75 * glow + 0.7 * burn) * pool
        if side is not None:
            for sgn in (-1.0, 1.0):
                lit = lit + 0.75 * glow * sg * np.exp(-((G['P'][:, 0] - FB[0] - sgn * sep * LAMP_D) ** 2 + gz2) / 1.6)
        fr.points(cam, G['P'], Pal.ember, energy=1.5 * gk * lit * G['tw'], px=0.7)

    # ---- the flame, and what it becomes
    _flame(fr, cam, t, c, C, side)

    # ---- the stone
    f0, f1 = c['sn_fade']
    if c['sn_in'] < t < f1:
        St = C['stone']
        Q, k, e = motion.gather(St['P'], t, c['sn_in'], c['sn_formed'], seed=31, spread=1.5, wander=0.3)
        # "Not a thing that lasts": it keeps its shape to the end, and only its light goes
        e = e * (1.0 - float(smooth((t - f0) / (f1 - f0))))
        L = shapes.lit(St['N'], cam.pos, St['P'], key=(0.7, 0.62, 0.4), amb=0.07, k_rim=0.8, k_key=1.6, rim_pow=2.6)
        fr.points(cam, Q, STONE_COL, energy=0.5 * L * e * St['tw'], px=0.55)

    # ---- words, over everything
    for i, name in enumerate(RELATIONS):
        ti = [c['mem0'], c['tau'][0], c['th0']][i]
        ui.label(fr, t, name, REL_X[i], REL_Y, ti + 0.1, max(c['gl'] + 2.71, ti + 4.2), size=common.LABEL, fade=1.0)   # gone as "many" begins
    _watches(fr, t, c, T)
    # the card: the line arrives as it is spoken, its source with it (ui.quote would bring the source in later)
    ui.quote(fr, t, NEITHER, c['card0'], c['card1'], cy=QUOTE_Y, size=common.TITLE, fade_in=0.6, fade_out=CARD_OUT)
    kb = float(ramp(t, c['card0'], c['card0'] + 0.45) * (1.0 - ramp(t, c['card1'] - CARD_OUT, c['card1'])))
    if kb > 0:
        ui.label(fr, t, NEITHER_BY, 960.0, BY_Y, -1e9, 1e9, size=common.LABEL, color=ui.ATTR_COL, dim=0.33, gain=kb)
    return dict(dust=1.0 - 0.35 * float(pulse(t, c['st_a'], c['st_b'] + 2.0, 2.5, 2.5)))
