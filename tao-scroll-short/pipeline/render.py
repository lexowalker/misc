#!/usr/bin/env python3
"""Render the film's picture: slow camera moves over the paintings, the captions and the end card.

    python3 -I pipeline/render.py                 the whole film -> .work/render/picture.mp4 (no sound)
    python3 -I pipeline/render.py --stills 3 12.5 single frames at those seconds -> .work/render/stills/
    python3 -I pipeline/render.py --sheet 16      a contact sheet of 16 frames spread over the film
    python3 -I pipeline/render.py --shots         one frame from the middle of every shot, labelled

Reads film.json (the shots) and timeline.json (the captions and the clock, from timeline.py).

A shot in film.json:
    {"id": "dragon", "object": 40454, "image": 3, "from": [cx, cy, h], "to": [cx, cy, h],
     "start": "empire@time-0.2", "xfade": 1.2, "ease": "linear", "grade": {...}}

  object, image   the Met object number and the image file number under .work/met/img/
  from, to        the 9:16 window at the start and end of the move: centre x, centre y and height, in pixels of
                  that image file (the same numbers look.py uses)
  start           when the shot takes over: a time in seconds, a piece id ("way"), a piece id and a word
                  ("way@harmony", "way@the#2"), each optionally followed by +seconds or -seconds
  xfade           length of the dissolve from the shot before, centred on the start time
  grade           optional tone corrections: gain, gamma, contrast, sat, tint [r, g, b], shade (0..1)

film.json also holds "moon" (the round window that shows the speaker; see Moon) and "tags" (the small source line
shown while he reads from the text; see Tags).
"""
import argparse
import json
import math
import os
import re
import subprocess
import sys

import numpy as np
from PIL import Image, ImageChops, ImageCms, ImageDraw, ImageEnhance, ImageFilter, ImageFont
import io

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, ".work")
IMG = os.path.join(WORK, "met", "img")
OUT = os.path.join(WORK, "render")
FONT_SEMI = os.path.join(ROOT, "assets", "fonts", "EBGaramond-600.ttf")
FONT_MED = os.path.join(ROOT, "assets", "fonts", "EBGaramond-500.ttf")

W, H = 1080, 1920
OFFWHITE = (0xF4, 0xEF, 0xE4)   # captions, rice paper
OCHRE = (0xD9, 0xB2, 0x6F)      # the one highlighted word in a caption
CINNABAR = (0xA8, 0x47, 0x3A)   # the seal
INK = (0x2B, 0x27, 0x22)        # text on rice paper
CAP_LINE_GAP = 1.12


def font(path, size):
    return ImageFont.truetype(path, size, layout_engine=ImageFont.Layout.RAQM)


def smooth(u):
    u = min(1.0, max(0.0, u))
    return u * u * (3 - 2 * u)


def ease(u, kind):
    u = min(1.0, max(0.0, u))
    if kind == "inout":
        return smooth(u)
    if kind == "out":          # arrives and settles
        return 1 - (1 - u) ** 2
    if kind == "in":
        return u * u
    if kind == "soft":         # mostly even, a little gentler at both ends
        return 0.6 * u + 0.4 * smooth(u)
    return u


# ---------------------------------------------------------------- clock
def norm_word(s):
    return re.sub(r"[^a-z0-9']", "", s.lower().replace("’", "'")).strip("'")


def resolve(anchor, tl):
    """A shot's start in film seconds."""
    if isinstance(anchor, (int, float)):
        return float(anchor)
    m = re.fullmatch(r"\s*([A-Za-z0-9_\-]+)(?:@([^#+\s]+?)(?:#(\d+))?)?\s*(?:([+-])\s*([\d.]+))?\s*", anchor)
    if not m:
        sys.exit(f"cannot read the start time {anchor!r}")
    pid, word, nth, sign, off = m.groups()
    off = (float(off) if off else 0.0) * (-1 if sign == "-" else 1)
    if pid == "start":
        return off
    if pid == "end":
        return tl["program"] + off
    pieces = {p["id"]: p for p in tl["pieces"]}
    if pid not in pieces:
        sys.exit(f"no piece called {pid!r} (in start time {anchor!r})")
    if not word:
        return pieces[pid]["t"] + off
    hits = [w["on"] for c in tl["captions"] if c["piece"] == pid for w in c["words"] if norm_word(w["w"]) == norm_word(word)]
    k = int(nth) - 1 if nth else 0
    if k >= len(hits):
        sys.exit(f"no word {word!r} (occurrence {k + 1}) in piece {pid!r}")
    return hits[k] + off


# ---------------------------------------------------------------- paintings
def find_image(obj, n):
    d = os.path.join(IMG, str(obj))
    for name in os.listdir(d):
        stem, ext = os.path.splitext(name)
        if stem == str(n) and ext.lower() in (".jpg", ".jpeg", ".png"):
            return os.path.join(d, name)
    sys.exit(f"no image {n} for object {obj}")


def load_srgb(path):
    im = Image.open(path)
    icc = im.info.get("icc_profile")
    im = im.convert("RGB")
    if icc:
        try:
            prof = ImageCms.ImageCmsProfile(io.BytesIO(icc))
            name = (ImageCms.getProfileDescription(prof) or "").lower()
            if "srgb" not in name:
                im = ImageCms.profileToProfile(im, prof, ImageCms.createProfile("sRGB"), outputMode="RGB")
        except Exception:
            pass
    return im


def window_box(win):
    cx, cy, h = win
    w = h * W / H
    return (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)


def luma(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def grade_lut(g):
    """256-entry curves per channel from gain, gamma, contrast and tint."""
    v = np.arange(256, dtype=np.float64) / 255
    v = v ** g.get("gamma", 1.0)
    c = g.get("contrast", 1.0)
    v = (v - 0.42) * c + 0.42
    lut = []
    tint = g.get("tint", [1, 1, 1])
    for ch in range(3):
        lut.extend(np.clip(v * g.get("gain", 1.0) * tint[ch] * 255, 0, 255).round().astype(int).tolist())
    return lut


def shade_map(strength, vignette=0.12):
    """A multiplier image: darker toward the corners, and a soft darkening from mid-frame down, behind the captions."""
    y = np.linspace(0, 1, H)[:, None]
    x = np.linspace(-1, 1, W)[None, :]
    r2 = (x ** 2 + ((y - 0.5) * 2) ** 2) / 2
    band = np.clip((y - 0.50) / 0.20, 0, 1)
    band = band * band * (3 - 2 * band)
    m = (1 - vignette * r2) * (1 - strength * band)
    m8 = Image.fromarray(np.clip(m * 255, 0, 255).astype(np.uint8), "L")
    return Image.merge("RGB", (m8, m8, m8))


class Shot:
    def __init__(self, spec, t_on, x_in):
        self.spec = spec
        self.id = spec.get("id", f"{spec['object']}/{spec['image']}")
        self.t_on, self.x_in = t_on, x_in          # boundary time and the dissolve length into this shot
        self.t0 = t_on - x_in / 2                  # first visible moment
        self.t1 = None                             # last visible moment (set once the next shot is known)
        self.a, self.b = tuple(spec["from"]), tuple(spec.get("to", spec["from"]))
        self.ease = spec.get("ease", "linear")
        self.src = None

    def load(self):
        im = load_srgb(find_image(self.spec["object"], self.spec["image"]))
        boxes = [window_box(self.a), window_box(self.b)]
        x0, y0 = min(b[0] for b in boxes), min(b[1] for b in boxes)
        x1, y1 = max(b[2] for b in boxes), max(b[3] for b in boxes)
        if x0 < -1 or y0 < -1 or x1 > im.width + 1 or y1 > im.height + 1:
            sys.exit(f"shot {self.id}: the window leaves the image ({x0:.0f},{y0:.0f} to {x1:.0f},{y1:.0f} of {im.width}x{im.height})")
        cx0, cy0 = max(0, int(math.floor(x0)) - 4), max(0, int(math.floor(y0)) - 4)
        cx1, cy1 = min(im.width, int(math.ceil(x1)) + 4), min(im.height, int(math.ceil(y1)) + 4)
        src = im.crop((cx0, cy0, cx1, cy1))
        self.origin = (cx0, cy0)
        g = dict(self.spec.get("grade", {}))
        # measure the middle of the move, then settle the tone
        mid = tuple((p + q) / 2 for p, q in zip(self.a, self.b))
        mb = window_box(mid)
        probe = src.resize((W // 8, H // 8), Image.BILINEAR, box=tuple(v - o for v, o in zip(mb, self.origin * 2)))
        arr = np.asarray(probe, np.float64) / 255
        y_all = float(luma(arr).mean())
        if g.get("auto", True):
            if "gain" not in g and "gamma" not in g:
                if y_all > 0.50:               # pale paper: bring it down toward silk so the captions read
                    g["gamma"], g["gain"] = 1.12, max(0.66, 0.50 / y_all)
                elif y_all < 0.20:             # very dark silk: lift it a little
                    g["gain"] = min(1.35, 0.20 / y_all)
            if "tint" not in g:
                r, _, b = arr.reshape(-1, 3).mean(axis=0)
                if r / max(b, 1e-6) < 1.20:    # cool or grey paper: warm it slightly
                    k = min(1.0, (1.20 - r / max(b, 1e-6)) / 0.20)
                    g["tint"] = [1.0, 1.0 - 0.025 * k, 1.0 - 0.10 * k]
        src = src.point(grade_lut(g))
        if g.get("sat", 1.0) != 1.0:
            src = ImageEnhance.Color(src).enhance(g["sat"])
        self.src = src
        probe = probe.point(grade_lut(g))
        arr = np.asarray(probe, np.float64) / 255
        band = float(luma(arr[int(arr.shape[0] * 0.66):int(arr.shape[0] * 0.78)]).mean())
        strength = g.get("shade", min(0.42, max(0.10, (band - 0.22) * 1.05)))
        self.shade = shade_map(strength)
        self.stats = {"luma": round(float(luma(arr).mean()), 3), "band": round(band, 3), "shade": round(strength, 3),
                      "grade": {k: v for k, v in g.items() if k != "auto"},
                      "enlarge": round(H / min(self.a[2], self.b[2]), 2)}

    def window(self, t):
        u = ease((t - self.t0) / max(1e-6, self.t1 - self.t0), self.ease)
        cx = self.a[0] + (self.b[0] - self.a[0]) * u
        cy = self.a[1] + (self.b[1] - self.a[1]) * u
        h = self.a[2] * (self.b[2] / self.a[2]) ** u
        return cx, cy, h

    def frame(self, t):
        if self.src is None:
            self.load()
        box = window_box(self.window(t))
        ox, oy = self.origin
        im = self.src.resize((W, H), Image.LANCZOS, box=(box[0] - ox, box[1] - oy, box[2] - ox, box[3] - oy))
        return ImageChops.multiply(im, self.shade)

    def drop(self):
        self.src = None


# ---------------------------------------------------------------- captions
def text_sprite(text, fnt, color, halo_alpha=0.62, pad=44):
    """Text with a soft dark halo and a close shadow, no outline. -> (colour image, alpha image, origin x, origin y)"""
    bbox = fnt.getbbox(text)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    sw, sh = tw + 2 * pad, th + 2 * pad
    mask = Image.new("L", (sw, sh), 0)
    ImageDraw.Draw(mask).text((pad - bbox[0], pad - bbox[1]), text, font=fnt, fill=255)
    rgb, alpha = haloed(mask, color, halo_alpha)
    return rgb, alpha, pad - bbox[0], pad - bbox[1]


def haloed(mask, color, halo_alpha=0.62, spread=9, blur=14):
    """A white-on-black shape -> (colour image, alpha image): the shape in `color` on a soft dark halo."""
    sw, sh = mask.size
    halo = mask.filter(ImageFilter.MaxFilter(spread)).filter(ImageFilter.GaussianBlur(blur))
    near = Image.new("L", (sw, sh), 0)
    near.paste(mask, (0, 2))
    near = near.filter(ImageFilter.GaussianBlur(3))
    hf = np.asarray(halo, np.float32) / 255 * halo_alpha
    nf = np.asarray(near, np.float32) / 255 * 0.65
    shade = 1 - (1 - hf) * (1 - nf)
    m = np.asarray(mask, np.float32) / 255
    alpha = shade * (1 - m) + m                       # text fully opaque, halo around it
    dark = np.array([20, 16, 12], np.float32)
    if isinstance(color, Image.Image):                 # a picture the size of the mask: several colours in one sprite
        col = np.asarray(color.convert("RGB"), np.float32)
    else:
        col = np.array(color, np.float32)[None, None, :]
    k = (m / np.maximum(alpha, 1e-6))[..., None]
    rgb = dark[None, None, :] * (1 - k) + col * k
    return (Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB"),
            Image.fromarray(np.clip(alpha * 255, 0, 255).astype(np.uint8), "L"))


class Captions:
    def __init__(self, tl, film):
        cap = film.get("caption", {})
        self.fps = tl["fps"]
        self.font = font(FONT_SEMI, cap.get("size", 70))
        self.center_y = int(H * cap.get("center_y", 0.72))
        asc, desc = self.font.getmetrics()
        self.line_h = int((asc + desc) * CAP_LINE_GAP)
        self.fade_in, self.fade_out = 3 / self.fps, 2 / self.fps
        self.items = []   # (t_on, t_off, rgb, alpha, x, y)
        space = self.font.getlength(" ")
        for c in tl["captions"]:
            lines = sorted({w["line"] for w in c["words"]})
            top = self.center_y - self.line_h * len(lines) // 2
            for li, ln in enumerate(lines):
                words = [w for w in c["words"] if w["line"] == ln]
                widths = [self.font.getlength(w["w"]) for w in words]
                x = (W - (sum(widths) + space * (len(words) - 1))) / 2
                y = top + li * self.line_h
                for w, ww in zip(words, widths):
                    rgb, alpha, ox, oy = text_sprite(w["w"], self.font, OCHRE if w["key"] else OFFWHITE)
                    self.items.append((w["on"], c["off"], rgb, alpha, round(x - ox), round(y - oy)))
                    x += ww + space

    def draw(self, frame, t):
        for t_on, t_off, rgb, alpha, x, y in self.items:
            if t_on <= t < t_off:
                op = min(1.0, (t - t_on + 1 / self.fps) / self.fade_in, (t_off - t) / self.fade_out)
                a = alpha if op >= 0.999 else alpha.point(lambda v, op=op: int(v * op))
                frame.paste(rgb, (x, y), a)


class Tags:
    """A small source line above the captions while he reads from the text, so that a viewer can tell the words of
    the Tao Te Ching from his own.

    film.json "tags": [{"text": "Tao Te Ching · Chapter 4", "on": "way-0.3", "off": "attune-0.9"}, ...]
      on, off   film times (as for a shot's start) between which the line is shown; it fades over half a second
    Set in spaced capitals behind a small cinnabar square, the seal of the end card."""

    SIZE, TRACK, FADE, OPACITY, PAD, SQUARE = 40, 0.2, 0.5, 1.0, 40, 1.0

    def __init__(self, film, tl, captions):
        self.items = []
        fnt = font(FONT_MED, self.SIZE)
        self.y = captions.center_y - captions.line_h - 36            # centre line: just above a two-line caption
        made = {}
        for tag in film.get("tags", []):
            text = tag["text"].upper()
            if text not in made:
                made[text] = self.sprite(text, fnt)
            rgb, alpha = made[text]
            self.items.append((resolve(tag["on"], tl), resolve(tag["off"], tl), rgb, alpha,
                               (W - rgb.width) // 2, self.y - rgb.height // 2))

    def sprite(self, text, fnt):
        track = self.SIZE * self.TRACK
        top, bottom = fnt.getbbox("H")[1], fnt.getbbox("H")[3]
        cap = bottom - top
        sq = round(cap * self.SQUARE)
        adv = [fnt.getlength(ch) + track for ch in text]
        width = int(sq + cap * 0.9 + sum(adv) - track)
        size = (width + 2 * self.PAD, cap + 2 * self.PAD)
        mask, colour = Image.new("L", size, 0), Image.new("RGB", size, OFFWHITE)
        d = ImageDraw.Draw(mask)
        y_sq = self.PAD + (cap - sq) // 2
        d.rectangle([self.PAD, y_sq, self.PAD + sq - 1, y_sq + sq - 1], fill=255)
        ImageDraw.Draw(colour).rectangle([self.PAD - 2, y_sq - 2, self.PAD + sq + 1, y_sq + sq + 1], fill=CINNABAR)
        x = self.PAD + sq + cap * 0.9
        for ch, a in zip(text, adv):
            d.text((x, self.PAD - top), ch, font=fnt, fill=255)
            x += a
        return haloed(mask, colour, halo_alpha=0.62, spread=7, blur=12)

    def draw(self, frame, t):
        for t_on, t_off, rgb, alpha, x, y in self.items:
            if t_on <= t < t_off:
                op = self.OPACITY * smooth(min((t - t_on) / self.FADE, (t_off - t) / self.FADE))
                frame.paste(rgb, (x, y), alpha.point(lambda v, op=op: int(v * op)))


# ---------------------------------------------------------------- the speaker, in a round window
class Moon:
    """Dr. Arredondo himself, seen through a round window set into the painting, for the lines he says to camera.

    film.json "moon": [{"on": "start", "off": "empire@rapidly+0.6", "center": [650, 250], "radius": 250}, ...]
      on, off          film times (as for a shot's start) between which the window is open
      center, radius   the circle to take from the 1280x720 source picture, around his head and shoulders
      pos, diam        where the window sits in the frame (its centre) and how wide it is (default 540,575 and 610)
      fade             seconds to open and close (default 0.6; a window open at 0 s is simply there)
    The picture always comes from the same recording and the same moment as the sound: film time -> the piece
    playing then -> its source time -> the nearest source frame (24 a second)."""

    POS, DIAM, SRC_FPS = (540, 575), 610, 24

    def __init__(self, film, tl):
        self.fps = tl["fps"]
        self.pieces = tl["pieces"]
        self.spans = []
        self.kit = {}
        for m in film.get("moon", []):
            self.spans.append({"on": max(0.0, resolve(m["on"], tl)), "off": resolve(m["off"], tl), "center": m["center"],
                               "radius": m["radius"], "fade": m.get("fade", 0.6), "frames": {},
                               "pos": tuple(m.get("pos", self.POS)), "diam": int(m.get("diam", self.DIAM))})
        # how the black-to-white scale of his picture is laid onto the silk's own browns
        lo, hi = np.array([26, 20, 15], np.float32), np.array([230, 211, 178], np.float32)
        self.tone = (lo[None, :] + (hi - lo)[None, :] * (np.arange(256, dtype=np.float32)[:, None] / 255) ** 1.04)
        self.pad = 60

    def parts(self, d):
        """The round mask, edge darkening, soft shadow and thin ring for a window d pixels across."""
        if d not in self.kit:
            big = Image.new("L", (d * 4, d * 4), 0)
            ImageDraw.Draw(big).ellipse([6, 6, d * 4 - 7, d * 4 - 7], fill=255)
            mask = big.resize((d, d), Image.LANCZOS)
            yy, xx = np.mgrid[0:d, 0:d]
            rr = np.sqrt((xx - d / 2) ** 2 + (yy - d / 2) ** 2) / (d / 2)
            vig = np.clip(1 - 0.38 * np.clip((rr - 0.55) / 0.45, 0, 1) ** 2, 0, 1)[..., None].astype(np.float32)
            pad = self.pad
            sh = Image.new("L", (d + 2 * pad, d + 2 * pad), 0)
            ImageDraw.Draw(sh).ellipse([pad - 6, pad + 6, pad + d + 6, pad + d + 18], fill=165)
            shadow = sh.filter(ImageFilter.GaussianBlur(22))
            ring = Image.new("L", ((d + 2 * pad) * 2, (d + 2 * pad) * 2), 0)
            ImageDraw.Draw(ring).ellipse([2 * pad - 5, 2 * pad - 5, 2 * (pad + d) + 4, 2 * (pad + d) + 4], outline=190, width=7)
            self.kit[d] = (mask, vig, shadow, ring.resize((d + 2 * pad, d + 2 * pad), Image.LANCZOS))
        return self.kit[d]

    def source_time(self, t):
        """(recording, seconds) whose picture belongs at film time t. In the short space between two pieces the
        earlier piece runs on for the first half and the later one is already running for the second half."""
        for i, p in enumerate(self.pieces):
            end = p["t"] + p["dur"]
            if t < p["t"]:
                return p["src"], p["in"] - (p["t"] - t)
            if t < end:
                return p["src"], p["in"] + (t - p["t"])
            nxt = self.pieces[i + 1] if i + 1 < len(self.pieces) else None
            if nxt is None or t < (end + nxt["t"]) / 2:
                return p["src"], p["out"] + (t - end)
        return None

    def face(self, span, src, s):
        k = int(round(s * self.SRC_FPS))
        key = (src, k)
        if key not in span["frames"]:
            # decode a run of source frames starting here; the renderer asks for them in order
            span["frames"] = {q: v for q, v in span["frames"].items() if q[0] == src and q[1] >= k - 2}
            cx, cy = span["center"]
            r = span["radius"]
            n = 96
            raw = subprocess.run(
                ["ffmpeg", "-v", "error", "-ss", f"{(k - 0.5) / self.SRC_FPS:.5f}", "-i", os.path.join(WORK, "src", src, "source.mp4"),
                 "-frames:v", str(n), "-vf", f"crop={2 * r}:{2 * r}:{cx - r}:{cy - r},scale={span['diam']}:{span['diam']}:flags=lanczos",
                 "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
            size = span["diam"] * span["diam"] * 3
            for j in range(len(raw) // size):
                span["frames"][(src, k + j)] = np.frombuffer(raw[j * size:(j + 1) * size], np.uint8).reshape(span["diam"], span["diam"], 3)
        return span["frames"].get(key)

    def draw(self, frame, t):
        for span in self.spans:
            if not (span["on"] <= t < span["off"]):
                continue
            where = self.source_time(t)
            if where is None:
                continue
            f = self.face(span, *where)
            if f is None:
                continue
            fade = span["fade"]
            op = min(1.0, (span["off"] - t) / fade) if fade > 0 else 1.0
            if span["on"] > 0 and fade > 0:
                op = min(op, (t - span["on"] + 1 / self.fps) / fade)
            op = smooth(op)
            arr = f.astype(np.float32)
            grey = (0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2])
            lo, hi = np.percentile(grey, (1, 99.5))
            g8 = np.clip((grey - lo) / max(1.0, hi - lo) * 255, 0, 255).astype(np.uint8)
            toned = self.tone[g8]
            warm = arr * np.array([1.0, 0.95, 0.84], np.float32)
            pad, d = self.pad, span["diam"]
            mask, vig, shadow, ring = self.parts(d)
            look = (0.80 * toned + 0.20 * warm) * vig
            face = Image.fromarray(np.clip(look, 0, 255).astype(np.uint8))
            x0, y0 = span["pos"][0] - d // 2 - pad, span["pos"][1] - d // 2 - pad
            box = (x0, y0, x0 + d + 2 * pad, y0 + d + 2 * pad)
            region = frame.crop(box)
            comp = Image.composite(Image.new("RGB", region.size, (16, 12, 9)), region, shadow)
            comp.paste(face, (pad, pad), mask)
            comp = Image.composite(Image.new("RGB", region.size, (232, 214, 182)), comp, ring)
            frame.paste(comp if op >= 0.999 else Image.blend(region, comp, op), box)


# ---------------------------------------------------------------- end card
def youtube_icon(size, color):
    s = 4
    im = Image.new("L", (size * s, int(size * 0.72) * s), 0)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, im.width - 1, im.height - 1], radius=int(im.height * 0.28), fill=255)
    cx, cy, r = im.width * 0.52, im.height / 2, im.height * 0.24
    d.polygon([(cx - r * 0.8, cy - r), (cx - r * 0.8, cy + r), (cx + r * 1.0, cy)], fill=0)
    im = im.resize((size, int(size * 0.72)), Image.LANCZOS)
    out = Image.new("RGBA", im.size, color + (0,))
    out.putalpha(im)
    return out


def x_icon(size, color):
    s = 4
    n = size * s
    im = Image.new("L", (n, n), 0)
    d = ImageDraw.Draw(im)
    t = n * 0.16
    d.polygon([(0, 0), (n * 0.33, 0), (n, n), (n * 0.67, n)], fill=255)
    d.polygon([(n - t * 0.5, 0), (n, 0), (t * 0.5, n), (0, n)], fill=255)
    d.polygon([(n * 0.07, n * 0.03), (n * 0.30, n * 0.03), (n * 0.93, n * 0.97), (n * 0.70, n * 0.97)], fill=0)
    im = im.resize((size, size), Image.LANCZOS)
    out = Image.new("RGBA", im.size, color + (0,))
    out.putalpha(im)
    return out


def build_endcard(film, ghost=None):
    """The channel's end card (rice paper, cinnabar seal, name, handles), drawn 3% oversize for a slow zoom-out.
    `ghost` is the film's last frame, laid in very faintly so the card reads as the end of the same scroll."""
    ec = film.get("endcard", {})
    size = (int(W * 1.03) + 2, int(H * 1.03) + 2)
    bg = Image.new("RGB", size, OFFWHITE)
    if ghost is not None and ec.get("ghost", 0.10) > 0:
        g = ghost.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(2))
        bg = Image.blend(bg, g, ec.get("ghost", 0.10))
    d = ImageDraw.Draw(bg)
    ox, oy = (bg.width - W) // 2, (bg.height - H) // 2
    cx = ox + W // 2
    name_f, sub_f, h_f, small_f = font(FONT_SEMI, 84), font(FONT_MED, 36), font(FONT_MED, 42), font(FONT_MED, 30)
    y = oy + int(H * 0.36)
    seal = 54
    d.rectangle([cx - seal // 2, y - 150, cx + seal // 2, y - 150 + seal], fill=CINNABAR)
    d.rectangle([cx - seal // 2 + 7, y - 143, cx + seal // 2 - 7, y - 150 + seal - 7], outline=OFFWHITE, width=2)
    d.text((cx, y), "David E. Arredondo", font=name_f, fill=INK, anchor="mm")
    y += 82
    d.text((cx, y), ec.get("line", "Readings from the Tao Te Ching · Thomas Cleary translation"), font=sub_f,
           fill=(0x6B, 0x62, 0x56), anchor="mm")
    y += 70
    d.line([cx - 60, y, cx + 60, y], fill=(0xB9, 0xAE, 0x9C), width=2)
    y += 90
    ink_icon = (0x3A, 0x34, 0x2D)
    for icon, handle in [(youtube_icon(56, ink_icon), "@DavidEArredondo"), (x_icon(40, ink_icon), "@davidarredondo")]:
        tw = d.textlength(handle, font=h_f)
        gap = 22
        x0 = cx - (56 + gap + tw) / 2
        bg.paste(icon, (int(x0 + (56 - icon.width) / 2), int(y - icon.height / 2)), icon)
        d.text((x0 + 56 + gap, y), handle, font=h_f, fill=INK, anchor="lm")
        y += 86
    y += 40
    for line in ec.get("credits", []):
        d.text((cx, y), line, font=small_f, fill=(0x7A, 0x70, 0x63), anchor="mm")
        y += 44
    return bg


def endcard_frame(card, u):
    z = 1.03 + (1.0 - 1.03) * u
    vw, vh = card.width / z, card.height / z
    left, top = (card.width - vw) / 2, (card.height - vh) / 2
    return card.resize((W, H), Image.BICUBIC, box=(left, top, left + vw, top + vh))


# ---------------------------------------------------------------- the film
class Film:
    def __init__(self):
        self.film = json.load(open(os.path.join(ROOT, "film.json")))
        self.tl = json.load(open(os.path.join(ROOT, "timeline.json")))
        self.fps = self.tl["fps"]
        self.program, self.total = self.tl["program"], self.tl["total"]
        specs = sorted(self.film["shots"], key=lambda s: resolve(s["start"], self.tl))
        self.shots = []
        for i, s in enumerate(specs):
            t_on = resolve(s["start"], self.tl)
            self.shots.append(Shot(s, t_on if i else 0.0, s.get("xfade", 1.2) if i else 0.0))
        self.card_x = self.film.get("endcard", {}).get("xfade", 1.6)
        for a, b in zip(self.shots, self.shots[1:]):
            a.t1 = b.t_on + b.x_in / 2
            if b.t0 < a.t_on + a.x_in / 2 - 1e-6:
                sys.exit(f"shots {a.id} and {b.id}: the dissolves overlap; move them apart or shorten the dissolves")
        self.shots[-1].t1 = self.program + self.card_x / 2
        self.captions = Captions(self.tl, self.film)
        self.tags = Tags(self.film, self.tl, self.captions)
        self.moon = Moon(self.film, self.tl)
        self.card = None

    def n_frames(self):
        return int(round(self.total * self.fps))

    def picture(self, t):
        k = max(i for i, s in enumerate(self.shots) if s.t0 <= t + 1e-9)
        cur = self.shots[k]
        for s in self.shots[:max(0, k - 1)]:
            s.drop()
        f = cur.frame(min(t, cur.t1))
        if k and t < cur.t_on + cur.x_in / 2:
            prev = self.shots[k - 1]
            f = Image.blend(prev.frame(t), f, smooth((t - cur.t0) / cur.x_in))
        return f

    def frame(self, n):
        t = n / self.fps
        c0 = self.program - self.card_x / 2
        if t < self.program + self.card_x / 2:
            f = self.picture(t)
            self.moon.draw(f, t)
            self.tags.draw(f, t)
            self.captions.draw(f, t)
        if t >= c0:
            if self.card is None:
                last = self.picture(self.program + self.card_x / 2 - 1 / self.fps)
                self.card = build_endcard(self.film, last)
            cf = endcard_frame(self.card, (t - c0) / max(1e-6, self.total - c0))
            f = cf if t >= self.program + self.card_x / 2 else Image.blend(f, cf, smooth((t - c0) / self.card_x))
        return f


def encode_range(args):
    n0, n1, path, crf, preset = args
    film = Film()
    enc = subprocess.Popen(
        ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(film.fps), "-i", "-",
         "-vf", "scale=in_range=pc:out_range=tv:out_color_matrix=bt709:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p",
         "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-g", str(film.fps * 2), "-bf", "2",
         "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-color_range", "tv",
         "-video_track_timescale", "15360", path], stdin=subprocess.PIPE)
    for n in range(n0, n1):
        enc.stdin.write(film.frame(n).tobytes())
    enc.stdin.close()
    if enc.wait():
        sys.exit("encoder failed")
    return path


def label(im, text):
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
    d.rectangle([0, 0, im.width, 20], fill=(0, 0, 0))
    d.text((4, 2), text, font=f, fill=(255, 235, 180))
    return im


def sheet(frames, labels, path, cols=6, tw=270):
    th = tw * H // W
    rows = math.ceil(len(frames) / cols)
    s = Image.new("RGB", (cols * tw + (cols + 1) * 6, rows * th + (rows + 1) * 6), (18, 16, 14))
    for i, (f, lab) in enumerate(zip(frames, labels)):
        t = label(f.resize((tw, th), Image.LANCZOS), lab)
        s.paste(t, (6 + (i % cols) * (tw + 6), 6 + (i // cols) * (th + 6)))
    s.save(path, quality=88)
    print(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", nargs="*", type=float)
    ap.add_argument("--sheet", type=int)
    ap.add_argument("--shots", action="store_true")
    ap.add_argument("--from", dest="t0", type=float, default=0.0)
    ap.add_argument("--to", dest="t1", type=float)
    ap.add_argument("--jobs", type=int, default=max(1, min(4, os.cpu_count() or 1)))
    ap.add_argument("--crf", type=int, default=18)
    ap.add_argument("--preset", default="slow")
    ap.add_argument("--out", default=os.path.join(OUT, "picture.mp4"))
    a = ap.parse_args()
    os.makedirs(os.path.join(OUT, "stills"), exist_ok=True)
    film = Film()
    if a.stills is not None:
        for t in a.stills:
            p = os.path.join(OUT, "stills", f"t{t:07.2f}.jpg")
            film.frame(int(round(t * film.fps))).save(p, quality=92)
            print(p)
        return
    if a.sheet:
        ts = [film.total * (i + 0.5) / a.sheet for i in range(a.sheet)]
        sheet([film.frame(int(t * film.fps)) for t in ts], [f"{t:.1f} s" for t in ts], os.path.join(OUT, "sheet.jpg"))
        return
    if a.shots:
        frames, labels = [], []
        for s in film.shots:
            t = (max(s.t0, 0) + min(s.t1, film.program)) / 2
            frames.append(film.frame(int(t * film.fps)))
            labels.append(f"{s.id} {s.t_on:.1f}-{s.t1:.1f}")
            print(f"{s.id:<18} {s.t_on:6.1f} to {s.t1:6.1f} s  {s.t1 - s.t0:5.1f} s  {s.stats}")
        sheet(frames, labels, os.path.join(OUT, "shots.jpg"))
        return
    n0 = int(round(a.t0 * film.fps))
    n1 = film.n_frames() if a.t1 is None else int(round(a.t1 * film.fps))
    jobs = max(1, min(a.jobs, (n1 - n0) // (film.fps * 4) or 1))
    step = math.ceil((n1 - n0) / jobs / (film.fps * 2)) * film.fps * 2   # parts start on a keyframe boundary
    parts = [(s, min(n1, s + step), os.path.join(OUT, f"part_{i:02d}.mp4"), a.crf, a.preset)
             for i, s in enumerate(range(n0, n1, step))]
    from multiprocessing import Pool
    with Pool(len(parts)) as pool:
        done = pool.map(encode_range, parts)
    lst = os.path.join(OUT, "parts.txt")
    with open(lst, "w") as f:
        f.writelines(f"file '{p}'\n" for p in done)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", a.out], check=True)
    print(a.out, f"{(n1 - n0) / film.fps:.2f} s")


if __name__ == "__main__":
    main()
