#!/usr/bin/env python3
"""A very quiet bed under the voice: a few struck bowl tones in the spaces between thoughts, and optionally a slow drone.

    python3 -I pipeline/underscore.py

Reads timeline.json and film.json ("underscore"). Writes .work/audio/bed.wav (48 kHz stereo, unscaled; mix.py sets
its level against the voice). Everything here is built from sine waves: nothing is sampled, and no model is used.

film.json:
    "underscore": {
      "level": -21,                         bed loudness relative to the voice, in dB (LU)
      "drone": 0,                           how much of the drone to keep: 1 as designed, 0 for the bowl tones alone
                                            (on earbuds a steady low tone can pass for hum; a phone cannot play it)
      "strikes": [{"at": "way-0.5", "note": "A3", "gain": 1.0}, ...],   bowl tones; "at" as in render.py
      "dark": [["empire", "way"]],          spans where the drone moves from D to its relative minor (B)
      "duck": [["centered-0.5", "end", -4]] spans where the whole bed is turned down by that many dB, under
                                            words he says very quietly; it moves there and back over 1.5 s
    }
Without "strikes", a bowl tone is placed in every space of 0.9 s or more between pieces.
"""
import json
import os
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from render import resolve  # the same clock the picture uses

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, ".work", "audio")
SR = 48000
NOTE = {"B2": 123.47, "D3": 146.83, "E3": 164.81, "F#3": 185.00, "A3": 220.00, "B3": 246.94, "D4": 293.66,
        "E4": 329.63, "F#4": 369.99, "A4": 440.00, "B4": 493.88, "D5": 587.33}
HOME = [("D3", 1.0), ("A3", 0.55), ("D4", 0.34), ("F#4", 0.10)]
DARK = [("B2", 1.0), ("F#3", 0.60), ("B3", 0.36), ("D4", 0.12)]
CYCLE = ["A3", "D4", "F#4", "E4", "A4", "B3", "D4", "A3", "F#4", "D4"]
TWO_PI = 2 * np.pi


def drone(n, notes, rng):
    """Each note is four slightly detuned sines per channel, each swelling on its own slow clock."""
    t = np.arange(n, dtype=np.float64) / SR
    out = np.zeros((n, 2), np.float32)
    for name, amp in notes:
        f = NOTE[name]
        for ch in (0, 1):
            for _ in range(2):
                df = rng.uniform(-0.28, 0.28)
                swell = 1 + 0.38 * np.sin(TWO_PI * t / rng.uniform(11, 23) + rng.uniform(0, TWO_PI))
                out[:, ch] += (amp * 0.5 * swell * np.sin(TWO_PI * (f + df) * t + rng.uniform(0, TWO_PI))).astype(np.float32)
    return out


def strike(out, at, f0, gain, rng):
    """A struck bowl: a fundamental and three inharmonic partials, each a beating pair, ringing for about 12 s."""
    n = min(int(13 * SR), len(out) - int(at * SR))
    if n <= 0:
        return
    t = np.arange(n, dtype=np.float64) / SR
    attack = np.clip(t / 0.016, 0, 1) ** 2 * (3 - 2 * np.clip(t / 0.016, 0, 1))
    tail = np.clip((n / SR - t) / 0.5, 0, 1)
    pan = rng.uniform(-0.25, 0.25)
    sig = np.zeros((n, 2), np.float64)
    for ratio, amp, t60 in ((1.0, 1.0, 11.0), (2.0, 0.10, 7.0), (2.71, 0.34, 5.5), (5.2, 0.07, 2.6)):
        f = f0 * ratio
        env = amp * np.exp(-6.91 * t / t60) * attack * tail
        beat = rng.uniform(0.35, 1.1)
        left = np.sin(TWO_PI * f * t) + 0.6 * np.sin(TWO_PI * (f + beat) * t + rng.uniform(0, TWO_PI))
        right = np.sin(TWO_PI * f * t + 0.4) + 0.6 * np.sin(TWO_PI * (f - 0.8 * beat) * t + rng.uniform(0, TWO_PI))
        sig[:, 0] += env * left * (1 - pan) * 0.6
        sig[:, 1] += env * right * (1 + pan) * 0.6
    a = int(at * SR)
    out[a:a + n] += (gain * sig).astype(np.float32)


def ramp(n, spans, rise=4.0):
    """0..1 curve that is 1 inside the spans, with slow smooth edges."""
    t = np.arange(n) / SR
    w = np.zeros(n)
    for a, b in spans:
        u = np.clip((t - (a - rise / 2)) / rise, 0, 1) * np.clip(((b + rise / 2) - t) / rise, 0, 1)
        w = np.maximum(w, u * u * (3 - 2 * u))
    return w


def main():
    film = json.load(open(os.path.join(ROOT, "film.json")))
    tl = json.load(open(os.path.join(ROOT, "timeline.json")))
    spec = film.get("underscore", {})
    n = int(round(tl["total"] * SR))
    rng = np.random.default_rng(spec.get("seed", 11))
    dark = ramp(n, [(resolve(a, tl), resolve(b, tl)) for a, b in spec.get("dark", [])])
    bed = drone(n, HOME, rng) * np.sqrt(1 - dark)[:, None].astype(np.float32)
    if dark.any():
        bed += drone(n, DARK, rng) * np.sqrt(dark)[:, None].astype(np.float32)
    bed /= np.sqrt((bed ** 2).mean()) + 1e-9          # drone at unit RMS; strikes are set against it
    bed *= spec.get("drone", 0.0)                      # 0, the default, leaves the bowl tones alone (their level is unchanged)

    strikes = spec.get("strikes")
    if strikes is None:
        strikes, k = [{"at": 0.0, "note": "D4", "gain": 0.8}], 0
        for a, b in zip(tl["pieces"], tl["pieces"][1:]):
            if a["gap"] >= 0.9:
                strikes.append({"at": a["t"] + a["dur"] + 0.1, "note": CYCLE[k % len(CYCLE)]})
                k += 1
        strikes.append({"at": tl["program"] - 0.8, "note": "D4", "gain": 1.1})
        strikes.append({"at": tl["program"] - 0.75, "note": "A4", "gain": 0.5})
    for s in strikes:
        at = resolve(s["at"], tl)
        strike(bed, max(0.0, at), NOTE[s["note"]], 3.2 * s.get("gain", 1.0), rng)
        print(f"  bowl {s['note']:<3} at {at:6.2f} s")

    for a, b, db in spec.get("duck", []):
        a, b = resolve(a, tl), resolve(b, tl)
        bed *= (10 ** (db * ramp(n, [(a, b)], rise=1.5) / 20))[:, None].astype(np.float32)
        print(f"  bed {db:+.0f} dB from {a:6.2f} to {b:6.2f} s")

    t = np.arange(n) / SR
    fade = np.clip(t / 3.0, 0, 1) ** 2 * np.clip((tl["total"] - 0.25 - t) / 3.5, 0, 1) ** 1.5
    bed *= fade[:, None].astype(np.float32)
    bed *= 0.1 / (np.abs(bed).max() + 1e-9)           # keep the file well inside full scale; mix.py sets the level
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, "bed.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_s24le", path], input=np.ascontiguousarray(bed, np.float32).tobytes(), check=True)
    print(path, f"{n / SR:.2f} s, {len(strikes)} bowl tones")


if __name__ == "__main__":
    main()
