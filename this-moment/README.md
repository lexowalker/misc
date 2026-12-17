# This moment, which is everything

A watercolour infographic of a handwritten contemplation, painted entirely in code.

The contemplation: this moment, which is everything, divides into the **apparent**
(< 1% of 1% of …) and the **not apparent** (≥ 99.999… %). Within the apparent, thoughts
and story are smaller again (< 0.01% of 0.01% of …), so why give them so much attention? If
you conceive that the not apparent might affect the apparent just as much (or more) than the
apparent affects itself (if it even does), now what? Examples: celestial motion → weather →
psychology → everything downstream of psychology.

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
