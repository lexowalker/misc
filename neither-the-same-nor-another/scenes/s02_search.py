"""2. The search.

The seated figure. The single mote, attention, goes in to find the one whose
experience this is, and stumbles on perceptions: heat, cold, light, shade.
Then the camera itself goes in through the face. The body's own dust flies
apart into a sky: inside there is only more of the same. In the silence the
mote circles and finds nothing. Something does appear, a faint sense of
presence, and as the camera withdraws it is seen to be one more mote.

Cues (scene-local defaults in brackets):
  se.enter [10]   "when I enter most intimately into what I call myself"
  se.heat se.cold se.light se.shade se.love se.hatred se.pain se.pleasure
                  (missing ones follow se.stumble [15] at 0.85 s spacing)
  se.never [25]   "I never can catch myself ..."      (quotation on screen)
  se.never_end [38]
  se.try [41]     "Try it now."
  se.look [45]    "Look for the one who is looking."   (camera goes in)
  se.found [60]   "Perhaps you found something."       (end of the silence)
  se.seen [68]    "whatever you found, you found as something seen"
  se.onemore [76] "It is one more thing in view."
  se.noticing [onemore + 6] "And the noticing itself? Does it stay, or does it come and go?"
                  (the mote itself, attention, wavers: it too comes and goes)
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, rand3, ramp, pulse, smooth, smoother, mix, ease_out
from . import common

HUME = ("I never can catch myself\nat any time without a perception,\n"
        "and never can observe any thing\nbut the perception.")
HUME_BY = 'David Hume · A Treatise of Human Nature, 1739'
LOOK = 'Look for the one who is looking.'

PERCEPTS = [('heat', Pal.ember), ('cold', Pal.ice), ('light', Pal.bone), ('shade', Pal.dusk * 0.7),
            ('love', Pal.rose), ('hatred', core.srgb(0.85, 0.16, 0.12)), ('pain', Pal.violet), ('pleasure', Pal.gold)]
# where in the body each one is stumbled on (figure coordinates)
SPOTS = np.array([[0.05, 0.62, 0.06], [-0.10, 0.50, 0.04], [0.02, 0.99, 0.06], [-0.03, 0.93, -0.02],
                  [0.06, 0.66, 0.05], [-0.07, 0.42, 0.05], [0.14, 0.30, 0.12], [-0.02, 0.74, 0.04]])
HC = shapes.HEAD_CENTER
A_TGT = np.array([0.62, 0.60, 0.0])      # frames the figure on the left third


def _cues(ctx):
    c = dict(enter=ctx.cue('se.enter', 10.0), never=ctx.cue('se.never', 25.0),
             never_end=ctx.cue('se.never_end', 38.0), try_=ctx.cue('se.try', 41.0),
             look=ctx.cue('se.look', 45.0), found=ctx.cue('se.found', 60.0),
             seen=ctx.cue('se.seen', 68.0), onemore=ctx.cue('se.onemore', 76.0))
    st = ctx.cue('se.stumble', c['enter'] + 5.0)
    c['p'] = [ctx.cue('se.' + name, st + 0.85 * i) for i, (name, _) in enumerate(PERCEPTS)]
    c['noticing'] = ctx.cue('se.noticing', c['onemore'] + 6.0)
    return c


def _camera(t, c):
    yaw = -0.52 + 0.006 * t
    posA = orbit(A_TGT, 4.3 - 0.008 * t, yaw, 0.07)
    go = float(smoother((t - (c['look'] - 0.5)) / 7.5))          # 0 outside, 1 inside the head
    back = float(smoother((t - c['seen']) / 9.0))                # 0 inside, 1 outside again
    inside_pos = HC + np.array([0.0, 0.0, -0.05])
    drift = 0.10 * math.sin(0.11 * (t - c['look'])) * go
    inside_tgt = HC + np.array([math.sin(drift) * 4.0, 0.05 * math.sin(0.07 * t), -4.0 * math.cos(drift)])
    posC = np.array([0.0, 0.80, 3.9])
    tgtC = np.array([0.0, 0.60, 0.0])
    pos = posA + (inside_pos - posA) * go
    tgt = A_TGT + (inside_tgt - A_TGT) * go
    pos = pos + (posC - pos) * back
    tgt = tgt + (tgtC - tgt) * back
    inside = go * (1.0 - back)
    return Camera(pos=pos, target=tgt, fov=35 + 9 * inside, focus=None if inside < 0.5 else 5.0,
                  aperture=0.012 + 0.022 * inside), inside


def render(fr, t, T, ctx):
    c = _cues(ctx)
    cam, inside = _camera(t, c)
    P, N, tw = common.figure_cloud()
    n = len(P)

    # ---- the body, and the body opened out into a sky
    opened = float(smoother((t - (c['look'] + 1.5)) / 6.0)) * (1.0 - float(smoother((t - c['seen']) / 8.0)))
    b = motion.breathe(t)
    chest = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    Pb = P + N * (chest * 0.006 * b)[:, None]
    Q, k, e = motion.gather(Pb, t, -3.0, 2.5, seed=7, spread=1.8)
    if opened > 0:
        s = 1.0 + 16.0 * opened ** 2.0
        R = rand(n, 501)[:, None]
        Q = HC + (Q - HC) * (s * (0.55 + 0.9 * R))
        Q = Q + flow(Q * 0.25, t, freq=0.5, speed=0.12, octaves=2, seed=3.0) * (0.9 * opened)
    Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.005
    L = shapes.lit(N, cam.pos, Pb)
    L = L * (1.0 - opened) + 1.0 * opened
    level = 0.15 * (1.0 + 30.0 * opened)
    fr.points(cam, Q, mix(Pal.ember, Pal.gold, 0.5 * opened), energy=level * tw * L * e, px=0.55, max_px=42.0)

    # ---- the single mote goes in
    front = np.array([1.5, 0.75, 1.6])
    pts = [(c['enter'] - 6.0, front), (c['enter'] + 1.2, np.array([0.02, 0.70, 0.30]))]
    for tp, sp in zip(c['p'], SPOTS):
        pts.append((tp, sp))
    pts.append((c['never'] + 2.0, np.array([0.0, 0.80, 0.02])))
    pts.append((c['look'] + 1.0, HC + np.array([0.0, 0.0, 0.0])))
    outer = motion.Path(pts, glide=1.0, wobble=0.012)

    def seek(tt):
        q = outer(tt)
        u = float(smoother((tt - (c['look'] + 2.0)) / 5.0))
        if u > 0:           # inside: wander ahead of the camera, looking
            a = (tt - c['look']) * 0.42
            w = np.array([0.75 * math.sin(a * 1.0), 0.42 * math.sin(a * 1.37 + 1.0), -2.6 + 0.5 * math.sin(a * 0.61)])
            q = q + (HC + w - q) * u
        v = float(smoother((tt - c['seen']) / 8.0))
        if v > 0:           # coming out: back to where the looking started
            q = q + (np.array([0.0, 0.78, 0.25]) - q) * v
        return q
    sg = float(ramp(t, c['enter'] - 6.0, c['enter'] - 4.0))
    # "and the noticing itself?": the mote that has done all the looking dims and returns, twice
    un = t - (c['noticing'] + 1.2)
    if un > 0:
        wav = 0.5 - 0.5 * math.cos(un * 2.0 * math.pi / 3.4)
        sg *= 1.0 - 0.82 * wav * float(ramp(un, 0.0, 0.6)) * (1.0 - float(ramp(un, 6.2, 6.8)))
    motion.draw_seeker(fr, cam, seek, t, common.SEEK_COL, energy=60.0 * (1.0 - 0.5 * inside), px=2.4, gain=sg)

    # ---- what it stumbles on
    for i, ((name, col), sp) in enumerate(zip(PERCEPTS, SPOTS)):
        u = (t - c['p'][i]) / 2.6
        if 0.0 <= u <= 1.0:
            m = 900
            d = core.sphere_dirs(m, 610 + i)
            r = 0.02 + 0.2 * float(ease_out(u)) * (0.4 + 0.6 * rand(m, 620 + i))
            Pp = sp + d * r[:, None]
            fr.points(cam, Pp, col, energy=1.6 * (1.0 - u) ** 2 * float(ramp(u, 0.0, 0.08)), px=0.6)
            sx, sy, z, kk = cam.project(sp[None, :])
            side = 1 if i % 2 == 0 else -1
            ui.label(fr, t, name, float(sx[0]) + side * 150, float(sy[0]) - 24 + 16 * (i % 3), c['p'][i] + 0.05,
                     c['p'][i] + 2.3, size=common.LABEL, fade=0.5, color=mix(col, Pal.bone, 0.45) * 0.8)

    # ---- Hume's sentence, beside the figure
    ui.quote(fr, t, HUME, c['never'], c['never_end'], cx=1300, cy=500, size=common.QUOTE, stagger=1.9,
             attribution=HUME_BY)

    # ---- the instruction stays on screen as the silence begins
    ui.quote(fr, t, LOOK, c['look'] + 0.3, min(c['look'] + 9.0, c['found'] - 1.0), cy=880,
             size=46, style='quote_i', fade_in=1.5, fade_out=2.5)

    # ---- "perhaps you found something": a presence appears, and is seen
    g_in = c['found'] + 0.8
    if t > g_in:
        m = 2600
        G0 = HC + np.array([0.0, 0.02, -2.5])
        v = float(smoother((t - c['seen']) / 8.0))
        G = G0 + (HC - G0) * v
        rad = 0.11 * (1.0 - 0.75 * v)
        beat = 0.8 + 0.2 * math.sin((t - g_in) * 2.2)
        Pg = G + rand3(m, 640) * rad * (0.6 + 0.4 * beat)
        Pg = Pg + flow(Pg * 3.0, t, speed=0.5, octaves=2, seed=9.0) * 0.02
        ge = float(ramp(t, g_in, g_in + 3.0)) * (1.0 - 0.6 * v)
        fr.points(cam, Pg, mix(Pal.bone, Pal.gold, 0.4), energy=0.9 * ge * beat, px=0.6)
    return dict(dust=1.0 - 0.6 * inside)
