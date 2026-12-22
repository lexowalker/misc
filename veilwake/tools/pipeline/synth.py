"""Makes synthetic raw GLBs from the stand-ins, disguised as generator exports, to prove the pipeline before the real files land.
python synth.py OUTDIR name...   light is painted into the base colour, no emissive map, arbitrary scale, offset and yaw under a transformed
node, unwelded triangles, PNG textures; rigs get Meshy style bone names (Hips, Spine02, Spine01, Spine, neck, Head) in centimetres."""
import io, json, os, re, struct, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import Reader
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/assets/models')
def go(name, out, src=SRC):
    r = Reader(f'{src}/{name}.glb'); j = r.j; p = j['meshes'][0]['primitives'][0]; a = {k: r.acc(v) for k, v in p['attributes'].items()}; idx = r.acc(p['indices']).reshape(-1); a = {k: v[idx] for k, v in a.items()}; idx = np.arange(len(idx), dtype=np.uint32)
    im = lambda i: Image.open(io.BytesIO((lambda v: r.bin[v['byteOffset']:v['byteOffset'] + v['byteLength']])(r.j['bufferViews'][j['images'][i]['bufferView']]))).convert('RGB'); ims = {q['name'].split('_')[-1]: im(i) for i, q in enumerate(j['images'])}
    b = np.asarray(ims['base'], np.float32) / 255
    if 'emi' in ims: e = np.asarray(ims['emi'].resize(ims['base'].size, Image.BICUBIC), np.float32) / 255; b = np.maximum(b * (1 - e.max(2, keepdims=True)), 0) + e
    b = b ** .85 * .94 + .05 # pale, slightly chalky
    B, V, C = bytearray(), [], []
    def view(d):
        while len(B) % 4: B.append(0)
        V.append({'buffer': 0, 'byteOffset': len(B), 'byteLength': len(d)}); B.extend(d); return len(V) - 1
    def acc(x, t): C.append({'bufferView': view(np.ascontiguousarray(x).tobytes()), 'componentType': {np.dtype('f4'): 5126, np.dtype('u4'): 5125, np.dtype('u1'): 5121}[x.dtype], 'count': len(x), 'type': t}); return len(C) - 1
    def png(i): f = io.BytesIO(); i.save(f, 'PNG'); return view(f.getvalue())
    P = a['POSITION'].astype(np.float32); at = {}; nodes = []; G = {}
    if 'JOINTS_0' in a:
        P = P * 100; at['JOINTS_0'] = acc(a['JOINTS_0'].astype(np.uint8), 'VEC4'); at['WEIGHTS_0'] = acc(a['WEIGHTS_0'].astype(np.float32), 'VEC4'); jo = j['skins'][0]['joints']; ibm = r.acc(j['skins'][0]['inverseBindMatrices']).copy().reshape(-1, 4, 4); ibm[:, 3, :3] *= 100
        mp = {'Spine': 'Spine02', 'Spine1': 'Spine01', 'Spine2': 'Spine', 'Neck': 'neck', 'HeadTop_End': 'head_end'}
        for n in j['nodes'][:len(jo)]: k = n['name'].replace('mixamorig', ''); nodes.append({**n, 'name': mp.get(k, k), 'translation': (np.array(n['translation']) * 100).tolist()})
        par = {c for n in nodes for c in n.get('children', [])}; root = next(i for i in range(len(nodes)) if i not in par); nodes += [{'name': 'char1', 'mesh': 0, 'skin': 0}, {'name': 'Armature', 'scale': [.01, .01, .01], 'children': [root, len(nodes)]}]; G['skins'] = [{'joints': jo, 'inverseBindMatrices': acc(ibm.reshape(-1, 16).astype(np.float32), 'MAT4')}]; top = len(nodes) - 1
    else: P = P / np.ptp(P, 0).max(); nodes = [{'name': 'tripo_mesh', 'mesh': 0, 'translation': [.3, -.2, .1]}, {'name': 'world', 'scale': [1.7] * 3, 'children': [0]}]; top = 1
    at['POSITION'] = acc(P, 'VEC3'); C[-1]['min'] = P.min(0).tolist(); C[-1]['max'] = P.max(0).tolist(); at['NORMAL'] = acc(a['NORMAL'].astype(np.float32), 'VEC3'); at['TEXCOORD_0'] = acc(a['TEXCOORD_0'].astype(np.float32), 'VEC2')
    I = [{'bufferView': png(Image.fromarray((b.clip(0, 1) * 255).astype(np.uint8))), 'mimeType': 'image/png'}, {'bufferView': png(ims['nrm']), 'mimeType': 'image/png'}, {'bufferView': png(ims['orm']), 'mimeType': 'image/png'}]
    g = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': [top]}], 'nodes': nodes, 'meshes': [{'primitives': [{'attributes': at, 'indices': acc(idx, 'SCALAR'), 'material': 0}]}], 'materials': [{'pbrMetallicRoughness': {'baseColorTexture': {'index': 0}, 'metallicRoughnessTexture': {'index': 2}}, 'normalTexture': {'index': 1}}], 'textures': [{'source': i} for i in range(3)], 'images': I, **G}
    while len(B) % 4: B.append(0)
    g.update(accessors=C, bufferViews=V, buffers=[{'byteLength': len(B)}]); js = json.dumps(g).encode(); js += b' ' * (-len(js) % 4); os.makedirs(out, exist_ok=True)
    with open(f'{out}/{name}.glb', 'wb') as f: f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(B)) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(B), b'BIN\0') + bytes(B))
    print('synthetic', name, len(idx) // 3, 'tris')
if __name__ == '__main__':
    o = [q for q in sys.argv if q.startswith('--src=')]
    for n in sys.argv[2:]:
        if not n.startswith('--'): go(n, sys.argv[1], o[0][6:] if o else SRC)
