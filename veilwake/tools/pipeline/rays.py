"""Small ray tracer (numba, median split BVH) and mesh helpers for per vertex attributes and texel baking."""
import math
import numpy as np
from numba import njit, prange

class BVH:
    def __init__(s, V, T, leaf=4):
        A = V[T]; lo, hi = A.min(1), A.max(1); c = (lo + hi) / 2; idx = np.arange(len(T)); N = []; st = [(0, len(T), -1, 0)]
        while st:
            a, b, par, side = st.pop(); i = idx[a:b]; me = len(N); l, h = lo[i].min(0), hi[i].max(0); N.append([*l, *h, a, b, -1])
            if par >= 0 and side: N[par][8] = me
            if b - a <= leaf: N[me][8] = -2; continue
            k = np.ptp(c[i], 0).argmax(); m = (b - a) // 2; idx[a:b] = i[np.argpartition(c[i, k], m)]; st.append((a + m, b, me, 1)); st.append((a, a + m, me, 0))
        s.N = np.array(N, np.float64); s.idx = idx; s.tri = np.ascontiguousarray(A[idx].reshape(-1, 9)); s.V, s.T = V, T
    def trace(s, O, D, tmax=1e9): # distance and triangle, tmax and -1 for a miss
        t, k = _trace(s.N, s.tri, np.ascontiguousarray(O, dtype=np.float64), np.ascontiguousarray(D, dtype=np.float64), np.broadcast_to(np.asarray(tmax, float), (len(O),)).copy()); return t, np.where(k >= 0, s.idx[k], -1)

@njit(parallel=True, fastmath=False, cache=True)
def _trace(N, A, O, D, TM):
    n = len(O); R = np.empty(n); K = np.full(n, -1)
    for r in prange(n):
        ox, oy, oz = O[r]; dx, dy, dz = D[r]; ix = 1 / (dx if abs(dx) > 1e-12 else 1e-12); iy = 1 / (dy if abs(dy) > 1e-12 else 1e-12); iz = 1 / (dz if abs(dz) > 1e-12 else 1e-12); best = TM[r]; kb = -1; st = np.empty(64, np.int64); sp = 1; st[0] = 0
        while sp:
            sp -= 1; q = st[sp]; B = N[q]; a = (B[0] - ox) * ix; b = (B[3] - ox) * ix; t0 = min(a, b); t1 = max(a, b); a = (B[1] - oy) * iy; b = (B[4] - oy) * iy; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b)); a = (B[2] - oz) * iz; b = (B[5] - oz) * iz; t0 = max(t0, min(a, b)); t1 = min(t1, max(a, b))
            if t1 < max(t0, 0.) or t0 > best: continue
            if B[8] != -2: st[sp] = int(B[8]); st[sp + 1] = q + 1; sp += 2; continue
            for k in range(int(B[6]), int(B[7])):
                p = A[k]; e1x = p[3] - p[0]; e1y = p[4] - p[1]; e1z = p[5] - p[2]; e2x = p[6] - p[0]; e2y = p[7] - p[1]; e2z = p[8] - p[2]; hx = dy * e2z - dz * e2y; hy = dz * e2x - dx * e2z; hz = dx * e2y - dy * e2x; d = e1x * hx + e1y * hy + e1z * hz
                if abs(d) < 1e-18: continue
                f = 1 / d; sx = ox - p[0]; sy = oy - p[1]; sz = oz - p[2]; u = f * (sx * hx + sy * hy + sz * hz)
                if u < 0 or u > 1: continue
                qx = sy * e1z - sz * e1y; qy = sz * e1x - sx * e1z; qz = sx * e1y - sy * e1x; v = f * (dx * qx + dy * qy + dz * qz)
                if v < 0 or u + v > 1: continue
                t = f * (e2x * qx + e2y * qy + e2z * qz)
                if 1e-9 < t < best: best = t; kb = k
        R[r] = best; K[r] = kb
    return R, K

def fib(n, cosine=True): # directions about +Z
    i = np.arange(n) + .5; r = np.sqrt(i / n); a = i * 2.399963; z = np.sqrt(1 - i / n) if cosine else 1 - i / n; r = r if cosine else np.sqrt(1 - z * z); return np.stack([r * np.cos(a), r * np.sin(a), z], 1)
def basis(N):
    s = np.where(N[:, 2] >= 0, 1., -1.); a = -1 / (s + N[:, 2]); b = N[:, 0] * N[:, 1] * a; return np.stack([1 + s * N[:, 0] ** 2 * a, s * b, -s * N[:, 0]], 1), np.stack([b, s + N[:, 1] ** 2 * a, -N[:, 1]], 1)
def ao(bvh, P, N, R, n=48, eps=1e-3):
    """cosine weighted openness 0..1 within radius R"""
    X, Y = basis(N); o = np.zeros(len(P))
    for d in fib(n): D = X * d[0] + Y * d[1] + N * d[2]; t, _ = bvh.trace(P + N * eps, D, R); o += np.where(t < R, .45 * (t / R) ** 2, 1.)
    return o / n
def thickness(bvh, P, N, R, n=10, eps=1e-4):
    """mean distance to the other side, looking inwards, up to R"""
    X, Y = basis(-N); o = np.zeros(len(P))
    for d in fib(n): d = np.array([d[0] * .6, d[1] * .6, 0]); d[2] = math.sqrt(1 - d[0] ** 2 - d[1] ** 2); o += bvh.trace(P - N * eps, X * d[0] + Y * d[1] - N * d[2], R)[0]
    return o / n
def smooth(V, T, x, it=3):
    """average over the mesh edges, vertices at the same place count as one"""
    from scipy.sparse import coo_matrix
    _, q = np.unique(np.round(V / (np.ptp(V, 0).max() * 1e-6)).astype(np.int64), axis=0, return_inverse=True); q = q.reshape(-1); n = q.max() + 1; t = q[T]; e = np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]; e = np.r_[e, e[:, ::-1]]; M = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); M.data[:] = 1; d = np.asarray(M.sum(1)).reshape(-1) + 1; x = np.asarray(x, float); c = np.bincount(q); y = np.stack([np.bincount(q, x.reshape(len(x), -1)[:, k]) / c for k in range(x.reshape(len(x), -1).shape[1])], 1)
    for _ in range(it): y = (M @ y + y) / d[:, None]
    return y[q].reshape(x.shape)
def geodesic(V, T, src, limit=np.inf):
    """distance along edges from the vertices in src (bool mask), position welded"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    _, i, q = np.unique(np.round(V / (np.ptp(V, 0).max() * 1e-6)).astype(np.int64), axis=0, return_index=True, return_inverse=True); q = q.reshape(-1); P = V[i]; n = len(P); t = q[T]; e = np.r_[t[:, [0, 1]], t[:, [1, 2]], t[:, [2, 0]]]; e = np.unique(np.sort(e, 1), axis=0); e = e[e[:, 0] != e[:, 1]]; w = np.linalg.norm(P[e[:, 0]] - P[e[:, 1]], axis=1) + 1e-9; M = coo_matrix((w, (e[:, 0], e[:, 1])), (n, n)).tocsr()
    return dijkstra(M, directed=False, indices=np.unique(q[src]), min_only=True, limit=limit)[q]
def parts(V, T):
    """connected component id per vertex, largest first, position welded"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _, q = np.unique(np.round(V / (np.ptp(V, 0).max() * 1e-6)).astype(np.int64), axis=0, return_inverse=True); q = q.reshape(-1); t = q[T]; n = q.max() + 1; e = np.r_[t[:, [0, 1]], t[:, [1, 2]]]; _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False); l = l[q]; c = np.bincount(l[T[:, 0]], minlength=l.max() + 1); o = np.argsort(-c); r = np.empty(len(o), int); r[o] = np.arange(len(o)); return r[l]
