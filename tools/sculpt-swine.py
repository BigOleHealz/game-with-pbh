"""Swine Divine, the pig god at the top of the ladder, sculpted out of code with tools/clay.py.

    blender -b --factory-startup -P tools/sculpt-swine.py -- raw.glb kinds.npz              the figure, for rig-model.py
    blender -b --factory-startup -P tools/sculpt-swine.py -- maps.npz paint.npz paint       its texture, for paint-surface.py
    blender -b --factory-startup -P tools/sculpt-swine.py -- - - look.png                   a rough one in pictures

The feet are at -0.95 and the top of the skull is at 0.95. A head this size is worked out as if it were a person's and then
made BIG times bigger, here and in rig-model.py. The joints are in models/swine.face.json: keep the two the same.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from clay import A, COTTON, HAIR, LEATHER, METAL, SILK, SKIN, SUEDE, Figure, around, ball, curve, hexed, leaf, lerp, melt, noise, path, rod, smooth  # noqa: E402

BIG = 3.2
MID = A([0, 0.022, 0.206])  # of the head, before it is made bigger
SH, EL, WR, TIP = A([0.35, -0.03, 0.34]), A([0.66, -0.045, 0.06]), A([0.905, 0.02, -0.2]), A([1.02, 0.05, -0.33])
HIP, KN, AN = A([0.175, 0.0, -0.25]), A([0.25, 0.035, -0.56]), A([0.27, -0.02, -0.83])
dist = lambda x, y, x0, y0: np.hypot(x - x0, y - y0)
bump = lambda v, wide: np.exp(-((v / wide) ** 2))

# ---- the trunk: a barrel with a god in it
trunk = [ball([0, -0.03, 0.25], [0.36, 0.27, 0.25]), ball([0, -0.1, 0.33], [0.31, 0.21, 0.19]), ball([0, 0.125, -0.045], [0.455, 0.44, 0.335]), ball([0, -0.05, -0.2], [0.35, 0.29, 0.2]),
         ball([0.15, -0.2, -0.24], [0.19, 0.17, 0.17]), ball([0.145, 0.19, 0.2], [0.155, 0.115, 0.115]), ball([0.27, -0.03, -0.1], [0.165, 0.2, 0.13]), rod([0, -0.04, 0.34], [0, 0.03, 0.56], 0.27, 0.23)]


def flesh(p):
    """Distance to the bare trunk, for what is worn on it. Good in front and behind."""
    q = np.column_stack([abs(p[:, 0]), p[:, 1:]])
    d = np.full(len(p), 9.0)
    for f, _, _ in trunk:
        d = melt(d, f(q), 0.075)
    return d


def on_skin(x, z, off, front=True):
    """The place in front of (or behind) the trunk at x and z, `off` above the skin."""
    f = np.linspace(0.8, -0.1, 340) * (1 if front else -1)
    d = flesh(np.column_stack([np.full(340, x), f, np.full(340, z)]))
    i = int(np.argmax(d < off))
    return A([x, f[i], z])


def folds(p):
    """Rolls of fat, and skin that has been stretched over them."""
    x, f, z = abs(p[:, 0]), p[:, 1], p[:, 2]
    out = -0.0022 * noise(p, 0.03, 3) - 0.0011 * noise(p, 0.009, 4)
    side = smooth(0.12, 0.3, x)
    # rolls over the ribs, deeper to the side and the back
    for h, deep in ((0.115, 0.017), (-0.215, 0.012), (0.255, 0.008)):
        at = z - h - 0.22 * (x - 0.2) - 0.02 * np.sin(x * 14)
        out = out + deep * bump(at, 0.014) * np.maximum(side, smooth(0.0, -0.1, f)) * (abs(x) < 0.5) - 0.35 * deep * bump(at - 0.035, 0.022) * side
    # the spine, sunk in
    out = out + 0.012 * bump(x, 0.022) * (f < -0.1) * smooth(-0.3, -0.1, z)
    # stretch marks low on the belly
    marks = abs(noise(p * [1, 1, 0.16], 0.02, 41))
    out = out + 0.0022 * smooth(0.16, 0.02, marks) * smooth(0.02, -0.12, z) * (z > -0.36) * (f > 0) * smooth(0.12, 0.2, x)
    # creases at elbows, wrists, knees and ankles
    for a, b, spots in ((SH, WR, ()), (KN, AN, (0.0, 0.62))):
        h, turn, r = around(np.column_stack([x, f, z]), a, b)
        long = np.linalg.norm(b - a)
        for t in spots:
            out = out + 0.007 * bump(h - t * long, 0.007) * (r < 0.17)
    h, turn, r = around(np.column_stack([x, f, z]), EL, WR)
    for t in (0.0, 0.05, 0.93):
        out = out + 0.008 * bump(h - t * 0.36 - 0.006 * np.sin(turn * 2), 0.008) * (r < 0.17) * (x > 0.5)
    h, turn, r = around(np.column_stack([x, f, z]), SH, EL)
    out = out + 0.009 * bump(h - 0.27, 0.01) * (r < 0.2) * (x > 0.45)
    # where the butcher tried a cut and it healed
    for (x0, z0), (x1, z1) in (((0.12, 0.08), (0.27, 0.03)), ((0.2, -0.05), (0.3, 0.02))):
        t = np.clip(((p[:, 0] - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2), 0, 1)
        away = dist(p[:, 0], z, x0 + t * (x1 - x0), z0 + t * (z1 - z0))
        out = out - 0.004 * bump(away, 0.006) * (f > 0.1) + 0.003 * bump(away, 0.013) * (0.5 + 0.5 * np.sin(t * 60)) * (f > 0.1)
    return out


# ---- the head, in a person's measures
def grown(s):
    """A shape of the head, made bigger."""
    f, c, r = s
    return (lambda p: f(p / BIG - MID) * BIG), (c + MID) * BIG, r * BIG


MOUTH = 0.05
lips_at = lambda x: -0.0465 + 4.4 * x * x  # the line between the lips
muzzle = ball([0, 0.052, -0.022], [0.071, 0.053, 0.043])


def lip(out, up, n=8):
    """Points along the lips, on the muzzle."""
    pts = []
    for x in np.linspace(0, MOUTH - 0.003, n):
        k = 1 - (x / MOUTH) ** 2
        z = lips_at(x) + up * k
        f = np.linspace(0.13, 0.0, 400)
        q = np.column_stack([np.full(400, x), f, np.full(400, z)])
        d = np.minimum(muzzle[0](q), ball([0, 0.052, -0.066], [0.055, 0.043, 0.026])[0](q))
        pts.append([x, f[int(np.argmax(d < 0.001))] + out, z])
    return pts


skull = [ball([0, -0.012, 0.016], [0.086, 0.088, 0.078]), ball([0, 0.012, 0.042], [0.06, 0.06, 0.047]), ball([0.05, 0.02, -0.03], [0.047, 0.056, 0.048]), muzzle,
         ball([0, 0.052, -0.066], [0.055, 0.043, 0.026]), rod([0, 0.075, 0.018], [0, 0.112, 0.004], 0.035, 0.031), ball([0, 0.125, 0.003], [0.0425, 0.0165, 0.0315]),
         rod([0.012, 0.081, 0.047], [0.058, 0.055, 0.056], 0.0125, 0.0115), ball([0.052, 0.058, 0.012], [0.022, 0.022, 0.014]),
         *[rod(a, b, 0.0052, 0.0046) for a, b in zip(lip(-0.001, 0.0056), lip(-0.001, 0.0056)[1:])], *[rod(a, b, 0.0056, 0.005) for a, b in zip(lip(-0.001, -0.0062), lip(-0.001, -0.0062)[1:])]]
chins = [ball([0, 0.03, -0.094], [0.07, 0.052, 0.022]), ball([0, 0.018, -0.113], [0.088, 0.066, 0.022])]
nostril = [ball([0.0165, 0.141, 0.004], [0.0082, 0.014, 0.0122]), ball([0.0185, 0.139, 0.0], [0.0066, 0.012, 0.0125])]
slit = [(rod(a, b, 0.0009), 0.0035) for a, b in zip(lip(0.005, 0), lip(0.005, 0)[1:])]


def face(p):
    x, f, z = abs(p[:, 0]), p[:, 1], p[:, 2]
    front = smooth(0.02, 0.05, f)
    out = 0
    # wrinkles that ring the snout, a knot between the brows and lines over them
    back = f + 0.25 * x
    out = out + 0.0017 * (0.5 + 0.5 * np.sin(back * 720 + 2 * noise(p, 0.02, 12))) * smooth(0.074, 0.084, f) * smooth(0.112, 0.104, f) * smooth(-0.012, 0.002, z)
    out = out + front * 0.0026 * bump(x - 0.0065 - 0.12 * (z - 0.05), 0.002) * smooth(0.038, 0.046, z) * smooth(0.074, 0.064, z)
    for h in (0.0705, 0.0805):
        out = out + 0.0016 * bump(z - h - 0.0035 * np.cos(x * 60), 0.0021) * (x < 0.05) * (f > 0)
    # bags under the eyes, and the fold from the snout round the mouth
    for h in (0.0175, 0.0125):
        out = out + 0.0014 * bump(z - h - 0.25 * abs(x - 0.036) ** 1.2, 0.0016) * bump(x - 0.036, 0.013) * front
    out = out + front * 0.0034 * bump(x - 0.058 - 0.32 * (-0.02 - z), 0.0034) * smooth(-0.062, -0.04, z) * smooth(0.012, -0.006, z)
    # a groove down the middle of the snout
    out = out + 0.0022 * bump(x, 0.0022) * smooth(0.085, 0.1, f) * smooth(-0.03, -0.015, z)
    # the snout is a plate with a rim
    r = np.hypot(x / 0.0425, (z - 0.003) / 0.0315)
    out = out + 0.002 * bump(r - 0.8, 0.07) * (f > 0.122) + 0.0009 * noise(p, 0.004, 13) * (f > 0.118)
    return out - 0.0008 * noise(p, 0.009, 9) - 0.0005 * noise(p, 0.0032, 10)


def skin_depth(p):
    q = p / BIG - MID
    up = smooth(-0.105, -0.085, q[:, 2]) * smooth(-0.09, -0.05, q[:, 1])
    return np.where(up > 0, face(np.column_stack([abs(q[:, 0]), q[:, 1:]])) * BIG * up, 0) + folds(p) * (1 - up)


limbs = [rod(SH, EL, 0.172, 0.125), rod(EL, WR, 0.13, 0.088), ball(SH + [0.02, 0, 0.0], [0.17, 0.165, 0.165]), ball(lerp(SH, EL, 0.6) + [-0.01, 0.0, -0.05], [0.12, 0.11, 0.11]),
         rod(HIP, KN, 0.195, 0.135), rod(KN, AN, 0.13, 0.092), ball(lerp(KN, AN, 0.4) + [0, -0.04, 0], [0.1, 0.1, 0.13]), ball(KN + [0, 0.03, 0.02], [0.12, 0.12, 0.09])]
F = Figure("swine", lambda p: colours(p), [-1.16, -0.72, -1.0], [1.16, 0.86, 1.32], voxel=0.0031, rough=0.008)
F.group("skin", [*trunk, *limbs, *[grown(s) for s in skull], *[grown(s) for s in chins]], 0.055,
        [*[(grown(n), 0.012) for n in nostril], *[(grown(s), k * BIG) for s, k in slit], (ball([0, 0.565, -0.075], [0.024, 0.06, 0.019]), 0.022)], skin_depth)

# ---- ears that gave up, brows, a crown for a smaller god
EAR = [[0.05, -0.005, 0.064], [0.078, 0.006, 0.09], [0.104, 0.03, 0.078], [0.112, 0.052, 0.045], [0.107, 0.066, 0.018]]
F.group("ear", [grown(leaf(EAR, [0.25, 0.85, 0.45], [0.017, 0.03, 0.031, 0.02, 0.003], 0.0042, 0.3))], 0.01, more=lambda p: -0.002 * noise(p, 0.025, 31) - 0.003 * smooth(0.12, 0.0, abs(noise(p, 0.05, 32))))
F.group("brow", [grown(s) for s in [*curve([[0.0105, 0.0945, 0.0475], [0.034, 0.0825, 0.0555], [0.058, 0.063, 0.0665], [0.07, 0.048, 0.0775]], [0.0052, 0.0078, 0.0062, 0.0012], 4)]], 0.01,
        more=lambda p: 0.005 * noise(p @ A([[0.75, 0, 0.66], [0, 1, 0], [-0.66, 0, 0.75]]) * [0.25, 1, 1], 0.011, 73))
LEAN = 0.2  # the crown sits on one side of his head
turned = lambda q: np.column_stack([q[:, 0] * np.cos(LEAN) - (q[:, 2] - 0.09) * np.sin(LEAN), q[:, 1] + 0.004 + 0.16 * (q[:, 2] - 0.09), q[:, 0] * np.sin(LEAN) + (q[:, 2] - 0.09) * np.cos(LEAN)])


def crown(p):
    q = turned(p / BIG - MID)
    a, r, z = np.arctan2(q[:, 0], q[:, 1]), np.hypot(q[:, 0], q[:, 1]), q[:, 2]
    tooth = 1 - abs(((a / (2 * np.pi) * 7) % 1) - 0.5) * 2  # 0 between two points and 1 on one
    top = 0.016 + 0.03 * tooth**1.25
    d = np.maximum(abs(r - 0.0395 - 0.16 * z) - 0.0021, np.maximum((z - top) * 0.55, -0.004 - z))
    for h in (-0.001, 0.0125):
        d = np.minimum(d, np.hypot(r - 0.0405 - 0.16 * h, z - h) - 0.0028)
    return d * BIG


F.group("crown", own=crown, at=[((A([0, 0, 0.11]) + MID) * BIG, 0.25)], one=True)


def stud(i, z, out, r):
    """One of the balls or stones of the crown."""
    a = (i + 0.5) / 7 * 2 * np.pi
    c = A([np.sin(a), np.cos(a), 0]) * (0.0395 + 0.16 * z + out) + [0, 0, z]
    f = ball(c, r)[0]
    back = A([c[0] * np.cos(LEAN) + c[2] * np.sin(LEAN), 0, -c[0] * np.sin(LEAN) + c[2] * np.cos(LEAN) + 0.09])
    back[1] = c[1] - 0.004 - 0.16 * (back[2] - 0.09)
    return (lambda p: f(turned(p / BIG - MID)) * BIG), (back + MID) * BIG, r * BIG * 1.1


F.group("crown ball", [stud(i, 0.047, 0, 0.0052) for i in range(7)], 0.001, one=True)
F.group("jewel", [stud(i, 0.0055, 0.0022, 0.0056) for i in range(7)], 0.001, one=True)

# ---- hooves
way = (TIP - WR) / np.linalg.norm(TIP - WR)
nails = lambda p: 0.0022 * np.sin((p @ way) * 210) * (p[:, 2] > -0.6) + 0.002 * np.sin(p[:, 2] * 190) * (p[:, 2] < -0.6) - 0.002 * noise(p, 0.02, 51)
side = np.cross(way, [0, 1.0, 0])
side /= np.linalg.norm(side)
hoof = lambda s: [rod(WR + way * 0.03 + A([0, 0.04 * s, 0]), WR + way * 0.12 + A([0, 0.056 * s, 0]), 0.062, 0.056), rod(WR + way * 0.12 + A([0, 0.056 * s, 0]), WR + way * 0.215 + A([0, 0.03 * s, 0]) - side * 0.012, 0.056, 0.03)]
F.group("hoof", hoof(1), 0.012, more=nails)
F.group("hoof 2", hoof(-1), 0.012, more=nails)
F.group("dew claw", [rod(WR + way * 0.0 + side * 0.085 * k + A([0, -0.045, 0]), WR + way * 0.05 + side * 0.1 * k + A([0, -0.06, 0]), 0.024, 0.012) for k in (1,)], 0.003, more=nails)
trotter = lambda s: [ball(AN + [0.052 * s, 0.03, -0.075], [0.055, 0.1, 0.095]), rod(AN + [0.05 * s, 0.07, -0.085], AN + [0.03 * s, 0.17, -0.105], 0.046, 0.026)]
F.group("trotter", trotter(1), 0.02, more=nails)
F.group("trotter 2", trotter(-1), 0.02, more=nails)
F.group("heel claw", [rod(AN + [0.05 * s, -0.085, 0.0], AN + [0.055 * s, -0.12, -0.045], 0.026, 0.012) for s in (1, -1)], 0.003, more=nails)


def band(p):
    """Gold round the forearm, tighter than it was."""
    h, a, r = around(p, EL, WR)
    d = np.maximum(abs(r - 0.108) - 0.013, abs(h - 0.245) - 0.034)
    for k in (-0.034, 0.034):
        d = np.minimum(d, np.hypot(r - 0.119, h - 0.245 - k) - 0.0105)
    return np.minimum(d, np.hypot(np.hypot(h - 0.245, (((a / (2 * np.pi) * 9) % 1) - 0.5) * 2 * np.pi / 9 * 0.12), r - 0.12) - 0.0125)


F.group("band", own=band, at=[(lerp(EL, WR, 0.68), 0.17)])

# ---- what he wears
def bib(p):
    """Tied on for dinner. Not the first."""
    d = flesh(p)
    x, z = p[:, 0], p[:, 2]
    wide = 0.235 * smooth(0.52, 0.36, z) ** 0.6 * np.sqrt(np.clip((z + 0.0) / 0.19, 0, 1)) + 0.0
    off = 0.016 + 0.007 * np.sin(x * 30 + 1.2) * smooth(0.4, 0.1, z) + 0.004 * noise(p, 0.05, 61)
    edge = 0.0055 * smooth(0.016, 0.004, abs(abs(x) - wide + 0.01))
    return np.maximum(np.maximum((abs(d - off) - 0.0058 - edge) * 0.8, (abs(x) - wide) * 0.75), np.maximum(z - 0.5, -0.1 + 0 * x - p[:, 1] + 0.1))


F.group("bib", own=bib, at=[([0, 0.27, 0.25], 0.42)], one=True)
LINKS = []  # the sausages: where each starts and ends
for s in (1,):
    line = [on_skin(0.05, 0.4, 0.045, False), on_skin(0.2, 0.42, 0.05, False)]
    line += [A([0.31, -0.06, 0.555]), A([0.305, 0.09, 0.5]), on_skin(0.27, 0.38, 0.05), on_skin(0.285, 0.26, 0.045), on_skin(0.295, 0.13, 0.045), on_skin(0.28, 0.0, 0.045), on_skin(0.262, -0.12, 0.045)]
    LINKS = list(zip(line, line[1:]))
sausage = []
for a, b in LINKS:
    m = lerp(a, b, 0.5) + (lerp(a, b, 0.5) - [0, 0, lerp(a, b, 0.5)[2]]) * 0.05
    sausage += [rod(lerp(a, b, 0.2), m, 0.037, 0.043), rod(m, lerp(a, b, 0.8), 0.043, 0.037), rod(lerp(a, b, 0.8), b, 0.017, 0.007), rod(a, lerp(a, b, 0.2), 0.007, 0.017)]
F.group("sausage", sausage, 0.006, more=lambda p: -0.0015 * noise(p, 0.012, 65))


def tutu(p, z0, long, lean, seed):
    """A frill that stands out from the hips. The further from them, the more it waves."""
    e, a = flesh(p), np.arctan2(p[:, 0], p[:, 1])
    k = np.clip(e / long, 0, 1)
    z = z0 - lean * e - 0.1 * k**2 * long + k * (0.026 * np.sin(a * 17 + seed + 0.8 * np.sin(a * 5)) + 0.01 * np.sin(a * 41 + seed))
    hem = long * (1 + 0.07 * np.sin(a * 23 + seed) + 0.1 * noise(np.column_stack([a, 0 * a, 0 * a]), 0.12, seed))
    return np.maximum(abs(p[:, 2] - z) * 0.62 - 0.0055, np.maximum((e - hem) * 0.8, -0.03 - e))


F.group("tutu", own=lambda p: tutu(p, -0.215, 0.185, 0.18, 1), at=[([0, 0, -0.25], 0.85)], one=True)
F.group("tutu 2", own=lambda p: tutu(p, -0.25, 0.15, 0.55, 4), at=[([0, 0, -0.28], 0.8)], one=True)
F.group("sash", own=lambda p: np.hypot(np.maximum(abs(flesh(p) - 0.012) - 0.006, 0), np.maximum(abs(p[:, 2] + 0.205 + 0.006 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 9)) - 0.026, 0)) - 0.009, at=[([0, 0, -0.2], 0.7)], one=True)

# ---- wings that could not lift a ham, and a tail with ideas of its own
ROOT = A([0.14, -0.27, 0.36])
feathers = []
for row, (n, long, wide, back) in enumerate(((7, 0.36, 0.034, 0.0), (6, 0.24, 0.032, 0.02), (4, 0.14, 0.03, 0.036))):
    for i in range(n):
        t = i / (n - 1)
        a = np.radians(62 - 92 * t)  # from up to down
        start = ROOT + A([0.16, -0.12, 0.13]) * (1 - t) * (0.95 - 0.12 * row) + A([0.02, -back, 0])
        go = A([np.cos(a) * 0.86, -0.42, np.sin(a)])
        go /= np.linalg.norm(go)
        l = long * (1 - 0.28 * t)
        end = start + go * l + A([0, 0.03, -0.02 * t])
        feathers.append(((start, end), leaf([start, start + go * l * 0.55 + A([0, -0.018, 0]), end], [-go[2], 0, go[0]], [wide * 0.6, wide, wide * 0.35], 0.0075, 0.0, 3)))
for i, (_, s) in enumerate(feathers):
    F.group(f"feather{i}", [s], 0.002, more=lambda p, a=feathers[i][0]: 0.0016 * np.sin(np.linalg.norm(np.cross(p - a[0], (a[1] - a[0]) / np.linalg.norm(a[1] - a[0])), axis=1) * 500 + ((p - a[0]) @ (a[1] - a[0])) / np.linalg.norm(a[1] - a[0]) * 260))
F.group("wing", curve([ROOT + [-0.03, 0.05, -0.02], ROOT + A([0.09, -0.075, 0.09]), ROOT + A([0.2, -0.13, 0.15])], [0.052, 0.036, 0.018], 4), 0.012, more=lambda p: 0.004 * noise(p, 0.02, 81))
t = np.linspace(0, 1, 34)
spiral = [A([0.052 * np.sin(a * 4 * np.pi) * min(1, a * 4), -0.345 - 0.17 * a, -0.13 + 0.05 * a + 0.052 * (1 - np.cos(a * 4 * np.pi)) * min(1, a * 4)]) for a in t]
F.group("tail", path(spiral, np.interp(t, [0, 0.1, 1], [0.034, 0.023, 0.009])), 0.008, one=True)
NAMES = F.names

# ---- which bone moves what
BONES = ["pelvis", "spine", "chest", "neck", "head", *[b + n for n in "LR" for b in ("uarm", "farm", "hand", "thigh", "shin", "foot")]]
at = {b: i for i, b in enumerate(BONES)}


def weights(p, who):
    q = np.column_stack([abs(p[:, 0]), p[:, 1:]])
    x, f, z = q.T
    W = np.zeros((len(p), len(BONES)))
    name = A(NAMES)[who]
    is_ = lambda *n: np.isin(name, n)
    stops = lambda v, at_: np.stack([np.interp(v, at_, np.eye(len(at_))[i]) for i in range(len(at_))], 1)
    back = stops(z, [-0.2, 0.0, 0.24, 0.47])  # pelvis, spine, chest, neck
    # the head starts lower in front, under the chins, than behind
    skull_ = smooth(-0.1, 0.07, z - 0.44 + 0.55 * np.clip(f, -0.1, 0.16)) * (x < 0.42)
    # arms: from the shoulder on, but only what is nearer to the arm than to the trunk
    near = lambda shapes: np.min([s[0](q) for s in shapes], 0)
    limb = smooth(-0.045, 0.06, flesh(q) - near([rod(SH, EL, 0.15, 0.12), rod(EL, WR, 0.12, 0.09)])) * smooth(0.24, 0.42, x)
    limb = np.maximum(limb, smooth(0.56, 0.62, x))
    leg = smooth(-0.06, 0.06, flesh(q) - near([rod(HIP, KN, 0.17, 0.12), rod(KN, AN, 0.12, 0.09)])) * smooth(-0.2, -0.36, z)
    leg = np.maximum(leg, smooth(-0.47, -0.53, z))
    worn = is_("bib", "sausage", "crown", "crown ball", "jewel", "ear", "brow", "tutu", "tutu 2", "sash", "tail", "wing") | np.char.startswith(name, "feather")
    limb, leg = np.where(worn, 0, limb), np.where(worn, 0, leg)
    skull_ = np.where(is_("crown", "crown ball", "jewel", "ear", "brow"), 1, np.where(worn, 0, skull_))
    trunk_ = (1 - np.maximum(limb, leg)) * (1 - skull_)
    for i, b in enumerate(("pelvis", "spine", "chest", "neck")):
        W[:, at[b]] = back[:, i] * trunk_
    W[:, at["head"]] = skull_
    for m, bone in ((is_("wing") | np.char.startswith(name, "feather"), "chest"), (is_("tail", "tutu", "tutu 2", "sash"), "pelvis")):
        W[m] = 0
        W[m, at[bone]] = 1
    m = is_("sausage", "bib")  # it stays below the chins
    W[m, at["chest"]] += W[m, at["neck"]]
    W[m, at["neck"]] = 0
    band_ = is_("band")
    left = p[:, 0] > 0
    for much, bones, (a, b, c) in ((limb, ("uarm", "farm", "hand"), (SH, EL, WR)), (leg, ("thigh", "shin", "foot"), (HIP, KN, AN))):
        u, v = (b - a) / np.linalg.norm(b - a), (c - b) / np.linalg.norm(c - b)
        bend = (u + v) / np.linalg.norm(u + v)
        low = smooth(-0.03, 0.03, (q - b) @ bend)
        end = smooth(-0.03, 0.025, (q - c) @ (v if bones[2] == "hand" else A([0, 0, -1.0])))
        for bone, w in zip(bones, (1 - low, low * (1 - end), low * end)):
            for n, on in (("L", left), ("R", ~left)):
                W[:, at[bone + n]] += much * w * on
    # gold doesn't bend
    W[band_] = 0
    W[band_ & left, at["farmL"]] = W[band_ & ~left, at["farmR"]] = 1
    return W / W.sum(1, keepdims=True)


F.weights = (BONES, weights)

# ---- colours
PINK, BLUSH, PALE, DIRT, HORN, GOLD, WHITE, BLOOD, FEATHER = map(hexed, ("#c8647a", "#a33350", "#dc9690", "#4a2c2a", "#2b1c24", "#c98f2c", "#c8bab6", "#6a0a10", "#cbbfa8"))


def colours(p):
    """The colour of each place, and what it is made of."""
    who = F.body(p)[1]
    # the eyelids are made later, close under the brows, and are skin all the same
    h = p / BIG - MID
    under = np.interp(abs(h[:, 0]), [0.0105, 0.034, 0.058, 0.07], [0.0403, 0.0457, 0.0583, 0.0743])
    who = np.where((who == NAMES.index("brow")) & (h[:, 2] < under), NAMES.index("skin"), who)
    c, k = np.zeros((len(p), 3)), np.zeros(len(p), np.uint8)
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    for g in np.unique(who):
        m, n_ = who == g, NAMES[g]
        P = p[m]
        Q = np.column_stack([abs(P[:, 0]), P[:, 1:]])
        X, f, Z = Q.T
        one = np.ones((len(P), 1))
        H = Q / BIG - MID
        grime = noise(P, 0.06, 11) * 0.5 + noise(P, 0.014, 12) * 0.5
        fine = noise(P, 0.0045, 13)
        kk = np.zeros(len(P), int)
        if n_ in ("skin", "ear", "tail"):
            v = mix(one * PINK, one * PALE, 0.55 * smooth(-0.1, 0.8, noise(P, 0.13, 21)) + 0.35 * bump(X, 0.2) * smooth(0.2, 0.4, f) * (Z < 0.1))
            # blood close under the skin, in blotches and wherever it is thin or rubbed
            v = mix(v, one * BLUSH, 0.4 * smooth(0.15, 0.7, noise(P, 0.075, 22) + 0.35 * noise(P, 0.02, 23)))
            joints = sum(bump(np.linalg.norm(Q - j, axis=1), 0.13) for j in (EL, KN + A([0, 0.1, 0]), WR))
            v = mix(v, one * BLUSH, 0.45 * joints)
            v = mix(v, one * hexed("#8c3a52"), 0.5 * smooth(0.12, 0.0, abs(noise(P * [1, 1, 0.6], 0.07, 24) + 0.25 * noise(P, 0.025, 25))) * smooth(0.45, 0.7, X))
            # creases hold dirt
            deep = smooth(0.0, 0.011, folds(P))
            v = mix(v, one * hexed("#7a3040"), 0.6 * deep * (Z < 0.45))
            v = mix(v, one * DIRT, 0.55 * smooth(0.25, 0.8, grime + 0.55 * smooth(-0.5, -0.85, Z) + 0.2 * smooth(0.6, 0.9, X)))
            v = v * (1 - 0.05 * grime - 0.05 * fine)[:, None]
            # bristles, a few at a time
            hair = noise(P @ A([[1, 0, 0.3], [0, 1, 0.25], [0, 0, 0.09]]).T, 0.0042, 26) + 0.45 * noise(P, 0.06, 27)
            v = mix(v, one * hexed("#f7e2cf"), 0.5 * smooth(0.62, 0.8, hair) * smooth(-0.9, -0.7, Z))
            if n_ == "skin":
                front = (f > 0.1) & (X < 0.42) & (Z > -0.42) & (Z < 0.46)
                # where a butcher would start: dashes across the belly and down the middle
                x = P[:, 0]
                lines = np.stack([Z - 0.075 - 0.25 * x * x, Z + 0.17 - 0.4 * x * x, np.where(Z < 0.075, abs(x) - 0.17 - 0.12 * (0.075 - Z), 9), np.where((Z > 0.075), x + 0.02, 9)])
                run = np.stack([x, x, Z, Z])
                which = abs(lines).argmin(0)
                near, along = np.take_along_axis(abs(lines), which[None], 0)[0], np.take_along_axis(run, which[None], 0)[0]
                dash = smooth(0.0085, 0.0055, near + 0.003 * noise(P, 0.012, 28)) * smooth(0.29, 0.24, abs(((along / 0.062) % 1) - 0.5))
                v = mix(v, one * hexed("#8d1020"), 0.85 * dash * front * smooth(-0.75, 0.1, noise(P, 0.008, 29)))
                nav = np.linalg.norm((P - [0, 0.545, -0.075]) / [1, 2, 1], axis=1)
                v = mix(v, one * hexed("#6d2436"), 0.8 * smooth(0.045, 0.012, nav))
                # the face
                hx, hf, hz = H.T
                head_ = (Z > 0.36) & (hf > -0.02)
                plate = smooth(1.12, 0.95, np.hypot(hx / 0.0425, (hz - 0.003) / 0.0315)) * smooth(0.112, 0.121, hf)
                v = mix(v, one * hexed("#c8566c"), 0.75 * plate * head_)
                v = mix(v, one * hexed("#4a1524"), 0.95 * smooth(1.35, 0.8, np.hypot((hx - 0.0172) / 0.0085, (hz - 0.002) / 0.013)) * (hf > 0.1) * head_)
                e = np.hypot((hx - 0.036) / 0.017, (hz - 0.03) / 0.0125)
                v = mix(v, one * hexed("#6a1c30"), 0.75 * smooth(1.35, 0.75, e) * head_)
                up = hz - lips_at(hx)
                wide = np.sqrt(np.clip(1 - (hx / (MOUTH + 0.003)) ** 2, 0, 1))
                v = mix(v, one * hexed("#a03048"), 0.8 * smooth(1.05, 0.7, abs(up) / (0.0105 * wide + 0.001)) * (hx < MOUTH + 0.003) * (hf > 0.03) * head_)
                # and what he had earlier
                chin = smooth(0.25, 0.6, noise(P * [1, 1, 0.3], 0.03, 30) + 0.9 * bump(hz + 0.066, 0.016) * smooth(0.055, 0.02, hx) - 0.35) * (hz < -0.047) * (hz > -0.13) * (hf > 0.02)
                v = mix(v, one * BLOOD, 0.9 * chin * head_)
                v = mix(v, one * hexed("#7c2c40"), 0.55 * smooth(0.0, 0.0024, face(H)) * head_ * smooth(0.02, 0.04, hf))
            if n_ == "ear":
                inner = smooth(0.0, 0.5, noise(P, 0.06, 33) + 0.45)
                v = mix(v, one * hexed("#b8405c"), 0.5 * inner)
                # a tag, or the hole where it was
        elif n_ == "brow":
            v, kk[:] = one * hexed("#2a1216"), HAIR
        elif n_.startswith("crown") or n_ == "band":
            v, kk[:] = one * GOLD, METAL
            v = v * (1 - 0.18 * smooth(-0.2, 0.7, grime) - 0.08 * fine)[:, None]
            v = mix(v, one * hexed("#5d3a12"), 0.5 * smooth(0.35, 0.8, noise(P, 0.03, 35) + 0.4 * fine))
        elif n_ == "jewel":
            v, kk[:] = one * hexed("#b3102e"), SILK
            v = np.where((P[:, 0] > 0)[:, None], v, one * hexed("#128a6c"))
        elif n_ in ("hoof", "hoof 2", "trotter", "trotter 2", "dew claw", "heel claw"):
            v, kk[:] = one * HORN, SILK
            worn = np.where(X > 0.6, (Q - WR) @ way / 0.2, (-0.78 - Z) / 0.17)
            v = mix(v, one * hexed("#8a6a5c"), 0.55 * smooth(0.35, -0.05, worn) + 0.3 * smooth(0.2, 0.8, noise(P, 0.025, 36)))
            v = mix(v, one * BLOOD * 0.7, 0.75 * smooth(0.2, 0.55, noise(P, 0.045, 37) + 0.5 * smooth(0.5, 1.1, worn) - 0.15) * (X > 0.6))
        elif n_ == "sausage":
            v, kk[:] = one * hexed("#8a2a1c"), SUEDE
            v = mix(v, one * hexed("#c0573a"), 0.6 * smooth(0.0, 0.7, noise(P, 0.02, 38)))
            v = mix(v, one * hexed("#e9b9a0"), 0.55 * smooth(0.42, 0.6, noise(P, 0.0085, 39)))
            v = mix(v, one * hexed("#3a0c0a"), 0.5 * smooth(0.3, 0.8, grime))
        elif n_ == "bib":
            v, kk[:] = one * WHITE, COTTON
            v = mix(v, one * hexed("#b98f80"), 0.4 * smooth(0.0, 0.8, grime))
            # soaked at the top, run and spattered below
            wet = smooth(0.1, 0.32, 0.75 * noise(P * [1, 1, 0.28], 0.05, 45) + 1.35 * (Z - 0.24) + 0.25 * noise(P, 0.012, 46))
            wet = np.maximum(wet, smooth(0.6, 0.66, noise(P, 0.02, 47) + 0.35 * noise(P, 0.09, 48)))
            v = mix(v, one * lerp(BLOOD, hexed("#a31119"), 0.5), 0.93 * wet)
            v = mix(v, one * hexed("#3d0508"), 0.6 * wet * smooth(0.0, 0.7, noise(P, 0.03, 49)))
        elif n_ in ("tutu", "tutu 2"):
            v, kk[:] = one * WHITE * [1, 0.9, 0.94], COTTON
            v = mix(v, one * hexed("#d98aa8"), 0.65 * smooth(0.03, 0.17, flesh(P)))
            v = mix(v, one * hexed("#6d1a26"), 0.7 * smooth(0.3, 0.55, noise(P, 0.06, 55) + 0.3 * fine))
        elif n_ == "sash":
            v, kk[:] = one * hexed("#a3172e"), SILK
        else:  # wings
            v, kk[:] = one * FEATHER, COTTON
            v = mix(v, one * hexed("#b9a08c"), 0.45 * smooth(0.0, 0.7, grime) + 0.3 * smooth(0.1, 0.6, fine))
            v = mix(v, one * hexed("#d98a9a"), 0.5 * smooth(0.12, 0.0, np.linalg.norm(Q - ROOT, axis=1)))
            v = mix(v, one * BLOOD, 0.7 * smooth(0.45, 0.6, noise(P, 0.05, 57)))
        c[m], k[m] = v, kk
    return np.clip(c, 0, 1), k


F.views = (("front", (0, -1, 0.03), (0, 0, 0.12), 2.45, 1100), ("side", (-0.85, -0.5, 0.05), (0, 0, 0.12), 2.45, 1100), ("back", (0.5, 0.85, 0.2), (0, 0, 0.12), 2.45, 1100),
           ("face", (-0.4, -1, 0.02), (0, -0.1, 0.7), 1.0, 1100))
F.run()
