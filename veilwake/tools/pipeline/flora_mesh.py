"""Clean plant meshes for flora_lods.py. The AI mesh is only the sculpture: it is measured with rays and rebuilt from swept grids, so every detail level has round
sections, even quads, smooth normals taken from the full surface and UVs that no decimation can tear.
  Grid      a tube or dome as a table of points: rows run along it (s), columns around it
  tree      centre lines from a voxel skeleton, sections measured in the AI mesh. UV = tiling bark (u around, v along), colour per vertex
  mushroom  cap top, gills and stem as three grids. UV = a fresh atlas that the AI textures are baked into (discs for cap and gills, a strip for the stem)"""
import numpy as np
from numba import njit, prange
from scipy import ndimage as ni
from scipy.interpolate import interp1d
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
TAU = 2 * np.pi
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))

@njit(parallel=True, cache=False)
def cast(O, D, P, T, far=1e9):
    """nearest hit per ray: distance and triangle (-1 = none)"""
    n = len(O); out = np.full(n, far); tri = np.full(n, -1); A = P[T[:, 0]]; E1 = P[T[:, 1]] - A; E2 = P[T[:, 2]] - A
    for i in prange(n):
        d0, d1, d2 = D[i, 0], D[i, 1], D[i, 2]; o0, o1, o2 = O[i, 0], O[i, 1], O[i, 2]; best = far; bt = -1
        for t in range(len(T)):
            hx = d1 * E2[t, 2] - d2 * E2[t, 1]; hy = d2 * E2[t, 0] - d0 * E2[t, 2]; hz = d0 * E2[t, 1] - d1 * E2[t, 0]; a = E1[t, 0] * hx + E1[t, 1] * hy + E1[t, 2] * hz
            if abs(a) < 1e-12: continue
            f = 1 / a; s0 = o0 - A[t, 0]; s1 = o1 - A[t, 1]; s2 = o2 - A[t, 2]; u = f * (s0 * hx + s1 * hy + s2 * hz)
            if u < 0 or u > 1: continue
            q0 = s1 * E1[t, 2] - s2 * E1[t, 1]; q1 = s2 * E1[t, 0] - s0 * E1[t, 2]; q2 = s0 * E1[t, 1] - s1 * E1[t, 0]; v = f * (d0 * q0 + d1 * q1 + d2 * q2)
            if v < 0 or u + v > 1: continue
            r = f * (E2[t, 0] * q0 + E2[t, 1] * q1 + E2[t, 2] * q2)
            if r > 1e-6 and r < best: best = r; bt = t
        out[i] = best; tri[i] = bt
    return out, tri

def near_cast(O, D, P, T, far, cell=.8):
    """cast for many short rays: they are sorted into cells, each cell only sees the triangles around it"""
    q = np.floor(O / cell).astype(int); _, k = np.unique(q, axis=0, return_inverse=True); k = k.reshape(-1); od = np.argsort(k, kind='stable'); cut = np.r_[np.flatnonzero(np.diff(k[od], prepend=-1)), len(O)]; lo, hi = P[T].min(1), P[T].max(1); t = np.full(len(O), far); f = np.full(len(O), -1)
    for a, b in zip(cut[:-1], cut[1:]):
        i = od[a:b]; e = O[i] + D[i] * far; m0, m1 = np.minimum(O[i].min(0), e.min(0)), np.maximum(O[i].max(0), e.max(0)); n = np.flatnonzero(((lo <= m1) & (hi >= m0)).all(1))
        if len(n): t[i], g = cast(O[i], D[i].copy(), P, T[n], far); f[i] = np.where(g >= 0, n[g], -1)
    return t, f

@njit(cache=False)
def _parity(P, T, lo, h, nx, ny, nz):
    H = np.zeros((nx, nz, ny + 1), np.uint8)
    for t in range(len(T)):
        a, b, c = P[T[t, 0]], P[T[t, 1]], P[T[t, 2]]; d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
        if abs(d) < 1e-14: continue
        x0 = max(0, int(np.floor((min(a[0], b[0], c[0]) - lo[0]) / h))); x1 = min(nx - 1, int(np.ceil((max(a[0], b[0], c[0]) - lo[0]) / h))); z0 = max(0, int(np.floor((min(a[2], b[2], c[2]) - lo[2]) / h))); z1 = min(nz - 1, int(np.ceil((max(a[2], b[2], c[2]) - lo[2]) / h)))
        for i in range(x0, x1 + 1):
            x = lo[0] + (i + .5000123) * h
            for k in range(z0, z1 + 1):
                z = lo[2] + (k + .5000071) * h; u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d; v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d; w = 1 - u - v
                if u >= 0 and v >= 0 and w >= 0: j = int(np.ceil((u * a[1] + v * b[1] + w * c[1] - lo[1]) / h - .5)); H[i, k, min(max(j, 0), ny)] ^= 1
    O = np.zeros((nx, ny, nz), np.bool_)
    for i in range(nx):
        for k in range(nz):
            s = 0
            for j in range(ny): s ^= H[i, k, j]; O[i, j, k] = s == 1
    return O
def solid(P, T, h, pad=12):
    lo = P.min(0) - pad * h; n = np.ceil((P.max(0) + pad * h - lo) / h).astype(int); return _parity(P, T, lo, h, *n), lo

class Shade:
    """what the AI mesh knows about a point near its surface: colour from its texture (blurred over a few cm) and how open the place is"""
    def __init__(s, P, T, UC, img, h=.08, n=400000, blur=.10):
        a = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); r = np.random.default_rng(5); f = r.choice(len(T), n, p=a / a.sum()); w = r.dirichlet((1, 1, 1), n); q = np.einsum('ij,ijk->ik', w, P[T[f]]); u = np.einsum('ij,ijk->ik', w, UC[f]) % 1
        S = img.shape[0]; s.c = img[(u[:, 1] * (S - 1)).astype(int), (u[:, 0] * (S - 1)).astype(int)]; s.kd = cKDTree(q); s.blur = blur; O, s.lo = solid(P, T, h, 24); s.h = h; O = O.astype(np.float32); s.B = [ni.gaussian_filter(O, d / h * .6) for d in (.22, .55, 1.2)]
    def color(s, p): d, i = s.kd.query(p, k=48); w = np.exp(-(d / s.blur) ** 2) + 1e-6; return (s.c[i] * w[..., None]).sum(-2) / w.sum(-1, keepdims=True)
    def open(s, p, n):
        ao = 1.
        for B, d, k in zip(s.B, (.22, .55, 1.2), (.75, .9, 1.)): v = ni.map_coordinates(B, ((p + n * d - s.lo) / s.h - .5).reshape(-1, 3).T, order=1, mode='nearest').reshape(p.shape[:-1]); ao = ao * (1 - k * np.clip(v * 1.7, 0, 1) * .75)
        return ao

class Grid:
    """P[row, column]. closed around. uv(s, a) with s in metres along or 0..1, a in turns. keep = first level on which it is dropped"""
    def __init__(s, P, uv, sv, r, name='', drop=99, flip=False, sides=None):
        s.P, s.uv, s.sv, s.r, s.name, s.drop, s.sides = P, uv, np.asarray(sv, float), r, name, drop, sides; du = np.roll(P, -1, 1) - np.roll(P, 1, 1); dv = np.gradient(P, axis=0); n = np.cross(du, dv) * (-1 if flip else 1); s.flip = flip; s.C = None; L = np.linalg.norm(n, axis=-1, keepdims=True)
        for i in (0, -1): # poles
            if L[i].max() < 1e-7: j = 1 if i == 0 else -2; n[i] = n[j].mean(0)
        s.N = unit(n); s.col = None
    def at(s, F, row, a):
        """bilinear, row in rows, a in turns"""
        n = F.shape[1]; x = (a % 1) * n; i = np.floor(x).astype(int); f = (x - i)[..., None]; r = np.clip(row, 0, len(F) - 1); j = np.minimum(np.floor(r).astype(int), len(F) - 2); g = (r - j)[..., None]; q = (i + 1) % n; i = i % n; return (F[j, i] * (1 - f) + F[j, q] * f) * (1 - g) + (F[j + 1, i] * (1 - f) + F[j + 1, q] * f) * g
    def band(s, n, rows=None):
        """the surface without the detail that n columns and these rows cannot carry"""
        k = s.P.shape[1] / n * .34; P = ni.gaussian_filter1d(s.P, k, axis=1, mode='wrap') if k > .5 else s.P; m = len(P)
        if s.C is not None and len(rows) > 3 and (d := float(np.median(np.diff(rows))) * .36) > .6: w = min(m - 1, int(4 * d)); Q = ni.gaussian_filter1d(np.concatenate([2 * P[:1] - P[w:0:-1], P, 2 * P[-1:] - P[-2:-w - 2:-1]]), d, axis=0)[w:w + m]; P = Q
        return P
    def level(s, rows, n, ph=0.):
        """the table of one detail level: positions [row, n]"""
        B = s.band(n, rows); R, A = np.meshgrid(rows, (np.arange(n) + ph) / n, indexing='ij'); return dict(rows=np.asarray(rows, float), n=n, ph=ph, P=s.at(B, R, A), R=R, A=A)
    def on(s, L, row, a):
        """the point of the flat triangles of level L that belongs to (row, a): where a vertex has to go before the swap"""
        rr = L['rows']; j = np.clip(np.searchsorted(rr, row, 'right') - 1, 0, len(rr) - 2); g = np.clip((row - rr[j]) / np.maximum(rr[j + 1] - rr[j], 1e-9), 0, 1); x = a * L['n'] - L['ph']; i = np.floor(x).astype(int); f = x - i; n = L['n']; i0, i1 = i % n, (i + 1) % n; Q = L['P']; A, B, C, D = Q[j, i0], Q[j, i1], Q[j + 1, i1], Q[j + 1, i0]; f, g = f[..., None], g[..., None]
        return np.where(g <= f, A + (B - A) * f + (C - B) * g, A + (D - A) * g + (C - D) * f) # same diagonal as the triangles below

def emit(g, L, nx, base=0):
    """one level of a grid as an indexed mesh, columns n + 1 because the seam needs its own UV. nx = next level or None (dropped: shrink into the start)"""
    n, m = L['n'], len(L['rows']); a = (np.arange(n + 1) + L['ph']) / n; R, A = np.meshgrid(L['rows'], a, indexing='ij'); P = L['P'][:, np.arange(n + 1) % n]; soft = lambda n: ni.gaussian_filter1d(g.N, k, axis=1, mode='wrap') if (k := g.N.shape[1] / n * .3) > .6 else g.N; N = unit(g.at(soft(n), R, A))
    if nx is None: Q, NQ = P, N
    elif nx == 'gone': c0 = g.P[0].mean(0); Q, NQ = np.broadcast_to(c0, P.shape), N
    else: Q = g.on(nx, R, A); NQ = unit(g.at(soft(nx['n']), R, A))
    sv = np.interp(L['rows'], np.arange(len(g.sv)), g.sv); uv = g.uv(np.broadcast_to(sv[:, None], A.shape), A); C = g.at(g.col, R, A) if g.col is not None else np.ones_like(P)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); o = (i * (n + 1) + j).reshape(-1); W = n + 1; t = np.concatenate([np.c_[o, o + 1, o + W + 1], np.c_[o, o + W + 1, o + W]]); t = t if not g.flip else t[:, ::-1]; p = P.reshape(-1, 3); ar = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1); t = t[ar > 1e-7]
    return dict(pos=p, nrm=N.reshape(-1, 3), uv=uv.reshape(-1, 2), col=C.reshape(-1, 3), mor=(Q - P).reshape(-1, 3), mnr=NQ.reshape(-1, 3), idx=t + base)
def merge(ms):
    out = {k: np.concatenate([m[k] for m in ms]) for k in ('pos', 'nrm', 'uv', 'col', 'mor', 'mnr')}; o = np.cumsum([0] + [len(m['pos']) for m in ms]); T = np.concatenate([m['idx'] + b for m, b in zip(ms, o)]); u = np.unique(T); q = np.zeros(o[-1], int); q[u] = np.arange(len(u)); return {**{k: v[u] for k, v in out.items()}, 'idx': q[T]}

# ---------------------------------------------------------------- tree
def skeleton(P, T, h=.04, top=1e9):
    from skimage.morphology import skeletonize
    O, lo = solid(P, T, h, 3); O[:, max(1, int(min((top - lo[1]) / h, O.shape[1]))):] = False; D = ni.distance_transform_edt(O) * h; sk = np.argwhere(skeletonize(O)); return lo + (sk + .5) * h, D[tuple(sk.T)]
def branches(X, R, start, h=.04):
    """the skeleton as a list of centre lines, longest first: (points, radius, parent, index on the parent)"""
    kd = cKDTree(X); e = kd.query_pairs(h * 1.8, output_type='ndarray'); L = np.linalg.norm(X[e[:, 0]] - X[e[:, 1]], axis=1); w = L / (np.minimum(R[e].mean(1), .5) + .03); n = len(X); G = coo_matrix((np.r_[w, w], (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(n, n)).tocsr()
    c = np.linalg.norm((X - start) * [1, 1.5, 1], axis=1) - R * .6; s = int(c.argmin()); d, pr = dijkstra(G, indices=s, return_predecessors=True); ok = np.isfinite(d); order = np.argsort(np.where(ok, d, 1e9))[:ok.sum()]; ln = np.zeros(n)
    for i in order[1:]: ln[i] = ln[pr[i]] + np.linalg.norm(X[i] - X[pr[i]])
    far = ln.copy(); best = np.full(n, -1)
    for i in order[::-1][:-1]:
        if far[i] > far[pr[i]] or best[pr[i]] < 0: far[pr[i]] = far[i]; best[pr[i]] = i
    out = []; todo = [(s, -1, 0)]; kids = [[] for _ in range(n)]
    for i in order[1:]: kids[pr[i]].append(i)
    while todo:
        i, par, k = todo.pop(0); path = [pr[i]] if par >= 0 else []; b = len(out)
        while i >= 0: path.append(i); i = best[i]
        path = np.array(path); reach = ln[path[-1]] - ln[path[0]] - (R[path[0]] if par >= 0 else 0)
        if par >= 0 and reach < max(.22, .5 * R[path[0]]): continue
        out.append((X[path], R[path], par, k)); 
        for q, i in enumerate(path[1:] if par >= 0 else path):
            for c in kids[i]:
                if c != best[i]: todo.append((c, b, q + (par >= 0)))
    return out
def median(q, size): k = size[1]; return ni.median_filter(np.concatenate([q[:, -k:], q, q[:, :k]], 1), size, mode='nearest')[:, k:-k]
def curve(X, step, sig):
    """voxel path -> smooth line with even steps"""
    l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; n = max(4, int(np.ceil(l[-1] / step)) + 1); s = np.linspace(0, l[-1], n); Y = interp1d(l, X, axis=0)(s); k = np.minimum(sig / step, n / 5); Z = ni.gaussian_filter1d(np.concatenate([2 * Y[0] - Y[1:][::-1], Y, 2 * Y[-1] - Y[:-1][::-1]]), k, axis=0)[n - 1:2 * n - 1]; Z[0], Z[-1] = Y[0], Y[-1]; return Z
def frames(C):
    t = unit(np.gradient(C, axis=0)); u = np.cross(t[0], [0, 0, 1.] if abs(t[0][2]) < .8 else [1., 0, 0]); U = [unit(u)]
    for i in range(1, len(C)): v = U[-1] - t[i] * (U[-1] @ t[i]); U.append(unit(v))
    U = np.array(U); return t, U, np.cross(t, U)
def tube(P, T, X, R, step=.06, A=48, lim=1.9, tile=(1.15, 2.2), name='', sig=None, close=True):
    C = curve(X, step, sig or .10 + .35 * float(np.median(R))); n = len(C); rr = ni.gaussian_filter1d(interp1d(np.linspace(0, 1, len(R)), R)(np.linspace(0, 1, n)), 2, mode='nearest'); t, U, V = frames(C); a = np.arange(A) / A * TAU; D = U[:, None] * np.cos(a)[None, :, None] + V[:, None] * np.sin(a)[None, :, None]
    q = np.empty((n, A)); mx = lim * rr + .03; lo, hi = P[T].min(1), P[T].max(1)
    for i in range(0, n, 12): # only the triangles around this stretch
        c = C[i:i + 12]; w = mx[i:i + 12].max(); near = ((lo < c.max(0) + w) & (hi > c.min(0) - w)).all(1); q[i:i + 12] = cast(np.repeat(c[:, None], A, 1).reshape(-1, 3), D[i:i + 12].reshape(-1, 3).copy(), P, T[near], 9.)[0].reshape(-1, A)
    q = np.minimum(q, mx[:, None]); bad = C[:, 1] < .2; j = int(np.argmin(bad)); q[:j] = q[j] if bad[0] else q[:j] # nothing to measure under the ground
    q = median(q, (3, 5))
    for i in range(1, n): q[i] = np.minimum(q[i], q[i - 1] + step * 1.1) # no steps where a ray slips into the next limb
    for i in range(n - 2, -1, -1): q[i] = np.minimum(q[i], q[i + 1] + step * 1.1)
    sg = np.clip(.3 * np.median(R) / step, .7, 2); q = ni.gaussian_filter(q, (sg, 1.), mode=('nearest', 'wrap'))
    if close: tip = np.sqrt(np.clip((n - 1 - np.arange(n)) * step / np.maximum(2.2 * rr[-1] + .10, 1e-3), 0, 1)); q = q * tip[:, None] # rounded end
    s = np.arange(n) * step; k = max(1, round(TAU * float(np.median(q[n // 5:].mean(1))) / tile[0])); G = Grid(C[:, None] + D * q[..., None], None, s, q.mean(1), name); G.uv = lambda sv, a, k=k, o=np.random.default_rng(n).random(2): np.stack([a * k + o[0], sv / tile[1] + o[1]], -1); G.C = C; G.len = s[-1]; return G
def rows(G, dens, curvy=1.):
    """rows of a level: closer together where the tube is thin or bends"""
    n = len(G.P); st = G.len / (n - 1); t = unit(np.gradient(G.C, axis=0)); k = np.linalg.norm(np.gradient(ni.gaussian_filter1d(t, 2, axis=0, mode='nearest'), axis=0), axis=1) / st; r = np.maximum(G.r, .03); rho = dens * (1 / np.sqrt(r) * .55 + curvy * .9 * np.minimum(k, 6)); q = np.r_[0, np.cumsum((rho[1:] + rho[:-1]) / 2 * st)]; m = max(2, int(round(q[-1]))); return np.interp(np.linspace(0, q[-1], m + 1), q, np.arange(n))
def tree(P, T, UC, img, levels):
    """levels: dicts dens = rows per metre, sides = (min, max, per sqrt metre of radius), thin = smallest median radius, reach = shortest limb, trunk = (dens, sides)"""
    X, R = skeleton(P, T); B = branches(X, R, np.array([0, 1.3, 0.])); S = Shade(P, T, UC, img); G = []; ids = {}
    for i, (x, r, par, k) in enumerate(B):
        ln = np.linalg.norm(np.diff(x, axis=0), axis=1).sum(); med = float(np.median(r))
        if i and med > .25 and ln < 3: continue # burls belong to the trunk section
        if par >= 0 and par not in ids: continue
        if i == 0: x = np.r_[np.c_[np.full(33, x[0, 0]), np.linspace(-.12, x[0, 1], 34)[:-1], np.full(33, x[0, 2])], x]; r = np.r_[np.full(33, r[0]), r] # the trunk goes down between the roots
        g = tube(P, T, x, r, A=48 if i else 96, step=.06 if i else .05, sig=None if i else .7, name=str(i)); g.par = par; ids[i] = len(G); g.med = med; g.reach = ln - (r[0] if i else 0); q = g.P.reshape(-1, 3); g.low = x[-1, 1] < 1.2
        c = S.color(q); lum = c.mean(1, keepdims=True); blue = np.clip((c[:, 2:] - c[:, :1] - .02) * 12, 0, 1); c = c * (1 - blue) + (lum * [1.06, .98, .86] * .5) * blue; g.col = (c.clip(0, 1) ** 2.2 / BARK * S.open(q, g.N.reshape(-1, 3))[:, None]).reshape(g.P.shape); G.append(g) # painted-on mushrooms lose their blue
    out = []; LV = []
    for L in levels:
        t = {}
        for i, g in enumerate(G):
            low = g.low and L.get('low'); q = {**L, **(L['low'] if low else {})}
            if i and (g.med < q['thin'] or g.reach < q['reach'] or g.par not in ids or ids[g.par] not in t): continue
            a, b, k = q['sides']; d, n = (q['dens'], int(np.clip(round(k * np.sqrt(g.med)), a, b))) if i else L['trunk']; t[i] = g.level(rows(g, d), n, .5 * (i % 2))
        LV.append(t)
    for j, t in enumerate(LV): nx = LV[j + 1] if j + 1 < len(LV) and not levels[j + 1].get('alone') and not levels[j].get('alone') else None; out.append(merge([emit(G[i], l, None if nx is None else nx.get(i, 'gone')) for i, l in t.items()]))
    return out

# ---------------------------------------------------------------- bark: a tile, ridges along v
BARK = .38 # average of the tile, linear
def bark(S=1024, seed=4):
    """returns albedo (around .5 grey-brown, multiplied by the vertex colours) and normal map. Plates split by long cracks, fibres along the ridges, knots, lichen"""
    r = np.random.default_rng(seed); fx, fy = np.meshgrid(np.fft.rfftfreq(S) * S, np.fft.fftfreq(S) * S)
    def noise(cx, cy, w=1.): # periodic band noise with cx cells across and cy cells along
        q = np.hypot(fx / cx, fy / cy); g = np.fft.irfft2(np.fft.rfft2(r.standard_normal((S, S))) * np.exp(-((q - 1) / (.45 * w)) ** 2), s=(S, S)); return g / g.std()
    y, x = np.meshgrid(np.arange(S) / S, np.arange(S) / S, indexing='ij'); wx = .020 * noise(3, 2) + .010 * noise(8, 5) + .004 * noise(24, 12); wy = .03 * noise(4, 3) + .010 * noise(14, 9)
    def cells(nx, ny, jit=.95): # distance to the border between the two nearest stretched cells
        X, Y = (x + wx) % 1 * nx, (y + wy) % 1 * ny; jx, jy = r.random((2, ny, nx)) * jit; i, j = np.floor(X).astype(int), np.floor(Y).astype(int); d = np.full((3, S, S), 9.)
        for a in (-1, 0, 1):
            for b in (-1, 0, 1): u, v = (i + a) % nx, (j + b) % ny; q = np.hypot(i + a + jx[v, u] - X, (j + b + jy[v, u] - Y) * .8); d[2] = np.minimum(d[2], np.maximum(q, d[0])); lt = q < d[0]; d[1] = np.where(lt, d[0], np.minimum(d[1], np.maximum(q, d[0]))); d[0] = np.where(lt, q, d[0])
        return d[1] - d[0]
    a, b = cells(9, 4), cells(19, 11); ridge = smooth(.0, .42, a) ** .7; fine = smooth(.0, .35, b); fib = noise(46, 5, .8) * .5 + noise(90, 9, .8) * .35 + noise(170, 30) * .2; lump = noise(6, 4) * .5 + noise(14, 10) * .3
    h = ridge * (.62 + .10 * lump) + .20 * fine * ridge + .055 * fib * (.4 + .6 * ridge) + .02 * noise(120, 110); h = (h - h.min()) / np.ptp(h); hb = ni.gaussian_filter(h, 10, mode='wrap'); cav = np.clip(.5 + (h - hb) * 2.2, 0, 1)
    k = S / 1024 * 30; gx, gy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k; n = unit(np.dstack([-gx, -gy, np.ones_like(h)]))
    v = .10 + .62 * smooth(.05, .85, h) * (.55 + .9 * cav); warm = np.clip(.5 + .25 * noise(5, 3), 0, 1)[..., None]; c = v[..., None] * (np.array([1.06, .97, .87]) * warm + np.array([.95, .98, .98]) * (1 - warm)); li = (smooth(1.0, 2.0, noise(16, 14) + .5 * noise(50, 44)) * smooth(.45, .75, h) * .55)[..., None]; c = c * (1 - li) + np.array([.62, .70, .60]) * (.6 + .5 * cav[..., None]) * li
    l = c.clip(0, 1) ** 2.2; l = l / l.mean() * BARK; l = np.where(l > .7, .7 + .3 * np.tanh((l - .7) / .3), l) # a multiplier: its average is known, so vertex colours can carry the real albedo
    return l ** (1 / 2.2), n * .5 + .5, h

# ---------------------------------------------------------------- mushroom
CAP, GILL, STEM = (.3125, .3125, .3085), (.8125, .1875, .1835), (.004, .640, .992, .352) # atlas: disc centre u, v and radius twice, then the strip u0, v0, width, height
def disc(q): return lambda s, a: np.stack([q[0] + np.cos(a * TAU) * s * q[2], q[1] + np.sin(a * TAU) * s * q[2]], -1)
def dome(P, T, A=256, K=72, KU=48):
    """cap top from the crown to the lowest point of the rim, and the gills from there to the stem. Both as grids with columns in the same places"""
    b = P[(P[:, 1] > 5.6) & (P[:, 1] < 7.4)]; c = np.array([(b[:, 0].min() + b[:, 0].max()) / 2, 0, (b[:, 2].min() + b[:, 2].max()) / 2]); a = np.arange(A) / A * TAU; o = c + [0, 8.1, 0]; E = 220; el = np.linspace(np.pi / 2 - 1e-3, -1.1, E); d = np.stack([np.cos(el)[:, None] * np.cos(a), np.repeat(np.sin(el)[:, None], A, 1), np.cos(el)[:, None] * np.sin(a)], -1)
    t, _ = cast(np.tile(o, (E * A, 1)), d.reshape(-1, 3).copy(), P, T, 9.); t = median(t.reshape(E, A), (5, 7)); r, y = t * np.cos(el)[:, None], 8.1 + t * np.sin(el)[:, None]; rows = []
    for k in range(A):
        ok = r[:, k] > .8 * r[:, k].max(); q = np.where(ok, y[:, k], 99); q[:np.argmax(r[:, k] > .9 * r[:, k].max())] = 99; e = int(q.argmin()); pr = np.c_[r[:e + 1, k], y[:e + 1, k]]; pr[0, 0] = 0; l = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pr, axis=0), axis=1))]; s = np.linspace(0, l[-1], K); rows.append(np.c_[np.interp(s, l, pr[:, 0]), np.interp(s, l, pr[:, 1])])
    W = np.array(rows).transpose(1, 0, 2); W[0, :, 1] = W[0, :, 1].mean(); W = ni.gaussian_filter1d(W, 1.0, axis=1, mode='wrap'); i = W[1:-1].copy(); W[1:-1] = ni.gaussian_filter1d(W, 1.0, axis=0, mode='nearest')[1:-1]; W[0, :, 0] = 0
    top = np.stack([c[0] + W[..., 0] * np.cos(a), W[..., 1], c[2] + W[..., 0] * np.sin(a)], -1)
    rim = W[-1]; q = np.linspace(0, 1, KU)[:, None] ** 1.15; ri = rim[:, 0] * (1 - q) + .55 * q; yt = np.stack([np.interp(ri[:, k], W[:, k, 0], W[:, k, 1]) for k in range(A)], 1) - .06; O = np.stack([c[0] + ri * np.cos(a), yt, c[2] + ri * np.sin(a)], -1); t, _ = cast(O.reshape(-1, 3), np.tile([0, -1., 0], (KU * A, 1)), P, T, 9.); yu = median((yt - t.reshape(KU, A)), (5, 9)); yu = np.clip(yu, rim[:, 1] - .15, yt); yu = ni.gaussian_filter(yu, (1.2, 1.2), mode=('nearest', 'wrap')); f = smooth(0, .10, np.linspace(0, 1, KU))[:, None]; yu = rim[:, 1] * (1 - f) + yu * f
    und = np.stack([c[0] + ri * np.cos(a), yu, c[2] + ri * np.sin(a)], -1); g = Grid(top, disc(CAP), np.linspace(0, 1, K), W[..., 0].mean(1), 'cap'); u = Grid(und, None, np.linspace(1, .55 / rim[:, 0].mean(), KU), ri.mean(1), 'gill'); u.uv = disc(GILL); return g, u, c
def mushroom(P, T, UC, maps, levels, size=2048):
    """maps = base, normal, orm of the AI texture (float, square) and glow mask. returns the levels and the new atlas"""
    g, u, c = dome(P, T); X, R = skeleton(P, T, .04, 5.7); B = branches(X, R, np.array([0, 1.1, 0.])); tubes = []; ids = {}; S = Shade(P, T, UC, maps[0])
    for i, (x, r, par, k) in enumerate(B):
        ln = np.linalg.norm(np.diff(x, axis=0), axis=1).sum(); med = float(np.median(r)); up = x[-1, 1] > 4
        if (par >= 0 and par not in ids) or (i and (up or (med > .3 and ln < 3))): continue
        if up: y1 = u.P[-6, :, 1].mean() + .25; e = x[-1]; n = int((y1 - e[1]) / .05); x = np.r_[np.c_[np.full(24, x[0, 0]), np.linspace(-.12, x[0, 1], 25)[:-1], np.full(24, x[0, 2])], x, np.c_[np.linspace(e[0], c[0] * .5 + e[0] * .5, n), np.linspace(e[1], y1, n), np.linspace(e[2], c[2] * .5 + e[2] * .5, n)]]; r = np.r_[np.full(24, r[0]), r, np.full(n, r[-20])]
        q = tube(P, T, x, r, A=64 if up else 32, step=.05, lim=1.7, sig=.6 if up else None, close=not up, name='stem' if up else str(i)); q.up = up; q.par = par; q.med = med; q.reach = ln; ids[i] = len(tubes); L = q.len
        if up: # not rounded off, it disappears in the gills
            q.uv = lambda s, a, L=L: np.stack([STEM[0] + STEM[2] * a, STEM[1] + STEM[3] * (s / L)], -1); stem = q
        else: o = np.random.default_rng(i).random() * .4; q.uv = lambda s, a, o=o: np.stack([STEM[0] + STEM[2] * a, STEM[1] + STEM[3] * (o + .55 * np.minimum(s / 5.5, 1))], -1)
        tubes.append(q)
    for q in [g, u, *tubes]: q.col = np.repeat((S.open(q.P.reshape(-1, 3), q.N.reshape(-1, 3)) if q in tubes else np.ones(q.P.shape[0] * q.P.shape[1])).reshape(q.P.shape[:2])[..., None], 3, -1)
    LV = []; out = []
    for L in levels:
        n = L['rim']; t = {'cap': g.level(np.asarray(L['top'] if isinstance(L['top'], (list, tuple)) else np.linspace(0, 1, L['top'] + 1) ** .85) * (len(g.P) - 1), n), 'gill': u.level(np.linspace(0, 1, L['under'] + 1) * (len(u.P) - 1), n)}
        for i, k in ids.items():
            q = tubes[k]
            if q.up: t[k] = q.level(rows(q, L['stem'][0], .5), L['stem'][1])
            elif L.get('roots') and q.med > L['roots'][2] and q.reach > L['roots'][3]: t[k] = q.level(rows(q, L['roots'][0]), L['roots'][1])
        LV.append(t)
    G = {'cap': g, 'gill': u, **dict(enumerate(tubes))}
    for j, t in enumerate(LV): nx = LV[j + 1] if j + 1 < len(LV) else None; out.append(merge([emit(G[i], l, None if nx is None else nx.get(i, 'gone')) for i, l in t.items()]))
    return out, bake(P, T, UC, maps, [(g, CAP), (u, GILL), (stem, STEM)], size)
def bake(P, T, UC, maps, patches, S):
    """looks along the normal of the clean surface for the AI surface and copies what it finds: colour, normal (turned into the new frame), roughness, glow"""
    from glb import pullpush
    N = unit(np.stack([np.bincount(T.reshape(-1), np.repeat(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]])[:, k], 3), len(P)) for k in range(3)], 1)); base, nrm, orm, glow = maps; Z = base.shape[0]; out = [np.zeros((S, S, 3)), np.full((S, S, 3), [.5, .5, 1.]), np.zeros((S, S, 3))]; done = np.zeros((S, S), bool)
    pick = lambda im, uv: np.stack([ni.map_coordinates(im[..., k] if im.ndim > 2 else im, [uv[:, 1] % 1 * (im.shape[0] - 1), uv[:, 0] % 1 * (im.shape[0] - 1)], order=1) for k in range(im.shape[2] if im.ndim > 2 else 1)], 1)
    for j, (g, q) in enumerate(patches):
        yy, xx = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S, indexing='ij')
        if len(q) == 3: dx, dy = (xx - q[0]) / q[2], (yy - q[1]) / q[2]; s = np.hypot(dx, dy); m = s < 1.012; a = np.arctan2(dy, dx) / TAU % 1; sv = g.sv if g.sv[0] < g.sv[-1] else g.sv[::-1]; ix = np.arange(len(sv)) if g.sv[0] < g.sv[-1] else np.arange(len(sv))[::-1]; row = np.interp(np.minimum(s, 1), sv, ix)
        else: a = (xx - q[0]) / q[2]; row = (yy - q[1]) / q[3] * (len(g.P) - 1); m = (a > -.004) & (a < 1.004) & (row > -3) & (row < len(g.P) + 2)
        ii = np.flatnonzero(m); r, a = row.reshape(-1)[ii], a.reshape(-1)[ii]; p = g.at(g.P, r, a); n = unit(g.at(g.N, r, a)); h = .22; t, f = near_cast(p + n * h, -n, P, T, h + .5); ok = f >= 0; f0 = np.maximum(f, 0); H = p + n * h - n * np.where(ok, t, h)[:, None]
        A, E1, E2 = P[T[f0, 0]], P[T[f0, 1]] - P[T[f0, 0]], P[T[f0, 2]] - P[T[f0, 0]]; v = H - A; d00, d01, d11, d20, d21 = [(x * y).sum(1) for x, y in ((E1, E1), (E1, E2), (E2, E2), (v, E1), (v, E2))]; de = d00 * d11 - d01 ** 2 + 1e-18; w1, w2 = (d11 * d20 - d01 * d21) / de, (d00 * d21 - d01 * d20) / de; W = np.stack([1 - w1 - w2, w1, w2], 1); uv = np.einsum('ij,ijk->ik', W, UC[f0]); nr = unit(np.einsum('ij,ijk->ik', W, N[T[f0]]))
        du, dv = UC[f0, 1] - UC[f0, 0], UC[f0, 2] - UC[f0, 0]; det = du[:, 0] * dv[:, 1] - dv[:, 0] * du[:, 1]; sg = np.sign(det)[:, None]; tu = unit((E1 * dv[:, 1:] - E2 * du[:, 1:]) * sg); tv = unit((E2 * du[:, :1] - E1 * dv[:, :1]) * sg); k = pick(nrm, uv) * 2 - 1; tu = unit(tu - nr * (tu * nr).sum(1)[:, None]); tv = unit(tv - nr * (tv * nr).sum(1)[:, None]); wn = unit(tu * k[:, :1] - tv * k[:, 1:2] + nr * np.maximum(k[:, 2:], .05)) # glTF: green points against v
        e = .4 / S; U = lambda x: (x - .5) / 1
        # frame of the new uv: where the surface goes when u or v grows
        if len(q) == 3:
            ang = a * TAU; Pr = lambda dr, da: g.at(g.P, r + dr, a + da); er = unit(Pr(.5, 0) - Pr(-.5, 0)) * (1 if g.sv[0] < g.sv[-1] else -1); ea = unit(Pr(0, 1 / 256) - Pr(0, -1 / 256)); ca, sa = np.cos(ang)[:, None], np.sin(ang)[:, None]; nu, nv = er * ca - ea * sa, er * sa + ea * ca
        else: nu = unit(g.at(g.P, r, a + 1 / 128) - g.at(g.P, r, a - 1 / 128)); nv = unit(g.at(g.P, np.minimum(r + 1, len(g.P) - 1), a) - g.at(g.P, np.maximum(r - 1, 0), a))
        nu = unit(nu - n * (nu * n).sum(1)[:, None]); nv = unit(nv - n * (nv * n).sum(1)[:, None]); tn = np.stack([(wn * nu).sum(1), -(wn * nv).sum(1), np.maximum((wn * n).sum(1), .25)], 1); tn = unit(tn)
        ok &= (nr * n).sum(1) > .15; I = ii[ok]
        for o, val in zip(out, (pick(base, uv), tn * .5 + .5, np.c_[pick(glow, uv), pick(orm, uv)[:, 1], np.zeros(len(uv))])): o.reshape(-1, 3)[I] = val[ok]
        done.reshape(-1)[I] = True
    return finish([pullpush(o.astype(np.float32), done) for o in out], S)
def finish(tex, S):
    """the game tints every mushroom, so cap and gills become nearly grey here. Red of the third map = light: spots on the cap, folds of the gills, veins in the stem"""
    base, nrm, orm = tex; lum = base @ np.array([.30, .59, .11]); k = S / 2048; hp = lambda a, w: a - ni.gaussian_filter(a, w * k); yy, xx = np.meshgrid((np.arange(S) + .5) / S, (np.arange(S) + .5) / S, indexing='ij'); isc, isg = (yy < .632) & (xx < .628), (yy < .632) & (xx >= .628); cy = np.minimum(base[..., 1], base[..., 2]) - base[..., 0]
    soft = lambda a: ni.gaussian_filter(a, 3 * k); spot = smooth(.07, .24, hp(soft(cy), 60) * .9 + hp(soft(lum), 60)) * .9 * (1 - smooth(.78, .90, np.hypot(xx - CAP[0], yy - CAP[1]) / CAP[2])); r = np.random.default_rng(12); put = []; q = np.zeros((S, S))
    for _ in range(4000): # more of them, scattered, never two in one place, small near the rim
        if len(put) >= 90: break
        a, d = r.random() * TAU, np.sqrt(r.random()) * .93; w = (.008 + .036 * r.random() ** 2.0) * (1.15 - .55 * d); x, y = CAP[0] + np.cos(a) * d * CAP[2], CAP[1] + np.sin(a) * d * CAP[2]
        if any(np.hypot(x - u, y - v) < (w + z) * .3125 * 2.0 + .008 for u, v, z in put): continue
        put.append((x, y, w)); R = w * CAP[2] * S; i0, i1, j0, j1 = int((y * S) - R * 4), int((y * S) + R * 4), int((x * S) - R * 4), int((x * S) + R * 4); i0, j0 = max(i0, 0), max(j0, 0); Y, X = np.mgrid[i0:min(i1, S), j0:min(j1, S)]; dx, dy = X - x * S, Y - y * S; ang = np.arctan2(dy, dx); D = np.hypot(dx, dy) / (R * (1 + .10 * np.sin(ang * 3 + a * 9) + .06 * np.sin(ang * 5 + a * 5))); v = (1 - smooth(.72, 1.12, D)) * (.80 + .2 * (1 - D.clip(0, 1))) + .20 * np.exp(-(D ** 2) * .55); q[i0:min(i1, S), j0:min(j1, S)] = np.maximum(q[i0:min(i1, S), j0:min(j1, S)], v)
    fold = np.clip(lum / np.quantile(lum[isg], .93), 0, 1.15) ** 1.7 / 1.15; vein = smooth(.10, .30, hp(cy, 40)); glow = np.where(isc, np.maximum(spot, q), np.where(isg, fold, vein * .8)); g = lum[..., None]
    lc = np.clip(.46 + hp(lum, 260) * 1.5, .1, 1); lc = lc * (1 - .22 * smooth(0, .5, ni.gaussian_filter(np.where(isc, q, 0), 5 * k))); out = np.where(isc[..., None], lc[..., None] * (.80 + .20 * base / np.maximum(g, .05)), np.where(isg[..., None], g * 1.1, base ** 1.12 * .95)); return [out.clip(0, 1), nrm, np.dstack([glow, orm[..., 1], np.zeros_like(glow)]).clip(0, 1)]
