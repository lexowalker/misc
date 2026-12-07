import numpy as np
from engine import core, shapes, text, ui
from engine.core import Camera, Pal, flow, orbit, rand, ramp, pulse

_C = {}
def render(fr, t, T, ctx):
    if 'ch' not in _C:
        _C['ch'] = shapes.chariot(density=2.2)
        _C['mt'] = ui.MoteText('NEITHER THE SAME NOR ANOTHER', n=26000, style='title', size=84, tracking=14, cy=930, seed=3)
    parts = _C['ch']
    tgt = (0, 0.35, 0.9)
    cam = Camera(pos=orbit(tgt, 7.2, -0.75 + 0.02 * t, 0.16), target=tgt, fov=30, aperture=0.02)
    ex = float(ramp(t, 8, 14))
    for name, p in parts.items():
        P = p['P'] + p['out'] * ex * 0.9
        P = P + flow(P * 3.0, t, speed=0.4, octaves=2) * 0.006
        n = len(P)
        tw = 0.5 + 1.0 * rand(n, 4) ** 2
        fr.points(cam, P, Pal.gold, energy=0.5 * tw, px=0.55)
        if ex > 0.5:
            ui.label3d(fr, cam, t, name, p['anchor'] + p['out'] * ex * 0.9, 11, 30)
    # ground line
    _C['mt'].draw(fr, t, 0.0, 5.0, 14.0, 19.0, energy=0.42)
    return dict(dust=1.0)
