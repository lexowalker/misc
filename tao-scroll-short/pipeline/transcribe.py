"""Transcribe a source video with word timestamps (NVIDIA Parakeet TDT 0.6b v2 through sherpa-onnx, CPU).

  python3 -I pipeline/transcribe.py <source_key>

Reads  .work/src/<source_key>/source.mp4
Writes .work/src/<source_key>/audio16k.wav      16 kHz mono analysis copy
       .work/src/<source_key>/words.json        [{"w": word, "s": start, "e": end}] in source seconds
       .work/src/<source_key>/transcript.txt    readable, one sentence-ish line with its start time

The model comes from the sherpa-onnx GitHub release "asr-models" (see fetch.py). The audio is split at real pauses
into chunks of at most ~28 s so that every chunk fits the recogniser comfortably and no word is cut in half.
"""
import json, os, subprocess, sys, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
MODEL = os.path.join(ROOT, ".work", "models", "parakeet", "sherpa-onnx-nemo-parakeet-tdt-0.6b-v2-int8")
SR = 16000


def src_dir(key):
    return os.path.join(ROOT, ".work", "src", key)


def load_audio(key):
    d = src_dir(key)
    wav = os.path.join(d, "audio16k.wav")
    if not os.path.exists(wav):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(d, "source.mp4"), "-vn", "-ac", "1",
                        "-ar", str(SR), "-c:a", "pcm_s16le", wav], check=True)
    wf = wave.open(wav)
    return np.frombuffer(wf.readframes(wf.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0


def envelope_db(x, step=0.02):
    n = int(SR * step)
    m = len(x) // n
    fr = x[:m * n].reshape(m, n)
    rms = np.sqrt((fr * fr).mean(axis=1) + 1e-12)
    return 20 * np.log10(rms + 1e-9)


def chunk_bounds(x, lo=16.0, hi=28.0, step=0.02):
    """Cut points (seconds) placed in the quietest 0.2 s between lo and hi seconds after the previous cut."""
    env = envelope_db(x, step)
    # smooth over 0.2 s so a cut lands in a real pause, not between two syllables
    k = int(0.2 / step)
    sm = np.convolve(env, np.ones(k) / k, mode="same")
    total = len(x) / SR
    cuts, t = [0.0], 0.0
    while total - t > hi:
        a, b = int((t + lo) / step), int((t + hi) / step)
        j = a + int(np.argmin(sm[a:b]))
        t = j * step
        cuts.append(t)
    cuts.append(total)
    return cuts


def main():
    key = sys.argv[1]
    import sherpa_onnx
    rec = sherpa_onnx.OfflineRecognizer.from_transducer(
        encoder=os.path.join(MODEL, "encoder.int8.onnx"), decoder=os.path.join(MODEL, "decoder.int8.onnx"),
        joiner=os.path.join(MODEL, "joiner.int8.onnx"), tokens=os.path.join(MODEL, "tokens.txt"),
        num_threads=os.cpu_count(), sample_rate=SR, feature_dim=80, decoding_method="greedy_search",
        model_type="nemo_transducer")
    x = load_audio(key)
    cuts = chunk_bounds(x)
    words = []
    for i in range(len(cuts) - 1):
        a, b = cuts[i], cuts[i + 1]
        seg = x[int(a * SR):int(b * SR)]
        st = rec.create_stream()
        st.accept_waveform(SR, seg)
        rec.decode_stream(st)
        r = st.result
        toks, ts = list(r.tokens), list(r.timestamps)
        durs = list(getattr(r, "durations", []) or [])
        cur = None
        for j, (tok, t0) in enumerate(zip(toks, ts)):
            t1 = t0 + (durs[j] if j < len(durs) else 0.08)
            if tok.startswith(" ") or cur is None:
                if cur:
                    words.append(cur)
                cur = {"w": tok.strip(), "s": round(a + t0, 3), "e": round(a + t1, 3)}
            else:
                cur["w"] += tok
                cur["e"] = round(a + t1, 3)
        if cur:
            words.append(cur)
        print(f"\r{b:8.1f} / {cuts[-1]:.1f} s  {len(words)} words", end="", file=sys.stderr, flush=True)
    print(file=sys.stderr)
    words = [w for w in words if w["w"]]
    d = src_dir(key)
    json.dump(words, open(os.path.join(d, "words.json"), "w"), indent=0)
    # readable transcript: break at sentence punctuation or a pause of 0.9 s, or every ~28 words
    lines, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        gap = words[i + 1]["s"] - w["e"] if i + 1 < len(words) else 9
        if w["w"][-1:] in ".?!" or gap > 0.9 or len(cur) >= 28:
            lines.append(cur)
            cur = []
    if cur:
        lines.append(cur)
    with open(os.path.join(d, "transcript.txt"), "w") as f:
        for ln in lines:
            s = ln[0]["s"]
            f.write(f"[{int(s // 60):02d}:{s % 60:05.2f}] " + " ".join(w["w"] for w in ln) + "\n")
    print(f"{len(words)} words, {len(lines)} lines -> {d}")


if __name__ == "__main__":
    main()
