#!/usr/bin/env python3
"""Put the quiet bed under the voice.

    python3 -I pipeline/mix.py

Reads .work/audio/voice.wav and bed.wav. Writes .work/audio/mix.wav. The voice is not touched; the bed is set a
fixed number of dB below it (film.json "underscore.level", default -21), and if the sum would pass -1.3 dBTP the
whole mix is turned down by the difference.
"""
import json
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audio import OUT, PEAK_TARGET, ROOT, SR, measure, write_wav


def read(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ar", str(SR), "-ac", "2", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()


def main():
    film = json.load(open(os.path.join(ROOT, "film.json")))
    level = film.get("underscore", {}).get("level", -21)
    voice, bed = read(os.path.join(OUT, "voice.wav")), read(os.path.join(OUT, "bed.wav"))
    n = min(len(voice), len(bed))
    voice, bed = voice[:n], bed[:n]
    v_lufs, v_peak = measure(voice)
    b_lufs, _ = measure(bed)
    bed *= 10 ** ((v_lufs + level - b_lufs) / 20)
    mix = voice + bed
    lufs, peak = measure(mix)
    if peak > PEAK_TARGET:
        mix *= 10 ** ((PEAK_TARGET - peak) / 20)
        lufs, peak = measure(mix)
    b2, bp = measure(bed)
    print(f"voice {v_lufs:.1f} LUFS (peak {v_peak:.1f}); bed {b2:.1f} LUFS (peak {bp:.1f}); mix {lufs:.1f} LUFS, true peak {peak:.1f} dBTP")
    write_wav(mix, os.path.join(OUT, "mix.wav"))
    print(os.path.join(OUT, "mix.wav"))


if __name__ == "__main__":
    main()
