"""4. The chariot.

A king and a monk sit facing each other. The monk's name gathers in the air
and loosens. Their dust becomes a chariot. The single mote visits each part
as it is named; the parts stand apart, labelled; the mote searches the empty
middle. Then the parts return, one word spans the whole, and the chariot
rolls on.

Cues used (scene-local defaults in brackets):
  ch.name [9]  ch.onlyname [15]  ch.howcome [26]
  ch.pole ch.axle ch.wheels ch.body ch.yoke ch.reins ... (any part name;
      missing ones are spaced evenly between ch.parts [31] and ch.apart [46])
  ch.apart [46]  ch.nochariot [51]  ch.word [58]  ch.verse [68]
  ch.verse_end [84]  ch.carries [92]
"""
import math
import numpy as np
from engine import core, shapes, ui, motion
from engine.core import Camera, Pal, flow, orbit, rand, ramp, pulse, smooth, smoother, mix

LABELS = dict(pole='pole', axle='axle', wheels='wheels', spokes='spokes', body='frame',
              flagstaff='flagstaff', yoke='yoke', reins='reins', goad='goad')
# label offsets in design px, tuned for the exploded view from the scene camera
OFFS = dict(pole=(70, 80), axle=(-40, 96), wheels=(96, -30), spokes=(-110, 60), body=(-120, -70),
            flagstaff=(-96, -40), yoke=(100, -56), reins=(110, -70), goad=(104, -50))
ORDER = shapes.CHARIOT_ORDER
EXPLODE = 0.95
FAR = dict(spokes=1.9)          # parts that must travel further to stand clear
CENTER = np.array([0.0, 0.42, 0.75])

VERSE = "Just as, when the parts are assembled,\nthe word \u201cchariot\u201d is used,\nso, when the heaps are present,\nwe speak, by convention, of \u201ca being\u201d."
VERSE_BY = 'The nun Vajir\u0101 \u00b7 Sa\u1e43yutta Nik\u0101ya 5.10 \u00b7 from the Pali'

_C = {}


def _init():
    ch = shapes.chariot(density=2.2)
    for name, p in ch.items():
        n = len(p['P'])
        p['tw'] = 0.5 + 1.0 * rand(n, 40 + len(name)) ** 2
    _C['ch'] = ch
    P, N = shapes.figure(42000, seed=7)
    _C['fig'] = (P, N)
    _C['name'] = ui.MoteText('Nāgasena', n=15000, style='title', size=132, cx=1330, cy=250, seed=8)
    rng = np.random.default_rng(77)
    g = np.stack([(rng.random(7000) * 2 - 1) * 7.0, np.full(7000, -0.55), (rng.random(7000) * 2 - 1) * 9.0], 1)
    _C['ground'] = g
    return _C


def _times(ctx):
    c = {}
    c['name'] = ctx.cue('ch.name', 9.0)
    c['onlyname'] = ctx.cue('ch.onlyname', 15.0)
    c['howcome'] = ctx.cue('ch.howcome', 26.0)
    c['parts'] = ctx.cue('ch.parts', 31.0)
    c['apart'] = ctx.cue('ch.apart', 46.0)
    c['nochariot'] = ctx.cue('ch.nochariot', 51.0)
    c['word'] = ctx.cue('ch.word', 58.0)
    c['verse'] = ctx.cue('ch.verse', 68.0)
    c['verse_end'] = ctx.cue('ch.verse_end', 84.0)
    c['carries'] = ctx.cue('ch.carries', 92.0)
    # when each part is named
    named = {k: ctx.cue('ch.' + k) for k in ORDER if ctx.has('ch.' + k)}
    if 'wheels' in named:                 # the spokes go with the wheels (the Pali list has no spokes)
        named.setdefault('spokes', named['wheels'] + 0.15)
    rest = [k for k in ORDER if k not in named]
    if named:
        last = max(named.values())
        first = min(named.values())
    else:
        first = last = c['parts']
    # parts never named aloud leave quietly, spaced between the last named part and "apart"
    a = last + 1.2 if named else c['parts']
    b = max(a + 0.4 * len(rest), c['apart'] - 1.0)
    for i, k in enumerate(rest):
        named[k] = a + (b - a) * (i / max(1, len(rest) - (0 if named else 1)))
    c['part'] = named
    c['first'] = first
    return c


def _figures(fr, cam, t, c, gain):
    """King (left) and monk (right), facing each other. Same dust."""
    P, N = _C['fig']
    t_out = c['howcome'] - 1.0
    for side, seed in ((-1.0, 3), (1.0, 4)):
        ang = side * -math.pi / 2          # face the other
        Pr = core.rot_y(P, ang) * 1.05
        Nr = core.rot_y(N, ang)
        Pr = Pr + np.array([side * 1.25, -0.55, 0.6])
        Q, k, e = motion.gather(Pr, t, 0.3, 5.0, t_out, t_out + 5.0, seed=seed, spread=1.6,
                                lift=(-side * 0.5, 0.25, 0.3))
        L = shapes.lit(Nr, cam.pos, Pr, key=(-0.3 * side, 0.8, 0.7))
        Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=seed) * 0.006
        col = Pal.ember if side < 0 else Pal.gold
        fr.points(cam, Q, col, energy=0.34 * L * e * gain * motion.shimmer(len(Q), t, seed), px=0.55)


def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _times(ctx)
    ch = C['ch']

    # ---- how far apart the parts stand (0 whole, 1 exploded)
    t_re = c['word']
    whole_again = float(ramp(t, t_re, t_re + 6.0))
    roll_t = max(0.0, t - c['carries'])
    roll = 0.5 * roll_t * float(ramp(t, c['carries'], c['carries'] + 4.0))   # distance travelled
    theta = roll / 0.55

    # ---- camera: slow orbit, a little wider while the parts are apart
    apartness = float(ramp(t, c['first'], c['apart'])) * (1.0 - whole_again)
    verse = float(pulse(t, c['verse'] - 1.5, c['verse_end'] + 1.0, 3.0, 3.0))
    yaw = -0.86 + 0.0042 * t
    talk = 1.0 - float(ramp(t, c['howcome'] - 2.0, c['howcome'] + 4.0))
    dist = 7.3 + 1.7 * apartness + 1.2 * verse - 2.3 * talk
    tgt = CENTER + np.array([0.0, 0.15 * apartness - 0.95 * verse + 0.05 * talk, -0.1 * talk])
    cam = Camera(pos=orbit(tgt, dist, yaw, 0.15), target=tgt, fov=30, aperture=0.018)

    # ---- the two who are talking
    if t < c['howcome'] + 5.0:
        _figures(fr, cam, t, c, 1.0)
    C['name'].draw(fr, t, c['name'] - 0.5, c['name'] + 3.2, c['onlyname'] + 1.0, c['howcome'] + 1.0,
                   color=Pal.bone, energy=0.5)

    # ---- the chariot
    t_in = c['howcome'] - 0.5
    t_formed = c['howcome'] + 5.0
    if t > t_in:
        # ground: a road of faint dust that slides back as the chariot rolls
        g = C['ground'].copy()
        g[:, 2] = (g[:, 2] - roll + 9.0) % 18.0 - 9.0
        gk = float(ramp(t, t_in + 2.0, t_formed + 2.0)) * (1.0 - 0.75 * apartness)
        fall = np.exp(-(g[:, 0] ** 2 + (g[:, 2] - 0.8) ** 2) / 22.0)
        fr.points(cam, g, Pal.ember, energy=1.6 * gk * fall, px=0.7)

        seek_pts = [(t_in, np.array([1.25, 0.45, 0.6]))]
        for name in ORDER:
            p = ch[name]
            tp = c['part'][name]
            out = float(ramp(t, tp - 0.2, tp + 2.6)) * (1.0 - whole_again)
            hot = float(pulse(t, tp - 0.3, tp + 3.0, 0.5, 1.6))
            P = p['P']
            if name in ('wheels', 'spokes') and theta:
                P = motion.spin_x(P, (0.0, 0.0, 0.0), theta)
            Q, k, e = motion.gather(P, t, t_in, t_formed, seed=20 + ORDER.index(name), spread=2.0)
            Q = Q + p['out'] * (out * EXPLODE * FAR.get(name, 1.0))
            Q = Q + flow(Q * 3.0, t, speed=0.4, octaves=2, seed=1.0) * 0.006
            others_hot = max(float(pulse(t, c['part'][o] - 0.3, c['part'][o] + 3.0, 0.5, 1.6))
                             for o in ORDER if o != name)
            level = 0.5 * (1.0 + 1.5 * hot) * (1.0 - 0.45 * others_hot * (1.0 - hot))
            level *= 1.0 - 0.55 * verse
            col = mix(Pal.gold, Pal.bone, 0.6 * hot)
            fr.points(cam, Q, col, energy=level * p['tw'] * e, px=0.55)
            # label, pinned to the part while it stands apart
            a = p['anchor'] + p['out'] * (out * EXPLODE * FAR.get(name, 1.0))
            if name != 'spokes':
                ui.label3d(fr, cam, t, LABELS[name], a, tp + 0.5, t_re + 1.5, offset=OFFS[name], size=28)
            seek_pts.append((tp + 0.3, p['anchor'] + p['out'] * EXPLODE * FAR.get(name, 1.0) * 0.9))

        # ---- the single mote goes looking: each part, then the empty middle
        mid = CENTER + np.array([0.0, 0.1, -0.2])
        seek_pts.sort(key=lambda q: q[0])
        seek_pts.append((c['apart'] + 1.2, mid))
        path = motion.Path(seek_pts, glide=1.3, wobble=0.015)
        ts = c['apart'] + 1.2

        def seek(tt):
            q = path(tt)
            if tt > ts:      # circle the place where a chariot ought to be
                r = 0.34 * float(smooth((tt - ts) / 2.0))
                a = (tt - ts) * 1.15
                q = q + r * np.array([math.cos(a), 0.55 * math.sin(a * 1.31), math.sin(a)])
            return q
        sg = float(pulse(t, c['first'] - 1.5, t_re + 1.0, 1.5, 2.5))
        motion.draw_seeker(fr, cam, seek, t, Pal.bone, energy=70.0, px=2.6, gain=sg)

        # ---- one word for the whole
        tw0 = t_re + 5.0
        tw1 = c['verse'] - 1.0 if c['verse'] - 1.0 > tw0 + 3.0 else tw0 + 6.0
        kw = float(pulse(t, tw0, tw1, 1.5, 1.5))
        if kw > 0:
            sx, sy, z, kk = cam.project(np.array([[-1.0, -0.55, 0.9], [1.0, -0.55, 0.9], [0.0, -0.55, 0.9]]))
            y = float(np.nanmax(sy)) + 74
            x0, x1 = 960 - 330, 960 + 330
            xs = np.linspace(x0, x1, 500)
            fr.points2d(xs, np.full_like(xs, y - 36), ui.LABEL_COL, energy=0.14 * kw, px=0.6)
            for xe in (x0, x1):
                ys = np.linspace(y - 46, y - 36, 30)
                fr.points2d(np.full_like(ys, xe), ys, ui.LABEL_COL, energy=0.14 * kw, px=0.6)
            ui.label(fr, t, 'chariot', 960, y, tw0, tw1, size=34, fade=1.5)

        # ---- the verse
        ui.quote(fr, t, VERSE, c['verse'], c['verse_end'], cy=770, size=54, stagger=2.6,
                 attribution=VERSE_BY, fade_out=2.0)

    return dict(dust=1.0)
