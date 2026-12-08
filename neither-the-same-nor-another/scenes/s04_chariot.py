"""4. The chariot.

The road dust streams past as we go back, and comes to rest. A king and a monk
gather, sitting face to face; the king wears a small crown. The monk's name
gathers in the air above him, is called only a name, and loosens; once it has
scattered, a small label is set under him, like the one under the king. The
single mote looks him over. Their dust becomes a chariot. The mote touches each
part as it is named and the part is lifted away, labelled, until the chariot
lies in pieces around an empty middle. All of them together: the parts light as
one and lean in. Something apart from them: the mote looks outside them. It
comes back to the middle, finds no chariot there, and goes on slowly circling
it. Then the parts come home, one word is set under the whole, and the monk
sits beside it with his own name under him in the same small letters. The two
names go as the verse comes, and the nun's credit comes with its first line.
The chariot is not an illusion: it rolls, the king rides in it, the monk stays
where he sat, and the word goes along underneath; on "The name still works"
his own name is under him again. Then the camera stops and the chariot rolls on
out of the frame, the king in it, leaving the empty road.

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
import os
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
NAME_FORM = 1.2                 # seconds it takes to form, so that it reads as the word "Nagasena" ends
PART_SIZE = 30                  # labels on the parts and under the things that have names
VERSE_Y = 666                   # centre of the four lines: below the picture, the credit ending above 80% of the height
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


# ---- the chariot itself. It is built in its own frame (axle along x, pole toward +z, origin at the
# middle of the axle, the road at y = GROUND) and stood on the road turned so that the camera sees it
# from the side and a little from in front: the near wheel an upright ellipse, the far wheel mostly
# behind the car and the near one, the pole running off to the right at right angles to the axle.
FACE_ON = 0.30                  # radians the pole is turned toward the camera from straight across the screen
PSI = EX_YAW + 0.5 * math.pi - FACE_ON
HEAD = np.array([math.sin(PSI), 0.0, math.cos(PSI)])        # the way the pole points, on the road
BACK_L = np.array([-math.sin(PSI), 0.0, math.cos(PSI)])     # the world's +z, in the chariot's frame
WHEEL_X = 0.80                  # the wheels stand this far either side of the middle of the axle
HW = 0.50                       # the car: half its width,
ZB, ZS, BULGE = -0.14, 0.28, 0.38   # its open back, where its sides meet the curved front, how far that bulges
FLOOR, RAIL, RAIL_MID = 0.10, 1.00, 0.55    # floor, top rail (a standing man's hips), middle rail
YOKE_Z = 2.75                   # the yoke, at the front end of the pole
FLAG_AT = (0.30, 0.584)         # the flag's short staff, in the far front of the car
FLAG_TOP = 1.80
GOAD_AT = np.array([-0.30, FLOOR + 0.02, 0.56])             # the goad stands in the near front corner,
GOAD_DIR = np.array([-0.07, math.cos(0.52), math.sin(0.52)])  # leaning forward about 30 degrees
GOAD_LEN = 1.42
KING_Z = 0.06                   # where the king stands in the car, and his size
KING_SCALE = 1.03
CROWN_E = 1.25                  # the king's crown: about as bright as his figure, in gold, not white
CROWN_POINTS = 5                # points standing on its band (from any side three or so are seen)
FAR_DIM = 0.40                  # the far wheel, further off, is a little dimmer even where nothing hides it


def _w(P):
    """Chariot frame -> world."""
    return core.rot_y(np.atleast_2d(np.asarray(P, dtype=np.float64)), PSI)


def _outline(y, n=64):
    """The rim of the car at height y: from the open back up the near side, round the curved front,
    and back down the far side."""
    a = np.linspace(0.0, math.pi, n)
    front = np.stack([-HW * np.cos(a), np.full(n, y), ZS + BULGE * np.sin(a)], 1)
    return np.vstack([[[-HW, y, ZB]], front, [[HW, y, ZB]]])


def _front_z(x):
    return ZS + BULGE * math.sqrt(max(0.0, 1.0 - (x / HW) ** 2))


def _pole_curve():
    return shapes.bezier((0, 0.02, -0.05), (0, 0.02, 1.0), (0, 0.30, 1.95), (0, 0.72, YOKE_Z))


def _build_chariot(density=2.4, seed=11):
    """The chariot as named parts, in its own frame: two wheels on one axle under the rear of the car,
    the pole running forward from the middle of the axle and rising to the yoke, a car with sides at a
    standing man's hips, a flag on a short staff and a goad in the front corners. (The reins are drawn
    each frame, see _reins.)"""
    S = shapes
    rng = np.random.default_rng(seed)
    d = density
    X, R = WHEEL_X, R_WHEEL
    parts = {}
    Pw = []
    for sx in (-1, 1):
        c = (sx * X, 0, 0)
        Pw.append(S.circle(c, R, int(2600 * d), rng, axis='x', tube=0.006))
        Pw.append(S.circle(c, R - 0.055, int(1700 * d), rng, axis='x', tube=0.005))
        Pw.append(S.circle(c, 0.085, int(500 * d), rng, axis='x', tube=0.006))
        Pw.append(S.circle((sx * (X + 0.05), 0, 0), 0.05, int(260 * d), rng, axis='x', tube=0.004))
    parts['wheels'] = np.vstack(Pw)
    Ps = []
    for sx in (-1, 1):
        for k in range(8):
            a = k * math.pi / 4 + 0.2
            Ps.append(S.line((sx * X, math.cos(a) * 0.085, math.sin(a) * 0.085),
                             (sx * X, math.cos(a) * (R - 0.055), math.sin(a) * (R - 0.055)), int(300 * d), rng, tube=0.005))
    parts['spokes'] = np.vstack(Ps)
    parts['axle'] = S.line((-X - 0.1, 0, 0), (X + 0.1, 0, 0), int(1500 * d), rng, tube=0.008)

    Pb = [S.polyline(_outline(RAIL), int(1500 * d), rng, tube=0.006),
          S.polyline(_outline(RAIL_MID), int(950 * d), rng, tube=0.005),
          S.polyline(_outline(FLOOR), int(900 * d), rng, tube=0.004),
          S.line((-HW, FLOOR, ZB), (HW, FLOOR, ZB), int(230 * d), rng, tube=0.004)]
    for xx in np.linspace(-HW, HW, 5)[1:-1]:            # floor boards, back to front
        zf = _front_z(xx)
        Pb.append(S.line((xx, FLOOR, ZB), (xx, FLOOR, zf), int(260 * d * (zf - ZB)), rng, tube=0.004))
    for zz in (ZS,):                                    # and across
        Pb.append(S.line((-HW, FLOOR, zz), (HW, FLOOR, zz), int(230 * d), rng, tube=0.004))
    posts = [(sx * HW, zz) for sx in (-1, 1) for zz in (ZB, ZS)]
    for k in range(1, 4):
        a = k * math.pi / 4
        posts.append((-HW * math.cos(a), ZS + BULGE * math.sin(a)))
    for (xx, zz) in posts:
        Pb.append(S.line((xx, FLOOR, zz), (xx, RAIL, zz), int(240 * d), rng, tube=0.004))
    parts['body'] = np.vstack(Pb)

    fx, fz = FLAG_AT
    Pf = [S.line((fx, FLOOR, fz), (fx, FLAG_TOP, fz), int(560 * d), rng, tube=0.004)]
    m = int(420 * d)
    r1, r2 = rng.random(m), rng.random(m)
    flip = r1 + r2 > 1.0
    r1[flip], r2[flip] = 1.0 - r1[flip], 1.0 - r2[flip]
    A = np.array([fx, FLAG_TOP, fz])
    B = np.array([fx, FLAG_TOP - 0.25, fz])
    Ct = np.array([fx, FLAG_TOP - 0.09, fz - 0.33])                   # the pennant flies back, over the car
    pen = A + r1[:, None] * (B - A) + r2[:, None] * (Ct - A)
    pen[:, 0] += 0.018 * np.sin(r2 * 9.0)
    Pf.append(pen)
    parts['flagstaff'] = np.vstack(Pf)
    pennant = np.concatenate([np.zeros(len(Pf[0])), r2])               # 0 at the staff, 1 at the tip

    parts['pole'] = S.polyline(_pole_curve(), int(1900 * d), rng, tube=0.008)
    Py = [S.line((-0.72, 0.74, YOKE_Z), (0.72, 0.74, YOKE_Z), int(900 * d), rng, tube=0.008)]
    for sx in (-1, 1):
        fork = S.bezier((sx * 0.3, 0.74, YOKE_Z), (sx * 0.3, 0.44, YOKE_Z + 0.02), (sx * 0.58, 0.44, YOKE_Z + 0.02),
                        (sx * 0.58, 0.74, YOKE_Z))
        Py.append(S.polyline(fork, int(420 * d), rng, tube=0.006))
    parts['yoke'] = np.vstack(Py)
    parts['goad'] = S.line(GOAD_AT, GOAD_AT + GOAD_DIR * GOAD_LEN, int(560 * d), rng, tube=0.004)

    nr = int(700 * d)                                   # the reins: where along each one, and a little jitter
    reins = dict(u=np.concatenate([(np.arange(nr) + rng.random(nr)) / nr] * 2),
                 side=np.repeat([-1.0, 1.0], nr), jit=rng.standard_normal((2 * nr, 3)) * 0.004)
    return parts, pennant, reins


# ---- the king: seated in the dialogue (the film's seated figure, a little broader in the shoulders),
# standing in the car at the end; both wear the same small crown, a narrow band with points on it
STAND_UP = 0.75                 # the standing figure is the seated one's upper body raised this much on legs
N_KING = 60000
_CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'build', 'cache')


def _standing_sdf(P):
    """A man standing, feet on y = 0, crown near 1.84, facing +z, the upper arms hanging and the
    forearms held forward with the hands together in front of him at the height of the elbows:
    a charioteer holding the reins. Broad in the shoulders."""
    from engine.shapes import sd_capsule, sd_capsule2, sd_ellipsoid, smin
    U = STAND_UP
    d = sd_ellipsoid(P, (0, 0.16 + U, 0.0), (0.19, 0.15, 0.135))                          # pelvis
    d = smin(d, sd_ellipsoid(P, (0, 0.45 + U, -0.015), (0.165, 0.27, 0.115)), 0.06)      # belly
    d = smin(d, sd_ellipsoid(P, (0, 0.645 + U, -0.01), (0.215, 0.15, 0.12)), 0.05)       # chest
    d = smin(d, sd_capsule(P, (-0.22, 0.74 + U, -0.015), (0.22, 0.74 + U, -0.015), 0.062), 0.04)    # shoulders
    for sx in (-1.0, 1.0):
        d = smin(d, sd_capsule2(P, (sx * 0.03, 0.835 + U, -0.02), (sx * 0.2, 0.755 + U, -0.02), 0.05, 0.045), 0.04)
    d = smin(d, sd_capsule2(P, (0, 0.78 + U, -0.012), (0, 0.885 + U, 0.004), 0.058, 0.05), 0.03)     # neck
    hy = 0.985 + U
    hd = sd_ellipsoid(P, (0, hy, 0.01), (0.097, 0.118, 0.11))
    hd = smin(hd, sd_ellipsoid(P, (0, hy - 0.062, 0.042), (0.072, 0.075, 0.076)), 0.03)
    hd = smin(hd, sd_ellipsoid(P, (0, hy - 0.02, 0.118), (0.016, 0.03, 0.022)), 0.018)
    hd = smin(hd, sd_ellipsoid(P, (0, hy + 0.02, 0.098), (0.06, 0.016, 0.02)), 0.02)
    d = smin(d, hd, 0.02)
    for sx in (-1.0, 1.0):
        sh = (sx * 0.255, 0.725 + U, -0.015)
        el = (sx * 0.285, 0.47 + U, 0.05)
        ha = (sx * 0.17, 0.52 + U, 0.34)
        d = smin(d, sd_capsule2(P, sh, el, 0.058, 0.047), 0.035)                         # upper arm
        d = smin(d, sd_capsule2(P, el, ha, 0.046, 0.036), 0.03)                          # forearm, held forward
        d = smin(d, sd_ellipsoid(P, (sx * 0.16, 0.525 + U, 0.385), (0.042, 0.045, 0.06)), 0.02)   # the hand on the rein
        hip = (sx * 0.1, 0.86, 0.0)
        kn = (sx * 0.11, 0.47, 0.035)
        an = (sx * 0.11, 0.075, -0.01)
        d = smin(d, sd_capsule2(P, hip, kn, 0.09, 0.062), 0.05)                          # thigh
        d = smin(d, sd_capsule2(P, kn, an, 0.058, 0.04), 0.03)                           # shin
        d = smin(d, sd_ellipsoid(P, (sx * 0.11, 0.035, 0.05), (0.045, 0.035, 0.105)), 0.02)   # foot
    return d


def _standing_cloud(n=N_KING, seed=9):
    """(P, N): the standing figure, sampled once and kept on disk like the seated one (sampling takes
    a few seconds; loading it, milliseconds)."""
    path = os.path.join(_CACHE, 's04_standing_v1_%d_%d.npz' % (n, seed))
    if os.path.exists(path):
        try:
            z = np.load(path)
            return z['P'].astype(np.float64), z['N'].astype(np.float64)
        except Exception:
            pass
    rng = np.random.default_rng(seed)
    P = shapes.sample_sdf(_standing_sdf, (-0.42, -0.01, -0.2), (0.42, 1.87, 0.5), n, rng, shell_frac=0.62)
    N = shapes.sdf_normals(_standing_sdf, P)
    try:
        os.makedirs(_CACHE, exist_ok=True)
        tmp = '%s.%d.tmp.npz' % (path[:-4], os.getpid())
        np.savez(tmp, P=P.astype(np.float32), N=N.astype(np.float32))
        os.replace(tmp, path)
    except OSError:
        pass
    return P, N


def _crown(hy, n, rng):
    """A small crown on a head whose centre is at height hy (figure units): a narrow band, a little lower
    in front, with CROWN_POINTS small points standing on it, one of them over the brow. (A plain ring
    of bright motes read on a phone as a halo.)"""
    nb = int(n * 0.58)
    a = (np.arange(nb) + rng.random(nb)) / nb * 2.0 * math.pi
    y = hy + 0.032 + rng.random(nb) * 0.018 - 0.012 * np.cos(a)
    nt = n - nb
    k = rng.integers(0, CROWN_POINTS, nt)
    h = 1.0 - np.sqrt(rng.random(nt))           # height up the point, spread evenly over its triangle
    w = (rng.random(nt) * 2.0 - 1.0) * (1.0 - h)
    at = k * (2.0 * math.pi / CROWN_POINTS) + w * 0.26
    yt = hy + 0.050 - 0.012 * np.cos(at) + h * 0.046
    a = np.concatenate([a, at])
    y = np.concatenate([y, yt])
    r = np.concatenate([np.ones(nb), 1.0 + 0.03 * h])      # the points lean out a very little
    P = np.stack([0.101 * r * np.sin(a), y, 0.012 + 0.114 * r * np.cos(a)], 1)
    P = P + rng.standard_normal((n, 3)) * 0.0025
    N = np.stack([np.sin(a), np.zeros(n), np.cos(a)], 1)
    return P, N


def _king_cloud(standing):
    """(P, N, tw, ring): the king's figure with his crown; ring marks the crown's motes."""
    key = 'king_stand' if standing else 'king_seat'
    if key in _C:
        return _C[key]
    rng = np.random.default_rng(31 if standing else 32)
    if standing:
        P, N = _standing_cloud()
        hy = 0.985 + STAND_UP
    else:
        P, N, _ = common.figure_cloud(N_FIG)
        P = P.copy()
        # a little broader in the shoulders than the monk
        w = smooth((P[:, 1] - 0.50) / 0.14) * (1.0 - smooth((P[:, 1] - 0.79) / 0.07))
        P[:, 0] *= 1.0 + 0.08 * w
        hy = 0.985
    Pc, Nc = _crown(hy, 1700, rng)
    P = np.vstack([P, Pc])
    N = np.vstack([N, Nc])
    n = len(P)
    tw = 0.55 + 0.9 * rng.random(n) ** 2
    ring = np.zeros(n, dtype=bool)
    ring[-len(Pc):] = True
    _C[key] = (P, N, tw, ring)
    return _C[key]


def _behind(Pl, cam_l):
    """0..1 for each point in the chariot's frame: how far it is hidden from the camera (at cam_l, same
    frame) behind the near wheel or the near side of the car. Used for the far wheel only."""
    v = Pl - cam_l[None, :]
    vx = np.where(np.abs(v[:, 0]) > 1e-6, v[:, 0], 1e-6)
    h = np.zeros(len(Pl))
    for xp in (-WHEEL_X, -HW):
        s = (xp - cam_l[0]) / vx
        ok = (s > 0.0) & (s < 1.0)
        qy = cam_l[1] + s * v[:, 1]
        qz = cam_l[2] + s * v[:, 2]
        if xp == -WHEEL_X:      # the near wheel: its spokes let some of it through
            r = np.sqrt(qy * qy + qz * qz)
            hk = 0.70 * (1.0 - smooth((r - R_WHEEL + 0.03) / 0.06))
        else:                   # the near side of the car, and its curved front
            zf = ZS + BULGE
            hk = (smooth((qy - FLOOR + 0.02) / 0.05) * (1.0 - smooth((qy - RAIL + 0.03) / 0.05))
                  * smooth((qz - ZB + 0.02) / 0.05) * (1.0 - smooth((qz - zf + 0.05) / 0.08)))
        h = np.maximum(h, np.where(ok, hk, 0.0))
    return h


def _hands():
    """The king's two hands, in the chariot's frame (see _standing_sdf)."""
    k = KING_SCALE
    return [np.array([sx * 0.16 * k, FLOOR + (0.525 + STAND_UP) * k, KING_Z + 0.40 * k]) for sx in (-1.0, 1.0)]


def _reins(R, hold):
    """The two reins, in the chariot's frame: from the yoke back over the front rail, where they lie
    while the car is empty, or up into the king's hands (hold = 1)."""
    u, sx = R['u'], R['side']
    hands = _hands()
    p3 = np.stack([sx * 0.44, np.full_like(u, 0.76), np.full_like(u, YOKE_Z)], 1)
    rest = np.stack([sx * 0.14, np.full_like(u, RAIL + 0.012), np.full_like(u, _front_z(0.14))], 1)
    held = np.where((sx < 0)[:, None], hands[0][None, :], hands[1][None, :])
    p0 = rest + (held - rest) * hold
    c1 = p0 + np.array([0.0, -0.22 + 0.08 * hold, 0.55])
    c1[:, 0] += sx * 0.04
    c2 = np.stack([sx * 0.34, np.full_like(u, 0.60), np.full_like(u, YOKE_Z - 0.75)], 1)
    w = u[:, None]
    P = ((1 - w) ** 3) * p0 + 3 * ((1 - w) ** 2) * w * c1 + 3 * (1 - w) * w * w * c2 + (w ** 3) * p3
    return P + R['jit']


# ---- the chariot in pieces: how far each part is lifted away (screen right, up), where its
# label is pinned (a point on the part, chariot coordinates) and where the label sits (px)
APART = dict(
    pole=dict(d=(0.62, -0.70), at=(0.0, 0.25, 1.58), lab=(44, 52)),
    axle=dict(d=(-0.15, -1.12), at=(-0.9, 0.0, 0.0), lab=(50, 30), turn=-0.7),
    wheels=dict(d=(-1.10, -0.38), d_far=(-0.62, -0.38), at=(-WHEEL_X, 0.0, -R_WHEEL), lab=(-44, 26)),
    body=dict(d=(-0.05, 0.80), at=(-HW, RAIL, ZB), lab=(26, -50)),
    flagstaff=dict(d=(-2.05, 0.30), at=(FLAG_AT[0], 1.25, FLAG_AT[1]), lab=(-46, 40)),
    yoke=dict(d=(0.05, 0.42), at=(-0.5, 0.74, YOKE_Z), lab=(40, 96), turn=-1.25),
    reins=dict(d=(1.0, 0.8, -1.2), at=(-0.27, 0.74, 1.62), lab=(40, -46)),
    goad=dict(d=(0.30, -0.25), at=tuple(GOAD_AT + GOAD_DIR * 1.1), lab=(48, -30)),
)
# (the yoke and the axle, which the camera sees end on, turn to show themselves while they stand apart)
SAID = 0.55                     # how much brighter the chariot, and then the monk, become in the verse
HOT = dict(wheels=0.8, spokes=0.8, body=0.9)    # the dense parts need less to stand out when named
LABEL_AFTER = dict(axle=1.3, reins=1.0, flagstaff=0.8, goad=0.6)   # seconds after its cue a part's label comes
                                # (others: 0.3; the reins' waits until they have lifted clear of the yoke)
LIFT = 2.0                      # seconds a part takes to be lifted away
LIFT_OF = dict(flagstaff=1.5, goad=1.4)     # (the two the voice leaves out go quicker, to be out before "All of them")
HOME = 1.7                      # and to come home
RETURN = dict(pole=0.53, body=0.8, axle=1.33, yoke=1.45, wheels=1.95, reins=1.7, flagstaff=2.0, goad=2.2)
                                # (after ch.word: the pole, axle and wheels on "pole", "axle", "wheels")
STIR = 0.10                     # "Because of ...": all the parts start for home by this much, at once
SQUEEZE = 0.27                  # "all of them together": how far the parts lean in
MID = _scr(0.10, 0.50)          # the empty middle, where the chariot stood
HOLD_R = 0.22                   # the mote goes on circling it this far out, while nothing else moves,
HOLD_RATE = 0.50                # this many radians a second
AWAY = _scr(3.62, -1.33)        # a place apart from all of them

# ---- framings (target, distance)
CH_TGT = _scr(0.82, 0.50)       # the whole chariot
CH_DIST = 7.5
EX_TGT = _scr(0.50, 0.36)       # the chariot in pieces
EX_DIST = 8.4
PAIR_TGT = _scr(0.0, 0.40)    # the monk and the chariot, side by side
PAIR_DIST = 8.1
VERSE_TGT = _scr(0.02, -0.81)  # the same two, in the upper half, above the verse
VERSE_DIST = 12.2
LEAVE_TGT = _scr(0.20, 0.40)    # the same two, from a little further off, as the chariot pulls away
LEAVE_DIST = 13.0               # (wide enough to hold the monk and the yoke inside the frame until the catch)
TRACK = 0.50                    # the camera goes with it only this much at first, so the monk stays in view
END_TGT = _scr(0.95, 0.50)      # then it catches the chariot up: the chariot rolling on
CATCH = 5.6                     # seconds the catching up takes
CATCH_AFTER = 4.3               # it begins this long after "The name still works", once his name has been read
END_DIST = 8.8
END_PAN = 0.8                   # how far right the camera drifts while it moves in (slower than the chariot)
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
EARLY = 1.6                     # how much brighter than usual the gathering dust is
FIG_FADE = 1.6                  # seconds the two who talked take to fade as they let go
ONSET = 0.45                    # seconds for gathering dust to come up after its cue
N_SPEECH = 260                  # motes in what one says to the other
SPEECH_FLIGHT = 3.2             # seconds they take to cross

# ---- the road
N_GROUND = 10100
BACK_V = 1.5                    # "go back": the road streams forward at this pace, slowing to rest
ROLL_V = 0.36                   # the chariot rolls at a walk, world units per second
ROLL_EASE = 2.0                 # seconds to come up to that pace
V_GO = 1.8                      # at the end it quickens to this pace, world units per second,
GO_EASE = 2.4                   # over this many seconds, and rolls out of the frame
STOP = 1.4                      # seconds the camera takes to come to rest as the chariot goes on
TRACK_LEN = 1.9                 # the wheel tracks fade out this far behind the wheels
N_TRACK = 1400                  # motes in each wheel track
N_KICK = 500                    # dust lifted behind each wheel
KICK_LIFE = 1.7
KICK_E = 10.0                   # bright enough to read as a puff behind each wheel on a phone

_C = {}


def _init():
    parts, pennant, reins = _build_chariot(density=2.4)
    ch = {}
    for i, name in enumerate(ORDER):
        if name == 'reins':
            L = _reins(reins, 0.0)
        else:
            L = parts[name]
        n = len(L)
        p = dict(L=L, P=_w(L))
        p['tw'] = 0.5 + 1.0 * rand(n, 40 + len(name)) ** 2
        a = APART['wheels' if name == 'spokes' else name]
        p['d'] = _scr(*a['d'])
        if 'd_far' in a:        # the two wheels part company: the near one goes further
            p['near'] = (L[:, 0] < 0)[:, None]
            p['d_far'] = _scr(*a['d_far'])
            p['far'] = (L[:, 0] > 0).astype(np.float64)
        p['at'] = _w(a['at'])[0]
        if 'turn' in a:
            p['turn'] = a['turn']
            p['pivot'] = p['P'].mean(0)
        ch[name] = p
    _C['ch'] = ch
    _C['pennant'] = pennant     # so that the pennant can ripple when the chariot rolls
    _C['reins'] = reins
    _C['name'] = None           # built on first use: its place depends on the camera
    rng = np.random.default_rng(77)
    # the road, laid out in the chariot's frame (x across, z along the pole) so that it can slide both
    # ways: along the world's z while we go back, and under the wheels while the chariot rolls
    g = np.stack([(rng.random(N_GROUND) * 2 - 1) * 9.0, np.full(N_GROUND, GROUND),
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
    c['m_in'] = min(c['king'] + 4.1, c['m_formed'] - 2.2)        # the monk on "a monk"
    c['k_label'] = c['king'] + 3.06             # "... named Milinda"
    c['m_says'] = c['name'] - 0.66              # "I am called"
    c['n_rel'] = c['onlyname'] + 2.34           # the name loosens after "No person is found"
    c['m_label'] = c['n_rel'] + 2.45            # the small label under him comes once the name above has
                                                # scattered, so that one form of his name is shown at a time
    c['look'] = c['onlyname'] + 1.32            # "No person is found here": the mote looks him over
    c['protest'] = c['onlyname'] + 4.94         # "The king protests."
    c['answers'] = c['howcome'] - 2.57          # "Nagasena answers with a question."
    c['f_rel'] = c['howcome'] + 0.9             # the two let go as the chariot gathers
    c['f_gone'] = c['howcome'] + 5.0

    # ---- the chariot and its parts
    c['c_in'] = c['howcome']
    c['c_formed'] = min(c['howcome'] + 4.48, c['parts'] - 0.4)    # formed as "... what the chariot is" ends
    tp = {}
    for i, k in enumerate(SPOKEN):
        tp[k] = cue('ch.' + k, c['parts'] + 0.35 + i * (c['together'] - 2.6 - c['parts']) / 5.0)
    gap = max(c['together'] - tp['reins'], 0.5)
    tp['flagstaff'] = tp['reins'] + min(0.45, 0.16 * gap)     # out and labelled before "All of them"
    tp['goad'] = tp['reins'] + min(0.85, 0.30 * gap)
    tp['spokes'] = tp['wheels']                 # the spokes stay in their wheels (the Pali list has none)
    c['part'] = tp
    c['first'] = min(tp.values())
    c['spread'] = tp['reins'] + 1.5             # the camera has widened by now
    c['home'] = {k: c['word'] + RETURN['wheels' if k == 'spokes' else k] for k in ORDER}
    c['lab_off'] = c['word'] + 1.95             # every part's label has gone by now, all of them together
    c['whole'] = c['word'] + 3.32               # "the word 'chariot'": everything is home, or nearly
    c['sees'] = c['word'] - 1.53                # "The king sees it."

    # ---- the word, and the monk beside it
    c['mb_in'] = c['word'] + 6.14               # "Just so, says Nagasena, with my name."
    c['mb_formed'] = c['mb_in'] + 2.8
    c['mb_label'] = c['word'] + 7.38            # "... Nagasena ..."
    # "He quotes a nun, Vajira": the two names stay under the two while the camera makes room for the verse,
    # and go just before it; her credit comes in with the verse's first line, so that it is first seen as
    # the credit under a quotation and never under the monk in place of his name
    c['cam_verse'] = c['verse'] - 5.4           # the camera makes room for the verse
    c['w_off'] = c['verse'] - 0.25              # the two names have gone before the verse and her credit come in
    c['by'] = c['verse']                        # her credit, with the first line
    c['v_times'] = [c['verse'], min(c['verse'] + 1.48, c['verse2'] - 0.4), c['verse2'], c['verse2'] + 2.1]
                                                # (line 2 on "the word 'chariot' is used", line 4 on "by convention")
    c['v_off'] = c['verse_end'] + 0.7           # the card has gone
    # the picture shows the verse's parallel: the chariot brightens as "the word 'chariot' is used" is spoken,
    # and settles; then the monk, the same way, on "by convention we say 'a being'"
    c['said'] = c['v_times'][1]
    c['being'] = c['v_times'][3]

    # ---- it rolls
    c['roll'] = c['verse_end']
    c['ride'] = c['carries']                    # the king gathers in the chariot
    c['ride_formed'] = c['carries'] + 2.6
    c['works'] = c['deeds'] + 4.55              # "The name still works."
    c['catch'] = c['works'] + CATCH_AFTER              # "It simply does not point ...": the camera begins to catch
                                                # the chariot up (the two stay in view through "The name still works")
    c['names_off'] = c['catch'] + 0.6           # the two names, set again on "The name still works", go together
    # after the last words the camera stops going along, and the chariot rolls on out of the frame to the
    # right, quickening, the king in it and its wheels turning; the empty road is left as the scene ends
    c['stop'] = c['works'] + 6.79               # just after "them": the camera comes to rest over STOP seconds
    c['go'] = c['works'] + 6.89                 # the chariot quickens from here
    return c


# --------------------------------------------------------------------------
# small pieces of timing, as functions of time so that the mote's trail can ask for them
# --------------------------------------------------------------------------
def _out(tt, c, name):
    """0 = the part is in its place, 1 = lifted away."""
    tp = c['part'][name]
    return float(ramp(tt, tp, tp + LIFT_OF.get(name, LIFT)) * (1.0 - ramp(tt, c['home'][name], c['home'][name] + HOME))
                 * (1.0 - STIR * ramp(tt, c['word'], c['word'] + 0.7)))


def _anchor(p, o):
    """Where a part's label is pinned, with the part lifted out by o."""
    a = p['at']
    if o > 0 and 'turn' in p:
        a = p['pivot'] + core.rot_y((a - p['pivot'])[None, :], p['turn'] * o)[0]
    return a + p['d'] * o


def _lean(tt, c):
    """Less than 1 while the parts lean in on "all of them together"."""
    return 1.0 - SQUEEZE * float(pulse(tt, c['together'] + 0.1, c['together'] + 2.83, 1.1, 1.3))   # lets go on "No"


def _smooth_int(x, span):
    """The integral from 0 to x of smooth(s / span) ds: the distance covered by something that eases
    from rest up to unit pace over `span` seconds."""
    if x <= 0:
        return 0.0
    if x < span:
        u = x / span
        return span * (u ** 3 - 0.5 * u ** 4)
    return x - 0.5 * span


def _rolled(t, c):
    """(distance the chariot has rolled, its pace as a fraction of the walking pace ROLL_V)."""
    x = t - c['roll']
    if x <= 0:
        return 0.0, 0.0
    d = ROLL_V * _smooth_int(x, ROLL_EASE)
    v = ROLL_V * float(smooth(x / ROLL_EASE))
    y = t - c['go']
    if y > 0:                   # at the end it quickens
        d += (V_GO - ROLL_V) * _smooth_int(y, GO_EASE)
        v += (V_GO - ROLL_V) * float(smooth(y / GO_EASE))
    return d, v / ROLL_V


def _came_back(t, c):
    """How far the road has streamed forward under us while going back."""
    a, b = c['back'], c['king'] + 1.4
    u = float(np.clip((t - a) / max(b - a, 1e-3), 0.0, 1.0))
    return BACK_V * (b - a) * (u - u ** 3 + 0.5 * u ** 4)


def _camera(t, T, c):
    tgt, dist, yaw = _cam_follow(t, c)
    s0 = c['stop']
    if t > s0:
        # the camera comes to rest on the road: its own movement over the road (going along with the
        # chariot, and catching it up) dies away over STOP seconds, while the chariot rolls on. The
        # chariot stays at the world's origin and the road slides under it, so a camera at rest on the
        # road is one that slides back with the road.
        s1 = min(t, s0 + STOP)
        ts = np.linspace(s0, s1, 49)
        G, D = [], []
        for tau in ts:
            g, d, _ = _cam_follow(tau, c)
            G.append(g + HEAD * _rolled(tau, c)[0])
            D.append(d)
        G, D = np.array(G), np.array(D)
        keep = 1.0 - ramp(0.5 * (ts[:-1] + ts[1:]), s0, s0 + STOP)
        tgt = G[0] + (keep[:, None] * np.diff(G, axis=0)).sum(0) - HEAD * _rolled(t, c)[0]
        dist = float(D[0] + (keep * np.diff(D)).sum())
    return Camera(pos=orbit(tgt, dist, yaw, PITCH), target=tgt, fov=30, aperture=0.016), yaw


def _cam_follow(t, c):
    """(target, distance, yaw) of the camera as it goes along with everything."""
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
        behind = LEAVE_TGT - HEAD * ((1.0 - TRACK) * _rolled(t, c)[0])
        tgt, dist = mix(tgt, mix(VERSE_TGT, behind, k_leave), k_wide), mix(dist, mix(VERSE_DIST, LEAVE_DIST, k_leave), k_wide)
        # it moves in and drifts right, more slowly than the chariot rolls (so on screen the chariot only ever
        # rolls right), until the monk has left the frame
        tgt, dist = tgt + R0 * (END_PAN * k_end), mix(dist, END_DIST, k_end)
    if k_talk > 0:
        d_talk = mix(TALK_DIST[0], TALK_DIST[1], float(smooth(t / max(c['howcome'], 1.0))))
        tgt, dist = mix(tgt, TALK_C + UP * TALK_UP, k_talk), mix(dist, d_talk, k_talk)
    return tgt, dist, yaw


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
            lift=(0.2, 0.5, 0.0), phase=0.0, king=None):
    """A figure of motes with its ground at `at`, facing the ground direction `face`: the seated
    figure, or the king (king = 'seated' or 'standing'), who wears a small crown."""
    if king is None:
        P, N, tw = common.figure_cloud(N_FIG)
        ring, chest_y, below = None, 0.6, None
    else:
        P, N, tw, ring = _king_cloud(king == 'standing')
        chest_y = 0.6 + (STAND_UP if king == 'standing' else 0.0)
        # standing in the car, he is seen dimly below its rail
        below = 0.42 + 0.58 * smooth((P[:, 1] - 0.80) / 0.12) if king == 'standing' else None
    b = motion.breathe(t + phase)
    chest = np.exp(-((P[:, 1] - chest_y) / 0.22) ** 2)
    P = P + N * (chest * 0.008 * b)[:, None]
    ang = math.atan2(face[0], face[2])
    Pr = core.rot_y(P, ang) * scale + at
    Nr = core.rot_y(N, ang)
    Q, k, e = motion.gather(Pr, t, t_in, t_formed, t_rel, t_gone, seed=seed, spread=1.6, lift=lift)
    e = e * (1.0 + EARLY * (1.0 - k)) * _onset(t, t_in, t_formed - t_in)   # the dust is seen from the start
    L = shapes.lit(Nr, cam.pos, Pr, key=(-0.4, 0.8, 0.6))
    en = 0.15 * (common.FIG_N / N_FIG) * tw * L * e * glow
    if ring is None:
        fr.points(cam, Q, col, energy=en, px=0.55)
        return
    if below is not None:
        en = en * below
    body = ~ring
    fr.points(cam, Q[body], col, energy=en[body], px=0.55)
    # the crown, in gold: only its near side is seen, the head hiding the far side (motes add up,
    # so an unhidden far side would close the band into a ring round the head)
    Qr = Q[ring]
    V = cam.pos[None, :] - Qr
    V /= np.linalg.norm(V, axis=1, keepdims=True)
    near = 0.04 + 0.96 * smooth(((Nr[ring] * V).sum(1) + 0.30) / 0.45)
    en_c = 0.15 * (common.FIG_N / N_FIG) * tw[ring] * e[ring] * glow * CROWN_E * near
    fr.points(cam, Qr, Pal.gold, energy=en_c, px=0.6)


def _feet(at, face, scale, r_now):
    """The two ends of the ground a seated figure covers, as the camera sees it (its lap
    reaches forward of where it sits)."""
    mid = np.asarray(at) + np.asarray(face) * (0.12 * scale)
    return [mid - r_now * (0.43 * scale), mid + r_now * (0.43 * scale)]


def _named(fr, cam, t, word, pts, t0, t1, fade=1.0, gain=1.0, foot=None, fade_out=None):
    """A word set under a thing: a fine bracket as wide as the thing, and the word in small
    capitals beneath it. pts: world points at the thing's two ends (or more). foot: the points
    it stands on, if those are not the same. fade_out: if given, it leaves over this long instead."""
    fo = fade if fade_out is None else fade_out
    k = float(ramp(t, t0, t0 + fade) * (1.0 - ramp(t, t1 - fo, t1))) * gain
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
    ui.label(fr, t, word, 0.5 * (x0 + x1), y, t0 - 10.0, t1 + 10.0, size=PART_SIZE, fade=1.0, gain=k)


def _road(fr, cam, t, c, rolled, pace, apartness, verse, gone=1.0, lag=None):
    """The ground: faint dust that slides under us when we travel, the two tracks the wheels
    leave, and the dust they lift. Laid out in the chariot's frame: the going back slides it along
    the world's z, the rolling along the pole. gone: how much of the tracks and the dust kicked up
    is left as the scene ends. lag: how far the camera has been left behind the chariot once it stops
    going along (the pool of light on the road stays with the camera, not with the chariot)."""
    C = _C
    k_in = float(ramp(t, c['back'], c['back'] + 1.6))
    if k_in <= 0:
        return
    g = C['ground'].copy()
    g[:, 0] = g[:, 0] + _came_back(t, c) * BACK_L[0]
    g[:, 2] = g[:, 2] + _came_back(t, c) * BACK_L[2] - rolled
    g[:, 0] = (g[:, 0] + 9.0) % 18.0 - 9.0
    g[:, 2] = (g[:, 2] + 9.0) % 18.0 - 9.0
    edge = np.clip((9.0 - np.maximum(np.abs(g[:, 0]), np.abs(g[:, 2]))) / 1.5, 0.0, 1.0)   # no popping where it wraps
    g = _w(g)
    lx, lz = (0.0, 0.0) if lag is None else (float(lag[0]), float(lag[2]))
    fall = np.exp(-((g[:, 0] - lx) ** 2 + (g[:, 2] - 0.8 - lz) ** 2) / 24.0)
    travelling = float(1.0 - ramp(t, c['king'] - 1.0, c['king'] + 2.5))
    gk = k_in * (1.0 + 1.3 * travelling) * (1.0 - 0.7 * apartness) * (1.0 - 0.45 * verse)
    fr.points(cam, g, mix(Pal.ember, Pal.gold, 0.3), energy=1.15 * gk * fall * edge * C['ground_tw'], px=0.7)
    s = rolled                  # how far the wheels have gone
    if s <= 0 or gone <= 0:
        return
    # the tracks: laid where the wheels have been, left behind with the road, and fading out a little way
    # behind the wheels (long lines would read as rules drawn across the frame). A mote is laid again at
    # the wheel once the road has carried it a full span behind, long after it has faded.
    u, j, tw = C['track']
    span = ROLL_V * 26.0
    zw = u * span                                  # where on the road each mote is first laid
    laid = zw < s
    if laid.any():
        back = (s - zw[laid]) % span
        e = 1.5 * gone * tw[laid] * (1.0 - smooth(back / TRACK_LEN)) * ramp(back, 0.0, 0.12)
        for sx in (-1.0, 1.0):
            P = np.stack([sx * WHEEL_X + 0.02 * j[laid], np.full(back.shape, GROUND + 0.004), -back], 1)
            fr.points(cam, _w(P), mix(Pal.gold, Pal.bone, 0.25), energy=e, px=0.6)
    # the dust behind each wheel
    ph, d, tw = C['kick']
    age = (t / KICK_LIFE + ph) % 1.0
    a = age * KICK_LIFE
    born = t - a > c['roll'] + 0.3
    e = min(pace, 1.0) * gone * tw * (1.0 - age) ** 2 * ramp(a, 0.0, 0.1) * born
    v = ROLL_V * max(pace, 1.0) if pace > 0 else ROLL_V
    for sx in (-1.0, 1.0):
        P = np.stack([sx * WHEEL_X + 0.05 * d[:, 0] * (0.3 + a),
                      GROUND + 0.02 + (0.16 + 0.07 * d[:, 1]) * a - 0.07 * a * a,
                      -0.12 - v * a * (0.82 + 0.1 * d[:, 2])], 1)
        fr.points(cam, _w(P), mix(Pal.ember, Pal.gold, 0.6), energy=KICK_E * e, px=0.8)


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
    stops.append((c['together'] + 1.11, None, MID + UP * 0.05))     # in the middle as "together?" ends
    stops.append((c['apart'] + 1.31, None, AWAY))                   # out there as "... from them?" ends
    stops.append((c['nochariot'] + 1.4, None, MID))
    stops.sort(key=lambda s: s[0])
    ts = np.array([s[0] for s in stops])
    t_away, t_mid = c['apart'] + 1.31, c['nochariot'] + 1.4

    def at(i, tt):
        _, k, p = stops[i]
        if k is None:
            return p
        return _anchor(ch[k], _out(tt, c, k) * _lean(tt, c))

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
        elif tt > t_mid:                          # it circles the place where a chariot ought to be; then,
            # through "So what did you come in?", the pause and "The king sees it", it goes on circling
            # there, slower and closer in, and comes to rest in the middle as the parts start for home
            # (it slows from just before "So")
            x = tt - t_mid
            a = 1.25 * x - (1.25 - HOLD_RATE) * _smooth_int(x - 2.14, 2.5)
            r = 0.36 * float(smooth(x / 1.4) * (1.0 - (1.0 - HOLD_R / 0.36) * smooth((x - 2.14) / 1.9))
                             * (1.0 - smooth((tt - c['word']) / 1.6)))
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
    theta = rolled / R_WHEEL
    apartness = float(ramp(t, c['first'], c['spread']) * (1.0 - ramp(t, c['word'], c['word'] + 3.6)))
    verse = float(pulse(t, c['cam_verse'], c['verse_end'] + 2.5, 3.0, 2.5))
    tail = 1.0 - float(ramp(t, T - 1.2, T - 0.13))     # the chariot and the king have gone as the scene ends

    lag = cam.target - _cam_follow(t, c)[0] if t > c['stop'] else None
    _road(fr, cam, t, c, rolled, pace, apartness, verse, gone=tail, lag=lag)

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
        # (the monk's glow falls from "is found here"; the king's from "murder")
        says_m = float(pulse(t, c['m_says'], c['onlyname'] + 3.39, 0.7, 1.4) + pulse(t, c['answers'], c['f_rel'] + 1.0, 0.7, 1.2))
        says_k = float(pulse(t, c['protest'], c['protest'] + 6.4, 0.7, 1.4))
        let_go = 1.0 - float(ramp(t, c['f_rel'], c['f_rel'] + FIG_FADE))   # they fade before they drift far
        if t > c['m_in']:
            _person(fr, cam, t, monk_at, monk_face, FIG_SCALE, Pal.gold * 1.1, c['m_in'], c['m_formed'],
                    c['f_rel'], c['f_gone'], seed=4, glow=(0.88 + 0.34 * says_m) * let_go, lift=(0.5, 0.3, 0.3),
                    phase=2.0)
        if t > c['k_in']:
            _person(fr, cam, t, king_at, king_face, FIG_SCALE, Pal.ember, c['k_in'], c['k_formed'],
                    c['f_rel'], c['f_gone'], seed=3, glow=(0.88 + 0.34 * says_k) * let_go, lift=(-0.5, 0.3, 0.3),
                    king='seated')
        _named(fr, cam, t, KING, _feet(king_at, king_face, FIG_SCALE, r_now), c['k_label'], c['f_rel'] + 1.0)
        _named(fr, cam, t, NAME, _feet(monk_at, monk_face, FIG_SCALE, r_now), c['m_label'], c['f_rel'] + 1.0,
               fade=0.9, fade_out=1.0)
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
        _speech(fr, cam, t, mouth_k, chest_m, c['protest'] + 0.1, c['protest'] + 5.48,     # until "murder" ends
                mix(Pal.ember, Pal.bone, 0.35), 51, sk)
        _speech(fr, cam, t, mouth_m, chest_k, c['answers'], c['f_rel'], mix(Pal.gold, Pal.bone, 0.35), 54, sk)
        # "No person is found here": the single mote looks him over
        sg = float(pulse(t, c['look'], c['look'] + 4.66, 0.5, 1.3))     # gone as "The king protests" ends
        if sg > 0:
            motion.draw_seeker(fr, cam, _seek_person(c, monk_at, monk_face, f_t), t, common.SEEK_COL,
                               energy=70.0, px=2.6, gain=sg)

    # ---- the chariot
    if t > c['c_in']:
        all_hot = 0.55 * float(pulse(t, c['together'] + 0.05, c['together'] + 2.63, 0.6, 1.2))   # dims on "No"
        named_hot = 0.35 * float(pulse(t, c['whole'], c['whole'] + 2.6, 0.5, 1.6))
        said = SAID * float(pulse(t, c['said'], c['said'] + 3.0, 0.6, 1.4))     # "the word 'chariot' is used"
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
        cam_l = core.rot_y(cam.pos[None, :], -PSI)[0]             # the camera, in the chariot's frame
        hold = float(smoother((t - c['ride'] - 0.5) / max(c['ride_formed'] - c['ride'] - 0.3, 0.5)))  # into his hands
        for i, name in enumerate(ORDER):
            p = ch[name]
            P = p['P']
            if name in ('wheels', 'spokes') and theta:
                P = _w(motion.spin_x(p['L'], (0.0, 0.0, 0.0), theta))
            elif name == 'flagstaff' and pace > 0:                 # the pennant ripples as it goes
                u = C['pennant']
                L = p['L'].copy()
                pk = min(pace, 1.5)
                L[:, 0] += 0.035 * pk * u * np.sin(8.0 * u - 5.0 * t)
                L[:, 1] += 0.014 * pk * u * np.sin(6.0 * u - 4.0 * t + 1.0)
                P = _w(L)
            elif name == 'reins' and hold > 0:                      # the reins rise into the king's hands
                P = _w(_reins(C['reins'], hold))
            o = _out(t, c, name) * lean
            if o > 0 and 'turn' in p:                               # it turns to show itself while it stands apart
                P = p['pivot'] + core.rot_y(P - p['pivot'], p['turn'] * o)
            Q, k, e = motion.gather(P, t, c['c_in'], c['c_formed'], seed=20 + i, spread=C_SPREAD)
            if o > 0:
                if 'd_far' in p:
                    Q = Q + np.where(p['near'], p['d'][None, :], p['d_far'][None, :]) * o
                else:
                    Q = Q + p['d'] * o
            Q = Q + flow(Q * 3.0, t, speed=0.4, octaves=2, seed=1.0) * 0.006
            hot = max(hots[name], all_hot)
            others = top[-1] if hots[name] < top[-1] else top[-2]
            level = 0.52 * (1.0 + HOT.get(name, 1.5) * hot + named_hot + said + real) * (1.0 - 0.4 * others * (1.0 - hot))
            level *= (1.0 - 0.25 * verse * (1.0 - said / SAID)) * tail
            en = level * p['tw'] * e
            if 'far' in p:          # the far wheel is mostly hidden behind the car and the near wheel, and is
                together = 1.0 - min(1.0, 1.6 * o)              # seen clearly once it stands apart
                if together > 0:
                    f = p['far'] > 0
                    hid = _behind(core.rot_y(P[f], -PSI), cam_l)
                    vis = np.ones(len(P))
                    vis[f] = 1.0 - together * (1.0 - FAR_DIM * (1.0 - 0.9 * hid))
                    en = en * vis
            col = mix(Pal.gold, Pal.bone, 0.6 * hot + 0.3 * said / SAID)
            fr.points(cam, Q, col, energy=en, px=0.55)
            # its label, pinned to it while it stands apart
            if name in LABELS:
                tp = c['part'][name]
                # (the two the voice does not name wait until they have moved clear of the rest, and the
                # axle's waits until it has passed the pole: it is marked on its cue by lighting up)
                ui.label3d(fr, cam, t, LABELS[name], _anchor(p, o),
                           tp + LABEL_AFTER.get(name, 0.3), c['lab_off'],
                           offset=APART[name]['lab'], size=PART_SIZE, fade=0.8)

        # ---- the single mote goes looking
        sg = float(pulse(t, c['parts'], c['word'] + 2.4, 0.5, 2.0))
        if sg > 0:
            sees = 1.0 + 0.9 * float(pulse(t, c['sees'], c['sees'] + 1.7, 0.35, 1.2))
            motion.draw_seeker(fr, cam, _seek_chariot(c), t, common.SEEK_COL, energy=70.0 * sees, px=2.6, gain=sg)

        # ---- one word for the whole
        ends = _w([(sx * WHEEL_X, 0.0, sz * R_WHEEL) for sx in (-1, 1) for sz in (-1, 1)]
                  + [(-0.72, 0.74, YOKE_Z), (0.72, 0.74, YOKE_Z), (-HW, FLOOR, ZB), (HW, FLOOR, ZB)])
        foot = _w([(-WHEEL_X, GROUND, 0.0), (WHEEL_X, GROUND, 0.0)])
        _named(fr, cam, t, WORD, ends, c['whole'], c['w_off'], fade=1.0, foot=foot)
        _named(fr, cam, t, WORD, ends, c['works'], c['names_off'] + 0.4, fade=1.2, foot=foot)   # gone with his

    # ---- the monk, beside it; and the king, riding
    if t > c['mb_in']:
        at = MONK_AT - HEAD * rolled                                # he stays where he sat
        face = R0 * math.cos(0.55) + F0 * math.sin(0.55)
        being = SAID * float(pulse(t, c['being'], c['being'] + 3.0, 0.6, 1.4))     # "by convention we say 'a being'"
        kept = 0.40 * float(pulse(t, c['deeds'], c['deeds'] + 3.81, 0.6, 1.5))          # "the vows are still kept"
        _person(fr, cam, t, at, face, FIG_SCALE, Pal.gold * 1.1, c['mb_in'], c['mb_formed'], seed=5,
                glow=(0.88 + being + kept) * (1.0 - 0.2 * verse * (1.0 - being / SAID)), phase=2.0)
        _named(fr, cam, t, NAME, _feet(at, face, FIG_SCALE, r_now), c['mb_label'], c['w_off'], fade=1.0)
        # "The name still works": his name is set under him again, and has gone before he leaves the frame
        _named(fr, cam, t, NAME, _feet(at, face, FIG_SCALE, r_now), c['works'], c['names_off'], fade=0.8)
    if t > c['ride']:
        alive = 0.40 * float(pulse(t, c['deeds'] + 1.81, c['deeds'] + 4.94, 0.6, 1.5))  # "a killing is still a murder"
        _person(fr, cam, t, _w([0.0, FLOOR, KING_Z])[0], HEAD, KING_SCALE, Pal.ember, c['ride'], c['ride_formed'],
                seed=6, glow=(1.0 + alive) * tail, king='standing')

    # ---- the verse
    by_out = 1.0 - float(ramp(t, c['v_off'] - 1.3, c['v_off']))        # (it comes in with the first line, and goes with the card)
    ui.label(fr, t, VERSE_BY, 960, VERSE_Y + 1.5 * common.QUOTE_SMALL * 1.3 + 62 + common.QUOTE_SMALL * 0.35,
             c['by'], c['v_off'] + 10.0, size=common.LABEL, color=ui.ATTR_COL, fade=0.8, dim=0.33, gain=by_out)
    ui.quote(fr, t, VERSE, c['verse'], c['v_off'], cy=VERSE_Y, size=common.QUOTE_SMALL, times=c['v_times'],
             fade_in=0.8, fade_out=1.3)

    return dict(dust=1.0)
