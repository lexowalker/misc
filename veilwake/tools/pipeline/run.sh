#!/bin/bash
# Process every raw GLB that is present (4 at a time), rebuild the animation files for the new rigs, refresh the manifest, draw contact sheets.
#   tools/pipeline/run.sh [name ...]      env: RAW, OUT, PY, SHEETS (directory for contact sheets, default /tmp/veilwake-sheets)
set -u; cd "$(dirname "$0")"; PY=${PY:-/opt/bl/bin/python}; RAW=${RAW:-$PWD/../../assets-src/raw}; OUT=${OUT:-$PWD/../../game/assets/models}; SHEETS=${SHEETS:-/tmp/veilwake-sheets}; mkdir -p "$SHEETS"
if [ $# -gt 0 ]; then L="$*"; else L=$(ls "$RAW" 2>/dev/null | grep '\.glb$' | grep -v '\.plain\.glb$' | sed 's/\.glb$//'); fi
[ -z "$L" ] && { echo "nothing in $RAW"; exit 0; }
printf '%s\n' $L | xargs -P 4 -I{} "$PY" process.py {} --raw="$RAW" --out="$OUT" --debug="$SHEETS/maps" 2>&1 | grep -v Warning
for n in hero colossus; do if printf '%s\n' $L | grep -qx $n; then "$PY" anim.py $n --rig="$OUT/$n.glb" --out="$OUT/../anim/$n.glb"; fi; done
if printf '%s\n' $L | grep -qxE "tree|mushroom|boulder|bulbs|fan" && [ -f flora_lods.py ]; then PYTHONDONTWRITEBYTECODE=1 "$PY" flora_lods.py --raw="$RAW" --out="$OUT" 2>&1 | grep -v Warning; fi # detail levels of the plants, see that file
F=$(for n in $L; do [ -f "$OUT/$n.glb" ] && echo "$OUT/$n.glb"; done); i=0
echo $F | xargs -n 5 | while read -r B; do i=$((i+1)); node contact.mjs "$SHEETS/sheet$i.png" $B --cell=300 --views=front,q,back,right > /dev/null; node contact.mjs "$SHEETS/glow$i.png" $B --cell=300 --views=front,q,back,right --mode=emissive > /dev/null; echo "sheet $SHEETS/sheet$i.png and glow$i.png: $(for f in $B; do basename $f; done | tr '\n' ' ')"; done
[ "$OUT" = "$PWD/../../game/assets/models" ] && node ../manifest.mjs || true
