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
        s.P, s.uv, s.sv, s.r, s.name, s.drop, s.sides = P, uv, np.asarray(sv, float), r, name, drop, sides; du = np.roll(P, -1, 1) - np.roll(P, 1, 1); dv = np.gradient(P, axis=0); n = np.cross(du, dv) * (-1 if flip else 1); s.flip = flip; L = np.linalg.norm(n, axis=-1, keepdims=True)
        for i in (0, -1): # poles
            if L[i].max() < 1e-7: j = 1 if i == 0 else -2; n[i] = n[j].mean(0)
        s.N = unit(n); s.col = None
    def at(s, F, row, a):
        """bilinear, row in rows, a in turns"""
        n = F.shape[1]; x = (a % 1) * n; i = np.floor(x).astype(int); f = (x - i)[..., None]; r = np.clip(row, 0, len(F) - 1); j = np.minimum(np.floor(r).astype(int), len(F) - 2); g = (r - j)[..., None]; q = (i + 1) % n; i = i % n; return (F[j, i] * (1 - f) + F[j, q] * f) * (1 - g) + (F[j + 1, i] * (1 - f) + F[j + 1, q] * f) * g
    def band(s, n): # surface and normals without the detail that n columns cannot carry
        k = s.P.shape[1] / n * .34; return (ni.gaussian_filter1d(s.P, k, axis=1, mode='wrap'), s.N) if k > .5 else (s.P, s.N)
    def level(s, rows, n, ph=0.):
        """the table of one detail level: positions [row, n]"""
        B, _ = s.band(n); R, A = np.meshgrid(rows, (np.arange(n) + ph) / n, indexing='ij'); return dict(rows=np.asarray(rows, float), n=n, ph=ph, P=s.at(B, R, A), R=R, A=A)
    def on(s, L, row, a):
        """the point of the flat triangles of level L that belongs to (row, a): where a vertex has to go before the swap"""
        rr = L['rows']; j = np.clip(np.searchsorted(rr, row, 'right') - 1, 0, len(rr) - 2); g = np.clip((row - rr[j]) / np.maximum(rr[j + 1] - rr[j], 1e-9), 0, 1); x = a * L['n'] - L['ph']; i = np.floor(x).astype(int); f = x - i; n = L['n']; i0, i1 = i % n, (i + 1) % n; Q = L['P']; A, B, C, D = Q[j, i0], Q[j, i1], Q[j + 1, i1], Q[j + 1, i0]; f, g = f[..., None], g[..., None]
        return np.where(g <= f, A + (B - A) * f + (C - B) * g, A + (D - A) * g + (C - D) * f) # same diagonal as the triangles below

def emit(g, L, nx, base=0):
    """one level of a grid as an indexed mesh, columns n + 1 because the seam needs its own UV. nx = next level or None (dropped: shrink into the start)"""
    n, m = L['n'], len(L['rows']); a = (np.arange(n + 1) + L['ph']) / n; R, A = np.meshgrid(L['rows'], a, indexing='ij'); P = L['P'][:, np.arange(n + 1) % n]; N = unit(g.at(g.N, R, A))
    if nx is None: Q, NQ = P, N
    elif nx == 'gone': c0 = g.P[0].mean(0); Q, NQ = np.broadcast_to(c0, P.shape), N
    else: Q = g.on(nx, R, A); NQ = N
    sv = np.interp(L['rows'], np.arange(len(g.sv)), g.sv); uv = g.uv(np.broadcast_to(sv[:, None], A.shape), A); C = g.at(g.col, R, A) if g.col is not None else np.ones_like(P)
    i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing='ij'); o = (i * (n + 1) + j).reshape(-1); W = n + 1; t = np.concatenate([np.c_[o, o + 1, o + W + 1], np.c_[o, o + W + 1, o + W]]); t = t if not g.flip else t[:, ::-1]; p = P.reshape(-1, 3); ar = np.linalg.norm(np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]), axis=1); t = t[ar > 1e-7]
    return dict(pos=p, nrm=N.reshape(-1, 3), uv=uv.reshape(-1, 2), col=C.reshape(-1, 3), mor=(Q - P).reshape(-1, 3), mnr=NQ.reshape(-1, 3), idx=t + base)
def merge(ms):
    out = {k: np.concatenate([m[k] for m in ms]) for k in ('pos', 'nrm', 'uv', 'col', 'mor', 'mnr')}; o = np.cumsum([0] + [len(m['pos']) for m in ms]); T = np.concatenate([m['idx'] + b for m, b in zip(ms, o)]); u = np.unique(T); q = np.zeros(o[-1], int); q[u] = np.arange(len(u)); return {**{k: v[u] for k, v in out.items()}, 'idx': q[T]}

# ---------------------------------------------------------------- tree
def skeleton(P, T, h=.04):
    from skimage.morphology import skeletonize
    O, lo = solid(P, T, h, 3); D = ni.distance_transform_edt(O) * h; sk = np.argwhere(skeletonize(O)); return lo + (sk + .5) * h, D[tuple(sk.T)]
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
def tube(P, T, X, R, step=.06, A=48, lim=1.9, tile=(1.15, 2.6), name=''):
    C = curve(X, step, .10 + .35 * float(np.median(R))); n = len(C); rr = ni.gaussian_filter1d(interp1d(np.linspace(0, 1, len(R)), R)(np.linspace(0, 1, n)), 2, mode='nearest'); t, U, V = frames(C); a = np.arange(A) / A * TAU; D = U[:, None] * np.cos(a)[None, :, None] + V[:, None] * np.sin(a)[None, :, None]
    O = np.repeat(C[:, None], A, 1).reshape(-1, 3); q, _ = cast(O, D.reshape(-1, 3).copy(), P, T, 9.); q = q.reshape(n, A); q = np.minimum(q, (lim * rr + .03)[:, None]); q = median(q, (3, 5)); sg = np.clip(.45 * np.median(R) / step, .7, 5); q = ni.gaussian_filter(q, (sg, 1.1), mode=('nearest', 'wrap'))
    tip = np.sqrt(np.clip((n - 1 - np.arange(n)) * step / np.maximum(2.2 * rr[-1] + .10, 1e-3), 0, 1)); q = q * tip[:, None] # rounded end
    s = np.arange(n) * step; k = max(1, round(TAU * float(np.median(q[n // 5:].mean(1))) / tile[0])); G = Grid(C[:, None] + D * q[..., None], None, s, q.mean(1), name); G.uv = lambda sv, a, k=k, o=np.random.default_rng(n).random(2): np.stack([a * k + o[0], sv / tile[1] + o[1]], -1); G.C = C; G.len = s[-1]; return G
def rows(G, dens, curvy=1.):
    """rows of a level: closer together where the tube is thin or bends"""
    n = len(G.P); st = G.len / (n - 1); t = unit(np.gradient(G.C, axis=0)); k = np.linalg.norm(np.gradient(ni.gaussian_filter1d(t, 2, axis=0, mode='nearest'), axis=0), axis=1) / st; r = np.maximum(G.r, .03); rho = dens * (1 / np.sqrt(r) * .55 + curvy * .9 * np.minimum(k, 6)); q = np.r_[0, np.cumsum((rho[1:] + rho[:-1]) / 2 * st)]; m = max(2, int(round(q[-1]))); return np.interp(np.linspace(0, q[-1], m + 1), q, np.arange(n))
def tree(P, T, UC, img, levels):
    """levels: dicts dens = rows per metre, sides = (min, max, per sqrt metre of radius), thin = smallest median radius, reach = shortest limb"""
    X, R = skeleton(P, T); B = branches(X, R, np.array([0, 1.3, 0.])); S = Shade(P, T, UC, img); G = []; ids = {}
    for i, (x, r, par, k) in enumerate(B):
        ln = np.linalg.norm(np.diff(x, axis=0), axis=1).sum(); med = float(np.median(r))
        if i and med > .25 and ln < 3: continue # burls belong to the trunk section
        if par >= 0 and par not in ids: continue
        if i == 0: x = np.r_[np.c_[np.full(33, x[0, 0]), np.linspace(-.12, x[0, 1], 34)[:-1], np.full(33, x[0, 2])], x]; r = np.r_[np.full(33, r[0]), r] # the trunk goes down between the roots
        g = tube(P, T, x, r, name=str(i)); g.par = par; ids[i] = len(G); g.med = med; g.reach = ln - (r[0] if i else 0); q = g.P.reshape(-1, 3); g.low = x[-1, 1] < 1.2
        c = S.color(q); lum = c.mean(1, keepdims=True); blue = np.clip((c[:, 2:] - c[:, :1] - .02) * 12, 0, 1); c = c * (1 - blue) + (lum * [1.06, .98, .86] * .5) * blue; g.col = (c * S.open(q, g.N.reshape(-1, 3))[:, None]).reshape(g.P.shape); G.append(g) # painted-on mushrooms lose their blue
    out = []; LV = []
    for L in levels:
        t = {}
        for i, g in enumerate(G):
            low = g.low and L.get('low'); q = {**L, **(L['low'] if low else {})}
            if i and (g.med < q['thin'] or g.reach < q['reach'] or g.par not in ids or ids[g.par] not in t): continue
            a, b, k = q['sides']; d = q['dens']; n = int(np.clip(round(k * np.sqrt(g.med + (.25 if i == 0 else 0))), a, b)); t[i] = g.level(rows(g, d), n, .5 * (i % 2))
        LV.append(t)
    for j, t in enumerate(LV): nx = LV[j + 1] if j + 1 < len(LV) and not levels[j + 1].get('alone') and not levels[j].get('alone') else None; out.append(merge([emit(G[i], l, None if nx is None else nx.get(i, 'gone')) for i, l in t.items()]))
    return out
