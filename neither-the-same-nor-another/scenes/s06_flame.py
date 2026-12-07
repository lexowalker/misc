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
they close into the one lamp. A stone gathers beside it, and lets go. The flame
takes the shape of the seated figure, and goes on burning.

Cues (all 'fl.' + name; scene-local time on the recorded timeline in brackets):
  why [2.0]          "Then why does it feel like one thing,"   (the child is there, the row is gathering)
  childhood [5.3]    "the same from childhood until now?"      (the row is whole as "now" is said)
  answer [8.9]       "Hume's answer:"                          (no event: the row must be whole by now)
  resembles [11.1]   "each memory resembles the moment it recalls,"   (a pale likeness looks back along the row)
  gives [14.4]       "and each moment gives rise to the next." (a flare handed on, child to adult)
  memory [16.9]      "Memory shows us the chain,"              (the thread)
  glides [19.5]      "and the mind glides along it so smoothly"   (the single mote; the figures smear behind it)
  single [23.0]      "that it takes the many links for a single thing."   (one streak, one colour)
  milinda [26.6]     "King Milinda asks whether a person, once born, stays the same, or becomes another."
                                                               (the child and the adult stand clear at the two ends)
  lamp [34.4]        "Nāgasena points to a lamp,"              (the streak has poured down: it settles as the lamp)
  allnight [35.5]    "burning all night."                      (the flame is lit just before; the stars begin to turn)
  w1 [37.7]          "The flame at dusk,"                      (label: Dusk)
  w2 [38.9]          "the flame at midnight,"                  (label: Midnight)
  w3 [40.2]          "the flame near dawn: is it the same flame?"   (label: Near dawn)
  notsame [43.4]     "It is not."                              (the motes of that moment are marked, and leave)
  notanother [45.3]  "Then were there three lamps?"            (the lamp stands three times, one over each label)
  onelamp [48.0]     "No. One lamp, all night through."        (the three close into one; one line through the three hours)
  neither [52.1]     "Neither the same nor another."           (quotation on screen; 3.5 s of quiet)
  neither_end [57.7] the card lets go
  stone [57.7]       "Less like a stone."                      (the stone gathers)
  flame [59.2]       "More like that flame."                   (the flame flares up)
  notthing [61.7]    "Not a thing that lasts."                 (the stone lets go)
  burning [64.1]     "A burning that continues."               (the flame is a seated figure, and stays)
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
WATCH_Y = 962
MARK_Y = 918
REL_X = [585, 960, 1300]
REL_Y = 842

CUES = [('why', 2.0), ('childhood', 5.3), ('answer', 8.9), ('resembles', 11.1), ('gives', 14.4),
        ('memory', 16.9), ('glides', 19.5), ('single', 23.0), ('milinda', 26.6), ('lamp', 34.4),
        ('allnight', 35.5), ('w1', 37.7), ('w2', 38.9), ('w3', 40.2), ('notsame', 43.4), ('notanother', 45.3),
        ('onelamp', 48.0), ('neither', 52.1), ('neither_end', 57.7), ('stone', 57.7), ('flame', 59.2),
        ('notthing', 61.7), ('burning', 64.1)]

# ---- the row of figures
ROW = 9
N_FIG = 16000                   # motes in each figure
N_ROW = ROW * N_FIG
N_GHOST = 5000                  # the pale likeness: a memory
MEM_OFF = np.array([-0.05, 0.085, -0.10])   # it floats a little above and behind the moment it recalls (figure units)
N_THREAD = 2600
S0, S1 = 0.48, 1.0              # scale of the child and of the adult
PITCH = 1.03                    # spacing between neighbours, in figure widths
HEAD_K = 0.30                   # a child's head is larger for its body
NECK = np.array([0.0, 0.84, 0.0])
X_OFF = -0.5 * (PITCH * (8.0 * S0 + 4.0 * (S1 - S0)) + 0.5 * S1 - 0.5 * S0)
TH_C0, TH_C1 = -0.6, 8.55       # the thread overshoots the row a little at both ends
SMEAR = 0.6                     # how far (in figures) each mote slides when the row smears
SM_DUR = 1.2
FIG_SPAN = 3.2                  # seconds for one figure to gather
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
DYE = mix(Pal.dusk, Pal.ice, 0.45)
FIG_S = 1.5                                 # scale of the figure the flame becomes
LAMP_D = 2.2                                # "were there three lamps?": how far apart the three stand
LAMP_CX = -0.64                             # the middle of lamp and flame together, from the wick tip
N_GROUND = 5000
N_STAR = 900
STAR_TRAIL = 12

# ---- camera
TGT_ROW = np.array([0.0, 0.46, 0.0])
TGT_LAMP = FB + np.array([-0.28, 0.90, 0.0])
TGT_FIG = FB + np.array([0.0, 0.50, 0.0])
D_ROW, D_LAMP, D_FIG = 8.8, 7.2, 7.0
STONE_SHIFT = 1.05
D_THREE = 1.75                              # the camera steps back this far to hold three lamps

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
    place c in the row: scale, position, and a child's larger head."""
    hs = HEAD_K * np.clip(1.0 - c / 8.0, 0.0, 1.1)
    q = p + (p - NECK) * (hs * wh)[:, None]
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
    C['stars'] = dict(r=130.0 + 1450.0 * np.sqrt(rng.random(N_STAR)), a=rng.random(N_STAR) * 2 * np.pi,
                      br=0.25 + 2.6 * rng.random(N_STAR) ** 3, warm=rng.random(N_STAR))
    return C


# --------------------------------------------------------------------------
# time
# --------------------------------------------------------------------------
def _times(ctx, T):
    c = {k: ctx.cue('fl.' + k, d) for k, d in CUES}
    # the row gathers left to right, child first (there by "why"), and is whole as "until now" is said
    g0 = min(max(c['why'] - FIG_SPAN, -2.0), -1.0)
    done = max(g0 + FIG_SPAN + 1.0, min(c['childhood'] + 1.8, c['answer'] - 0.3, c['resembles'] - 0.5))
    c['fig_in'] = [g0 + (done - FIG_SPAN - g0) * i / (ROW - 1.0) for i in range(ROW)]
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
    c['th1'] = max(c['th0'] + 0.8, min(c['th0'] + 1.9, c['glides'] - 0.5))
    c['gl'] = max(c['glides'], c['th0'] + 0.5)
    c['se1'] = max(c['gl'] + 1.6, c['single'] - 0.3)
    c['fuse'] = max(c['single'], c['gl'] + 1.0)
    # the king's question: the child, then the adult, stand clear at the two ends of the streak
    c['q0'] = max(c['milinda'] + 0.1, c['se1'] + SM_DUR)
    c['q1'] = c['q0'] + 1.4
    # the streak pours into the lamp, which settles as "a lamp" is said; the mote lights it
    c['po1'] = max(c['lamp'] + 1.0, c['q1'] + 3.0)
    c['po0'] = max(c['q1'] + 1.0, c['po1'] - 3.4)
    c['fk0'] = c['po1'] - 0.35
    c['fk1'] = c['fk0'] + 2.6
    # the night: the sky turns from "all night"; each hour is named on its own cue
    c['st_a'] = max(c['allnight'], c['fk0'] + 0.2)
    w1 = max(c['w1'], c['fk0'] + 0.8)
    w2 = max(c['w2'], w1 + 0.5)
    c['w'] = [w1, w2, max(c['w3'], w2 + 0.5)]
    c['dye'] = max(c['notsame'] + 0.1, c['w'][2] + 0.6)
    # "were there three lamps?": the lamp stands three times, and closes into one at "One lamp"
    c['tr0'] = max(c['notanother'] + 0.15, c['dye'] + 0.8)
    c['tr1'] = max(c['onelamp'] + 0.05, c['tr0'] + 1.8)
    c['w_end'] = max(c['neither'] - 0.1, c['tr1'] + 2.2)        # the hours and their line are gone before the card
    c['st_b'] = max(c['neither_end'] + 0.5, c['st_a'] + 5.0)
    # the card: in on the spoken line, letting go as the next thought begins
    c['card0'] = max(c['neither'], c['w_end'] - 0.2)
    c['card1'] = max(c['neither_end'] + 0.9, c['card0'] + 3.0)
    # the stone, and the flame that is a person
    c['sn_in'] = max(c['stone'], c['card0'] + 2.0)
    c['sn_formed'] = max(c['sn_in'] + 1.2, min(c['sn_in'] + 1.7, c['notthing'] - 0.3))
    c['flare'] = max(c['flame'], c['sn_in'] + 0.8)
    c['sn_rel'] = max(c['notthing'] + 0.1, c['sn_formed'] + 0.3)
    c['m0'] = max(c['burning'] + 0.05, c['sn_rel'] + 0.4)
    c['m1'] = c['m0'] + 2.6
    c['l0'] = c['m0'] + 0.1
    return c


def _three(t, c):
    """(sep, gain) of the two extra lamps: how far out they stand (0..1) and how bright."""
    sep = float(smoother((t - c['tr0']) / 1.3) * (1.0 - smoother((t - c['tr1']) / 1.5)))
    return sep, float(smooth(sep / 0.5))


def _camera(t, c, T):
    u_l = float(smoother((t - (c['po0'] - 0.8)) / (c['po1'] + 1.5 - (c['po0'] - 0.8))))     # row -> lamp
    u_p = float(smoother((t - (c['sn_rel'] + 0.2)) / 3.8))                                  # -> the figure
    u_s = float(smoother((t - (c['sn_in'] - 0.3)) / 3.2)) * (1.0 - u_p)                     # room for the stone
    u_3 = float(smoother((t - c['tr0']) / 1.7) * (1.0 - smoother((t - c['tr1'] - 0.2) / 2.4)))   # room for three lamps
    tgt = mix(TGT_ROW, TGT_LAMP, u_l) + np.array([-STONE_SHIFT * u_s, 0.0, 0.0])
    tgt = tgt + np.array([LAMP_CX - (TGT_LAMP[0] - FB[0]), 0.26, 0.0]) * u_3
    tgt = mix(tgt, TGT_FIG, u_p)
    dist = mix(D_ROW, D_LAMP, u_l) - 0.35 * float(ramp(t, c['fk1'], max(c['neither'], c['fk1'] + 3.0)))
    dist = mix(dist + D_THREE * u_3, D_FIG, u_p)
    yaw = -0.045 + 0.09 * t / max(T, 1.0)
    return Camera(pos=orbit(tgt, dist, yaw, mix(0.08, 0.23, u_l)), target=tgt, fov=30, aperture=0.015)


_WX = {}


def _watch_x(c, T):
    """Where the three hours are written (design px): under the three lamps as they stand apart."""
    key = (round(c['tr0'], 3), round(c['tr1'], 3), round(T, 3))
    if key not in _WX:
        cam = _camera(min(c['tr0'] + 1.7, c['tr1']), c, T)
        P = np.array([[FB[0] + LAMP_CX + i * LAMP_D, GROUND_Y, FB[2]] for i in (-1.0, 0.0, 1.0)])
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


def _row(fr, cam, t, c, C, lampQ, lampE):
    R = C['row']
    lift = np.array([0.3 * float(ramp(t, ti - 0.1, ti + 0.6)) for ti in c['tau']])
    en = R['es'] * shapes.lit(R['N'], cam.pos, R['Pform']) * (1.0 + np.repeat(lift, N_FIG))
    col = R['col']
    if t < c['fig_in'][-1] + FIG_SPAN:
        Q = np.empty((N_ROW, 3))
        e = np.empty(N_ROW)
        for i in range(ROW):
            sl = slice(i * N_FIG, (i + 1) * N_FIG)
            Q[sl], _, e[sl] = motion.gather(R['Pform'][sl], t, c['fig_in'][i], c['fig_in'][i] + FIG_SPAN,
                                            seed=60 + i, spread=1.5 * math.sqrt(_row_s(i)))
        Q = Q + flow(R['Pform'] * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.004
        en = en * e
    elif t < c['gl']:
        Q = R['Pform'] + flow(R['Pform'] * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.004
    else:
        # behind the single mote the figures slide into each other
        sm = smoother((t - (c['gl'] + R['q'] * (c['se1'] - c['gl']))) / SM_DUR)
        Q = R['Pstreak'] if t >= c['se1'] + SM_DUR else _row_map(R['idx'] + R['xi'] * (SMEAR * sm), R['p'], R['wh'])
        Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.004
        streak = mix(Pal.gold, Pal.ember, 0.5)
        col = col + (streak - col) * (0.75 * sm)[:, None]
        # one thing now: slow bands of light glide along it, the way the mote went
        en = en * (1.0 + 0.35 * sm) * (1.0 + 0.22 * sm * np.sin(4.2 * R['q'] * (TH_C1 - TH_C0) * 0.35 - 1.5 * t))
        if t > c['po0']:
            # the streak pours down through a narrow waist and becomes the lamp
            span = c['po1'] - c['po0']
            k = smoother((t - c['po0'] - R['pd'] * span * 0.5) / (span * 0.5))
            k1 = k[:, None]
            Q = (1 - k1) ** 2 * Q + 2 * (1 - k1) * k1 * R['waist'] + k1 ** 2 * lampQ[R['tj']]
            Q = Q + flow(R['Pstreak'] * 0.8 + 2.0, t, freq=0.9, speed=0.3, octaves=2, seed=6.5) * (0.7 * k * (1 - k))[:, None]
            col = col + (LAMP_COL - col) * k1
            en = en + (lampE[R['tj']] / MULT - en) * k
    fr.points(cam, Q, col, energy=en, px=0.55)


def _ghost(fr, cam, t, c, C):
    """The pulse: the shape of one moment hands itself on to the next, and fits."""
    tau = c['tau']
    g = float(ramp(t, tau[0] - 0.7, tau[0]) * (1.0 - ramp(t, tau[-1] + 0.3, tau[-1] + 1.4)))
    if g <= 0:
        return
    if t <= tau[0]:
        cg = 0.0
    elif t >= tau[-1]:
        cg = ROW - 1.0
    else:
        i = int(np.searchsorted(tau, t, side='right')) - 1
        cg = i + float(smoother((t - tau[i]) / (tau[i + 1] - tau[i])))
    R = C['row']
    Q = _row_map(np.full(N_GHOST, cg), R['p'][:N_GHOST], R['wh'][:N_GHOST])
    L = shapes.lit(R['N'][:N_GHOST], cam.pos, Q)
    fr.points(cam, Q, mix(Pal.bone, Pal.gold, 0.35), energy=1.7 * _row_s(cg) ** 2 * L * g, px=0.6)


def _thread_wick(fr, cam, t, c, C, glow):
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


def _seeker(fr, cam, t, c, C):
    a, b = _thread(TH_C0)[0] + np.array([0.0, 0.0, 0.06]), _thread(TH_C1)[0] + np.array([0.0, 0.0, 0.06])
    start = a + np.array([-1.9, 0.55, 0.4])
    t_in = c['gl'] - 2.4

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
    sg = float(ramp(t, t_in, t_in + 1.2) * (1.0 - ramp(t, c['fk0'] + 0.3, c['fk0'] + 1.8)))
    motion.draw_seeker(fr, cam, seek, t, common.SEEK_COL, energy=60.0, px=2.4, gain=sg)


def _flame_light(t):
    return 1.0 + 0.07 * math.sin(5.3 * t) + 0.05 * math.sin(8.1 * t + 1.0) + 0.04 * math.sin(2.9 * t + 2.0)


def _flame(fr, cam, t, c, C):
    """The flame. Every mote is born at the wick, rises, cools and vanishes;
    its age is (t * rate + phase) mod 1, so the shape stays and nothing in it
    does. Later the same motes stream up through the seated figure instead."""
    if t < c['fk0']:
        return
    F = C['fl']
    n = N_FLAME
    lay = F['lay']
    morph = t > c['m0']
    m_all = t >= c['m1']
    col = en = W = None
    if not m_all:
        grow = float(smoother((t - c['fk0']) / (c['fk1'] - c['fk0'])))
        size = 0.10 + 0.90 * grow
        a = (t * F['rate'] + F['ph']) % 1.0
        s = F['s0'] + F['s1'] * a ** F['pw']
        wp = _wprof(s / F['sn'])
        H = FLAME_H * size * (1.0 + 0.04 * math.sin(2.3 * t + 0.5) + 0.025 * math.sin(3.7 * t) + 0.015 * math.sin(6.1 * t + 2.0))
        r = FLAME_W * size * F['rho'] * wp
        over = np.clip(s - 0.9, 0.0, None)                       # sparks, once free of the tip
        bend = s ** 1.6
        X = r * np.cos(F['al']) + H * bend * (0.050 * np.sin(1.3 * t - 2.4 * s) + 0.028 * np.sin(2.1 * t - 3.6 * s + 1.0)
                                              + 0.020 * math.sin(0.47 * t + 2.0)) + F['drift'][:, 0] * over * 0.4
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
        # "It is not the same": the motes that are the flame at that moment are
        # marked. They rise and leave; the flame is as it was.
        if t > c['dye']:
            marked = (t - a / F['rate']) < c['dye']
            kd = (0.92 * float(ramp(t, c['dye'], c['dye'] + 0.5)) * marked)[:, None]
            col = col + (DYE * 0.9 - col) * kd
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
        G = G * FIG_S + FIG_AT
        Lr = shapes.lit(F['NA'], cam.pos, A * FIG_S + FIG_AT, amb=0.30, k_rim=1.5, k_key=0.3)
        # hottest in the belly, cooling toward the head, the knees and the skin
        xg = np.where(tg, 0.50 + 0.45 * b, 0.17 + 0.18 * b + 0.62 * F['far'] ** 1.4 - 0.14 * F['core'])
        k1 = smooth((xg - 0.12) / 0.35)[:, None]
        k2 = smooth((xg - 0.50) / 0.40)[:, None]
        cg = (mix(Pal.bone, Pal.gold, 0.4) * (1 - k1) + Pal.gold * k1) * (1 - k2) + Pal.ember * k2
        eg = F['tw'] * smooth(b / 0.09) * np.where(tg, 1.2 * (1.0 - b) ** 2.2,
                                                   (1.2 + 2.0 * np.exp(-(F['far'] / 0.42) ** 2)) * Lr * (1.0 - b) ** 1.3)
        if t > c['e0']:        # the scene lets go: the burning rises away
            span = c['e1'] - c['e0']
            r = np.clip((t - c['e0'] - F['rd'] * span * 0.4) / (span * 0.6), 0.0, 1.0)
            G = G + (flow(G * 0.9 + 3.1, t, freq=0.9, speed=0.25, octaves=2, seed=9.5) * 0.9 + np.array([0.1, 1.3, 0.0])) * (r * r)[:, None]
            eg = eg * (1.0 - r) ** 1.5
        if m_all:
            W, col, en = G, cg, eg
        else:
            span = c['m1'] - c['m0']
            m = smoother((t - c['m0'] - F['md'] * span * 0.45) / (span * 0.55))
            m1 = m[:, None]
            W = W + (G - W) * m1
            col = col + (cg - col) * m1
            en = en + (eg - en) * m
    fr.points(cam, W, col, energy=en, px=0.6)


def _stars(fr, cam, t, c, C):
    k = float(pulse(t, c['st_a'], c['st_b'] + 2.0, 2.5, 2.5))
    if k <= 0:
        return
    St = C['stars']
    sx, sy, _, _ = cam.project((FB + np.array([0.0, 0.5 * FLAME_H, 0.0]))[None, :])

    def turn(tt):       # one slow turn of the sky, most of it while the watches pass
        return 0.55 * float(smoother((tt - c['st_a']) / max(c['neither'] + 0.5 - c['st_a'], 4.0))) + 0.006 * (tt - c['st_a'])
    js = np.arange(STAR_TRAIL)
    ang = np.array([turn(t - 0.045 * j) for j in js])
    A = St['a'][:, None] + ang[None, :]
    X = float(sx[0]) + St['r'][:, None] * np.cos(A)
    Y = float(sy[0]) - St['r'][:, None] * np.sin(A)
    fall = (1.0 - js / STAR_TRAIL) ** 1.6
    fall[0] = 4.0
    e = 0.16 * St['br'][:, None] * fall[None, :] * np.clip((1010.0 - Y) / 380.0, 0.12, 1.0)
    wm = St['warm'][:, None, None]
    col = Pal.ice[None, None, :] * (1 - 0.6 * wm) + Pal.bone[None, None, :] * 0.6 * wm
    col = np.broadcast_to(col, X.shape + (3,)).reshape(-1, 3)
    fr.points2d(X.ravel(), Y.ravel(), col, energy=e.ravel() * k, px=0.75)


def _watches(fr, t, c):
    w = c['w']
    t0, t1 = w[0] - 1.0, c['w_end'] + 0.8
    if t < t0 or t > t1:
        return
    vis = float(pulse(t, t0, t1, 1.0, 1.0))
    for i, name in enumerate(WATCHES):
        nxt = w[i + 1] if i + 1 < len(w) else 1e9
        lit = float(ramp(t, w[i], w[i] + 0.8)) * (1.0 - 0.5 * float(ramp(t, nxt, nxt + 1.0)))
        col = mix(ui.LABEL_COL * 0.8, Pal.bone * 0.85, lit)
        fr.points2d([WATCH_X[i]], [MARK_Y], col, energy=(2.0 + 16.0 * lit) * vis, px=1.6)
        fr.points2d([WATCH_X[i]], [MARK_Y], col, energy=30.0 * lit * vis, px=7.0)
        ui.label(fr, t, name, WATCH_X[i], WATCH_Y, t0, t1, size=common.LABEL, fade=1.0, color=col,
                 gain=0.38 + 0.62 * lit)
    # "not another": one line through all three
    kl = float(smooth((t - c['notanother']) / 1.8))
    if kl > 0:
        xs = np.linspace(WATCH_X[0], WATCH_X[-1], 700)
        u = (xs - xs[0]) / (xs[-1] - xs[0])
        fr.points2d(xs, np.full_like(xs, MARK_Y), ui.LABEL_COL, energy=0.20 * vis * smooth((kl * 1.06 - u) / 0.06), px=0.6)


def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _times(ctx, T)
    cam = _camera(t, c, T)
    grow = float(smoother((t - c['fk0']) / (c['fk1'] - c['fk0'])))
    glow = grow * _flame_light(t) * (1.0 - float(ramp(t, c['m0'], c['m1'])))

    # ---- the night sky, behind everything
    _stars(fr, cam, t, c, C)

    # ---- the row, the pulse, the streak, the pour
    lampQ, lampE = _lamp_now(C, cam, t, glow) if c['po0'] < t < c['l0'] + 4.0 else (None, None)
    if t < c['po1']:
        _row(fr, cam, t, c, C, lampQ, lampE)
        _ghost(fr, cam, t, c, C)
    _thread_wick(fr, cam, t, c, C, glow)
    _seeker(fr, cam, t, c, C)

    # ---- the lamp, standing on lit ground
    if c['po1'] <= t < c['l0'] + 4.0:
        Q, e = lampQ, lampE
        if t > c['l0']:
            Q, k, er = motion.gather(Q, t, -100.0, -99.0, c['l0'], c['l0'] + 3.8, seed=41, spread=1.5, lift=(0.1, 0.45, 0.0))
            Q = Q + rand3(N_LAMP, 42) * (0.5 * (1.0 - k) ** 2)[:, None]
            e = e * er
        fr.points(cam, Q, LAMP_COL, energy=e, px=0.55)
    gk = float(ramp(t, c['po1'] - 1.5, c['po1'] + 2.0) * (1.0 - ramp(t, c['e0'], c['e1'])))
    if gk > 0:
        G = C['ground']
        d2 = (G['P'][:, 0] - FB[0]) ** 2 + (G['P'][:, 2] - FB[2]) ** 2
        lit = 0.04 + (0.75 * glow + 0.7 * float(ramp(t, c['m0'], c['m1']))) * np.exp(-d2 / 1.6)
        fr.points(cam, G['P'], Pal.ember, energy=1.5 * gk * lit * G['tw'], px=0.7)

    # ---- the flame, and what it becomes
    _flame(fr, cam, t, c, C)

    # ---- the stone
    if c['sn_in'] < t < c['sn_rel'] + 4.0:
        St = C['stone']
        Q, k, e = motion.gather(St['P'], t, c['sn_in'], c['sn_formed'], c['sn_rel'], c['sn_rel'] + 3.6,
                                seed=31, spread=1.5, wander=0.3, lift=(-0.25, 0.5, 0.0))
        if t > c['sn_rel']:
            Q = Q + rand3(N_STONE, 32) * (0.5 * (1.0 - k) ** 2)[:, None]
        L = shapes.lit(St['N'], cam.pos, St['P'], key=(0.7, 0.62, 0.4), amb=0.07, k_rim=0.8, k_key=1.6, rim_pow=2.6)
        fr.points(cam, Q, STONE_COL, energy=0.5 * L * e * St['tw'], px=0.55)

    # ---- words, over everything
    for i, name in enumerate(RELATIONS):
        ti = [c['resembles'], c['gives'], c['memory']][i]
        ui.label(fr, t, name, REL_X[i], REL_Y, ti + 0.2, max(c['gl'] + 2.0, ti + 2.5), size=common.LABEL, fade=1.0)
    _watches(fr, t, c)
    ui.quote(fr, t, NEITHER, c['neither'], c['neither_end'], cy=QUOTE_Y, size=common.TITLE, fade_in=1.8,
             fade_out=1.6, attribution=NEITHER_BY, attr_size=common.LABEL)
    return dict(dust=1.0 - 0.35 * float(pulse(t, c['st_a'], c['st_b'] + 2.0, 2.5, 2.5)))
