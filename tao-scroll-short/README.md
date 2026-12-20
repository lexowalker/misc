# Keeping centered

A three-minute vertical film (YouTube Short) made from Dr. David E. Arredondo's own recorded teaching on the
Tao Te Ching. His voice, never re-worded and uncut inside each of the 18 pieces, plays over photographs of real Chinese
paintings from the Song, Yuan, Ming and Qing dynasties. The brief was: a message people need to hear while the
world is changing very fast, from his videos, with Taoist scroll imagery, about three minutes, not explicitly
about AI.

| | |
|---|---|
| Length | 2:55.9 (the Shorts limit is 3:00) |
| Picture | 1080x1920, 30 fps, H.264 High, about 7.4 Mb/s |
| Sound | his recorded voice, with six quiet struck bowl tones in the spaces between thoughts; a second file has the voice alone |
| Words | 18 pieces of speech from two of his talks, 146.2 s in all, not used in an earlier Short (one 0.065 s overlap, see Checks) |
| Pictures | 12 paintings from The Metropolitan Museum of Art, Open Access (public domain). See `CREDITS.md` |
| Made with | Python and ffmpeg only. No generated images, no generated or cloned voice |

The finished files are not in the repository (they are large). They are built into `out/`:
`keeping-centered.mp4`, `keeping-centered-voice-only.mp4` and two thumbnails. `DELIVERY.md` is the note that goes
with them: title, description, the choices made, and what is left for the owner to decide.

## What it says

Every word is his, in his order within each piece; the order of the pieces is the film's. Between pieces, pauses
are shortened and some false starts are left out: the four stammers listed in `EDIT.md`, an "of a" inside the
empire sentence (0:21.5) and a first "They" before "They live in this peace" (2:14.4 to 2:14.8). The film runs
in this order:

1. **Lost.** "If you're lost in this world, then it seems not to be there at all."
2. **Something to return to.** "It's good to have something that we can return to for basic sanity." He offers the
   book in that spirit.
3. **It was written for a time like this.** "There was a time when the social and political order of a great
   empire was disintegrating rapidly. These things were written in response to that. And the nature of them is
   such that they apply even now."
4. **The text itself** (chapter 4, Thomas Cleary's translation, as he reads it): "The Way is unimpeded harmony ..."
5. **How it feels in practice.** Attune with nature and the hard edges blunt, outside and inside. Lightning and
   tornadoes have a function, and the functions point the same way: "the evolution of our consciousness."
6. **The text again** (the end of chapter 4): "Profoundly still, it seems to be there ... before the creation of
   images."
7. **You cannot grab it, but it works with us.** "This is the peace of the Taoist masters ... as do masters in
   every spiritual tradition."
8. **The close** (chapter 5): "The talkative reach their wits' end again and again. That is not as good as keeping
   centered." Then, in his own words: "It's much better to be centered than anything at all."

`EDIT.md` is the full cut list: every piece with its place in the recording and in the film, every painting with
the words spoken under it, and the five cuts, in four pieces, that sit inside a run of speech and should be
listened to.

## How it is made

- **Voice.** Cut from the two recordings at real pauses, with a 12 ms fade in and a 20 ms fade out on every piece.
  The spaces between pieces are filled with the same recording's own room tone, so the background never drops to
  digital silence. The two recordings get one fixed gain each so they match, the last line (which he says very
  quietly) has its own fixed lift, and the whole film one fixed gain to a true peak of about -1.3 dBTP. No noise
  reduction, EQ, compression or limiting.
- **Pictures.** Photographs of real paintings, taken unchanged from the Met's public Open Access dataset. Each shot
  is a slow move across one painting, chosen for the words under it (a small boat under "something that we can
  return to", a breaking wave under the empire sentence, the dragon in the storm under "lightning ... tornado",
  an empty stretch of paper under "before the creation of images"). Shots cross-dissolve. Nothing is retouched.
  Each shot is toned so the captions stay readable: a soft shade behind the captions and in the corners, and the
  eight shots on pale paper are darkened by a quarter to a half, five of them warmed slightly.
- **Captions.** EB Garamond SemiBold, off-white, at 72% of the height, phrases of one or two lines, each word
  appearing as he says it, at most one word per phrase in ochre. Stumbles and fillers (repeated words, "uh",
  "you know", "right": 14 words) and one aside ("I might add") are heard but not shown. Every shown word is a
  word he says.
- **The round window.** Three times (near the start, on "you can't grab it like you can a stick", and on the last
  line) a round, sepia-toned window shows him speaking, taken from the same recordings in sync with the voice, so
  the viewer meets the person whose voice this is.
- **The reading line.** While he reads from the book, a small line above the captions says
  "TAO TE CHING · CHAPTER 4" (or 5), so the text and his commentary are not confused.
- **The bowl tones.** Six soft struck tones (A, D, F sharp) placed in the pauses before a new thought and into the
  end card, each 15 to 22 dB quieter than his speech, built from sine waves in `pipeline/underscore.py` (nothing
  sampled, nothing generated by a model). The voice is not changed by them. The voice-only file leaves them out.
- **End card.** Rice paper, a cinnabar seal, his name, the source, his channel, and the credit for the paintings.

## Files

| Path | What it is |
|---|---|
| `film.json` | The whole edit, by hand: pieces of speech (source times and caption phrases), shots, the round window (`moon`), the reading line (`tags`), the bowl tones (`underscore`), the thumbnails |
| `timeline.json` | Built from `film.json` by `pipeline/timeline.py`: where each piece and each caption word sits in the film |
| `EDIT.md`, `CREDITS.md` | Built by `pipeline/notes.py` and `pipeline/credits.py`: the cut list and the picture credits |
| `DELIVERY.md` | The note for the owner: title, description, choices, open decisions, what was not checked |
| `used.json` | Source ranges that earlier Shorts already used, so the film does not repeat them (see below) |
| `pipeline/` | The scripts, in the order below. Each one starts with a description of what it reads and writes |
| `assets/fonts/` | EB Garamond (SIL Open Font License, `OFL.txt`) |
| `.work/`, `out/` | Not committed: downloads, intermediates and the finished files |

## Build

Needs Python 3 (made with 3.13) with `numpy`, `Pillow` (built with RAQM), `sherpa-onnx` and `pocketsphinx`, and
ffmpeg 6 built with libx264 and libsoxr. The sheet tools also use the DejaVu Sans font. About 4 GB of disk for
`.work/` and `out/`.

```
python3 -I pipeline/fetch.py              # public recording, speech recogniser, Met catalogue and images
python3 -I pipeline/fetch.py check        # says what is still missing
python3 -I pipeline/transcribe.py ch4-5   # word times for each recording
python3 -I pipeline/transcribe.py intro-ch1
python3 -I pipeline/timeline.py           # film.json -> timeline.json, checks every cut and caption
python3 -I pipeline/audio.py              # the voice track
python3 -I pipeline/underscore.py         # the bowl tones
python3 -I pipeline/mix.py
python3 -I pipeline/render.py --crf 18 --preset slow     # the picture, about 8 minutes on 4 CPUs
python3 -I pipeline/mux.py                # out/keeping-centered.mp4 and out/keeping-centered-voice-only.mp4
python3 -I pipeline/qa.py out/keeping-centered.mp4
python3 -I pipeline/qa.py out/keeping-centered-voice-only.mp4
python3 -I pipeline/thumbs.py             # out/thumbnails/
python3 -I pipeline/credits.py            # CREDITS.md
python3 -I pipeline/notes.py              # EDIT.md
```

One of the two recordings ("Tao Te Ching: Introduction & Reading of Chapter 1") is kept in a private place and is
not fetched by the script. Put it at `.work/src/intro-ch1/source.mp4`; `fetch.py check` confirms it is the right
file by its SHA-256. The cut points in `film.json` are seconds of exactly these two files.

Tools for working on the edit: `show.py`, `pauses.py` and `envelope.py` (find real pauses to cut in),
`met_fetch.py` and `look.py` (fetch a painting and frame shots on it), and
`render.py --stills`, `--sheet`, `--shots` (look at frames without rendering the film).

## Checks

`pipeline/timeline.py` lists anything doubtful in the edit before a frame is drawn: a cut that is not
in a pause, a caption word the recording does not contain, a word that would be on screen too briefly to read,
a source range an earlier Short already used.

`pipeline/qa.py` then reads the finished file itself: its sound, and frames decoded from it. On the final build
both files give the same result:

- Format: H.264 High, 1080x1920, 30 fps, BT.709; AAC 48 kHz stereo; 2:55.9; 5276 frames; picture and sound end
  together; index at the front of the file.
- Sound: true peak -1.4 dBTP, -22.5 LUFS, ends in silence, no click at any join (worst ratio 2.9 against a limit
  of 3).
- Words: a speech recogniser run on the finished file agrees with the 384 shown words except one in each file. In
  the main file it hears "than" as "against" (a bowl tone rings there; the voice-only file is right). In the
  voice-only file it hears "can" as "could", the one word `DELIVERY.md` leaves to the owner's ear.
- Captions: each phrase appears with the voice (the voice follows by a median of 10 ms over 42 phrases; one soft
  "These" by 140 ms), no two captions are ever on screen together, all sit inside the safe area, and the lowest
  contrast against the brightest part of the painting in the caption band, before the halo, is 3.7:1 for the
  off-white words and 2.2:1 for one ochre word ("centered" at 2:41.3; three more ochre words measure 2.9:1).
- Picture: 16 frames decoded from the file match the renderer (39 dB PSNR or better), and the round window shows
  the frame of the recording that its sound comes from at all 27 frames sampled.
- Seven shots are listed for a second look because they pan faster than 75 px a second (four at 76 to 89, one at
  141) or zoom faster than 4% a second (4.5 and 4.6). They were looked at and kept.

`used.json` was compiled by hand from the cut lists of the six earlier Shorts that draw on these two recordings
(three in the older papyrus style, three painting Shorts in the channel's older teaching style). It does not know about
Shorts made after it was written (December 2026). The channel's Reading Shorts had reached chapters 1 to 3 at
that point and use other recordings; readings of chapters 4 and 5, when they are made, would most likely use the
same read-through that this film's reading passages come from (see `DELIVERY.md`). One overlap is known and
accepted: the last 0.065 s of the word "edges" at 1:11.3 is also the first sound of an earlier Short, because he
runs the two sentences together.

## Rights

- The recordings and the words are Dr. Arredondo's. The passages he reads are from Thomas Cleary's translation of
  the Tao Te Ching (*The Essential Tao*), credited on the end card.
- The paintings are public domain (CC0) under the Met's Open Access policy. `CREDITS.md` lists every one.
- EB Garamond is under the SIL Open Font License.

## Not verified

- Nobody has listened to the film. Every statement about sound here comes from measurement and from a speech
  recogniser run on the finished file, not from ears. During the edit two more recognisers were run on the pieces
  as a second opinion; that tool and its models are not part of the repository. The five cuts listed in `EDIT.md`
  and the bowl tones should be heard once on earphones before publishing.
- The read passages were checked against his speech, not against the printed book, so Cleary's wording is as he
  reads it aloud and the captions carry no punctuation.
- Painting titles, artists and dates are as the Met's public dataset gave them on 6 February 2017; the museum's
  web pages were not reachable from the build machine, so later revisions are not reflected.
- A last review after the final render found a few small things that are left as they are. `DELIVERY.md`
  section 10 lists them with their fixes.
- The files were not played on a phone or uploaded, so how YouTube's own encoding treats them is untested.
