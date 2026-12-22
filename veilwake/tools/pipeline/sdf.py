"""Numba toolkit for sculpting with signed distance functions, then turning them into game meshes with baked maps.
A model supplies three jitted functions:
  sdf(x,y,z) -> d                                    the shape that becomes geometry
  fine(x,y,z,kind) -> h                              extra relief in metres, only in the normal and cavity maps
  shade(x,y,z,nx,ny,nz,ao,cav,kind,s,t) -> 8 floats  albedo rgb, rough, metal, emissive rgb (display space 0..1)
build(...) does: sparse marching cubes -> quadric decimation -> xatlas UVs -> texel bake projected on the true surface."""
import math, os, sys, time
import numpy as np
from numba import njit, prange
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
J = dict(fastmath=True, nogil=True, error_model='numpy', cache=os.environ.get('VW_NOCACHE') is None)
JF = {**J, 'cache': False} # functions that take other jitted functions cannot be cached reliably
OUT = os.environ.get('VW_OUT') or os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/assets/models'))

# ---------- maths and noise
@njit(inline='always', **J)
def clamp(x, a, b): return a if x < a else b if x > b else x
@njit(inline='always', **J)
def sat(x): return 0. if x < 0. else 1. if x > 1. else x
@njit(inline='always', **J)
def ss(a, b, x):
    t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t)
@njit(inline='always', **J)
def mix(a, b, t): return a + (b - a) * t
@njit(inline='always', **J)
def mix3(a, b, t): return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t)
@njit(inline='always', **J)
def mul3(a, k): return (a[0] * k, a[1] * k, a[2] * k)
@njit(inline='always', **J)
def add3(a, b): return (a[0] + b[0], a[1] + b[1], a[2] + b[2])
@njit(inline='always', **J)
def smin(a, b, k):
    h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25
@njit(inline='always', **J)
def smax(a, b, k): return -smin(-a, -b, k)
@njit(inline='always', **J)
def hyp(x, y): return math.sqrt(x * x + y * y)
@njit(inline='always', **J)
def len3(x, y, z): return math.sqrt(x * x + y * y + z * z)
@njit(inline='always', **J)
def rot(x, y, a):
    c = math.cos(a); s = math.sin(a); return x * c - y * s, x * s + y * c

@njit(**J)
def h3(i, j, k):
    n = (i * 374761393 + j * 668265263 + k * 1440662683) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    n = ((n ^ (n >> 16)) * 1911520717) & 0xffffffff
    return ((n ^ (n >> 15)) & 0xffffff) / 16777216.
@njit(**J)
def noise(x, y, z):
    """value noise with quintic fade, -1..1"""
    i = math.floor(x); j = math.floor(y); k = math.floor(z); x -= i; y -= j; z -= k; i = int(i); j = int(j); k = int(k)
    u = x * x * x * (x * (x * 6 - 15) + 10); v = y * y * y * (y * (y * 6 - 15) + 10); w = z * z * z * (z * (z * 6 - 15) + 10)
    a = mix(mix(h3(i, j, k), h3(i + 1, j, k), u), mix(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v)
    b = mix(mix(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), mix(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v)
    return mix(a, b, w) * 2 - 1
@njit(**J)
def fbm(x, y, z, o):
    s = 0.; a = .5; n = 0.
    for i in range(o):
        s += a * noise(x, y, z); n += a; a *= .5; x, z = x * 1.62 - z * 1.21 + 17.3, x * 1.21 + z * 1.62 - 9.1; y = y * 2.03 + 31.7
    return s / n
@njit(**J)
def ridged(x, y, z, o):
    s = 0.; a = .5; n = 0.
    for i in range(o):
        v = 1 - abs(noise(x, y, z)); s += a * v * v; n += a; a *= .5; x, z = x * 1.62 - z * 1.21 + 17.3, x * 1.21 + z * 1.62 - 9.1; y = y * 2.03 + 31.7
    return s / n
@njit(**J)
def worley(x, y, z):
    """F1, F2, cell hash"""
    i = int(math.floor(x)); j = int(math.floor(y)); k = int(math.floor(z)); f1 = 9.; f2 = 9.; h = 0.
    for a in range(-1, 2):
        for b in range(-1, 2):
            for c in range(-1, 2):
                p = i + a; q = j + b; r = k + c
                dx = p + h3(p, q, r) - x; dy = q + h3(p + 57, q, r + 13) - y; dz = r + h3(p, q + 91, r + 7) - z; d = dx * dx + dy * dy + dz * dz
                if d < f1: f2 = f1; f1 = d; h = h3(p + 5, q + 3, r + 1)
                elif d < f2: f2 = d
    return math.sqrt(f1), math.sqrt(f2), h

# ---------- primitives
@njit(**J)
def cap(x, y, z, ax, ay, az, bx, by, bz, ra, rb):
    """capsule with two radii; returns distance and position along it"""
    bx -= ax; by -= ay; bz -= az; x -= ax; y -= ay; z -= az
    h = sat((x * bx + y * by + z * bz) / (bx * bx + by * by + bz * bz)); return len3(x - bx * h, y - by * h, z - bz * h) - (ra + (rb - ra) * h), h
@njit(**J)
def ell(x, y, z, cx, cy, cz, rx, ry, rz):
    x -= cx; y -= cy; z -= cz; a = len3(x / rx, y / ry, z / rz); b = len3(x / (rx * rx), y / (ry * ry), z / (rz * rz)); return a * (a - 1) / b if b > 1e-9 else -min(rx, ry, rz)
@njit(**J)
def box(x, y, z, hx, hy, hz, r):
    x = abs(x) - hx + r; y = abs(y) - hy + r; z = abs(z) - hz + r; return len3(max(x, 0.), max(y, 0.), max(z, 0.)) + min(max(x, y, z), 0.) - r
@njit(**J)
def torus(x, y, z, R, r):
    """ring in the XZ plane"""
    return hyp(hyp(x, z) - R, y) - r
@njit(**J)
def poly(x, y, z, P, R):
    """distance to a polyline P (n,3) with radii R; returns d, arc parameter 0..1"""
    best = 1e9; at = 0.; n = len(P) - 1
    for i in range(n):
        d, h = cap(x, y, z, P[i, 0], P[i, 1], P[i, 2], P[i + 1, 0], P[i + 1, 1], P[i + 1, 2], R[i], R[i + 1])
        if d < best: best = d; at = (i + h) / n
    return best, at
@njit(**J)
def polys(x, y, z, P, R, st, en, k, reach):
    """smooth union of many polylines stored back to back (branches, roots, vines). st rows: first index, bounding sphere xyz r; en: end index.
    Returns d, index of the nearest, arc parameter."""
    best = 1e9; near = 1e9; ii = 0; at = 0.
    for q in range(len(st)):
        lb = len3(x - st[q, 1], y - st[q, 2], z - st[q, 3]) - st[q, 4]
        if lb > near and lb > best + k: continue # too far to matter
        d = 1e9; t = 0.; a = int(st[q, 0]); n = en[q] - a - 1
        for i in range(n):
            u = a + i
            dd, h = cap(x, y, z, P[u, 0], P[u, 1], P[u, 2], P[u + 1, 0], P[u + 1, 1], P[u + 1, 2], R[u], R[u + 1])
            if dd < d: d = dd; t = (i + h) / n
        if d < near: near = d; ii = q; at = t
        best = smin(best, d, k) if d < reach else min(best, d)
    return best, ii, at

def curve(pts, n):
    """Catmull-Rom resample of control points (m, any) to n points"""
    p = np.asarray(pts, float); m = len(p); t = np.linspace(0, m - 1, n); i = np.minimum(t.astype(int), m - 2); f = (t - i)[:, None]
    g = lambda k: p[np.clip(k, 0, m - 1)]; a, b, c, d = g(i - 1), g(i), g(i + 1), g(i + 2)
    return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f**2 + (3 * b - a - 3 * c + d) * f**3)

class Strands:
    """collects polylines for polys()"""
    def __init__(s): s.P, s.R, s.st, s.en = [], [], [], []
    def add(s, pts, rad, n=None):
        q = np.asarray(pts, float); r = np.asarray(rad, float)
        if n: c = curve(np.c_[q, np.interp(np.linspace(0, 1, len(q)), np.linspace(0, 1, len(r)), r)], n); q, r = c[:, :3], np.maximum(c[:, 3], 1e-4)
        a = sum(map(len, s.P)); s.P.append(q); s.R.append(r); s.st.append(a); s.en.append(a + len(q)); return s
    def arrays(s):
        b = [(lambda c, q, r: [*c, (np.linalg.norm(q - c, axis=1) + r).max()])((q.min(0) + q.max(0)) / 2, q, r) for q, r in zip(s.P, s.R)]
        return np.concatenate(s.P), np.concatenate(s.R), np.c_[np.array(s.st, float), np.array(b)], np.array(s.en)

# ---------- meshing
@njit(parallel=True, **JF)
def _coarse(f, o, c, B, n):
    out = np.empty((n[0], n[1], n[2]), np.float32)
    for i in prange(n[0]):
        for j in range(n[1]):
            for k in range(n[2]): out[i, j, k] = f(o[0] + (i + .5) * B * c, o[1] + (j + .5) * B * c, o[2] + (k + .5) * B * c)
    return out
@njit(parallel=True, **JF)
def _fill(f, o, c, B, blk, vol):
    for q in prange(len(blk)):
        a, b, g = blk[q]
        for i in range(a * B, a * B + B + 1):
            for j in range(b * B, b * B + B + 1):
                for k in range(g * B, g * B + B + 1): vol[i, j, k] = f(o[0] + i * c, o[1] + j * c, o[2] + k * c)

def surface(f, lo, hi, cell, slack=1.6):
    from skimage.measure import marching_cubes
    B = 8; o = np.array(lo, float); n = tuple(int(v) for v in np.ceil((np.array(hi, float) - o) / (cell * B)))
    co = _coarse(f, o, cell, B, n); diag = B * cell * .87 * slack; vol = np.repeat(np.repeat(np.repeat(np.clip(co, -diag, diag), B, 0), B, 1), B, 2)
    vol = np.pad(vol, ((0, 1),) * 3, mode='edge'); blk = np.argwhere(np.abs(co) < diag); _fill(f, o, cell, B, blk, vol)
    # skimage walks z fastest, give it the volume as is and let it interpolate
    v, t, _, _ = marching_cubes(vol, 0., allow_degenerate=False); v, t = weld(v, t, .01); return (v * cell + o).astype(np.float64), t[:, ::-1].copy() if _flip(v, t, vol) else t

def weld(v, t, tol):
    _, i, inv = np.unique(np.round(v / tol).astype(np.int64), axis=0, return_index=True, return_inverse=True); v = v[i]; t = inv.reshape(-1)[t]
    return v, t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]

def _flip(v, t, vol):
    a, b, c = v[t[:4000, 0]], v[t[:4000, 1]], v[t[:4000, 2]]; n = np.cross(b - a, c - a); m = (a + b + c) / 3; n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    from scipy.ndimage import map_coordinates as mc
    return (mc(vol, (m + n * .4).T, order=1) - mc(vol, (m - n * .4).T, order=1)).mean() < 0

@njit(parallel=True, **JF)
def snap(f, v, e, it):
    """pull vertices back on the iso surface after decimation"""
    for i in prange(len(v)):
        x, y, z = v[i]
        for _ in range(it):
            d = f(x, y, z)
            if abs(d) > e * 12: break
            gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e); g = gx * gx + gy * gy + gz * gz
            if g < 1e-18: break
            k = clamp(d * 2 * e / g, -4 * e / math.sqrt(g), 4 * e / math.sqrt(g)) * .8; x -= gx * k; y -= gy * k; z -= gz * k
        v[i, 0] = x; v[i, 1] = y; v[i, 2] = z

def islands(v, t, keep=.002):
    """drop floating crumbs smaller than keep of the largest part"""
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    n = len(v); _, l = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), (n, n)), False)
    c = np.bincount(l[t[:, 0]], minlength=l.max() + 1); ok = c >= c.max() * keep; t = t[ok[l[t[:, 0]]]]; return compact(v, t)
def compact(v, t, *ex):
    u, inv = np.unique(t, return_inverse=True); r = (v[u], inv.reshape(-1, 3)); return r + tuple(e[u] for e in ex) if ex else r

def decimate(v, t, target, weight=None, sym=False):
    import bpy
    if len(t) <= target: return v, t
    for m in list(bpy.data.meshes): bpy.data.meshes.remove(m)
    me = bpy.data.meshes.new('d'); me.from_pydata(v, [], t.tolist()); ob = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(ob)
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(t); m.use_collapse_triangulate = True
    if sym: m.use_symmetry = True; m.symmetry_axis = 'X'
    if weight is not None: # importance: 1 keeps detail
        g = ob.vertex_groups.new(name='w'); q = np.round(np.clip(weight, 0, 1) * 20).astype(int)
        for k in range(21):
            ix = np.flatnonzero(q == k)
            if len(ix): g.add(ix.tolist(), .95 - .9 * k / 20, 'REPLACE') # 0 and 1 would freeze vertices
        m.vertex_group = 'w'; m.vertex_group_factor = 1.
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    V = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', V); T = np.empty(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', T); bpy.data.objects.remove(ob); return V.reshape(-1, 3), T.reshape(-1, 3)

def vnormals(v, t, sharp=None):
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; fn = np.cross(b - a, c - a); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-20; n = np.zeros_like(v)
    for i, (p, q, r) in enumerate(((a, b, c), (b, c, a), (c, a, b))):
        u, w = q - p, r - p; an = np.arccos(np.clip((u * w).sum(1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(w, axis=1) + 1e-20), -1, 1)); np.add.at(n, t[:, i], fn * an[:, None])
    return n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-20)

def unwrap(v, t, n, size, pad=4, scale=None):
    """xatlas charts and packing. scale: optional per-vertex texel density multiplier applied by stretching space (kept for faces)."""
    import xatlas
    a = xatlas.Atlas(); p = v if scale is None else v * scale; a.add_mesh(p.astype(np.float32), t.astype(np.uint32), n.astype(np.float32))
    co = xatlas.ChartOptions(); co.max_iterations = 2; co.max_cost = 3.; po = xatlas.PackOptions(); po.padding = pad; po.resolution = size; po.bilinear = True; po.bruteForce = len(t) < 6000; po.create_image = False
    a.generate(co, po); m, idx, uv = a[0]; return m.astype(int), idx.astype(int), uv.astype(np.float64)

# ---------- texel bake
@njit(parallel=False, **J)
def _raster(uv, t, S, tri, bar):
    e = 1e-9
    for q in range(len(t)):
        ax, ay = uv[t[q, 0]]; bx, by = uv[t[q, 1]]; cx, cy = uv[t[q, 2]]; ax *= S; ay *= S; bx *= S; by *= S; cx *= S; cy *= S
        det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(det) < e: continue
        x0 = max(0, int(min(ax, bx, cx) - 1.5)); x1 = min(S - 1, int(max(ax, bx, cx) + 1.5)); y0 = max(0, int(min(ay, by, cy) - 1.5)); y1 = min(S - 1, int(max(ay, by, cy) + 1.5))
        # allow about one texel outside so chart borders are covered with real shading
        m1 = 1.0 * max(hyp(cx - ax, cy - ay), hyp(bx - ax, by - ay), hyp(cx - bx, cy - by)) / abs(det); m1 = min(m1, 1.)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px = x + .5 - ax; py = y + .5 - ay; b = (px * (cy - ay) - (cx - ax) * py) / det; c = ((bx - ax) * py - px * (by - ay)) / det; a = 1 - b - c; mn = min(a, b, c)
                if mn >= -1e-6: tri[y, x] = q; bar[y, x, 0] = b; bar[y, x, 1] = c; bar[y, x, 2] = 1.
                elif mn > -m1 and 1 + mn > bar[y, x, 2]: tri[y, x] = q; bar[y, x, 0] = b; bar[y, x, 1] = c; bar[y, x, 2] = min(.999, 1 + mn)

FIB = np.array([[math.sqrt((i + .5) / 10) * math.cos(i * 2.399963), math.sqrt((i + .5) / 10) * math.sin(i * 2.399963), math.sqrt(1 - (i + .5) / 10)] for i in range(10)])
@njit(**JF)
def ambient(f, x, y, z, nx, ny, nz, R, FIB):
    """cosine weighted occlusion by short sphere traced rays, 1 open .. 0 closed"""
    s = 1. if nz >= 0 else -1.; a = -1 / (s + nz); b = nx * ny * a; tx, ty, tz = 1 + s * nx * nx * a, s * b, -s * nx; bx, by, bz = b, s + ny * ny * a, -ny; o = 0.
    for i in range(len(FIB)):
        u, v, w = FIB[i]; dx = tx * u + bx * v + nx * w; dy = ty * u + by * v + ny * w; dz = tz * u + bz * v + nz * w; t = R * .04; r = 1.
        for _ in range(7):
            d = f(x + dx * t, y + dy * t, z + dz * t); r = min(r, 5 * max(d, 0.) / t)
            if d < R * .002: r = 0.; break
            t += max(d, R * .05)
            if t > R: break
        o += mix(r, 1., 0. if r > .99 else (t / R) ** 2 * .6)
    return min(1., o / len(FIB) * 1.08)

@njit(parallel=True, **JF)
def _bake(f, fine, shade, V, N, UV, ST, T, K, S, tri, bar, eps, R, FIB, out, aoOnly, aom):
    for y in prange(S):
        for x in range(S):
            q = tri[y, x]
            if q < 0: continue
            b, c = bar[y, x, 0], bar[y, x, 1]; a = 1 - b - c; i, j, k = T[q]; kd = K[q]
            px = V[i, 0] * a + V[j, 0] * b + V[k, 0] * c; py = V[i, 1] * a + V[j, 1] * b + V[k, 1] * c; pz = V[i, 2] * a + V[j, 2] * b + V[k, 2] * c
            nx = N[i, 0] * a + N[j, 0] * b + N[k, 0] * c; ny = N[i, 1] * a + N[j, 1] * b + N[k, 1] * c; nz = N[i, 2] * a + N[j, 2] * b + N[k, 2] * c; l = 1 / (len3(nx, ny, nz) + 1e-12); nx *= l; ny *= l; nz *= l
            s = ST[i, 0] * a + ST[j, 0] * b + ST[k, 0] * c; t = ST[i, 1] * a + ST[j, 1] * b + ST[k, 1] * c
            # tangent frame exactly as three.js derives it from screen derivatives
            e1x, e1y, e1z = V[j, 0] - V[i, 0], V[j, 1] - V[i, 1], V[j, 2] - V[i, 2]; e2x, e2y, e2z = V[k, 0] - V[i, 0], V[k, 1] - V[i, 1], V[k, 2] - V[i, 2]
            u1, v1 = UV[j, 0] - UV[i, 0], UV[j, 1] - UV[i, 1]; u2, v2 = UV[k, 0] - UV[i, 0], UV[k, 1] - UV[i, 1]
            ax, ay, az = e2y * nz - e2z * ny, e2z * nx - e2x * nz, e2x * ny - e2y * nx # cross(q1,N)
            cx, cy, cz = ny * e1z - nz * e1y, nz * e1x - nx * e1z, nx * e1y - ny * e1x # cross(N,q0)
            tx, ty, tz = ax * u1 + cx * u2, ay * u1 + cy * u2, az * u1 + cz * u2; bx, by, bz = ax * v1 + cx * v2, ay * v1 + cy * v2, az * v1 + cz * v2
            m = 1 / math.sqrt(max(tx * tx + ty * ty + tz * tz, bx * bx + by * by + bz * bz) + 1e-30); tx *= m; ty *= m; tz *= m; bx *= m; by *= m; bz *= m
            e = eps; sx, sy, sz = px, py, pz; hx, hy, hz = nx, ny, nz
            if kd == 0: # project on the real surface along the mesh normal
                for _ in range(4):
                    d = f(sx, sy, sz)
                    if abs(d) > e * 40: break
                    sx -= nx * d * .9; sy -= ny * d * .9; sz -= nz * d * .9
                if len3(sx - px, sy - py, sz - pz) > e * 60: sx, sy, sz = px, py, pz
                gx = f(sx + e, sy, sz) - f(sx - e, sy, sz); gy = f(sx, sy + e, sz) - f(sx, sy - e, sz); gz = f(sx, sy, sz + e) - f(sx, sy, sz - e); l = len3(gx, gy, gz)
                if l > e * .02 and gx * nx + gy * ny + gz * nz > -.2 * l: hx, hy, hz = gx / l, gy / l, gz / l
            if aoOnly: out[y, x, 0] = ambient(f, sx + hx * e * 2, sy + hy * e * 2, sz + hz * e * 2, hx, hy, hz, R, FIB); continue
            h0 = fine(sx, sy, sz, kd); g = 1 / (2 * e); gx = (fine(sx + e, sy, sz, kd) - fine(sx - e, sy, sz, kd)) * g; gy = (fine(sx, sy + e, sz, kd) - fine(sx, sy - e, sz, kd)) * g; gz = (fine(sx, sy, sz + e, kd) - fine(sx, sy, sz - e, kd)) * g
            dn = gx * hx + gy * hy + gz * hz; mx, my, mz = hx - (gx - dn * hx), hy - (gy - dn * hy), hz - (gz - dn * hz); l = 1 / len3(mx, my, mz); mx *= l; my *= l; mz *= l
            A = aom[y, x]; r = shade(sx, sy, sz, mx, my, mz, A, h0, kd, s, t)
            for w in range(8): out[y, x, w] = r[w]
            # glTF green points up the image, v runs down, hence the minus
            tl = tx * tx + ty * ty + tz * tz + 1e-20; bl = bx * bx + by * by + bz * bz + 1e-20
            X = (mx * tx + my * ty + mz * tz) / math.sqrt(tl); Y = -(mx * bx + my * by + mz * bz) / math.sqrt(bl); Z = max(mx * nx + my * ny + mz * nz, .08); l = 1 / len3(X, Y, Z); out[y, x, 8] = X * l; out[y, x, 9] = Y * l; out[y, x, 10] = Z * l; out[y, x, 11] = A

def bake(f, fine, shade, v, n, uv, st, t, kind, size, sup=2, eps=.002, R=.4):
    """returns dict of float maps at `size`"""
    from glb import pullpush
    S = size * sup; tri = np.full((S, S), -1, np.int64); bar = np.zeros((S, S, 3)); _raster(uv, t, S, tri, bar)
    A = size // 2 if size >= 512 else size; ta = np.full((A, A), -1, np.int64); ba = np.zeros((A, A, 3)); _raster(uv, t, A, ta, ba); oa = np.zeros((A, A, 12), np.float32)
    _bake(f, fine, shade, v, n, uv, st, t, kind, A, ta, ba, eps, R, FIB, oa, True, np.ones((1, 1), np.float32))
    ao = pullpush(oa[..., :1], ta >= 0); from PIL import Image
    ao = np.asarray(Image.fromarray(ao[..., 0]).resize((S, S), Image.BICUBIC), np.float32).clip(0, 1)
    out = np.zeros((S, S, 12), np.float32); _bake(f, fine, shade, v, n, uv, st, t, kind, S, tri, bar, eps, R, FIB, out, False, ao)
    out = pullpush(out, tri >= 0)
    if sup > 1: out = out.reshape(size, sup, size, sup, 12).mean((1, 3))
    nn = out[..., 8:11]; nn /= np.linalg.norm(nn, axis=2, keepdims=True) + 1e-9
    return out, float((tri >= 0).mean())

def images(out, emi=512, aoAlbedo=.35, nrm=None, orm=None):
    from PIL import Image
    I = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); S = out.shape[0]
    ao = out[..., 11:12]; r = {'base': I(out[..., :3] * (1 - aoAlbedo + aoAlbedo * ao)), 'nrm': I(out[..., 8:11] * .5 + .5), 'orm': I(np.concatenate([ao, np.clip(out[..., 3:4], .04, 1), out[..., 4:5]], 2))}
    if out[..., 5:8].max() > .02: r['emi'] = I(out[..., 5:8]).resize((min(emi, S),) * 2, Image.BOX)
    for k, s in (('nrm', nrm), ('orm', orm)):
        if s and s < S: r[k] = r[k].resize((s, s), Image.BOX)
    return r

@njit(**J)
def nofine(x, y, z, k): return 0.
@njit(parallel=True, **JF)
def evalf(f, P):
    o = np.empty(len(P))
    for i in prange(len(P)): o[i] = f(P[i, 0], P[i, 1], P[i, 2])
    return o

def build(name, sdf, shade, lo, hi, cell, tris, fine=None, size=1024, eps=None, R=None, extra=None, weight=None, lod=None, sup=2, slack=1.6, keep=.002, emi=512, quality=85, post=None, nrm=None, orm=512, write=True, aoAlbedo=.35, double=False, uvscale=None, parts=None, skin=None, tail=None):
    """extra: list of dicts {v,t,n?,st,kind} of explicit geometry (leaves, vines) that shares the atlas. lod: (tris, size) writes <name>_l.
    post(v)->v deforms/normalises final vertices after baking. parts: [(sdf, lo, hi, cell, tris, weight, uvscale)] when regions need different
    resolution; `sdf` must then be their union. skin(v, part)->(joints, weights), tail(mesh)->dict of extra glb.write arguments (skeleton)."""
    import glb
    if os.environ.get('VW_FAST'): size //= int(os.environ['VW_FAST']); sup = 1; nrm = orm = None # quick look
    T0 = time.time(); say = lambda *a: print(f'[{name}] {time.time() - T0:5.1f}s', *a, flush=True); fine = fine or nofine
    parts = parts or [(sdf, lo, hi, cell, tris, weight, uvscale)]; ext = max(np.array(hi) - np.array(lo)); eps = eps or cell * .5; R = R or ext * .12; H = []
    for p in parts: hv, ht = surface(p[0], p[1], p[2], p[3], slack); H.append(islands(hv, ht, keep)); say('surface', len(ht), 'tris')
    res = {}; tot = sum(p[4] for p in parts)
    for suf, tg, sz in [('', tris, size)] + ([('_l', lod[0], lod[1])] if lod else []):
        ex = extra(suf == '_l') if callable(extra) else (extra or []); nx = sum(len(e['t']) * (len(e['inst']) if 'inst' in e else 1) for e in ex); V, N, ST, K, TT, US, PA = [], [], [], [], [], [], []; o = 0
        for i, (p, (hv, ht)) in enumerate(zip(parts, H)):
            v, t = decimate(hv, ht, int((tg - nx) * p[4] / tot), p[5](hv) if p[5] else None); snap(p[0], v, p[3] * .5, 6 if suf == '' else 2); a = v[t]; ok = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1) > 1e-12; v, t = compact(v, t[ok])
            V.append(v); N.append(vnormals(v, t)); ST.append(np.zeros((len(v), 2))); K.append(np.zeros(len(t), int)); TT.append(t + o); o += len(v); US.append(p[6](v) if p[6] else np.ones(len(v))); PA.append(np.full(len(v), -i))
        for i, e in enumerate(ex): V.append(e['v']); N.append(e.get('n') if e.get('n') is not None else vnormals(e['v'], e['t'])); ST.append(e['st']); K.append(np.full(len(e['t']), e['kind'])); TT.append(e['t'] + o); o += len(e['v']); US.append(np.full(len(e['v']), e.get('uvk', 1.))); PA.append(np.full(len(e['v']), i + 1))
        V, N, ST, K, TT, US, PA = map(np.concatenate, (V, N, ST, K, TT, US, PA))
        m, t2, uv = unwrap(V, TT, N, sz, pad=4 if sz >= 1024 else 3, scale=US[:, None]); V, N, ST, PA = V[m], N[m], ST[m], PA[m]; say(suf, 'uv', len(V), 'verts')
        o, cov = bake(sdf, fine, shade, V, N, uv, ST, t2, K, sz, sup, eps, R); im = images(o, emi if suf == '' else min(emi, sz), aoAlbedo, nrm if suf == '' else None, orm); say(suf, 'bake cover %.2f' % cov)
        if any('inst' in e for e in ex): V, N, uv, t2, m = expand(V, N, uv, t2, m, np.maximum(PA, 0), ex)
        P = post(V) if post else V; mesh = {'pos': P, 'nrm': N if not post else vn_like(P, t2, m), 'uv': uv, 'idx': t2}; res[suf] = (mesh, im)
        if skin: mesh['joints'], mesh['weights'] = skin(V, PA)
        if write:
            os.makedirs(OUT, exist_ok=True); p = f'{OUT}/{name}{suf}.glb'; glb.write(p, mesh, im, name=name + suf, quality=quality, double=double, **(tail(mesh) if tail else {})); say(p.split('/')[-1], len(t2), 'tris', round(os.path.getsize(p) / 1e6, 2), 'MB', 'box', P.min(0).round(2), P.max(0).round(2))
    return res
def vn_like(P, t, m):
    """normals for deformed vertices, merged across UV seams through the original vertex index m"""
    u, inv = np.unique(m, return_inverse=True); q = np.zeros((len(u), 3)); q[inv] = P; return vnormals(q, inv[t])[inv]

def expand(V, N, uv, t, m, part, ex):
    """replace prototypes by their instances. inst: list of (3x4 matrix, bend normal target or None, bend amount)"""
    keep = np.zeros(len(ex) + 1, bool); keep[0] = True
    for i, e in enumerate(ex): keep[i + 1] = 'inst' not in e
    f = keep[part[t[:, 0]]]; oV, oN, oU, oM, oT = [V], [N], [uv], [m], [t[f]]; o = len(V); mm = int(m.max()) + 1
    for i, e in enumerate(ex):
        if 'inst' not in e: continue
        q = t[part[t[:, 0]] == i + 1]; u, inv = np.unique(q, return_inverse=True); q = inv.reshape(-1, 3); c = e['v'].mean(0) * 0 + e.get('origin', np.zeros(3))
        for M, bend, k in e['inst']:
            v = (V[u] - c) @ M[:, :3].T + M[:, 3]; n = N[u] @ np.linalg.inv(M[:, :3]); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
            if bend is not None: n = n * (1 - k) + bend * k; n /= np.linalg.norm(n, axis=1, keepdims=True)
            oV.append(v); oN.append(n); oU.append(uv[u]); oM.append(m[u] + mm); mm += int(m.max()) + 1; oT.append(q + o); o += len(u)
    V, N, uv, m, t = map(np.concatenate, (oV, oN, oU, oM, oT)); u, inv = np.unique(t, return_inverse=True); return V[u], N[u], uv[u], inv.reshape(-1, 3), m[u]

def frame(d, up=(0, 1, 0), roll=0.):
    """rotation whose +Y runs along d"""
    d = np.asarray(d, float); d = d / np.linalg.norm(d); x = np.cross(d, up); x = x if np.linalg.norm(x) > 1e-4 else np.array([1., 0, 0]); x /= np.linalg.norm(x); z = np.cross(x, d); c, s = math.cos(roll), math.sin(roll); return np.stack([x * c + z * s, d, z * c - x * s], 1)
def leaf_mesh(L, W, fold=.25, curl=.25, seg=1, off=(0, 0, 0)):
    """folded leaf along +Y facing +Z. seg quads along each half. returns v, t, st (s across -1..1, t along 0..1)"""
    if seg == 0: v = np.array([(0, 0, 0), (-W, L * .42, fold * W), (W, L * .42, fold * W), (0, L, -curl * L * L)], float); return v + off, np.array([(0, 3, 1), (0, 2, 3)]), np.array([(0, 0), (-1, .42), (1, .42), (0, 1)], float)
    v, st, t = [], [], []; n = seg + 1
    for i in range(n + 1):
        a = i / n; w = W * math.sin(math.pi * min(1, a ** .75)) if 0 < i < n else 0.; y = L * a; z = -curl * L * a * a
        v.append((0, y, z)); st.append((0, a))
        if 0 < i < n: v += [(-w, y, z + fold * w), (w, y, z + fold * w)]; st += [(-1, a), (1, a)]
    ix = lambda i: 0 if i == 0 else 1 + (i - 1) * 3
    for i in range(n):
        a, b = ix(i), ix(i + 1)
        if i == 0: t += [(a, b, b + 1), (a, b + 2, b)]
        elif i == n - 1: t += [(a, b, a + 1), (a, a + 2, b)]
        else: t += [(a, b + 1, a + 1), (a, b, b + 1), (a, a + 2, b + 2), (a, b + 2, b)]
    return np.array(v, float) + off, np.array(t), np.array(st, float)
def strip(P, w, up, taper=True, n0=None):
    """ribbon along polyline P (n,3) with half width w; returns v,t,st"""
    P = np.asarray(P, float); T = np.gradient(P, axis=0); S = np.cross(T, up); S /= np.linalg.norm(S, axis=1, keepdims=True) + 1e-9; k = np.linspace(0, 1, len(P)); ww = w * (1 - k ** 2)[:, None] if taper else w
    V = np.stack([P - S * ww, P + S * ww], 1).reshape(-1, 3); st = np.stack([np.stack([-np.ones_like(k), k], 1), np.stack([np.ones_like(k), k], 1)], 1).reshape(-1, 2); t = []
    for i in range(len(P) - 1): a = i * 2; t += [(a, a + 1, a + 2), (a + 1, a + 3, a + 2)]
    return V, np.array(t), st
