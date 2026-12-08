"""List what is spoken, and which cues fire, in one scene.

    python3 -m tools.cues s04_chariot
    python3 -m tools.cues s04_chariot --words     # every spoken word too

One line per narration clip and per cue, in order: time inside the scene, time in the
film, then the clip text or the cue name. With --words, each word follows with the time
it begins and ends. Use it to check picture against voice.
"""
import json
import os
import sys

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))


def main(argv):
    words = '--words' in argv
    argv = [a for a in argv if a != '--words']
    tl = json.load(open(os.path.join(ROOT, 'script', 'timeline.json'), encoding='utf-8'))
    sc = json.load(open(os.path.join(ROOT, 'script', 'script.json'), encoding='utf-8'))
    text = {}
    for s in sc['scenes']:
        for it in s['items']:
            if 'clip' in it:
                text[it['clip']] = it['text']
    want = argv[0] if argv else None
    for s in tl['scenes']:
        if want and s['id'] != want:
            continue
        a, b = s['start'], s['end']
        print('%s  %.2f -> %.2f  (%.2f s)' % (s['id'], a, b, b - a))
        rows = []
        for v in tl['vo']:
            if v['scene'] == s['id']:
                rows.append((v['start'], 0, '%s  "%s"  (%.2f s%s)' % (
                    v['clip'], text.get(v['clip'], ''), v['dur'], '' if v.get('real', True) else ', estimated')))
                wf = os.path.join(ROOT, 'audio', 'vo', v['clip'] + '.words.json')
                if words and os.path.exists(wf):
                    for w in json.load(open(wf, encoding='utf-8'))['words']:
                        rows.append((v['start'] + w['t0'], 2, '        %-16s to %7.2f' % (w['w'], v['start'] + w['t1'] - a)))
        for k, t in tl['cues'].items():
            if a - 1e-6 <= t <= b + 1e-6 and (s is tl['scenes'][-1] or t < b - 1e-6 or k.endswith('end')):
                rows.append((t, 1, '    cue %s' % k))
        for t, _, line in sorted(rows):
            print('%8.2f %8.2f  %s' % (t - a, t, line))
        print()


if __name__ == '__main__':
    main(sys.argv[1:])
