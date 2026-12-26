"""Gozan, the oni, sculpted out of code the way tools/sculpt-folly.py makes Folly.

    blender -b --factory-startup -P tools/sculpt-gozan.py -- raw.glb kinds.npz [look.png]

Writes a figure in the A-pose, ready for tools/rig-model.py, and what it is made of where. rig-model.py lays its texture out
and bake-surface.py measures that. Then this script paints it, for tools/paint-surface.py:

    blender -b --factory-startup -P tools/sculpt-gozan.py -- maps.npz paint.npz paint

With the name of a picture there instead it only makes a rough one and photographs it, in half a minute.
x is to the side, f to the front and z up. The feet are at -0.95 and the top of the head is at 0.9, like everyone's, and the
horns and the mane go on above that. His joints are written down in models/gozan.face.json: keep the two the same.
"""
import sys
from concurrent.futures import ThreadPoolExecutor

import bpy
import numpy as np
import openvdb

OUT, KINDS, *QUICK = sys.argv[sys.argv.index("--") + 1 :][:3]
PAINT = QUICK == ["paint"]
QUICK = [] if PAINT else QUICK
pool = ThreadPoolExecutor(5)
VOXEL, B, TEX = (0.005 if QUICK else 0.0024), 16, 2048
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
SH, EL, WR = A([0.25, -0.03, 0.51]), A([0.405, -0.035, 0.25]), A([0.52, 0.045, 0.0])
HIP, KN, AN = A([0.115, 0.0, -0.05]), A([0.185, 0.0, -0.46]), A([0.205, -0.045, -0.845])
HAND = 1.3  # how much bigger his hands are than anyone else's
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


G = []  # (name, shapes, how much they melt together, carved out, extra depth, own distance, where, on his right only)


def group(name, shapes=(), k=0.015, cut=(), more=None, own=None, at=None, one=False):
    shapes = [s for s in shapes]
    at = at or [(c, r) for _, c, r in shapes]
    G.append((name, shapes, k, list(cut), more, own, at, one))


# ---- skin
def lips_at(x):
    """The line between the lips: a grin that is all teeth."""
    return 0.7125 + 5.5 * x * x


lips = lambda up, out: [[x, 0.0985 - 11 * x * x + out, lips_at(x) + up * (1 - (x / 0.053) ** 2)] for x in np.linspace(0, 0.048, 7)]


def wrinkles(p):
    x, f, z = abs(p[:, 0]), p[:, 1], p[:, 2]
    front = smooth(0.03, 0.06, f) * (z > 0.65)
    line = np.exp(-(((x - (0.035 + 0.55 * (0.742 - z))) / 0.0034) ** 2)) * smooth(0.695, 0.72, z) * smooth(0.772, 0.75, z)
    knit = np.exp(-(((x - 0.0085 - 0.12 * (z - 0.82)) / 0.0022) ** 2)) * smooth(0.805, 0.815, z) * smooth(0.85, 0.838, z)
    brow = sum(np.exp(-(((z - h - 0.3 * x) / 0.0022) ** 2)) for h in (0.846, 0.858)) * (x < 0.045)
    snarl = np.exp(-((x / 0.017) ** 2)) * (0.5 + 0.5 * np.sin((z - 0.4 * x) * 1150)) * smooth(0.772, 0.78, z) * smooth(0.806, 0.798, z)
    crow = np.exp(-(((x - 0.06) / 0.009) ** 2)) * (0.5 + 0.5 * np.sin((z - 0.55 * x) * 1300)) * (abs(z - 0.79) < 0.018)
    return front * (0.0032 * line + 0.0026 * knit + 0.0013 * brow + 0.0013 * snarl + 0.0009 * crow) - 0.0005 * noise(p, 0.0045, 9) * front


def hide(p):
    """Muscle fibres, veins and old scars."""
    x, f, z = abs(p[:, 0]), p[:, 1], p[:, 2]
    out = -0.0011 * noise(p, 0.02, 3) - 0.0005 * noise(p, 0.006, 4)
    # veins down the arms and over the chest
    n = abs(noise(p * [1, 1, 0.55], 0.055, 61) + 0.25 * noise(p, 0.02, 62))
    out = out - 0.0026 * smooth(0.075, 0.0, n) * np.maximum(smooth(0.24, 0.3, x), 0.55 * smooth(0.1, 0.18, x) * smooth(0.3, 0.42, z)) * smooth(-0.1, 0.05, z)
    # the groove down the front and the back
    mid = np.exp(-((x / 0.0085) ** 2)) * smooth(0.12, 0.17, z) * smooth(0.52, 0.47, z)
    out = out + mid * np.where(f > 0, 0.008, 0.013)
    # the stomach in six pads, and the ribs beside it
    belly = smooth(0.105, 0.09, x) * smooth(0.125, 0.15, z) * smooth(0.36, 0.345, z) * (f > 0)
    seam = np.minimum.reduce([abs(x - 0.082 - 0.08 * (z - 0.25)) * 1.3, *[abs(z - h - 0.12 * x) for h in (0.182, 0.238, 0.296)]])
    out = out + belly * (0.0085 * smooth(0.022, 0.0, seam) - 0.003)
    flank = np.exp(-(((x - 0.175) / 0.035) ** 2)) * smooth(0.2, 0.24, z) * smooth(0.385, 0.35, z) * smooth(0.0, 0.03, f)
    out = out - 0.0055 * flank * np.sin((z + 0.75 * x) * 165)
    # fibres across the chest
    pec = np.exp(-(((x - 0.1) / 0.07) ** 2) - ((z - 0.45) / 0.055) ** 2) * (f > 0.03)
    out = out + 0.0011 * pec * np.sin((z + 0.35 * x) * 420 + 2 * noise(p, 0.05, 5))
    return out + wrinkles(p)


pec = [ball([0.095, 0.082, 0.445], [0.108, 0.071, 0.079]), ball([0.16, 0.062, 0.48], [0.082, 0.062, 0.06])]
torso = loft([(0.59, -0.02, 0.13, 0.078), (0.55, -0.015, 0.195, 0.1), (0.49, -0.005, 0.222, 0.122), (0.42, 0.0, 0.226, 0.134), (0.34, 0.0, 0.206, 0.127), (0.26, 0.0, 0.176, 0.113),
              (0.18, 0.0, 0.15, 0.1), (0.1, 0.0, 0.155, 0.103), (0, 0, 0.165, 0.108), (-0.06, 0, 0.155, 0.1)])
dorsal = [ball([0.075, -0.085, 0.46], [0.085, 0.05, 0.09]), ball([0.172, -0.05, 0.38], [0.072, 0.075, 0.14]), rod([0.032, -0.088, 0.18], [0.036, -0.098, 0.4], 0.028, 0.03)]
trap = [rod([0.03, -0.044, 0.65], [0.16, -0.045, 0.578], 0.056, 0.053), rod([0.16, -0.045, 0.578], SH + [0.0, -0.008, 0.03], 0.053, 0.056)]
neck = [rod([0, -0.016, 0.56], [0, -0.006, 0.71], 0.08, 0.07), rod([0.06, 0.0, 0.705], [0.021, 0.07, 0.568], 0.019, 0.0125), ball([0, 0.062, 0.638], [0.017, 0.014, 0.021]),
        *path([[0.018, 0.088, 0.556], [0.09, 0.083, 0.563], [0.165, 0.05, 0.572], [0.225, 0.015, 0.572]], [0.0145, 0.0125, 0.012, 0.012])]
delt = [ball(SH + [0.018, 0.0, -0.005], [0.086, 0.094, 0.1]), ball(SH + [0.008, 0.036, -0.02], [0.064, 0.058, 0.084]), ball(SH + [0.008, -0.036, -0.02], [0.064, 0.058, 0.084])]
way = (EL - SH) / np.linalg.norm(EL - SH)
arm = [rod(SH, EL, 0.078, 0.062), rod(lerp(SH, EL, 0.34) + [0, 0.027, 0.006], lerp(SH, EL, 0.72) + [0, 0.026, 0.006], 0.069, 0.054), rod(lerp(SH, EL, 0.3) + [0.012, -0.03, 0], lerp(SH, EL, 0.66) + [0.012, -0.026, 0], 0.066, 0.05),
       ball(EL + [0, -0.012, 0], 0.06), rod(EL, lerp(EL, WR, 0.3), 0.061, 0.07), rod(lerp(EL, WR, 0.3), WR, 0.07, 0.038)]
head = [ball([0, -0.006, 0.815], [0.0765, 0.094, 0.083]), ball([0, 0.028, 0.77], [0.064, 0.062, 0.082]), ball([0, 0.036, 0.704], [0.054, 0.0585, 0.04]),
    rod([0, 0.074, 0.6735], [0.019, 0.078, 0.6715], 0.0185, 0.0165), rod([0.044, 0.034, 0.686], [0.07, -0.008, 0.738], 0.021, 0.019),
    ball([0.049, 0.057, 0.7665], [0.022, 0.023, 0.017]), rod([0.009, 0.0925, 0.8155], [0.056, 0.0685, 0.8285], 0.0145, 0.0115),
    rod([0, 0.088, 0.81], [0, 0.112, 0.7705], 0.0105, 0.0135), rod([0, 0.112, 0.7705], [0, 0.119, 0.759], 0.0145, 0.0138),
    ball([0.0195, 0.103, 0.757], [0.0125, 0.0145, 0.0105]), ball([0.032, 0.0775, 0.792], 0.0212),
    *[rod(a, b, 0.0043, 0.0038) for a, b in zip(lips(0.0042, 0), lips(0.0042, 0)[1:])],
    *[rod(a, b, 0.0047, 0.0042) for a, b in zip(lips(-0.0049, 0), lips(-0.0049, 0)[1:])]]
ear = [rod([0.072, -0.012, 0.775], [0.094, -0.028, 0.8], 0.013, 0.0125), rod([0.094, -0.028, 0.8], [0.13, -0.062, 0.838], 0.0125, 0.003)]
face_cut = [(ball([0.017, 0.113, 0.797], 0.0095), 0.01), (ball([0.0095, 0.113, 0.7485], [0.0052, 0.0075, 0.005]), 0.004),
    *[(rod(a, b, 0.0009), 0.0035) for a, b in zip(lips(0, 0.0056), lips(0, 0.0056)[1:])], (rod([0, 0.112, 0.7225], [0, 0.112, 0.738], 0.0026), 0.004),
    (ball([0, 0.105, 0.566], [0.013, 0.024, 0.016]), 0.012), (ball([0, 0.105, 0.692], [0.024, 0.0075, 0.006]), 0.009), (ball([0.099, -0.02, 0.801], [0.009, 0.008, 0.014]), 0.006)]
group("skin", [*head, *ear, *neck, *trap, torso, *pec, *dorsal, *delt, *arm], 0.0135, face_cut, hide)

# ---- horns, brows and a mane that burns
horn = [[0.036, 0.046, 0.845], [0.054, 0.082, 0.888], [0.073, 0.1, 0.94], [0.083, 0.092, 1.0], [0.08, 0.062, 1.055], [0.071, 0.034, 1.09]]


def rings(p):
    h = np.linalg.norm(p - A(horn[0]), axis=1)
    return 0.0022 * np.sin(h * 330 + 1.6 * noise(p, 0.02, 71)) * smooth(0.17, 0.05, h) - 0.0008 * noise(p * [1, 1, 0.2], 0.006, 72)


group("horn", curve(horn, [0.0245, 0.0225, 0.0185, 0.0135, 0.0075, 0.002]), 0.006, more=rings)
group("brow", [*curve([[0.0125, 0.107, 0.8185], [0.036, 0.0965, 0.8325], [0.06, 0.074, 0.8475]], [0.0068, 0.0105, 0.0085], 4), *curve([[0.06, 0.074, 0.8475], [0.079, 0.052, 0.8685], [0.092, 0.03, 0.9]], [0.0085, 0.0062, 0.0012], 4)], 0.004,
      more=lambda p: 0.0013 * noise(p @ A([[0.75, 0, 0.66], [0, 1, 0], [-0.66, 0, 0.75]]) * [0.25, 1, 1], 0.0035, 73))
LOCKS = []  # every lock: its points and widths
rnd = np.random.default_rng(80)
skull = A([0, -0.012, 0.81])
for ring, (count, long, up) in enumerate(((6, 0.27, 0.7), (7, 0.35, 0.38), (7, 0.38, 0.05), (6, 0.34, -0.4))):
    for i in range(count):
        # from the crown (0) round to behind the ear (1)
        a = i / (count - 1)
        turn = np.pi * (0.0 + 0.5 * a) * (0.95 if ring < 3 else 0.75)
        rise = (1.15, 0.72, 0.25, -0.35)[ring] - 0.18 * a
        out = A([np.sin(turn) * np.cos(rise), -np.cos(turn) * np.cos(rise), np.sin(rise)])
        root = skull + out * [0.066, 0.082, 0.074]
        far = long * (1 - 0.32 * a) * rnd.uniform(0.86, 1.14)
        flow = out * 0.75 + A([0, -0.75, up]) + rnd.normal(0, 0.16, 3) * [0.6 * (a > 0), 1, 1]
        flow /= np.linalg.norm(flow)
        lift = A([0, -0.12, 0.55 + 0.25 * (ring == 3)])
        pts = [root, root + flow * far * 0.36, root + flow * far * 0.7 + lift * far * 0.12, root + flow * far + lift * far * 0.42]
        for q in pts:
            q[0] = max(q[0], 0)
        LOCKS.append((pts, [0.027, 0.0235, 0.0125, 0.0014]))
# the ones over the forehead stand up between the horns and behind them
for x, f, high, back_ in ((0.0, 0.052, 0.15, 0.1), (0.03, 0.03, 0.17, 0.13), (0.055, 0.0, 0.15, 0.13), (0.012, 0.01, 0.2, 0.16)):
    root = A([x, f, 0.868 - 2.2 * x * x])
    LOCKS.append(([root, root + [x * 0.2, -back_ * 0.2, high * 0.42], root + [x * 0.5, -back_ * 0.6, high * 0.75], root + [x * 0.6, -back_ * 0.72, high * 1.15]], [0.024, 0.02, 0.011, 0.0014]))


def strands(p, along=A([0, -0.8, 0.6])):
    """Ridges that run along a lock."""
    h = p @ along
    q = p - 0.88 * h[:, None] * along
    return 0.0034 * noise(q, 0.0075, 81) + 0.0014 * noise(q, 0.003, 82)


group("scalp", [ball([0, -0.018, 0.822], [0.0795, 0.092, 0.081]), ball([0, -0.045, 0.75], [0.066, 0.055, 0.08])], 0.02,
      [((lambda p: (0.045 - 9 * p[:, 0] ** 2 + 2.2 * np.maximum(p[:, 2] - 0.86, 0) - p[:, 1]) * 0.7, A([0, 0, 0.8]), 9), 0.004)], strands)
for i, (pts, r) in enumerate(LOCKS):
    to = (pts[2] - pts[0]) / np.linalg.norm(pts[2] - pts[0])
    group(f"lock{i}", curve(pts, r, 4), 0.004, more=lambda p, to=to: strands(p, to))

# ---- iron
IRON = {}


def gauntlet(p):
    """Bands of iron from the wrist to below the elbow, wider at every step."""
    h, a, r = around(p, WR, EL)
    long = np.linalg.norm(EL - WR)
    t = h / long
    step = np.floor(np.clip(t, 0, 0.8) / 0.2)
    k = np.clip(t, 0, 0.8) / 0.2 - step
    out = 0.0595 + 0.0082 * step + 0.0035 * k + 0.006 * smooth(0.9, 1, k) + 0.012 * smooth(0.74, 0.84, t)
    e = r - out + 0.0012 * smooth(0.12, 0.0, abs(k - 0.5)) - 0.0006 * noise(p, 0.012, 91)
    return np.maximum(np.maximum(e, -0.012 - h) * 0.85, h - long * 0.86)


long = np.linalg.norm(EL - WR)
group("gauntlet", own=gauntlet, at=[(lerp(WR, EL, 0.42), 0.19)])
w = (EL - WR) / long
u = np.cross(w, [0, 1.0, 0])
u /= np.linalg.norm(u)
u = u if u[0] > 0 else -u
v = np.cross(w, u)
rivets = []
for t in (0.1, 0.3, 0.5, 0.7):
    r = 0.0625 + 0.0082 * (t // 0.2)
    rivets += [ball(WR + w * long * t + (u * np.cos(a) + v * np.sin(a)) * r, 0.0066) for a in np.linspace(0, 2 * np.pi, 9)[:-1] + 0.2]
group("rivet", rivets, 0.001)
group("spur", [s for t, n in ((0.36, 0.05), (0.56, 0.062), (0.76, 0.072)) for s in path([WR + w * long * t + u * 0.066, WR + w * long * t + u * 0.1 + w * 0.012, WR + w * long * t + u * (0.094 + n) + w * 0.034], [0.0145, 0.0105, 0.0016])], 0.004)
off = lambda *p: WR + A(p) * HAND
FINGERS = {  # knuckle, two joints and tip, as (side, front, up)
    "index": (off(0.019, 0.050, -0.081), off(0.024, 0.059, -0.121), off(0.021, 0.057, -0.149), off(0.012, 0.051, -0.183)),
    "middle": (off(0.027, 0.026, -0.081), off(0.032, 0.031, -0.131), off(0.027, 0.027, -0.163), off(0.016, 0.021, -0.199)),
    "ring": (off(0.034, 0.002, -0.081), off(0.041, 0.003, -0.125), off(0.036, 0.0, -0.156), off(0.025, -0.006, -0.189)),
    "little": (off(0.038, -0.021, -0.075), off(0.045, -0.021, -0.111), off(0.041, -0.024, -0.135), off(0.031, -0.029, -0.163)),
}
THUMB = (off(-0.009, 0.027, -0.041), off(-0.029, 0.047, -0.081), off(-0.034, 0.054, -0.111), off(-0.033, 0.057, -0.143))
group("hand", [rod(WR + [0, 0, 0.02], WR, 0.046, 0.043), *[rod(WR, k[0], 0.036, 0.0195) for k in FINGERS.values()], rod(WR, THUMB[0], 0.032, 0.0225), ball(off(0.003, 0.009, -0.055), A([0.021, 0.036, 0.034]) * HAND)], 0.014)
# a plate over the back of the hand, and three spikes on it
group("back plate", [ball(off(0.026, 0.01, -0.05), A([0.014, 0.036, 0.038]) * HAND)], 0.002, more=lambda p: 0.0014 * smooth(0.0022, 0.0008, abs((p[:, 2] / 0.021) % 1 - 0.5) * 0.021))
spikes = []
for n in ("index", "middle", "ring"):
    k = FINGERS[n][0] + A([0.0115, -0.002, 0.016]) * HAND
    spikes += path([k, k + A([0.02, 0, -0.006]) * HAND, k + A([0.052, 0, -0.024]) * HAND], A([0.0105, 0.0085, 0.0011]) * HAND)
group("spike", spikes, 0.003)
for n, j in FINGERS.items():
    r = A([0.0122, 0.0106, 0.0098, 0.0028] if n != "little" else [0.0108, 0.0095, 0.0087, 0.0025]) * HAND
    group("finger " + n, [*path(j[:3], r[:3]), rod(j[2], lerp(j[2], j[3], 0.35), r[2], r[2] * 0.86), rod(lerp(j[2], j[3], 0.35), j[3], r[2] * 0.86, r[3]), rod(j[0] + A([-0.004, -0.002, 0.03]) * HAND, j[0], 0.012 * HAND, r[0]),
                           *[ball(q, r0 * 1.13) for q, r0 in zip(j[1:3], r[1:])]], 0.003)
group("finger thumb", [*path(THUMB[:3], A([0.0165, 0.0132, 0.012]) * HAND), rod(THUMB[2], lerp(THUMB[2], THUMB[3], 0.35), 0.012 * HAND, 0.0105 * HAND), rod(lerp(THUMB[2], THUMB[3], 0.35), THUMB[3], 0.0105 * HAND, 0.003 * HAND), ball(THUMB[1], 0.0147 * HAND)], 0.004)


def lame(p, i):
    """One of the plates over his right shoulder. p has x turned round, so that it is above 0 there."""
    c = SH + way * (0.034 * i) + [0.012, 0, 0.012]
    q = p - c
    h = q @ way
    grow_ = 0.12 + 0.007 * i
    r = np.linalg.norm(q / [1.0, 1.06, 1.0], axis=1) - grow_
    edge = 0.006 * smooth(0.012, 0.0, abs(h - 0.024 - 0.012))
    d = abs(r) - 0.0055 - edge
    return np.maximum(np.maximum(d * 0.9, h - 0.036), 0.03 - h - 0.075 if i else -9.0 + 0 * h)


right = lambda f: lambda p: f(p * [-1, 1, 1])
group("pauldron", own=right(lambda p: np.minimum(np.minimum(lame(p, 0), lame(p, 1)), lame(p, 2))), at=[(SH * [-1, 1, 1], 0.24)], one=True)
top = SH + [0.012, 0, 0.012]
bits = []
for f, x, n in ((0.052, 0.03, 0.105), (0.0, 0.036, 0.135), (-0.055, 0.03, 0.105)):
    o = A([x, f, 0.09])
    o /= np.linalg.norm(o)
    bits += path([top + o * 0.112, top + o * (0.112 + n * 0.45), top + o * (0.112 + n) + [0.006, 0, 0.012]], [0.0225, 0.0155, 0.0016])
group("shoulder spike", [(f, c * [-1, 1, 1], r) for f, c, r in [(right(f), c, r) for f, c, r in bits]], 0.004, one=True)
STRAP = A([0.62, 0.0, 0.78])


def strap(p):
    """A belt from that shoulder across to the ribs on the other side."""
    q = np.column_stack([abs(p[:, 0]), p[:, 1:]])
    d = torso[0](q)
    for s in (*pec, *dorsal[:2], *trap):
        d = melt(d, s[0](q), 0.03)
    across = (p @ STRAP - 0.312) / np.linalg.norm(STRAP)
    return np.maximum(abs(d - 0.0045) - 0.0042 - 0.0016 * smooth(0.004, 0.0015, abs(abs(across) - 0.017)), abs(across) - 0.021)


group("strap", own=strap, at=[([0, 0, 0.36], 0.36)], one=True)

# ---- below the belt
def rope(p):
    a = np.arctan2(p[:, 0], p[:, 1])
    r = np.hypot(p[:, 0] / 0.176, p[:, 1] / 0.127) * 0.15
    out = np.full(len(p), 9.0)
    for i in range(3):
        t = a * 13 + i * 2 * np.pi / 3
        out = np.minimum(out, np.hypot(r - 0.15 - 0.0135 * np.cos(t), p[:, 2] - 0.088 + 0.012 * np.cos(a) - 0.0135 * np.sin(t)) - 0.0165)
    return (out + 0.0009 * np.sin(a * 130 + p[:, 2] * 500)) * 0.75


group("rope", own=rope, at=[([0, 0, 0.09], 0.22)])
group("knot", [*curve([[-0.03, 0.146, 0.09], [0.0, 0.166, 0.115], [0.035, 0.152, 0.085], [0.0, 0.158, 0.056], [-0.03, 0.146, 0.09]], 0.0165, 4), ball([0, 0.152, 0.085], [0.028, 0.02, 0.026])], 0.004, more=lambda p: 0.0014 * np.sin((p[:, 0] + p[:, 2]) * 480))
x0 = 0.052
group("tassel", [*curve([[0.012, 0.158, 0.06], [x0, 0.164, 0.0], [x0 + 0.012, 0.168, -0.075]], 0.0125, 4), rod([x0 + 0.012, 0.168, -0.075], [x0 + 0.016, 0.168, -0.15], 0.017, 0.021), ball([x0 + 0.012, 0.168, -0.075], 0.0185)], 0.004,
      more=lambda p: 0.0016 * np.where(p[:, 2] < -0.082, np.sin(np.arctan2(p[:, 0] - x0 - 0.013, p[:, 1] - 0.168) * 11), np.sin((p[:, 0] + p[:, 2]) * 480)))


def leg(p):
    """How far down a trouser leg, how much a spot faces the other leg (-1 to 1), and how deep it is in a fold (0 to 1)."""
    h, a, _ = around(p, HIP, KN)
    wob = noise(p * [1, 1, 0.3], 0.08, 101)
    # each pleat lies over the next one: a slow rise and a sharp drop
    t = (a * 9 / (2 * np.pi) + 0.22 * wob) % 1
    return h, -np.sin(a), smooth(0.62, 0.9, t) * smooth(1.0, 0.94, t)


def pleats(p):
    h, inner, deep = leg(p)
    _, a, _ = around(p, HIP, KN)
    low = smooth(-0.02, 0.16, h)
    tie = np.exp(-(((p[:, 2] - gather[2]) / 0.055) ** 2))
    droop = np.exp(-(((p[:, 2] - gather[2] - 0.1) / 0.05) ** 2))
    return (0.017 * low * deep * (1 - 0.6 * tie) + 0.02 * low * smooth(0.0, 0.9, inner) - 0.006 * tie * np.sin(a * 17) - 0.004 * noise(p, 0.05, 102)
            + 0.005 * droop * np.sin(p[:, 2] * 130 + 3 * np.sin(a) + 2 * noise(p, 0.09, 103)))


gather = lerp(KN, AN, 0.2)
group("hakama", [loft([(0.115, 0, 0.158, 0.108), (0.04, 0, 0.18, 0.12), (-0.05, 0, 0.19, 0.122)]), rod(HIP + [0.01, 0, 0], lerp(HIP, KN, 0.6), 0.108, 0.12), rod(lerp(HIP, KN, 0.6), lerp(HIP, KN, 0.9), 0.12, 0.114),
                 rod(lerp(HIP, KN, 0.9), gather, 0.114, 0.064)], 0.03, more=pleats)
group("tie", [s for a0 in (-0.012, 0.012) for s in path([gather + A([np.sin(a) * 0.071, np.cos(a) * 0.071, a0 + 0.006 * np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 13)], 0.0125)], 0.003, more=lambda p: 0.0014 * np.sin(p[:, 0] * 420 + p[:, 2] * 520))
group("frill", own=lambda p: (lambda h, a, r: np.maximum(np.maximum(abs(r - 0.055 - 0.35 * np.clip(h, 0, 0.1) - 0.006 * np.sin(a * 11)) - 0.0045, -h), h - 0.05 - 0.008 * np.sin(a * 5)) * 0.8)(*around(p, gather + [0, 0, -0.014], AN)), at=[(lerp(gather, AN, 0.2), 0.11)])

calf = [rod(lerp(KN, AN, 0.08), lerp(KN, AN, 0.62), 0.062, 0.053), rod(lerp(KN, AN, 0.62), AN, 0.053, 0.045), ball(lerp(KN, AN, 0.48) + [0.004, -0.024, 0], [0.051, 0.05, 0.09]), ball(AN + [0.026, 0, 0.002], 0.021), ball(AN + [-0.026, 0.004, 0.008], 0.021)]
TOES = [(-0.036, 0.165, 0.0275), (0.004, 0.178, 0.0245), (0.041, 0.158, 0.0225)]
foot = [rod(AN, AN + [0, -0.026, -0.062], 0.04, 0.04), rod(AN + [0, 0.01, -0.02], AN + [0.002, 0.095, -0.068], 0.041, 0.034), ball(AN + [0.002, 0.075, -0.075], [0.054, 0.06, 0.03])]
for x, f, r in TOES:
    foot += path([AN + [x * 0.6, 0.06, -0.066], AN + [x, f - 0.045, -0.064], AN + [x * 1.08, f, -0.079]], [0.027, r, r * 0.86])
group("foot", [*calf, *foot], 0.012, more=lambda p: -0.0009 * noise(p, 0.015, 111) - 0.0022 * smooth(0.08, 0.0, abs(noise(p * [1, 1, 0.6], 0.045, 112))) + 0.0012 * (p[:, 2] < -0.88) * np.sin(p[:, 1] * 420) * smooth(0.04, 0.08, p[:, 1]))
group("claw", [s for x, f, r in TOES for s in path([AN + [x * 1.08, f + 0.008, -0.07], AN + [x * 1.13, f + 0.034, -0.076], AN + [x * 1.16, f + 0.056, -0.096]], [r * 0.62, r * 0.46, 0.002])], 0.003)


def panel(p, x0, wide, spread_, z0, z1, f0, f1, seed, sign):
    """A strip of cloth that hangs down, torn at the end."""
    t = np.clip((z0 - p[:, 2]) / (z0 - z1), 0, 1)
    x = p[:, 0] - x0 * (1 + 0.25 * t)
    half = wide + spread_ * t
    f = f0 + (f1 - f0) * t**0.8 + sign * (0.007 * np.sin(x * 95 + seed + 3 * t) * (0.3 + t) - 0.5 * x * x) + 0.006 * t * np.sin(p[:, 2] * 32 + seed)
    hem = z1 + 0.035 * noise(np.column_stack([p[:, 0], 0 * x, 0 * x]), 0.02, seed) + 0.05 * abs(x) / half + 0.012 * noise(np.column_stack([p[:, 0], 0 * x, 0 * x]), 0.006, seed + 1)
    ragged = 0.004 * noise(p * [0, 0, 1], 0.012, seed + 2) * t
    return np.maximum(np.maximum((abs(p[:, 1] - f) - 0.0046) * 0.8, abs(x) - half - ragged), np.maximum((hem - p[:, 2]) * 0.6, p[:, 2] - z0)), t, x / half


SASH = (0.0, 0.07, 0.018, 0.085, -0.53, 0.144, 0.19, 5, 1)
TAIL = (0.085, 0.062, 0.026, 0.085, -0.62, -0.136, -0.205, 9, -1)
group("sash", own=lambda p: panel(p, *SASH)[0], at=[([0, 0.15, -0.2], 0.4)])
group("coat tail", own=lambda p: panel(p, *TAIL)[0], at=[([0.09, -0.15, -0.25], 0.44)])
NAMES = [g[0] for g in G]


def body(p, wide=0.05):
    """Distance to the figure, and which group is nearest."""
    q = np.column_stack([abs(p[:, 0]), p[:, 1], p[:, 2]])
    best, who = np.full(len(p), 0.2), np.zeros(len(p), int)
    where = []
    for w_ in (q, p):
        c = (w_.min(0) + w_.max(0)) / 2
        where.append((w_, c, np.linalg.norm(w_ - c, axis=1).max()))
    for i, (_, shapes, k, cut, more, own, at, one) in enumerate(G):
        s, c, reach = where[one]
        if all(np.linalg.norm(A(m) - c) > r + reach + wide for m, r in at):
            continue
        if own:
            d = own(s)
        else:
            d = np.full(len(p), 0.3)
            for f, m, r in shapes:
                if np.linalg.norm(m - c) < r + reach + wide:
                    d = melt(d, f(s), k)
            for (f, m, r), soft in cut:
                if np.linalg.norm(m - c) < r + reach + 0.03:
                    d = -melt(-d, f(s), soft)
            if more:
                near = np.flatnonzero(abs(d) < 0.03)
                if len(near):
                    d[near] += more(s[near])
        less = d < best
        best, who = np.where(less, d, best), np.where(less, i, who)
    return np.maximum(best, -0.95 - p[:, 2]), who  # flat on the floor

# ---- colours
FIRE = 9  # it glows. As in paint-surface.py
hexed = lambda s: A([int(s[i : i + 2], 16) for i in (1, 3, 5)]) / 255
ASH, DEEP, PALE, IVORY, HORN, IRON_, INK, RED, GOLD, STRAW, CLOTH, LILAC, EMBER = map(hexed, (
    "#5f7f9c", "#2b3a6c", "#8fb0c6", "#d9c9a4", "#2a1c1c", "#575260", "#14101c", "#a81c14", "#c9973a", "#b98f4a", "#d8cbb4", "#75628a", "#ff8a1f"))
dist = lambda x, y, x0, y0: np.hypot(x - x0, y - y0)


def zigzag(t, up, step, high):
    """Distance to a jagged line that runs along t."""
    k = abs((t / step) % 1 - 0.5) * 2
    return abs(up - (k - 0.5) * high) / np.hypot(1, 2 * high / step)


def tattoo(q, left):
    """Distance to the nearest line burnt into his skin."""
    x, f, z = q.T
    h, a, r = around(q, SH, EL)
    out = np.full(len(q), 9.0)
    arm_ = (h > 0.075) & (h < 0.27) & (x > 0.24)
    out = np.where(arm_, np.minimum.reduce([abs(h - 0.09), abs(h - 0.102), zigzag(a * 0.058, h - 0.147, 0.0455, 0.05), zigzag(a * 0.058, h - 0.175, 0.0455, 0.05), abs(h - 0.222)]), out)
    front = (f > 0.03) & (x < 0.24) & (z > 0.13) & (z < 0.56)
    ring = abs(dist(x, z, 0, 0.375) - 0.034)
    ring = np.minimum(ring, abs(dist(x, z, 0, 0.375) - 0.0225))
    ray = np.where((dist(x, z, 0, 0.375) > 0.034) & (x < 0.2), zigzag(x, z - 0.392 - 0.42 * x, 0.052, 0.034), 9)
    low = np.where((dist(x, z, 0, 0.375) > 0.034) & (z < 0.36) & (z > 0.17), zigzag(z, x - 0.012 - 0.18 * (0.34 - z), 0.05, 0.026), 9)
    out = np.where(front, np.minimum.reduce([ring, ray, low]), out)
    behind = (f < -0.03) & (z > 0.15) & (z < 0.6) & (x < 0.24)
    wheel = np.minimum(abs(dist(x, z, 0, 0.42) - 0.1), abs(dist(x, z, 0, 0.42) - 0.084))
    turn = np.arctan2(x, z - 0.42)
    flames = np.where((dist(x, z, 0, 0.42) > 0.1) & (dist(x, z, 0, 0.42) < 0.17), zigzag(turn * 0.125, dist(x, z, 0, 0.42) - 0.13, 0.0785, 0.055), 9)
    return np.where(behind, np.minimum(wheel, flames), out)


def colours(p):
    """The colour of each place, and what it is made of."""
    q = np.column_stack([abs(p[:, 0]), p[:, 1:]])
    who = body(p)[1]
    x, f, z = q.T
    c, k = np.zeros((len(p), 3)), np.zeros(len(p), np.uint8)
    mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
    for g in np.unique(who):
        m, n_ = who == g, NAMES[g]
        P_, Q_, X, Fr, Z, L = p[m], q[m], x[m], f[m], z[m], p[m, 0] > 0
        one = np.ones((m.sum(), 1))
        grime = noise(P_, 0.05, 11) * 0.5 + noise(P_, 0.012, 12) * 0.5
        fine = noise(P_, 0.0035, 13)
        kk = np.zeros(m.sum(), int)
        if n_ in ("skin", "foot"):
            v = mix(one * ASH, one * PALE, 0.35 * smooth(0.0, 0.8, noise(P_, 0.09, 121)))
            # darker towards the hands and feet, and wherever ash has settled in the creases
            v = mix(v, one * DEEP, 0.5 * smooth(0.36, 0.5, X) * (Z > 0) + 0.45 * smooth(-0.7, -0.93, Z) + 0.3 * smooth(0.1, 0.8, grime))
            v = v * (1 - 0.06 * grime - 0.05 * fine)[:, None]
            # crusted ash, cracked like a dry river
            n1 = abs(noise(P_, 0.03, 21) + 0.4 * noise(P_, 0.011, 22))
            crust = smooth(0.1, 0.55, noise(P_, 0.11, 23)) * smooth(0.62, 0.52, Z)
            v = mix(v, one * hexed("#c3c6c9"), 0.3 * crust)
            v = mix(v, one * hexed("#1d2238"), 0.62 * smooth(0.055, 0.012, n1) * crust)
            if n_ == "skin":
                warm = np.exp(-((X / 0.02) ** 2) - ((Z - 0.758) / 0.014) ** 2) * (Fr > 0.09) + 0.8 * np.exp(-(((X - 0.128) / 0.03) ** 2) - ((Z - 0.83) / 0.03) ** 2) * (Z > 0.72)
                v = mix(v, one * hexed("#8a5570"), 0.45 * warm)
                head_ = (Z > 0.66) & (Fr > 0.0)
                # red round the eyes, drawn out to the temples, and down the cheeks
                e = np.hypot((X - 0.035) / 0.0245, (Z - 0.7905 - 0.35 * np.maximum(X - 0.035, 0)) / np.where(X > 0.035, 0.0135, 0.0165))
                wing = abs(Z - 0.796 - 0.5 * (X - 0.04)) - 0.0085 * smooth(0.088, 0.05, X)
                red = np.maximum(smooth(1.12, 0.9, e), smooth(0.0016, -0.0012, wing) * (X > 0.04) * (X < 0.088))
                for x0, low, wide in ((0.036, 0.728, 0.0058), (0.052, 0.722, 0.005)):
                    red = np.maximum(red, smooth(0.0014, -0.001, abs(X - x0 - 0.12 * (0.77 - Z)) - wide * smooth(low, 0.768, Z)) * (Z < 0.772) * (Z > low))
                red = np.maximum(red, smooth(0.0016, -0.001, X - 0.0085 * smooth(0.832, 0.848, Z) * smooth(0.885, 0.862, Z)) * (Z > 0.832) * (Z < 0.885))
                v = mix(v, one * RED * (0.85 + 0.2 * fine)[:, None], red * head_ * smooth(-0.9, 0.0, noise(P_, 0.006, 24) + 0.4))
                v = mix(v, one * hexed("#1c0c12"), 0.85 * smooth(0.0105, 0.0065, abs(e * 0.0165 - 0.0065) + 0.0045) * head_ * (e < 0.75))
                up = Z - lips_at(X)
                wide = np.sqrt(np.clip(1 - (X / 0.052) ** 2, 0, 1))
                v = mix(v, one * hexed("#3d3350"), 0.8 * smooth(1.05, 0.7, abs(up + 0.0008) / (0.009 * wide + 0.001)) * (X < 0.052) * (Fr > 0.04))
                # what no light gets to: under the jaw, between the cords of the neck and below the chest
                dark = np.exp(-(((Z - 0.628) / 0.042) ** 2)) * smooth(0.0, 0.05, Fr) * smooth(0.13, 0.05, X)
                dark = dark + 0.8 * np.exp(-(((Z - 0.372 - 0.25 * abs(X - 0.1)) / 0.02) ** 2)) * smooth(0.03, 0.07, Fr) * smooth(0.2, 0.15, X)
                dark = dark + 0.7 * np.exp(-((X / 0.013) ** 2)) * smooth(0.36, 0.4, Z) * smooth(0.57, 0.53, Z) * (Fr > 0)
                v = mix(v, one * hexed("#2c3557"), 0.62 * dark)
                line = tattoo(Q_, L)
                v = mix(v, one * hexed("#2a0f14"), 0.85 * smooth(0.0085, 0.0045, line))
                hot = line < 0.0036 + 0.0012 * noise(P_, 0.02, 25)
                v = np.where(hot[:, None], EMBER * (1.0 + 0.1 * fine)[:, None], v)
                kk[hot] = FIRE
        elif n_ == "horn":
            h = np.linalg.norm(Q_ - A(horn[0]), axis=1)
            v = mix(one * hexed("#4a2f28"), one * IVORY, smooth(0.0, 0.085, h + 0.02 * grime))
            v = mix(v, one * HORN, 0.92 * smooth(0.185, 0.235, h))
            v = v * (1 - 0.22 * smooth(0.1, 0.9, np.sin(h * 330 + 1.6 * noise(Q_, 0.02, 71))) * smooth(0.17, 0.05, h))[:, None]
            kk[:] = SILK
        elif n_ in ("claw",):
            v, kk[:] = one * INK * 1.4, SILK
        elif n_ == "brow":
            v, kk[:] = one * INK, HAIR
        elif n_ == "scalp" or n_.startswith("lock"):
            if n_ == "scalp":
                t = np.zeros(m.sum())
            else:
                pts = A(LOCKS[int(n_[4:])][0])
                # how far along the lock
                run = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
                far, t = np.full(m.sum(), 9.0), np.zeros(m.sum())
                for a, b, r0, r1 in zip(pts, pts[1:], run, run[1:]):
                    s = np.clip((Q_ - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
                    d = np.linalg.norm(Q_ - a - s[:, None] * (b - a), axis=1)
                    t, far = np.where(d < far, (r0 + (r1 - r0) * s) / run[-1], t), np.minimum(d, far)
            t = t + 0.13 * noise(P_ * [1, 1, 0.5], 0.016, 131) + 0.05 * noise(P_, 0.006, 132)
            v = mix(one * hexed("#3a0808"), one * hexed("#c41f10"), smooth(0.05, 0.36, t))
            v = mix(v, one * hexed("#ff6a14"), smooth(0.34, 0.62, t))
            v = mix(v, one * hexed("#ffd04a"), smooth(0.7, 0.98, t))
            kk[:] = np.where(t > 0.3, FIRE, HAIR)
        elif n_ in ("gauntlet", "hand", "back plate", "rivet", "pauldron", "spur") or n_.startswith("finger"):
            v, kk[:] = one * IRON_, METAL
            v = v * (1 - 0.3 * smooth(-0.3, 0.6, grime) - 0.12 * fine)[:, None]
            v = mix(v, one * hexed("#6b3a22"), 0.55 * smooth(0.25, 0.7, noise(P_, 0.035, 141) + 0.35 * fine))
            if n_ in ("rivet",):
                v = v * 1.5
            if n_ == "spur":
                v = mix(v, one * hexed("#9c98a4"), smooth(0.07, 0.12, np.linalg.norm(Q_ - lerp(WR, EL, 0.56), axis=1)))
            if n_ in ("hand",) or n_.startswith("finger"):
                worn = smooth(-0.13, -0.24, Z) + 0.6 * smooth(0.0, 0.6, noise(P_, 0.02, 41))
                v = mix(v * 0.85, one * hexed("#4d0c10"), 0.75 * smooth(0.45, 1.2, worn + 0.3 * fine))
        elif n_ in ("spike", "shoulder spike"):
            v, kk[:] = one * IVORY, SILK
            tip = smooth(0.0, 0.5, noise(P_, 0.02, 151) + 0.3 * fine)
            v = mix(v, one * hexed("#6d4a30"), 0.4 * tip)
        elif n_ == "strap":
            v, kk[:] = one * hexed("#3a2018"), LEATHER
        elif n_ in ("rope", "knot", "tassel", "tie"):
            v, kk[:] = one * STRAW, COTTON
            v = v * (1 - 0.35 * smooth(0.0, 0.9, grime))[:, None]
        elif n_ == "sash":
            _, t, s = panel(Q_, *SASH)
            v, kk[:] = one * RED, SILK
            v = mix(v, one * hexed("#4a0810"), 0.75 * smooth(0.45, 1.05, t + 0.15 * grime))
            v = mix(v, one * GOLD, smooth(0.82, 0.85, abs(s)) * smooth(0.95, 0.92, abs(s)))
            # his crest: a wheel of nine flames
            r, a = dist(X, Z, 0, -0.15), np.arctan2(X, Z + 0.15)
            crest = smooth(0.0032, 0.0018, abs(r - 0.021)) + (r > 0.024) * smooth(0.002, 0.0, r - 0.031 - 0.012 * abs(np.sin(a * 4.5)) ** 0.6)
            v = mix(v, one * GOLD, crest)
        elif n_ == "coat tail":
            _, t, s = panel(Q_, *TAIL)
            v, kk[:] = one * CLOTH, COTTON
            v = mix(v, one * LILAC, 0.85 * smooth(0.3, 1.05, t + 0.2 * grime))
            v = mix(v, one * RED * 0.8, smooth(0.86, 0.9, abs(s)))
        else:  # hakama and frill
            v, kk[:] = one * CLOTH, COTTON
            v = mix(v, one * LILAC, 0.8 * smooth(-0.22, -0.68, Z + 0.06 * grime))
            v = mix(v, one * hexed("#3b2a30"), 0.55 * smooth(0.3, 0.75, noise(P_, 0.06, 161) + 0.3 * fine) * smooth(-0.1, -0.5, Z))
            if n_ == "hakama":
                h, inner, deep = leg(Q_)
                # a row of scales above the knot, as on the robes of a demon in a play
                _, a, _ = around(Q_, HIP, KN)
                up = Z - gather[2] - 0.045
                row = np.floor(up / 0.042)
                scale = (row >= 0) & (row < 2) & (abs(((a / (2 * np.pi) * 14 + 0.5 * row) % 1) - 0.5) * 2 < 1 - (up / 0.042 - row))
                v = np.where(scale[:, None], one * hexed("#3a2442"), v)
                v = mix(v, one * hexed("#33233a"), 0.72 * deep * smooth(0.0, 0.14, h))
                # what faces the other leg is in its shade, so that the far leg stands out against the near one
                v = mix(v, one * hexed("#241a2c"), 0.88 * smooth(-0.05, 0.6, inner) * smooth(0.04, 0.16, h))
            stain = smooth(0.35, 0.5, noise(P_, 0.045, 31) + 0.3 * fine) * smooth(-0.1, -0.35, Z)
            v = mix(v, one * hexed("#5d1016"), 0.7 * stain)
        solid = ~np.isin(kk, (SKIN, FIRE))
        v = np.where(solid[:, None], v * (1 + 0.13 * grime + 0.07 * fine)[:, None], v)
        c[m], k[m] = v, kk
    return np.clip(c, 0, 1), k


def by_block(P, go, wide=0.05):
    key = np.floor((P + 3) / wide).astype(np.int64)
    order = np.lexsort(key.T)
    cuts = np.flatnonzero((np.diff(key[order], axis=0) != 0).any(1)) + 1
    list(pool.map(go, np.split(order, cuts)))


if PAINT:
    # the second time: what is on every spot of the texture that rig-model.py laid out and bake-surface.py measured
    maps = np.load(OUT)
    hit = maps["hit"]
    T = maps["pos"][hit].astype(float) * [1, -1, 1]
    col, kind = np.zeros((len(T), 3)), np.zeros(len(T), np.uint8)

    def paint(i):
        col[i], kind[i] = colours(T[i])

    by_block(T, paint)
    picture, kinds = np.zeros(hit.shape + (3,), np.uint8), np.zeros(hit.shape, np.uint8)
    picture[hit], kinds[hit] = col * 255 + 0.5, kind
    np.savez_compressed(KINDS, colour=(picture / 255).astype(np.float16), kind=kinds)
    print("PAINTED", len(T), flush=True)
    sys.exit()


# ---- a mesh of it. The head is worked on at twice the size, so that it gets more triangles and more of the texture.
Z0, Z1, BIG = 0.585, 0.665, 2.0
zs = np.linspace(-1.2, 2.2, 6801)
grow = 1 / (1 + (BIG - 1) * smooth(Z0, Z1, np.interp(zs, zs, zs)))
# height in the big version -> real height, and how much smaller things are there
real = np.r_[0, np.cumsum((grow[1:] + grow[:-1]) / 2 * np.diff(zs))]
real += -1.2 - real[0]
small = lambda u: np.column_stack([u[:, 0] * np.interp(u[:, 2], zs, grow), u[:, 1] * np.interp(u[:, 2], zs, grow), np.interp(u[:, 2], zs, real)])

size, step = B * VOXEL, 3 * VOXEL
lo, hi = A([-0.74, -0.52, -1.0]), A([0.74, 0.32, np.interp(1.16, real, zs)])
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


for at, block in pool.map(fill, todo):
    grid.copyFromArray(block, ijk=at)
V, Q = grid.convertToQuads(isovalue=0)
U = lo + V.astype(float) * VOXEL
F = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]).astype(np.int64)
print("BLOCKS", len(todo), "of", len(cells), "POINTS", len(U), "TRIANGLES", len(F), flush=True)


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
for _ in range(0 if QUICK else 2):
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


if QUICK:
    col = np.zeros((len(P), 4))
    col[:, 3] = 1

    def tint(i):
        c, k = colours(P[i])
        col[i, :3] = np.where((k == FIRE)[:, None], c * 1.0, c) ** 2.2

    by_block(P, tint)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = mesh("gozan", P)
    o.data.color_attributes.new("c", "FLOAT_COLOR", "POINT").data.foreach_set("color", col.ravel().astype(np.float32))
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    look = scene.display.shading
    look.light, look.color_type, look.show_cavity = "STUDIO", "VERTEX", True
    scene.view_settings.view_transform = "Standard"
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.type = "ORTHO"
    from mathutils import Vector

    for name, way_, at_, wide_, size_ in (("front", (0, -1, 0.05), (0, 0, 0.06), 2.3, 1100), ("side", (-0.8, -0.6, 0.05), (0, 0, 0.06), 2.3, 1100), ("back", (0.5, 0.85, 0.15), (0, 0, 0.06), 2.3, 1100),
                                          ("face", (-0.35, -1, 0.02), (0, -0.05, 0.8), 0.62, 1000), ("hand", (-1, -0.7, 0.1), (-0.52, -0.05, -0.05), 0.62, 800)):
        cam.location = Vector(at_) + Vector(way_).normalized() * 5
        cam.rotation_euler = (-Vector(way_)).to_track_quat("-Z", "Y").to_euler()
        cam.data.ortho_scale = wide_
        scene.render.resolution_x = scene.render.resolution_y = size_
        scene.render.filepath = QUICK[0].replace(".png", f"-{name}.png")
        bpy.ops.render.render(write_still=True)
    print("LOOK", P.min(0).round(3), P.max(0).round(3))
    sys.exit()


# ---- saved, with what it is made of. Its texture comes later: see the top
print("COLOURS", flush=True)
kind = np.zeros(len(P), np.uint8)


def know(i):
    kind[i] = colours(P[i])[1]


some = np.arange(0, len(P), 4)
by_block(P[some], lambda i: know(some[i]))
np.savez_compressed(KINDS, points=(P[some] * [1, -1, 1]).astype(np.float32), kind=kind[some])
bpy.ops.wm.read_factory_settings(use_empty=True)
o = mesh("gozan", P)
o.data.uv_layers.new(name="uv")
mat = bpy.data.materials.new("gozan")
mat.use_nodes = True
nodes, links = mat.node_tree.nodes, mat.node_tree.links
blank = nodes.new("ShaderNodeTexImage")
blank.image = bpy.data.images.new("colour", 8, 8)
blank.image.pixels.foreach_set(np.ones(256, np.float32))
blank.image.update()
blank.image.pack()
links.new(blank.outputs["Color"], next(x for x in nodes if x.type == "BSDF_PRINCIPLED").inputs["Base Color"])
o.data.materials.append(mat)
bpy.context.view_layer.objects.active = o
o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, use_selection=True)
print("DONE", P.min(0).round(3), P.max(0).round(3))
