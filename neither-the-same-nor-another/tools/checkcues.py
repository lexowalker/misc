"""Compare the cue names the scenes and score ask for with the cue names the script defines.

    python3 -m tools.checkcues

A cue a scene asks for but the script does not define falls back to the
scene's built-in default time, which will not match the narration.
"""
import glob
import json
import os
import re

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))


def defined():
    with open(os.path.join(ROOT, 'script', 'script.json')) as f:
        sc = json.load(f)
    out = {}
    for s in sc['scenes']:
        for it in s['items']:
            for k in it.get('cues', {}):
                out[k] = s['id']
            if 'mark' in it:
                out[it['mark']] = s['id']
    return out


def asked(path):
    src = open(path).read()
    names = set(re.findall(r"""['"]([a-z]{2}\.[A-Za-z0-9_]+)['"]""", src))
    dyn = set(re.findall(r"""['"]([a-z]{2}\.)['"]\s*\+""", src))
    return names, dyn


def main():
    d = defined()
    files = sorted(glob.glob(os.path.join(ROOT, 'scenes', 's0*.py'))) + [os.path.join(ROOT, 'audio', 'score.py')]
    used = set()
    for p in files:
        names, dyn = asked(p)
        used |= names
        missing = sorted(n for n in names if n not in d)
        print('%-22s asks for %2d cues%s%s' % (os.path.basename(p), len(names),
              ', builds names from %s' % sorted(dyn) if dyn else '',
              '' if not missing else '\n    NOT DEFINED: ' + ' '.join(missing)))
    extra = sorted(k for k in d if k not in used)
    print('defined but never asked for by name: ' + (' '.join(extra) or 'none'))


if __name__ == '__main__':
    main()
