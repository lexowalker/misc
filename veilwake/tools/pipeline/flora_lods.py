"""Detail levels for the plants: raw AI meshes -> game/assets/models/flora_lods.glb (geometry only, textures come from <name>.glb, the UVs are the same).
  python flora_lods.py [--out=dir] [--raw=dir]          run after process.py whenever tree, mushroom, boulder, bulbs or fan changed (run.sh does it)
Per level: optional refinement (long edges near the ground are split on a curved surface, so roots stay round next to the camera), optional pruning (twigs thinner
than `prune` metres are cut off and closed with a clean tip), then quadric decimation with weights from the local thickness (trunk, roots and limbs are kept, twigs go first).
Every vertex also stores where it lies on the surface of the next level (_MORPH, _MNRM): the game slides it there before it swaps the mesh, so no swap is ever visible."""
import json, os, struct, sys
import numpy as np
from numba import njit, prange
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation as Q
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import config, process as X

# levels: tris, weight = how strongly thin parts are given up (0 none), prune = m, lowkeep = extra care below this height in m
SPEC = {
    'tree': dict(weed=True, refine=(4.6, .30), levels=[dict(tris=15000, thin=.5, lowkeep=4.6), dict(tris=6000, thin=.85, prune=.05, lowkeep=2.4), dict(tris=3000, thin=.75, prune=.15, lowkeep=1.4), dict(tris=800, thin=.75, prune=.27)], shadow=dict(tris=400, thin=.9, prune=.22)),
    'mushroom': dict(refine=(99., .42), levels=[dict(tris=12000, thin=.2), dict(tris=4000, thin=.4), dict(tris=1350, thin=.6, prune=.06), dict(tris=380, thin=.6, prune=.12), dict(tris=120, thin=.6, prune=.3)], drop=True),
    'boulder': dict(levels=[dict(tris=3600), dict(tris=900), dict(tris=220)]),
    'bulbs': dict(levels=[dict(tris=3600), dict(tris=900), dict(tris=220)]),
    'fan': dict(levels=[dict(tris=4600), dict(card=(.018, .075)), dict(card=(.038, .15))]), # leafy and flat: lower levels are cut from the outline, collapsing would melt the leaves
}

@njit(parallel=True, cache=False)
def thickness(P, N, T, step):
    """distance through the solid along -normal"""
    n = len(P); out = np.full(n, 9.); A = P[T[:, 0]]; E1 = P[T[:, 1]] - A; E2 = P[T[:, 2]] - A
    for i in prange(n):
        d = -N[i]; o = P[i] + d * step; best = 9.
        for t in range(len(T)):
            e1 = E1[t]; e2 = E2[t]; hx = d[1] * e2[2] - d[2] * e2[1]; hy = d[2] * e2[0] - d[0] * e2[2]; hz = d[0] * e2[1] - d[1] * e2[0]; a = e1[0] * hx + e1[1] * hy + e1[2] * hz
            if abs(a) < 1e-12: continue
            f = 1 / a; s0 = o[0] - A[t, 0]; s1 = o[1] - A[t, 1]; s2 = o[2] - A[t, 2]; u = f * (s0 * hx + s1 * hy + s2 * hz)
            if u < 0 or u > 1: continue
            q0 = s1 * e1[2] - s2 * e1[1]; q1 = s2 * e1[0] - s0 * e1[2]; q2 = s0 * e1[1] - s1 * e1[0]; v = f * (d[0] * q0 + d[1] * q1 + d[2] * q2)
            if v < 0 or u + v > 1: continue
            r = f * (e2[0] * q0 + e2[1] * q1 + e2[2] * q2)
            if r > 0 and r < best: best = r
        out[i] = best + step
    return out

def edges(T): return np.sort(np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1)
def smooth_field(P, T, f, it):
    e = np.unique(edges(T), axis=0); W = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(P),) * 2).tocsr(); d = np.asarray(W.sum(1)).ravel() + 1
    for _ in range(it): f = (f + W @ f) / d
    return f

def refine(P, T, UC, ymax, edge, passes=3):
    """split edges longer than `edge` below ymax. New points sit on the curved surface given by the vertex normals (Phong tessellation)"""
    for _ in range(passes):
        N = X.smooth_normals(P, T); E = edges(T); u, inv = np.unique(E, axis=0, return_inverse=True); inv = inv.reshape(-1).reshape(3, -1).T; a, b = P[u[:, 0]], P[u[:, 1]]; L = np.linalg.norm(a - b, axis=1); cut = (L > edge) & ((a[:, 1] + b[:, 1]) / 2 < ymax)
        if not cut.any(): break
        m = (a + b) / 2; na, nb = N[u[:, 0]], N[u[:, 1]]; q = (m - ((m - a) * na).sum(1)[:, None] * na + m - ((m - b) * nb).sum(1)[:, None] * nb) / 2; m = m + .8 * (q - m) * np.clip((na * nb).sum(1) * 2, 0, 1)[:, None]
        nid = np.full(len(u), -1); nid[cut] = len(P) + np.arange(cut.sum()); P = np.r_[P, m[cut]]; mid = nid[inv]; nt, nu = [], [] # mid[:,k] = new vertex on the edge k -> k+1
        c = (mid >= 0).sum(1); keep = c == 0; nt.append(T[keep]); nu.append(UC[keep])
        for t, w, k in zip(T[~keep], UC[~keep], mid[~keep]):
            n = (k >= 0).sum(); W = lambda i, j: (w[i] + w[j]) / 2
            if n == 3: nt.append([[t[0], k[0], k[2]], [k[0], t[1], k[1]], [k[2], k[1], t[2]], [k[0], k[1], k[2]]]); nu.append([[w[0], W(0, 1), W(0, 2)], [W(0, 1), w[1], W(1, 2)], [W(0, 2), W(1, 2), w[2]], [W(0, 1), W(1, 2), W(0, 2)]])
            elif n == 1:
                s = int(np.argmax(k >= 0)); i, j, l = s, (s + 1) % 3, (s + 2) % 3; nt.append([[t[i], k[s], t[l]], [k[s], t[j], t[l]]]); nu.append([[w[i], W(i, j), w[l]], [W(i, j), w[j], w[l]]])
            else:
                s = int(np.argmin(k >= 0)); i, j, l = s, (s + 1) % 3, (s + 2) % 3; p, q_ = k[j], k[l]; nt.append([[t[l], q_, p], [t[i], t[j], q_], [t[j], p, q_]]); nu.append([[w[l], W(l, i), W(j, l)], [w[i], w[j], W(l, i)], [w[j], W(j, l), W(l, i)]])
        T = np.concatenate([np.asarray(x, int).reshape(-1, 3) for x in nt]); UC = np.concatenate([np.asarray(x, float).reshape(-1, 3, 2) for x in nu])
    return P, T, UC

def relax(P, T, w, it=6):
    """volume preserving smoothing (Taubin), w = per vertex amount"""
    e = np.unique(edges(T), axis=0); W = coo_matrix((np.ones(len(e) * 2), (np.r_[e[:, 0], e[:, 1]], np.r_[e[:, 1], e[:, 0]])), shape=(len(P),) * 2).tocsr(); d = 1 / np.maximum(np.asarray(W.sum(1)), 1)
    for _ in range(it):
        for k in (.5, -.53): P = P + (k * w)[:, None] * (np.asarray(W @ P) * d - P)
    return P

def prune(P, T, UC, th, limit, H, above=.30, tip_len=3.):
    """cut everything thinner than limit above 30 % of the height, keep the part that carries the trunk, close each cut with a short tip"""
    gone = ((th < limit)[T].sum(1) >= 2) & (P[T][:, :, 1].mean(1) >= above * H); 
    if not gone.any(): return P, T, UC
    K = T[~gone]; e = edges(K); nc, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P),) * 2)); cnt = np.bincount(lab[K[:, 0]], minlength=nc); main = cnt.argmax(); ok = np.zeros(len(T), bool); ok[np.flatnonzero(~gone)[lab[K[:, 0]] == main]] = True
    T2, U2 = T[ok], UC[ok]; d = np.r_[T2[:, [0, 1]], T2[:, [1, 2]], T2[:, [2, 0]]]; uvd = np.r_[U2[:, [0, 1]], U2[:, [1, 2]], U2[:, [2, 0]]]; s = np.sort(d, 1); u, inv, c = np.unique(s, axis=0, return_inverse=True, return_counts=True); B = c[inv.reshape(-1)] == 1; be, bu = d[B], uvd[B]
    if not len(be): return P, T2, U2
    nc, lab = connected_components(coo_matrix((np.ones(len(be)), (be[:, 0], be[:, 1])), shape=(len(P),) * 2)); g = lab[be[:, 0]]; nP, nT, nU = [P], [T2], [U2]; base = len(P); lost = P[np.unique(T[~ok])]; kd = cKDTree(lost)
    for k in np.unique(g):
        f = be[g == k]; v = np.unique(f); c0 = P[v].mean(0); r = np.linalg.norm(P[v] - c0, axis=1).mean(); near = lost[kd.query_ball_point(c0, max(.55, 5 * r))]; dr = near.mean(0) - c0 if len(near) else np.zeros(3); L = np.linalg.norm(dr); tip = c0 + dr / max(L, 1e-6) * min(max(tip_len * r, .05 * tip_len), .6)
        nP.append(tip[None]); nT.append(np.c_[f[:, 1], f[:, 0], np.full(len(f), base)]); w = bu[g == k]; nU.append(np.stack([w[:, 1], w[:, 0], np.repeat(w.reshape(-1, 2).mean(0)[None], len(f), 0) if np.ptp(w.reshape(-1, 2), 0).max() < .05 else w.mean(1)], 1)); base += 1
    return np.concatenate(nP), np.concatenate(nT), np.concatenate(nU)

def decimate(P, T, UC, target, w):
    """Blender collapse. w per vertex: 0 = collapse freely .. 1 = keep"""
    if len(T) <= target: return P, T, UC
    import bpy
    me = bpy.data.meshes.new('m'); me.from_pydata(P, [], T.tolist()); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', UC.reshape(-1)); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.use_collapse_triangulate = True
    if w is not None:
        g = ob.vertex_groups.new(name='keep'); q = np.round(np.clip(w, 0, 1) * 20).astype(int)
        for k in np.unique(q): g.add(np.flatnonzero(q == k).tolist(), .98 - .93 * k / 20, 'REPLACE')
        m.vertex_group = 'keep'; m.vertex_group_factor = 1.
    ratio = target / len(T)
    for _ in range(4): # weights change what the ratio means: correct until the count fits
        m.ratio = min(1, ratio); ob.update_tag(); dg = bpy.context.evaluated_depsgraph_get(); dg.update(); e = ob.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); nt = len(e.loop_triangles)
        if abs(nt / target - 1) < .04: break
        ratio *= target / max(nt, 1)
    V = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', V); lp = np.empty(nt * 3, np.int32); e.loop_triangles.foreach_get('loops', lp); vt = np.empty(nt * 3, np.int32); e.loop_triangles.foreach_get('vertices', vt); u = np.empty(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', u); bpy.data.objects.remove(ob)
    P, T, UC = V.reshape(-1, 3).astype(float), vt.reshape(-1, 3).astype(int), u.reshape(-1, 2)[lp].reshape(-1, 3, 2).astype(float); a = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); return P, T[a > 1e-9], UC[a > 1e-9]

def card(P, T, UC, tol, grid):
    """one double sided sheet with the outline of a flat model seen along Z, bent to its depth. tol = outline tolerance in m, grid = inner point spacing"""
    from skimage.measure import find_contours, approximate_polygon
    from scipy.spatial import Delaunay
    from scipy.ndimage import binary_closing
    N = X.smooth_normals(P, T); lo = P.min(0)[:2] - .1; px = .008; a = np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]); r = np.random.default_rng(3); A = np.linalg.norm(a, axis=1); f = r.choice(len(T), 260000, p=A / A.sum()); w = r.dirichlet((1, 1, 1), len(f)); S = np.einsum('ij,ijk->ik', w, P[T[f]]); q = ((S[:, :2] - lo) / px).astype(int); M = np.zeros(q.max(0) + 14, bool); M[q[:, 0], q[:, 1]] = True; M = binary_closing(M, iterations=max(1, int(tol / px / 2)))
    pts = [np.array(np.meshgrid(np.arange(0, M.shape[0], grid / px), np.arange(0, M.shape[1], grid / px))).reshape(2, -1).T]; pts[0] = pts[0][M[pts[0][:, 0].astype(int), pts[0][:, 1].astype(int)]]
    for c in find_contours(M.astype(float), .5):
        if len(c) > tol / px * 8: pts.append(approximate_polygon(c, tol / px)[:-1])
    V = np.unique(np.concatenate(pts).round(2), axis=0); D = Delaunay(V).simplices; ok = np.zeros(len(D)); 
    for b in ((1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4), (2, 2, 0), (0, 2, 2), (2, 0, 2)): g = (V[D] * (np.array(b) / sum(b))[None, :, None]).sum(1); ok += M[g[:, 0].astype(int).clip(0, M.shape[0] - 1), g[:, 1].astype(int).clip(0, M.shape[1] - 1)]
    D = D[ok >= 5]; u = np.unique(D); m = np.zeros(len(V), int); m[u] = np.arange(len(u)); D = m[D]; xy = V[u] * px + lo; e1, e2 = xy[D[:, 1]] - xy[D[:, 0]], xy[D[:, 2]] - xy[D[:, 0]]; D = np.where((e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0])[:, None] < 0, D[:, ::-1], D)
    front = a[f][:, 2] > .2 * A[f]; F, SF = f[front], S[front]; kd = cKDTree(SF[:, :2]); d, i = kd.query(xy, k=12); z = SF[i][:, :, 2]; j = i[np.arange(len(xy)), (z - d * 3).argmax(1)]; p3 = np.c_[xy, SF[j][:, 2] * .6]; c3 = xy[D].mean(1); d, i = kd.query(c3, k=12); j = F[i[np.arange(len(c3)), (SF[i][:, :, 2] - d * 3).argmax(1)]] # one source triangle per card triangle: its UV frame is extended over it
    T0 = P[T[j]][:, :, :2]; B = np.stack([T0[:, 1] - T0[:, 0], T0[:, 2] - T0[:, 0]], 2); st = np.linalg.solve(B[:, None], (xy[D] - T0[:, :1])[..., None])[..., 0]; U0 = UC[j]; uv = U0[:, :1] + st[..., :1] * (U0[:, 1] - U0[:, 0])[:, None] + st[..., 1:] * (U0[:, 2] - U0[:, 0])[:, None]; lim = .02; cen = U0.mean(1, keepdims=True); uv = cen + np.clip(uv - cen, -lim, lim); return p3, D, uv.clip(.001, .999)

def surface(P, N, T, n):
    a = np.linalg.norm(np.cross(P[T[:, 1]] - P[T[:, 0]], P[T[:, 2]] - P[T[:, 0]]), axis=1); r = np.random.default_rng(5); f = np.r_[np.arange(len(T)), r.choice(len(T), n, p=a / a.sum())]; w = r.dirichlet((1, 1, 1), len(f)); p = np.einsum('ij,ijk->ik', w, P[T[f]]); q = np.einsum('ij,ijk->ik', w, N[T[f]]); return np.r_[p, P], np.r_[q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9), N]
def morph(P, N, nxt):
    if nxt is None: return np.zeros_like(P), N
    S, SN = surface(*nxt, 160000); d, i = cKDTree(S).query(P, k=24); c = d + .35 * np.clip(.35 - (SN[i] * N[:, None]).sum(2), 0, 2); j = i[np.arange(len(P)), c.argmin(1)]; return S[j] - P, SN[j]

def load(name, raw):
    c = config.get(name); r, _ = X.plain(f'{raw}/{name}.glb'); P, U, T, JW, M, mats = X.gather(r)
    if c['yaw'] or c['pitch'] or c['roll']: P = Q.from_euler('YXZ', [c['yaw'], c['pitch'], c['roll']], degrees=True).apply(P)
    _, U = X.materials(r, U, M, mats, 64); P, T, UC, _ = X.weld(P, U, T, None); k, o = X.place(P, c, None); return (P - o) * k, T, UC

def bluish(name, out, UC, T, n):
    """vertices whose colour is blue or cyan: the crude little mushrooms the generator put on the bark. The game grows its own, much finer ones there"""
    import io; from PIL import Image; r = X.Reader(f'{out}/{name}.glb'); im = [i for i in r.j['images'] if i['name'].endswith('_base')]; v = r.j['bufferViews'][im[0]['bufferView']]; o = v.get('byteOffset', 0); A = np.asarray(Image.open(io.BytesIO(r.bin[o:o + v['byteLength']])).convert('RGB'), float) / 255
    q = (UC.reshape(-1, 2) % 1 * (np.array(A.shape[1::-1]) - 1)).astype(int); c = A[q[:, 1], q[:, 0]]; h = ((c[:, 2] - c[:, 0] > .05) & (c.max(1) > .22)).astype(float); s = np.zeros(n); k = np.zeros(n); np.add.at(s, T.reshape(-1), h); np.add.at(k, T.reshape(-1), 1); return s / np.maximum(k, 1) > .5

def model(name, raw, out_dir):
    S = SPEC[name]; P, T, UC = load(name, raw)
    if S.get('drop'): # floating crumbs
        e = edges(T); nc, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P),) * 2)); ok = lab[T[:, 0]] == np.bincount(lab[T[:, 0]]).argmax(); T, UC = T[ok], UC[ok]; k = np.unique(T); m = np.zeros(len(P), int); m[k] = np.arange(len(k)); P, T = P[k], m[T]
    H = P[:, 1].max(); out = []
    if S.get('weed'): # take the painted-on mushrooms off and close the bark
        b = smooth_field(P, T, bluish(name, out_dir, UC, T, len(P)).astype(float) * (P[:, 1] < .4 * H), 2) > .12; n0 = len(T); P, T, UC = prune(P, T, UC, np.where(b, 0., 9.), 1., H, 0., .02); print(f'  weeded {n0 - len(T)} triangles')
    base = (P, T, UC)
    if 'refine' in S: base = refine(P, T, UC, *S['refine']); w = np.clip((S['refine'][0] - base[0][:, 1]) / 1.2, 0, 1) * .5; base = (relax(base[0], base[1], w, 3), base[1], base[2])
    th0 = smooth_field(P, T, np.minimum(thickness(P, X.smooth_normals(P, T), T, 1e-3), 2.), 3) # for m scaled to the model
    kd = cKDTree(P); specs = S['levels'] + ([S['shadow']] if 'shadow' in S else []); raws = []
    for i, L in enumerate(specs):
        if 'card' in L: p, t, u = card(P, T, UC, *L['card']); raws.append((p, X.smooth_normals(p, t), t, u)); continue
        p, t, u = base if i == 0 else (P, T, UC); th = th0[kd.query(p)[1]]
        if L.get('prune'): p, t, u = prune(p, t, u, th, L['prune'], H); th = th0[kd.query(p)[1]]
        w = None
        if L.get('thin'):
            q = np.clip((th - .04) / .5, 0, 1) ** .5; w = 1 - L['thin'] * (1 - q)
            if L.get('lowkeep'): w = np.maximum(w, np.clip((L['lowkeep'] - p[:, 1]) / 1., 0, 1))
        p, t, u = decimate(p, t, u, L['tris'], w); raws.append((p, X.smooth_normals(p, t), t, u))
    nl = len(S['levels'])
    for i, (p, n, t, u) in enumerate(raws):
        nx = raws[i + 1][:3] if i + 1 < nl else None; d, mn = morph(p, n, nx); m = X.split(p, n, t, u, None); k = np.c_[t.reshape(-1), np.round(u.reshape(-1, 2) * 16384).astype(np.int64)]; _, ix = np.unique(k, axis=0, return_index=True); v = t.reshape(-1)[ix]; m['mor'], m['mnr'] = d[v], mn[v]; out.append((f'{name}_{i}' if i < nl else f'{name}_s', m))
    print(f'[{name}] ' + ' '.join(f"{a}:{len(m['idx'])}t/{len(m['pos'])}v" for a, m in out), flush=True); return out

def write(path, meshes):
    """positions, normals, uvs and morphs quantised (KHR_mesh_quantization); extras.morph = scale of _MORPH"""
    buf, views, accs, j = bytearray(), [], [], {'asset': {'version': '2.0', 'generator': 'veilwake flora_lods'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}
    def acc(a, ct, typ, norm=False, target=34962, stride=None, mm=False):
        while len(buf) % 4: buf.append(0)
        n, k = a.shape[0], a.shape[1] if a.ndim > 1 else 1; pad = a
        if stride and stride != a.itemsize * k: pad = np.zeros((n, stride // a.itemsize), a.dtype); pad[:, :k] = a
        v = {'buffer': 0, 'byteOffset': len(buf), 'byteLength': pad.nbytes, 'target': target}; stride and v.update(byteStride=stride); buf.extend(pad.tobytes()); views.append(v); d = {'bufferView': len(views) - 1, 'componentType': ct, 'count': n, 'type': typ}; norm and d.update(normalized=True)
        if mm: d['min'], d['max'] = [float(x) / 32767 if norm else float(x) for x in a.min(0)], [float(x) / 32767 if norm else float(x) for x in a.max(0)]
        accs.append(d); return len(accs) - 1
    i16 = lambda a: np.round(np.clip(a, -1, 1) * 32767).astype(np.int16); i8 = lambda a: np.round(np.clip(a, -1, 1) * 127).astype(np.int8)
    for name, m in meshes:
        s = float(np.abs(m['pos']).max() * 1.0001); g = float(max(np.abs(m['mor']).max(), 1e-4) * 1.0001); at = {'POSITION': acc(i16(m['pos'] / s), 5122, 'VEC3', True, stride=8, mm=True), 'NORMAL': acc(i8(m['nrm']), 5120, 'VEC3', True, stride=4), 'TEXCOORD_0': acc(m['uv'].astype(np.float32), 5126, 'VEC2', stride=8), '_MORPH': acc(i16(m['mor'] / g), 5122, 'VEC3', True, stride=8), '_MNRM': acc(i8(m['mnr']), 5120, 'VEC3', True, stride=4)}
        ix = acc(m['idx'].reshape(-1).astype(np.uint16 if len(m['pos']) < 65535 else np.uint32), 5123 if len(m['pos']) < 65535 else 5125, 'SCALAR', target=34963); j['meshes'].append({'name': name, 'extras': {'morph': g}, 'primitives': [{'attributes': at, 'indices': ix}]}); j['scenes'][0]['nodes'].append(len(j['nodes'])); j['nodes'].append({'name': name, 'mesh': len(j['meshes']) - 1, 'scale': [s, s, s]})
    while len(buf) % 4: buf.append(0)
    j['accessors'], j['bufferViews'], j['buffers'] = accs, views, [{'byteLength': len(buf)}]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf))); f.write(struct.pack('<I4s', len(js), b'JSON') + js); f.write(struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
    print(path, round(os.path.getsize(path) / 1e6, 2), 'MB')

if __name__ == '__main__':
    o = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--')); raw = o.get('raw') or os.path.join(HERE, '../../assets-src/raw'); out = o.get('out') or os.path.join(HERE, '../../game/assets/models')
    if all(os.path.exists(f'{raw}/{n}.glb') for n in SPEC): write(f'{out}/flora_lods.glb', [m for n in SPEC for m in model(n, raw, out)])
    else: print('flora_lods: raw files missing, kept as it is')
