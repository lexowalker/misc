"""Stand-in score for chapters two and three, composed and synthesised here. build.py uses a cue from this file only if RAW_DIR has no music_<cue>.mp3.
One motif for the whole game: D up to A up to F sharp. Every looping cue is written on a grid and wraps exactly (tails are folded onto the start), so it needs no crossfade."""
import numpy as np
TAU = 2 * np.pi
N = {n: i for i, n in enumerate('C C# D D# E F F# G G# A A# B'.split())}
def hz(s): return 440 * 2 ** ((N[s[:-1]] + 12 * (int(s[-1]) + 1) - 69) / 12)

def install(B, choir):
    SR = B.SR; rng = np.random.default_rng(91); tt = lambda s: np.arange(int(s * SR)) / SR
    class Song:  # stereo canvas with a dry and a wet bus
        def __init__(s, sec, tail=8): s.n = int(sec * SR); s.d = np.zeros((s.n + int(tail * SR), 2)); s.w = np.zeros_like(s.d)
        def put(s, x, at, g=1., pan=.5, wet=.5):
            if x.ndim == 1: x = np.column_stack([x * np.cos(pan * np.pi / 2), x * np.sin(pan * np.pi / 2)]) * 1.2
            i = max(0, int(at * SR)); k = min(len(x), len(s.d) - i)
            if k > 0: s.d[i:i + k] += x[:k] * g; s.w[i:i + k] += x[:k] * g * wet
        def done(s, sec=4.5, dark=3600, wrap=True, lo=30):
            r = np.column_stack([B.conv(s.w[:, c:c + 1], B.ir(sec, .03, dark))[:len(s.d), 0] for c in (0, 1)]); r *= np.sqrt((s.w ** 2).mean() / max(1e-12, (r ** 2).mean())) * 1.1; y = s.d + r
            if wrap: t = y[s.n:]; y = y[:s.n].copy(); k = min(len(t), s.n); y[:k] += t[:k]
            return B.fft_filt(y, B.hp(lo)) if not wrap else np.fft.irfft(np.fft.rfft(y, axis=0) * B.hp(lo)(np.fft.rfftfreq(len(y), 1 / SR))[:, None], len(y), axis=0)
    def env(sec, a, r): t = tt(sec); return np.minimum(1, t / a) ** 1.5 * np.minimum(1, np.maximum(0, sec - t) / r) ** 1.5
    def tone(f, sec, amps, vib=0., vf=5, glide=None, det=0.):
        t = tt(sec); fr = f * (1 + det) * (1 + vib * np.minimum(1, t / .9) * np.sin(TAU * vf * t + rng.uniform(0, 6)));
        if glide: fr = fr * (1 + (glide - 1) * np.exp(-t / .07))
        ph = TAU * np.cumsum(fr) / SR; return sum(a * np.sin(ph * (h + 1) + rng.uniform(0, 6)) for h, a in enumerate(amps) if a and f * (h + 1) < 9000)
    def ney(f, sec, g0=.9):  # breathy reed flute: soft odd harmonics, air that follows the tone
        t = tt(sec); e = env(sec, .16, min(.7, sec * .4)) * (1 - .12 * np.sin(TAU * 4.6 * t) * np.minimum(1, t / 1.2)); x = tone(f, sec, (1, .34, .22, .08, .05), .0075, 4.7, g0)
        air = B.fft_filt(rng.standard_normal((len(t), 1)), lambda q: np.exp(-((q - f * 2) / (f * .8)) ** 2) + .25 * np.exp(-((q - 4200) / 2200) ** 2))[:, 0]; air /= np.abs(air).max(); return (x * .55 + air * (.30 + .4 * np.exp(-t / .09))) * e
    def strings(fs, sec, a=1.6, r=2., bright=1.):
        o = np.zeros((int(sec * SR), 2))
        for f in fs:
            for v in range(5): p = rng.uniform(.1, .9); x = tone(f, sec, [1 / (h + 1) ** (1.55 - .25 * bright) for h in range(14)], .0032, rng.uniform(4.6, 6.1), det=rng.normal(0, .0022)); o += np.column_stack([x * (1 - p), x * p])
        o = B.fft_filt(o, lambda q: B.lp(1500 * (.6 + .9 * bright), 1)(q) * B.hp(60)(q)); return o / np.abs(o).max() * env(sec, a, r)[:, None]
    def horn(f, sec): t = tt(sec); e = env(sec, .12, .35); x = tone(f, sec, (1, .8, .55, .32, .18, .1, .06), .002, 5.2, .985); y = tone(f, sec, (1, .3, .1), .002, 5, det=.002); k = np.clip(.45 + t * 1.2, 0, 1); return (x * k + y * (1 - k)) * e * .4
    def pluck(f, sec=2.6, soft=.6): t = tt(sec); return sum(np.sin(TAU * f * h * t * (1 + .0004 * h * h) + h) * np.exp(-t * (1.1 + .55 * h * (1 + f / 900))) / h ** (1 + soft) for h in range(1, 9)) * np.minimum(1, t / .003)
    def felt(f, sec=5): t = tt(sec); return sum(np.sin(TAU * f * h * (1 + .0003 * h * h) * t) * np.exp(-t * (.55 + .4 * h)) / h ** 2.1 for h in range(1, 7)) * np.minimum(1, t / .012)
    def drum(f=62, sec=.9, hard=1.): t = tt(sec); return np.sin(TAU * np.cumsum(f * (1 + .7 * np.exp(-t / .03))) / SR) * np.exp(-t / .19) + B.fft_filt(rng.standard_normal((len(t), 1)), lambda q: B.lp(1400)(q) * B.hp(120)(q))[:, 0] * np.exp(-t / .035) * .5 * hard
    def tick(sec=.16): t = tt(sec); return B.fft_filt(rng.standard_normal((len(t), 1)), lambda q: B.hp(2400)(q) * B.lp(7500)(q))[:, 0] * np.exp(-t / .03) * .5
    bowl = lambda f, sec=5: B.bell(f, sec, B.BOWL, 1.6, .02); glass = lambda f, sec=3: B.bell(f, sec, B.GLASS, 1.6, .006)
    vo = lambda ns, sec, a=2., r=2.5, b=.8: choir([hz(n) for n in ns], sec, env(sec, a, r)[:, None], b)
    H = lambda ns: [hz(n) for n in ns.split()]
    def line(s, ins, at, seq, beat, g, pan=.5, wet=.7, leg=1.12):  # seq: 'D4:2 A4:2 -:1'
        for q in seq.split():
            n, d = q.split(':'); d = float(d) * beat
            if n != '-': s.put(ins(hz(n), d * leg), at, g, pan, wet)
            at += d
        return at
    MOT = 'D4:1.5 A4:1.5 F#5:4'
    def offer():
        s = Song(56)
        for i, c in enumerate(('D2 A2 D3 F#3', 'B1 F#2 D3 A3', 'G1 D2 B2 F#3', 'D2 A2 E3 F#3')): s.put(strings(H(c), 16, 4, 5, .3), i * 14, .30, wet=.5); s.put(vo(c.split()[2:], 13, 4, 5, .5), i * 14 + 2, .13)
        line(s, ney, 4, MOT, 1.15, .34); line(s, ney, 19, 'F#5:1 E5:1 D5:1 B4:4', 1.2, .3); line(s, ney, 33, 'D4:1.5 A4:1.5 G5:2 F#5:4', 1.15, .3); line(s, ney, 47, 'E5:1 D5:4', 1.3, .26)
        for t, n in ((1, 'D4'), (12.5, 'A4'), (17, 'F#4'), (30, 'D5'), (41, 'A4'), (45, 'E5'), (53, 'F#4')): s.put(bowl(hz(n)), t, .13, wet=.8)
        return s.done()
    def passage():
        s = Song(52, 8); t = tt(34); s.put(np.sin(TAU * np.cumsum(np.interp(t, [0, 20, 34], [36.7, 36.7, 73.4])) / SR) * np.interp(t, [0, 3, 30, 34], [0, .7, 1, 0]), 0, .32, wet=.2)
        for i, c in enumerate(('D3 A3', 'D3 F3 A3', 'E3 A3 C4', 'D3 A3 E4', 'F3 A3 D4', 'A3 D4 F4', 'A3 D4 E4 A4')): s.put(vo(c.split(), 8, 3, 3.5, .8), i * 4.5, .14 + .028 * i)
        s.put(B.noise(34, 300, 2600) * np.interp(t, [0, 28, 33.5, 34], [0, .10, .34, 0])[:, None], 0, .8, wet=.5)
        for i in range(34): s.put(glass(hz(rng.choice(('D5', 'A5', 'E5', 'F#5', 'D6', 'A4')))), 2 + i * .92 + rng.uniform(0, .3), .035 + .002 * i, rng.uniform(.1, .9), 1)
        s.put(vo('D3 A3 D4 F#4 A4 D5'.split(), 9, .5, 6, 1.2), 33.6, .62); s.put(strings(H('D2 D3 A3 F#4 A4 D5 F#5'), 9, .35, 6.5, 1), 33.6, .62); s.put(drum(41, 3), 33.8, .7)
        for i, n in enumerate('D5 F#5 A5 D6 F#6'.split()): s.put(glass(hz(n), 5), 33.9 + i * .12, .14)
        s.put(bowl(hz('A5'), 7), 44.5, .16, wet=1); return s.done(5.5, 5000, False)
    def shore():
        b = 60 / 66; s = Song(b * 88); ch = ('D3 A3 F#4 A4 E5 F#5', 'E3 B3 G#4 B4 E5 F#5', 'G2 D3 B3 F#4 A4 D5', 'D3 A3 F#4 A4 C#5 E5')
        for bar in range(22):
            c = ch[(bar // 2) % 4 if bar < 20 else 3].split(); at = bar * 4 * b
            for i, k in enumerate((0, 2, 3, 4, 5, 4, 3, 2)): s.put(pluck(hz(c[k]) * (2 if k and (bar // 4) % 2 else 1)), at + i * b / 2 + rng.uniform(0, .012), .15 if i else .2, .25 + .06 * i, .6)
            if bar % 2 == 0: s.put(strings(H(' '.join(c[:4])), 8 * b + 1.5, 1.6, 2, .7), at, .26); s.put(vo(c[2:5], 8 * b, 2, 2.5, .8), at, .10)
            if bar % 3 == 1: s.put(glass(hz(c[5]) * 2), at + b * 1.5, .06, .8, 1); s.put(glass(hz(c[4]) * 2), at + b * 2, .05, .2, 1)
        for bar, q in ((2, MOT), (5, 'E5:.5 F#5:.5 A5:2 F#5:3'), (8, 'G#4:1 B4:1 E5:4'), (11, MOT), (13, 'A5:1 F#5:1 E5:1 D5:3'), (17, 'D4:1.5 A4:1.5 F#5:1 A5:4')): line(s, ney, bar * 4 * b, q, b, .22, .42)
        return s.done(3.6, 5200)
    def elder():
        s = Song(64)
        for i, c in enumerate(('D1 D2 A2 D3', 'G1 D2 G2 B2', 'D1 D2 A2 F#3', 'A1 E2 A2 C#3')): s.put(vo(c.split(), 17.5, 5, 6, .35), i * 16, .5); s.put(strings(H(c), 17.5, 5, 6, .15), i * 16, .30); s.put(strings(H(('A4 D5', 'B4 D5', 'A4 F#5', 'A4 E5')[i]), 15, 6, 6, .5), i * 16 + 2, .06)
        line(s, lambda f, d: ney(f / 2, d), 6, MOT, 1.6, .32); line(s, lambda f, d: ney(f / 2, d), 38, 'D4:1.5 A4:1.5 F#5:2 E5:1 D5:4', 1.6, .3)
        for i in range(12): s.put(bowl(hz(rng.choice(('D4', 'A4', 'F#4', 'D5', 'E5'))), 6), 2 + i * 5.2 + rng.uniform(0, 1.5), .09, rng.uniform(.2, .8), 1)
        return s.done(6, 3000, lo=24)
    def flight():
        b = .6; s = Song(b * 144); ch = ('D3 A3 D4 F#4', 'B2 F#3 D4 F#4', 'G2 D3 B3 G4', 'A2 E3 C#4 A4', 'D3 A3 D4 A4', 'F#2 C#3 A3 F#4', 'G2 D3 B3 B4', 'A2 E3 D4 E4'); lift = lambda bar: .78 if bar < 8 or 28 <= bar < 32 else 1.12 if 20 <= bar < 28 else 1
        for bar in range(36):
            c = ch[bar % 8].split(); at = bar * 4 * b; L = lift(bar)
            for i, k in enumerate((0, 2, 3, 2, 1, 2, 3, 2)): x = strings(H(c[k]), .32, .02, .2, 1); s.put(x, at + i * b / 2, .13 * L, wet=.4); s.put(pluck(hz(c[k]) * 2, 1.2, .3), at + i * b / 2, .07 * L, .7, .5)
            for q, h, g in ((0, 60, 1), (1.5, 66, .55), (2, 60, .8), (3, 72, .5), (3.5, 66, .6)): s.put(drum(h), at + q * b, .34 * g * L, wet=.25)
            for q in range(8): s.put(tick(), at + q * b / 2, .07 * (1 if q % 2 else .6) * L, .65, .3)
            s.put(strings(H(c[0]), 4 * b + .3, .1, .3, .6), at, .24 * L); s.put(strings([hz(n) for n in c[1:]], 4 * b + .8, .5, .8, .9), at, .20 * L, wet=.5)
            if bar >= 8 and bar % 2 == 0 and not 28 <= bar < 32: s.put(vo([n[:-1] + str(int(n[-1]) + (bar >= 20)) for n in c[1:]], 8 * b + .5, .8, 1.5, 1), at, .17 * L)
        up = lambda f, d: horn(f, d) + .5 * tone(f * 2, d, (1, .5, .33, .2, .12), .005) * env(d, .1, .3) * .4; A = 'D4:2 A4:2 F#5:4 E5:1 D5:1 B4:2 A4:4'; C = 'D5:1 E5:1 F#5:4 A5:2 G5:2 F#5:2 E5:4'
        line(s, horn, 0, A, b, .5, .4); line(s, up, 32 * b, A, b, .42, .4); line(s, up, 48 * b, C, b, .42, .5); line(s, up, 64 * b, A, b, .42, .4); line(s, up, 80 * b, 'D5:2 A5:2 F#6:4 E6:1 D6:1 B5:2 A5:4', b, .34, .5); line(s, up, 96 * b, 'F#6:2 E6:1 D6:1 A5:4 B5:2 D6:2 A5:4', b, .32, .5); line(s, ney, 113 * b, MOT, b * 1.2, .4); line(s, up, 128 * b, C, b, .36, .5)
        return s.done(2.8, 5000)
    def ash():
        s = Song(56); s.put(B.noise(56, 180, 900) * (np.interp(tt(56), [0, 8, 14, 26, 33, 46, 56], [.2, 1, .25, .9, .2, .8, .2]) * .10)[:, None], 0, 1, wet=.3)
        for t, n, g in ((2, 'D4', .5), (9.5, 'A4', .4), (17, 'F4', .45), (24, 'E4', .4), (34, 'D4', .45), (40.5, 'A3', .5), (47, 'F4', .34)): s.put(felt(hz(n)), t, g * .5, .45, .9)
        s.put(strings(H('D2 A2'), 14, 5, 7, .1), 6, .10); s.put(strings(H('A#1 F2'), 15, 6, 7, .1), 27, .10); s.put(ney(hz('A4'), 4, .94), 30, .08, .7, 1.6); s.put(ney(hz('F4'), 5, 1.06), 34, .06, .7, 1.6); return s.done(6.5, 2200)
    def hearts():
        b = .75; s = Song(b * 104); ch = ('D3 A3 F4 A4', 'A#2 F3 D4 A4', 'G2 D3 A#3 G4', 'A2 E3 A3 E4', 'D3 A3 F#4 A4', 'G2 D3 B3 G4')
        for bar in range(26):
            c = ch[(bar // 2) % 6 if bar < 24 else 4].split(); at = bar * 4 * b; k0 = .7 + .3 * min(1, bar / 10) if bar < 22 else .8
            s.put(drum(50, .8, .2), at, .42 * k0, wet=.2); s.put(drum(45, .8, .2), at + .28, .28 * k0, wet=.2)
            for i, k in enumerate((0, 1, 2, 1, 3, 1, 2, 1)): s.put(pluck(hz(c[k]), .9, .5), at + i * b / 2, .17 * k0, .35 + .05 * i, .35)
            if bar % 2 == 0: s.put(strings(H(' '.join(c[:3])), 8 * b + 1, 1.8, 2, .35), at, .24 * k0); s.put(felt(hz(c[3])), at + b * 3, .22, .6, .7)
            if bar % 4 == 2: s.put(vo([c[2], c[3]], 8 * b, 2, 3, .7), at, .10 * k0)
        for bar, q in ((4, 'D4:1.5 A4:1.5 F5:5'), (12, 'A4:1 G4:1 F4:2 D4:4'), (16, MOT), (21, 'E5:1 F#5:1 D5:4')): line(s, ney, bar * 4 * b, q, b * 1.1, .22, .6)
        line(s, lambda f, d: choir([f], d, env(d, .3, .6)[:, None], 1.1).mean(1), 8 * 4 * b, 'D4:2 A4:2 F4:4 E4:4', b, .2, .4); line(s, lambda f, d: choir([f], d, env(d, .3, .6)[:, None], 1.1).mean(1), 18 * 4 * b, 'D4:2 A4:2 F#5:6', b, .2, .4); return s.done(3.8, 3200)
    def cello(f, d): return tone(f, d, (1, .7, .5, .32, .22, .14, .1, .06), .007, 5.3, .97) * env(d, .22, .5) * .5
    def sun():
        s = Song(54)
        for i, c in enumerate(('D2 A2 D3', 'A#1 F2 D3', 'G1 D2 A#2', 'A1 E2 C#3')): s.put(vo(c.split(), 15, 4, 5, .3), i * 13.5, .28); s.put(strings(H(c), 15, 4, 5, .1), i * 13.5, .10)
        line(s, cello, 3, 'D3:2 A3:2 F4:5 E4:1 D4:3', 1.0, .36, .45, .5); line(s, cello, 22, 'A#3:2 A3:1 G3:2 F3:1 D3:5', 1.0, .34, .45, .5); line(s, cello, 39, 'D3:1.5 A3:1.5 F4:2 E4:2 C#4:4', 1.0, .32, .45, .5)
        for t, n in ((1, 'D4'), (10, 'A4'), (16, 'F4'), (20, 'A#4'), (30, 'D4'), (36, 'G4'), (44, 'E4'), (50, 'A4')): s.put(felt(hz(n)), t, .16, .6, .8)
        return s.done(5, 2600)
    def big(s, at, c, sec, g, top=1.): s.put(strings(H(c), sec + 1.2, .5, 1.4, .9 * top), at, .62 * g); s.put(vo(c.split()[1:], sec + 1.2, .6, 1.6, 1.1), at, .55 * g)
    def sun_full():
        s = Song(56, 9); d = 4.4
        for i, (c, g) in enumerate((('D2 A2 D3 F3', .28), ('A#1 F2 D3 A3', .36), ('G1 D3 B3 G4', .48), ('A1 E3 C#4 A4', .62), ('D2 D3 A3 F#4 A4 D5', 1), ('G1 D3 B3 G4 B4 D5', .95), ('B1 B2 F#3 D4 A4 D5 F#5', 1), ('G1 D3 G3 B3 D5 G5', 1.05), ('D2 A2 D3 A3 F#4 D5 A5', 1.1), ('G1 G2 D3 B3 G4 D5', .7), ('D2 D3 A3 F#4 A4', .42))): big(s, i * d, c, d if i < 10 else 9, g)
        for i in range(4, 9): s.put(drum(46, 1.6), i * d, .6); s.put(drum(46, 1.4), i * d + d * .75, .35)
        hv = lambda f, q: horn(f, q) + .6 * horn(f * 2, q); line(s, hv, 4 * d, 'D4:1 A4:1 F#5:3 E5:.5 D5:.5 B4:2 A4:1 D5:1 F#5:3 A5:1', 1.1, .42); line(s, hv, 7 * d + 2.2, 'G5:1 F#5:1 E5:1 F#5:4', 1.1, .4); line(s, ney, 10 * d + 1, MOT, 1.1, .26)
        for i in range(26): s.put(glass(hz(rng.choice(('D6', 'A5', 'F#6', 'E6')))), 4 * d + i * .9, .05, rng.uniform(.1, .9), 1)
        return s.done(5, 4600, False)
    def dawn():
        s = Song(98, 9); line(s, ney, 2, MOT, 1.4, .34); line(s, ney, 14, 'E5:1 F#5:1 A5:2 D5:4', 1.3, .26); s.put(strings(H('D2 A2 D3'), 24, 9, 5, .1), 6, .22)
        for i, (c, g) in enumerate((('G1 D2 B2 F#3', .24), ('D2 A2 E3 F#3', .3), ('B1 F#2 D3 A3', .36), ('G1 D3 B3 D4', .44), ('E2 B2 G3 E4', .5), ('A1 E3 A3 E4', .58), ('A1 A2 D4 E4 A4', .72))): big(s, 27 + i * 5, c, 5, g, .6 + .06 * i)
        for i in range(48): c = 'D4 F#4 A4 D5 E5 F#5 A5 D6'.split(); s.put(pluck(hz(c[(i * 3) % (3 + i // 8)])), 24 + i * .8, .05 + .0035 * i, rng.uniform(.2, .8), .8)
        for i, n in enumerate('A3 B3 D4 E4 F#4 A4 B4 C#5'.split()): s.put(horn(hz(n), 4.6), 28 + i * 4.3, .12 + .035 * i, .4, .8)
        for i, (c, g) in enumerate((('D2 D3 A3 D4 F#4 A4 D5', 1.15), ('G1 D3 B3 G4 B4 D5', 1.05), ('B1 F#3 D4 A4 D5 F#5', 1.), ('G1 D3 G3 B3 D5', .7), ('D2 A2 D3 F#4 A4', .5), ('G1 D3 B3 F#4', .32), ('D2 A2 D3 F#3 A3', .24))): big(s, 62 + i * 5, c, 5 if i < 6 else 8, g)
        for i in range(9): s.put(drum(44 + i, 1.2), 57.4 + i * .52, .10 + .05 * i)
        s.put(drum(38, 3), 62, .9); hv = lambda f, q: horn(f, q) + .6 * horn(f * 2, q); line(s, hv, 62, 'D4:1 A4:1 F#5:4 E5:1 D5:1 B4:2 D5:1 F#5:1 A5:4', 1.15, .42)
        for i in range(24): s.put(glass(hz(rng.choice(('D6', 'A5', 'F#6', 'E6')))), 62 + i * .8, .05, rng.uniform(.1, .9), 1)
        line(s, ney, 84, MOT, 1.3, .28); s.put(bowl(hz('D5'), 8), 95, .2, wet=1); return s.done(5, 4800, False)
    return {k: v for k, v in locals().items() if k in ('offer', 'passage', 'shore', 'elder', 'flight', 'ash', 'hearts', 'sun', 'sun_full', 'dawn')}
