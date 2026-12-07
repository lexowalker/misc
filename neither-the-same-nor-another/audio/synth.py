"""Instruments for the score. Everything is synthesised (no samples): a singing
bowl by modal synthesis, soft bell tones, a breathing drone, a slow pad, air,
and one long reverb that all of it sits in. 48 kHz stereo float arrays."""
import math
import numpy as np
from scipy import signal

SR = 48000


def secs(t):
    return int(round(t * SR))


def silence(dur):
    return np.zeros((secs(dur), 2), dtype=np.float64)


def place(mix, x, t, gain=1.0):
    """Add stereo clip x into mix starting at time t (seconds)."""
    i = secs(t)
    if i < 0:
        x = x[-i:]
        i = 0
    j = min(len(mix), i + len(x))
    if j > i:
        mix[i:j] += x[:j - i] * gain
    return mix


def pan(mono, p):
    """Equal-power pan. p in -1 (left) .. 1 (right)."""
    a = (p + 1) * math.pi / 4
    return np.stack([mono * math.cos(a), mono * math.sin(a)], axis=1)


def fade_io(x, fin=0.01, fout=0.05):
    n = len(x)
    a, b = min(secs(fin), n // 2), min(secs(fout), n // 2)
    env = np.ones(n)
    if a > 0:
        env[:a] = 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, a))
    if b > 0:
        env[-b:] = 0.5 + 0.5 * np.cos(np.linspace(0, math.pi, b))
    return x * (env[:, None] if x.ndim == 2 else env)


def lowpass(x, fc, order=2):
    sos = signal.butter(order, fc, btype='low', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def highpass(x, fc, order=2):
    sos = signal.butter(order, fc, btype='high', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def bandpass(x, f1, f2, order=2):
    sos = signal.butter(order, [f1, f2], btype='band', fs=SR, output='sos')
    return signal.sosfilt(sos, x, axis=0)


def slow_lfo(n, rate, rng, depth=1.0):
    """A smooth random wander between 1-depth and 1 at roughly `rate` Hz."""
    m = max(4, int(n / SR * rate * 2) + 4)
    pts = rng.random(m)
    x = np.linspace(0, m - 1, n)
    i = np.clip(x.astype(int), 0, m - 2)
    f = x - i
    f = f * f * (3 - 2 * f)
    v = pts[i] * (1 - f) + pts[i + 1] * f
    return 1.0 - depth * v


# --------------------------------------------------------------------------
# instruments
# --------------------------------------------------------------------------
def bowl(freq, dur=18.0, amp=1.0, seed=0, bright=1.0, tau=7.0):
    """Singing bowl: a few inharmonic modes, each a slightly split pair so that
    the tone beats slowly, struck with a soft mallet."""
    rng = np.random.default_rng(seed)
    n = secs(dur)
    t = np.arange(n) / SR
    ratios = [1.0, 2.71, 5.18, 8.14, 11.6]
    amps = [1.0, 0.42 * bright, 0.17 * bright, 0.06 * bright, 0.02 * bright]
    out = np.zeros((n, 2))
    for r, a in zip(ratios, amps):
        f = freq * r
        if f > 15000:
            continue
        beat = 0.25 + rng.random() * 0.9
        tk = tau / (r ** 0.75)
        env = np.exp(-t / tk)
        ph1, ph2 = rng.random(2) * 2 * math.pi
        m1 = np.sin(2 * math.pi * (f - beat / 2) * t + ph1) * env
        m2 = np.sin(2 * math.pi * (f + beat / 2) * t + ph2) * env
        p = (rng.random() - 0.5) * 0.9
        out += pan(m1, -0.35 + p * 0.5) * a * 0.5
        out += pan(m2, 0.35 + p * 0.5) * a * 0.5
    att = secs(0.012)
    out[:att] *= (0.5 - 0.5 * np.cos(np.linspace(0, math.pi, att)))[:, None]
    # mallet: a short soft thud
    k = secs(0.05)
    thud = rng.standard_normal(k) * np.exp(-np.arange(k) / SR / 0.012)
    thud = bandpass(thud, max(60.0, freq * 0.8), min(freq * 6, 6000.0))
    out[:k] += pan(thud, 0.0) * 0.12
    return fade_io(out, 0.0, min(2.0, dur * 0.2)) * amp


def tone(freq, dur=6.0, amp=1.0, seed=0, attack=0.02, tau=1.8, p=0.0, warm=0.3):
    """A soft bell-like tone: sine with a little second and third harmonic that
    die away faster, and a slow natural decay."""
    rng = np.random.default_rng(seed)
    n = secs(dur)
    t = np.arange(n) / SR
    det = 1.0 + (rng.random() - 0.5) * 0.0012
    x = np.sin(2 * math.pi * freq * det * t) * np.exp(-t / tau)
    x += warm * np.sin(2 * math.pi * 2 * freq * t + 0.3) * np.exp(-t / (tau * 0.45))
    x += warm * 0.35 * np.sin(2 * math.pi * 3.01 * freq * t + 1.1) * np.exp(-t / (tau * 0.25))
    x += 0.05 * np.sin(2 * math.pi * 4.2 * freq * t) * np.exp(-t / (tau * 0.08))
    a = max(2, secs(attack))
    x[:a] *= 0.5 - 0.5 * np.cos(np.linspace(0, math.pi, a))
    return fade_io(pan(x, p), 0.0, min(1.0, dur * 0.3)) * amp


def pluck(freq, dur=3.0, amp=1.0, seed=0, p=0.0, bright=0.5):
    """A dry wooden pluck (for the chariot's parts): a short decaying string."""
    rng = np.random.default_rng(seed)
    n = secs(dur)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for h in range(1, 9):
        x += np.sin(2 * math.pi * freq * h * (1 + 0.0004 * h * h) * t + rng.random() * 6.28) \
            * np.exp(-t / (0.9 / h ** (1.2 - bright * 0.5))) / h ** (1.6 - bright)
    a = secs(0.004)
    x[:a] *= np.linspace(0, 1, a)
    return fade_io(pan(x, p), 0.0, 0.3) * amp * 0.5


def drone(freqs, dur, seed=0, amp=1.0, breathe=0.5, harmonics=5, roll=1.7, spread=0.6):
    """A slow breathing drone: each pitch is several faintly detuned voices
    whose harmonics swell and recede independently."""
    rng = np.random.default_rng(seed)
    n = secs(dur)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for f0 in freqs:
        for v in range(3):
            det = 1.0 + (v - 1) * 0.0018 + (rng.random() - 0.5) * 0.0008
            for h in range(1, harmonics + 1):
                f = f0 * h * det
                if f > 9000:
                    continue
                a = 1.0 / h ** roll
                lfo = slow_lfo(n, 0.05 + rng.random() * 0.06, rng, depth=breathe + 0.3 * (h > 1))
                x = np.sin(2 * math.pi * f * t + rng.random() * 6.28) * a * lfo
                out += pan(x, (rng.random() * 2 - 1) * spread)
    out /= max(1, len(freqs)) * 3
    return out * amp


def pad(freqs, dur, seed=0, amp=1.0, attack=4.0, release=6.0, harmonics=7, roll=1.9, shimmer=0.4):
    """A soft sustained chord that fades in and out slowly."""
    x = drone(freqs, dur, seed=seed, amp=1.0, breathe=shimmer, harmonics=harmonics, roll=roll, spread=0.8)
    n = len(x)
    env = np.ones(n)
    a, r = min(secs(attack), n // 2), min(secs(release), n // 2)
    env[:a] = np.sin(np.linspace(0, math.pi / 2, a)) ** 2
    env[-r:] = np.cos(np.linspace(0, math.pi / 2, r)) ** 2
    return x * env[:, None] * amp


def air(dur, seed=0, amp=1.0, lo=250.0, hi=2400.0, rate=0.08):
    """Breath-like filtered noise, very quiet, to keep silences alive."""
    rng = np.random.default_rng(seed)
    n = secs(dur)
    out = np.zeros((n, 2))
    for c in range(2):
        w = rng.standard_normal(n)
        w = bandpass(w, lo, hi, order=1)
        out[:, c] = w * slow_lfo(n, rate, rng, depth=0.8)
    return out * amp * 0.05


def swell(freq, dur, seed=0, amp=1.0):
    """A bowed-glass swell that rises and falls once (rim of a bowl being rubbed)."""
    rng = np.random.default_rng(seed)
    n = secs(dur)
    t = np.arange(n) / SR
    env = np.sin(np.linspace(0, math.pi, n)) ** 2
    out = np.zeros((n, 2))
    for r, a in ((1.0, 1.0), (2.71, 0.25), (5.18, 0.06)):
        vib = 1.0 + 0.0015 * np.sin(2 * math.pi * (0.13 + rng.random() * 0.1) * t + rng.random() * 6.28)
        ph = 2 * math.pi * np.cumsum(freq * r * vib) / SR
        out += pan(np.sin(ph) * env ** (1.0 + 0.5 * (r > 1)) * a, (rng.random() - 0.5) * 0.8)
    return out * amp


# --------------------------------------------------------------------------
# space and dynamics
# --------------------------------------------------------------------------
_IR = {}


def impulse(rt60=6.5, seed=0, predelay=0.025, bright=0.5):
    """Synthetic hall: exponentially decaying noise whose highs die faster."""
    key = (rt60, seed, predelay, bright)
    ir = _IR.get(key)
    if ir is None:
        rng = np.random.default_rng(1000 + seed)
        n = secs(rt60 * 1.25)
        t = np.arange(n) / SR
        ir = np.zeros((n, 2))
        bands = [(60, 400, 1.15), (400, 1600, 1.0), (1600, 5000, 0.62 + 0.2 * bright), (5000, 12000, 0.3 + 0.2 * bright)]
        for c in range(2):
            w = rng.standard_normal(n)
            acc = np.zeros(n)
            for lo, hi, k in bands:
                b = bandpass(w, lo, hi, order=2)
                acc += b * np.exp(-6.908 * t / (rt60 * k))
            # build-up over the first 60 ms so the hall blooms rather than slaps
            up = secs(0.06)
            acc[:up] *= np.linspace(0, 1, up) ** 1.5
            ir[:, c] = acc
        pd = secs(predelay)
        ir = np.vstack([np.zeros((pd, 2)), ir])
        ir /= np.sqrt((ir ** 2).sum(axis=0, keepdims=True))
        _IR[key] = ir
    return ir


def reverb(x, rt60=6.5, wet=0.35, dry=1.0, seed=0, bright=0.5, tail=True):
    ir = impulse(rt60, seed, bright=bright)
    n = len(x) + (len(ir) if tail else 0)
    out = np.zeros((n, 2))
    for c in range(2):
        y = signal.oaconvolve(x[:, c], ir[:, c])
        out[:, c] = y[:n]
    out *= wet
    out[:len(x)] += x * dry
    return out if tail else out[:len(x)]


def envelope(x, attack=0.02, release=0.4):
    """Smoothed level of a (mono or stereo) signal, for ducking."""
    m = np.abs(x).max(axis=1) if x.ndim == 2 else np.abs(x)
    hop = 48
    k = len(m) // hop
    pk = m[:k * hop].reshape(k, hop).max(axis=1)
    a = math.exp(-1.0 / (attack * SR / hop))
    r = math.exp(-1.0 / (release * SR / hop))
    out = np.empty(k)
    e = 0.0
    for i in range(k):
        v = pk[i]
        e = a * e + (1 - a) * v if v > e else r * e + (1 - r) * v
        out[i] = e
    return np.interp(np.arange(len(m)), np.arange(k) * hop + hop / 2, out)


def soft_limit(x, ceiling=0.89):
    """Gentle look-ahead-free limiter: tanh knee above -3 dB of ceiling."""
    k = ceiling
    y = np.where(np.abs(x) < k * 0.7, x, np.sign(x) * (k * 0.7 + (k * 0.3) * np.tanh((np.abs(x) - k * 0.7) / (k * 0.3))))
    return y


def note(name):
    """'D3' -> Hz (A4 = 432 would be affectation; this is A4 = 440)."""
    names = {'C': -9, 'D': -7, 'E': -5, 'F': -4, 'G': -2, 'A': 0, 'B': 2}
    n = names[name[0]]
    i = 1
    if name[i] == '#':
        n += 1
        i += 1
    elif name[i] == 'b':
        n -= 1
        i += 1
    octv = int(name[i:])
    return 440.0 * 2 ** ((n + (octv - 4) * 12) / 12.0)


def write_wav(path, x, peak=None):
    import soundfile as sf
    if peak:
        x = x / max(1e-9, np.abs(x).max()) * peak
    sf.write(path, x.astype(np.float32), SR, subtype='PCM_24')
