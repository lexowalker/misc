"""Per-model settings for process.py. Look at `node contact.mjs out.png <model>.glb` and edit here.
size  = (what, metres): 'height' | 'body' (height of the head, ignoring a staff) | 'span' (x width) | 'radius' (mean horizontal rim radius)
yaw   = degrees about Y so that the model ends up facing +Z. pitch/roll likewise if a generator exported it lying down
origin= 'base' (centre of the footprint at y 0) | 'centre' | 'top' (walkable top at y 0)
tex   = (albedo and normal size, orm size), lod = (tris, texture size) for <name>_l
glow  = list of (hue centre in OKLCH degrees, half width, min chroma, min lightness, gain); hue None = any hue. Judge with --mode=emissive
        rough hue map: 20 red, 55 orange, 85 amber/gold, 110 yellow, 145 green, 175 mint, 200 cyan, 235 azure, 265 blue, 300 violet, 330 magenta, 0 pink
glowLocal = how strongly a texel must also be brighter than its surroundings (0 off .. 1): separates spots and veins from a body of the same hue
grade = (gamma, gain, saturation) on the lit albedo to undo pale baked light. rough/metal = overrides or None
keep  = importance of a height band while decimating: (y0, y1, weight 0..1 in fractions of the height)"""
CY, GO, VI, MA, GR = (195, 42, .075, .55, 1.), (72, 24, .12, .62, 1.), (300, 32, .085, .48, 1.), (348, 28, .12, .50, 1.), (155, 28, .10, .55, 1.)
D = dict(size=('height', 1.), yaw=0, pitch=0, roll=0, origin='base', tris=8000, tex=(1024, 512), lod=None, glow=[CY, VI, MA], glowLocal=.5, glowGain=1.0, grade=(1.12, 1.0, 1.08), under=.45, rough=None, metal=None, keep=None, rigged=False, quality=85, emi=512)
C = {
    'hero': dict(size=('height', 1.85), tris=32000, tex=(2048, 1024), rigged=True, glow=[(70, 24, .15, .72, 1.)], glowLocal=.8, grade=(1.05, 1.0, 1.05), keep=(.84, .99, .9)),
    'colossus': dict(size=('height', 1.9), tris=28000, tex=(1024, 512), rigged=True, glow=[(200, 45, .065, .44, 1.), (300, 32, .075, .40, 1.), MA, (85, 30, .08, .75, 1.)], glowLocal=.4, grade=(1.25, .9, 1.1)),
    'sage_whirl': dict(yaw=-90, size=('height', 1.85), tris=14000, tex=(1024, 512), glow=[(230, 45, .07, .68, .9), (85, 20, .13, .78, .5)], glowLocal=.8, grade=(1.05, .96, 1.05)),
    'sage_stand': dict(yaw=-90, size=('body', 1.85), tris=14000, tex=(1024, 512), glow=[(230, 45, .07, .68, .9), (85, 20, .13, .78, .5)], glowLocal=.8, grade=(1.05, .96, 1.05)),
    'manta': dict(yaw=-90, size=('span', 1.), origin='centre', tris=9000, glowLocal=.45, grade=(1.15, .95, 1.1)),
    'strider': dict(yaw=-90, tris=9000, glow=[CY, VI, MA, GO], glowLocal=.4),
    'nim': dict(size=('height', .55), origin='centre', tris=8000, glow=[CY, VI, MA, GO], glowLocal=.3, glowGain=.9, grade=(1.05, 1., 1.05)),
    'gate': dict(yaw=-90, size=('height', 110.), tris=26000, glow=[VI, CY, (285, 40, .06, .72, 1.)], glowLocal=.6, grade=(1.2, .95, 1.05)),
    'tree': dict(yaw=-90, size=('height', 14.), tris=12000, lod=(2200, 512), glow=[CY, GR, GO], glowLocal=.6, grade=(1.15, .95, 1.05)),
    'mushroom': dict(size=('height', 10.), tris=9000, lod=(1400, 512), glow=[CY, VI, MA, (180, 40, .06, .6, 1.)], glowLocal=.25, glowGain=1.),
    'boulder': dict(size=('span', 2.), tris=3000, tex=(1024, 512), glow=[(190, 30, .10, .6, .8)], glowLocal=.8, grade=(1.1, .95, 1.)),
    'isle': dict(size=('radius', 1.), origin='top', tris=8000, glow=[VI, MA, CY, GO], glowLocal=.6, grade=(1.12, .95, 1.05)),
    'songstone': dict(yaw=-90, size=('height', 5.), tris=5000, glow=[CY, VI], glowLocal=.5, grade=(1.12, .95, 1.05)),
    'arch': dict(yaw=-90, size=('height', 9.), tris=8000, glow=[GO, CY], glowLocal=.6, grade=(1.12, .95, 1.05)),
    'bulbs': dict(size=('height', 1.2), tris=3000, tex=(512, 512), glow=[CY, GO, MA, VI, (55, 25, .11, .6, 1.)], glowLocal=.15),
    'bouncer': dict(glow=[(45, 30, .10, .60, 1.)], size=('radius', 1.), tris=4000, tex=(512, 512), glowLocal=.2),
    'fan': dict(yaw=-90, size=('height', 2.2), tris=3000, tex=(512, 512), glowLocal=.35),
    'lantern': dict(yaw=-90, size=('height', 2.6), tris=4000, tex=(512, 512), glow=[(70, 28, .12, .66, 1.)], glowLocal=.3, grade=(1.08, 1., 1.05)),
}
def get(n): return {**D, **C.get(n, {})}
