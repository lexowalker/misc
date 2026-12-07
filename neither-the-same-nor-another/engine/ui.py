"""On-screen words: quotations revealed line by line, small-caps labels pinned
to things in the world, and words made of motes that gather and disperse.
All times are scene-local seconds. All positions are design pixels (1920x1080)."""
import math
import numpy as np
from . import core, text
from .core import Pal, ramp, smooth, flow, rand

TEXT_COL = Pal.bone * 0.82
ATTR_COL = Pal.gold * 0.55
LABEL_COL = Pal.gold * 0.62


def quote(fr, t, lines, t0, t1, cy=540.0, cx=960.0, size=62, style='quote', times=None,
          stagger=1.6, fade_in=1.3, fade_out=1.6, color=None, dim=0.55, leading=1.3,
          attribution=None, attr_size=26, attr_gap=62, rise=10.0, gain=1.0):
    """A centred block of text. `lines` is a string with \n breaks. Line i fades
    in at times[i] (or t0 + i*stagger) and the block fades out by t1.
    attribution: small-caps line under the block, arriving with the last line."""
    if t < t0 - 0.05 or t > t1 + 0.05:
        return
    color = TEXT_COL if color is None else color
    S = fr.S
    sprites = text.line_sprites(lines, style=style, size=size, S=S, leading=leading)
    n = len(sprites)
    out = 1.0 - ramp(t, t1 - fade_out, t1)
    last_in = t0
    for i, (a, dy) in enumerate(sprites):
        ti = times[i] if times is not None else t0 + i * stagger
        last_in = max(last_in, ti)
        k = float(ramp(t, ti, ti + fade_in))
        if k <= 0:
            continue
        fr.sprite(a, cx, cy + dy + (1.0 - k) * rise, color=color, opacity=k * out * gain, dim=dim)
    if attribution:
        a, _ = text.sprite(attribution, style='label', size=attr_size, S=S, tracking=attr_size * 0.24, upper=True)
        k = float(ramp(t, last_in + 0.8, last_in + 2.2))
        yb = cy + (n - 1) / 2.0 * size * leading + attr_gap + size * 0.35
        fr.sprite(a, cx, yb, color=ATTR_COL, opacity=k * out * gain, dim=dim * 0.6)


def label(fr, t, s, x, y, t0, t1, size=28, color=None, fade=0.8, tracking=None, style='label',
          upper=True, dim=0.35, gain=1.0):
    """A small-caps label centred at design px (x, y)."""
    k = float(ramp(t, t0, t0 + fade) * (1.0 - ramp(t, t1 - fade, t1)))
    if k <= 0:
        return
    a, _ = text.sprite(s, style=style, size=size, S=fr.S, tracking=size * 0.24 if tracking is None else tracking,
                       upper=upper)
    fr.sprite(a, x, y, color=LABEL_COL if color is None else color, opacity=k * gain, dim=dim)


def label3d(fr, cam, t, s, anchor, t0, t1, offset=(90, -60), size=28, color=None, fade=0.8, gain=1.0):
    """A label pinned to a world-space anchor, with a fine leader line."""
    k = float(ramp(t, t0, t0 + fade) * (1.0 - ramp(t, t1 - fade, t1)))
    if k <= 0:
        return
    sx, sy, z, _ = cam.project(np.asarray(anchor, dtype=np.float64)[None, :])
    if not (z[0] > 0.2):
        return
    ax, ay = float(sx[0]), float(sy[0])
    lx, ly = ax + offset[0], ay + offset[1]
    col = LABEL_COL if color is None else color
    m = 60
    u = np.linspace(0.08, 0.86, m)
    fr.points2d(ax + (lx - ax) * u, ay + (ly - ay) * u, col, energy=0.09 * k * gain, px=0.6)
    fr.points2d([ax], [ay], col, energy=3.0 * k * gain, px=1.8)
    a, (w, h) = text.sprite(s, style='label', size=size, S=fr.S, tracking=size * 0.24, upper=True)
    tx = lx + (w / 2 - size * 0.55) * (1 if offset[0] >= 0 else -1)
    fr.sprite(a, tx, ly, color=col, opacity=k * gain, dim=0.3)


class MoteText:
    """Words made of motes. They drift in as dust, settle into the letters,
    hold, and then let go. Use for the title and for single key words."""

    def __init__(self, s, n=9000, style='title', size=120, tracking=0.0, cx=960.0, cy=540.0, seed=1,
                 upper=False):
        q = text.mask_points(s, n, style=style, size=size, tracking=tracking, seed=seed, upper=upper)
        self.n = n
        self.tx = q[:, 0] + cx
        self.ty = q[:, 1] + cy
        rng = np.random.default_rng(seed + 1000)
        ang = rng.random(n) * 2 * math.pi
        rad = 260 + rng.random(n) ** 0.6 * 900
        self.sx = self.tx + np.cos(ang) * rad
        self.sy = self.ty + np.sin(ang) * rad * 0.62
        self.delay = rng.random(n)
        self.tw = 0.45 + rng.random(n) ** 2 * 1.4
        self.seed = seed

    def draw(self, fr, t, t_in, t_formed, t_release, t_gone, color=None, energy=0.5, px=0.6, drift=1.0):
        if t < t_in or t > t_gone:
            return
        color = Pal.bone if color is None else color
        n = self.n
        span = max(t_formed - t_in, 1e-3)
        k = core.smoother((t - t_in - self.delay * span * 0.45) / (span * 0.55))
        P = np.stack([self.tx / 300.0, self.ty / 300.0, np.full(n, self.seed * 3.1)], 1)
        wob = flow(P, t, freq=1.4, speed=0.35, octaves=2, seed=self.seed)
        x = self.sx + (self.tx - self.sx) * k + wob[:, 0] * (1.0 - k) * 140.0
        y = self.sy + (self.ty - self.sy) * k + wob[:, 1] * (1.0 - k) * 140.0
        e = energy * self.tw * (0.25 + 0.75 * k) * float(ramp(t, t_in, t_in + 1.5))
        if t > t_release:
            span2 = max(t_gone - t_release, 1e-3)
            r = np.clip((t - t_release - self.delay * span2 * 0.4) / (span2 * 0.6), 0.0, 1.0)
            r2 = r * r
            P2 = np.stack([x / 260.0, y / 260.0, np.full(n, 1.7 + self.seed)], 1)
            w2 = flow(P2, t, freq=1.1, speed=0.3, octaves=3, seed=self.seed + 4)
            jx = rand(n, self.seed + 31, 's')
            jy = rand(n, self.seed + 32, 's')
            x = x + (w2[:, 0] * 200.0 + 50.0 + jx * 230.0) * r2 * drift
            y = y + (w2[:, 1] * 170.0 - 120.0 + jy * 170.0) * r2 * drift
            e = e * (1.0 - r) ** 1.5
        fr.points2d(x, y, color, energy=e, px=px)
