"""Stand-in creatures: manta, strider, nim. python creatures.py [names...]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from sdf import *
rng = np.random.default_rng

# ---------- manta: wingspan 1, faces +Z, belly carries the light show
@njit(**J)
def m_edges(u): # leading and trailing edge z over normalised half span
    return .185 * (1 - u ** 1.7) - .165 * u ** 1.7 + .03 * math.exp(-((u - .22) / .1) ** 2), mix(-.23, -.055, ss(.05, .5, u)) - .135 * u ** 3 + .012 * math.sin(u * 26) * ss(.2, .6, u) * (1 - u)
_mt = Strands().add([[0, .012, -.18], [.004, .012, -.38], [-.008, .004, -.6], [.012, -.006, -.86]], [.020, .010, .0055, .0022], 14)
for s in (-1, 1):
    _mt.add([[s * .058, .002, .15], [s * .078, -.006, .215], [s * .070, -.022, .275], [s * .046, -.034, .305]], [.026, .023, .016, .007], 9)
    _mt.add([[s * .035, .004, -.20], [s * .055, .002, -.30], [s * .06, -.004, -.37]], [.016, .011, .002], 6)
MP, MRr, MS, ME = _mt.arrays()
@njit(**J)
def manta_s(x, y, z):
    ax = abs(x); u = min(ax / .5, 1.); zl, zt = m_edges(u); ch = zl - zt; c = sat((z - zt) / max(ch, 1e-3)); yc = .012 * math.sin(c * 3.1) - .020 * u * u; th = (.040 * (1 - u) ** 1.15 + .0042) * math.sqrt(max(4 * c * (1 - c), 0.)) ** .8 * (.75 + .5 * c)
    d = max((abs(y - yc) - th) * .8, (max(z - zl, zt - z)) * .7, ax - .499); b = ell(x, y, z, 0., .006, .0, .092, .052, .215); d = smin(d, b, .055); d = smin(d, ell(x, y, z, 0., .038, -.05, .022, .034, .14), .03)
    for s in (-1., 1.): d = smin(d, ell(x, y, z, s * .070, .006, .155, .016, .016, .020), .012)
    t = polys(x, y, z, MP, MRr, MS, ME, .012, .05)[0]; fl = max(abs(ax - .067) - .02, 0.); return smin(d, t, .016)
@njit(**J)
def m_pat(x, y, z):
    """wing rays and branching veins, 0..1"""
    ax = abs(x); u = ax / .5; ph = math.atan2(ax - .02, z + .30) ; v = 0.
    for i in range(3): f = (6., 12., 24.)[i]; k = abs(((ph * f + .16 * noise(ax * 9 + i, 0., z * 9)) % 1.) - .5); v = max(v, ss((.10, .16, .24)[i], .02, k) * ss((.10, .30, .55)[i], (.25, .5, .8)[i], u) * (1., .75, .5)[i])
    return v
@njit(**J)
def manta_f(x, y, z, k): return .0011 * fbm(x * 60, y * 60, z * 60, 4) + .0016 * m_pat(x, y, z) + .0010 * math.sin(z * 260) * ss(.10, .02, abs(x)) * ss(-.02, -.03, y) * ss(.02, .06, z)
@njit(**J)
def manta_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    if kd == 1: e = mix3((.25, .85, 1.), (.85, .45, 1.), t); g = .25 + .6 * t; return .12, .16, .25, .4, 0., e[0] * g, e[1] * g, e[2] * g
    ax = abs(x); u = ax / .5; n = fbm(x * 14, y * 14, z * 14, 4) * .5 + .5; under = ss(.15, -.35, ny); zl, zt = m_edges(min(u, 1.)); ed = min(zl - z, z - zt); v = m_pat(x, y, z)
    top = mix3((.055, .075, .15), (.13, .20, .33), n); bel = mix3((.30, .38, .46), (.52, .60, .66), n); c = mix3(top, bel, under); m = mix3((.18, .82, 1.), (.68, .42, 1.), ss(.25, .95, u)); e = mul3(m, v * mix(.22, .85, under) * (.6 + .5 * n))
    w, _, q = worley(ax * 26, 0. + 3 * under, z * 26); sp = (1 - ss(.14, .30, w)) * (1. if q > .62 else 0.) * ss(.02, .06, ed); e = add3(e, mul3(mix3((.45, 1., .95), (1., .75, .95), q * 3 - 2), sp * mix(.65, .85, under))); e = add3(e, mul3(m, ss(.016, .002, ed) * .55 * ss(.12, .3, u)))
    if under > .3 and ax < .10 and .015 < z < .12: g = ss(.25, .10, abs(((z * 42) % 1.) - .5)) * ss(.10, .075, ax) * ss(.015, .03, ax); e = add3(e, mul3((.40, .95, 1.), g * .8)) # gill slits
    if len3(ax - .074, y - .008, z - .164) < .013 and nx * (1 if x > 0 else -1) > .25: return .02, .03, .05, .08, 0., .55, .85, 1.
    if z < -.24 and ax < .03: k = ss(-.45, -.84, z); e = add3(e, mul3((.7, .5, 1.), k * .8))
    if z > .20: e = add3(e, mul3((.25, .85, 1.), ss(.23, .30, z) * .45))
    return c[0], c[1], c[2], .28 + .25 * n, 0., min(e[0], 1.), min(e[1], 1.), min(e[2], 1.)
def manta_x(low):
    ex = []; R = rng(2)
    for s in (-1, 1):
        for u in (.16, .30, .46, .64, .82):
            z0 = float(m_edges(u)[1]) + .012; L = .30 * (1 - .55 * u) * R.uniform(.8, 1.2); P = np.array([[s * (u * .5 + .025 * k * k), -.014 * k + .008 * math.sin(k * 5 + u * 9), z0 - L * k] for k in np.linspace(0, 1, 7)]); v, t, st = strip(P, .0065, (0, 1, 0)); ex.append(dict(v=v, t=t, st=st, kind=1, uvk=2.))
    return ex
def manta(): build('manta', manta_s, manta_c, (-.54, -.12, -.92), (.54, .12, .36), .0046, 9000, manta_f, 1024, R=.09, eps=.0012, extra=manta_x, double=True, slack=2.)

# ---------- strider: 1 unit tall, four stilts under a glowing seed of a body, faces +Z
_st = Strands(); FEET = []
for i, (sx, sz) in enumerate(((1, 1), (-1, 1), (1, -1), (-1, -1))):
    _st.add([[sx * .050, .80, sz * .085], [sx * .125, .845, sz * .16], [sx * .185, .70, sz * .215], [sx * .165, .42, sz * .205], [sx * .19, .16, sz * .225], [sx * .20, -.005, sz * .245]], [.030, .021, .0125, .0092, .0078, .0045], 16)
    for a in (-.6, 0, .6): d = math.atan2(sx, sz) + a; _st.add([[sx * .199, .025, sz * .242], [sx * .20 + .035 * math.sin(d), .006, sz * .245 + .035 * math.cos(d)]], [.0055, .002])
NK = len(_st.st); _st.add([[0, .82, .14], [0, .86, .22], [0, .845, .295], [0, .80, .335], [0, .765, .345]], [.036, .022, .017, .020, .012], 12)
for s in (-1, 1): _st.add([[s * .012, .815, .33], [s * .035, .87, .37], [s * .05, .93, .36], [s * .058, .972, .325]], [.0055, .0032, .0022, .0016], 9); _st.add([[s * .02, .80, -.17], [s * .05, .76, -.27], [s * .07, .66, -.34], [s * .065, .55, -.36]], [.014, .008, .005, .002], 9)
QP, QR, QS, QE = _st.arrays(); _q = []
for i in range(9): a = i * 2.4; r = .018 + .030 * (i % 3) ; _q.append([r * math.cos(a) * 1.0, .725 - .026 * (i % 4), .085 * math.sin(a) * (.4 + r * 12) - .02, .033 - .0035 * (i % 4)])
QB = np.array(_q)
@njit(**J)
def str_b(x, y, z):
    d = ell(x, y, z, 0., .815, -.005, .088, .082, .185); d = smin(d, ell(x, y, z, 0., .855, -.06, .058, .085, .12), .06); k = abs(((z * 13 + abs(x) * 2.2) % 1.) - .5); return d - .006 * (1 - 2 * k) * ss(.80, .86, y)
@njit(**J)
def str_sac(x, y, z):
    b = 1e9
    for i in range(len(QB)): q = QB[i]; b = smin(b, len3(x - q[0], (y - q[1]) * .8, z - q[2]) - q[3], .012)
    return b
@njit(**J)
def strider_s(x, y, z):
    d = smin(str_b(x, y, z), str_sac(x, y, z), .02); l = polys(x, y, z, QP, QR, QS, QE, .008, .04)[0]; d = smin(d, l, .022)
    for s in (-1., 1.): d = min(d, len3(x - s * .058, y - .974, z - .325) - .0085); d = smin(d, ell(x, y, z, s * .014, .812, .333, .008, .010, .010), .004)
    return max(d, -y - .008)
@njit(**J)
def strider_f(x, y, z, k): return .0018 * fbm(x * 50, y * 22, z * 50, 4) + .0008 * noise(x * 190, y * 190, z * 190)
@njit(**J)
def strider_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    n = fbm(x * 18, y * 9, z * 18, 4) * .5 + .5; b = str_b(x, y, z); sc = str_sac(x, y, z); c = mix3((.10, .11, .16), (.33, .33, .40), n); c = mul3(c, .6 + .5 * ao); e = (0., 0., 0.); ro = .45
    if sc < .006 and y < .76: m = mix3((.20, .95, .80), (1., .55, .80), ss(-.12, .12, z)); g = .55 + .45 * ss(.73, .64, y); e = mul3(m, g); return mul3(m, .5)[0], mul3(m, .5)[1], mul3(m, .5)[2], .2, 0., e[0], e[1], e[2]
    if b < .012 and y > .72: # shell with light between its plates
        k = abs(((z * 13 + abs(x) * 2.2) % 1.) - .5); g = ss(.44, .5, k) * ss(.80, .84, y); c = mix3(c, (.16, .24, .32), .5); e = mul3((.25, .85, 1.), g * .8 + .12 * ss(.78, .72, y)); w, _, q = worley(x * 60, y * 60, z * 60); e = add3(e, mul3((.6, 1., .9), (1 - ss(.15, .3, w)) * (1. if q > .75 else 0.) * .7)); ro = .3
    if y > .955 and z > .2: return .9, .7, .5, .3, 0., 1., .74, .42
    if abs(len3(abs(x) - .018, y - .814, z - .338)) < .008: return .02, .02, .03, .1, 0., .9, .75, .4
    if y < .70 and hyp(x, z) > .12: # legs: rings of light at the joints and a thin line
        r = ss(.10, .02, abs(y - .44)) * .0 + ss(.018, .006, abs(((y * 7.) % 1.) - .5) * .143) * ss(.05, .15, y); e = mul3((.25, .85, .85), r * .55); c = mix3(c, (.07, .08, .12), ss(.5, .1, y))
    if z < -.2 and y < .74 and hyp(x, 0.) < .10: e = add3(e, mul3((.8, .45, 1.), ss(.72, .56, y) * .8))
    return c[0], c[1], c[2], ro, 0., e[0], e[1], e[2]
def strider(): build('strider', strider_s, strider_c, (-.30, -.02, -.42), (.30, 1.0, .42), .0042, 9000, strider_f, 1024, R=.09, eps=.0011, keep=.0005, slack=2., weight=lambda v: np.where(v[:, 1] > .62, .7, .5))

# ---------- nim: 0.55 m, a pearl of a creature with leaf ears and a wisp for a tail
_n = Strands()
_n.add([[0, .02, 0], [0, -.07, -.006], [.006, -.15, -.012], [.022, -.215, .0], [.030, -.262, .030]], [.062, .066, .044, .020, .004], 14)
for i in range(4): a = i * math.pi / 2 + .8; _n.add([[.03 * math.cos(a), -.10, .03 * math.sin(a)], [.066 * math.cos(a), -.165, .066 * math.sin(a)], [.056 * math.cos(a + .4), -.215, .056 * math.sin(a + .4)], [.078 * math.cos(a + .7), -.245, .078 * math.sin(a + .7)]], [.018, .013, .008, .002], 9)
for s in (-1, 1): _n.add([[s * .050, -.028, .012], [s * .088, -.062, .030], [s * .096, -.088, .062], [s * .082, -.090, .084]], [.018, .0125, .0115, .010], 8)
NP_, NR, NS, NE = _n.arrays()
@njit(**J)
def nim_ear(x, y, z, i):
    """leaf ear i (mirrored). returns distance, along, across"""
    ax = abs(x); a0, el, L, W, bk = ((.62, 1.0, .175, .040, .50), (1.25, .35, .145, .030, .62), (1.75, -.30, .10, .022, .55))[i]; bx, by, bz = ((.062, .150, -.02), (.098, .105, -.025), (.100, .055, -.03))[i]
    dx = math.sin(a0) * math.cos(bk); dy = math.cos(a0) * math.cos(bk) + .0 * el; dz = -math.sin(bk); X = ax - bx; Y = y - by; Z = z - bz; l = X * dx + Y * dy + Z * dz; t = l / L; w = W * math.sin(math.pi * sat((t + .10) / 1.10) ** .72) + .0016 * sat(t * 4); nx, ny, nz = dy, -dx, 0.; q = hyp(nx, ny); nx /= q; ny /= q; u = X * nx + Y * ny; bx2 = dy * nz - dz * ny; by2 = dz * nx - dx * nz; bz2 = dx * ny - dy * nx; v = X * bx2 + Y * by2 + Z * bz2
    v += .9 * l * l * (1 if i == 0 else 1.2) - 3.2 * u * u + .0; return max(abs(v) - .0055 * (1.32 - sat(t)), abs(u) - w, abs(l - L * .45) - L * .55) * .72, t, u / (w + 1e-5)
@njit(**J)
def nim_s(x, y, z):
    ax = abs(x); d = ell(x, y, z, 0., .085, 0., .124, .112, .112); d = smin(d, ell(ax, y, z, .055, .045, .055, .055, .045, .050), .04); d = smin(d, ell(x, y, z, 0., .062, .108, .020, .012, .014), .02); b = polys(x, y, z, NP_, NR, NS, NE, .014, .05)[0]; d = smin(d, b, .035)
    for i in range(3): d = smin(d, nim_ear(x, y, z, i)[0], .014)
    e = ell(ax, y, z, .053, .086, .0935, .0300, .0355, .0230); d = smax(d, -(e - .003), .008); d = min(d, ell(ax, y, z, .053, .086, .0915, .0290, .0345, .0225)); d = smax(d, -(cap(ax, y, z, 0., .040, .118, .014, .043, .116, .0022, .0014)[0]), .004)
    for i in range(3): a = (-.35, 0., .35)[i]; d = smin(d, cap(x, y, z, .05 * a, .185, .03, .17 * a, .235 - .03 * abs(a), .035 - .02 * abs(a), .005, .0035)[0], .008); d = min(d, len3(x - .17 * a, y - .238 + .03 * abs(a), z - .035 + .02 * abs(a)) - .0095)
    return d
@njit(**J)
def nim_f(x, y, z, k): return .0009 * fbm(x * 60, y * 60, z * 60, 3) + .0010 * worley(x * 95, y * 95, z * 95)[0]
@njit(**J)
def nim_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    ax = abs(x); n = fbm(x * 14, y * 14, z * 14, 3) * .5 + .5
    if ell(ax, y, z, .053, .086, .0915, .0290, .0345, .0225) < .0012 and nz > -.2:
        X = (ax - .051) / .029; Y = (y - .086) / .0345; r = hyp(X, Y); g = ss(.35, .55, r) * ss(.88, .70, r) * (.35 + .65 * ss(.6, -.6, Y)); hl = ss(.17, .11, hyp((x - (.053 if x > 0 else -.053)) / .029 + .30, Y - .36)); h2 = ss(.09, .05, hyp((x - (.053 if x > 0 else -.053)) / .029 - .30, Y + .34)); e = add3(mul3((.20, .75, .95), g), mul3((1., 1., 1.), max(hl, h2 * .6))); return .015, .02, .04, .05, 0., min(e[0], 1.), min(e[1], 1.), min(e[2], 1.)
    be = ss(.02, .10, z + .35 * (.05 - y)) * ss(.20, .02, y); m2 = fbm(x * 34 + 5, y * 34, z * 34, 3) * .5 + .5; c = mix3((.075, .185, .290), (.24, .46, .56), n * .7 + m2 * .4); c = mix3(c, (.62, .80, .80), be * .8); c = mix3(c, (.30, .22, .52), ss(.5, .75, fbm(x * 9 + 2, y * 9, z * 9, 2) * .5 + .5) * .45); c = mul3(c, .55 + .55 * ao); vn = ss(.90, .99, 1 - abs(noise(x * 24 + n * 2, y * 24, z * 24 - n * 2))) * (1 - be); e = add3(mul3((.10, .42, .55), .16 + .34 * be), mul3((.18, .75, .90), vn * .30)); q = 9.
    for i in range(3):
        d, a, u = nim_ear(x, y, z, i)
        if d < .004 and a > .08: v = max(ss(.18, .03, abs(u)), ss(.22, .06, abs(((a * 7 - abs(u) * 1.5) % 1.) - .5)) * .6); m = mix3((.20, .85, .95), (1., .52, .80), ss(.25, 1., a)); c = mix3((.30, .42, .55), m, .4); e = mul3(m, .30 + .5 * v + .35 * ss(.75, 1., a))
    if y > .195 and ax < .09 and z > .005 and len3(ax - .0595 * (1. if ax > .03 else 0.), 0., 0.) < .02: k = ss(.205, .228, y); e = mix3(e, (1., .80, .50), k); c = mix3(c, (1., .85, .6), k)
    w, _, hh = worley(x * 26, y * 26, z * 26); f = (1 - ss(.12, .24, w)) * (1. if hh > .52 else 0.) * ss(.10, -.02, z * nz * 9 - .5 * abs(nx)); e = add3(e, mul3((.7, 1., .95), f * .55)); ch = ss(.028, .010, len3(ax - .088, (y - .046) * 1.3, z - .085)); e = add3(e, mul3((1., .42, .58), ch * .35)); k = ss(-.08, -.25, y); e = add3(e, mul3(mix3((.25, .9, 1.), (.75, .5, 1.), k), k * .55)); mo = cap(ax, y, z, 0., .040, .118, .014, .043, .116, .0022, .0014)[0]; k = ss(.004, .001, mo); e = mul3(e, 1 - .9 * k); c = mul3(c, 1 - .8 * k); so = ss(.010, .001, ell(ax, y, z, .053, .086, .0935, .0300, .0355, .0230)); e = mul3(e, 1 - .55 * so); c = mul3(c, 1 - .35 * so)
    return c[0], c[1], c[2], .32, 0., min(e[0], 1.), min(e[1], 1.), min(e[2], 1.)
def nim(): build('nim', nim_s, nim_c, (-.27, -.285, -.24), (.27, .30, .18), .0030, 8000, nim_f, 1024, R=.09, eps=.0007, slack=2.2, keep=.0005, weight=lambda v: np.where(v[:, 1] > -.02, .85, .5), nrm=512)

if __name__ == '__main__':
    for n in sys.argv[1:] or ['manta', 'strider', 'nim']: globals()[n]()
