"""Minimal GLB reader and writer (numpy only). The writer emits exactly what the game expects:
one mesh, one PBR material, identity node transforms, WebP textures, optional skeleton, optional clips."""
import io, json, struct
import numpy as np
from PIL import Image

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


class Reader:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]
        s.j = json.loads(b[20:20 + n]); s.bin = b[28 + n:]
    def acc(s, i):
        a = s.j['accessors'][i]; t, k = CT[a['componentType']], NC[a['type']]
        if 'bufferView' not in a: return np.zeros((a['count'], k), t)
        v = s.j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0); sz = np.dtype(t).itemsize * k
        if st and st != sz: r = np.stack([np.frombuffer(s.bin, t, k, o + st * q) for q in range(a['count'])])
        else: r = np.frombuffer(s.bin, t, a['count'] * k, o).reshape(-1, k)
        if a.get('normalized') and t != np.float32: r = np.maximum(r.astype(np.float32) / np.iinfo(t).max, -1)
        return r


def _webp(img, q, lossless=False):
    f = io.BytesIO(); img.save(f, 'WEBP', quality=q, method=6, lossless=lossless); return f.getvalue()


def write(path, mesh=None, tex=None, skel=None, anims=None, name='model', quality=85, factors=None, double=False, info=None):
    """mesh: pos nrm uv idx [joints weights]. tex: base/nrm/orm/emi PIL images (any may be missing).
    info: plain data for node.extras, three.js puts it in object.userData. skel: names, parents, t (n,3), r (n,4 xyzw), ibm (n,4,4 row-major). anims: [{name, times, rot:{bone:(k,4)}, pos:{bone:(k,3)}}]"""
    bin_, views, accs = bytearray(), [], []
    def view(data, target=None):
        while len(bin_) % 4: bin_.append(0)
        v = {'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(data)}
        if target: v['target'] = target
        bin_.extend(data); views.append(v); return len(views) - 1
    def acc(a, typ, target=None, mm=False, norm=False):
        a = np.ascontiguousarray(a); ct = {v: k for k, v in CT.items()}[a.dtype.type]
        d = {'bufferView': view(a.tobytes(), target), 'componentType': ct, 'count': len(a), 'type': typ}
        if norm: d['normalized'] = True
        if mm: q = a.reshape(len(a), -1); d['min'] = q.min(0).tolist(); d['max'] = q.max(0).tolist()
        accs.append(d); return len(accs) - 1
    j = {'asset': {'version': '2.0', 'generator': 'veilwake pipeline'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': []}
    if mesh:
        at = {'POSITION': acc(mesh['pos'].astype(np.float32), 'VEC3', 34962, True), 'NORMAL': acc(mesh['nrm'].astype(np.float32), 'VEC3', 34962), 'TEXCOORD_0': acc(mesh['uv'].astype(np.float32), 'VEC2', 34962)}
        for k, v in mesh.get('attrs', {}).items(): at[k] = acc(np.round(np.clip(v, 0, 1) * 255).astype(np.uint8), 'VEC4', 34962, norm=True) # extra shader inputs, 0..1
        if 'joints' in mesh: # without skel the weights are only passed on, the mesh stays static
            at['JOINTS_0'] = acc(mesh['joints'].astype(np.uint8), 'VEC4', 34962)
            w = mesh['weights'] / np.maximum(mesh['weights'].sum(1, keepdims=True), 1e-9); q = np.floor(w * 255 + .5).astype(np.int32)
            q[np.arange(len(q)), q.argmax(1)] += 255 - q.sum(1); at['WEIGHTS_0'] = acc(q.astype(np.uint8), 'VEC4', 34962, norm=True)
        it = np.uint16 if len(mesh['pos']) < 65535 else np.uint32
        mat = {'name': name, 'pbrMetallicRoughness': {'metallicFactor': 0.0, 'roughnessFactor': 0.8}}
        if double: mat['doubleSided'] = True
        imgs, texs = [], []
        def tx(key, q):
            imgs.append({'bufferView': view(_webp(tex[key], q)), 'mimeType': 'image/webp', 'name': f'{name}_{key}'})
            texs.append({'sampler': 0, 'extensions': {'EXT_texture_webp': {'source': len(imgs) - 1}}}); return {'index': len(texs) - 1}
        tex = tex or {}; P = mat['pbrMetallicRoughness']
        if tex.get('base'): P['baseColorTexture'] = tx('base', quality)
        if tex.get('nrm'): mat['normalTexture'] = tx('nrm', min(quality + 5, 95))
        if tex.get('orm'): P['metallicRoughnessTexture'] = tx('orm', quality); P['metallicFactor'] = P['roughnessFactor'] = 1.0; mat['occlusionTexture'] = {**P['metallicRoughnessTexture'], 'strength': 1.0}
        if tex.get('emi'): mat['emissiveTexture'] = tx('emi', quality); mat['emissiveFactor'] = [1.0, 1.0, 1.0]
        if factors: P.update(factors)
        j['materials'] = [mat]; j['meshes'] = [{'name': name, 'primitives': [{'attributes': at, 'indices': acc(mesh['idx'].reshape(-1).astype(it), 'SCALAR', 34963), 'material': 0}]}]
        if imgs: j.update(images=imgs, textures=texs, samplers=[{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], extensionsUsed=['EXT_texture_webp'], extensionsRequired=['EXT_texture_webp'])
    off = 0
    if skel:
        n = len(skel['names'])
        for i in range(n):
            nd = {'name': skel['names'][i], 'translation': np.asarray(skel['t'][i], float).round(7).tolist(), 'rotation': np.asarray(skel['r'][i], float).round(7).tolist()}
            ch = [k for k in range(n) if skel['parents'][k] == i]
            if ch: nd['children'] = ch
            j['nodes'].append(nd)
        roots = [i for i in range(n) if skel['parents'][i] < 0]
        j['nodes'].append({'name': 'Armature', 'children': roots}); arm = n; j['scenes'][0]['nodes'].append(arm)
        if mesh and 'joints' in mesh:
            j['skins'] = [{'joints': list(range(n)), 'skeleton': roots[0], 'inverseBindMatrices': acc(np.asarray(skel['ibm'], np.float32).transpose(0, 2, 1).reshape(n, 16), 'MAT4')}]
            j['nodes'].append({'name': name, 'mesh': 0, 'skin': 0}); j['nodes'][arm]['children'].append(arm + 1)
    elif mesh: j['nodes'].append({'name': name, 'mesh': 0, **({'extras': info} if info else {})}); j['scenes'][0]['nodes'].append(0)
    if anims:
        ix = {b: i for i, b in enumerate(skel['names'])}; j['animations'] = []
        for A in anims:
            t = acc(np.asarray(A['times'], np.float32), 'SCALAR', mm=True); S, C = [], []
            for path_, key, typ in (('rotation', 'rot', 'VEC4'), ('translation', 'pos', 'VEC3')):
                for b, v in A.get(key, {}).items():
                    v = np.asarray(v, np.float32); tt = t
                    if np.ptp(v, 0).max() < 1e-5: v = v[:1]; tt = acc(np.zeros(1, np.float32), 'SCALAR', mm=True) # constant track
                    S.append({'input': tt, 'output': acc(v, typ), 'interpolation': 'LINEAR'}); C.append({'sampler': len(S) - 1, 'target': {'node': ix[b], 'path': path_}})
            j['animations'].append({'name': A['name'], 'samplers': S, 'channels': C})
    while len(bin_) % 4: bin_.append(0)
    j['accessors'], j['bufferViews'], j['buffers'] = accs, views, [{'byteLength': len(bin_)}]
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(bin_))); f.write(struct.pack('<I4s', len(js), b'JSON') + js); f.write(struct.pack('<I4s', len(bin_), b'BIN\0') + bytes(bin_))


# --- small image helpers shared by process.py and the sculptor
def pullpush(img, mask):
    """Fill texels outside the mask from their neighbours at every scale: clean mips, no seams, small files."""
    img = img.astype(np.float32); m = mask.astype(np.float32)[..., None]; pyr = [(img * m, m)]
    while min(pyr[-1][0].shape[:2]) > 1:
        c, w = pyr[-1]; c = c[0::2, 0::2] + c[1::2, 0::2] + c[0::2, 1::2] + c[1::2, 1::2]; w = w[0::2, 0::2] + w[1::2, 0::2] + w[0::2, 1::2] + w[1::2, 1::2]
        k = np.where(w > 0, 1 / np.maximum(w, 1e-9), 0); pyr.append((c * k, np.minimum(w, 1.)))
    cur = pyr[-1][0]
    for c, w in reversed(pyr[:-1]):
        up = cur.repeat(2, 0).repeat(2, 1); f = np.where(w > 0, c / np.maximum(w, 1e-9), 0); cur = f * np.minimum(w, 1) + up * (1 - np.minimum(w, 1))
    return cur
