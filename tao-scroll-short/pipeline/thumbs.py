#!/usr/bin/env python3
"""Two cover frames for the film, in its own look.

    python3 -I pipeline/thumbs.py

Reads film.json ("thumbnails") and timeline.json through the renderer. Writes out/thumbnails/<name>.jpg at
1080x1920: a frame of the film without captions, with a rice-paper band that carries the series line and the seal.

film.json:
    "thumbnails": [{"name": "thumbnail_lost", "at": 1.2, "band": 0.72},        "at" as in render.py
                   {"name": "thumbnail_centered", "at": "centered+1.73", "band": 0.72, "window": true}],
    "thumbnail_text": ["Readings from the", "Tao Te Ching"]                    optional; this is the default
"band" is where the middle of the paper band sits, as a share of the height; "window" keeps the round window.
"""
import json
import os
import sys

from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import render
from render import CINNABAR, FONT_MED, FONT_SEMI, INK, OFFWHITE, H, ROOT, W, font, resolve

BAND_H = 370
RULE = (0x8C, 0x82, 0x73)
SOFT = (0x5A, 0x52, 0x47)


def band(frame, mid, small, big):
    """A rice-paper band across the frame: a small line, a large line and the seal, between two thin rules."""
    y0 = int(H * mid - BAND_H / 2)
    paper = Image.new("RGB", (W, BAND_H), OFFWHITE)
    frame.paste(paper, (0, y0))
    d = ImageDraw.Draw(frame)
    d.line([0, y0, W, y0], fill=RULE, width=2)
    d.line([0, y0 + BAND_H, W, y0 + BAND_H], fill=RULE, width=2)
    d.text((W // 2, y0 + 92), small, font=font(FONT_MED, 68), fill=SOFT, anchor="mm")
    d.text((W // 2, y0 + 212), big, font=font(FONT_SEMI, 148), fill=INK, anchor="mm")
    s = 42
    d.rectangle([W // 2 - s // 2, y0 + 304, W // 2 + s // 2, y0 + 304 + s], fill=CINNABAR)
    d.rectangle([W // 2 - s // 2 + 6, y0 + 310, W // 2 + s // 2 - 6, y0 + 304 + s - 6], outline=OFFWHITE, width=2)
    return frame


def main():
    film = render.Film()
    specs = film.film.get("thumbnails", [])
    if not specs:
        sys.exit('film.json has no "thumbnails"')
    out = os.path.join(ROOT, "out", "thumbnails")
    os.makedirs(out, exist_ok=True)
    small, big = film.film.get("thumbnail_text", ["Readings from the", "Tao Te Ching"])
    for spec in specs:
        t = resolve(spec["at"], film.tl)
        frame = film.picture(t)
        if spec.get("window"):
            film.moon.draw(frame, t)
        band(frame, spec.get("band", 0.62), small, big)
        path = os.path.join(out, spec["name"] + ".jpg")
        frame.save(path, quality=92)
        print(path, f"(film {t:.2f} s)")


if __name__ == "__main__":
    main()
