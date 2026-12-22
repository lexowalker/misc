"""Detail levels for the plants: raw AI meshes -> game/assets/models/flora_lods.glb (geometry only, textures come from <name>.glb).
  python flora_lods.py [--out=dir] [--raw=dir]          run after process.py whenever tree, mushroom, boulder, bulbs or fan changed (run.sh does it)
Tree and mushroom are measured and rebuilt as clean surfaces with fresh UVs (flora_mesh.py), and <name>.glb is rewritten with the textures that belong to them.
Boulder, bulbs and fan are decimated. Every vertex also stores where it lies on the surface of the next level (_MORPH, _MNRM): the game slides it there before it
swaps the mesh, so no swap is ever visible."""
import json, os, struct, sys
import numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial.transform import Rotation as Q
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import config, process as X

# tree and mushroom are rebuilt as clean swept surfaces, see flora_mesh.py. The others are decimated to `tris`, or cut from the outline (card)
SPEC = {
    # dens = rows per metre, sides = (min, max, per root of the radius), thin and reach = smallest limb, low = the same for the roots, trunk = (dens, sides)
    'tree': dict(sweep=[
        dict(dens=1.7, sides=(4, 16, 16), thin=.041, reach=.7, low=dict(dens=2.1, sides=(5, 14, 20), thin=.041, reach=.5), trunk=(3.6, 44)),
        dict(dens=1.15, sides=(4, 11, 11), thin=.055, reach=1.2, low=dict(dens=1.4, sides=(5, 10, 15), thin=.055, reach=1.0), trunk=(2.4, 28)),
        dict(dens=.9, sides=(3, 8, 8), thin=.07, reach=1.8, low=dict(dens=.95, sides=(4, 7, 10), thin=.07, reach=2.2), trunk=(1.5, 16)),
        dict(dens=.6, sides=(3, 6, 6), thin=.11, reach=2.4, trunk=(.9, 10)),
        dict(dens=.55, sides=(3, 4, 4), thin=.17, reach=3.2, trunk=(.7, 6), alone=True)], shadow=True),
    # rim = columns of cap and gills, top and under = rows, stem = (dens, sides), roots = (dens, sides, thin, reach)
    'mushroom': dict(sweep=[
        dict(rim=112, top=22, under=10, stem=(2.6, 28), roots=(1.6, 9, .04, 1.)),
        dict(rim=72, top=12, under=6, stem=(1.7, 16), roots=(1.0, 6, .06, 2.)),
        dict(rim=48, top=[0, .13, .27, .42, .57, .72, .86, 1], under=3, stem=(1.0, 10), roots=(.6, 4, .09, 3.)),
        dict(rim=32, top=[0, .20, .48, .80, 1], under=2, stem=(.6, 6)),
        dict(rim=18, top=[0, .34, .80, 1], under=1, stem=(.3, 4))]),
    'boulder': dict(levels=[dict(tris=3600), dict(tris=900), dict(tris=220)]),
    'bulbs': dict(levels=[dict(tris=3600), dict(tris=900), dict(tris=220)]),
    'fan': dict(levels=[dict(tris=4600), dict(card=(.018, .075)), dict(card=(.038, .15))]), # leafy and flat: lower levels are cut from the outline, collapsing would melt the leaves
}

def edges(T): return np.sort(np.r_[T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1)

def decimate(P, T, UC, target):
    """Blender collapse"""
    if len(T) <= target: return P, T, UC
    import bpy
    me = bpy.data.meshes.new('m'); me.from_pydata(P, [], T.tolist()); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', UC.reshape(-1)); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); m = ob.modifiers.new('d', 'DECIMATE'); m.use_collapse_triangulate = True
    ratio = target / len(T)
    for _ in range(4): # until the count fits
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

def sweep(name, raw, out_dir):
    """tree and mushroom: clean grids for every level. Also replaces <name>.glb: its textures are what the levels use (bark tile, mushroom atlas), its mesh is the fallback"""
    import flora_mesh as M, glb; from PIL import Image
    S = SPEC[name]; P, T, UC = load(name, raw); e = edges(T); nc, lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(len(P),) * 2)); ok = lab[T[:, 0]] == np.bincount(lab[T[:, 0]]).argmax(); T, UC = T[ok], UC[ok] # without floating crumbs
    c = config.get(name); r, _ = X.plain(f'{raw}/{name}.glb'); m = r.j['materials'][0]; p = m['pbrMetallicRoughness']; im = [np.asarray(X.texture(r, t).resize((2048, 2048), Image.LANCZOS), np.float32) / 255 for t in (p['baseColorTexture'], m['normalTexture'], p['metallicRoughnessTexture'])]; I = lambda a, n: Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8)).resize((n, n), Image.LANCZOS)
    if name == 'tree':
        ms = M.tree(P, T, UC, np.asarray(X.grade(im[0], None, np.zeros((8, 8), np.float32), c)), S['sweep']); a, n, h = M.bark(1024); n[..., 1] = 1 - n[..., 1]; tex = {'base': I(a, 1024), 'nrm': I(n, 1024)}
    else:
        g, _ = X.emissive(im[0], None, c); g = np.asarray(Image.fromarray(g.astype(np.float32)).resize((2048, 2048), Image.BICUBIC)); ms, (a, n, o) = M.mushroom(P, T, UC, (*im, g), S['sweep'], 2048); tex = {'base': I(a, 2048), 'nrm': I(n, 2048), 'orm': I(o, 1024)}
    f = ms[1]; glb.write(f'{out_dir}/{name}.glb', {k: f[k] for k in ('pos', 'nrm', 'uv', 'idx')}, tex, name=name, quality=82); nl = len(ms) - bool(S.get('shadow')); out = [(f'{name}_{i}' if i < nl else f'{name}_s', m) for i, m in enumerate(ms)]
    print(f'[{name}] ' + ' '.join(f"{a}:{len(m['idx'])}t/{len(m['pos'])}v" for a, m in out) + f" | {name}.glb {os.path.getsize(f'{out_dir}/{name}.glb') / 1e6:.2f} MB", flush=True); return out

def model(name, raw, out_dir):
    S = SPEC[name]
    if 'sweep' in S: return sweep(name, raw, out_dir)
    P, T, UC = load(name, raw); raws = []; out = []
    for L in S['levels']:
        if 'card' in L: p, t, u = card(P, T, UC, *L['card']); raws.append((p, X.smooth_normals(p, t), t, u)); continue
        p, t, u = decimate(P, T, UC, L['tris']); raws.append((p, X.smooth_normals(p, t), t, u))
    for i, (p, n, t, u) in enumerate(raws):
        nx = raws[i + 1][:3] if i + 1 < len(raws) else None; d, mn = morph(p, n, nx); m = X.split(p, n, t, u, None); k = np.c_[t.reshape(-1), np.round(u.reshape(-1, 2) * 16384).astype(np.int64)]; _, ix = np.unique(k, axis=0, return_index=True); v = t.reshape(-1)[ix]; m['mor'], m['mnr'] = d[v], mn[v]; out.append((f'{name}_{i}', m))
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
        if 'col' in m: at['COLOR_0'] = acc(np.c_[np.round(m['col'].clip(0, 1) * 255), np.full(len(m['col']), 255)].astype(np.uint8), 5121, 'VEC4', True, stride=4)
        ix = acc(m['idx'].reshape(-1).astype(np.uint16 if len(m['pos']) < 65535 else np.uint32), 5123 if len(m['pos']) < 65535 else 5125, 'SCALAR', target=34963); j['meshes'].append({'name': name, 'extras': {'morph': g}, 'primitives': [{'attributes': at, 'indices': ix}]}); j['scenes'][0]['nodes'].append(len(j['nodes'])); j['nodes'].append({'name': name, 'mesh': len(j['meshes']) - 1, 'scale': [s, s, s]})
    while len(buf) % 4: buf.append(0)
    j['accessors'], j['bufferViews'], j['buffers'] = accs, views, [{'byteLength': len(buf)}]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(buf))); f.write(struct.pack('<I4s', len(js), b'JSON') + js); f.write(struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
    print(path, round(os.path.getsize(path) / 1e6, 2), 'MB')

if __name__ == '__main__':
    o = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--')); raw = o.get('raw') or os.path.join(HERE, '../../assets-src/raw'); out = o.get('out') or os.path.join(HERE, '../../game/assets/models')
    if all(os.path.exists(f'{raw}/{n}.glb') for n in SPEC): write(f'{out}/flora_lods.glb', [m for n in SPEC for m in model(n, raw, out)])
    else: print('flora_lods: raw files missing, kept as it is')
