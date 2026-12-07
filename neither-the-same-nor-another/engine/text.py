"""Typography: text rendered once to float alpha sprites (PIL + Raqm shaping),
then composited into the HDR frame as light.

Styles are fixed for the whole film (house style):
  quote    Cormorant Garamond, medium weight      quotations, read aloud
  quote_i  Cormorant Garamond Italic              emphasis inside quotations
  title    Cormorant Garamond, light, tracked     title card
  label    Inter Medium, small caps, wide tracking attributions, part labels
  note     Inter Regular                          small notes, sources
"""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

_HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = os.path.join(_HERE, '..', 'assets', 'fonts')

STYLES = {
    'quote':   dict(file='CormorantGaramond.ttf', wght=500),
    'quote_l': dict(file='CormorantGaramond.ttf', wght=400),
    'quote_i': dict(file='CormorantGaramond-Italic.ttf', wght=500),
    'title':   dict(file='CormorantGaramond.ttf', wght=400),
    'label':   dict(file='Inter-Medium.otf', wght=None),
    'note':    dict(file='Inter-Regular.otf', wght=None),
}

_FONT_CACHE = {}
_SPRITE_CACHE = {}


def _font(style, px):
    key = (style, px)
    f = _FONT_CACHE.get(key)
    if f is None:
        st = STYLES[style]
        f = ImageFont.truetype(os.path.join(FONTS, st['file']), px)
        if st['wght'] is not None:
            try:
                f.set_variation_by_axes([st['wght']])
            except Exception:
                pass
        _FONT_CACHE[key] = f
    return f


def _line_width(font, s, tracking):
    if tracking == 0:
        return font.getlength(s)
    return sum(font.getlength(ch) for ch in s) + tracking * max(0, len(s) - 1)


def sprite(text, style='quote', size=64, S=1.0, tracking=0.0, align='center',
           leading=1.28, upper=False):
    """Render text (use \n for line breaks) to a float32 alpha array at output
    scale S. size and tracking are in design pixels. Returns (alpha, (w, h))
    with w, h in design pixels."""
    key = (text, style, size, S, tracking, align, leading, upper)
    hit = _SPRITE_CACHE.get(key)
    if hit is not None:
        return hit
    if upper:
        text = text.upper()
    px = max(4, int(round(size * S)))
    trk = tracking * S
    font = _font(style, px)
    lines = text.split('\n')
    widths = [_line_width(font, ln, trk) for ln in lines]
    asc, desc = font.getmetrics()
    lh = int(round(px * leading))
    pad = int(px * 0.6) + 4
    W = int(max(widths) + pad * 2) + 2
    H = int(lh * (len(lines) - 1) + asc + desc + pad * 2)
    img = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(img)
    y = pad
    for ln, lw in zip(lines, widths):
        if align == 'center':
            x = (W - lw) / 2
        elif align == 'left':
            x = pad
        else:
            x = W - pad - lw
        if trk == 0:
            d.text((x, y), ln, font=font, fill=255)
        else:
            for ch in ln:
                d.text((x, y), ch, font=font, fill=255)
                x += font.getlength(ch) + trk
        y += lh
    a = np.asarray(img, dtype=np.float32) / 255.0
    out = (a, (W / S, H / S))
    _SPRITE_CACHE[key] = out
    return out


def line_sprites(text, **kw):
    """One sprite per line, laid out as a centred block. Returns a list of
    (alpha, dy) where dy is the design-pixel vertical offset of each line's
    centre from the block centre. Lets lines be revealed one at a time."""
    lines = text.split('\n')
    size = kw.get('size', 64)
    leading = kw.get('leading', 1.28)
    lh = size * leading
    n = len(lines)
    out = []
    for i, ln in enumerate(lines):
        a, _ = sprite(ln if ln.strip() else ' ', **kw)
        out.append((a, (i - (n - 1) / 2.0) * lh))
    return out


def mask_points(text, n, style='quote', size=64, tracking=0.0, seed=0, **kw):
    """Sample n points inside the glyphs of `text`. Returns (N,2) design-pixel
    offsets from the block centre (x right, y down). For text made of motes."""
    a, (w, h) = sprite(text, style=style, size=size, S=1.0, tracking=tracking, **kw)
    p = a.ravel().astype(np.float64)
    tot = p.sum()
    if tot <= 0:
        return np.zeros((n, 2))
    rng = np.random.default_rng(seed)
    idx = rng.choice(p.size, size=n, p=p / tot)
    yy, xx = np.divmod(idx, a.shape[1])
    x = xx + rng.random(n) - a.shape[1] / 2.0
    y = yy + rng.random(n) - a.shape[0] / 2.0
    return np.stack([x, y], axis=1)
