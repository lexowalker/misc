#!/usr/bin/env python3
"""Fetch what the film is built from. Nothing here is committed to the repository; it all lands in .work/.

    python3 -I pipeline/fetch.py            everything below that is public
    python3 -I pipeline/fetch.py check      only report what is present and whether the recordings are the right files

1. The two recordings (1280x720, 24 fps, the owner's own downloads of his videos):
     .work/src/ch4-5/source.mp4      "Tao Te Ching Chaps 4 & 5: The Way is Unimpeded Harmony", a public release asset
     .work/src/intro-ch1/source.mp4  "Tao Te Ching: Introduction & Reading of Chapter 1". This one is kept in a
                                     private release, so it is not fetched here: put the file in place by hand
                                     (the project's record in the owner's knowledge base says where it lives).
   Both are checked against their SHA-256, so a different download of the same talk is noticed: cut points in
   film.json are seconds of exactly these files.
2. The speech recogniser used for word times and for checking captions: NVIDIA Parakeet TDT 0.6b v2 (int8), from the
   sherpa-onnx project's "asr-models" release on GitHub.
3. The Met's Open Access catalogue table and every image of each object that film.json shows, from the museum's
   public dataset on Google Cloud Storage (see met_fetch.py).
"""
import hashlib
import json
import os
import subprocess
import sys
import tarfile
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, ".work")

SOURCES = {
    "ch4-5": {
        "url": "https://github.com/lexowalker/YouTube-Shorts/releases/download/tao45/"
               "Tao.Te.Ching.Chaps.4.5_.The.Way.is.Unimpeded.Harmony.mp4",
        "sha256": "404a595cc36e41b94b74ab21106d5fee7645b9acc504801291d44bd2ab4bf80f",
    },
    "intro-ch1": {
        "url": None,   # private release; placed by hand
        "sha256": "75dc5094355bdad76c44c700d15cca1be9d770b02c3943439ad53562cfcbd581",
    },
}
MODEL = "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8"
MODEL_URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{MODEL}.tar.bz2"
MET = "https://storage.googleapis.com/gcs-public-data--met"


def download(url, dst):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "scroll-short-pipeline"})
    with urllib.request.urlopen(req, timeout=300) as r, open(dst + ".part", "wb") as f:
        while True:
            block = r.read(1 << 20)
            if not block:
                break
            f.write(block)
    os.replace(dst + ".part", dst)


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for block in iter(lambda: f.read(1 << 20), b""):
            h.update(block)
    return h.hexdigest()


def main():
    sys.stdout.reconfigure(line_buffering=True)   # keep our lines in order with met_fetch.py's when output is piped
    only_check = sys.argv[1:] == ["check"]
    ok = True
    for key, src in SOURCES.items():
        path = os.path.join(WORK, "src", key, "source.mp4")
        if not os.path.exists(path):
            if src["url"] and not only_check:
                print(f"{key}: fetching the recording")
                download(src["url"], path)
            else:
                print(f"{key}: MISSING. Put the recording at {os.path.relpath(path, ROOT)}")
                ok = False
                continue
        good = sha256(path) == src["sha256"]
        print(f"{key}: {'the expected file' if good else 'NOT the expected file (SHA-256 differs): cut points will be wrong'}")
        ok &= good

    model_dir = os.path.join(WORK, "models", "parakeet")
    if os.path.exists(os.path.join(model_dir, MODEL, "tokens.txt")):
        print("recogniser: present")
    elif only_check:
        print("recogniser: MISSING")
        ok = False
    else:
        print("recogniser: fetching (about 480 MB)")
        tar = os.path.join(model_dir, MODEL + ".tar.bz2")
        download(MODEL_URL, tar)
        with tarfile.open(tar) as t:
            t.extractall(model_dir, filter="data")
        os.remove(tar)

    met = os.path.join(WORK, "met")
    for name in ("MetObjects-public.csv",):
        if os.path.exists(os.path.join(met, name)):
            print(f"{name}: present")
        elif only_check:
            print(f"{name}: MISSING")
            ok = False
        else:
            print(f"{name}: fetching")
            download(f"{MET}/{name}", os.path.join(met, name))
    film = json.load(open(os.path.join(ROOT, "film.json")))
    objects = sorted({str(s["object"]) for s in film["shots"]})
    missing = [o for o in objects if not all(
        os.path.exists(os.path.join(met, "img", o, f"{s['image']}.jpg")) for s in film["shots"] if str(s["object"]) == o)]
    if not missing:
        print(f"paintings: all {len(objects)} objects present")
    elif only_check:
        print("paintings: MISSING", ", ".join(missing))
        ok = False
    else:
        subprocess.run([sys.executable, "-I", os.path.join(ROOT, "pipeline", "met_fetch.py"), *missing], check=True)
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
