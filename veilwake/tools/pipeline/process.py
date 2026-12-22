"""raw AI GLB -> game GLB.  python process.py name [name...] [--raw=dir] [--out=dir] [--debug=dir]
Steps: read (draco goes through Blender first) -> join -> orient -> weld -> decimate -> scale and origin -> grade albedo, derive emissive -> WebP GLB.
A rig is carried over with bones renamed to mixamorigXxx and rebuilt with unit scale, so game units are metres everywhere."""
import io, os, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, grey_dilation
from scipy.spatial.transform import Rotation as Q
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import glb, config
from glb import Reader, pullpush
from rig import from_gltf, node_globals, skeleton, Rig

# ---------- reading
def plain(path):
    """decode draco or meshopt through Blender when the numpy reader cannot"""
    r = Reader(path); ext = set(r.j.get('extensionsRequired', [])); bad = ext & {'KHR_draco_mesh_compression', 'EXT_meshopt_compression'}
    if not bad: return r, path
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=path); p = path[:-4] + '.plain.glb'; bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', export_yup=True, export_draco_mesh_compression_enable=False); return Reader(p), p

def image(r, i):
    im = r.j['images'][i]; v = r.j['bufferViews'][im['bufferView']]; o = v.get('byteOffset', 0); return Image.open(io.BytesIO(r.bin[o:o + v['byteLength']]))
def texture(r, t):
    if t is None: return None
    q = r.j['textures'][t['index']]; s = q.get('extensions', {}).get('EXT_texture_webp', {}).get('source', q.get('source')); return image(r, s).convert('RGB')

def gather(r):
    """join every primitive in world space. several materials are packed side by side in an atlas"""
    G = node_globals(r, {}); P, N, U, T, J, W, M = [], [], [], [], [], [], []; o = 0; mats = []
    for i, n in enumerate(r.j['nodes']):
        if 'mesh' not in n: continue
        X = np.eye(4) if 'skin' in n else G[i]
        for p in r.j['meshes'][n['mesh']]['primitives']:
            if p.get('mode', 4) != 4: continue
            a = p['attributes']; v = r.acc(a['POSITION']).astype(float); v = v @ X[:3, :3].T + X[:3, 3]; idx = r.acc(p['indices']).reshape(-1, 3).astype(int) if 'indices' in p else np.arange(len(v)).reshape(-1, 3)
            if np.linalg.det(X[:3, :3]) < 0: idx = idx[:, ::-1]
            m = p.get('material', -1); mats += [m] if m not in mats else []
            P.append(v); U.append(r.acc(a['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in a else np.zeros((len(v), 2))); T.append(idx + o); M.append(np.full(len(v), mats.index(m))); o += len(v)
            if 'JOINTS_0' in a: J.append(r.acc(a['JOINTS_0']).astype(int)); W.append(r.acc(a['WEIGHTS_0']).astype(float))
            elif 'skin' in n or J: J.append(np.zeros((len(v), 4), int)); W.append(np.tile([1., 0, 0, 0], (len(v), 1)))
    P, U, T, M = map(np.concatenate, (P, U, T, M)); return P, U, T, (np.concatenate(J), np.concatenate(W)) if J else None, M, mats

def materials(r, U, M, mats, size):
    """returns base, normal, orm (AO from the occlusion map when it is separate), emissive as float arrays plus the uv in the atlas"""
    out = []; mm = r.j.get('materials', [{}])
    for m in mats:
        d = mm[m] if m >= 0 else {}; p = d.get('pbrMetallicRoughness', {}); f = np.array(p.get('baseColorFactor', [1, 1, 1, 1])[:3]); b = texture(r, p.get('baseColorTexture')); n = texture(r, d.get('normalTexture')); mr = texture(r, p.get('metallicRoughnessTexture')); ao = texture(r, d.get('occlusionTexture')); e = texture(r, d.get('emissiveTexture')); ef = np.array(d.get('emissiveFactor', [0, 0, 0]))
        A = lambda im, s, c: np.asarray(im.resize((s, s), Image.LANCZOS), np.float32) / 255 if im else np.tile(np.array(c, np.float32), (s, s, 1)); s = size
        base = A(b, s, (1, 1, 1)) * np.where(f <= .0031308, f * 12.92, 1.055 * np.maximum(f, 1e-6) ** (1 / 2.4) - .055).astype(np.float32); nr = A(n, s, (.5, .5, 1)); o = A(mr, s, (1, 1, 1)); o = np.dstack([A(ao, s, (1, 1, 1))[..., 0] if ao else np.ones((s, s), np.float32), o[..., 1] * p.get('roughnessFactor', 1), o[..., 2] * p.get('metallicFactor', 1) if mr else np.zeros((s, s), np.float32)]); em = A(e, s, (1, 1, 1)) * ef if (e or ef.any()) else np.zeros((s, s, 3), np.float32); out.append((base, nr, o, em.astype(np.float32)))
    if len(out) == 1: return [*out[0]], U % 1.0 if (U.min() < -.01 or U.max() > 1.01) and np.ptp(U) < 1.001 else U
    k = int(np.ceil(np.sqrt(len(out)))); s = size // k; res = []
    for c in range(4):
        a = np.zeros((size, size, 3), np.float32)
        for i, q in enumerate(out): y, x = divmod(i, k); a[y * s:y * s + s, x * s:x * s + s] = np.asarray(Image.fromarray((q[c].clip(0, 1) * 255).astype(np.uint8)).resize((s, s), Image.LANCZOS), np.float32) / 255
        res.append(a)
    y, x = np.divmod(M, k); return res, (np.clip(U % 1.0, .002, .998) + np.stack([x, y], 1)) / k * (s * k / size)

# ---------- geometry
def weld(P, U, T, JW):
    """merge duplicated vertices: q groups by position only (for topology), UVs stay per corner"""
    e = np.ptp(P, 0).max() * 1e-5; _, i, inv = np.unique(np.round(P / e).astype(np.int64), axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); t = inv[T]; ok = (t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); return P[i], t[ok], U[T[ok]], (JW[0][i], JW[1][i]) if JW else None

def reduce(P, T, UC, JW, target, keep, nb):
    """collapse decimation in Blender; UVs are corner data so seams survive, skin weights ride along as vertex groups"""
    import bpy
    if len(T) > target:
        me = bpy.data.meshes.new('m'); me.from_pydata(P, [], T.tolist()); uv = me.uv_layers.new(name='uv'); uv.data.foreach_set('uv', UC.reshape(-1)); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob)
        if JW:
            for b in range(nb): ob.vertex_groups.new(name=f'b{b}')
            for k in range(4):
                for b in range(nb):
                    ix = np.flatnonzero((JW[0][:, k] == b) & (JW[1][:, k] > 1e-4))
                    if len(ix):
                        q = np.round(JW[1][ix, k] * 50).astype(int)
                        for w in np.unique(q): ob.vertex_groups[b].add(ix[q == w].tolist(), max(w, 1) / 50, 'ADD')
        m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = target / len(T); m.use_collapse_triangulate = True
        if keep:
            y = (P[:, 1] - P[:, 1].min()) / np.ptp(P[:, 1]); k = np.clip(np.minimum((y - keep[0]) / .04, (keep[1] - y) / .04) + .5, 0, 1) * keep[2]; g = ob.vertex_groups.new(name='keep'); q = np.round(k * 20).astype(int)
            for w in np.unique(q): g.add(np.flatnonzero(q == w).tolist(), .95 - .9 * w / 20, 'REPLACE')
            m.vertex_group = 'keep'; m.vertex_group_factor = 1.
        e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles(); nt = len(e.loop_triangles); V = np.empty(len(e.vertices) * 3, np.float32); e.vertices.foreach_get('co', V); lp = np.empty(nt * 3, np.int32); e.loop_triangles.foreach_get('loops', lp); vt = np.empty(nt * 3, np.int32); e.loop_triangles.foreach_get('vertices', vt); u = np.empty(len(e.loops) * 2, np.float32); e.uv_layers[0].data.foreach_get('uv', u)
        if JW:
            w = np.zeros((len(e.vertices), nb + 1))
            for v in e.vertices:
                for g in v.groups:
                    if g.group < nb: w[v.index, g.group] = g.weight
            j = np.argsort(-w, 1)[:, :4]; JW = (j, np.take_along_axis(w, j, 1)); JW[0][JW[1] <= 0] = 0
        P, T, UC = V.reshape(-1, 3).astype(float), vt.reshape(-1, 3).astype(int), u.reshape(-1, 2)[lp].reshape(-1, 3, 2).astype(float); bpy.data.objects.remove(ob)
    return P, T, UC, JW

def smooth_normals(P, T):
    from sdf import vnormals
    return vnormals(P, T)

def split(P, N, T, UC, JW):
    """corner UVs back to an indexed mesh"""
    k = np.c_[T.reshape(-1), np.round(UC.reshape(-1, 2) * 16384).astype(np.int64)]; _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); v = T.reshape(-1)[i]; m = {'pos': P[v], 'nrm': N[v], 'uv': UC.reshape(-1, 2)[i], 'idx': inv.reshape(-1, 3)}
    if JW: m['joints'], m['weights'] = JW[0][v], np.maximum(JW[1][v], 0)
    return m

def place(P, c, rig):
    """scale (uniform) and offset for the requested size and origin"""
    lo, hi = P.min(0), P.max(0); w, s = c['size']; cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2
    mx, mz = np.median(P[:, 0]), np.median(P[:, 2])
    if w == 'body': k = s / (P[np.hypot(P[:, 0] - mx, P[:, 2] - mz) < .10 * (hi[1] - lo[1])][:, 1].max() - lo[1]) # head height above the body axis, a staff may stick out
    elif w == 'height': k = s / (hi[1] - lo[1])
    elif w == 'span': k = s / (hi[0] - lo[0])
    elif w == 'length': k = s / (hi[2] - lo[2])
    else: a = np.arctan2(P[:, 2] - cz, P[:, 0] - cx); r = np.hypot(P[:, 0] - cx, P[:, 2] - cz); b = ((a + np.pi) / (2 * np.pi) * 24).astype(int) % 24; k = s / np.mean([r[b == i].max() for i in range(24) if (b == i).any()]) # mean rim radius
    if c['origin'] == 'base':
        f = P[P[:, 1] < lo[1] + .06 * (hi[1] - lo[1])]; q = [(f[:, 0].min() + f[:, 0].max()) / 2, (f[:, 2].min() + f[:, 2].max()) / 2] if not rig else [cx, cz]; o = np.array([q[0], lo[1], q[1]])
        if w == 'body': o = np.array([mx, lo[1], mz])
        if rig: h = rig.P[rig.ix['Hips']]; o = np.array([h[0], lo[1], h[2]])
    elif c['origin'] == 'top': # median of the height map seen from above, trees and crystals on top do not matter
        g = np.stack([(P[:, 0] - cx) * k * 8, (P[:, 2] - cz) * k * 8], 1); m = np.hypot(*g.T) < 5.6; q = np.floor(g[m]).astype(int); key = q[:, 0] * 100 + q[:, 1]; y = P[m][:, 1]; o = np.array([cx, np.median([y[key == u].max() for u in np.unique(key)]), cz])
    elif c['origin'] == 'bell': b = P[np.hypot(P[:, 0] - cx, P[:, 2] - cz) > .42 * (hi[0] - lo[0])]; o = np.array([cx, (b[:, 1].min() + hi[1]) / 2, cz])
    else: o = (lo + hi) / 2
    return k, o

# ---------- colour
def oklch(rgb):
    l = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4); M1 = np.array([[.4122214708, .5363325363, .0514459929], [.2119034982, .6806995451, .1073969566], [.0883024619, .2817188376, .6299787005]]); M2 = np.array([[.2104542553, .7936177850, -.0040720468], [1.9779984951, -2.4285922050, .4505937099], [.0259040371, .7827717662, -.8086757660]])
    a = np.cbrt(l @ M1.T) @ M2.T; return a[..., 0], np.hypot(a[..., 1], a[..., 2]), np.degrees(np.arctan2(a[..., 2], a[..., 1])) % 360
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def emissive(base, used, c):
    """mask of texels that read as light: right hue, saturated, bright, and (glowLocal) brighter or more colourful than what surrounds them"""
    S = base.shape[0]; b = np.asarray(Image.fromarray((base.clip(0, 1) * 255).astype(np.uint8)).resize((1024, 1024), Image.LANCZOS), np.float32) / 255 if S > 1024 else base; n = b.shape[0]; L, Cc, H = oklch(b); m = np.zeros_like(L)
    for h, w, cm, lm, g in c['glow']:
        hw = np.ones_like(L) if h is None else ss(w * 1.35, w * .75, np.abs((H - h + 180) % 360 - 180)); m = np.maximum(m, g * hw * ss(cm * .75, cm * 1.35, Cc) * ss(lm - .12, lm + .10, L))
    k = n / 1024; G = lambda x: gaussian_filter(x, 26 * k, mode='wrap'); e = L + 1.6 * Cc; d = e - G(e); m *= 1 - c['glowLocal'] * ss(.10, -.02, d)                                                       # local saliency
    m = grey_dilation(m, size=(3, 3)) * .6 + m * .4; m = gaussian_filter(m, 1.0 * k); m = ss(.07, .55, m) * c['glowGain']
    mx = b.max(2, keepdims=True) + 1e-4; hue = b / mx; col = hue ** 1.5 * (.25 + .75 * np.clip(L[..., None] * 1.15, 0, 1)); core = ss(.80, .97, L)[..., None] * .5; col = col * (1 - core) + core                 # purer colour, white-hot cores
    return m, col * m[..., None]

def grade(base, orm, m, c):
    g, k, s = c['grade']; b = np.clip(base, 0, 1) ** g * k; l = b @ np.array([.2126, .7152, .0722], np.float32); b = l[..., None] + (b - l[..., None]) * s
    M = np.asarray(Image.fromarray(m.astype(np.float32)).resize((b.shape[1], b.shape[0]), Image.BICUBIC))[..., None].clip(0, 1); return np.clip(b * (1 - c['under'] * M), 0, 1)

# ---------- one model
def run(name, raw, out, debug=None):
    import far
    if name in far.FAR: return far.run(name, raw, out, debug)
    c = config.get(name); path = f'{raw}/{name}.glb'
    if not os.path.exists(path): print(f'[{name}] no raw file, skipped'); return False
    r, path = plain(path); P, U, T, JW, M, mats = gather(r); n0 = len(T); rig = None; S, So = c['tex']; R = Q.from_euler('YXZ', [c['yaw'], c['pitch'], c['roll']], degrees=True)
    if JW and r.j.get('skins'): rig, _, inf = from_gltf(path); P = P @ inf['A'].T # skinned meshes live in bind space, turned to face +Z by the joints themselves
    if c['yaw'] or c['pitch'] or c['roll']: P = R.apply(P)
    if rig and (c['yaw'] or c['pitch'] or c['roll']): rig = Rig(rig.names, rig.key, rig.parents, R.apply(rig.P), [R * q for q in rig.R])
    if c['rigged'] and not rig: print(f'[{name}] WARNING expected a rig, found none: writing a static mesh')
    (base, nrm, orm, emi), U = materials(r, U, M, mats, S); P, T, UC, JW = weld(P, U, T, JW)
    k, o = place(P, c, rig); P = (P - o) * k
    if rig: rig = Rig(rig.names, rig.key, rig.parents, (rig.P - o) * k, rig.R)
    from glb import pullpush
    used = np.zeros((512, 512), bool); q = (np.concatenate([UC.reshape(-1, 2)] + [(UC * np.array(w)[None, :, None]).sum(1) for w in ((.34, .33, .33), (.6, .2, .2), (.2, .6, .2), (.2, .2, .6), (.5, .5, 0), (0, .5, .5), (.5, 0, .5))]) % 1 * 511.99).astype(int); used[q[:, 1], q[:, 0]] = True
    from PIL import ImageDraw # low poly raws have triangles much larger than the sample points above: fill them, or the light gets holes
    ui = Image.new('L', (512, 512)); dr = ImageDraw.Draw(ui)
    for t3 in (UC - np.floor(UC.mean(1, keepdims=True))) * 512: dr.polygon([tuple(v) for v in t3], fill=1, outline=1)
    used = grey_dilation(used | (np.asarray(ui) > 0), size=(5, 5))
    m, e = emissive(base, used, c); m = m * np.asarray(Image.fromarray(used).resize(m.shape[::-1]), np.float32); e = e * (m > 0)[..., None]
    if emi.max() > .02: e = np.maximum(e, np.asarray(Image.fromarray((emi.clip(0, 1) * 255).astype(np.uint8)).resize(e.shape[1::-1], Image.LANCZOS), np.float32) / 255)
    base = grade(base, orm, m, c)
    if c['rough'] is not None: orm[..., 1] = c['rough']
    if c['metal'] is not None: orm[..., 2] = c['metal']
    I = lambda a: Image.fromarray((a.clip(0, 1) * 255 + .5).astype(np.uint8)); os.makedirs(out, exist_ok=True); rep = []
    for suf, tris, sz, so in [('', c['tris'], S, So)] + [(s, c[l][0], c[l][1], c[l][1]) for s, l in (('_l', 'lod'), ('_s', 'lod2')) if c.get(l)]:
        p, t, uc, jw = reduce(P, T, UC, JW, tris, c['keep'], len(rig.names) if rig else 0); mesh = split(p, smooth_normals(p, t), t, uc, jw); tex = {'base': I(base).resize((sz, sz), Image.LANCZOS), 'nrm': I(nrm).resize((sz, sz), Image.LANCZOS), 'orm': I(orm).resize((so, so), Image.LANCZOS)}
        if e.max() > .05: tex['emi'] = I(e).resize((min(c['emi'], sz),) * 2, Image.LANCZOS)
        f = f'{out}/{name}{suf}.glb'; glb.write(f, mesh, tex, name=name + suf, quality=c['quality'], **({'skel': skeleton(rig)} if rig else {})); b = mesh['pos']; rep.append(f"{suf or 'main'} {len(t)} tris {os.path.getsize(f) / 1e6:.2f} MB box {b.min(0).round(2)} {b.max(0).round(2)}")
    print(f'[{name}] {n0} -> ' + ' | '.join(rep) + f" | {len(mats)} mat, glow {float((m > .5).mean()) * 100:.1f}%" + (f' | rig {len(rig.names)} bones' if rig else ''), flush=True)
    if debug: os.makedirs(debug, exist_ok=True); w = Image.new('RGB', (1024, 512)); w.paste(I(base).resize((512, 512)), (0, 0)); w.paste(I(e).resize((512, 512)), (512, 0)); w.save(f'{debug}/{name}.png')
    return True

if __name__ == '__main__':
    o = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--')); raw = o.get('raw') or os.path.join(HERE, '../../assets-src/raw'); out = o.get('out') or os.path.join(HERE, '../../game/assets/models'); names = [a for a in sys.argv[1:] if not a.startswith('--')] or [f[:-4] for f in sorted(os.listdir(raw)) if f.endswith('.glb') and not f.endswith('.plain.glb')]; bad = 0
    for n in names:
        try: run(n, raw, out, o.get('debug'))
        except Exception as e: import traceback; traceback.print_exc(); print(f'[{n}] FAILED {e}'); bad += 1
    sys.exit(bad)
