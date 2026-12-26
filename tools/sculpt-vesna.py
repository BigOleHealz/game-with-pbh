"""Vesna, the swordswoman, sculpted out of code. Nobody modelled for her, so her model can be shared.

    blender -b --factory-startup -P tools/sculpt-vesna.py -- raw.glb groups.npz
    blender -b --factory-startup -P tools/sculpt-vesna.py -- paint maps.npz skin.npz    # after tools/bake-surface.py
    blender -b --factory-startup -P tools/sculpt-vesna.py -- picture [body|face]    # a quick look, in a minute

The sword and its scabbard are not part of her: see src/world/katana.ts.
"""
import os
import sys

import numpy as np

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from sculpt import COTTON, HAIR, LEATHER, METAL, SILK, SKIN, A, Figure, around, ball, colour, curve, folds, hexed, lerp, loft, make, melt, mix, noise, path, rod, smooth  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :]
SH, EL, WR = A([0.150, -0.02, 0.508]), A([0.288, -0.02, 0.272]), A([0.402, 0.045, 0.055])
HIP, KN, AN = A([0.086, 0.0, -0.04]), A([0.118, 0.002, -0.45]), A([0.138, -0.04, -0.86])
FINGERS = {  # knuckle, two joints and tip
    "index": ([0.4215, 0.089, -0.024], [0.4265, 0.097, -0.066], [0.425, 0.096, -0.097], [0.419, 0.092, -0.127]),
    "middle": ([0.429, 0.069, -0.024], [0.4345, 0.073, -0.074], [0.431, 0.070, -0.108], [0.423, 0.066, -0.141]),
    "ring": ([0.4355, 0.049, -0.024], [0.4425, 0.051, -0.068], [0.439, 0.048, -0.101], [0.432, 0.043, -0.131]),
    "little": ([0.439, 0.030, -0.018], [0.446, 0.030, -0.054], [0.443, 0.027, -0.079], [0.437, 0.023, -0.103]),
}
THUMB = ([0.395, 0.070, 0.013], [0.378, 0.087, -0.026], [0.373, 0.093, -0.056], [0.373, 0.095, -0.084])
f = Figure()

# ---- the face
mouth = lambda x: 0.7225 + 1.6 * x * x  # the line between the lips
LIPS = 0.0170
UPPER = lambda x: 0.7982 - 24 * (x - 0.039) ** 2 * np.where(x < 0.039, 1, 1.17)  # the edge of the open eye


def lip(up, out):
    bow = lambda x: -0.0010 * np.exp(-((x / 0.0032) ** 2)) if up > 0 else 0
    return [[x, 0.0893 - 26 * x * x + out, mouth(x) + (up + bow(x)) * (1 - (x / 0.0182) ** 2)] for x in np.linspace(0, 0.0160, 8)]


def hole(p):
    """Where the hair leaves the face free."""
    x = abs(p[:, 0])
    e = np.hypot(x / 0.063, (p[:, 2] - 0.76) / np.where(p[:, 2] > 0.76, 0.112, 0.13)) - 1
    return np.maximum(e * 0.06, 0.012 - p[:, 1])


scalp = [ball([0, -0.012, 0.822], [0.0815, 0.1, 0.0875]), ball([0, -0.03, 0.752], [0.0735, 0.08, 0.088])]


def cap(p):
    d = melt(scalp[0][0](p), scalp[1][0](p), 0.03)
    return d


def strands(p, more=1.0):
    """Locks and hairs that run down from the crown."""
    a = np.arctan2(p[:, 0], p[:, 1] + 0.035)
    z = p[:, 2]
    a = a + 0.05 * np.sin(z * 30 + a * 3) * smooth(0.9, 0.8, z)
    big = np.sin(a * 17 + 1.4 * noise(np.column_stack([a, a * 0, z * 1.4]), 0.35, 4))
    fine = noise(np.column_stack([a * 1.0, a * 0, z * 0.11]), 0.022, 6)
    return more * (0.0024 * abs(big) ** 0.7 * -1 + 0.0015 * fine + 0.0012)


def tress(p):
    """Hairs along a lock that hangs down."""
    q = (p + np.sin(p[:, 2:] * [31.0, 43, 0]) * [0.004, 0.004, 0]) * [1, 1, 0.075]
    return 0.0026 * noise(q, 0.0080, 6) + 0.0014 * noise(q, 0.0036, 7)


def skin(p):
    # smooth, but for the fold over the eye and the groove under the nose
    x = abs(p[:, 0])
    front = smooth(0.03, 0.06, p[:, 1])
    lid = 0.7 * np.exp(-(((p[:, 2] - UPPER(x) - 0.0100) / 0.0018) ** 2)) * smooth(0.016, 0.024, x) * smooth(0.054, 0.046, x)
    inside = 0.05 * smooth(0.0, 0.012, hole(p)) * (p[:, 2] > 0.68)
    return front * (0.0009 * lid - 0.00022 * noise(p, 0.004, 9)) + inside


flesh = [ball([0, -0.004, 0.815], [0.068, 0.0885, 0.077]), ball([0, 0.028, 0.770], [0.0555, 0.0605, 0.072]), ball([0.034, 0.045, 0.764], [0.0250, 0.0275, 0.023]), ball([-0.034, 0.045, 0.764], [0.0250, 0.0275, 0.023]),
         ball([0, 0.032, 0.728], [0.0355, 0.0530, 0.039]), ball([0, 0.0640, 0.6945], [0.0150, 0.0175, 0.0132]), rod([0.024, 0.030, 0.7055], [0.0475, -0.004, 0.748], 0.0100, 0.012), rod([-0.024, 0.030, 0.7055], [-0.0475, -0.004, 0.748], 0.0100, 0.012)]


def base(p):
    d = flesh[0][0](p)
    for s in flesh[1:]:
        d = melt(d, s[0](p), 0.026)
    return d


f.add("face", [
    (lambda p: cap(p) + 0.0095, A([0, 0, 0.79]), 0.13), (base, A([0, 0.01, 0.77]), 0.12),
    rod([0.013, 0.0795, 0.8165], [0.046, 0.0635, 0.8225], 0.0080, 0.0062), ball([0.0335, 0.0705, 0.792], 0.0205),
    rod([0, 0.0835, 0.804], [0, 0.0965, 0.774], 0.0052, 0.0054), rod([0, 0.0965, 0.774], [0, 0.1030, 0.7590], 0.0050, 0.0053),
    ball([0.0070, 0.0935, 0.7552], [0.0050, 0.0082, 0.0050]), rod([0, -0.006, 0.55], [0, -0.006, 0.71], 0.0355, 0.0335),
    *[rod(a, b, 0.0036, 0.0025) for a, b in zip(lip(0.0029, 0), lip(0.0029, 0)[1:])],
    *[rod(a, b, 0.0045, 0.0028) for a, b in zip(lip(-0.0038, -0.0008), lip(-0.0038, -0.0008)[1:])],
], 0.0085, [
    (ball([0.0150, 0.1000, 0.7965], 0.0085), 0.009), (ball([0.0040, 0.0995, 0.7502], [0.0024, 0.0050, 0.0026]), 0.003),
    *[(rod(a, b, 0.0006), 0.0028) for a, b in zip(lip(0, 0.0044), lip(0, 0.0044)[1:])], (rod([0, 0.0965, 0.7315], [0, 0.0985, 0.7435], 0.0014), 0.0035),
    (ball([0, 0.0935, 0.7075], [0.014, 0.0050, 0.0042]), 0.008),
], skin)

# ---- hair: cut like a helmet round the face, and the rest of it tied up behind
f.add("hair", own=lambda p: np.maximum(cap(p) + strands(p), -hole(p)), at=[([0, 0, 0.78], 0.18)])
cover = lambda x, z: -0.012 + 0.1 * np.sqrt(np.clip(1 - (x / 0.0815) ** 2 - (np.maximum(z - 0.822, 0) / 0.0875) ** 2, 0.0, 1))  # how far forward the cap is
fringe = []
for i, (x, tip, way) in enumerate(((-0.066, 0.792, 0.004), (-0.056, 0.806, 0.006), (-0.046, 0.813, -0.004), (-0.036, 0.807, 0.005), (-0.026, 0.819, 0.003), (-0.016, 0.808, 0.004), (-0.007, 0.797, 0.005),
                                   (0.004, 0.813, 0.005), (0.013, 0.821, 0.004), (0.022, 0.809, -0.004), (0.031, 0.817, 0.004), (0.040, 0.806, 0.005), (0.050, 0.812, 0.003), (0.058, 0.799, 0.003), (0.067, 0.790, -0.003))):
    out = 0.0015 + 0.0035 * (i % 2)
    w = 0.0085 + 0.0018 * (i % 3)
    fringe += curve([[x * 0.35, cover(x * 0.35, 0.893) - 0.008, 0.892], [x * 0.72, cover(x * 0.72, 0.874) - 0.004 + out, 0.874], [x * 0.95, cover(x * 0.95, 0.848) - 0.001 + out, 0.848], [x + way * 0.4, cover(x, 0.83) - 0.002 + out, 0.45 * 0.848 + 0.55 * tip], [x + way, cover(x + way, 0.82) - 0.0045 + out, tip]],
                    [0.004, w * 0.9, w, w * 0.72, 0.0008], 6)
f.add("fringe", fringe, 0.0035, more=tress, signed=True)
sides = [curve([[0.045, 0.030, 0.882], [0.066, 0.044, 0.850], [0.0735, 0.050, 0.80], [0.071, 0.054, 0.745], [0.064, 0.058, 0.69], [0.059, 0.061, 0.652]], [0.005, 0.0115, 0.0130, 0.0105, 0.0065, 0.0008], 7),
         curve([[0.055, 0.018, 0.880], [0.0745, 0.032, 0.84], [0.0805, 0.036, 0.78], [0.078, 0.040, 0.725], [0.071, 0.046, 0.672]], [0.005, 0.012, 0.0130, 0.010, 0.0008], 7)]
for i, a in enumerate(range(76, 181, 8)):
    s, c = np.sin(np.radians(a)), np.cos(np.radians(a))
    at = lambda r, z: [s * 0.0815 * r, c * 0.092 * r - 0.018, z]
    low, w, o = (0.668, 0.655, 0.676)[i % 3], (0.0125, 0.0105, 0.0135)[i % 3], (0.0, 0.035, -0.02)[i % 3]
    sides.append(curve([at(0.80, 0.862), at(0.93 + o, 0.815), at(0.985 + o, 0.765), at(0.93 + o, 0.712), at(0.90 + 2 * o, low)], [0.004, w * 0.9, w, w * 0.8, 0.0008], 7))
f.add("locks", [r for s in sides for r in s], 0.0045, more=tress)
f.add("ahoge", curve([[0.0, 0.0, 0.902], [0.003, 0.006, 0.925], [0.004, 0.026, 0.9455], [0.003, 0.051, 0.944], [0.0, 0.068, 0.928]], [0.0055, 0.0042, 0.0036, 0.0028, 0.001], 6), 0.002, signed=True)
tail = [curve(pts, r, 7) for pts, r in (
    ([[0, -0.085, 0.842], [0, -0.128, 0.858], [0, -0.175, 0.832], [0.002, -0.200, 0.74], [0.004, -0.196, 0.60], [0.002, -0.190, 0.44], [-0.004, -0.192, 0.28], [-0.010, -0.204, 0.13], [-0.012, -0.218, 0.03]], [0.020, 0.023, 0.028, 0.033, 0.033, 0.030, 0.026, 0.016, 0.0015]),
    ([[0.005, -0.095, 0.842], [0.012, -0.130, 0.852], [0.022, -0.170, 0.815], [0.034, -0.189, 0.71], [0.042, -0.185, 0.56], [0.044, -0.180, 0.40], [0.046, -0.184, 0.25], [0.054, -0.196, 0.12]], [0.014, 0.018, 0.023, 0.026, 0.026, 0.023, 0.016, 0.0015]),
    ([[-0.005, -0.095, 0.842], [-0.012, -0.130, 0.852], [-0.024, -0.168, 0.812], [-0.036, -0.187, 0.70], [-0.043, -0.183, 0.55], [-0.046, -0.180, 0.38], [-0.044, -0.186, 0.20], [-0.036, -0.200, 0.08]], [0.014, 0.018, 0.023, 0.026, 0.026, 0.023, 0.017, 0.0015]),
    ([[0.010, -0.110, 0.850], [0.028, -0.150, 0.838], [0.052, -0.172, 0.76], [0.064, -0.172, 0.64], [0.066, -0.170, 0.52], [0.072, -0.178, 0.42]], [0.010, 0.012, 0.014, 0.014, 0.010, 0.0012]),
    ([[-0.010, -0.110, 0.850], [-0.030, -0.148, 0.834], [-0.054, -0.170, 0.74], [-0.066, -0.170, 0.60], [-0.068, -0.170, 0.46], [-0.076, -0.180, 0.34]], [0.010, 0.012, 0.014, 0.014, 0.010, 0.0012]),
)]
f.add("ponytail", [r for s in tail for r in s], 0.007, more=lambda p: 1.2 * tress(p), signed=True)
f.add("tie", [rod([0, -0.1045, 0.8475], [0, -0.121, 0.8555], 0.0285, 0.0285)], 0.004, more=lambda p: 0.0014 * np.sin((p[:, 1] * 0.9 - p[:, 2] * 0.45) * 700))


def star(p):
    """The red ornament, on both sides of the head."""
    u, v = p[:, 1] - 0.004, p[:, 2] - 0.862
    u, v = u * 0.94 + v * 0.34, v * 0.94 - u * 0.34
    r = (abs(u) ** 0.55 + abs(v) ** 0.55) ** (1 / 0.55)
    flat = abs(cap(p) - 0.0035) - 0.0055 + 0.10 * np.minimum(np.hypot(u, v), 0.03)
    return np.maximum((r - 0.034) * 0.42, flat)


f.add("star", own=star, at=[([0.085, 0.004, 0.86], 0.045)])
f.add("jewel", [ball([0.0815, 0.004, 0.862], [0.0045, 0.0055, 0.0055])], 0.001)

# ---- the scarf
ring = lambda rx, rf, z, dip, tilt, cf=-0.004: [[rx * np.sin(t), cf + rf * np.cos(t), z - dip * np.cos(t) + tilt * np.sin(t)] for t in np.linspace(0, 2 * np.pi, 25)]


def crumple(p):
    a = np.arctan2(p[:, 0], p[:, 1])
    return 0.0030 * np.sin(p[:, 2] * 270 + 3.5 * np.sin(a + 0.5) + 2 * np.sin(a * 2 + 1.9) + 4.5 * noise(p, 0.06, 15)) + 0.0022 * noise(p, 0.022, 16)


f.add("scarf", [*path(ring(0.064, 0.063, 0.626, 0.014, 0.005), 0.0215), *path(ring(0.077, 0.074, 0.600, 0.020, -0.008), 0.0250), *path(ring(0.082, 0.070, 0.574, 0.014, 0.007), 0.0210)], 0.009, more=crumple, signed=True)
TAIL = A([(0.60, 0.030, -0.088, 0.022), (0.565, 0.045, -0.112, 0.030), (0.50, 0.062, -0.124, 0.036), (0.40, 0.078, -0.128, 0.040), (0.25, 0.094, -0.130, 0.043), (0.05, 0.108, -0.136, 0.046), (-0.16, 0.118, -0.146, 0.049)])[::-1]


def scarf_tail(p):
    z = np.clip(p[:, 2], TAIL[0, 0], TAIL[-1, 0])
    x, front_, wide = (np.interp(z, TAIL[:, 0], TAIL[:, k]) for k in (1, 2, 3))
    u = p[:, 0] - x
    v = p[:, 1] - front_ + 0.0075 * np.sin(u * 95 + z * 9 + 0.6) * smooth(0.6, 0.45, z) - 0.004 * np.sin(z * 30)
    return np.maximum(np.maximum(abs(u) - wide, abs(v) - 0.0050) * 0.8, np.maximum(TAIL[0, 0] + 0.012 * np.sin(u * 60) - p[:, 2], p[:, 2] - TAIL[-1, 0]))


f.add("scarf tail", own=scarf_tail, at=[([0.08, -0.13, 0.4], 0.26), ([0.11, -0.14, 0.0], 0.24)])

# ---- the coat
torso = loft([(0.605, -0.006, 0.046, 0.044), (0.575, -0.010, 0.080, 0.052), (0.540, -0.012, 0.118, 0.060), (0.49, -0.004, 0.142, 0.077), (0.43, 0.002, 0.133, 0.085), (0.36, 0.003, 0.118, 0.081), (0.29, 0.002, 0.103, 0.072),
              (0.22, 0.001, 0.0945, 0.066), (0.16, 0.0, 0.099, 0.068), (0.10, -0.002, 0.117, 0.078), (0.04, -0.003, 0.136, 0.090), (-0.02, -0.003, 0.147, 0.098), (-0.08, -0.003, 0.140, 0.095)])


def cross(p):
    """The coat closes to one side: how far a spot is from that edge."""
    z = p[:, 2]
    return p[:, 0] - np.interp(z, [0.16, 0.30, 0.44, 0.56], [0.052, 0.030, -0.006, -0.050])


def seam(p):
    """The two long seams down the front and back."""
    x, z = abs(p[:, 0]), p[:, 2]
    return x - np.interp(z, [0.12, 0.22, 0.30, 0.42, 0.52, 0.56], [0.062, 0.054, 0.060, 0.082, 0.098, 0.104])


def tailored(p):
    z = p[:, 2]
    waist = np.exp(-(((z - 0.235) / 0.045) ** 2))
    pull = 0.0026 * waist * np.sin(z * 250 + 3.5 * np.sin(p[:, 0] * 22) + 2.4 * noise(p, 0.05, 2))
    armpit = 0.0024 * np.exp(-(((z - 0.45) / 0.05) ** 2)) * smooth(0.07, 0.12, p[:, 0] ** 1) * np.sin((z + p[:, 0] * 0.9) * 210)
    return 0.0014 * np.exp(-((seam(p) / 0.0022) ** 2)) - pull - armpit + 0.014 * smooth(0.075, 0.02, z)


f.add("coat", [torso, ball([0.058, 0.055, 0.432], [0.058, 0.043, 0.056]), ball([0.136, -0.016, 0.497], [0.046, 0.047, 0.046])], 0.028, more=tailored)


def lapel(p):
    """The upper layer of the front, one side over the other, with a rolled edge."""
    d = melt(torso[0](p), ball([0.058, 0.055, 0.432], [0.058, 0.043, 0.056])[0](p * [np.sign(1), 1, 1]), 0.028)
    d = melt(d, ball([-0.058, 0.055, 0.432], [0.058, 0.043, 0.056])[0](p), 0.028)
    e = cross(p)
    edge = np.hypot(np.maximum(abs(e) - 0.004, 0), d - 0.001) - 0.0052
    return np.maximum(np.maximum(edge, 0.015 - p[:, 1]), np.maximum(0.19 - p[:, 2], p[:, 2] - 0.572))


f.add("trim", own=lapel, at=[([0, 0.06, 0.38], 0.22)], signed=True)

OUT = A([(0.11, 0.119, 0.082), (0.06, 0.139, 0.097), (-0.02, 0.163, 0.118), (-0.12, 0.184, 0.140), (-0.25, 0.205, 0.163), (-0.42, 0.228, 0.190)])[::-1]


def skirt(p):
    """Four panels that hang from the waist. Gives the distance, which side of the cloth it is, and how near an edge."""
    z = np.clip(p[:, 2], -0.42, 0.11)
    t = (0.11 - z) / 0.5
    a = np.arctan2(p[:, 0], p[:, 1] + 0.003)
    rx, rf = (np.interp(z, OUT[:, 0], OUT[:, k]) for k in (1, 2))
    e = (np.hypot(p[:, 0] / rx, (p[:, 1] + 0.003) / rf) - 1) * np.minimum(rx, rf)
    e = e - 0.010 * t * np.sin(a * 7.5 + 0.9) - 0.004 * t * np.sin(a * 17 + 2)
    r = np.hypot(p[:, 0], p[:, 1])
    slits = np.minimum(np.minimum(abs(a) - (0.05 + 0.30 * t), np.pi - abs(a) - (0.03 + 0.12 * t)), abs(abs(a) - 1.62) - (0.012 + 0.09 * t)) * r
    hem = -0.375 - 0.035 * np.cos(a * 2 + 0.5)
    edge = np.minimum(slits, (p[:, 2] - hem) * 0.95)
    return np.maximum(np.maximum(abs(e) - 0.0044, -edge), p[:, 2] - 0.11), e, edge, a


f.add("skirt", own=lambda p: skirt(p)[0], at=[([0.1, 0, -0.02], 0.23), ([0.12, 0, -0.27], 0.26)])
f.add("sash", [loft([(0.125, 0.0, 0.1165, 0.0835), (0.150, 0.001, 0.1125, 0.081), (0.185, 0.001, 0.1055, 0.076), (0.208, 0.001, 0.102, 0.073)])], 0.004,
      more=lambda p: 0.0028 * np.sin(p[:, 2] * 420 + 1.4 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 2.0) + 1.2 * noise(p, 0.04, 12)))
f.add("cord", path([[0.1185 * np.sin(t), 0.001 + 0.0855 * np.cos(t), 0.166] for t in np.linspace(0, np.pi, 19)], 0.0048), 0.001, more=lambda p: 0.0011 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 60 + p[:, 2] * 900))
f.add("clasp", [ball([0, 0.0885, 0.166], [0.0135, 0.007, 0.0135])], 0.001, [(ball([0, 0.0965, 0.166], [0.0085, 0.004, 0.0085]), 0.002)])

# ---- arms
f1, f2 = folds(0.25, SH, EL, 0.06, 0.0030), folds(0.03, EL, WR, 0.05, 0.0024)
f.add("sleeve", [rod(SH, lerp(SH, EL, 0.5), 0.0440, 0.0415), rod(lerp(SH, EL, 0.5), EL, 0.0425, 0.038), rod(EL, lerp(EL, WR, 0.2), 0.038, 0.037)], 0.02, more=lambda p: f1(p) + f2(p))
LONG = np.linalg.norm(WR - EL)


def bell(p):
    """The wide end of a sleeve. It hangs open round the forearm."""
    h, a, r = around(p, EL, WR)
    t = np.clip(h / (0.62 * LONG), 0, 1)
    out = 0.0365 + 0.030 * t**1.15 + 0.0028 * t * np.sin(a * 6 + 1.0)
    return np.maximum(np.maximum(abs(r - out) - 0.0042, -h - 0.012), h - 0.62 * LONG) * 0.92, h, r - out


f.add("bell", own=lambda p: bell(p)[0], at=[(lerp(EL, WR, 0.3), 0.13)])


def hoop(p):
    h, a, r = around(p, EL, WR)
    return np.hypot(h - 0.62 * LONG, r - 0.0672 - 0.0028 * np.sin(a * 6 + 1.0)) - 0.0062


f.add("hoop", own=hoop, at=[(lerp(EL, WR, 0.62), 0.08)])
f.add("arm", [rod(EL, lerp(EL, WR, 0.3), 0.031, 0.0325), rod(lerp(EL, WR, 0.3), WR, 0.0325, 0.0225)], 0.02)
w0, w1 = lerp(EL, WR, 0.80), WR + A([0.004, 0.004, -0.004])
f.add("glove", [rod(w0, w1, 0.0275, 0.0258), *[rod(WR, k[0], 0.0225, 0.0118) for k in FINGERS.values()], rod(WR, THUMB[0], 0.0205, 0.0142), ball([0.4085, 0.053, 0.0], [0.0175, 0.0315, 0.031])], 0.011,
      more=lambda p: 0.0011 * np.exp(-(((around(p, EL, WR)[0] - 0.90 * LONG) / 0.0016) ** 2)))
for n, j in FINGERS.items():
    r = A([0.0101, 0.0088, 0.0079, 0.0060]) * (0.89 if n == "little" else 1)
    f.add("glove " + n, [*path(j, r), rod(A(j[0]) + [-0.004, -0.002, 0.03], j[0], 0.0102, r[0])], 0.004)
f.add("glove thumb", path(THUMB, [0.0140, 0.0110, 0.0099, 0.0074]), 0.005)
f.add("glove edge", own=lambda p: (lambda h, a, r: np.hypot(np.maximum(abs(h - 0.80 * LONG) - 0.003, 0), r - 0.0283) - 0.0032)(*around(p, EL, WR)), at=[(w0, 0.045)])

# ---- legs
leg = [rod(HIP, lerp(HIP, KN, 0.45), 0.080, 0.068), rod(lerp(HIP, KN, 0.45), KN, 0.068, 0.0455), ball(KN + [0, 0.012, 0.004], [0.038, 0.037, 0.048]),
       rod(KN, lerp(KN, AN, 0.3), 0.0435, 0.0455), rod(lerp(KN, AN, 0.3), AN, 0.0455, 0.029), ball(lerp(KN, AN, 0.27) + [0.002, -0.017, 0], [0.041, 0.040, 0.085]),
       ball(lerp(HIP, KN, 0.4) + [0.004, 0.018, 0], [0.056, 0.054, 0.13]), ball([0.058, -0.048, -0.035], [0.076, 0.062, 0.082])]
g1, g2 = folds(0.38, HIP, KN, 0.06, 0.0022), folds(0.02, KN, AN, 0.035, 0.0020)
f.add("tights", leg, 0.03, more=lambda p: 0.012 * smooth(-0.15, -0.06, p[:, 2]) + g1(p) + g2(p))
SHIN = np.linalg.norm(AN - KN)


def wraps(p):
    """Strips wound round the shin. Gives the depth of the edges and which strip it is."""
    h, a, _ = around(p, KN, AN)
    t = (h + 0.013 * np.sin(a + 0.4)) / 0.0315
    k = t - np.floor(t)
    return -0.0026 * k + 0.0030 * smooth(0.10, 0.0, k), t, h, a


f.add("wrap", [rod(lerp(KN, AN, 0.17), lerp(KN, AN, 0.36), 0.0485, 0.0505), rod(lerp(KN, AN, 0.36), lerp(KN, AN, 0.86), 0.0505, 0.0365), ball(lerp(KN, AN, 0.30) + [0.002, -0.014, 0], [0.045, 0.044, 0.07])], 0.02, more=lambda p: wraps(p)[0])
foot = [AN + A([0, 0.004, -0.050]), AN + A([0.005, 0.070, -0.061]), AN + A([0.010, 0.125, -0.066]), AN + A([0.012, 0.158, -0.068])]
fb = folds(0.40, KN, AN, 0.035, 0.0022)
f.add("boot", [rod(lerp(KN, AN, 0.80), AN, 0.0395, 0.0385), rod(AN, AN + [0, -0.024, -0.045], 0.0375, 0.031), rod(AN, AN + [0.004, 0.055, -0.045], 0.0365, 0.031), *curve(foot, [0.031, 0.0335, 0.0275, 0.0175], 3)], 0.02,
      more=lambda p: fb(p) + 0.0011 * smooth(0.0035, 0.001, abs(p[:, 1] - 0.045 - 0.35 * (p[:, 2] + 0.9))) * (p[:, 2] < -0.83))
f.add("strap", own=lambda p: (lambda h, a, r: np.maximum(abs(r - 0.0415) - 0.0040, abs(h - 0.86 * SHIN + 0.006 * np.sin(a)) - 0.0075))(*around(p, KN, AN)), at=[(lerp(KN, AN, 0.86), 0.06)])
sole = [AN + A([0, -0.030, -0.083]), AN + A([0.005, 0.058, -0.0835]), AN + A([0.010, 0.118, -0.0835]), AN + A([0.012, 0.150, -0.083])]
f.add("sole", path(sole, [0.0285, 0.0345, 0.028, 0.017]), 0.01, [((lambda p: -0.925 - p[:, 2], A([0, 0, 0]), 9), 0.003)])

# ---- colours
SKIN_, BLUSH, LIP, INDIGO, NIGHT, RED, WINE, CYAN, PALE, LILAC, GOLD, BLACK = map(hexed, (
    "#f7e0d7", "#df9187", "#b8495a", "#2f2763", "#130f2c", "#d3142f", "#7a0826", "#5fe9ff", "#f1edfb", "#a79ad4", "#e2b04a", "#0d0a14"))


def paint(p):
    q = np.column_stack([abs(p[:, 0]), p[:, 1:]])
    who = f.body(p)[1]
    c, k = np.zeros((len(p), 3)), np.zeros(len(p), np.uint8)
    for g in np.unique(who):
        m, n = who == g, f.names[g]
        P, Q = p[m], q[m]
        X, F, Z = Q.T
        one = np.ones((m.sum(), 1))
        grime = noise(P, 0.05, 11) * 0.5 + noise(P, 0.012, 12) * 0.5
        fine = noise(P, 0.0035, 13)
        gauss = lambda x, z, rx, rz: np.exp(-(((X - x) / rx) ** 2) - ((Z - z) / rz) ** 2)
        if n == "face":
            v, kk = one * SKIN_, SKIN
            v = v * (1 - 0.025 * grime - 0.02 * fine)[:, None]
            v = mix(v, one * BLUSH, 0.30 * gauss(0.043, 0.757, 0.015, 0.011) + 0.22 * gauss(0, 0.757, 0.009, 0.007) * (F > 0.09) + 0.15 * gauss(0, 0.684, 0.016, 0.010))
            v = mix(v, one * hexed("#c98f86"), 0.5 * smooth(0.695, 0.665, Z))
            # blood close to the surface, and cooler where the skin is thin or in shade
            v = mix(v, one * hexed("#d9897f"), 0.09 * smooth(0.0, 0.7, noise(P, 0.013, 31)) + 0.07 * smooth(0.1, 0.8, noise(P, 0.0045, 32)))
            v = mix(v, one * hexed("#a99ac4"), 0.24 * gauss(0.034, 0.7765, 0.017, 0.0065) + 0.20 * gauss(0.062, 0.795, 0.012, 0.022) + 0.05 * smooth(0.1, 0.8, noise(P, 0.02, 33)))
            v = mix(v, one * hexed("#b3786f"), 0.34 * gauss(0.050, 0.738, 0.014, 0.013) + 0.30 * gauss(0.0105, 0.7535, 0.0035, 0.0045) + 0.28 * gauss(0, 0.7095, 0.013, 0.0030) + 0.22 * gauss(0.0135, 0.790, 0.006, 0.013))
            v = mix(v, one * hexed("#ffffff"), 0.18 * gauss(0, 0.785, 0.0045, 0.018) * (F > 0.08) + 0.14 * gauss(0.040, 0.7665, 0.010, 0.004))
            # painted red over the lids, then a black line that ends in a point
            e = np.hypot((X - 0.0375) / 0.0200, (Z - 0.8010 - 0.12 * (X - 0.034)) / 0.0082)
            v = mix(v, one * hexed("#a83a4e"), 0.60 * smooth(1.1, 0.3, e) * (Z > 0.787))
            v = mix(v, one * BLACK, smooth(1.0, 0.6, abs(Z - UPPER(X) - 0.0012) / (0.0016 + 0.0020 * smooth(0.020, 0.046, X))) * smooth(0.017, 0.021, X) * smooth(0.0530, 0.0505, X))
            v = mix(v, one * BLACK, smooth(1.0, 0.5, abs(Z - 0.7962 - 0.42 * (X - 0.0480)) / (0.0030 * smooth(0.062, 0.046, X) + 0.0004)) * smooth(0.0460, 0.048, X) * smooth(0.0600, 0.0550, X))
            up = Z - mouth(X)
            wide = np.sqrt(np.clip(1 - (X / LIPS) ** 2, 0, 1))
            high = np.where(up > 0, 0.0050 - 0.0011 * np.exp(-((X / 0.0032) ** 2)), 0.0064)
            v = mix(v, one * LIP, 0.78 * smooth(1.25, 0.45, abs(up) / (high * wide + 0.0004)) * (X < LIPS) * (F > 0.05))
            v = mix(v, one * hexed("#5d1626"), 0.6 * np.exp(-((up / 0.0013) ** 2)) * (X < LIPS - 0.001) * (F > 0.05))
            brow = np.exp(-(((Z - 0.8245 - 0.20 * (X - 0.028) + 5.5 * (X - 0.036) ** 2) / 0.0023) ** 2)) * smooth(0.012, 0.018, X) * smooth(0.057, 0.047, X)
            v = mix(v, one * hexed("#665590"), 0.9 * brow * (0.8 + 0.2 * noise(P * [1, 1, 3], 0.002, 14)))
            # two cuts under each eye that she had made herself
            for x0 in (0.0315, 0.0385):
                mark = abs(X - x0 - 0.13 * (0.768 - Z)) / 0.0016 + np.maximum(abs(Z - 0.7655) - 0.0065, 0) / 0.0016
                v = mix(v, one * hexed("#c81f3c"), 0.92 * smooth(1.5, 0.45, mark))
        elif n in ("hair", "fringe", "locks", "ahoge", "ponytail"):
            v, kk = one * PALE, HAIR
            deep = {"hair": strands(P) * 180, "ahoge": 0 * X}.get(n, tress(P) * 230)
            v = mix(v, one * LILAC, np.clip(0.18 + 0.55 * deep, 0, 0.75))
            if n == "ponytail":
                v = mix(v, one * hexed("#8a7cc6"), 0.8 * smooth(0.36, 0.04, Z))
            if n == "hair":
                v = mix(v, one * LILAC * 0.8, 0.7 * smooth(0.72, 0.67, Z))
        elif n in ("star", "tie"):
            v, kk = one * RED, METAL if n == "star" else SILK
            if n == "star":
                u, w = P[:, 1] - 0.004, P[:, 2] - 0.862
                v = mix(v, one * hexed("#ff5a6e"), 0.5 * smooth(0.0, 0.02, np.hypot(u, w)))
        elif n in ("jewel", "clasp"):
            v, kk = one * GOLD, METAL
        elif n in ("scarf", "scarf tail"):
            v, kk = one * RED, SILK
            v = mix(v, one * WINE, 0.75 * np.clip(crumple(P) * 160, 0, 1) if n == "scarf" else 0.35 * smooth(-0.2, 0.8, np.sin(P[:, 0] * 95 + Z * 9)))
            if n == "scarf tail":
                v = mix(v, one * WINE, smooth(0.0, -0.16, Z) * 0.55)
                wide = np.interp(Z, TAIL[:, 0], TAIL[:, 3]) - abs(X - np.interp(Z, TAIL[:, 0], TAIL[:, 1]))
                v = mix(v, one * hexed("#ff8a9a"), 0.7 * smooth(0.0016, 0.0006, abs(wide - 0.006)))
                v = mix(v, one * NIGHT, smooth(0.0015, 0.0006, abs(Z + 0.115)) + smooth(0.0045, 0.0035, abs(Z + 0.128)))
        elif n == "coat":
            v, kk = one * INDIGO, COTTON
            # a pattern of small waves that only shows in the light
            w = np.sin(np.hypot((Q[:, 0] * 34) % 1 - 0.5, (Z * 60 + np.floor(Q[:, 0] * 34) * 0.5) % 1) * 22)
            v = mix(v, one * hexed("#463b8a"), 0.30 * smooth(0.55, 0.95, w))
            front_ = F > 0
            v = mix(v, one * CYAN, smooth(0.0024, 0.0013, abs(seam(P) - 0.0055)) * (Z > 0.2) * (Z < 0.56))
            under = front_ & (cross(P) > 0) & (Z < 0.57)
            v = np.where(under[:, None], v * 0.62, v)
        elif n == "trim":
            v, kk = one * RED, SILK
            v = mix(v, one * CYAN, smooth(0.0016, 0.0008, abs(cross(P) - 0.0068)))
        elif n == "skirt":
            _, e, edge, a = skirt(Q)
            v, kk = one * INDIGO, COTTON
            w = np.sin(np.hypot((a * 5.2) % 1 - 0.5, (Z * 60 + np.floor(a * 5.2) * 0.5) % 1) * 22)
            v = mix(v, one * hexed("#463b8a"), 0.30 * smooth(0.55, 0.95, w))
            v = mix(v, one * NIGHT, 0.55 * smooth(0.0, -0.36, Z))
            v = mix(v, one * CYAN, smooth(0.0022, 0.0012, abs(edge - 0.0085)) * (Z < 0.1))
            v = np.where((e < -0.0008)[:, None], one * RED * 0.80, v)
        elif n == "sash":
            v, kk = one * RED, SILK
            v = mix(v, one * WINE, 0.5 * smooth(0, 1, np.sin(Z * 420 + 1.4 * np.sin(np.arctan2(P[:, 0], P[:, 1]) * 2.0) + 1.2 * noise(P, 0.04, 12))))
        elif n == "cord":
            v, kk = one * hexed("#ece2c6"), SILK
        elif n in ("sleeve", "bell"):
            v, kk = one * INDIGO, COTTON
            a = around(Q, SH, EL)[1] if n == "sleeve" else around(Q, EL, WR)[1]
            line = abs((a + 0.25 + np.pi) % (2 * np.pi) - np.pi) * 0.045
            v = mix(v, one * CYAN, smooth(0.0026, 0.0014, line))
            if n == "bell":
                _, h, o = bell(Q)
                v = mix(v, one * CYAN, smooth(0.0022, 0.0012, abs(h - 0.52 * LONG)))
                v = np.where((o < -0.0005)[:, None], one * WINE, v)
        elif n == "hoop":
            v, kk = one * RED, SILK
        elif n == "arm":
            v, kk = one * SKIN_ * 0.98, SKIN
        elif n.startswith("glove"):
            v, kk = one * hexed("#17122e"), LEATHER
            if n == "glove edge":
                v = one * RED
        elif n == "tights":
            v, kk = one * hexed("#1d1842"), COTTON
            side = abs(around(Q, HIP, KN)[1] - 1.45) * 0.06
            v = mix(v, one * CYAN * 0.8, smooth(0.0024, 0.0014, side) * (Z > -0.46) * (Z < 0.02))
        elif n == "wrap":
            _, t, h, a = wraps(Q)
            v, kk = one * hexed("#1a1532"), COTTON
            red = np.isin(np.floor(t).astype(int), (3, 5, 10))
            v = np.where(red[:, None], one * RED, v)
            v = v * (1 - 0.35 * smooth(0.12, 0.0, t - np.floor(t)))[:, None]
        elif n == "strap":
            v, kk = one * RED * 0.85, LEATHER
        elif n == "boot":
            v, kk = one * hexed("#120e1f"), LEATHER
            v = mix(v, one * hexed("#4a3f55"), 0.45 * smooth(-0.86, -0.94, Z) * smooth(0, 0.5, noise(P, 0.02, 51)))
        else:
            v, kk = one * hexed("#0a0810"), LEATHER
        if kk not in (SKIN, HAIR):
            v = v * (1 + 0.10 * grime + 0.06 * fine)[:, None]
        c[m], k[m] = v, kk
    return c, k


VIEWS = {"body": [(0, (0, 0, 0), 1.98), (55, (0, 0, 0), 1.98), (180, (0, 0, 0), 1.98), (90, (0, 0, 0), 1.98)],
         "face": [(0, (0, 0, 0.785), 0.42), (38, (0, 0, 0.785), 0.42), (90, (0, 0, 0.785), 0.46), (180, (0, 0, 0.72), 0.6)]}
if len(args) > 1 and args[1] in VIEWS:
    make("vesna", f, paint, args[0], None, preview=VIEWS[args[1]])
elif args[0] == "paint":
    colour(paint, *args[1:])
else:
    make("vesna", f, paint, *args)
