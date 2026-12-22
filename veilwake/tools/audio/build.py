#!/usr/bin/env python3
"""Turns raw generations into game/assets/audio/*.mp3. Needs numpy + ffmpeg.
usage: python3 tools/audio/build.py RAW_DIR [id ...]
RAW_DIR holds the untouched downloads: <line id>.mp3, music_<cue>.mp3, <sfx take>.mp3 (see tools/audio/manifest.json for prompts).
Also writes game/src/audio/tables.js with exact loop periods (looped files are periodic past their loop point, so encoder padding never matters)."""
import json, os, re, subprocess, sys
import numpy as np
SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = os.path.normpath(HERE + '/../../game'); OUT = GAME + '/assets/audio'
MAN = json.load(open(HERE + '/manifest.json'))
RAW = sys.argv[1]; ONLY = set(sys.argv[2:])
rng = np.random.default_rng(7)

# ---------- io ----------
def load(name, ch=2):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{RAW}/{name}.mp3', '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, ch).astype(np.float64)
def lufs(x):
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True)
    m = re.findall(r'I:\s+(-?[\d.]+|-inf) LUFS', r.stderr.decode()); return float(m[-1]) if m and 'inf' not in m[-1] else -70.0
def limit(x, ceil=0.84):  # look-ahead peak limiter, 4 ms
    p = np.abs(x).max(1); w = int(SR * .004); g = np.minimum(1, ceil / np.maximum(p, 1e-9))
    if g.min() >= 1: return x
    pad = np.concatenate([np.ones(w), g, np.ones(w)]); m = np.minimum.reduce([pad[i:len(pad) - 2 * w + i] for i in range(0, 2 * w + 1, 4)])[:len(x)]
    return np.clip(x * box(m, w)[:, None], -.97, .97)
def level(x, target, ceil=0.84):
    return limit(x * 10 ** ((target - lufs(x)) / 20), ceil)
def peak(x, p=0.7): return x * p / max(1e-9, np.abs(x).max())
def save(name, x, kbps):
    if x.ndim == 1: x = x[:, None]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', f'{OUT}/{name}.mp3'], input=x.astype(np.float32).tobytes(), check=True)
    print(f'{name:18s} {len(x) / SR:7.2f}s pk {20 * np.log10(np.abs(x).max() + 1e-9):5.1f}')
want = lambda *n: not ONLY or any(k in ONLY for k in n)

# ---------- dsp ----------
def fft_filt(x, curve):  # zero phase EQ, curve(f)->gain
    n = len(x) + SR // 4; F = np.fft.rfft(x, n, axis=0); f = np.fft.rfftfreq(n, 1 / SR); return np.fft.irfft(F * curve(f)[:, None], n, axis=0)[:len(x)]
hp = lambda fc, o=2: lambda f: 1 / np.sqrt(1 + (fc / np.maximum(f, 1e-3)) ** (2 * o))
lp = lambda fc, o=2: lambda f: 1 / np.sqrt(1 + (f / fc) ** (2 * o))
def fade(x, a=.005, b=.03):
    x = x.copy(); n, m = max(1, int(a * SR)), max(1, int(b * SR)); x[:n] *= (np.sin(np.linspace(0, np.pi / 2, n)) ** 2)[:, None]; x[-m:] *= (np.cos(np.linspace(0, np.pi / 2, m)) ** 2)[:, None]; return x
def conv(x, ir): n = len(x) + len(ir) - 1; return np.fft.irfft(np.fft.rfft(x, n, axis=0) * np.fft.rfft(ir, n, axis=0), n, axis=0)
def ir(sec, pre=.018, dark=3200, ch=1):
    n = int(sec * SR); t = np.arange(n) / SR; h = rng.standard_normal((n, ch)) * (10 ** (-3 * t / sec))[:, None]; h = fft_filt(h, lambda f: lp(dark, 1)(f) * hp(180, 1)(f))
    h[:int(.03 * SR)] *= np.linspace(0, 1, int(.03 * SR))[:, None]; h = np.concatenate([np.zeros((int(pre * SR), ch)), h]); return h / np.sqrt((h ** 2).sum(0))
def box(m, k):  # centred moving average via cumsum
    c = np.cumsum(np.concatenate([[0.0], np.pad(m, (k // 2, k - k // 2), 'edge')])); return (c[k:k + len(m)] - c[:len(m)]) / k
def env(x, w=.02): return np.sqrt(np.maximum(box((x ** 2).mean(1), int(w * SR)), 0)) + 1e-9
def trim(x, db=-42, head=.08, tail=.25):
    e = env(x); on = np.where(20 * np.log10(e / e.max()) > db)[0]; a, b = on[0] - int(head * SR), on[-1] + int(tail * SR)
    x = np.concatenate([np.zeros((max(0, -a), x.shape[1])), x[max(0, a):min(len(x), b)], np.zeros((max(0, b - len(x)), x.shape[1]))]); return fade(x, min(.02, head / 2 + .002), tail * .8)
def pitch(x, semis):  # tape style: changes speed too
    r = 2 ** (semis / 12); n = int(len(x) / r); t = np.arange(n) * r; i = np.minimum(t.astype(int), len(x) - 2); f = (t - i)[:, None]; return x[i] * (1 - f) + x[i + 1] * f
def steady(x, amt=.8, w=1.0, maxdb=14):  # slow leveller, periodic safe enough because it runs before the loop crossfade
    e = env(x, w); k = int(w * SR); e = box(e, k); g = (np.median(e) / e) ** amt; return x * np.clip(g, 10 ** (-maxdb / 20), 10 ** (maxdb / 20))[:, None]
LOOPS = {}; PRE = {'sfx': .12, 'music': 0.0}
def loopify(x, xf, a=None, b=None):  # equal power crossfade of the tail (b..b+xf) into the head; returns one exact period
    n = int(xf * SR); b = len(x) - n if b is None else b; a = 0 if a is None else a; y = x[a:b].copy(); t = np.linspace(0, np.pi / 2, n)[:, None]; y[:n] = x[a:a + n] * np.sin(t) + x[b:b + n] * np.cos(t); return y
def periodic(name, y, pre, post):  # wrap extra material on both sides
    LOOPS[name] = [round(pre, 4), round(len(y) / SR, 6)]; p, q = int(pre * SR), int(post * SR); return np.concatenate([y[len(y) - p:] if p else y[:0], y, y[:q]])
def bell(f, sec, parts, decay=1.0, att=.004, det=.0015):
    t = np.arange(int(sec * SR)) / SR; o = np.zeros((len(t), 2))
    for r, a, d in parts:
        for c, s in ((0, -1), (1, 1)): o[:, c] += a * np.sin(2 * np.pi * f * r * (1 + s * det) * t + rng.uniform(0, 6.28)) * np.exp(-t / (d * decay))
    return o * np.minimum(1, t / att)[:, None]
BOWL = [(1, 1, 1.6), (2.01, .45, 1.2), (2.76, .3, .8), (4.07, .16, .55), (5.43, .1, .35), (8.2, .04, .2)]
GLASS = [(1, 1, .5), (2.0, .35, .35), (3.01, .22, .25), (5.2, .1, .12), (7.9, .05, .07)]
def noise(sec, lo, hi, ch=2): return fft_filt(rng.standard_normal((int(sec * SR), ch)), lambda f: hp(lo, 2)(f) * lp(hi, 2)(f))
def shape(n, pts):
    t = np.linspace(0, 1, n); return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])[:, None]
def mix(*xs):
    n = max(len(x) for x, *_ in xs) + int(max((r[0] if r else 0) * SR for _, *r in xs)); o = np.zeros((n, 2))
    for x, *r in xs:
        s = int((r[0] if r else 0) * SR); o[s:s + len(x)] += x
    e = np.where(np.abs(o).max(1) > 1e-6)[0]; return o[:e[-1] + 1]
def room(x, sec=1.6, wet=.25, dark=5000): w = conv(x, ir(sec, .01, dark, 2)); y = w * wet * np.sqrt((x ** 2).sum() / max(1e-9, (w ** 2).sum())) * 1.0; y[:len(x)] += x; return y

# ---------- voice ----------
def voice():
    for k, v in MAN['voice']['lines'].items():
        if not want(k, 'voice') or not os.path.exists(f'{RAW}/{k}.mp3'): continue
        z = FAR['voice'](k, v)
        if z: save(k, *z); continue
        x = trim(load(k, 1)); far = k in CH1 and k[0] in 'ngfi'; hero = v['who'] == 'caelith'
        x = fft_filt(x, lambda f: hp(75, 2)(f) * (1 - .32 * (1 - lp(6500, 2)(f)) if far else 1))
        sec, wet, tail = (1.9, .30, .75) if far else (.6, .07, .12) if hero else (.9, .12, .3)
        w = conv(x, ir(sec, .022 if far else .008, 2800 if far else 4500)); w *= wet * np.sqrt((x ** 2).mean() / (w ** 2).mean())
        n = len(x) + int((tail) * SR); y = np.zeros((n, 1)); y[:len(x)] = x; y += w[:n] if len(w) >= n else np.pad(w, ((0, n - len(w)), (0, 0)))
        save(k, level(fade(y, .01, tail), -18), 72)

# ---------- music ----------
def seam(x, end_pref, xf, lo=0., hi=8., span=8.):
    """Pick loop points a in [lo,hi], b in [end_pref-span,end_pref] whose onset envelope and chroma agree best across the crossfade."""
    m = x.mean(1); H = 1024; e = np.sqrt(box(m ** 2, H)[::H] + 1e-12); on = np.maximum(0, np.diff(np.log(e), prepend=np.log(e[0]))); on /= on.std() + 1e-9
    n = 8192; fr = np.fft.rfftfreq(n, 1 / SR); ok = (fr > 70) & (fr < 2500); pc = np.round(69 + 12 * np.log2(fr[ok] / 440)).astype(int) % 12; win = np.hanning(n); mp = np.pad(m, (0, n))
    ch = np.array([np.bincount(pc, np.abs(np.fft.rfft(mp[i * H:i * H + n] * win))[ok], 12) for i in range(0, len(e) - 1)]); ch /= np.linalg.norm(ch, axis=1, keepdims=True) + 1e-9
    W = int(xf * SR / H); f = lambda s: int(s * SR / H); best = (-9,)
    L = 20 * np.log10(e)
    for a in range(f(lo), f(hi)):
        for b in range(f(end_pref - span), f(end_pref)):
            if b + W >= len(ch): break
            s = .5 * (on[a:a + W] * on[b:b + W]).mean() + 1.2 * (ch[a:a + W] * ch[b:b + W]).sum(1).mean() - .03 * abs(L[a:a + W].mean() - L[b:b + W].mean())
            if s > best[0]: best = (s, a * H, b * H)
    return best
def music():
    for k, v in MAN['music']['cues'].items():
        if not want(k, 'music') or not os.path.exists(f'{RAW}/music_{k}.mp3') or 'split' in v: continue
        x = load('music_' + k)
        if v.get('semis'): x = pitch(x, v['semis'])
        x = fft_filt(x, hp(28, 2))
        if v.get('steady'): x = steady(x, v['steady'], 5.0, 9)
        if 'loop' in v:
            q = v['loop']; s, a, b = seam(x, q['end'], q['xf'], q.get('lo', 0), q.get('hi', 8)); print(f'  {k} loop {a / SR:.2f}..{b / SR:.2f}s score {s:.2f}')
            y = level(loopify(x, q['xf'], a, b), v['lufs']); y = periodic(k, y, 0, 3.0)
        else: y = level(fade(trim(x, -60, .05, .3), .02, 1.2), v['lufs'])
        save('mus_' + k, y, v.get('kbps', 96))

# ---------- sfx ----------
def onsets(x, gap=.35, n=3, pre=.012, ln=.45):
    e = env(x, .012); o = []; f = e.copy()
    while len(o) < n + 2 and f.max() > e.max() * .12:
        i = int(np.argmax(f)); f[max(0, i - int(gap * SR)):i + int(gap * SR)] = 0; o.append(i)
    r = []
    for i in o[:n]:
        thr = e[i] * .15; j = i
        while j > 0 and e[j] > thr and i - j < .2 * SR: j -= 1
        j = max(0, j - int(pre * SR)); r.append(fade(x[j:j + int(ln * SR)], .004, .14))
    return r
def take(k, db=-40, head=.01, tail=.12): return trim(load(k), db, head, tail)
def mono(x):  # keep energy when channels are uncorrelated
    m = x.mean(1); g = np.sqrt((x ** 2).mean() / max(1e-12, (m ** 2).mean())); return (m * min(g, 1.8))[:, None]
def sfx():
    S = {}
    def put(k, f, p=.7, kbps=64, st=False):
        if want(k, 'sfx'): y = f(); y = peak(y if st else mono(y), p); save(k, y, kbps)
    if want('steps', 'sfx'):
        for name, src, n, p in (('step_soft_', 'walk_soft', 3, .5), ('step_stone_', 'walk_stone', 2, .5), ('step_water_', 'walk_water', 2, .55)):
            for i, y in enumerate(onsets(fft_filt(load(src), hp(60)), n=n, ln=.6 if 'water' in name else .4)): save(f'{name}{i + 1}', peak(mono(y), p), 64)
    put('jump', lambda: mix((take('jump', -34),), (noise(.28, 500, 3200) * shape(int(.28 * SR), [(0, 0), (.25, .05), (1, 0)]),)), .45)
    def dj():  # airy sweep, embers, the generated wing beat underneath
        n = int(.6 * SR); a = noise(.6, 700, 5200) * shape(n, [(0, 0), (.18, .16), (.45, .07), (1, 0)]); c = np.zeros((n, 2))
        for _ in range(26): i = int(rng.beta(1.4, 2.2) * (n - 900)); c[i:i + 700, rng.integers(2)] += rng.standard_normal(700) * np.exp(-np.arange(700) / rng.uniform(40, 160)) * rng.uniform(.03, .14)
        g = take('double_jump', -30); return mix((g * .5 / np.abs(g).max(),), (a,), (fft_filt(c, hp(1800)), .05), (bell(587.33, .7, GLASS, .5, .03) * .05, .04))
    put('double_jump', dj, .6)
    put('land_soft', lambda: take('land_soft', -36), .5); put('land_heavy', lambda: take('land_heavy', -36), .75)
    put('bounce', lambda: mix((pitch(take('bounce', -44), 2),), (bell(293.66, 1.5, BOWL, .5, .006) * .16, .03)), .7)
    def att():
        n = int(2.6 * SR); a = load('attune'); a = a / np.abs(a).max() * .3; w = noise(1.6, 200, 1400) * shape(int(1.6 * SR), [(0, 0), (.22, .1), (.5, .03), (1, 0)])
        b = sum(bell(f, 2.6, BOWL, .75, .09) * g for f, g in ((146.83, .5), (220, .3), (293.66, .26), (440, .14), (739.99, .07))); return fade(room(mix((b * .5,), (a,), (w,)), 1.6, .35), .004, .6)
    put('attune', att, .75, 80, True)
    put('attune_hit', lambda: pitch(take('attune_hit', -46), 1), .6)
    def stone(i):  # D, A, then D+F#+A with the ninth: each one rises into the next
        base = [[146.83], [220.0, 146.83], [293.66, 369.99, 220, 146.83, 659.26]][i]; n = int(5 * SR); o = np.zeros((n, 2)); t = np.arange(n) / SR
        for j, f in enumerate(base):
            q = int(.22 * j * SR); o[q:] += bell(f, 5.01, BOWL, 1.15, .02)[:n - q] * (.8 if j == 0 else .45)
            for h, g in ((1, .3), (2, .2), (3, .08)): o += (np.sin(2 * np.pi * f * h * t + .6 * np.sin(2 * np.pi * 4.6 * t) * np.minimum(1, t / 2) * .08) * g * .5)[:, None] * shape(n, [(0, 0), (.22, 1), (.45, .5), (1, 0)])
        o += np.sin(2 * np.pi * 73.42 * t)[:, None] * shape(n, [(0, 0), (.05, .5), (.4, .25), (1, 0)]); o += noise(5, 1500, 7000) * shape(n, [(0, 0), (.2, .02), (.4, .006), (1, 0)])
        return fade(room(o, 2.4, .4)[:int(5.6 * SR)], .004, 1.2)
    for i in range(3): put(f'stone_wake_{i + 1}', lambda i=i: stone(i), .75, 80, True)
    def reveal():  # slow D lydian bloom: low swell, then bowls and glass opening upward
        n = int(6 * SR); t = np.arange(n) / SR; o = np.zeros((n, 2)); sw = shape(n, [(0, 0), (.3, 1), (.55, .5), (1, 0)])
        for f, g in ((73.42, .5), (146.83, .4), (220, .28), (369.99, .16)):
            for c, d in ((0, .998), (1, 1.002)): o[:, c] += np.sin(2 * np.pi * f * d * t + .3 * np.sin(2 * np.pi * .21 * t)) * g * sw[:, 0]
        for i, f in enumerate((293.66, 369.99, 440, 554.37, 659.26, 830.61, 1174.66)): q = int((1.1 + .17 * i) * SR); o[q:] += bell(f, 5.1, GLASS if i > 3 else BOWL, 1.6, .03)[:n - q] * (.3 - .03 * i)
        return fade(room(o + noise(6, 900, 6000)[:n] * sw * .02, 2.6, .5)[:int(6.8 * SR)], .02, 1.6)
    put('reveal', reveal, .75, 80, True)
    put('lantern', lambda: room(mix((noise(.8, 90, 1100) * shape(int(.8 * SR), [(0, 0), (.08, .5), (.2, .16), (1, 0)]),), (bell(880, 1.4, GLASS, .7, .003) * .1, .1), (bell(1174.66, 1.3, GLASS, .6, .003) * .06, .2)), .9, .2), .45)
    put('mote', lambda: mix((bell(1174.66, .9, GLASS, .55, .002) * .5,), (bell(1760, .8, GLASS, .5, .002) * .3, .055), (bell(2349.3, .6, GLASS, .3, .002) * .1, .1)), .45)
    put('fray', lambda: fade(room(load('fray')[int(1.0 * SR):], 1.3, .4, 3500), .06, .5), .7)  # the tear peaks at 1.5 s, start close to it
    put('nim_curious', lambda: take('nim_curious', -34), .5); put('nim_happy', lambda: take('nim_happy', -34), .5); put('nim_scared', lambda: take('nim_scared', -36), .5); put('nim_call', lambda: room(take('nim_call', -34), 1.2, .25), .55)
    put('manta_call', lambda: room(take('manta_call', -46, .02, .3), 2.4, .35, 2500), .7, 64); put('strider_low', lambda: take('strider_low', -40, .02, .3), .7)
    put('tremor', lambda: mix((take('tremor', -44, .02, .4),), ((lambda n: np.sin(2 * np.pi * np.cumsum(np.interp(np.arange(n) / SR, [0, 1.5, 5], [44, 36, 30])) / SR)[:, None] * shape(n, [(0, 0), (.2, .07), (.5, .05), (1, 0)]))(int(5 * SR)),)), .85, 80, True)
    put('rift_open', lambda: take('rift_open', -56, .02, .6), .85, 96, True)
    put('colossus_voice_1', lambda: fade(pitch(take('colossus_voice_1', -54, .02, .3), 1), .08, .6), .75, 96, True); put('colossus_voice_2', lambda: fade(take('colossus_voice_2', -54, .02, .3), .12, .6), .7, 96, True)
    put('colossus_step', lambda: take('colossus_step', -48, .01, .3), .9, 64); put('respawn', lambda: mix((take('respawn', -46),), (bell(587.33, 1.3, BOWL, .4, .02) * .01, .55)), .5)
    put('ui_tap', lambda: bell(880, .16, GLASS, .12, .002) + bell(440, .16, GLASS, .1, .002) * .6, .3); put('ui_choice', lambda: mix((bell(587.33, .8, GLASS, .7, .004) * .5,), (bell(880, .8, GLASS, .7, .004) * .4, .09)), .35)
    # loops: one exact period, then wrapped on both sides
    def lp_(k, xf, p, st, kbps, f=lambda x: x, stead=.8, w=1.0, target=None):
        if not want(k, 'sfx', 'loops'): return
        y = loopify(f(steady(load(k), stead, w)), xf); y = level(y, target, .3) if target else peak(y, p); y = y if st else mono(y); save(k, periodic(k, y, .12, .25), kbps)
    lp_('glide_loop', 1.2, 0, False, 64, target=-24); lp_('fray_loop', 1, 0, False, 64, target=-24); lp_('whirl_loop', 1, 0, False, 64, stead=.3, target=-24)
    lp_('portal_loop', 1.5, 0, True, 80, target=-22); lp_('column_loop', 1.2, 0, False, 64, f=lambda x: pitch(x, -1), target=-24)
    for z in ('gloam', 'fen', 'isles', 'sanctum'): lp_('amb_' + z, 3, 0, True, 80, f=lambda x, z=z: fft_filt(x, hp(110 if z == 'sanctum' else 35)), stead=.55, w=1.2, target=-27)

# chapters two and three live in far.py: voice treatments and effects, on top of the tools above
import far; CH1 = {k for k in MAN['voice']['lines'] if re.match(r'[ngfish]\d|z\d|[aq][123]$', k)}; FAR = far.install(sys.modules['__main__'])
os.makedirs(OUT, exist_ok=True); T = GAME + '/src/audio/tables.js'
if os.path.exists(T):
    m = re.search(r'LOOPS = (\{.*?\});', open(T).read()); LOOPS = json.loads(m.group(1)) if m else {}
voice(); music(); FAR['music'](); FAR['sfx']()
sfx()
open(T, 'w').write('// Generated by tools/audio/build.py. id: [loopStart s, period s]. Audio is periodic beyond the loop end, so decoder padding cannot click.\nexport const LOOPS = ' + json.dumps(LOOPS, sort_keys=True) + ';\n')
