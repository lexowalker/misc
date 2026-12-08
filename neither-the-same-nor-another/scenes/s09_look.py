"""9. Look again.

Near darkness, as at the very start, and the single mote at the centre. Three
fainter lights come to stand by it, each as its voice is named and each in its
own tint (Hume's in the gold of scene 2, the Buddha's a paler gold, the
narrator's a soft cool white), and on "And do not decide in advance" they
drift outward, away from it, dimming as they go: set aside. The looking is to
be done alone, with nothing decided beforehand.

Three things are pointed to, one at a time: a sound (ripples, left), a
sensation (a warm bloom, low), and a thought: the faint dust of the whole
frame gathers into a loose cloud and, on the word, into a capital I. The mote
steps aside and regards it. While the questions are asked the sound and the
sensation come once more and pass. No words are shown.

Then the long silence, kept calm. Nothing is added. The I holds for the first
seconds of it; then, the reverse of how it formed, it loosens back into motes,
a loose cloud that drifts slowly outward and dims into the field, which
returns sparse and breathes slowly while its current runs at half pace. Some
seconds in, the mote loses its glow but not its light: the frame loses its
focus, the mote stays, a small white core with a soft warm halo, never out and
always the one clear point in the field (the field keeps back a little round
it, and the mote keeps about twice the light of the brightest motes near it as
the field grows). It drifts slowly back near the centre and hovers there. Only
over the last five seconds does the field thicken, evenly, ready for what
comes back; as it does, the mote's core fills a little and its halo grows a
touch, and whiter, and the brightest of the field are held a little under it,
so that on a phone it keeps about twice the light of any other mote until it
moves.

Then what scene 1 set aside is taken back. On "Now take them back" the mote
comes back to its light and goes on a short arc, with a short trail, up to
where the first word will stand; the field stands back at the centre and the
dust of the other two words returns. On "Your name" the mote brightens and
breaks into a haze, and the first word grows out of it; the second and third
gather from their dust on their cues, set exactly as scene 1 sets them, one
under the other: name, face, history. From then on the mote is the word, and
with the word the figure. Here the words do not blow away. At "feel your weight" a warm pool
spreads on the ground under them, the seated figure of scenes 1, 2 and 8
gathers there, and the words' motes go into it: the
first to the head and shoulders, the second to the trunk, the third to the
legs. The person is back, whole and warm, sitting on the ground. The figure
moves up as in scene 1 and the title gathers under it, set as scene 1 sets
it, the figure as tall on screen and as close above the title as there, the
field thinned in a soft band behind it. The title holds as long as scene 1's,
lets go over about a second as there, and once its dust has cleared and a
moment has passed the sources come in its place, all together, and stay at
full strength with the figure and the field until the film's last fade takes
them all.

The dust, the I and the field are one population of motes from the first
frame to the last. The figure is drawn by common.draw_figure, as elsewhere.

Cues (scene-local defaults in brackets, taken from the recording):
  lo.once [2.5]         "So look once more."            (the mote brightens a little)
  lo.answer [4.2]       "Not for an answer."            (and eases again)
  lo.word [6.4]         "Take nothing on Hume's word, or the Buddha's, or mine."
                                                        (three fainter lights come to it, one on each name)
  lo.advance [11.0]     "And do not decide in advance what you will find."   (they drift outward and dim)
  lo.sound [16.1]       "Here is a sound."              (ripples)
  lo.sensation [19.0]   "Here is a sensation."          (the warm bloom)
  lo.thought [22.2]     "Here is a thought,"            (the dust gathers into a loose cloud)
  lo.I [23.3]           "saying 'I'."                   (the cloud draws into the letter, there as "I" is said)
  lo.whom [26.9]        "Does any of it last? Does any of it obey you? Look."
                                                        (the sound and the sensation come again, and pass)
  lo.silence [32.2]     the silence begins              (the I holds, then loosens into the field; the mote
                                                        loses its glow, not its light)
  lo.silence_end [48.2] the silence ends
  lo.back [48.2]        "Now take them back."           (the field stands back; the words' dust returns; the
                                                        mote comes back to its light and arcs to the first word)
  lo.name [49.7]        "Your name."                    (the mote breaks into the haze the word grows from; each
                                                        word gathers, and stays)
  lo.face [50.7]        "Your face."
  lo.history [51.6]     "Your history."
  lo.weight [53.9]      "And feel your weight, where you are sitting."
                                                        (the ground warms; the figure gathers; the words go into it)
  lo.title [59.9]       the title gathers under the figure (its dust sets out 0.2 s before)
  lo.credits [66.9]     the title lets go 0.15 s after this (and not before it has been whole 4 s); its
                        dust has cleared about 1 s later, and 0.7 s after that the sources fade in, hold
                        at full strength, and go out with the film's last fade
  lo.end [77.9]         (asked for; the sources no longer leave before the last fade)
A cue the timeline does not give keeps its default distance from the cue
before it. Everything that happens inside the silence (the I going out, the
field coming back and thickening, the dimming of the mote and its drift) is placed from
lo.silence and lo.silence_end. Moments inside a sentence that has only one cue (the three
lights, "Look.") are placed by fractions of the gap to the next cue,
measured from the recording.
"""
import math
import numpy as np
from engine import core, ui, motion
from engine.core import Camera, Pal, flow, orbit, ramp, smooth, smoother, mix
from . import common

# ---- words on screen (edit here)
LETTER = 'I'
WORDS = ('name', 'face', 'history')                     # shown at the cues lo.name, lo.face, lo.history
TITLE = 'Neither the Same nor Another'
TITLE_TWO_LINES = 'Neither the Same\nnor Another'      # used only if one line does not fit
CREDITS = [
    'Words and readings from',
    'David Hume · A Treatise of Human Nature, 1739 to 1740',
    'The Questions of King Milinda · tr. T. W. Rhys Davids, 1890',
    'Saṃyutta Nikāya 5.10, 22.22, 22.59, 22.95, 44.10 · rendered from the Pali',
    'Narration: a synthetic voice · Pictures and music made in code',
]
CREDITS_HEADING = 1                  # how many of the first lines are a heading (set apart, quieter)
CREDITS_CLOSING = 1                  # how many of the last lines are set a little apart from the sources

# ---- layout (design pixels)
SAFE_X = (140.0, 1780.0)
SAFE_Y = (80.0, 1000.0)
LETTER_SIZE = 680                    # Cormorant capital I, about 420 px tall
LETTER_AT = (960.0, 496.0)
# the three words, exactly as scene 1 shows them: the same size, places, 7000 motes each, seeds 21.., energy
# 0.40 (scene 1's own WORD_SIZE, WORD_X, WORD_YS and WORD_IN are used when that scene can be read: see _scene1)
WORD_SIZE = 132
WORD_X = 960.0                       # the three words stand one under the other,
WORD_YS = (318.0, 464.0, 610.0)      # where the figure will sit
WORD_IN = 0.7                        # a word is whole and at full strength this long after its cue
WORD_HOLD = 2.8                      # and stays so at least this long (2.5 s + 0.3 s a word)
WORD_N = 7000
WORD_SEED = 21
WORD_E = 0.40
# the title, as scene 1 sets it: its sizes, tracking, mote count, seed and energy, under the figure as there
TITLE_SIZES = (118, 110, 102, common.TITLE, 90, 84)     # the first that fits the safe area is used
TITLE_TRACK = 0.02                                      # tracking, as a fraction of the size
TITLE_AT = (960.0, 742.0)
TITLE_E = 0.5
TITLE_BAND = (0.18, 752.0, 225.0, 1100.0)   # behind the title the field keeps this much of its light, in a soft
                                     # band: its centre (y), half-height and half-width (design px)
TITLE_EARLY = 0.2                    # the title's dust sets out this long before lo.title (within the 0.3 s of sync)
TITLE_IN = 1.7                       # and the title is whole this long after it sets out
TITLE_HOLD = 4.0                     # whole and at full strength at least this long (2.5 s + 0.3 s a word)
TITLE_LATE = 0.15                    # it holds until this long after lo.credits: whole about as long as in scene 1
TITLE_OUT = 1.0                      # it lets go over this long (its dust has cleared by then), as in scene 1
CREDIT_AFTER = 0.7                   # the sources begin this long after the title's dust has cleared: a moment
                                     # with no type on screen
CREDIT_FADE = 0.7                    # all the lines come in together over this long
CREDIT_HOLD = 2.65                   # and keep their full strength until this long before the film's end; from
                                     # there they go out with the picture, in the film's last fade
FILM_FADE = 3.5                      # the length of that last fade (engine/film.py), held off the sources until then
CREDIT_SIZE = 37
CREDIT_TRACKS = (0.10, 0.08, 0.06)   # tracking tried, as fractions of the size: the widest that fits
CREDIT_W = 1630.0                    # the longest line is no wider than this (inside the safe area, 140..1780)
CREDIT_GAP = 50.0                    # line spacing
CREDIT_APART = 18.0                  # extra room under the heading and above the closing line
CREDIT_Y = 830.0                     # centre of the block: the heading clear of the figure's ground

# ---- the stage. The I stands in the plane z = 0, which the camera looks at from DIST.
FOV = 35.0
DIST = 5.0
APERTURE = 0.035
FIG_APERTURE = 0.012                 # the figure is seen through scene 1's lens, so that its dust is fine
K0 = (core.DH / 2) / math.tan(math.radians(FOV) / 2) / DIST          # design px per world unit at z = 0
PULL = 0.85                          # how far the camera draws back from the questions to the end
RISE = 0.273                         # how far (world units at the figure) the camera tilts down to lift the
                                     # figure clear of the title: with FIG_SCALE, the figure then stands over the
                                     # title as tall and as close as in scene 1's title card (63.5 s against 739.5 s)
FIELD_RISE = 0.50                    # how far down the field reaches (as built for the first cut; kept, so the
                                     # dust is where it was)


def _w(px, py, z=0.0):
    """Design pixels -> world position in the plane of the I (as framed when the camera is at DIST)."""
    return np.array([(px - core.DW / 2) / K0, (core.DH / 2 - py) / K0, z])


HOME = _w(960, 540)
SOUND_AT = _w(500, 470)
BLOOM_AT = _w(960, 864)
I_C = _w(*LETTER_AT)
FIG_AT = np.array([0.0, -0.58, 0.0])    # where the figure sits: the ground under it
FIG_SCALE = 1.2                         # the camera stands further back than in scene 1: the figure is drawn this
                                        # much larger, so that it is the same size on screen at the title

SOUND_COL = Pal.gold
BLOOM_COLS = (Pal.ember, Pal.rose)
I_COL = Pal.bone
FIG_COL = mix(Pal.ember, Pal.gold, 0.6)     # the gold it turned toward in scene 8, still warm
GROUND_COLS = (mix(Pal.ember, Pal.rose, 0.45), Pal.ember)        # under the seat, and further out
CREDIT_COL = mix(Pal.gold, Pal.bone, 0.55) * 0.78

RINGS = 5
RING_R = 0.86
AGAIN = 0.55                         # how strongly the sound and the sensation come the second time
N = 28000                            # the dust that becomes the I that becomes the field
E_I = 0.50                           # mote energy in the letter
E_F = 0.70                           # mote energy in the field
CLOUD = 0.40                         # how far toward the letter's light a mote is while it is only cloud
FLOW_AMP = 0.55                      # how far the slow current carries a mote from its home (world units)
DRIFT = np.array([0.012, 0.005, 0.0])    # and the whole field leans the way the film's ambient dust drifts
FIG_SPREAD = 2.0                     # how far out in the field the figure's motes come from
FIG_NUM = 100000                     # motes in the figure (fewer than common.FIG_N, to keep the gathering quick)
GROUND_R = 1.05                      # the warm pool on the ground (world units)

# the three whose word is not to be taken: (where it stands, from HOME; colour). Each its own tint: Hume in the
# gold of scene 2, the Buddha a paler gold, the narrator a soft cool white; none as bright as the mote itself.
OTHERS = (
    (np.array([-0.60, 0.16, 0.0]), Pal.gold),
    (np.array([0.60, 0.20, 0.0]), mix(Pal.gold, Pal.bone, 0.62)),
    (np.array([0.03, -0.52, 0.15]), mix(Pal.bone, Pal.ice, 0.55)),
)
OTHERS_AT = (0.197, 0.452, 0.624)    # when each appears, as fractions of lo.word .. lo.advance, measured from the
                                     # recording: on "Hume's", on "the Buddha's", on "mine" (0.04, 0.05 and 0.06 s
                                     # after each word begins)
OTHER_E = (12.0, 10.5, 10.0)         # each clearly less than the mote itself (25 and more); the paler ones look
                                     # brighter than their energy, so they are given less
OTHER_FROM = 0.38                    # each comes in from this much further out along its own line from the mote
OTHER_IN = 1.2                       # and settles in its place over this long
OTHER_AWAY = ((1.15, 1.15, 0.62), 3.4, 0.10)   # from "And" (just after lo.advance): how far out (world units) each
                                     # drifts (the one below less, to stay inside the frame), over how long, and
                                     # the small step between them; it has dimmed out as it gets there

# where the mote steps aside to regard the I: right of it and a little below its middle, a little nearer
ORBIT_R = 0.95
ORBIT_TILT = (0.50, 0.85)            # (a place on a level ring round the I, seen from a little above)
ORBIT_TH0 = math.radians(-25.0)
SIDE = I_C + ORBIT_R * np.array([math.cos(ORBIT_TH0), ORBIT_TILT[0] * math.sin(ORBIT_TH0),
                                 -ORBIT_TILT[1] * math.sin(ORBIT_TH0)])

# the long silence after "Look.": calm. The I holds a while, then loosens back into motes that drift slowly off
# into the field, which comes back sparse and breathes; the mote stays where it is and dims to the light of the
# brighter motes round it, one among them; the field thickens only at the end, evenly.
I_HOLD = 2.5                         # the I holds this long into the silence (s, from lo.silence)
I_LOOSEN = 4.2                       # then loosens over this long, each of its motes in its own part of it
I_SPREAD = 1.2                       # into a loose cloud this much wider than the one it formed from, dimming there
POINT_DIM = (5.1, 4.5)               # the mote loses its glow from this long after lo.silence, over this long (s)
POINT_FLOOR = (8.5, 13.5, 1.9)       # but not its light: its core keeps this energy while the field is sparse, and
                                     # this once the field has thickened (about twice the brightest field motes
                                     # round it, so that it stays the one clear point on a phone), at this radius (px)
POINT_HALO = (26.0, 7.5)             # with a soft warm halo of this energy and radius (px): about a third of its glow
POINT_REST = (1060.0, 548.0)         # in the silence it drifts slowly back near the centre (design px, as framed at
POINT_SETTLE = 7.5                   # DIST) over this long, from the middle of its dimming, and hovers there
HOVER = 0.014                        # its slow hover there (world units)
POINT_HOLD = (0.40, 60.0)            # the field keeps this much of its light within about this radius (px) of it,
                                     # so that the field's thickening never swallows it
LEAD = (3.6, 0.2)                    # as the field thickens it keeps its lead (on a phone, about twice the light of
                                     # any other mote until it moves): from this long before the thickening ends (at
                                     # lo.silence_end) until this long before, ever so gently, its core fills a little
                                     # and its halo grows a touch, and whiter (never to its light while it was losing
                                     # its glow, at 719 s); and the brightest of the field are held a little under it
LEAD_POINT = (2.5, 17.0, 34.0, 8.6, 0.68)   # by then: the radius (px) and energy of its core, the energy and
                                     # radius (px) of its halo, and how white that halo is (0 gold .. 1 bone; 0.35
                                     # before)
LEAD_HOLD = (0.34, 85.0)             # the field round it keeps this much of its light within about this radius (px)
FIELD_CAP = (0.115, 2.0, 5.0)        # and no field mote looks much brighter than this on a phone (linear light, a
                                     # soft knee: about half the point's there). It comes in over the first seconds of
                                     # the thickening (s), when no mote is yet near it, holds until the point has moved,
                                     # and lets go over this long (s), while the field quiets and stands back for the
                                     # words
SWEEP = (0.20, 1.10, 0.28)           # "Now take them back": from this long after lo.back it comes back to nearly its
                                     # full light and, over this long, arcs (bowed by this fraction of the way) to
                                     # where the first word will stand
SWEEP_TRAIL = 0.22                   # with a short trail (s)
BURST = (0.12, 0.40)                 # on lo.name it brightens over this long, and breaks over this long into the
                                     # haze that the word grows from
BURST_HAZE = 26.0                    # how widely that haze spreads round it on the way (px)
SPARSE = 0.22                       # the field's level through the silence (1 = as when things are taken back)
BREATH = (0.12, 7.5)                 # its slow breath: depth, period (s)
THICKEN = 4.9                        # it thickens evenly over this long before "Now take them back"
CALM = 0.5                           # the current runs this much slower through the silence
WOBBLE = (0.022, 0.008)              # the mote's small living movement (world units): before, and in the silence

# the cues, in order, each with its default distance (seconds) from the one before
CUES = (('lo.once', 2.5), ('lo.answer', 1.7), ('lo.word', 2.2), ('lo.advance', 4.6), ('lo.sound', 5.0),
        ('lo.sensation', 2.9), ('lo.thought', 3.2), ('lo.I', 1.1), ('lo.whom', 3.6), ('lo.silence', 5.2),
        ('lo.silence_end', 16.0), ('lo.back', 0.0), ('lo.name', 1.55), ('lo.face', 0.96), ('lo.history', 0.97),
        ('lo.weight', 2.26), ('lo.title', 6.0), ('lo.credits', 7.0), ('lo.end', 11.0))

_C = {}


# --------------------------------------------------------------------------
# geometry, built once
# --------------------------------------------------------------------------
def _fit_credits():
    """The credit size and tracking at which every line stays inside the safe area."""
    for size in (CREDIT_SIZE, 35, 33, 30, common.LABEL):
        for trk in CREDIT_TRACKS:
            w = max(ui.text.sprite(s, style='label', size=size, S=1.0, tracking=size * trk, upper=True)[1][0]
                    for s in CREDITS)
            if w - 1.2 * size <= CREDIT_W:        # the sprite carries 0.6 * size of padding on each side
                return size, size * trk
    return common.LABEL, common.LABEL * CREDIT_TRACKS[-1]


def _scene1(name, own):
    """A setting of scene 1, whose title and three words are shown again here. It is read from that scene
    so that the two cannot drift apart; this file's own copy is used if scene 1 cannot be read."""
    try:
        from . import s01_nothing as s01
        return type(own)(getattr(s01, name))
    except Exception:
        return own


def _fit_title():
    """The title on one line at the largest size that stays inside the safe area; failing that, on two
    lines (the first where the single line would have been). The same rule, mote count and seed as scene 1."""
    one, two = _scene1('TITLE', TITLE), _scene1('TITLE_TWO_LINES', TITLE_TWO_LINES)
    sizes, track = _scene1('TITLE_SIZES', TITLE_SIZES), _scene1('TITLE_TRACK', TITLE_TRACK)
    for text, lines in ((one, 1), (two, 2)):
        for s in sizes:
            mt = ui.MoteText(text, n=30000, style='title', size=s, tracking=s * track, cx=TITLE_AT[0],
                             cy=TITLE_AT[1] + (lines - 1) * 0.64 * s, seed=5)
            if (mt.tx.min() >= SAFE_X[0] and mt.tx.max() <= SAFE_X[1]
                    and mt.ty.min() >= SAFE_Y[0] and mt.ty.max() <= SAFE_Y[1]):
                return mt
    return mt


def _init():
    C = {}
    # the letter, as mote positions in the plane z = 0
    mt = ui.MoteText(LETTER, n=N, style='title', size=LETTER_SIZE, cx=LETTER_AT[0], cy=LETTER_AT[1], seed=9)
    C['I'] = np.stack([(mt.tx - core.DW / 2) / K0, (core.DH / 2 - mt.ty) / K0, np.zeros(N)], 1)
    C['tw'] = mt.tw

    # where each of those motes lives when it is dust: spread through everything the camera will see
    # (a little further down than up, because the camera tilts down at the end)
    rng = np.random.default_rng(901)
    z = np.where(rng.random(N) < 0.55, np.clip(rng.normal(0.0, 0.9, N), -2.2, 2.2), rng.uniform(-7.5, 2.6, N))
    far = DIST + PULL + 0.05 - z
    th = math.tan(math.radians(FOV) / 2)
    up, down = far * th * 1.2, far * (th * 1.2 + FIELD_RISE / DIST)
    F = np.stack([(rng.random(N) * 2 - 1) * far * th * (core.DW / core.DH) * 1.2,
                  up - rng.random(N) * (up + down), z], 1)
    C['F'] = F
    # most of the dust is fine; some motes are large enough to see one by one; a few are bright
    kind = rng.random(N)
    v = rng.random(N)
    C['fpx'] = np.where(kind < 0.70, 0.6, np.where(kind < 0.94, 0.8 + 0.5 * v, 1.3 + 0.6 * v))
    g = np.where(kind < 0.70, 0.03 + 0.14 * v ** 2, np.where(kind < 0.94, 0.5 + 1.6 * v ** 2, 2.6 + 4.6 * v ** 2))
    coc = APERTURE * K0 * DIST * np.abs(1.0 / DIST - 1.0 / (DIST - z))      # blur radius, design px
    C['fe'] = g * (1.0 + 0.40 * coc ** 1.25)                              # soft discs keep some presence
    u = (rng.random(N) ** 0.6)[:, None]
    warm = Pal.ember[None, :] * (1 - u) + Pal.gold[None, :] * u
    cool = Pal.gold[None, :] * (1 - 0.6 * u) + Pal.dusk[None, :] * (0.6 * u)
    col = np.where(rng.random(N)[:, None] < 0.78, warm, cool)
    hot = np.clip((kind - 0.94) / 0.06, 0.0, 1.0)[:, None] * 0.35           # the bright ones run a little pale
    C['fcol'] = col * (1 - hot) + Pal.bone[None, :] * hot
    C['dl'] = rng.random(N)                          # when it sets out to join the cloud
    C['dl2'] = rng.random(N)                         # when it lets go of the letter
    C['dlb'] = rng.random(N)                         # when it finds its place in the letter
    d = np.linalg.norm((F - C['I'])[:, :2], axis=1)
    C['far'] = np.clip(d / 3.2, 0.0, 1.0)            # far motes take longer to arrive
    # the letter is a gathering, not a solid: a few of its motes never quite settle
    C['rest'] = np.where(rng.random(N) < 0.09, 0.03 + 0.12 * rng.random(N) ** 2, 0.0)
    # the thought before it says anything: a loose cloud where the letter will stand
    C['Cl'] = I_C + rng.standard_normal((N, 3)) * np.array([0.50, 0.42, 0.25])

    # sound: rings of motes, and the point they leave from
    rng = np.random.default_rng(902)
    m = 3000
    C['ring_ang'] = [(np.arange(m) + rng.random(m)) / m * 2 * math.pi for _ in range(RINGS)]
    C['ring_nz'] = [rng.standard_normal((m, 2)) for _ in range(RINGS)]
    C['ring_tw'] = [0.5 + 1.0 * rng.random(m) ** 2 for _ in range(RINGS)]
    C['tick'] = rng.standard_normal((260, 3))

    # sensation: a soft warm mass, denser toward its middle
    rng = np.random.default_rng(903)
    m = 15000
    C['bl_D'] = rng.standard_normal((m, 3))
    C['bl_r'] = np.linalg.norm(C['bl_D'], axis=1)
    C['bl_tw'] = 0.4 + 1.2 * rng.random(m) ** 2
    C['bl_ph'] = rng.random(m)
    C['bl_G'] = rng.standard_normal((70, 3))

    # the three words, built exactly as scene 1 builds them, one under the other
    size, wx, wys = _scene1('WORD_SIZE', WORD_SIZE), _scene1('WORD_X', WORD_X), _scene1('WORD_YS', WORD_YS)
    if len(wys) != len(WORDS):
        wys = WORD_YS
    C['words'] = [ui.MoteText(w, n=WORD_N, style='title', size=size, cx=wx, cy=wys[i], seed=WORD_SEED + i)
                  for i, w in enumerate(WORDS)]
    C['word_in'] = float(np.clip(_scene1('WORD_IN', WORD_IN), 0.3, 1.5))
    # the middle of the first word: where the single mote goes when things are taken back, and breaks into the
    # haze that the word grows from (each of the word's motes with its own small offset in that haze)
    mt = C['words'][0]
    C['w0_at'] = (0.5 * float(mt.tx.min() + mt.tx.max()), 0.5 * float(mt.ty.min() + mt.ty.max()))
    C['haze'] = np.random.default_rng(906).standard_normal((mt.n, 2))
    # where each word's motes go when the figure takes them in: the first word to the head and shoulders,
    # the second to the trunk, the third to the legs, each mote to a place on its own side
    P = common.figure_cloud(FIG_NUM)[0]
    rng = np.random.default_rng(904)
    y = P[:, 1]
    bands = (y > 0.74, (y > 0.36) & (y <= 0.74), y <= 0.36)
    C['w_to'] = []
    for mt, band in zip(C['words'], bands):
        idx = rng.choice(np.flatnonzero(band), size=mt.n, replace=True)
        idx = idx[np.argsort(P[idx, 0])]
        to = np.empty(mt.n, dtype=np.int64)
        to[np.argsort(mt.tx)] = idx
        C['w_to'].append(P[to] * FIG_SCALE + FIG_AT)

    # the ground the figure sits on: a pool of warm motes, densest under the seat, and a soft glow there
    # (in the figure's own measure, so that it keeps its proportion to it)
    rng = np.random.default_rng(905)
    m = 9000
    r = GROUND_R * rng.random(m) ** 0.8
    a = rng.random(m) * 2 * math.pi
    C['gr_P'] = FIG_AT + FIG_SCALE * np.stack([r * np.cos(a), rng.standard_normal(m) * 0.004, 0.08 + r * np.sin(a)], 1)
    C['gr_r'] = r / GROUND_R
    C['gr_tw'] = 0.4 + 1.2 * rng.random(m) ** 2
    C['gr_G'] = FIG_AT + FIG_SCALE * (rng.standard_normal((36, 3)) * np.array([0.30, 0.004, 0.16])
                                      + np.array([0.0, 0.02, 0.12]))

    C['title'] = _fit_title()
    C['credit'] = _fit_credits()
    _C.update(C)
    return _C


# --------------------------------------------------------------------------
# cues and camera
# --------------------------------------------------------------------------
def _cues(ctx, T, C):
    c = {}
    at = 0.0
    for name, gap in CUES:
        at = c[name[3:]] = ctx.cue(name, at + gap)
    # the three fainter lights: each sets out as its owner is named; all withdraw from lo.advance
    gap = max(c['advance'] - c['word'], 1.5)
    c['others'] = [c['word'] + f * gap for f in OTHERS_AT]
    # each thing pointed to has its moment, and has passed before the next is well begun
    a = c['sound']
    c['snd'] = (a, max(a + 1.8, min(a + 4.6, c['sensation'] + 1.2)))
    a = c['sensation']
    c['sens'] = (a, max(a + 2.0, min(a + 5.4, c['thought'] + 0.6)))
    # the I: a cloud from "a thought", the letter from "saying I"; in the silence its light goes out where it stands
    c['in'] = c['thought']
    c['cloud'] = max(c['I'] - c['in'], 0.8) + 0.3          # how long the cloud takes to gather
    c['formed'] = c['I'] + 1.1
    c['rel'] = max(c['silence'] + 0.5, c['formed'] + 1.0)
    # the questions: the sound and the sensation come once more while the I stands, and pass
    q = max(min(c['silence'], c['rel']) - c['whom'], 2.0)
    a = c['whom']
    c['snd2'] = (a, a + min(3.6, 0.7 * q))
    a = c['whom'] + 0.287 * q                               # "Does any of it obey you?"
    c['sens2'] = (a, max(a + 2.0, min(a + 4.6, c['rel'] + 0.4)))
    c['look'] = c['whom'] + 0.693 * q                       # "Look."
    # the silence: the I holds a while (and at least until "Look." has been said), then loosens back into motes
    # as the field comes back sparse; the field thickens evenly over the silence's last seconds
    c['i0'] = max(c['silence'] + I_HOLD, c['look'] + 0.9, c['formed'] + 1.0)
    c['i1'] = c['i0'] + I_LOOSEN
    c['f0'], c['f1'] = c['i0'] + 0.3, c['i1'] + 2.0          # the field comes back
    c['th1'] = max(c['silence_end'], c['f1'] + 1.0)
    c['th0'] = max(c['th1'] - THICKEN, c['f1'])             # and thickens
    # the mote: aside while the I stands; in the silence it stays where it is and dims to one of the brighter motes
    c['side'] = c['thought'] + 1.9
    c['d0'] = max(c['silence'] + POINT_DIM[0], c['i0'] + 1.0)
    c['d1'] = c['d0'] + POINT_DIM[1]
    # taken back: each word gathers on its cue and has formed before the next begins; all three stay
    # until the figure takes them in
    c['w_in'] = [c['name'], c['face'], c['history']]
    c['w_formed'] = [w + C['word_in'] for w in c['w_in']]
    # and the mote, brought back to its light, arcs to where the first word will stand, and is there before
    # "Your name"; on lo.name it breaks into the haze the word grows from
    a = max(c['back'] + SWEEP[0], c['d1'])
    c['sweep'] = (a, max(a + 0.6, min(a + SWEEP[1], c['name'] - 0.15)))
    c['w_rel'] = max(c['weight'] + 0.9, c['w_formed'][2] + WORD_HOLD)      # the last word has had time to be read
    c['w_gone'] = c['w_rel'] + 2.0
    c['fig_in'] = c['weight'] + 0.3
    c['fig_formed'] = max(c['fig_in'] + 3.2, c['w_gone'] + 0.2)
    # end card: the title, held; then, once its dust has cleared, the sources in its place, all together, to stay
    # with the figure until the film's last fade takes them
    c['t0'] = max(c['title'] - TITLE_EARLY, c['fig_formed'] + 0.5)
    c['t_set'] = c['t0'] + TITLE_IN
    c['t_rel'] = max(c['t_set'] + TITLE_HOLD, c['credits'] + TITLE_LATE)
    c['t_gone'] = c['t_rel'] + TITLE_OUT
    c['t1'] = c['t_gone'] + CREDIT_AFTER
    c['k1'] = T + 2.0                                       # (the sources have no fade of their own)
    c['k_hold'] = max(T - CREDIT_HOLD, c['t1'] + CREDIT_FADE)   # they hold at full strength until here
    c['rise'] = (c['t0'] - 2.5, c['t0'] + 3.0)              # the figure moves up to make room, as in scene 1
    return c


def _camera(t, T, c):
    u = float(np.clip(t / max(T, 1.0), -0.05, 1.05))
    push = float(ramp(t, -1.0, c['silence'] + 2.0))            # a slow approach while the three things appear
    pull = float(ramp(t, c['whom'], T + 1.0))                  # and a slow withdrawal from the whole field
    dist = DIST + 0.30 * (1.0 - push) + PULL * pull
    rise = RISE * float(smoother((t - c['rise'][0]) / (c['rise'][1] - c['rise'][0])))
    return Camera(pos=orbit(HOME, dist, -0.03 + 0.06 * u, 0.02), target=HOME - np.array([0.0, rise, 0.0]),
                  fov=FOV, aperture=APERTURE)


# --------------------------------------------------------------------------
# the things pointed to
# --------------------------------------------------------------------------
def _sound(fr, cam, C, u, gain=1.0):
    """Concentric ripples spreading from a point. u runs 0..1 over its time on screen."""
    du = 0.11
    life = 1.0 - (RINGS - 1) * du
    for j in range(RINGS):
        w = (u - j * du) / life
        if not 0.0 < w < 1.0:
            continue
        r = RING_R * (1.0 - (1.0 - w) ** 2.2)
        nz = C['ring_nz'][j]
        rr = r + nz[:, 0] * (0.004 + 0.013 * w)
        ang = C['ring_ang'][j]
        P = SOUND_AT + np.stack([rr * np.cos(ang), rr * np.sin(ang), nz[:, 1] * 0.01], 1)
        e = 0.66 * (1.0 - w) ** 1.5 * float(ramp(w, 0.0, 0.09)) * (0.88 ** j)
        fr.points(cam, P, SOUND_COL, energy=e * gain * C['ring_tw'][j], px=0.6)
        # the point it comes from, struck each time a ring leaves
        fr.points(cam, SOUND_AT + C['tick'] * 0.012, mix(SOUND_COL, Pal.bone, 0.5),
                  energy=2.0 * gain * float(ramp(w, 0.0, 0.08)) * math.exp(-w / 0.10), px=0.6)


def _bloom(fr, cam, C, t, u, gain=1.0):
    """A warmth that swells and passes. u runs 0..1 over its time on screen."""
    env = float(smooth(u / 0.30) * (1.0 - smooth((u - 0.46) / 0.54)))
    if env <= 0:
        return
    swell = 0.28 + 0.72 * float(1.0 - (1.0 - min(u / 0.75, 1.0)) ** 2.4)
    throb = 1.0 + 0.05 * math.sin(u * 17.0) * env
    D, r = C['bl_D'], C['bl_r']
    P = BLOOM_AT + D * (r ** 0.3)[:, None] * (np.array([0.37, 0.21, 0.16]) * swell * throb)
    # the warmth rises a little and thins as it passes
    loose = float(smooth((u - 0.42) / 0.58))
    P = P + flow(P * 2.2, t, speed=0.4, octaves=2, seed=7.0) * (0.02 + 0.10 * loose)
    P[:, 1] += (0.04 + 0.16 * C['bl_ph']) * loose ** 2
    k = np.clip(r / 2.4, 0.0, 0.75)[:, None]
    col = BLOOM_COLS[0][None, :] * (1 - k) + BLOOM_COLS[1][None, :] * k
    fr.points(cam, P, col, energy=0.52 * env * gain * C['bl_tw'] * np.exp(-r * r / 5.0), px=0.6)
    G = BLOOM_AT + C['bl_G'] * (np.array([0.22, 0.11, 0.02]) * swell)
    fr.points(cam, G, mix(BLOOM_COLS[0], BLOOM_COLS[1], 0.3), energy=36.0 * gain * env ** 1.5, px=36.0, kind=0)


# --------------------------------------------------------------------------
# the dust, the I, the field: one population
# --------------------------------------------------------------------------
def _held(t, a, L):
    """The integral of ramp(t, a, a + L) from long before a up to t."""
    x = (t - a) / L
    if x <= 0.0:
        return 0.0
    if x >= 1.0:
        return (t - a) - 0.5 * L
    return L * (x ** 3 - 0.5 * x ** 4)


def _current_time(t, c):
    """The current's own clock: it runs CALM slower through the long silence, easing in and out of it."""
    L = 2.5
    return t - CALM * (_held(t, c['silence'] - 0.5, L) - _held(t, c['silence_end'] + 0.5 - L, L))


def _carry(P, t, c):
    """Where the slow current has taken a mote whose home is P (an offset, world units)."""
    return (flow(P * 0.5, _current_time(t, c), freq=0.9, speed=0.20, octaves=2, seed=3.0) * FLOW_AMP
            + DRIFT * (40.0 * math.tanh((t - c['silence_end']) / 40.0)))


def _stand_back(cam, P, c, t):
    """How much of its light each field mote at P keeps once things are taken back: the field stands
    back where the words, the figure, the title and the sources are, and goes on all round them."""
    k = float(ramp(t, c['back'], c['back'] + 1.6))
    if k <= 0:
        return 1.0
    sx, sy, _, _ = cam.project(P)
    fx, fy, _, kk = cam.project((FIG_AT + np.array([0.0, 0.62 * FIG_SCALE, 0.0]))[None, :])
    # the place of the words and the figure
    q = ((sx - fx[0]) / (1.05 * FIG_SCALE * kk[0])) ** 2 + ((sy - fy[0]) / (1.05 * FIG_SCALE * kk[0])) ** 2
    m = 0.90 * k / (1.0 + q * q)
    # the band of the title, and then the block of the sources
    kt = float(ramp(t, c['t0'] - 0.5, c['t0'] + 1.5))
    if kt > 0:
        kc = float(ramp(t, c['t_rel'], c['t1'] + CREDIT_FADE))
        cy = mix(TITLE_AT[1], CREDIT_Y, kc)
        q = ((sx - TITLE_AT[0]) / 900.0) ** 2 + ((sy - cy) / mix(115.0, 165.0, kc)) ** 2
        core_ = mix(0.86, 0.62, kc) * kt / (1.0 + q * q)
        # and, while the title is up, a soft wide band behind the whole title block in which the field keeps
        # only about TITLE_BAND[0] of its light, so that the fine strokes of the title stand clear on a phone
        kb = kt * (1.0 - float(ramp(t, c['t_rel'], c['t_gone'] + 0.6)))
        if kb > 0:
            dy = (sy - TITLE_BAND[1]) / TITLE_BAND[2]
            dx = (sx - TITLE_AT[0]) / TITLE_BAND[3]
            band = (1.0 - TITLE_BAND[0]) * kb * np.exp(-dy * dy * dy * dy - dx ** 6)
            core_ = np.maximum(core_, band)
        m = m + core_
    return 1.0 - np.clip(np.nan_to_num(m), 0.0, 0.92)


def _dust(fr, cam, C, c, t, quiet, pt=None):
    F = C['F']
    Fp = F + _carry(F, t, c)
    # gathering: first into a loose cloud, then, from "saying I", into the letter
    span = c['cloud']
    ka = smoother((t - c['in'] - C['dl'] * span * 0.3) / (span * (0.35 + 0.35 * C['far'])))
    span = c['formed'] - c['I']
    kb = smoother((t - c['I'] - C['dlb'] * span * 0.35) / (span * 0.65))
    form = ka                                          # 0 dust, 1 gathered (cloud or letter)

    # the field's light: faint at the start. In the silence, once the I has dimmed, it is back, sparse and
    # breathing slowly, and it thickens evenly over the last seconds before "Now take them back"
    if t < c['i0']:
        lvl = 0.16 * float(ramp(t, -1.0, 2.5))
    else:
        back = float(ramp(t, c['f0'], c['f1']))
        br = 1.0 + BREATH[0] * back * math.sin(2.0 * math.pi * (t - c['f0']) / BREATH[1])
        lvl = mix(SPARSE * br, 1.0, float(ramp(t, c['th0'], c['th1']))) * back
    lvl *= quiet
    x, y, z = F[:, 0], F[:, 1], F[:, 2]
    wave = 0.72 + 0.28 * (np.sin(0.42 * x + 0.33 * y - 0.20 * t + 1.1 * np.sin(0.31 * y - 0.27 * x + 0.11 * t))
                          * np.cos(0.36 * y - 0.22 * x + 0.30 * z + 0.15 * t))
    ef = E_F * lvl * C['fe'] * wave * motion.shimmer(N, t, seed=41, rate=0.9, depth=0.7)
    if pt is not None and (pt['hold'] > 0.0 or pt['cap'] > 0.0):
        sx, sy, zz, _ = cam.project(Fp)
        if pt['cap'] > 0.0:
            # as the field thickens, its brightest motes are held a little under the single mote, so that it stays
            # the one clear point: a soft knee on how bright each mote looks on a small screen (its light over the
            # area it is spread on, softened by a phone's scaling, and the glow it raises round itself)
            r = np.minimum(np.sqrt(C['fpx'] ** 2 + cam.coc(np.nan_to_num(zz, nan=1.0)) ** 2), 28.0)
            s2 = np.where(r >= 3.0, 0.5, 1.0) * r * r + 0.75      # a disc as a gaussian of its peak, then the scaling
            pk = ef * (1.0 / (2.0 * np.pi * s2) + 0.008)
            knee = (1.0 + (pk / FIELD_CAP[0]) ** 3) ** (-1.0 / 3.0)
            ef = ef * (1.0 - pt['cap'] * (1.0 - knee))
        if pt['hold'] > 0.0:                           # and round the single mote the field keeps back a little
            d2 = ((np.nan_to_num(sx, nan=-1e4) - pt['x']) ** 2 + (np.nan_to_num(sy, nan=-1e4) - pt['y']) ** 2)
            ef = ef * (1.0 - (1.0 - pt['hold_k']) * pt['hold'] * np.exp(-d2 / (pt['hold_px'] ** 2)))
    if float(form.max()) <= 0.0 or t >= c['i1']:      # dust not yet gathered, or the I has gone out: the field
        ef = ef * _stand_back(cam, Fp, c, t)
        fr.points(cam, Fp, C['fcol'], energy=ef, px=C['fpx'], kind=1, max_px=28.0)
        return
    loose = t > c['i0']
    if loose:                                          # the field coming back while the I loosens into it
        fr.points(cam, Fp, C['fcol'], energy=ef, px=C['fpx'], kind=1, max_px=28.0)

    I = C['I']
    Pi = I + flow(I * 5.0, t, speed=0.35, octaves=2, seed=9.0) * 0.004
    Pi = Pi + flow(I * 0.5 + F * 2.5, t, freq=1.0, speed=0.45, octaves=2, seed=12.0) * C['rest'][:, None]
    Cl = C['Cl']
    if float(kb.min()) < 1.0 or loose:                  # the cloud turns slowly on itself
        Cl = Cl + flow(Cl * 1.6, t, freq=1.0, speed=0.5, octaves=2, seed=14.0) * 0.07
    if float(kb.min()) < 1.0:
        Pi = Cl + (Pi - Cl) * kb[:, None]
    a = (CLOUD * np.sqrt(ka) + (1.0 - CLOUD) * kb) ** 2      # a mote lights as it sets out
    if loose:
        # the reverse of its forming, and slower: mote by mote the letter loosens into a loose cloud, a little
        # wider than the one it came from, turning slowly as it goes; each mote's light falls back to the
        # cloud's and then out, and its colour and size to its colour and size in the field, where the same
        # mote is coming back
        S = c['i1'] - c['i0']
        L = smoother((t - c['i0'] - C['dl2'] * 0.35 * S) / (0.65 * S))
        Lc = I_C + (Cl - I_C) * I_SPREAD
        Pi = Pi + (Lc - Pi) * L[:, None]
        Pi = Pi + flow(I * 0.9 + F * 0.2, t, freq=0.8, speed=0.2, octaves=2, seed=5.0) * (0.35 * L * (1.0 - L))[:, None]
        a = a * (CLOUD + (1.0 - CLOUD) * (1.0 - L)) ** 2
    Q = Fp + (Pi - Fp) * form[:, None]
    # no mote goes straight: each is turned a little by the air on its way in
    Q = Q + flow(I * 0.9 + F * 0.2, t, freq=0.8, speed=0.2, octaves=2, seed=5.0) * (1.8 * form * (1.0 - form))[:, None]
    breath = 1.0 + 0.16 * np.sin(2.4 * I[:, 1] - 1.1 * t)       # a slow light climbs the letter
    eI = E_I * breath * C['tw'] * motion.shimmer(N, t, seed=43, rate=1.1, depth=0.45) * a
    if loose:                                          # its light is handed to the field: the mote there has it
        e = eI * (1.0 - smooth((L - 0.5) / 0.5))
    else:
        e = ef * (1.0 - a) + eI
    col = C['fcol'] * (1.0 - a)[:, None] + I_COL[None, :] * a[:, None]
    fr.points(cam, Q, col, energy=e, px=0.6 + (C['fpx'] - 0.6) * (1.0 - a), kind=1, max_px=28.0)


# --------------------------------------------------------------------------
# the single mote, and the three who looked before
# --------------------------------------------------------------------------
def _others(fr, cam, c, t):
    """Three fainter lights come to stand by the mote, one as each voice is named, each settling in from a
    little further out; on "And do not decide in advance" all three drift outward, away from the mote, and
    dim as they go: set aside."""
    aways, span, step = OTHER_AWAY
    for i, (stand, col) in enumerate(OTHERS):
        t0 = c['others'][i]
        t1 = c['advance'] + 0.07 + step * i                 # "And" begins 0.05 s after the clip
        away = aways[i]
        g = float(ramp(t, t0, t0 + 0.45) * (1.0 - ramp(t, t1 + 0.15, t1 + 0.92 * span)))
        if g <= 0:
            continue
        out_dir = stand / np.linalg.norm(stand)

        def path(tt, stand=stand, out_dir=out_dir, t0=t0, t1=t1, i=i, away=away):
            u = float(smoother((tt - t0) / OTHER_IN))
            x = min(max((tt - t1) / span, 0.0), 1.0)        # it sets off at once, gently, and slows as it goes
            out = (1.0 - (1.0 - x) ** 2) * float(ramp(tt, t1, t1 + 0.5))
            q = HOME + stand + out_dir * (OTHER_FROM * (1.0 - u) + away * out) + np.array([0.0, 0.0, -0.35 * out])
            return q + 0.02 * np.array([math.sin(0.9 * tt + i), math.sin(1.3 * tt + 2.0 * i), 0.0])
        alive = 1.0 + 0.12 * math.sin(t * 1.7 + 2.1 * i)
        motion.draw_seeker(fr, cam, path, t, col, energy=OTHER_E[i] * alive, px=1.9, trail=0.4, n=40, gain=g)


REST = _w(*POINT_REST)


def _point(cam, C, c, t):
    """The single mote now: where it is on screen, the screen path its trail follows, and its light.

    Before the silence it goes where the things pointed to are, and regards the I from the side. In the
    silence it loses its glow but not its light: a small white core with a soft warm halo, the one clear point
    in a field without focus, hovering slowly near the centre. On "Now take them back" it comes back to its
    light and arcs up to where the first word will stand; on lo.name it brightens and breaks into the haze
    that the word grows from. From then on it is the word, and with the word the figure."""
    lean_s = (SOUND_AT - HOME) / np.linalg.norm(SOUND_AT - HOME) * 0.22
    lean_b = (BLOOM_AT - HOME) / np.linalg.norm(BLOOM_AT - HOME) * 0.20
    pts = [(c['snd'][0] - 8.0, HOME), (c['snd'][0] + 2.4, HOME + lean_s), (c['sens'][0] + 2.7, HOME + lean_b),
           (c['side'], SIDE)]
    for i in range(1, len(pts)):                   # keep the waypoints in order whatever the cues do
        pts[i] = (max(pts[i][0], pts[i - 1][0] + 0.3), pts[i][1])
    path = motion.Path(pts, glide=1.9, wobble=0.0)
    d0, d1 = c['d0'], c['d1']
    r0 = mix(d0, d1, 0.45)                         # it sets off back toward the centre as it dims
    s0, s1 = c['sweep']
    wx, wy = C['w0_at']
    t_b = c['name']

    def seek(tt):
        """Its place in the world before it is swept to the word."""
        q = path(tt) + (REST - SIDE) * float(smoother((tt - r0) / POINT_SETTLE))
        amp = mix(WOBBLE[0], HOVER, float(ramp(tt, c['silence'] - 0.5, c['silence'] + 2.0)))
        return q + amp * np.array([math.sin(0.83 * tt), math.sin(1.21 * tt + 1.0), math.sin(0.57 * tt + 2.0)])

    def seek2(tt):
        """Its place on screen (design px)."""
        sx, sy, _, _ = cam.project(seek(tt)[None, :])
        x, y = float(sx[0]), float(sy[0])
        if tt > s0:
            # a short arc from where it hovers to the middle of the first word, bowed out to its right
            u = float(smoother((tt - s0) / (s1 - s0)))
            dx, dy = wx - x, wy - y
            bx, by = x + 0.5 * dx - SWEEP[2] * dy, y + 0.5 * dy + SWEEP[2] * dx
            x = (1 - u) ** 2 * x + 2 * u * (1 - u) * bx + u * u * wx
            y = (1 - u) ** 2 * y + 2 * u * (1 - u) * by + u * u * wy
        return np.array([x, y])

    look = float(ramp(t, c['once'], c['once'] + 1.6) * (1.0 - 0.6 * ramp(t, c['answer'], c['answer'] + 2.5)))
    look += 0.8 * float(ramp(t, c['look'], c['look'] + 0.9) * (1.0 - ramp(t, c['look'] + 1.6, c['look'] + 4.5)))
    hush = 1.0 - 0.5 * float(ramp(t, c['silence'], c['silence'] + 2.0))       # its pulse is quieter in the silence
    alive = 1.0 + hush * (0.14 * math.sin(t * 1.9) + 0.06 * math.sin(t * 4.3 + 1.0))
    e_full, px_full = (25.0 + 20.0 * look) * alive, 2.2 + 0.45 * look
    # in the silence: its glow goes, its light stays, as bright beside the field as the field grows
    dim = float(ramp(t, d0, d1)) * (1.0 - float(ramp(t, s0 - 0.15, s0 + 0.45)))
    thick = float(ramp(t, c['th0'], c['th1']))
    # over the field's last seconds of thickening it keeps its lead: a slightly fuller core and a touch more,
    # and whiter, halo; the brightest of the field are held under it (in _dust) until it has moved
    a = max(c['th1'] - LEAD[0], c['th0'])
    lead = float(smoother((t - a) / max(c['th1'] - LEAD[1] - a, 0.5)))
    floor = mix(mix(POINT_FLOOR[0], POINT_FLOOR[1], thick), LEAD_POINT[1], lead) * (1.0 + 0.06 * math.sin(0.9 * t + 0.4))
    back = 0.92 + 0.08 * (1.0 - float(ramp(t, s0 - 0.15, s0 + 0.45)))         # nearly its full light, swept
    e = math.exp(mix(math.log(e_full * back), math.log(floor), dim))
    px = mix(px_full, mix(POINT_FLOOR[2], LEAD_POINT[0], lead), dim)
    # lo.name: it brightens, and breaks into the haze the word grows from
    gone = float(smooth((t - t_b) / BURST[1]))
    e *= (1.0 + 0.45 * float(ramp(t, t_b, t_b + BURST[0]))) * (1.0 - gone)
    px *= 1.0 + 1.6 * gone
    xy = seek2(t)
    return dict(x=float(xy[0]), y=float(xy[1]), path=seek2, world=seek, e=e, px=px, dim=dim,
                halo=mix(POINT_HALO[0], LEAD_POINT[2], lead) * dim * (1.0 - gone),
                halo_px=mix(POINT_HALO[1], LEAD_POINT[3], lead), halo_w=mix(0.35, LEAD_POINT[4], lead),
                trail=mix(0.9, SWEEP_TRAIL, float(ramp(t, d0, d0 + 1.5))),
                hold=float(ramp(t, d0, d1)) * (1.0 - float(ramp(t, s0, s0 + 0.8))),
                hold_k=mix(POINT_HOLD[0], LEAD_HOLD[0], lead), hold_px=mix(POINT_HOLD[1], LEAD_HOLD[1], lead),
                cap=float(ramp(t, c['th0'], c['th0'] + FIELD_CAP[1])) * (1.0 - float(ramp(t, s0, s0 + FIELD_CAP[2]))),
                on=t < t_b + BURST[1])


def _seeker(fr, cam, c, t, P):
    """The single mote, as _point finds it."""
    g_in = float(ramp(t, -0.6, 2.2))
    if t < c['d0']:                                # as it always was: drawn in the world, with the lens's blur
        motion.draw_seeker(fr, cam, P['world'], t, common.SEEK_COL, energy=P['e'], px=P['px'], gain=g_in)
        return
    if not P['on'] or P['e'] <= 0.0:
        return
    # as motion.draw_seeker draws it (a bright point with a short fading trail, and its glow), on screen; in
    # the silence its own wide glow gives way to a small warm halo
    e, px, dim, n = P['e'] * g_in, P['px'], P['dim'], 140
    us = np.linspace(0.0, 1.0, n)
    pts = np.array([P['path'](t - u * P['trail']) for u in us])
    en = e * 0.018 * (1.0 - us) ** 2.2
    en[0] = e
    rad = np.full(n, px * 0.55)
    rad[0] = px
    fr.points2d(pts[:, 0], pts[:, 1], common.SEEK_COL, energy=en, px=rad)
    if dim < 1.0:
        fr.points2d(pts[:1, 0], pts[:1, 1], common.SEEK_COL, energy=e * 2.5 * (1.0 - dim), px=px * 5.0)
    if P['halo'] > 0.0:
        fr.points2d(pts[:1, 0], pts[:1, 1], mix(Pal.gold, Pal.bone, P['halo_w']), energy=P['halo'] * g_in,
                    px=P['halo_px'])


# --------------------------------------------------------------------------
# taken back: the words, the ground, the figure
# --------------------------------------------------------------------------
def _word(fr, cam, mt, to, t, t_dust, t_in, t_formed, t_rel, t_gone, burst=None):
    """One word made of motes, with the dust, the letters and the light of ui.MoteText.draw, as in
    scene 1. Two things differ, because here the word comes back to stay: its dust is in the air from
    t_dust and gathers from t_in; and at the end the motes do not blow away, they go to `to`, their
    places in the figure (world positions). burst = (x, y, haze): the first word has no dust of its own; it
    grows on its cue out of the single mote, which stands at (x, y) and breaks into it (haze: each mote's
    small offset in the haze on the way)."""
    if t < t_dust or t > t_gone or (burst is not None and t <= t_in):
        return
    n = mt.n
    span = max(t_formed - t_in, 1e-3)
    k = smoother((t - t_in - mt.delay * span * 0.45) / (span * 0.55))
    P = np.stack([mt.tx / 300.0, mt.ty / 300.0, np.full(n, mt.seed * 3.1)], 1)
    wob = flow(P, t, freq=1.4, speed=0.35, octaves=2, seed=mt.seed)
    if burst is None:
        near = 0.45 * float(smooth((t - t_dust) / max(t_in - t_dust, 1e-3)))  # the dust drifts closer, waiting
        k = near + (1.0 - near) * k
        x = mt.sx + (mt.tx - mt.sx) * k + wob[:, 0] * (1.0 - k) * 140.0
        y = mt.sy + (mt.ty - mt.sy) * k + wob[:, 1] * (1.0 - k) * 140.0
        lit = np.clip((k - near) / (1.0 - near), 0.0, 1.0)
        e = WORD_E * mt.tw * (0.25 + 0.75 * lit) * float(ramp(t, t_dust, t_dust + 1.5))
    else:
        # each mote leaves the point in its turn, through a soft haze round it, and opens out to its place in
        # the letters: the word grows out of the point. A mote still in the point has no light of its own.
        bx, by, hz = burst
        spread = (BURST_HAZE * np.sqrt(k) * (1.0 - k))[:, None] * hz + wob[:, :2] * (60.0 * k * (1.0 - k))[:, None]
        x = bx + (mt.tx - bx) * k + spread[:, 0]
        y = by + (mt.ty - by) * k + spread[:, 1]
        e = WORD_E * mt.tw * (0.25 + 0.75 * k) * smooth(k / 0.18)
    col = Pal.bone
    if t > t_rel:
        span2 = max(t_gone - t_rel, 1e-3)
        r = np.clip((t - t_rel - mt.delay * span2 * 0.4) / (span2 * 0.6), 0.0, 1.0)
        rs = smoother(r)
        fx, fy, _, _ = cam.project(to)
        P2 = np.stack([x / 260.0, y / 260.0, np.full(n, 1.7 + mt.seed)], 1)
        w2 = flow(P2, t, freq=1.1, speed=0.3, octaves=2, seed=mt.seed + 4)
        turn = (60.0 * rs * (1.0 - rs))
        x = x + (np.nan_to_num(fx, nan=WORD_X) - x) * rs + w2[:, 0] * turn
        y = y + (np.nan_to_num(fy, nan=WORD_YS[1]) - y) * rs + w2[:, 1] * turn
        e = e * (1.0 - smooth((r - 0.3) / 0.7))
        col = Pal.bone[None, :] * (1.0 - rs)[:, None] + FIG_COL[None, :] * rs[:, None]
    fr.points2d(x, y, col, energy=e, px=0.6)
    return x, y, e, col


def _ground(fr, cam, C, c, t, lev):
    """The ground where the figure sits: a wide pool of warm motes that spreads from under the seat as the
    weight is felt, and stays. The glow of contact comes as the figure settles onto it."""
    a = c['weight']
    g = float(ramp(t, a, a + 2.2))
    if g <= 0:
        return
    felt = 1.0 + 0.7 * float(ramp(t, a + 0.2, a + 1.6) * (1.0 - ramp(t, a + 3.0, a + 7.0)))
    rr = C['gr_r']
    reach = 0.45 + 0.55 * g                                # it spreads from under the seat
    e = np.clip((reach - rr) / 0.3, 0.0, 1.0) * (1.0 - rr * rr) ** 1.2 * (0.45 + 0.55 * np.exp(-(rr / 0.55) ** 2))
    P = C['gr_P']
    P = P + flow(P * 3.0, t, speed=0.3, octaves=2, seed=16.0) * 0.005
    k = np.clip(rr / 0.6, 0.0, 1.0)[:, None]
    col = GROUND_COLS[0][None, :] * (1 - k) + GROUND_COLS[1][None, :] * k
    fr.points(cam, P, col, energy=0.62 * lev * felt * float(ramp(t, a, a + 0.5)) * e * C['gr_tw'], px=0.6)
    sit = float(ramp(t, c['fig_in'] + 0.6, c['fig_formed']))
    fr.points(cam, C['gr_G'], GROUND_COLS[0], energy=4.2 * lev * felt * sit, px=26.0, kind=0)


# --------------------------------------------------------------------------
# the scene
# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _cues(ctx, T, C)
    cam = _camera(t, T, c)

    quiet = 1.0 - 0.30 * float(ramp(t, c['back'], c['back'] + 2.5))        # the field is quieter once things return
    pt = _point(cam, C, c, t)
    _dust(fr, cam, C, c, t, quiet, pt)

    for key, gain in (('snd', 1.0), ('snd2', AGAIN)):
        a, b = c[key]
        if a < t < b:
            _sound(fr, cam, C, (t - a) / (b - a), gain)
    for key, gain in (('sens', 1.0), ('sens2', AGAIN)):
        a, b = c[key]
        if a < t < b:
            _bloom(fr, cam, C, t, (t - a) / (b - a), gain)

    _others(fr, cam, c, t)

    # ---- taken back: the ground, the figure, and the three words that go into it
    card = float(ramp(t, c['t0'] - 0.5, c['t0'] + 2.5))                    # the figure is gentler under the words
    lev = 1.0 - 0.36 * card - 0.10 * float(ramp(t, c['t1'], c['t1'] + 2.5))
    camf = Camera(pos=cam.pos, target=cam.target, fov=FOV, aperture=FIG_APERTURE)
    _ground(fr, camf, C, c, t, lev)
    if t > c['fig_in']:
        if t < c['fig_formed']:
            common.draw_figure(fr, camf, t, c['fig_in'], c['fig_formed'], n=FIG_NUM, color=FIG_COL, energy=lev,
                               offset=FIG_AT, scale=FIG_SCALE, spread=FIG_SPREAD)
        else:                                   # formed: the same motes, without the cost of the gathering
            common.draw_figure(fr, camf, t, n=FIG_NUM, color=FIG_COL, energy=lev, offset=FIG_AT, scale=FIG_SCALE)
    for i, mt in enumerate(C['words']):
        _word(fr, cam, mt, C['w_to'][i], t, c['back'], c['w_in'][i], c['w_formed'][i], c['w_rel'], c['w_gone'],
              burst=(pt['x'], pt['y'], C['haze']) if i == 0 else None)
    # the single mote, over everything: it is the one clear point until it breaks into the first word
    _seeker(fr, cam, c, t, pt)

    # ---- end card: the title as scene 1 sets it, then the sources in its place
    t0, t1 = c['t0'], c['t1']
    C['title'].draw(fr, t, t0, c['t_set'], c['t_rel'], c['t_gone'], energy=TITLE_E, drift=0.6)
    size, trk = C['credit']
    n = len(CREDITS)
    k1 = c['k1']
    # this is the film's last scene, so its end is the film's end, where engine/film.py fades the frame to black
    # over FILM_FADE. The sources are held at full strength through the start of that fade, until k_hold; from
    # there they go out with the picture. (The fade is applied after the tone curve, which is nearly flat at
    # the light of the type, so the type's light is raised by the cube of what the fade takes away: measured,
    # this keeps it within a few per cent of its full strength until k_hold.)
    film_fade = float(smooth((T - min(t, c['k_hold'])) / FILM_FADE))
    hold = 1.0 / max(film_fade, 0.5) ** 3.0
    apart = [CREDIT_APART if (0 < CREDITS_HEADING < n and i == CREDITS_HEADING - 1) or
             (0 < CREDITS_CLOSING < n and i == n - CREDITS_CLOSING - 1) else 0.0 for i in range(n - 1)]
    y = CREDIT_Y - ((n - 1) * CREDIT_GAP + sum(apart)) / 2.0
    for i, s in enumerate(CREDITS):
        head = i < CREDITS_HEADING
        ui.label(fr, t, s, 960.0, y, t1, k1, size=size, tracking=trk, fade=CREDIT_FADE, dim=0.6,
                 color=ui.LABEL_COL if head else CREDIT_COL, gain=hold)
        if i < n - 1:
            y += CREDIT_GAP + apart[i]

    dust = 0.4 + 0.6 * float(ramp(t, c['th0'], c['th1'])) - 0.3 * float(ramp(t, c['back'], c['back'] + 3.0))
    return dict(dust=dust)
