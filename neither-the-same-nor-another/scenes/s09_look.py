"""9. Look again.

Near darkness, as at the very start, and the single mote at the centre. Three
things are pointed to, one at a time: a sound (ripples, left), a sensation (a
warm bloom, low), and a thought: the faint dust of the whole frame gathers
into a capital I. The mote steps aside and regards it. "To whom does it
appear?" Then the long silence. Nothing is added. The I loosens and its
motes go back out to where they came from, so that the dark fills with one
slow, living field. The mote circles once where the I stood, slows, is
carried off by the same current as everything else and dims until it is one
more mote. Over the field: the title, then the sources.

The dust, the I and the field are one population of motes from the first
frame to the last. Nothing is added and nothing is taken away.

Cues (scene-local defaults in brackets):
  lo.once [1.5]        "So look once more."            (the mote brightens a little)
  lo.answer [4]        "Not for an answer."            (and eases again)
  lo.sound [7]         "Here is a sound."              (ripples)
  lo.sensation [11]    "Here is a sensation."          (the warm bloom)
  lo.thought [15]      "Here is a thought,"            (the dust begins to gather)
  lo.I [17]            "saying 'I'."                   (the I is there)
  lo.whom [20.5]       "To whom does it appear?"       (the question, lower third)
  lo.silence [23]      the silence begins              (the question fades, the I loosens)
  lo.silence_end [40]  the silence ends
  lo.title [41.5]      the title fades in
  lo.credits [48]      the credits replace the title
  lo.end [58]          the credits have gone (never later than 3.6 s before T)
A cue the timeline does not give keeps its default distance from the cue
before it. Everything that happens inside the silence (the loosening, the
circle, the dimming of the mote) is placed by fractions of lo.silence ..
lo.silence_end.
"""
import math
import numpy as np
from engine import core, ui, motion
from engine.core import Camera, Pal, flow, orbit, ramp, smooth, smoother, mix
from . import common

# ---- words on screen (edit here)
LETTER = 'I'
QUESTION = 'To whom does it appear?'
TITLE = 'Neither the Same nor Another'
CREDITS = [
    'Words and readings from',
    'David Hume · A Treatise of Human Nature, 1739 to 1740',
    'The Questions of King Milinda · tr. T. W. Rhys Davids, 1890',
    'Saṃyutta Nikāya 5.10, 22.22, 22.59, 22.95, 44.10',
]
CREDITS_HEADING = 1                  # how many of the first lines are a heading (set apart, quieter)

# ---- layout (design pixels)
LETTER_SIZE = 680                    # Cormorant capital I, about 420 px tall
LETTER_AT = (960.0, 520.0)
QUESTION_SIZE = 46
QUESTION_Y = 884.0
TITLE_Y = 540.0
CREDIT_SIZE = 32
CREDIT_GAP = 80.0                    # line spacing
CREDIT_HEAD_GAP = 28.0               # extra room under the heading
CREDIT_Y = 540.0                     # centre of the block
SAFE_W = 1640.0                      # x 140..1780

# ---- the stage. The I stands in the plane z = 0, which the camera looks at from DIST.
FOV = 35.0
DIST = 5.0
APERTURE = 0.035
K0 = (core.DH / 2) / math.tan(math.radians(FOV) / 2) / DIST          # design px per world unit at z = 0
PULL = 0.85                          # how far the camera draws back from the silence to the end


def _w(px, py, z=0.0):
    """Design pixels -> world position in the plane of the I (as framed when the camera is at DIST)."""
    return np.array([(px - core.DW / 2) / K0, (core.DH / 2 - py) / K0, z])


HOME = _w(960, 540)
SOUND_AT = _w(500, 470)
BLOOM_AT = _w(960, 850)
I_C = _w(*LETTER_AT)

SOUND_COL = Pal.gold
BLOOM_COLS = (Pal.ember, Pal.rose)
I_COL = Pal.bone
CREDIT_COL = mix(Pal.gold, Pal.bone, 0.55) * 0.78

RINGS = 5
RING_R = 0.86
N = 26000                            # the dust that becomes the I that becomes the field
E_I = 0.50                           # mote energy in the letter
E_F = 0.70                           # mote energy in the field
FLOW_AMP = 0.55                      # how far the slow current carries a mote from its home (world units)
DRIFT = np.array([0.012, 0.005, 0.0])    # and the whole field leans the way the film's ambient dust drifts

# the mote's one circle around the place where the I stood: a level ring seen from a little above
ORBIT_R = 0.95
ORBIT_TILT = (0.50, 0.85)            # how much of the ring's depth shows as height, and as depth
ORBIT_TH0 = math.radians(205.0)      # where it waits: left of the I and a little below its middle
ORBIT_TURNS = 1.04
SIDE = I_C + ORBIT_R * np.array([math.cos(ORBIT_TH0), ORBIT_TILT[0] * math.sin(ORBIT_TH0),
                                 -ORBIT_TILT[1] * math.sin(ORBIT_TH0)])

# the cues, in order, each with its default distance (seconds) from the one before
CUES = (('once', 1.5), ('answer', 2.5), ('sound', 3.0), ('sensation', 4.0), ('thought', 4.0), ('I', 2.0),
        ('whom', 3.5), ('silence', 2.5), ('silence_end', 17.0), ('title', 1.5), ('credits', 6.5), ('end', 10.0))

_C = {}


# --------------------------------------------------------------------------
# geometry, built once
# --------------------------------------------------------------------------
def _fit_credits():
    """The credit size and tracking at which every line stays inside the safe area."""
    for size in (CREDIT_SIZE, 30, common.LABEL):
        for trk in (0.24, 0.20, 0.16, 0.12):
            w = max(ui.text.sprite(s, style='label', size=size, S=1.0, tracking=size * trk, upper=True)[1][0]
                    for s in CREDITS)
            if w - 1.2 * size <= SAFE_W:          # the sprite carries 0.6 * size of padding on each side
                return size, size * trk
    return common.LABEL, common.LABEL * 0.12


def _init():
    C = {}
    # the letter, as mote positions in the plane z = 0
    mt = ui.MoteText(LETTER, n=N, style='title', size=LETTER_SIZE, cx=LETTER_AT[0], cy=LETTER_AT[1], seed=9)
    C['I'] = np.stack([(mt.tx - core.DW / 2) / K0, (core.DH / 2 - mt.ty) / K0, np.zeros(N)], 1)
    C['tw'] = mt.tw

    # where each of those motes lives when it is dust: spread through everything the camera will see
    rng = np.random.default_rng(901)
    z = np.where(rng.random(N) < 0.55, np.clip(rng.normal(0.0, 0.9, N), -2.2, 2.2), rng.uniform(-7.5, 2.6, N))
    far = DIST + PULL + 0.05 - z
    th = math.tan(math.radians(FOV) / 2)
    F = np.stack([(rng.random(N) * 2 - 1) * far * th * (core.DW / core.DH) * 1.2,
                  (rng.random(N) * 2 - 1) * far * th * 1.2, z], 1)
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
    C['dl'] = rng.random(N)                          # when it sets out to join the letter
    C['dl2'] = rng.random(N)                         # when it lets go of it
    d = np.linalg.norm((F - C['I'])[:, :2], axis=1)
    C['far'] = np.clip(d / 3.2, 0.0, 1.0)            # far motes take longer to arrive
    # the letter is a gathering, not a solid: a few of its motes never quite settle
    C['rest'] = np.where(rng.random(N) < 0.09, 0.03 + 0.12 * rng.random(N) ** 2, 0.0)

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

    # the mote's circle: it starts from rest, keeps an even pace on screen, and slows for most of the way round
    g = np.linspace(0.0, 1.0, 400)
    sp = smooth(g / 0.24) * (1.0 - smooth((g - 0.42) / 0.58)) ** 0.9
    E = np.cumsum(sp)
    E = (E - E[0]) / (E[-1] - E[0])
    th = ORBIT_TH0 + ORBIT_TURNS * 2 * math.pi * g
    arc = np.cumsum(np.hypot(np.sin(th), ORBIT_TILT[0] * np.cos(th)))
    arc = (arc - arc[0]) / (arc[-1] - arc[0])
    C['og'], C['oth'] = g, np.interp(E, arc, th)       # time 0..1 -> angle

    C['credit'] = _fit_credits()
    _C.update(C)
    return _C


# --------------------------------------------------------------------------
# cues and camera
# --------------------------------------------------------------------------
def _cues(ctx, T):
    c = {}
    at = 0.0
    for name, gap in CUES:
        at = c[name] = ctx.cue('lo.' + name, at + gap)
    # each thing pointed to has its moment, and has passed before the next is well begun
    a = c['sound'] - 0.1
    c['snd'] = (a, max(a + 1.8, min(a + 4.6, c['sensation'] + 1.2)))
    a = c['sensation'] - 0.3
    c['sens'] = (a, max(a + 2.0, min(a + 5.4, c['thought'] + 1.4)))
    # the I: gathering, there, loosening, gone back to dust
    c['in'] = c['thought'] - 0.4
    c['formed'] = max(c['I'] + 0.7, c['in'] + 2.4)
    c['rel'] = max(c['silence'] + 0.5, c['formed'] + 1.0)
    D = max(c['silence_end'] - c['rel'], 6.0)
    c['gone'] = c['rel'] + min(0.72 * D, 15.0)
    # the mote: aside while the I stands, once round the place where it stood, then one of the motes
    c['side'] = max(c['I'] - 0.3, c['thought'] + 1.0)
    c['c0'] = c['rel'] + min(0.15 * D, 3.5)
    c['c1'] = c['c0'] + min(0.64 * D, 11.5)
    c['d0'] = c['c0'] + 0.70 * (c['c1'] - c['c0'])
    c['d1'] = c['d0'] + min(0.33 * D, 7.5)
    # end card: the title, then the credits in its place, all gone before the film's last fade
    c['t0'] = c['title']
    c['t1'] = max(c['credits'] + 0.3, c['t0'] + 3.0)
    c['k1'] = max(min(c['end'], T - 3.6), c['t1'] + 2.5)
    return c


def _camera(t, T, c):
    u = float(np.clip(t / max(T, 1.0), -0.05, 1.05))
    push = float(ramp(t, -1.0, c['silence'] + 2.0))            # a slow approach while the three things appear
    pull = float(ramp(t, c['whom'], T + 1.0))                  # and a slow withdrawal from the whole field
    dist = DIST + 0.30 * (1.0 - push) + PULL * pull
    return Camera(pos=orbit(HOME, dist, -0.03 + 0.06 * u, 0.02), target=HOME, fov=FOV, aperture=APERTURE)


# --------------------------------------------------------------------------
# the things pointed to
# --------------------------------------------------------------------------
def _sound(fr, cam, C, u):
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
        fr.points(cam, P, SOUND_COL, energy=e * C['ring_tw'][j], px=0.6)
        # the point it comes from, struck each time a ring leaves
        fr.points(cam, SOUND_AT + C['tick'] * 0.012, mix(SOUND_COL, Pal.bone, 0.5),
                  energy=2.0 * float(ramp(w, 0.0, 0.08)) * math.exp(-w / 0.10), px=0.6)


def _bloom(fr, cam, C, t, u):
    """A warmth that swells and passes. u runs 0..1 over its time on screen."""
    env = float(smooth(u / 0.30) * (1.0 - smooth((u - 0.46) / 0.54)))
    if env <= 0:
        return
    swell = 0.28 + 0.72 * float(1.0 - (1.0 - min(u / 0.75, 1.0)) ** 2.4)
    throb = 1.0 + 0.05 * math.sin(u * 17.0) * env
    D, r = C['bl_D'], C['bl_r']
    P = BLOOM_AT + D * (r ** 0.3)[:, None] * (np.array([0.37, 0.25, 0.16]) * swell * throb)
    # the warmth rises a little and thins as it passes
    loose = float(smooth((u - 0.42) / 0.58))
    P = P + flow(P * 2.2, t, speed=0.4, octaves=2, seed=7.0) * (0.02 + 0.10 * loose)
    P[:, 1] += (0.04 + 0.16 * C['bl_ph']) * loose ** 2
    k = np.clip(r / 2.4, 0.0, 0.75)[:, None]
    col = BLOOM_COLS[0][None, :] * (1 - k) + BLOOM_COLS[1][None, :] * k
    fr.points(cam, P, col, energy=0.52 * env * C['bl_tw'] * np.exp(-r * r / 5.0), px=0.6)
    G = BLOOM_AT + C['bl_G'] * (np.array([0.22, 0.13, 0.02]) * swell)
    fr.points(cam, G, mix(BLOOM_COLS[0], BLOOM_COLS[1], 0.3), energy=36.0 * env ** 1.5, px=36.0, kind=0)


# --------------------------------------------------------------------------
# the dust, the I, the field: one population
# --------------------------------------------------------------------------
def _carry(P, t, c):
    """Where the slow current has taken a mote whose home is P (an offset, world units)."""
    return (flow(P * 0.5, t, freq=0.9, speed=0.20, octaves=2, seed=3.0) * FLOW_AMP
            + DRIFT * (40.0 * math.tanh((t - c['silence_end']) / 40.0)))


def _dust(fr, cam, C, c, t, quiet):
    F = C['F']
    Fp = F + _carry(F, t, c)
    span = c['formed'] - c['in']
    k = smoother((t - c['in'] - C['dl'] * span * 0.3) / (span * (0.35 + 0.35 * C['far'])))
    span2 = c['gone'] - c['rel']
    rr = smoother((t - c['rel'] - C['dl2'] * span2 * 0.30) / (span2 * 0.70))
    form = k * (1.0 - rr)                              # 0 dust, 1 in its place in the letter

    lvl = 0.16 * float(ramp(t, -1.0, 2.5)) + 0.84 * float(ramp(t, c['rel'] + 0.1 * span2, c['gone'] + 2.0))
    lvl *= quiet
    x, y, z = F[:, 0], F[:, 1], F[:, 2]
    wave = 0.72 + 0.28 * (np.sin(0.42 * x + 0.33 * y - 0.20 * t + 1.1 * np.sin(0.31 * y - 0.27 * x + 0.11 * t))
                          * np.cos(0.36 * y - 0.22 * x + 0.30 * z + 0.15 * t))
    ef = E_F * lvl * C['fe'] * wave * motion.shimmer(N, t, seed=41, rate=0.9, depth=0.7)
    if float(form.max()) <= 0.0:
        fr.points(cam, Fp, C['fcol'], energy=ef, px=C['fpx'], kind=1, max_px=28.0)
        return

    I = C['I']
    loosen = float(ramp(t, c['rel'] - 1.5, c['rel'] + 2.5))
    Pi = I + flow(I * 5.0, t, speed=0.35, octaves=2, seed=9.0) * (0.004 + 0.022 * loosen)
    Pi = Pi + flow(I * 0.5 + F * 2.5, t, freq=1.0, speed=0.45, octaves=2, seed=12.0) * C['rest'][:, None]
    Q = Fp + (Pi - Fp) * form[:, None]
    # no mote goes straight: each is turned a little by the air on its way in and on its way out
    Q = Q + flow(I * 0.9 + F * 0.2, t, freq=0.8, speed=0.2, octaves=2, seed=5.0) * (1.8 * form * (1.0 - form))[:, None]
    a = form ** 2
    breath = 1.0 + 0.16 * np.sin(2.4 * I[:, 1] - 1.1 * t)       # a slow light climbs the letter
    e = ef * (1.0 - a) + E_I * breath * C['tw'] * motion.shimmer(N, t, seed=43, rate=1.1, depth=0.45) * a
    col = C['fcol'] * (1.0 - a)[:, None] + I_COL[None, :] * a[:, None]
    fr.points(cam, Q, col, energy=e, px=0.6 + (C['fpx'] - 0.6) * (1.0 - a), kind=1, max_px=28.0)


# --------------------------------------------------------------------------
# the single mote
# --------------------------------------------------------------------------
def _seeker(fr, cam, C, c, t, quiet):
    lean_s = (SOUND_AT - HOME) / np.linalg.norm(SOUND_AT - HOME) * 0.22
    lean_b = (BLOOM_AT - HOME) / np.linalg.norm(BLOOM_AT - HOME) * 0.20
    pts = [(c['snd'][0] - 8.0, HOME), (c['snd'][0] + 2.4, HOME + lean_s), (c['sens'][0] + 2.7, HOME + lean_b),
           (c['side'], SIDE)]
    for i in range(1, len(pts)):                   # keep the waypoints in order whatever the cues do
        pts[i] = (max(pts[i][0], pts[i - 1][0] + 0.3), pts[i][1])
    path = motion.Path(pts, glide=1.9, wobble=0.0)
    c0, c1, d0, d1 = c['c0'], c['c1'], c['d0'], c['d1']
    rest = np.empty((1, 3))

    def seek(tt):
        q = path(tt)
        if tt > c0:                                # once round the place where the I stood, slowing
            u = min((tt - c0) / (c1 - c0), 1.0)
            th = float(np.interp(u, C['og'], C['oth']))
            R = ORBIT_R * (1.0 + 0.16 * float(smooth(u)))
            q = I_C + R * np.array([math.cos(th), ORBIT_TILT[0] * math.sin(th), -ORBIT_TILT[1] * math.sin(th)])
        v = float(smooth((tt - d0) / (d1 - d0)))
        q = q + (1.0 - v) * 0.022 * np.array([math.sin(0.83 * tt), math.sin(1.21 * tt + 1.0), math.sin(0.57 * tt + 2.0)])
        if v > 0:                                  # and then it is carried, like everything else
            rest[0] = q
            q = q + _carry(rest, tt, c)[0] * v
        return q

    look = float(ramp(t, c['once'] - 0.4, c['once'] + 1.6) * (1.0 - 0.6 * ramp(t, c['answer'], c['answer'] + 2.5)))
    alive = 1.0 + 0.14 * math.sin(t * 1.9) + 0.06 * math.sin(t * 4.3 + 1.0)
    d = float(ramp(t, d0, d1))
    g_in = float(ramp(t, -0.6, 2.2))
    if d < 1.0:
        motion.draw_seeker(fr, cam, seek, t, common.SEEK_COL, energy=(25.0 + 10.0 * look) * alive * (1.0 - d) ** 2.4,
                           px=2.2 - 1.3 * d, gain=g_in)
    if d > 0:                                      # what is left of it is drawn exactly as the field is drawn
        tw = 0.65 + 0.35 * math.sin(0.23 * 6.2832 * t + 1.3)
        fr.points(cam, seek(t)[None, :], mix(Pal.gold, Pal.bone, 0.5 * (1.0 - d)), energy=E_F * 1.9 * tw * d * quiet,
                  px=0.6, kind=1, max_px=28.0)


# --------------------------------------------------------------------------
# the scene
# --------------------------------------------------------------------------
def render(fr, t, T, ctx):
    C = _C if _C else _init()
    c = _cues(ctx, T)
    cam = _camera(t, T, c)

    quiet = 1.0 - 0.25 * float(ramp(t, c['t0'] - 1.5, c['t0'] + 2.0))      # the field is quieter behind the words
    _dust(fr, cam, C, c, t, quiet)

    a, b = c['snd']
    if a < t < b:
        _sound(fr, cam, C, (t - a) / (b - a))
    a, b = c['sens']
    if a < t < b:
        _bloom(fr, cam, C, t, (t - a) / (b - a))

    _seeker(fr, cam, C, c, t, quiet)

    # ---- the question, small, in the lower third; it fades as the silence begins
    q1 = max(c['silence'] + 1.8, c['whom'] + 3.0)
    ui.quote(fr, t, QUESTION, c['whom'] + 0.2, q1, cy=QUESTION_Y, size=QUESTION_SIZE, style='quote_i',
             fade_in=1.5, fade_out=min(2.4, 0.6 * (q1 - c['whom'])))

    # ---- end card: the title, then the sources in its place
    t0, t1 = c['t0'], c['t1']
    ui.quote(fr, t, TITLE, t0, t1, cy=TITLE_Y, size=common.TITLE, style='title',
             fade_in=min(2.6, 0.4 * (t1 - t0)), fade_out=min(2.0, 0.35 * (t1 - t0)), dim=0.6, rise=0.0)
    size, trk = C['credit']
    n = len(CREDITS)
    k1 = c['k1']
    fade = min(1.4, 0.3 * (k1 - t1))
    head_gap = CREDIT_HEAD_GAP if 0 < CREDITS_HEADING < n else 0.0
    y = CREDIT_Y - ((n - 1) * CREDIT_GAP + head_gap) / 2.0
    for i, s in enumerate(CREDITS):
        head = i < CREDITS_HEADING
        ti = t1 - 0.3 + min(0.45, 0.12 * (k1 - t1)) * i
        ui.label(fr, t, s, 960.0, y, ti, k1, size=size, tracking=trk, fade=fade, dim=0.6,
                 color=ui.LABEL_COL if head else CREDIT_COL)
        y += CREDIT_GAP + (head_gap if i == CREDITS_HEADING - 1 else 0.0)

    return dict(dust=0.4 + 0.6 * float(ramp(t, c['rel'], c['gone'])))
