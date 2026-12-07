"""Timeline, scene registry and command line.

A scene is a module in scenes/ with

    def render(fr, t, T, ctx): ...

fr   engine.core.Frame to draw into (HDR, additive light)
t    seconds since the scene's start (can run slightly negative or past T
     while the scene cross-dissolves with its neighbours)
T    the scene's nominal duration in seconds
ctx  Ctx: ctx.cue(name) -> scene-local time of a named narration cue,
     ctx.S output scale, ctx.tg global time, ctx.gain dissolve weight 0..1

Scenes are pure functions of t: any frame can be rendered on its own, so the
film renders in parallel and any moment can be previewed.

    python3 -m engine.film info
    python3 -m engine.film still 123.4 out.png [--scale 0.5]
    python3 -m engine.film sheet s04_chariot out.png [--n 8] [--scale 0.25]
    python3 -m engine.film render F0 F1 out.mp4 [--scale 1]

Working on one scene without touching the shared timeline:

    python3 -m engine.film solo s04_chariot 100 out.png [--n 12] [--cols 4] [--scale 0.33]
                                [--from 20 --to 40] [--at 3.5,10,22] [--cues cues.json]
    python3 -m engine.film solostill s04_chariot 100 36.5 out.png [--scale 1] [--cues cues.json]

`solo` renders a contact sheet of that scene alone, as if it were a film of the
given duration (seconds). --cues points to a JSON object {cue_name: seconds}
to test the scene against other narration timings.
"""
import importlib
import json
import os
import subprocess
import sys
import numpy as np
import cv2

from . import core
from .core import Frame, Camera, FPS

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
TIMELINE = os.path.join(ROOT, 'script', 'timeline.json')

_TL = None
_MODS = {}


def timeline():
    global _TL
    if _TL is None:
        with open(TIMELINE) as f:
            _TL = json.load(f)
    return _TL


def scene_module(sid):
    m = _MODS.get(sid)
    if m is None:
        m = importlib.import_module('scenes.' + sid)
        _MODS[sid] = m
    return m


class Ctx:
    def __init__(self, scene, tg, S, gain, tl):
        self.scene = scene
        self.tg = tg
        self.S = S
        self.gain = gain
        self._tl = tl
        self.start = scene['start']
        self.T = scene['end'] - scene['start']

    def cue(self, name, default=None):
        """Scene-local time (seconds) of a named cue from the timeline."""
        c = self._tl.get('cues', {})
        if name in c:
            return c[name] - self.start
        if default is not None:
            return default
        raise KeyError('no cue named %r' % name)

    def has(self, name):
        return name in self._tl.get('cues', {})


# --------------------------------------------------------------------------
# ambient dust: one field of motes present for the whole film
# --------------------------------------------------------------------------
_DUST = {}


def ambient_dust(fr, tg, gain=1.0):
    """Sparse, slow, mostly out of focus. It should be felt more than seen."""
    n = 1500
    d = _DUST.get(n)
    if d is None:
        rng = np.random.default_rng(99)
        d = dict(P=(rng.random((n, 3)) * 2 - 1) * np.array([15.0, 9.0, 14.0]),
                 ph=rng.random(n) * 6.283, br=rng.random(n) ** 4.0, cool=rng.random(n))
        _DUST[n] = d
    P = d['P'].copy()
    P[:, 0] += tg * 0.035
    P[:, 1] += tg * 0.012
    P[:, 0] = (P[:, 0] + 15.0) % 30.0 - 15.0
    P[:, 1] = (P[:, 1] + 9.0) % 18.0 - 9.0
    P = P + core.flow(P, tg, freq=0.32, speed=0.11, octaves=2, seed=5.0) * 0.8
    cam = Camera(pos=(0, 0, 16.5), target=(0, 0, 0), fov=38, focus=9.0, aperture=0.16)
    tw = 0.5 + 0.5 * np.sin(tg * 0.4 + d['ph'])
    k = (d['cool'] * 0.5)[:, None]
    col = core.Pal.gold[None, :] * (1 - k) + core.Pal.dusk[None, :] * k
    fr.points(cam, P, col, energy=(0.25 + 3.0 * d['br']) * tw * gain * 1.1, px=0.6, kind=1, max_px=26.0)


# --------------------------------------------------------------------------
# frame assembly
# --------------------------------------------------------------------------
def active_scenes(tg, tl):
    out = []
    sc = tl['scenes']
    for i, s in enumerate(sc):
        xi = s.get('xin', 1.5)
        xo = s.get('xout', 1.5)
        a = s['start'] - (xi / 2 if i > 0 else 0)
        b = s['end'] + (xo / 2 if i < len(sc) - 1 else 0)
        if a <= tg < b:
            g = 1.0
            if i > 0 and xi > 0:
                g *= float(core.smooth((tg - a) / xi))
            if i < len(sc) - 1 and xo > 0:
                g *= float(core.smooth((b - tg) / xo))
            out.append((s, g))
    return out


def render_frame(frame_index, scale=1.0, tl=None, only=None):
    tl = tl or timeline()
    tg = frame_index / FPS
    fr = Frame(scale)
    opts = dict(exposure=1.0, bloom=0.55, dust=1.0, fade=1.0)
    acts = active_scenes(tg, tl)
    for s, g in acts:
        if only and s['id'] != only:
            continue
        mod = scene_module(s['id'])
        ctx = Ctx(s, tg, scale, g, tl)
        if len(acts) > 1 or g < 0.999:
            sub = Frame(scale)
            r = mod.render(sub, tg - s['start'], s['end'] - s['start'], ctx)
            fr.buf += sub.buf * np.float32(g)
        else:
            r = mod.render(fr, tg - s['start'], s['end'] - s['start'], ctx)
        if isinstance(r, dict):
            for k, v in r.items():
                if k in ('exposure', 'bloom', 'dust', 'fade'):
                    opts[k] = opts[k] * (1 - g) + v * g if len(acts) > 1 else v
    if opts['dust'] > 0:
        ambient_dust(fr, tg, opts['dust'])
    D = tl['duration']
    fade = float(core.smooth(tg / 2.0) * core.smooth((D - tg) / 3.5)) * opts['fade']
    return fr.finish(frame_index, exposure=opts['exposure'], bloom=opts['bloom'], fade=fade)


def save_png(path, rgb):
    cv2.imwrite(path, cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR))


def contact_sheet(times, path, scale=0.25, cols=4, label=True, only=None):
    tiles = []
    for t in times:
        img = render_frame(int(round(t * FPS)), scale=scale, only=only)
        if label:
            cv2.putText(img, '%.1fs' % t, (8, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (150, 150, 150), 1, cv2.LINE_AA)
        tiles.append(img)
    h, w = tiles[0].shape[:2]
    rows = (len(tiles) + cols - 1) // cols
    sheet = np.zeros((rows * h + (rows - 1) * 4, cols * w + (cols - 1) * 4, 3), dtype=np.uint8) + 40
    for i, im in enumerate(tiles):
        r, c = divmod(i, cols)
        sheet[r * (h + 4):r * (h + 4) + h, c * (w + 4):c * (w + 4) + w] = im
    save_png(path, sheet)


def render_range(f0, f1, out, scale=1.0, crf=24, preset='medium'):
    # crf 24 / medium: the grain is kept at about 5 Mb/s; crf 17 / slow costs 60 Mb/s and three times the time
    w, h = int(round(core.DW * scale)), int(round(core.DH * scale))
    cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24',
           '-s', '%dx%d' % (w, h), '-r', str(FPS), '-i', '-',
           '-c:v', 'libx264', '-preset', preset, '-crf', str(crf), '-pix_fmt', 'yuv420p',
           '-threads', os.environ.get('X264_THREADS', '0'),
           '-x264-params', 'aq-mode=3:aq-strength=0.9:deblock=-1,-1:keyint=60:min-keyint=60:scenecut=0',
           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
           '-movflags', '+faststart', out]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    import time
    t0 = time.time()
    for f in range(f0, f1):
        img = render_frame(f, scale=scale)
        p.stdin.write(img.tobytes())
        if (f - f0) % 60 == 0:
            el = time.time() - t0
            sys.stderr.write('[%s] frame %d/%d  %.2f s/frame\n' % (os.path.basename(out), f, f1, el / max(1, f - f0)))
            sys.stderr.flush()
    p.stdin.close()
    p.wait()


def _solo_timeline(sid, dur, argv):
    global _TL
    cues = {}
    if '--cues' in argv:
        with open(argv[argv.index('--cues') + 1]) as f:
            cues = json.load(f)
    _TL = {'fps': FPS, 'duration': dur, 'scenes': [{'id': sid, 'start': 0.0, 'end': dur}], 'cues': cues}
    return _TL


def main(argv):
    sys.path.insert(0, ROOT)
    cmd = argv[0]
    scale = 1.0
    if '--scale' in argv:
        scale = float(argv[argv.index('--scale') + 1])
    if cmd == 'info':
        tl = timeline()
        for s in tl['scenes']:
            print('%-22s %7.2f -> %7.2f  (%.1fs)' % (s['id'], s['start'], s['end'], s['end'] - s['start']))
        print('duration %.2f s, %d frames' % (tl['duration'], int(round(tl['duration'] * FPS))))
    elif cmd == 'still':
        t = float(argv[1])
        only = argv[argv.index('--only') + 1] if '--only' in argv else None
        save_png(argv[2], render_frame(int(round(t * FPS)), scale=scale, only=only))
    elif cmd == 'sheet':
        sid = argv[1]
        n = int(argv[argv.index('--n') + 1]) if '--n' in argv else 8
        cols = int(argv[argv.index('--cols') + 1]) if '--cols' in argv else 4
        if '--scale' not in argv:
            scale = 0.25
        tl = timeline()
        if sid == 'all':
            a, b = 0.0, tl['duration']
        elif ':' in sid:
            a, b = [float(x) for x in sid.split(':')]
        else:
            s = [x for x in tl['scenes'] if x['id'] == sid][0]
            a, b = s['start'], s['end']
        times = [a + (b - a) * (i + 0.5) / n for i in range(n)]
        contact_sheet(times, argv[2], scale=scale, cols=cols)
    elif cmd == 'solo':
        sid, dur = argv[1], float(argv[2])
        _solo_timeline(sid, dur, argv)
        n = int(argv[argv.index('--n') + 1]) if '--n' in argv else 12
        cols = int(argv[argv.index('--cols') + 1]) if '--cols' in argv else 4
        if '--scale' not in argv:
            scale = 0.33
        if '--at' in argv:
            times = [float(x) for x in argv[argv.index('--at') + 1].split(',')]
        else:
            a = float(argv[argv.index('--from') + 1]) if '--from' in argv else 0.0
            b = float(argv[argv.index('--to') + 1]) if '--to' in argv else dur
            times = [a + (b - a) * (i + 0.5) / n for i in range(n)]
        contact_sheet(times, argv[3], scale=scale, cols=cols)
    elif cmd == 'solostill':
        sid, dur, t = argv[1], float(argv[2]), float(argv[3])
        _solo_timeline(sid, dur, argv)
        save_png(argv[4], render_frame(int(round(t * FPS)), scale=scale))
    elif cmd == 'render':
        f0, f1 = int(argv[1]), int(argv[2])
        crf = int(argv[argv.index('--crf') + 1]) if '--crf' in argv else 24
        preset = argv[argv.index('--preset') + 1] if '--preset' in argv else 'medium'
        render_range(f0, f1, argv[3], scale=scale, crf=crf, preset=preset)
    else:
        print(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
