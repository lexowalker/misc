"""Narration clips: decode, trim, level, and find when each word is spoken.

    python3 -m tools.vo ingest <take_file> <clip_id>      copy a take into audio/vo/<clip_id>.wav (trimmed, levelled)
    python3 -m tools.vo align [clip_id ...]               write audio/vo/<clip_id>.words.json for clips in script.json
    python3 -m tools.vo stats <file> "<text>"             measure one take (duration, pace, pauses, alignment)
    python3 -m tools.vo check <take_file> <unit_id>       measure a take of a whole unit against its text
    python3 -m tools.vo unit <take_file> <unit_id>        split a take of a unit into its clips (wav + word times)

A unit is one recording that covers several clips in a row (script.json
"units"). Recording a whole movement at once keeps the voice consistent; the
take is then cut at the pauses between clips so the film can space them.

Word times come from forced alignment (pocketsphinx, offline). When the
aligner cannot follow a clip the times fall back to an estimate that spreads
the words over the voiced stretches of the clip in proportion to their length.
"""
import json
import os
import re
import subprocess
import sys
import numpy as np
import soundfile as sf

ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
VO_DIR = os.path.join(ROOT, 'audio', 'vo')
SR = 48000
TARGET_LUFS = -20.0

# pronunciations the stock dictionary lacks (ARPAbet), for alignment only
EXTRA = {
    'nagasena': 'N AA G AH S EY N AH', 'milinda': 'M IH L IH N D AH', 'vajira': 'V AH JH IH R AA',
    'milindapanha': 'M IH L IH N D AH P AH N Y AH', 'vacchagotta': 'V AH CH AH G OW T AH',
    'fleche': 'F L EH SH', 'la': 'L AA', 'treatise': 'T R IY T AH S', 'nonself': 'N AA N S EH L F',
    'unowned': 'AH N OW N D', 'repass': 'R IY P AE S', 'ananda': 'AA N AH N D AH', 'pali': 'P AA L IY',
    'sagala': 'S AA G AH L AH', 'unbidden': 'AH N B IH D AH N', 're': 'R IY',
    'conjuror': 'K AH N JH ER ER', 'scotsman': 'S K AA T S M AH N',
}
SPOKEN = {'1739': 'seventeen thirty nine'}
NUM = {'0': 'zero', '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five', '6': 'six', '7': 'seven',
       '8': 'eight', '9': 'nine'}


def decode(path, sr=SR):
    """Any audio file -> mono float32 at sr, via ffmpeg."""
    p = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', str(sr), '-'],
                       stdout=subprocess.PIPE, check=True)
    return np.frombuffer(p.stdout, dtype=np.float32).astype(np.float64)


def rms_db(x, win=0.02, sr=SR):
    n = int(win * sr)
    m = len(x) // n
    if m == 0:
        return np.array([-120.0])
    e = np.sqrt((x[:m * n].reshape(m, n) ** 2).mean(1) + 1e-12)
    return 20 * np.log10(e)


def voiced_regions(x, sr=SR, thresh_db=-38.0, min_gap=0.16, win=0.02):
    """[(t0, t1)] stretches of speech, relative to the clip peak level."""
    db = rms_db(x, win, sr)
    on = db > (db.max() + thresh_db)
    regs = []
    i = 0
    n = len(on)
    while i < n:
        if on[i]:
            j = i
            while j < n and on[j]:
                j += 1
            regs.append([i * win, j * win])
            i = j
        else:
            i += 1
    merged = []
    for r in regs:
        if merged and r[0] - merged[-1][1] < min_gap:
            merged[-1][1] = r[1]
        else:
            merged.append(r)
    return [(a, b) for a, b in merged if b - a > 0.04]


def trim_idx(x, sr=SR, head=0.06, tail=0.22):
    """(a, b, v) sample indices of the kept stretch and of the end of speech."""
    regs = voiced_regions(x, sr)
    if not regs:
        return 0, len(x), len(x)
    a = max(0, int((regs[0][0] - head) * sr))
    v = min(len(x), int(regs[-1][1] * sr))
    b = min(len(x), int((regs[-1][1] + tail) * sr))
    return a, b, v


def trim(x, sr=SR, head=0.06, tail=0.22):
    a, b, v = trim_idx(x, sr, head, tail)
    y = x[a:b].copy()
    if len(y) < 64:
        return y
    f = min(int(0.008 * sr), len(y) // 2)
    y[:f] *= np.linspace(0, 1, f)
    g = int(np.clip(b - v, 0.01 * sr, 0.12 * sr))      # fade only what follows the last word
    g = min(g, len(y) // 2)
    y[-g:] *= np.linspace(1, 0, g) ** 0.7
    return y


def level(x, target=TARGET_LUFS, sr=SR):
    import pyloudnorm as pyln
    meter = pyln.Meter(sr)
    pad = np.concatenate([x, np.zeros(max(0, int(0.5 * sr) - len(x)))])
    l = meter.integrated_loudness(pad)
    if not np.isfinite(l):
        return x, l
    g = 10 ** ((target - l) / 20.0)
    return x * g, l


def words_of(text):
    """Text -> list of (spoken_token, display_word). Tokens are lower-case, letters only."""
    t = text.replace('’', "'").replace('‘', "'")
    t = re.sub(r'\[[^\]]*\]', ' ', t)                 # audio direction tags
    raw = re.findall(r"[A-Za-zÀ-ɏḀ-ỿ']+|\d+", t)
    out = []
    import unicodedata
    for w in raw:
        if w in SPOKEN:                               # numbers the narration spells out for the voice
            for k in SPOKEN[w].split():
                out.append((k, w))
            continue
        if w.isdigit():
            for ch in w:
                out.append((NUM[ch], w))
            continue
        k = unicodedata.normalize('NFKD', w).encode('ascii', 'ignore').decode().lower().strip("'")
        if k.endswith("'s"):
            pass
        if k:
            out.append((k, w))
    return out


_DEC = {}


def _decoder():
    if 'd' not in _DEC:
        from pocketsphinx import Decoder
        d = Decoder(samprate=16000, loglevel='FATAL')
        _DEC['d'] = d
    return _DEC['d']


def _pron(dec, w):
    ph = dec.lookup_word(w)
    if ph is None:
        ph = EXTRA.get(w)
    if ph is None and w.endswith("'s"):
        b = _pron(dec, w[:-2])
        ph = b + ' Z' if b else None
    if ph is None and w.endswith('s') and len(w) > 3:
        b = _pron(dec, w[:-1])
        ph = b + ' Z' if b else None
    return ph


def _ensure_words(dec, toks):
    ok = True
    for w in set(toks):
        if dec.lookup_word(w) is None:
            ph = _pron(dec, w)
            if ph is None:
                ok = False
                sys.stderr.write('  (no pronunciation for %r)\n' % w)
                continue
            dec.add_word(w, ph, True)
    return ok


def estimate(x, toks, sr=SR):
    """Fallback: spread words over voiced regions in proportion to length."""
    regs = voiced_regions(x, sr)
    if not regs:
        regs = [(0.0, len(x) / sr)]
    wt = np.array([len(w) + 1.5 for w in toks], dtype=np.float64)
    cum = np.concatenate([[0], np.cumsum(wt)]) / wt.sum()
    dur = np.array([b - a for a, b in regs])
    vc = np.concatenate([[0], np.cumsum(dur)])
    total = vc[-1]

    def at(u):
        s = u * total
        i = int(np.clip(np.searchsorted(vc, s, side='right') - 1, 0, len(regs) - 1))
        return regs[i][0] + (s - vc[i])
    return [(float(at(cum[i])), float(at(cum[i + 1]))) for i in range(len(toks))]


def align(x, text, sr=SR):
    """-> (words [{w, t0, t1}], method). Times in seconds from clip start."""
    pairs = words_of(text)
    toks = [p[0] for p in pairs]
    if not toks:
        return [], 'empty'
    est = estimate(x, toks, sr)
    times, method = est, 'estimate'
    try:
        dec = _decoder()
        if _ensure_words(dec, toks):
            import scipy.signal as ss
            y = ss.resample_poly(x, 1, 3)
            pcm = np.clip(y / max(1e-6, np.abs(y).max()) * 0.8 * 32767, -32767, 32767).astype(np.int16)
            dec.set_align_text(' '.join(toks))
            dec.start_utt()
            dec.process_raw(pcm.tobytes(), full_utt=True)
            dec.end_utt()
            segs = dec.seg()
            got = [(s.word, s.start_frame / 100.0, (s.end_frame + 1) / 100.0) for s in segs] if segs is not None else []
            got = [g for g in got if not g[0].startswith('<') and not g[0].startswith('(')]
            got = [(re.sub(r'\(\d+\)$', '', g[0]), g[1], g[2]) for g in got]
            if [g[0] for g in got] == toks:
                al = [(g[1], g[2]) for g in got]
                err = np.median(np.abs(np.array([a[0] for a in al]) - np.array([e[0] for e in est])))
                times, method = al, 'aligned (median %.2fs from estimate)' % err
    except Exception as e:            # alignment is best-effort
        sys.stderr.write('  alignment failed: %r\n' % (e,))
    return [dict(w=pairs[i][1], k=toks[i], t0=round(times[i][0], 3), t1=round(times[i][1], 3))
            for i in range(len(toks))], method


def stats(x, text, sr=SR):
    regs = voiced_regions(x, sr)
    toks = [p[0] for p in words_of(text)]
    dur = len(x) / sr
    speech = sum(b - a for a, b in regs)
    gaps = [regs[i + 1][0] - regs[i][1] for i in range(len(regs) - 1)]
    return dict(duration=round(dur, 2), words=len(toks), wpm=round(len(toks) / max(dur, 1e-6) * 60, 1),
                articulation_wpm=round(len(toks) / max(speech, 1e-6) * 60, 1), pauses=len(gaps),
                longest_pause=round(max(gaps), 2) if gaps else 0.0, peak=round(float(np.abs(x).max()), 3))


def ingest(src, clip_id):
    os.makedirs(VO_DIR, exist_ok=True)
    x = trim(decode(src))
    x, l = level(x)
    pk = np.abs(x).max()
    if pk > 0.97:
        x *= 0.97 / pk
    out = os.path.join(VO_DIR, clip_id + '.wav')
    sf.write(out, x.astype(np.float32), SR, subtype='PCM_24')
    return out, l, len(x) / SR


def f0_stats(x, sr=SR):
    """Median and spread of the speaking pitch (autocorrelation, voiced frames only)."""
    hop, win, dec = int(0.02 * sr), int(0.04 * sr), 3
    f0 = []
    for i in range(0, len(x) - win, hop):
        s = x[i:i + win:dec]
        if np.sqrt((s ** 2).mean()) < 0.02:
            continue
        s = s - s.mean()
        ac = np.correlate(s, s, 'full')[len(s) - 1:]
        lo, hi = int(sr / dec / 300), int(sr / dec / 60)
        if ac[0] <= 0:
            continue
        k = lo + int(np.argmax(ac[lo:hi]))
        if ac[k] / ac[0] > 0.5:
            f0.append(sr / dec / k)
    if not f0:
        return 0.0, 0.0
    return float(np.median(f0)), float(np.percentile(f0, 90) - np.percentile(f0, 10))


def unit_of(script, unit_id):
    by = {it['clip']: it for sc, it in clips(script)}
    for u in script.get('units', []):
        if u['id'] == unit_id:
            return [by[c] for c in u['clips']]
    raise SystemExit('no unit %r in script.json' % unit_id)


def _cut_point(x, t_a, t_b, sr=SR):
    """Quietest moment between t_a (end of one clip's last word) and t_b (next clip's first word)."""
    a, b = int(max(0.0, t_a - 0.03) * sr), int(min(len(x) / sr, t_b + 0.03) * sr)
    if b - a < int(0.04 * sr):
        return 0.5 * (t_a + t_b), 0.0
    w = int(0.01 * sr)
    seg = x[a:b]
    m = len(seg) // w
    e = np.sqrt((seg[:m * w].reshape(m, w) ** 2).mean(1) + 1e-12)
    k = np.ones(5) / 5.0
    es = np.convolve(e, k, 'same')
    thr = max(es.min() * 2.0, 10 ** (-52 / 20.0))
    quiet = es <= thr
    best, bi, i = 0, int(np.argmin(es)), 0
    while i < m:                      # centre of the longest quiet run
        if quiet[i]:
            j = i
            while j < m and quiet[j]:
                j += 1
            if j - i > best:
                best, bi = j - i, (i + j) // 2
            i = j
        else:
            i += 1
    return (a + bi * w) / sr, best * w / sr


def analyse_unit(src, unit_id):
    """Align a take of a whole unit. -> dict(x, items, words, method, cuts, report)."""
    items = unit_of(load_script(), unit_id)
    x = decode(src)
    text = ' '.join(it['text'] for it in items)
    words, method = align(x, text)
    counts = [len(words_of(it['text'])) for it in items]
    assert sum(counts) == len(words), (sum(counts), len(words))
    idx = np.concatenate([[0], np.cumsum(counts)])
    cuts, pauses = [0.0], []
    for i in range(1, len(items)):
        t_a, t_b = words[idx[i] - 1]['t1'], words[idx[i]]['t0']
        c, q = _cut_point(x, t_a, t_b)
        cuts.append(c)
        pauses.append(round(t_b - t_a, 2))
    cuts.append(len(x) / SR)
    odd = []
    for w in words:
        d = (w['t1'] - w['t0']) / max(1, len(w['k']))
        if d > 0.26 or (w['t1'] - w['t0']) < 0.03:
            odd.append('%s(%.2fs)' % (w['k'], w['t1'] - w['t0']))
    st = stats(trim(x), text)
    f0, spread = f0_stats(x)
    db = rms_db(x)
    report = dict(unit=unit_id, method=method, duration=st['duration'], words=st['words'], wpm=st['wpm'],
                  articulation_wpm=st['articulation_wpm'], f0=round(f0, 1), f0_spread=round(spread, 1),
                  min_boundary_pause=min(pauses) if pauses else None, tight_boundaries=sum(p < 0.15 for p in pauses),
                  odd_words=odd[:12], floor_db=round(float(np.percentile(db, 2)), 1), peak=st['peak'])
    return dict(x=x, items=items, words=words, method=method, idx=idx, cuts=cuts, report=report)


def split_unit(src, unit_id):
    """Cut a take into its clips; one gain for the whole unit so levels stay even."""
    a = analyse_unit(src, unit_id)
    x, items, words, idx, cuts = a['x'], a['items'], a['words'], a['idx'], a['cuts']
    _, l = level(trim(x))
    g = 10 ** ((TARGET_LUFS - l) / 20.0) if np.isfinite(l) else 1.0
    os.makedirs(VO_DIR, exist_ok=True)
    out = []
    for i, it in enumerate(items):
        s0, s1 = int(cuts[i] * SR), int(cuts[i + 1] * SR)
        seg = x[s0:s1]
        ta, tb, tv = trim_idx(seg)
        y = trim(seg) * g
        pk = np.abs(y).max() if len(y) else 0.0
        if pk > 0.97:
            y *= 0.97 / pk
        off = (s0 + ta) / SR
        ws = [dict(w=w['w'], k=w['k'], t0=round(max(0.0, w['t0'] - off), 3), t1=round(max(0.0, w['t1'] - off), 3))
              for w in words[idx[i]:idx[i + 1]]]
        sf.write(os.path.join(VO_DIR, it['clip'] + '.wav'), y.astype(np.float32), SR, subtype='PCM_24')
        with open(os.path.join(VO_DIR, it['clip'] + '.words.json'), 'w') as f:
            json.dump(dict(text=it['text'], method=a['method'], unit=unit_id, duration=round(len(y) / SR, 3), words=ws),
                      f, indent=0)
        out.append((it['clip'], len(y) / SR))
    return a['report'], out


def load_script():
    with open(os.path.join(ROOT, 'script', 'script.json')) as f:
        return json.load(f)


def clips(script):
    for sc in script['scenes']:
        for it in sc['items']:
            if 'clip' in it:
                yield sc, it


def main(argv):
    cmd = argv[0]
    if cmd == 'ingest':
        out, l, d = ingest(argv[1], argv[2])
        print('%s  %.2fs  was %.1f LUFS' % (out, d, l))
    elif cmd == 'align':
        want = set(argv[1:])
        for sc, it in clips(load_script()):
            cid = it['clip']
            if want and cid not in want:
                continue
            p = os.path.join(VO_DIR, cid + '.wav')
            if not os.path.exists(p):
                print('%-8s missing' % cid)
                continue
            x, sr = sf.read(p)
            w, method = align(x.astype(np.float64), it['text'])
            with open(os.path.join(VO_DIR, cid + '.words.json'), 'w') as f:
                json.dump(dict(text=it['text'], method=method, duration=round(len(x) / sr, 3), words=w), f, indent=0)
            print('%-8s %6.2fs  %3d words  %s' % (cid, len(x) / sr, len(w), method))
    elif cmd == 'stats':
        x = trim(decode(argv[1]))
        print(json.dumps(stats(x, argv[2])))
        w, method = align(x, argv[2])
        print(method)
    elif cmd == 'check':
        print(json.dumps(analyse_unit(argv[1], argv[2])['report']))
    elif cmd == 'unit':
        rep, out = split_unit(argv[1], argv[2])
        print(json.dumps(rep))
        for cid, d in out:
            print('  %-6s %6.2fs' % (cid, d))
    elif cmd == 'units':
        # cut every chosen take (audio/takes/chosen.json) into its clips
        tk = os.path.join(ROOT, 'audio', 'takes')
        chosen = json.load(open(os.path.join(tk, 'chosen.json')))
        for uid in sorted(chosen):
            rep, out = split_unit(os.path.join(tk, chosen[uid]), uid)
            print('%s  %s  %d clips  %.1f s  %s' % (uid, chosen[uid], len(out), rep['duration'], rep['method']))
    else:
        print(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
