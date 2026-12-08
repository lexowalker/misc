#!/usr/bin/env bash
# Render the whole film: frames in parallel chunks, then join and add the sound.
#   ./render.sh                          full size, 4 workers
#   JOBS=8 SCALE=0.5 ./render.sh
#   REDO="s04_chariot" ./render.sh       after changing a scene: render again the chunks it touches, then join
#   ONLY="s05_heaps s09_look" ./render.sh   render only chunks that lie wholly inside those scenes; no join
# Chunks follow the scenes: the inside of each scene in pieces of 20 s, and a 2 s chunk across each join
# (where two scenes cross-fade). A chunk that already exists is kept; delete build/parts to start again.
set -euo pipefail
cd "$(dirname "$0")"
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 NUMBA_NUM_THREADS=1
JOBS=${JOBS:-4}; SCALE=${SCALE:-1}; CRF=${CRF:-24}; PRESET=${PRESET:-medium}
export X264_THREADS=${X264_THREADS:-1}       # one encoder thread per worker: the workers already fill the cores
NAME=neither-the-same-nor-another
PARTS=build/parts; [ "$SCALE" = "1" ] || PARTS="build/parts_$SCALE"
mkdir -p "$PARTS" out
PARTS="$PARTS" REDO="${REDO:-}" ONLY="${ONLY:-}" python3 - <<'PY'
import json, math, os
tl = json.load(open('script/timeline.json')); fps = tl['fps']; sc = tl['scenes']
parts = os.environ['PARTS']
redo = os.environ['REDO'].split(); only = os.environ['ONLY'].split()
total = int(round(tl['duration'] * fps))
pad, piece = 1.0, 20 * fps
jobs = []                                   # (first frame, end frame, scenes it shows)
for i, s in enumerate(sc):
    a = 0 if i == 0 else int(math.ceil((s['start'] + pad) * fps))
    b = total if i == len(sc) - 1 else int(math.floor((s['end'] - pad) * fps))
    n = max(1, int(math.ceil((b - a) / piece)))
    for k in range(n):
        jobs.append((a + (b - a) * k // n, a + (b - a) * (k + 1) // n, [s['id']]))
    if i < len(sc) - 1:
        jobs.append((b, int(math.ceil((s['end'] + pad) * fps)), [s['id'], sc[i + 1]['id']]))
jobs.sort()
assert jobs[0][0] == 0 and jobs[-1][1] == total and all(x[1] == y[0] for x, y in zip(jobs, jobs[1:]))
todo = []
with open(os.path.join(parts, 'list.txt'), 'w') as lst:
    for a, b, ids in jobs:
        f = os.path.join(parts, 'p%05d.mp4' % a)
        lst.write("file '%s'\nduration %.6f\n" % (os.path.basename(f), (b - a) / fps))   # exact length, or the join drops frames
        if any(i in redo for i in ids) and os.path.exists(f):
            os.remove(f)
        if only and not all(i in only for i in ids):
            continue
        if not (os.path.exists(f) and os.path.getsize(f) > 0):
            todo.append('%d %d %s' % (a, b, f))
open(os.path.join(parts, 'jobs.txt'), 'w').write('\n'.join(todo) + ('\n' if todo else ''))
print('%d chunks, %d to render' % (len(jobs), len(todo)))
PY
if [ -s "$PARTS/jobs.txt" ]; then
  xargs -P "$JOBS" -L 1 bash -c 'python3 -m engine.film render "$0" "$1" "$2.tmp.mp4" --scale '"$SCALE"' --crf '"$CRF"' --preset '"$PRESET"' >/dev/null 2>&1 && mv "$2.tmp.mp4" "$2" || echo "FAILED $2"' < "$PARTS/jobs.txt"
fi
if [ -n "${ONLY:-}" ]; then echo "rendered the inside of: $ONLY"; exit 0; fi
missing=0
while read -r _ f; do f=${f//\'/}; [ -s "$PARTS/$f" ] || { echo "missing $f"; missing=1; }; done < <(grep '^file' "$PARTS/list.txt")
[ "$missing" = 0 ] || { echo "some chunks failed; run again"; exit 1; }
ffmpeg -v error -y -f concat -safe 0 -i "$PARTS/list.txt" -c copy build/picture.mp4
ffmpeg -v error -y -i build/picture.mp4 -i build/mix.wav -i captions.srt \
  -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 256k -c:s mov_text -metadata:s:s:0 language=eng -disposition:s:0 0 \
  -metadata title="Neither the Same nor Another" -movflags +faststart "out/$NAME.mp4"
python3 -m tools.captions_off "out/$NAME.mp4" >/dev/null   # ffmpeg marks the caption track on; turn it off
echo "out/$NAME.mp4"
