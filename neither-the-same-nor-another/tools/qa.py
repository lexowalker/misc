"""Look at the rendered film the way a viewer gets it: frames taken from the MP4, with the words being spoken.

    python3 -m tools.qa sheets <film.mp4> <outdir> [--every 1.0] [--scene s04_chariot]
    python3 -m tools.qa frame  <film.mp4> <seconds> <out.jpg> [--width 1920]
    python3 -m tools.qa tech   <film.mp4>

`sheets` writes contact sheets (twelve frames each) named <scene>_<nn>.jpg. Under every
frame: the scene, the time inside the scene, the time in the film, and the caption on at
that moment. `frame` saves one exact frame. `tech` prints the facts of the file: streams,
length, loudness, black or frozen stretches, and jumps in brightness.
"""
import json
import os
import re
import subprocess
import sys
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
FONT = os.path.join(ROOT, 'assets', 'fonts', 'Inter-Regular.otf')
TW, TH, BAND = 512, 288, 52
COLS, ROWS = 3, 4


def timeline():
    with open(os.path.join(ROOT, 'script', 'timeline.json'), encoding='utf-8') as f:
        return json.load(f)


def captions():
    out = []
    path = os.path.join(ROOT, 'captions.srt')
    if not os.path.exists(path):
        return out
    blocks = re.split(r'\n\s*\n', open(path, encoding='utf-8').read().strip())
    for b in blocks:
        lines = b.strip().split('\n')
        if len(lines) < 3 or '-->' not in lines[1]:
            continue
        a, z = [s.strip() for s in lines[1].split('-->')]

        def sec(s):
            h, m, r = s.split(':')
            return int(h) * 3600 + int(m) * 60 + float(r.replace(',', '.'))
        out.append((sec(a), sec(z), ' '.join(lines[2:])))
    return out


def caption_at(caps, t):
    for a, z, text in caps:
        if a - 0.05 <= t <= z + 0.05:
            return text
    return ''


def grab(mp4, t, width=TW):
    """One frame at time t (seconds), as an RGB array."""
    p = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.3f' % max(0.0, t), '-i', mp4, '-frames:v', '1',
                        '-vf', 'scale=%d:-2' % width, '-f', 'image2pipe', '-vcodec', 'png', '-'],
                       stdout=subprocess.PIPE, check=True)
    img = cv2.imdecode(np.frombuffer(p.stdout, np.uint8), cv2.IMREAD_COLOR)
    return cv2.cvtColor(img, cv2.COLOR_BGR2RGB)


def sheets(mp4, outdir, every=1.0, only=None):
    tl = timeline()
    caps = captions()
    os.makedirs(outdir, exist_ok=True)
    f1 = ImageFont.truetype(FONT, 13)
    f2 = ImageFont.truetype(FONT, 14)
    made = []
    for s in tl['scenes']:
        if only and s['id'] != only:
            continue
        times = list(np.arange(s['start'] + every * 0.5, s['end'], every))
        per = COLS * ROWS
        for k in range(0, len(times), per):
            chunk = times[k:k + per]
            sheet = Image.new('RGB', (COLS * TW, ROWS * (TH + BAND)), (18, 18, 18))
            d = ImageDraw.Draw(sheet)
            for i, t in enumerate(chunk):
                x, y = (i % COLS) * TW, (i // COLS) * (TH + BAND)
                fr = cv2.resize(grab(mp4, t), (TW, TH), interpolation=cv2.INTER_AREA)
                sheet.paste(Image.fromarray(fr), (x, y))
                d.text((x + 6, y + TH + 4), '%s  +%.1f s   film %d:%04.1f' % (s['id'], t - s['start'], int(t // 60), t % 60),
                       font=f1, fill=(150, 150, 150))
                cap = caption_at(caps, t)
                if len(cap) > 74:
                    cap = cap[:73] + '…'
                d.text((x + 6, y + TH + 24), cap or '(no voice)', font=f2, fill=(235, 225, 200) if cap else (90, 90, 90))
            name = os.path.join(outdir, '%s_%02d.jpg' % (s['id'], k // per + 1))
            sheet.save(name, quality=88)
            made.append(name)
            print(name, '%.1f to %.1f' % (chunk[0], chunk[-1]))
    return made


def tech(mp4):
    r = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                        'format=duration,size,bit_rate:stream=index,codec_type,codec_name,width,height,r_frame_rate,pix_fmt,duration,nb_frames,sample_rate,channels',
                        '-of', 'json', mp4], stdout=subprocess.PIPE, text=True, check=True)
    info = json.loads(r.stdout)
    print('file: %.1f MB, %.2f s, %.0f kb/s' % (int(info['format']['size']) / 1e6, float(info['format']['duration']),
                                             int(info['format']['bit_rate']) / 1000))
    for st in info['streams']:
        print('  stream', {k: v for k, v in st.items() if k != 'index'})
    tl = timeline()
    print('timeline: %.2f s' % tl['duration'])
    # brightness of every frame at low size: black, frozen and jumping stretches
    w, h = 160, 90
    p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', mp4, '-vf', 'scale=%d:%d' % (w, h), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'],
                         stdout=subprocess.PIPE)
    mean, diff = [], []
    prev = None
    while True:
        buf = p.stdout.read(w * h)
        if len(buf) < w * h:
            break
        a = np.frombuffer(buf, np.uint8).astype(np.float32)
        mean.append(a.mean())
        diff.append(0.0 if prev is None else float(np.abs(a - prev).mean()))
        prev = a
    p.wait()
    mean, diff = np.array(mean), np.array(diff)
    fps = tl['fps']
    print('frames read: %d (%.2f s)' % (len(mean), len(mean) / fps))
    print('mean brightness 0..255: min %.2f  median %.2f  max %.2f' % (mean.min(), np.median(mean), mean.max()))

    def runs(mask, min_len):
        out, a = [], None
        for i, m in enumerate(list(mask) + [False]):
            if m and a is None:
                a = i
            if not m and a is not None:
                if i - a >= min_len:
                    out.append((a / fps, i / fps))
                a = None
        return out

    def scene_of(t):
        for s in tl['scenes']:
            if s['start'] <= t < s['end']:
                return '%s +%.1f' % (s['id'], t - s['start'])
        return 'end'
    print('nearly black for 1 s or more (mean under 1.0):')
    for a, b in runs(mean < 1.0, fps):
        print('   %.2f to %.2f  (%s)' % (a, b, scene_of(a)))
    print('frozen for 1.5 s or more (frame difference under 0.02):')
    for a, b in runs(diff < 0.02, int(fps * 1.5)):
        print('   %.2f to %.2f  (%s)' % (a, b, scene_of(a)))
    print('largest jumps between neighbouring frames (difference, brightness before -> after):')
    for i in np.argsort(-diff)[:15]:
        print('   %.2f  diff %.2f  %.2f -> %.2f  (%s)' % (i / fps, diff[i], mean[i - 1], mean[i], scene_of(i / fps)))
    step = np.abs(np.diff(mean))
    print('largest brightness steps:')
    for i in np.argsort(-step)[:10]:
        print('   %.2f  %.2f -> %.2f  (%s)' % ((i + 1) / fps, mean[i], mean[i + 1], scene_of((i + 1) / fps)))
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', mp4, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       stderr=subprocess.PIPE, text=True)
    tail = r.stderr[r.stderr.rfind('Summary:'):]
    print('sound:', ' '.join(tail.split()))


def main(argv):
    cmd = argv[0]
    if cmd == 'sheets':
        every = float(argv[argv.index('--every') + 1]) if '--every' in argv else 1.0
        only = argv[argv.index('--scene') + 1] if '--scene' in argv else None
        sheets(argv[1], argv[2], every=every, only=only)
    elif cmd == 'frame':
        width = int(argv[argv.index('--width') + 1]) if '--width' in argv else 1920
        img = grab(argv[1], float(argv[2]), width=width)
        cv2.imwrite(argv[3], cv2.cvtColor(img, cv2.COLOR_RGB2BGR), [cv2.IMWRITE_JPEG_QUALITY, 92])
        print(argv[3])
    elif cmd == 'tech':
        tech(argv[1])
    else:
        print(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
