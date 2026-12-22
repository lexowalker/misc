"""Stand-in colossus: a slender translucent being full of stars, antler crown and halo, root-like mantle. Same skeleton and skinning as the hero,
sculpted in hero space and then warped to longer limbs and a narrower frame. python titan.py"""
from human import *

CH = 1.700 # head centre
_cs = Strands(); _r = np.random.default_rng(5)
def _sym(p, r, n):
    for s in (-1, 1): _cs.add([[s * a, b, c] for a, b, c in p], r, n)
# crown: two sweeping main beams with tines, plus fine rays
_sym([(.030, 1.800, -.005), (.085, 1.872, -.030), (.175, 1.925, -.040), (.245, 2.015, -.020), (.245, 2.130, .015), (.200, 2.215, .030)], [.017, .015, .013, .011, .008, .002], 17)
_sym([(.120, 1.898, -.036), (.140, 1.985, -.010), (.120, 2.070, .015)], [.011, .008, .0015], 8); _sym([(.215, 1.968, -.030), (.300, 2.010, -.050), (.345, 2.090, -.045)], [.010, .007, .0015], 8); _sym([(.247, 2.070, .0), (.305, 2.130, .010), (.325, 2.195, .02)], [.008, .006, .0015], 7)
_sym([(.075, 1.866, -.028), (.110, 1.862, .030), (.125, 1.905, .072)], [.010, .007, .0015], 8); _sym([(.055, 1.840, -.03), (.070, 1.930, -.09), (.060, 2.020, -.11)], [.010, .007, .0015], 8)
# mantle: roots spilling from the shoulders down the back, and over the upper arms
for i in range(11):
    k = (i - 5) / 5; x = .165 * k; a = abs(k); l = .52 - .20 * a + _r.uniform(-.09, .09); y0 = 1.485 - .03 * a; z0 = -.105 + .035 * a
    _cs.add([[x * .75, y0 + .015, z0 + .035], [x, y0 - .06, z0 - .012], [x * 1.1 + _r.uniform(-.02, .02), y0 - .06 - l * .45, z0 - .060], [x * 1.05 + _r.uniform(-.03, .03), y0 - .06 - l * .8, z0 - .058], [x * 1.0 + _r.uniform(-.04, .04), y0 - .06 - l, z0 - .035]], [.017, .019, .014, .009, .002], 15)
_sym([(.05, 1.500, .035), (.115, 1.480, .062), (.175, 1.440, .060), (.215, 1.380, .040)], [.013, .016, .012, .002], 11); _sym([(.045, 1.490, .045), (.085, 1.430, .098), (.080, 1.340, .122), (.045, 1.270, .115)], [.012, .013, .009, .002], 11)
CPx, CR_, CSx, CE = _cs.arrays()
@njit(**J)
def limbs(ax, y, z):
    """long lean arms and legs"""
    d = cap(ax, y, z, .080, .95, -.006, .096, .53, .008, .070, .040)[0]; d = smin(d, ell(ax, y, z, .094, .77, .020, .050, .16, .054), .05); d = smin(d, cap(ax, y, z, .097, .53, .008, .100, .10, -.018, .042, .026)[0], .03); d = smin(d, ell(ax, y, z, .101, .37, -.030, .034, .11, .038), .04)
    X = ax - .100 - .10 * (z + .02); f = cap(X, y, z, 0., .034, -.030, 0., .020, .175, .032, .012)[0]; f = smin(f, cap(X, y, z, 0., .110, -.020, 0., .035, .06, .028, .022)[0], .04); f = smin(f, cap(X, y, z, 0., .10, -.02, 0., .030, -.075, .022, .012)[0], .03); d = smin(d, max(f, -y - .001), .02)
    u, v, w = arm_frame(ax, y, z); a = arm(ax, y, z, -.0135); return smin(d, smin(a, hand_s(u, v, w) + .0012, .015), .012)
@njit(**J)
def mask(x, y, z):
    """serene, mouthless, long face"""
    h = y - CH; ax = abs(x); d = ell(x, h, z, 0., .035, -.010, .068, .090, .086); d = smin(d, ell(x, h, z, 0., -.045, .020, .047, .095, .055), .04); d = smin(d, cap(x, h, z, 0., .075, .066, 0., -.055, .083, .006, .005)[0], .022); d = smin(d, cap(ax, h, z, .012, .012, .076, .056, .040, .045, .007, .006)[0], .016)
    d = smax(d, -ell(ax, h, z, .030, -.012, .088, .021, .015, .018), .016); d = smin(d, cap(x, h, z, 0., -.115, .050, 0., -.150, .060, .012, .003)[0], .02); return smin(d, cap(ax, h, z, .040, -.030, .040, .030, -.115, .035, .010, .003)[0], .018)
@njit(**J)
def halo(x, y, z): X = x; Y = y - 1.965; Z = z + .085 + .10 * (y - 1.965); r = hyp(X, Y); a = math.atan2(X, Y); w = .0065 + .0030 * math.cos(a * 24); d = max(abs(r - .185) - w, abs(Z) - .005); return max(d, (abs(a) - 2.25) * .15) 
@njit(**J)
def roots(x, y, z): return polys(x, y, z, CPx, CR_, CSx, CE, .016, .05)
@njit(**J)
def flesh(x, y, z):
    ax = abs(x); t = torso(x * 1.10, y, z * 1.08) / 1.1 + .012; t = smax(t, -ell(x, y, z, 0., 1.17, .125, .070, .10, .045), .05); d = smin(t, limbs(ax, y, z), .035); d = smin(d, cap(x, y, z, 0., 1.44, -.022, 0., 1.66, -.006, .046, .036)[0], .04); return smin(d, mask(x, y, z), .022)
@njit(**J)
def loin(x, y, z):
    """hanging strips front and back"""
    s = 1. if z > 0 else -1.; lo = .56 if s > 0 else .50; zc = s * (.100 + .035 * ss(1.0, .6, y)) + (.012 if s > 0 else -.004); w = .085 * (.55 + .45 * ss(lo, .95, y)); lo += .10 * abs(x) / .085 + .035 * math.sin(x * 140.); f = .008 * math.sin(x * 105 + 2 * y); return max(abs(z - zc - f) - .0055, abs(x) - w, lo - y, y - 1.03) * .7
@njit(**J)
def col_s(x, y, z):
    d = flesh(x, y, z); g = roots(x, y, z)[0]; d = smin(d, g, .012); d = min(d, loin(x, y, z)); return min(d, halo(x, y, z)) if y > 1.7 else d
@njit(**J)
def grain(x, y, z):
    """sinew: fibres that follow the limbs, 0..1 ridges"""
    ax = abs(x); u, v, w = arm_frame(ax, y, z); q = ss(.17, .27, ax) * (1. if y < 1.6 else 0.); wx = noise(x * 6, y * 5, z * 6) * .035; a = ridged((x + wx) * 26, y * 3.6, (z + wx) * 26, 3); b = ridged(u * 40, v * 5, w * 40, 3); return mix(a, b, q)
@njit(**J)
def col_f(x, y, z, k): return .0045 * (grain(x, y, z) - .5) + .0010 * noise(x * 160, y * 60, z * 160)
@njit(**J)
def col_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    ax = abs(x); fl = flesh(x, y, z); g, i, at = roots(x, y, z); lo = loin(x, y, z); ha = halo(x, y, z) if y > 1.7 else 1.; H = y - CH; n = fbm(x * 5, y * 4, z * 5, 4) * .5 + .5; gr = grain(x, y, z)
    c = mix3((.045, .065, .125), (.120, .170, .270), n); c = mix3(c, (.150, .085, .230), ss(.45, .8, fbm(x * 3 + 7, y * 3, z * 3, 3) * .5 + .5) * .8); c = mul3(c, .45 + .75 * ao); e = (0., 0., 0.); r = .34 + .14 * n
    ext = max(ss(.33, .0, y), ss(.02, .19, (ax - .45) * .7)); tint = mix3((.20, .75, 1.), (.62, .38, 1.), ss(.35, .75, fbm(x * 2.4, y * 1.7, z * 2.4, 2) * .5 + .5))
    w1, _, q = worley(x * 23, y * 23, z * 23); st = (1 - ss(.05, .17, w1)) * ss(.50, .85, q); w2, _, q2 = worley(x * 72, y * 72, z * 72); st2 = (1 - ss(.10, .28, w2)) * ss(.70, .95, q2) * .55                                      # stars, large and small
    ne = ss(.50, .85, fbm(x * 7 + 3, y * 5, z * 7, 4) * .5 + .5); nb = mul3(tint, ne * .24 * (.4 + .6 * ao))                                                                                                    # nebula inside the body
    vw = fbm(x * 9, y * 7, z * 9, 3) * .10; ve = 1 - abs(noise((x + vw) * 11, y * 4.2, (z - vw) * 11 + 4)); v = ss(.925, .985, ve) * ss(.28, .52, fbm(x * 4, y * 3, z * 4 + 9, 2) * .5 + .5 + .20 * ext); vg = ss(.70, 1., ve) * .16       # veins
    e = add3(nb, mul3(tint, v * .85 + vg)); e = add3(e, mul3((.85, .95, 1.), st)); e = add3(e, mul3((.7, .9, 1.), st2)); core = ss(.115, .0, len3(x, (y - 1.355) * .75, z - .10)); e = add3(e, mul3((.75, .85, 1.), core * core * (.35 + .65 * gr)))
    if g < fl and g < lo and g < ha: k = ss(.22, .95, at); cr = 1. if y > 1.79 else 0.; c = mix3((.075, .060, .070), (.19, .15, .17), n * .6 + gr * .4); c = mul3(c, .4 + .75 * ao); r = .52; gl = mix3((.45, .80, 1.), (.95, .80, 1.), k); e = mul3(gl, k * k * (.95 * cr + .60 * (1 - cr)) + .5 * st * cr + .35 * ss(.70, .85, gr) * k)
    if lo < fl and lo < g: f = fbm(x * 40, y * 5, z * 9, 3) * .5 + .5; ed = ss(.80, .54, y); c = mix3((.05, .06, .12), (.15, .14, .26), f); c = mul3(c, .5 + .6 * ao); r = .66; e = mul3((.40, .62, 1.), ed * ed * .8 * f + st * .6)
    if ha < g and ha < fl: a = math.atan2(x, y - 1.965); p = abs(((a * 24 / 6.28318) % 1.) - .5); c = (.34, .27, .15); r = .3; e = mul3((1., .88, .62), .45 + .55 * ss(.30, .42, p))
    if fl <= g and H > -.11 and z > .03:
        er = hyp((ax - .031) - .0, (H + .012 - .22 * (ax - .031)) * 2.9); ey = 1 - ss(.0125, .0165, er); e = mix3(e, (.92, .98, 1.), ey); e = add3(e, mul3((.35, .70, 1.), ss(.040, .014, er) * .28)); ln = (1 - ss(.0008, .0024, ax)) * ss(-.055, -.02, H) * ss(.115, .09, H); dm = 1 - ss(.0055, .0075, abs(x) + abs(H - .062) * .55); e = add3(e, mul3((.70, .88, 1.), max(ln * .5, dm * .95)))
    return c[0], c[1], c[2], r, 0., min(e[0], 1.), min(e[1], 1.), min(e[2], 1.)
@njit(**J)
def _loin_s(x, y, z): return loin(x, y, z)

def warp(V):
    """longer legs, neck and arms, narrower frame"""
    v = np.array(V, float); x, y, z = v.T.copy(); ax = np.abs(x); lift = .13 * smoothstep(0, 1, y) * 1. ; arm_ = np.maximum(ax - .17, 0) * (y < 1.62) ; y2 = y + lift + .055 * smoothstep(1.50, 1.62, y) - .32 * arm_; x2 = np.sign(x) * (np.minimum(ax, .17) * .90 + np.maximum(ax - .17, 0) * 1.12); return np.stack([x2, y2, z * .95], 1)
def colossus():
    rig0 = make_rig(JO); K = [n for n in JO]; W = warp(np.array([JO[k] for k in K])); hi = warp([[0, 2.213, 0]])[0, 1]; k = 1.9 / hi; JC = {n: tuple(p * k) for n, p in zip(K, W)}; rig = make_rig(JC); base = human_skin(rig0, JO, headpart=False); ix = {n: i for i, n in enumerate(rig0.key)}
    def skin(V, part):
        j, w = base(V, part); y = V[:, 1]; H = (y > 1.66) & (np.abs(V[:, 0]) < .5); j[H] = 0; w[H] = 0; j[H, 0] = ix['Head']; w[H, 0] = 1
        t = (evalf(_loin_s, V) < .006) & (y < 1.0); q = smoothstep(1.0, .62, y[t]) * .42; j[t] = [ix['Hips'], ix['LeftUpLeg'], ix['RightUpLeg'], 0]; w[t] = np.stack([1 - 2 * q, q, q, q * 0], 1); return j, w
    build('colossus', col_s, col_c, (-.74, -.012, -.27), (.74, 2.24, .30), .0042, 28000, col_f, 1024, R=.16, eps=.0014, slack=2.4, sup=2, emi=1024, orm=512, keep=.0004, quality=86, weight=lambda v: np.where(v[:, 1] > 1.55, .15, np.where((np.abs(v[:, 0]) > .42) & (v[:, 1] < 1.3), .25, .6)), uvscale=lambda v: np.where((np.abs(v[:, 0]) < .1) & (np.abs(v[:, 1] - 1.70) < .12) & (v[:, 2] > 0), 1.9, 1.),
          post=lambda V: warp(V) * k, skin=skin, tail=lambda m: {'skel': skeleton(rig)})
if __name__ == '__main__': colossus()
