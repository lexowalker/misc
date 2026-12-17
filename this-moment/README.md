# This moment, which is everything

A watercolour infographic of a handwritten contemplation, painted entirely in code.

The message, top to bottom:

1. This moment is everything, and almost all of it is out of sight. What appears (what we see,
   hear, feel and think) is less than 1% of 1%. What doesn't appear is more than 99.99%.
2. Inside what appears, our thoughts and story are a sliver of that sliver, yet they get almost
   all of our attention.
3. Everything else is quietly at work (planets turn, weather shifts, moods follow, and so does
   everything we do), yet it gets almost none of our attention.
4. The unseen moves us at least as much as our thoughts do (if they do at all).
5. So why give our thoughts nearly all of our attention? Now what?

The page is built on a centre line: the moment as one ensō, with what appears and what doesn't
mirrored on either side, then two matching arched windows joined by one arrow.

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
Cormorant Garamond and Caveat.

## Run

```
pip install numpy opencv-python-headless pillow
python3 paint.py          # writes out/this-moment.png (2400 x 3400) and out/this-moment.jpg
```

An optional first argument changes the random seed (the brush's "hand").
