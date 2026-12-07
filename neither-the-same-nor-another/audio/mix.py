"""Final sound: narration over the score.

    python3 -m audio.mix            -> build/mix.wav  (48 kHz stereo, about -16 LUFS, true peak under -1.5 dB)

The music ducks a few decibels under the voice and opens in the silences."""
import json
import os
import subprocess
import sys
import numpy as np
import soundfile as sf
from . import synth as sy
from . import score
from .synth import SR

ROOT = score.ROOT
TARGET = -16.0


def lufs(x):
    import pyloudnorm as pyln
    return pyln.Meter(SR).integrated_loudness(x)


def gated_speech_lufs(vo):
    """Loudness of the narration counting only the stretches where it speaks."""
    env = sy.envelope(vo, 0.01, 0.2)
    on = env > env.max() * 0.03
    return lufs(vo[on])


def main(argv):
    with open(os.path.join(ROOT, 'script', 'timeline.json')) as f:
        tl = json.load(f)
    n = sy.secs(tl['duration'])
    music, S = score.render(tl)
    music = music[:n]
    vo_path = os.path.join(ROOT, 'build', 'vo.wav')
    vo = np.zeros(n)
    if os.path.exists(vo_path):
        v, sr = sf.read(vo_path)
        vo[:min(n, len(v))] = v[:n]
    has_vo = np.abs(vo).max() > 1e-4
    out = np.zeros((n, 2))
    if has_vo:
        # voice: forward and nearly dry, with a breath of room so it sits in the same space
        v = sy.highpass(vo, 70.0)
        vs = np.stack([v, v], 1)
        room = sy.reverb(vs, rt60=1.1, wet=0.05, dry=0.0, seed=9, bright=0.3, tail=False)
        voice = vs + room
        sp = gated_speech_lufs(v)
        voice *= 10 ** ((-17.0 - sp) / 20.0)                 # speech itself at -17 LUFS
        env = sy.envelope(v, attack=0.05, release=0.9)
        env = env / max(env.max(), 1e-9)
        duck = 1.0 - 0.5 * np.clip(env * 6.0, 0.0, 1.0)      # about -6 dB under speech
        k = sy.secs(0.25)
        duck = np.convolve(duck, np.ones(k) / k, mode='same')
        m_l = lufs(music)
        music = music * 10 ** ((-27.0 - m_l) / 20.0)          # bed level before ducking
        out = voice + music * duck[:, None]
    else:
        m_l = lufs(music)
        out = music * 10 ** ((-22.0 - m_l) / 20.0)
    l = lufs(out)
    out *= 10 ** ((TARGET - l) / 20.0)
    out = sy.soft_limit(out, ceiling=0.84)
    path = os.path.join(ROOT, 'build', 'mix.wav')
    sf.write(path, out.astype(np.float32), SR, subtype='PCM_24')
    print('mix %.1fs  integrated %.1f LUFS  peak %.3f  (voice: %s)' % (n / SR, lufs(out), np.abs(out).max(),
                                                                 'yes' if has_vo else 'none yet'))
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'],
                       stderr=subprocess.PIPE, text=True)
    tail = r.stderr[r.stderr.rfind('Summary:'):]
    print(' '.join(tail.split()))


if __name__ == '__main__':
    sys.path.insert(0, ROOT)
    main(sys.argv[1:])
