"""The score, composed against the timeline's cues.

    python3 -m audio.score            -> build/music.wav (music only, no narration)

Everything is in D. A slow bed of open chords that follows the argument, a
singing bowl at each turn, and five tones, one for each aggregate: D3, A3,
E4, G4, C5. Heard apart, then together. The chord is not a sixth note.

Events are tied to cue names; a cue the timeline does not have is skipped."""
import json
import os
import sys
import numpy as np
from . import synth as sy
from .synth import SR, note

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
FIVE = ['D3', 'A3', 'E4', 'G4', 'C5']
PENTA = ['D3', 'E3', 'G3', 'A3', 'B3', 'D4', 'E4', 'G4', 'A4', 'B4', 'D5']
PERCEPTS = ['heat', 'cold', 'light', 'shade', 'love', 'hatred', 'pain', 'pleasure']
AGG = ['body', 'feeling', 'perception', 'intentions', 'knowing']
SIMILES = ['foam', 'bubble', 'mirage', 'trunk', 'trick']
CHARIOT = ['pole', 'axle', 'wheels', 'spokes', 'body', 'flagstaff', 'yoke', 'reins', 'goad']


def F(*names):
    return [note(n) for n in names]


class Score:
    def __init__(self, tl):
        self.tl = tl
        self.D = tl['duration']
        n = sy.secs(self.D + 14.0)
        self.bed = np.zeros((n, 2))
        self.ev = np.zeros((n, 2))
        self.dry = np.zeros((n, 2))
        self.sc = {s['id']: s for s in tl['scenes']}
        self.log = []

    # ---- time helpers
    def c(self, name, default=None):
        v = self.tl.get('cues', {}).get(name)
        return v if v is not None else default

    def s0(self, sid):
        return self.sc[sid]['start'] if sid in self.sc else None

    def s1(self, sid):
        return self.sc[sid]['end'] if sid in self.sc else None

    # ---- placing
    def chord(self, t0, t1, names, amp=1.0, xf=6.0, seed=0, harmonics=7, roll=1.75):
        """A bed chord from t0 to t1, cross-fading xf seconds into its neighbours."""
        if t0 is None or t1 is None or t1 - t0 < 1.0:
            return
        dur = (t1 - t0) + xf
        fs = F(*names)
        x = sy.pad(fs, dur, seed=seed, amp=amp, attack=xf, release=xf, harmonics=harmonics, roll=roll)
        # a quieter octave above every voice keeps the bed audible on small speakers
        up = [f * 2 for f in fs if f * 2 < 1300]
        if up:
            x = x + sy.pad(up, dur, seed=seed + 5000, amp=amp * 0.42, attack=xf, release=xf, harmonics=4, roll=1.8)
        sy.place(self.bed, x, t0 - xf / 2)
        self.log.append(('chord', round(t0, 1), round(t1, 1), ' '.join(names)))

    def hit(self, t, x, gain=1.0, dry=False):
        if t is None:
            return
        sy.place(self.dry if dry else self.ev, x, t, gain)

    def tone(self, t, name, amp=0.2, dur=7.0, tau=2.2, p=0.0, seed=0, warm=0.3, attack=0.03):
        if t is None:
            return
        self.hit(t, sy.tone(note(name), dur=dur, amp=amp, seed=seed, tau=tau, p=p, warm=warm, attack=attack))
        self.log.append(('tone', round(t, 1), name))

    def bowl(self, t, name, amp=0.3, dur=20.0, seed=0, bright=1.25):
        if t is None:
            return
        self.hit(t, sy.bowl(note(name), dur=dur, amp=amp, seed=seed, bright=bright))
        self.log.append(('bowl', round(t, 1), name))

    def pluck(self, t, name, amp=0.2, p=0.0, seed=0, bright=0.4):
        if t is None:
            return
        self.hit(t, sy.pluck(note(name), dur=3.0, amp=amp, seed=seed, p=p, bright=bright))

    def swell(self, t, name, dur=8.0, amp=0.12, seed=0):
        if t is None:
            return
        self.hit(t, sy.swell(note(name), dur, seed=seed, amp=amp))


def compose(tl):
    S = Score(tl)
    c, s0, s1 = S.c, S.s0, S.s1
    rng = np.random.default_rng(2026)

    # ------------------------------------------------------------------ 1. nothing granted
    if s0('s01_nothing') is not None:
        a, b = s0('s01_nothing'), s1('s01_nothing')
        some = c('no.someone', a + (b - a) * 0.6)
        S.chord(a + 1.0, some, ['D2', 'D3'], amp=0.55, seed=1, xf=8.0)
        S.chord(some, b, ['D2', 'A2', 'E3', 'A3'], amp=0.8, seed=2)
        S.tone(c('no.sound'), 'A4', amp=0.16, p=-0.5, seed=3)
        S.tone(c('no.light'), 'E5', amp=0.10, p=0.5, seed=4, tau=3.0)
        S.swell(c('no.pressure'), 'D3', dur=5.0, amp=0.16, seed=5)
        if c('no.thought') is not None:
            S.pluck(c('no.thought'), 'G4', amp=0.14, p=0.2, seed=6)
        S.bowl(c('no.title'), 'D4', amp=0.24, seed=7)
        S.swell(c('no.title'), 'A3', dur=9.0, amp=0.07, seed=8)

    # ------------------------------------------------------------------ 2. the search
    if s0('s02_search') is not None:
        a, b = s0('s02_search'), s1('s02_search')
        look, found = c('se.look', a + (b - a) * 0.5), c('se.found', a + (b - a) * 0.7)
        S.chord(a, look + 2.0, ['D2', 'A2', 'D3', 'A3'], amp=0.75, seed=11)           # with the mote reaching the head (s02)
        S.chord(look + 2.0, found, ['A3'], amp=0.14, seed=12, xf=5.0, harmonics=3)     # the silence
        S.chord(found, b, ['D2', 'G3', 'A3', 'D4'], amp=0.7, seed=13)
        for i, nm in enumerate(PERCEPTS):
            S.tone(c('se.' + nm), PENTA[[5, 2, 8, 3, 6, 1, 9, 4][i]], amp=0.10, dur=4.0, tau=1.2,
                   p=(-1) ** i * 0.45, seed=20 + i)
        S.bowl(c('se.look'), 'A4', amp=0.19, seed=14, dur=16.0)
        S.swell(None if found is None else found + 0.8, 'A3', dur=7.0, amp=0.09, seed=15)

    # ------------------------------------------------------------------ 3. bundle and theatre
    if s0('s03_bundle') is not None:
        a, b = s0('s03_bundle'), s1('s03_bundle')
        away = c('bu.away', a + (b - a) * 0.6)
        S.bowl(a + 0.5, 'D4', amp=0.14, seed=31, dur=14.0)
        S.chord(a, away, ['D2', 'G2', 'D3', 'B3'], amp=0.75, seed=32)
        S.chord(away, b, ['D2', 'A2', 'E3'], amp=0.6, seed=33)
        # perceptions succeeding each other: a quiet flutter of grains
        for (ta, tb, k) in ((c('bu.bundle'), c('bu.image'), 46), (c('bu.onlyplay'), b, 14)):
            if ta is None or tb is None or tb <= ta:
                continue
            for i in range(k):
                tt = ta + (tb - ta) * (i + rng.random()) / k
                S.tone(tt, PENTA[int(rng.integers(3, 11))], amp=0.045 + 0.03 * rng.random(), dur=2.5,
                       tau=0.5 + 0.4 * rng.random(), p=rng.random() * 1.6 - 0.8, seed=300 + i, warm=0.15)
        S.swell(c('bu.theatre'), 'G3', dur=8.0, amp=0.07, seed=34)

    # ------------------------------------------------------------------ 4. the chariot
    if s0('s04_chariot') is not None:
        a, b = s0('s04_chariot'), s1('s04_chariot')
        verse, carries = c('ch.verse', a + (b - a) * 0.68), c('ch.carries', a + (b - a) * 0.9)
        S.bowl(a + 0.5, 'A4', amp=0.17, seed=41)
        S.chord(a, verse, ['D2', 'A2', 'E3'], amp=0.7, seed=42)
        S.chord(verse, carries, ['G2', 'D3', 'A3', 'B3'], amp=0.72, seed=43)
        S.chord(carries, b, ['D2', 'A2', 'F#3', 'A3', 'D4'], amp=0.78, seed=44)
        S.tone(c('ch.name'), 'E4', amp=0.12, seed=45)
        # one pluck for each part, as it is named
        try:
            from scenes import s04_chariot as ch

            class _Ctx:
                start = a

                def cue(self_, name, default=None):
                    v = tl['cues'].get(name)
                    return (v - a) if v is not None else default

                def has(self_, name):
                    return name in tl['cues']
            times = ch._times(_Ctx())
            order = ch.ORDER
            for i, nm in enumerate(order):
                S.pluck(a + times['part'][nm], PENTA[i], amp=0.2, p=(i / 8.0 - 0.5) * 1.1, seed=400 + i)
            # the parts stand together: all nine at once is one word
            tw = a + times['word'] + 3.32       # "the word 'chariot'": 0.02 s after "chariot" begins
            for i, nm in enumerate(order):
                S.pluck(tw + i * 0.085, PENTA[i], amp=0.13, p=(i / 8.0 - 0.5) * 1.1, seed=420 + i)
        except Exception as e:
            sys.stderr.write('chariot plucks skipped: %r\n' % (e,))
        S.bowl(c('ch.verse'), 'D4', amp=0.14, seed=46, dur=16.0)

    # ------------------------------------------------------------------ 5. the five heaps
    if s0('s05_heaps') is not None:
        a, b = s0('s05_heaps'), s1('s05_heaps')
        end = c('he.end', b - 6.0)
        S.bowl(a + 0.5, 'D4', amp=0.19, seed=51)
        S.chord(a, end, ['D2', 'D3'], amp=0.6, seed=52)
        for i, nm in enumerate(AGG):
            t = c('he.' + nm)
            S.tone(t, FIVE[i], amp=0.2, dur=10.0, tau=3.6, p=(i - 2) * 0.32, seed=500 + i)
        for i, nm in enumerate(SIMILES):
            S.tone(c('he.' + nm), FIVE[i], amp=0.13, dur=6.0, tau=2.0, p=(i - 2) * 0.32, seed=520 + i, warm=0.2)
        # "Tell the next sound not to be heard": the sound comes anyway
        ts = c('he.try_silence')
        if ts is not None:
            S.bowl(ts + 2.3, 'A4', amp=0.22, seed=545, dur=12.0)       # 2.3 s into the silence (= BOWL_AFTER in s05)
        # together
        for i in range(5):
            S.tone(end, FIVE[i], amp=0.15, dur=12.0, tau=4.5, p=(i - 2) * 0.32, seed=540 + i)
        S.chord(end, b, ['D2', 'D3', 'A3', 'E4', 'G4', 'C5'], amp=0.6, seed=53, xf=4.0)

    # ------------------------------------------------------------------ 6. the flame
    if s0('s06_flame') is not None:
        a, b = s0('s06_flame'), s1('s06_flame')
        lamp = c('fl.milinda', a + (b - a) * 0.4)
        nei = c('fl.neither', a + (b - a) * 0.7)
        S.bowl(a + 0.5, 'A4', amp=0.14, seed=61)
        S.chord(a, lamp, ['B2', 'F#3', 'B3', 'D4'], amp=0.66, seed=62)
        S.chord(lamp, nei, ['G2', 'D3', 'B3', 'D4'], amp=0.7, seed=63)
        S.chord(nei, b, ['D2', 'A2', 'F#3', 'A3', 'D4'], amp=0.8, seed=64)
        # each moment gives rise to the next: a rising line, one step per moment
        r0, r1 = c('fl.resembles'), c('fl.memory')
        if r0 is not None and r1 is not None and r1 > r0:
            for i in range(9):
                S.tone(r0 + (r1 - r0) * i / 9.0, PENTA[i + 1], amp=0.09, dur=4.0, tau=1.4, p=(i / 8.0 - 0.5) * 1.4,
                       seed=600 + i)
        S.swell(c('fl.glides'), 'B3', dur=6.0, amp=0.08, seed=65)
        S.bowl(nei, 'D4', amp=0.23, seed=66, dur=22.0)
        S.tone(c('fl.burning'), 'F#4', amp=0.11, dur=9.0, tau=3.5, seed=67)

    # ------------------------------------------------------------------ 7. the honest part
    if s0('s07_honest') is not None:
        a, b = s0('s07_honest'), s1('s07_honest')
        wan = c('ho.wanderer', a + (b - a) * 0.5)
        nb = c('ho.notbelief', a + (b - a) * 0.8)
        S.bowl(a + 0.5, 'E4', amp=0.14, seed=71)
        S.chord(a, wan, ['A2', 'E3', 'G3', 'D4'], amp=0.66, seed=72)
        S.chord(wan, nb, ['A2'], amp=0.10, seed=73, xf=5.0, harmonics=3)          # the Buddha's silence
        S.chord(nb, b, ['D2', 'A2', 'E3', 'A3'], amp=0.7, seed=74)
        l0, l1 = c('ho.labyrinth'), c('ho.labyrinth_end')
        if l0 is not None and l1 is not None:
            k, i, tt = 3, 0, l0
            while tt < l1 - 1.0:           # a line that keeps turning back on itself
                k = int(np.clip(k + rng.choice([-2, -1, 1, 1, 2]), 0, 7))
                S.pluck(tt, PENTA[k], amp=0.085, p=np.sin(i * 1.3) * 0.6, seed=700 + i, bright=0.25)
                tt += 1.05 + 0.5 * rng.random()
                i += 1
        S.tone(c('ho.q1'), 'E4', amp=0.1, dur=5.0, tau=1.6, p=-0.4, seed=75)
        S.tone(c('ho.q2'), 'E4', amp=0.1, dur=5.0, tau=1.6, p=-0.4, seed=76)
        S.bowl(c('ho.look'), 'A4', amp=0.14, seed=77, dur=14.0)

    # ------------------------------------------------------------------ 8. what changes
    if s0('s08_changes') is not None:
        a, b = s0('s08_changes'), s1('s08_changes')
        w = c('wc.weight', a + (b - a) * 0.28)
        bd = c('wc.burden', a + (b - a) * 0.42)
        hm = c('wc.hume', a + (b - a) * 0.5)
        ln = c('wc.backgammon_end', b - 2.0) - 4.67     # the open chord arrives in the pause after the dinner,
                                                        # 0.50 s after "friends"
        S.bowl(a + 0.5, 'D4', amp=0.16, seed=81)
        S.chord(a, w, ['D2', 'A2', 'D3', 'A3'], amp=0.7, seed=82)
        S.chord(w, bd + 1.5, ['D2', 'C3', 'G3'], amp=0.8, seed=83, xf=4.0)          # the weight
        S.chord(bd + 1.5, hm, ['D2', 'A2', 'F#3', 'A3', 'E4'], amp=0.8, seed=84, xf=5.0)   # laid down
        S.chord(hm, ln, ['G2', 'D3', 'B3'], amp=0.6, seed=85)
        S.chord(ln, b, ['D2', 'A2', 'E3', 'A3', 'D4', 'F#4'], amp=0.8, seed=86)
        S.tone(c('wc.seeing'), 'E5', amp=0.09, p=0.5, seed=87, tau=3.0)
        S.tone(c('wc.hearing'), 'A4', amp=0.14, p=-0.5, seed=88)
        S.bowl(None if bd is None else bd + 1.5, 'D4', amp=0.16, seed=89, dur=16.0)
        bg = c('wc.backgammon')
        if bg is not None:                  # dice, and a move or two
            for i, (dt, nm) in enumerate(((0.0, 'B3'), (0.16, 'D4'), (1.9, 'G3'), (3.3, 'A3'), (3.46, 'E4'))):
                S.pluck(bg + dt, nm, amp=0.12, p=(-1) ** i * 0.4, seed=800 + i, bright=0.6)

    # ------------------------------------------------------------------ 9. look again
    if s0('s09_look') is not None:
        a, b = s0('s09_look'), s1('s09_look')
        sil = c('lo.silence', a + (b - a) * 0.38)
        ttl = c('lo.title', a + (b - a) * 0.67)
        S.bowl(a + 0.5, 'A4', amp=0.14, seed=91)
        S.chord(a, sil, ['D2', 'D3', 'A3'], amp=0.6, seed=92)
        S.chord(sil, ttl, ['D2', 'D3'], amp=0.42, seed=93, xf=8.0)
        S.chord(ttl, b + 2.0, ['D2', 'D3', 'A3', 'E4'], amp=0.5, seed=94, xf=8.0)
        S.tone(c('lo.sound'), 'A4', amp=0.16, p=-0.5, seed=95)
        S.swell(c('lo.sensation'), 'D3', dur=5.0, amp=0.16, seed=96)
        S.pluck(c('lo.thought'), 'G4', amp=0.14, p=0.2, seed=97)
        S.bowl(ttl, 'D4', amp=0.26, seed=98, dur=24.0)
        # "Now take them back": the three things return, as they left
        for i, nm in enumerate(('name', 'face', 'history')):
            S.tone(c('lo.' + nm), ('D4', 'F#4', 'A4')[i], amp=0.12, dur=8.0, tau=3.0, p=(i - 1) * 0.4, seed=960 + i)
        S.swell(c('lo.weight'), 'D3', dur=6.0, amp=0.14, seed=965)
        cr = c('lo.credits')
        if cr is not None:
            for i in range(5):
                S.tone(cr + i * 0.9, FIVE[i], amp=0.09, dur=12.0, tau=4.5, p=(i - 2) * 0.32, seed=900 + i)
    return S


def render(tl):
    S = compose(tl)
    n = sy.secs(tl['duration'])
    bed = sy.reverb(S.bed, rt60=5.0, wet=0.22, seed=1, tail=False)
    ev = sy.reverb(S.ev, rt60=6.5, wet=0.42, seed=2, tail=False)
    air = sy.air(tl['duration'] + 2.0, seed=5, amp=0.5)
    mix = bed[:n] * 0.5 + ev[:n] * 1.0 + air[:n] * 0.6 + S.dry[:n]
    mix = sy.highpass(mix, 45.0)
    # tilt: ease the lows so the score is not all below 300 Hz
    low = sy.lowpass(mix, 170.0, order=1)
    mix = mix - 0.45 * low
    hi = sy.highpass(mix, 900.0, order=1)
    mix = mix + 0.6 * hi
    # global fades
    fi, fo = sy.secs(3.0), sy.secs(6.0)
    mix[:fi] *= (np.linspace(0, 1, fi) ** 2)[:, None]
    mix[-fo:] *= (np.linspace(1, 0, fo) ** 1.5)[:, None]
    return mix, S


def main(argv):
    with open(os.path.join(ROOT, 'script', 'timeline.json')) as f:
        tl = json.load(f)
    mix, S = render(tl)
    out = os.path.join(ROOT, 'build', 'music.wav')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    sy.write_wav(out, mix)
    pk = float(np.abs(mix).max())
    print('music %.1fs  peak %.3f  events %d' % (len(mix) / SR, pk, len(S.log)))
    if '-v' in argv:
        for e in S.log:
            print('  ', e)


if __name__ == '__main__':
    sys.path.insert(0, ROOT)
    main(sys.argv[1:])
