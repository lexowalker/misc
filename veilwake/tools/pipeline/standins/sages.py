"""Stand-in Orun, the Turning Sage: sage_whirl (mid spin) and sage_stand (with staff). python sages.py [names...]"""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from sdf import *

IV = ((.42, .40, .42), (.83, .79, .74)); IN = ((.055, .06, .15), (.17, .18, .36)); GO = ((.36, .24, .10), (.86, .64, .32)); SK = (.46, .33, .27)
@njit(**J)
def cloth(x, y, z, a, b, ao, h, gain):
    w = noise(x * 210, y * 210, z * 210) * .5 + .5; n = fbm(x * 5, y * 5, z * 5, 3) * .5 + .5; return mul3(mix3(a, b, sat(.25 + .55 * n + h * gain)), (.62 + .38 * ao) * (.88 + .18 * w))
@njit(**J)
def stars(u, v, sc):
    """embroidered constellations on a flat pattern: stars plus thin threads"""
    f1, f2, h = worley(u * sc, v * sc, 3.3); s = (1 - ss(.045, .10, f1)) * (1. if h > .35 else 0.); th = (1 - ss(.0, .035, f2 - f1)) * .0; hal = (1 - ss(.0, .34, f1)) * .16 * (1. if h > .35 else 0.); return s + hal
@njit(**J)
def head(x, y, z, hx, hy, hz, tilt):
    """old man's face inside a deep hood, long beard. returns hood d, face d, beard d"""
    X, Y = rot(x - hx, y - hy, -tilt); Z = z - hz
    f = ell(X, Y, Z, 0., 0., .0, .073, .100, .085); f = smin(f, ell(X, Y, Z, 0., .012, .084, .012, .030, .018), .02); f = smin(f, ell(X, Y, Z, 0., .034, .066, .052, .012, .020), .02); f = smax(f, -ell(abs(X), Y, Z, .028, .018, .092, .017, .011, .018), .015)
    t = sat(-(Y + .02) / .34); bw = .055 * (1 - t) ** .6 + .006; b = max(hyp(X * 1., (Z - .062 + .10 * t * t * .3) * 1.5) - bw, Y + .015 - .03 * ss(.02, .05, abs(X)), -Y - .36) * .7; b = smin(b, ell(abs(X), Y, Z, .022, -.026, .082, .024, .010, .014), .012)
    r = len3(X * 1.05, (Y - .012) * .86, (Z + .030) * .92); bk = ss(.10, -.12, Z); pk = .030 * ss(.02, .13, Y) * ss(.10, -.05, Z); o = r - .128 - pk; ope = hyp(X * 1.25, (Y + .012) * .80) - .083 - .02 * ss(.0, .12, Z); hd = max(abs(o) - .0075, -max(ope, .0 - Z) if Z > 0 else -1.); hd = max(hd, -Y - .15); return hd * .8, f, b
@njit(**J)
def hand(x, y, z, bx, by, bz, dx, dy, dz, px, py, pz, spread, curl, flip):
    """simple but believable hand. b wrist, d finger direction, p palm normal, flip -1 for a right hand"""
    sx, sy, sz = dy * pz - dz * py, dz * px - dx * pz, dx * py - dy * px; X = x - bx; Y = y - by; Z = z - bz; u = (X * sx + Y * sy + Z * sz) * flip; v = X * dx + Y * dy + Z * dz; w = X * px + Y * py + Z * pz
    d = box(u, v - .045, w, .036, .046, .013, .013)
    for i in range(4):
        k = i - 1.5; L = (.066, .078, .074, .056)[i]; ux = .0165 * k; a = spread * k; c1 = curl * (1. + .12 * i); y1 = .092 + L * .5 * math.cos(c1); w1 = L * .5 * math.sin(c1); y2 = y1 + L * .5 * math.cos(c1 * 2); w2 = w1 + L * .5 * math.sin(c1 * 2); q = ux + a * L * .5; d = smin(d, min(cap(u, v, w, ux, .088, 0., q, y1, w1, .0092, .0082)[0], cap(u, v, w, q, y1, w1, ux + a * L, y2, w2, .0082, .0062)[0]), .006)
    return smin(d, min(cap(u, v, w, -.030, .030, .004, -.058, .064, .012, .0125, .0098)[0], cap(u, v, w, -.058, .064, .012, -.066, .094, .016, .0098, .0072)[0]), .010)
@njit(**J)
def sleeve(x, y, z, ax, ay, az, bx, by, bz, r0, r1, flow, lag):
    """wide sleeve from a to b: a cone whose underside is pulled along flow (gravity or spin)"""
    dx, dy, dz = bx - ax, by - ay, bz - az; L = len3(dx, dy, dz); dx /= L; dy /= L; dz /= L; X = x - ax; Y = y - ay; Z = z - az; h = X * dx + Y * dy + Z * dz; t = sat(h / L); k = t * t * flow; Y += k; Z += k * lag; X -= 0.; h = X * dx + Y * dy + Z * dz; qx = X - dx * h; qy = Y - dy * h; qz = Z - dz * h; r = len3(qx, qy, qz); a = math.atan2(qy, qz + qx * .3); R = mix(r0, r1, t ** 1.5) + .010 * math.sin(a * 6 + h * 9) * t
    d = max(r - R, h - L, -h); return smax(d, -max(r - R + .012, L - .10 - h), .004) * .72, t

# ---------- the whirl. right palm to the sky, left palm to the ground, skirt open like a bell
def _wh(): pass
@njit(**J)
def wh_skirt(x, y, z):
    r = hyp(x, z); a = math.atan2(z, x); sp = a + 1.5 * r; k = sat((r - .13) / .82); fl = math.sin(sp * 7 + .5 * math.sin(sp * 2)); H = 1.02 - .80 * k ** .74 + (.030 + .055 * k) * k * fl + .05 * k * k * math.sin(sp * 3 + 1.); R = .935 + .025 * math.sin(sp * 7 + 1.2); sl = .80 * .74 * max(k, .05) ** -.26 / .82 + .3
    return max(abs(y - H) / math.sqrt(1 + sl * sl) - .0085 - .006 * k, r - R) * .78, k, sp, H
@njit(**J)
def wh_body(x, y, z):
    r = hyp(x, z * 1.15); a = math.atan2(z, x); t = mix(.118, .158, ss(1.0, 1.36, y)) * (1 - .52 * ss(1.38, 1.52, y)); d = max(hyp(x * .82, z * 1.18) - t - .006 * math.sin(a * 9 + y * 16) * ss(1.05, 1.15, y), y - 1.54, .94 - y) * .8; sash = max(hyp(x * .92, z * 1.1) - .134 - .006 * math.sin(y * 170 + x * 20), abs(y - 1.045) - .055) * .8; return d, sash
@njit(**J)
def wh_under(x, y, z):
    r = hyp(x, z); a = math.atan2(z, x) + r * 2; return max(r - .10 - .20 * sat((1. - y) / .95) - .012 * math.sin(a * 9), y - 1., .10 - y) * .8
@njit(**J)
def wh_mantle(x, y, z):
    """short indigo cape lifted by the spin"""
    r = hyp(x, z); a = math.atan2(z, x) + r * 2.2; H = 1.535 - .34 * sat((r - .06) / .30) ** 1.5 * (1 - .3 * abs(x) / max(r, .01)) + .016 * math.sin(a * 6) * ss(.1, .3, r); return max(abs(y - H) * .72 - .008, r - .335 - .02 * math.sin(a * 6 + 1), .04 - r) * .8
TI = .20
@njit(**J)
def wh_parts(x, y, z):
    sk = wh_skirt(x, y, z)[0]; b, sash = wh_body(x, y, z); un = wh_under(x, y, z); ma = wh_mantle(x, y, z); hd, f, be = head(x, y, z, .030, 1.675, .035, TI)
    r1, _ = sleeve(x, y, z, -.13, 1.43, .0, -.66, 1.60, .06, .058, .115, .13, .5); l1, _ = sleeve(x, y, z, .13, 1.43, .0, .66, 1.30, .05, .058, .115, .15, .5)
    ha = min(hand(x, y, z, -.665, 1.625, .06, -.90, .43, .08, .43, .90, .0, .16, -.10, -1.), hand(x, y, z, .675, 1.30, .05, .955, -.28, .10, -.28, -.955, 0., .16, .16, 1.)); wr = min(cap(x, y, z, -.4, 1.53, .03, -.68, 1.63, .06, .035, .024)[0], cap(x, y, z, .4, 1.37, .03, .69, 1.295, .05, .035, .024)[0]); ft = min(ell(x, y, z, .02, .045, .06, .045, .045, .12), cap(x, y, z, .0, .05, -.0, 0., .4, 0., .04, .06)[0]); return sk, min(b, un), sash, ma, hd, f, be, min(r1, l1), min(ha, wr), ft
@njit(**J)
def whirl_s(x, y, z):
    sk, b, sa, ma, hd, f, be, sl, ha, ft = wh_parts(x, y, z); d = smin(min(b, sa), sk, .03); d = smin(d, sl, .02); d = min(d, smin(ma, hd, .025), min(smin(f, be, .01), ha, ft)); return max(d, -y)
@njit(**J)
def whirl_f(x, y, z, k):
    p = wh_parts(x, y, z); w = .00035 * (math.sin(x * 900) * math.sin(y * 900) + math.sin(z * 900) * .5); m = min(p[0], p[1], p[3], p[4], p[7])
    if p[6] < m and p[6] < .004: return .0030 * abs(math.sin(x * 160 + 3 * noise(x * 20, y * 7, z * 20)))
    if p[0] <= m + 1e-4: _, q, sp, H = wh_skirt(x, y, z); return .010 * math.sin(sp * 21 + 2 * noise(x * 3, y * 3, z * 3)) * ss(.08, .4, q) + .004 * math.sin(sp * 48) * (1 - q) + w
    return .004 * fbm(x * 16, y * 9, z * 16, 3) + w
@njit(**J)
def robe(x, y, z, u, v, hem, trim, base, ao, h):
    """shared fabric recipe: base 0 ivory, 1 indigo. hem 0..1 fades to indigo with star embroidery, trim gold band"""
    c = cloth(x, y, z, IV[0], IV[1], ao, h, 9.) if base == 0 else cloth(x, y, z, IN[0], IN[1], ao, h, 9.); ind = cloth(x, y, z, IN[0], IN[1], ao, h, 9.); k = max(hem, float(base)); c = mix3(c, ind, hem); st = stars(u, v, 9.) * k; e = mul3((.72, .82, 1.), st * .9); me = 0.; ro = .82
    if trim > .01: g = noise(u * 70, v * 70, 0.) * .5 + .5; c = mix3(c, mix3(GO[0], GO[1], g), trim); me = trim * .85; ro = mix(ro, .34, trim); e = add3(mul3(e, 1 - trim), mul3((1., .72, .36), trim * .16))
    return c, ro, me, e
@njit(**J)
def face_c(x, y, z, nx, ny, nz, ao, f, be, hx, hy, hz, tilt):
    X, Y = rot(x - hx, y - hy, -tilt); Z = z - hz
    if be < f: s = .5 + .5 * math.sin(x * 260 + 5 * noise(x * 20, y * 6, z * 20)); return mul3((.86, .84, .80), .62 + .38 * s), .7, (0., 0., 0.)
    ey = ss(.012, .007, len3(abs(X) - .028, (Y - .018) * 1.5, Z - .080)); wr = .85 + .15 * math.sin(Y * 420 + 4 * noise(X * 30, Y * 30, 0.)); c = mul3(SK, wr * (.6 + .5 * ao)); br = ss(.012, .004, abs(Y - .040)) * ss(.06, .03, abs(X)) * ss(.0, .02, abs(X)); return mix3(mix3(c, (.8, .78, .74), br), (.9, .95, 1.), ey), .55, mul3((.70, .88, 1.), ey)
@njit(**J)
def whirl_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    sk, b, sa, ma, hd, f, be, sl, ha, ft = wh_parts(x, y, z); m = min(sk, b, sa, ma, hd, f, be, sl, ha, ft); r = hyp(x, z); a = math.atan2(z, x)
    if m == f or m == be: c, ro, e = face_c(x, y, z, nx, ny, nz, ao, f, be, .030, 1.675, .035, TI); return c[0], c[1], c[2], ro, 0., e[0], e[1], e[2]
    if m == ha: return SK[0] * (.7 + .4 * ao), SK[1] * (.7 + .4 * ao), SK[2] * (.7 + .4 * ao), .55, 0., 0., 0., 0.
    if m == ft: return .12, .09, .08, .6, 0., 0., 0., 0.
    if m == sk:
        _, q, sp, H = wh_skirt(x, y, z); tr = max(ss(.955, .965, r / .96) * .0 + ss(.94, .955, q) * (1 - ss(1.1, 1.2, q)), (1 - ss(.008, .014, abs(q - .74))), (1 - ss(.005, .010, abs(q - .70)))); c, ro, me, e = robe(x, y, z, r * math.cos(sp) * 1.1, r * math.sin(sp) * 1.1, ss(.66, .76, q), tr, 0, ao, h); z7 = abs(((sp * 14 / math.tau) % 1.) - .5); mo = (1 - ss(.012, .035, abs(hyp((z7) * 1.3, (q - .845) * 6.) - .28))) * ss(.76, .78, q) * ss(.94, .92, q); e = add3(e, mul3((.60, .78, 1.), mo * .9))
        if ny < -.1: e = add3(mul3(e, .6), mul3((.50, .62, 1.), .06 + .10 * (1 - q)))
        return c[0], c[1], c[2], ro, me, e[0], e[1], e[2]
    if m == ma or m == hd: tr = ss(.300, .306, r) * ss(1.5, 1.45, y) if m == ma else ss(.016, .008, abs(hyp(x - .03 - .02, (y - 1.66) * .8) - .093)) * ss(.05, .08, z); c, ro, me, e = robe(x, y, z, x + z * .4, y * 1.2 + z * .4, 0., tr, 1, ao, h); return c[0], c[1], c[2], ro, me, e[0], e[1], e[2]
    if m == sa: g = noise(x * 60, y * 200, z * 60) * .5 + .5; c = mix3(GO[0], GO[1], g); return c[0], c[1], c[2], .4, .8, .08, .05, .02
    if m == sl: q = ss(.60, .605, abs(x)); hm = ss(.42, .60, abs(x)); c, ro, me, e = robe(x, y, z, x, y + z, hm, q, 0, ao, h); return c[0], c[1], c[2], ro, me, e[0], e[1], e[2]
    c, ro, me, e = robe(x, y, z, a, y, 0., 0., 0, ao, h); return c[0], c[1], c[2], ro, me, 0., 0., 0.
def sage_whirl(): build('sage_whirl', whirl_s, whirl_c, (-1.0, -.02, -1.0), (1.0, 1.9, 1.0), .0068, 14000, whirl_f, 1024, R=.22, eps=.0016, slack=2., keep=.004, weight=lambda v: np.where(v[:, 1] > 1.2, .8, .5))

# ---------- standing, both arms, staff in the right hand, left hand offered palm up
SX, SZ = -.36, .20
@njit(**J)
def sd_robe(x, y, z):
    a = math.atan2(z, x); t = sat((1.40 - y) / 1.40); w = .165 + .150 * t ** 1.25 + .05 * ss(.75, 1., t); f = math.sin(a * 11 + 1.2 * math.sin(a * 3) + y * .8) * .5 + .5 * math.sin(a * 5 + y * 1.4 + 1); R = w + .020 * f * ss(.1, .7, t) - .022 * math.exp(-((y - 1.02) / .09) ** 2); d = max(hyp(x * .98, z * 1.16) - R, y - 1.45, .015 - y) * .75; return d, a, t
@njit(**J)
def sd_panel(x, y, z):
    """ivory front panel with embroidery hanging from the sash"""
    d, a, t = sd_robe(x, y, z); w = .062 + .05 * t; return max(d - .014, abs(x + .006 * math.sin(y * 9)) - w, -z, y - 1.02, .10 - y) * .8
@njit(**J)
def sd_mantle(x, y, z):
    a = math.atan2(z, x); r = hyp(x * .90, z * 1.02); t = sat((1.54 - y) / .52); lo = 1.05 - .10 * abs(math.sin(a)) + .02 * math.sin(a * 9) + .10 * ss(.3, 1., math.sin(a)); R = .07 + .225 * t ** .52 + .012 * math.sin(a * 9 + 1) * t; g = hyp(max(.0, z), x) ; d = max(r - R, lo - y, y - 1.56); inn = r - R + .030; d = smax(d, -max(inn, y - 1.40), .006); op = abs(x) - .035 - .26 * sat((1.44 - y) / .4); return (smax(d, -op, .02) if z > .03 else d) * .72
@njit(**J)
def staff(x, y, z):
    X = x - SX - .010 * math.sin(y * 5); Z = z - SZ - .008 * math.sin(y * 4 + 1); d = max(hyp(X, Z) - .0145 - .003 * noise(x * 12, y * 6, z * 12), y - 1.905, -y); Y = y - 2.03; a = math.atan2(X, -Y); r = hyp(X, Y); cr = max(hyp(r - .125, Z) - .013 * (1 - .75 * ss(1.0, 2.6, abs(a - .3))), (abs(a - .3) - 2.6) * .12); k = smin(d, cr, .03); return k
@njit(**J)
def star(x, y, z): X = abs(x - SX - .003); Y = abs(y - 2.035); Z = abs(z - SZ - .005); return min(len3(X, Y, Z) - .030, (X + Y * .30 + Z - .040) * .5 if Y < .075 else 1., (Y + X * .30 + Z - .040) * .5 if X < .075 else 1.)
@njit(**J)
def sd_parts(x, y, z):
    rb, a, t = sd_robe(x, y, z); pn = sd_panel(x, y, z); ma = sd_mantle(x, y, z); hd, f, be = head(x, y, z, .0, 1.665, .055, .0); sa = max(hyp(x * .95, z * 1.12) - .178 - .005 * math.sin(y * 170 + x * 30), abs(y - 1.05) - .045) * .8
    r1, _ = sleeve(x, y, z, -.17, 1.36, .02, -.375, 1.17, .15, .066, .098, .16, .0); l1, _ = sleeve(x, y, z, .17, 1.36, .02, .30, 1.08, .24, .066, .105, .17, 0.); ha = min(hand(x, y, z, -.394, 1.19, .125, .0, .06, .998, .998, .0, 0., .03, 1.05, -1.), hand(x, y, z, .305, 1.105, .255, .28, .10, .955, -.05, .995, -.09, .13, .28, 1.)); ft = min(ell(x, y, z, .09, .03, .19, .045, .04, .10), ell(x, y, z, -.09, .03, .17, .045, .04, .10)); return rb, pn, sa, ma, hd, f, be, min(r1, l1), ha, ft, staff(x, y, z), star(x, y, z)
@njit(**J)
def stand_s(x, y, z):
    rb, pn, sa, ma, hd, f, be, sl, ha, ft, sf, sr = sd_parts(x, y, z); d = min(smin(rb, pn, .006), sa); d = min(d, sl, smin(ma, hd, .03), smin(f, be, .01)); return max(min(d, ha, ft, sf, sr), -y)
@njit(**J)
def stand_f(x, y, z, k):
    p = sd_parts(x, y, z); w = .00035 * (math.sin(x * 900) * math.sin(y * 900) + math.sin(z * 900) * .5); m = min(p[0], p[1], p[3], p[4], p[7])
    if p[6] < m and p[6] < .004: return .0030 * abs(math.sin(x * 160 + 3 * noise(x * 20, y * 7, z * 20)))
    if p[10] < .004: return .004 * ridged(x * 40, y * 6, z * 40, 3)
    if p[0] <= m + 1e-3 or p[1] <= m + 1e-3: return .009 * math.sin(p[0] * 0. + math.atan2(z, x) * 30 + y * 2 + 2.5 * noise(x * 4, y * 2, z * 4)) * ss(1.0, .6, y) + .004 * fbm(x * 12, y * 5, z * 12, 3) + w
    return .006 * fbm(x * 13, y * 6, z * 13, 3) + w
@njit(**J)
def stand_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    rb, pn, sa, ma, hd, f, be, sl, ha, ft, sf, sr = sd_parts(x, y, z); m = min(rb, pn, sa, ma, hd, f, be, sl, ha, ft, sf, sr); a = math.atan2(z, x)
    if m == sr: return .9, .95, 1., .2, 0., .92, .95, 1.
    if m == sf: n = ridged(x * 40, y * 6, z * 40, 3); g = ss(1.86, 1.90, y); c = mix3(mul3((.34, .25, .18), .5 + .6 * n), GO[1], g * .8); gl = ss(.13, .10, hyp(x - SX, y - 2.03)) * g * .35 + ss(.16, .05, abs(y - 1.95)) * 0.; return c[0], c[1], c[2], mix(.6, .34, g), .8 * g, gl * .7, gl * .85, gl
    if m == f or m == be: c, ro, e = face_c(x, y, z, nx, ny, nz, ao, f, be, .0, 1.665, .055, 0.); return c[0], c[1], c[2], ro, 0., e[0], e[1], e[2]
    if m == ha: k = .7 + .4 * ao; return SK[0] * k, SK[1] * k, SK[2] * k, .55, 0., 0., 0., 0.
    if m == ft: return .14, .10, .09, .6, 0., 0., 0., 0.
    if m == sa: g = noise(x * 60, y * 200, z * 60) * .5 + .5; c = mix3(GO[0], GO[1], g); return c[0], c[1], c[2], .4, .8, .08, .05, .02
    if m == ma or m == hd:
        lo = 1.05 - .10 * abs(math.sin(a)) + .02 * math.sin(a * 9) + .10 * ss(.3, 1., math.sin(a)); op = abs(x) - .035 - .26 * sat((1.44 - y) / .4); tr = max(ss(lo + .035, lo + .028, y), ss(.032, .026, op) * (1. if z > .03 else 0.) * ss(1.5, 1.46, y)) if m == ma else ss(.016, .008, abs(hyp(x, (y - 1.655) * .8) - .092)) * ss(.09, .11, z); c, ro, me, e = robe(x, y, z, a * .35, y * 1.1, 0., tr, 1, ao, h); return c[0], c[1], c[2], ro, me, e[0], e[1], e[2]
    if m == pn: w = .062 + .05 * sat((1.40 - y) / 1.40); q = abs(x + .006 * math.sin(y * 9)) / w; tr = max(ss(.84, .90, q), ss(.128, .120, y)); v = abs(((y * 7.) % 1.) - .5); r = hyp(q * .5, (v - .0) * 1.05); g = (1 - ss(.02, .05, abs(r - .28))) * .9 + (1 - ss(.03, .07, r)); c, ro, me, e = robe(x, y, z, x, y, 0., tr, 0, ao, h); e = add3(e, mul3((.62, .80, 1.), g * .75 * ss(.80, .7, q))); return c[0], c[1], c[2], ro, me, e[0], e[1], e[2]
    if m == sl: L = -1. if x < 0 else 1.; q = ss(.045, .038, y - .93) if False else 0.; hm = ss(1.26, 1.10, y); c, ro, me, e = robe(x, y, z, x * 1.3 + z, y, hm, 0., 0, ao, h); return c[0], c[1], c[2], ro, me, e[0], e[1], e[2]
    hm = ss(.42, .14, y); tr = max(1 - ss(.010, .016, abs(y - .075)), 1 - ss(.004, .008, abs(y - .105))); c, ro, me, e = robe(x, y, z, a * .32, y, hm, tr, 0, ao, h); return c[0], c[1], c[2], ro, me, e[0], e[1], e[2]
def sage_stand(): build('sage_stand', stand_s, stand_c, (-.60, -.02, -.46), (.60, 2.24, .52), .0062, 14000, stand_f, 1024, R=.2, eps=.0015, slack=2., keep=.002, weight=lambda v: np.where(v[:, 1] > 1.1, .8, .45))

if __name__ == '__main__':
    for n in sys.argv[1:] or ['sage_whirl', 'sage_stand']: globals()[n]()
