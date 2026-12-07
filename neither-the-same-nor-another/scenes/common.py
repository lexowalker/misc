"""Things every scene shares, so the film keeps one look.

Sizes are design pixels on a 1920x1080 frame. The film is watched on a phone:
nothing smaller than LABEL is ever shown."""
import math
import numpy as np
from engine import core, shapes, motion
from engine.core import Pal, flow, rand

QUOTE = 58          # quotations
QUOTE_SMALL = 50    # long quotations (four lines or more)
LABEL = 28          # small-caps labels and attributions
TITLE = 96

SEEK_COL = Pal.bone
FIG_N = 150000

_FIG = {}


def figure_cloud(n=FIG_N, seed=7):
    """(P, N, tw): the seated figure, surface normals and a per-mote twinkle."""
    key = (n, seed)
    if key not in _FIG:
        P, N = shapes.figure(n, seed=seed)
        _FIG[key] = (P, N, 0.55 + 0.9 * rand(n, seed + 100) ** 2)
    return _FIG[key]


def draw_figure(fr, cam, t, t_in=None, t_formed=None, t_release=None, t_gone=None, n=FIG_N,
                color=None, energy=1.0, offset=(0.0, 0.0, 0.0), yaw=0.0, scale=1.0, seed=7,
                key=(-0.5, 0.8, 0.6), spread=1.8, breath=True, lift=(0.2, 0.5, 0.0), px=0.55):
    """Draw the seated figure made of motes. Ground at y = offset[1], crown about
    1.09 * scale above it, facing +z before `yaw` (radians about y).
    With t_in/t_formed it gathers from dust; with t_release/t_gone it lets go.
    Returns (Q, k, e, L): positions now, formedness 0..1, energy factor, lighting,
    so a scene can keep working with the same motes."""
    P, N, tw = figure_cloud(n, seed)
    color = Pal.ember if color is None else color
    if breath:
        b = motion.breathe(t)
        chest = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
        P = P + N * (chest * 0.006 * b)[:, None]
        P = P * np.array([1.0, 1.0 + 0.004 * b, 1.0])
    if yaw:
        P = core.rot_y(P, yaw)
        N = core.rot_y(N, yaw)
    P = P * scale + np.asarray(offset, dtype=np.float64)
    if t_in is not None:
        Q, k, e = motion.gather(P, t, t_in, t_formed, t_release, t_gone, seed=seed, spread=spread, lift=lift)
    else:
        Q, k, e = P, np.ones(len(P)), np.ones(len(P))
    Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=float(seed)) * 0.005
    L = shapes.lit(N, cam.pos, P, key=key)
    fr.points(cam, Q, color, energy=0.15 * (FIG_N / n) * tw * L * e * energy, px=px)
    return Q, k, e, L
