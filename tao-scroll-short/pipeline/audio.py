#!/usr/bin/env python3
"""Cut the film's sound from the two recordings: his voice, untouched, joined cleanly.

    python3 -I pipeline/audio.py

Reads timeline.json. Writes .work/audio/voice.wav (48 kHz, 24-bit, the whole film including the end card).

- Each piece is copied from the recording at the timeline's cut points, with a 12 ms fade in and a 20 ms fade out.
- The spaces between pieces are filled with the same recording's own room tone (a quiet stretch of it, looped
  with long crossfades), so the background never drops to digital silence between phrases.
- The two recordings are brought to the same speech loudness with one fixed gain each, and the whole film gets one
  fixed gain so its true peak lands at -1.3 dBTP. No noise reduction, EQ, compression or limiting.
- A piece may carry its own fixed level change (film.json "gain_db"), for a line he says far more quietly than the
  rest; the room tone on either side moves to that level gradually across the space, so nothing steps.
"""
import json
import os
import re
import subprocess
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, ".work")
OUT = os.path.join(WORK, "audio")
SR = 48000
FADE_IN, FADE_OUT = 0.012, 0.020
PEAK_TARGET = -1.3  # dBTP; the AAC encode can overshoot by ~0.3 dB and the delivered file must stay under -1


def full_audio(key):
    """The whole recording at 48 kHz stereo float, decoded once and memory-mapped (same decode as the 16 kHz copy)."""
    d = os.path.join(WORK, "src", key)
    raw = os.path.join(d, "audio48k.f32")
    if not os.path.exists(raw):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(d, "source.mp4"), "-vn", "-ac", "2",
                        "-af", "aresample=48000:resampler=soxr:precision=28", "-f", "f32le", raw], check=True)
    return np.memmap(raw, np.float32, "r").reshape(-1, 2)


def measure(x):
    """Integrated loudness (LUFS) and true peak (dBTP) of a float array."""
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                        "-af", "ebur128=peak=true", "-f", "null", "-"], input=np.ascontiguousarray(x, np.float32).tobytes(),
                       capture_output=True).stderr.decode()
    s = r[r.rindex("Summary"):]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS", s).group(1)), float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", s).group(1))


def write_wav(x, path):
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", "-",
                    "-c:a", "pcm_s24le", path], input=np.ascontiguousarray(x, np.float32).tobytes(), check=True)


def rms_db(x, cell=0.01):
    n = int(SR * cell)
    m = len(x) // n
    mono = x[:m * n].mean(axis=1).reshape(m, n)
    return 20 * np.log10(np.sqrt((mono ** 2).mean(axis=1)) + 1e-9)


def find_room_tone(audio, words, near, need=1.6):
    """The quietest, most even pause of at least `need` seconds, searched outward from the pieces we use."""
    best = None
    for a, b in zip(words, words[1:]):
        gap0, gap1 = a["e"] + 0.45, b["s"] - 0.35
        if gap1 - gap0 < need:
            continue
        dist = min(abs(gap0 - t) for t in near)
        if dist > 400:
            continue
        seg = audio[int(gap0 * SR):int(gap1 * SR)]
        env = rms_db(seg)
        # slide a window of `need` seconds and take the one whose loudest 10 ms is lowest
        k = int(need * 100)
        if len(env) < k:
            continue
        peaks = np.array([env[i:i + k].max() for i in range(0, len(env) - k + 1, 5)])
        i = int(np.argmin(peaks)) * 5
        score = float(peaks.min()) + dist / 200  # prefer quiet, then near
        if best is None or score < best[0]:
            best = (score, gap0 + i / 100, gap0 + i / 100 + need, float(peaks.min()), float(np.median(env[i:i + k])))
    if best is None:
        sys.exit("no clean room tone found")
    return best[1:]


def loop_tone(tone, n, rng):
    """n samples of room tone made by overlapping random stretches of `tone` with 150 ms equal-power crossfades."""
    xf = int(0.15 * SR)
    out = np.zeros((n + xf, 2), np.float32)
    pos = 0
    fin, fout = np.sin(np.linspace(0, np.pi / 2, xf))[:, None], np.cos(np.linspace(0, np.pi / 2, xf))[:, None]
    while pos < n:
        start = int(rng.integers(0, max(1, len(tone) // 3)))
        seg = np.array(tone[start:], np.float32)
        if rng.random() < 0.5:
            seg = seg[::-1].copy()  # played backwards, steady room tone sounds the same and the loop is harder to spot
        if pos:
            seg[:xf] *= fin    # the first stretch starts at full level: the caller shapes the start of every fill
        seg[-xf:] *= fout
        m = min(len(seg), len(out) - pos)
        out[pos:pos + m] += seg[:m]
        pos += len(seg) - xf
    return out[:n]


def main():
    tl = json.load(open(os.path.join(ROOT, "timeline.json")))
    os.makedirs(OUT, exist_ok=True)
    total = int(round(tl["total"] * SR))
    rng = np.random.default_rng(7)
    keys = sorted({p["src"] for p in tl["pieces"]})
    audio = {k: full_audio(k) for k in keys}

    # one fixed gain per recording, so both speak at the same loudness
    loud = {}
    for k in keys:
        cat = np.concatenate([audio[k][int(p["in"] * SR):int(p["out"] * SR)] for p in tl["pieces"] if p["src"] == k])
        loud[k] = measure(cat)[0]
    ref = max(loud.values())
    gain = {k: 10 ** ((ref - v) / 20) for k, v in loud.items()}
    for k in keys:
        print(f"{k}: speech at {loud[k]:.1f} LUFS, matched with {20 * np.log10(gain[k]):+.1f} dB")

    tones = {}
    for k in keys:
        words = json.load(open(os.path.join(WORK, "src", k, "words.json")))
        t0, t1, peak, med = find_room_tone(audio[k], words, [p["in"] for p in tl["pieces"] if p["src"] == k])
        tones[k] = np.array(audio[k][int(t0 * SR):int(t1 * SR)], np.float32) * gain[k]
        print(f"{k}: room tone from {t0:.2f}-{t1:.2f} s (median {med:.1f} dBFS, loudest 10 ms {peak:.1f} dBFS)")

    voice = np.zeros((total, 2), np.float32)
    cover = np.zeros(total, np.float32)   # 1 where a piece is playing (after its fades), 0 in the spaces
    fi, fo = int(FADE_IN * SR), int(FADE_OUT * SR)
    spans = []
    for p in tl["pieces"]:
        own = 10 ** (p.get("gain_db", 0.0) / 20)
        seg = np.array(audio[p["src"]][int(round(p["in"] * SR)):int(round(p["out"] * SR))], np.float32) * gain[p["src"]] * own
        env = np.ones(len(seg), np.float32)
        env[:fi] = np.sin(np.linspace(0, np.pi / 2, fi)) ** 2
        env[-fo:] = np.cos(np.linspace(0, np.pi / 2, fo)) ** 2
        a = int(round(p["t"] * SR))
        voice[a:a + len(seg)] += seg * env[:, None]
        cover[a:a + len(seg)] = np.maximum(cover[a:a + len(seg)], env)
        spans.append((a, a + len(seg), p["src"], p.get("gain_db", 0.0)))

    # room tone wherever no piece is playing: before the first word, between pieces, and fading out after the last
    fill = np.zeros((total, 2), np.float32)
    edges = [(0, spans[0][0], spans[0][2], spans[0][2], spans[0][3], spans[0][3])]
    edges += [(a[1], b[0], a[2], b[2], a[3], b[3]) for a, b in zip(spans, spans[1:])]
    end_fill = min(total, spans[-1][1] + int(2.5 * SR))
    edges.append((spans[-1][1], end_fill, spans[-1][2], spans[-1][2], spans[-1][3], spans[-1][3]))
    for g0, g1, ka, kb, da, db in edges:
        lo, hi = max(0, g0 - fo), min(total, g1 + fi)   # reach under the neighbouring fades
        n = hi - lo
        if n <= 0:
            continue
        if ka == kb:
            bed = loop_tone(tones[ka], n, rng)
        else:
            w = np.linspace(0, 1, n, dtype=np.float32)[:, None]
            bed = loop_tone(tones[ka], n, rng) * np.sqrt(1 - w) + loop_tone(tones[kb], n, rng) * np.sqrt(w)
        if da or db:                                    # follow the neighbours' own level changes, gradually
            bed *= (10 ** (np.linspace(da, db, n, dtype=np.float32) / 20))[:, None]
        fill[lo:hi] += bed
    fill *= np.sqrt(np.clip(1 - cover, 0, 1))[:, None]   # equal power against the pieces' own fades
    ramp = int(0.15 * SR)
    fill[:ramp] *= np.linspace(0, 1, ramp, dtype=np.float32)[:, None]
    tail0 = spans[-1][1]
    n_tail = end_fill - tail0
    fill[tail0:end_fill] *= np.cos(np.linspace(0, np.pi / 2, n_tail, dtype=np.float32))[:, None] ** 2
    fill[end_fill:] = 0
    program = voice + fill

    lufs, peak = measure(program)
    g = 10 ** ((PEAK_TARGET - peak) / 20)
    program *= g
    lufs2, peak2 = measure(program)
    print(f"film gain {20 * np.log10(g):+.1f} dB -> {lufs2:.1f} LUFS, true peak {peak2:.1f} dBTP, {total / SR:.2f} s")
    write_wav(program, os.path.join(OUT, "voice.wav"))
    json.dump({"gain_db": {k: round(float(20 * np.log10(gain[k] * g)), 2) for k in keys}, "lufs": lufs2, "peak_dbtp": peak2},
              open(os.path.join(OUT, "voice.json"), "w"), indent=1)

    # where the loudest moments are, in case one stray peak is holding the level down
    mono = np.abs(program).max(axis=1)
    top = []
    work = mono.copy()
    for _ in range(5):
        i = int(np.argmax(work))
        top.append((i / SR, 20 * np.log10(work[i] + 1e-9)))
        work[max(0, i - SR // 4):i + SR // 4] = 0
    print("loudest moments: " + ", ".join(f"{t:.2f} s ({d:.1f} dB)" for t, d in top))
    print(os.path.join(OUT, "voice.wav"))


if __name__ == "__main__":
    main()
