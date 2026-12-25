"""Folly, the jester, sculpted out of code. Nobody modelled for them, so unlike the other 3D fighters they can be shared.

    blender -b --factory-startup -P tools/sculpt-folly.py -- raw.glb kinds.npz

Writes a figure in the A-pose, ready for tools/rig-model.py, and what each spot of its texture is made of, for
tools/paint-surface.py. x is to the side, f to the front and z up, on a body 1.9 tall whose middle is at 0.
"""
import sys
from concurrent.futures import ThreadPoolExecutor

import bpy
import numpy as np
import openvdb

OUT, KINDS = sys.argv[sys.argv.index("--") + 1 :][:2]
VOXEL, B, TEX = 0.0021, 16, 2048
A = np.array
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
SKIN, HAIR, COTTON, DENIM, SUEDE, LEATHER, METAL, FELT, SILK = range(9)  # as in paint-surface.py


def noise(p, size, seed=0):
    """Soft random hills between -1 and 1."""
    q = p / size + seed * 17.3 + 1000
    i = np.floor(q).astype(np.int64)
    t = q - i
    t = t * t * (3 - 2 * t)
    out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                h = ((i[:, 0] + a) * 73856093) ^ ((i[:, 1] + b) * 19349663) ^ ((i[:, 2] + c) * 83492791)
                h = ((h * 2654435761) >> 7) & 0xFFFF
                out = out + h / 32768.0 * np.where(a, t[:, 0], 1 - t[:, 0]) * np.where(b, t[:, 1], 1 - t[:, 1]) * np.where(c, t[:, 2], 1 - t[:, 2])
    return out - 1


# ---- shapes. Each is (distance, middle, reach)
def ball(c, r):
    c, r = A(c, float), A(r, float) * np.ones(3)
    return lambda p: (np.linalg.norm((p - c) / r, axis=1) - 1) * r.min(), c, r.max()


def rod(a, b, ra, rb=None):
    a, b, rb = A(a, float), A(b, float), ra if rb is None else rb
    w = b - a
    ll = w @ w + 1e-12

    def d(p):
        t = np.clip((p - a) @ w / ll, 0, 1)
        return np.linalg.norm(p - a - t[:, None] * w, axis=1) - ra - (rb - ra) * t

    return d, (a + b) / 2, np.sqrt(ll) / 2 + max(ra, rb)


def path(pts, r):
    r = np.broadcast_to(r, len(pts))
    return [rod(a, b, ra, rb) for a, b, ra, rb in zip(pts, pts[1:], r, r[1:])]


def curve(pts, r, n=5):
    """A bent rod through some points."""
    q, r = A(pts, float), np.broadcast_to(r, len(pts)).astype(float)
    t, k = np.linspace(0, len(q) - 1, (len(q) - 1) * n + 1), np.arange(len(q))
    pad = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]])
    out = []
    for v in t:
        i = min(int(v), len(q) - 2)
        u = v - i
        a, b, c, d = pad[i : i + 4]
        out.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u**3))
    return path(out, np.interp(t, k, r))


def loft(rows, hollow=0):
    """Ovals stacked up: z, how far forward, half width, half depth."""
    rows = A(sorted(rows), float)
    lo, hi = rows[0, 0], rows[-1, 0]

    def d(p):
        z = np.clip(p[:, 2], lo, hi)
        cf, rx, rf = (np.interp(z, rows[:, 0], rows[:, k]) for k in (1, 2, 3))
        e = (np.sqrt((p[:, 0] / rx) ** 2 + ((p[:, 1] - cf) / rf) ** 2) - 1) * np.minimum(rx, rf)
        if hollow:
            e = abs(e) - hollow
        o = abs(p[:, 2] - z)
        return np.where(o > 0, np.hypot(np.maximum(e, 0), o), e)

    return d, A([0, 0, (lo + hi) / 2]), max((hi - lo) / 2, rows[:, 2:].max()) * 1.45


def melt(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


# ---- the body
SH, EL, WR = A([0.185, -0.03, 0.525]), A([0.329, -0.027, 0.27]), A([0.437, 0.051, 0.045])
HIP, KN, AN = A([0.092, 0.005, -0.05]), A([0.143, -0.012, -0.45]), A([0.168, -0.045, -0.86])
lerp = lambda a, b, t: a + (b - a) * t


def around(p, a, b):
    """How far along a limb, the angle round it and the distance from its middle."""
    w = (b - a) / np.linalg.norm(b - a)
    q = p - a
    h = q @ w
    u = np.cross(w, [0, 1.0, 0])
    u /= np.linalg.norm(u)
    v = np.cross(w, u)
    return h, np.arctan2(q @ u, q @ v), np.linalg.norm(q - h[:, None] * w, axis=1)


def folds(at, a, b, spread, deep, n=5):
    """Creases across a sleeve or a trouser leg, near a joint."""

    def d(p):
        h, ang, _ = around(p, a, b)
        near = np.exp(-(((h - at) / spread) ** 2))
        wob = noise(p, 0.05, 3) * 1.6
        return -deep * near * np.sin(h * 210 + 2.2 * np.sin(ang + 0.6) + wob * 2) * (0.6 + 0.4 * np.sin(ang * 2 + 1))

    return d


def ruff(p):
    """A pleated collar as wide as the shoulders allow."""
    r, a = np.hypot(p[:, 0], (p[:, 1] - 0.004) * 1.05), np.arctan2(p[:, 0], p[:, 1])
    k = smooth(0.05, 0.12, r)
    z = 0.63 - 0.018 * k - 0.012 * smooth(0, 1, np.cos(a)) * k + 0.0165 * k * np.sin(a * 21)
    flat = abs(p[:, 2] - z) * 0.42 - 0.0032
    return np.maximum(np.maximum(flat, r - 0.137 - 0.004 * np.sin(a * 21 + 1.5)), 0.04 - r)


def skirt(p):
    """The tail of the doublet, cut into long points."""
    a = np.arctan2(p[:, 0], p[:, 1])
    t = np.clip((0.12 - p[:, 2]) / 0.3, 0, 1)
    rx, rf = 0.137 + 0.075 * t**0.8, 0.088 + 0.07 * t**0.8
    wave = 0.009 * t * np.sin(a * 9 + 0.7) + 0.003 * t * np.sin(a * 23 + 4 * t)
    e = (np.hypot(p[:, 0] / rx, (p[:, 1] - 0.004) / rf) - 1) * np.minimum(rx, rf) - wave
    tooth = abs((a / (2 * np.pi) * 9 + 0.5) % 1 - 0.5) * 2
    hem = -0.03 - 0.135 * (1 - tooth)
    return np.maximum(np.maximum(abs(e) - 0.0042, (hem - p[:, 2]) * 0.55), p[:, 2] - 0.115), a, hem


def cuff(p):
    """The turned-down top of a boot, in points."""
    h, a, r = around(p, KN, AN)
    tooth = abs((a / (2 * np.pi) * 6) % 1 - 0.5) * 2
    out = 0.064 + 0.012 * smooth(0.2, 0.1, h)
    e = abs(r - out) - 0.0042
    return np.maximum(np.maximum(e, 0.115 - h), (h - 0.165 - 0.05 * tooth) * 0.6)


def glove_top(p):
    h, a, r = around(p, WR, EL)
    out = 0.034 + 0.024 * smooth(0.03, 0.11, h)
    tooth = abs((a / (2 * np.pi) * 5) % 1 - 0.5) * 2
    return np.maximum(np.maximum(abs(r - out) - 0.0042, 0.012 - h), (h - 0.085 - 0.03 * tooth) * 0.7)


def puff(p):
    """A sleeve blown up over the shoulder, in strips, with the lining showing between them."""
    a, b = lerp(SH, EL, -0.1), lerp(SH, EL, 0.47)
    h, ang, r = around(p, a, b)
    t = np.clip(h / np.linalg.norm(b - a), 0, 1)
    out = 0.049 + 0.033 * np.sin(np.pi * t) ** 0.7
    strip = abs((ang / (2 * np.pi) * 9) % 1 - 0.5) * 2
    e = r - out + 0.011 * smooth(0.62, 0.85, strip) * np.sin(np.pi * t)
    o = np.maximum(-h, h - np.linalg.norm(b - a))
    return np.maximum(e * 0.85, o - 0.008), strip


FINGERS = {  # knuckle, two joints and tip, as (side, front, up)
    "index": ([0.456, 0.099, -0.036], [0.460, 0.106, -0.078], [0.458, 0.104, -0.108], [0.451, 0.099, -0.138]),
    "middle": ([0.464, 0.077, -0.036], [0.468, 0.081, -0.086], [0.464, 0.077, -0.120], [0.455, 0.072, -0.152]),
    "ring": ([0.471, 0.055, -0.036], [0.477, 0.057, -0.080], [0.473, 0.053, -0.113], [0.465, 0.048, -0.142]),
    "little": ([0.475, 0.034, -0.030], [0.481, 0.034, -0.066], [0.478, 0.030, -0.090], [0.471, 0.026, -0.114]),
}
THUMB = ([0.428, 0.078, 0.004], [0.410, 0.095, -0.036], [0.405, 0.101, -0.066], [0.405, 0.103, -0.094])


def mouth(x):
    """The line between the lips. It goes up at the corners, all the time."""
    return 0.7165 + 9.0 * x * x


lips = lambda up, out: [[x, 0.0945 - 13 * x * x + out, mouth(x) + up * (1 - (x / 0.041) ** 2)] for x in np.linspace(0, 0.037, 7)]
horn1 = [[0.03, -0.005, 0.86], [0.075, -0.012, 0.901], [0.14, -0.012, 0.908], [0.185, 0.0, 0.862], [0.2, 0.012, 0.8]]
horn2 = [[0, -0.05, 0.865], [0, -0.105, 0.905], [0, -0.168, 0.888], [0, -0.198, 0.825]]

G = []  # (name, shapes, how much they melt together, carved out, extra depth, own distance)


def group(name, shapes=(), k=0.015, cut=(), more=None, own=None, at=None):
    shapes = [s for s in shapes]
    at = at or [(c, r) for _, c, r in shapes]
    G.append((name, shapes, k, list(cut), more, own, at))


def crease(p):
    x = abs(p[:, 0])
    # laughter lines, a furrowed brow, and paint that has begun to crack
    line = np.exp(-(((x - (0.031 + 0.5 * (0.742 - p[:, 2]))) / 0.0026) ** 2)) * smooth(0.70, 0.725, p[:, 2]) * smooth(0.768, 0.748, p[:, 2])
    brow = np.exp(-(((p[:, 2] - 0.834 - 0.25 * x) / 0.0018) ** 2)) + np.exp(-(((p[:, 2] - 0.845 - 0.2 * x) / 0.0018) ** 2))
    crow = np.exp(-(((x - 0.056) / 0.008) ** 2)) * (0.5 + 0.5 * np.sin((p[:, 2] - 0.55 * x) * 1500)) * (abs(p[:, 2] - 0.79) < 0.016)
    front = smooth(0.03, 0.06, p[:, 1])
    return front * (0.0026 * line + 0.0011 * brow * (x < 0.03) + 0.0007 * crow) - 0.0004 * noise(p, 0.004, 9) * front


def under(p):
    """Skin a little way behind the hood, so that nothing shows between it and the face."""
    d = hood[0][0](p)
    for s in hood[1:3]:
        d = melt(d, s[0](p), 0.02)
    return d + 0.0075


def tucked(p):
    return crease(p) + 0.05 * smooth(-0.001, 0.007, hole(p)) * (p[:, 2] > 0.67)


group("face", [(under, A([0, 0, 0.77]), 0.12),
    ball([0, -0.004, 0.812], [0.071, 0.09, 0.08]), ball([0, 0.03, 0.77], [0.058, 0.058, 0.082]), ball([0, 0.036, 0.712], [0.043, 0.049, 0.036]),
    rod([0, 0.07, 0.6865], [0, 0.081, 0.6815], 0.0165, 0.0125), rod([0.033, 0.022, 0.70], [0.056, -0.004, 0.735], 0.014, 0.014),
    ball([0.0435, 0.0555, 0.7655], [0.0185, 0.02, 0.0145]), rod([0.012, 0.0835, 0.8135], [0.051, 0.0635, 0.822], 0.0105, 0.0085),
    rod([0, 0.082, 0.806], [0, 0.106, 0.768], 0.0075, 0.0098), rod([0, 0.106, 0.768], [0, 0.119, 0.7505], 0.0102, 0.0092),
    ball([0.0105, 0.1, 0.7495], [0.0068, 0.0105, 0.0066]), rod([0, 0.0, 0.57], [0, 0.0, 0.71], 0.05, 0.045),
    ball([0.032, 0.0775, 0.792], 0.0212),
    *[rod(a, b, 0.0052, 0.0044) for a, b in zip(lips(0.0048, 0), lips(0.0048, 0)[1:])],
    *[rod(a, b, 0.0062, 0.005) for a, b in zip(lips(-0.0062, -0.0002), lips(-0.0062, -0.0002)[1:])],
], 0.012, [
    (ball([0.0165, 0.104, 0.795], 0.0095), 0.01), (ball([0.0058, 0.1035, 0.7435], [0.0033, 0.006, 0.0036]), 0.003),
    *[(rod(a, b, 0.0009), 0.0035) for a, b in zip(lips(0, 0.0052), lips(0, 0.0052)[1:])], (rod([0, 0.1, 0.7245], [0, 0.1, 0.737], 0.0022), 0.004),
    (ball([0, 0.096, 0.6985], [0.02, 0.0065, 0.0055]), 0.008),
], tucked)


def hole(p):
    """Where the hood leaves the face free: inside a heart, with a point over the forehead."""
    x = abs(p[:, 0])
    up = 0.846 - 0.016 * np.exp(-((x / 0.012) ** 2))
    e = np.hypot(x / 0.0575, (p[:, 2] - 0.755) / np.where(p[:, 2] > 0.755, up - 0.755, 0.098)) - 1
    return np.maximum(e * 0.055, 0.005 - p[:, 1])


hood = [ball([0, -0.008, 0.815], [0.0815, 0.099, 0.086]), ball([0, 0.012, 0.745], [0.0715, 0.074, 0.095]), rod([0, -0.012, 0.655], [0, -0.008, 0.71], 0.054, 0.06), rod([0, -0.004, 0.6], [0, -0.006, 0.65], 0.09, 0.056)]


def hood_(p):
    d = hood[0][0](p)
    for s in hood[1:]:
        d = melt(d, s[0](p), 0.02)
    # cloth bunched up round the neck, and pulled tight over the skull
    neck = smooth(0.76, 0.68, p[:, 2]) * smooth(0.02, -0.01, p[:, 1] - 0.05)
    bunch = 0.0042 * neck * np.sin(p[:, 2] * 260 + 2.5 * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 1.5) + 2 * noise(p, 0.04, 6))
    pull = 0.0016 * smooth(0.77, 0.83, p[:, 2]) * np.sin(np.arctan2(p[:, 0], p[:, 1]) * 17 + 2 * noise(p, 0.05, 7))
    return np.maximum(d + 0.0012 * noise(p * [1, 1, 0.4], 0.02, 5) - bunch - pull, -hole(p))


group("hood", own=hood_, at=[([0, 0, 0.75], 0.2)])
group("rim", own=lambda p: np.hypot(hole(p), np.minimum(hood[0][0](p), hood[1][0](p)) - 0.001) - 0.0042, at=[([0, 0.03, 0.76], 0.13)])
bend = lambda p: 0.003 * np.sin(np.linalg.norm(p - [0.02, 0, 0.85], axis=1) * 230 + noise(p, 0.03) * 2)
group("horn", curve(horn1, [0.05, 0.043, 0.034, 0.022, 0.011]), 0.008, more=bend)
group("tail", curve(horn2, [0.05, 0.042, 0.028, 0.011]), 0.008, more=bend)
for i, end in enumerate((horn1[-1], horn2[-1])):
    c = A(end) - [0, 0, 0.018]
    group(f"bell{i}", [ball(c, 0.0185), ball(c + [0, 0, 0.018], 0.007)], 0.004, [(rod(c - [0.02, 0, 0.007], c + [0.02, 0, -0.007], 0.0024), 0.002)])
group("ruff", own=ruff, at=[([0, 0, 0.61], 0.17)])

torso = loft([(0.60, 0, 0.075, 0.055), (0.555, -0.004, 0.125, 0.07), (0.50, 0, 0.165, 0.088), (0.43, 0.006, 0.166, 0.101), (0.33, 0.006, 0.148, 0.096), (0.24, 0.004, 0.13, 0.086),
              (0.16, 0.003, 0.122, 0.08), (0.08, 0.002, 0.132, 0.087), (0, 0, 0.15, 0.098), (-0.07, 0, 0.142, 0.094)])


def quilt(p):
    """Diamonds sewn on. Returns which colour, and how near the seam."""
    x, z = p[:, 0], p[:, 2]
    a = np.arctan2(x, p[:, 1] + 0.0) / (2 * np.pi) * 10
    b = z / 0.105
    s, t = a + b, a - b
    seam = np.minimum(abs(s - np.round(s)), abs(t - np.round(t)))
    return (np.floor(s) + np.floor(t)).astype(int) % 2, seam


def leg_quilt(p):
    q = np.column_stack([abs(p[:, 0]), p[:, 1:]])
    top = q[:, 2] > KN[2]
    h1, a1, _ = around(q, HIP, KN)
    _, a2, _ = around(q, KN, AN)
    a = np.where(top, a1, a2) / (2 * np.pi) * 4
    b = q[:, 2] / 0.125
    s, t = a + b, a - b
    return (np.floor(s) + np.floor(t)).astype(int) % 2, np.minimum(abs(s - np.round(s)), abs(t - np.round(t)))


def chest(p):
    s = quilt(p)[1]
    waist = np.exp(-(((p[:, 2] - 0.19) / 0.05) ** 2))
    under = 0.014 * smooth(0.075, 0.02, p[:, 2])
    pad = 0.0042 * smooth(0.0, 0.16, s)
    return under + 0.002 - pad - 0.005 * waist * np.sin(p[:, 2] * 260 + 3 * p[:, 0] / 0.1 + noise(p, 0.05, 2) * 2.4)


group("doublet", [torso, ball([0.075, 0.056, 0.43], [0.082, 0.05, 0.062]), ball([0.16, -0.022, 0.50], [0.06, 0.056, 0.058])], 0.03, more=chest)
group("piping", [s for x0 in (0.0,) for s in curve([[x0, 0.074, 0.565], [x0, 0.104, 0.49], [x0, 0.1155, 0.42], [x0, 0.105, 0.32], [x0, 0.093, 0.22], [x0, 0.0885, 0.14]], 0.0075, 3)], 0.004)
group("button", [ball([0, f, z], [0.0125, 0.009, 0.0125]) for z, f in ((0.515, 0.103), (0.462, 0.1195), (0.41, 0.125), (0.355, 0.1185), (0.30, 0.1105), (0.245, 0.104), (0.19, 0.099))], 0.001)
group("skirt", own=lambda p: skirt(p)[0], at=[([0, 0, -0.03], 0.26)])


def hem(p):
    d, a, h = skirt(p)
    return np.hypot(d + 0.0042, (p[:, 2] - h - 0.003) * 0.6) - 0.0062


group("skirt hem", own=lambda p: np.maximum(hem(p), skirt(p)[0] - 0.004), at=[([0, 0, -0.06], 0.26)])
belt = loft([(0.098, 0.003, 0.139, 0.094), (0.142, 0.003, 0.133, 0.09)])
group("belt", [belt], 0.004, more=lambda p: 0.0012 * smooth(0.0035, 0.002, abs(abs(p[:, 2] - 0.12) - 0.015)))
group("buckle", [ball([0, 0.097, 0.12], [0.034, 0.012, 0.034])], 0.003, [(ball([0, 0.108, 0.12], [0.0235, 0.008, 0.0235]), 0.003)])
group("skull", [ball([0, 0.103, 0.124], [0.0145, 0.0115, 0.0145]), ball([0, 0.106, 0.111], [0.0085, 0.008, 0.007])], 0.005, [(ball([0.006, 0.114, 0.1225], 0.0042), 0.001), (ball([0, 0.115, 0.1155], 0.002), 0.001)])

arm = [rod(SH, lerp(SH, EL, 0.5), 0.056, 0.048), rod(lerp(SH, EL, 0.5), EL, 0.048, 0.041), rod(EL, lerp(EL, WR, 0.35), 0.041, 0.0435), rod(lerp(EL, WR, 0.35), WR, 0.0435, 0.03)]
f1, f2 = folds(0.255, SH, EL, 0.07, 0.0056), folds(0.02, EL, WR, 0.1, 0.0052)
group("sleeve", arm, 0.02, more=lambda p: f1(p) + f2(p))
group("puff", own=lambda p: puff(p)[0], at=[(lerp(SH, EL, 0.2), 0.15)])
e0, e1 = lerp(SH, EL, 0.46), lerp(SH, EL, 0.51)
group("band", [rod(e0, e1, 0.0535, 0.0535)], 0.002)
group("glove", [rod(WR + [0.0, 0, 0.03], WR, 0.031, 0.029), *[rod(WR + [0, 0, 0.0], k[0], 0.026, 0.0145) for k in FINGERS.values()], rod(WR, THUMB[0], 0.024, 0.017), ball([0.44, 0.06, -0.01], [0.021, 0.036, 0.034])], 0.012)
for n, j in FINGERS.items():
    r = [0.0122, 0.0103, 0.0095, 0.0072] if n != "little" else [0.0108, 0.0092, 0.0084, 0.0064]
    group("glove " + n, [*path(j, r), rod(A(j[0]) + [-0.004, -0.002, 0.03], j[0], 0.012, r[0])], 0.004)
group("glove thumb", path(THUMB, [0.0165, 0.0128, 0.0118, 0.0088]), 0.005)
group("glove top", own=glove_top, at=[(lerp(WR, EL, 0.25), 0.11)])

leg = [rod(HIP, lerp(HIP, KN, 0.45), 0.086, 0.076), rod(lerp(HIP, KN, 0.45), KN, 0.076, 0.053), ball(KN + [0, 0.014, 0.004], [0.043, 0.042, 0.052]),
       rod(KN, lerp(KN, AN, 0.32), 0.05, 0.053), rod(lerp(KN, AN, 0.32), AN, 0.053, 0.036), ball(lerp(KN, AN, 0.28) + [0.003, -0.018, 0], [0.047, 0.046, 0.085]),
       ball(lerp(HIP, KN, 0.4) + [0.008, 0.024, 0], [0.062, 0.06, 0.13]), ball([0.06, -0.045, -0.03], [0.085, 0.07, 0.085])]
g1, g2 = folds(0.37, HIP, KN, 0.085, 0.0046), folds(0.02, KN, AN, 0.055, 0.0042)
group("tights", leg, 0.03, more=lambda p: 0.016 * smooth(-0.17, -0.07, p[:, 2]) + g1(p) + g2(p) + 0.0013 * smooth(0.05, 0.0, leg_quilt(p)[1]))
toe = [AN + [0, 0.004, -0.052], AN + [0.007, 0.075, -0.063], AN + [0.012, 0.135, -0.066], AN + [0.014, 0.182, -0.05], AN + [0.015, 0.204, -0.017], AN + [0.014, 0.196, 0.008]]
fb = folds(0.33, KN, AN, 0.08, 0.0046)
group("boot", [rod(lerp(KN, AN, 0.36), lerp(KN, AN, 0.7), 0.0585, 0.049), rod(lerp(KN, AN, 0.7), AN, 0.049, 0.045), rod(AN, AN + [0, -0.024, -0.045], 0.043, 0.036), rod(AN, AN + [0.005, 0.06, -0.045], 0.043, 0.037),
               *curve(toe, [0.036, 0.0385, 0.031, 0.019, 0.0105, 0.007], 3)], 0.02, more=lambda p: fb(p) + 0.0012 * smooth(0.004, 0.001, abs(p[:, 1] + 0.02 - 0.3 * (p[:, 2] + 0.86))) * (p[:, 2] < -0.8))
group("boot cuff", own=cuff, at=[(lerp(KN, AN, 0.38), 0.12)])
sole = [AN + [0, -0.03, -0.083], AN + [0.007, 0.065, -0.0835], AN + [0.012, 0.13, -0.0835]]
group("sole", path(sole, [0.0335, 0.0405, 0.029]), 0.01, [((lambda p: -0.925 - p[:, 2] + 0.0, A([0, 0, 0]), 9), 0.003)])
group("toe bell", [ball(A(toe[-1]) + [0, -0.008, 0.012], 0.0135)], 0.002)
NAMES = [g[0] for g in G]


def body(p, wide=0.05):
    """Distance to the figure, and which group is nearest."""
    q = np.column_stack([abs(p[:, 0]), p[:, 1], p[:, 2]])
    c = (q.min(0) + q.max(0)) / 2
    reach = np.linalg.norm(q - c, axis=1).max()
    best, who = np.full(len(p), 0.2), np.zeros(len(p), int)
    for i, (_, shapes, k, cut, more, own, at) in enumerate(G):
        if all(np.linalg.norm(A(m) - c) > r + reach + wide for m, r in at):
            continue
        if own:
            d = own(q)
        else:
            d = np.full(len(p), 0.3)
            for f, m, r in shapes:
                if np.linalg.norm(m - c) < r + reach + wide:
                    d = melt(d, f(q), k)
            for (f, m, r), soft in cut:
                if np.linalg.norm(m - c) < r + reach + 0.03:
                    d = -melt(-d, f(q), soft)
            if more:
                d = np.where(d < 0.03, d + more(q), d)
        near = d < best
        best, who = np.where(near, d, best), np.where(near, i, who)
    return np.maximum(best, -0.95 - p[:, 2]), who  # flat on the floor


# ---- a mesh of it. The head is worked on at twice the size, so that it gets more triangles and more of the texture.
Z0, Z1, BIG = 0.585, 0.665, 2.0
zs = np.linspace(-1.2, 2.2, 6801)
grow = 1 / (1 + (BIG - 1) * smooth(Z0, Z1, np.interp(zs, zs, zs)))
# height in the big version -> real height, and how much smaller things are there
real = np.r_[0, np.cumsum((grow[1:] + grow[:-1]) / 2 * np.diff(zs))]
real += -1.2 - real[0]
small = lambda u: np.column_stack([u[:, 0] * np.interp(u[:, 2], zs, grow), u[:, 1] * np.interp(u[:, 2], zs, grow), np.interp(u[:, 2], zs, real)])

size, step = B * VOXEL, 3 * VOXEL
lo, hi = A([-0.58, -0.45, -1.0]), A([0.58, 0.36, np.interp(0.97, real, zs)])
n = np.ceil((hi - lo) / size).astype(int)
# most of the room is empty: four at a time first
cells = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing="ij"), -1).reshape(-1, 3)
grid = openvdb.FloatGrid(step)
off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing="ij"), -1).reshape(-1, 3) * VOXEL
todo = []
near = {}
for c in cells:
    four = tuple(c // 4)
    if four not in near:
        near[four] = body(small((lo + (A(four) * 4 + 2) * size)[None]), 0.17)[0][0] < 0.15
    if not near[four]:
        continue
    base = lo + c * size
    m = small((base + size / 2)[None])
    d = body(m)[0][0]
    at = tuple(int(v) for v in c * B)
    if d > size * 1.1:
        continue
    if d < -size * 1.25:
        grid.fill(at, tuple(v + B - 1 for v in at), -step)
        continue
    todo.append((at, base))


def fill(job):
    u = job[1] + off
    s = np.interp(u[:, 2], zs, grow)
    return job[0], np.clip(body(small(u))[0] / s, -step, step).reshape(B, B, B).astype(np.float32)


pool = ThreadPoolExecutor(5)
for at, block in pool.map(fill, todo):
    grid.copyFromArray(block, ijk=at)
V, Q = grid.convertToQuads(isovalue=0)
U = lo + V.astype(float) * VOXEL
F = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]).astype(np.int64)
print("BLOCKS", len(todo), "of", len(cells), "POINTS", len(U), "TRIANGLES", len(F), flush=True)


def by_block(P, go, wide=0.05):
    key = np.floor((P + 3) / wide).astype(np.int64)
    order = np.lexsort(key.T)
    cuts = np.flatnonzero((np.diff(key[order], axis=0) != 0).any(1)) + 1
    list(pool.map(go, np.split(order, cuts)))


# largest piece only: a stray bubble inside would confuse the rigging
group_of = np.arange(len(U))
while True:
    least = group_of[F].min(1)
    then = group_of.copy()
    np.minimum.at(then, F.ravel(), np.repeat(least, 3))
    then = then[then]
    if (then == group_of).all():
        break
    group_of = then
ids, count = np.unique(group_of, return_counts=True)
print("PIECES", sorted(count.tolist())[-8:], flush=True)
F = F[group_of[F[:, 0]] == ids[count.argmax()]]
used, back = np.unique(F, return_inverse=True)
U, F = U[used], back.reshape(-1, 3)
P = small(U)
# exactly on to the surface
for _ in range(2):
    new = P.copy()

    def snap(i):
        p, h = P[i], 0.0004
        d = body(p)[0]
        g = np.stack([body(p + e)[0] - body(p - e)[0] for e in np.eye(3) * h], 1)
        g /= np.linalg.norm(g, axis=1)[:, None] + 1e-9
        new[i] = p - g * np.clip(d, -0.0012, 0.0012)[:, None] * 0.7

    by_block(P, snap)
    P = new
a, b, c = (P[F[:, k]] for k in range(3))
if np.einsum("ij,ij->i", np.cross(b - a, c - a), a).sum() * -1 < 0:  # front is minus in Blender, which mirrors it once more
    F = F[:, ::-1]


def mesh(name, co):
    me = bpy.data.meshes.new(name)
    me.from_pydata((co * [1, -1, 1]).tolist(), [], F.tolist())
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


# ---- laid out flat. This is done on the big version too
bpy.ops.wm.read_factory_settings(use_empty=True)
o = mesh("folly", U)
bpy.context.view_layer.objects.active = o
o.select_set(True)
bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=1.25, island_margin=0.0012, area_weight=0.6)
bpy.ops.object.mode_set(mode="OBJECT")
o.data.vertices.foreach_set("co", (P * [1, -1, 1]).ravel().astype(np.float32))
o.data.update()
print("UNWRAPPED", flush=True)

scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 1
mat = bpy.data.materials.new("folly")
mat.use_nodes = True
nodes, links = mat.node_tree.nodes, mat.node_tree.links
o.data.materials.append(mat)
image = bpy.data.images.new("where", TEX, TEX, float_buffer=True, is_data=True)
target = nodes.new("ShaderNodeTexImage")
target.image = image
nodes.active = target
where, add, glow = (nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeVectorMath", "ShaderNodeEmission"))
add.inputs[1].default_value = (2, 2, 2)
links.new(where.outputs["Position"], add.inputs[0])
links.new(add.outputs[0], glow.inputs[0])
out = next(x for x in nodes if x.type == "OUTPUT_MATERIAL")
shine = next(x for x in nodes if x.type == "BSDF_PRINCIPLED")
links.new(glow.outputs[0], out.inputs[0])
bpy.ops.object.bake(type="EMIT", margin=6)
px = np.empty(TEX * TEX * 4, np.float32)
image.pixels.foreach_get(px)
px = px.reshape(-1, 4)
hit = np.flatnonzero(px[:, 0] > 0.5)
T = (px[hit, :3].astype(float) - 2) * [1, -1, 1]
print("TEXELS", len(hit) / TEX**2, flush=True)

# ---- colours
hexed = lambda s: A([int(s[i : i + 2], 16) for i in (1, 3, 5)]) / 255
GREEN, DARK, PLUM, BONE, GOLD, WHITE, BLACK, RED, TAN = map(hexed, ("#157a5c", "#0b3b30", "#341548", "#d8cbb0", "#d9a93f", "#ece4da", "#15101a", "#a3122c", "#3a2130"))
col, kind = np.zeros((len(T), 3)), np.zeros(len(T), np.uint8)


def paint(i):
    p = T[i]
    q = np.column_stack([abs(p[:, 0]), p[:, 1:]])
    who = body(p)[1]
    x, f, z = q.T
    left = p[:, 0] > 0
    c, k = np.zeros((len(p), 3)), np.zeros(len(p), np.uint8)
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    two = lambda t: np.where(t[:, None], GREEN, PLUM)
    for g in np.unique(who):
        m, n_ = who == g, NAMES[g]
        P_, Q_, X, Fr, Z, L = p[m], q[m], x[m], f[m], z[m], left[m]
        one = np.ones((m.sum(), 1))
        grime = noise(P_, 0.05, 11) * 0.5 + noise(P_, 0.012, 12) * 0.5
        fine = noise(P_, 0.0035, 13)
        if n_ == "face":
            v, kk = one * WHITE, SKIN
            v = v * (1 - 0.05 * grime - 0.03 * fine)[:, None]
            v = mix(v, one * hexed("#c78f7d"), 0.35 * np.exp(-(((X - 0.045) / 0.016) ** 2) - ((Z - 0.757) / 0.014) ** 2) + 0.35 * np.exp(-((X / 0.013) ** 2) - ((Z - 0.752) / 0.012) ** 2) * (Fr > 0.09))
            # a black diamond over each eye, and a tear
            e = np.minimum(abs(X - 0.0335) / 0.0215 + abs(Z - 0.7925) / 0.044, 9)
            v = mix(v, one * BLACK, smooth(1.12, 0.88, e + 0.05 * fine))
            tear = np.hypot((X - 0.034) / 0.0042, (Z - 0.7405) / 0.0075)
            v = np.where(L[:, None], mix(v, one * hexed("#1c6f8c"), smooth(1.05, 0.9, tear)), v)
            # lips, painted a good way past the corners
            up = Z - (0.7165 + 9.0 * X * X)
            wide = np.sqrt(np.clip(1 - (X / 0.045) ** 2, 0, 1))
            v = mix(v, one * RED, smooth(1.05, 0.85, abs(up + 0.0008) / (0.0112 * wide + 0.0014)) * (X < 0.0465) * (Fr > 0.03))
            # cracks in the paint
            n1 = abs(noise(P_, 0.017, 21) + 0.35 * noise(P_, 0.006, 22))
            crack = smooth(0.03, 0.008, n1) * smooth(-0.1, 0.35, noise(P_, 0.035, 23)) * (e > 1.05)
            v = mix(v, one * hexed("#7d5a4e"), 0.75 * crack)
            v = mix(v, one * hexed("#8d5d4c"), smooth(0.668, 0.65, Z))
            brow = np.exp(-(((Z - 0.8245 - 0.22 * (X - 0.03)) / 0.0032) ** 2)) * smooth(0.012, 0.018, X) * smooth(0.058, 0.05, X)
            v = mix(v, one * BLACK, brow)
        elif n_ in ("hood", "horn", "tail"):
            t = L if n_ != "tail" else np.zeros(len(L), bool)
            if n_ == "hood":
                t = ~L
            v, kk = two(t), COTTON
            if n_ == "horn":
                h = np.linalg.norm(Q_ - A(horn1[0]), axis=1)
                ring = abs((h / 0.046) % 1 - 0.5) * 2
                v = np.where((((h / 0.046) % 2 > 1) & (h > 0.06))[:, None], two(~t) , v)
                v = mix(v, one * GOLD * 0.8, smooth(0.93, 0.97, ring) * (h > 0.05))
        elif n_ in ("rim", "piping", "buckle", "button", "bell0", "bell1", "toe bell", "skull", "skirt hem", "band"):
            v, kk = one * (GOLD if n_ != "skull" else BONE), METAL
            v = v * (1 - 0.16 * smooth(-0.2, 0.7, grime) - 0.08 * fine)[:, None]
            if n_ == "band":
                r = abs((around(Q_, SH, EL)[1] * 4) % (2 * np.pi) - np.pi) / np.pi
                v = np.where((r > 0.75)[:, None], one * hexed("#7a1230"), v)
        elif n_ == "ruff":
            v, kk = one * BONE, COTTON
            r = np.hypot(P_[:, 0], P_[:, 1])
            v = mix(v * 0.92, one * hexed("#f1e8d4"), smooth(0.07, 0.13, r))
            v = mix(v, one * hexed("#b98a3a"), smooth(0.131, 0.1335, r))
            stain = smooth(0.25, 0.5, noise(P_, 0.03, 31) + 0.4 * fine) * smooth(0.0, 0.05, Fr)
            v = mix(v, one * hexed("#5d1016"), 0.8 * stain)
        elif n_ == "doublet":
            t, s = quilt(P_)
            v, kk = two((t == 1) ^ L), SILK
            # a lighter thread woven into each diamond
            weave = np.maximum(np.sin(P_[:, 0] * 420) * np.sin(Z * 420), 0)
            v = mix(v, v * 1.5 + 0.03, 0.4 * smooth(0.5, 0.9, weave) * (t == 1))
            v = mix(v, one * GOLD * 0.75, smooth(0.035, 0.018, s))
        elif n_ == "skirt":
            _, a_, h = skirt(Q_)
            t = np.floor(np.arctan2(P_[:, 0], P_[:, 1]) / (2 * np.pi) * 9 + 0.5).astype(int) % 2 == 0
            v, kk = two(t), SILK
            v = mix(v * 0.8, v, smooth(-0.1, 0.05, Z))
        elif n_ == "belt":
            v, kk = one * hexed("#2a1712"), LEATHER
        elif n_ == "sleeve":
            v, kk = two(L), COTTON
            h, a_, _ = around(Q_, SH, WR)
            v = mix(v, v * 0.55, smooth(0.8, 0.9, abs((a_ / (2 * np.pi) * 6) % 1 - 0.5) * 2))
        elif n_ == "puff":
            s = puff(Q_)[1]
            v, kk = two(~L), SILK
            v = mix(v, one * BONE * 0.95, smooth(0.70, 0.78, s))
            v = mix(v, one * GOLD * 0.8, smooth(0.6, 0.64, s) * smooth(0.74, 0.7, s))
        elif n_.startswith("glove"):
            v, kk = one * (BONE if n_ != "glove top" else hexed("#8a1a30")), LEATHER
            if n_ == "glove top":
                v = one * GREEN * 0.7
            else:
                # three seams on the back of the hand, and blood that never washes out
                worn = smooth(-0.02, -0.12, Z) + 0.6 * smooth(0.0, 0.6, noise(P_, 0.018, 41))
                v = mix(v, one * hexed("#6b1018"), 0.85 * smooth(0.35, 1.1, worn + 0.3 * fine))
        elif n_ == "tights":
            t, s = leg_quilt(P_)
            v, kk = two((t == 1) ^ L), COTTON
            v = mix(v, one * GOLD * 0.55, smooth(0.032, 0.016, s))
            v = v * (1 - 0.25 * (X < 0.02))[:, None]
        elif n_ in ("boot", "boot cuff"):
            v, kk = one * (hexed("#231018") if n_ == "boot" else GREEN * 0.75), LEATHER
            v = mix(v, one * hexed("#5b3a34"), 0.5 * smooth(-0.80, -0.93, Z) * smooth(0, 0.5, noise(P_, 0.02, 51)))
        else:
            v, kk = one * hexed("#120c0c"), LEATHER
        if kk != SKIN:
            v = v * (1 + 0.13 * grime + 0.07 * fine)[:, None]
        c[m], k[m] = v, kk
    col[i], kind[i] = np.clip(c, 0, 1), k


by_block(T, paint)
full = np.zeros((TEX * TEX, 4), np.float32)
full[:, 3] = 1
full[:, :3] = col.mean(0)
full[hit, :3] = col
picture = bpy.data.images.new("colour", TEX, TEX)
picture.colorspace_settings.name = "sRGB"
picture.pixels.foreach_set(full.ravel())
picture.update()
picture.pack()
all_kinds = np.zeros(TEX * TEX, np.uint8)
all_kinds[hit] = kind
np.savez_compressed(KINDS, kind=all_kinds.reshape(TEX, TEX)[::-1])
for x in (where, add, glow, target):
    nodes.remove(x)
target = nodes.new("ShaderNodeTexImage")
target.image = picture
links.new(target.outputs["Color"], shine.inputs["Base Color"])
links.new(shine.outputs[0], out.inputs[0])
bpy.ops.object.select_all(action="DESELECT")
o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_image_format="JPEG", export_jpeg_quality=96, use_selection=True)
lo, hi = P.min(0), P.max(0)
print("DONE", lo.round(3), hi.round(3), "middle", ((lo + hi) / 2).round(4), "scale", 1.9 / (hi[2] - lo[2]))
