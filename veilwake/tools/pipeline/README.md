# Asset pipeline

Python is `/opt/bl/bin/python` (bpy, numpy, scipy, pillow, numba, scikit-image, xatlas, trimesh). Node draws the contact sheets.

## Real models
1. Drop raw files in `assets-src/raw/<name>.glb` (names as in docs/API.md).
2. `tools/pipeline/run.sh` processes all of them, four at a time, or `run.sh hero tree` for some. It overwrites the stand-ins in `game/assets/models`, rebuilds `anim/hero.glb` and `anim/colossus.glb` for the new rigs, refreshes the manifest and writes contact sheets to `/tmp/veilwake-sheets` (`SHEETS=dir` to change).
3. Look at the sheets. Facing wrong: set `yaw` in `config.py`. Too much or too little light in `glow*.png`: edit `glow`, `glowLocal`, `glowGain`. Albedo pale or muddy: edit `grade`. Run again for that name.

`OUT=/some/dir run.sh` writes elsewhere for a dry run. `synth.py OUT name...` turns stand-ins into fake raw files to test the pipeline.

## Files
- `process.py`, `config.py`: raw GLB to game GLB. Join, orient, weld, decimate, scale, origin, albedo grade, emissive map, WebP. `_l` LODs for tree and mushroom.
- `anim.py`, `rig.py`: animation files for any mixamo style or Meshy rig (rest pose differences are corrected). `python anim.py hero --rig=model.glb --out=anim.glb`. The motion source is `assets-src/anim/canon.npz`.
- `contact.mjs`: `node contact.mjs out.png a.glb b.glb --mode=lit|night|emissive|albedo|normal|clay --views=front,q,back,right,low,top [--clip=anim.glb:walk@0.3,...] [--focus=x,y,z,dist]`
- `glb.py`: small GLB reader and writer. `sdf.py`, `standins/`: the sculpted stand-ins, `python standins/<file>.py name`, `VW_OUT=dir` writes elsewhere, `VW_FAST=2` bakes at half size. Delete `__pycache__` in both folders after editing `sdf.py`.
