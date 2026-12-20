"""Audio level around candidate cut points, to confirm a cut sits in a real pause.

  python3 -I pipeline/envelope.py <source_key> <time_s> [<time_s> ...]

For each time prints 20 ms RMS levels in dBFS from 0.6 s before to 0.6 s after, with the time itself marked "|".
In these recordings speech sits around -40..-15 dB and room tone below about -50 dB. A good cut has several
consecutive cells at room-tone level on both sides of the mark.
"""
import os, sys, wave
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
key = sys.argv[1]
wf = wave.open(os.path.join(ROOT, ".work", "src", key, "audio16k.wav"))
sr = wf.getframerate()
x = np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
n = int(sr * 0.02)


def db(t):
    i = int(t * sr)
    seg = x[max(0, i):max(0, i) + n]
    return 20 * np.log10(np.sqrt((seg * seg).mean() + 1e-12) + 1e-9) if len(seg) else -120.0


for t in map(float, sys.argv[2:]):
    cells = [("|" if k == 0 else "") + f"{db(t + k * 0.02):.0f}" for k in range(-30, 31)]
    print(f"{t:9.2f}: " + " ".join(cells))
