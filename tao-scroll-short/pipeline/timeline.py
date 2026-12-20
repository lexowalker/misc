#!/usr/bin/env python3
"""Turn film.json into timeline.json: where each piece of speech sits in the film and when each caption word appears.

    python3 -I pipeline/timeline.py

film.json lists the pieces of the two source recordings in film order:

    {"id": "empire", "src": "intro-ch1", "in": 1351.50, "out": 1362.30, "gap": 0.6,
     "text": "There was a time / when the social | and *political order ..."}

  in, out   cut points in seconds of the source recording; both must fall in a pause
  gap       seconds of room tone after the piece, before the next one starts
  gain_db   optional: a fixed level change for this one piece (for a line he says much more quietly than the rest)
  times     optional: {"word": seconds} or {"word#2": seconds}: a word's start set by hand, in source seconds
  tight     optional: why a cut that is not in a full pause was placed where it is (it is then listed, not flagged)
  not_spoken  optional: words the whole-talk transcript has here that the recogniser, run on the short stretch alone, does not hear
  misheard  optional: {"his word": "what the whole-talk transcript has instead"}, once other recognisers settle it
            (two more were run during the edit; they are not part of this repository)
  text      his words exactly as spoken, cut into caption phrases:
              " / "  starts a new caption          " | "  forces the line break inside a caption
              *word  the caption's one ochre word   ~word  spoken but not shown (a stumble, an "uh")

Every word is timed by forced alignment (PocketSphinx) against that piece of audio, at 10 ms resolution, and checked
against the recogniser's own word times from transcribe.py. The cut points are checked against the recording's level,
and the source ranges are compared with the ranges earlier Shorts already used (used.json).
"""
import ast
import difflib
import json
import os
import re
import sys
import wave

import numpy as np
from PIL import ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORK = os.path.join(ROOT, ".work")
FONT_SEMI = os.path.join(ROOT, "assets", "fonts", "EBGaramond-600.ttf")

# Words the aligner's dictionary lacks, in ARPAbet.
EXTRA = {
    "assimilates": "AH S IH M AH L EY T S",
    "daoism": "D AW IH Z AH M",
    "daoist": "D AW IH S T",
    "daoists": "D AW IH S T S",
    "taoists": "D AW IH S T S",
    "attunement": "AH T UW N M AH N T",
    "unexploited": "AH N IH K S P L OY T AH D",
    "arredondo's": "AA R EH D OW N D OW Z",
    "wits'": "W IH T S",
    "sages": "S EY JH IH Z",
    "inhumane": "IH N HH Y UW M EY N",
}
MIN_LAST_WORD, MIN_KEY_WORD, MIN_CAPTION = 0.18, 0.38, 0.6   # seconds on screen below which a caption is listed
WEAK_LINE_END = {"a", "an", "the", "of", "to", "and", "or", "in", "on", "at", "for", "with", "is", "it", "that", "as", "be", "but", "by", "from", "its", "this", "your", "our", "we", "you", "i", "can", "has", "have", "not", "so", "than"}


def norm(token):
    """A caption token as the list of plain spoken words it stands for."""
    t = token.lower().replace("’", "'").replace("—", " ").replace("–", " ").replace("-", " ")
    words = [re.sub(r"[^a-z0-9']", "", w).strip("'") for w in t.split()]
    return [w for w in words if w]


def parse_text(text):
    """-> list of captions; a caption is a list of tokens {text, key, hidden, line}."""
    captions = []
    for part in text.split(" / "):
        tokens, line = [], 0
        for raw in part.split():
            if raw == "|":
                line += 1
                continue
            hidden, key = raw.startswith("~"), raw.startswith("*")
            shown = raw.lstrip("~*")
            tokens.append({"text": shown, "key": key, "hidden": hidden, "line": line, "forced": "|" in part})
        if tokens:
            captions.append(tokens)
    return captions


class Source:
    def __init__(self, key):
        self.key = key
        d = os.path.join(WORK, "src", key)
        self.words = json.load(open(os.path.join(d, "words.json")))
        with wave.open(os.path.join(d, "audio16k.wav")) as w:
            assert w.getframerate() == 16000 and w.getnchannels() == 1 and w.getsampwidth() == 2
            self.pcm = np.frombuffer(w.readframes(w.getnframes()), np.int16)
        x = self.pcm.astype(np.float64) / 32768
        # Both recordings carry a strong rumble below 60 Hz that no phone reproduces. Measure the level without it
        # (the signal minus its own 12.5 ms moving average), so that "quiet" means quiet to the ear.
        k = 200
        c = np.cumsum(np.concatenate([[0.0], x]))
        hp = x.copy()
        hp[k // 2:k // 2 + len(x) - k + 1] -= (c[k:] - c[:-k]) / k
        n = len(hp) // 160
        self.rms = 20 * np.log10(np.sqrt((hp[:n * 160].reshape(n, 160) ** 2).mean(axis=1)) + 1e-7)  # 10 ms cells
        self.floor = float(np.percentile(self.rms, 10))      # room tone
        self.speech = float(np.percentile(self.rms, 90))     # ordinary speech level

    def level(self, t, half=0.02):
        a, b = max(0, int((t - half) * 100)), int((t + half) * 100) + 1
        return float(self.rms[a:b].max())

    def asr(self, t0, t1):
        return [w for w in self.words if t0 - 0.02 <= (w["s"] + w["e"]) / 2 <= t1 + 0.02]


_decoder = None


def decoder():
    global _decoder
    if _decoder is None:
        from pocketsphinx import Decoder
        _decoder = Decoder(samprate=16000, bestpath=False, loglevel="FATAL")
        for word, phones in EXTRA.items():
            if _decoder.lookup_word(word) is None:
                _decoder.add_word(word, phones, False)
    return _decoder


def force_align(src, t0, t1, spoken):
    """spoken: list of plain words. -> list of (start, end) source seconds, or None if the aligner gives up."""
    d = decoder()
    missing = sorted({w for w in spoken if d.lookup_word(w) is None})
    if missing:
        sys.exit(f"the aligner does not know: {', '.join(missing)}  (add them to EXTRA in pipeline/timeline.py)")
    pcm = src.pcm[int(t0 * 16000):int(t1 * 16000)].tobytes()
    try:
        d.set_align_text(" ".join(spoken))
        d.start_utt()
        d.process_raw(pcm, full_utt=True)
        d.end_utt()
        segs = [(s.word.split("(")[0], t0 + s.start_frame / 100, t0 + (s.end_frame + 1) / 100)
                for s in d.seg() if s.word not in ("<s>", "</s>", "<sil>", "(NULL)") and not s.word.startswith("[")]
    except Exception:
        return None
    if [s[0] for s in segs] != spoken:
        return None
    return [(a, b) for _, a, b in segs]


def asr_times(src, t0, t1, spoken):
    """Times for the spoken words from the recogniser's transcript, by matching the two word sequences."""
    heard = src.asr(t0, t1)
    clean = lambda w: re.sub(r"[^a-z0-9']", "", w["w"].lower()).strip("'")
    # the recogniser stamps phrase-final words late, sometimes past the out point: take the next word if it is the one
    if spoken and (not heard or clean(heard[-1]) != spoken[-1]):
        after = [w for w in src.words if (w["s"] + w["e"]) / 2 > t1 + 0.02 and w["s"] < t1 + 0.7]
        if after and clean(after[0]) == spoken[-1]:
            heard = heard + [after[0]]
    b = [clean(w) for w in heard]
    out = [None] * len(spoken)
    notes = []
    for op, i0, i1, j0, j1 in difflib.SequenceMatcher(a=spoken, b=b, autojunk=False).get_opcodes():
        if op == "equal" or (op == "replace" and i1 - i0 == j1 - j0):
            for k in range(i1 - i0):
                out[i0 + k] = (heard[j0 + k]["s"], heard[j0 + k]["e"])
            if op == "replace":
                notes.append((range(i0, i1), f"text {spoken[i0:i1]} / heard {b[j0:j1]}"))
        else:
            notes.append((range(i0, i1), f"text {spoken[i0:i1]} / heard {b[j0:j1]}"))
            if i1 > i0:
                a_t = heard[j0]["s"] if j0 < len(heard) and j1 > j0 else (heard[j0 - 1]["e"] if j0 else t0)
                b_t = heard[j1 - 1]["e"] if j1 > j0 else (heard[j0]["s"] if j0 < len(heard) else t1)
                step = (b_t - a_t) / (i1 - i0)
                for k in range(i1 - i0):
                    out[i0 + k] = (a_t + k * step, a_t + (k + 1) * step)
    return out, notes


_recogniser = None


def hear(src, t0, t1):
    """What the recogniser (Parakeet) hears in one clip, as plain words. Used to settle timing disputes."""
    global _recogniser
    if _recogniser is None:
        import sherpa_onnx
        model = os.path.join(WORK, "models", "parakeet", "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8")
        _recogniser = sherpa_onnx.OfflineRecognizer.from_transducer(
            encoder=os.path.join(model, "encoder.int8.onnx"), decoder=os.path.join(model, "decoder.int8.onnx"),
            joiner=os.path.join(model, "joiner.int8.onnx"), tokens=os.path.join(model, "tokens.txt"),
            num_threads=os.cpu_count(), sample_rate=16000, feature_dim=80, decoding_method="greedy_search",
            model_type="nemo_transducer")
    clip = src.pcm[int(t0 * 16000):int(t1 * 16000)].astype(np.float32) / 32768
    if len(clip) < 1600:
        return []
    st = _recogniser.create_stream()
    st.accept_waveform(16000, clip)
    _recogniser.decode_stream(st)
    return [w for w in (re.sub(r"[^a-z0-9']", "", t.lower()).strip("'") for t in st.result.text.split()) if w]


def close_listen(src, t0, t1, min_pause=0.22):
    """The recogniser run on each sounding stretch of a piece on its own. Heard this way it keeps the repeated
    words and false starts that it tidies away when it hears a whole talk, so the caption text can be checked
    against every word that is really in the audio."""
    thr = src.speech - 26.0
    i0, i1 = int(t0 * 100), int(t1 * 100)
    quiet = src.rms[i0:i1] < thr
    runs, start = [], 0
    for i in range(1, len(quiet) + 1):
        if i == len(quiet) or quiet[i] != quiet[start]:
            runs.append([bool(quiet[start]), start, i])
            start = i
    merged = []
    for q, a, b in runs:
        if q and (b - a) / 100 < min_pause:
            q = False
        if merged and merged[-1][0] == q:
            merged[-1][2] = b
        else:
            merged.append([q, a, b])
    heard = []
    for q, a, b in merged:
        if not q and (b - a) >= 6:
            heard += hear(src, max(t0, (i0 + a) / 100 - 0.08), min(t1, (i0 + b) / 100 + 0.08))
    return heard


def settle(src, t0, t1, spoken, i, early, late):
    """Two engines put word i at different times. Cut the audio between the two places and listen to each side:
    the word is where the recogniser hears it. -> "early", "late" or None."""
    if early[1] > late[0] - 0.02:
        return None  # the two places overlap; there is no clean cut between them
    a, b = int(early[1] * 100), max(int(late[0] * 100), int(early[1] * 100) + 1)
    split = (a + int(np.argmin(src.rms[a:b]))) / 100 + 0.005
    word = spoken[i]
    before = spoken[i - 1] if i else None
    after = spoken[i + 1] if i + 1 < len(spoken) else None
    votes = []
    right = hear(src, split, min(t1 + 0.3, split + 4.0))
    if right:
        if right[0] == word and word != after:
            votes.append("late")
        elif after and right[0] == after and word != after:
            votes.append("early")
    left = hear(src, max(t0 - 0.3, split - 4.0), split)
    if left:
        if left[-1] == word and word != before:
            votes.append("early")
        elif before and left[-1] == before and word != before:
            votes.append("late")
    if votes and all(v == votes[0] for v in votes):
        return votes[0]
    return None


def voiced(src, t, span=0.15):
    """Is there speech within `span` seconds after t?"""
    a = max(0, int(t * 100))
    return bool((src.rms[a:a + int(span * 100) + 1] > src.speech - 22).any())


def snap(src, t):
    """If the word follows a silence, put its start on the moment the voice actually begins (10 ms cells)."""
    a = max(0, int(round((t - 0.20) * 100)))
    cells = src.rms[a:a + 45] > src.speech - 24
    for k in range(4, len(cells) - 2):
        if cells[k] and cells[k + 1] and not cells[max(0, k - 12):k].any():
            return (a + k) / 100 - 0.01
    return t


def fuse(src, t0, t1, spoken, fine, rough, notes):
    """Per word: the aligner's time when it agrees with the recogniser; otherwise the one that lands on speech,
    and if both do, cut the audio between them and listen."""
    if fine is None:
        return [(snap(src, r[0]), r[1]) for r in rough], "RECOGNISER TIMES (alignment failed)"
    out, verdict = [], None
    for i, (f, r) in enumerate(zip(fine, rough)):
        if r is None or abs(f[0] - r[0]) <= 0.3:
            out.append(f)
            verdict = None
            continue
        ok_f, ok_r = voiced(src, f[0]), voiced(src, r[0], 0.4)
        if ok_f != ok_r:
            who, v = ("aligner", None) if ok_f else ("recogniser", None)
            why = "the other falls in silence"
        else:
            early, late = (f, r) if f[0] < r[0] else (r, f)
            v = settle(src, t0, t1, spoken, i, early, late) or verdict  # a neighbour's verdict carries along a run
            who = None if v is None else ("aligner" if (v == "early") == (f[0] < r[0]) else "recogniser")
            why = "by the recogniser on a short stretch"
        out.append((r[0], max(r[1], r[0] + 0.08)) if who == "recogniser" else f)
        notes.append(f"'{spoken[i]}' aligner {f[0]:.2f} / recogniser {r[0]:.2f}: "
                     + (f"settled for the {who} ({why})" if who else "NOT SETTLED, kept the aligner's time"))
        verdict = v
    raw, out = out, []
    for i, (s, e) in enumerate(raw):
        at = snap(src, s)
        if i and at <= out[-1][0] + 0.03:
            at = s     # that onset is the start of the word before it; this word keeps its own time
        out.append((at, e))
    for i in range(1, len(out)):
        if out[i][0] < out[i - 1][0] + 0.03:
            out[i] = (out[i - 1][0] + 0.03, max(out[i][1], out[i - 1][0] + 0.06))
    out = [(s, max(e, s + 0.05)) for s, e in out]
    return out, "aligned"


def split_lines(tokens, font, max_width):
    """Lay a caption's shown tokens on one or two lines; returns the line number for each token."""
    shown = [t for t in tokens if not t["hidden"]]
    if any(t["forced"] for t in shown):
        return [t["line"] for t in shown]
    widths = [font.getlength(t["text"]) for t in shown]
    space = font.getlength(" ")
    total = sum(widths) + space * (len(shown) - 1)
    if total <= max_width * 0.74 and len(shown) <= 4 or len(shown) == 1:
        return [0] * len(shown)
    best, best_cost = None, 1e9
    for k in range(1, len(shown)):
        w1 = sum(widths[:k]) + space * (k - 1)
        w2 = sum(widths[k:]) + space * (len(shown) - k - 1)
        if max(w1, w2) > max_width:
            continue
        cost = abs(w1 - w2)
        last = norm(shown[k - 1]["text"])
        if last and last[-1] in WEAK_LINE_END:
            cost += 140
        if shown[k - 1]["text"][-1] in ",;:.?!":
            cost -= 110
        if cost < best_cost:
            best, best_cost = k, cost
    if best is None:
        sys.exit("caption too wide for two lines: " + " ".join(t["text"] for t in shown))
    return [0] * best + [1] * (len(shown) - best)


def overlap(a0, a1, b0, b1):
    return max(0.0, min(a1, b1) - max(a0, b0))


def main():
    film = json.load(open(os.path.join(ROOT, "film.json")))
    cap = film.get("caption", {})
    font = ImageFont.truetype(FONT_SEMI, cap.get("size", 70))
    max_width = cap.get("max_width", 900)
    used = json.load(open(os.path.join(ROOT, "used.json"))) if os.path.exists(os.path.join(ROOT, "used.json")) else {}
    sources, pieces, captions, problems, settled, listen = {}, [], [], [], [], []
    t = film.get("lead_in", 0.3)
    for p in film["pieces"]:
        src = sources.setdefault(p["src"], Source(p["src"]))
        t0, t1 = p["in"], p["out"]
        caps = parse_text(p["text"])
        flat = [tok for c in caps for tok in c]
        spoken, owner = [], []
        for i, tok in enumerate(flat):
            for w in norm(tok["text"]):
                spoken.append(w)
                owner.append(i)
        rough, notes = asr_times(src, t0, t1, spoken)
        fine = force_align(src, t0, t1, spoken)
        timing_notes = []
        fine, how = fuse(src, t0, t1, spoken, fine, rough, timing_notes)
        if how != "aligned":
            problems.append(f"{p['id']}: forced alignment failed; using the recogniser's coarser word times")
        pinned = set()
        for word, when in p.get("times", {}).items():
            name, _, nth = word.partition("#")
            name = (norm(name) or [name])[0]
            hits = [k for k, w in enumerate(spoken) if w == name]
            if len(hits) < int(nth or 1):
                sys.exit(f"{p['id']}: times names '{word}', which is not in the piece's text")
            k = hits[int(nth) - 1 if nth else 0]
            fine[k] = (when, max(fine[k][1], when + 0.08))
            pinned.add(name)
        for n in timing_notes:
            word = n.split("'")[1]
            if "NOT SETTLED" in n and word in pinned:
                settled.append(f"{p['id']}: {n.replace('NOT SETTLED, kept the aligner', 'set by hand in film.json, not the aligner')}")
            else:
                (problems if "NOT SETTLED" in n else settled).append(f"{p['id']}: {n}")
        phantom = set(p.get("not_spoken", []))   # words the whole-talk transcript has that are not in the audio
        misheard = p.get("misheard", {})         # his word -> what the whole-talk transcript has instead
        close = close_listen(src, t0, t1)
        for idx, n in notes:
            def expected(k):      # a hidden word, or the visible twin of a hidden repeat next to it
                if flat[owner[k]]["hidden"]:
                    return True
                return any(0 <= j < len(spoken) and spoken[j] == spoken[k] and flat[owner[j]]["hidden"] for j in (k - 2, k - 1, k + 1, k + 2))
            heard_only = re.findall(r"'([^']+)'", n.split("/ heard")[1]) if not idx else None
            said, got = (ast.literal_eval(part[part.index("["):part.rindex("]") + 1]) for part in n.split("/ heard"))
            if idx and len(said) == len(got) and all(misheard.get(a) == b for a, b in zip(said, got)):
                listen.append(f"{p['id']}: the whole-talk transcript has {got} where he says {said}; settled during the edit by two other "
                              f"recognisers on the piece alone, which are not in this repository (film.json misheard)")
            elif heard_only and all(w in phantom for w in heard_only):
                listen.append(f"{p['id']}: the whole-talk transcript has {heard_only} here; the recogniser on the short stretch does not hear it (film.json not_spoken)")
            elif idx and all(expected(k) for k in idx):
                listen.append(f"{p['id']}: hidden words the whole-talk transcript lacks (expected for false starts): {n}")
            elif idx and max(idx) < 2 and close[:max(idx) + 1] == spoken[:max(idx) + 1]:
                listen.append(f"{p['id']}: the whole-talk transcript stamps {spoken[idx[0]:idx[-1] + 1]} before the cut; "
                              f"heard on its own, the piece does begin with it")
            else:
                problems.append(f"{p['id']}: caption text differs from what the recogniser heard: {n}")
        sm = difflib.SequenceMatcher(a=spoken, b=close, autojunk=False)
        for tag, a0, a1, b0, b1 in sm.get_opcodes():
            if tag != "equal":
                listen.append(f"{p['id']}: text {spoken[max(0, a0 - 2):a1 + 2]} / heard stretch by stretch {close[max(0, b0 - 2):b1 + 2]}")
        for i, tok in enumerate(flat):
            mine = [fine[k] for k in range(len(spoken)) if owner[k] == i]
            tok["s"], tok["e"] = mine[0][0], mine[-1][1]
        # where the sound of the piece really starts and stops (two cells in a row above the pause level)
        cells = src.rms[int(round(t0 * 100)):int(round(t1 * 100))] > src.speech - 26
        loud = np.flatnonzero(cells[:-1] & cells[1:])
        lead = loud[0] / 100 if len(loud) else 0.0
        tail = (len(cells) - 1 - (loud[-1] + 1)) / 100 if len(loud) else 0.0
        # the level under each 12 / 20 ms fade: what the cut would interrupt
        lv_in = float(src.rms[int(t0 * 100):int((t0 + 0.012) * 100) + 1].max()) - src.speech
        lv_out = float(src.rms[int((t1 - 0.02) * 100):int(t1 * 100) + 1].max()) - src.speech
        tight = p.get("tight")   # a cut placed by hand between two words that run together, with the reason
        if lv_in > -22 or lv_out > -22 or lead < 0.02 or tail < 0.05:
            what = (f"{p['id']}: a cut is not in a full pause (level under the fades: in {lv_in:.0f} dB, out {lv_out:.0f} dB relative "
                    f"to speech; room tone is {src.floor - src.speech:.0f} dB; lead {lead:.2f} s, tail {tail:.2f} s)")
            if tight:
                settled.append(what + f". Placed by hand: {tight} LISTEN TO IT")
            else:
                problems.append(what)
        elif lv_in > -26 or lv_out > -26:
            settled.append(f"{p['id']}: a cut sits in a short dip rather than a full pause (in {lv_in:.0f} dB, out {lv_out:.0f} dB "
                           f"relative to speech); fine with the fades, but listen to it")
        piece_edges = (round(lead, 2), round(tail, 2))
        reuse = [(name, overlap(t0, t1, a, b)) for name, ranges in used.get(p["src"], {}).items() for a, b in ranges]
        reuse_s = sum(o for _, o in reuse)
        piece = {"id": p["id"], "src": p["src"], "in": t0, "out": t1, "t": round(t, 4), "dur": round(t1 - t0, 4),
                 "gap": p.get("gap", 0.3), "gain_db": p.get("gain_db", 0.0), "timing": how,
                 "lead": piece_edges[0], "tail": piece_edges[1],
                 "reused": round(reuse_s, 2),
                 "reused_in": sorted({n for n, o in reuse if o > 0})}
        pieces.append(piece)
        for c in caps:
            shown = [tok for tok in c if not tok["hidden"]]
            if not shown:
                continue
            lines = split_lines(c, font, max_width)
            words = [{"w": tok["text"], "key": tok["key"], "line": ln,
                      "on": round(t + tok["s"] - t0, 3), "end": round(t + tok["e"] - t0, 3)}
                     for tok, ln in zip(shown, lines)]
            for ln in sorted(set(lines)):
                width = sum(font.getlength(w["w"]) for w in words if w["line"] == ln) + font.getlength(" ") * (sum(1 for w in words if w["line"] == ln) - 1)
                if width > max_width:
                    problems.append(f"{p['id']}: caption line too wide ({width:.0f} px): " + " ".join(w["w"] for w in words if w["line"] == ln))
            if sum(1 for w in words if w["key"]) > 1:
                problems.append(f"{p['id']}: more than one ochre word in: " + " ".join(w["w"] for w in words))
            captions.append({"piece": p["id"], "on": words[0]["on"], "words": words})
        t += (t1 - t0) + piece["gap"]
    speech_end = t - pieces[-1]["gap"]
    # A caption stays until the first word of the next one (or `hold` seconds into a pause), and never longer:
    # two captions are never on screen together, and nothing is cleared while he is still saying it.
    hold = cap.get("hold", 1.1)
    for c, nxt in zip(captions, captions[1:] + [None]):
        off = c["words"][-1]["end"] + hold
        if nxt is not None:
            off = min(off, nxt["on"])
        c["off"] = round(off, 3)
        said = " ".join(w["w"] for w in c["words"])
        last = c["words"][-1]
        if c["off"] - last["on"] < MIN_LAST_WORD:
            problems.append(f"{c['piece']}: the last word of '{said}' is on screen for only {c['off'] - last['on']:.2f} s "
                            f"at {last['on']:.2f} s; end the caption on a longer word or at a pause")
        for w in c["words"]:
            if w["key"] and c["off"] - w["on"] < MIN_KEY_WORD:
                problems.append(f"{c['piece']}: the ochre word '{w['w']}' is on screen for only {c['off'] - w['on']:.2f} s "
                                f"at {w['on']:.2f} s")
        if c["off"] - c["on"] < MIN_CAPTION:
            problems.append(f"{c['piece']}: the caption '{said}' is on screen for only {c['off'] - c['on']:.2f} s at {c['on']:.2f} s")
    tail = film.get("tail", 2.0)
    card = film.get("endcard", {}).get("dur", 4.5)
    fps = film.get("fps", 30)
    frames = int(np.ceil((speech_end + tail + card) * fps - 1e-6))   # a whole number of frames, so picture and sound end together
    out = {"fps": fps, "speech_end": round(speech_end, 3), "program": round(speech_end + tail, 3),
           "total": round(frames / fps, 6), "pieces": pieces, "captions": captions}
    json.dump(out, open(os.path.join(ROOT, "timeline.json"), "w"), indent=1)

    speech = sum(p["dur"] for p in pieces)
    print(f"{len(pieces)} pieces, {speech:.1f} s of speech, {len(captions)} captions; film {out['total']:.1f} s "
          f"(speech ends {speech_end:.1f}, card from {out['program']:.1f})")
    for p in pieces:
        flag = f"  REUSED {p['reused']:.1f} s ({', '.join(p['reused_in'])})" if p["reused"] else ""
        print(f"  {p['t']:7.2f}  {p['id']:<14} {p['src']:<9} {p['in']:8.2f}-{p['out']:8.2f}  {p['dur']:5.2f} s  gap {p['gap']:.2f}  "
              f"lead {p['lead']:.2f} tail {p['tail']:.2f}  {p['timing']}{flag}")
    print("\nsilence heard at each join (the end of one piece's sound to the start of the next):")
    print("  " + "   ".join(f"{a['id']}>{b['id']} {a['tail'] + a['gap'] + b['lead']:.2f}" for a, b in zip(pieces, pieces[1:])))
    print()
    for c in captions:
        lines = {}
        for w in c["words"]:
            lines.setdefault(w["line"], []).append(("*" if w["key"] else "") + w["w"])
        print(f"  {c['on']:7.2f}-{c['off']:7.2f}  " + "  |  ".join(" ".join(v) for _, v in sorted(lines.items())))
    by_src = {}
    for p in pieces:
        by_src.setdefault(p["src"], []).append((p["in"], p["out"]))
    print("\nsource ranges used:")
    for k, v in by_src.items():
        print(f"  {k}: " + ", ".join(f"{a:.2f}-{b:.2f}" for a, b in sorted(v)))
    reused = sum(p["reused"] for p in pieces)
    print(f"already used in earlier Shorts: {reused:.1f} s of {speech:.1f} s")
    if settled:
        print("\nsettled, for the record:")
        for q in settled:
            print("  - " + q)
    if listen:
        print("\nclose listening (the recogniser on each stretch between pauses; it mishears now and then, but a repeated"
              "\nor extra word here that the text lacks is usually really in the audio):")
        for q in listen:
            print("  - " + q)
    if problems:
        print("\nTO CHECK:")
        for q in problems:
            print("  - " + q)
    if out["total"] > 178.0:
        print(f"\nTOO LONG: {out['total']:.1f} s (a Short must stay under 180 s)")


if __name__ == "__main__":
    main()
