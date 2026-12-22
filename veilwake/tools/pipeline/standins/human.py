"""Stand-in hero (blood elf ranger-mage), sculpted around a mixamo style skeleton. python human.py (the colossus is titan.py)
The bind pose is an A-pose, which also exercises the rest-pose correction of the retargeter."""
import sys, os; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from sdf import *
from rig import PARENT, FING, Rig, skeleton, swing, Q

# ---------- skeleton. arms hang 45 degrees; every bone's Y axis runs along the bone like mixamo
AU = np.array([.735, -.675, -.04]); AU /= np.linalg.norm(AU); AF = np.array([.700, -.700, .14]); AF /= np.linalg.norm(AF)
JO = {'Hips': (0, 1.02, 0), 'Spine': (0, 1.11, -.005), 'Spine1': (0, 1.21, -.012), 'Spine2': (0, 1.32, -.018), 'Neck': (0, 1.515, -.020), 'Head': (0, 1.605, -.002), 'HeadTop_End': (0, 1.83, .0),
      'LeftShoulder': (.045, 1.475, -.012), 'LeftArm': (.192, 1.462, -.018), 'LeftUpLeg': (.092, .965, 0), 'LeftLeg': (.098, .520, .008), 'LeftFoot': (.100, .092, -.020), 'LeftToeBase': (.108, .020, .098), 'LeftToe_End': (.112, .015, .175)}
LA, LF = .285, .262; JO['LeftForeArm'] = tuple(np.array(JO['LeftArm']) + AU * LA); JO['LeftHand'] = tuple(np.array(JO['LeftForeArm']) + AF * LF)
HP = swing((1, 0, 0), AF).apply([0, -1, 0]); HP -= AF * (HP @ AF); HP /= np.linalg.norm(HP); HS = np.cross(AF, HP) # palm normal, across
HW = np.array(JO['LeftHand'])
for i, f in enumerate(('Index', 'Middle', 'Ring', 'Pinky')):
    k = i - 1.5; L = (.066, .078, .074, .056)[i]; b = HW + HS * .0165 * k + AF * .088
    for n, y in ((1, 0), (2, .48), (3, .80), (4, 1.0)): JO[f'LeftHand{f}{n}'] = tuple(b + (AF * .97 + HP * .24 * min(y * 2, 1)) * L * y + HS * .04 * k * L * y)
for n, (u, v, w) in ((1, (-.024, .022, .004)), (2, (-.052, .058, .010)), (3, (-.062, .078, .013)), (4, (-.068, .096, .016))): JO[f'LeftHandThumb{n}'] = tuple(HW + HS * u + AF * v + HP * w)
for k in list(JO):
    if k.startswith('Left'): JO['Right' + k[4:]] = (-JO[k][0], JO[k][1], JO[k][2])
def make_rig(JO, scale=1.):
    names = list(JO); par = []
    for n in names:
        p = PARENT.get(n) or {'HeadTop_End': 'Head', 'LeftToe_End': 'LeftToeBase', 'RightToe_End': 'RightToeBase'}.get(n) or (n[:-1] + '3' if n.endswith('4') else None); par.append(names.index(p) if p else -1)
    P = np.array([JO[n] for n in names]) * scale; R = []
    for i, n in enumerate(names):
        c = [j for j in range(len(names)) if par[j] == i]; nm = {'Hips': 'Spine', 'Spine2': 'Neck', 'LeftHand': 'LeftHandMiddle1', 'RightHand': 'RightHandMiddle1'}.get(n); j = names.index(nm) if nm in names else (c[0] if c else None)
        if n in ('Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'HeadTop_End'): R.append(Q.identity()); continue
        if j is None: R.append(R[par[i]]); continue
        y = P[j] - P[i]; y /= np.linalg.norm(y); z = np.array([0, 0, 1.]) if 'Leg' in n or 'Arm' in n or 'Shoulder' in n or 'Hand' in n else np.array([0, 1., 0]); z = z - y * (y @ z); z /= np.linalg.norm(z); R.append(Q.from_matrix(np.stack([np.cross(y, z), y, z], 1)))
    return Rig(['mixamorig' + n for n in names], names, par, P, R)

# ---------- shared body frames for the jitted code (left side, the right side uses |x|)
A0 = np.array(JO['LeftArm']); A1 = np.array(JO['LeftForeArm']); A2 = np.array(JO['LeftHand'])
@njit(**J)
def arm_frame(ax, y, z):
    """hand local coordinates: across, along, out of the palm"""
    X = ax - HW[0]; Y = y - HW[1]; Z = z - HW[2]; return X * HS[0] + Y * HS[1] + Z * HS[2], X * AF[0] + Y * AF[1] + Z * AF[2], X * HP[0] + Y * HP[1] + Z * HP[2]
@njit(**J)
def hand_s(u, v, w):
    d = box(u, v - .046, w, .037, .048, .0135, .013)
    for i in range(4):
        k = i - 1.5; L = (.066, .078, .074, .056)[i]; ux = .0165 * k; y1 = .088 + L * .48 * .97; w1 = L * .115; y2 = .088 + L * .97; w2 = L * .26; q = ux + .04 * k * L
        d = smin(d, min(cap(u, v, w, ux, .084, 0., ux + .02 * k * L, y1, w1, .0094, .0084)[0], cap(u, v, w, ux + .02 * k * L, y1, w1, q, y2 - .004, w2, .0084, .0066)[0]), .006)
    return smin(d, min(cap(u, v, w, -.024, .022, .004, -.052, .058, .010, .0140, .0105)[0], cap(u, v, w, -.052, .058, .010, -.067, .092, .015, .0105, .0078)[0]), .012)
TY = np.array([.86, .93, 1.00, 1.08, 1.14, 1.22, 1.32, 1.40, 1.46, 1.505, 1.55]); TX = np.array([.146, .156, .153, .138, .133, .146, .178, .194, .170, .102, .064]); TZ = np.array([.112, .118, .114, .102, .098, .105, .121, .119, .100, .074, .062]); TC = np.array([-.012, -.012, -.008, .0, .002, .0, -.004, -.012, -.018, -.018, -.016])
@njit(**J)
def tab(y, V):
    """smooth lookup in the torso profile"""
    n = len(TY); 
    if y <= TY[0]: return V[0]
    if y >= TY[n - 1]: return V[n - 1]
    i = 0
    while TY[i + 1] < y: i += 1
    f = (y - TY[i]) / (TY[i + 1] - TY[i]); a = V[max(i - 1, 0)]; b = V[i]; c = V[i + 1]; d = V[min(i + 2, n - 1)]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f)
@njit(**J)
def torso(x, y, z):
    wx = tab(y, TX); wz = tab(y, TZ); zc = tab(y, TC); X = x / wx; Z = (z - zc) / wz; q = (abs(X) ** 2.35 + abs(Z) ** 2.35) ** (1 / 2.35); return max((q - 1) * min(wx, wz) * .92, .84 - y, y - 1.56)
@njit(**J)
def leg(ax, y, z):
    d = cap(ax, y, z, .088, .95, -.006, .098, .53, .006, .092, .058)[0]; d = smin(d, ell(ax, y, z, .100, .76, .022, .066, .17, .066), .05); d = smin(d, cap(ax, y, z, .098, .53, .006, .100, .11, -.018, .054, .040)[0], .03); return smin(d, ell(ax, y, z, .102, .36, -.030, .046, .11, .046), .04)
@njit(**J)
def foot(ax, y, z, o):
    X = ax - .100 - .06 * (z + .02); d = cap(X, y, z, 0., .052, -.035, 0., .038, .125, .040 + o, .034 + o)[0]; d = smin(d, cap(X, y, z, 0., .12, -.018, 0., .05, .035, .040 + o, .040 + o)[0], .04); so = max(hyp(X * (1.05 - .15 * ss(.0, .1, z)), max(abs(z - .042) - .062, 0.)) - .046 - o, abs(y - .010) - .012); he = max(hyp(X, z + .040) - .038 - o, abs(y - .016) - .018); return smin(d, min(so, he), .010)
@njit(**J)
def arm(ax, y, z, o):
    d = smin(cap(ax, y, z, A0[0], A0[1], A0[2], A1[0], A1[1], A1[2], .056 + o, .041 + o)[0], ell(ax, y, z, .202, 1.448, -.016, .064 + o, .070 + o, .062 + o), .05); return smin(d, cap(ax, y, z, A1[0], A1[1], A1[2], A2[0], A2[1], A2[2], .043 + o, .029 + o)[0], .03)

# ---------- head. origin at eye height between the eyes
HY = 1.708; HZ = .010
@njit(**J)
def ear(ax, h, z):
    """long swept elf ear. distance, along"""
    X = ax - .068; Y = h + .012; Z = z + .004; dx, dy, dz = .800, .395, -.452; l = X * dx + Y * dy + Z * dz; L = .178; t = sat(l / L); up = .05 * t * t; nx, ny, nz = -.40, .918, .0; v = X * nx + Y * ny + Z * nz - up; q = nx * dx + ny * dy; bx = dy * nz - dz * ny; by = dz * nx - dx * nz; bz = dx * ny - dy * nx; w = X * bx + Y * by + Z * bz
    wd = .027 * (1 - t) ** .85 * (1 + .5 * ss(.0, .35, t) * (1 - t)) + .0018; th = .0062 * (1 - .55 * t); conch = .0065 * ss(wd, 0., abs(v)) * ss(.05, .3, t) * ss(1., .6, t) + .008 * (1 - ss(.0, .014, len3(l - .022, v, 0.))); s = max(abs(w + .0) - th, abs(v) - wd, l - L, -l - .02) ; front = -w; return smax(s, front - th + conch, .003) * .8, t
@njit(**J)
def almond(ax, h):
    """signed height past the lid opening, negative inside. inner corner low, outer corner lifted"""
    X = (ax - .0310) / .0158; k = math.sqrt(max(0., 1 - X * X)); Y = h + .0002 - .13 * (ax - .0305); return max(Y - .0058 * k * (1 + .12 * X), -Y - .0044 * k)
@njit(**J)
def face(x, h, z):
    ax = abs(x); d = ell(x, h, z, 0., .030, -.014, .074, .088, .094); d = smin(d, ell(x, h, z, 0., -.030, .022, .058, .080, .066), .03)
    d = smin(d, cap(ax, h, z, .047, -.050, -.012, .010, -.098, .058, .017, .014)[0], .028); d = smin(d, ell(x, h, z, 0., -.099, .068, .018, .014, .015), .018)            # jaw, chin
    d = smin(d, ell(ax, h, z, .042, -.022, .050, .020, .015, .022), .036); d = smin(d, cap(ax, h, z, .010, .019, .080, .050, .024, .058, .010, .010)[0], .016)             # cheekbones, brow
    d = smax(d, -ell(ax, h, z, .031, .001, .094, .020, .0125, .016), .015); d = smax(d, -ell(ax, h, z, .058, -.060, .070, .012, .024, .007), .035)                         # sockets, hollow cheek
    n = cap(x, h, z, 0., .014, .080, 0., -.034, .1045, .0075, .0088)[0]; n = smin(n, len3(x, h + .0385, z - .1035) - .0092, .006); n = smin(n, ell(ax, h, z, .0105, -.0425, .0945, .0068, .0062, .0095), .006); d = smin(d, n, .012); d = smax(d, -ell(ax, h, z, .0055, -.0485, .098, .0032, .003, .005), .003)
    m = ell(x, h, z, 0., -.070, .066, .032, .024, .022); d = smin(d, m, .012); u = cap(ax, h, z, .0225, -.0705, .0800, .0035, -.0655, .0905, .0022, .0044)[0]; l = cap(ax, h, z, .0200, -.0725, .0805, .0, -.0775, .0895, .0024, .0055)[0]; d = smin(d, min(u, l), .004); d = smax(d, -cap(ax, h, z, .0, -.0712, .0965, .0235, -.0712, .0835, .0014, .0008)[0], .0025)
    e = len3(ax - .0305, h - .0005, z - .0710); lid = e - .0154; lid = smax(lid, -(max(almond(ax, h), .072 - z)), .0012); d = smin(d, lid, .005); return min(d, e - .0138), e
@njit(**J)
def neck(x, y, z): return cap(x, y, z, 0., 1.44, -.022, 0., 1.63, -.010, .064, .054)[0]
_hs = Strands(); _hr = np.random.default_rng(17)
def _lock(a, r0, y1, z1, x1, w): # a: angle around the crown (0 = left, 90 back), ends at x1,y1,z1
    c, s = math.cos(a), math.sin(a); p0 = np.array([.066 * c, HY + .050, HZ - .014 - .086 * s]); p1 = np.array([.083 * c, HY - .030, HZ - .012 - .100 * s]); p3 = np.array([x1, y1, z1]); p2 = np.array([(p1[0] + x1) / 2 * 1.12, (p1[1] + y1) / 2, min(p1[2], z1) - .012 if s > .2 else (p1[2] + z1) / 2]); j = _hr.uniform(-.007, .007, 3); _hs.add([p0, p1, p2 + j, p3 * [1, 1, 1] + [0, .05, .004], p3 + [j[0], 0, .008]], [w * .8, w, w * .95, w * .6, .002], 13)
for i in range(13): # back fall
    a = math.radians(16 + i * 12.4); k = math.cos(a); _lock(a, 0, 1.325 + .055 * abs(k) + _hr.uniform(-.045, .04), -.150 - .012 * (1 - k * k), .125 * k + _hr.uniform(-.008, .008), .023)
for i in range(8): a = math.radians(25 + i * 18.5); k = math.cos(a); _lock(a, 0, 1.40 + _hr.uniform(-.03, .05), -.165, .100 * k, .019)
for s in (-1, 1): # side locks falling over the collarbones, in front of the ears
    _hs.add([[s * .030, HY + .092, .066], [s * .070, HY + .050, .060], [s * .086, HY - .025, .040], [s * .080, HY - .11, .046], [s * .083, HY - .20, .074], [s * .076, HY - .275, .098]], [.006, .0095, .0085, .008, .006, .0015], 15)
    _hs.add([[s * .040, HY + .080, .040], [s * .080, HY + .025, .030], [s * .092, HY - .06, .012], [s * .096, HY - .17, .030], [s * .100, HY - .25, .060]], [.008, .011, .010, .008, .0015], 13)
_hs.add([[.010, HY + .098, .070], [-.030, HY + .088, .094], [-.060, HY + .045, .092], [-.076, HY - .005, .066]], [.005, .0065, .005, .0015], 9); _hs.add([[.014, HY + .098, .066], [.045, HY + .082, .088], [.070, HY + .040, .078]], [.005, .005, .0015], 8)
HPx, HR, HSx, HE = _hs.arrays()
@njit(**J)
def hair(x, y, z):
    h = y - HY; ax = abs(x); Z = z - HZ; cp = ell(x, h, Z, 0., .030, -.014, .074, .088, .094); L = h - .058 - .020 * ss(.0, .05, ax) + .9 * max(0., .035 - Z) + 1.6 * max(0., .006 - Z); ck = max(cp - .0025 - .0155 * ss(.0, .040, L) - .006 * ss(.0, -.06, Z), -L * .6)
    d, i, t = polys(x, y, z, HPx, HR, HSx, HE, .009, .05); return smin(ck, d, .012), i, t
@njit(**J)
def flow(x, y, z):
    """combed strands, -1..1: back over the crown, then down the fall"""
    h = y - HY; Z = z - HZ; u = math.atan2(x, h + .03); r = hyp(x, h + .03); a = noise(u * 34, Z * 6, r * 20) * .5 + noise(u * 90, Z * 8, r * 30) * .5; zz = z + .30 * (1.66 - y) + .012 * math.sin(y * 21); xx = x + .006 * noise(x * 14, y * 9, 2.) + .004 * math.sin(y * 26 + x * 30); b = noise(xx * 190, y * 5, zz * 60) * .5 + noise(xx * 460, y * 7, zz * 120) * .5; k = max(ss(.0, -.05, h), ss(-.05, -.095, Z) * ss(.075, .02, h)); return mix(a * .7, b, k)
@njit(**J)
def head_s(x, y, z):
    h = y - HY; ax = abs(x); Z = z - HZ; f, e = face(x, h, Z); d = smin(f, ear(ax, h, Z)[0], .010); d = smin(d, neck(x, y, z), .018); g = hair(x, y, z)[0]; return max(min(d, g - .0018 * flow(x, y, z)), -1.)
@njit(**J)
def hair_s(x, y, z): return hair(x, y, z)[0] - .0018 * flow(x, y, z)
@njit(**J)
def skin_s(x, y, z): h = y - HY; Z = z - HZ; d = smin(face(x, h, Z)[0], ear(abs(x), h, Z)[0], .010); return smin(d, neck(x, y, z), .018)
# ---------- clothes
@njit(**J)
def coat_edge(y): return .016 + .105 * sat((y - 1.10) / .36) ** 1.3 # half width of the open front between the lapels
@njit(**J)
def plate(x, y, z, cx, cy, cz, rx, ry, rz, th): return abs(ell(x, y, z, cx, cy, cz, rx, ry, rz)) - th
@njit(**J)
def pauldron(x, y, z):
    """gold phoenix on the left shoulder. returns distance, feather pattern"""
    b = 1e9; pat = 0.; X, Y = rot(x - .200, y - 1.470, .62); Z = z + .016 # X runs down the arm, Y away from the body
    for i in range(4): # overlapping feather lames
        o = .030 * i; r = .092 - .007 * i; e = ell(X, Y, Z, o, -.012, 0., r, r * .98, r * 1.02); a = math.atan2(Z, Y + .02); fe = abs(((a * 3.2 + .5 * (i % 2)) % 1.) - .5); lo = X - o - .046 + .016 * (fe * 2) ** 1.6; q = max(abs(e) - .0036, lo, -(X - o + .052), -(Y + .030)) * .85
        if q < b: b = q; pat = fe
    for i in range(5): # raised wing
        a = .30 + i * .27; L = .215 - .016 * abs(i - 1) * 1.3; dx = .45 * math.cos(a) + .30; dy = math.sin(a) * .85 + .25; dz = -.62 * math.cos(a * .8); l = 1 / len3(dx, dy, dz); dx *= l; dy *= l; dz *= l; bx = .186 + .012 * i; by = 1.532 - .006 * i; bz = -.030 - .010 * i; px = x - bx; py = y - by; pz = z - bz; v = px * dx + py * dy + pz * dz; t = sat(v / L); py -= .030 * t * t; qx = px - dx * v; qy = py - dy * v; qz = pz - dz * v
        nx, ny, nz = dy, -dx, 0.; n = 1 / hyp(nx, ny); nx *= n; ny *= n; u = qx * nx + qy * ny + qz * nz; o = math.sqrt(max(0., qx * qx + qy * qy + qz * qz - u * u)); w = .0205 * math.sin(math.pi * (.16 + .84 * t) ** .8) + .001; q = max(o - .0036, abs(u) - w, v - L, -v - .02) * .75
        if q < b: b = q; pat = abs(u) / (w + 1e-4)
    hd = cap(x, y, z, .150, 1.540, .040, .158, 1.578, .072, .017, .0125)[0]; hd = smin(hd, cap(x, y, z, .158, 1.578, .072, .163, 1.572, .104, .0085, .0012)[0], .006); hd = min(hd, cap(x, y, z, .152, 1.590, .060, .140, 1.622, .030, .0055, .001)[0], cap(x, y, z, .156, 1.588, .054, .152, 1.612, .016, .005, .001)[0])
    if hd < b: b = hd; pat = .3
    return b, pat
@njit(**J)
def gem(x, y, z): return ell(x, y, z, 0., 1.058, .124, .026, .026, .012)
@njit(**J)
def sun(x, y, z):
    X = x; Y = y - 1.058; a = math.atan2(Y, X); r = hyp(X, Y); k = abs(((a * 12 / math.tau) % 1.) - .5) * 2; R = .040 + .020 * (1 - k) * (1. if int(math.floor(a * 12 / math.tau)) % 2 == 0 else .6); return max(r - R, abs(z - .113 + .35 * r) - .007) * .7
@njit(**J)
def tabard(x, y, z):
    """front and back cloth, returns distance, 0..1 down, side coordinate"""
    s = 1. if z > 0 else -1.; t = sat((1.04 - y) / .56); w = (.082 + .030 * t) if s > 0 else (.095 + .040 * t); Z = (.112 + .040 * ss(0., .6, t) - .012 * t + .010 * t * math.sin(x * 34 + 2.) + .012 * t * math.sin(y * 9.)) if s > 0 else (-.122 - .045 * ss(0., .5, t) - .012 * t + .012 * t * math.sin(x * 30.)); lo = .50 - .05 * (1 - abs(x) / w) if s > 0 else .46 - .06 * (1 - abs(x) / w); return max(abs(z - Z + .9 * x * x * s) - .0042, abs(x) - w, y - 1.05, lo - y) * .85, t, abs(x) / w
@njit(**J)
def tasset(x, y, z):
    """layered hip leather"""
    ax = abs(x); a = math.atan2(z + .005, ax); b = 1e9; id = 0.
    for i in range(3):
        y0 = 1.03 - .060 * i; R = .176 + .016 * i; q = hyp(ax * .98, (z + .008) * 1.18); f = R + .22 * (y0 + .02 - y) * .5; lo = y0 - .110 + .020 * math.cos(a * 5.); d = max(abs(q - f) - .0050, y - y0, lo - y, abs(a) - 1.02) * .8
        if d < b: b = d; id = float(i) + sat((y0 - y) / .110)
    return b, id
@njit(**J)
def bracer(ax, y, z):
    X = ax - A1[0]; Y = y - A1[1]; Z = z - A1[2]; l = X * AF[0] + Y * AF[1] + Z * AF[2]; r = math.sqrt(max(0., X * X + Y * Y + Z * Z - l * l)); t = l / LF; R = .0535 - .016 * t + .006 * ss(.30, .20, t); return max(abs(r - R) - .0050, .20 - t + .10 * ss(-.03, -.05, -Y) * 0., t - .97) * .85, t
@njit(**J)
def boot(ax, y, z):
    d = leg(ax, y, z) - .0070; cu = .505 + .035 * ss(-.05, .07, z); d = max(d - .010 * ss(.40, .52, y), y - cu) * .9; return smin(d, foot(ax, y, z, .0005), .03), cu
@njit(**J)
def body_parts(x, y, z):
    """0 shirt/trousers 1 coat 2 collar 3 belt 4 gem/sun 5 tabard 6 tasset 7 boots 8 hands 9 bracer 10 pauldron 11 right cap"""
    ax = abs(x); to = torso(x, y, z); lg = leg(ax, y, z) + .002; un = smin(smin(to, lg, .04), arm(ax, y, z, .001), .045)
    zf = z - tab(y, TC); op = coat_edge(y) - ax if zf > 0 else -1.; pec = smin(to, ell(ax, y, z, .078, 1.365, .066, .072, .062, .042), .05); ct = max(pec - .0115, .99 - y, y - 1.50, ax - .172 - .3 * (1.50 - y) * ss(1.40, 1.2, y), op) * .9; ct = min(ct, max(arm(ax, y, z, .0085), (ax - A0[0]) * AU[0] + (y - A0[1]) * AU[1] + (z - A0[2]) * AU[2] - .125, 0.168 - ax) * .9)
    q = hyp(x * 1.0, (z + .016) * 1.03); co = max(abs(q - .074 - .10 * (y - 1.47)) - .0055, 1.455 - y, y - 1.545 - .020 * ss(.02, -.07, z), .020 - ax if z > 0 else -1.) * .85
    be = max(abs(to - .012) - .010, abs(y - 1.058) - .026) * .9; be = min(be, max(abs(to - .012) - .008, abs(y - 1.010 + .10 * x) - .011) * .85); ge = min(gem(x, y, z), sun(x, y, z)); tb = tabard(x, y, z)[0]; ta = tasset(x, y, z)[0]; bo = boot(ax, y, z)[0]; u, v, w = arm_frame(ax, y, z); ha = hand_s(u, v, w) if v > -.06 else 1.; br = bracer(ax, y, z)[0]
    pa = pauldron(x, y, z)[0] if x > .05 and y > 1.33 else .3; rc = 1e9
    if x < -.05 and y > 1.3:
        X, Y = rot(-x - .198, y - 1.470, .62); Z = z + .016
        for i in range(3): o = .030 * i; r = .084 - .006 * i; rc = min(rc, max(abs(ell(X, Y, Z, o, -.012, 0., r, r, r)) - .0042, X - o - .042, -(X - o + .045), -(Y + .025)) * .85)
    return un, ct, co, be, ge, tb, ta, bo, ha, br, pa, rc
@njit(**J)
def body_s(x, y, z):
    un, ct, co, be, ge, tb, ta, bo, ha, br, pa, rc = body_parts(x, y, z); d = min(smin(un, ct, .003), co, be, ge, tb, ta); return max(min(d, bo, ha, br, pa, rc), -y - .001)
@njit(**J)
def hero_u(x, y, z):
    d = body_s(x, y, z)
    if y > 1.25 and d > -.05: d = min(d, head_s(x, y, z))
    return d
@njit(**J)
def argmin12(p):
    m = 1e9; j = 0
    for i in range(12):
        if p[i] < m: m = p[i]; j = i
    return j, m
@njit(**J)
def leather(x, y, z): f1, f2, h = worley(x * 150, y * 150, z * 150); return .0009 * ss(.0, .25, f2 - f1) + .0016 * fbm(x * 26, y * 26, z * 26, 3)
@njit(**J)
def stitch(d, l): return (1 - ss(.0009, .0020, abs(d))) * ss(.30, .36, abs(((l * 90) % 1.) - .5) + .18)
@njit(**J)
def coat_lines(x, y, z):
    """seams and trims of the coat: gold trim 0..1, seam depth 0..1, stitches"""
    ax = abs(x); zf = z - tab(y, TC); e = ax - coat_edge(y); tr = (1 - ss(.0095, .0112, e)) * (1. if zf > 0 else 0.) * ss(1.09, 1.10, y); a = math.atan2(x, zf); s1 = abs(abs(a) - 1.05 - .35 * (y - 1.2)); yk = y - 1.375 - .10 * ax + (.02 if zf < 0 else 0.); s2 = abs(yk); dg = y - 1.27 + .55 * (ax - .10); s3 = abs(dg) if zf > 0 else abs(y - 1.24 - .35 * ax); sm = max(1 - ss(.0012, .0045, s1 * .12), 1 - ss(.0012, .0045, s2), 1 - ss(.0012, .0045, s3)); st = max(stitch(s2 - .008, x), stitch(s3 - .008, y + x)); arm_l = (ax - A0[0]) * AU[0] + (y - A0[1]) * AU[1] + (z - A0[2]) * AU[2]; tr = max(tr, ss(.112, .114, arm_l) if ax > .19 else 0.); return tr, sm, st
@njit(**J)
def hero_f(x, y, z, k):
    b = body_s(x, y, z); h = head_s(x, y, z) if y > 1.25 else 1.
    if h < b:
        H = y - HY; g = hair(x, y, z)[0]; f = min(face(x, H, z - HZ)[0], ear(abs(x), H, z - HZ)[0]) 
        if g < f + .001: return .0022 * flow(x, y, z)
        br = (1 - ss(.0025, .006, abs(H - .0225 - .10 * (abs(x) - .03) + 4. * max(0., abs(x) - .040) ** 2 * 10))) * ss(.010, .014, abs(x)) * ss(.058, .050, abs(x)) * (1. if z > .05 else 0.); return .0004 * noise(x * 300, y * 300, z * 300) + .0011 * br * (.7 + .3 * math.sin(x * 900 + y * 500))
    p = body_parts(x, y, z); i, m = argmin12(p)
    if i == 1: tr, sm, st = coat_lines(x, y, z); return leather(x, y, z) - .0030 * sm * (1 - tr) + .0022 * tr + .0009 * st + tr * .0010 * math.sin((x + y) * 480) * math.sin((x - y) * 480)
    if i == 0: return .0004 * math.sin(x * 700 + z * 300) * math.sin(y * 700) + .0055 * fbm(x * 8, y * 15, z * 8, 3) + .0012 * abs(math.sin((y + abs(x) * .6) * 95)) ** 6 * (1. if y > 1.08 and abs(x) < .15 else 0.)
    if i == 10: return -.0016 * (1 - ss(.04, .14, pauldron(x, y, z)[1])) + .0006 * noise(x * 160, y * 160, z * 160)
    if i == 5: d, t, s = tabard(x, y, z); q = emblem(x, y, z); return .0007 * math.sin(x * 1100) * math.sin(y * 1100) + .0014 * max(q, ss(.86, .88, s)) + .003 * noise(x * 22, y * 7, z * 9)
    if i == 6 or i == 11 or i == 9 or i == 7 or i == 3: return leather(x, y, z)
    if i == 8: return .0004 * fbm(x * 120, y * 120, z * 120, 2)
    return .0005 * noise(x * 120, y * 120, z * 120)
@njit(**J)
def emblem(x, y, z):
    """embroidered phoenix sun on the tabard"""
    cy = .80 if z > 0 else .78; X = abs(x); Y = y - cy; r = hyp(X, Y); a = math.atan2(X, Y); disc = 1 - ss(.016, .018, r); ry = (1 - ss(.10, .22, abs(((a * 9 / math.pi) % 1.) - .5))) * ss(.021, .023, r) * (1 - ss(.036, .040, r)); w = 0.
    for i in range(4): ra = .050 + .013 * i; w = max(w, (1 - ss(.0022, .0036, abs(hyp(X, Y - .012 * i) - ra))) * ss(.35 + .12 * i, .45 + .12 * i, a) * (1 - ss(1.75 - .05 * i, 1.85, a)))
    tl = (1 - ss(.0018, .0032, abs(X - .010 - .10 * sat(-Y - .04) ** 1.3))) * (1. if -.17 < Y < -.045 else 0.); return max(disc, ry, w, tl)
CR = ((.17, .025, .035), (.52, .075, .070)); BU = ((.085, .028, .040), (.26, .080, .095)); GD = ((.42, .26, .10), (.93, .70, .36))
@njit(**J)
def gold(x, y, z, ao, h):
    n = fbm(x * 30, y * 30, z * 30, 3) * .5 + .5; k = sat(.25 + .75 * ao + h * 120); return mul3(mix3(GD[0], GD[1], sat(k * (.55 + .6 * n))), .55 + .45 * ao), .26 + .22 * (1 - n)
@njit(**J)
def hide(x, y, z, a, b, ao, h, y0):
    """worn, waxed leather: darker in folds, lighter on ridges, dirt toward the ground"""
    n = fbm(x * 11, y * 11, z * 11, 4) * .5 + .5; w = noise(x * 70, y * 70, z * 70) * .5 + .5; c = mix3(a, b, sat(.18 + .60 * n + h * 130 + .10 * w)); c = mul3(c, .50 + .58 * ao); d = ss(y0 + .001, 0., y) * .5 * n; return mix3(c, (.16, .13, .10), d), .46 + .22 * n - .10 * w
@njit(**J)
def hero_c(x, y, z, nx, ny, nz, ao, h, kd, s, t):
    b = body_s(x, y, z); hd = head_s(x, y, z) if y > 1.25 else 1.; ax = abs(x)
    if hd < b:
        H = y - HY; Z = z - HZ; g = hair(x, y, z)[0]; f, e = face(x, H, Z); er, et = ear(ax, H, Z)
        if g < min(f, er, neck(x, y, z)) + .0005:
            k = flow(x, y, z); gg, li_, tt = hair(x, y, z); k += (h3(li_, 7, 3) - .5) * .55 * ss(.03, -.04, H); rt = ss(.05, -.02, H) ; c = mix3((.45, .27, .11), (.98, .82, .50), sat(.50 + .60 * k + .10 * rt)); c = mul3(c, .40 + .68 * ao); return c[0], c[1], c[2], .48 + .10 * k, 0., 0., 0., 0.
        al = almond(ax, H)
        if e - .0138 < .0006 and e - .0138 <= f + .0006 and al < .0004: # glowing gold eyes
            X = (ax - .0305 + .0008) / .0068; Y = (H - .0003) / .0068; r = hyp(X, Y); ir = 1 - ss(.86, 1.02, r); pu = 1 - ss(.28, .40, r); c = mix3((.62, .58, .54), mix3((.95, .66, .20), (.45, .22, .04), ss(.4, 1., r)), ir); c = mul3(c, 1 - .85 * pu); sh = ss(.0002, -.0030, al) * .75 + .25; eg = ir * (1 - pu) * .75; hl = 1 - ss(.10, .20, hyp((x - (.0305 if x > 0 else -.0305)) / .0068 + .35, Y - .35)); return c[0] * sh + hl * .5, c[1] * sh + hl * .5, c[2] * sh + hl * .5, .08, 0., min(1., eg + hl), min(1., eg * .72 + hl), min(1., eg * .26 + hl)
        n = fbm(x * 40, y * 40, z * 40, 3); c = mix3((.72, .50, .40), (.86, .66, .54), .5 + .35 * n); rd = max(ss(.030, .008, len3(ax - .046, H + .030, Z - .062)) * .35, ss(.018, .006, len3(x, H + .038, Z - .104)) * .35, (.55 * et * ss(.004, 0., er)) if er < f else 0.); c = mix3(c, (.82, .42, .34), rd)
        lp = ss(.0035, .0005, min(cap(ax, H, Z, .0225, -.0705, .0800, .0035, -.0655, .0905, .0022, .0040)[0], cap(ax, H, Z, .0200, -.0725, .0805, .0, -.0770, .0895, .0024, .0050)[0])); c = mix3(c, (.66, .31, .28), lp * .75); li = ss(.0022, .0006, abs(H + .0712)) * ss(.026, .021, ax) * (1. if Z > .07 else 0.); c = mul3(c, 1 - .55 * li)
        br = (1 - ss(.0022, .0052, abs(H - .0225 - .10 * (ax - .03) + 40. * max(0., ax - .040) ** 2))) * ss(.008, .013, ax) * ss(.058, .046, ax) * (1. if Z > .035 else 0.); c = mix3(c, (.40, .25, .11), br * .9); la = ss(.0020, .0005, abs(al - .0002)) * (1. if H > .05 * (ax - .03) else .45) * (1. if Z > .055 and .013 < ax < .049 else 0.); c = mix3(c, (.10, .06, .045), la * .85); so = ss(.024, .012, len3(ax - .031, (H - .002) * 1.4, Z - .078)); c = mix3(c, (.50, .28, .24), so * .28); hs = ss(.052, .075, H + .25 * abs(ax - .0) - .0); c = mix3(c, (.60, .40, .25), hs * .35); c = mul3(c, .50 + .56 * ao); return c[0], c[1], c[2], .44 - .12 * lp + .05 * n, 0., 0., 0., 0.
    p = body_parts(x, y, z); i, m = argmin12(p)
    if i == 8: n = fbm(x * 40, y * 40, z * 40, 3); u, v, w = arm_frame(ax, y, z); gl = ss(.086, .082, v + .004 * math.sin(u * 200)); c = mix3((.72, .50, .40), (.86, .66, .54), .5 + .35 * n); c = mul3(c, .5 + .55 * ao); l, r = hide(x, y, z, (.10, .06, .05), (.28, .16, .11), ao, 0., 0.); c = mix3(c, l, gl); return c[0], c[1], c[2], mix(.48, r, gl), 0., 0., 0., 0.
    if i == 10: c, r = gold(x, y, z, ao, h); pt = pauldron(x, y, z)[1]; ey = ss(.006, .003, len3(x - .1655, y - 1.583, z - .078)) + ss(.006, .003, len3(x - .1505, y - 1.583, z - .078)); q = ss(.72, .95, pt) * .4; c = mix3(c, (.45, .10, .06), q * .5); return c[0], c[1], c[2], r, .92, min(1., ey), min(1., ey * .6), ey * .2
    if i == 4:
        if gem(x, y, z) < sun(x, y, z): r = hyp(x, y - 1.058) / .026; fa = noise(x * 130, y * 130, 0.) * .5 + .5; k = (1 - .45 * r) * (.7 + .4 * fa); return .95, .55, .15, .10, 0., min(1., k * 1.05), k * .62, k * .18
        c, r = gold(x, y, z, ao, h); return c[0], c[1], c[2], r, .92, .10, .055, .015
    if i == 5:
        d, tt, sd = tabard(x, y, z); q = emblem(x, y, z); lo = ss(.545, .54, y) if z > 0 else ss(.505, .50, y); br = max(ss(.86, .875, sd) * ss(1., .985, sd), lo * ss(1.05, .9, sd)); fo = noise(x * 22, y * 7, z * 9); c = mix3((.20, .020, .030), (.52, .055, .060), sat(.5 + .4 * fo)); c = mul3(c, (.55 + .5 * ao) * (.92 + .10 * noise(x * 400, y * 400, z * 400))); k = max(q, br); g, r = gold(x, y, z, ao, .003); c = mix3(c, g, k); eg = q * .10; return c[0], c[1], c[2], mix(.80, .38, k), k * .8, eg, eg * .6, eg * .2
    if i == 1:
        tr, sm, st = coat_lines(x, y, z); c, r = hide(x, y, z, CR[0], CR[1], ao, h, .3); c = mul3(c, 1 - .55 * sm); c = mix3(c, (.80, .62, .36), st * .7); g, gr = gold(x, y, z, ao, h * .4); return mix(c[0], g[0], tr), mix(c[1], g[1], tr), mix(c[2], g[2], tr), mix(r, gr, tr), tr * .9, 0., 0., 0.
    if i == 2: c, r = hide(x, y, z, CR[0], CR[1], ao, h, .1); q = hyp(x, z + .016); tr = ss(1.533, 1.536, y - .020 * ss(.02, -.07, z)) + (ss(.0275, .026, ax) if z > 0 else 0.); tr = min(tr, 1.); g, gr = gold(x, y, z, ao, 0.); c = mix3(c, g, tr); return c[0], c[1], c[2], mix(r, gr, tr), tr * .9, 0., 0., 0.
    if i == 3: c, r = hide(x, y, z, (.09, .05, .04), (.27, .15, .09), ao, h, .1); st = ss(.020, .023, abs(y - 1.058)) * (1. if abs(y - 1.058) < .027 else 0.); g, gr = gold(x, y, z, ao, 0.); c = mix3(c, g, st); return c[0], c[1], c[2], mix(r, gr, st), st * .9, 0., 0., 0.
    if i == 6: d, id = tasset(x, y, z); f = id - math.floor(id); e = ss(.80, .84, f); c, r = hide(x, y, z, CR[0], CR[1], ao, h, .3); g, gr = gold(x, y, z, ao, 0.); c = mix3(mul3(c, .75 + .3 * f), g, e); return c[0], c[1], c[2], mix(r, gr, e), e * .9, 0., 0., 0.
    if i == 7:
        d, cu = boot(ax, y, z); c, r = hide(x, y, z, (.075, .045, .038), (.27, .155, .105), ao, h, .25); fz = z + .02; tr = max(ss(cu - .016, cu - .014, y), 1 - ss(.0035, .0050, abs(y - .43 + .6 * abs(ax - .1) * (1. if fz > 0 else 0.))), (1 - ss(.003, .0045, abs(y - .135 - .4 * max(fz, 0.)))) * ss(-.09, -.05, z)); sh = ss(.022, .024, y); st = (1 - ss(.10, .16, abs(((y * 13.) % 1.) - .5) )) * ss(.42, .41, y) * ss(.15, .17, y); c = mul3(c, 1 - .30 * st); g, gr = gold(x, y, z, ao, 0.); c = mix3(mul3(c, .4 + .6 * sh), g, tr); return c[0], c[1], c[2], mix(r, gr, tr), tr * .9, 0., 0., 0.
    if i == 9 or i == 11:
        e = 0.
        if i == 9: d, q = bracer(ax, y, z); e = max(ss(.255, .245, q), ss(.90, .91, q), (1 - ss(.010, .016, abs(q - .58 + .12 * math.cos(math.atan2(y - A1[1], z) * 2)))))
        else: X, Y = rot(-x - .198, y - 1.470, .62); f = ((X - .042) / .030) % 1.; e = ss(.80, .86, f) if X > -.02 else 0.
        c, r = hide(x, y, z, (.13, .030, .035), (.40, .085, .075), ao, h, .1); g, gr = gold(x, y, z, ao, 0.); c = mix3(c, g, e); return c[0], c[1], c[2], mix(r, gr, e), e * .9, 0., 0., 0.
    c, r = hide(x, y, z, BU[0], BU[1], ao, h * .4, .5); q = (1 - ss(.10, .22, abs(((x * 26 + y * 26) % 1.) - .5))) * 0.; return c[0], c[1], c[2], .78, 0., 0., 0., 0.

# ---------- skinning by limb coordinates
def smoothstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def human_skin(rig, JO, scale=1., headpart=True):
    names = rig.key; ix = {n: i for i, n in enumerate(names)}
    def f(V, part):
        v = V / scale; n = len(v); W = np.zeros((n, len(names))); x, y, z = v.T; ax = np.abs(x); L = x > 0
        aj = lambda k: np.array(JO[k]); dl = lambda f_, *q: evalf_(f_, *q)
        d_arm = evalf(_arm_s, np.c_[ax, y, z]); d_leg = evalf(_leg_s, np.c_[ax, y, z]); d_tor = evalf(torso, v)
        al = (np.c_[ax, y, z] - aj('LeftArm')) @ AU
        near = np.where(ax > .32, 1, smoothstep(.022, -.022, d_arm - d_tor)); near = np.maximum(near, smoothstep(1.40, 1.47, y) * (ax > .13)); isarm = smoothstep(-.055, .075, al) * near # past the shoulder joint and closer to the arm than to the ribs
        # torso chain by height
        ys = [aj(k)[1] for k in ('Spine', 'Spine1', 'Spine2')]; s0 = smoothstep(ys[0] - .05, ys[0] + .05, y); s1 = smoothstep(ys[1] - .05, ys[1] + .05, y); s2 = smoothstep(ys[2] - .055, ys[2] + .055, y); nk = smoothstep(1.475, 1.55, y) * (ax < .11); hd = smoothstep(1.565, 1.625, y) * (ax < .5)
        sh = smoothstep(.055, .15, ax) * smoothstep(1.36, 1.44, y) * .75 # clavicle carries the shoulder top
        T = {'Hips': 1 - s0, 'Spine': s0 * (1 - s1), 'Spine1': s1 * (1 - s2), 'Spine2': s2 * (1 - nk), 'Neck': s2 * nk * (1 - hd), 'Head': s2 * nk * hd}; T['Sh'] = T['Spine2'] * sh; T['Spine2'] = T['Spine2'] * (1 - sh)
        # legs
        ld = smoothstep(.985, .865, y); side = smoothstep(-.035, .035, x); kn = smoothstep(.575, .465, y); an = smoothstep(.135, .075, y); toe = smoothstep(.070, .115, z) * an
        for k, w in T.items():
            w = w * (1 - isarm)
            if k == 'Hips': w = w * (1 - ld)
            if k == 'Sh': W[L, ix['LeftShoulder']] += w[L]; W[~L, ix['RightShoulder']] += w[~L]
            else: W[:, ix[k]] += w
        base = (1 - isarm) * T['Hips'] * ld
        for s, sw in (('Left', side), ('Right', 1 - side)):
            W[:, ix[s + 'UpLeg']] += base * sw * (1 - kn); W[:, ix[s + 'Leg']] += base * sw * kn * (1 - an); W[:, ix[s + 'Foot']] += base * sw * an * (1 - toe); W[:, ix[s + 'ToeBase']] += base * sw * toe
        el = smoothstep(-.045, .045, (np.c_[ax, y, z] - aj('LeftForeArm')) @ ((AU + AF) / np.linalg.norm(AU + AF))); q = np.c_[ax, y, z] - aj('LeftHand'); u, vv, ww = q @ HS, q @ AF, q @ HP; wr = smoothstep(-.022, .022, vv)
        for s, m in (('Left', L), ('Right', ~L)):
            W[m, ix[s + 'Arm']] += (isarm * (1 - el))[m]; W[m, ix[s + 'ForeArm']] += (isarm * el * (1 - wr))[m]; h = isarm * el * wr; fi = np.clip(np.round(u / .0165 + 1.5), 0, 3).astype(int); lf = (vv - .088) / np.array([.066, .078, .074, .056])[fi]; th = (u < -.030 - .0 * vv) & (vv > .015) & (vv < .11) & ~((vv > .085) & (u > -.036)); g1 = np.where(th, 0, smoothstep(-.10, .10, lf)); g2 = g1 * smoothstep(.38, .58, lf); tq = np.where(th, smoothstep(.02, .045, vv), 0); t2 = tq * smoothstep(.05, .066, vv)
            W[m, ix[s + 'Hand']] += (h * (1 - g1) * (1 - tq))[m]
            for i, fn in enumerate(('Index', 'Middle', 'Ring', 'Pinky')):
                mm = m & (fi == i); W[mm, ix[f'{s}Hand{fn}1']] += (h * (g1 - g2))[mm]; W[mm, ix[f'{s}Hand{fn}2']] += (h * g2)[mm]
            W[m, ix[s + 'HandThumb1']] += (h * (tq - t2))[m]; W[m, ix[s + 'HandThumb2']] += (h * t2)[m]
        if headpart: # head shell: skull, ears and the long hair that trails onto the back
            H = part < 0; a = smoothstep(1.44, 1.60, y); near = z > -.075; r = np.zeros((n, len(names))); r[:, ix['Head']] = np.where(near, smoothstep(1.52, 1.60, y) * .85 + .15 * smoothstep(1.40, 1.55, y), a); r[:, ix['Neck']] = (1 - r[:, ix['Head']]) * .5; r[:, ix['Spine2']] = (1 - r[:, ix['Head']]) * .5; W[H] = r[H]
            # pauldron and shoulder cap ride the joint, tabard sways with both thighs
            B = ~H; P = B & (y > 1.36) & (ax > .10) & (evalf(_paul_s, v) < .008); W[P] = 0
            for s, m in (('Left', P & L), ('Right', P & ~L)): W[m, ix[s + 'Shoulder']] = .55; W[m, ix[s + 'Arm']] = .45
            tb = B & (y < 1.04) & (evalf(_tab_s, v) < .008); k = smoothstep(1.0, .72, y)[tb] * .42; W[tb] = 0; W[tb, ix['Hips']] = 1 - 2 * k; W[tb, ix['LeftUpLeg']] = k; W[tb, ix['RightUpLeg']] = k
            ts = B & (evalf(_tas_s, v) < .008) & (y < 1.03); k = smoothstep(1.0, .80, y)[ts] * .55; W[ts] = 0; W[ts, ix['Hips']] = 1 - k; W[ts & L, ix['LeftUpLeg']] = k[L[ts]]; W[ts & ~L, ix['RightUpLeg']] = k[~L[ts]]
            bl = B & (evalf(_belt_s, v) < .006); W[bl] = 0; W[bl, ix['Hips']] = .7; W[bl, ix['Spine']] = .3
        W /= W.sum(1, keepdims=True) + 1e-12; j = np.argsort(-W, 1)[:, :4]; return j, np.take_along_axis(W, j, 1)
    return f
@njit(**J)
def _arm_s(ax, y, z): u, v, w = arm_frame(ax, y, z); return min(arm(ax, y, z, 0.), hand_s(u, v, w))
@njit(**J)
def _leg_s(ax, y, z): return min(leg(ax, y, z), foot(ax, y, z, 0.))
@njit(**J)
def _paul_s(x, y, z):
    p = body_parts(x, y, z); return min(p[10], p[11])
@njit(**J)
def _tab_s(x, y, z): return tabard(x, y, z)[0]
@njit(**J)
def _tas_s(x, y, z): return tasset(x, y, z)[0]
@njit(**J)
def _belt_s(x, y, z): p = body_parts(x, y, z); return min(p[3], p[4])

def hero():
    rig = make_rig(JO); fw = lambda v: np.where((v[:, 2] > .035) & (np.abs(v[:, 1] - 1.68) < .09), 1., np.where(np.abs(v[:, 0]) > .08, .5, .12))
    build('hero', hero_u, hero_c, (-.72, -.01, -.30), (.72, 1.86, .26), .004, 32000, hero_f, 2048, R=.16, eps=.0011, slack=2.0, sup=1, emi=512, orm=1024, nrm=2048, keep=.0004,
          parts=[(body_s, (-.74, -.012, -.27), (.74, 1.82, .26), .0042, 19000, lambda v: np.where((v[:, 1] < 1.0) & (np.abs(v[:, 0]) > .35), .8, np.where(v[:, 1] > .98, .6, .35)), None),
                 (skin_s, (-.27, 1.42, -.14), (.27, 1.84, .15), .0017, 5500, fw, lambda v: np.where((v[:, 2] > .035) & (v[:, 1] > 1.59) & (np.abs(v[:, 0]) < .075), 2.5, 1.)),
                 (hair_s, (-.17, 1.28, -.26), (.17, 1.86, .16), .0024, 7500, lambda v: np.where(v[:, 2] > .02, .8, .4), lambda v: np.full(len(v), 1.15))],
          skin=human_skin(rig, JO), tail=lambda m: {'skel': skeleton(rig)})

if __name__ == '__main__':
    for n in sys.argv[1:] or ['hero']: globals()[n]()
