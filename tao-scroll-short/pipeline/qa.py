#!/usr/bin/env python3
"""Check a finished film file against what it should be.

    python3 -I pipeline/qa.py out/<film>.mp4

Read from the file itself: format, length, frame count, loudness and true peak, clicks at the joins, the words a
recogniser hears in it, when the voice starts under each caption, a sample of its frames, which must be the frames
the renderer draws from film.json, and whether the round window shows the moment of the recording that its sound
comes from. Worked out from film.json and timeline.json through the renderer, not read from the file: where the
captions sit, how they stand out from the painting behind them, and how fast each shot moves.
Prints PASS / CHECK lines; a CHECK is something a person should look at, not necessarily a fault.
"""
import difflib
import json
import os
import re
import subprocess
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render
import timeline
from audio import measure

ROOT = render.ROOT
SR = 48000


def say(ok, text):
    print(("PASS   " if ok else "CHECK  ") + text)
    return ok


def decode(path, sr, ch):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-map", "0:a", "-ac", str(ch), "-ar", str(sr), "-f", "f32le", "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, ch)


def hp_rms(x, sr):
    """10 ms level cells of the signal without its rumble (see timeline.Source)."""
    k = sr // 80
    c = np.cumsum(np.concatenate([[0.0], x.astype(np.float64)]))
    hp = x.astype(np.float64).copy()
    hp[k // 2:k // 2 + len(x) - k + 1] -= (c[k:] - c[:-k]) / k
    n = len(hp) // (sr // 100)
    return 20 * np.log10(np.sqrt((hp[:n * (sr // 100)].reshape(n, sr // 100) ** 2).mean(axis=1)) + 1e-7)


def band_rms(x, sr, lo=300.0, hi=6000.0):
    """10 ms level cells of the signal between lo and hi Hz. The voice lives there, and a drone in the bed,
    when one is used, sits below it (this film's bed has none), so the pauses stay visible in the finished mix too. A word that opens on a soft voiced sound (th, w, y, m)
    can read up to about 0.15 s late in this band: its first sound is below it."""
    spec = np.fft.rfft(x.astype(np.float64))
    f = np.fft.rfftfreq(len(x), 1.0 / sr)
    gain = np.clip((f - lo * 0.85) / (lo * 0.15), 0, 1) * np.clip((hi * 1.1 - f) / (hi * 0.1), 0, 1)
    y = np.fft.irfft(spec * gain, len(x))
    n = len(y) // (sr // 100)
    return 20 * np.log10(np.sqrt((y[:n * (sr // 100)].reshape(n, sr // 100) ** 2).mean(axis=1)) + 1e-7)


def file_frames(path, numbers):
    """Frames of the file by number, as RGB arrays (one pass through the file; frames are counted, not sought)."""
    pick = "+".join(f"eq(n\\,{n})" for n in numbers)
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-map", "0:v", "-vf", f"select='{pick}'", "-fps_mode", "passthrough",
                          "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    size = render.W * render.H * 3
    return [np.frombuffer(raw[i * size:(i + 1) * size], np.uint8).reshape(render.H, render.W, 3) for i in range(len(raw) // size)]


def window_sync(path, f, fps):
    """Is the face in the round window the frame of the recording that belongs to the sound at that moment?

    For a sample of film frames in every window, the window as it is in the file is fitted against nine frames of
    the recording: the one the sound calls for (k) and four either side. Returns one (film frame, best - k, fit of
    k, best fit, second-best fit) per sample; 0 in the second place means in sync."""
    moon = f.moon
    picks = {}
    for span in moon.spans:
        n0, n1 = int(np.ceil(span["on"] * fps)), int(span["off"] * fps) - 1
        lo, hi = n0 + int(0.7 * fps), n1 - int(0.7 * fps)        # where the window is at full strength
        for n in {lo, lo + 1, lo + 2, hi} | {int(lo + (hi - lo) * q) for q in (0.2, 0.4, 0.5, 0.6, 0.8)}:
            picks[n] = span
    numbers = sorted(picks)
    rows = []
    for n, frame in zip(numbers, file_frames(path, numbers)):
        span = picks[n]
        src, sec = moon.source_time(n / fps)
        k = int(round(sec * moon.SRC_FPS))
        d, r, (cx, cy) = span["diam"], span["radius"], span["center"]
        x0, y0 = span["pos"][0] - d // 2, span["pos"][1] - d // 2
        raw = subprocess.run(
            ["ffmpeg", "-v", "error", "-ss", f"{(k - 4.5) / moon.SRC_FPS:.5f}", "-i", os.path.join(render.WORK, "src", src, "source.mp4"),
             "-frames:v", "9", "-vf", f"crop={2 * r}:{2 * r}:{cx - r}:{cy - r},scale={d}:{d}:flags=lanczos",
             "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
        if len(raw) < 9 * d * d * 3:
            continue
        grey = lambda a: a.astype(np.float32) @ np.array([0.2126, 0.7152, 0.0722], np.float32)
        yy, xx = np.mgrid[0:d, 0:d]
        disc = np.hypot(xx - d / 2, yy - d / 2) < d * 0.40      # inside the ring and its vignette
        seen = grey(frame[y0:y0 + d, x0:x0 + d])[disc]
        fits = []
        for cand in np.frombuffer(raw[:9 * d * d * 3], np.uint8).reshape(9, d, d, 3):
            x = grey(cand)[disc]
            a = np.stack([np.ones_like(x), x, x * x, x ** 3], axis=1)   # the window is toned, so fit through a curve
            coef = np.linalg.lstsq(a, seen, rcond=None)[0]
            fits.append(float(np.sqrt(((a @ coef - seen) ** 2).mean())))
        order = sorted(fits)
        rows.append((n, int(np.argmin(fits)) - 4, fits[4], order[0], order[1]))
    return rows


def main():
    path = sys.argv[1]
    film = json.load(open(os.path.join(ROOT, "film.json")))
    tl = json.load(open(os.path.join(ROOT, "timeline.json")))
    ok = True

    # ---- the file
    info = json.loads(subprocess.run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path],
                                     capture_output=True, check=True).stdout)
    v = next(s for s in info["streams"] if s["codec_type"] == "video")
    a = next(s for s in info["streams"] if s["codec_type"] == "audio")
    dur = float(info["format"]["duration"])
    size = int(info["format"]["size"])
    ok &= say(v["codec_name"] == "h264" and (v["width"], v["height"]) == (1080, 1920) and v["pix_fmt"] == "yuv420p"
              and v["avg_frame_rate"] == f"{tl['fps']}/1",
              f"picture {v['codec_name']} {v['width']}x{v['height']} {v['pix_fmt']} {v['avg_frame_rate']} fps, {v.get('color_space', '?')}")
    ok &= say(a["codec_name"] == "aac" and a["sample_rate"] == "48000" and a["channels"] == 2,
              f"sound {a['codec_name']} {a['sample_rate']} Hz {a['channels']} ch {int(a.get('bit_rate', 0)) // 1000} kb/s")
    ok &= say(dur < 179.0, f"length {dur:.2f} s ({int(dur // 60)}:{dur % 60:04.1f}); a Short must be under 3:00")
    ok &= say(abs(dur - tl["total"]) < 0.08, f"length matches the timeline ({tl['total']:.2f} s)")
    n_frames = int(round(tl["total"] * tl["fps"]))
    ok &= say(int(v.get("nb_frames", 0)) == n_frames, f"picture has {v.get('nb_frames', '?')} frames (the timeline asks for {n_frames})")
    v_end, a_end = float(v["start_time"]) + float(v["duration"]), float(a["start_time"]) + float(a["duration"])
    ok &= say(abs(v_end - a_end) <= 1.0 / tl["fps"], f"picture and sound end together (picture {v_end:.3f} s, sound {a_end:.3f} s)")
    head = open(path, "rb").read(1 << 20)
    ok &= say(0 <= head.find(b"moov") < (head.find(b"mdat") if b"mdat" in head else 1 << 30), "index at the front of the file (starts playing at once)")
    print(f"       size {size / 1e6:.1f} MB, {size * 8 / dur / 1e6:.2f} Mb/s")

    # ---- loudness
    x = decode(path, SR, 2)
    lufs, peak = measure(x)
    ok &= say(peak <= -1.0, f"true peak {peak:.1f} dBTP (must not pass -1.0)")
    ok &= say(-24.0 <= lufs <= -14.0, f"loudness {lufs:.1f} LUFS")
    ok &= say(float(np.abs(x[-int(0.05 * SR):]).max()) < 0.003, "ends in silence (no cut-off tail)")

    # ---- clicks at the joins (same measure as the channel's older click check: ratio above ~3 is audible)
    mono = x.mean(axis=1)
    d = np.abs(np.diff(mono))
    worst = []
    for p in tl["pieces"]:
        for t in (p["t"], p["t"] + p["dur"]):
            n = int(round(t * SR))
            near = d[max(0, n - 150):n + 150].max()
            ctx = np.concatenate([d[max(0, n - 9600):max(0, n - 300)], d[n + 300:n + 9600]])
            worst.append((near / (np.percentile(ctx, 95) + 1e-6), t, p["id"]))
    worst.sort(reverse=True)
    ok &= say(worst[0][0] <= 3.0, f"joins: worst click ratio {worst[0][0]:.1f} at {worst[0][1]:.2f} s ({worst[0][2]}); "
              + ", ".join(f"{r:.1f}" for r, _, _ in worst[:6]))

    # ---- are the words in the file the caption words?
    pcm = decode(path, 16000, 1)[:, 0]
    src = type("S", (), {})()
    src.pcm = (np.clip(pcm, -1, 1) * 32767).astype(np.int16)
    heard = []
    step = 24.0
    t = 0.0
    env = hp_rms(pcm, 16000)
    last = min(dur, tl["speech_end"] + 0.6)   # nothing is spoken after this; a bowl tone after the last sentence can make the recogniser re-read it
    while t < last - 0.5:
        end = min(last, t + step)
        if end < last:   # move the chunk end to the quietest 100 ms of its last 6 s
            a0, b0 = int((end - 6) * 100), int(end * 100)
            sm = np.convolve(env[a0:b0], np.ones(10) / 10, mode="same")
            end = (a0 + int(np.argmin(sm))) / 100
        heard += timeline.hear(src, t, end)
        t = end
    shown, stumbles = [], [[]]     # the words on screen; stumbles[i] = hidden words spoken just before shown word i
    for p in film["pieces"]:
        for cap in timeline.parse_text(p["text"]):
            for tok in cap:
                for w in timeline.norm(tok["text"]):
                    if tok["hidden"]:
                        stumbles[-1].append(w)
                    else:
                        shown.append(w)
                        stumbles.append([])
    n_hidden = sum(len(g) for g in stumbles)
    sm = difflib.SequenceMatcher(a=shown, b=heard, autojunk=False)
    diffs, kept = [], 0
    for op, i0, i1, j0, j1 in sm.get_opcodes():
        if op == "equal":
            continue
        extra = heard[j0:j1]
        if op == "insert":          # heard but not on screen: fine if it is a stumble hidden at this spot (or one word either side)
            near = [w for g in stumbles[max(0, i0 - 1):i0 + 2] for w in g]
            if all(near.count(w) >= extra.count(w) for w in set(extra)):
                kept += len(extra)
                continue
        diffs.append((shown[i0:i1], extra))
    wrong = sum(max(len(w), len(h)) for w, h in diffs)
    ok &= say(wrong <= max(3, len(shown) // 40), f"words heard in the file vs the words on screen: {len(shown)} shown, {wrong} differ "
              f"({n_hidden} more are spoken but hidden as stumbles; the recogniser kept {kept} of them)")
    for w, h in diffs[:14]:
        print(f"         captions {w}  /  heard {h}")

    # ---- do captions appear when the words are spoken? (words that follow a silence have a clear onset to test)
    env = band_rms(pcm, 16000)       # the file's own sound, in the band of the voice (above a drone, if the bed has one)
    speech = float(np.percentile(env, 90))
    offs = []
    for c in tl["captions"]:
        for w in c["words"]:
            k = int(round(w["on"] * 100))
            before = env[max(0, k - 30):max(0, k - 8)]
            if len(before) and (before < speech - 26).all():
                cells = env[max(0, k - 20):k + 30] > speech - 24
                idx = next((i for i in range(len(cells) - 1) if cells[i] and cells[i + 1]), None)
                if idx is not None:
                    offs.append(((max(0, k - 20) + idx) / 100 - w["on"], w["w"], w["on"]))
    if offs:
        arr = np.array([o[0] for o in offs])
        late = [o for o in offs if abs(o[0]) > 0.10]
        ok &= say(len(late) <= len(offs) // 12, f"caption timing on {len(offs)} phrase-opening words: median {np.median(arr) * 1000:+.0f} ms, "
                  f"worst {arr[np.argmax(np.abs(arr))] * 1000:+.0f} ms, {len(late)} off by more than 100 ms")
        for o in sorted(late, key=lambda o: -abs(o[0]))[:8]:
            print(f"         '{o[1]}' at {o[2]:.2f} s: voice starts {o[0] * 1000:+.0f} ms from the caption")

    # ---- captions: one at a time, inside the safe area, and standing out from the painting
    caps_tl = tl["captions"]
    both = [(a["off"] - b["on"], b["on"]) for a, b in zip(caps_tl, caps_tl[1:]) if a["off"] > b["on"] + 1e-6]
    ok &= say(not both, f"never two captions on screen at once: {len(both)} overlaps"
              + "".join(f"; {o:.2f} s at {t:.2f} s" for o, t in both[:6]))
    short = [(c["off"] - c["words"][-1]["on"], c["words"][-1]["w"], c["words"][-1]["on"]) for c in caps_tl]
    short.sort()
    ok &= say(short[0][0] >= timeline.MIN_LAST_WORD, f"every caption's last word stays up at least {timeline.MIN_LAST_WORD:.2f} s: "
              f"shortest {short[0][0]:.2f} s ('{short[0][1]}' at {short[0][2]:.2f} s)")
    f = render.Film()
    caps = f.captions
    lo_y, hi_y = int(render.H * 0.62), int(render.H * 0.80)
    bad_box = 0
    for t_on, t_off, rgb, alpha, x0, y0 in caps.items:
        bb = alpha.point(lambda v: 255 if v > 250 else 0).getbbox()
        if bb is None:
            continue
        if x0 + bb[0] < 90 or x0 + bb[2] > render.W - 90 or y0 + bb[1] < lo_y or y0 + bb[3] > hi_y:
            bad_box += 1
    ok &= say(bad_box == 0, f"captions inside the safe area (90 px side margins, between 62% and 80% of the height): {bad_box} outside")
    low, key = [], []
    for c in tl["captions"]:
        t = min(c["off"] - 0.05, c["words"][-1]["on"] + 0.15)
        pic = np.asarray(f.picture(t), np.float32) / 255
        lin = np.where(pic <= 0.04045, pic / 12.92, ((pic + 0.055) / 1.055) ** 2.4)
        lum = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
        n_lines = len({w["line"] for w in c["words"]})
        y0 = caps.center_y - caps.line_h * n_lines // 2
        band = lum[y0:y0 + caps.line_h * n_lines, 120:render.W - 120]
        bg = float(np.percentile(band, 90))            # the brightest part of the painting behind the words
        ratio = (0.855 + 0.05) / (bg + 0.05)           # off-white text against it (WCAG contrast)
        low.append((ratio, t, " ".join(w["w"] for w in c["words"])))
        if any(w["key"] for w in c["words"]):          # the ochre word is darker than the rest: measure it as itself
            key.append(((0.477 + 0.05) / (bg + 0.05), t, next(w["w"] for w in c["words"] if w["key"])))
    low.sort()
    ok &= say(low[0][0] >= 3.0, f"caption contrast against the brightest painting behind it: lowest {low[0][0]:.1f}:1 "
              f"(3:1 is the floor for large text, before the halo)")
    for r, t, text in low[:5]:
        print(f"         {r:4.1f}:1 at {t:6.2f} s  {text}")
    key.sort()
    if key:
        ok &= say(key[0][0] >= 2.0, f"ochre words against the brightest painting behind them: lowest {key[0][0]:.1f}:1 before the halo "
                  f"(the halo, not counted here, adds about 1.2:1 close to the letters)")
        for r, t, text in key[:4]:
            print(f"         {r:4.1f}:1 at {t:6.2f} s  {text}")

    # ---- is the picture in the file the picture the renderer draws? (a sample of frames, each compared whole and in 60 px blocks)
    numbers = {int(n_frames * (i + 0.5) / 10) for i in range(10)} | {0, n_frames - 1, int((tl["program"] + 2.0) * tl["fps"])}
    numbers |= {int((s["on"] + s["off"]) / 2 * tl["fps"]) for s in f.moon.spans}
    numbers = sorted(numbers)
    got = file_frames(path, numbers)
    rows = []
    for n, g in zip(numbers, got):
        want_f = np.asarray(f.frame(n).convert("RGB"), np.float32)
        d = np.abs(g.astype(np.float32) - want_f).mean(axis=2)
        psnr = 10 * np.log10(255.0 ** 2 / max(1e-6, float(((g.astype(np.float32) - want_f) ** 2).mean())))
        blocks = d[:render.H // 60 * 60, :render.W // 60 * 60].reshape(render.H // 60, 60, render.W // 60, 60).mean(axis=(1, 3))
        rows.append((psnr, float(blocks.max()), n))
    ok &= say(len(got) == len(numbers) and min(r[0] for r in rows) >= 34.0 and max(r[1] for r in rows) <= 12.0,
              f"{len(got)} frames of the file match the renderer: lowest {min(r[0] for r in rows):.1f} dB PSNR (floor 34), "
              f"worst 60 px block differs by {max(r[1] for r in rows):.1f}/255 (ceiling 12)")
    print("         " + "  ".join(f"{n}:{p:.0f}" for p, _, n in rows))
    if f.moon.spans:
        sync = window_sync(path, f, tl["fps"])
        off = [r for r in sync if r[1] != 0]
        sure = sum(1 for r in sync if r[1] == 0 and r[4] >= r[2] * 1.5)
        ok &= say(bool(sync) and not off and sure >= len(f.moon.spans),
                  f"the round window shows the frame of the recording its sound comes from: {len(sync) - len(off)} of {len(sync)} "
                  f"sampled frames ({sure} with a clear margin over the frames either side)")
        for n, d, _, _, _ in off[:6]:
            print(f"         frame {n} ({n / tl['fps']:.2f} s): the file shows the recording {d:+d} frames from its sound")

    # ---- picture: never black, shots not too fast, not over-enlarged
    y = np.asarray(f.frame(0).convert("L"), np.float32).mean()
    ok &= say(y > 30, f"first frame is a picture, not black (mean level {y:.0f}/255)")
    for s in f.shots:
        if s.src is None:
            s.load()
        secs = s.t1 - s.t0
        scale = render.H / ((s.a[2] + s.b[2]) / 2)
        speed = np.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) * scale / secs
        zoom = abs(np.log(s.b[2] / s.a[2])) / secs * 100
        fine = speed <= 75 and zoom <= 4.0 and s.stats["enlarge"] <= 2.1 and secs >= 3.5
        ok &= say(fine, f"shot {s.id:<20} {secs:5.1f} s, travel {speed:4.0f} px/s, zoom {zoom:.1f} %/s, enlarged x{s.stats['enlarge']:.2f}, "
                  f"tone {s.stats['luma']:.2f}")
        s.drop()
    print("\nALL PASS" if ok else "\nSOME LINES SAY CHECK")


if __name__ == "__main__":
    main()
