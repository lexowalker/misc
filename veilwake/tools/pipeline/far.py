"""The models of chapters two and three: raw GLB -> game GLB with extra vertex attributes _MASK and _AUX (meaning per model: docs/API2.md, section assets).
process.py sends every name listed in FAR here. Differences to the plain path: the generator's own vertex normals are kept (its normal maps were baked against them), fields such as
geodesic distance, thickness and openness are measured once on the full mesh and carried to every level, textures may be repainted texel by texel, anemone and heart are painted from nothing."""
import io, math, os, sys
import numpy as np
from PIL import Image
from numba import njit, prange
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Q
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import config, glb, rays, sdf, process as X
from glb import Reader, pullpush
ss = X.ss; mix = lambda a, b, t: a + (b - a) * t; lum = lambda c: c @ np.array([.2126, .7152, .0722]); unit = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
img = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); C3 = lambda *c: np.array(c, float)

# ---------- noise on arrays
@njit(parallel=True, cache=True)
def _fbm(P, o):
    r = np.empty(len(P))
    for i in prange(len(P)): r[i] = sdf.fbm(P[i, 0], P[i, 1], P[i, 2], o)
    return r
@njit(parallel=True, cache=True)
def _ridged(P, o):
    r = np.empty(len(P))
    for i in prange(len(P)): r[i] = sdf.ridged(P[i, 0], P[i, 1], P[i, 2], o)
    return r
@njit(parallel=True, cache=True)
def _worley(P):
    r = np.empty((len(P), 3))
    for i in prange(len(P)): r[i] = sdf.worley(P[i, 0], P[i, 1], P[i, 2])
    return r
fbm = lambda P, f, o=4, s=0.: _fbm(np.ascontiguousarray(P * f + s, dtype=float), o); ridged = lambda P, f, o=4, s=0.: _ridged(np.ascontiguousarray(P * f + s, dtype=float), o); worley = lambda P, f, s=0.: _worley(np.ascontiguousarray(P * f + s, dtype=float))

# ---------- the full mesh and its fields
class Mesh:
    """welded positions V, vertex normals N, triangles T, corner uvs UC"""
    def __init__(s, V, N, T, UC): s.V, s.N, s.T, s.UC = V, N, T, UC; s.size = float(np.ptp(V, 0).max()); s._b = None; s.F = {}
    @property
    def bvh(s):
        if s._b is None: s._b = rays.BVH(s.V, s.T)
        return s._b
    def open(s, R, n=40): return rays.smooth(s.V, s.T, rays.ao(s.bvh, s.V, s.N, R, n, s.size * 1e-3), 2)
    def thick(s, R): return rays.smooth(s.V, s.T, rays.thickness(s.bvh, s.V, s.N, R, 12, s.size * 1e-4), 2)
    def geo(s, src): return rays.geodesic(s.V, s.T, src)
    def smooth(s, x, it=3): return rays.smooth(s.V, s.T, x, it)
    def at(s, tex): # texture colour at the vertices, mean over the corners pulled a little into their triangles
        H, W = tex.shape[:2]; u = s.UC * .8 + s.UC.mean(1, keepdims=True) * .2; c = tex[(u[..., 1] % 1 * H).astype(int) % H, (u[..., 0] % 1 * W).astype(int) % W].reshape(len(s.T) * 3, -1); n = np.bincount(s.T.reshape(-1), minlength=len(s.V)) + 1e-9; return np.stack([np.bincount(s.T.reshape(-1), c[:, k], len(s.V)) / n for k in range(c.shape[1])], 1)

def load(name, c):
    r, path = X.plain(f"{c['raw']}/{name}.glb"); P, U, T, _, M, mats = X.gather(r); p = r.j['meshes'][0]['primitives'][0]; at = p['attributes']; R = Q.from_euler('YXZ', [c['yaw'], c['pitch'], c['roll']], degrees=True); R = Q.from_euler('x', c.get('tilt', 0), degrees=True) * R; P = R.apply(P); tex = None
    e = np.ptp(P, 0).max() * 1e-5; _, i, q = np.unique(np.round(P / e).astype(np.int64), axis=0, return_index=True, return_inverse=True); q = q.reshape(-1); t = q[T]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); V = P[i]; T2 = t[ok]
    if 'NORMAL' in at: n = R.apply(r.acc(at['NORMAL']).astype(float)[:, :3]); N = np.zeros_like(V); np.add.at(N, q, unit(n)); N = unit(N); tex, U = X.materials(r, U, M, mats, 2048)
    else: N = X.smooth_normals(V, T2)
    m = Mesh(V, N, T2, U[T[ok]]); k, o = X.place(m.V, c, None); o = o + np.array(c.get('shift', (0, 0, 0))) / k; m.V = (m.V - o) * k; m.size *= k; m._b = None; return m, tex

# ---------- texels
class Texels:
    """every covered texel of a uv layout: position, mesh normal, tangent frame as three.js derives it"""
    def __init__(s, V, N, T, UC, size):
        W, H = size if isinstance(size, tuple) else (size, size); assert W == H or True; S = max(W, H); uv = UC.reshape(-1, 2) * np.array([W / S, H / S]); idx = np.arange(len(T) * 3).reshape(-1, 3); tri = np.full((S, S), -1, np.int64); bar = np.zeros((S, S, 3)); sdf._raster(uv, idx, S, tri, bar); tri, bar = tri[:H, :W], bar[:H, :W]
        s.shape = (H, W); s.ok = tri >= 0; s.tri = k = tri[s.ok]; b = bar[s.ok]; s.w = w = np.stack([1 - b[:, 0] - b[:, 1], b[:, 0], b[:, 1]], 1); s.t = t = T[k]; s.vi = (t, w); s.P = np.einsum('ij,ijk->ik', w, V[t]); s.N = unit(np.einsum('ij,ijk->ik', w, N[t])); e1, e2 = V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]; d1, d2 = UC[k, 1] - UC[k, 0], UC[k, 2] - UC[k, 0]
        a, c = np.cross(e2, s.N), np.cross(s.N, e1); s.X = unit(a * d1[:, :1] + c * d2[:, :1]); s.Y = unit(a * d1[:, 1:] + c * d2[:, 1:])
    def field(s, x): return np.einsum('ij,ij...->i...', s.w, np.asarray(x)[s.t]) # vertex field to texels
    def get(s, tex): return tex[s.ok]
    def put(s, x, fill=True):
        x = np.asarray(x, np.float32); x = x[:, None] if x.ndim == 1 else x; o = np.zeros((*s.shape, x.shape[1]), np.float32); o[s.ok] = x
        if not fill: return o
        H, W = s.shape; S = 1 << int(np.ceil(np.log2(max(H, W)))); a = np.zeros((S, S, x.shape[1]), np.float32); m = np.zeros((S, S), bool); a[:H, :W] = o; m[:H, :W] = s.ok; return pullpush(a, m)[:H, :W]
    def world(s, nrm): # tangent space picture to object space normals
        n = s.get(nrm) * 2 - 1; return unit(s.X * n[:, :1] - s.Y * n[:, 1:2] + s.N * n[:, 2:3])
    def tangent(s, n): # object space normals to a tangent space picture
        z = np.maximum((n * s.N).sum(1), .08); v = unit(np.stack([(n * s.X).sum(1), -(n * s.Y).sum(1), z], 1)); return s.put(v * .5 + .5)
def bump(P, N, h, e): # tilt normals N by the height function h(P)
    g = np.stack([(h(P + d) - h(P - d)) / (2 * e) for d in np.eye(3) * e], 1); g -= N * (g * N).sum(1, keepdims=True); return unit(N - g)
def project(tx, hi, reach): # hits of the texels on a detailed mesh, along the low mesh normal. returns position, normal
    O = tx.P + tx.N * reach; t, k = hi.bvh.trace(O, -tx.N, reach * 2); p = O - tx.N * t[:, None]; n = tx.N.copy(); h = k >= 0; f = hi.T[k[h]]; q = p[h]; a, b, c = hi.V[f[:, 0]], hi.V[f[:, 1]], hi.V[f[:, 2]]; v0, v1, v2 = b - a, c - a, q - a; d00, d01, d11, d20, d21 = (v0 * v0).sum(1), (v0 * v1).sum(1), (v1 * v1).sum(1), (v2 * v0).sum(1), (v2 * v1).sum(1); den = d00 * d11 - d01 * d01 + 1e-30; w1 = (d11 * d20 - d01 * d21) / den; w2 = (d00 * d21 - d01 * d20) / den
    m = unit(hi.N[f[:, 0]] * (1 - w1 - w2)[:, None] + hi.N[f[:, 1]] * w1[:, None] + hi.N[f[:, 2]] * w2[:, None]); good = (m * tx.N[h]).sum(1) > .1; ix = np.flatnonzero(h)[good]; n[ix] = m[good]; p[~h] = tx.P[~h]; return p, n

# ---------- levels
def decimate(m, target, weight=None):
    if len(m.T) <= target: return m.V, m.N, m.T, m.UC
    import bpy
    V, T, UC = m.V, m.T, m.UC; ratio = target / len(T)
    for _ in range(3):
        me = bpy.data.meshes.new('m'); me.from_pydata(V, [], T.tolist()); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', UC.reshape(-1)); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True
        if weight is not None:
            g = ob.vertex_groups.new(name='w'); q = np.round(np.clip(weight, 0, 1) * 20).astype(int)
            for k in np.unique(q): g.add(np.flatnonzero(q == k).tolist(), .95 - .9 * k / 20, 'REPLACE')
            d.vertex_group = 'w'; d.vertex_group_factor = 1.
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); nt = len(e.loop_triangles); P = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', P); lp = np.empty(nt * 3, np.int32); e.loop_triangles.foreach_get('loops', lp); vt = np.empty(nt * 3, np.int32); e.loop_triangles.foreach_get('vertices', vt); u = np.empty(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', u); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me)
        if nt <= target * 1.05: break
        ratio *= target / nt
    P = P.reshape(-1, 3).astype(float); t = vt.reshape(-1, 3).astype(int); u = u.reshape(-1, 2)[lp].reshape(-1, 3, 2).astype(float); a = np.linalg.norm(np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]), axis=1); ok = a > 1e-12 * m.size ** 2; t, u = t[ok], u[ok]; k, q = np.unique(t, return_inverse=True); P = P[k]; t = q.reshape(-1, 3)
    j = near(m, P, X.smooth_normals(P, t)); return P, m.N[j], t, u
def near(m, P, N, lam=.02): # nearest vertex of the full mesh that faces the same way
    return cKDTree(np.c_[m.V, m.N * m.size * lam]).query(np.c_[P, N * m.size * lam])[1]
def split(V, N, T, UC, at):
    k = np.c_[T.reshape(-1), np.round(UC.reshape(-1, 2) * 32768).astype(np.int64)]; _, i, q = np.unique(k, axis=0, return_index=True, return_inverse=True); v = T.reshape(-1)[i]; return {'pos': V[v], 'nrm': N[v], 'uv': UC.reshape(-1, 2)[i], 'idx': q.reshape(-1, 3), 'attrs': {k: a[v] for k, a in at.items() if a.shape[1] == 4 and k[0] == '_'}, **{k: a[v] for k, a in at.items() if k[0] != '_'}}

FAR = {}
def far(f): FAR[f.__name__] = f; return f
def stack(*x): return np.stack([np.broadcast_to(np.asarray(v, float), (len(x[0]),)) for v in x], 1)
def lobe(V, f, s=0.): return np.clip(_fbm(np.ascontiguousarray(V * f + s), 2) * .9 + .5, 0, 1) # slow noise, 0..1: phases for sway

def run(name, raw, out, debug=None, only=None):
    c = {**config.get(name), 'raw': raw, 'out': out, 'debug': debug}; W, So = c['tex']; m, tex = load(name, c) if os.path.exists(f'{raw}/{name}.glb') else (None, None)
    if m is None: print(f'[{name}] no raw file, skipped'); return False
    n0 = len(m.T); r = FAR[name](m, tex, c); m, tex, at = r[:3]; extra = r[3] if len(r) > 3 else {}; os.makedirs(out, exist_ok=True); rep = []; base = tex['base']; H = base.shape[0] / base.shape[1]
    for suf, tris, sz, so in [('', c['tris'], W, So)] + [(s, c[l][0], c[l][1], c[l][1]) for s, l in (('_l', 'lod'), ('_s', 'lod2')) if c.get(l)]:
        mm = m if not suf or 'skip' not in extra else Mesh(m.V, m.N, m.T[~extra['skip'][m.T].any(1)], m.UC[~extra['skip'][m.T].any(1)]) # small parts that no level of detail needs
        V, N, T, UC = decimate(mm, tris, extra.get('keep')); j = None if V is m.V else near(m, V, N); mesh = split(V, N, T, UC, at if j is None else {k: a[j] for k, a in at.items()}); z = lambda k, w: img(tex[k]).resize((w, int(round(w * H))), Image.LANCZOS); t = {'base': z('base', sz), 'nrm': z('nrm', sz), 'orm': z('orm', so)}
        if tex.get('emi') is not None and tex['emi'].max() > .05: t['emi'] = z('emi', min(c['emi'], sz))
        f = f'{out}/{name}{suf}.glb'; glb.write(f, mesh, t, name=name + suf, quality=c['quality'], double=c.get('double', False), info=extra.get('info') if suf == '' else None); b = mesh['pos']; rep.append(f"{suf or 'main'} {len(T)} tris {len(b)} verts {os.path.getsize(f) / 1e6:.2f} MB box {b.min(0).round(2)} {b.max(0).round(2)}")
    for k, f in extra.get('also', {}).items(): f(f'{out}/{k}.glb'); rep.append(f"{k} {os.path.getsize(f'{out}/{k}.glb') / 1e6:.2f} MB")
    print(f'[{name}] {n0} -> ' + ' | '.join(rep), flush=True)
    if debug: os.makedirs(debug, exist_ok=True); w = Image.new('RGB', (1536, 512)); [w.paste(img(tex[k]).resize((512, 512)), (i * 512, 0)) for i, k in enumerate(('base', 'emi', 'nrm')) if tex.get(k) is not None]; w.save(f'{debug}/{name}.png')
    return True

def plain_tex(m, tex, c): # albedo grade and emissive exactly as for chapter one
    base, nrm, orm, emi = tex; tx = Texels(m.V, m.N, m.T, m.UC, 1024); mk, e = X.emissive(base, None, c); e = e * np.asarray(Image.fromarray(tx.ok).resize(e.shape[1::-1]))[..., None]; base = X.grade(base, orm, mk, c)
    if c['rough'] is not None: orm[..., 1] = c['rough']
    return {'base': base, 'nrm': nrm, 'orm': orm, 'emi': e}
def aux(m, c, thin, w=0., rnd=None): return stack(ss(thin[1], thin[0], m.thick(thin[1] * 2.5)), np.clip(m.open(m.size * .25) * 1.15, 0, 1), lobe(m.V, 3 / m.size, 7.) if rnd is None else rnd, w)

# ---------- one function per model: returns mesh, textures, {attribute: (n, 4)}, extras
@far
def coral(m, tex, c):
    t = plain_tex(m, tex, c); V = m.V; g = m.geo(V[:, 1] < .5); g = g / g.max(); L, Cc, H = X.oklch(m.at(tex[0])); white = m.smooth(ss(.12, .06, Cc) * ss(.68, .80, L), 2); return m, t, {'_MASK': stack(ss(.12, 1., g) ** 1.3, white, m.smooth(ss(.03, .06, Cc) * (np.abs((H - 195 + 180) % 360 - 180) < 60), 1), V[:, 1] / 12), '_AUX': aux(m, c, (.35, 1.4), white)}
@far
def nautilus(m, tex, c):
    t = plain_tex(m, tex, c); V, N = m.V, m.N; far_open = m.smooth(rays.ao(m.bvh, V, N, 200., 64, .06), 3); low = ss(6.5, 4.5, V[:, 1] + 1.2 * fbm(V, .3, 2)); inner = ss(.80, .62, far_open) * (1 - low * ss(2.2, 1.2, V[:, 1])) * (1 - low * (np.abs(V[:, 0]) > 11)) * (1 - low * (V[:, 2] < -8)); foot = low * (1 - inner); y, z = V[:, 1] - 33, V[:, 2] + 2; a = (np.arctan2(y, z) / (2 * np.pi)) % 1; r = np.hypot(y, z)
    wall = inner * ss(20, 15, r) * ss(-8, 0, V[:, 0]); return m, t, {'_MASK': stack(inner, foot, wall, a), '_AUX': aux(m, c, (.5, 2.), np.clip(r / 32, 0, 1))}
@far
def leviathan(m, tex, c):
    V = m.V; ax, z = np.abs(V[:, 0]), V[:, 2]; base = tex[0]; tx = Texels(m.V, m.N, m.T, m.UC, 2048); th = m.thick(.05); thin = ss(.02, .006, th); wing = ss(.055, .5, ax) * ((z > -.07) & (z < .22)); fin = ss(.045, .175, ax) * ((z > -.26) & (z <= -.07)); tail = ss(-.05, -.5, z); neck = ss(.13, .47, z); crest = ss(.012, .004, th) * (z > .22)
    # mother of pearl: slow bands of rose, mint and blue in the skin, stronger in the membranes
    b = tx.get(base).astype(float); P = tx.P * np.array([1, 1, 1.]); th_t = tx.field(thin); w = fbm(P, 9, 3) * 1.3 + P[:, 2] * 5 + np.abs(P[:, 0]) * 7; ph = np.stack([np.cos(6.283 * (w + o)) for o in (0, .36, .67)], 1); L, Cc, H = X.oklch(b); keep = ss(.035, .07, Cc)[:, None]; irid = mix(1 + ph * .07, 1 + ph * .15, th_t[:, None]); g = np.clip(b, 0, 1) ** 1.45 * .86; g = mix(g * irid, b ** 1.15, keep);
    belly = ss(.35, -.75, tx.N[:, 1])[:, None] * (1 - th_t[:, None]); g = g * mix(1., np.array([.62, .70, .80]), belly * .75); t = plain_tex(m, tex, c); em = np.asarray(Image.fromarray((t['emi'].clip(0, 1) * 255).astype(np.uint8)).resize((2048, 2048), Image.BICUBIC), float) / 255; t['base'] = tx.put(g * (1 - .3 * tx.get(em).max(1, keepdims=True)))
    o = t['orm']; o[..., 1] = np.clip(o[..., 1] * .75, .18, .6); return m, t, {'_MASK': stack(wing, tail, neck, np.maximum(fin, crest)), '_AUX': aux(m, c, (.006, .022), m.smooth(ss(.1, .5, m.at(t['emi']).max(1)), 1))}
@far
def ribs(m, tex, c):
    t = plain_tex(m, tex, c); V = m.V; l = rays.parts(V, m.T); mid = np.array([V[l == k].mean(0) if (l == k).any() else np.zeros(3) for k in range(l.max() + 1)]); order = np.argsort(np.argsort(mid[:, 2] + (mid[:, 0] > 0) * .001)); spine = ss(.21, .15, V[:, 1]) * ss(.44, .40, np.abs(V[:, 0])); up = ss(.12, 1., V[:, 1]); inner = ss(.1, -.4, m.N[:, 0] * np.sign(V[:, 0]) * .9 + m.N[:, 1] * ss(.6, .9, V[:, 1])); return m, t, {'_MASK': stack(up, spine, inner, 0.), '_AUX': aux(m, c, (.012, .05), order[l] // 2 / 8, sdf_hash(l))}
def sdf_hash(l): return (np.sin(np.asarray(l, float) * 78.233 + 1.7) * 43758.5453) % 1
@far
def scallop(m, tex, c):
    t = plain_tex(m, tex, c); V, N = m.V, m.N; L, Cc, H = X.oklch(m.at(tex[0])); hinge = np.array([0, .62, -1.05]); up = ss(-.2, .15, (V[:, 1] - .75) - (V[:, 2] + .95) * .9); d = V - hinge; inner = m.smooth(np.where(up > .5, ss(-.1, .25, N[:, 2] + .2 * N[:, 1]), ss(-.05, .3, N[:, 1])), 2); fwd = np.where(up > .5, d[:, 1], d[:, 2]); a = np.clip(np.arctan2(d[:, 0], np.maximum(fwd, .05)) / 2.2 + .5, 0, 1); rim = m.smooth(ss(.62, .9, np.linalg.norm(d * [1, 1, 1], axis=1) / 2.55) * ss(.10, .03, m.thick(.3)), 1); return m, t, {'_MASK': stack(inner, up, rim, a), '_AUX': aux(m, c, (.05, .16), np.clip(np.linalg.norm(d, axis=1) / 2.8, 0, 1))}
@far
def columns(m, tex, c):
    t = plain_tex(m, tex, c); V, N = m.V, m.N; top = m.smooth(ss(.75, .93, N[:, 1]), 1) * (V[:, 1] > .8); foot = ss(.75, .45, V[:, 1]); 
    # one id per column: flood from the caps downwards
    e = np.r_[m.T[:, [0, 1]], m.T[:, [1, 2]], m.T[:, [2, 0]]]; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components, dijkstra
    n = len(V); cap = N[:, 1] > .9; ok = cap[e].all(1) & (np.abs(V[e[:, 0], 1] - V[e[:, 1], 1]) < .12); _, l = connected_components(coo_matrix((np.ones(ok.sum()), (e[ok, 0], e[ok, 1])), (n, n)), False); cnt = np.bincount(l); sd = np.flatnonzero(cnt >= 3); D = np.full(n, np.inf); own = np.zeros(n)
    for i, k in enumerate(sd): q = np.flatnonzero(l == k); q = q[V[q, 1] > .75]; ctr = V[q].mean(0) if len(q) else None
    ids = [(V[l == k].mean(0)) for k in sd if V[l == k][:, 1].mean() > .75]; ids = np.array(ids); h = np.hypot(V[:, None, 0] - ids[None, :, 0], V[:, None, 2] - ids[None, :, 2]) + 9 * (V[:, None, 1] > ids[None, :, 1] + .15); own = h.argmin(1); return m, t, {'_MASK': stack(top, foot, np.clip(V[:, 1] / 6, 0, 1), np.clip(ids[own, 1] / 6, 0, 1)), '_AUX': aux(m, c, (.1, .4), 0., sdf_hash(own))}, {'info': {'columns': [[round(float(x), 2) for x in v] for v in ids]}}

def cut_out(m, src, snk): # smallest cut through the mesh that separates two sets of vertices. returns True on the side of src
    from scipy.sparse import csr_matrix; from scipy.sparse.csgraph import maximum_flow, breadth_first_order
    n = len(m.V); e = np.unique(np.sort(np.r_[m.T[:, [0, 1]], m.T[:, [1, 2]], m.T[:, [2, 0]]], 1), axis=0); w = np.maximum((np.linalg.norm(m.V[e[:, 0]] - m.V[e[:, 1]], axis=1) / m.size * 1e5).astype(np.int32), 1); a, b = np.flatnonzero(src & ~snk), np.flatnonzero(snk); INF = 10 ** 8
    G = csr_matrix((np.r_[w, w, np.full(len(a), INF), np.full(len(b), INF)].astype(np.int32), (np.r_[e[:, 0], e[:, 1], np.full(len(a), n), b], np.r_[e[:, 1], e[:, 0], a, np.full(len(b), n + 1)])), (n + 2, n + 2)); R = G - maximum_flow(G, n, n + 1).flow; R.data = np.maximum(R.data, 0); R.eliminate_zeros(); o = np.zeros(n + 2, bool); o[breadth_first_order(R, n, return_predecessors=False)] = True; return o[:n]
def seg(P, a, b): a, b = np.array(a, float), np.array(b, float); h = np.clip((P - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); return np.linalg.norm(P - a - h[:, None] * (b - a), axis=1), h
def tear(m, side, where, at): # opens the mesh between side and the rest inside `where` (triangle mask) and closes both holes with fans
    T, UC = m.T.copy(), m.UC.copy(); s = side[T]; mixd = s.any(1) & ~s.all(1); hit = mixd & where(m.V[T].mean(1)); T, UC = T[~hit], UC[~hit]; nT, nU, V, N = [T], [UC], [m.V], [m.N]; src = [np.arange(len(m.V))]; n = len(m.V)
    from collections import defaultdict
    cnt = defaultdict(int); uvof = {}
    for t, u in zip(T, UC):
        for i in range(3): a, b = t[i], t[(i + 1) % 3]; cnt[(a, b)] += 1; uvof[(a, b)] = (u[i], u[(i + 1) % 3])
    old = defaultdict(int)
    for t in m.T:
        for i in range(3): old[(t[i], t[(i + 1) % 3])] += 1
    nxt = {a: b for (a, b) in cnt if (b, a) not in cnt and (b, a) in old}; holes = 0
    while nxt: # walk every new border loop
        a0 = next(iter(nxt)); loop = [a0]; b = nxt.pop(a0)
        while b in nxt and b != a0: loop.append(b); b = nxt.pop(b)
        if len(loop) < 3: continue
        k = np.array(loop); V.append(m.V[k].mean(0, keepdims=True)); N.append(unit(m.N[k].mean(0, keepdims=True))); src.append(k[:1]); uv = uvof[(loop[0], loop[1])][0]; holes += 1
        for i in range(len(loop)): x, y = loop[i], loop[(i + 1) % len(loop)]; nT.append([[y, x, n]]); nU.append(np.array([[uvof.get((x, y), (uv, uv))[1], uvof.get((x, y), (uv, uv))[0], uvof.get((x, y), (uv, uv))[0]]]))
        n += 1
    j = np.concatenate(src); r = Mesh(np.concatenate(V), np.concatenate(N), np.concatenate(nT).astype(int), np.concatenate(nU)); return r, {k: v[j] for k, v in at.items()}, holes

ELDER = dict(shoulder=(.150, .475, -.095), elbow=(.192, .325, -.100), wrist=(.112, .196, .048), hands=(0., .145, .062), neck=(0., .575, -.095), head=(0., .655, -.085), spine=(0., .22, -.12))
@far
def elder(m, tex, c):
    V = m.V; x, y, z = V.T; ax = np.abs(x); A = np.stack([ax, y, z], 1); J = ELDER
    # the arms, separated from legs and belly
    up, _ = seg(A, J['shoulder'], J['elbow']); fo, _ = seg(A, (.185, .29, -.07), (.125, .21, .035)); bowl = (ax < .075) & (z > .05) & (z < .12) & (y > .135) & (y < .2); src = (fo < .034) | bowl | ((up < .030) & (y < .44)); snk = (y < .08) | (y > .50) | (ax > .265) | (z < -.145) | ((ax < .1) & (y > .235)); arm = cut_out(m, src, snk)
    t = plain_tex(m, tex, c); col = m.at(tex[0]); L, Cc, H = X.oklch(col)
    head_seed = (y > .64) & (y < .77) & (ax < .055) & (z > -.02); g = m.geo(head_seed); skull = np.linalg.norm((V - [0, .715, -.06]) / [.062, .088, .078], axis=1); ant = (y > .70) & (skull > 1.12) & (z < .03); ga = m.geo(~ant); antler = np.clip(ga / .30, 0, 1); head = m.smooth(np.where(y > .72, 1., ss(.585, .665, y) * (np.hypot(ax, z + .07) < .095)), 4)
    hand_d = m.geo(arm & (seg(A, J['elbow'], J['wrist'])[0] < .05) & (ax > .115)); hands = np.where(arm & (ax < .118), 1., 0.); hands = m.smooth(hands, 2)
    green = ss(84, 98, H) * ss(220, 190, H) * ss(.010, .02, Cc); thk = m.thick(.05); branch = m.smooth(((((y > .553) & (y < .67) & (ax > .055)) | ((y > .238) & (y < .34) & (ax > .235))) * ss(.022, .012, thk)).astype(float), 2) * (1 - m.smooth((H < 72) * (Cc > .05) * 1., 1)); growth = m.smooth(np.maximum(green * (1 - .0 * y) * (g > .12), branch), 3)
    # light in the texture: the seam of the face, spores in the moss
    tx = Texels(V, m.N, m.T, m.UC, 2048); P = tx.P; ry = np.clip((P[:, 1] - .612) / (.727 - .612), -1, 2); wd = .0011 + .0042 * np.sin(np.pi * np.clip(ry, 0, 1)) ** 1.5; dx = np.abs(P[:, 0] - SLIT(P[:, 1])); face = (P[:, 2] > -.01) & (tx.N[:, 2] > .15) * (ry > 0) * (ry < 1); seam = ss(1.15, .45, dx / wd) * face * ss(0, .1, ry) * ss(1, .9, ry); halo = np.exp(-(dx / .010) ** 1.3) * face * ss(-.02, .2, ry) * ss(1.02, .8, ry)
    b = tx.get(tex[0]).astype(float); l2, c2, h2 = X.oklch(b); gt = np.clip(tx.field(growth) * 1.2 * (.55 + .75 * ss(82, 96, h2)), 0, 1) * ss(.35, .75, .55 + .5 * fbm(P, 26, 3)); br = tx.field(branch); fung = ss(74, 66, h2) * ss(.045, .07, c2) * (np.abs(P[:, 0]) > .05); w = worley(P, 62.); w2 = worley(P, 130., 5.); spores = np.clip(ss(.27, .12, w[:, 0]) * (w[:, 2] > .35) + .8 * ss(.27, .10, w2[:, 0]) * (w2[:, 2] > .5), 0, 1) * ss(.10, .5, gt) * ss(-.7, .0, tx.N[:, 1]) * (1 - br); hue = mix(C3(.30, 1., .78), C3(.45, .85, 1.), fbm(P, 14, 2)[:, None] * .5 + .5); em = spores[:, None] * hue * .95 + (seam[:, None] * C3(1., .90, .66) + .10 * halo[:, None] * C3(1., .74, .42)) + gt[:, None] * .05 * hue + (fung * ss(.2, -.6, tx.N[:, 1]))[:, None] * C3(1., .52, .16) * .35 + (br * ss(.3, .9, tx.field(ss(.016, .008, thk))))[:, None] * C3(1., .42, .40) * .22; t['emi'] = tx.put(em)
    b = tx.get(t['base']); l0 = lum(b)[:, None]; skin = mix(b, l0 * C3(1.06, .98, .94), .35) * mix(C3(1., 1., 1.), C3(1.03, .95, 1.06), ss(.5, .8, l0[:, 0])[:, None]); b = mix(skin, mix(C3(.12, .20, .15), C3(.50, .58, .40), ss(.12, .62, l0[:, 0] + .12 * fbm(P, 120, 3))[:, None]), gt[:, None] * .66 * (1 - br[:, None])); b = mix(b, mix(C3(.70, .30, .32), C3(.98, .80, .74), ss(.35, .75, l0[:, 0])[:, None]), br[:, None] * .85); b = mix(b, b * C3(1.10, .92, .72), fung[:, None]); b = b * mix(1., .55, spores.clip(0, 1))[:, None]; t['base'] = tx.put(mix(b, C3(.9, .78, .55), seam[:, None] * .8))
    # skin weights: 0 root 1 chest 2 neck 3 head 4 upper arm L 5 forearm L 6 upper arm R 7 forearm R 8 both hands (L is +X)
    left = x > 0; hu = ss(.485, .425, y) * arm + 0.; el, _ = seg(A, J['shoulder'], J['elbow']); f_el = ss(.018, -.018, np.dot(A - J['elbow'], unit(np.array(J['shoulder']) - J['elbow']) - unit(np.array(J['wrist']) - J['elbow'])) / 1.6); f_wr = ss(-.012, .012, np.dot(A - J['wrist'], unit(np.array(J['hands']) * [0, 1, 1] - J['wrist']))); W = np.zeros((len(V), 9)); a = arm.astype(float)
    ck = np.clip(ss(.20, .32, y) * (1 - a) * (z < .03) * ss(.30, .22, ax), 0, 1); hw = head; nk = ss(.545, .60, y) * (ax < .085) * (1 - hw); W[:, 3] = hw; W[:, 2] = nk * (1 - a); rest = np.clip(1 - W.sum(1), 0, 1); W[:, 1] = rest * ck * (1 - a); W[:, 0] = rest * (1 - ck) * (1 - a)
    shoulder = a * ss(.50, .43, y) * (1 - f_el); W[a > 0] = 0; W[:, 1] += a * (1 - ss(.50, .43, y)) * (1 - f_el); u = shoulder; f = a * f_el * (1 - f_wr); W[:, 8] = a * f_el * f_wr
    for k, q in ((4, left), (6, ~left)): W[:, k] = u * q; W[:, k + 1] = f * q
    at = {'_MASK': stack(antler, hands, growth, m.smooth(ss(.016, .004, np.abs(x - SLIT(y))) * ((y > .60) & (y < .735) & (z > .0) & (m.N[:, 2] > .2)), 1)), '_AUX': aux(m, c, (.004, .02), head), 'W': W}; body_hi = m; m2, at, holes = tear(m, arm, lambda q: (q[:, 1] < .30) , at); print('[elder] arm', arm.sum(), 'holes closed', holes); W = at.pop('W'); W = m2.smooth(W, 2); W /= W.sum(1, keepdims=True); j = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, j, 1); w[w < .02] = 0; j[w <= 0] = 0; at['joints'], at['weights'] = j, w / w.sum(1, keepdims=True)
    P9 = [(0, 0, 0), J['spine'], J['neck'], J['head']]; names = ['root', 'chest', 'neck', 'head', 'armL', 'foreL', 'armR', 'foreR', 'hands']; par = [-1, 0, 1, 2, 1, 4, 1, 6, 0]
    for s in (1, -1): P9 += [tuple(np.array(J[k]) * [s, 1, 1]) for k in ('shoulder', 'elbow')]
    P9.append(J['hands']); info = {'joints': [{'name': n, 'parent': p, 'pos': [round(float(v), 4) for v in q]} for n, p, q in zip(names, par, P9)], 'wrist': [round(v, 4) for v in J['wrist']]}
    keep = np.clip(ss(.55, .62, m2.V[:, 1]) * (np.hypot(m2.V[:, 0], m2.V[:, 2] + .06) < .11) * .8 + .8 * np.r_[arm, np.zeros(len(m2.V) - len(arm), bool)], 0, 1); return m2, t, at, {'info': info, 'keep': keep}
SLIT = lambda y: .0 * y # x of the seam in the face at height y, set below after measuring

@far
def sun(m, tex, c):
    V, N = m.V, m.N; x, y, z = V.T; ax = np.abs(x); t = plain_tex(m, tex, c); col = m.at(tex[0]); L, Cc, H = X.oklch(col); cen = C3(-.002, .814, 0); r = np.hypot(x - cen[0], y - cen[1]); front = z > .02
    sel = (r < .040) & front & (N[:, 2] > .2); zf = float(np.median(z[sel])); print('[sun] face', sel.sum(), z[sel].min().round(3), z[sel].max().round(3), zf); disc = np.clip(1 - r / .07, 0, 1) * (np.abs(z - zf) < .022) * front; crown = ((np.abs(z - .013) < .014) & (np.hypot(x, y - .845) > .060) & (y > .79)); cg = m.geo(~crown); crown = np.clip(cg / .11, 0, 1) * crown; armv = (ax > .125) & (y < .60) & (y > .34) & (Cc > .012) & (H < 60 + 0 * H) | ((ax > .19) & (y < .56) & (y > .34)); arm = m.smooth(armv.astype(float), 4) * ss(.61, .55, y); hand = np.clip(arm * ss(.56, .40, y), 0, 1); hood = m.smooth(((y > .745) & (np.hypot(x, z - .02) < .13) & (crown <= 0)).astype(float), 3)
    th = m.thick(.05); edge = m.smooth(ss(.010, .004, th), 1); loose = np.clip(ss(.72, .0, y) ** 1.2 * .8 + edge * ss(.70, .45, y) * .5, 0, 1) * (1 - arm) * (1 - hood)
    # embers: veins under the skin of the arms, smouldering hems. gold leaf glow in the crown
    tx = Texels(V, N, m.T, m.UC, 2048); P = tx.P; b = tx.get(t['base']); e2 = tx.get(np.asarray(Image.fromarray((t['emi'].clip(0, 1) * 255).astype(np.uint8)).resize((2048, 2048), Image.BICUBIC), float) / 255); ta = tx.field(arm); w = worley(P + .010 * np.stack([fbm(P, 30, 3, s) for s in (0, 9, 21)], 1), 42.); vein = ss(.11, .015, w[:, 1] - w[:, 0]) * ta * ss(.2, .6, .5 + .5 * fbm(P, 16, 3)); hem = tx.field(edge * ss(.70, .5, y)) * ss(.25, .75, .5 + .5 * fbm(P, 120, 4)) * ss(.9, .5, tx.field(th) / .012) * (1 - ta) * (P[:, 1] > .004); rr = np.hypot(P[:, 0] - cen[0], P[:, 1] - cen[1]); face = (P[:, 2] > .02) * (tx.N[:, 2] > -.2) * (rr < .055) * (P[:, 1] < .87); ring = np.exp(-((rr - .0325) / .0020) ** 2) * face; ring2 = np.exp(-(np.maximum(rr - .0325, 0) / .007)) * (rr > .0335) * face
    em = np.maximum(e2 * face[:, None], 0) + vein[:, None] * C3(1., .32, .06) * .8 + hem[:, None] * C3(1., .28, .05) * .5 + ring[:, None] * C3(1., .60, .24) * .7 + ring2[:, None] * C3(1., .27, .05) * .30; t['emi'] = tx.put(em); t['base'] = tx.put(b * (1 - .5 * vein[:, None])); t['orm'][..., 2] = np.where(tx.put(tx.field(crown > 0).astype(float))[..., 0] > .5, np.maximum(t['orm'][..., 2], .85), t['orm'][..., 2]) if t['orm'].shape[0] == 2048 else t['orm'][..., 2]
    info = {'face': {'center': [round(float(v), 4) for v in (cen[0], cen[1], zf)], 'radius': .0335}, 'hands': [[round(float(v), 3) for v in V[(ax > .2) & (y < .42) & (np.sign(x) == s)].mean(0)] for s in (1, -1)]}; return m, t, {'_MASK': stack(loose, disc, hand, crown), '_AUX': aux(m, c, (.003, .014), hood)}, {'info': info, 'keep': np.clip(hood * .8 + arm * .5, 0, 1)}

@far
def jelly(m, tex, c):
    V, N = m.V, m.N; x, y, z = V.T; r = np.hypot(x, z); t = plain_tex(m, tex, c); arms = (y < -.36) | ((r < .52) & (y < -.25)); under = m.smooth(ss(.1, -.3, N[:, 1]) * ~arms * (r < .97), 2); ga = m.geo(~arms); arm = np.clip(ga / 1.1, 0, 1); rim = m.smooth(ss(-.17, -.25, y) * (r > .72), 1); bell = np.clip(ss(.02, 1., r), 0, 1) * (1 - ss(0, .12, arm))
    tx = Texels(V, N, m.T, m.UC, 2048); P = tx.P; R = np.hypot(P[:, 0], P[:, 2]); a = np.arctan2(P[:, 2], P[:, 0]); ta, tr, tu = tx.field(arm), tx.field(rim), tx.field(under); old = tx.get(tex[0]); d = lum(old); d = np.clip(d / np.maximum(np.percentile(d, 80), 1e-3), .5, 1.1)[:, None]
    rays_ = .5 + .5 * np.cos(a * 32 + 1.5 * fbm(P, 3, 2)); mott = ss(.05, .6, fbm(P, 5.5, 3)); top = mix(C3(.90, .72, .68), C3(.95, .90, .90), ss(.1, .7, R)[:, None]); col = mix(top, C3(.80, .70, .86), .55 * mott[:, None] * ss(.3, .8, R)[:, None]); col = mix(col, C3(.93, .55, .52), (ss(.72, 1., R) * (.45 + .4 * rays_))[:, None]); col = mix(col, C3(.95, .40, .42), tr[:, None] * .85); col = mix(col, mix(C3(.97, .78, .62), C3(.90, .50, .50), rays_[:, None] * ss(.2, .9, R)[:, None]), tu[:, None] * .8)
    armc = mix(C3(.98, .80, .62), C3(.93, .52, .54), ss(.0, .7, ta)[:, None]); frill = ss(.4, .9, tx.field(ss(.05, .015, m.thick(.15)))); armc = mix(armc, C3(.98, .72, .70), frill[:, None] * .6); isarm = tx.field(arms.astype(float))[:, None]; col = mix(col, armc, isarm) * d; t['base'] = tx.put(col)
    core = np.exp(-(R / .42) ** 2) * (1 - isarm[:, 0]); em = core[:, None] * C3(1., .66, .30) * mix(.55, .9, tu)[:, None] + (tr * .55 + .12 * rays_ ** 3 * ss(.4, 1., R) * (1 - isarm[:, 0]))[:, None] * C3(1., .38, .36) + isarm * (np.exp(-ta / .22)[:, None] * C3(1., .60, .28) * .8 + (frill * .16)[:, None] * C3(1., .45, .45)); t['emi'] = tx.put(em); t['orm'][..., 1] = .28; t['orm'][..., 2] = 0
    return m, t, {'_MASK': stack(bell, arm, rim, under), '_AUX': aux(m, c, (.04, .2), 0., arm_id(m, arm))}

def arm_id(m, arm): # one random number per arm of the jelly, constant along it
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    ok = arm > .04; e = np.r_[m.T[:, [0, 1]], m.T[:, [1, 2]]]; e = e[ok[e].all(1)]; n = len(m.V); _, l = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)), False); return np.where(ok, sdf_hash(l), .5)

def rewrap(m, size, pad=4, scale=None): # a fresh even uv layout for the whole mesh
    v, ix, uv = sdf.unwrap(m.V, m.T, m.N, size, pad, scale); return Mesh(m.V, m.N, v[ix], uv[ix]) # xatlas keeps the triangle order
def transfer(old, new, tex, size): # carries the pictures of the old layout over. returns texels of the new one, albedo, orm, object space normals
    tx = Texels(new.V, new.N, new.T, new.UC, size); from scipy.ndimage import map_coordinates as mc
    uv = np.einsum('ij,ijk->ik', tx.w, old.UC[tx.tri]); H = tex[0].shape[0]; g = [uv[:, 1] % 1 * H - .5, uv[:, 0] % 1 * H - .5]; pick = lambda a: np.stack([mc(a[..., k], g, order=1, mode='wrap') for k in range(3)], 1); n = pick(tex[1]) * 2 - 1; k = tx.tri; V, T = old.V, old.T
    e1, e2 = V[T[k, 1]] - V[T[k, 0]], V[T[k, 2]] - V[T[k, 0]]; d1, d2 = old.UC[k, 1] - old.UC[k, 0], old.UC[k, 2] - old.UC[k, 0]; a, c = np.cross(e2, tx.N), np.cross(tx.N, e1); x, y = unit(a * d1[:, :1] + c * d2[:, :1]), unit(a * d1[:, 1:] + c * d2[:, 1:]); return tx, pick(tex[0]), pick(tex[2]), unit(x * n[:, :1] - y * n[:, 1:2] + tx.N * n[:, 2:3])

@far
def husk(m, tex, c):
    V, N = m.V, m.N; r = np.linalg.norm(V, axis=1); D = V / r[:, None]; ins = m.smooth(((N * D).sum(1) < .05).astype(float), 1); out = ins < .5
    # height of the plates: the highest outer surface nearby
    k = cKDTree(D[out]); nb = k.query_ball_point(D, .16); ro = r[out]; top = np.array([np.percentile(ro[q], 85) if len(q) else 1. for q in nb]); low = np.array([np.percentile(r[~out][q], 50) if len(q) else .8 for q in cKDTree(D[~out]).query_ball_point(D, .16)]); dep = top - r; crack = m.smooth(ss(.035, .095, dep) * out, 1)
    # plates: every outer vertex belongs to the seed it can reach without crossing a crack
    solid = out & (crack < .12) & ((N * D).sum(1) > .6); dc = m.geo(~solid); dc[~solid] = 0; order = np.argsort(-dc); seeds = []
    for i in order:
        if dc[i] < .055: break
        if not seeds or np.min(np.linalg.norm(V[seeds] - V[i], axis=1)) > .20: seeds.append(i)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra
    e = np.unique(np.sort(np.r_[m.T[:, [0, 1]], m.T[:, [1, 2]], m.T[:, [2, 0]]], 1), axis=0); w = np.linalg.norm(V[e[:, 0]] - V[e[:, 1]], axis=1) * (1 + 60 * np.maximum(crack[e[:, 0]], crack[e[:, 1]])) + 1e-6; G = coo_matrix((w, (e[:, 0], e[:, 1])), (len(V),) * 2).tocsr(); dist, _, near_ = dijkstra(G, directed=False, indices=seeds, min_only=True, return_predecessors=True); ix = {s: i for i, s in enumerate(seeds)}; lab = np.array([ix.get(q, 0) for q in near_]); cen = unit(np.stack([np.bincount(lab[solid], D[solid][:, k], len(seeds)) for k in range(3)], 1)); print('[husk] plates', len(seeds))
    pid = sdf_hash(np.arange(len(seeds)) + 3)[lab]; hole = m.smooth(((np.abs((N * D).sum(1)) < .45) & (np.abs(r - (top + low) / 2) < (top - low) * .6)).astype(float), 1)
    n = rewrap(m, 2048); tx, b, o, wn = transfer(m, n, tex, 2048); P = tx.P; ti = tx.field(ins); tc = tx.field(crack); R = np.linalg.norm(P, axis=1); d = P / R[:, None]; de = tx.field(top) - R
    # outside: black basalt with ember light deep between the plates
    l = lum(b)[:, None]; g = np.clip(l * C3(.92, .96, 1.06) * .78 + .012 + .03 * ss(.2, .7, fbm(P, 22, 4))[:, None], 0, 1); fine = lambda q: ridged(q, 26, 4) * .0022 + fbm(q, 70, 3) * .0009
    ember = ss(.045, .105, de + .014 * fbm(P, 24, 3)) * (1 - ti); hot = ss(.080, .135, de + .01 * fbm(P, 30, 2)) * (1 - ti); em = ember[:, None] * C3(1., .24, .03) * .55 + hot[:, None] * C3(1., .62, .22) * .5
    # inside: a vault of cooled glassy lava, cracked into plates with light in the seams, darker and calmer towards the top
    wq = d + .045 * np.stack([fbm(d, 5, 3, s) for s in (0, 11, 23)], 1); w1 = worley(wq, 6.5); w2 = worley(wq, 17., 4.); s1, s2 = w1[:, 1] - w1[:, 0], w2[:, 1] - w2[:, 0]; big = ss(.075, .0, s1); sml = ss(.07, .0, s2) * ss(.35, .75, .5 + .6 * fbm(d, 3.2, 3, 5.)); lava = (C3(.050, .043, .046) * (.75 + .5 * w1[:, 2:3]) + C3(.10, .062, .045) * ss(.35, .8, ridged(wq, 9, 5))[:, None]); ash_ = ss(.1, .55, d[:, 1] * -1 + .25 * fbm(P, 6, 3))[:, None]; lava = mix(lava, C3(.16, .145, .14), ash_ * .5); lava = lava * (1 - .55 * big[:, None])
    def ih(q): dd = q / np.linalg.norm(q, axis=1, keepdims=True); qq = dd + .045 * np.stack([fbm(dd, 5, 3, s) for s in (0, 11, 23)], 1); a, z = worley(qq, 6.5), worley(qq, 17., 4.); return -(ss(.0, .16, a[:, 1] - a[:, 0]) * .016 + ss(0, .14, z[:, 1] - z[:, 0]) * .004 + ridged(qq, 11, 5) * .010 + fbm(qq, 60, 3) * .0012) * -1
    glow = np.clip(big * ss(.30, .8, .5 + .7 * fbm(d, 2.6, 3, 9.)) + .55 * sml, 0, 1) * ti; core = ss(.030, .0, s1) * ss(.45, .9, .5 + .7 * fbm(d, 2.6, 3, 9.)) * ti; em += glow[:, None] * C3(1., .27, .04) * .55 + core[:, None] * C3(1., .66, .26) * .55
    ge = .003; iN = np.where(ti[:, None] > .02, bump(P, tx.N, ih, ge), tx.N); oN = np.where(ti[:, None] < .98, bump(P, wn, fine, ge), wn); nn = unit(mix(oN, iN, ti[:, None])); base = mix(g, lava, ti[:, None]); base = mix(base, base * .4 + C3(.05, .012, .003), np.clip(ember + glow, 0, 1)[:, None] * .7); rough = mix(np.clip(o[:, 1] * .9, .45, .95), .30 + .35 * ss(.3, .8, ridged(wq, 9, 5)) + .2 * ash_[:, 0], ti)
    t = {'base': tx.put(base), 'nrm': tx.tangent(nn), 'orm': tx.put(np.stack([mix(o[:, 0], np.clip(1 - .6 * big, 0, 1), ti), rough, np.zeros(len(P))], 1)), 'emi': tx.put(em)}
    return n, t, {'_MASK': stack(crack, ins, hole, pid), '_AUX': aux(n, c, (.05, .2), np.clip(dep * 5, 0, 1), pid), '_PLATE': np.c_[cen[lab] * .5 + .5, 1 - np.maximum(crack, 0) * .999]}, {'info': {'plates': len(seeds), 'holes': holes(m)}}
def holes(m): # openings seen from the centre: direction, half angle in degrees, box of the directions
    from scipy.sparse.csgraph import connected_components
    n = 30000; i = np.arange(n) + .5; y = 1 - 2 * i / n; a = i * 2.399963; r = np.sqrt(1 - y * y); D = np.stack([r * np.cos(a), y, r * np.sin(a)], 1); q = D[m.bvh.trace(np.zeros_like(D), D)[1] < 0]; _, l = connected_components(cKDTree(q).sparse_distance_matrix(cKDTree(q), .035), False); o = []
    for k in np.argsort(-np.bincount(l))[:2]: g = q[l == k]; d = unit(g.mean(0)); o.append({'dir': d.round(3).tolist(), 'half': round(float(np.degrees(np.arccos(np.clip(g @ d, -1, 1))).max()), 1), 'min': g.min(0).round(3).tolist(), 'max': g.max(0).round(3).tolist()})
    return o

# ---------- volumes
def volume(m, h, pad=.12): # signed distance grid, inside negative
    from scipy.ndimage import distance_transform_edt as edt
    lo = m.V.min(0) - pad; n = np.ceil((np.ptp(m.V, 0) + 2 * pad) / h).astype(int); from flora_mesh import _parity; O = _parity(m.V, m.T, lo, h, *n); return (np.where(O, -edt(O), edt(~O)) + np.where(O, .5, -.5)) * h, lo + h * .5, h, O
def sample(vol, lo, h, P):
    from scipy.ndimage import map_coordinates as mc
    return mc(vol, ((P - lo) / h).T, order=1, mode='nearest')
def iso(f, lo, h):
    from skimage.measure import marching_cubes
    v, t, _, _ = marching_cubes(f.astype(np.float32), 0.); v, t = sdf.weld(v, t, .01); v = v * h + lo; n = X.smooth_normals(v, t); e = h * .7
    from scipy.ndimage import map_coordinates as mc
    s = lambda p: mc(f, ((p - lo) / h).T, order=1, mode='nearest')
    if (s(v + n * e) - s(v - n * e)).mean() < 0: t = t[:, ::-1]; n = -n
    return Mesh(v, n, t, np.zeros((len(t), 3, 2)))
def merge(*ms): # several meshes with their own uvs into one
    o = 0; T = []
    for m in ms: T.append(m.T + o); o += len(m.V)
    return Mesh(np.concatenate([m.V for m in ms]), np.concatenate([m.N for m in ms]), np.concatenate(T), np.concatenate([m.UC for m in ms]))

@far
def statue(m, tex, c):
    from scipy.ndimage import gaussian_filter
    h = .011; D, lo, h, O = volume(m, h, .16); g = np.stack(np.meshgrid(*[lo[i] + np.arange(D.shape[i]) * h for i in range(3)], indexing='ij'), -1); x, y, z = g[..., 0], g[..., 1], g[..., 2]
    # the body that carries the cloth: hips and thighs, without arms, feet and plinth. cloth hangs straight down from it
    noarm = (x > -.44 + .0 * y) & (x < .56); legs = O & (y > .20) & (y < 1.30) & noarm & (z > -.42); sk = legs[:, ::-1].cumsum(1)[:, ::-1] > 0; span = lambda a: (np.cumsum(a, 0) > 0) & (np.cumsum(a[::-1], 0)[::-1] > 0); sk |= span(sk) & (z > -.30); sk &= (y > .11); sk = gaussian_filter(sk.astype(np.float32), 5.5) # folded cloth never follows the body closely
    from scipy.ndimage import distance_transform_edt as edt
    S = sk > .42; ds = (np.where(S, -edt(S), edt(~S))) * h; ds = gaussian_filter(ds.astype(np.float32), 2.)
    P = g.reshape(-1, 3); near_ = (np.minimum(np.abs(ds), np.abs(D)) < .13).reshape(-1); Q_ = P[near_]; F = np.full(len(P), .1)
    qx, qy, qz = Q_.T; ang = np.arctan2(qx + .02, qz - .12); fall = ss(1.15, .25, qy)
    fold = lambda a, f, s: np.abs(np.sin(a * f + s)) ** .62 - .25
    warp = _fbm(np.stack([qx * 1.6, qy * .8, qz * 1.6], 1), 2); per = ang * 1.0 + .55 * warp + .20 * qy; vert = fold(per, 6.5, .4) * (.35 + .65 * fall) * .085 + fold(per + .3 * warp, 15., 1.3) * (.3 + .7 * fall) * .022 # hanging folds, deeper towards the hem
    sweep = qy + .55 * qx - .28 * np.abs(qz) + .10 * warp; hipf = fold(sweep, 17., .2) * ss(.70, 1.0, qy) * ss(1.34, 1.1, qy) * .040 # pulled across the hips to the knot
    waist = 1.235 + .10 * qx - .10 * np.maximum(qz, 0) + .02 * np.sin(ang * 5 + 2 * warp); hem = .11; foot = ss(-.47, -.36, qz + .05 * np.sin(qx * 9 + 1) - .10 * qy) # open at the back so that the feet show
    d1 = ds.reshape(-1)[near_] - .034 - vert - hipf; reg1 = np.maximum(np.maximum(qy - waist, hem - qy), (.5 - foot) * .22); f1 = np.maximum(d1, reg1)
    roll = np.hypot(np.maximum(D.reshape(-1)[near_], -.05) - .030, (qy - waist) * .75) - .036 * (1 + .25 * np.sin(sweep * 38 + ang * 4)); roll = np.where(noarm.reshape(-1)[near_], roll, .1) # rolled belt of cloth
    # the sash: a ring of cloth from the shoulder of the raised arm to the other hip
    bn = np.array([.80, -.585, .10]); bn = bn / np.linalg.norm(bn); s = (Q_ - np.array([-.06, 1.66, -.05])) @ bn + .025 * warp; along = Q_ @ np.array([.585, .80, 0]); wide = mix(.20, .135, ss(1.3, 2.1, qy)); bd = gaussian_filter(D.astype(np.float32), 2.2).reshape(-1)[near_]; torso = np.maximum(np.maximum(1.12 - qy, qx - .335 - .10 * (qy < 2.0)), -.47 - qx); fs = fold(s + .02 * np.sin(along * 6), 21., .5) * .040 + fold(s * 1.0 + .03 * warp, 50., 0.) * .010; f2 = np.maximum(np.maximum(bd - .018 - fs, (np.abs(s) - wide)), torso)
    k = .02; f = np.minimum(np.minimum(f1, f2), roll); f = f - np.maximum(k - np.abs(np.minimum(f1, f2) - roll), 0) ** 2 / (4 * k); F[near_] = f; F = F.reshape(D.shape); F = gaussian_filter(F.astype(np.float32), .8); hi = iso(F, lo, h)
    # only what lies outside the stone body is kept, and the body under the cloth goes
    vis = sample(D.astype(np.float32), lo, h, hi.V) > -.012; keep = vis[hi.T].any(1); v, t = sdf.compact(hi.V, hi.T[keep]); v, t = sdf.islands(v, t, .02); hi = Mesh(v, X.smooth_normals(v, t), t, np.zeros((len(t), 3, 2))); lv, lt = sdf.decimate(v, t, 3600); lowm = Mesh(lv, X.smooth_normals(lv, lt), lt, np.zeros((len(lt), 3, 2)))
    under = (sample(F, lo, h, m.V) < -.012); body = Mesh(m.V, m.N, m.T[~under[m.T].all(1)], m.UC[~under[m.T].all(1)]); print('[statue] cloth', len(t), '->', len(lt), 'body', len(m.T), '->', len(body.T))
    # atlas: body in the left two thirds, cloth in the right third
    low = rewrap(lowm, 1024, 4); W, H = 1536, 1024; body.UC = body.UC * np.array([1024 / W, 1.]); low.UC = low.UC * np.array([512 / W, 1.]) + np.array([1024 / W, 0]); A = merge(body, low); tx = Texels(low.V, low.N, low.T, low.UC, (W, H)); p, n = project(tx, hi, .05); occ = merge(body, hi); ao_ = np.clip(rays.ao(rays.BVH(occ.V, occ.T), p, n, .45, 40, .003) * 1.15, 0, 1)
    base, nrm, orm = [np.asarray(Image.fromarray((tex[i].clip(0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS), np.float32) / 255 for i in range(3)]; stone = np.percentile(base.reshape(-1, 3), 72, 0); weave = lambda q: fbm(q, 9, 4) * .004 + ridged(q, 30, 3) * .0012 + fbm(q, 85, 2) * .0007; n = bump(p, n, weave, .004); L = (.92 + .05 * fbm(p, 3, 4) + .10 * fbm(p, 45, 3)) * mix(.50, 1.05, ao_) * (1 - .10 * ss(.70, .85, ridged(p, 5, 4, 3.))); col = stone * L[:, None] * C3(1.0, .985, .965)
    out = {}
    for key, a, b in (('base', base, col), ('nrm', nrm, None), ('orm', orm, np.stack([ao_, np.full(len(p), .86), np.zeros(len(p))], 1))): pic = tx.tangent(n) if key == 'nrm' else tx.put(b); pic[:, :1024] = a; out[key] = pic
    V = A.V; x, y, z = V.T; nb = len(body.V); dr = np.zeros(len(V)); dr[nb:] = 1; head = ss(2.22, 2.36, y + .3 * (z > 0) * 0) * (x < .36); arm = np.maximum(ss(.36, .5, x) * (y > 1.95), 0); base_ = ss(.215, .185, y) * (1 - dr); used = np.zeros(len(V), bool); used[A.T] = True; A.N[~used] = [0, 1, 0]
    at = {'_MASK': stack(base_, dr, head, arm), '_AUX': stack(ss(.12, .03, A.thick(.3)), np.clip(A.open(.8) * 1.15, 0, 1), lobe(V, 1.5, 7.), np.clip(y / 3, 0, 1))}; w = np.zeros(len(V)); w[nb:] = .35; w = np.maximum(w, head * .5); return A, out, at, {'keep': w}

# ---------- geometry without pictures: painted here from position, normal, curvature and noise, after the concept pictures
def finish(tx, base, n, rough, ao_, em, metal=0.): return {'base': tx.put(base * mix(.55, 1.04, ao_)[:, None]), 'nrm': tx.tangent(n), 'orm': tx.put(np.stack([ao_, rough, np.zeros(len(rough)) + metal], 1)), 'emi': tx.put(em)}

@far
def anemone(m, tex, c):
    V, N = m.V, m.N; x, y, z = V.T; r = np.hypot(x, z); th = m.thick(.4); H = V[:, 1].max(); core = (th > .16) | ((r < .66) & (y > .74 * H)) | (y < .40 * H); tent = m.smooth((~core).astype(float), 2); g = m.geo(core); tip = np.clip(g / np.percentile(g[~core], 96), 0, 1); disc = m.smooth(((r < .735) & (N[:, 1] > .25) & (y > .80 * H) & core).astype(float), 2); body = np.clip(1 - tent - disc, 0, 1); tent = np.clip(tent * 1.4, 0, 1) * (1 - disc)
    low = Mesh(*decimate(m, 9600, np.clip(tent * .4 + .2, 0, 1))[:3], np.zeros((1, 3, 2))); low = rewrap(low, 1024); tx = Texels(low.V, low.N, low.T, low.UC, 2048); p, n = project(tx, m, .05); j = cKDTree(V).query(p, k=3); w = 1 / (j[0] + 1e-4); w /= w.sum(1, keepdims=True); f = lambda q: (q[j[1]] * w).sum(1); D, Tn, Tp = f(disc), f(tent), f(tip); B = np.clip(1 - D - Tn, 0, 1); R = np.hypot(p[:, 0], p[:, 2]); a = np.arctan2(p[:, 2], p[:, 0]); ao_ = np.clip(rays.ao(m.bvh, p, n, .5, 48, .004) * 1.2, 0, 1)
    pet = np.cos(a * 21 + .8 * fbm(p, 2, 2)); groove = ss(.75, 1., pet) * ss(.05, .35, R); iri = fbm(p, 3.2, 3)[:, None]; fold_ = ss(.0, .5, 1 - ao_)
    cd = mix(C3(.93, .70, .74), C3(.97, .87, .87), ss(-.3, .5, fbm(p, 6, 3) + .5 * pet)[:, None]); cd = mix(cd, C3(.84, .80, .93), .45 * ss(.0, .5, iri)); cd = mix(cd, C3(.93, .86, .74), .35 * ss(.05, -.5, iri)); cd = mix(cd, C3(.78, .36, .47), (groove * .62 + .45 * ss(.22, .0, R) + .5 * ss(.66, .76, R))[:, None].clip(0, .9))
    band = .5 + .5 * np.cos(Tp * 34 + 2 * fbm(p, 8, 2)); ct = mix(C3(.10, .30, .33), C3(.20, .60, .58), ss(.0, .5, Tp)[:, None]); ct = mix(ct, C3(.45, .80, .74), (.35 * band * ss(.2, .6, Tp) + .3 * ss(.2, .9, n[:, 1]))[:, None]); ct = mix(ct, C3(.99, .80, .42), ss(.70, .90, Tp)[:, None])
    rib = np.abs(np.sin(a * 13 + .5 * fbm(p, 1.5, 2))) ** .6; mo = fbm(p, 4.5, 4); cb = mix(C3(.27, .33, .30), C3(.52, .58, .50), ss(-.4, .5, mo + .3 * rib)[:, None]); cb = mix(cb, C3(.55, .33, .41), (.75 * ss(.0, .5, fbm(p, 2.6, 4, 9.) + .3 * (1 - rib)))[:, None]); cb = mix(cb, C3(.66, .74, .66), (.6 * ss(.52, .30, worley(p, 15.)[:, 0]) * ss(-.1, .4, fbm(p, 3, 2, 4.)))[:, None]); cb = mix(cb, C3(.18, .20, .19), ss(.25, .0, p[:, 1])[:, None] * .7); cb = mix(cb, C3(.80, .50, .56), (ss(.66, .80, p[:, 1]) * .7)[:, None])
    col = cd * D[:, None] + ct * Tn[:, None] + cb * B[:, None]; col /= (D + Tn + B)[:, None]
    def h(q): R_ = np.hypot(q[:, 0], q[:, 2]); a_ = np.arctan2(q[:, 2], q[:, 0]); return fbm(q, 7, 4) * .010 + fbm(q, 42, 3) * .0018 - ss(.55, .25, worley(q, 15.)[:, 0]) * -.0045 * B - ss(.8, 1., np.cos(a_ * 21 + .8 * fbm(q, 2, 2))) * .012 * D * ss(.05, .3, R_) + np.cos(a_ * 90 + 3 * fbm(q, 5, 2)) * .0012 * D
    n = bump(p, n, h, .004); em = (ss(.66, .95, Tp) * Tn)[:, None] * C3(1., .66, .22) * .85 + (Tn * band * ss(.15, .5, Tp) * (1 - ss(.66, .9, Tp)))[:, None] * C3(.10, .85, .78) * .28 + (D * (.10 + .5 * ss(.24, .0, R) + .22 * groove))[:, None] * C3(1., .34, .46) * .75 + (B * ss(.30, .12, worley(p, 15.)[:, 0]) * ss(.0, .4, fbm(p, 3, 2, 4.)))[:, None] * C3(.25, .9, .75) * .35
    t = finish(tx, col, n, np.clip(.30 + .10 * mo - .08 * D + .1 * B, .16, .6), ao_, em); k = near(m, low.V, low.N, .05); phase = sdf_hash(np.round(np.arctan2(V[:, 2], V[:, 0]) * 32 / (2 * np.pi)) + (y > .72 * H) * 40); return low, t, {'_MASK': stack(disc, tent, tip, body)[k], '_AUX': stack(ss(.22, .06, th), np.clip(m.open(.6) * 1.15, 0, 1), phase, 0.)[k]}, {'info': {'top': round(float(np.median(y[(r < .5) & (N[:, 1] > .7)])), 3), 'discRadius': .73}}

def gem(cx=0., cy=2.47, w=.90, hh=.98, dz=.56, n=26): # a cut amber heart: girdle, two staggered crowns and a table on both sides, every facet flat. returns vertices, normals, tris, facet ids
    t = (np.arange(n * 40) + .5) / (n * 40) * 2 * np.pi; X_ = 16 * np.sin(t) ** 3; Y_ = 13 * np.cos(t) - 4.6 * np.cos(2 * t) - 1.8 * np.cos(3 * t) - .9 * np.cos(4 * t); X_ = X_ / np.abs(X_).max(); Y_ = (Y_ - Y_.min()) / np.ptp(Y_) * 2 - 1; c = np.stack([X_ * w, Y_ * hh], 1); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[c, c[:1]], axis=0), axis=1))]
    def ring(k, sc, z, off): u = ((np.arange(k) + off) / k * L[-1]) % L[-1]; q = np.stack([np.interp(u, L, np.r_[c[:, i], c[0, i]]) for i in (0, 1)], 1); m_ = np.array([0, .10]); return np.c_[(q - m_) * sc + m_, np.full(k, z)]
    P, T, I = [], [], []; f = 0
    def face(*q):
        nonlocal f
        for i in range(1, len(q) - 1): T.append((len(P), len(P) + 1, len(P) + 2)); P.extend((q[0], q[i], q[i + 1])); I.extend([f] * 3)
        f += 1
    for s in (1, -1):
        r0 = ring(n, 1., .07 * s, 0.); r1 = ring(n, .90, .30 * s * dz / .56, .5); r2 = ring(n // 2, .70, .46 * s * dz / .56, .5); mid = np.array([0, .06, dz * s]); r3 = ring(n // 2, .46, dz * s, 0.)
        for i in range(n): j = (i + 1) % n; face(r0[i], r0[j], r1[i]); face(r1[i], r0[j], r1[j])
        h = n // 2
        for i in range(h): j = (i + 1) % h; a, b, d = r1[2 * i % n], r1[(2 * i + 1) % n], r1[(2 * i + 2) % n]; face(a, b, r2[i]); face(b, d, r2[i]) if 0 else face(b, r2[j], r2[i]); face(b, d, r2[j]) if 0 else None
        for i in range(h): j = (i + 1) % h; b, d = r1[(2 * i + 1) % n], r1[(2 * i + 2) % n]; face(b, d, r2[j]); face(r2[i], r2[j], r3[j])
        for i in range(h): j = (i + 1) % h; face(r3[i], r2[i], r3[j]); T.append((len(P), len(P) + 1, len(P) + 2)); P.extend((r3[i], r3[j], mid)); I.extend([9000 + (s > 0)] * 3)
    r0, r9 = ring(n, 1., .07, 0.), ring(n, 1., -.07, 0.)
    for i in range(n): j = (i + 1) % n; face(r0[i], r0[j], r9[j], r9[i])
    P, T, I = np.array(P), np.array(T), np.array(I); q = P[T]; N = unit(np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0])); flip = (N * (q.mean(1) * np.array([.6, .6, 1.5]))).sum(1) < 0; T[flip] = T[flip][:, ::-1]; N[flip] *= -1; VN = np.zeros_like(P); VN[T.reshape(-1)] = np.repeat(N, 3, 0); return P + np.array([cx, cy, 0]), VN, T, I
def tube(path, r, k=5): # a closed thin tube along a path, a small bead at both ends
    n = len(path); d = unit(np.gradient(path, axis=0)); a = unit(np.cross(d, [.31, .9, .27])); b = np.cross(d, a); an = np.arange(k) / k * 2 * np.pi; rr = np.full(n, r); rr[[0, -1]] = r * .4; rr[[1, 2, -2, -3]] = r * 2.1; dirs = np.cos(an)[None, :, None] * a[:, None] + np.sin(an)[None, :, None] * b[:, None]; V = (path[:, None] + dirs * rr[:, None, None]).reshape(-1, 3); T = []
    for i in range(n - 1):
        for j in range(k): j2 = (j + 1) % k; T += [(i * k + j, i * k + j2, (i + 1) * k + j2), (i * k + j, (i + 1) * k + j2, (i + 1) * k + j)]
    return V, dirs.reshape(-1, 3), np.array(T)

@far
def heart(m, tex, c):
    from scipy.ndimage import distance_transform_edt as edt, gaussian_filter
    h = .0175; D, lo, h, O = volume(m, h, .12); g = np.stack(np.meshgrid(*[lo[i] + np.arange(D.shape[i]) * h for i in range(3)], indexing='ij'), -1); y = g[..., 1]; op = lambda a, r: edt(~(edt(a) * h > r)) * h - r # opening of a solid as a distance field
    ax_ = np.stack([np.abs(g[..., 0]), y, np.abs(g[..., 2])], -1); a0, a1 = np.array([.38, 1.62, .25]), np.array([.93, 1.95, .36]); u_ = np.clip(((ax_ - a0) @ (a1 - a0)) / ((a1 - a0) @ (a1 - a0)), 0, 1); O &= np.linalg.norm(ax_ - a0 - u_[..., None] * (a1 - a0), axis=-1) > .235 - .105 * u_; rr_ = np.hypot(g[..., 0], g[..., 2]); O &= ~((rr_ < .66) & (y > 1.47 + .24 * rr_ ** 2) & (y < 2.)); body = op(O, .034); cr = op(O & (y > 1.40), .27); cr = np.where(y > 1.40, cr, .5); f = np.maximum(body, .055 - cr); f = np.where(y < 1.25, np.where(O, -1, 1) * h, f); f = gaussian_filter(np.clip(f, -.08, .08).astype(np.float32), .9); hi = iso(f, lo, h); v, t = sdf.islands(hi.V, hi.T, .1); hi = Mesh(v, X.smooth_normals(v, t), t, np.zeros((len(t), 3, 2)))
    lv, lt = sdf.decimate(v, t, 10500); LB = Mesh(lv, X.smooth_normals(lv, lt), lt, np.zeros((len(lt), 3, 2))); gv, gn, gt, gi = gem(); G = Mesh(gv, gn, gt, np.zeros((len(gt), 3, 2)))
    # gold threads from the girdle of the gem to the inside of the petals
    rng = np.random.default_rng(7); tv = []; pid_t = []
    for k in range(6):
        az = np.radians(60 * k); made = 0
        for tr in range(60):
            if made == 4: break
            yy = [2.05, 2.75, 2.45, 2.95][made] + rng.uniform(-.12, .12) - (.35 if k in (1, 2) else 0); a = az + rng.uniform(-.28, .28); o = np.array([math.cos(a) * 1.6, yy, math.sin(a) * 1.6]); d = unit(np.array([[0, yy - rng.uniform(0, .15), 0]]) - o)[0]; dd, kk = G.bvh.trace(o[None], d[None])
            if kk[0] < 0: continue
            s0 = o + d * dd[0]; b = a + rng.uniform(-.24, .24); e = unit(np.array([[math.cos(b), rng.uniform(-.35, .55) - .1, math.sin(b)]]))[0]; d1, k1 = hi.bvh.trace((s0 + e * .02)[None], e[None])
            if k1[0] < 0 or not .22 < d1[0] < 1.15 or (hi.N[hi.T[k1[0], 0]] @ e) > -.25: continue
            s1 = s0 + e * (d1[0] + .015); u = np.r_[0, .012, .03, .05, .2, .4, .6, .8, .95, .97, .988, 1][:, None]; path = s0 * (1 - u) + s1 * u; path[:, 1] -= .10 * d1[0] * (4 * u * (1 - u))[:, 0]; tv.append(tube(path, .0125)); pid_t.append(k); made += 1
    TH = [Mesh(a, b, t_, np.zeros((len(t_), 3, 2))) for a, b, t_ in tv]; print('[heart] threads', len(TH), 'gem', len(gt)); A = merge(LB, G, *TH); part = np.r_[np.zeros(len(LB.V)), np.ones(len(gv)), np.full(sum(len(q.V) for q in TH), 2.)]; fac = np.r_[np.zeros(len(LB.V)), gi, np.zeros(sum(len(q.V) for q in TH))]; tid = np.r_[np.zeros(len(LB.V) + len(gv)), np.repeat(pid_t, [len(q.V) for q in TH])]; ut = np.r_[np.zeros(len(LB.V) + len(gv)), np.tile(np.repeat(np.r_[0, .012, .03, .05, .2, .4, .6, .8, .95, .97, .988, 1], 5), len(TH))]
    vm, ix, uv = sdf.unwrap(A.V, A.T, A.N, 2048, 3); L = Mesh(A.V, A.N, vm[ix], uv[ix]); tx = Texels(L.V, L.N, L.T, L.UC, 2048); tp = part[tx.t[:, 0]]; is_b, is_g, is_t = tp == 0, tp == 1, tp == 2
    p, n = tx.P.copy(), tx.N.copy(); q, k = project(tx, hi, .06); p[is_b], n[is_b] = q[is_b], k[is_b]; occ = merge(hi, G); ao_ = np.ones(len(p)); ao_[is_b] = np.clip(rays.ao(rays.BVH(occ.V, occ.T), p[is_b], n[is_b], .7, 40, .004) * 1.25, 0, 1)
    r = np.hypot(p[:, 0], p[:, 2]); foot = ss(1.36, 1.20, p[:, 1] + .05 * fbm(p, 4, 2)) * ss(1.05, .85, r * (p[:, 1] > 1.) ); az = np.arctan2(p[:, 2], p[:, 0]); kk = np.round(az / (np.pi / 3)); across = (az - kk * np.pi / 3) * r; along = np.clip((p[:, 1] - 1.15) / 2.6, 0, 1); inside = ss(.1, .6, -(n[:, 0] * p[:, 0] + n[:, 2] * p[:, 2]) / (r + 1e-3) + .5 * n[:, 1])
    pc = np.stack([across * (1 - .35 * along), along * .7, kk * 3.1], 1); streak = fbm(pc * [1, .35, 1], 9, 4); bone = mix(C3(.74, .67, .56), C3(.93, .89, .81), ss(-.45, .35, streak + .4 * fbm(p, 2.4, 3))[:, None]); bone = mix(bone, C3(.60, .47, .33), (.55 * ss(.62, .85, ridged(pc * [1, .3, 1], 7, 4, 2.)))[:, None]); bone = mix(bone, C3(.95, .72, .44), (inside * ss(.75, .1, along) * .35)[:, None])
    vein = ss(.86, .97, ridged(pc * [1, .55, 1], 4.2, 3, 5.)) * inside * ss(.95, .5, along); bone = mix(bone, C3(.86, .58, .20), vein[:, None] * .8)
    tw = p.copy(); ta = p[:, 1] * 1.1; tw[:, 0], tw[:, 2] = p[:, 0] * np.cos(ta) - p[:, 2] * np.sin(ta), p[:, 0] * np.sin(ta) + p[:, 2] * np.cos(ta); gr = ridged(tw * [1, .28, 1], 11, 4); wood = mix(C3(.24, .17, .12), C3(.60, .50, .39), ss(.25, .8, gr + .2 * fbm(p, 3, 3))[:, None]); col = mix(bone, wood, foot[:, None])
    def hb(q): f_ = ridged(np.stack([q[:, 0] * np.cos(q[:, 1] * 1.1) - q[:, 2] * np.sin(q[:, 1] * 1.1), q[:, 1] * .28, q[:, 0] * np.sin(q[:, 1] * 1.1) + q[:, 2] * np.cos(q[:, 1] * 1.1)], 1), 11, 4) * .022 * foot; a_ = np.arctan2(q[:, 2], q[:, 0]); r_ = np.hypot(q[:, 0], q[:, 2]); z_ = np.clip((q[:, 1] - 1.15) / 2.6, 0, 1); w_ = np.stack([(a_ - kk * np.pi / 3) * r_ * (1 - .35 * z_), z_ * .7 * .4, kk * 3.1], 1); return f_ + (fbm(w_, 9, 4) * .014 + ridged(w_, 26, 2) * .0022) * (1 - foot) + fbm(q, 45, 2) * .0014
    nb = bump(p, n, hb, .004); n = np.where(is_b[:, None], nb, n); rough = mix(.46 + .12 * streak, .82, foot); em = (vein * (1 - foot))[:, None] * C3(1., .62, .20) * .55
    # the gem: shards of light behind every facet, brown at the rim and honey in the middle
    gc = np.array([0, 2.47, 0]); fid = fac[tx.t[:, 0]]; hs = lambda s_: np.stack([sdf_hash(fid * 1.7 + s_ + i) - .5 for i in range(3)], 1); e = p - gc; lit = 0
    for i, (dep, fr, wt) in enumerate(((.16, 3.0, .42), (.34, 5.2, .34), (.05, 8.5, .24))): w_ = worley(e * (1 - .25 * i) - tx.N * dep + hs(i * 9.) * .7, fr); lit = lit + wt * (.62 * w_[:, 2] + .38 * ss(0, .9, (e * unit(hs(i * 5. + 40))).sum(1) * 2.2 + .5 * sdf_hash(fid + i) + .3)) 
    rad = np.sqrt((e[:, 0] / .92) ** 2 + ((e[:, 1] - .02) / 1.0) ** 2); core_ = ss(1.02, .10, rad); lit = np.clip((lit - .22) * 1.55, 0, 1); val = np.clip(.10 + .62 * lit + .42 * core_ - .12, 0, 1); amber = mix(mix(C3(.20, .060, .008), C3(.84, .42, .05), ss(.03, .46, val)[:, None]), C3(1., .84, .42), ss(.46, .96, val)[:, None])
    col = np.where(is_g[:, None], amber, col); gem_e = amber * (.10 + .62 * ss(.25, .95, val) + .20 * core_)[:, None]; em = np.where(is_g[:, None], gem_e, em); rough = np.where(is_g, .10 + .06 * lit, rough); au = tx.field(ut); col = np.where(is_t[:, None], C3(.98, .72, .28), col); em = np.where(is_t[:, None], C3(1., .60, .18) * (.30 + .5 * ss(.35, .0, au))[:, None], em); rough = np.where(is_t, .30, rough); n = np.where(is_b[:, None], n, tx.N); t = finish(tx, col, n, rough, ao_, em); o = t['orm']
    V = L.V; R_ = np.hypot(V[:, 0], V[:, 2]); al = np.clip((V[:, 1] - 1.2) / 2.4, 0, 1); ib = part == 0; fv = ss(1.34, 1.18, V[:, 1]) * ib; pet = np.where(ib, al * (1 - fv), np.where(part == 2, al * ut, 0)); pid = np.where(ib, np.round(np.arctan2(V[:, 2], V[:, 0]) / (np.pi / 3)) % 6, tid); w = np.zeros(len(V)); w[part == 1] = 1; w[part == 2] = .15; fresh = Mesh(V, L.N, L.T, L.UC)
    return L, t, {'_MASK': stack(part == 1, pet, part == 2, fv), '_AUX': stack(np.where(part == 1, 1, ss(.16, .05, fresh.thick(.4)) * (1 - fv)), np.clip(fresh.open(1.) * 1.15, 0, 1), (pid + .5) / 6 * (part != 1) , np.where(part == 1, sdf_hash(fac), ut))}, {'keep': w, 'skip': part == 2, 'info': {'crystal': {'center': [0, 2.47, 0], 'half': [.90, .98, .56]}, 'petals': 6, 'threads': len(TH)}}
