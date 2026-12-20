"""List the real pauses in a stretch of a source, to place cuts exactly.

  python3 -I pipeline/pauses.py <source_key> <start_s> <end_s> [min_pause_s]

Measures the level the same way timeline.py does (10 ms cells, without the rumble below 60 Hz) and prints, in order,
every sounding stretch and every pause of at least min_pause_s (default 0.12). A sounding stretch shows the
recogniser's words that fall in it; a stretch with no words is a breath, a click, or a false start the recogniser
dropped. Cut in the middle of a pause, at least 40 ms after the sound before it and 60 ms before the sound after it.
"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from timeline import Source

key, a, b = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
min_pause = float(sys.argv[4]) if len(sys.argv) > 4 else 0.12
src = Source(key)
thr = src.speech - 26.0
i0, i1 = int(a * 100), int(b * 100)
quiet = src.rms[i0:i1] < thr
# close sounding blips shorter than 30 ms inside pauses? No: show them, they may be clicks worth knowing about.
runs, start = [], 0
for i in range(1, len(quiet) + 1):
    if i == len(quiet) or quiet[i] != quiet[start]:
        runs.append((bool(quiet[start]), start, i))
        start = i
# merge pauses shorter than min_pause into the sound around them
merged = []
for q, s, e in runs:
    if q and (e - s) / 100 < min_pause:
        q = False
    if merged and merged[-1][0] == q:
        merged[-1] = (q, merged[-1][1], e)
    else:
        merged.append((q, s, e))
print(f"{key}: floor {src.floor:.1f} dB, speech {src.speech:.1f} dB, pause = below {thr:.1f} dB for {min_pause:.2f} s or more")
for q, s, e in merged:
    t0, t1 = (i0 + s) / 100, (i0 + e) / 100
    if q:
        lv = float(np.median(src.rms[i0 + s:i0 + e]))
        print(f"   pause {t0:8.2f} - {t1:8.2f}  ({t1 - t0:4.2f} s, median {lv:5.1f} dB)")
    else:
        ws = [w["w"] for w in src.words if t0 - 0.03 <= w["s"] < t1]
        pk = float(src.rms[i0 + s:i0 + e].max())
        print(f"SOUND   {t0:8.2f} - {t1:8.2f}  ({t1 - t0:4.2f} s, peak {pk:5.1f} dB)  {' '.join(ws) if ws else '(no words recognised)'}")
