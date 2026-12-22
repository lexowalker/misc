"""Stand-in flora: tree, mushroom, bulbs, bouncer, fan, lantern. python flora.py [names...]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from sdf import *
rng = np.random.default_rng

# ---------- tree, 14 m: braided trunk, knuckled roots, clawing limbs, layered leaf plates, hanging moss
_r = rng(8); _t = Strands()
for i in range(3): # three stems braided into one trunk
    a0 = i * 2.094; P = []
    for k in range(7):
        y = k * 1.15 - .25; a = a0 + k * .55; q = (.46 - .035 * k) * (1.25 if k == 0 else 1); P.append([q * math.cos(a) + .55 * math.sin(k * .62), y, q * math.sin(a) + .35 * math.sin(k * .8 + 1)])
    _t.add(P, [.72, .52, .46, .44, .40, .36, .30], 15)
TOP = np.array([.55 * math.sin(6 * .62), 6.4, .35 * math.sin(6 * .8 + 1)])
for i in range(9): # roots, some arch clear of the ground
    a = i * .698 + _r.uniform(-.2, .2); l = _r.uniform(2.1, 3.9); h = _r.uniform(.5, 1.7); s = _r.uniform(-.5, .5); c = lambda q, b: (q * math.cos(a + b), q * math.sin(a + b)); p1, p2, p3, p4 = c(.45, 0), c(l * .36, s * .3), c(l * .72, s * .8), c(l, s * 1.5)
    _t.add([[p1[0], h, p1[1]], [p2[0], h * .62, p2[1]], [p3[0], .12 + .22 * (i % 3), p3[1]], [p4[0], -.25, p4[1]]], [.42, .30, .19, .06], 9)
TIPS = []
for i in range(7): # limbs
    a = i * .9 + _r.uniform(-.25, .25); l = _r.uniform(3.4, 5.4); up = _r.uniform(2.6, 6.4); st = TOP + [0, -_r.uniform(.2, 2.2), 0]; d = np.array([math.cos(a), 0, math.sin(a)]); sd = np.array([-d[2], 0, d[0]]); w = _r.uniform(-.9, .9, 4)
    P = [st, st + d * l * .22 + sd * w[0] * .4 + [0, up * .30, 0], st + d * l * .5 + sd * w[1] + [0, up * .42, 0], st + d * l * .78 + sd * w[2] + [0, up * .78, 0], st + d * l + sd * w[3] + [0, up * .86, 0]]
    _t.add(P, [.34, .27, .19, .12, .035], 13); C = curve(P, 13); TIPS += [C[12], C[9]]
    for j in range(3): # forks
        k = [5, 8, 10][j]; b = C[k]; e = d * _r.uniform(.6, 1.6) + sd * _r.uniform(1.0, 2.0) * (-1) ** (j + i) + [0, _r.uniform(.3, 1.7), 0]; m = b + e * .5 + _r.uniform(-.3, .3, 3); _t.add([b, m, b + e, b + e * 1.35 + [0, -.25, 0]], [.13, .09, .055, .02], 7); TIPS += [b + e, m + [0, .2, 0]]
TP, TR, TS, TE = _t.arrays(); TIPS = np.array(TIPS)
SH = [] # shelf fungi spiralling up the trunk
for i in range(15): a = i * 1.9; y = .8 + i * .33 + _r.uniform(-.15, .15); SH.append([a, y, _r.uniform(.13, .30) * (1.1 - y * .09)])
SHP = np.zeros((15, 4))
@njit(**J)
def tree_w(x, y, z):
    d, i, t = polys(x + .06 * noise(x * 1.5, y * 1.5, z * 1.5), y, z + .06 * noise(x * 1.5 + 9, y * 1.5, z * 1.5), TP, TR, TS, TE, .30, 1.2); return d, i, t
@njit(**J)
def tree_b(x, y, z):
    d, i, t = tree_w(x, y, z)
    if d < .6:
        w = 1. if i < 3 else .6; r = ridged(x * 1.7 + y * .25, y * .33, z * 1.7 - y * .2, 3); d -= (.13 * (r - .55) * w + .10 * fbm(x * 1.1, y * .8, z * 1.1, 3)) * ss(8.5, 1.5, y) * .9
        kx, _, kh = worley(x * .8, y * .55, z * .8); d += .16 * (1 - ss(.10, .28, kx)) * (1. if kh > .72 else 0.) * ss(7., 4., y)
    return d
def _place_shelves():
    for i, (a, y, r) in enumerate(SH):
        o = np.array([.55 * math.sin((y + .25) / 1.15 * .62), y, .35 * math.sin((y + .25) / 1.15 * .8 + 1)]); d = np.array([math.cos(a), 0, math.sin(a)]); q = 3.
        while q > .05 and tree_b(*(o + d * q)) > .02: q -= .03
        SHP[i] = [*(o + d * q), r]
_place_shelves()
@njit(**J)
def shelf_d(x, y, z, S):
    b = 1e9; e = 0.
    for i in range(len(S)):
        X = x - S[i, 0]; Y = y - S[i, 1]; Z = z - S[i, 2]; r = S[i, 3]; q = hyp(X, Z)
        d = max(q - r - .02 * noise(x * 9, y, z * 9), abs(Y - .10 * q * q / r + .05 * r) - .16 * r * math.sqrt(max(0., 1 - (q / r) ** 2)) - .012) * .75
        if d < b: b = d; e = q / r
    return b, e
@njit(**J)
def tree_s(x, y, z):
    d = tree_b(x, y, z)
    if .3 < y < 6.5 and d < .5: d = min(d, shelf_d(x, y, z, SHP)[0])
    return max(d, -y - .3)
@njit(**J)
def tree_f(x, y, z, k):
    if k > 0: return 0.
    r = ridged(x * 4.6 + y * .7, y * .9, z * 4.6 - y * .5, 4); c = ridged(x * 11, y * 3.1, z * 11, 3); return .055 * (r - .5) + .018 * (c - .5) + .008 * fbm(x * 26, y * 20, z * 26, 3)
LEAFC = np.array([[.10, .20, .17], [.13, .26, .20], [.09, .16, .19], [.18, .27, .16], [.08, .15, .14], [.12, .22, .25]])
@njit(**J)
def tree_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    if kd >= 10: # leaves
        c = LEAFC[kd - 10]; v = 1 - ss(.02, .10, abs(s)); q = abs(((t * 9 - abs(s) * 2.2) % 1.) - .5); v = max(v, (1 - ss(.05, .16, q)) * .55); m = .75 + .45 * noise(x * 12, y * 12, z * 12); ed = ss(.55, 1., abs(s)); tip = ss(.55, 1., t)
        e = add3(mul3((.10, .62, .52), v * .42 * (1 - .8 * t)), mul3((.18, .80, .62) if kd % 2 == 0 else (.34, .42, .95), tip * (.62 if kd % 2 == 0 else .36))); return c[0] * m + .06 * v, c[1] * m + .10 * v, c[2] * m + .08 * v, .42, 0., e[0], e[1], e[2]
    if kd == 2: # moss veils
        g = .6 + .5 * noise(s * 3, t * 30, x * 3); e = ss(.80, 1., t) * .55; return .16 * g, .23 * g, .15 * g, .9, 0., .25 * e, .95 * e, .72 * e
    n = noise(x * 2.2, y * .7, z * 2.2) * .5 + .5; c = mix3((.105, .09, .095), (.34, .29, .27), sat((h + .035) * 11.) * .7 + .3 * n); c = mul3(c, .65 + .45 * ao); ro = .78 - .22 * n; e = (0., 0., 0.)
    c = mix3(c, (.23, .25, .27), ss(.55, .9, fbm(x * 1.4, y * 1.4, z * 1.4, 3) * .5 + .62) * .5)
    k = ss(.05, .75, ny * .8 + .55 * ss(3.6, .2, y) + .5 * fbm(x * 1.8, y * 1.3, z * 1.8, 3)) * ss(-.03, .02, h + .012); g = noise(x * 24, y * 24, z * 24) * .5 + .5; c = mix3(c, mix3((.06, .11, .065), (.22, .31, .14), g), k); ro = mix(ro, .92, k)
    b = tree_b(x, y, z)
    if .3 < y < 6.5 and b > .012:
        d, q = shelf_d(x, y, z, SHP)
        if d < .02: u = ss(.15, -.5, ny); c = mix3((.42, .34, .27), (.30, .62, .56), u); e = add3(mul3((.25, .98, .80), u * .85), mul3((.35, .95, .75), ss(.78, 1., q) * .5)); ro = .4; return c[0], c[1], c[2], ro, 0., e[0], e[1], e[2]
    r = ridged(x * 4.6 + y * .7, y * .9, z * 4.6 - y * .5, 4); sap = (1 - ss(.16, .30, r)) * ss(3.4, .4, y) * ss(.50, .72, fbm(x * .9 + 5, y * .7, z * .9, 2) * .5 + .5); e = mul3((.10, .80, .66), sap * .7)
    w1, w2, q = worley(x * 4.5, y * 4.5, z * 4.5); sp = (1 - ss(.10, .19, w1)) * (1. if q > .80 else 0.) * ss(5.5, 1., y); e = add3(e, mul3((.45, 1., .70), sp * .8))
    return c[0], c[1], c[2], sat(ro), 0., e[0], e[1], e[2]
def tree_extra(low):
    R = rng(21); ex = []; cen = np.array([.4, 8.6, .3]); n = 6 if not low else 4; per = [[] for _ in range(n)]
    for ti, T in enumerate(TIPS): # each limb end carries a drooping plate of leaves
        cnt = (34 if ti % 4 < 2 else 25) if not low else 9; rad = R.uniform(.9, 1.5)
        for i in range(cnt):
            a = R.uniform(0, math.tau); q = rad * math.sqrt(R.random()); p = T + [q * math.cos(a), .22 - .42 * (q / rad) ** 2 + R.uniform(-.14, .14), q * math.sin(a)]; out = np.array([math.cos(a), R.uniform(-.75, .1), math.sin(a)]) + R.uniform(-.35, .35, 3)
            s = R.uniform(.85, 1.5) * (1.12 if not low else 2.2); F = frame(out, roll=R.uniform(-.5, .5)); F = F if F[1, 2] > 0 else F * [-1, 1, -1]; b = p - cen; b = b / np.linalg.norm(b); per[R.integers(n)].append((np.c_[F * s, p], b, .45))
    for i in range(n):
        v, t, st = leaf_mesh(.46, .125, .3, .3 + .1 * i, 0 if low else 1); o = np.array([60. + 4 * i, 0, 0]); ex.append(dict(v=v + o, t=t, st=st, kind=10 + i, uvk=7. if not low else 5., inst=per[i], origin=o))
    v, t, st = strip([[0, -y, .06 * math.sin(y * 2.4)] for y in np.linspace(0, 1.6, 5 if not low else 3)], .055 if not low else .10, (0, 0, 1)); o = np.array([90., 0, 0]); I = [] # moss
    k = [i for i in range(3 + 9, len(TS))]
    for i in range(64 if not low else 14):
        q = k[R.integers(len(k))]; u = R.integers(int(TS[q, 0]) + 1, TE[q] - 1); p = TP[u] + [0, -TR[u] * .7, 0]; a = R.uniform(0, math.tau); s = R.uniform(.5, 1.5); F = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]).T * [R.uniform(.7, 1.6), s, 1]; I.append((np.c_[F, p], None, 0))
    ex.append(dict(v=v + o, t=t, st=st, kind=2, uvk=2.5, inst=I, origin=o)); return ex
def tree(): build('tree', tree_s, tree_c, (-4.8, -.4, -4.8), (5.2, 13.6, 4.8), .045, 12000, tree_f, 1024, R=1.2, eps=.012, extra=tree_extra, lod=(2200, 512), double=True, weight=lambda v: np.clip(1.05 - v[:, 1] / 11, .3, 1), post=lambda v: v * [1.08, 1.08, 1.08])

# ---------- mushroom, 10 m
MR = 4.7
@njit(**J)
def cap_top(q, a): # height of the cap surface over normalised radius
    return 9.75 - 2.6 * q ** 2.3 - .35 * ss(.86, 1., q) + .10 * math.sin(a * 5 + 1.3) * q * q + .06 * math.sin(a * 11) * q ** 4
@njit(**J)
def mush_s(x, y, z):
    x += .10 * noise(x * .5, y * .4, z * .5); a = math.atan2(z, x); r = hyp(x, z); R = MR * (1 + .035 * math.sin(a * 3 + .7) + .02 * math.sin(a * 7)); q = r / R; Q = min(q, 1.); T = cap_top(Q, a)
    und = T - .16 - 1.55 * (1 - Q) ** .8 * ss(1.0, .55, Q) - .20 * (1 - Q); d = max(y - T - .05 * fbm(x * 1.5, 0., z * 1.5, 3), und + .05 * abs(math.sin(a * 24)) * ss(.2, .5, Q) * ss(1., .9, Q) - y, (r - R)) * .55
    d = d - .03; sx = .55 * math.sin(y * .42) - .10; sz = .30 * math.sin(y * .5 + 1.) - .3; sr = .52 + .42 * math.exp(-y * .85) + .30 * ss(6.4, 8.6, y); k = hyp(x - sx * ss(8.5, 5., y), z - sz * ss(8.5, 5., y)); aa = math.atan2(z - sz, x - sx) + y * .16
    st = (k - sr - .035 * math.sin(aa * 9) * ss(8., 4., y) - .05 * fbm(x * 1.4, y * .5, z * 1.4, 3)) * .8; st = max(st, y - 9., -y - .2); d = smin(d, st, .35)
    sk = 5.75 + .10 * math.sin(aa * 6); rr = k; d = smin(d, max(abs(y - sk + .42 * (rr - .5) ** 1.5 * 1. if rr > .5 else abs(y - sk)) - .045, rr - 1.45 - .1 * math.sin(aa * 6)) * .7, .10) # ring skirt
    for i in range(4): # young ones at the foot
        an = i * 1.7 + .4; ds = 1.25 + .25 * (i % 2); h = (1.9, 1.1, 1.5, .8)[i]; cr = h * .42; px = x - ds * math.cos(an) - .12 * y; pz = z - ds * math.sin(an); q = hyp(px, pz); b = cap(px, y, pz, 0., -.2, 0., 0., h, 0., .16 * h ** .5, .07 * h ** .5)[0]
        c = max(y - (h + .12 - .75 * h * .42 * (q / cr) ** 2), (h - .10 - .75 * h * .42 * (q / cr) ** 2 * 1.1) - y, q - cr) * .6 - .02; d = min(d, smin(b, c, .08))
    return d
@njit(**J)
def mush_f(x, y, z, k):
    if k > 0: return 0.
    X = x + .10 * noise(x * .5, y * .4, z * .5); a = math.atan2(z, X); r = hyp(X, z); R = MR * (1 + .035 * math.sin(a * 3 + .7) + .02 * math.sin(a * 7)); q = min(r / R, 1.); T = cap_top(q, a); th = .16 + 1.55 * (1 - q) ** .8 * ss(1.0, .55, q) + .20 * (1 - q)
    if y > T - th * .45 - .02 and y > 6.: # cap skin
        w, w2, h = worley(x * 1.3, y * 1.3, z * 1.3); return .040 * fbm(x * 2.2, y * 2.2, z * 2.2, 3) + .045 * (1 - ss(.12, .30, w)) * (1. if h > .45 else 0.)
    if r > 1.05 and y > 6. and y > T - th - .35: return .10 * (abs(math.sin(a * 48)) ** .7) + .03 * abs(math.sin(a * 130 + r * .6)) # gills
    return .030 * math.sin(a * 26 + y * 1.2 + 2 * noise(x, y * .5, z)) * ss(.0, .8, y) + .02 * fbm(x * 5, y * 1.6, z * 5, 4)
@njit(**J)
def mush_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    if kd == 1: # rim tendrils
        k = 1 - t; e = mix3((.30, .90, 1.), (.95, .42, 1.), t); g = .35 + .65 * ss(.25, 1., t); return .3, .5, .55, .35, 0., e[0] * g, e[1] * g, e[2] * g
    a = math.atan2(z, x); r = hyp(x, z); q = r / MR; T = cap_top(min(q, 1.), a); n = fbm(x * .9, y * .9, z * .9, 4) * .5 + .5; ro = .3; e = (0., 0., 0.)
    x0, z0 = x, z; x += .10 * noise(x * .5, y * .4, z * .5); a = math.atan2(z, x); r = hyp(x, z); R = MR * (1 + .035 * math.sin(a * 3 + .7) + .02 * math.sin(a * 7)); q = min(r / R, 1.); T = cap_top(q, a); th = .16 + 1.55 * (1 - q) ** .8 * ss(1.0, .55, q) + .20 * (1 - q); stem_k = hyp(x + .1, z + .3)
    if y > T - th * .45 - .02 and y > 6.: # cap skin: deep plum to teal, wet, spotted
        c = mix3((.25, .09, .30), (.09, .24, .34), ss(.45, 1., q + (n - .5) * .5)); c = mul3(c, .7 + .6 * n); w, w2, hh = worley(x * 1.3, y * 1.3, z * 1.3); sp = (1 - ss(.10, .27, w)) * (1. if hh > .45 else 0.); f = 1 - ss(.0, .5, w)
        sc = mix3((.98, .35, .82), (.35, .95, .95), ss(.55, .9, hh)); e = add3(mul3(sc, sp * .85), mul3(sc, f * .10)); c = mix3(c, sc, sp * .5); rad = abs(((a * 12 / math.pi + .6 * noise(x * .8, y * .8, z * .8)) % 1.) - .5); vein = (1 - ss(.02, .07, rad)) * ss(.45, .95, q) * .28; e = add3(e, mul3(mix3((.75, .40, .98), (.25, .85, .95), ss(.5, .95, q)), vein + .70 * ss(.93, 1., q) + .05 * n))
        ro = .24 + .25 * n
    elif y > T - th - .35 and y > 6. and r > 1.05: # gills: brightest near the stem and in the folds
        g = abs(math.sin(a * 48)) ** .7; k = ss(1., .1, q); c = mix3((.12, .30, .34), (.42, .72, .70), g); b = .42 + .58 * k; f = .45 + .55 * g; m = mix3((.16, .86, .95), (.55, .50, 1.), ss(.45, .95, q + .15 * noise(x, y, z))); e = mul3(m, b * f * (.8 + .3 * n)); ro = .5
    else: # stem
        aa = a * 26 + y * 1.2 + 2 * noise(x, y * .5, z); g = math.sin(aa) * .5 + .5; c = mix3((.17, .20, .24), (.52, .55, .52), g * .5 + n * .45); c = mul3(c, .6 + .5 * ao); up = ss(3.6, 8.4, y); w, w2, hh = worley(x * 2.6, y * 1.7, z * 2.6); sp = (1 - ss(.12, .26, w)) * (1. if hh > .62 else 0.) * ss(.4, 1.6, y)
        e = add3(mul3((.18, .82, .88), up * up * .60 * (.6 + .4 * g)), mul3((.40, 1., .85), sp * .8)); ro = .42 + .2 * n
        if y < 2.4 and hyp(x, z) > 1.0: # young caps
            u = ss(.1, -.3, ny); e = add3(e, mul3((.35, .90, 1.), u * .8 + .12)); c = mix3(c, (.25, .16, .35), ss(.2, .8, ny))
        k = ss(1.1, .1, y + .5 * n) * .9; c = mix3(c, (.13, .19, .10), k); ro = mix(ro, .9, k); e = mul3(e, 1 - k)
    return c[0], c[1], c[2], sat(ro), 0., e[0], e[1], e[2]
def mush_extra(low):
    R = rng(4); ex = [];
    if low: return []
    v, t, st = strip([[.05 * math.sin(y * 5), -y, .05 * math.sin(y * 7)] for y in np.linspace(0, 1., 5)], .05, (0, 0, 1)); o = np.array([60., 0, 0]); I = []
    for i in range(46):
        a = i * math.tau / 46 + R.uniform(-.05, .05); r = MR * R.uniform(.80, 1.0); s = R.uniform(.5, 2.4); c, d = math.cos(a), math.sin(a); I.append((np.c_[np.array([[-d, 0, c], [0, 1, 0], [c, 0, d]]).T * [1, s, 1], [r * c, cap_top(r / MR, a) - .18, r * d]], None, 0))
    return [dict(v=v + o, t=t, st=st, kind=1, uvk=3., inst=I, origin=o)]
def mushroom(): build('mushroom', mush_s, mush_c, (-5.3, -.3, -5.3), (5.3, 10.2, 5.3), .042, 9000, mush_f, 1024, R=1.4, eps=.012, extra=mush_extra, lod=(1400, 512), double=True, weight=lambda v: np.where(v[:, 1] > 6, .75, .55))

# ---------- bulbs, 1.2 m cluster of lantern pods
_b = rng(12); _s = Strands(); _p = []
for i in range(7):
    a = i * 2.4 + .3; h = [1.02, .84, .70, .58, .90, .46, .34][i]; q = .08 + .30 * (1 - h) + .05 * (i % 2); x, z = q * math.cos(a), q * math.sin(a); r = .095 + .06 * h; tl = .35
    _s.add([[x * .3, -.05, z * .3], [x * .9, h * .42, z * .9], [x * 1.5, h - r * 1.1, z * 1.5]], [.030, .020, .016], 9); _p.append([x * 1.5, h, z * 1.5, r, a])
BP, BR, BS, BE = _s.arrays(); PO = np.array(_p)
@njit(**J)
def pod(x, y, z):
    b = 1e9; ii = 0; X = Y = Z = 0.
    for i in range(len(PO)):
        p = PO[i]; r = p[3]; dx = (x - p[0]) / r; dy = (y - p[1]) / r; dz = (z - p[2]) / r; a = math.atan2(dz, dx); w = 1 - .10 * abs(math.sin(a * 4)) ** 3 * 0 + .05 * math.cos(a * 8); k = .5 + .5 * sat(dy + .6); q = hyp(dx, dz)
        yy = dy; prof = w * math.sqrt(max(0., 1 - (yy / 1.15) ** 2)) * (1 - .28 * ss(.2, 1.1, yy)); d = (max(q - prof, abs(yy) - 1.15) * .6) * r; tip = cap(dx, dy, dz, 0., 1.0, 0., .15, 1.55, 0., .13, .02)[0] * r; d = smin(d, tip, .03)
        if d < b: b = d; ii = i; X = dx; Y = dy; Z = dz
    return b, ii, X, Y, Z
@njit(**J)
def bulbs_leaf(x, y, z):
    a = math.atan2(z, x); q = hyp(x, z); k = math.floor((a + math.pi) / math.tau * 9.); am = (k + .5) / 9 * math.tau - math.pi; r = q * math.cos(a - am); u = q * math.sin(a - am); L = .40 + .12 * h3(int(k), 2, 3); t = sat(r / L); w = .085 * math.sin(math.pi * min(1., t ** .7)) ; h = .04 + .30 * t * (1.25 - t) * (.6 + h3(int(k), 5, 3)); return max(abs(y - h - 1.4 * u * u) - .007, abs(u) - w, r - L) * .6, t, u / (w + 1e-4)
@njit(**J)
def bulbs_s(x, y, z):
    d = polys(x, y, z, BP, BR, BS, BE, .02, .1)[0]; d = smin(d, pod(x, y, z)[0], .015); d = min(d, bulbs_leaf(x, y, z)[0]); return max(smin(d, ell(x, y, z, 0., 0., 0., .20, .07, .20), .06), -y - .03)
@njit(**J)
def bulbs_f(x, y, z, k):
    d, i, X, Y, Z = pod(x, y, z)
    if d < .006: a = math.atan2(Z, X); return .006 * abs(math.cos(a * 4)) ** 8 + .002 * abs(math.sin(a * 12 + 2 * noise(X * 3, Y * 3, Z * 3))) + .0015 * noise(x * 60, y * 60, z * 60)
    return .004 * fbm(x * 30, y * 12, z * 30, 3)
@njit(**J)
def bulbs_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    d, i, X, Y, Z = pod(x, y, z)
    if d < .006:
        a = math.atan2(Z, X); rib = abs(math.cos(a * 4)) ** 10; net = 1 - ss(.0, .09, abs(math.sin(a * 6 + 1.5 * noise(X * 2.5, Y * 2.5, Z * 2.5 + i)) )); k = ss(1.1, .1, abs(Y + .25)); m = mix3((1., .62, .22), (.96, .32, .62), ss(-.2, 1.1, Y)) if i % 3 != 1 else mix3((.25, .95, .85), (.45, .45, 1.), ss(-.2, 1.1, Y)); g = (.28 + .72 * k) * (1 - .75 * rib) * (1 - .4 * net); e = mul3(m, g); c = mix3(mul3(m, .6), (.16, .12, .15), rib * .8 + net * .3); return c[0], c[1], c[2], .22, 0., e[0], e[1], e[2]
    l, u, v = bulbs_leaf(x, y, z)
    if l < .004: q = (1 - ss(.03, .16, abs(v))); r = (1 - ss(.05, .2, abs(((u * 8 - abs(v) * 1.6) % 1.) - .5))) * .5; g = .7 + .5 * noise(x * 22, y * 22, z * 22); c = mul3((.09, .20, .19), g); e = mul3((.14, .75, .68), max(q, r) * .45 * (1 - u * .4)); return c[0], c[1], c[2], .38, 0., e[0], e[1], e[2]
    g = .7 + .5 * noise(x * 40, y * 12, z * 40); return .20 * g, .22 * g, .18 * g, .6, 0., .0, .06 * y, .05 * y
def bulbs(): build('bulbs', bulbs_s, bulbs_c, (-.72, -.05, -.72), (.72, 1.32, .72), .008, 3000, bulbs_f, 512, R=.18, keep=.0005, weight=lambda v: np.where(v[:, 1] > .3, .8, .5))

# ---------- bouncer, radius 1 springy cap
@njit(**J)
def bnc_s(x, y, z):
    a = math.atan2(z, x); r = hyp(x, z); R = .97 + .025 * math.sin(a * 8); q = min(r / R, 1.); T = .46 - .13 * q ** 3 - .05 * (1 - q) ** 2 * 1.6 + .012 * math.sin(a * 16) * q * q; U = .30 - .20 * (1 - q ** 1.5); d = smax(smax(y - T, U - y, .05), r - R, .10) * .75
    st = max(r - .30 - .30 * math.exp(-y * 9) - .03 * math.sin(a * 7), y - .3, -y - .06) * .8; return smin(d, st, .12)
@njit(**J)
def bnc_f(x, y, z, k):
    a = math.atan2(z, x); r = hyp(x, z)
    if y > .27: w, _, h = worley(x * 5.5, 0., z * 5.5); return .010 * (1 - ss(.15, .35, w)) * (1. if h > .4 else 0.) + .008 * fbm(x * 9, y * 9, z * 9, 3) - .010 * (1 - ss(.02, .05, abs(r - .52)))
    return .018 * abs(math.sin(a * 36)) ** .7
@njit(**J)
def bnc_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    a = math.atan2(z, x); r = hyp(x, z); n = fbm(x * 3, y * 3, z * 3, 3) * .5 + .5
    if ny > .1 and y > .25:
        rp = .5 + .5 * math.cos((r - .05 * math.sin(a * 8)) * 15.); w, _, hh = worley(x * 5.5, 0., z * 5.5); sp = (1 - ss(.12, .32, w)) * (1. if hh > .4 else 0.); m = mix3((.20, 1., .86), (.98, .32, .80), ss(.25, .95, r)); g = .22 + .33 * rp * rp + .55 * sp + .5 * ss(.88, .99, r); ry = (1 - ss(.05, .16, abs(((a * 16 / math.tau * 1.) % 1.) - .5))) * ss(.2, .9, r) * .25; e = mul3(m, min(1., g * (.75 + .4 * n) + ry)); c = mix3((.10, .22, .30), m, .35 * g); return c[0], c[1], c[2], .22, 0., e[0], e[1], e[2]
    g = abs(math.sin(a * 36)) ** .7; k = ss(.25, .9, r); e = mul3(mix3((.15, .70, .72), (.85, .35, .95), k), (.30 + .55 * g) * ss(.04, .22, y)); c = mix3((.14, .18, .2), (.45, .5, .5), g * n); return c[0], c[1], c[2], .5, 0., e[0], e[1], e[2]
def bouncer(): build('bouncer', bnc_s, bnc_c, (-1.12, -.08, -1.12), (1.12, .62, 1.12), .013, 4000, bnc_f, 512, R=.3)

# ---------- fan, 2.2 m glowing sea-fan fronds
@njit(**J)
def fan_q(x, y, z, i):
    """frond i in its own frame: radius, angle, offset from its ruffled sheet"""
    yaw = (0.15, 2.2, 4.2, 1.2, 3.3)[i]; sc = (1., .80, .72, .52, .46)[i]; X, Z = rot(x, z, yaw); Z -= .05; y = y / sc; X /= sc; Z /= sc; Z -= .16 * y * y * .9; r = hyp(X, y); a = math.atan2(X, y + .02); return r, a, Z - .035 * math.sin(a * 9 + i) * ss(.3, 2., r) - .10 * X * X, sc
@njit(**J)
def fan_d(x, y, z):
    b = 1e9; R = 0.; A = 0.; ii = 0
    for i in range(5):
        r, a, o, sc = fan_q(x, y, z, i); k = abs(((a * 9.) % 1.) - .5) * 2; ed = 2.15 * (1 - .16 * (a / .8) ** 2) * (.90 + .10 * (1 - k * k)) ; d = max(abs(o) - .012 - .010 * (1 - r / 2.2), r - ed, abs(a) - .80 * ss(-.1, .7, r) - .02, -y) * .55 * sc
        if d < b: b = d; R = r; A = a; ii = i
    return b, R, A, ii
@njit(**J)
def fan_s(x, y, z):
    d = fan_d(x, y, z)[0]; return max(smin(d, ell(x, y, z, 0., 0., 0., .24, .16, .24), .08), -y - .05)
@njit(**J)
def fan_v(r, a):
    """branching veins"""
    v = 0.; q = 0.
    for i in range(3):
        f = (4.5, 9., 18.)[i]; w = (.05, .085, .13)[i]; k = abs(((a * f + .06 * math.sin(r * 9 + i)) % 1.) - .5); v = max(v, ss(w * 1.6, w * .5, abs(k - 0.)) * ss((.0, .55, 1.15)[i], (.15, .8, 1.5)[i], r) * (1., .8, .55)[i])
    return v
@njit(**J)
def fan_f(x, y, z, k):
    d, r, a, i = fan_d(x, y, z); return .012 * fan_v(r, a) + .003 * noise(x * 30, y * 30, z * 30)
@njit(**J)
def fan_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    d, r, a, i = fan_d(x, y, z); v = fan_v(r, a); n = noise(x * 6, y * 6, z * 6) * .5 + .5; b = mix3((.09, .13, .24), (.30, .12, .38), ss(.4, 2.1, r)); m = mix3((.18, .85, .95), (1., .36, .78), ss(.5, 2.1, r + .2 * n)) if i % 2 == 0 else mix3((.20, .95, .70), (.40, .50, 1.), ss(.5, 2.1, r)); g = v * (.35 + .5 * ss(.2, 2., r)) + .40 * ss(1.80, 2.12, r); e = mul3(m, min(1., g)); c = mix3(mul3(b, .7 + .6 * n), m, v * .35); return c[0], c[1], c[2], .36, 0., e[0], e[1], e[2]
def fan(): build('fan', fan_s, fan_c, (-1.9, -.08, -1.9), (1.9, 2.4, 1.9), .015, 3000, fan_f, 512, R=.3, slack=2.2)

# ---------- lantern, 2.6 m: a living branch bent into a crook, holding a cage of amber glass
_l = Strands().add([[0, -.1, 0], [.03, .5, .02], [-.05, 1.1, .02], [.02, 1.7, -.02], [-.04, 2.15, 0], [.08, 2.50, .02], [.34, 2.55, .02], [.50, 2.40, 0], [.47, 2.28, 0]], [.075, .058, .05, .046, .044, .040, .032, .022, .014], 30)
for i in range(5): a = i * 1.257; _l.add([[0, .22, 0], [.10 * math.cos(a), .06, .10 * math.sin(a)], [.30 * math.cos(a + .3), -.05, .30 * math.sin(a + .3)]], [.045, .036, .012], 7)
_l.add([[-.04, 1.9, 0], [-.18, 2.1, .06], [-.22, 2.32, .02]], [.03, .018, .005], 6); LP, LR, LS, LE = _l.arrays(); LX, LY = .47, 1.93
@njit(**J)
def lan_g(x, y, z): return ell(x, y, z, LX, LY, 0., .125, .185, .125)
@njit(**J)
def lan_m(x, y, z):
    X = x - LX; Y = y - LY; r = hyp(X, z); a = math.atan2(z, X); pr = .150 * math.sqrt(max(0., 1 - (Y / .25) ** 2)); k = abs(((a * 6 / math.tau) % 1.) - .5) * math.tau / 6 * max(r, .02); d = max(hyp(r - pr, 0.) , k) - .010; d = max(d, abs(Y) - .235)
    d = min(d, torus(X, Y - .195, z, .092, .016), torus(X, Y + .195, z, .092, .016), torus(X, Y, z, .150, .009)); rf = max(r - .175 * (1 - ss(0., .16, Y - .19)) ** 1.0 - .01, abs(Y - .27) - .085); d = min(d, rf * .7, cap(X, Y, z, 0., .30, 0., 0., .40, 0., .02, .010)[0], torus(X, z, Y - .375, .03, .007)); return min(d, cap(X, Y, z, 0., -.19, 0., 0., -.33, 0., .035, .003)[0])
@njit(**J)
def lan_w(x, y, z):
    d, i, t = polys(x, y, z, LP, LR, LS, LE, .04, .15); return (d - .010 * ridged(x * 16, y * 3, z * 16, 2) * ss(0., .5, 2.3 - y) + .004) * .9
@njit(**J)
def lan_s(x, y, z): return max(min(lan_w(x, y, z), lan_g(x, y, z), lan_m(x, y, z)), -y - .06)
@njit(**J)
def lan_f(x, y, z, k): return .006 * (ridged(x * 40, y * 7, z * 40, 3) - .5) + .002 * noise(x * 90, y * 90, z * 90) if lan_w(x, y, z) < .01 else .0012 * noise(x * 90, y * 90, z * 90)
@njit(**J)
def lan_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    g, m, w = lan_g(x, y, z), lan_m(x, y, z), lan_w(x, y, z)
    if g < m and g < w: k = ss(.95, .0, abs(y - LY + .04) / .2); n = .85 + .2 * noise(x * 20, y * 20, z * 20); return .95, .62, .25, .15, 0., min(1., n * (.80 + .3 * k)), (.42 + .46 * k) * n, (.10 + .42 * k * k) * n
    if m < w: n = noise(x * 40, y * 40, z * 40) * .5 + .5; c = mix3((.34, .22, .11), (.72, .52, .25), n); gl = ss(.22, .08, hyp(x - LX, z)) * .25; return c[0], c[1], c[2], .32 + .2 * n, .9, gl, gl * .5, gl * .12
    n = ridged(x * 40, y * 7, z * 40, 3); c = mul3(mix3((.10, .08, .075), (.36, .28, .22), n), .6 + .5 * ao); k = ss(.0, .7, ny + .5 * noise(x * 7, y * 7, z * 7)) * ss(1.6, .1, y); c = mix3(c, (.13, .19, .09), k); wg = ss(.6, .1, len3(x - LX, y - LY, z)) * .10; return c[0], c[1], c[2], .7, 0., wg, wg * .5, wg * .15
def lantern(): build('lantern', lan_s, lan_c, (-.5, -.08, -.5), (.75, 2.72, .5), .0095, 4000, lan_f, 512, R=.25, nrm=512, weight=lambda v: np.where((v[:, 0] > .25) & (v[:, 1] > 1.5), 1., .55))

if __name__ == '__main__':
    for n in sys.argv[1:] or ['tree', 'mushroom', 'bulbs', 'bouncer', 'fan', 'lantern']: globals()[n]()
