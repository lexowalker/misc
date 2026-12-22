"""Chapters two and three: voice treatments, synthesis and mastering. Called by build.py with its own namespace (B).
Every effect is complete as synthesis. If a generated take of the same name exists in RAW_DIR it is layered on top or used as the body, so the set can always be rebuilt."""
import os, subprocess
import numpy as np
TAU = 2 * np.pi

def install(B):
    SR = B.SR; rng = np.random.default_rng(23); S = lambda s: int(s * SR); T = lambda s: np.arange(S(s)) / SR
    raw = lambda k: os.path.exists(f'{B.RAW}/{k}.mp3')
    D4, Fs4, A4, B4, D5, E5, Fs5, A5 = 293.66, 369.99, 440.0, 493.88, 587.33, 659.26, 739.99, 880.0
    st = lambda m: np.column_stack([m, m]) if m.ndim == 1 else m
    sh = lambda s, pts: B.shape(S(s), pts)
    def osc(freq, sec, harm=((1, 1),), det=.0015, vib=0., vf=4.7):  # freq: number or array over time; two slightly detuned channels
        n = S(sec); f = np.broadcast_to(np.asarray(freq, float), n) if np.ndim(freq) == 0 else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(freq)), freq); o = np.zeros((n, 2)); t = np.arange(n) / SR
        for c, d in ((0, 1 - det), (1, 1 + det)):
            ph = TAU * np.cumsum(f * d * (1 + vib * np.sin(TAU * vf * t + c)) ) / SR
            for h, a in harm: o[:, c] += a * np.sin(ph * h + rng.uniform(0, TAU))
        return o
    def choir(freqs, sec, env, bright=1., breath=.04):  # vowel shaped additive voices, several slightly different singers a note
        n = S(sec); t = np.arange(n) / SR; o = np.zeros((n, 2)); form = lambda f: .16 + 1.0 * np.exp(-((f - 520) / 260) ** 2) + .55 * bright * np.exp(-((f - 950) / 300) ** 2) + .22 * bright * np.exp(-((f - 2600) / 500) ** 2)
        for f0 in freqs:
            for s in range(4):
                d = 1 + rng.normal(0, .0028); v = rng.uniform(4.3, 5.6); p = rng.uniform(0, TAU); w = .0035 * np.minimum(1, t / 1.2); ph = TAU * np.cumsum(f0 * d * (1 + w * np.sin(TAU * v * t + p))) / SR; m = np.zeros(n)
                for h in range(1, 13):
                    if f0 * h < 5200: m += form(f0 * h) / h ** .8 * np.sin(ph * h + rng.uniform(0, TAU))
                pan = rng.uniform(.25, .75); o[:, 0] += m * np.cos(pan * np.pi / 2); o[:, 1] += m * np.sin(pan * np.pi / 2)
        o /= max(1e-9, np.abs(o).max()); return (o + B.noise(sec, 500, 3500)[:n] * breath) * env
    def crackle(sec, rate, lo=1400, hi=9000, size=(30, 220)):  # embers, ash, small stones
        n = S(sec); o = np.zeros((n + 2000, 2))
        for _ in range(int(sec * rate)):
            i = rng.integers(0, n); L = int(rng.uniform(*size)); g = 10 ** rng.uniform(-1.6, 0); p = rng.uniform(.15, .85); q = rng.standard_normal(L * 5) * np.exp(-np.arange(L * 5) / L) * g; q = q[:len(o) - i]; o[i:i + len(q), 0] += q * (1 - p); o[i:i + len(q), 1] += q * p
        return B.fft_filt(o[:n], lambda f: B.hp(lo)(f) * B.lp(hi)(f))
    def sweep(sec, f, q=.35, g=((0, 0), (.4, 1), (1, 0))):  # noise through a moving band: wind, waves, rushes
        n = S(sec); N = 2048; H = 512; x = rng.standard_normal((n + N, 2)); o = np.zeros((n + N, 2)); w = np.hanning(N)[:, None]; fr = np.fft.rfftfreq(N, 1 / SR) + 1
        fs = np.interp(np.linspace(0, 1, n // H + 1), np.linspace(0, 1, len(f)), np.log(f))
        for k, lf in enumerate(fs): i = k * H; o[i:i + N] += np.fft.irfft(np.fft.rfft(x[i:i + N] * w, axis=0) * np.exp(-((np.log(fr) - lf) / q) ** 2 / 2)[:, None], N, axis=0)
        o = o[:n]; return o / np.abs(o).max() * B.shape(n, g)
    unit = lambda x: x / max(1e-9, np.abs(x).max())
    def body(k, db=-46, head=.02, tail=.3, semis=0):
        if not raw(k): return None
        x = B.take(k, db, head, tail); return unit(B.pitch(x, semis) if semis else x)
    def layer(*xs): return B.mix(*[x for x in xs if x[0] is not None])
    H = {}  # one entry per effect: (function, peak, kbps, stereo)

    # ---------- the singing shells: D F# B E, four voices that agree in any order ----------
    def echo(f, kind):
        n = 2.4
        if kind == 0: x = B.bell(f, n, B.BOWL, 1.0, .006) * .8 + B.bell(f * 2, n, B.GLASS, .7, .004) * .12
        elif kind == 1: x = osc(f, n, ((1, 1), (2, .42), (3, .3), (4, .1), (5, .08)), .0018, .004) * sh(n, [(0, 0), (.012, 1), (.12, .62), (.45, .22), (1, 0)]) * .55 + B.bell(f, n, B.GLASS, .5, .003) * .4 + sweep(n, [f * 3, f * 2], .3, ((0, 0), (.02, 1), (.12, .15), (1, 0))) * .1
        elif kind == 2: x = B.bell(f, n, B.GLASS, 1.6, .003) * .8 + B.bell(f / 2, n, B.BOWL, .5, .01) * .22 + B.bell(f * 3.01, n, ((1, 1, .12),), 1, .002) * .16
        else: x = B.bell(f, n, ((1, 1, .9), (2, .5, .6), (2.4, .18, .3), (3, .3, .4), (4.2, .16, .2), (6.1, .08, .1)), 1.0, .002) * .72 + B.bell(f, n, B.GLASS, .9, .05) * .22
        return B.fade(B.room(x, 1.9, .3, 5200)[:S(2.9)], .002, .8)
    for i, f in enumerate((D4, Fs4, B4, E5)): H['echo_' + 'abcd'[i]] = (lambda f=f, i=i: B.level(echo(f, i), -17, .8), 0, 72, False)
    def seq(notes, gap, kit, dec, att=.004, wet=.3, sec=2.2): return B.fade(B.room(B.mix(*[(B.bell(f, sec, kit, dec, att) * (.5 - .03 * i), i * gap) for i, f in enumerate(notes)]), 2.0, wet), .003, .7)
    H['echo_ok'] = (lambda: B.mix((seq((D5, Fs5, A5, 1318.5), .075, B.GLASS, 1.3),), (choir((D4, A4), 1.9, sh(1.9, [(0, 0), (.18, .16), (1, 0)])), .1)), .55, 72, True)
    H['echo_wrong'] = (lambda: B.fade(B.room(osc([155, 146.8, 138], 1.5, ((1, 1), (2, .35), (3, .1)), .004) * sh(1.5, [(0, 0), (.05, .5), (.35, .2), (1, 0)]) + B.bell(146.83, 1.5, B.BOWL, .5, .03) * .2, 1.4, .25, 2200), .01, .5), .45, 64, False)
    H['shell_sing'] = (lambda: layer((body('shell_sing'),), (choir((146.83, 220, D4), 4.2, sh(4.2, [(0, 0), (.22, .55), (.6, .4), (1, 0)]), .7),), (B.room(B.bell(D5, 3, B.GLASS, 1.8, .3) * .16, 2.4, .5), .3)), .65, 80, True)

    # ---------- lanterns ----------
    H['jelly_chime'] = (lambda: B.fade(B.room(osc([A5 * .97, A5, A5], 1.3, ((1, 1), (2, .16), (3, .08)), .002, .006, 6) * sh(1.3, [(0, 0), (.02, .5), (.3, .14), (1, 0)]) + B.bell(1318.5, 1.3, B.GLASS, .9, .004) * .2, 1.6, .35), .003, .5), .42, 64, False)
    H['tether'] = (lambda: B.fade(B.room(B.mix((sweep(.62, [500, 1400, 3800], .4, ((0, 0), (.12, .5), (.7, .32), (1, 0))),), (osc([220, 330, 587.33], .6, ((1, 1), (2, .4), (3, .2)), .004) * sh(.6, [(0, 0), (.08, .32), (.7, .2), (1, 0)]),), (B.bell(D5, .9, B.GLASS, .7, .003) * .34, .0)), 1.1, .25), .002, .3), .6, 64, False)
    H['tether_release'] = (lambda: B.fade(B.room(B.mix((sweep(.7, [1800, 3200, 900], .5, ((0, 0), (.08, .5), (.4, .2), (1, 0))),), (B.bell(A4, 1.2, B.BOWL, .4, .004) * .25,), (B.bell(A5, 1.1, B.GLASS, .9, .003) * .3, .05), (B.bell(1174.66, 1.0, B.GLASS, .8, .003) * .22, .12)), 1.3, .3), .002, .4), .6, 64, False)

    # ---------- Ooma and Isura ----------
    def drone(sec, f, env, h=((1, 1), (2, .5), (3, .28), (4, .12))): return osc(f, sec, h, .003, .002, .7) * sh(sec, env)
    H['ooma_wake'] = (lambda: B.fade(layer((body('ooma_wake'),), (drone(9, [30, 37, 55, 73.42, 73.42], [(0, 0), (.3, .4), (.6, .5), (1, 0)]),), (choir((73.42, 110, 146.83, 220), 7, sh(7, [(0, 0), (.45, .42), (.7, .34), (1, 0)]), .6), 1.8)), .05, 1.5), .85, 88, True)
    H['ooma_move'] = (lambda: B.fade(layer((body('ooma_move'),), (drone(4.5, [49, 61, 55], [(0, 0), (.3, .4), (1, 0)]),), (sweep(4.6, [240, 700, 1600, 900], .8, ((0, 0), (.25, .22), (.6, .3), (1, 0))),)), .04, .9), .75, 72, True)
    def whale(f, sec, env, sing): x = osc(f, sec, ((1, 1), (2, .55), (3, .4), (4, .16), (5, .12), (6, .05)), .004, .011, 5.1) * sh(sec, env); return B.room(x * .5 + osc(np.asarray(f) * 2.0, sec, ((1, 1), (1.5, .4)), .006, .008, 5.7) * sh(sec, env) * .12 * sing, 3.2, .5, 4000)
    H['isura_call_1'] = (lambda: B.fade(layer((body('isura_call_1', semis=-1),), (whale([110, 130, 220, 293.66, 330, 293.66, 220], 4.6, [(0, 0), (.15, .4), (.5, .8), (.8, .4), (1, 0)], 1) * (.35 if raw('isura_call_1') else 1),)), .03, 1.4), .75, 80, True)
    H['isura_call_2'] = (lambda: B.fade(layer((body('isura_call_2', semis=-1),), (whale([165, 174, 146.83, 110], 3.2, [(0, 0), (.2, .7), (.7, .4), (1, 0)], .4) * (.3 if raw('isura_call_2') else 1),)), .03, 1.2), .65, 72, True)
    H['isura_wing'] = (lambda: B.fade(layer((body('isura_wing'),), (sweep(1.5, [90, 260, 480, 140], .7, ((0, 0), (.3, 1), (.55, .35), (1, 0))) * .7,)), .02, .4), .7, 64, False)
    H['breach'] = (lambda: B.fade(layer((body('breach'),), (sweep(3.2, [200, 1200, 5200, 2600], .9, ((0, 0), (.16, .7), (.4, .34), (1, 0))),), (osc([60, 48, 36], 2.6) * sh(2.6, [(0, 0), (.12, .7), (1, 0)]),), (choir((D4, A4, D5, Fs5), 5, sh(5, [(0, 0), (.25, .42), (.6, .25), (1, 0)])), .7), (seq((1174.66, 1480, 1760, 2349.3), .16, B.GLASS, 2, wet=.6, sec=3) * .35, 1.0)), .01, 1.6), .85, 88, True)

    # ---------- the grey land ----------
    def steps():
        r = B.onsets(B.fft_filt(B.load('walk_ash'), B.hp(60)), n=2, ln=.42) if raw('walk_ash') else [None, None]
        for i, y in enumerate(r):
            if y is None: y = B.mix((sweep(.34, [380, 900, 500], .8, ((0, 0), (.12, 1), (.35, .4), (1, 0))) * .8,), (crackle(.34, 260, 1200, 6000, (20, 90)) * sh(.34, [(0, 0), (.15, 1), (1, 0)]) * .5,), (osc([95, 60], .12) * sh(.12, [(0, 0), (.15, .35), (1, 0)]),)); y = B.pitch(y, i * -1.5)
            B.save(f'ash_step_{i + 1}', B.peak(B.mono(y), .5), 64)
    H['life_bloom'] = (lambda: B.fade(layer((body('life_bloom'),), (seq((D4, A4, D5, Fs5, A5, 1174.66), .13, B.BOWL, .8, .02, .45) * .8,), (crackle(1.8, 40, 900, 5000, (60, 260)) * sh(1.8, [(0, 0), (.2, .7), (1, 0)]), .05), (sweep(2, [400, 2400], .8, ((0, 0), (.3, .13), (1, 0))),)), .01, .8), .6, 80, True)
    H['statue_wake'] = (lambda: B.fade(layer((body('statue_wake'),), (crackle(1.5, 90, 500, 5000, (60, 420)) * sh(1.5, [(0, 1), (.4, .6), (1, 0)]) * .8,), (sweep(1.7, [500, 1100, 700], .5, ((0, 0), (.6, .4), (1, 0))), .9), (choir((146.83, 220, D4), 3.2, sh(3.2, [(0, 0), (.4, .5), (1, 0)]), .8), 1.1)), .005, 1.0), .7, 80, True)
    H['wave_far'] = (lambda: B.fade(layer((body('wave_far'),), (whale([73.42, 87.3, 82.4, 65.4, 61.7], 6.4, [(0, 0), (.35, .55), (.7, .4), (1, 0)], .2),), (sweep(6.6, [90, 160, 320, 220], .7, ((0, 0), (.5, .4), (1, 0))),)), .15, 1.8), .75, 72, True)
    H['wave_hit'] = (lambda: B.fade(layer((body('wave_hit', -40, .01),), (sweep(1.9, [160, 700, 1500, 300], .9, ((0, 0), (.14, 1), (.4, .4), (1, 0))) * .9,), (osc([70, 41], 1.1) * sh(1.1, [(0, 0), (.06, .7), (1, 0)]),), (crackle(1.6, 220, 1800, 8000, (15, 60)) * sh(1.6, [(0, 0), (.2, .4), (1, 0)]),)), .004, .6), .85, 72, True)
    H['wave_break'] = (lambda: B.fade(B.room(layer((body('wave_break', -40, .01),), (B.bell(146.83, 3.2, B.BOWL, 1.2, .003) * .7,), (B.bell(A4, 3, B.BOWL, .9, .004) * .4, .03), (B.bell(Fs5, 2.6, B.GLASS, 1.6, .004) * .3, .08), (B.bell(1174.66, 2.4, B.GLASS, 1.6, .004) * .2, .14), (sweep(1.6, [900, 4200], .8, ((0, 0), (.06, .5), (1, 0))),), (crackle(2.2, 60, 2200, 9000) * sh(2.2, [(0, .8), (1, 0)]), .1)), 2.0, .35), .002, 1.0), .8, 80, True)
    beat = lambda f, d: osc([f * 2.1, f, f * .8], d, ((1, 1), (2, .5), (3, .24), (4, .1))) * sh(d, [(0, 0), (.05, 1), (.3, .3), (1, 0)])
    H['heart_beat'] = (lambda: B.fade(layer((body('heart_beat', -38, .01),), (beat(52, .5) * .9, .0), (beat(46, .6) * .7, .3), (B.bell(146.83, 1.1, B.BOWL, .3, .02) * .1, .02)), .004, .4), .85, 64, False)
    H['heart_wake'] = (lambda: B.fade(B.room(B.mix((beat(52, .5),), (beat(46, .6) * .8, .3), (B.bell(146.83, 5, B.BOWL, 1.3, .02) * .55, .55), (B.bell(220, 5, B.BOWL, 1.2, .02) * .4, .75), (B.bell(Fs4, 4.6, B.BOWL, 1.2, .02) * .36, .95), (B.bell(D5, 4.4, B.GLASS, 2, .02) * .26, 1.15), (B.bell(A5, 4.2, B.GLASS, 2, .02) * .18, 1.35), (choir((146.83, 220, D4, Fs4, A4), 5, sh(5, [(0, 0), (.25, .55), (.6, .4), (1, 0)])), .7), (sweep(4, [300, 3000], .9, ((0, 0), (.3, .12), (1, 0))), .5)), 2.8, .4), .004, 1.6), .8, 88, True)
    H['husk_open'] = (lambda: B.fade(layer((body('husk_open'),), (osc([28, 34, 41, 36.7], 7.4, ((1, 1), (2, .6), (3, .3))) * sh(7.4, [(0, 0), (.12, .5), (.7, .5), (1, 0)]),), (sweep(7, [120, 220, 500, 260], .7, ((0, 0), (.2, .3), (.7, .4), (1, 0))),), (crackle(6.5, 26, 180, 3000, (200, 1600)) * sh(6.5, [(0, .3), (.4, 1), (1, 0)]) * .7,), (choir((73.42, 110, 146.83), 5, sh(5, [(0, 0), (.6, .4), (1, 0)]), .5), 2.2)), .03, 1.6), .9, 88, True)

    # ---------- the Quiet Sun ----------
    H['sun_weep'] = (lambda: B.fade(layer((body('sun_weep', semis=-2),), (whale([146.83, 155.6, 138.6, 146.83, 123.5, 110], 5.6, [(0, 0), (.1, .5), (.22, .1), (.35, .55), (.5, .12), (.65, .5), (1, 0)], .2) * (.35 if raw('sun_weep') else 1),), (crackle(5.5, 30) * .25,)), .05, 1.5), .7, 80, True)
    H['sun_ring'] = (lambda: B.fade(layer((body('sun_ring'),), (sweep(2.2, [180, 420, 900, 380], .7, ((0, 0), (.35, .8), (1, 0))),), (crackle(2.2, 90) * sh(2.2, [(0, 0), (.35, .8), (1, 0)]) * .6,), (osc([82, 98, 73], 2) * sh(2, [(0, 0), (.3, .35), (1, 0)]),)), .02, .7), .75, 72, True)
    H['tear_fall'] = (lambda: B.fade(layer((body('tear_fall'),), (osc([1480, 1175, 740], 1.7, ((1, 1), (2.01, .2)), .003, .01, 7) * sh(1.7, [(0, 0), (.2, .14), (.9, .2), (1, 0)]),), (sweep(.7, [2600, 1200], .8, ((0, 0), (.04, .7), (1, 0))), 1.65), (B.bell(D5, 1.4, B.GLASS, .7, .002) * .3, 1.66)), .02, .5), .6, 72, True)
    H['tear_catch'] = (lambda: B.fade(B.room(B.mix((sweep(1.4, [5200, 2400, 900], .6, ((0, 0), (.03, .5), (.3, .16), (1, 0))),), (B.bell(D5, 2.4, B.GLASS, 1.5, .01) * .4, .04), (B.bell(A5, 2.2, B.GLASS, 1.4, .01) * .3, .14), (B.bell(1480, 2.0, B.GLASS, 1.4, .01) * .2, .26), (B.bell(D4, 2.4, B.BOWL, .8, .03) * .3, .04)), 2.0, .35), .003, .8), .6, 72, True)
    H['sunrise'] = (lambda: B.fade(layer((body('sunrise', -50),), (choir((73.42, 146.83, 220, D4, Fs4, A4, D5), 9.4, sh(9.4, [(0, 0), (.4, .5), (.55, .62), (1, 0)])),), (sweep(9.4, [160, 900, 4200, 2000], 1.0, ((0, 0), (.45, .3), (1, 0))),), (seq((D4, Fs4, A4, D5, E5, Fs5, A5, 1174.66), .3, B.GLASS, 2.4, .05, .6, 3.4) * .5, 2.6)), .1, 2.6), .8, 96, True)

    # ---------- loops and ambiences (one exact period each, wrapped by build.py) ----------
    def loopsave(k, x, xf, kbps, lufs, stereo): y = B.loopify(x, xf); y = B.level(y, lufs, .4); B.save(k, B.periodic(k, y if stereo else B.mono(y), .12, .25), kbps)
    def slow(sec, n=5, lo=.55): c = rng.uniform(lo, 1, n + 1); return np.interp(np.linspace(0, n, S(sec)), np.arange(n + 1), c)[:, None]
    L = {
        'wind_ride': (lambda: B.noise(7.2, 90, 1500) * slow(7.2, 9, .7) + B.noise(7.2, 1500, 6500) * slow(7.2, 14, .3) * .35, 1.2, 64, -22, False),
        'ember_loop': (lambda: B.noise(7.2, 60, 420) * .06 * slow(7.2) + crackle(7.2, 22) * .5 + osc(146.83, 7.2, ((1, 1), (1.5, .4), (2, .3))) * .012 * slow(7.2, 7, .3), 1, 64, -26, False),
        'woken_loop': (lambda: choir((73.42, 110, 146.83, 220, D4, Fs4), 11, slow(11, 6, .6), .8), 1.6, 80, -23, True),
        'amb_shore': (lambda: B.noise(18, 200, 1700) * slow(18, 12, .15) * .3 + B.noise(18, 40, 160) * .12 + sum(_at(B, rng, S(18)) for _ in range(9)), 3, 80, -28, True),
        'amb_shell': (lambda: B.noise(16, 130, 520) * slow(16, 6, .35) * .5 + osc(146.83, 16, ((1, 1), (1.5, .5), (2, .2))) * .02 * slow(16, 5, .2) + sum(_at(B, rng, S(16)) for _ in range(5)), 3, 80, -29, True),
        'amb_ash': (lambda: B.noise(14, 110, 700) * slow(14, 6, .25) * .5 + crackle(14, 7, 2500, 8000, (10, 50)) * .1, 3, 64, -33, True),
        'amb_husk': (lambda: B.noise(16, 32, 140) * slow(16, 6, .5) + crackle(16, 14, 900, 7000) * .22 + osc(73.42, 16, ((1, 1), (2, .3))) * .05 * slow(16, 5, .3), 3, 80, -28, True),
        'amb_dawn': (lambda: B.noise(18, 180, 1400) * slow(18, 8, .3) * .5 + sum(_bird(B, rng, S(18)) for _ in range(8)), 3, 80, -29, True)}
    GEN = {'wind_ride': (1.2, 64, -22, False, .7), 'ember_loop': (1, 64, -25, False, .5), 'woken_loop': (1.6, 80, -23, True, .5), 'amb_shore': (3, 80, -27, True, .5), 'amb_shell': (3, 80, -28, True, .5), 'amb_ash': (2.5, 64, -33, True, .5), 'amb_husk': (3, 80, -28, True, .5), 'amb_dawn': (3, 80, -28, True, .4)}

    def sfx():
        if B.want('steps', 'sfx', 'far'): steps()
        for k, (f, p, kb, stereo) in H.items():
            if not B.want(k, 'sfx', 'far'): continue
            y = f(); y = y if stereo else B.mono(y); B.save(k, B.peak(y, p) if p else B.limit(y, .85), kb)
        for k, (f, xf, kb, lu, stereo) in L.items():
            if not B.want(k, 'sfx', 'far', 'loops'): continue
            if raw(k): g = GEN[k]; loopsave(k, B.steady(B.fft_filt(B.load(k), B.hp(35)), g[4], 1.2), g[0], g[1], g[2], g[3])
            else: loopsave(k, f(), xf, kb, lu, stereo)

    # ---------- voices ----------
    def stretch(x, semis):  # pitch without changing the length
        r = 2 ** (semis / 12); t = 1 / r; ch = []
        while t > 2: ch.append(2); t /= 2
        while t < .5: ch.append(.5); t /= .5
        fl = ','.join([f'asetrate={int(SR * r)}', f'aresample={SR}'] + [f'atempo={c:.6f}' for c in ch + [t]])
        o = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', fl, '-f', 'f32le', '-ac', '1', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
        y = np.frombuffer(o, np.float32).astype(np.float64)[:, None]; return np.pad(y, ((0, max(0, len(x) - len(y))), (0, 0)))[:len(x)]
    rms = lambda x: np.sqrt((x ** 2).mean()) + 1e-12
    def wetdry(x, parts, sec, dark, wet, tail, pre=.03):  # stereo: centred voice, wide layers and room
        n = len(x) + S(tail); d = np.zeros((n, 2)); d[:len(x)] = st(x[:, 0]); bed = np.zeros((n, 1)); bed[:len(x)] = x; r0 = rms(x)
        for y, g, delay in parts: y = y * g * r0 / rms(y); k = min(len(y), n - S(delay)); d[S(delay):S(delay) + k] += st(y[:k, 0]) if y.shape[1] == 1 else y[:k]; bed[S(delay):S(delay) + k] += y[:k].mean(1, keepdims=True) * 1.3
        w = np.concatenate([B.conv(bed, B.ir(sec, pre, dark))[:n] for _ in (0, 1)], axis=1); return B.fade(d + w * wet * r0 / rms(w[:len(x)]), .01, tail * .9)
    def ooma(x):
        x = B.pitch(x, -3.4); x = B.fft_filt(x, lambda f: B.hp(60)(f) * (1 + .5 * np.exp(-((f - 2600) / 1100) ** 2)) * (1 + .35 * np.exp(-((f - 140) / 70) ** 2)))
        low = B.fft_filt(stretch(x, -12), lambda f: B.hp(38)(f) * B.lp(420)(f)); sh_ = B.fft_filt(stretch(x, 12), lambda f: B.hp(900)(f) * B.lp(5200)(f)); shim = np.concatenate([B.conv(sh_, B.ir(1.6, .05, 6000))[:len(x)] for _ in (0, 1)], axis=1)
        dbl = np.concatenate([np.roll(stretch(x, c), S(d), 0) for c, d in ((-.12, .019), (.11, .027))], axis=1); dbl[:S(.03)] = 0
        return wetdry(x, [(low, .42, .012), (shim, .13, .03), (dbl, .34, 0)], 3.6, 3400, .36, 1.5, .045)
    def sun(x):
        x = B.pitch(x, -1.6); x = B.fft_filt(x, lambda f: B.hp(55)(f) * (1 + .55 * np.exp(-((f - 2400) / 1000) ** 2))); e = B.env(x, .05)[:, None]; e = np.minimum(1, e / np.percentile(e, 92))
        low = B.fft_filt(stretch(x, -12), lambda f: B.hp(34)(f) * B.lp(300)(f)); rum = B.noise(len(x) / SR + .01, 34, 130, 1)[:len(x)] * (.25 + e); em = crackle(len(x) / SR + .01, 34, 1600, 8000)[:len(x)] * (.35 + .65 * e); brk = B.fft_filt(np.tanh(x / rms(x) * 1.6), lambda f: B.hp(700)(f) * B.lp(3600)(f)) * e
        return wetdry(x, [(low, .46, .01), (rum, .2, 0), (em, .085, 0), (brk, .13, 0)], 3.2, 2400, .3, 1.4, .03)
    FAR = {'t01', 'd02', 'd04', 'd06', 'd08', 'b04', 'b10'}  # Orun across the closed door
    def voice(k, v):
        """returns finished stereo or mono audio, or None if build.py should use its chapter one treatment"""
        if v['who'] not in ('ooma', 'sun') and k not in FAR: return None
        x = B.trim(B.load(k, 1), -42, .08, .05 if k == 't01' else .25)
        if v['who'] == 'ooma': return B.level(ooma(x), -17.5), 96
        if v['who'] == 'sun': return B.level(sun(x), -17.5), 96
        x = B.fft_filt(x, lambda f: B.hp(130)(f) * (1 - .45 * (1 - B.lp(4200)(f)))); return B.level(wetdry(x, [(np.roll(stretch(x, .08), S(.021), 0), .25, 0)], 2.4, 2400, .34, 1.0), -18), 80
    # ---------- music without a generated track: the score in score.py. The sun cue is cut in two: a quiet loop, then the answer ----------
    def music():
        import score; cues = B.MAN['music']['cues']; C = None; ONCE = {'passage', 'sun_full', 'dawn'}; made = []
        for k in ('offer', 'passage', 'shore', 'elder', 'flight', 'ash', 'hearts', 'sun', 'sun_full', 'dawn'):
            v = cues.get(k) or cues['sun']; src = 'music_' + ('sun' if k == 'sun_full' else k)
            if not B.want(k, 'music') or raw(src) and not k.startswith('sun'): continue
            tgt = {'sun': -22, 'sun_full': -16.5}.get(k, v['lufs']); kb = v.get('kbps', 96) if k in ONCE or k == 'flight' else 96
            if raw(src):  # generated sun: split where the swell begins
                x = B.fft_filt(B.load(src), B.hp(28, 2)); q = S(v['split'])
                if k == 'sun': sc, a, b = B.seam(x, v['split'] - 5, 5, 0, 8); y = B.periodic(k, B.level(B.loopify(x, 5, a, b), tgt), 0, 3.0)
                else: y = B.level(B.fade(B.trim(x[q - S(2.5):], -60, .02, .3), 1.2, 1.5), tgt)
            else:
                C = C or score.install(B, choir); x = C[k](); y = B.level(B.fade(B.trim(x, -58, .02, .5) if k in ONCE else x, .05, 2.5), tgt) if k in ONCE else B.periodic(k, B.level(x, tgt), 0, 3.0); made.append(k)
            B.save('mus_' + k, y, kb)
        if made: print('synthesised cues:', ' '.join(made))
    return {'sfx': sfx, 'voice': voice, 'music': music}

def _at(B, rng, n):  # one small glassy drop somewhere in the loop body, clear of the seam
    x = B.room(B.bell(float(rng.choice((587.33, 880, 1318.5, 1760))), 1.1, B.GLASS, .7, .02) * rng.uniform(.03, .08), 1.8, .7); o = np.zeros((n, 2)); i = int(rng.uniform(3.2 * B.SR, n - 6.4 * B.SR)); k = min(len(x), n - i); p = rng.uniform(.3, .7); o[i:i + k] = x[:k] * [1 - p, p]; return o
def _bird(B, rng, n):  # a shy unfamiliar bird: two or three soft slurred notes
    o = np.zeros((n, 2)); i = int(rng.uniform(3.2 * B.SR, n - 5.5 * B.SR)); p = rng.uniform(.2, .8); f0 = rng.uniform(1900, 3100)
    for _ in range(rng.integers(2, 4)):
        s = rng.uniform(.09, .24); t = np.arange(int(s * B.SR)) / B.SR; f = f0 * (1 + rng.uniform(-.12, .22) * t / s); x = np.sin(2 * np.pi * np.cumsum(f) / B.SR) * np.sin(np.pi * t / s) ** 2 * rng.uniform(.03, .07); o[i:i + len(x)] += x[:, None] * [1 - p, p]; i += len(x) + int(rng.uniform(.04, .16) * B.SR); f0 *= rng.choice((.89, 1.12, 1.335))
    return B.room(o, 1.8, .4)[:n]
