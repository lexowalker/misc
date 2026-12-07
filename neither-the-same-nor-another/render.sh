#!/usr/bin/env bash
# Render the whole film: frames in parallel chunks, then join and add the sound.
#   ./render.sh            full size, 4 workers
#   JOBS=8 SCALE=0.5 ./render.sh
set -euo pipefail
cd "$(dirname "$0")"
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 NUMBA_NUM_THREADS=1
JOBS=${JOBS:-4}; SCALE=${SCALE:-1}; CRF=${CRF:-17}
NAME=neither-the-same-nor-another
mkdir -p build/parts out
FRAMES=$(python3 -c "import json;t=json.load(open('script/timeline.json'));print(int(round(t['duration']*t['fps'])))")
CHUNK=$(( (FRAMES + JOBS * 6 - 1) / (JOBS * 6) ))        # six chunks per worker, so a failed one is cheap to redo
: > build/parts/list.txt
i=0; a=0
while [ "$a" -lt "$FRAMES" ]; do
  b=$(( a + CHUNK )); [ "$b" -gt "$FRAMES" ] && b=$FRAMES
  f=$(printf 'build/parts/p%03d.mp4' "$i")
  echo "file '$(basename "$f")'" >> build/parts/list.txt
  echo "$a $b $f"
  a=$b; i=$(( i + 1 ))
done > build/parts/jobs.txt
# skip chunks that already exist (delete build/parts to start again)
grep -v '^$' build/parts/jobs.txt | while read -r a b f; do [ -s "$f" ] || echo "$a $b $f"; done \
  | xargs -P "$JOBS" -L 1 bash -c 'python3 -m engine.film render "$0" "$1" "$2.tmp.mp4" --scale '"$SCALE"' --crf '"$CRF"' >/dev/null && mv "$2.tmp.mp4" "$2"'
ffmpeg -v error -y -f concat -safe 0 -i build/parts/list.txt -c copy build/picture.mp4
ffmpeg -v error -y -i build/picture.mp4 -i build/mix.wav -i captions.srt \
  -map 0:v -map 1:a -map 2:s -c:v copy -c:a aac -b:a 256k -c:s mov_text -metadata:s:s:0 language=eng \
  -metadata title="Neither the Same nor Another" -movflags +faststart -shortest "out/$NAME.mp4"
echo "out/$NAME.mp4"
