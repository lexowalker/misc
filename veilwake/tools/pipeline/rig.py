"""Rig handling: any mixamo-like skeleton (mixamo, Meshy, stand-in) <-> one canonical T-pose space.
Canonical space: metres-free, Y up, facing +Z, character left = +X. A canonical clip stores, per bone, the WORLD rotation W_b(t)
that carries the T-pose onto the frame, plus the hips offset in units of hip height. Any rig can then be driven by
    R_world = W_b(t) * C_b * R_rest_b
where C_b swings the rig's own rest pose (A-pose, T-pose, relaxed) onto the T-pose first."""
import re, sys, os
import numpy as np
from scipy.spatial.transform import Rotation as Q
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glb import Reader

FING = [f'{s}Hand{f}{i}' for s in ('Left', 'Right') for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky') for i in (1, 2, 3)]
CORE = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [s + b for s in ('Left', 'Right') for b in ('Shoulder', 'Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase')]
BONES = CORE + FING
PARENT = {'Hips': None, 'Spine': 'Hips', 'Spine1': 'Spine', 'Spine2': 'Spine1', 'Neck': 'Spine2', 'Head': 'Neck'}
for s in ('Left', 'Right'):
    PARENT.update({s + 'Shoulder': 'Spine2', s + 'Arm': s + 'Shoulder', s + 'ForeArm': s + 'Arm', s + 'Hand': s + 'ForeArm', s + 'UpLeg': 'Hips', s + 'Leg': s + 'UpLeg', s + 'Foot': s + 'Leg', s + 'ToeBase': s + 'Foot'})
    for f in ('Thumb', 'Index', 'Middle', 'Ring', 'Pinky'): PARENT.update({f'{s}Hand{f}1': s + 'Hand', f'{s}Hand{f}2': f'{s}Hand{f}1', f'{s}Hand{f}3': f'{s}Hand{f}2'})
CHILD = {'LeftArm': 'LeftForeArm', 'LeftForeArm': 'LeftHand', 'RightArm': 'RightForeArm', 'RightForeArm': 'RightHand', 'LeftUpLeg': 'LeftLeg', 'LeftLeg': 'LeftFoot', 'RightUpLeg': 'RightLeg', 'RightLeg': 'RightFoot'}
# T-pose directions of the limb bones
TDIR = {'LeftArm': (1, 0, 0), 'LeftForeArm': (1, 0, 0), 'RightArm': (-1, 0, 0), 'RightForeArm': (-1, 0, 0), 'LeftUpLeg': (0, -1, 0), 'LeftLeg': (0, -1, 0), 'RightUpLeg': (0, -1, 0), 'RightLeg': (0, -1, 0)}

ALIAS = {'hip': 'Hips', 'hips': 'Hips', 'pelvis': 'Hips', 'neck': 'Neck', 'head': 'Head', 'chest': 'Spine1', 'upperchest': 'Spine2', 'spine02': None, 'spine01': None, 'headend': 'HeadTop_End', 'headtopend': 'HeadTop_End'}
def normal_names(names, parents):
    """'mixamorig:Hips' | 'mixamorigHips' | 'Hips' | Meshy 'Spine02' -> 'mixamorigHips' style. Unknown bones keep their name.
    The spine chain is named by its order from the hips, because exporters number it in opposite directions."""
    base = [re.sub(r'^mixamorig\d*[:_]?', '', n) for n in names]; low = [re.sub(r'[^a-z0-9]', '', b.lower()) for b in base]; known = {re.sub(r'[^a-z0-9]', '', b.lower()): b for b in BONES + [f'{f[:-1]}4' for f in FING if f.endswith('3')] + ['LeftToe_End', 'RightToe_End', 'HeadTop_End', 'LeftEye', 'RightEye']}
    out = []
    for b, l in zip(base, low):
        k = known.get(l) or ALIAS.get(l)
        if not k:
            m = re.match(r'^(left|right|l|r)?(upperarm|lowerarm|uparm|thigh|upperleg|lowerleg|calf|shin|clavicle|foot|toe|toes|hand|toebase)(left|right|l|r)?$', l)
            if m and (m[1] or m[3]): s = 'Left' if (m[1] or m[3])[0] == 'l' else 'Right'; k = s + {'upperarm': 'Arm', 'uparm': 'Arm', 'lowerarm': 'ForeArm', 'thigh': 'UpLeg', 'upperleg': 'UpLeg', 'lowerleg': 'Leg', 'calf': 'Leg', 'shin': 'Leg', 'clavicle': 'Shoulder', 'foot': 'Foot', 'toe': 'ToeBase', 'toes': 'ToeBase', 'toebase': 'ToeBase', 'hand': 'Hand'}[m[2]]
        out.append(k)
    # spine by order: walk down from the neck (or head) to the hips
    ix = {k: i for i, k in enumerate(out) if k}; top = ix.get('Neck', ix.get('Head'))
    if top is not None and 'Hips' in ix:
        ch, i = [], parents[top]
        while i >= 0 and i != ix['Hips']: ch.append(i); i = parents[i]
        ch = ch[::-1]; tags = {1: ['Spine'], 2: ['Spine', 'Spine2'], 3: ['Spine', 'Spine1', 'Spine2']}.get(len(ch), ['Spine', 'Spine1'] + [None] * max(0, len(ch) - 3) + ['Spine2'])
        for i in range(len(out)):
            if out[i] in ('Spine', 'Spine1', 'Spine2'): out[i] = None
        for i, t in zip(ch, tags): out[i] = t
    return ['mixamorig' + k if k else re.sub(r'[\[\]\.:/\s]', '', n) for k, n in zip(out, names)], out


class Rig:
    """names (mixamorig...), key (canonical or None), parents, P rest positions, R rest rotations (Rotation), in canonical orientation"""
    def __init__(s, names, key, parents, P, R):
        s.names, s.key, s.parents, s.P, s.R = names, key, parents, np.asarray(P, float), R; s.ix = {k: i for i, k in enumerate(key) if k}
        s.floor = min([s.P[s.ix[k]][1] for k in ('LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot') if k in s.ix]); s.hip = s.P[s.ix['Hips']][1] - s.floor
        s.C = {}
        for k in BONES:
            if k not in s.ix: continue
            if k in TDIR and CHILD[k] in s.ix: d = s.P[s.ix[CHILD[k]]] - s.P[s.ix[k]]; s.C[k] = swing(d, TDIR[k])
            else: s.C[k] = None
        for k in BONES: # hands and fingers follow the forearm's correction, feet and spine keep their rest attitude
            if k in s.C and s.C[k] is None: s.C[k] = s.C.get(('Left' if k[0] == 'L' else 'Right') + 'ForeArm', Q.identity()) if 'Hand' in k else Q.identity()
    def order(s):
        o, seen = [], set()
        def go(i):
            if i in seen: return
            if s.parents[i] >= 0: go(s.parents[i])
            seen.add(i); o.append(i)
        for i in range(len(s.names)): go(i)
        return o

def swing(a, b):
    a = np.asarray(a, float) / np.linalg.norm(a); b = np.asarray(b, float) / np.linalg.norm(b); c = np.cross(a, b); w = 1 + a @ b; return Q.identity() if np.linalg.norm(c) < 1e-9 else Q.from_quat([*c, w])

def canon_axes(P, key):
    """rotation taking a rig's own space to canonical axes, from joint positions"""
    ix = {k: i for i, k in enumerate(key) if k}; g = lambda k: P[ix[k]]; left = g('LeftUpLeg') - g('RightUpLeg'); up = g('Head') - g('Hips'); up = up / np.linalg.norm(up); k = np.abs(up).argmax(); u = np.zeros(3); u[k] = np.sign(up[k]); left -= u * (left @ u); left /= np.linalg.norm(left); m = np.abs(left).argmax(); l = np.zeros(3); l[m] = np.sign(left[m])
    if abs(left[m]) > .97: left = l
    return np.stack([left, u, np.cross(left, u)]) # rows are canonical x y z

def from_gltf(path):
    """returns (Rig, Reader, info). Rest pose comes from the inverse bind matrices, which hold whatever pose the mesh was modelled in"""
    r = Reader(path); j = r.j; sk = j['skins'][0]; jo = sk['joints']; nd = j['nodes']; par = {c: i for i, n in enumerate(nd) for c in n.get('children', [])}; pos = {q: i for i, q in enumerate(jo)}
    def up(q):
        q = par.get(q)
        while q is not None and q not in pos: q = par.get(q)
        return pos[q] if q is not None else -1
    parents = [up(q) for q in jo]; B = np.linalg.inv(r.acc(sk['inverseBindMatrices']).astype(float).reshape(-1, 4, 4).transpose(0, 2, 1)); names, key = normal_names([nd[q].get('name', f'b{q}') for q in jo], parents)
    A = canon_axes(B[:, :3, 3], key); P = B[:, :3, 3] @ A.T; M = A @ B[:, :3, :3]; M = M / np.linalg.norm(M, axis=1, keepdims=True); return Rig(names, key, parents, P, Q.from_matrix(M)), r, {'A': A, 'joints': jo, 'par': par}

def node_globals(r, t_lookup, order_cache={}):
    j = r.j; nd = j['nodes']; G = [None] * len(nd)
    def loc(i):
        n = nd[i]; o = t_lookup.get(i, {})
        if 'matrix' in n and not o: return np.array(n['matrix'], float).reshape(4, 4).T
        m = np.eye(4); m[:3, :3] = Q.from_quat(o.get('rotation', n.get('rotation', [0, 0, 0, 1]))).as_matrix() * np.array(o.get('scale', n.get('scale', [1, 1, 1])), float); m[:3, 3] = o.get('translation', n.get('translation', [0, 0, 0])); return m
    def go(i, M): G[i] = M @ loc(i); [go(c, G[i]) for c in nd[i].get('children', [])]
    for i in j['scenes'][j.get('scene', 0)]['nodes']: go(i, np.eye(4))
    return G

def load_clip(path, name, fps=30):
    """source clip -> canonical {bone: (n,4) world quats}, hips offset (n,3) in hip heights"""
    rig, r, inf = from_gltf(path); j = r.j; a = next(q for q in j['animations'] if q['name'] == name); ch = []; T = 0
    for c in a['channels']:
        s = a['samplers'][c['sampler']]; t = r.acc(s['input'])[:, 0].astype(float); v = r.acc(s['output']).astype(float); T = max(T, t[-1]); ch.append((c['target'].get('node'), c['target']['path'], t, v))
    n = max(2, round(T * fps) + 1); times = np.linspace(0, T, n); W = {k: [] for k in BONES if k in rig.ix}; H = []; A2 = None; feet = [inf['joints'][rig.ix[k]] for k in ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase')]
    for q in times:
        L = {}
        for node, p, t, v in ch:
            i = min(np.searchsorted(t, q, 'right') - 1, len(t) - 2) if len(t) > 1 else 0; i = max(i, 0)
            if len(t) == 1: x = v[0]
            else:
                f = np.clip((q - t[i]) / (t[i + 1] - t[i]), 0, 1); b = v[i + 1] if p != 'rotation' or v[i] @ v[i + 1] >= 0 else -v[i + 1]; x = v[i] * (1 - f) + b * f
                if p == 'rotation': x = x / np.linalg.norm(x)
            L.setdefault(node, {})[p] = x
        G = node_globals(r, L)
        if A2 is None: # orientation of the animated space: up is +Y, forward from where the toes point
            f = sum((G[feet[i + 1]] - G[feet[i]])[:3, 3] for i in (0, 2)); f[1] = 0; k = np.abs(f).argmax(); z = np.zeros(3); z[k] = np.sign(f[k]); y = np.array([0, 1., 0]); A2 = np.stack([np.cross(y, z), y, z])
        for k in W:
            M = A2 @ G[inf['joints'][rig.ix[k]]][:3, :3]; M = M / np.linalg.norm(M, axis=0, keepdims=True); W[k].append((Q.from_matrix(M) * rig.R[rig.ix[k]].inv()).as_quat())
        H.append(A2 @ G[inf['joints'][rig.ix['Hips']]][:3, 3])
        if len(H) == 1: # length unit of the animated space
            leg = lambda s: sum(np.linalg.norm((G[inf['joints'][rig.ix[s + b]]] - G[inf['joints'][rig.ix[s + c]]])[:3, 3]) for b, c in (('UpLeg', 'Leg'), ('Leg', 'Foot'))); lr = sum(np.linalg.norm(rig.P[rig.ix['Left' + b]] - rig.P[rig.ix['Left' + c]]) for b, c in (('UpLeg', 'Leg'), ('Leg', 'Foot'))); unit = lr / leg('Left')
    # source rest is a T-pose up to small limb offsets: fold those into W so that canonical identity is an exact T-pose
    for k in W: W[k] = (Q.from_quat(np.array(W[k])) * rig.C[k].inv()).as_quat()
    H = np.array(H) * unit; h = np.zeros_like(H); h[:, 1] = (H[:, 1] - 0 - rig.P[rig.ix['Hips']][1]) ; h[:, [0, 2]] = H[:, [0, 2]] - H[:, [0, 2]].mean(0); return {'t': times, 'W': {k: cont(v) for k, v in W.items()}, 'hips': h / rig.hip, 'unit': unit}

def cont(q):
    q = np.array(q, float)
    for i in range(1, len(q)):
        if q[i] @ q[i - 1] < 0: q[i] = -q[i]
    return q

def drive(rig, clip, ground=True):
    """canonical clip -> local tracks for a rig. ground: keep the lowest foot where the clip (on ideal proportions) has it"""
    n = len(clip['t']); N = len(rig.names); WR = [None] * N; WP = [None] * N; rot = {}
    for i in rig.order():
        k = rig.key[i]; p = rig.parents[i]
        lo = (rig.R[p].inv() * rig.R[i]) if p >= 0 else rig.R[i]; lt = rig.R[p].inv().apply(rig.P[i] - rig.P[p]) if p >= 0 else rig.P[i]
        if k in clip['W']: WR[i] = Q.from_quat(clip['W'][k]) * rig.C[k] * rig.R[i]
        else: WR[i] = (WR[p] * lo) if p >= 0 else Q.from_quat(np.tile(lo.as_quat(), (n, 1)))
        L = (WR[p].inv() * WR[i]) if p >= 0 else WR[i]; rot[rig.names[i]] = cont(L.as_quat()); WP[i] = WP[p] + WR[p].apply(lt) if p >= 0 else rig.P[i] + clip['hips'] * rig.hip
    h = clip['hips'] * rig.hip + rig.P[rig.ix['Hips']]
    if ground:
        low = np.min([WP[rig.ix[k]][:, 1] - rig.P[rig.ix[k]][1] for k in ('LeftFoot', 'LeftToeBase', 'RightFoot', 'RightToeBase') if k in rig.ix], 0); want = clip.get('low'); d = (low - (0 if want is None else want * rig.hip))
        if want is None: d = np.full(n, d.min()) # one offset keeps the bounce of the walk
        h[:, 1] -= d
    # frames of the exported armature: hips are the root, so their local track is the world one
    return {'times': clip['t'], 'rot': rot, 'pos': {rig.names[rig.ix['Hips']]: h}}

def skeleton(rig):
    t, r = [], []
    for i in range(len(rig.names)):
        p = rig.parents[i]; t.append(rig.R[p].inv().apply(rig.P[i] - rig.P[p]) if p >= 0 else rig.P[i]); r.append(((rig.R[p].inv() * rig.R[i]) if p >= 0 else rig.R[i]).as_quat())
    G = np.tile(np.eye(4), (len(rig.names), 1, 1)); G[:, :3, :3] = np.stack([q.as_matrix() for q in rig.R]); G[:, :3, 3] = rig.P; return {'names': rig.names, 'parents': rig.parents, 't': t, 'r': r, 'ibm': np.linalg.inv(G)}
