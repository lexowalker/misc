"""This moment, which is everything: a watercolour infographic (second composition).

The message, top to bottom:
  1. This moment is everything, and almost all of it is out of sight.
     What appears (< 1% of 1% of ...) | What doesn't appear (> 99.999... %)
  2. Inside what appears, the smallest sliver, our thoughts and story, gets nearly all our attention.
  3. Meanwhile the unseen is quietly at work: planets move -> weather shifts -> moods change -> so does
     everything we do.
  4. It shapes what appears at least as much as what appears shapes itself (if it does at all).
  5. So why give our thoughts nearly all our attention?  Now what?

Run:  python3 paint.py [seed]   -> out/this-moment.png (2400 x 3400) and out/this-moment.jpg
"""
import math
import os
import sys
import numpy as np
from PIL import ImageFont
import cv2
from watercolor import Painting, bezier, fractal_noise, blur

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 11
# animation: animate.py sets MOMENT_T (0..1, one loop) for each frame; a still is t = 0
T = float(os.environ.get('MOMENT_T', '0'))
TAU = 2 * math.pi * T
FRAME_OUT = os.environ.get('MOMENT_OUT')
AR = np.random.default_rng(SEED + 999)      # phases for moving things, kept apart from the painting's own dice
wave = lambda ph, k=1: math.sin(k * TAU + ph)


def reseed(k):
    """Fix the painting's dice at a checkpoint, so that whatever moves before it cannot shift the
    brushwork after it: every frame of the animation then shares the same still paint."""
    global R
    P.rng = R = np.random.default_rng(SEED * 1000 + k)

W, H = 2400, 3400
CX = W / 2
P = Painting(W, H, seed=SEED)
R = P.rng
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)


def font(name, size, var=None):
    f = ImageFont.truetype(os.path.join(HERE, 'fonts', name), int(size))
    if var:
        f.set_variation_by_name(var)
    return f


# one family, two postures: upright roman capitals name things, italic reads
serif_it = lambda s: font('CormorantItalic.ttf', s, 'Light Italic')
serif_it_m = lambda s: font('CormorantItalic.ttf', s, 'Italic')
serif_it_md = lambda s: font('CormorantItalic.ttf', s, 'Medium Italic')
roman = lambda s, w='Medium': font('Cormorant.ttf', s, w)


def fit(maker, text, size, maxw):
    f = maker(size)
    while f.getlength(text) > maxw and size > 20:
        size -= 2
        f = maker(size)
    return f


ROSE_PALE, ROSE, ROSE_DEEP = '#efc9bd', '#dc9a8c', '#c06a5e'
CRIMSON, OXBLOOD, MAROON = '#9e2a22', '#5e1714', '#4d1216'
OCHRE, GOLD = '#e3b46a', '#f2d59a'
SAGE, TEAL, INDIGO, VIOLET, SEPIA = '#9fb39a', '#5f8a8b', '#5a5a82', '#8c7a98', '#3b2219'


# ------------------------------------------------------------------------------ helpers
def ellipse(cx, cy, rx, ry, n=48, rot=0.0):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    x, y = rx * np.cos(t), ry * np.sin(t)
    c, s = math.cos(rot), math.sin(rot)
    return np.c_[cx + x * c - y * s, cy + x * s + y * c]


def arc(cx, cy, r, a0, a1, n=300, ry=None):
    t = np.linspace(math.radians(a0), math.radians(a1), n)
    return np.c_[cx + r * np.cos(t), cy + (ry or r) * np.sin(t)]


def arrowhead(tip, direction, size, color, density=0.9, pen=False):
    d = np.asarray(direction, np.float32)
    d /= np.linalg.norm(d)
    n = np.array([-d[1], d[0]])
    tip = np.asarray(tip, np.float32)
    for sgn in (-1, 1):
        base = tip - d * size + n * size * 0.62 * sgn
        mid = tip - d * size * 0.45 + n * size * 0.22 * sgn
        path = bezier([base, mid, mid, tip], 60)
        if pen:
            P.pen(path, 3.6)
        else:
            P.brush(path, size * 0.32, color, density, taper=(0.05, 0.55), wobble=0.1)


def inkring(cx, cy, a, b, rot, color, width, density=0.8, gaps=2):
    start = R.uniform(0, 360)
    sweeps = np.diff(np.sort(np.r_[0, R.uniform(0.15, 0.85, gaps - 1), 1])) * 360
    ang = start
    for sw in sweeps:
        a0, a1 = ang + R.uniform(-6, 10), ang + sw - R.uniform(4, 16)
        t = np.radians(np.linspace(a0, a1, max(20, int(abs(a1 - a0) * 3))))
        x, y = a * np.cos(t), b * np.sin(t)
        c, s_ = math.cos(rot), math.sin(rot)
        P.brush(np.c_[cx + x * c - y * s_, cy + x * s_ + y * c], width * R.uniform(0.8, 1.3), color, density,
                taper=(0.2, 0.25), wobble=0.4, layers=10, gran=0.3)
        ang += sw


def clipped_wash(mask_fn, *args, **kw):
    """A wash that stays inside a region (painted with masking fluid round it)."""
    out = P.wash(*args, ret=True, **kw)
    if out is None:
        return
    D, x0, y0 = out
    h, w = D.shape
    yy, xx = np.mgrid[y0:y0 + h, x0:x0 + w].astype(np.float32)
    P.apply(D * mask_fn(xx, yy), args[1], x0, y0)


def column(x, w, top, bottom, color, density, mask_fn=None):
    pts = np.array([[x - w / 2, top], [x + w / 2, top], [x + w / 2, bottom], [x - w / 2, bottom]], np.float32)
    span = bottom - top
    mist = lambda X, Y: np.clip((Y - top) / (span * 0.75), 0, 1) ** 1.6
    kw = dict(layers=16, var=0.01, var_profile=[0.004, 0.004, 0.012, 0.012], base_depth=4, layer_depth=2,
              edge=1.6, gran=0.5)
    if mask_fn is None:
        P.wash(pts, color, density, fade=mist, **kw)
    else:
        clipped_wash(lambda X, Y: mask_fn(X, Y), pts, color, density, fade=mist, **kw)


def figure(fx, fy, sc, flip=1, reach_to=None):
    c = np.array([[-6, -118], [18, -112], [44, -84], [58, -40], [60, -10], [42, 0], [-30, 0], [-40, -30],
                  [-34, -80], [-22, -106]], np.float32) * [flip * sc, sc] + [fx, fy]
    P.wash(c, '#6b2a2a', 0.95, layers=26, var=0.03, edge=2.4, gran=0.6)
    P.wash(c * 0.98 + [fx * 0.02 + 6 * flip, fy * 0.02 + 4], CRIMSON, 0.22, layers=10, var=0.02)
    for lx in (-6, 18):
        P.pen(np.array([[fx + flip * lx * sc, fy], [fx + flip * (lx - 2) * sc, fy + 5 * sc]]), 2.2 * sc)
    P.wash(ellipse(fx + flip * 22 * sc, fy - 124 * sc, 19 * sc, 17 * sc, 24, 0.5 * flip), '#e9cdb8', 0.9,
           layers=12, var=0.03)
    hair = np.array([[2, -136], [30, -148], [42, -128], [18, -122], [2, -124]], np.float32) * [flip * sc, sc]
    P.wash(hair + [fx, fy], TEAL, 0.95, layers=14, var=0.04, edge=2)
    P.wash(ellipse(fx + flip * 16 * sc, fy - 150 * sc, 12 * sc, 9 * sc, 20), TEAL, 0.9, layers=10, var=0.05)
    if reach_to is not None:
        sh = np.array([fx + flip * 34 * sc, fy - 90 * sc])
        tx, ty = reach_to
        P.pen(bezier([sh, sh + [flip * 26 * sc, 20 * sc], [tx - flip * 30 * sc, ty + 10 * sc], [tx, ty]], 60),
              2.6 * sc / 1.5, amount=0.9)


def bloom(bx, by, sc):
    """The flower of thought: small, red, lit up by being looked at."""
    sh = 62 * sc
    P.soft(bx + 4, by - sh - 8, 120 * sc, 100 * sc, GOLD, 0.6)
    P.soft(bx + 4, by - sh - 8, 70 * sc, 60 * sc, OCHRE, 0.5)
    P.pen(bezier([[bx, by], [bx - 3 * sc, by - 25 * sc], [bx + 6 * sc, by - 40 * sc], [bx + 4, by - sh]], 40),
          1.9 * sc)
    P.wash(ellipse(bx - 14 * sc, by - 22 * sc, 13 * sc, 5 * sc, 16, -0.5), SAGE, 0.9, layers=10, var=0.04)
    base = np.array([bx + 4, by - sh])
    for (ang, l, col) in [(-120, 30, CRIMSON), (-70, 34, ROSE_DEEP), (-160, 24, CRIMSON), (-30, 26, CRIMSON),
                          (-95, 22, '#c33b2c')]:
        th = math.radians(ang)
        l *= sc
        tip = base + [math.cos(th) * l, math.sin(th) * l]
        mid = (tip + base) / 2
        nn = np.array([-math.sin(th), math.cos(th)]) * l * 0.32
        P.wash(np.array([base, mid + nn, tip, mid - nn]), col, 0.95, layers=12, var=0.03, edge=2)
    return base


def arch_poly(cx, top, half, bottom, n=120):
    t = np.linspace(math.pi, 2 * math.pi, n)
    cy = top + half
    top_arc = np.c_[cx + half * np.cos(t), cy + half * np.sin(t)]
    return np.vstack([top_arc, [[cx + half, bottom], [cx - half, bottom]]]), cy


def arch_mask(cx, top, half, bottom, soft=3.0):
    cy = top + half
    inside_rect = np.minimum(np.minimum(XX - (cx - half), (cx + half) - XX), bottom - YY)
    d_circ = half - np.sqrt((XX - cx) ** 2 + (YY - cy) ** 2)
    m = np.where(YY < cy, np.minimum(d_circ, bottom - YY), inside_rect)
    return np.clip(m / soft, 0, 1)


def arch_fn(cx, top, half, bottom, inset=6):
    cy = top + half

    def f(X, Y):
        d_circ = half - inset - np.sqrt((X - cx) ** 2 + (Y - cy) ** 2)
        rect = np.minimum(np.minimum(X - (cx - half + inset), (cx + half - inset) - X), bottom - inset - Y)
        m = np.where(Y < cy, np.minimum(d_circ, bottom - inset - Y), rect)
        return np.clip(m / 3, 0, 1)
    return f


# ============================================================================== 1. paper & air
sky = np.clip((YY - 300) / 2800, 0, 1) ** 1.2
P.apply((0.08 + 0.26 * sky) * (0.65 + 0.7 * P.mottle), ROSE_PALE)
P.apply(0.10 * np.clip((YY - 2000) / 1300, 0, 1) * (0.5 + P.mottle), VIOLET)
del sky
P.soft(CX, 250, 950, 230, GOLD, 0.22)
for i in range(8):
    P.soft(R.uniform(150, 2250), R.uniform(1300, 2900), R.uniform(250, 480), R.uniform(250, 480),
           [ROSE, GOLD, ROSE_PALE, VIOLET][i % 4], R.uniform(0.08, 0.18))

# the forest of the unseen, mirrored about the centre line
for dx, w, top, col, d in [(1150, 90, -40, CRIMSON, 0.7), (1040, 30, 260, ROSE_DEEP, 0.35),
                           (860, 140, 700, ROSE_PALE, 0.25), (690, 90, 500, ROSE_PALE, 0.22),
                           (420, 110, 1300, ROSE, 0.22), (190, 70, 1500, ROSE_PALE, 0.2)]:
    for sgn in (-1, 1):
        edge = dx >= 1100
        column(CX + sgn * (dx + (0 if edge else R.uniform(-15, 15))), w * (1 if edge else R.uniform(0.85, 1.15)),
               top + (0 if edge else R.uniform(-60, 60)), 3030, col, d * (1 if edge else R.uniform(0.9, 1.1)))

# ============================================================================== 2. the moment (hero)
MX, MY, MR = CX, 905, 395
inside = lambda X, Y: np.clip((MR - 4 - np.sqrt((X - MX) ** 2 + (Y - MY) ** 2)) / 4, 0, 1)
dm = np.sqrt((XX - MX) ** 2 + (YY - MY) ** 2)
disc = np.clip((MR - dm) / 4, 0, 1)
P.lift(disc, 0.6)
# the not-apparent fills the whole moment: deep layered glazes
field = disc * (0.55 + 0.6 * P.mottle) * (0.75 + 0.5 * np.clip((YY - (MY - MR)) / (2 * MR), 0, 1))
P.apply(field * 0.6, ROSE)
P.apply(disc * (0.2 + 0.6 * P.mottle) * 0.5, VIOLET)
P.apply(disc * np.exp(-(dm / (MR * 0.55)) ** 2) * (0.5 + 0.5 * P.mottle) * 0.35, GOLD)
P.apply(disc * (0.15 + 0.35 * P.mottle) * 0.6, CRIMSON)
del field
# pigments left to run into one another: marbled veils with no edge you could point to
bx0, by0, S = int(MX - MR), int(MY - MR), int(2 * MR)
n1 = fractal_noise(S, S, 170, SEED + 21, 4)
n2 = fractal_noise(S, S, 150, SEED + 22, 4)
n3 = fractal_noise(S, S, 210, SEED + 23, 4)
gy_, gx_ = np.mgrid[0:S, 0:S].astype(np.float32)
drift = 22                                  # the veils slowly turn over, and come back round
wx_ = gx_ + (n1 - 0.5) * 300 + drift * np.sin(TAU + gy_ / 140) + 14 * np.sin(2 * TAU + gx_ / 90)
wy_ = gy_ + (n2 - 0.5) * 300 + drift * np.cos(TAU + gx_ / 160) + 14 * np.cos(2 * TAU + gy_ / 110)
marble = cv2.remap(n3, wx_, wy_, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
marble2 = cv2.remap(n1, wx_ + (n3 - 0.5) * 160, wy_ - (n3 - 0.5) * 160, cv2.INTER_LINEAR,
                    borderMode=cv2.BORDER_REFLECT)
mk = inside(gx_ + bx0, gy_ + by0)
P.apply(mk * blur(np.clip(marble - 0.42, 0, None), 3) * 1.9, INDIGO, bx0, by0)
P.apply(mk * blur(np.clip(0.58 - marble, 0, None), 3) * 1.5, CRIMSON, bx0, by0)
P.apply(mk * np.clip(marble2 - 0.5, 0, None) * 1.2, VIOLET, bx0, by0)
vein = blur(np.exp(-((marble2 - 0.5) / 0.014) ** 2), 1.2)        # tide lines where two washes met
P.apply(mk * vein * 0.45, OXBLOOD, bx0, by0)
vein2 = blur(np.exp(-((marble - 0.62) / 0.01) ** 2), 1.0)
P.apply(mk * vein2 * 0.3, INDIGO, bx0, by0)
# salt blooms: pale starbursts where the pigment was pushed away
salt = np.zeros((S, S), np.float32)
for i in range(70):
    sx, sy = R.uniform(30, S - 30), R.uniform(30, S - 30)
    rr = R.uniform(3, 11)
    x0, y0 = int(sx - 3 * rr), int(sy - 3 * rr)
    ly, lx = np.mgrid[y0:y0 + int(6 * rr), x0:x0 + int(6 * rr)].astype(np.float32)
    ang, dist = np.arctan2(ly - sy, lx - sx), np.sqrt((lx - sx) ** 2 + (ly - sy) ** 2)
    star = np.exp(-(dist / (rr * (0.75 + 0.35 * np.cos(ang * R.integers(5, 9) + R.uniform(0, 6))))) ** 2)
    star *= 0.55 + 0.45 * (0.5 + 0.5 * wave(AR.uniform(0, 6.3), int(AR.integers(1, 3))))   # twinkle
    salt[y0:y0 + star.shape[0], x0:x0 + star.shape[1]] = np.maximum(salt[y0:y0 + star.shape[0],
                                                                         x0:x0 + star.shape[1]], star)
full = np.zeros((H, W), np.float32)
full[by0:by0 + S, bx0:bx0 + S] = salt * mk * 0.55
P.lift(full, 1.0)
del n1, n2, n3, gy_, gx_, wx_, wy_, marble, marble2, mk, vein, vein2, salt, full
# stars of the unseen: tiny lifted flecks across the field
for i in range(160):
    a, r_ = R.uniform(0, 2 * np.pi), MR * math.sqrt(R.uniform(0.02, 0.92))
    x, y = MX + r_ * math.cos(a), MY + r_ * math.sin(a)
    rr = R.uniform(1.0, 3.2)
    clipped_wash(inside, ellipse(x, y, rr, rr, 10), GOLD, R.uniform(0.2, 0.5) * (0.75 + 0.5 * (0.5 + 0.5 * wave(AR.uniform(0, 6.3)))), layers=4, var=0.05)
reseed(1)
# the apparent: one pinprick of lit paper at the centre
P.lift(np.clip((16 - dm) / 3, 0, 1), 1.0)
P.lift(np.exp(-(dm / (70 + 8 * wave(0))) ** 2) * (0.62 + 0.12 * wave(0)), 1.0)   # it breathes
P.soft(MX, MY, 40, 40, GOLD, 0.4, noise_amt=0.2)
P.wash(ellipse(MX, MY, 13, 13, 30), '#f3e2b8', 0.5, layers=16, var=0.02, edge=3)
del dm, disc
# the ensō: the moment's edge, one brush circle
t = np.linspace(math.radians(-80), math.radians(250), 700)
rr = (MR + 22) * (1 + 0.01 * np.sin(t * 3.1))
enso = np.c_[MX + rr * np.cos(t), MY + rr * np.sin(t)]
P.drybrush(enso, 58, OXBLOOD, density=0.85, bristles=34, dryness=0.3, taper=(0.03, 0.3), run_out=0.6)

# ============================================================================== 3. the two windows
WT, WB, WH = 1560, 2455, 370           # arch top, bottom, half-width
LX, RX = CX - 640, CX + 640
GY = WB - 115                          # the same horizon in both windows
for wx in (LX, RX):
    P.lift(arch_mask(wx, WT, WH, WB), 0.95)
    P.wash(arch_poly(wx, WT, WH, WB)[0], ROSE_PALE, 0.22, layers=12, var=0.01, wet=10, edge=0.4)
    fn = arch_fn(wx, WT, WH, WB)
    for i in range(3):
        clipped_wash(fn, ellipse(wx + R.uniform(-200, 200) + 40 * wave(i * 2.1 + wx), R.uniform(WT + 250, GY - 80) + 20 * wave(i * 1.3, 1), R.uniform(150, 260),
                                 R.uniform(70, 130), 40), [ROSE, VIOLET, GOLD][i], 0.16, layers=12, var=0.08, wet=22,
                     edge=0.3)
    reseed(2 + int(wx))
    gnd = np.array([[wx - WH - 20, GY + 10], [wx - 150, GY - 8], [wx, GY + 2], [wx + 160, GY - 10],
                    [wx + WH + 20, GY + 4], [wx + WH + 20, WB + 20], [wx - WH - 20, WB + 20]], np.float32)
    clipped_wash(fn, gnd, OXBLOOD, 0.9, layers=20, var=0.02, edge=1.6, gran=0.6)

# --- left window: what appears, magnified 10,000x -- and the speck inside it that holds our attention
DX, DY, DR = LX + 10, 1915, 268
dd = np.sqrt((XX - DX) ** 2 + (YY - DY) ** 2)
dmask = np.clip((DR - dd) / 3, 0, 1)
P.lift(dmask, 1.0)
P.apply(dmask * (0.35 + 0.3 * P.mottle), '#f6e3bf')
P.apply(dmask * np.exp(-(dd / (DR * 0.8)) ** 2) * 0.35, GOLD)
indisc = lambda X, Y: np.clip((DR - 5 - np.sqrt((X - DX) ** 2 + (Y - DY) ** 2)) / 3, 0, 1)
# faint things that appear: a horizon, a sun, a bird, a sound
clipped_wash(indisc, np.array([[DX - DR, DY + 120], [DX - 120, DY + 70], [DX + 40, DY + 110], [DX + 160, DY + 60],
                               [DX + DR, DY + 100], [DX + DR, DY + DR], [DX - DR, DY + DR]], np.float32),
             SAGE, 0.45, layers=16, var=0.02, edge=1.4)
P.wash(ellipse(DX - 185, DY - 140, 30, 30, 24), OCHRE, 0.5, layers=12, var=0.05)
for bx, by in [(DX + 115, DY - 195), (DX + 160, DY - 170)]:
    P.pen(bezier([[bx - 16, by - 6], [bx - 8, by - 10], [bx - 4, by - 4], [bx, by], [bx + 4, by - 4], [bx + 8, by - 10],
                  [bx + 16, by - 6]], 30), 2.2, amount=0.55)
for k in range(3):
    P.pen(arc(DX - 190, DY + 10, 22 + k * 16, -40, 40, 60), 2.0, amount=0.4)
# the speck: our thoughts and story -- about as small in here as what appears is in the whole moment
SPX, SPY = DX + 75, DY - 25
P.lift(np.exp(-(((XX - SPX) ** 2 + (YY - SPY) ** 2) / 900)) * 0.5, 1.0)
P.soft(SPX, SPY, 38, 38, OCHRE, 0.4, noise_amt=0.2)          # lit up by being looked at
# a little tangle of red thread: a story looping back on itself
tt = np.linspace(0, 2 * np.pi * 2, 1400)
wob = 1 + 0.18 * np.sin(7 * tt + 0.4 + TAU) + 0.08 * tt / (4 * np.pi)
knot = np.c_[SPX + 6.2 * wob * (np.sin(tt) + 2 * np.sin(2 * tt)) + 3 * np.sin(3.5 * tt),
             SPY + 6.2 * wob * (np.cos(tt) - 2 * np.cos(2 * tt)) + 3 * np.cos(2.5 * tt)]
P.pen(knot, 0.95, layer='ink2', amount=0.95, jitter=0.2)
P.pen(bezier([knot[-1], knot[-1] + [10, 4], knot[-1] + [14, 16], knot[-1] + [24, 20]], 30), 0.95, layer='ink2',
      amount=0.9)   # a loose end
reseed(3)
del dd, dmask
P.drybrush(arc(DX, DY, DR + 4, 0, 361, 600), 9, OCHRE, density=0.7, bristles=8, dryness=0.25, taper=(0, 0),
           run_out=0.1)
# the one who attends, and the beam of attention fixed on the speck
FXl = LX - 250
figure(FXl, GY + 2, 0.95, 1)
eye = np.array([FXl + 30, GY - 124 * 0.95])
v = np.array([SPX, SPY]) - eye
nv = np.array([-v[1], v[0]]) / np.linalg.norm(v)
beam = np.array([eye + nv * 6, eye - nv * 6, [SPX, SPY] - nv * 30, [SPX, SPY] + nv * 30])
P.wash(beam, GOLD, 0.6 * (0.88 + 0.12 * wave(1.0, 2)), layers=14, var=0.01, wet=5, edge=0.6)
P.wash(beam, OCHRE, 0.25, layers=8, var=0.01, wet=2, edge=0.3)

reseed(4)
# --- right window: a few threads of everything else at work
rin = arch_fn(RX, WT, WH, WB)
# the web: countless connections, never acknowledged (kept to the gaps between the named threads)
KX, KY, KA, KB = RX - 150, 1722, 92, 36
SXr, SYr = RX - 185, 1875
CXr, CYr = RX + 120, 2040
FXr = RX - 10
keep_out = [(RX - 240, 1560, RX + 200, 1680), (KX - KA - 15, KY - 55, RX + 340, KY + 55),
            (SXr - 115, SYr - 80, SXr + 420, SYr + 85), (CXr - 430, CYr - 75, CXr + 150, CYr + 110),
            (FXr - 80, GY - 230, FXr + 340, GY + 20), (RX - 330, GY - 70, RX - 120, GY + 20)]
free = lambda x, y: all(not (x0 - 14 < x < x1 + 14 and y0 - 14 < y < y1 + 14) for x0, y0, x1, y1 in keep_out)
pts = []
tries = 0
while len(pts) < 90 and tries < 20000:
    tries += 1
    x, y = R.uniform(RX - WH + 20, RX + WH - 20), R.uniform(WT + 20, GY - 10)
    if rin(np.array([x]), np.array([y]))[0] > 0.9 and free(x, y):
        pts.append((x, y))
pts = np.array(pts)
for i, p in enumerate(pts):
    d = np.linalg.norm(pts - p, axis=1)
    for j in np.argsort(d)[1:3]:
        if d[j] > 130 or not all(free(*(p + (pts[j] - p) * f)) for f in np.linspace(0, 1, 9)):
            continue
        P.brush(np.array([p, pts[j]]), 1.5, ROSE_DEEP, 0.22, taper=(0.1, 0.1), wobble=0.2, layers=4, gran=0.2)
    P.wash(ellipse(p[0], p[1], 2.4, 2.4, 10), OCHRE, 0.45, layers=4, var=0.05)
# the mathematics beneath: an orbit and the law that draws it
kf = math.sqrt(KA * KA - KB * KB)
t = np.linspace(0, 2 * np.pi, 200)
P.pen(np.c_[KX + KA * np.cos(t), KY + KB * np.sin(t)], 2.2, amount=0.8, jitter=0.4)
P.wash(ellipse(KX - kf, KY, 7, 7, 16), OCHRE, 0.9, layers=8, var=0.04)
P.wash(ellipse(KX + kf, KY, 3, 3, 12), SEPIA, 0.6, layers=6, var=0.04)
Mk = math.radians(120) + TAU                  # mean anomaly: one orbit per loop
E_ = Mk
for _ in range(30):
    E_ = Mk + 0.6 * math.sin(E_)              # Kepler's equation; quicker as it swings past the sun
ppos = (KX - KA * math.cos(E_), KY - KB * math.sin(E_))
P.wash(ellipse(ppos[0], ppos[1], 6, 6, 14), TEAL, 0.9, layers=8, var=0.04)
P.pen(np.array([[KX - kf, KY], ppos]), 1.6, amount=0.7, dash=(8, 6))
reseed(5)
# planets turn, seasons change
SXr, SYr = RX - 185, 1875
P.soft(SXr, SYr, 110, 80, GOLD, 0.4)
P.wash(ellipse(SXr, SYr, 30, 30, 30), OCHRE, 0.9, layers=24, var=0.05, edge=1.6)
tilt = math.radians(-14)
for a, ang, col, pr in [(60, 210 + 720 * T, TEAL, 8), (95, 330 + 360 * T, INDIGO, 11)]:
    inkring(SXr, SYr, a, a * 0.4, tilt, '#4a2a22', 2.8, 0.75, 2)
    th_ = math.radians(ang)
    x, y = a * math.cos(th_), a * 0.4 * math.sin(th_)
    P.wash(ellipse(SXr + x * math.cos(tilt) - y * math.sin(tilt), SYr + x * math.sin(tilt) + y * math.cos(tilt),
                   pr, pr, 20), col, 0.85, layers=16, var=0.05, edge=1.8)
reseed(6)
# weather shifts
CXr, CYr = RX + 120, 2040
th = np.linspace(0, 2 * np.pi, 100, endpoint=False)
bump = 1 + 0.22 * np.abs(np.sin(th * 3.5)) * (np.sin(th) < 0)
cloud = np.c_[CXr + 115 * np.cos(th) * bump, CYr + np.where(np.sin(th) < 0, 58, 24) * np.sin(th) * bump]
P.soft(CXr, CYr, 145, 75, '#a9a3b8', 0.3)
P.wash(cloud, '#8f8aa0', 0.5, layers=22, var=0.03, wet=3, edge=1.2, gran=0.5)
for i in range(9):
    x = CXr + R.uniform(-90, 90)
    fall = ((2 * T + i * 0.37) % 1) * 26        # each streak slides down, then begins again
    y1_ = CYr + R.uniform(48, 72)
    P.brush(np.array([[x + fall * 0.14, CYr + 20 + fall], [x - 10 + fall * 0.14, y1_ + fall]]), R.uniform(2.5, 4), INDIGO,
            R.uniform(0.25, 0.5), taper=(0.05, 0.85), wobble=0.3, gran=0.6)
reseed(7)
# moods follow, and so does everything we do
FXr = RX - 10
figure(FXr, GY + 2, 1.0, -1)
sp = [[FXr - 22 + (2 + 3.6 * u) * math.cos(u - TAU), GY - 175 + (2 + 3.6 * u) * math.sin(u - TAU) * 0.8]
      for u in np.linspace(0, 4.2 * np.pi, 200)]
P.brush(np.array(sp), 4, CRIMSON, 0.8, taper=(0.02, 0.35), wobble=0.2)
for i, a in enumerate(55 + ((np.arange(6) + T) % 6) / 5 * 275):      # ripples lifted out of the ground, spreading
    t = np.radians(np.linspace(0, 180, 220))
    ring = np.c_[FXr + 10 + a * np.cos(t), GY + 30 + a * 0.13 * np.sin(t)]
    k_ = (a - 55) / 55
    poly = P.stroke_poly(ring, max(1.5, 7 - k_ * 0.7), (0.15, 0.15), 0.35)
    x0, y0, x1, y1 = P._bbox(poly, 4)
    m = np.zeros((H, W), np.float32)
    m[y0:y1, x0:x1] = P._fill([poly], (y1 - y0, x1 - x0), x0, y0) * (0.85 - k_ * 0.1) * min(1, (a - 55) / 30 + 0.15)
    m *= rin(XX, YY)
    P.lift(m, 1.0)
    P.apply(m * 0.35, GOLD)
    del m
reseed(8)
for x, kind in [(RX - 300, 'house'), (RX - 235, 'tree'), (RX - 150, 'house')]:
    y = GY - 4
    if kind == 'house':
        P.wash(np.array([[x - 15, y], [x + 15, y], [x + 15, y - 20], [x, y - 36], [x - 15, y - 20]]), CRIMSON,
               0.85, layers=10, var=0.02)
    else:
        P.pen(np.array([[x, y], [x, y - 26]]), 2.6)
        P.wash(ellipse(x, y - 38, 16, 20, 16), SAGE, 0.9, layers=10, var=0.06)
reseed(9)
# the chain, softly: law -> planets -> weather -> mood
for a_, b_ in [((KX - 40, KY + 45), (SXr + 20, SYr - 52)), ((SXr + 70, SYr + 38), (CXr - 130, CYr - 22)),
               ((CXr - 70, CYr + 100), (FXr - 2, GY - 236))]:
    path = bezier([a_, [a_[0] + 30, (a_[1] + b_[1]) / 2 + 12], [b_[0] - 25, (a_[1] + b_[1]) / 2], b_], 50)
    P.pen(path, 2.2, amount=0.7, dash=(12, 9), dash_phase=21 * 3 * T)
    arrowhead(path[-1], path[-1] - path[-6], 17, SEPIA, pen=True)

reseed(10)
for wx in (LX, RX):
    P.drybrush(arch_poly(wx, WT, WH, WB)[0][list(range(120)) + [120, 121, 0]], 12, OXBLOOD, density=0.75,
               bristles=9, dryness=0.25, taper=(0, 0), run_out=0.1)

reseed(11)
# --- the great arrow between them: the unseen moves us
ay = 2030
big = bezier([[RX - WH - 20, ay + 40], [CX + 140, ay - 130], [CX - 140, ay - 130], [LX + WH + 24, ay + 40]], 200)
P.wash(P.stroke_poly(big, 110, (0.1, 0.3), 0.1), ROSE, 0.25, layers=10, var=0.01, base_depth=1, layer_depth=1,
       wet=10, edge=0.6)
P.drybrush(big, 60, CRIMSON, density=0.95, bristles=32, dryness=0.2, taper=(0.05, 0.3), run_out=0.2)
arrowhead(big[-1] + [-2, 2], big[-1] - big[-14], 66, CRIMSON, 0.95)
if 'MOMENT_T' in os.environ:                  # in the moving version, light runs along it: the unseen moving us
    for k_ in range(2):
        gp = big[int(((T * 2 + k_ * 0.5) % 1) * (len(big) - 1))]
        P.lift(np.exp(-(((XX - gp[0]) / 34) ** 2 + ((YY - gp[1]) / 34) ** 2)) * 0.55, 1.0)

reseed(12)
# --- from the moment down to the two windows: mirrored dashed paths
for sgn in (-1, 1):
    start = (MX, MY + 20) if sgn < 0 else (MX + 215, MY + 12)
    end = (CX + sgn * 640, 1345)
    path = bezier([start, [start[0] + sgn * 40, start[1] + 150], [end[0] - sgn * 120, end[1] - 110], end], 120)
    P.pen(path, 2.2, amount=0.7, jitter=0.6, dash=(14, 10), dash_phase=24 * 4 * T)
    arrowhead(path[-1], path[-1] - path[-6], 22, SEPIA, pen=True)

reseed(13)
# ============================================================================== 4. the ground
gx_ = np.linspace(-20, W + 20, 80)
gpath = np.c_[gx_, 3050 - 55 * np.exp(-((gx_ - 150) / 420) ** 2) - 55 * np.exp(-((gx_ - 2250) / 420) ** 2)
              + 8 * np.sin(gx_ / 140) + R.normal(0, 2.5, 80)]
ground_y = lambda x: float(np.interp(x, gpath[:, 0], gpath[:, 1]))
for (cx, cy, rx, ry_, col, d) in [(300, 3000, 620, 200, ROSE_PALE, 0.4), (2100, 3000, 620, 200, ROSE_PALE, 0.4)]:
    pts = ellipse(cx, cy, rx, ry_, 60)
    pts = np.vstack([pts[pts[:, 1] <= cy + 5], [[cx + rx, 3080], [cx - rx, 3080]]])
    P.wash(pts, col, d, layers=22, var=0.025, edge=1.4, gran=0.3)
calm = np.exp(-(((XX - CX) / 1150) ** 2 + ((YY - 2860) / 135) ** 2))   # a quiet lighter wash behind the question
P.lift(calm * 0.6, 1.0)
del calm
lowx = np.linspace(W + 20, -20, 120)
lower = np.c_[lowx, [ground_y(x) + 95 + 14 * math.sin(x / 57) + R.normal(0, 5) for x in lowx]]
P.wash(np.vstack([gpath, lower]), OXBLOOD, 0.95, layers=26, var=0.012, edge=1.5, gran=0.7)
P.wash(np.vstack([gpath + [0, 70], [[W + 20, H + 20], [-20, H + 20]]]), SAGE, 0.5, layers=24, var=0.01,
       edge=1.0, gran=0.7, mottle=0.45, fade=lambda X, Y: np.clip(1.15 - (Y - 3100) / 420, 0.3, 1))
for i in range(7):
    P.soft(R.uniform(100, 2300), R.uniform(3200, 3380), R.uniform(200, 380), R.uniform(60, 110),
           [TEAL, SAGE, GOLD, '#7c9a86'][i % 4], R.uniform(0.1, 0.22))
P.drybrush(np.c_[np.linspace(-20, W + 20, 200), [ground_y(x) + 100 for x in np.linspace(-20, W + 20, 200)]], 40,
           OXBLOOD, density=0.45, bristles=26, dryness=0.55, taper=(0, 0), run_out=0.0)
P.soft(CX, 3270, 700, 130, GOLD, 0.22)
for cxg in list(R.uniform(0, W, 14)) + [50, 160, 2240, 2350]:
    quiet = 0.4 if 500 < cxg < 1900 else 1.0
    for k in range(int(R.integers(4, 11))):
        x = cxg + R.normal(0, 22)
        y = ground_y(x) + R.uniform(2, 16)
        l = R.uniform(10, 70) * quiet
        lean = R.uniform(-0.6, 0.6) * l
        P.brush(bezier([[x, y], [x + lean * 0.1, y - l * 0.5], [x + lean * 0.6, y - l * 0.85], [x + lean, y - l]],
                       30), R.uniform(3, 6), MAROON, R.uniform(0.6, 0.9), taper=(0.0, 0.85), wobble=0.15, layers=8)
for i in range(22):
    x = R.uniform(40, W - 40)
    P.wash(ellipse(x, ground_y(x) + R.uniform(-28, 0), R.uniform(4, 8), R.uniform(4, 8), 14),
           ['#c33b2c', CRIMSON, ROSE_DEEP][i % 3], 0.9, layers=8, var=0.08)

reseed(14)
# ============================================================================== 5. words
# The plate's type system: roman capitals NAME, italic READS, crimson marks every QUANTITY.
DISPLAY = roman(100)                     # the title, in capitals
LEAD = serif_it_m(80)                    # the line under the title
NAME = roman(42, 'SemiBold')             # names of regions and figures, tracked capitals
READ = serif_it_m(60)                    # commentary set on open paper
QTY, QTY_S = serif_it_md(80), serif_it_md(60)   # quantities, always crimson
LEGEND = serif_it_md(48)                 # small engraved legends, in and beside the pictures
APP = roman(40)                          # plate furniture: PLATE / FIG numbers
LEAD_L = 56                              # one leading for every legend
READ_L = 70                              # and one for the reading voice
SEP = dict(layer='ink', amount=0.95)
RED = dict(layer='ink2', amount=0.95)


def name(xy, s, anchor='ms', tracking=3):
    P.text(xy, s.upper(), NAME, anchor=anchor, tracking=tracking, **SEP)


def app(xy, s, anchor='ms'):
    P.text(xy, s, APP, anchor=anchor, tracking=8, layer='ink', amount=0.7)


def hairline(x0, x1, y, **kw):
    P.pen(np.array([[x0, y], [x1, y]]), 2.0, jitter=0.25, **(kw or dict(amount=0.55)))


# head
app((CX, 118), 'PLATE I.')
hairline(930, 1065, 106)
hairline(1335, 1470, 106)
P.text((CX, 262), 'THIS MOMENT IS EVERYTHING', DISPLAY, anchor='ms', tracking=12, **SEP)
P.text((CX, 372), 'and almost all of it is out of sight.', LEAD, anchor='ms', layer='ink', amount=0.92)

# fig. I: the moment's two parts, mirrored about the centre (flush to x 737 and x 1663)
for (x, anc, h_, s1, s2, pct) in [
        (737, 'rs', 'What appears', 'what we see, hear,', 'feel and think', 'less than 1% of 1%'),
        (1663, 'ls', "What doesn\u2019t appear", 'everything else that', 'makes up this moment', 'more than 99.99%')]:
    name((x, 790), h_, anc, tracking=2)
    P.text((x, 862), s1, READ, anchor=anc, layer='ink', amount=0.92)
    P.text((x, 862 + READ_L), s2, READ, anchor=anc, layer='ink', amount=0.92)
    P.text((x, 1030), pct, QTY, anchor=anc, **RED)
for sgn, end in [(-1, (MX - 22, MY)), (1, (MX + 215, MY))]:
    x0 = 761 if sgn < 0 else 1639
    P.pen(bezier([[x0, 848], [x0 - sgn * 120, 863], [end[0] + sgn * 140, end[1] + 25], end], 80), 2.4, amount=0.85)
    P.wash(ellipse(end[0], end[1], 4.5, 4.5, 12), SEPIA, 0.9, layers=4, var=0.02)
# notes beside the dashed paths, mirrored outside them
LG = dict(layer='ink', amount=0.9)


def split_line(x, y, parts, anchor='m'):
    """One line set in several voices (e.g. a crimson quantity inside an ink sentence)."""
    widths = [f.getlength(t) for t, f, _ in parts]
    x0 = x - sum(widths) / 2 if anchor == 'm' else (x - sum(widths) if anchor == 'r' else x)
    for (t, f, kw), w_ in zip(parts, widths):
        P.text((x0, y), t, f, anchor='ls', **kw)
        x0 += w_


P.text((560, 1194), 'magnify the pinprick', LEGEND, anchor='rs', **LG)
split_line(560, 1194 + LEAD_L + 4, [('by ', LEGEND, LG), ('10,000\u00d7', QTY_S, RED)], anchor='r')
P.text((1840, 1194), 'pull on a few', LEGEND, anchor='ls', **LG)
P.text((1840, 1194 + LEAD_L), 'of its threads', LEGEND, anchor='ls', **LG)
# the figure row: one baseline for all three
for x, f in [(LX, 'FIG. II.'), (RX, 'FIG. III.')]:
    app((x, 1400), f)
app((CX, 1380), 'FIG. I.')                # a touch higher: it captions the circle above, not a window below
name((CX, 1450), 'This moment')
name((LX, 1470), 'Inside what appears')
name((RX, 1470), "Inside what doesn\u2019t appear")

# fig. II legends
P.text((SPX - 40, SPY - 40 - LEAD_L), 'thoughts', LEGEND, anchor='rs', **LG)
P.text((SPX - 40, SPY - 40), 'and story', LEGEND, anchor='rs', **LG)
P.pen(bezier([[SPX - 32, SPY - 58], [SPX - 4, SPY - 70], [SPX + 4, SPY - 44], [SPX - 2, SPY - 24]], 40), 1.8,
      amount=0.8)
arrowhead((SPX - 2, SPY - 23), (-0.15, 1), 9, SEPIA, pen=True)
P.text((DX + 84, DY + 162), 'what appears', LEGEND, anchor='ms', layer='ink', amount=0.88)
P.text_on_path(np.array([eye + v * 0.30, eye + v * 0.80]), 'attention', LEGEND, offset=12, align='center',
               layer='ink', amount=0.9)
# fig. III legends
P.text((RX, 1662), 'F = G m\u2081m\u2082 / r\u00b2', READ, anchor='ms', layer='ink', amount=0.92)
LE = 1802                                # one left edge for the legends of fig. III
for y, t_ in [(1730, 'the mathematics'), (1730 + LEAD_L, 'beneath it all'), (1856, 'planets turn,'),
              (1856 + LEAD_L, 'seasons change')]:
    P.text((LE, y), t_, LEGEND, anchor='ls', **LG)
P.text((1790, 2054), 'weather shifts', LEGEND, anchor='rs', **LG)
for k, t_ in enumerate(['moods follow,', 'and so does', 'everything we do']):
    P.text((FXr + 44, 2172 + k * LEAD_L), t_, LEGEND, anchor='ls', **LG)

# the great arrow
P.text((CX, 1880), 'moves us,', READ, anchor='ms', layer='ink', amount=0.92)
P.text((CX, 2150), 'moment to moment,', READ, anchor='ms', layer='ink', amount=0.92)
P.text((CX, 2150 + READ_L), 'season to season', READ, anchor='ms', layer='ink', amount=0.92)

# captions under the windows, aligned across the page
RD = dict(layer='ink', amount=0.92)
for x, nm, q, rest, aside in [(LX, 'our thoughts and story', 'less than 1% of 1%', ' of what appears',
                               'yet we trust them as cause and truth'),
                              (RX, 'countless connections', 'more than 99.99%', ' of this moment',
                               'yet we barely acknowledge them')]:
    P.text((x, 2536), nm, READ, anchor='ms', **RD)
    split_line(x, 2536 + READ_L, [(q, QTY_S, RED), (rest, READ, RD)])
    P.text((x, 2670), aside, LEGEND, anchor='ms', **LG)

# the turn: an ink asterism, then the reading
P.text((CX, 2724), '\u2042', roman(44), anchor='mm', layer='ink', amount=0.7)     # an asterism: three stars
hairline(1033, 1168, 2724)
hairline(1232, 1367, 2724)
split_line(CX, 2796, [('More than 99.99%', QTY_S, RED),
                      (' of this moment is unseen, and any of it could be moving us.', READ, RD)])
P.text((CX, 2796 + READ_L), 'Yet the part we trust as the cause, and as the truth, is our thoughts:', READ, anchor='ms',
       layer='ink', amount=0.92)
P.text((CX, 2954), 'less than a millionth of a percent of it.', QTY, anchor='ms', **RED)
P.text((CX, 3300), 'Now what?', serif_it(150), anchor='ms', **SEP)

P.finish_ink(SEPIA, CRIMSON)
if FRAME_OUT:
    P.save(FRAME_OUT)
else:
    im = P.save(os.path.join(OUT, 'this-moment.png'))
    im.convert('RGB').save(os.path.join(OUT, 'this-moment.jpg'), quality=92)
print('done', SEED)
