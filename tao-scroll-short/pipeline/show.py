"""Print the words of a source between two times, with pauses marked, to place cuts in real pauses.

  python3 -I pipeline/show.py <source_key> <start_s> <end_s>

Each line is a run of words; a new line starts wherever the gap before a word is 0.25 s or more, and shows
[word start time | gap before it]. Times are source seconds. End times of words are approximate (the recogniser
reports onsets precisely; trust the onsets and the gaps, and leave ~0.15 s after the last word of a segment).
"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
key, a, b = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
ws = json.load(open(os.path.join(ROOT, ".work", "src", key, "words.json")))
sel = [(i, w) for i, w in enumerate(ws) if a <= w["s"] < b]
line, last_e = [], None
for i, w in sel:
    gap = w["s"] - ws[i - 1]["e"] if i else 0.0
    if line and gap >= 0.25:
        print(" ".join(line))
        line = []
    if not line:
        line.append(f"[{w['s']:8.2f} | gap {gap:4.2f}]")
    line.append(w["w"])
if line:
    print(" ".join(line))
