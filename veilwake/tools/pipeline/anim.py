"""Builds game/assets/anim/<hero|colossus>.glb for whatever mixamo-like rig sits in the model GLB.
  python anim.py                       both characters, rigs read from game/assets/models/<name>.glb
  python anim.py hero --rig=x.glb --out=y.glb   (also writes the hero's _FX vertex attribute into the rig file, --nofx to leave it alone)
Walk, run and idle come from assets-src/anim/canon.npz (mixamo clips already lifted to canonical space; `anim.py --lift DIR` rebuilds it
from Xbot.glb and Soldier.glb). Everything else is keyed below as poses in body-relative terms, so it fits any proportions."""
import os, sys
import numpy as np
from scipy.interpolate import PchipInterpolator
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glb
from rig import *
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.join(HERE, '../../game/assets'); CANON = os.path.join(HERE, '../../assets-src/anim/canon.npz'); FPS = 30

# ---------- canonical library
LIFT = {'idle': ('Xbot', 'idle'), 'walk': ('Xbot', 'walk'), 'run': ('Xbot', 'run'), 'walk_m': ('Soldier', 'Walk'), 'run_m': ('Soldier', 'Run'), 'sneak': ('Xbot', 'sneak_pose')}
def lift(d):
    o = {}
    for k, (f, n) in LIFT.items():
        c = load_clip(f'{d}/{f}.glb', n); o[k + '/t'] = c['t'].astype(np.float32); o[k + '/hips'] = c['hips'].astype(np.float32)
        for b, q in c['W'].items(): o[f'{k}/W/{b}'] = q.astype(np.float32)
    os.makedirs(os.path.dirname(CANON), exist_ok=True); np.savez_compressed(CANON, **o); print('lifted', len(LIFT), 'clips', os.path.getsize(CANON))
def canon(name):
    z = np.load(CANON); W = {k.split('/')[-1]: z[k].astype(float) for k in z.files if k.startswith(name + '/W/')}; return {'t': z[name + '/t'].astype(float), 'hips': z[name + '/hips'].astype(float), 'W': W}

# ---------- pose solver
X, Y, Z = np.eye(3)
def nrm(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)
def fr(d, n): d = nrm(d); n = nrm(n - d * (n * d).sum(-1, keepdims=True)); return np.stack([d, n, np.cross(d, n)], -1)
def mats(d, n, d0, n0): return Q.from_matrix(fr(d, n) @ fr(np.asarray(d0, float), np.asarray(n0, float)).T)
def eul(e): e = np.atleast_2d(e); return Q.from_euler('YXZ', np.stack([e[:, 1], e[:, 0], e[:, 2]], 1), degrees=True) # pitch(+forward) yaw(+left) roll(+to the right side)

class Body:
    """T-pose offsets of a rig, for the leg solver"""
    def __init__(s, rig):
        o = lambda a, b: rig.C[a].apply(rig.P[rig.ix[b]] - rig.P[rig.ix[a]]); s.rig = rig; s.leg = {k: (o('Hips', k + 'UpLeg'), np.linalg.norm(o(k + 'UpLeg', k + 'Leg')), np.linalg.norm(o(k + 'Leg', k + 'Foot'))) for k in ('Left', 'Right')}; s.hip = rig.hip; s.h0 = rig.P[rig.ix['Hips']]; s.ank = {k: rig.P[rig.ix[k + 'Foot']] for k in ('Left', 'Right')}

def fingers(W, s, m, hw, cu):
    """cu (n,2): curl 0 straight .. 1 fist, spread. Little finger curls most, the thumb folds across"""
    for i, fn in enumerate(('Index', 'Middle', 'Ring', 'Pinky')):
        q = hw
        for j in (1, 2, 3): e = cu[:, 0] * (62, 78, 45)[j - 1] * (1 + .10 * i) - 4; q = q * Q.from_euler('ZY', np.stack([-m * e, m * (cu[:, 1] * (i - 1.3) * 14 if j == 1 else 0 * e)], 1), degrees=True); W[f'{s}Hand{fn}{j}'] = q
    q = hw
    for j in (1, 2, 3): q = q * Q.from_euler('YZ', np.stack([m * cu[:, 0] * (14, 22, 26)[j - 1], -m * cu[:, 0] * (12, 6, 4)[j - 1]], 1), degrees=True); W[f'{s}HandThumb{j}'] = q
def relax(c, curl, spread, alive=0.):
    """the captured clips come with clenched fists: open them into a loose hand that breathes a little"""
    n = len(c['t']); W = c['W']; a = np.arange(n) / (n - 1) * 2 * np.pi
    for s, m, ph in (('Left', 1., 0.), ('Right', -1., 1.9)):
        R = {}; fingers(R, s, m, Q.from_quat(W[s + 'Hand']), np.stack([curl + alive * np.sin(a + ph), np.full(n, spread)], 1)); W.update({k: cont(v.as_quat()) for k, v in R.items()})
    return c

DEF = dict(hip=[0, 0, 0], hipR=[0, 0, 0], sp=[0, 0, 0], nk=[0, 0, 0], shL=[0, 0], shR=[0, 0], cL=[.28, .1], cR=[.28, .1], legL=[0, 0, 0, 0, 6, .10, 0], legR=[0, 0, 0, 0, 6, .10, 0])
def solve(ch, body, air):
    """channels (n,k arrays) -> canonical clip. Arm vectors are written for a character's own side: x is OUTWARD, in the chest frame"""
    n = len(ch['hip']); W = {}; hipR = eul(ch['hipR']); W['Hips'] = hipR; p = hipR
    for b, k in (('Spine', .30), ('Spine1', .35), ('Spine2', .35)): p = p * eul(ch['sp'] * k); W[b] = p
    chest = p
    for b, k in (('Neck', .42), ('Head', .58)): p = p * eul(ch['nk'] * k); W[b] = p
    hp = body.h0 + ch['hip'] * body.hip
    for s, m in (('Left', 1.), ('Right', -1.)):
        c = s[0]; M = np.array([m, 1, 1]); sh = ch['sh' + c]; clav = chest * Q.from_euler('ZY', np.stack([sh[:, 0] * m, -sh[:, 1] * m], 1), degrees=True); W[s + 'Shoulder'] = clav
        U, F, H, Pn = (nrm(ch['a' + c][:, i * 3:i * 3 + 3]) * M for i in range(4)); d0 = X * m; h0 = -Y * m; n1 = np.cross(U, F); n1 = n1 + np.cross(U, Z * 1.) * .04 * 1.; A = mats(U, n1, d0, h0); W[s + 'Arm'] = chest * A; B = mats(F, n1, d0, h0); hand = mats(H, Pn, d0, -Y)
        a = B.apply(np.tile(-Y, (n, 1))); f = nrm(F); b_ = Pn - f * (Pn * f).sum(1, keepdims=True); a = a - f * (a * f).sum(1, keepdims=True); tw = np.unwrap(np.arctan2((np.cross(a, b_) * f).sum(1), (a * b_).sum(1))); W[s + 'ForeArm'] = chest * Q.from_rotvec(f * (np.clip(tw, -2.4, 2.4) * .55)[:, None]) * B; W[s + 'Hand'] = chest * hand
        fingers(W, s, m, W[s + 'Hand'], ch['c' + c])
        L = ch['leg' + c]; off, l1, l2 = body.leg[s]; h = hp + hipR.apply(off); base = body.ank[s] + np.stack([m * L[:, 0], L[:, 1], L[:, 2]], 1) * body.hip; fY = Q.from_euler('YX', np.stack([m * L[:, 4], L[:, 3]], 1), degrees=True); kd = np.stack([m * L[:, 5], np.zeros(n), np.ones(n)], 1)
        if air: base = hp + hipR.apply(base - body.h0); fY = hipR * fY; kd = hipR.apply(kd)
        D = base - h; ln = np.linalg.norm(D, axis=1, keepdims=True); d = np.clip(ln, abs(l1 - l2) * 1.05, (l1 + l2) * .9985); D = D / ln; kd = nrm(kd - D * (kd * D).sum(1, keepdims=True)); ca = np.clip((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1); kn = h + D * l1 * ca + kd * l1 * np.sqrt(1 - ca * ca); an = h + D * d; nn = np.cross(kd, D)
        W[s + 'UpLeg'] = mats(kn - h, nn, -Y, X); W[s + 'Leg'] = mats(an - kn, nn, -Y, X); W[s + 'Foot'] = fY; W[s + 'ToeBase'] = fY * Q.from_euler('X', L[:, 6:7], degrees=True)
    return {'W': {k: cont(v.as_quat()) for k, v in W.items()}, 'hips': ch['hip'].copy()}

def pose_of(c, i=0):
    """read a canonical frame back as channels, so that keyed clips can leave from and return to the idle"""
    q = {k: Q.from_quat(v[i]) for k, v in c['W'].items()}; ch = q['Spine2'].inv(); o = {}
    for s, m in (('L', 1.), ('R', -1.)):
        n = 'Left' if s == 'L' else 'Right'; M = np.array([m, 1, 1]); o['a' + s] = np.concatenate([(ch * q[n + 'Arm']).apply(X * m) * M, (ch * q[n + 'ForeArm']).apply(X * m) * M, (ch * q[n + 'Hand']).apply(X * m) * M, (ch * q[n + 'Hand']).apply(-Y) * M])
    e = lambda r: r.as_euler('YXZ', degrees=True)[[1, 0, 2]]; o['hipR'] = e(q['Hips']); o['sp'] = e(q['Hips'].inv() * q['Spine2']); o['nk'] = e(q['Spine2'].inv() * q['Head']); o['hip'] = c['hips'][i].copy(); return o

def A(u, f, h=None, p=None): h = f if h is None else h; return np.array([*u, *f, *h, *(p if p is not None else (-.7, 0, -.7))], float)
def track(keys, T, lag, loop, n):
    """keys [(t, {channel: value})]. Monotone cubic per channel: eases in and out of every pose without overshoot; lag gives overlap"""
    t = np.linspace(0, T, n); names = {k for _, d in keys for k in d} | set(DEF); out = {}
    for k in names:
        ks = [(a, np.asarray(d[k], float)) for a, d in keys if k in d]
        if not ks: ks = [(0, np.asarray(DEF[k], float))]
        q = np.array([a for a, _ in ks]); v = np.array([b for _, b in ks]); tt = t - lag.get(k, 0)
        if len(q) == 1: out[k] = np.repeat(v, n, 0); continue
        if loop: q = np.r_[q[:-1] - T, q[:-1], q[:-1] + T, q[0] + 2 * T]; v = np.r_[v[:-1], v[:-1], v[:-1], v[:1]]
        out[k] = PchipInterpolator(q, v, axis=0)(np.clip(tt, q[0], q[-1]))
    return t, out
def osc(t, T, k, ph=0.): return np.sin(t / T * 2 * np.pi * k + ph) # k whole cycles per loop
def make(keys, T, body, lag={}, loop=False, air=False, add=None, low=None):
    n = round(T * FPS) + 1; t, ch = track(keys, T, lag, loop, n)
    if add: add(t, ch)
    if loop:
        for k in ch: ch[k][-1] = ch[k][0]
    c = solve(ch, body, air); c['t'] = t
    if low is not None: c['low'] = np.asarray(low(t) if callable(low) else np.full(n, low))
    return c

# ---------- hero clips
LAG = {'aL': .035, 'aR': .035, 'nk': .05, 'cL': .08, 'cR': .08}
def hero(body):
    C = {}; idle = canon('idle'); I = pose_of(idle); C['idle'] = relax(idle, .25, .4, .05); C['walk'] = relax(canon('walk'), .28, .35, .05); C['run'] = relax(canon('run'), .50, .1, .05)
    flat = dict(legL=DEF['legL'], legR=DEF['legR'], shL=[0, 0], shR=[0, 0], cL=[.30, .15], cR=[.30, .15]); I = {**I, **flat}
    # legs of the idle stance, read as foot offsets from the rest pose
    st = dict(legL=[.012, 0, .035, 0, 14, .16, 0], legR=[.018, 0, -.030, 0, 20, .22, 0]); I.update(st)
    # JUMP: leaves the ground already uncoiling, right knee drives up, arms open into the apex
    C['jump'] = make([
        (0, dict(hip=[0, -.10, 0], hipR=[14, 0, 0], sp=[16, 0, 0], nk=[-10, 0, 0], aL=A((.35, -.80, -.50), (.30, -.85, .15)), aR=A((.35, -.80, -.50), (.30, -.85, .15)), legL=[.02, .10, -.02, 12, 5, .1, -10], legR=[.02, .13, .06, 18, 5, .1, -10], shL=[0, -6], shR=[0, -6])),
        (.10, dict(hip=[0, 0, 0], hipR=[2, 0, 0], sp=[-4, 0, 0], nk=[-12, 0, 0], aL=A((.55, -.45, .55), (.45, .10, .85)), aR=A((.55, -.30, .60), (.45, .25, .85)), legL=[0, .00, -.05, 48, 4, .05, 12], legR=[0, .10, .06, 40, 4, .08, 5], shL=[8, 8], shR=[8, 8])),
        (.28, dict(hip=[0, 0, 0], hipR=[4, -6, 0], sp=[-7, 5, 3], nk=[-8, 0, 0], aL=A((.86, .10, .20), (.80, .42, .30), (.86, .30, .1), (-.2, -.9, .3)), aR=A((.82, .22, .10), (.72, .58, .25), (.80, .45, .05), (-.2, -.9, .3)), legL=[.01, .06, -.16, 56, 4, .08, 10], legR=[.01, .40, .20, 34, 4, .15, 6], shL=[12, 0], shR=[14, 0], cL=[.12, .7], cR=[.12, .7])),
        (.55, dict(hip=[0, 0, 0], hipR=[7, -4, 0], sp=[0, 4, 2], nk=[-4, 0, 0], aL=A((.92, .02, .02), (.90, .28, .18), (.95, .12, .05), (-.1, -.98, .1)), aR=A((.90, .12, .0), (.86, .40, .16), (.94, .22, .0), (-.1, -.98, .1)), legL=[.02, .15, -.15, 44, 4, .1, 8], legR=[.02, .30, .14, 30, 4, .15, 5])),
    ], .55, body, LAG, air=True)
    # FALL: loop, arms ride the air, legs slowly treading
    def f(t, ch): ch['aL'][:, 1] += .10 * osc(t, 1.2, 1); ch['aR'][:, 1] += .10 * osc(t, 1.2, 1, 1.3); ch['aL'][:, 4] += .14 * osc(t, 1.2, 1, -.5); ch['aR'][:, 4] += .14 * osc(t, 1.2, 1, .8); ch['hipR'][:, 2] += 2.5 * osc(t, 1.2, 1, .4); ch['nk'][:, 0] += 1.5 * osc(t, 1.2, 2)
    k0 = dict(hip=[0, 0, 0], hipR=[10, 0, 0], sp=[4, 0, 0], nk=[8, 0, 0], aL=A((.94, .10, -.06), (.84, .50, .16), (.92, .30, -.1), (.1, -.9, .4)), aR=A((.92, .20, -.10), (.80, .58, .10), (.90, .38, -.2), (.2, -.85, .5)), shL=[8, -4], shR=[10, -4], cL=[.10, .9], cR=[.10, .9], legL=[.03, .12, -.12, 40, 5, .12, 8], legR=[.03, .26, .10, 30, 5, .18, 6])
    C['fall'] = make([(0, k0), (.6, dict(legL=[.03, .25, .08, 32, 5, .15, 6], legR=[.03, .12, -.12, 42, 5, .12, 8])), (1.2, k0)], 1.2, body, {}, True, True, f)
    # GLIDE: a held swan, wings of light carried on open arms, legs trailing one behind the other
    def g(t, ch):
        T = 4.
        for c, s, p in (('aL', 1, 0.), ('aR', -1, .9)): ch[c][:, 1] += .055 * osc(t, T, 2, p) + .03 * osc(t, T, 5, p); ch[c][:, 4] += .085 * osc(t, T, 2, p - .7) + .04 * osc(t, T, 5, p - .8); ch[c][:, 7] += .13 * osc(t, T, 2, p - 1.4) + .05 * osc(t, T, 5, p - 1.6)
        ch['hipR'][:, 2] += 3.5 * osc(t, T, 1); ch['hipR'][:, 1] += 2. * osc(t, T, 1, 1.2); ch['hipR'][:, 0] += 2. * osc(t, T, 2, .5); ch['sp'][:, 2] -= 3. * osc(t, T, 1, -.4); ch['nk'][:, 2] -= 2. * osc(t, T, 1, -.8)
        for c, p in (('legL', 0.), ('legR', 1.7)): ch[c][:, 1] += .018 * osc(t, T, 3, p); ch[c][:, 2] += .035 * osc(t, T, 2, p); ch[c][:, 3] += 4 * osc(t, T, 3, p - .8)
        ch['hip'][:, 1] += .012 * osc(t, T, 2)
    C['glide'] = make([(0, dict(hip=[0, 0, 0], hipR=[60, 0, 0], sp=[-13, 0, 0], nk=[-38, 0, 0], shL=[4, -10], shR=[4, -10], aL=A((.96, .10, -.12), (.985, .12, .06), (.98, -.02, .10), (-.05, -.35, .93)), aR=A((.96, .10, -.12), (.985, .12, .06), (.98, -.02, .10), (-.05, -.35, .93)), cL=[.04, 1.], cR=[.04, 1.], legL=[-.005, .035, -.17, 66, 3, .04, 14], legR=[.0, .085, -.29, 70, 4, .06, 16]))], 4., body, {}, True, True, g)
    # LAND: compress, one hand low, then rise through the hips into the idle
    C['land'] = make([
        (0, dict(hip=[0, -.10, 0], hipR=[14, 0, 0], sp=[8, 0, 0], nk=[-4, 0, 0], aL=A((.80, .05, -.10), (.80, .10, .30)), aR=A((.80, .05, -.10), (.80, .10, .30)), legL=[.03, 0, .07, 0, 16, .30, 0], legR=[.03, 0, -.05, 0, 18, .32, 0])),
        (.09, dict(hip=[0, -.30, -.02], hipR=[30, 4, 0], sp=[26, -4, 0], nk=[-26, 0, 0], shL=[6, 4], shR=[-4, 8], aL=A((.80, -.40, -.35), (.70, -.30, .10)), aR=A((.38, -.82, .40), (.10, -.80, .55), (.0, -.75, .65), (-.5, -.6, -.6)), cL=[.15, .8], cR=[.15, .8], legL=[.03, 0, .07, 0, 16, .42, 0], legR=[.03, 0, -.05, 2, 18, .45, 0])),
        (.24, dict(hip=[0, -.21, -.01], hipR=[20, 2, 0], sp=[18, -2, 0], nk=[-16, 0, 0], aL=A((.62, -.70, -.15), (.50, -.72, .30)), aR=A((.42, -.86, .10), (.24, -.80, .50)))),
        (.62, dict(hip=I['hip'], hipR=I['hipR'], sp=I['sp'], nk=I['nk'], aL=I['aL'], aR=I['aR'], shL=[0, 0], shR=[0, 0], cL=I['cL'], cR=I['cR'], legL=I['legL'], legR=I['legR'])),
    ], .62, body, LAG, low=0.)
    # ATTUNE: gathers light at the heart, then opens the whole right side to the world
    C['attune'] = make([
        (0, I),
        (.20, dict(hip=[.008, -.055, -.012], hipR=[5, -16, 0], sp=[10, -14, -2], nk=[14, 10, 4], shR=[2, 12], aR=A((.18, -.80, .58), (-.72, .32, .60), (-.70, .55, .30), (-.35, -.15, -.92)), cR=[.55, .1], aL=A((.40, -.86, -.32), (.22, -.90, .36)))),
        (.46, dict(hip=[-.006, .004, .028], hipR=[-3, 12, 0], sp=[-13, 16, 3], nk=[-14, 6, -4], shR=[18, -2], shL=[4, -10], aR=A((.70, .46, .55), (.58, .62, .53), (.42, .84, .34), (.10, -.34, .94)), cR=[.02, 1.], aL=A((.62, -.70, -.36), (.58, -.72, .36), (.62, -.70, .33), (-.2, -.3, .9)), cL=[.10, .8], legL=[.012, 0, .035, 0, 14, .16, 0], legR=[.018, 0, -.030, 6, 20, .22, -6])),
        (.72, dict(hip=[-.006, .002, .030], hipR=[-3, 13, 0], sp=[-14, 17, 3], nk=[-15, 6, -4], shR=[17, -2], aR=A((.78, .40, .48), (.70, .56, .44), (.56, .80, .22), (.10, -.24, .96)), cR=[.04, .9], aL=A((.64, -.68, -.36), (.60, -.70, .38), (.64, -.68, .36), (-.2, -.3, .9)))),
        (1.0, {**I, 'hip': [0, -.012, 0], 'aR': A((.44, -.80, .30), (.32, -.60, .70), (.34, -.62, .70), (-.45, -.55, .55)), 'cR': [.18, .4]}),
    ], 1.0, body, {**LAG, 'aR': .02, 'cR': .10}, low=0.)
    # LOOK: head back, chest open, weight sinking onto one leg. breathes, loops
    def l(t, ch): b = osc(t, 6., 2); ch['sp'][:, 0] -= 1.6 * b; ch['shL'][:, 0] += 1.4 * b; ch['shR'][:, 0] += 1.4 * b; ch['nk'][:, 1] += 7 * osc(t, 6., 1); ch['nk'][:, 0] += 2.5 * osc(t, 6., 1, 1.) - .6 * b; ch['hip'][:, 0] += .008 * osc(t, 6., 1, .5); ch['aL'][:, 4] += .02 * b; ch['aR'][:, 4] += .02 * osc(t, 6., 2, -.5); ch['cL'][:, 0] += .06 * osc(t, 6., 1); ch['cR'][:, 0] += .06 * osc(t, 6., 1, 2.)
    C['look'] = make([(0, dict(hip=[.020, -.012, -.010], hipR=[-4, -5, -2], sp=[-9, 4, 3], nk=[-33, 2, 2], shL=[2, -5], shR=[2, -5], aL=A((.36, -.92, -.16), (.30, -.90, .30), (.32, -.92, .22), (-.55, -.10, .82)), aR=A((.34, -.93, -.14), (.26, -.90, .34), (.28, -.92, .26), (-.62, -.10, .78)), cL=[.20, .4], cR=[.18, .5], legL=[.015, 0, .050, 0, 14, .18, 0], legR=[.022, 0, -.045, 0, 24, .26, 0]))], 6., body, {}, True, add=l, low=0.)
    # KNEEL: right knee down, hand to the heart, head bows last
    C['kneel'] = make([
        (0, I),
        (.55, dict(hip=[0, -.20, .02], hipR=[10, 0, 0], sp=[8, 0, 0], nk=[-4, 0, 0], legL=[.03, 0, .20, 0, 8, .16, 0], legR=[.02, .01, -.16, 26, 6, .10, -24], aR=A((.34, -.90, .10), (.0, -.50, .85)), aL=A((.42, -.88, .10), (.30, -.70, .62)))),
        (1.35, dict(hip=[0, -.468, -.012], hipR=[6, 0, 0], sp=[12, 0, 0], nk=[4, 0, 0], legL=[.035, 0, .205, 0, 8, .18, 0], legR=[.02, .055, -.335, 58, 4, .08, -56], shR=[0, 10], aR=A((.34, -.90, .26), (-.86, .30, .40), (-.88, .42, .02), (-.05, -.10, -.98)), aL=A((.34, -.62, .70), (.05, -.62, .78), (-.05, -.70, .70), (-.35, -.80, -.45)), cR=[.10, .3], cL=[.35, .2])),
        (2.2, dict(hip=[0, -.474, -.016], hipR=[9, 0, 0], sp=[21, 0, 0], nk=[26, 0, 0])),
        (2.6, dict(hip=[0, -.474, -.016], hipR=[9, 0, 0], sp=[20, 0, 0], nk=[25, 0, 0])),
    ], 2.6, body, {'aL': .04, 'aR': .06, 'nk': .12}, low=None)
    # OFFER: sinks onto his heels and holds an open palm out to something small (extra clip for the Nim beat)
    C['offer'] = make([
        (0, I),
        (.8, dict(hip=[0, -.36, -.02], hipR=[16, 0, 0], sp=[12, 0, 0], nk=[-8, 0, 0], legL=[.035, 0, .17, 0, 10, .25, 0], legR=[.02, .05, -.17, 44, 8, .20, -42], aR=A((.30, -.86, .42), (-.05, -.20, .98)), aL=A((.40, -.78, .48), (.0, -.75, .66)))),
        (1.5, dict(hip=[0, -.395, .0], hipR=[20, 6, 0], sp=[14, 8, 0], nk=[-12, -8, 6], shR=[0, 14], aR=A((.16, -.52, .84), (-.02, -.06, 1.), (.0, .02, 1.), (.08, .99, .0)), cR=[.10, .5], aL=A((.36, -.72, .60), (-.10, -.80, .58), (-.2, -.8, .5), (-.3, -.7, -.6)))),
        (2.2, dict(hip=[0, -.392, .0], sp=[13, 8, 0], nk=[-10, -8, 9])),
    ], 2.2, body, {'aR': .10, 'nk': .1, 'cR': .15}, low=None)
    return C

# ---------- colossus clips: the same body language at geological speed
def colossus(body):
    C = {}; hang = A((.36, -.92, .04), (.26, -.94, .22), (.20, -.95, .22), (-.90, -.10, .25)); T = 12.
    b0 = dict(hip=[0, 0, 0], hipR=[2, 0, 0], sp=[6, 0, 0], nk=[8, 0, 0], shL=[-2, 2], shR=[-2, 2], aL=hang, aR=hang, cL=[.22, .4], cR=[.22, .4], legL=[.03, 0, .02, 0, 10, .12, 0], legR=[.03, 0, -.03, 0, 14, .14, 0])
    def i(t, ch): b = osc(t, T, 2); ch['sp'][:, 0] -= 2.2 * b; ch['shL'][:, 0] += 2 * b; ch['shR'][:, 0] += 2 * b; ch['nk'][:, 1] += 9 * osc(t, T, 1); ch['nk'][:, 0] += 2.5 * osc(t, T, 1, 1.2); ch['hipR'][:, 2] += 1.2 * osc(t, T, 1, .6); ch['hip'][:, 0] += .012 * osc(t, T, 1, .6); ch['aL'][:, 3] += .06 * osc(t, T, 1, -.4); ch['aR'][:, 3] += .06 * osc(t, T, 1, .9); ch['aL'][:, 8] += .08 * osc(t, T, 1, -1.2); ch['aR'][:, 8] += .08 * osc(t, T, 1, .2)
    C['idle'] = make([(0, b0)], T, body, {}, True, add=i, low=0.)
    C['reach'] = make([
        (0, b0), (1.6, dict(hipR=[5, -5, 0], sp=[10, -5, 0], nk=[14, 4, 0], shR=[2, 8], aR=A((.34, -.86, .36), (.10, -.62, .78), (.05, -.85, .50), (-.75, -.50, -.40)))),
        (4.2, dict(hip=[0, -.02, .04], hipR=[10, 8, 0], sp=[15, 9, 0], nk=[14, -6, 0], shR=[6, 18], aR=A((.24, -.18, .95), (.04, -.12, .99), (.0, -.16, .98), (.12, .95, .25)), cR=[.18, .5], aL=A((.42, -.88, -.18), (.30, -.92, .22)), legL=[.03, 0, .02, 0, 10, .12, 0], legR=[.03, 0, -.03, 4, 14, .14, -4])),
        (5.4, dict(hip=[0, -.022, .045], hipR=[11, 9, 0], sp=[16, 10, 0], nk=[16, -6, 4], aR=A((.24, -.14, .96), (.03, -.10, .99), (.0, .02, 1.), (.10, .98, .0)), cR=[.06, .8])), (6.5, dict(sp=[15.5, 10, 0], cR=[.10, .7]))], 6.5, body, {'aR': .25, 'cR': .5, 'nk': .3, 'aL': .3}, low=0.)
    C['kneel'] = make([
        (0, b0), (1.0, dict(hipR=[4, 0, 0], sp=[8, 0, 0], nk=[14, 0, 0])),
        (2.6, dict(hip=[0, -.22, .02], hipR=[14, 0, 0], sp=[14, 0, 0], nk=[10, 0, 0], legL=[.05, 0, .22, 0, 8, .16, 0], legR=[.03, .01, -.17, 28, 6, .10, -26], aL=A((.45, -.86, .20), (.30, -.72, .62)), aR=A((.48, -.86, .05), (.38, -.84, .38)))),
        (4.4, dict(hip=[0, -.468, -.012], hipR=[10, 0, 0], sp=[18, 0, 0], nk=[16, 0, 0], legL=[.05, 0, .205, 0, 8, .20, 0], legR=[.03, .055, -.335, 58, 4, .08, -56], aL=A((.34, -.60, .72), (.05, -.62, .78), (-.05, -.70, .70), (-.35, -.80, -.45)), aR=A((.40, -.88, .24), (.22, -.90, .36), (.15, -.85, .50), (-.5, -.6, -.6)), cR=[.12, .7])),
        (6.0, dict(hip=[0, -.474, -.016], hipR=[14, 0, 0], sp=[29, 0, 0], nk=[33, 0, 0])), (6.6, dict(sp=[28, 0, 0], nk=[32, 0, 0]))], 6.6, body, {'nk': .35, 'aL': .2, 'aR': .25, 'cR': .4}, low=None)
    return C

# ---------- per-vertex facts about the hero that no texture holds, written into his model as attribute _FX (4 bytes: occlusion, hair, loose cloth, skin)
def hero_fx(path):
    """occlusion: rays against his own body in the bind pose. hair and skin: by colour, cleaned up by neighbourhood. cloth: thin sheets that hang below the belt, 0 at the seam .. 1 at the hem"""
    import io, json, struct
    from PIL import Image
    import bpy  # brings mathutils along
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    r = glb.Reader(path); j = r.j; pr = j['meshes'][0]['primitives'][0]; at = pr['attributes']; P = r.acc(at['POSITION']).astype(float); UV = r.acc(at['TEXCOORD_0']); T = r.acc(pr['indices']).reshape(-1, 3).astype(int)
    _, first, inv = np.unique(np.round(P * 2e4).astype(int), axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); V = P[first]; F = inv[T]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; n = len(V)
    fn = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); N = np.zeros_like(V); [np.add.at(N, F[:, k], fn) for k in range(3)]; N = nrm(N)
    e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]); e = np.vstack([e, e[:, ::-1]]); M = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), (n, n)).tocsr(); M.data[:] = 1; D = np.asarray(M.sum(1)).ravel().clip(1)
    def blur(x, k):
        for _ in range(k): x = .4 * x + .6 * (M @ x) / D
        return x
    tree = BVHTree.FromPolygons(V.tolist(), F.tolist())
    # occlusion, 72 cosine weighted rays, near hits count most
    m = 72; i = np.arange(m) + .5; ph = i * 2.399963; rr = np.sqrt(i / m); H = np.stack([rr * np.cos(ph), rr * np.sin(ph), np.sqrt(1 - i / m)], 1); R0 = .30; ao = np.zeros(n)
    for v in range(n):
        nn = N[v]; a = nrm(np.cross(nn, X if abs(nn[0]) < .8 else Y)); W = H @ np.stack([a, np.cross(nn, a), nn]); o = Vector(V[v] + nn * .0025); h = 0.
        for w in W:
            d = tree.ray_cast(o, Vector(w), R0)[3]
            if d is not None: h += (1 - d / R0) ** 1.5
        ao[v] = 1 - h / m
    ao = blur(ao, 1)
    # colour per vertex, from the middle of its triangles so that seams never bleed in
    def pic(key): im = j['images'][j['textures'][j['materials'][0]['pbrMetallicRoughness'][key]['index']]['extensions']['EXT_texture_webp']['source']]; bv = j['bufferViews'][im['bufferView']]; return np.asarray(Image.open(io.BytesIO(r.bin[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB').resize((1024, 1024), Image.BOX)) / 255.
    tex = np.dstack([pic('baseColorTexture'), pic('metallicRoughnessTexture')[..., 2]]); c = np.zeros((n, 4)); k = np.zeros(n)
    for w in ([.6, .2, .2], [.2, .6, .2], [.2, .2, .6]):
        q = (UV[T] * np.array(w)[None, :, None]).sum(1); t = tex[(q[:, 1] * 1024).astype(int) % 1024, (q[:, 0] * 1024).astype(int) % 1024]
        for a in range(3): u = inv[T[:, a]]; s = w[a]; np.add.at(c, u, t * s); np.add.at(k, u, s)
    c /= k[:, None]; g, b, L, me = c[:, 1] / c[:, 0], c[:, 2] / c[:, 0], c[:, :3].max(1), c[:, 3]; top = V[:, 1].max(); s = top / 1.85; y = V[:, 1] / s; ax = np.abs(V[:, 0]) / s
    skin = (L > .60) & ((L - .73) * 4 + (.79 - g) * 15 > 0) & (b > .55) & (me < .4) & ((y > 1.45) | (ax > .22))
    hair = (L > .50) & (g > .77) & (b < .70) & (me < .35) & (y > 1.24) & (ax < .17) & ~skin; rows = hair[e[:, 0]] & hair[e[:, 1]]; _, lab = connected_components(coo_matrix((np.ones(rows.sum()), (e[rows, 0], e[rows, 1])), (n, n))); keep = {lab[v] for v in np.where(hair & (y > 1.6))[0]}; hair &= np.isin(lab, list(keep))
    hair = np.clip(blur(blur(hair.astype(float), 4) > .5, 2), 0, 1); skin = np.clip(blur(blur(skin.astype(float), 2) > .5, 1), 0, 1)
    # cloth: below the belt a sheet has its other side within 4 cm, a leg does not
    thin = np.zeros(n)
    for v in np.where((y < 1.0) & (y > .40) & (ax < .30))[0]:
        d = tree.ray_cast(Vector(V[v] - N[v] * .0015), Vector(-N[v]), .2)[3]; thin[v] = d is not None and d < .040
    thin = blur((blur(thin, 6) > .45).astype(float), 5); rad = np.hypot(V[:, 0], V[:, 2]) / s; t = np.clip((.93 - y) / .46, 0, 1); cloth = np.clip(thin, 0, 1) * t * t * (3 - 2 * t); cloth = blur(cloth, 3)
    ins = blur((thin > .5) * ((N[:, [0, 2]] * V[:, [0, 2]]).sum(1) < 0) * 1., 1); ao = ao * (1 - .5 * np.clip(ins, 0, 1)) # the lining of the coat never sees the sky
    fx = (np.stack([np.clip(ao, 0, 1), hair, cloth, skin], 1)[inv] * 255 + .5).astype(np.uint8)
    raw = open(path, 'rb').read(); jl = struct.unpack('<I', raw[12:16])[0]; B = bytearray(raw[28 + jl:])
    if '_FX' in at: a = j['accessors'][at['_FX']]; o = j['bufferViews'][a['bufferView']]['byteOffset']; B[o:o + fx.nbytes] = fx.tobytes()
    else:
        while len(B) % 4: B.append(0)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': fx.nbytes, 'target': 34962}); B += fx.tobytes(); j['accessors'].append({'bufferView': len(j['bufferViews']) - 1, 'componentType': 5121, 'normalized': True, 'count': len(fx), 'type': 'VEC4'}); at['_FX'] = len(j['accessors']) - 1; j['buffers'][0]['byteLength'] = len(B)
    t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4)
    with open(path, 'wb') as f: f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(t) + len(B)) + struct.pack('<II', len(t), 0x4E4F534A) + t + struct.pack('<II', len(B), 0x004E4942) + bytes(B))
    print(f'_FX: occlusion mean {ao.mean():.2f}, hair {hair.mean():.1%}, cloth {(cloth > .05).mean():.1%}, skin {skin.mean():.1%} of {n} points')

LOOPS = {'idle', 'walk', 'run', 'fall', 'glide', 'look'}
def bake(name, rig_path, out):
    if not os.path.exists(rig_path): print('no rig at', rig_path); return
    rig, _, _ = from_gltf(rig_path); body = Body(rig); clips = {'hero': hero, 'colossus': colossus}[name](body); anims = []
    miss = [b for b in CORE if b not in rig.ix]
    for n, c in clips.items():
        a = drive(rig, c, ground=n not in ('jump', 'fall', 'glide')) if 'low' in c or n not in ('kneel', 'offer') else drive(rig, c, ground=False)
        a['name'] = n; anims.append(a)
    os.makedirs(os.path.dirname(out), exist_ok=True); glb.write(out, skel=skeleton(rig), anims=anims); print(out.split('/')[-1], [f"{a['name']} {a['times'][-1]:.2f}s" for a in anims], os.path.getsize(out), 'bytes', 'missing bones: ' + ', '.join(miss) if miss else '')

if __name__ == '__main__':
    o = dict(a[2:].split('=', 1) if '=' in a else (a[2:], True) for a in sys.argv[1:] if a.startswith('--')); names = [a for a in sys.argv[1:] if not a.startswith('--')]
    if 'lift' in o: lift(names[0]); sys.exit()
    for n in names or ['hero', 'colossus']:
        if n == 'hero' and 'nofx' not in o: hero_fx(o.get('rig') or f'{GAME}/models/{n}.glb')
        bake(n, o.get('rig') or f'{GAME}/models/{n}.glb', o.get('out') or f'{GAME}/anim/{n}.glb')
