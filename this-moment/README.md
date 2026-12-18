# This moment, which is everything

A watercolour infographic of a handwritten contemplation, painted entirely in code.

The message, top to bottom:

1. This moment is everything, and almost all of it is out of sight. What appears (what we see,
   hear, feel and think) is less than 1% of 1%. What doesn't appear is more than 99.99%.
2. Magnify what appears 10,000x and the same picture repeats: our thoughts and story are a speck,
   less than 1% of 1% of what appears, yet our attention is fixed on it, and we treat it as the
   cause and the truth.
3. Pull on a few threads of what doesn't appear: the mathematics beneath it all -> planets turn,
   seasons change -> weather shifts -> moods follow, and so does everything we do. Behind them,
   countless connections we barely acknowledge. They move us, moment to moment, season to season.
4. More than 99.99% of this moment is unseen, and any of it could be moving us. Yet the part we
   trust as the cause, and as the truth, is our thoughts: less than a millionth of a percent of it.
   Now what?

The page is built on a centre line: the moment as one ensō, with what appears and what doesn't
mirrored on either side, then two matching arched windows joined by one arrow.

## Type

The page is set like an old astronomical plate, in one family (Cormorant Garamond) with two postures:

- **Roman capitals name things**: the title, and one name per figure (FIG. I–III).
- **Italic reads**: commentary at 60 px (one leading, 70), small legends inside and beside the
  pictures at 48 px (one leading, 56).
- **Crimson marks quantities**, and nothing else.
- Quiet plate furniture (PLATE I., FIG. numbers, hairlines, an asterism) in tracked capitals.
- Three axes: the two windows (x 560 and 1840) and the centre (x 1200).

`paint_v1.py` is the first composition, which followed the handwritten sketch's layout.

## How it is made

`watercolor.py` is a small procedural watercolour engine:

- **Subtractive pigment.** Every wash multiplies the paper by its colour raised to a density
  (Beer–Lambert), so overlapping glazes mix like transparent pigment.
- **Washes** are 10–30 stacked, slightly different, recursively deformed polygons. That gives
  soft irregular edges, pigment pooling at the rim (edge darkening), granulation into the
  paper's tooth, and large-scale wet-in-wet mottling.
- **Dry brush** drags separate bristle tracks that break up as the brush runs out of paint
  (used for the ensō, the big arrow and the brace).
- **Lifting** sponges colour back out to the paper (the lit "apparent" and the magnifying lens).
- **Dip-pen ink and type** go on last, feathered slightly into the fibres. Text can follow a curve.

`paint.py` composes the piece. Fonts (SIL Open Font License, from Google Fonts) are in `fonts/`:
Cormorant Garamond (Caveat is only used by `paint_v1.py`).

## Run

```
pip install numpy opencv-python-headless pillow
python3 paint.py          # writes out/this-moment.png (2400 x 3400) and out/this-moment.jpg
```

An optional first argument changes the random seed (the brush's "hand").

## Moving version

```
python3 animate.py        # writes out/this-moment.gif (1080 px tall, loops forever) and out/this-moment.mp4; needs ffmpeg
```

`animate.py` re-paints the whole plate for each frame of one loop (default 36 frames at 10 fps,
in parallel), with `MOMENT_T` set to the point in the loop. The painting's dice are reset at fixed
checkpoints (`reseed` in `paint.py`), so the still paint is identical in every frame and only the
living parts move: the veils inside the moment drift and its stars twinkle, the pinprick breathes,
the tangle of thought writhes, the planet runs its Kepler orbit (quicker past the sun), the planets
turn, rain falls, the mood spiral turns, ripples spread, the dashed threads flow, and light runs
along the great arrow. Arguments: `python3 animate.py [frames] [height] [fps]`. Both outputs fit X (Twitter): the GIF stays inside its 1280 × 1080 cap for animated GIFs.
