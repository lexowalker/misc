# Veilwake

A 3D exploration platformer for an iPhone held sideways, in three chapters. You guide Caelith, a young elf in red and gold.

- Chapter One, "The Waking Gate": a dark forest, a glowing marsh of giant mushrooms and a chain of floating islands, up to an ancient gate, on the night something on the other side starts to arrive.
- Chapter Two, "The Far Shore": the giant lays its hand down. Through the gate to a shore under a hanging ocean, a shell that sings, and Ooma, who was the mountain all the time.
- Chapter Three, "The Quiet Sun": a ride on Isura to a land of ash, three hearts to wake, a grieving sun, and the first morning at home.

Chapters two and three have subtitles only, no recorded voices yet.

It runs in the browser: three.js r188, WebGL 2, plain ES modules, no build step.

## Run it

Any static file server will do. The game is the `game` folder.

```
cd game
python3 -m http.server 8000
```

Open `http://localhost:8000`. Opening `index.html` straight from disk does not work, because browsers block modules there. All paths are relative and nothing is loaded from other sites, so the folder can be hosted anywhere, also inside a sandboxed iframe with a strict content policy.

## Controls

| | Touch | Keyboard |
|---|---|---|
| Move | left thumb, anywhere on the left half | WASD |
| Look | drag on the right half | mouse drag |
| Jump, double jump, glide | jump button: tap, tap again, hold in the air | Space |
| Attune (pulse of light) | hand button | E |

Falling is harmless, you return to the last safe place. Progress is saved in the browser where storage is allowed. If the phone is upright, the picture turns itself.

## Structure

- `game/`: everything that ships.
  - `src/main.js`: start-up order, main loop, debug interface (`window.__vw`).
  - `src/core/`: context, asset loading, texture compression, shader warm-up, quality control, recovery after a lost graphics context, input, physics, camera.
  - `src/core/stages.js`, `src/far/`: the places beyond the gate (passage, shore, flight, ash). One stage is awake at a time, the others give their textures back.
  - `src/world/`, `src/actors/`, `src/vfx/`, `src/render/`, `src/audio/`, `src/ui/`, `src/story/`: what the names say.
  - `assets/pack/`: what the game loads, made from `assets/models` and `assets/anim`. Those two stay as the fallback when a pack file is missing or out of date.
- `docs/`: design, module contracts, script (`DESIGN2`, `API2`, `SCRIPT2` for chapters two and three).
- `assets-src/`: raw models and the motion library.
- `tools/`: build and test scripts.

How it starts: all code, one geometry pack with tiny preview textures, and the ground textures are fetched in parallel. The full textures follow behind the title and are compressed on the device in a worker (ASTC and EAC), which cuts their memory to a quarter. Every shader is compiled and drawn once before the title opens. A short GPU test picks the starting quality, frame times adjust it from the first touch on.

When the network misbehaves: a download that stands still for 12 seconds is cut and asked for again, up to three times, then a simpler fallback is used. If a source file fails, the page reloads by itself, twice at most. After that, or when nothing moves for 20 seconds, the loading screen offers "Touch to try again". The watch that does this is `tools/guard.js`; `tools/manifest.mjs` writes it into `index.html`. Once the title is up nothing is given up any more: every request is repeated until it is answered, at the latest every 8 seconds, at once when the phone reports that it is back on line. All source files of chapters two and three (0.7 MB) are fetched together 1.5 seconds after the title appears (`src/core/code.js`), so no land depends on the line later. If the story has to wait more than 15 seconds, the curtain says so, and a touch asks for everything again.

Where to start: the plain address opens chapter one. `#platform` opens on the platform before the gate, where chapter two begins, `#far-shore` at the far shore, `#quiet-sun` in the land of ash.

Useful address options: `?q=low|med|high` fixes the quality, `?perf` shows the frame rate and draw calls, `?mute`, `?start=fen` starts at a story beat (chapter one: names in `src/story/director.js`, chapters two and three: `BEATS2` in `src/world/layout2.js`).

## Test it

The tools need Node and Playwright with Chromium.

- `node tools/playthrough.mjs OUTDIR --q=low`: plays the whole story with real touch events. `--hash=platform` begins with chapter two, `--human` plays like a distracted person.
- `node tools/boot.mjs OUTDIR --mbps=20`: starts it like a visitor, in a sandboxed iframe with a strict policy. Can also block or stall files (`--block=core/camera --times=2`, `--hang`), turn the phone or drop the graphics context.
- `node tools/perf.mjs`: draw calls, triangles, GPU memory by owner, shader programs, init times. `--beats` also checks every story beat, `--stages` walks through all stages and reports memory, `--stage=ash` looks at one.
- `node tools/feel.mjs --dt=0.0083`: movement numbers at a given time step.
- `node tools/shot.mjs OUTDIR "name|x,z|yaw|pitch"`: screenshots.

## Rebuild the assets

- After any change to models, animation, source files or audio: `node tools/manifest.mjs`. It rebuilds the packs, the file list and the generated block in `index.html` (start-up watch and preload list). It needs Python with numpy and Pillow (`PY=/path/to/python`).
- Models and animation: `tools/pipeline/run.sh`, see `tools/pipeline/README.md`.
- Ground textures: `python3 tools/tex/make.py`.
- Sound: `python3 tools/audio/build.py RAW_DIR`. Prompts and settings are in `tools/audio/manifest.json`.

## Credits and licences

- [three.js](https://threejs.org) r188, MIT, `game/vendor/THREE-LICENSE`.
- Cormorant Garamond, SIL Open Font License, `game/fonts/CormorantGaramond-OFL.txt`.
- Walk, run and idle motion derive from the Mixamo sample characters Xbot and Soldier in the three.js examples. All other motion is keyed in `tools/pipeline/anim.py`.
- Models were generated with Flora, then cleaned, reduced and lit by the pipeline here.
- Voices, music and sound effects were generated with ElevenLabs.

A private project. Names, story and characters are original.
