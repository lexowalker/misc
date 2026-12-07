"""Shared motion: how things made of motes arrive and leave.

Nothing in the film cuts in or out. A thing gathers out of drifting dust,
holds, and lets go again. These helpers are pure functions of time, like
everything else, so any frame can be rendered alone."""
import numpy as np
from .core import flow, rand, rand3, smoother, ramp, clamp01


def gather(P, t, t_in, t_formed, t_release=None, t_gone=None, seed=1, spread=2.2,
           wander=0.5, lift=(0.25, 0.6, 0.0), turbulence=1.0, flatten=(1.0, 0.7, 1.0)):
    """Move a point cloud between dust and form.

    P            (N,3) formed positions
    t_in         motes begin to drift toward their places
    t_formed     everything has arrived
    t_release    (optional) motes begin to let go
    t_gone       (optional) everything has dispersed
    spread       how far away (world units, gaussian) the dust starts
    wander       amplitude of the flow-field wobble while not formed
    lift         drift direction when dispersing (world units per unit progress)

    Returns (Q, k, e):
      Q  (N,3) positions now
      k  (N,)  0 = dust, 1 = in place
      e  (N,)  suggested energy multiplier (dim while dust, bright in place,
               fading on the way out)
    """
    P = np.asarray(P, dtype=np.float64)
    n = len(P)
    delay = rand(n, seed + 11)
    span = max(t_formed - t_in, 1e-3)
    k = smoother((t - t_in - delay * span * 0.45) / (span * 0.55))
    D = rand3(n, seed + 12) * (spread * np.asarray(flatten, dtype=np.float64))
    w = flow(P * 0.7 + D * 0.35, t, freq=0.8, speed=0.22, octaves=2, seed=seed + 0.5)
    inv = (1.0 - k)[:, None]
    Q = P + (D + w * wander) * inv
    e = (0.18 + 0.82 * k) * float(ramp(t, t_in, t_in + min(1.5, span)))
    if t_release is not None and t > t_release:
        tg = t_gone if t_gone is not None else t_release + 4.0
        span2 = max(tg - t_release, 1e-3)
        r = clamp01((t - t_release - delay * span2 * 0.4) / (span2 * 0.6))
        r2 = (r * r)[:, None]
        w2 = flow(P * 0.9 + 3.1, t, freq=0.9, speed=0.25, octaves=3, seed=seed + 2.5)
        Q = Q + (w2 * (1.3 * turbulence) + np.asarray(lift, dtype=np.float64)) * r2 * spread * 0.6
        e = e * (1.0 - r) ** 1.5
        k = k * (1.0 - r)
    return Q, k, e


def breathe(t, period=7.0, phase=0.0):
    """Slow breath, 0..1, a little longer out than in."""
    x = ((t + phase) % period) / period
    return float(np.where(x < 0.42, 0.5 - 0.5 * np.cos(np.pi * x / 0.42),
                          0.5 + 0.5 * np.cos(np.pi * (x - 0.42) / 0.58)))


def shimmer(n, t, seed=3, rate=0.9, depth=0.5):
    """Per-mote twinkle multiplier around 1."""
    ph = rand(n, seed + 21) * 6.2832
    sp = 0.5 + rand(n, seed + 22)
    return 1.0 - depth * 0.5 + depth * 0.5 * np.sin(t * rate * sp * 6.2832 * 0.25 + ph)


def spin_x(P, center, ang):
    """Rotate points about an axis parallel to x through `center` (wheels)."""
    c, s = np.cos(ang), np.sin(ang)
    Q = np.array(P, dtype=np.float64, copy=True)
    y = Q[:, 1] - center[1]
    z = Q[:, 2] - center[2]
    Q[:, 1] = center[1] + y * c - z * s
    Q[:, 2] = center[2] + y * s + z * c
    return Q


class Path:
    """A smooth path through timed waypoints: hold at each, glide between.
    Path([(t0, p0), (t1, p1), ...], glide=1.6) -> call with t for a position.
    The mote arrives at waypoint i at time t_i, having left the previous one
    `glide` seconds earlier (or as late as the spacing allows)."""

    def __init__(self, pts, glide=1.6, wobble=0.02, seed=5):
        self.t = np.array([p[0] for p in pts], dtype=np.float64)
        self.p = np.array([p[1] for p in pts], dtype=np.float64)
        self.glide = glide
        self.wobble = wobble
        self.seed = seed

    def __call__(self, t):
        ts, ps = self.t, self.p
        if t <= ts[0]:
            q = ps[0]
        elif t >= ts[-1]:
            q = ps[-1]
        else:
            i = int(np.searchsorted(ts, t, side='right'))
            g = min(self.glide, (ts[i] - ts[i - 1]) * 0.9)
            u = float(smoother((t - (ts[i] - g)) / g))
            q = ps[i - 1] + (ps[i] - ps[i - 1]) * u
        d = q.shape[0]
        ph = np.arange(d) * 2.1 + self.seed
        return q + self.wobble * np.sin(t * (0.7 + 0.23 * np.arange(d)) + ph)


def draw_seeker(fr, cam, path, t, color, energy=40.0, px=2.0, trail=0.9, n=140, gain=1.0):
    """The single mote: one bright point with a short fading trail. Used for
    attention itself, the thing that goes looking. `path` is a callable of t
    returning a world position (or a 2-vector in design px when cam is None)."""
    if gain <= 0:
        return
    us = np.linspace(0.0, 1.0, n)
    pts = np.array([path(t - u * trail) for u in us])
    en = energy * 0.018 * (1.0 - us) ** 2.2
    en[0] = energy
    rad = np.full(n, px * 0.55)
    rad[0] = px
    if cam is None:
        fr.points2d(pts[:, 0], pts[:, 1], color, energy=en * gain, px=rad)
        fr.points2d(pts[:1, 0], pts[:1, 1], color, energy=energy * 2.5 * gain, px=px * 5.0)
    else:
        fr.points(cam, pts, color, energy=en * gain, px=rad, kind=0)
        fr.points(cam, pts[:1], color, energy=energy * 2.5 * gain, px=px * 5.0, kind=0)
