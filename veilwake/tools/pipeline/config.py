"""Per-model settings for process.py. Look at `node contact.mjs out.png <model>.glb` and edit here.
size  = (what, metres): 'height' | 'body' (height of the head, ignoring a staff) | 'span' (x width) | 'length' (z) | 'radius' (mean horizontal rim radius)
yaw   = degrees about Y so that the model ends up facing +Z. pitch/roll likewise if a generator exported it lying down
origin= 'base' (centre of the footprint at y 0) | 'centre' | 'top' (walkable top at y 0) | 'bell' (jelly: axis, middle of the bell)
tex   = (albedo and normal size, orm size), lod = (tris, texture size) for <name>_l, lod2 the same for <name>_s
glow  = list of (hue centre in OKLCH degrees, half width, min chroma, min lightness, gain); hue None = any hue. Judge with --mode=emissive
        rough hue map: 20 red, 55 orange, 85 amber/gold, 110 yellow, 145 green, 175 mint, 200 cyan, 235 azure, 265 blue, 300 violet, 330 magenta, 0 pink
glowLocal = how strongly a texel must also be brighter than its surroundings (0 off .. 1): separates spots and veins from a body of the same hue
grade = (gamma, gain, saturation) on the lit albedo to undo pale baked light. rough/metal = overrides or None
keep  = importance of a height band while decimating: (y0, y1, weight 0..1 in fractions of the height)"""
CY, GO, VI, MA, GR = (195, 42, .075, .55, 1.), (72, 24, .12, .62, 1.), (300, 32, .085, .48, 1.), (348, 28, .12, .50, 1.), (155, 28, .10, .55, 1.)
D = dict(size=('height', 1.), yaw=0, pitch=0, roll=0, origin='base', tris=8000, tex=(1024, 512), lod=None, glow=[CY, VI, MA], glowLocal=.5, glowGain=1.0, grade=(1.12, 1.0, 1.08), under=.45, rough=None, metal=None, keep=None, rigged=False, quality=85, emi=512)
C = {
    'hero': dict(size=('height', 1.85), tris=32000, tex=(2048, 1024), rigged=True, glow=[(64, 24, .11, .56, 1.)], glowLocal=.45, grade=(1.05, 1.0, 1.05), keep=(.84, .99, .9)),
    'colossus': dict(size=('height', 1.9), tris=40000, tex=(1024, 512), rigged=True, glow=[(200, 45, .065, .44, 1.), (300, 32, .075, .40, 1.), MA, (85, 30, .08, .75, 1.)], glowLocal=.4, grade=(1.25, .9, 1.1)),
    'sage_whirl': dict(yaw=-90, size=('height', 1.85), tris=24000, tex=(1024, 512), glow=[(230, 45, .07, .68, .9), (85, 20, .13, .78, .5)], glowLocal=.8, grade=(1.05, .96, 1.05)),
    'sage_stand': dict(yaw=-90, size=('body', 1.85), tris=29500, tex=(2048, 1024), glow=[(230, 45, .07, .68, .9), (85, 20, .13, .78, .5)], glowLocal=.8, grade=(1.05, .96, 1.05)),
    'manta': dict(yaw=-90, size=('span', 1.), origin='centre', tris=13700, lod=(2800, 64), glowLocal=.45, grade=(1.15, .95, 1.1)),
    'strider': dict(yaw=-90, tris=13900, lod=(4600, 64), glow=[CY, VI, MA, GO], glowLocal=.4),
    'nim': dict(size=('height', .55), origin='centre', tris=13800, glow=[CY, VI, MA, GO], glowLocal=.3, glowGain=.9, grade=(1.05, 1., 1.05)),
    'gate': dict(yaw=-90, size=('height', 110.), tris=29000, lod=(6000, 64), tex=(2048, 1024), glow=[(74, 28, .020, .29, 1.), (200, 40, .032, .34, .6)], glowLocal=1., emi=1024, grade=(1.12, 1.05, 1.05)),
    'tree': dict(yaw=-90, size=('height', 14.), tris=3000, # textures and fallback shape, the detail levels are in flora_lods.py
         glow=[CY, GR], glowLocal=.6, grade=(1.15, .95, 1.05)),
    'mushroom': dict(size=('height', 10.), tris=3000, # as tree
        glow=[CY, VI, MA, (180, 40, .06, .6, 1.)], glowLocal=.25, glowGain=1.),
    'boulder': dict(size=('span', 2.), tris=1200, tex=(1024, 512), glow=[(190, 30, .10, .6, .8)], glowLocal=.8, grade=(1.1, .95, 1.)),
    'isle': dict(size=('radius', 1.), origin='top', tris=9000, lod=(1300, 64), tex=(1024, 512), glow=[VI, MA], glowLocal=.6, grade=(1.0, 1.25, 1.05)),
    'songstone': dict(yaw=-90, size=('height', 5.), tris=7900, lod=(1300, 64), tex=(2048, 1024), glow=[(74, 28, .022, .31, 1.), (205, 42, .024, .38, 1.)], glowLocal=1., emi=1024, grade=(1.12, .95, 1.05)),
    'arch': dict(yaw=-90, size=('height', 9.), tris=11700, lod=(2400, 64), tex=(2048, 1024), glow=[(80, 22, .052, .36, 1.)], glowLocal=1., emi=1024, grade=(1.35, .72, 1.1)),
    'bulbs': dict(size=('height', 1.2), tris=1400, tex=(512, 512), glow=[CY, GO, MA, VI, (55, 25, .11, .6, 1.)], glowLocal=.15),
    'bouncer': dict(glow=[(None, 0, .0, .2, 1.)], size=('radius', 1.), tris=7900, lod=(1400, 64), tex=(1024, 512), glowLocal=0., glowGain=.0),
    'fan': dict(yaw=-90, size=('height', 2.2), tris=3400, tex=(512, 512), glowLocal=.35),
    'lantern': dict(yaw=180, size=('height', 2.6), tris=5800, lod=(1100, 64), tex=(1024, 512), glow=[(72, 28, .06, .46, 1.)], glowLocal=0., grade=(1.08, 1., 1.05)),
    # ---------- chapters two and three (docs/API2.md, section assets). attributes _MASK and _AUX: far.py
    'coral': dict(yaw=-90, size=('height', 12.), tris=12000, lod=(3600, 128), lod2=(900, 64), tex=(1024, 512), glow=[(195, 40, .035, .42, 1.)], glowLocal=1., grade=(1.12, 1., 1.12)),
    'nautilus': dict(size=('height', 60.), tris=29700, lod=(6000, 192), tex=(2048, 1024), glow=[(80, 22, .06, .45, 1.)], glowLocal=1., glowGain=0., grade=(1.08, 1., 1.12)),
    'leviathan': dict(size=('length', 1.), origin='centre', tris=33000, lod=(7000, 192), tex=(2048, 1024), glow=[(195, 38, .035, .5, 1.)], glowLocal=.9, emi=1024, grade=(1.12, 1., 1.15)),
    'elder': dict(yaw=-90, shift=(-.0425, 0, 0), size=('height', 1.), tris=40000, lod=(9000, 384), tex=(2048, 1024), glow=[(165, 40, .035, .4, 1.)], glowLocal=.7, emi=1024, grade=(1.25, 1., 1.12)),
    'sun': dict(yaw=-90, size=('height', 1.), tris=34000, lod=(6000, 256), tex=(2048, 1024), glow=[(55, 25, .09, .42, 1.)], glowLocal=.3, emi=1024, grade=(1., 1., 1.05)),
    'statue': dict(yaw=-90, size=('height', 3.), tris=11500, lod=(2600, 96), lod2=(800, 96), tex=(1536, 768), glow=[], glowGain=0., grade=(1., 1., 1.)),
    'ribs': dict(yaw=-90, size=('height', 1.), tris=12000, lod=(2600, 128), tex=(1024, 512), glow=[], glowGain=0., grade=(1.05, 1., 1.05)),
    'columns': dict(yaw=-90, size=('height', 6.), tris=8000, lod=(1800, 128), tex=(1024, 512), glow=[(195, 38, .035, .45, 1.)], glowLocal=1., grade=(1.08, 1., 1.15)),
    'scallop': dict(yaw=-90, size=('span', 3.), tris=8800, lod=(2000, 128), tex=(1024, 512), glow=[], glowGain=0., grade=(1.1, 1., 1.15)),
    'jelly': dict(yaw=0, size=('radius', 1.), origin='bell', tris=7000, lod=(1600, 128), tex=(1024, 512), glow=[(72, 28, .04, .6, 1.)], glowLocal=.3, grade=(1.1, 1., 1.3)),
    'anemone': dict(size=('radius', 1.), tris=9600, lod=(2000, 128), tex=(1024, 512), glow=[]),
    'heart': dict(size=('height', 4.), tris=15000, lod=(3000, 128), tex=(1024, 512), emi=1024, glow=[]),
    'husk': dict(yaw=-137, tilt=19, size=('radius', 1.), origin='centre', tris=15400, lod=(3500, 256), tex=(2048, 1024), glow=[(50, 30, .05, .2, 1.)], glowLocal=.3, emi=1024, grade=(1., 1., 1.05)),
}
def get(n): return {**D, **C.get(n, {})}
