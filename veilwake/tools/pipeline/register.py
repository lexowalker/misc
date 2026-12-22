"""Adds or refreshes single models in game/assets/manifest.json without a full rebuild (tools/manifest.mjs does everything, packs included).
python register.py name...   A model the manifest does not list counts as missing in the game."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from glb import Reader
A = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../game/assets')); f = f'{A}/manifest.json'; new = {}
for n in sys.argv[1:]:
    for s in ('', '_l', '_s'):
        p = f'{A}/models/{n}{s}.glb'
        if os.path.exists(p): j = Reader(p).j; new[n + s] = {'bytes': os.path.getsize(p), 'tris': sum(j['accessors'][q['indices']]['count'] // 3 for m in j['meshes'] for q in m['primitives'])}
m = json.load(open(f)); m['models'].update(new); t = f + '.tmp'; json.dump(m, open(t, 'w'), separators=(',', ':')); os.replace(t, f); print('manifest:', ', '.join(new))
