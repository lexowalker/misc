"""Render core: an HDR light-accumulation frame that everything is drawn into as
luminous points, plus the finishing chain (bloom, tone map, vignette, grain).

Coordinates
-----------
Scenes work in *design pixels*: a 1920x1080 canvas, whatever the output size.
`Frame.S` is the output scale (1.0 = 1080p, 0.5 = 540p preview). Everything a
scene passes in (positions, radii) is in design pixels or world units; the
frame converts. Brightness is scale independent.

World space is right handed: +x right, +y up, +z toward the viewer. A `Camera`
projects world points to design pixels.
"""
import math
import numpy as np
import cv2
from numba import njit

DW, DH = 1920, 1080
FPS = 30

cv2.setNumThreads(1)


# --------------------------------------------------------------------------
# splatting
# --------------------------------------------------------------------------
@njit(cache=True, fastmath=True, nogil=True)
def _splat(buf, x, y, rad, en, col, kind):
    H, W, _ = buf.shape
    n = x.shape[0]
    for i in range(n):
        e = en[i]
        if not (e > 0.0):
            continue
        xi = x[i]
        yi = y[i]
        r = rad[i]
        if not (xi > -80.0 and xi < W + 80.0 and yi > -80.0 and yi < H + 80.0):
            continue
        c0 = col[i, 0] * e
        c1 = col[i, 1] * e
        c2 = col[i, 2] * e
        if r < 0.62:
            x0 = int(math.floor(xi - 0.5))
            y0 = int(math.floor(yi - 0.5))
            fx = xi - 0.5 - x0
            fy = yi - 0.5 - y0
            for dy in range(2):
                yy = y0 + dy
                if yy < 0 or yy >= H:
                    continue
                wy = fy if dy == 1 else 1.0 - fy
                for dx in range(2):
                    xx = x0 + dx
                    if xx < 0 or xx >= W:
                        continue
                    w = wy * (fx if dx == 1 else 1.0 - fx)
                    buf[yy, xx, 0] += c0 * w
                    buf[yy, xx, 1] += c1 * w
                    buf[yy, xx, 2] += c2 * w
        elif kind == 0 or r < 3.0:
            if r > 40.0:
                r = 40.0
            R = int(math.ceil(r * 2.7))
            inv = 1.0 / (2.0 * r * r)
            norm = 1.0 / (6.2831853 * r * r)
            xc = int(math.floor(xi))
            yc = int(math.floor(yi))
            ya = max(0, yc - R)
            yb = min(H, yc + R + 1)
            xa = max(0, xc - R)
            xb = min(W, xc + R + 1)
            for yy in range(ya, yb):
                dy = yy + 0.5 - yi
                for xx in range(xa, xb):
                    dx = xx + 0.5 - xi
                    w = math.exp(-(dx * dx + dy * dy) * inv) * norm
                    buf[yy, xx, 0] += c0 * w
                    buf[yy, xx, 1] += c1 * w
                    buf[yy, xx, 2] += c2 * w
        else:
            # bokeh disc with a soft edge and a faintly brighter rim
            if r > 70.0:
                r = 70.0
            R = int(math.ceil(r + 1.5))
            norm = 1.0 / (3.14159265 * r * r)
            xc = int(math.floor(xi))
            yc = int(math.floor(yi))
            ya = max(0, yc - R)
            yb = min(H, yc + R + 1)
            xa = max(0, xc - R)
            xb = min(W, xc + R + 1)
            for yy in range(ya, yb):
                dy = yy + 0.5 - yi
                for xx in range(xa, xb):
                    dx = xx + 0.5 - xi
                    d = math.sqrt(dx * dx + dy * dy)
                    w = r + 0.5 - d
                    if w <= 0.0:
                        continue
                    if w > 1.0:
                        w = 1.0
                    w *= (0.82 + 0.3 * (d / r) * (d / r)) * norm
                    buf[yy, xx, 0] += c0 * w
                    buf[yy, xx, 1] += c1 * w
                    buf[yy, xx, 2] += c2 * w


def _f32(a, n=None):
    a = np.asarray(a, dtype=np.float32)
    if n is not None and a.ndim == 0:
        a = np.full(n, float(a), dtype=np.float32)
    return np.ascontiguousarray(a)


# --------------------------------------------------------------------------
# camera
# --------------------------------------------------------------------------
class Camera:
    """Perspective camera. fov is vertical, in degrees. aperture > 0 turns on
    depth of field: points away from `focus` distance swell into soft discs."""

    def __init__(self, pos=(0, 0, 10), target=(0, 0, 0), fov=35.0, roll=0.0,
                 focus=None, aperture=0.0, up=(0, 1, 0)):
        self.pos = np.asarray(pos, dtype=np.float64)
        self.target = np.asarray(target, dtype=np.float64)
        self.fov = fov
        self.f = (DH / 2) / math.tan(math.radians(fov) / 2)
        fwd = self.target - self.pos
        d = np.linalg.norm(fwd)
        fwd = fwd / d
        upv = np.asarray(up, dtype=np.float64)
        right = np.cross(fwd, upv)
        right /= np.linalg.norm(right)
        u = np.cross(right, fwd)
        if roll:
            cr, sr = math.cos(roll), math.sin(roll)
            right, u = right * cr + u * sr, u * cr - right * sr
        self.right, self.up, self.fwd = right, u, fwd
        self.focus = d if focus is None else focus
        self.aperture = aperture

    def project(self, P):
        """-> sx, sy (design px), depth, px-per-world-unit at that depth."""
        rel = np.asarray(P, dtype=np.float64) - self.pos
        z = rel @ self.fwd
        zs = np.where(z > 1e-3, z, np.nan)
        k = self.f / zs
        sx = DW / 2 + (rel @ self.right) * k
        sy = DH / 2 - (rel @ self.up) * k
        return sx, sy, z, k

    def coc(self, z):
        if self.aperture <= 0:
            return 0.0
        zs = np.maximum(z, 1e-3)
        return self.aperture * self.f * np.abs(1.0 / self.focus - 1.0 / zs)


# --------------------------------------------------------------------------
# frame
# --------------------------------------------------------------------------
class Frame:
    def __init__(self, scale=1.0):
        self.S = scale
        self.w = int(round(DW * scale))
        self.h = int(round(DH * scale))
        self.buf = np.zeros((self.h, self.w, 3), dtype=np.float32)

    # ---- points -----------------------------------------------------------
    def points2d(self, x, y, color, energy=1.0, px=0.5, kind=0):
        """Splat points given in design pixels. color: (3,) or (N,3) linear RGB.
        energy: scalar or (N,). px: gaussian radius in design px (scalar/(N,))."""
        x = _f32(x)
        n = x.shape[0]
        if n == 0:
            return
        y = _f32(y)
        S = self.S
        col = np.asarray(color, dtype=np.float32)
        if col.ndim == 1:
            col = np.broadcast_to(col, (n, 3))
        col = np.ascontiguousarray(col, dtype=np.float32)
        en = np.nan_to_num(_f32(energy, n), nan=0.0, posinf=0.0, neginf=0.0) * np.float32(S * S)
        rad = np.nan_to_num(_f32(px, n), nan=0.5, posinf=0.5, neginf=0.5) * np.float32(S)
        col = np.nan_to_num(col, nan=0.0, posinf=0.0, neginf=0.0)
        x = np.nan_to_num(x, nan=-1e6, posinf=-1e6, neginf=-1e6)
        y = np.nan_to_num(y, nan=-1e6, posinf=-1e6, neginf=-1e6)
        _splat(self.buf, np.ascontiguousarray(x * S), np.ascontiguousarray(y * S),
               np.ascontiguousarray(rad), np.ascontiguousarray(en), col, kind)

    def points(self, cam, P, color, energy=1.0, size=0.0, px=0.55, atten=0.0,
               zref=None, kind=1, near=0.15, max_px=60.0):
        """Splat world-space points through a camera.
        size: world-space radius of each mote (adds to px after projection).
        px: minimum radius in design px. atten: 0 = no distance falloff,
        1 = brightness ~ (zref/z)^2. Depth of field from cam.aperture."""
        P = np.asarray(P)
        n = P.shape[0]
        if n == 0:
            return
        sx, sy, z, k = cam.project(P)
        ok = z > near
        rad = np.asarray(px, dtype=np.float64) + np.asarray(size, dtype=np.float64) * np.where(ok, k, 0.0)
        c = cam.coc(z)
        rad = np.sqrt(rad * rad + c * c)
        rad = np.minimum(rad, max_px)
        en = np.broadcast_to(np.asarray(energy, dtype=np.float64), (n,)).copy()
        if atten:
            zr = cam.focus if zref is None else zref
            en *= np.minimum((zr / np.maximum(z, 1e-3)) ** (2.0 * atten), 6.0)
        # fade out points about to cross the near plane
        en *= np.clip((z - near) / (near * 2.0), 0.0, 1.0)
        en[~ok] = 0.0
        self.points2d(np.nan_to_num(sx, nan=-1e6), np.nan_to_num(sy, nan=-1e6), color, en, rad, kind)

    # ---- sprites (text) -----------------------------------------------------
    def sprite(self, alpha, cx, cy, color=(1, 1, 1), opacity=1.0, scale=1.0, dim=0.0):
        """Add a float alpha sprite (already rendered at output resolution)
        centred at design px (cx, cy). scale resamples about the centre.
        dim > 0 darkens what is underneath first, for legibility."""
        if opacity <= 0.001:
            return
        S = self.S
        a = alpha
        if abs(scale - 1.0) > 1e-4:
            hh, ww = a.shape
            a = cv2.resize(a, (max(1, int(round(ww * scale))), max(1, int(round(hh * scale)))),
                           interpolation=cv2.INTER_LINEAR)
        hh, ww = a.shape
        fx = cx * S - ww / 2.0
        fy = cy * S - hh / 2.0
        x0 = int(math.floor(fx))
        y0 = int(math.floor(fy))
        dx, dy = fx - x0, fy - y0
        if dx > 1e-3 or dy > 1e-3:
            M = np.float32([[1, 0, dx], [0, 1, dy]])
            a = cv2.warpAffine(a, M, (ww + 1, hh + 1), flags=cv2.INTER_LINEAR,
                               borderMode=cv2.BORDER_CONSTANT, borderValue=0)
            hh, ww = a.shape
        xa, ya = max(0, x0), max(0, y0)
        xb, yb = min(self.w, x0 + ww), min(self.h, y0 + hh)
        if xb <= xa or yb <= ya:
            return
        sub = a[ya - y0:yb - y0, xa - x0:xb - x0]
        region = self.buf[ya:yb, xa:xb]
        if dim > 0:
            k = max(3, int(22 * S) | 1)
            soft = cv2.GaussianBlur(sub, (0, 0), 14 * S)
            soft = np.clip(soft * 2.2, 0, 1)
            region *= (1.0 - dim * opacity * soft)[..., None]
        col = np.asarray(color, dtype=np.float32) * np.float32(opacity)
        region += sub[..., None] * col

    # ---- finish ---------------------------------------------------------------
    def finish(self, frame_index=0, exposure=1.0, bloom=0.55, bloom_tint=(1.0, 0.93, 0.85),
               vignette=0.42, grain=0.016, bg=(0.0035, 0.0040, 0.0065), fade=1.0, glow_radius=1.0):
        """HDR buffer -> uint8 sRGB-ish frame."""
        S = self.S
        buf = self.buf
        h, w = self.h, self.w
        # --- bloom: progressive down/up pyramid
        if bloom > 0:
            levels = []
            cur = buf
            n = 6
            for _ in range(n):
                cur = cv2.resize(cur, (max(2, cur.shape[1] // 2), max(2, cur.shape[0] // 2)),
                                 interpolation=cv2.INTER_AREA)
                levels.append(cv2.GaussianBlur(cur, (0, 0), 1.6 * glow_radius))
            wts = [0.34, 0.27, 0.19, 0.11, 0.06, 0.03]
            acc = levels[-1] * wts[-1]
            for i in range(n - 2, -1, -1):
                acc = cv2.resize(acc, (levels[i].shape[1], levels[i].shape[0]),
                                 interpolation=cv2.INTER_LINEAR)
                acc += levels[i] * wts[i]
            acc = cv2.resize(acc, (w, h), interpolation=cv2.INTER_LINEAR)
            acc *= (np.asarray(bloom_tint, dtype=np.float32) * np.float32(bloom * 2.6))
            acc += buf
            c = acc
        else:
            c = buf
        # --- background and vignette (computed once per size)
        key = (h, w)
        vg = _VIG.get(key)
        if vg is None:
            yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
            nx = (xx - w / 2) / (w / 2)
            ny = (yy - h / 2) / (h / 2)
            r2 = nx * nx * 0.85 + ny * ny * 1.0
            vg = (r2, np.exp(-r2 * 1.35).astype(np.float32))
            _VIG[key] = vg
        r2, bgfall = vg
        rng = np.random.default_rng(1234567 + frame_index * 7919)
        if grain > 0:
            g = rng.standard_normal((h, w), dtype=np.float32)
            g = cv2.GaussianBlur(g, (0, 0), 0.55 if S >= 0.75 else 0.4)
        else:
            g = np.zeros((h, w), dtype=np.float32)
        out = np.empty((h, w, 3), dtype=np.uint8)
        _tone(c, out, r2, bgfall, g, np.asarray(bg, dtype=np.float32), np.float32(exposure),
              np.float32(vignette), np.float32(grain * 1.9), np.float32(max(min(fade, 1.0), 0.0)), _LUT)
        return out


_LUTN = 8192
_LUTMAX = 4.0  # in sqrt(x) units, so x up to 16


def _make_lut():
    u = np.linspace(0.0, _LUTMAX, _LUTN)
    x = u * u
    return ((1.0 - np.exp(-x)) ** (1.0 / 2.2)).astype(np.float32)


_LUT = _make_lut()


@njit(cache=True, fastmath=True, nogil=True)
def _curve(x, lut):
    if x <= 0.0:
        return 0.0
    u = math.sqrt(x) * ((_LUTN - 1) / _LUTMAX)
    if u >= _LUTN - 1:
        return 1.0
    i = int(u)
    f = u - i
    return lut[i] * (1.0 - f) + lut[i + 1] * f


@njit(cache=True, fastmath=True, nogil=True)
def _tone(c, out, r2, bgfall, g, bg, exposure, vignette, grain, fade, lut):
    h, w, _ = c.shape
    for y in range(h):
        for x in range(w):
            bf = bgfall[y, x]
            r = (c[y, x, 0] + bg[0] * bf) * exposure
            gg = (c[y, x, 1] + bg[1] * bf) * exposure
            b = (c[y, x, 2] + bg[2] * bf) * exposure
            lum = 0.2126 * r + 0.7152 * gg + 0.0722 * b
            # very bright cores run toward white
            wh = (lum - 1.2) * 0.22
            if wh > 0.0:
                if wh > 0.75:
                    wh = 0.75
                r = r * (1.0 - wh) + lum * wh
                gg = gg * (1.0 - wh) + lum * wh
                b = b * (1.0 - wh) + lum * wh
            r = _curve(r, lut)
            gg = _curve(gg, lut)
            b = _curve(b, lut)
            rr = r2[y, x]
            if rr > 1.6:
                rr = 1.6
            v = (1.0 - vignette * rr * 0.55) * fade
            r *= v
            gg *= v
            b *= v
            # grain also dithers the 8-bit quantisation and keeps darks from banding
            l8 = (r + gg + b) * 0.3333
            if l8 > 1.0:
                l8 = 1.0
            n = g[y, x] * grain * (0.55 + 0.9 * math.sqrt(l8))
            r = (r + n) * 255.0 + 0.5
            gg = (gg + n) * 255.0 + 0.5
            b = (b + n) * 255.0 + 0.5
            out[y, x, 0] = 0 if r < 0 else (255 if r > 255 else int(r))
            out[y, x, 1] = 0 if gg < 0 else (255 if gg > 255 else int(gg))
            out[y, x, 2] = 0 if b < 0 else (255 if b > 255 else int(b))


_VIG = {}


# --------------------------------------------------------------------------
# small maths
# --------------------------------------------------------------------------
def clamp01(x):
    return np.clip(x, 0.0, 1.0)


def smooth(x):
    """smoothstep on a 0..1 ramp (scalar or array)."""
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def smoother(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * x * (x * (x * 6.0 - 15.0) + 10.0)


def ramp(t, a, b):
    """0 before a, 1 after b, smooth between. Works on scalars and arrays."""
    if b == a:
        return (np.asarray(t) >= a).astype(np.float64) if isinstance(t, np.ndarray) else float(t >= a)
    return smooth((np.asarray(t, dtype=np.float64) - a) / (b - a))


def pulse(t, a, b, fin=1.0, fout=1.0):
    """Envelope that rises over [a, a+fin], holds, falls over [b-fout, b]."""
    return ramp(t, a, a + fin) * (1.0 - ramp(t, b - fout, b))


def mix(a, b, k):
    return a + (b - a) * k


def ease_out(x):
    x = np.clip(x, 0.0, 1.0)
    return 1.0 - (1.0 - x) ** 3


def ease_in_out(x):
    return smoother(x)


def rng_for(seed):
    return np.random.default_rng(seed)


_RAND = {}


def rand(n, seed, kind='u'):
    """Deterministic per-particle random attributes. kind 'u' uniform 0..1,
    'n' normal, 's' uniform -1..1."""
    key = (n, seed, kind)
    a = _RAND.get(key)
    if a is None:
        r = np.random.default_rng(seed)
        if kind == 'u':
            a = r.random(n)
        elif kind == 'n':
            a = r.standard_normal(n)
        else:
            a = r.random(n) * 2 - 1
        _RAND[key] = a
    return a


def rand3(n, seed, kind='n'):
    key = (n, seed, kind, 3)
    a = _RAND.get(key)
    if a is None:
        r = np.random.default_rng(seed)
        if kind == 'n':
            a = r.standard_normal((n, 3))
        elif kind == 'u':
            a = r.random((n, 3))
        else:
            a = r.random((n, 3)) * 2 - 1
        _RAND[key] = a
    return a


def sphere_dirs(n, seed):
    v = rand3(n, seed, 'n')
    return v / np.linalg.norm(v, axis=1, keepdims=True)


def flow(P, t, freq=1.0, speed=0.25, octaves=3, seed=0.0, gain=0.5, lac=1.9):
    """Smooth divergence-free wobble (sum of ABC flows). Returns a displacement
    of roughly unit amplitude for each point; scale it yourself."""
    P = np.asarray(P, dtype=np.float64)
    x, y, z = P[:, 0], P[:, 1], P[:, 2]
    out = np.zeros_like(P)
    a = 1.0
    f = freq
    tot = 0.0
    for o in range(octaves):
        ph = seed * 1.7 + o * 2.399
        tt = t * speed * (1.0 + 0.37 * o)
        # rotate axes a little per octave so the lattice does not show
        xr = x * 0.86 + y * 0.36 - z * 0.36
        yr = -x * 0.36 + y * 0.93 + z * 0.07
        zr = x * 0.36 + y * 0.07 + z * 0.93
        if o % 2:
            xr, yr, zr = yr, zr, xr
        sx, cx = np.sin(f * xr + ph + tt), np.cos(f * xr + ph * 1.3 - tt * 0.8)
        sy, cy = np.sin(f * yr + ph * 2.1 - tt * 0.9), np.cos(f * yr + ph * 0.7 + tt)
        sz, cz = np.sin(f * zr + ph * 0.4 + tt * 1.1), np.cos(f * zr + ph * 1.9 - tt * 0.7)
        out[:, 0] += a * (sz + cy)
        out[:, 1] += a * (sx + cz)
        out[:, 2] += a * (sy + cx)
        tot += a
        a *= gain
        f *= lac
    return out / (tot * 1.6)


def rot_y(P, ang):
    c, s = math.cos(ang), math.sin(ang)
    P = np.asarray(P)
    out = np.empty_like(P, dtype=np.float64)
    out[:, 0] = P[:, 0] * c + P[:, 2] * s
    out[:, 1] = P[:, 1]
    out[:, 2] = -P[:, 0] * s + P[:, 2] * c
    return out


def rot_x(P, ang):
    c, s = math.cos(ang), math.sin(ang)
    P = np.asarray(P)
    out = np.empty_like(P, dtype=np.float64)
    out[:, 0] = P[:, 0]
    out[:, 1] = P[:, 1] * c - P[:, 2] * s
    out[:, 2] = P[:, 1] * s + P[:, 2] * c
    return out


def rot_z(P, ang):
    c, s = math.cos(ang), math.sin(ang)
    P = np.asarray(P)
    out = np.empty_like(P, dtype=np.float64)
    out[:, 0] = P[:, 0] * c - P[:, 1] * s
    out[:, 1] = P[:, 0] * s + P[:, 1] * c
    out[:, 2] = P[:, 2]
    return out


def orbit(target, dist, yaw, pitch):
    """Camera position on a sphere around target. yaw 0 = straight in front
    (on +z), positive yaw moves the camera to the right; pitch up is positive."""
    t = np.asarray(target, dtype=np.float64)
    cp = math.cos(pitch)
    return t + dist * np.array([math.sin(yaw) * cp, math.sin(pitch), math.cos(yaw) * cp])


# --------------------------------------------------------------------------
# palette. Written as the sRGB colours you see on screen, stored in linear
# light (the frame accumulates linear light and is gamma-encoded at the end).
# One warm family, one cool counter-tone.
# --------------------------------------------------------------------------
def srgb(r, g, b):
    return np.array([r, g, b], dtype=np.float64) ** 2.2


class Pal:
    ember = srgb(1.00, 0.55, 0.22)     # the default mote
    gold = srgb(1.00, 0.76, 0.40)
    bone = srgb(1.00, 0.93, 0.82)      # text, bright cores
    rose = srgb(1.00, 0.40, 0.36)
    dusk = srgb(0.38, 0.52, 1.00)      # cool counter-tone
    ice = srgb(0.66, 0.82, 1.00)
    moss = srgb(0.50, 0.86, 0.62)
    violet = srgb(0.68, 0.50, 1.00)
    # the five aggregates, used wherever the five appear together
    five = np.array([
        srgb(1.00, 0.52, 0.20),   # form: ember
        srgb(1.00, 0.36, 0.40),   # feeling: rose
        srgb(1.00, 0.82, 0.36),   # perception: gold
        srgb(0.46, 0.86, 0.62),   # formations: moss
        srgb(0.44, 0.62, 1.00),   # consciousness: dusk blue
    ])
