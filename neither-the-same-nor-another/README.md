# Neither the Same nor Another

A short contemplative film on personal identity: what David Hume found when he looked
for himself, what the monk Nāgasena told King Milinda about a chariot, the Buddha's five
heaps, and a lamp that burns all night. It is meant as an aid to looking, not as a
lecture. Twelve and a half minutes, 1920×1080, 30 fps.

Everything on screen is drawn by code. Every shape in the film (a seated figure, a
chariot, a theatre, a flame) is made of the same motes of light, and a single bright mote
stands for attention, the thing that goes looking. The narration is a synthetic voice;
the score is synthesised in numpy.

## Layout

| Path | What it is |
|---|---|
| `script/narration.py` | The narration as data: text, pauses, cue names. Single source. Writes `script.json` and `SCRIPT.md`. |
| `script/SOURCES.md` | Where every quotation and retold passage comes from, and how it was checked. |
| `script/TREATMENT.md` | The film in one page: nine movements, look, sound. |
| `research/` | Source dossiers (Hume, the Milindapañha, the suttas, scholarly pitfalls). |
| `engine/` | The renderer: HDR additive point splatting, camera with depth of field, bloom, text made of motes. |
| `scenes/` | One module per movement. Each is a pure function of time, so any frame renders on its own. |
| `tools/vo.py` | Narration takes: cut into clips, level, find when each word is spoken. |
| `tools/timeline.py` | Places the clips, turns cue phrases into times: `script/timeline.json`, `captions.srt`. |
| `tools/cues.py`, `tools/checkcues.py` | What is spoken (each word, with `--words`) and which cues fire in a scene; whether every cue a scene asks for exists. |
| `tools/captions_off.py` | Marks the caption track of a finished MP4 as off by default (ffmpeg always marks it on). |
| `audio/score.py`, `audio/mix.py` | The score (keyed to the same cues) and the final mix. |
| `audio/takes/`, `audio/vo/` | The recorded narration: takes by voice, the chosen ones (`chosen.json`) and the clips cut from them. |
| `assets/fonts/` | Cormorant Garamond, EB Garamond (SIL Open Font License), Inter. |

`build/` is scratch and is not committed. The rendered film is not committed either
(see "Build").

## Build

```
pip install -r requirements.txt        # plus ffmpeg on the PATH
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1

python3 script/narration.py            # script.json, SCRIPT.md
python3 -m tools.vo units              # audio/vo/*.wav: clips cut from the takes named in audio/takes/chosen.json
python3 -m tools.timeline build        # timeline.json, build/vo.wav, captions.srt
python3 -m tools.checkcues             # every cue a scene asks for is defined
python3 -m audio.score                 # build/music.wav
python3 -m audio.mix                   # build/mix.wav (-16 LUFS)
./render.sh                            # frames in parallel, then mux: out/neither-the-same-nor-another.mp4
```

The full render takes about forty minutes on four cores. `render.sh` keeps each finished chunk
under `build/parts/`, so after changing one scene `REDO="s04_chariot" ./render.sh` renders
only the chunks that scene touches and joins again (the header of `render.sh` has the
other options). The picture is H.264 at CRF 24 (about 550 MB for the whole film); the
English captions are carried as a subtitle track that is off by default (ffmpeg marks it
on, so `render.sh` then turns it off with `tools/captions_off.py`). Scene 4 caches its
standing figure in `build/cache/` and rebuilds it if the file is missing.

Smaller copies for sending, both 1920×1080 with the same sound and captions: about 350 MB
at CRF 24 and about 140 MB at CRF 28, for a phone (the higher setting mostly smooths the
fine grain).

```
for q in "hq 24" "phone 28"; do set -- $q
  ffmpeg -i out/neither-the-same-nor-another.mp4 -map 0 -c:v libx264 -preset slow -crf $2 \
    -c:a copy -c:s copy -movflags +faststart out/neither-the-same-nor-another-$1.mp4
  python3 -m tools.captions_off out/neither-the-same-nor-another-$1.mp4
done
```

Looking at one moment or one scene:

```
python3 -m engine.film info
python3 -m engine.film still 123.4 build/still.png
python3 -m engine.film sheet s04_chariot build/sheet.png --n 12
python3 -m tools.cues s04_chariot       # each clip and cue of the scene, with its time
```

## Recording the narration again

`script/script.json` lists one "unit" per movement with the exact text to send to the
speech engine (`tts`; Pali names are given in IPA). Record each unit as one take, save it
in a folder for the voice under `audio/takes/`, name the take you keep in
`audio/takes/chosen.json`, then:

```
python3 -m tools.vo check audio/takes/kenneth/u4_a.mp3 u4   # pace, pitch, alignment, odd words
python3 -m tools.vo unit  audio/takes/kenneth/u4_a.mp3 u4   # cut into clips with word times
python3 -m tools.vo units                                   # or cut every chosen take at once
```

Then rebuild the timeline, the score and the mix, as under "Build". Most of the picture
follows the new timing by itself, but a few moments are set as a number of seconds after
a cue, measured from the voice. After a new recording, compare
`python3 -m tools.cues <scene> --words` with the same listing from before and move those
numbers to the same words.

The voice is "Kenneth - American Storyteller" (ElevenLabs, model `eleven_v4`),
unprocessed apart from levelling. Pauses between sentences are set in
`script/narration.py`, not by the voice. An earlier cut used a British voice
("Frederick Surrey"); its takes are kept in `audio/takes/frederick/`.

## How timing works

Scenes never hold a time in seconds. They ask for cues by name
(`ctx.cue('ch.pole')`, with a default so a scene can be previewed alone), and the
timeline computes each cue from the moment its phrase is spoken. Change a pause or
re-record a line, rebuild the timeline, and picture and music follow.

## Sources and wording

See `script/SOURCES.md`. Hume is quoted exactly from the *Treatise* (1739 to 1740).
"Neither the same nor another" is T. W. Rhys Davids's 1890 translation of the
Milindapañha. The verse of the nun Vajirā and the formula "This is not mine. This is not
what I am. This is not my self." are rendered from the Pali for this film.
