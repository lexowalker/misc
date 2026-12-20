#!/usr/bin/env python3
"""Look closely at a downloaded painting and try out camera windows on it.

A "window" is the upright 9:16 rectangle of the painting that fills the
1080x1920 frame. It is given by its centre (cx, cy) and its height h, all in
pixels of the source image; its width is h * 9 / 16.

    look.py grid <object_id> <image_no> [x0 y0 x1 y1]
        The image (or one box of it) with a labelled pixel grid, to read
        coordinates from.
    look.py crop <object_id> <image_no> x0 y0 x1 y1
        One box of the image, as large as fits.
    look.py win  <object_id> <image_no> cx cy h
        What the frame shows for one window, with the caption band and the
        parts YouTube covers marked.
    look.py shot <object_id> <image_no> cx0 cy0 h0 cx1 cy1 h1
        A move from one window to another: start, middle and end frames, plus
        the whole image with both windows drawn on it.

Everything is written under .work/met/look/ and the path is printed.
Run as: python3 -I pipeline/look.py ...
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG = os.path.join(ROOT, ".work", "met", "img")
OUT = os.path.join(ROOT, ".work", "met", "look")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
ASPECT = 9 / 16


def font(size):
    try:
        return ImageFont.truetype(FONT, size)
    except OSError:
        return ImageFont.load_default()


def find(oid, n):
    d = os.path.join(IMG, str(oid))
    for name in os.listdir(d):
        stem, ext = os.path.splitext(name)
        if stem == str(n) and ext.lower() in (".jpg", ".jpeg", ".png"):
            return os.path.join(d, name)
    sys.exit(f"no image {n} for object {oid}")


def load(oid, n):
    return Image.open(find(oid, n)).convert("RGB")


def save(im, name):
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    im.save(path, quality=88)
    print(path)
    return path


def fit(im, limit):
    s = min(1.0, limit / max(im.size))
    if s < 1.0:
        im = im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)
    return im, s


def nice_step(span):
    for step in (50, 100, 200, 250, 500, 1000):
        if span / step <= 12:
            return step
    return 1000


def grid(oid, n, box=None):
    im = load(oid, n)
    W, H = im.size
    x0, y0, x1, y1 = box or (0, 0, W, H)
    view, s = fit(im.crop((x0, y0, x1, y1)), 1700)
    d = ImageDraw.Draw(view, "RGBA")
    f = font(18)
    step = nice_step(max(x1 - x0, y1 - y0))
    gx = (x0 // step + 1) * step
    while gx < x1:
        px = (gx - x0) * s
        d.line([(px, 0), (px, view.height)], fill=(255, 40, 40, 150), width=1)
        d.rectangle([px + 2, 2, px + 2 + d.textlength(str(gx), font=f) + 6, 24], fill=(0, 0, 0, 170))
        d.text((px + 5, 3), str(gx), font=f, fill=(255, 235, 120, 255))
        gx += step
    gy = (y0 // step + 1) * step
    while gy < y1:
        py = (gy - y0) * s
        d.line([(0, py), (view.width, py)], fill=(40, 160, 255, 150), width=1)
        d.rectangle([2, py + 2, 2 + d.textlength(str(gy), font=f) + 6, py + 24], fill=(0, 0, 0, 170))
        d.text((5, py + 3), str(gy), font=f, fill=(150, 225, 255, 255))
        gy += step
    print(f"image {W}x{H}, shown {x0},{y0} to {x1},{y1}, grid every {step} px")
    tag = "" if box is None else f"_{x0}_{y0}_{x1}_{y1}"
    return save(view, f"{oid}_{n}_grid{tag}.jpg")


def crop(oid, n, box):
    im = load(oid, n)
    view, _ = fit(im.crop(box), 1700)
    x0, y0, x1, y1 = box
    return save(view, f"{oid}_{n}_crop_{x0}_{y0}_{x1}_{y1}.jpg")


def window_box(cx, cy, h):
    w = h * ASPECT
    return (cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2)


def inside(im, box):
    x0, y0, x1, y1 = box
    return x0 >= -0.5 and y0 >= -0.5 and x1 <= im.width + 0.5 and y1 <= im.height + 0.5


def render_window(im, cx, cy, h, size=(540, 960), guides=True):
    box = window_box(cx, cy, h)
    canvas = Image.new("RGB", (round(box[2] - box[0]), round(box[3] - box[1])), (255, 0, 255))
    ix0, iy0 = max(0, round(box[0])), max(0, round(box[1]))
    ix1, iy1 = min(im.width, round(box[2])), min(im.height, round(box[3]))
    if ix1 > ix0 and iy1 > iy0:
        canvas.paste(im.crop((ix0, iy0, ix1, iy1)), (ix0 - round(box[0]), iy0 - round(box[1])))
    view = canvas.resize(size, Image.LANCZOS)
    if guides:
        d = ImageDraw.Draw(view, "RGBA")
        W, H = size
        # Caption band (two lines centred near 72% of the height).
        d.rectangle([W * 0.083, H * 0.665, W * 0.917, H * 0.775], outline=(255, 255, 255, 200), width=1)
        # What YouTube covers: the bottom fifth and the button column on the right.
        d.rectangle([0, H * 0.80, W, H], fill=(0, 0, 0, 70))
        d.rectangle([W * 0.86, H * 0.45, W, H * 0.80], fill=(0, 0, 0, 70))
    return view


def win(oid, n, cx, cy, h):
    im = load(oid, n)
    box = window_box(cx, cy, h)
    print(f"window {box[0]:.0f},{box[1]:.0f} to {box[2]:.0f},{box[3]:.0f}; "
          f"enlargement x{1920 / h:.2f}; {'inside the image' if inside(im, box) else 'OUT OF BOUNDS (magenta)'}")
    return save(render_window(im, cx, cy, h), f"{oid}_{n}_win_{cx:.0f}_{cy:.0f}_{h:.0f}.jpg")


def shot(oid, n, a, b):
    im = load(oid, n)
    mid = tuple((p + q) / 2 for p, q in zip(a, b))
    frames = [render_window(im, *w, size=(405, 720)) for w in (a, mid, b)]
    over, s = fit(im.copy(), 1100)
    d = ImageDraw.Draw(over, "RGBA")
    for w, colour in ((a, (60, 220, 90, 255)), (b, (255, 70, 70, 255))):
        box = [v * s for v in window_box(*w)]
        d.rectangle(box, outline=colour, width=4)
    pad = 12
    width = max(3 * 405 + 4 * pad, over.width + 2 * pad)
    sheet = Image.new("RGB", (width, 720 + over.height + 3 * pad + 30), (24, 22, 20))
    for i, fr in enumerate(frames):
        sheet.paste(fr, (pad + i * (405 + pad), pad))
    sheet.paste(over, (pad, 720 + 2 * pad + 30))
    ImageDraw.Draw(sheet).text((pad, 720 + pad + 4), "start (green)   middle   end (red)   |   below: whole image",
                               font=font(20), fill=(230, 220, 200))
    for label, w in (("start", a), ("end", b)):
        box = window_box(*w)
        print(f"{label}: window {box[0]:.0f},{box[1]:.0f} to {box[2]:.0f},{box[3]:.0f}; enlargement x{1920 / w[2]:.2f}; "
              f"{'inside' if inside(im, box) else 'OUT OF BOUNDS (magenta)'}")
    name = f"{oid}_{n}_shot_" + "_".join(f"{v:.0f}" for v in (*a, *b)) + ".jpg"
    return save(sheet, name)


def main(argv):
    if len(argv) < 3:
        sys.exit(__doc__)
    cmd, oid, n = argv[0], argv[1], argv[2]
    nums = [float(v) for v in argv[3:]]
    if cmd == "grid":
        grid(oid, n, tuple(int(v) for v in nums) if len(nums) == 4 else None)
    elif cmd == "crop" and len(nums) == 4:
        crop(oid, n, tuple(int(v) for v in nums))
    elif cmd == "win" and len(nums) == 3:
        win(oid, n, *nums)
    elif cmd == "shot" and len(nums) == 6:
        shot(oid, n, tuple(nums[:3]), tuple(nums[3:]))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main(sys.argv[1:])
