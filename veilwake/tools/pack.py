"""Packs game/assets/models/*.glb and anim/*.glb into game/assets/pack for a fast start. Called by manifest.mjs, run it by hand with: python tools/pack.py [--force]

pack/geo.glb       every model's geometry, skin, material, small preview textures, and the animation clips, quantised + delta coded + gzip. Loaded first.
pack/<model>.glb   the full size textures of one model. Streamed behind the loading screen and the title, nearest places first.
pack/far_<f>.glb   geometry and previews of one model family of chapters two and three (FAR below: model, _l and _s together), fetched when its stage is prepared.
All are legal GLB files (JSON chunk + one binary chunk) so any host serves them. core/assets.js reads them and falls back to models/<name>.glb when a pack is missing or stale.
Vertices are predicted from the triangle next door. Positions and uvs keep 14 bits per axis (gate: 7 mm steps), 15 on skinned models (hero: 0.06 mm), normals 10 bit octahedral, animation values 16 bit.
"""
import gzip, io, json, struct, sys, hashlib
from pathlib import Path
import numpy as np
from PIL import Image
A = Path(__file__).resolve().parent.parent / 'game/assets'; OUT = A / 'pack'
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
FAR = 'coral anemone nautilus leviathan elder heart sun statue ribs columns jelly husk scallop'.split()  # everything else is chapter one and loads at once
SMALL = 9000   # textures under this many bytes (and 512 pixels) travel whole with the geometry
PREVIEW = {'emi': 128, 'base': 96, 'nrm': 64, 'orm': 32}

def read(f):
    b = f.read_bytes(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), b[28 + n:]
def glb(extras, payload):
    j = json.dumps({'asset': {'version': '2.0', 'generator': 'veilwake pack'}, 'buffers': [{'byteLength': len(payload)}], 'extras': extras}, separators=(',', ':')).encode()
    j += b' ' * (-len(j) % 4); p = payload + b'\0' * (-len(payload) % 4)
    return struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(p)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(p), 0x004E4942) + p
def acc(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = np.dtype(CT[a['componentType']]); c = NC[a['type']]; off = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', 0) or t.itemsize * c
    return np.frombuffer(b, np.uint8, count=st * (a['count'] - 1) + t.itemsize * c, offset=off)[(np.arange(a['count'])[:, None] * st + np.arange(t.itemsize * c))].copy().view(t).reshape(a['count'], c)
def zz(d):  # signed 16 bit wrap-around delta to zigzag
    d = d.astype(np.int64) & 0xffff; d = np.where(d > 32767, d - 65536, d); return ((d << 1) ^ (d >> 63)).astype(np.uint16)
def planes(u16): return np.ascontiguousarray(u16.T.reshape(-1)).astype('<u2').view(np.uint8).reshape(-1, 2).T.tobytes()  # component by component, low bytes then high bytes
def delta16(q, pr=None):  # pr: predicted values per row (already known to the decoder), default the previous row
    q = q.astype(np.int64); return planes(zz(q - pr if pr is not None else np.diff(q, axis=0, prepend=np.zeros((1, q.shape[1]), np.int64))))
def quant(a, bits=16):
    lo = a.min(0).astype(np.float64); s = np.maximum(a.max(0) - lo, 1e-12) / (2 ** bits - 1); return np.round((a - lo) / s).astype(np.int64), lo.tolist(), s.tolist()
def octa(n):
    n = np.where((np.abs(n).sum(1, keepdims=True) < 1e-9) | ~np.isfinite(n).all(1, keepdims=True), [[0., 1., 0.]], n); n = n / np.linalg.norm(n, axis=1, keepdims=True); p = n[:, :2] / np.abs(n).sum(1, keepdims=True); z = n[:, 2:3]; s = np.where(p >= 0, 1.0, -1.0)
    return np.round((np.where(z < 0, (1 - np.abs(p[:, ::-1])) * s, p) * .5 + .5) * 1023).astype(np.int64)
def mesh_order(ix):
    """Walks the mesh edge by edge. Each triangle costs one byte: which of the last 15 open edges it grows from, and which vertex closes it.
    Returns code bytes, explicit references, old vertex order, and for every vertex the three it is predicted from (a + b - c), -1 = the previous vertex."""
    tri = ix.reshape(-1, 3).tolist(); emap = {}
    for t, (a, b, c) in enumerate(tri): emap.setdefault((a, b), []).append((t, c)); emap.setdefault((b, c), []).append((t, a)); emap.setdefault((c, a), []).append((t, b))
    used = bytearray(len(tri)); new = {}; order = []; pred = []; code = bytearray(); refs = []; ef = []; vf = []; seed = 0; left = len(tri)
    def fresh(v, p): new[v] = len(order); order.append(v); pred.append(p); vf.insert(0, v); del vf[14:]
    while left:
        hit = None
        for i, (a, b, c) in enumerate(ef):
            for t, d in emap.get((a, b), ()):
                if not used[t]: hit = (i, t, d); break
            if hit: break
        if hit:
            i, t, d = hit; a, b, c = ef[i]
            if d not in new: code.append(i << 4); fresh(d, (new[a], new[b], new[c]))
            elif d in vf: code.append(i << 4 | (vf.index(d) + 1))
            else: code.append(i << 4 | 15); refs.append(len(order) - 1 - new[d]); vf.insert(0, d); del vf[14:]
            tr = (a, b, d); push = [(d, b, a), (a, d, b)]
        else:
            while used[seed]: seed += 1
            t = seed; tr = tri[t]; code.append(0xF0)
            for v in tr:
                if v not in new: refs.append(0); fresh(v, (-1, -1, -1))
                else: refs.append(len(order) - new[v]); vf.insert(0, v); del vf[14:]
            a, b, c = tr; push = [(b, a, c), (c, b, a), (a, c, b)]
        used[t] = 1; left -= 1; ef[:0] = push[::-1]; del ef[15:]
    return bytes(code), refs, np.array(order), np.array(pred)
def guess(q, pr, avg=False):  # what the decoder expects before it reads each row
    prev = np.vstack([np.zeros((1, q.shape[1]), np.int64), q[:-1]]); a, b, c = (q[np.maximum(pr[:, k], 0)] for k in range(3)); return np.where(pr[:, :1] < 0, prev, (a + b) >> 1 if avg else a + b - c)

class Pack:
    def __init__(s): s.parts = []; s.n = 0
    def put(s, b): o = s.n; s.parts.append(b); s.n += len(b); return o
    def f16(s, a, rec): q, lo, st = quant(a); rec.update(k='q', lo=lo, s=st, o=s.put(delta16(q)))
def small(im, side):
    im = im.convert('RGB'); k = min(1, side / max(im.size)); f = io.BytesIO(); im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).save(f, 'WEBP', quality=82, method=6); return f.getvalue()

def model(P, f, anim=False):
    j, b = read(f); out = {'src': f.stat().st_size, 'acc': []}; perm = {}; big = []
    recs = [dict(c=a['componentType'], t=a['type'], n=a['count'], **{k: a[k] for k in ('min', 'max', 'normalized') if k in a}) for a in j['accessors']]; done = set()
    for m in j.get('meshes', []):
        for p in m['primitives']:
            ats = p['attributes']; ip = p.get('indices')
            if ip is None or ip in done: continue
            ix = acc(j, b, ip)[:, 0].astype(np.int64); code, refs, order, pr = mesh_order(ix); done.add(ip); r3 = np.array(refs, np.uint32)
            recs[ip].update(k='i', c=5125 if len(order) > 65535 else 5123, nr=len(refs), o=P.put(code)); P.put(r3.astype('<u4').view(np.uint8).reshape(-1, 4).T[:3].tobytes()); recs[ip]['v'] = len(order); skin = 'JOINTS_0' in ats
            for k, ai in ats.items():
                if ai in done: continue
                done.add(ai); a = acc(j, b, ai)[order]; r = recs[ai]; r.update(n=len(order), ix=ip)
                if k == 'NORMAL' and a.dtype == np.float32: q = octa(a.astype(np.float64)); r.update(k='o', o=P.put(delta16(q, guess(q, pr, True))))
                elif a.dtype == np.float32: q, lo, st = quant(a, 15 if skin and k == 'POSITION' else 14); r.update(k='q', lo=lo, s=st, o=P.put(delta16(q, guess(q, pr))))
                elif a.itemsize == 2: q = a.astype(np.int64); r.update(k='s', o=P.put(delta16(q, guess(q, pr))))
                elif a.itemsize > 1: r.update(k='r', n=len(order), o=P.put(a.astype(a.dtype.newbyteorder('<')).tobytes()), z=a.nbytes)
                else: q = a.astype(np.int64); r.update(k='b', o=P.put((q - np.where(pr[:, :1] < 0, np.vstack([np.zeros((1, q.shape[1]), np.int64), q[:-1]]), q[np.maximum(pr[:, 0], 0)])).astype(np.uint8).T.tobytes()))
    for i, r in enumerate(recs):
        if i in done: continue
        a = acc(j, b, i); used_in = [s for an in j.get('animations', []) for s in an['samplers'] if s['output'] == i]
        if used_in and a.dtype == np.float32 and len(a) > 3: P.f16(a, r)
        else: r.update(k='r', o=P.put(a.astype(a.dtype.newbyteorder('<')).tobytes()), z=a.nbytes)
    out['acc'] = recs; imgs = []
    for im in j.get('images', []):
        v = j['bufferViews'][im['bufferView']]; d = b[v.get('byteOffset', 0):v.get('byteOffset', 0) + v['byteLength']]; kind = im.get('name', '').rsplit('_', 1)[-1]; e = {'m': im.get('mimeType', 'image/webp')}
        pic = Image.open(io.BytesIO(d))
        if len(d) > SMALL or pic.width > 512: lo = small(pic, PREVIEW.get(kind, 64)); e.update(full=len(big), w=pic.width, m='image/webp'); big.append((d, im.get('mimeType', 'image/webp'))); d = lo
        e.update(o=P.put(d), z=len(d)); imgs.append(e)
    out['img'] = imgs; keep = {k: v for k, v in j.items() if k not in ('bufferViews', 'buffers', 'accessors')}; out['json'] = keep
    if big and not anim:
        off, meta = 0, []
        for d, m in big: meta.append([off, len(d), m]); off += len(d)
        out['tex'] = sum(len(d) for d, _ in big); (OUT / f.name).write_bytes(glb({'img': meta, 'src': out['src']}, b''.join(d for d, _ in big)))
    return out

def fam(f): n = f.stem; return n[:-2] if n[-2:] in ('_l', '_s') else n
def write(dst, src, an, force):  # one geometry pack and the texture packs of its models, only when something in it changed
    h = hashlib.sha1(b''.join(code())); [h.update(f.name.encode() + f.read_bytes()) for f in src + an]; key = h.hexdigest()[:16]
    if not force and dst.exists() and read(dst)[0]['extras'].get('key') == key: return False
    for f in src: (OUT / f.name).unlink(missing_ok=True)
    P = Pack(); head = {'models': {f.stem: model(P, f) for f in src}, 'anim': {f.stem: model(P, f, True) for f in an}}
    hj = json.dumps(head, separators=(',', ':')).encode(); hj += b' ' * (-len(hj) % 4); raw = struct.pack('<I', len(hj)) + hj + b''.join(P.parts); z = gzip.compress(raw, 9, mtime=0)
    tmp = dst.with_suffix('.tmp'); tmp.write_bytes(glb({'veil': 1, 'key': key, 'raw': len(raw), 'z': len(z)}, z)); tmp.rename(dst)
    print(f"pack: {dst.stem} {len(raw) / 1e6:.1f} MB to {dst.stat().st_size / 1e6:.2f} MB, textures {sum(m.get('tex', 0) for m in head['models'].values()) / 1e6:.1f} MB, from {sum(f.stat().st_size for f in src + an) / 1e6:.1f} MB"); return True
def code():  # the part of this file that decides what the bytes look like
    t = Path(__file__).read_text(); return [t[t.index('SMALL ='):t.index('def fam')].encode()]
def main():
    OUT.mkdir(exist_ok=True); src = sorted((A / 'models').glob('*.glb')); an = [f for f in [A / 'anim/hero.glb'] if f.exists()]; force = '--force' in sys.argv
    far = {}; [far.setdefault(fam(f), []).append(f) for f in src if fam(f) in FAR]; home = [f for f in src if fam(f) not in FAR]
    n = write(OUT / 'geo.glb', home, an, force) + sum(write(OUT / f'far_{k}.glb', v, [], force) for k, v in far.items())
    keep = {'geo.glb', *(f'far_{k}.glb' for k in far), *(f.name for f in src)}; [f.unlink() for f in OUT.glob('*.*') if f.name not in keep and f.suffix in ('.glb', '.tmp')]
    if not n: print('pack: up to date')
if __name__ == '__main__': main()
