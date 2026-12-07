"""Build the film's timeline from the script and the recorded narration.

    python3 -m tools.timeline build      -> script/timeline.json, build/vo.wav, captions.srt
    python3 -m tools.timeline show       print scenes, clips and cues

script/script.json:
  {"title": ..., "scenes": [
     {"id": "s01_nothing", "lead": 3.0, "tail": 2.0, "xin": 1.5, "xout": 1.5, "items": [
        {"clip": "c01", "text": "Begin with nothing.", "after": 1.4,
         "cues": {"no.begin": "@start", "no.name": "No name", "no.x": ">history"}},
        {"wait": 2.0},
        {"mark": "no.title"}
     ]}, ...]}

Inside a scene a cursor starts `lead` seconds after the scene start. A clip is
placed at the cursor and the cursor moves on by its length plus `after`.
`wait` moves the cursor; `mark` names the cursor's time as a cue.
A clip cue is "@start", "@end", a phrase from the clip (the moment its first
word begins) or ">phrase" (the moment its last word ends). "phrase#2" picks
the second occurrence. The scene ends `tail` seconds after the last item.
"""
import json
import os
import re
import sys
import numpy as np
import soundfile as sf
from . import vo

ROOT = vo.ROOT
FPS = 30


def _find(words, phrase, clip_id):
    occ = 1
    m = re.match(r'^(.*)#(\d+)$', phrase)
    if m:
        phrase, occ = m.group(1), int(m.group(2))
    toks = [p[0] for p in vo.words_of(phrase)]
    keys = [w['k'] for w in words]
    n = len(toks)
    hits = [i for i in range(len(keys) - n + 1) if keys[i:i + n] == toks]
    if len(hits) < occ:
        raise SystemExit('cue phrase %r not found in clip %s' % (phrase, clip_id))
    i = hits[occ - 1]
    return words[i]['t0'], words[i + n - 1]['t1']


def build(write=True):
    sc = vo.load_script()
    scenes, cues, placed, caps = [], {}, [], []
    t = 0.0
    for s in sc['scenes']:
        start = t
        cur = start + s.get('lead', 1.0)
        for it in s['items']:
            if 'wait' in it:
                cur += it['wait']
            elif 'mark' in it:
                cues[it['mark']] = round(cur, 3)
            elif 'clip' in it:
                cid = it['clip']
                wj = os.path.join(vo.VO_DIR, cid + '.words.json')
                wav = os.path.join(vo.VO_DIR, cid + '.wav')
                if os.path.exists(wj) and os.path.exists(wav):
                    with open(wj) as f:
                        wd = json.load(f)
                    dur, words, real = wd['duration'], wd['words'], True
                else:       # not recorded yet: estimate at a contemplative pace
                    toks = vo.words_of(it['text'])
                    dur = max(0.8, sum(0.135 + 0.047 * len(k) for k, _ in toks) + 0.32 * it['text'].count('.')
                              + 0.18 * it['text'].count(','))
                    acc, words = 0.0, []
                    tot = sum(len(k) + 1.5 for k, _ in toks)
                    for k, w in toks:
                        d = dur * (len(k) + 1.5) / tot
                        words.append(dict(w=w, k=k, t0=acc, t1=acc + d))
                        acc += d
                    real = False
                for name, spec in it.get('cues', {}).items():
                    if spec == '@start':
                        tc = 0.0
                    elif spec == '@end':
                        tc = dur
                    elif spec.startswith('>'):
                        tc = _find(words, spec[1:], cid)[1]
                    else:
                        tc = _find(words, spec, cid)[0]
                    cues[name] = round(cur + tc, 3)
                placed.append(dict(clip=cid, start=round(cur, 3), dur=round(dur, 3), scene=s['id'], real=real))
                caps.append((cur, it['text'], words))
                cur += dur + it.get('after', 0.6)
        end = cur + s.get('tail', 1.0)
        e = dict(id=s['id'], start=round(start, 3), end=round(end, 3))
        for k in ('xin', 'xout'):
            if k in s:
                e[k] = s[k]
        scenes.append(e)
        t = end
    # snap the total to a whole number of frames
    dur = np.ceil(t * FPS) / FPS
    scenes[-1]['end'] = float(dur)
    tl = dict(fps=FPS, duration=float(dur), title=sc.get('title', ''), scenes=scenes, cues=cues, vo=placed)
    if write:
        with open(os.path.join(ROOT, 'script', 'timeline.json'), 'w') as f:
            json.dump(tl, f, indent=1)
        write_vo(tl)
        write_srt(caps, os.path.join(ROOT, 'captions.srt'))
    return tl


def write_vo(tl):
    n = int(tl['duration'] * vo.SR) + vo.SR
    mix = np.zeros(n, dtype=np.float64)
    for p in tl['vo']:
        path = os.path.join(vo.VO_DIR, p['clip'] + '.wav')
        if not os.path.exists(path):
            continue
        x, sr = sf.read(path)
        i = int(p['start'] * vo.SR)
        mix[i:i + len(x)] += x[:max(0, n - i)]
    os.makedirs(os.path.join(ROOT, 'build'), exist_ok=True)
    sf.write(os.path.join(ROOT, 'build', 'vo.wav'), mix.astype(np.float32), vo.SR, subtype='PCM_24')


def _stamp(t):
    ms = int(round(t * 1000))
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return '%02d:%02d:%02d,%03d' % (h, m, s, ms)


def caption_chunks(text, words, max_chars=74):
    """Split a clip into caption-sized chunks at punctuation, with times."""
    disp = re.sub(r'\[[^\]]*\]', '', text)
    disp = re.sub(r'\s+', ' ', disp).strip()
    parts = re.findall(r'[^.?!;:,]+[.?!;:,]*["”’\')]*\s*', disp)
    chunks, cur = [], ''
    for p in parts:
        hard = cur and re.search(r'[.?!]["”’\')]*\s*$', cur)
        if cur and (len(cur) + len(p) > max_chars or (hard and len(cur) > 28)):
            chunks.append(cur.strip())
            cur = p
        else:
            cur += p
    if cur.strip():
        chunks.append(cur.strip())
    out, wi = [], 0
    for c in chunks:
        n = len(vo.words_of(c))
        if n == 0:
            continue
        a = words[min(wi, len(words) - 1)]['t0']
        b = words[min(wi + n - 1, len(words) - 1)]['t1']
        out.append((a, b, c))
        wi += n
    return out


def _two_lines(c, width=42):
    if len(c) <= width:
        return c
    ws = c.split(' ')
    best, bi = 1e9, 1
    for i in range(1, len(ws)):
        a, b = ' '.join(ws[:i]), ' '.join(ws[i:])
        score = abs(len(a) - len(b)) + (0 if re.search(r'[,.;:?!]$', ws[i - 1]) else 6)
        if score < best:
            best, bi = score, i
    return ' '.join(ws[:bi]) + '\n' + ' '.join(ws[bi:])


def write_srt(caps, path):
    rows = []
    for start, text, words in caps:
        for a, b, c in caption_chunks(text, words):
            rows.append([start + a, start + b + 0.35, c])
    for i in range(len(rows) - 1):
        rows[i][1] = min(max(rows[i][1], rows[i][0] + 1.0), rows[i + 1][0] - 0.04)
    with open(path, 'w') as f:
        for i, (a, b, c) in enumerate(rows):
            f.write('%d\n%s --> %s\n%s\n\n' % (i + 1, _stamp(a), _stamp(b), _two_lines(c)))


def main(argv):
    cmd = argv[0] if argv else 'show'
    if cmd == 'build':
        tl = build(True)
    else:
        tl = build(False)
    for s in tl['scenes']:
        print('%-14s %7.2f -> %7.2f  (%5.1fs)' % (s['id'], s['start'], s['end'], s['end'] - s['start']))
        for p in tl['vo']:
            if p['scene'] == s['id']:
                print('    %-8s at %7.2f  %5.2fs %s' % (p['clip'], p['start'], p['dur'], '' if p['real'] else '(estimated)'))
    print('duration %.2f s (%d:%02d), %d cues, %d clips' % (tl['duration'], tl['duration'] // 60, tl['duration'] % 60,
                                                           len(tl['cues']), len(tl['vo'])))


if __name__ == '__main__':
    main(sys.argv[1:])
