"""2. The search.

The seated figure, where the title left it, and the single mote, attention.
As Hume is named, his name stands under the figure for a while.
The mote goes once round the figure, looking it over from outside. An idea
lights in the head and is traced back along a thread to an experience out in
the dark; the mote is drawn out toward it, then turns round and comes back to
the figure. It goes in at the heart and stumbles on perceptions, pair by pair,
each named beside the body where it is met. Hume's sentence stands underneath.

On "Try it now" the sentence leaves. "If the looking turns unsettling, stop":
the mote stops, and goes down to the feet; the floor is there. "Look for the
one who is looking": it rises into the head and turns round and round. In the
silence the camera goes slowly in after it. The head comes apart into separate
motes and the body's own dust opens into a sky: inside there is only more of
the same, and the mote circling in it. Something does appear, a soft presence,
and a small tight band of effort beside it. The mote turns to face what was
found: it is in view. The camera backs out, the dust falls back into the body
(the figure is whole again, and stays), and the presence is one more light in
it among the eight met before. The mote circles to face itself and cannot.
Then it is left alone: it stays; it goes; and it comes back only together with
something noticed.

Cues (scene-local times on the recorded timeline in brackets; they are also the defaults):
  se.enter [24.41]     "when I enter most intimately into what I call myself"  (the mote goes in)
  se.stumble [28.56]   "I always stumble"                  (the mote stops short; a first, unnamed bloom)
  se.heat se.cold se.light se.shade se.love se.hatred se.pain se.pleasure [31.50 .. 36.53]
                       (a bloom and its word, each on its own word)
  se.never [38.58]     "I never can catch myself ..."      (quotation, line by line as spoken)
  se.try [50.62]       "Try it now."                       (the quotation leaves)
  se.care [52.86]      "If the looking turns unsettling, stop, and feel your feet on the floor."
                       (no words; the mote stops, goes down to the feet, the floor is there)
  se.look [59.62]      "Look for the one who is looking."  (the line on screen; then the camera goes in)
  se.found [73.60]     "Perhaps you found something."      (end of the silence; a presence appears)
  se.seen [80.79]      "whatever you found, you found as something noticed"   (the mote faces it; the camera withdraws)
  se.onemore [84.58]   "It is one more thing in view."     (the eight lights return; it is one among them)
  se.eye [88.66]       "An eye cannot see itself"          (the mote circles to face itself and cannot)
  se.noticing [92.32]  "Then look at the noticing. Does it stay, or come and go with what it notices?"

Moments inside a clip that have no cue of their own are placed from the nearest
cue by the measured time of the word (see _cues).
"""
import math
import numpy as np
from engine import core, shapes, ui, motion, text
from engine.core import Camera, Pal, flow, orbit, rand, ramp, pulse, smooth, smoother, mix, ease_out
from . import common

# ---- the words on screen
HUME = ("“I never can catch myself\nat any time without a perception,\n"
        "and never can observe any thing\nbut the perception.”")
HUME_BY = 'David Hume · A Treatise of Human Nature, 1739'
LOOK = 'Look for the one who is looking.'
NAME = 'David Hume'             # under the figure as Hume is introduced, in scene 4's name-label style:
PART_SIZE = 30                  # the same size, the same fine bracket as wide as the figure's lap,
UNDER = 62                      # and the same gap below the ground it sits on
# name, tint, brightness of its bloom
PERCEPTS = [('heat', Pal.ember, 1.0), ('cold', Pal.ice, 0.9), ('light', Pal.bone, 0.75), ('shade', Pal.dusk, 1.5),
            ('love', Pal.rose, 1.1), ('hatred', core.srgb(0.85, 0.16, 0.12), 1.7), ('pain', Pal.violet, 1.45),
            ('pleasure', Pal.gold, 0.9)]

WORDS_GONE, WORDS_FADE = 0.25, 0.6   # the perception words have gone this long after "I never", fading this long
HUME_Y = 676                    # centre of the four lines, under the figure: the attribution's foot is at
HUME_FADE_IN = 0.9              # about 862, inside 80% of the frame height (864), clear of players' controls
LOOK_Y = 790                    # the instruction: its foot at about 824 (inside 80% of the frame height), nearer the figure
LOOK_SIZE = common.QUOTE        # the italic is lighter than the roman: at the quotation size it reads as large as Hume's card
LOOK_FADE = (0.5, 0.8)          # it comes up on "Look" and holds 4.6 s (2.5 s + 0.3 s a word) before it fades

# ---- the figure (figure coordinates: ground at y = 0, facing +z)
HC = shapes.HEAD_CENTER
# where each perception is stumbled on. The first of each pair is on the screen's left and the
# second on its right, so the words stand in the order they are spoken.
SPOTS = np.array([[-0.075, 0.50, 0.10], [0.085, 0.47, 0.10],      # heat, cold: the belly
                  [-0.048, 0.990, 0.09], [0.050, 0.962, 0.09],    # light, shade: the eyes
                  [-0.070, 0.69, 0.10], [0.080, 0.66, 0.10],      # love, hatred: the heart
                  [-0.100, 0.30, 0.15], [0.090, 0.32, 0.15]])     # pain, pleasure: low in the body
ROW_Y = (0.475, 0.985, 0.715, 0.30)       # height of each pair's two words
ROW_EDGE = (0.47, 0.20, 0.40, 0.57)      # how far out the words begin there: just clear of the body's outline
EYE = np.array([0.0, 1.0, 0.04])         # the mote as "the self": in the head at eye level, where the title scene
EYE_WOB = 0.006                          # left it, stirring this much on film time (both as in scene 1's EYE, EYE_WOB)
BESIDE = np.array([0.44, 0.89, 0.18])    # poised beside the neck, about to go in
CHEST = np.array([0.02, 0.70, 0.09])
STUMBLE_AT = np.array([0.06, 0.40, 0.09])  # where it first stumbles on something
FEET = np.array([0.0, 0.065, 0.47])
FEET_ENDS = np.array([[-0.43, 0.0, 0.12], [0.43, 0.0, 0.12]])   # the ground the seated figure covers (as scene 4)
REST = np.array([0.47, 0.86, 0.40])      # where it ends up after the search, clear of the body
EYE_R, EYE_TURN = 0.14, 1.96             # "an eye cannot see itself": one circle, this wide, run in this long (it ends
EYE_AT, EYE_ARC = 0.34, math.radians(312.0)  # as "you may say" ends), from this long after "eye"; it stops short of
                                         # where it began, by more than its own glow, so a dark gap shows: the ring it
                                         # leaves never closes
EYE_FADE = 0.45                          # and fades this long after it stops
EYE_TRAIL = 1.2                          # how bright that ring is, against the mote's ordinary trail
NOTICE_RING = 0.22                       # and how faint the ring that goes out from it on "Then look at the noticing"
PULSE = (0.27, 1.2)                      # "Then look at the noticing": the mote brightens once, slowly, with a faint
                                         # ring going out from it, from this long after the cue (on "look"), for this long
ORBIT_R = 0.74
IDEA_AT = np.array([0.0, 1.0, 0.04])     # an idea, in the head
EXP_AT = np.array([1.38, 1.04, 0.10])    # the experience it came from, out in the dark
EXP_COL = mix(Pal.gold, Pal.bone, 0.35)

# ---- the camera
T_IN, D_IN, P_IN = np.array([0.0, 0.26, 0.0]), 4.65, 0.05        # as the title scene leaves it
T_STUDY, D_STUDY, P_STUDY = np.array([0.0, -0.056, 0.0]), 4.6, 0.114  # the figure in the upper half (crown at
                                # about 110, base at about 520), from the same eye height as before: room under it
                                # for Hume's sentence and its attribution above the 80% line
T_OUT, D_OUT, P_OUT = np.array([0.0, 0.60, 0.0]), 3.905, 0.0512  # as the next scene takes it up
FOV_IN = 44.0                   # inside the head
PUSH_END = 0.06                 # the push in the silence comes to rest this far in front of the head's centre
TURN_REST = 2.3                 # inside, the camera has finished turning to look out this long before the voice returns,
SKY_HOLD = 0.3                  # and the sky it has come into all but holds still till then, turning only this fast;
                                # it comes back to its pace on "Perhaps you found something"
AHEAD = 1.6                     # and the mote, once the camera is near, keeps about this far ahead of it
AP, AP_IN = 0.012, 0.0045
REFORM = (0.57, 3.47)           # after "whatever you found" the sky begins to fall back into the body at the first (on
                                # "found"), and the camera, coming out, lands on the seated figure at the second, just
                                # before "It is one more thing in view" (seconds)
REFORM_SPREAD = 0.6             # how far apart in that time the motes set off (the head's first, the body's after)
BACK_NEAR = (0.40, 0.8)         # coming out, the camera first leaves the head to this distance from its centre, in this
                                # long, while the sky still stands; from there it backs away at an even pace in how big
                                # the figure looks, as the head and then the body form again

# ---- the sky inside
SKY_R = (1.7, 13.0)             # nearest and farthest of the body's motes once they have opened out
SKY_KEEP = 0.24                 # the share of them that stay lit as stars
G_AT = HC + np.array([0.0, 0.02, -2.6])          # the presence
E_AT = HC + np.array([0.36, 0.13, -2.4])         # the effort: a small tight band
G_HOME = HC + np.array([0.0, 0.045, 0.0])        # where the presence sits once we are outside again
G_COL = mix(Pal.bone, Pal.gold, 0.4)
E_COL = mix(Pal.rose, Pal.bone, 0.72)

_C = {}


# --------------------------------------------------------------------------
# geometry, built once
# --------------------------------------------------------------------------
def _init():
    P, N, tw = common.figure_cloud()
    n = len(P)
    C = dict(n=n)
    C['chest'] = np.exp(-((P[:, 1] - 0.6) / 0.22) ** 2)
    # the sky each mote of the body opens out into: all round the head, near and far
    rng = np.random.default_rng(2202)
    d0 = P - HC
    d0 /= np.maximum(np.linalg.norm(d0, axis=1, keepdims=True), 1e-6)
    far = np.clip((np.linalg.norm(P - HC, axis=1) - 0.12) / 0.4, 0.15, 1.0)[:, None]   # the head opens outward,
    sd = (1.0 - far) * d0 + far * core.sphere_dirs(n, 501)                              # the rest goes every way
    sd = sd + 0.08 * np.random.default_rng(2203).standard_normal(sd.shape)               # (no stars lined up in depth)
    sd /= np.linalg.norm(sd, axis=1, keepdims=True)
    R = SKY_R[0] + (SKY_R[1] - SKY_R[0]) * rng.random(n) ** 1.4
    C['sky'] = sd * R[:, None]                       # relative to the head
    C['sky_w'] = 0.008 + 0.016 * rng.random(n)       # each star drifts round at its own slow rate
    lit_ = rng.random(n) < SKY_KEEP
    C['star'] = np.where(lit_, 0.45 + 7.0 * rng.random(n) ** 6, 0.0)
    C['delay'] = rng.random(n)
    # coming back, the head's motes set off first and the body's after, so the head is round again early
    head = np.clip(1.0 - (np.linalg.norm(P - HC, axis=1) - 0.10) / 0.22, 0.0, 1.0)
    C['delay_back'] = np.clip(0.55 * np.random.default_rng(2204).random(n) + 0.45 * smooth(head) + 0.15 * smooth(head) ** 4,
                              0.0, 1.0)
    C['tw_ph'] = rng.random(n) * 6.2832
    C['tw_sp'] = 0.35 + 0.5 * rng.random(n)

    # the floor: sparse dust thinning away from where the figure sits, and the patch it rests on
    m = 7000
    r = 2.7 * np.sqrt(rng.random(m))
    a = rng.random(m) * 2 * math.pi
    C['floor'] = np.stack([r * np.cos(a), np.full(m, -0.004), r * np.sin(a) + 0.12], 1)
    C['floor_e'] = np.exp(-(r / 1.45) ** 2) * (0.4 + 1.2 * rng.random(m) ** 2)
    m = 2600
    g = rng.standard_normal((m, 2)) * np.array([0.34, 0.26])
    C['seat'] = np.stack([g[:, 0], np.full(m, 0.004), g[:, 1] + 0.16], 1)
    C['seat_e'] = 0.4 + 1.2 * rng.random(m) ** 2

    # the thread from an idea back to its experience
    m = 900
    u = np.sort(rng.random(m))
    B = shapes.bezier(IDEA_AT + np.array([0.03, 0.03, 0.0]), np.array([0.40, 1.36, 0.06]),
                      np.array([0.98, 1.34, 0.10]), EXP_AT, 64)
    uu = np.linspace(0.0, 1.0, 64)
    C['thread'] = np.stack([np.interp(u, uu, B[:, k]) for k in range(3)], 1) + rng.standard_normal((m, 3)) * 0.005
    C['thread_u'] = u
    C['thread_tw'] = 0.5 + 1.0 * rng.random(m) ** 2

    # small soft clusters: the idea, the presence, the knots of effort, the lights that return
    C['ball'] = rng.standard_normal((2600, 3))
    C['ball_tw'] = 0.4 + 1.3 * rng.random(2600) ** 2
    _C.update(C)
    return _C


# --------------------------------------------------------------------------
# timing: everything hangs on the narration cues
# --------------------------------------------------------------------------
def _cues(ctx, T):
    q = ctx.cue
    c = dict(enter=q('se.enter', 24.41), stumble=q('se.stumble', 28.56), never=q('se.never', 38.58),
             try_=q('se.try', 50.62), care=q('se.care', 52.86),
             look=q('se.look', 59.62), found=q('se.found', 73.60), seen=q('se.seen', 80.79),
             onemore=q('se.onemore', 84.58), eye=q('se.eye', 88.66), noticing=q('se.noticing', 92.32), T=T)
    first = c['stumble'] + 2.94
    c['p'] = [q('se.' + name, first + 0.72 * i) for i, (name, _, _) in enumerate(PERCEPTS)]
    for i in range(1, 8):                          # whatever the timeline says, they stay in order
        c['p'][i] = max(c['p'][i], c['p'][i - 1] + 0.3)
    # words without a cue of their own, by their measured distance from the nearest cue
    e = c['enter']
    c['idea'] = e - 12.58          # "Every real IDEA"
    c['comes'] = e - 11.07         # "MUST come from"
    c['exp'] = e - 9.93            # "some EXPERIENCE"
    c['turn'] = e - 7.71           # "So he TURNED his attention"
    c['around'] = e - 6.86         # "AROUND"
    c['david'] = e - 17.85         # "DAVID Hume": his name under the figure, until just before "So he turned"
    c['david1'] = c['turn'] - 0.58  # gone before "So he turned" begins
    c['lines'] = [c['never'] + d for d in (0.0, 1.46, 3.77, 5.37)]      # I never / at any time / and never / but the
    c['stop'] = c['care'] + 1.99   # "STOP"
    c['feel'] = c['care'] + 2.91   # "and FEEL your feet"
    c['floor'] = c['care'] + 3.94  # "on the FLOOR"
    c['effort'] = c['found'] + 4.36      # "A slight EFFORT around the eyes"
    n = c['noticing']
    c['go'] = n + 3.06             # "Does it stay, OR come and go"
    c['come1'] = n + 3.85          # "WITH what it notices"
    c['come2'] = c['come1'] + 2.5
    # Hume's sentence: each line on its own words. It stands through "Do not take his word for
    # it" and leaves on "Try it now"; it has gone well before the next thing is said
    c['q_out'] = 1.1
    c['q1'] = min(max(c['try_'], c['lines'][3] + HUME_FADE_IN + 3.4) + c['q_out'], c['care'] - 0.4)
    # the instruction: there as "Look" is said, at full strength 4.6 s, then gone early in the silence
    c['look0'] = c['look'] + 0.04  # "LOOK for the one who is looking"
    c['look1'] = min(c['look0'] + LOOK_FADE[0] + 4.6 + LOOK_FADE[1], c['found'] - 1.0)
    # the silence is kept calm: the camera goes in slowly, eased in and out, the figure thins into a sky in
    # its last part; the camera has done turning, and the sky all but holds still, for the last two seconds
    # or so before the voice returns
    c['go0'] = c['look'] + 4.53    # 2.68 s after "looking" ends, 9.49 s before the voice returns
    c['turn0'] = c['look'] + 1.0
    c['go1'] = max(c['go0'] + 6.0, c['found'] - 1.49)
    c['turn1'] = max(c['turn0'] + 4.0, min(c['go1'], c['found'] - TURN_REST))
    c['open0'] = c['go0'] + 0.65 * (c['go1'] - c['go0'])
    c['open_d'] = c['go1'] - c['open0']
    c['sky0'] = c['found'] - 3.59  # the phase of the mote's circling in the sky (as it was, so all after is unchanged)
    c['back0'] = c['seen'] + 0.02  # the camera comes out again from here
    c['land'] = c['seen'] + REFORM[1]    # and is on the seated figure here, as "It is one more thing in view" begins
    c['back'] = c['land'] - c['back0']
    c['shut'] = 3.12               # seconds the presence takes to be carried back into the head (home just before "It")
    c['reform'] = c['seen'] + REFORM[0]   # the sky falls back into the body from here (on "you found as something
    c['reform_d'] = c['land'] - c['reform']   # noticed"), the head first, so that it is round before we are out
    c['lights_off'] = c['eye'] - 0.15
    return c


def _ramp_area(t, a, d):
    """The integral of ramp(t, a, a + d) from a to t."""
    x = (t - a) / d
    if x <= 0.0:
        return 0.0
    return d * (x ** 3 - 0.5 * x ** 4 if x < 1.0 else x - 0.5)


def _sky_time(t, c):
    """The clock the sky turns by: it slows as the push settles, so that the field all but holds still
    for the last moments of the silence, and picks up its pace again with "Perhaps you found something"."""
    return t - (1.0 - SKY_HOLD) * (_ramp_area(t, c['turn1'] - 0.2, 1.0) - _ramp_area(t, c['found'], 1.5))


def _unit(v):
    return v / max(float(np.linalg.norm(v)), 1e-9)


def _even(x, e=0.25):
    """0..1 at an even pace, easing in over the first e and out over the last e of the way."""
    x = min(max(x, 0.0), 1.0)
    v = 1.0 / (1.0 - e)
    if x < e:
        return v * x * x / (2.0 * e)
    if x > 1.0 - e:
        return 1.0 - v * (1.0 - x) ** 2 / (2.0 * e)
    return v * (x - e / 2.0)


def _pose(t, c):
    """Where the camera is and which way it looks: (pos, dir, go, back, tgt0, out, dh, turn).
    Opens as the title scene left it and settles with the figure in the upper half of the frame, the
    lower part free for words. In the silence it goes in to the head along the line it sees it on,
    so the head stays where it is on the screen and grows steadily: the distance shrinks by the same
    factor in equal times, eased in and out, and nothing rushes at the end. It comes to rest inside
    the head, looking out through it. It backs out to where the next scene begins."""
    a = float(smoother((t - 0.6) / 9.0))
    tgt0 = mix(T_IN, T_STUDY, a)
    yaw = 0.035 + 0.001 * t - 0.17 * float(smoother((t - 1.5) / 20.0)) + 0.07 * float(smoother((t - 38.0) / 24.0))
    posA = orbit(tgt0, mix(D_IN, D_STUDY, a), yaw, mix(P_IN, P_STUDY, a))
    go = float(smooth((t - c['go0']) / (c['go1'] - c['go0'])))
    back = float(smoother((t - c['back0']) / c['back']))
    v = posA - HC
    D0 = float(np.linalg.norm(v))
    out = v / D0
    dh = D0 * (PUSH_END / D0) ** go
    pos = HC + out * dh
    # it turns, at an even pace through the silence, from the figure to look on out through the head
    turn = _even((t - c['turn0']) / (c['turn1'] - c['turn0']), 0.1)
    drift = 0.10 * math.sin(0.11 * (max(t, c['go1']) - c['look']))     # its slow sway inside (reached evenly, by the mix)
    d_in = np.array([math.sin(drift), 0.012 * math.sin(0.07 * t), -math.cos(drift)])
    d = _unit(mix(_unit(tgt0 - posA), d_in, turn))
    posC = orbit(T_OUT, D_OUT, 0.0021 * (t - c['T']), P_OUT)
    if back > 0.0:
        # coming out: first, quickly, out of the head while the sky still stands; then on out to the seated
        # figure, its distance from the head growing by the same factor in equal times (eased in and out),
        # so that the figure grows smaller at an even pace as it forms again, and nothing lurches
        rc = posC - HC
        dc, d0 = float(np.linalg.norm(rc)), max(float(np.linalg.norm(pos - HC)), 1e-6)
        dn = min(max(BACK_NEAR[0], d0), dc)
        ka = float(smoother((t - c['back0']) / BACK_NEAR[1]))
        kb = _even((t - c['reform']) / c['reform_d'], 0.3)
        pos = HC + _unit(mix((pos - HC) / d0, rc / dc, back)) * (d0 * (dn / d0) ** ka * (dc / dn) ** kb)
    d = _unit(mix(d, _unit(T_OUT - posC), back))
    return pos, d, go, back, tgt0, out, dh, turn


def _camera(t, c, mote):
    """-> (camera, inside 0..1). Focus: the figure; on the way in and inside, the mote."""
    pos, d, go, back, tgt0, _, _, turn = _pose(t, c)
    inside = go * (1.0 - back)
    fpt = mix(mix(tgt0, mote, float(smoother(go / 0.5))), T_OUT, back)
    focus = max(float(np.linalg.norm(fpt - pos)), 0.6)
    near = 1.0 - float(smooth((np.linalg.norm(pos - HC) - 0.3) / 1.2))       # close to the head, or in it
    ap = mix(AP, AP_IN, near)
    if go > 0.0 and t < c['found']:
        # on the way in the focus stays on the head, so that it is seen to come apart into motes, not blur
        # away; it passes to the mote, out ahead, as the head opens into the sky. Close to, the lens stops down
        f_in = mix(max(float(np.linalg.norm(HC - pos)) + 0.12, 0.3), float(np.linalg.norm(mote - pos)),
                   float(smooth((t - c['open0']) / c['open_d'])))
        focus = mix(float(np.linalg.norm(tgt0 - pos)), f_in, float(smoother(go / 0.5)))
        ap = ap * (1.0 - 0.7 * float(pulse(t, c['go0'] + 2.0, c['go1'] + 0.3, 2.0, 1.6)))
    return Camera(pos=pos, target=pos + d * 4.0, fov=35.0 + (FOV_IN - 35.0) * turn * (1.0 - back), focus=focus,
                  aperture=ap), inside


# --------------------------------------------------------------------------
# the mote's way through the scene
# --------------------------------------------------------------------------
class _Flight:
    """A curved path through timed points (cubic Hermite). A point marked True is a
    stop: the mote comes to rest there."""

    def __init__(self, pts):
        self.t = np.array([p[0] for p in pts], dtype=np.float64)
        self.p = np.array([p[1] for p in pts], dtype=np.float64)
        m = np.zeros_like(self.p)
        m[1:-1] = (self.p[2:] - self.p[:-2]) / (self.t[2:] - self.t[:-2])[:, None]
        for i, p in enumerate(pts):
            if len(p) > 2 and p[2]:
                m[i] = 0.0
        self.m = m

    def __call__(self, t):
        ts = self.t
        if t <= ts[0]:
            return self.p[0]
        if t >= ts[-1]:
            return self.p[-1]
        i = int(np.searchsorted(ts, t, side='right')) - 1
        h = ts[i + 1] - ts[i]
        u = (t - ts[i]) / h
        u2, u3 = u * u, u * u * u
        return ((2 * u3 - 3 * u2 + 1) * self.p[i] + (u3 - 2 * u2 + u) * h * self.m[i]
                + (3 * u2 - 2 * u3) * self.p[i + 1] + (u3 - u2) * h * self.m[i + 1])


class _Walk:
    """Hold and glide: the mote arrives at point i at its time, having left the one
    before `glide` seconds earlier (each point has its own glide)."""

    def __init__(self, pts):
        self.t = np.array([p[0] for p in pts], dtype=np.float64)
        self.p = np.array([p[1] for p in pts], dtype=np.float64)
        self.g = np.array([p[2] for p in pts], dtype=np.float64)

    def __call__(self, t):
        ts = self.t
        if t <= ts[0]:
            return self.p[0]
        if t >= ts[-1]:
            return self.p[-1]
        i = int(np.searchsorted(ts, t, side='right'))
        g = min(self.g[i], (ts[i] - ts[i - 1]) * 0.92)
        u = float(smoother((t - (ts[i] - g)) / g))
        return self.p[i - 1] + (self.p[i] - self.p[i - 1]) * u


def _sky_way(a):
    """Where the mote is, relative to the head, as it circles in the sky."""
    return np.array([0.78 * math.sin(a), 0.03 + 0.17 * math.sin(0.7 * a + 1.0), -2.6 + 0.62 * math.cos(a)])


def _eye_run(x):
    """0..1 round the eye circle: away gently, fastest a quarter of the way in, then slowing all the way
    to rest (it has gone most of the way round by the middle of its time)."""
    return x * x * (10.0 - 20.0 * x + 15.0 * x * x - 4.0 * x * x * x)


def _mote(c, t0=0.0):
    """-> seek(tt): where the mote is at time tt (t0: the scene's start in the film)."""
    e = c['enter']
    # out of the head, round the figure once, out toward an experience, round about and back, in at the heart
    o0 = 2.4
    o1 = max(c['idea'] - 1.0, o0 + 4.0)
    pts = [(-5.0, EYE, True), (o0, EYE, True)]
    for j in range(1, 8):
        th = j * math.pi / 4
        lift = 0.16 * max(0.0, 1.0 - (j - 1) / 2.0)     # it leaves from the head, at eye level, then settles lower
        pts.append((o0 + (o1 - o0) * j / 8.0,
                    np.array([ORBIT_R * math.sin(th), 0.74 + 0.10 * (1.0 - math.cos(th)) + lift, ORBIT_R * math.cos(th)])))
    pts += [(o1, np.array([0.04, 0.72, 0.74])),
            (c['idea'] + 0.7, np.array([0.20, 0.66, 0.70])),
            (c['exp'] - 0.1, np.array([0.26, 0.70, 0.68])),
            (c['exp'] + 1.5, np.array([0.96, 0.96, 0.34])),
            (c['turn'], np.array([1.22, 0.90, 0.24])),
            (c['turn'] + 0.47, np.array([1.57, 1.02, 0.18])),
            (c['around'], np.array([1.40, 1.23, 0.14])),
            (c['around'] + 0.6, np.array([1.02, 1.15, 0.16])),
            (c['around'] + 2.2, np.array([0.62, 0.97, 0.20])),
            (c['around'] + 4.2, BESIDE, True),
            (e + 0.05, BESIDE, True),
            (e + 1.7, CHEST, True)]
    for i in range(1, len(pts)):                   # keep the points in order whatever the cues do
        pts[i] = (max(pts[i][0], pts[i - 1][0] + 0.05),) + tuple(pts[i][1:])
    flight = _Flight(pts)
    t_in = pts[-1][0]

    # inside: searching, stumbling on one perception after another, searching on; then the feet; then the head
    w = [(t_in, CHEST, 1.0),
         (max(t_in + 1.0, c['stumble'] - 1.26), np.array([-0.05, 0.56, 0.09]), 1.1),
         (c['stumble'], STUMBLE_AT + np.array([0.0, 0.0, 0.02]), 1.0),
         (c['stumble'] + 1.5, np.array([0.04, 0.60, 0.09]), 1.1)]
    w += [(tp, sp + np.array([0.0, 0.0, 0.03]), 0.8) for tp, sp in zip(c['p'], SPOTS)]
    nv = c['never']
    w += [(nv + 1.4, np.array([0.0, 0.62, 0.09]), 1.8),
          (nv + 4.4, np.array([-0.05, 0.48, 0.09]), 1.8),
          (nv + 7.4, np.array([0.04, 0.78, 0.07]), 1.8),
          (min(nv + 10.9, c['try_'] - 0.6), np.array([-0.02, 0.60, 0.09]), 1.8),
          (c['try_'] + 1.6, EYE, 1.6),              # "Try it now": the one who looks, in the head, at eye level
          (c['stop'], EYE, 1.5),
          (c['floor'], FEET, c['floor'] - c['feel']),
          (c['look'] + 2.0, EYE, 1.9)]
    for i in range(1, len(w)):
        w[i] = (max(w[i][0], w[i - 1][0] + 0.2),) + tuple(w[i][1:])
    walk = _Walk(w)
    t_head = w[-1][0]
    face = G_AT + np.array([-0.21, -0.05, 0.30])       # where it comes to look at what was found
    spot1, spot2 = SPOTS[1] + np.array([0.0, 0.0, 0.04]), SPOTS[4] + np.array([0.0, 0.0, 0.04])
    hop1, hop2 = c['come1'] - 0.12, c['come2'] - 0.2

    def seek(tt):
        if tt < t_in:
            q = flight(tt)
        else:
            q = walk(tt)
        # never quite still (except when it is told to stop). While it rests in the head as the title scene
        # left it, it stirs as it did there, on film time, so that the two scenes draw it in the same place
        still = float(pulse(tt, c['stop'] - 0.3, c['feel'] + 0.2, 0.5, 0.5))
        w = (0.012 * (1.0 - 0.9 * still)) * np.array([math.sin(0.83 * tt), math.sin(1.21 * tt + 1.0),
                                                      math.sin(0.57 * tt + 2.0)])
        w = w * (1.0 - 0.75 * float(pulse(tt, c['look'], c['found'] + 2.0, 1.5, 1.5)))    # all but still in the silence
        hold = 1.0 - float(ramp(tt, o0 - 0.4, o0 + 0.6))
        if hold > 0.0:
            tg = tt + t0
            w = mix(w, EYE_WOB * np.array([math.sin(0.83 * tg), math.sin(1.21 * tg + 1.0), math.sin(0.57 * tg + 2.0)]),
                    hold)
        q = q + w
        if tt > t_head - 0.5:
            # in the head it turns round and round, and is still again before the camera begins to come in
            rh = 0.018 * float(ramp(tt, t_head - 0.4, t_head + 0.9)) * (1.0 - float(ramp(tt, c['go0'] - 2.2, c['go0'] - 0.6)))
            ph = 2.0 * (tt - t_head)
            q = q + np.array([rh * math.sin(ph), 0.006 * math.sin(0.7 * ph), rh * math.cos(ph)])
            if tt > c['go0'] - 2.5:
                # the camera comes in along the line it sees the head on. The mote settles onto that line
                # (a few px) before it starts, and as the camera comes near keeps ahead of it, further along
                # the same line, so that it only drifts as slowly as the camera turns; inside, it rests
                # out in front, in the sky
                _, _, _, _, _, out, dh, _ = _pose(tt, c)
                e0 = EYE - HC
                q = q - (e0 - out * float(e0 @ out)) * float(ramp(tt, c['go0'] - 2.5, c['go0'] + 1.0))
                gap = AHEAD - dh
                q = q - out * (0.5 * (gap + math.sqrt(gap * gap + 0.09)))
            # once something is found it goes out to circle in the sky
            u = float(smoother((tt - c['found']) / 2.5))
            if u > 0:
                q = q + (HC + _sky_way(0.5 * (tt - c['sky0']) + 0.6) - q) * u
            # it turns to what was found, and is carried out again as we withdraw
            s = float(smoother((tt - c['seen'] - 0.15) / 1.7))
            if s > 0:
                q = q + (face - q) * s
                v = float(smoother((tt - c['seen'] - 1.6) / 3.9))
                q = q + (REST - q) * v
            # "an eye cannot see itself": it turns round to look at itself, chasing its own trail round a
            # circle, quickly at first and then more and more slowly, and comes to rest just short of where
            # it began: the ring it draws never closes. It stays where it stopped
            ue = (tt - c['eye'] - EYE_AT) / EYE_TURN
            if ue > 0.0:
                ph = math.pi + EYE_ARC * _eye_run(min(ue, 1.0))
                q = q + EYE_R * np.array([math.cos(ph) + 1.0, math.sin(ph), 0.0])
            # at the end it is wherever something is noticed
            if tt > hop2:
                q = spot2
            elif tt > hop1:
                q = spot1
        return q
    return seek


# --------------------------------------------------------------------------
# things made of motes
# --------------------------------------------------------------------------
def _bloom(fr, cam, t, t0, pos, col, seed, life=2.6, r=0.2, m=800, energy=1.0):
    """A perception: a small bloom of motes that flares, opens and is gone.
    Dense and bright at the heart, thinning outward (as in the next scene)."""
    u = (t - t0) / life
    if not 0.0 < u < 1.0:
        return
    d = core.sphere_dirs(m, 610 + seed)
    q = rand(m, 620 + seed)
    rr = r * (0.10 + 0.90 * float(ease_out(u))) * (0.04 + 0.96 * q)
    Pp = np.asarray(pos) + d * rr[:, None]
    Pp = Pp + flow(Pp * 5.0, t, speed=0.5, octaves=1, seed=float(seed)) * (0.02 * u)
    env = (1.0 - u) ** 1.8 * float(ramp(u, 0.0, 0.07)) * energy
    tw = 0.45 + 1.6 * rand(m, 630 + seed) ** 2
    fr.points(cam, Pp, col, energy=env * tw * (1.25 - q), px=0.6)
    fr.points(cam, np.asarray(pos)[None, :], mix(col, Pal.bone, 0.35),
              energy=34.0 * (r / 0.2) * env * (1.0 - u) * float(ramp(t - t0, 0.0, 0.2)), px=6.0 + 6.0 * u, kind=0)


def _light(fr, cam, C, t, pos, col, level, r=0.03, m=220, seed=0.0, core_px=5.0):
    """A small steady light: a soft heart and a few motes round it."""
    if level <= 0:
        return
    B = C['ball'][:m]
    Pp = np.asarray(pos) + B * (r * 0.5)
    Pp = Pp + flow(Pp * 6.0, t, speed=0.5, octaves=1, seed=seed) * (r * 0.3)
    fr.points(cam, Pp, col, energy=0.9 * level * C['ball_tw'][:m], px=0.6)
    fr.points(cam, np.asarray(pos)[None, :], mix(col, Pal.bone, 0.35), energy=11.0 * level, px=core_px, kind=0)


def _body(fr, cam, C, c, t, mote, glow, inside):
    """The seated figure; near the mote it is lit by it. In the silence its motes open out into
    a sky around the head, and fall back again when the camera withdraws."""
    P, N, tw = common.figure_cloud()
    b = motion.breathe(t)
    Pb = P + N * (C['chest'] * (0.006 * b))[:, None]
    if t < 1.6:
        Q, _, e = motion.gather(Pb, t, -2.4, 1.4, seed=7, spread=1.8)
    else:
        Q, e = Pb, 1.0
    op = float(np.clip(min((t - c['open0']) / c['open_d'], 1.0 - (t - c['reform']) / c['reform_d']), 0.0, 1.0))
    with np.errstate(invalid='ignore'):
        L = np.nan_to_num(shapes.lit(N, cam.pos, Pb), nan=0.5)
    nr = 0.15
    if inside > 0.0 and t < c['found']:
        # going in, right up close, the motes are seen from among them, from the back of the head as much
        # as the front, so they are not dimmed by facing away; and the lens's near plane comes in with them
        # (by "found" every one of them has opened out far off, so the way back out is as it was)
        L = mix(L, 0.55, float(smooth((0.5 - np.linalg.norm(cam.pos - HC)) / 0.3)))
        nr = mix(0.15, 0.04, float(smooth(inside / 0.6)))
    en = 0.15 * tw * L * e
    if t < 2.5:
        # the title scene leaves the figure faint; it comes back up slowly, not in the first moment
        en = en * mix(0.62, 1.0, float(smooth(t / 2.5)))
    if inside > 0.0:
        # seen from close to, the same motes stand further apart: each is a little brighter for it,
        # so that the head comes apart into separate lights and does not simply go dim. On the way in,
        # those the camera is about to pass through fade first, so that nothing rushes at the lens
        zr = (Pb - cam.pos) @ cam.fwd
        z = np.maximum(zr, 0.3)
        en = en * (1.0 + (np.clip((D_STUDY / z) ** 1.2, 1.0, 7.0) - 1.0) * math.sqrt(inside))
        if t < c['found']:
            en = en * smooth((zr - 0.03) / 0.14)
    # near the mote the body is lit by it (computed before any opening, so that it carries on
    # without a break into the first moments of the sky and fades only as each mote opens out)
    d2 = ((Pb - mote) ** 2).sum(1)
    hot = np.exp(-d2 / (2 * 0.13 ** 2)) * glow
    if op <= 0.0:
        Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.005
        if float(hot.max()) > 0.02:
            col = Pal.ember[None, :] + (Pal.bone - Pal.ember)[None, :] * (0.4 * hot)[:, None]
            fr.points(cam, Q, col, energy=en * (1.0 + 2.0 * hot), px=0.55, max_px=14.0, near=nr)
        else:
            fr.points(cam, Q, Pal.ember, energy=en, px=0.55, max_px=14.0, near=nr)
        return op
    if t < c['found']:
        k = smoother((op - 0.35 * C['delay']) / 0.65)
    else:                                          # (every mote is out in the sky between the two)
        k = smoother((op - REFORM_SPREAD * C['delay_back']) / (1.0 - REFORM_SPREAD))
    ang = C['sky_w'] * (_sky_time(t, c) - c['sky0'])
    ca, sa = np.cos(ang), np.sin(ang)
    S = C['sky']
    twk = 0.75 + 0.25 * np.sin(t * C['tw_sp'] + C['tw_ph'])
    if t < c['found']:
        # the silence: the figure thins into a sky slowly. Each mote of the body lets go where it is,
        # drifting only a little way out from the head as it fades, while its star comes up far off,
        # where it will stay, easing out to its place; nothing flies across the view
        b_on = k < 0.999
        Qb = Q[b_on]
        R = Qb - HC
        R /= np.maximum(np.linalg.norm(R, axis=1, keepdims=True), 1e-6)
        kb = k[b_on]
        Qb = Qb + R * (0.08 * kb)[:, None] + flow(Qb * 4.0, t, speed=0.35, octaves=2, seed=7.0) * 0.005
        eb = (en * (1.0 + 2.0 * hot))[b_on] * (1.0 - kb) ** 1.5
        cb = Pal.ember[None, :] + (Pal.bone - Pal.ember)[None, :] * (0.4 * hot[b_on])[:, None]
        fr.points(cam, Qb, cb, energy=eb, px=0.55, max_px=14.0, near=nr)
        s_on = (k > 0.0) & (C['star'] > 0.0)
        ks, g = k[s_on], (0.86 + 0.14 * k[s_on])[:, None]
        Ss = S[s_on]
        Pst = np.stack([HC[0] + Ss[:, 0] * ca[s_on] + Ss[:, 2] * sa[s_on], HC[1] + Ss[:, 1],
                        HC[2] - Ss[:, 0] * sa[s_on] + Ss[:, 2] * ca[s_on]], 1)
        Pst = HC + (Pst - HC) * g
        cs = Pal.ember[None, :] + (Pal.gold - Pal.ember)[None, :] * (0.5 * ks)[:, None]
        fr.points(cam, Pst, cs, energy=C['star'][s_on] * twk[s_on] * ks ** 0.7, px=0.55, max_px=14.0 - 5.0 * ks)
        return op
    hk = hot * (1.0 - k)
    Q = Q + flow(Q * 4.0, t, speed=0.35, octaves=2, seed=7.0) * (0.005 * (1.0 - k))[:, None]
    Sx = HC[0] + S[:, 0] * ca + S[:, 2] * sa
    Sz = HC[2] - S[:, 0] * sa + S[:, 2] * ca
    Q = np.stack([Q[:, 0] + (Sx - Q[:, 0]) * k, Q[:, 1] + (HC[1] + S[:, 1] - Q[:, 1]) * k,
                  Q[:, 2] + (Sz - Q[:, 2]) * k], 1)
    en = en * (1.0 + 2.0 * hk) * (1.0 - k) + C['star'] * twk * k ** 0.7
    col = (Pal.ember[None, :] + (Pal.gold - Pal.ember)[None, :] * (0.5 * k)[:, None]
           + (Pal.bone - Pal.ember)[None, :] * (0.4 * hk)[:, None])
    # each mote's blur cap narrows only as it opens out, so nothing changes size on the first frame
    fr.points(cam, Q, col, energy=en, px=0.55, max_px=14.0 - 5.0 * k, near=nr)
    return op


def _idea(fr, cam, C, c, t):
    """Every real idea must come from some experience: a small light in the head; a thread
    traced back from it; the experience, out in the dark, that it came from."""
    if t < c['idea'] or t > c['turn'] + 1.4:
        return
    out = 1.0 - float(ramp(t, c['turn'] - 0.3, c['turn'] + 1.2))
    k = float(ramp(t, c['idea'], c['idea'] + 0.6)) * out
    arrive = sum(math.exp(-((t - (c['exp'] + 1.25 + 0.8 * j)) / 0.28) ** 2) for j in range(3))
    _light(fr, cam, C, t, IDEA_AT, EXP_COL, k * (0.8 + 0.5 * arrive), r=0.03, seed=3.0)
    if t > c['comes']:
        u = C['thread_u']
        rev = (t - c['comes']) / max(c['exp'] - c['comes'], 0.3)          # the thread runs out from the head
        shown = smooth((rev * 1.08 - u) / 0.08)
        tip = np.exp(-((u - rev) / 0.05) ** 2) * (rev < 1.1)
        wave = np.zeros_like(u)
        for j in range(3):                                               # then light runs back along it
            uw = 1.0 - (t - (c['exp'] + 0.15 + 0.8 * j)) / 1.1
            wave += np.exp(-((u - uw) / 0.07) ** 2) * (0.0 < uw < 1.0)
        fr.points(cam, C['thread'], EXP_COL, energy=0.42 * C['thread_tw'] * shown * (1.0 + 2.0 * tip + 3.0 * wave)
                  * float(1.0 - ramp(t, c['turn'] - 0.5, c['turn'] + 0.6)), px=0.6)
    _bloom(fr, cam, t, c['exp'], EXP_AT, EXP_COL, 40, life=3.4, r=0.30, m=1500, energy=1.25)


def _floor(fr, cam, C, c, t, mote):
    """The floor the figure sits on, and the place where it rests on it."""
    fk = (0.35 * float(ramp(t, c['care'], c['care'] + 1.6)) + 0.65 * float(ramp(t, c['feel'], c['floor'] + 0.5))) \
        * (1.0 - float(ramp(t, c['look'] - 0.3, c['look'] + 2.6)))      # it goes as the mote rises to the head
    if fk <= 0:
        return
    F = C['floor']
    hot = np.exp(-((F - mote) ** 2).sum(1) / (2 * 0.22 ** 2))
    fr.points(cam, F, mix(Pal.ember, Pal.gold, 0.35), energy=0.75 * fk * C['floor_e'] * (1.0 + 3.0 * hot), px=0.7)
    ck = float(ramp(t, c['feel'], c['floor'] + 0.5)) * (1.0 - float(ramp(t, c['look'] - 0.3, c['look'] + 2.2)))
    if ck > 0:
        b = motion.breathe(t)
        fr.points(cam, C['seat'], mix(Pal.rose, Pal.bone, 0.4), energy=0.55 * ck * (0.85 + 0.15 * b) * C['seat_e'],
                  px=0.7)


def _found(fr, cam, C, c, t, mote):
    """What is found in the silence: a soft presence, and a small tight band of effort. Out in
    the sky at first; the presence is carried back into the head as the camera withdraws."""
    g_in = c['found'] + 0.1
    if t <= g_in or t >= c['lights_off']:
        return
    v = float(smoother((t - c['seen'] - 0.3) / c['shut']))
    off = 1.0 - float(ramp(t, c['lights_off'] - 1.2, c['lights_off']))
    seen = float(ramp(t, c['seen'] + 0.5, c['seen'] + 2.3))            # brighter, and plainer, once it is looked at
    G = mix(G_AT, G_HOME, v)
    rad = 0.105 * (1.0 - 0.74 * v)
    beat = 0.86 + 0.14 * math.sin((t - g_in) * 1.7)
    ge = float(ease_out((t - g_in) / 2.6)) * off       # there at once, faintly, then gathering
    B = C['ball']
    Pg = G + B * (rad * 0.5 * (0.8 + 0.2 * beat))
    Pg = Pg + flow(Pg * 3.0, t, speed=0.45, octaves=2, seed=9.0) * (0.18 * rad)
    fr.points(cam, Pg, G_COL, energy=(0.55 + 0.35 * seen) * ge * beat * C['ball_tw'] * (1.0 - 0.55 * v), px=0.6)
    fr.points(cam, G[None, :], mix(G_COL, Pal.bone, 0.3), energy=(9.0 + 9.0 * seen) * ge * beat, px=mix(11.0, 5.0, v),
              kind=0)
    # the effort: it eases as we come out, and is not carried into the head
    ee = float(ramp(t, c['effort'], c['effort'] + 1.6)) * (1.0 - float(ramp(t, c['seen'] + 1.8, c['seen'] + 4.2)))
    if ee > 0:
        E = mix(E_AT, HC + np.array([0.0, 0.01, 0.10]), v)
        m = 700
        Pe = E + B[900:900 + m] * np.array([0.036, 0.008, 0.010])                     # a small tight band
        Pe = Pe + flow(Pe * 9.0, t, speed=1.5, octaves=1, seed=4.0) * 0.005            # with a faint tremor
        fr.points(cam, Pe, E_COL, energy=0.75 * ee * C['ball_tw'][:m], px=0.6)
        fr.points(cam, E[None, :], mix(E_COL, Pal.bone, 0.3), energy=4.0 * ee, px=4.0, kind=0)


def _named(fr, cam, t, word, pts, t0, t1, fade=1.0):
    """A name set under the figure as scene 4 sets its names: a fine bracket as wide as the figure's
    lap, and the word in small capitals beneath it. pts: the two ends of the ground it covers."""
    k = float(ramp(t, t0, t0 + fade) * (1.0 - ramp(t, t1 - fade, t1)))
    if k <= 0:
        return
    sx, sy, z, _ = cam.project(np.asarray(pts, dtype=np.float64))
    if not np.all(z > 0.2):
        return
    x0, x1 = float(np.min(sx)), float(np.max(sx))
    y = float(np.max(sy)) + UNDER
    xs = np.linspace(x0, x1, max(40, int((x1 - x0) / 1.4)))
    fr.points2d(xs, np.full_like(xs, y - 34), ui.LABEL_COL, energy=0.15 * k, px=0.6)
    ys = np.linspace(y - 45, y - 34, 12)
    for xe in (x0, x1):
        fr.points2d(np.full_like(ys, xe), ys, ui.LABEL_COL, energy=0.15 * k, px=0.6)
    ui.label(fr, t, word, 0.5 * (x0 + x1), y, t0, t1, size=PART_SIZE, fade=fade)


def _side_word(fr, t, s, x, y, side, t0, t1, color, fade_out=0.8):
    """A small-caps word that begins (side +1) or ends (side -1) at design px x."""
    k = float(ramp(t, t0, t0 + 0.3) * (1.0 - ramp(t, t1 - fade_out, t1)))
    if k <= 0:
        return
    size = common.LABEL
    a, (w, h) = text.sprite(s, style='label', size=size, S=fr.S, tracking=size * 0.24, upper=True)
    fr.sprite(a, x + side * (w / 2.0 - size * 0.68), y, color=color, opacity=k, dim=0.35)


def _bump(t, t0, d):
    """0 -> 1 -> 0 over [t0, t0 + d], smooth at both ends."""
    x = (t - t0) / d
    return math.sin(math.pi * x) ** 2 if 0.0 < x < 1.0 else 0.0


def _eye_ring(fr, cam, c, seek, t, sg, n=260):
    """"An eye cannot see itself": the trail the mote leaves as it runs round its circle, the whole of
    it since it set off, so that the ring it chases is there to be seen; even along its length, fading
    toward its tail. It stops just short of that tail, and the ring fades."""
    e0 = c['eye'] + EYE_AT
    e1 = e0 + EYE_TURN
    if not e0 < t < e1 + EYE_FADE:
        return
    k = (1.0 - float(ramp(t, e1 - 0.05, e1 + EYE_FADE))) * float(ramp(t, e0, e0 + 0.15)) * sg
    if k <= 0.0:
        return
    span = min(t, e1) - e0
    ts = min(t, e1) - np.linspace(0.0, 1.0, n) * span
    P = np.array([seek(x) for x in ts])
    seg = np.linalg.norm(np.diff(P, axis=0), axis=1)
    if float(seg.sum()) < 1e-4:
        return
    s = np.concatenate([[0.0], np.cumsum(seg)]) / float(seg.sum())       # 0 at the mote, 1 at the tail
    dens = np.concatenate([[seg[0]], 0.5 * (seg[1:] + seg[:-1]), [seg[-1]]]) / 0.004   # as much light per length
    en = EYE_TRAIL * k * np.minimum(dens, 3.0) * (1.0 - 0.78 * s) ** 1.3 * (1.0 - np.exp(-s / 0.02))
    fr.points(cam, P, common.SEEK_COL, energy=en, px=1.7, kind=0)


def _notice_ring(fr, cam, c, t, mote, m=420):
    """A faint ring that goes out from the mote as it brightens on "Then look at the noticing"."""
    x = (t - c['noticing'] - PULSE[0]) / PULSE[1]
    if not 0.0 < x < 1.0:
        return
    r = 0.012 + 0.11 * float(ease_out(x))
    a = np.linspace(0.0, 2 * math.pi, m, endpoint=False)
    P = np.asarray(mote) + np.stack([r * np.cos(a), r * np.sin(a), np.zeros(m)], 1)
    fr.points(cam, P, common.SEEK_COL, energy=NOTICE_RING * (1.0 - x) ** 1.6 * float(ramp(x, 0.0, 0.12)), px=0.7)


# --------------------------------------------------------------------------
# the scene
# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _cues(ctx, T)
    seek = _mote(c, ctx.start)
    mote = seek(t)
    cam, inside = _camera(t, c, mote)

    # ---- how bright the mote is
    sg = 1.0                                        # it is where the title scene left it, at the same strength:
                                                    # the cross-dissolve hands it over without a dip
    if t < c['idea']:                               # dimmer while it passes behind the figure
        sg *= 0.4 + 0.6 * float(smooth((mote[2] + 0.30) / 0.32))
    sg *= 1.0 + 0.5 * float(pulse(t, c['stumble'], c['stumble'] + 0.7, 0.08, 0.5))     # it stumbles on something
    n = c['noticing']
    if t > n:
        # it is looked at; it stays; it goes; and it comes back only together with something noticed
        # "Then LOOK at the noticing": it brightens once, slowly, and on "Does it stay" it holds, a little brighter
        sg *= (1.0 + 0.75 * _bump(t, n + PULSE[0], PULSE[1])
               + 0.2 * float(ramp(t, n + PULSE[0], n + PULSE[0] + 0.6) * (1.0 - ramp(t, c['go'] - 0.4, c['go']))))
        sg *= (1.0 - float(smooth((t - c['go']) / 0.65))
               + float(pulse(t, c['come1'], c['come1'] + 2.15, 0.35, 0.85))
               + float(pulse(t, c['come2'], c['come2'] + 2.15, 0.35, 0.85)))

    # ---- the floor, the body (and the sky it opens into)
    _floor(fr, cam, C, c, t, mote)
    _body(fr, cam, C, c, t, mote, min(sg, 1.0), inside)

    # ---- "In 1739, a Scotsman of twenty-seven, David Hume": the nameless figure is given his name for a while
    _named(fr, cam, t, NAME, FEET_ENDS, c['david'], c['david1'])

    # ---- every real idea must come from some experience
    _idea(fr, cam, C, c, t)

    # ---- "I always stumble on some particular perception or other": the first, not yet named
    _bloom(fr, cam, t, c['stumble'], STUMBLE_AT, EXP_COL, 30, life=2.2, r=0.13, m=500, energy=0.9)

    # ---- what the mote stumbles on, each on its own word, with its name beside the body
    for i, ((name, col, gain), sp) in enumerate(zip(PERCEPTS, SPOTS)):
        tp = c['p'][i]
        if not tp <= t <= tp + 4.2:
            continue
        _bloom(fr, cam, t, tp, sp, col, i, life=2.6, r=0.2, m=800, energy=1.25 * gain)
        side = -1.0 if i % 2 == 0 else 1.0
        sx, sy, z, kk = cam.project(np.array([[side * ROW_EDGE[i // 2], ROW_Y[i // 2], 0.10]]))
        # each stays 4 s, but all have gone by the time the first line of Hume's sentence comes up
        t1 = min(tp + 4.0, c['never'] + WORDS_GONE)
        _side_word(fr, t, name, float(sx[0]), float(sy[0]), side, tp, t1, mix(col, Pal.bone, 0.5) * 0.85,
                   fade_out=WORDS_FADE if t1 < tp + 4.0 else 0.8)

    # ---- "it is one more thing in view": the eight return, small and steady, and what was found is one among them
    if c['onemore'] <= t < c['lights_off']:
        off = 1.0 - float(ramp(t, c['lights_off'] - 1.2, c['lights_off']))
        for i, ((name, col, gain), sp) in enumerate(zip(PERCEPTS, SPOTS)):
            k = float(ramp(t, c['onemore'] + 0.14 * i, c['onemore'] + 0.14 * i + 0.7)) * off
            _light(fr, cam, C, t, sp, col, k * min(gain, 1.3), seed=float(i))
    _found(fr, cam, C, c, t, mote)

    # ---- "does it stay, or come and go with what it notices?"
    _bloom(fr, cam, t, c['come1'], SPOTS[1], PERCEPTS[1][1], 21, life=2.4, r=0.2, m=800, energy=1.25 * PERCEPTS[1][2])
    _bloom(fr, cam, t, c['come2'], SPOTS[4], PERCEPTS[4][1], 24, life=2.4, r=0.2, m=800, energy=1.25 * PERCEPTS[4][2])

    # ---- the single mote
    alive = 1.0 + 0.12 * math.sin(t * 1.9) + 0.05 * math.sin(t * 4.3 + 1.0)
    trail = 0.9 if t < n else mix(0.9, 0.02, float(ramp(t, n + 0.3, n + 1.5)))
    trail *= 1.0 - 0.85 * float(pulse(t, c['look'] + 1.0, c['found'] + 1.5, 1.5, 1.0))     # no streak in the silence
    e0 = c['eye'] + EYE_AT
    if t > e0:
        # round the eye circle the trail is drawn on its own (_eye_ring); after it only what has stayed still
        trail = min(trail, max(t - e0 - EYE_TURN, 0.02))
    motion.draw_seeker(fr, cam, seek, t, common.SEEK_COL, energy=66.0 * alive, px=2.5, trail=trail, gain=sg)
    _eye_ring(fr, cam, c, seek, t, sg)
    _notice_ring(fr, cam, c, t, mote)

    # ---- Hume's sentence, under the figure, each line as it is spoken
    ui.quote(fr, t, HUME, c['never'], c['q1'], cy=HUME_Y, size=common.QUOTE_SMALL, times=c['lines'],
             fade_in=HUME_FADE_IN, fade_out=c['q_out'])
    ka = float(ramp(t, c['lines'][3] + 0.15, c['lines'][3] + 0.9) * (1.0 - ramp(t, c['q1'] - c['q_out'], c['q1'])))
    if ka > 0:
        a, _ = text.sprite(HUME_BY, style='label', size=common.LABEL, S=fr.S, tracking=common.LABEL * 0.24, upper=True)
        fr.sprite(a, 960.0, HUME_Y + 1.5 * common.QUOTE_SMALL * 1.3 + 56 + common.QUOTE_SMALL * 0.35,
                  color=ui.ATTR_COL, opacity=ka, dim=0.33)

    # ---- the instruction stays on screen as the silence begins
    ui.quote(fr, t, LOOK, c['look0'], c['look1'], cy=LOOK_Y, size=LOOK_SIZE, style='quote_i', fade_in=LOOK_FADE[0],
             fade_out=LOOK_FADE[1])
    return dict(dust=1.0 - 0.6 * inside)
