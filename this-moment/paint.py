"""This moment, which is everything: a watercolour infographic.

Run:  python3 paint.py            -> out/this-moment.png (2400 x 3400)
"""
import math
import os
import sys
import numpy as np
from PIL import ImageFont
from watercolor import Painting, bezier, resample, normals, fractal_noise, blur

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')
os.makedirs(OUT, exist_ok=True)
SEED = int(sys.argv[1]) if len(sys.argv) > 1 else 11

W, H = 2400, 3400
P = Painting(W, H, seed=SEED)
R = P.rng


def font(name, size, var=None):
    f = ImageFont.truetype(os.path.join(HERE, 'fonts', name), size)
    if var:
        f.set_variation_by_name(var)
    return f


serif_it = lambda s, v='Light Italic': font('CormorantItalic.ttf', s, v)
serif = lambda s, v='Light': font('Cormorant.ttf', s, v)
hand = lambda s, v='Regular': font('Caveat.ttf', s, v)

# palette (warm rose / crimson forest light, sage ground, a little indigo for the sky's machinery)
ROSE_PALE = '#efc9bd'
ROSE = '#dc9a8c'
ROSE_DEEP = '#c06a5e'
CRIMSON = '#9e2a22'
OXBLOOD = '#5e1714'
OCHRE = '#e3b46a'
GOLD = '#f2d59a'
SAGE = '#9fb39a'
TEAL = '#5f8a8b'
INDIGO = '#5a5a82'
VIOLET = '#8c7a98'
SEPIA = '#3b2219'


def ellipse(cx, cy, rx, ry, n=48, rot=0.0):
    t = np.linspace(0, 2 * np.pi, n, endpoint=False)
    x, y = rx * np.cos(t), ry * np.sin(t)
    c, s = math.cos(rot), math.sin(rot)
    return np.c_[cx + x * c - y * s, cy + x * s + y * c]


def arc(cx, cy, r, a0, a1, n=300, ry=None):
    t = np.linspace(math.radians(a0), math.radians(a1), n)
    return np.c_[cx + r * np.cos(t), cy + (ry or r) * np.sin(t)]


def inkring(cx, cy, a, b, rot, color, width, density=0.8, gaps=2):
    """A ring painted in a few overlapping brush arcs, never quite closed: not a perfect ellipse."""
    start = R.uniform(0, 360)
    sweeps = np.diff(np.sort(np.r_[0, R.uniform(0.15, 0.85, gaps - 1), 1])) * 360
    ang = start
    for sw in sweeps:
        a0 = ang + R.uniform(-6, 10)
        a1 = ang + sw - R.uniform(4, 16)
        t = np.radians(np.linspace(a0, a1, max(20, int(abs(a1 - a0) * 3))))
        rr = 1 + 0.012 * np.sin(t * R.uniform(2, 4) + R.uniform(0, 6))
        x, y = a * rr * np.cos(t), b * rr * np.sin(t)
        c, s_ = math.cos(rot), math.sin(rot)
        P.brush(np.c_[cx + x * c - y * s_, cy + x * s_ + y * c], width * R.uniform(0.8, 1.3), color, density,
                taper=(0.2, 0.25), wobble=0.4, layers=10, gran=0.3)
        ang += sw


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
            P.pen(path, 4.2)
        else:
            P.brush(path, size * 0.32, color, density, taper=(0.05, 0.55), wobble=0.1)


# =====================================================================================
# 1. THE GROUND OF EVERYTHING: wet-in-wet atmosphere over the whole sheet
# =====================================================================================
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
sky = np.clip((yy - 200) / 2600, 0, 1) ** 1.2
D = (0.10 + 0.32 * sky) * (0.65 + 0.7 * P.mottle)
P.apply(D, ROSE_PALE)
P.apply(0.16 * np.exp(-((xx - 1750) ** 2 + (yy - 1150) ** 2) / (2 * 700 ** 2)) * (0.6 + 0.8 * P.mottle), GOLD)
P.apply(0.10 * np.clip((yy - 1800) / 1400, 0, 1) * (0.5 + P.mottle), VIOLET)
del yy, xx, D

P.soft(W / 2, 290, 900, 220, GOLD, 0.22)
for i in range(9):  # drifting blooms of colour, the unseen weather of the page
    cx, cy = R.uniform(200, 2200), R.uniform(700, 2800)
    P.soft(cx, cy, R.uniform(250, 520), R.uniform(250, 520), [ROSE, GOLD, ROSE_PALE, VIOLET][i % 4],
           density=R.uniform(0.10, 0.22))


# a forest of tall columns, the not-apparent standing all around and mostly lost in mist
def column(x, w, top, bottom, color, density, lean=0.0):
    pts = np.array([[x - w / 2, top], [x + w / 2 + lean, top], [x + w / 2 + lean * 0.2, bottom],
                    [x - w / 2 + lean * 0.2, bottom]], np.float32)
    span = bottom - top
    mist = lambda X, Y: np.clip((Y - top) / (span * 0.75), 0, 1) ** 1.6
    vp = [0.004, 0.004, 0.012, 0.012]
    P.wash(pts, color, density, layers=16, var=0.01, var_profile=vp, base_depth=4, layer_depth=2,
           edge=1.6, gran=0.5, fade=mist)


for x in [260, 520, 980, 1330, 1900, 2010]:
    column(x + R.uniform(-60, 60), R.uniform(60, 190), R.uniform(500, 900), 3020, ROSE_PALE, R.uniform(0.18, 0.3))
for x in [400, 1220, 2080]:
    column(x + R.uniform(-40, 40), R.uniform(90, 170), R.uniform(900, 1300), 3020, ROSE, R.uniform(0.2, 0.3))
column(2265, 120, -40, 3020, CRIMSON, 0.85)
column(1010, 120, 1150, 3020, ROSE, 0.38)
column(1295, 48, 1350, 3020, ROSE_DEEP, 0.42)
column(262, 44, 300, 3020, CRIMSON, 0.45)
column(70, 60, 120, 3020, ROSE_DEEP, 0.55)

# rolling hills behind the ground
for (cx, cy, rx, ry, col, d) in [(500, 2960, 760, 260, ROSE_PALE, 0.45), (1500, 2990, 900, 230, '#e8c4a8', 0.5),
                                 (2150, 2950, 520, 220, ROSE, 0.30), (950, 3010, 520, 150, '#d8b49e', 0.4)]:
    pts = ellipse(cx, cy, rx, ry, 60)
    pts = pts[pts[:, 1] <= cy + 5]
    pts = np.vstack([pts, [[cx + rx, 3060], [cx - rx, 3060]]])
    P.wash(pts, col, d, layers=24, var=0.025, edge=1.4, gran=0.3)

# =====================================================================================
# 2. THE ENSO: "this moment, which is everything", one brush circle holding the whole page
# =====================================================================================
cx, cy, r = 1200, 1880, 1050
t = np.linspace(math.radians(-28), math.radians(250), 900)
rr = r * (1 + 0.012 * np.sin(t * 3.1) + np.linspace(0, -0.03, len(t)))
enso = np.c_[cx + rr * np.cos(t), cy + rr * 1.0 * np.sin(t)]
P.wash(P.stroke_poly(enso, 150, (0.05, 0.3), 0.15), GOLD, 0.15, layers=10, var=0.008, base_depth=1,
       layer_depth=1, wet=14, edge=0.6)
P.drybrush(enso, 96, ROSE_DEEP, density=0.24, bristles=46, dryness=0.40, taper=(0.03, 0.35), run_out=0.7)

# =====================================================================================
# 3. THE EXAMPLES: a cascade down the right side of the not-apparent
#    celestial motion -> weather -> psychology -> everything downstream of psychology
# =====================================================================================
# -- celestial motion
SX, SY = 1700, 1080
P.soft(SX, SY, 260, 220, GOLD, 0.35)
P.wash(ellipse(SX, SY, 66, 66, 40), OCHRE, 0.9, layers=30, var=0.05, edge=1.6)
P.wash(ellipse(SX - 8, SY - 10, 38, 38, 30), '#f0a64a', 0.35, layers=20, var=0.06, wet=4)
tilt = math.radians(-14)
orbits = [(150, 0.40), (235, 0.40), (330, 0.40)]
planets = [(150, 200, TEAL, 15), (235, 330, CRIMSON, 21), (330, 120, INDIGO, 26)]
for (a, k) in orbits:
    inkring(SX, SY, a, a * k, tilt, '#4a2a22', 4.5, 0.75, gaps=2 + (a > 200))
for (a, ang, col, pr) in planets:
    th = math.radians(ang)
    x, y = a * math.cos(th), a * 0.40 * math.sin(th)
    px, py = SX + x * math.cos(tilt) - y * math.sin(tilt), SY + x * math.sin(tilt) + y * math.cos(tilt)
    P.wash(ellipse(px, py, pr, pr, 24), col, 0.85, layers=22, var=0.05, edge=1.8)
    # motion trail
    trail = []
    for dth in np.linspace(-0.55, -0.05, 40):
        x2, y2 = a * math.cos(th + dth), a * 0.40 * math.sin(th + dth)
        trail.append([SX + x2 * math.cos(tilt) - y2 * math.sin(tilt), SY + x2 * math.sin(tilt) + y2 * math.cos(tilt)])
    P.brush(np.array(trail), pr * 0.9, col, 0.25, taper=(0.9, 0.0), wobble=0.05)
# crescent moon
mx, my = 1430, 880
moon = ellipse(mx, my, 30, 30, 40)
P.soft(mx, my, 60, 60, '#cfd3da', 0.25)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
P.lift(np.clip((30 - np.sqrt((xx - mx) ** 2 + (yy - my) ** 2)) / 2, 0, 1), 0.9)
P.wash(moon, '#d8cfb8', 0.55, layers=16, var=0.03, edge=2.5)
P.lift(np.clip((27 - np.sqrt((xx - mx - 14) ** 2 + (yy - my + 8) ** 2)) / 2, 0, 1), 0.85)
del yy, xx

# -- weather
WX, WY = 1790, 1540
th = np.linspace(0, 2 * np.pi, 120, endpoint=False)
bump = 1 + 0.22 * np.abs(np.sin(th * 3.5)) * (np.sin(th) < 0)
cloud = np.c_[WX + 230 * np.cos(th) * bump, WY + np.where(np.sin(th) < 0, 130, 55) * np.sin(th) * bump]
P.soft(WX, WY - 10, 260, 140, '#a9a3b8', 0.35)
P.wash(cloud, '#8f8aa0', 0.42, layers=26, var=0.03, wet=3, edge=1.2, gran=0.5)
P.wash(cloud * [0.85, 0.6] + [WX * 0.15, WY * 0.4 + 18], '#6f6a86', 0.35, layers=18, var=0.04, wet=6, edge=0.8)
P.wash(ellipse(WX - 40, WY - 70, 70, 40, 30), '#f3eee6', 0.0, layers=2)
for i in range(14):
    x = WX + R.uniform(-190, 200)
    y = WY + R.uniform(40, 80)
    l = R.uniform(60, 140)
    P.brush(np.array([[x, y], [x - l * 0.2, y + l * 1.3]]), R.uniform(3, 6), INDIGO, R.uniform(0.2, 0.55),
            taper=(0.05, 0.85), wobble=0.3, gran=0.6)

# -- psychology: a head in profile, a spiral where the weather has got in
HX, HY, HS = 1690, 2085, 225
head = np.array([(0.35, -0.55), (0.1, -0.63), (-0.15, -0.6), (-0.33, -0.44), (-0.40, -0.22), (-0.41, -0.05),
                 (-0.50, 0.07), (-0.41, 0.12), (-0.43, 0.19), (-0.38, 0.23), (-0.41, 0.29), (-0.34, 0.36),
                 (-0.24, 0.41), (-0.13, 0.43), (-0.10, 0.66), (0.24, 0.66), (0.26, 0.38), (0.42, 0.18),
                 (0.46, -0.18), (0.43, -0.42)], np.float32) * HS + [HX, HY]
P.wash(head, VIOLET, 0.42, layers=26, var=0.012, edge=2.0, gran=0.5)
P.soft(HX + 10, HY - 50, 90, 80, ROSE, 0.25)
sp = []
for tt in np.linspace(0, 5.2 * np.pi, 500):
    rr_ = 4 + 13.5 * tt
    sp.append([HX + 15 + rr_ * math.cos(tt) * 0.9, HY - 45 + rr_ * math.sin(tt) * 0.8])
P.brush(np.array(sp), 9, CRIMSON, 0.75, taper=(0.02, 0.35), wobble=0.2)

# -- everything downstream of psychology: ripples spreading out over the world
RX, RY = 1560, 2520
for i, a in enumerate(np.linspace(50, 460, 9)):
    pts = ellipse(RX, RY, a, a * 0.27, 260)
    inkring(RX, RY, a, a * 0.27, 0, '#4a2a22' if i < 5 else ROSE_DEEP, 6.5 - i * 0.45, 0.8 - i * 0.04,
            gaps=2 + i // 3)
    if i % 2 == 0:
        P.wash(ellipse(RX, RY, a + 15, (a + 15) * 0.27, 60), TEAL, 0.08, layers=12, var=0.02, edge=2.4)
P.wash(ellipse(RX, RY, 46, 13, 30), TEAL, 0.5, layers=16, var=0.05)
# tiny downstream things carried on the rings: houses, a boat, people, a tree
for (ang, k, kind) in [(200, 0.75, 'house'), (330, 0.55, 'boat'), (20, 0.95, 'tree'), (150, 0.4, 'people'),
                       (260, 0.88, 'house'), (95, 0.70, 'tree')]:
    a = 460 * k
    x = RX + a * math.cos(math.radians(ang))
    y = RY + a * 0.27 * math.sin(math.radians(ang))
    if kind == 'house':
        P.wash(np.array([[x - 14, y], [x + 14, y], [x + 14, y - 18], [x, y - 32], [x - 14, y - 18]]),
               CRIMSON, 0.7, layers=12, var=0.02)
    elif kind == 'boat':
        P.wash(np.array([[x - 20, y - 6], [x + 20, y - 6], [x + 12, y + 4], [x - 12, y + 4]]), SEPIA, 0.7,
               layers=12, var=0.02)
        P.pen(np.array([[x, y - 6], [x, y - 38]]), 2.2)
        P.wash(np.array([[x + 2, y - 36], [x + 20, y - 10], [x + 2, y - 10]]), '#efe6d6', 0.0, layers=4)
        P.pen(np.array([[x + 2, y - 36], [x + 20, y - 10], [x + 2, y - 10]]), 1.8, amount=0.8)
    elif kind == 'tree':
        P.pen(np.array([[x, y], [x, y - 24]]), 2.5)
        P.wash(ellipse(x, y - 34, 16, 20, 20), SAGE, 0.9, layers=14, var=0.06, edge=1.6)
    else:
        for dx in (-8, 8):
            P.wash(ellipse(x + dx, y - 22, 5, 5, 12), SEPIA, 0.8, layers=8, var=0.03)
            P.wash(np.array([[x + dx - 6, y], [x + dx + 6, y], [x + dx + 3, y - 15], [x + dx - 3, y - 15]]),
                   SEPIA, 0.7, layers=8, var=0.03)

# the cascade's flow: a river of influence, then brushed arrows between stages
flow = bezier([[1700, 1080], [1760, 1250], [1900, 1350], [1830, 1540],
               [1760, 1730], [1560, 1850], [1690, 2085],
               [1780, 2260], [1520, 2350], [1560, 2520]], 200)
P.brush(flow, 26, '#d7a7a0', 0.35, taper=(0.1, 0.1), var=0.02, wet=2)
for (a, b) in [((1880, 1232), (1888, 1385)), ((1560, 1790), (1585, 1920)), ((1540, 2250), (1548, 2385))]:
    path = bezier([a, [a[0] - 25, (a[1] + b[1]) / 2], [b[0] - 20, (a[1] + b[1]) / 2], b], 80)
    P.brush(path, 11, CRIMSON, 0.85, taper=(0.15, 0.1))
    arrowhead(b, np.array(b) - path[-8], 30, CRIMSON)

# =====================================================================================
# 4. THE APPARENT: a pinprick of lit paper, almost nothing, in the lower left
# =====================================================================================
AX, AY, AR = 790, 2110, 72
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dd = np.sqrt((xx - AX) ** 2 + (yy - AY) ** 2)
P.lift(np.clip(1.15 - dd / AR, 0, 1) ** 0.6, 0.97)          # sponge the colour out
P.lift(np.exp(-((dd - AR) / (AR * 1.4)) ** 2) * 0.35 * (dd > AR), 1.0)
del yy, xx, dd
P.soft(AX, AY, AR * 1.1, AR * 1.1, GOLD, 0.28, noise_amt=0.3)
P.wash(ellipse(AX, AY, AR, AR, 60), '#f3e2b8', 0.45, layers=26, var=0.02, edge=3.2, gran=0.2)
# the thoughts: a speck inside the speck
TX, TY = AX + 22, AY + 14
P.wash(ellipse(TX, TY, 7, 7, 16), CRIMSON, 1.0, layers=14, var=0.05, edge=1.5)

# self-loop: does the apparent even affect itself?
loop = arc(AX, AY, AR + 44, 150, 425, 300)
P.drybrush(loop, 18, ROSE_DEEP, density=0.8, bristles=14, dryness=0.42, taper=(0.1, 0.12), run_out=0.45)
end = loop[-1]
arrowhead(end, loop[-1] - loop[-10], 34, ROSE_DEEP, 0.85)

# =====================================================================================
# 5. THE BIG ARROW: the not-apparent bending round to act upon the apparent
# =====================================================================================
big = bezier([[2050, 965], [2175, 1250], [2180, 1700], [2145, 2150], [2105, 2650], [1850, 2790], [1300, 2795],
              [800, 2805], [430, 2780], [450, 2520], [470, 2330], [640, 2220], [733, 2168]], 500)
P.wash(P.stroke_poly(big, 110, (0.1, 0.25), 0.1), ROSE, 0.2, layers=12, var=0.01, base_depth=1,
       layer_depth=1, wet=10, edge=0.8)
P.drybrush(big, 44, CRIMSON, density=0.95, bristles=34, dryness=0.2, taper=(0.06, 0.06), run_out=0.2)
P.wash(ellipse(2050, 965, 16, 16, 20), CRIMSON, 0.9, layers=10, var=0.05)
arrowhead(big[-1] + [0, -6], big[-1] - big[-25], 62, CRIMSON, 0.95)

# =====================================================================================
# 6. THE ZOOM: thoughts, story, etc. magnified so it can be seen at all
# =====================================================================================
IX, IY, IR = 560, 1540, 235
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dd = np.sqrt((xx - IX) ** 2 + (yy - IY) ** 2)
P.lift(np.clip((IR - dd) / 18, 0, 1), 0.93)
del yy, xx, dd
# zoom rays from the speck to the lens
for sgn in (-1, 1):
    v = np.array([IX - TX, IY - TY], np.float32)
    dist = np.linalg.norm(v)
    ang = math.atan2(v[1], v[0])
    off = math.asin(IR / dist)
    tpt = np.array([IX + IR * math.cos(ang + math.pi + sgn * (math.pi / 2 - off)),
                    IY + IR * math.sin(ang + math.pi + sgn * (math.pi / 2 - off))])
    P.pen(np.array([[TX, TY], tpt]), 1.6, amount=0.7, jitter=0.4, dash=(14, 9))

# inside the lens: a little world
P.wash(ellipse(IX, IY - 40, IR * 0.9, IR * 0.75, 50), ROSE_PALE, 0.35, layers=20, var=0.05, wet=8, edge=0.5)
for x in (IX - 150, IX - 95, IX + 120, IX + 175):
    w = R.uniform(14, 30)
    P.wash(np.array([[x - w, IY - 230], [x + w, IY - 230], [x + w, IY + 120], [x - w, IY + 120]]),
           ROSE, 0.35, layers=12, var=0.01, fade=lambda X, Y: np.clip((Y - (IY - 200)) / 260, 0, 1))
gy = IY + 112
ground = np.array([[IX - 260, gy + 8], [IX - 120, gy - 6], [IX, gy + 2], [IX + 130, gy - 8], [IX + 260, gy + 4],
                   [IX + 260, IY + 260], [IX - 260, IY + 260]], np.float32)
gD, gx0, gy0 = P.wash(ground, OXBLOOD, 0.9, layers=20, var=0.02, edge=1.6, gran=0.6, ret=True)
yy, xx = np.mgrid[gy0:gy0 + gD.shape[0], gx0:gx0 + gD.shape[1]].astype(np.float32)
lensmask = np.clip((IR - 6 - np.sqrt((xx - IX) ** 2 + (yy - IY) ** 2)) / 3, 0, 1)
P.apply(gD * lensmask, OXBLOOD, gx0, gy0)
del yy, xx
# the bloom: thoughts, story, etc., glowing because it is being looked at
S = 1.5
BX, BY = IX + 92, gy - 2
SH = 62                                    # stem height
P.soft(BX + 4, BY - SH - 8, 120, 100, GOLD, 0.55)
P.soft(BX + 4, BY - SH - 8, 70, 60, OCHRE, 0.45)
P.pen(bezier([[BX, BY], [BX - 3, BY - 25], [BX + 6, BY - 40], [BX + 4, BY - SH]], 40), 2.8)
P.wash(ellipse(BX - 14, BY - 22, 13, 5, 16, -0.5), SAGE, 0.9, layers=10, var=0.04)
for (ang, l, col) in [(-120, 30, CRIMSON), (-70, 34, ROSE_DEEP), (-160, 24, CRIMSON), (-30, 26, CRIMSON),
                      (-95, 22, '#c33b2c')]:
    th = math.radians(ang)
    l *= S
    base = np.array([BX + 4, BY - SH])
    tip = base + [math.cos(th) * l, math.sin(th) * l]
    mid = (tip + base) / 2
    nn = np.array([-math.sin(th), math.cos(th)]) * l * 0.32
    leaf = np.array([base, mid + nn, tip, mid - nn])
    P.wash(leaf, col, 0.95, layers=12, var=0.03, edge=2)
# the figure, bent toward it, wholly absorbed
FX, FY = IX - 70, gy + 2
cloak = np.array([[-6, -118], [18, -112], [44, -84], [58, -40], [60, -10], [42, 0], [-30, 0], [-40, -30],
                  [-34, -80], [-22, -106]], np.float32) * S + [FX, FY]
P.wash(cloak, '#6b2a2a', 0.95, layers=30, var=0.035, edge=2.4, gran=0.6)
P.wash(cloak * 0.98 + [FX * 0.02 + 8, FY * 0.02 + 4], CRIMSON, 0.25, layers=10, var=0.02)
P.pen(np.array([[FX - 6 * S, FY], [FX - 8 * S, FY + 8]]), 5)
P.pen(np.array([[FX + 18 * S, FY], [FX + 20 * S, FY + 8]]), 5)
P.wash(ellipse(FX + 22 * S, FY - 124 * S, 19 * S, 17 * S, 24, 0.5), '#e9cdb8', 0.9, layers=12, var=0.03)
P.wash(np.array([[2, -136], [30, -148], [42, -128], [18, -122], [2, -124]], np.float32) * S + [FX, FY],
       TEAL, 0.95, layers=14, var=0.04, edge=2)
P.wash(ellipse(FX + 16 * S, FY - 150 * S, 12 * S, 9 * S, 20), TEAL, 0.9, layers=10, var=0.05)
P.pen(bezier([[FX + 34 * S, FY - 90 * S], [FX + 60 * S, FY - 70 * S], [BX - 40, BY - 40], [BX - 14, BY - SH + 14]], 60),
      4, amount=0.9)
# lens rim
rim = arc(IX, IY, IR, 0, 361, 700)
P.drybrush(rim, 10, OXBLOOD, density=0.7, bristles=8, dryness=0.25, taper=(0, 0), run_out=0.1)
P.pen(rim, 2.4, amount=0.9, jitter=0.7)

# =====================================================================================
# 7. THE GROUND: where we stand
# =====================================================================================
gx_ = np.linspace(-20, W + 20, 60)
gpath = np.c_[gx_, 3045 - 95 * np.exp(-((gx_ - 120) / 420) ** 2) + 25 * np.exp(-((gx_ - 1250) / 520) ** 2)
              - 40 * np.exp(-((gx_ - 2300) / 380) ** 2) + R.normal(0, 3, 60)]
ground_y = lambda x: float(np.interp(x, gpath[:, 0], gpath[:, 1]))
earth = np.vstack([gpath, [[W + 20, 3150], [-20, 3150]]])
P.wash(earth, OXBLOOD, 0.95, layers=26, var=0.01, edge=1.5, gran=0.7)
P.wash(np.vstack([gpath + [0, 60], [[W + 20, H + 20], [-20, H + 20]]]), SAGE, 0.5, layers=24, var=0.01,
       edge=1.0, gran=0.7, mottle=0.45, fade=lambda X, Y: np.clip(1.15 - (Y - 3080) / 420, 0.3, 1))
for i in range(7):
    P.soft(R.uniform(100, 2300), R.uniform(3180, 3380), R.uniform(200, 380), R.uniform(60, 110),
           [TEAL, SAGE, GOLD, '#7c9a86'][i % 4], R.uniform(0.12, 0.25))
clumps = list(R.uniform(0, W, 24)) + [70, 262, 2265, 2210, 1010, 1295]
for cxg in clumps:  # grass in clumps: curved, tapering, deep maroon
    quiet = 0.45 if 600 < cxg < 1900 else 1.0     # keep the centre low under the words
    for k in range(int(R.integers(4, 11))):
        x = cxg + R.normal(0, 22)
        y = ground_y(x) + R.uniform(2, 16)
        l = R.uniform(10, 70) * quiet
        lean = R.uniform(-0.6, 0.6) * l
        blade = bezier([[x, y], [x + lean * 0.1, y - l * 0.5], [x + lean * 0.6, y - l * 0.85], [x + lean, y - l]], 30)
        P.brush(blade, R.uniform(3, 6), '#4d1216', R.uniform(0.6, 0.9), taper=(0.0, 0.85), wobble=0.15, layers=8)
for i in range(26):
    x = R.uniform(40, W - 40)
    y = ground_y(x) + R.uniform(-30, 0)
    P.wash(ellipse(x, y, R.uniform(4, 9), R.uniform(4, 9), 14), ['#c33b2c', CRIMSON, ROSE_DEEP][i % 3], 0.9,
           layers=8, var=0.08)
P.drybrush(np.c_[np.linspace(-20, W + 20, 200), [ground_y(x) + 75 for x in np.linspace(-20, W + 20, 200)]], 60, OXBLOOD,
           density=0.6, bristles=30, dryness=0.45, taper=(0, 0), run_out=0.0)

def figure(fx, fy, sc, flip=1):
    c = np.array([[-6, -118], [18, -112], [44, -84], [58, -40], [60, -10], [42, 0], [-30, 0], [-40, -30],
                  [-34, -80], [-22, -106]], np.float32) * [flip * sc, sc] + [fx, fy]
    P.wash(c, '#4d1216', 0.95, layers=16, var=0.03, edge=2, gran=0.5)
    P.wash(ellipse(fx + flip * 22 * sc, fy - 124 * sc, 19 * sc, 17 * sc, 20), '#e9cdb8', 0.9, layers=8, var=0.03)
    P.wash(ellipse(fx + flip * 16 * sc, fy - 138 * sc, 20 * sc, 12 * sc, 20), TEAL, 0.95, layers=8, var=0.04)


figure(1990, ground_y(1990) + 6, 0.6, -1)

for (fx, fy, n, spread, col) in [(380, 880, 30, 300, ROSE_DEEP), (2215, 1780, 18, 180, ROSE),
                                 (330, 2560, 16, 200, ROSE_DEEP)]:
    flick = R.uniform(0, np.pi)
    for i in range(n):
        ang = R.uniform(0, 2 * np.pi)
        d = abs(R.normal(0, spread * 0.5))
        r = min(20, 1.4 * (R.pareto(1.6) + 1) ** 1.5)
        x, y = fx + math.cos(ang) * d, fy + math.sin(ang) * d * 0.7
        if r > 6:
            P.soft(x, y, r * 2.2, r * 2.2, col, 0.12)
        P.wash(ellipse(x, y, r * 1.35, r * 0.75, 16, flick), col, R.uniform(0.3, 0.65), layers=6, var=0.06,
               edge=2.8, gran=0.3)

# =====================================================================================
# 8. INK: the words of the contemplation
# =====================================================================================
# title
P.text((W / 2, 150), 'This moment,', serif_it(170, 'Light Italic'), anchor='ma', amount=0.95)
P.text((W / 2, 330), 'which is everything', serif_it(150, 'Light Italic'), anchor='ma', amount=0.95)
# the brace: the moment parts into apparent and not apparent
brace_l = bezier([[1200, 545], [1150, 590], [900, 585], [520, 600], [260, 610], [210, 640], [190, 760]], 200)
brace_r = bezier([[1200, 545], [1250, 590], [1500, 585], [1800, 598], [1990, 600], [2022, 615], [2030, 648]], 200)
P.drybrush(brace_l, 16, OXBLOOD, density=0.9, bristles=12, dryness=0.18, taper=(0.02, 0.0), run_out=0.2)
P.drybrush(brace_r, 16, OXBLOOD, density=0.9, bristles=12, dryness=0.18, taper=(0.02, 0.15), run_out=0.2)
P.brush(np.array([[1200, 545], [1203, 505]]), 12, OXBLOOD, 0.9, taper=(0.0, 0.8))
# left branch falls the full height of the page to reach the apparent: a long way down to something so small
drop = bezier([[190, 760], [175, 1200], [175, 1600], [205, 1945]], 300)
P.drybrush(drop, 13, OXBLOOD, density=0.85, bristles=9, dryness=0.2, taper=(0.0, 0.12), run_out=0.3)
arrowhead(drop[-1] + [0, 8], drop[-1] - drop[-12], 30, OXBLOOD, 0.9)
# right label
P.text((2040, 700), 'Not apparent', serif_it(118, 'Light Italic'), anchor='ra', amount=0.95)
P.text((2040, 838), '> 99.999\u2026 %', serif_it(96, 'Light Italic'), anchor='ra', amount=0.9, layer='ink2')
# apparent label
P.text((140, 1990), 'Apparent', serif_it(104, 'Light Italic'), anchor='la', amount=0.95)
P.text((150, 2120), '< 1% of 1% of \u2026', serif_it(72, 'Light Italic'), anchor='la', amount=0.9, layer='ink2')
P.pen(bezier([[560, 2060], [610, 2075], [650, 2095], [AX - AR - 12, AY - 4]], 60), 2.4, amount=0.85)

# thoughts label & question by the lens
P.text((IX + IR + 40, 1420), 'Thoughts, story, etc.', hand(68), anchor='la', amount=0.95)
P.text((IX + IR + 40, 1500), '< 0.01% of 0.01% of \u2026', hand(56), anchor='la', amount=0.9, layer='ink2')
P.text((IX + IR + 40, 1640), 'so why', hand(66), anchor='la', amount=0.95)
P.text((IX + IR + 40, 1715), 'so much attention?', hand(66), anchor='la', amount=0.95)

# self-loop label
P.text((AX + AR + 60, 1975), 'its effect on itself?', hand(52), anchor='la', amount=0.85, layer='ink2')

# examples
P.text((1300, 930), 'Examples?', hand(66), anchor='ra', amount=0.95)
ex = bezier([[1310, 975], [1350, 1000], [1355, 1030], [1385, 1050]], 40)
P.pen(ex, 2.6, amount=0.85)
arrowhead(ex[-1], ex[-1] - ex[-6], 16, SEPIA, pen=True)
P.text((SX - 40, SY + 175), 'celestial motion', hand(62), anchor='ra', amount=0.95, rotate=4)
P.text((WX - 215, WY + 175), 'weather', hand(62), anchor='ra', amount=0.95, rotate=3)
P.text((HX - 215, HY + 20), 'psychology', hand(62), anchor='ra', amount=0.95, rotate=4)
P.text((RX + 215, RY + 100), 'everything downstream', hand(60), anchor='ma', amount=0.95)
P.text((RX + 215, RY + 160), 'of psychology', hand(60), anchor='ma', amount=0.95)

# text riding the big arrow
bigpath = big[::-1]                     # read along it left to right
for k, line in enumerate(['If you conceive that the not apparent might affect the apparent',
                          'just as much (or more) than it affects itself (if it even does),']):
    P.text_on_path(bigpath, line, hand(57), offset=54 + 64 * k, center_at=(1140, 2800), amount=0.95)

# now what?
P.text((1230, 3175), 'now what?', serif_it(170, 'Light Italic'), anchor='ma', amount=0.95)

P.finish_ink(SEPIA, CRIMSON)
im = P.save(os.path.join(OUT, f'this-moment.png'))
im.convert('RGB').save(os.path.join(OUT, 'this-moment.jpg'), quality=92)
print('done', SEED)
