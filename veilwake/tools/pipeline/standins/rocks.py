"""Stand-in stone: boulder, isle, songstone, arch, gate. python rocks.py [names...]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from sdf import *

# ---------- shared stone relief and colour
@njit(**J)
def strata(x, y, z, f, warp):
    """layered stone: soft terraces with uneven thickness"""
    w = y * f + warp * fbm(x * .9, y * .5, z * .9, 3); i = math.floor(w); u = w - i; h = h3(int(i), 7, 3); return (ss(0., .25, u) - ss(.7, 1., u)) * (.4 + .6 * h), h
@njit(**J)
def cracks(x, y, z, w):
    f1, f2, h = worley(x + .35 * noise(x * 2, y * 2, z * 2), y, z); return 1 - ss(0., w, f2 - f1), h
@njit(**J)
def stone(x, y, z, ny, ao, h, lo, hi, tint):
    """wet dark rock colour with mineral variation"""
    n = fbm(x * 1.3, y * 1.3, z * 1.3, 4) * .5 + .5; m = fbm(x * 7 + 3, y * 7, z * 7, 3) * .5 + .5; g = noise(x * 40, y * 40, z * 40) * .5 + .5
    c = mix3(lo, hi, sat(n * .7 + m * .45 - .1)); c = mix3(c, tint, ss(.55, .8, fbm(x * .8 + 9, y * .8, z * .8, 3) * .5 + .5) * .6); k = (.72 + .4 * g) * (.55 + .45 * ao) * (1 + 3. * h)
    return mul3(c, clamp(k, .25, 1.4))
@njit(**J)
def mossy(c, ro, x, y, z, k):
    """blend moss in: k 0..1 coverage"""
    f = fbm(x * 9, y * 9, z * 9, 3) * .5 + .5; g = noise(x * 60, y * 60, z * 60) * .5 + .5; k = ss(.35, .65, k * .9 + (f - .5) * .5)
    m = mix3((.065, .115, .07), (.23, .31, .135), sat(f * .8 + g * .4 - .15)); return mix3(c, m, k), mix(ro, .92, k), k

# ---------- boulder, 2 m wide
@njit(**J)
def boulder_s(x, y, z):
    qx = x + .12 * noise(x * 1.7, y * 1.7, z * 1.7); d = ell(qx, y, z, 0., .52, 0., .98, .72, .84)
    d = smax(d, (qx * .62 + y * .72 + z * .31) - .93, .12); d = smax(d, (-qx * .75 + y * .55 + z * .42) - .84, .1); d = smax(d, (qx * .35 + y * .35 - z * .87) - .78, .1); d = smax(d, y * .97 - x * .22 - 1.09, .1); d = smax(d, z * .93 - y * .2 + x * .2 - .72, .1)
    d = smin(d, ell(x, y, z, .62, .2, .42, .36, .34, .33), .1); s, _ = strata(x + 5, y, z, 5.5, 1.3); c, _ = cracks(x * 1.9, y * 1.9, z * 1.9, .1)
    return max(d - .035 * s - .05 * fbm(x * 2.2, y * 2.2, z * 2.2, 3) + .035 * c, -y - .06)
@njit(**J)
def boulder_f(x, y, z, k):
    c, _ = cracks(x * 4.3 + 2, y * 4.3, z * 4.3, .07); s, _ = strata(x, y, z, 19., 2.2); return .010 * fbm(x * 9, y * 9, z * 9, 5) + .006 * s - .012 * c + .003 * noise(x * 70, y * 70, z * 70)
@njit(**J)
def boulder_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    c = stone(x, y, z, ny, ao, h * 6, (.13, .145, .17), (.42, .43, .455), (.34, .29, .25)); ro = .55 + 6 * h
    c, ro, k = mossy(c, ro, x, y, z, ss(.35, .85, ny + .25 * fbm(x * 3, y * 3, z * 3, 3)))
    f1, f2, q = worley(x * 13, y * 13, z * 13); l = (1 - ss(.16, .24, f1)) * ss(.62, .75, fbm(x * 2.5 + 4, y * 2.5, z * 2.5, 2) * .5 + .62 * .75) * (1 - k); e = mul3((.15, .85, .72), l * .75); c = mix3(c, (.25, .5, .42), l)
    return c[0], c[1], c[2], sat(ro), 0., e[0], e[1], e[2]
def boulder(): build('boulder', boulder_s, boulder_c, (-1.3, -.12, -1.2), (1.3, 1.5, 1.2), .012, 3000, boulder_f, 1024, R=.5, sup=2, nrm=1024, post=lambda v: v)


# ---------- isle, radius 1, origin at the top centre, rock hangs below
_ang = np.random.default_rng(5)
_sp = Strands()
for i in range(26): # hanging roots, some of them glowing at the tip
    a = i * 2.399 + _ang.uniform(-.2, .2); r = _ang.uniform(.55, .93); l = _ang.uniform(.25, .8) * (1.15 - .35 * r); x, z = r * math.cos(a), r * math.sin(a); w = _ang.uniform(-.09, .09, 4)
    _sp.add([[x * .9, -.03, z * .9], [x * 1.05, -.10, z * 1.05], [x * 1.03 + w[0], -.12 - l * .4, z * 1.03 + w[1]], [x + w[2], -.14 - l, z + w[3]]], [.022, .02, .011, .003], 9)
IP, IR, IS, IE = _sp.arrays()
_c = [] # crystal shards: base, tip, radius
for i in range(22):
    k = i % 4; g = [(.45, -.42, .35), (-.5, -.35, .2), (.05, -.75, -.4), (-.2, -.95, .25)][k]; d = np.array([g[0], -.25, g[2]]) + _ang.uniform(-.45, .45, 3); d /= np.linalg.norm(d); b = np.array(g) * .92 + _ang.uniform(-.06, .06, 3); _c.append(np.r_[b, b + d * _ang.uniform(.16, .42), _ang.uniform(.018, .042)])
IC = np.array(_c)
@njit(**J)
def shard(x, y, z, c):
    """six sided crystal"""
    dx, dy, dz = c[3] - c[0], c[4] - c[1], c[5] - c[2]; L = len3(dx, dy, dz); dx /= L; dy /= L; dz /= L; x -= c[0]; y -= c[1]; z -= c[2]; h = x * dx + y * dy + z * dz
    s = 1. if dz >= 0 else -1.; a = -1 / (s + dz); b = dx * dy * a; u = x * (1 + s * dx * dx * a) + y * s * b - z * s * dx; v = x * b + y * (s + dy * dy * a) - z * dy
    u = abs(u); v = abs(v); q = max(u * .866 + v * .5, v); return max(q - c[6], (h - L + q * 1.6) * .62, -h - .04)
@njit(**J)
def crystals(x, y, z):
    d = 1e9
    for i in range(len(IC)): d = min(d, shard(x, y, z, IC[i]))
    return d
@njit(**J)
def isle_r(x, y, z):
    a = math.atan2(z, x); r = hyp(x, z); n = fbm(x * 1.6, y * .7, z * 1.6, 3); R = .93 + .07 * noise(math.cos(a) * 2 + 4, math.sin(a) * 2, 1.) + .035 * math.sin(a * 5 + 1.) # rim
    t = sat(-y / 1.25); w = R * (1 - .10 * ss(.02, .14, t)) * (1 - t) ** .66 + .10 * n * ss(.03, .3, t) * (1 - t) ** .5                                     # inverted mountain
    d = (r - w) * .62; d = smax(d, y - .012 * noise(x * 4, 1., z * 4) - .012 - .05 * ss(.75, .95, r) * ss(-.2, .5, noise(x * 3, 3., z * 3)), .035)
    s, _ = strata(x * 1.3, y, z * 1.3, 8., 1.5); c, _ = cracks(x * 2.6, y * 1.5, z * 2.6, .12); k = ss(-.02, -.12, y); d = d - (.030 * s + .05 * ridged(x * 3.1, y * 1.3, z * 3.1, 3) - .03 - .03 * c) * k
    d = max(d, -y - 1.24); b = .05 * ridged(x * 5, y * 2.2, z * 5, 3) - .02; k = (y + 1.66) / 1.1; q = hyp(x - .18 + .1 * (1 - k), z + .12); d = smin(d, max(q - .27 * sat(k) ** 1.1 - b * sat(k * 3), y + .5) * .7, .14)               # long tails
    k = (y + 1.3) / .8; q = hyp(x + .3 - .06 * (1 - k), z - .22); d = smin(d, max(q - .20 * sat(k) ** 1.1 - b * sat(k * 3), y + .45) * .7, .1); k = (y + 1.12) / .7; q = hyp(x - .42, z - .30); return smin(d, max(q - .16 * sat(k) ** 1.1 - b * sat(k * 3), y + .4) * .7, .1)
def _seat(): # push the crystals out to the real surface
    for c in IC:
        d = np.array([c[0], 0, c[2]]); d /= np.linalg.norm(d); q = 1.3; o = np.array([0, c[1], 0]); D = c[3:6] - c[:3]
        while q > .05 and isle_r(*(o + d * q)) > .01: q -= .01
        L = np.linalg.norm(D) * 1.25; D = D / np.linalg.norm(D) + d * .8 + [0, .15, 0]; D /= np.linalg.norm(D); c[:3] = o + d * (q - .03); c[3:6] = c[:3] + D * L; c[6] *= 1.2
_seat()
@njit(**J)
def isle_s(x, y, z):
    d = isle_r(x, y, z)
    if y < .1: r, _, _ = polys(x, y, z, IP, IR, IS, IE, .01, .05); d = smin(d, r, .02)
    return min(d, crystals(x, y, z))
@njit(**J)
def isle_f(x, y, z, k):
    m = ss(-.10, -.02, y); c, _ = cracks(x * 8, y * 6, z * 8, .07); return (.007 * fbm(x * 14, y * 14, z * 14, 5) - .006 * c + .0015 * noise(x * 90, y * 90, z * 90)) * (1 - m) + m * (.010 * fbm(x * 16, y * 16, z * 16, 4) + .004 * noise(x * 70, y * 70, z * 70))
@njit(**J)
def isle_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    c = stone(x * 2.5, y * 2.5, z * 2.5, ny, ao, h * 10, (.16, .13, .19), (.47, .42, .47), (.42, .28, .27)); ro = .6 + 8 * h; e = (0., 0., 0.); me = 0.
    c, ro, k = mossy(c, ro, x * 2.5, y * 2.5, z * 2.5, ss(.25, .8, ny + .3 * fbm(x * 6, y * 6, z * 6, 3)) * ss(-.35, -.05, y))
    cr = crystals(x, y, z); rd, i, at = polys(x, y, z, IP, IR, IS, IE, .01, .05); ir = isle_r(x, y, z)
    if cr < .004 and cr < ir: g = ss(-.9, -.2, y) * .4 + .6 * sat(1.4 * hyp(x, z)); c = mix3((.35, .16, .55), (.6, .35, .6), g); e = mul3(mix3((.55, .25, 1.), (1., .52, .78), g), .55 + .35 * noise(x * 14, y * 14, z * 14)); ro = .15
    elif rd < .004 and rd < ir: c = mul3((.26, .20, .15), .7 + .5 * noise(x * 60, y * 9, z * 60)); ro = .7; g = ss(.72, .98, at) * (1. if i % 2 == 0 else 0.); e = mul3((1., .72, .42), g)
    else:                                                                                                       # violet light bleeding from cracks near the crystals
        f1, f2, q = worley(x * 3.4 + .3 * noise(x * 9, y * 9, z * 9), y * 2.4, z * 3.4); g = (1 - ss(0., .045, f2 - f1)) * ss(.42, .75, fbm(x * 1.7 + 2, y * 1.7, z * 1.7, 2) * .5 + .5) * ss(-.12, -.3, y); e = mul3((.62, .30, 1.), g * .8)
        w1, w2, q = worley(x * 11, y * 11, z * 11); g = (1 - ss(.10, .2, w1)) * k * (1. if q > .72 else 0.) * (1 - ss(.8, .95, hyp(x, z)) * .0); e = add3(e, mul3((1., .62, .72) if q > .86 else (.95, .8, .45), g * .8))
    return c[0], c[1], c[2], sat(ro), me, e[0], e[1], e[2]
def isle(): build('isle', isle_s, isle_c, (-1.25, -1.75, -1.25), (1.25, .16, 1.25), .009, 8000, isle_f, 1024, R=.35)

# ---------- songstone, 5 m tuning-fork monolith around an open eye
@njit(**J)
def song_eye(x, y): return hyp(x * 1.65, (y - 3.35) * .82 + .12 * abs(x)) # distance-like rings around the opening
@njit(**J)
def songstone_s(x, y, z):
    wx = x + .06 * noise(x, y * .9, z); wz = z + .05 * noise(x + 7, y * .8, z); t = sat(y / 5.); w = mix(.86, .98, ss(0., .62, t)) * math.sqrt(max(1e-4, 1 - ss(.45, 1.02, t) ** 2.2 * .93)); dp = mix(.50, .30, t) 
    d = smax(abs(wx) - w, abs(wz) - dp * (1 - .28 * (wx / w) ** 2), .22); d = smax(d, y - 5. + .5 * wx * wx, .15)
    e = song_eye(wx, y); d = smax(d, (.62 - e) * .72, .10); d = smax(d, -max(abs(wx - .02) - .10 - .05 * (y - 4.), 3.9 - y), .06) # eye, then the slot that opens it to the sky
    s, _ = strata(x, y, z, 2.6, .8); c, _ = cracks(x * 1.2, y * .8, z * 1.2, .06); d = d * .8 - .028 * s - .03 * fbm(x * 2, y * 2, z * 2, 3) + .02 * c
    g = abs((e * 5.2) % 1. - .5); rg = ss(.62, .74, e) * (1 - ss(1.32, 1.42, e)); d += .035 * rg * (1 - ss(.10, .2, g))              # carved rings
    a = y + .10 * math.sin(math.atan2(z, x) * 3 + 1); b = ell(x, y, z, 0., .02, 0., 1.35, .42, 1.0) - .05 * fbm(x * 2, y * 2, z * 2, 3); return max(smin(d, b, .25), -y - .15)
@njit(**J)
def song_glyph(x, y, z):
    """little vertical notation down the body: strokes in a hashed grid"""
    u = x / .17; v = y / .24; i = math.floor(u); j = math.floor(v); fu = u - i - .5; fv = v - j - .5; h = h3(int(i), int(j), 11); q = h3(int(i), int(j), 5)
    k = min(abs(fu), abs(fv + (h - .5) * .5)) if h > .5 else abs(hyp(fu, fv) - .27); b = 1. if (q > .38 and max(abs(fu), abs(fv)) < .42) else 0.; return (1 - ss(.045, .085, k)) * b
@njit(**J)
def song_mask(x, y, z):
    e = song_eye(x + .06 * noise(x, y * .9, z), y); g = abs((e * 5.2) % 1. - .5); rg = ss(.62, .70, e) * (1 - ss(1.34, 1.42, e)); a = (1 - ss(.045, .1, g)) * rg; b = song_glyph(x, y, z) * (1 if .62 < y < 2.05 and abs(x) < .60 else 0); return a, b
@njit(**J)
def songstone_f(x, y, z, k):
    a, b = song_mask(x, y, z); c, _ = cracks(x * 3.3, y * 2.4, z * 3.3, .05); return -.030 * a * 0 - .022 * b - .012 * c + .014 * fbm(x * 6, y * 6, z * 6, 5) + .004 * noise(x * 45, y * 45, z * 45)
@njit(**J)
def songstone_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    c = stone(x, y, z, ny, ao, h * 4, (.13, .16, .19), (.40, .45, .48), (.22, .33, .34)); ro = .5 + 4 * h; a, b = song_mask(x, y, z); fz = ss(.35, .7, abs(nz)); a *= fz; b *= fz
    c, ro, k = mossy(c, ro, x, y, z, ss(.3, .85, ny + .3 * fbm(x * 3, y * 3, z * 3, 3)) * (1 - .3 * t) + .55 * ss(.9, .1, y))
    e0 = song_eye(x, y); g = max(a, b * .8); wob = .72 + .28 * noise(x * 5, y * 5, z * 5); rim = (1 - ss(.60, .82, e0)) * .35 * (1. if y > 2.5 else 0.); e = add3(mul3(mix3((.22, .95, .92), (.62, .62, 1.), ss(.9, 1.4, e0)), g * wob), mul3((.10, .55, .60), rim)); c = mix3(c, (.2, .42, .44), g * .8)
    return c[0], c[1], c[2], sat(ro), 0., e[0], e[1], e[2]
def songstone(): build('songstone', songstone_s, songstone_c, (-1.6, -.2, -1.3), (1.6, 5.25, 1.3), .022, 5000, songstone_f, 1024, R=.9, eps=.007)

# ---------- arch, 9 m ruin; walk through along z
_bl = np.random.default_rng(3); AR = _bl.uniform(-1, 1, (40, 4))
@njit(**J)
def arch_uv(x, y):
    """profile coordinates of the arch band: radial offset, arc length"""
    cy = 5.1; r0 = 2.75
    if y < cy: return abs(x) - r0 - .16 * (cy - y) / cy, (y if x > 0 else 100 - y)
    a = math.atan2(y - cy, x); return hyp(x, (y - cy) * .86) - r0, cy + a * r0 if x > 0 else 100 - cy - (math.pi - a) * r0
@njit(**J)
def arch_s(x, y, z):
    x += .05 * noise(x * .7, y * .7, z); u, a = arch_uv(x, y); L = 1.02; i = int(math.floor(a / L)); f = a / L - i; r = AR[(i + 80) % 40]; top = ss(4.6, 7.6, y)
    w = .74 - .10 * top + .07 * r[0]; dp = .88 - .20 * top + .08 * r[1]; g = abs(f - .5) * L; ch = .08 * ss(.38, .50, g)                                       # stones with chamfered joints
    d = box(u - .06 * r[2], z - .05 * r[3], 0., w - ch, dp - ch, 1e3, .10); d = max(d, (g - .51) * .4) if False else d + .02
    if x > .55 and y > 6.6: d = max(d, .6 * ((x - .55) * .8 + (y - 7.2) * .5 - .5 * noise(x * 1.4, y * 1.4, z * 1.4)))                                         # the right shoulder has broken off
    k = box(x + .15, y - 8.38 + .06 * x, z, .62, .60, .98, .1); d = smin(d, k, .05); im = box(abs(x) - 3.42, y - 5.0, z, 1.0, .20, 1.10, .06) + .02 * noise(x * 3, y * 3, z * 3); d = smin(d, im, .04)
    ba = box(abs(x) - 3.45, y - .42, z, 1.18, .50, 1.30, .1); d = smin(d, ba, .06); rb = ell(x, y, z, 4.7, .15, 1.0, .8, .55, .6); rb = min(rb, ell(x, y, z, 5.1, .1, -.5, .55, .5, .7)); d = min(d, rb)
    c, _ = cracks(x * .9, y * .9, z * .9, .05); s, _ = strata(x, y, z, 2.2, .6); return max(d * .85 + .05 * c - .035 * fbm(x * 1.7, y * 1.7, z * 1.7, 4) - .018 * s, -y - .15)
@njit(**J)
def arch_m(x, y, z):
    u, a = arch_uv(x + .05 * noise(x * .7, y * .7, z), y); v = abs(u + .02); band = 1 - ss(.03, .055, abs(v - .30)); L = .52; i = math.floor(a / L); f = (a / L - i - .5) * L; h = h3(int(i), 3, 9); q = hyp(u + .02, f)
    gl = (1 - ss(.018, .042, min(abs(q - .13), abs(f) + (0. if h > .5 and abs(u) < .22 else 1.), abs(u + .02 + (f if h > .3 else -f)) + (0. if h < .6 and q < .2 else 1.)))) * (1. if h3(int(i), 9, 2) > .25 else 0.); return band, gl, ss(1.05, 1.3, y) * (1 - ss(7.55, 7.7, y)) * (1. if abs(y - 5.) > .3 else 0.)
@njit(**J)
def arch_f(x, y, z, k):
    b, g, m = arch_m(x, y, z); fz = ss(.55, .75, abs(z)); c, _ = cracks(x * 2.6, y * 2.6, z * 2.6, .05); return -.030 * max(b, g) * m * fz - .02 * c + .02 * fbm(x * 5, y * 5, z * 5, 5) + .005 * noise(x * 35, y * 35, z * 35)
@njit(**J)
def arch_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    c = stone(x * .8, y * .8, z * .8, ny, ao, h * 3, (.17, .165, .18), (.46, .44, .43), (.30, .24, .20)); ro = .55 + 3 * h; b, g, m = arch_m(x, y, z); fz = ss(.55, .8, abs(nz)) * m; b *= fz; g *= fz
    c, ro, k = mossy(c, ro, x * .8, y * .8, z * .8, ss(.2, .8, ny + .35 * fbm(x * 1.5, y * 1.5, z * 1.5, 3)) + .45 * ss(1.6, .1, y)); wr = ss(-.35, .25, noise(x * 1.1, y * 1.1, z * 1.1))
    c = mix3(c, (.66, .48, .22), b * .85 * (1 - k)); me = b * .9 * (1 - k); ro = mix(ro, .38, me); e = mul3((1., .74, .38), g * (.35 + .65 * wr) * (1 - .7 * k)); e = add3(e, mul3((1., .55, .2), b * .10 * wr)); c = mix3(c, (.5, .36, .2), g * .7)
    return c[0], c[1], c[2], sat(ro), me, e[0], e[1], e[2]
def arch():
    build('arch', arch_s, arch_c, (-5.4, -.2, -1.7), (6., 9.4, 1.9), .042, 8000, arch_f, 1024, R=1.3, eps=.012, uvscale=None)

# ---------- the Gate, sculpted at unit height and scaled to 110 m
GH = 110.
GC, GR, GY = .19, .44, .55                                # two circles whose overlap is the door
@njit(**J)
def horn(x, y, z, s):
    """one crescent. returns radial offset, angle, taper 0..1, half thickness, depth"""
    X = s * x + GC; Y = y - GY; r = hyp(X, Y); a = math.atan2(Y, X); t = sat((a + 1.12) / (1.42 + 1.12)); return r - GR, a, t
@njit(**J)
def gate_horn(x, y, z, s):
    u, a, t = horn(x, y, z, s); tw = ss(.72, 1., t); z = z - s * .030 * tw - .0; w = mix(.066, .009, t ** 1.6) + .014 * math.exp(-((t - .5) / .16) ** 2); dp = mix(.064, .010, t ** 1.7)
    N = 19.; q = t * N; i = math.floor(q); f = q - i; h = h3(int(i), int(s) + 5, 1); jo = ss(.40, .5, abs(f - .5)); o = u - .35 * w - .006 * (h - .5) * (1 - t)                             # stacked blocks
    d = smax(abs(o) - w + .004 * jo, abs(z) - dp * (1 - .55 * sat((o / w + .1)) ** 2) + .004 * jo, .012)
    st = max(abs(u + .62 * w) - .010 * (1.15 - t), abs(z) - dp * .72); d = smin(d, st, .003)                                                                                         # stepped inner reveal
    rib = max(abs(o - .15 * w) - .30 * w, abs(z) - dp * 1.12); d = smin(d, rib + .003 * jo, .004); d = max(d, (abs(a - .15) - 1.27) * .44)
    # crown of thorns sweeping up and out from the back of each block
    k = clamp(math.floor(t * 12. - .7), 3., 9.); tk = (k + .5) / 12.; ak = -1.12 + tk * 2.54; L = (.05 + .21 * math.sin((tk - .12) * 3.4) ** 2) * (.82 + .3 * h3(int(k), int(s) + 2, 4)); cr = GR + .9 * w
    bx = s * (cr * math.cos(ak) - GC); by = GY + cr * math.sin(ak); sw = .95; ex = s * (math.cos(ak + sw)); ey = math.sin(ak + sw); X = x - bx; Y = y - by; al = X * ex + Y * ey; ac = X * -ey + Y * ex; bend = s * 1.25 * al * al
    v = al / L; hr = .024 * (1 - sat(v)) ** .75 * (1.15 - .5 * tk) * (.55 + .45 * ss(-.03, .05, al)); th = max(hyp((ac - bend) * .72, z * 1.5) - hr, al - L, -al - .03) * .62; return smin(d, th, .012)
_g = np.random.default_rng(11); _gd = []
for i in range(34):
    a = _g.uniform(0, math.tau); r = _g.uniform(.34, .47); y = .08 + .75 * _g.random() ** 1.3; _gd.append([r * math.cos(a) * (1.0), y, .16 * math.sin(a) + _g.uniform(-.04, .04), _g.uniform(.006, .02) * (1.2 - y), _g.uniform(.5, 1.6), _g.uniform(0, 3)])
GD = np.array(_gd)
@njit(**J)
def gate_base(x, y, z):
    r = hyp(x * .9, z * 1.35) + .05 * noise(x * 6, 2., z * 6); n = fbm(x * 9, y * 5, z * 9, 4); t = sat((.150 - y) / .150); w = .36 * (1 - t ** 2.2) ** .8 * (1 - .25 * t) + .06 * n * ss(.02, .3, t); d = (r - w) * .55; d = smax(d, y - .148 - .006 * noise(x * 14, 0., z * 14), .012)
    s, _ = strata(x * 6, y, z * 6, 44., 1.4); c, _ = cracks(x * 13, y * 8, z * 13, .1); d -= (.007 * s + .02 * ridged(x * 13, y * 6, z * 13, 3) - .012 - .006 * c) * ss(.0, .08, t)
    for i in range(6): d = min(d, box(x, y - .148 - .0075 * i, z, .150 - .012 * i, .0060, .150 - .012 * i, .002))    # stair plinth
    return d
@njit(**J)
def gate_u(x, y, z):
    d = min(smin(gate_horn(x, y, z, 1.), gate_horn(x, y, z, -1.), .004), gate_base(x, y, z)); d = d - .0035 * fbm(x * 22, y * 22, z * 22, 3)
    if hyp(x, z * 2.2) > .27 and y > .02:
        for i in range(len(GD)):
            q = GD[i]; X = x - q[0]; Y = y - q[1]; Z = z - q[2]
            if abs(X) < .05 and abs(Y) < .05: X, Y = rot(X, Y, q[5]); d = min(d, (max(abs(X) + abs(Z) * .6, abs(Y) / q[4], abs(Z) + abs(Y) * .3) - q[3] - .004 * noise(x * 60, y * 60, z * 60)) * .6)
            else: d = min(d, max(abs(X), abs(Y)) - .035)
    return d
@njit(**J)
def gate_s(x, y, z): return gate_u(x / GH, y / GH, z / GH) * GH
@njit(**J)
def gate_m(x, y, z):
    """carved light: rim line, block glyphs, fissures"""
    best = 0.; gold = 0.; gl = 0.
    for s in (-1., 1.):
        u, a, t = horn(x, y, z, s)
        if abs(u) > .13 or t <= .02 or t >= .995: continue
        w = mix(.066, .009, t ** 1.6) + .014 * math.exp(-((t - .5) / .16) ** 2); o = u - .35 * w; k = o / w; best = max(best, (1 - ss(.035, .075, abs(k + .42))) * ss(.02, .08, t)); gold = max(gold, (1 - ss(.04, .06, abs(k + .20))) + (1 - ss(.035, .055, abs(k - .62))))
        N = 38.; q = t * N; i = math.floor(q); f = (q - i - .5); g = (k - .20) * 1.5; h = h3(int(i), int(s) + 5, 21); r = hyp(f, g); A = min(abs(r - .33), abs(f) + (0. if h > .4 and r < .33 else 1.), abs(g) + (0. if h < .5 and r < .33 else 1.), abs(f + g) + (0. if h > .75 and r < .33 else 1.)) 
        gl = max(gl, (1 - ss(.045, .095, A)) * ss(.93, .85, t))
    return best, min(gold, 1.), gl
@njit(**J)
def gate_f(x, y, z, kd):
    x /= GH; y /= GH; z /= GH; b, g, l = gate_m(x, y, z); fz = ss(.012, .03, abs(z)); c, _ = cracks(x * 34, y * 34, z * 34, .06); f, _ = cracks(x * 90, y * 90, z * 90, .06); return GH * (-.0022 * max(b, l) * fz + .0012 * g * fz - .0020 * c - .0006 * f + .0020 * fbm(x * 60, y * 60, z * 60, 4) + .0004 * noise(x * 330, y * 330, z * 330))
@njit(**J)
def gate_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    X, Y, Z = x / GH, y / GH, z / GH; c = stone(X * 11, Y * 11, Z * 11, ny, ao, h * .12, (.13, .12, .17), (.40, .37, .44), (.30, .22, .30)); ro = .5 + .1 * h; b, g, l = gate_m(X, Y, Z); fz = ss(.30, .6, abs(nz)); b *= ss(.05, .3, abs(nz)); g *= fz; l *= fz; base = 1. if Y < .15 else 0.
    wr = ss(-.5, .2, noise(X * 26, Y * 26, Z * 26)); c = mix3(c, (.78, .58, .28), g * wr); me = g * wr; ro = mix(ro, .32, me); fi, _ = cracks(X * 34, Y * 34, Z * 34, .028); vein = fi * ss(.58, .72, fbm(X * 9 + 3, Y * 9, Z * 9, 2) * .5 + .5) * (.5 + .5 * base)
    e = mul3((.80, .62, 1.), b * .95); e = add3(e, mul3((.62, .48, 1.), l * .75 * (.4 + .6 * wr))); e = add3(e, mul3((.55, .22, 1.), vein * .7)); c = mix3(c, (.42, .36, .55), max(b, l) * .7)
    return c[0], c[1], c[2], sat(ro), me, e[0], e[1], e[2]
def gate(): build('gate', gate_s, gate_c, (-.5 * GH, -.01 * GH, -.32 * GH), (.5 * GH, 1.02 * GH, .32 * GH), .0026 * GH, 26000, gate_f, 1024, R=.09 * GH, eps=.0006 * GH, keep=.0001, nrm=1024, post=lambda v: (v - [0, v[:, 1].min(), 0]) * GH / np.ptp(v[:, 1]))

if __name__ == '__main__':
    for n in sys.argv[1:] or ['boulder', 'isle', 'songstone', 'arch', 'gate']: globals()[n]()
