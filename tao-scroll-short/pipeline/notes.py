#!/usr/bin/env python3
"""Write EDIT.md: the cut list. Every piece of speech with its place in the source recording and in the film, the
cuts that are worth listening to, and every shot with its painting and the words spoken under it.

    python3 -I pipeline/notes.py

Reads film.json and timeline.json (run timeline.py first). The Met catalogue is used for the paintings' titles.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from credits import artist_line, catalogue, english
from render import resolve

TALKS = {"intro-ch1": "Tao Te Ching: Introduction & Reading of Chapter 1",
         "ch4-5": "Tao Te Ching Chaps 4 & 5: The Way is Unimpeded Harmony"}


def clock(t, places=2):
    return f"{int(t // 60)}:{t % 60:0{3 + places}.{places}f}"


def plain(text):
    """Caption source text -> the sentence as spoken, stumbles included."""
    words = [w.lstrip("*~") for w in text.replace(" / ", " ").replace(" | ", " ").split()]
    return " ".join(words)


def main():
    film = json.load(open(os.path.join(ROOT, "film.json")))
    tl = json.load(open(os.path.join(ROOT, "timeline.json")))
    at = {p["id"]: p for p in tl["pieces"]}
    out = [f"# Cut list: {film['title']}", "",
           f"{len(film['pieces'])} pieces of speech, {sum(p['dur'] for p in tl['pieces']):.1f} s; "
           f"film {clock(tl['total'], 1)} ({tl['total']:.2f} s) with the end card. "
           "Times in the source columns are minutes and seconds of the recordings named in `pipeline/fetch.py`. "
           "Words in the last column are his, as spoken, stumbles included; the captions hide the stumbles.", "",
           "## Speech", "",
           "| # | Piece | Recording | Source time | In the film | Room tone after | His words |", "|---|---|---|---|---|---|---|"]
    for n, p in enumerate(film["pieces"], 1):
        t = at[p["id"]]
        out.append(f"| {n} | `{p['id']}` | {p['src']} | {clock(p['in'])} to {clock(p['out'])} | "
                   f"{clock(t['t'], 1)} to {clock(t['t'] + t['dur'], 1)} | {p.get('gap', 0):.2f} s | {plain(p['text'])} |")
    out += ["", "Recordings: " + "; ".join(f"`{k}` is \"{v}\"" for k, v in TALKS.items()) + ".", ""]

    tight = [p for p in film["pieces"] if p.get("tight")]
    if tight:
        out += ["## Cuts to listen to", "",
                "Every other cut sits in a full pause. These are placed inside a run of speech, to leave out a stammer, "
                "and were set from the waveform, not by ear.", "",
                "| Piece | In the film | Why the cut is where it is |", "|---|---|---|"]
        for p in tight:
            t = at[p["id"]]
            out.append(f"| `{p['id']}` | {clock(t['t'], 1)} to {clock(t['t'] + t['dur'], 1)} | {p['tight'][0].upper() + p['tight'][1:]} |")
        out.append("")

    shots = sorted(film["shots"], key=lambda s: resolve(s["start"], tl))
    cat = catalogue({s["object"] for s in shots})
    starts = [0.0] + [resolve(s["start"], tl) for s in shots[1:]] + [tl["program"]]
    out += ["## Picture", "",
            "| # | Shot | From | Painting (Met object, image file) | Words under it |", "|---|---|---|---|---|"]
    for n, s in enumerate(shots):
        a, b = starts[n], starts[n + 1]
        said = " ".join(w["w"] for c in tl["captions"] for w in c["words"] if a <= w["on"] < b)
        r = cat[s["object"]]
        artist = artist_line(r, bio=False)
        out.append(f"| {n + 1} | `{s['id']}` | {clock(a, 1)} | {english(r['title'])}, {artist} ({s['object']}, image {s['image']}) | {said} |")
    half = film.get("endcard", {}).get("xfade", 1.6) / 2          # the same key and default as render.py
    out += ["", f"End card: dissolves in from {clock(tl['program'] - half, 1)} and is fully up from "
                 f"{clock(tl['program'] + half, 1)}.", ""]
    if film.get("moon"):
        out += ["The round window with Dr. Arredondo is open " + " and ".join(
            f"{clock(max(0.0, resolve(m['on'], tl)), 1)} to {clock(resolve(m['off'], tl), 1)}" for m in film["moon"]) + ".", ""]
    if film.get("tags"):
        out += ["The reading line is shown " + "; ".join(
            f"{clock(resolve(g['on'], tl), 1)} to {clock(resolve(g['off'], tl), 1)} (\"{g['text']}\")" for g in film["tags"]) + ".", ""]
    open(os.path.join(ROOT, "EDIT.md"), "w").write("\n".join(out))
    print("wrote EDIT.md:", len(film["pieces"]), "pieces,", len(shots), "shots")


if __name__ == "__main__":
    main()
