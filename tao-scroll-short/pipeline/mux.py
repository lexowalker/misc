#!/usr/bin/env python3
"""Join the rendered picture and the sound into the finished files.

    python3 -I pipeline/mux.py

Reads .work/render/picture.mp4, .work/audio/mix.wav and voice.wav. Writes out/<name>.mp4 (voice over the quiet bed)
and out/<name>-voice-only.mp4. The picture is copied, not re-encoded; the sound becomes AAC at 256 kb/s.
Picture and sound are the same length to the frame (timeline.py makes the film a whole number of frames), so nothing is trimmed.
"""
import json
import os
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, ".work")


def main():
    film = json.load(open(os.path.join(ROOT, "film.json")))
    name = film.get("name", "film")
    os.makedirs(os.path.join(ROOT, "out"), exist_ok=True)
    for wav, suffix in (("mix.wav", ""), ("voice.wav", "-voice-only")):
        src = os.path.join(WORK, "audio", wav)
        if not os.path.exists(src):
            continue
        out = os.path.join(ROOT, "out", f"{name}{suffix}.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(WORK, "render", "picture.mp4"), "-i", src,
                        "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k", "-ar", "48000",
                        "-movflags", "+faststart", "-metadata", f"title={film.get('title', name)}", out], check=True)
        print(out, f"{os.path.getsize(out) / 1e6:.1f} MB")


if __name__ == "__main__":
    main()
