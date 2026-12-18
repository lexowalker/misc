"""A small procedural watercolour engine.

Pigment is modelled subtractively (Beer-Lambert): every wash multiplies the
paper by its colour raised to a density, so overlapping glazes mix like real
transparent pigment. Washes are built from many slightly different deformed
polygons (stacked low-opacity layers), which gives soft, irregular edges,
pigment pooling at the rim (edge darkening) and granulation into the paper.
"""
import math
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont


def hexc(h):
    h = h.lstrip('#')
    return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)], np.float32)


def fractal_noise(h, w, cell, seed, octaves=4, persist=0.5):
    rng = np.random.default_rng(seed)
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        c = max(1.0, cell / (2 ** o))
        gh, gw = int(h / c) + 3, int(w / c) + 3
        g = rng.random((gh, gw)).astype(np.float32)
        up = cv2.resize(g, (int(gw * c), int(gh * c)), interpolation=cv2.INTER_CUBIC)[:h, :w]
        out += up * amp
        tot += amp
        amp *= persist
    out /= tot
    out -= out.min()
    out /= max(out.max(), 1e-6)
    return out


def blur(a, s):
    if s <= 0:
        return a
    k = int(s * 3) * 2 + 1
    return cv2.GaussianBlur(a, (k, k), s)


def bezier(pts, n=400):
    """Cubic (or chained cubic) Bezier through control points [p0,c1,c2,p3,c4,c5,p6,...]."""
    pts = np.asarray(pts, np.float32)
    out = []
    for i in range(0, len(pts) - 1, 3):
        p0, p1, p2, p3 = pts[i:i + 4]
        t = np.linspace(0, 1, n)[:, None]
        seg = ((1 - t) ** 3) * p0 + 3 * ((1 - t) ** 2) * t * p1 + 3 * (1 - t) * t * t * p2 + t ** 3 * p3
        out.append(seg if i == 0 else seg[1:])
    return np.concatenate(out)


def resample(path, step=2.0):
    path = np.asarray(path, np.float32)
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    n = max(2, int(d[-1] / step))
    s = np.linspace(0, d[-1], n)
    return np.c_[np.interp(s, d, path[:, 0]), np.interp(s, d, path[:, 1])].astype(np.float32), d[-1]


def normals(path):
    t = np.gradient(path, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    return np.c_[-t[:, 1], t[:, 0]], t


class Painting:
    def __init__(self, W, H, seed=7, paper='#f7f0e4'):
        self.W, self.H = W, H
        self.rng = np.random.default_rng(seed)
        self.paper_col = hexc(paper)
        fib = fractal_noise(H, W, 90, seed + 1, 5)
        self.grain = fractal_noise(H, W, 5, seed + 2, 3)          # tooth of the paper
        self.mottle = fractal_noise(H, W, 300, seed + 3, 4)       # large wet-in-wet variation
        self.canvas = np.ones((H, W, 3), np.float32) * self.paper_col
        self.canvas *= (0.975 + 0.035 * fib)[..., None]
        self.ink = np.zeros((H, W), np.float32)                   # sepia ink layer, applied last
        self.ink2 = np.zeros((H, W), np.float32)                  # crimson ink layer

    # ------------------------------------------------------------------ core
    def apply(self, D, color, x0=0, y0=0):
        col = np.clip(hexc(color) if isinstance(color, str) else color, 0.015, 0.999)
        ab = -np.log(col)
        h, w = D.shape
        x1, y1 = min(self.W, x0 + w), min(self.H, y0 + h)
        xs, ys = max(0, x0), max(0, y0)
        Dc = D[ys - y0:y1 - y0, xs - x0:x1 - x0]
        reg = self.canvas[ys:y1, xs:x1]
        reg *= np.exp(-np.maximum(Dc, 0)[..., None] * ab)

    def lift(self, mask, amount=1.0):
        """Sponge pigment back out (negative painting)."""
        m = np.clip(mask * amount, 0, 1)[..., None]
        self.canvas += (self.paper_col - self.canvas) * m

    def deform(self, pts, var, depth):
        pts = np.asarray(pts, np.float32)
        var = np.asarray(var, np.float32)
        for _ in range(depth):
            a, b = pts, np.roll(pts, -1, 0)
            va, vb = var, np.roll(var, -1)
            L = np.linalg.norm(b - a, axis=1)[:, None]
            v = ((va + vb) / 2)
            mid = (a + b) / 2 + self.rng.normal(0, 1, a.shape).astype(np.float32) * L * v[:, None]
            nv = v * self.rng.uniform(0.75, 1.15, len(v)).astype(np.float32)
            P = np.empty((len(a) * 2, 2), np.float32)
            P[0::2], P[1::2] = a, mid
            V = np.empty(len(a) * 2, np.float32)
            V[0::2], V[1::2] = va, nv
            pts, var = P, V
        return pts, var

    def _fill(self, polys, shape, x0, y0):
        m = np.zeros(shape, np.uint8)
        arr = [np.round((p - [x0, y0]) * 16).astype(np.int32) for p in polys]
        cv2.fillPoly(m, arr, 255, lineType=cv2.LINE_AA, shift=4)
        return m.astype(np.float32) / 255

    def _bbox(self, pts, margin):
        x0 = int(max(0, pts[:, 0].min() - margin)); y0 = int(max(0, pts[:, 1].min() - margin))
        x1 = int(min(self.W, pts[:, 0].max() + margin)); y1 = int(min(self.H, pts[:, 1].max() + margin))
        return x0, y0, x1, y1

    def wash(self, poly, color, density=0.6, layers=28, var=0.06, base_depth=3, layer_depth=3,
             edge=1.2, gran=0.35, wet=0.0, fade=None, var_profile=None, mottle=0.25, ret=False):
        poly = np.asarray(poly, np.float32)
        v = np.full(len(poly), var, np.float32) if var_profile is None else np.asarray(var_profile, np.float32)
        base, bv = self.deform(poly, v, base_depth)
        span = max(np.ptp(poly[:, 0]), np.ptp(poly[:, 1]))
        x0, y0, x1, y1 = self._bbox(base, span * var * 4 + 40 + wet * 3)
        shape = (y1 - y0, x1 - x0)
        if shape[0] <= 2 or shape[1] <= 2:
            return
        acc = np.zeros(shape, np.float32)
        polys = []
        for i in range(layers):
            p, _ = self.deform(base, bv * 0.9, layer_depth)
            polys.append(p)
            if len(polys) == 4 or i == layers - 1:
                for pp in polys:
                    acc += self._fill([pp], shape, x0, y0)
                polys = []
        M = acc / layers
        if wet > 0:
            M = blur(M, wet)
        E = np.clip(M - blur(M, 6), 0, None)
        D = M + edge * E * 2.5
        g = self.grain[y0:y1, x0:x1]
        D = D * (1 + gran * (g - 0.5) * 2)
        D = D * (1 - mottle + 2 * mottle * self.mottle[y0:y1, x0:x1])
        if fade is not None:
            yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
            D = D * fade(xx, yy)
        if ret:
            return D * density, x0, y0
        self.apply(D * density, color, x0, y0)

    def soft(self, cx, cy, rx, ry, color, density=0.4, seed=0, blur_s=None, noise_amt=0.5):
        """Wet-in-wet bloom: a soft, cloudy patch with no hard edge."""
        r = max(rx, ry)
        x0, y0 = int(max(0, cx - rx * 2)), int(max(0, cy - ry * 2))
        x1, y1 = int(min(self.W, cx + rx * 2)), int(min(self.H, cy + ry * 2))
        yy, xx = np.mgrid[y0:y1, x0:x1].astype(np.float32)
        d = ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2
        m = np.exp(-d * 1.6)
        n = self.mottle[y0:y1, x0:x1]
        m = m * (1 - noise_amt + noise_amt * 2 * n)
        # a faint tide line where the wet patch dried
        ring = np.exp(-((np.sqrt(d) - 1.05) ** 2) / 0.004) * 0.18
        D = (m + ring * m.max()) * (1 + 0.3 * (self.grain[y0:y1, x0:x1] - 0.5))
        self.apply(D * density, color, x0, y0)

    # ------------------------------------------------------------------ strokes
    def stroke_poly(self, path, width, taper=(0.15, 0.25), wobble=0.12, seed=None):
        path, L = resample(path, 3)
        n = len(path)
        s = np.linspace(0, 1, n)
        w = np.ones(n, np.float32)
        a, b = taper
        if a > 0:
            w = np.minimum(w, np.clip(s / a, 0, 1) ** 0.6)
        if b > 0:
            w = np.minimum(w, np.clip((1 - s) / b, 0, 1) ** 0.6)
        wn = fractal_noise(1, n, max(4, n / 6), self.rng.integers(1e9), 2)[0]
        w = w * (1 - wobble + 2 * wobble * wn) * width / 2
        w = np.maximum(w, 0.6)
        nr, _ = normals(path)
        left = path + nr * w[:, None]
        right = path - nr * w[:, None]
        return np.vstack([left, right[::-1]])

    def brush(self, path, width, color, density=0.8, taper=(0.12, 0.3), var=0.012, layers=18, edge=1.4,
              gran=0.45, wet=0.0, wobble=0.15):
        poly = self.stroke_poly(path, width, taper, wobble)
        self.wash(poly, color, density, layers=layers, var=var, base_depth=1, layer_depth=1, edge=edge,
                  gran=gran, wet=wet, mottle=0.15)

    def drybrush(self, path, width, color, density=0.9, bristles=26, dryness=0.35, taper=(0.06, 0.25),
                 run_out=0.5, seed=0):
        """A loaded brush dragged across rough paper: separate bristle tracks with gaps."""
        path, L = resample(path, 2)
        n = len(path)
        nr, _ = normals(path)
        s = np.linspace(0, 1, n)
        tw = np.ones(n)
        if taper[0] > 0:
            tw = np.minimum(tw, np.clip(s / taper[0], 0, 1) ** 0.5)
        if taper[1] > 0:
            tw = np.minimum(tw, np.clip((1 - s) / taper[1], 0, 1) ** 0.7)
        x0, y0, x1, y1 = self._bbox(path, width + 10)
        acc = np.zeros((y1 - y0, x1 - x0), np.float32)
        rng = self.rng
        for k in range(bristles):
            off = rng.uniform(-0.5, 0.5) * width
            thick = rng.uniform(1.0, 3.6) * max(1, width / 40)
            nz = fractal_noise(1, n, rng.uniform(10, 60), rng.integers(1e9), 3)[0]
            thresh = dryness * (0.6 + run_out * s) + rng.uniform(-0.08, 0.08)
            on = (nz > thresh) & (np.abs(off) <= tw * width / 2)
            p = path + nr * off * (0.85 + 0.15 * tw[:, None])
            pts = np.round((p - [x0, y0]) * 8).astype(np.int32)
            val = rng.uniform(0.5, 1.0)
            start = None
            for i in range(n):
                if on[i] and start is None:
                    start = i
                if (not on[i] or i == n - 1) and start is not None:
                    if i - start > 2:
                        cv2.polylines(acc, [pts[start:i + 1]], False, val, max(1, int(thick)), cv2.LINE_AA, 3)
                    start = None
        # a pale continuous body underneath so the stroke still reads as one gesture
        body = self._fill([self.stroke_poly(path, width * 0.9, taper, 0.1)], acc.shape, x0, y0)
        D = np.clip(acc, 0, 1) * 0.85 + body * 0.25
        D = blur(D, 0.6)
        D *= (1 + 0.4 * (self.grain[y0:y1, x0:x1] - 0.5))
        self.apply(D * density, color, x0, y0)

    def pen(self, path, width=3.0, layer='ink', amount=1.0, jitter=0.6, dash=None, dash_phase=0.0):
        """Dip-pen ink line with a slightly uneven nib."""
        path, L = resample(path, 2)
        n = len(path)
        jn = fractal_noise(1, n, 30, self.rng.integers(1e9), 2)[0]
        nr, _ = normals(path)
        path = path + nr * ((jn - 0.5) * 2 * jitter)[:, None]
        wn = fractal_noise(1, n, 50, self.rng.integers(1e9), 2)[0]
        poly = self.stroke_poly(path, width, (0.04, 0.06), 0.0)
        tgt = self.ink if layer == 'ink' else self.ink2
        x0, y0, x1, y1 = self._bbox(poly, 6)
        if dash:
            on_len, off_len = dash
            d = np.arange(n) * 2.0
            keep = ((d - dash_phase) % (on_len + off_len)) < on_len
            segs, start = [], None
            for i in range(n):
                if keep[i] and start is None:
                    start = i
                if (not keep[i] or i == n - 1) and start is not None:
                    if i - start > 1:
                        segs.append(self.stroke_poly(path[start:i + 1], width, (0.2, 0.2), 0.0))
                    start = None
            m = self._fill(segs, (y1 - y0, x1 - x0), x0, y0) if segs else 0
        else:
            m = self._fill([poly], (y1 - y0, x1 - x0), x0, y0)
        tgt[y0:y1, x0:x1] = np.maximum(tgt[y0:y1, x0:x1], m * amount)

    # ------------------------------------------------------------------ type
    def text(self, xy, s, font, anchor='la', layer='ink', amount=1.0, rotate=0.0, tracking=0.0, features=None):
        """Set a line of type. tracking adds that many pixels between letters; features are OpenType
        features such as ['smcp'] for small capitals."""
        tgt = self.ink if layer == 'ink' else self.ink2
        kw = {'features': features} if features else {}
        if tracking:
            adv = [font.getlength(c, **kw) + tracking for c in s]
            boxes = [font.getbbox(c, anchor='ls', **kw) for c in s if c.strip()] or [(0, 0, 0, 0)]
            bbox = (0, min(b[1] for b in boxes), int(math.ceil(sum(adv) - tracking)), max(b[3] for b in boxes))
        else:
            bbox = font.getbbox(s, anchor='ls', **kw)
        pad = 40
        w = bbox[2] - bbox[0] + pad * 2
        h = bbox[3] - bbox[1] + pad * 2
        im = Image.new('L', (w, h), 0)
        d = ImageDraw.Draw(im)
        if tracking:
            x = pad - bbox[0]
            for c, a_ in zip(s, adv):
                d.text((x, pad - bbox[1]), c, font=font, fill=255, anchor='ls', **kw)
                x += a_
        else:
            d.text((pad - bbox[0], pad - bbox[1]), s, font=font, fill=255, anchor='ls', **kw)
        if rotate:
            im = im.rotate(rotate, resample=Image.BICUBIC, expand=True)
        a = np.asarray(im, np.float32) / 255 * amount
        # anchor maths on the un-rotated box
        ax, ay = xy
        W0, H0 = (bbox[2] - bbox[0]), (bbox[3] - bbox[1])
        hx = {'l': 0, 'm': -W0 / 2, 'r': -W0}[anchor[0]]
        vy = {'a': 0, 'm': -H0 / 2, 'd': -H0, 's': bbox[1]}[anchor[1]]
        x0 = int(ax + hx - pad - (a.shape[1] - w) / 2)
        y0 = int(ay + vy - pad - (a.shape[0] - h) / 2)
        self._stamp(tgt, a, x0, y0)
        return W0, H0

    def _stamp(self, tgt, a, x0, y0):
        h, w = a.shape
        xs, ys = max(0, x0), max(0, y0)
        x1, y1 = min(self.W, x0 + w), min(self.H, y0 + h)
        if x1 <= xs or y1 <= ys:
            return
        tgt[ys:y1, xs:x1] = np.maximum(tgt[ys:y1, xs:x1], a[ys - y0:y1 - y0, xs - x0:x1 - x0])

    def text_on_path(self, path, s, font, offset=0.0, align='center', layer='ink', amount=1.0, start=None,
                     center_at=None):
        tgt = self.ink if layer == 'ink' else self.ink2
        path, L = resample(path, 1.0)
        nr, tg = normals(path)
        path = path + nr * offset
        path, L = resample(path, 1.0)
        nr, tg = normals(path)
        widths = [font.getlength(c) for c in s]
        total = sum(widths)
        if center_at is not None:
            j = int(np.argmin(np.linalg.norm(path - np.asarray(center_at, np.float32), axis=1)))
            start = j - total / 2
        if start is None:
            start = {'center': (L - total) / 2, 'left': 0, 'right': L - total}[align]
        pos = start
        size = int(font.size * 2.4)
        for c, cw in zip(s, widths):
            mid = pos + cw / 2
            i = int(np.clip(mid, 0, len(path) - 1))
            if c.strip():
                ang = math.degrees(math.atan2(tg[i, 1], tg[i, 0]))
                im = Image.new('L', (size, size), 0)
                d = ImageDraw.Draw(im)
                d.text((size / 2 - cw / 2, size / 2), c, font=font, fill=255, anchor='ls')
                im = im.rotate(-ang, resample=Image.BICUBIC, center=(size / 2, size / 2))
                a = np.asarray(im, np.float32) / 255 * amount
                # glyph baseline-centre sits on the path point
                self._stamp(tgt, a, int(round(path[i, 0] - size / 2)), int(round(path[i, 1] - size / 2)))
            pos += cw
        return total, L

    def finish_ink(self, color='#2a1712', color2='#7d1a16', density=2.3):
        for layer, col, dens in ((self.ink2, color2, density * 0.85), (self.ink, color, density)):
            if layer.max() <= 0:
                continue
            a = blur(layer, 0.7)
            bleed = blur(layer, 2.2) * 0.12      # ink feathering into the fibres
            D = (a + bleed) * (0.88 + 0.24 * self.grain)
            self.apply(D * dens, col)

    def save(self, path, size=None):
        img = np.clip(self.canvas, 0, 1)
        # final paper texture pass: light raking across the tooth
        img = img * (0.985 + 0.03 * self.grain[..., None])
        im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
        if size:
            im = im.resize(size, Image.LANCZOS)
        im.save(path, quality=93)
        return im
