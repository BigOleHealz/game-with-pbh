"""Make Nibbles, the small one, from nothing but shapes and noise, ready for the game.

    python tools/build-nibbles.py src/looks/nibbles.glb [check.png]

Needs numpy, scipy, pillow, numba and xatlas. Nibbles is made up, so unlike the models in models/ this one belongs in the
repository. The file has everything src/puppet.ts asks of a fighter: the shared 70 joints, a jaw, eyes, lids, teeth and a
tongue, materials, a lighter list of triangles, and ears and a tail that swing. y is up, z to the front, x to its left.
"""
import io
import json
import struct
import sys

import numpy as np
import xatlas
from numba import njit, prange
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree

import os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from simplify import simplify  # noqa: E402

OUT = sys.argv[1]
CHECK = sys.argv[2] if len(sys.argv) > 2 else None
TEX = 2048
VOXEL = 0.0095
SKIN, EYE, TOOTH, LINING, TONGUE, LID, CAP, UNDER = range(8)
rng = np.random.default_rng(28)
A = lambda *v: np.array(v, float)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

# Where everything is.
HEAD, HEAD_R = A(0, 0.43, 0), A(0.40, 0.345, 0.33)
EYES = [A(-0.17, 0.455, 0.215), A(0.17, 0.455, 0.215)]  # the one on the viewer's left first
EYE_R = 0.105
MOUTH_Y, HALF, CURVE = 0.245, 0.235, 1.15  # a smile: higher at the corners
HINGE = A(0, 0.27, 0.0)
J = {"pelvis": A(0, -0.44, 0), "spine": A(0, -0.3, 0), "chest": A(0, -0.15, 0), "neck": A(0, 0.03, -0.01), "head": A(0, 0.12, -0.01)}
for n, s in (("L", 1), ("R", -1)):
    J |= {"shoulder" + n: A(0.165 * s, -0.03, 0), "elbow" + n: A(0.3 * s, -0.18, 0), "wrist" + n: A(0.415 * s, -0.33, 0.01),
          "hip" + n: A(0.105 * s, -0.47, 0), "knee" + n: A(0.13 * s, -0.665, 0.025), "ankle" + n: A(0.14 * s, -0.855, 0)}
FINGERS = ("thumb", "index", "middle", "ring", "little")
ALONG = unit(A(0.62, -0.78, 0.05))


def digits(s):
    """Joints and tip of the five fingers of the hand on one side."""
    out = []
    w = J["wristL"]
    for i in range(5):
        if i == 0:
            a, way = w + ALONG * 0.03 + A(0, 0, 0.04), unit(ALONG * 0.7 + A(-0.15, -0.1, 0.75))
            step = 0.036
        else:
            z = (2.5 - i) * 0.036
            a, way = w + ALONG * 0.075 + A(0, 0, z), unit(ALONG + A(0, 0, z * 3.2))
            step = (0, 0.037, 0.041, 0.039, 0.034)[i]
        out.append([(a + way * step * k) * A(s, 1, 1) for k in range(4)])
    return out


HANDS = {"L": digits(1), "R": digits(-1)}
EAR = [A(0.2, 0.66, -0.03), A(0.33, 0.9, -0.05), A(0.42, 1.12, -0.06), A(0.47, 1.27, -0.05)]
TAIL = [A(0, -0.44, -0.12), A(0, -0.55, -0.28), A(0, -0.56, -0.46), A(0, -0.42, -0.62), A(0, -0.18, -0.66), A(0, 0.05, -0.58)]
TAIL_R = [0.05, 0.065, 0.09, 0.115, 0.11, 0.03]


# Shapes, as distances to their surface.
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def ball(p, c, r):
    q = (p - c) / r
    k0, k1 = np.linalg.norm(q, axis=-1), np.linalg.norm(q / r, axis=-1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def rod(p, a, b, ra, rb):
    way = b - a
    t = np.clip(((p - a) @ way) / (way @ way), 0, 1)
    return np.linalg.norm(p - a - t[..., None] * way, axis=-1) - (ra + (rb - ra) * t)


def line_y(x):
    return MOUTH_Y + CURVE * np.minimum(abs(x), HALF * 1.15) ** 2


def drop(x):
    """How far each spot along the lower lip goes with the jaw: all the way in the middle, and hardly at the corners."""
    return 0.16 + 0.84 * np.sqrt(np.clip(1 - (x / (HALF * 1.03)) ** 2, 0, 1))


def head_shape(p):
    m = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]
    d = ball(p, HEAD, HEAD_R)
    d = smin(d, ball(m, A(0.2, 0.29, 0.1), A(0.19, 0.16, 0.19)), 0.08)  # cheeks
    d = smin(d, ball(p, A(0, 0.29, 0.27), A(0.14, 0.085, 0.11)), 0.07)  # muzzle
    d = smin(d, ball(p, A(0, 0.17, 0.17), A(0.17, 0.08, 0.14)), 0.05)  # chin
    d = smin(d, ball(p, A(0, 0.338, 0.375), A(0.034, 0.024, 0.024)), 0.012)  # nose
    for e in EYES:  # soft rims round the eyes
        d = smin(d, ball(p, e + [0, 0.0, -0.01], A(1, 1, 1) * (EYE_R + 0.006)), 0.05)
    return d


def cavity(p, head):
    """The inside of the mouth: thin at the lips and roomy behind them."""
    deep = np.maximum(-head, 0)
    tall = 0.0135 + 0.062 * smooth(0.012, 0.09, deep)
    up = p[..., 1] - line_y(p[..., 0])
    wide = np.hypot(p[..., 0] / HALF, np.minimum(p[..., 2] - 0.33, 0) / 0.3)
    return np.maximum(np.abs(up) - tall * np.sqrt(np.clip(1.02 - wide**2, 0.02, 1)), (wide - 1) * 0.2)


def ear_shape(p):
    m = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]
    a, b = EAR[0], EAR[-1]
    way = unit(b - a)
    out = unit(np.cross(way, A(0.25, 0, 1)))  # across the ear
    front = np.cross(out, way) * np.sign(np.cross(out, way)[2])
    long = np.linalg.norm(b - a)
    q = m - a
    u, v, w = q @ way / long, q @ out, q @ front
    r = 0.155 * np.sin(np.clip(u * 0.86 + 0.2, 0, 1.06) * np.pi / 1.06) ** 0.8 + 0.004
    bend = w + 0.05 * u * u
    d = (np.hypot(v, bend / 0.36) - r) * 0.42
    d = np.maximum(d, (np.abs(u - 0.45) - 0.55) * long)
    dish = (np.hypot(v, (bend - 0.052) / 0.36) - (r - 0.03)) * 0.42
    return np.maximum(d, -np.maximum(dish, -(u - 0.1) * long))


def tail_shape(p):
    d = np.full(p.shape[:-1], 9.0)
    for a, b, ra, rb in zip(TAIL, TAIL[1:], TAIL_R, TAIL_R[1:]):
        d = smin(d, rod(p, a, b, ra, rb), 0.03)
    return d


def body_shape(p):
    d = ball(p, A(0, -0.3, 0.005), A(0.215, 0.24, 0.185))
    d = smin(d, ball(p, A(0, -0.06, 0), A(0.17, 0.13, 0.14)), 0.08)
    for n, s in (("L", 1), ("R", -1)):
        k = smin(rod(p, J["hip" + n], J["knee" + n], 0.105, 0.075), rod(p, J["knee" + n], J["ankle" + n], 0.072, 0.056), 0.03)
        k = smin(k, ball(p, A(0.145 * s, -0.902, 0.06), A(0.074, 0.05, 0.125)), 0.03)
        for t in (-1, 0, 1):
            k = smin(k, ball(p, A((0.145 + t * 0.044) * s, -0.915, 0.158 - abs(t) * 0.014), A(0.027, 0.032, 0.04)), 0.01)
        d = smin(d, k, 0.05)
        arm = smin(rod(p, J["shoulder" + n], J["elbow" + n], 0.068, 0.054), rod(p, J["elbow" + n], J["wrist" + n], 0.053, 0.042), 0.025)
        w = J["wrist" + n]
        arm = smin(arm, ball(p, w + ALONG * [s, 1, 1] * 0.045, A(0.042, 0.05, 0.068)), 0.02)
        for f in HANDS[n]:
            for a, b, r in zip(f, f[1:], (0.0185, 0.0175, 0.016)):
                arm = smin(arm, rod(p, a, b, r, r - 0.001), 0.006)
        d = smin(d, arm, 0.03)
    return smin(d, tail_shape(p), 0.04)


def shape(p, open_mouth=True):
    h = head_shape(p)
    d = smin(h, ear_shape(p), 0.03)
    if open_mouth:
        d = np.maximum(d, -cavity(p, h))
        for e in EYES:
            d = np.maximum(d, EYE_R + 0.004 - np.linalg.norm(p - e, axis=-1))
    k = 0.03
    b = body_shape(p)
    # the mouth must not close up again where the body meets the chin
    return np.where(p[..., 1] > 0.17, np.minimum(d, b), smin(d, b, k))


def field(f, p, chunk=400000):
    return np.concatenate([f(p[i : i + chunk]) for i in range(0, len(p), chunk)])


def slope(f, p, e=0.002):
    return unit(np.stack([field(f, p + d) - field(f, p - d) for d in np.eye(3) * e], -1))


@njit(cache=True)
def nets(v, lo, h):
    """One point in every cell the surface goes through, and a square for every edge it crosses."""
    nx, ny, nz = v.shape
    ids = -np.ones((nx, ny, nz), np.int64)
    P, Q = [], []
    for x in range(nx - 1):
        for y in range(ny - 1):
            for z in range(nz - 1):
                inside = 0
                for i in range(8):
                    inside += v[x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2)] < 0
                if inside == 0 or inside == 8:
                    continue
                sx = sy = sz = 0.0
                n = 0
                for i in range(8):
                    for ax in range(3):
                        if i >> ax & 1:
                            continue
                        j = i | (1 << ax)
                        a = v[x + (i & 1), y + ((i >> 1) & 1), z + (i >> 2)]
                        b = v[x + (j & 1), y + ((j >> 1) & 1), z + (j >> 2)]
                        if (a < 0) != (b < 0):
                            t = a / (a - b)
                            sx += (i & 1) + (t if ax == 0 else 0)
                            sy += ((i >> 1) & 1) + (t if ax == 1 else 0)
                            sz += (i >> 2) + (t if ax == 2 else 0)
                            n += 1
                ids[x, y, z] = len(P)
                P.append((lo[0] + (x + sx / n) * h, lo[1] + (y + sy / n) * h, lo[2] + (z + sz / n) * h))
    for x in range(1, nx - 1):
        for y in range(1, ny - 1):
            for z in range(1, nz - 1):
                a = v[x, y, z] < 0
                if a != (v[x + 1, y, z] < 0):
                    q = (ids[x, y - 1, z - 1], ids[x, y, z - 1], ids[x, y, z], ids[x, y - 1, z])
                    Q.append(q if a else q[::-1])
                if a != (v[x, y + 1, z] < 0):
                    q = (ids[x - 1, y, z - 1], ids[x - 1, y, z], ids[x, y, z], ids[x, y, z - 1])
                    Q.append(q if a else q[::-1])
                if a != (v[x, y, z + 1] < 0):
                    q = (ids[x - 1, y - 1, z], ids[x, y - 1, z], ids[x, y, z], ids[x - 1, y, z])
                    Q.append(q if a else q[::-1])
    return P, Q


lo, hi = A(-0.72, -0.98, -0.82), A(0.72, 1.36, 0.46)
size = np.ceil((hi - lo) / VOXEL).astype(int)
axes = [lo[i] + np.arange(size[i]) * VOXEL for i in range(3)]
# far from the surface a rough answer will do
rough = np.stack(np.meshgrid(*[a[::5] for a in axes], indexing="ij"), -1)
coarse = field(shape, rough.reshape(-1, 3)).reshape(rough.shape[:3])
near = nd.maximum_filter(np.abs(coarse) < 0.07, 3)
vol = np.repeat(np.repeat(np.repeat(coarse, 5, 0), 5, 1), 5, 2)[: size[0], : size[1], : size[2]]
want = np.repeat(np.repeat(np.repeat(near, 5, 0), 5, 1), 5, 2)[: size[0], : size[1], : size[2]]
at = np.argwhere(want)
vol[want] = field(shape, lo + at * VOXEL)
P, Q = nets(vol, lo, VOXEL)
P, Q = np.array(P), np.array(Q)
F = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]])
# only the big piece, without crumbs
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
_, of = connected_components(coo_matrix((np.ones(len(F) * 2), (np.r_[F[:, 0], F[:, 1]], np.r_[F[:, 1], F[:, 2]])), (len(P), len(P))))
main = np.bincount(of).argmax()
F = F[of[F[:, 0]] == main]
used, F = np.unique(F, return_inverse=True)
P, F = P[used], F.reshape(-1, 3)
print("BODY", len(P), "points", len(F), "triangles")
edges = np.unique(np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1), axis=0)


def spread(W):
    out = np.zeros_like(W)
    np.add.at(out, edges[:, 0], W[edges[:, 1]])
    np.add.at(out, edges[:, 1], W[edges[:, 0]])
    n = np.bincount(edges.ravel(), minlength=len(W))
    return out / n[:, None]


for _ in range(2):
    P = P * 0.5 + spread(P) * 0.5
P[:, 1] = np.maximum(P[:, 1], -0.95)
tri_n = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
N = np.zeros_like(P)
for k in range(3):
    np.add.at(N, F[:, k], tri_n)
N = unit(N)
if (N * slope(shape, P)).sum(1).mean() < 0:
    F, N = F[:, ::-1], -N

# The joints, and which of them moves what.
S = [("pelvis", J["pelvis"]), ("spine", J["spine"]), ("chest", J["chest"]), ("neck", J["neck"]), ("head", J["head"]), ("jaw", HINGE)]
for e, n in zip(EYES, "RL"):
    S += [(b + n, e) for b in ("eye", "lidTop", "lidLow")]
for n in "LR":
    S += [(b + n, J["shoulder" + n]) for b in ("uarm0", "uarm1", "uarm")] + [(b + n, J["elbow" + n]) for b in ("elbow", "farm", "farm1", "farm2")]
    S += [("hand" + n, J["wrist" + n])] + [(b + n, J["hip" + n]) for b in ("thigh0", "thigh1", "thigh")]
    S += [("knee" + n, J["knee" + n]), ("shin" + n, J["knee" + n]), ("foot" + n, J["ankle" + n])]
    S += [(f"{f}{k + 1}{n}", HANDS[n][i][k]) for i, f in enumerate(FINGERS) for k in range(3)]
NAMES = [a for a, _ in S]
ID = {a: i for i, a in enumerate(NAMES)}
assert len(S) == 70, len(S)


def seg(p, a, b):
    way = b - a
    t = np.clip(((p - a) @ way) / (way @ way), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * way, axis=1), t


def weigh(P):
    """Every point as a row of shares, one for each joint."""
    V = np.zeros((len(P), 70))
    dist = {}
    limb = {}
    for n in "LR":
        limb["arm" + n] = min_ = np.minimum(seg(P, J["shoulder" + n], J["elbow" + n])[0] - 0.06, np.minimum(seg(P, J["elbow" + n], J["wrist" + n])[0] - 0.045, seg(P, J["wrist" + n], HANDS[n][2][3])[0] - 0.05))
        limb["leg" + n] = np.minimum(seg(P, J["hip" + n], J["knee" + n])[0] - 0.09, seg(P, J["knee" + n], J["ankle" + n] + A(0, -0.04, 0.03))[0] - 0.07)
    head = np.minimum(head_shape(P), ear_shape(P))
    trunk = np.minimum(ball(P, A(0, -0.3, 0.005), A(0.215, 0.24, 0.185)), ball(P, A(0, -0.06, 0), A(0.17, 0.13, 0.14)))
    trunk = np.minimum(trunk, tail_shape(P))
    all_ = np.stack([trunk, head, limb["armL"], limb["armR"], limb["legL"], limb["legR"]], 1)
    share = np.exp(-(all_ - all_.min(1, keepdims=True)) / 0.017)
    side = P[:, 0]
    for k, (s, reach) in ((2, (1, 0.12)), (3, (-1, 0.12)), (4, (1, 0.0)), (5, (-1, 0.0))):
        share[:, k] *= smooth(reach - 0.02, reach + 0.05, side * s)
    share[:, 4] *= smooth(-0.36, -0.48, P[:, 1])
    share[:, 5] *= smooth(-0.36, -0.48, P[:, 1])
    share[:, 1] *= smooth(0.03, 0.12, P[:, 1])
    share[P[:, 1] > 0.2] = [0, 1, 0, 0, 0, 0]
    share /= share.sum(1, keepdims=True)
    y = P[:, 1]
    stops = [J[b][1] for b in ("pelvis", "spine", "chest", "neck")]
    for i, b in enumerate(("pelvis", "spine", "chest", "neck")):
        V[:, ID[b]] = share[:, 0] * np.interp(y, stops, np.eye(4)[i])
    V[:, ID["head"]] = share[:, 1]
    # the jaw: sharp between the lips, and soft around the corners and the hinge
    x, z = np.abs(P[:, 0]), P[:, 2]
    soft = 0.003 + 0.1 * np.maximum(smooth(HALF - 0.03, HALF + 0.1, x), smooth(0.1, -0.02, z))
    low = smooth(-1, 1, (line_y(P[:, 0]) - y) / soft)
    low *= smooth(-0.06, 0.12, z) * smooth(HALF + 0.17, HALF, x) * smooth(0.0, 0.12, y)
    low *= 1 - (1 - drop(P[:, 0])) * smooth(0.02, 0.16, z)
    V[:, ID["jaw"]] = V[:, ID["head"]] * low
    V[:, ID["head"]] *= 1 - low
    for n, ka, kl in (("L", 2, 4), ("R", 3, 5)):
        for top, bot, mid, (a, b, c), w in (("uarm", "farm", "elbow", ("shoulder", "elbow", "wrist"), share[:, ka]), ("thigh", "shin", "knee", ("hip", "knee", "ankle"), share[:, kl])):
            a, b, c = (J[q + n] for q in (a, b, c))
            way = unit(unit(b - a) + unit(c - b))
            s = (P - b) @ way  # before the joint is less than 0
            down = smooth(-0.03, 0.03, s)
            bend = np.clip(1 - np.abs(s) / 0.04, 0, 1) * 0.7
            V[:, ID[mid + n]] = w * bend
            up, lo_ = w * (1 - bend) * (1 - down), w * (1 - bend) * down
            t = (P - a) @ (b - a) / ((b - a) @ (b - a))
            for i, q in enumerate((top + "0" + n, top + "1" + n, top + n)):
                V[:, ID[q]] = up * np.interp(t, (0.12, 0.45, 0.78), np.eye(3)[i])
            if bot == "farm":
                hand = smooth(-0.025, 0.02, (P - c) @ unit(c - b))
                r = (P - b) @ (c - b) / ((c - b) @ (c - b))
                for i, q in enumerate(("farm" + n, "farm1" + n, "farm2" + n)):
                    V[:, ID[q]] = lo_ * (1 - hand) * np.interp(r, (0.15, 0.52, 0.9), np.eye(3)[i])
                far = np.stack([np.min([seg(P, f[k], f[k + 1])[0] for k in range(3)], 0) for f in HANDS[n]], 1)
                mine = far.argmin(1)
                G = np.zeros((len(P), 16))
                G[:, 0] = 1
                for i, f in enumerate(HANDS[n]):
                    m = (mine == i) & (far[:, i] < 0.034)
                    q = P[m]
                    s1, s2, s3 = (smooth(-0.009, 0.009, (q - f[k]) @ unit(f[k + 1] - f[k])) for k in range(3))
                    g = np.zeros((m.sum(), 16))
                    g[:, 0], g[:, 1 + i * 3], g[:, 2 + i * 3], g[:, 3 + i * 3] = 1 - s1, s1 * (1 - s2), s1 * s2 * (1 - s3), s1 * s2 * s3
                    G[m] = g
                V[:, ID["hand" + n]] = lo_ * hand * G[:, 0]
                for i, f in enumerate(FINGERS):
                    for k in range(3):
                        V[:, ID[f"{f}{k + 1}{n}"]] = lo_ * hand * G[:, 1 + i * 3 + k]
            else:
                foot = smooth(0.0, 0.05, c[1] + 0.02 - y)
                V[:, ID["shin" + n]] = lo_ * (1 - foot)
                V[:, ID["foot" + n]] = lo_ * foot
    return V / V.sum(1, keepdims=True)


V = weigh(P)
# Chains that swing: two for each ear, and five links of tail.
chains, LOOSE = [], []
for s in (1, -1):
    pts = [q * A(s, 1, 1) for q in EAR]
    LOOSE.append((pts, sum(len(c["at"]) - 1 for c in chains)))
    chains.append({"part": "ear", "at": [np.round(q, 5).tolist() for q in pts], "out": [0, 0, 0], "bones": [[ID["head"], 1]], "stiff": 0.2, "drag": 0.13, "limit": 26, "slack": 0, "weight": 0.5})
LOOSE.append((TAIL, sum(len(c["at"]) - 1 for c in chains)))
chains.append({"part": "tail", "at": [np.round(q, 5).tolist() for q in TAIL], "out": [0, 0, 0], "bones": [[ID["pelvis"], 1]], "stiff": 0.11, "drag": 0.09, "limit": 24, "slack": 0, "weight": 0.35})


def hang(P):
    """Which links of which chain each point follows."""
    at_, by = np.zeros((len(P), 4), int), np.zeros((len(P), 4))
    ears, tail, head = ear_shape(P), tail_shape(P), head_shape(P)
    for k, (pts, first) in enumerate(LOOSE):
        mine = (tail < 0.03) & (P[:, 2] < -0.17) if k == 2 else (ears < 0.03) & (head > -0.01) & (P[:, 0] * (1, -1)[k] > 0) & (P[:, 1] > 0.6)
        far = np.stack([seg(P, a, b)[0] for a, b in zip(pts, pts[1:])], 1)
        i = far.argmin(1)
        t = np.stack([seg(P, a, b)[1] for a, b in zip(pts, pts[1:])], 1)[np.arange(len(P)), i]
        s = i + t  # how many links along
        low = np.clip(np.floor(s - 0.5), 0, len(pts) - 2).astype(int)
        high = np.minimum(low + 1, len(pts) - 2)
        over = np.where(s < 0.5, 0, np.clip(s - 0.5 - low, 0, 1))
        held = smooth(0.05, 0.75, s) * mine
        at_[mine, 0], at_[mine, 1] = first + low[mine], first + high[mine]
        by[mine, 0], by[mine, 1] = ((1 - over) * held)[mine], (over * held)[mine]
    return at_, by


AT, BY = hang(P)

# The inside of the mouth is not fur.
head_d = head_shape(P)
inner = (np.abs(cavity(P, head_d)) < 0.012) & (head_d < -0.014) & (P[:, 1] > 0.12)
lined = inner[F].all(1)
deep = np.clip(-head_d / 0.22, 0, 1)

# Lay the skin out flat.
vmap, uvF, uv = xatlas.parametrize(P.astype(np.float32), F.astype(np.uint32), N.astype(np.float32))
print("CHARTS done", len(vmap))
FU = uvF.astype(int)
uv = uv.astype(float) * 0.93 + 0.004  # the edge is kept for plain patches of colour


@njit(cache=True)
def raster(uv, F, P, N, T):
    pos, nor, hit = np.zeros((T, T, 3), np.float32), np.zeros((T, T, 3), np.float32), np.zeros((T, T), np.bool_)
    for f in range(len(F)):
        i, j, k = F[f]
        ax, ay, bx, by, cx, cy = uv[i, 0] * T, uv[i, 1] * T, uv[j, 0] * T, uv[j, 1] * T, uv[k, 0] * T, uv[k, 1] * T
        det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(det) < 1e-12:
            continue
        for y in range(max(0, int(min(ay, by, cy)) - 1), min(T, int(max(ay, by, cy)) + 2)):
            for x in range(max(0, int(min(ax, bx, cx)) - 1), min(T, int(max(ax, bx, cx)) + 2)):
                px, py = x + 0.5 - ax, y + 0.5 - ay
                b = (px * (cy - ay) - (cx - ax) * py) / det
                c = ((bx - ax) * py - px * (by - ay)) / det
                a = 1 - b - c
                if a < -0.02 or b < -0.02 or c < -0.02:
                    continue
                hit[y, x] = True
                for q in range(3):
                    pos[y, x, q] = a * P[i, q] + b * P[j, q] + c * P[k, q]
                    nor[y, x, q] = a * N[i, q] + b * N[j, q] + c * N[k, q]
    return pos, nor, hit


@njit(cache=True, parallel=True)
def noise(p):
    out = np.zeros(len(p), np.float32)
    for m in prange(len(p)):
        x, y, z = p[m, 0] + 500, p[m, 1] + 500, p[m, 2] + 500
        i, j, k = int(x), int(y), int(z)
        fx, fy, fz = x - i, y - j, z - k
        fx, fy, fz = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy), fz * fz * (3 - 2 * fz)
        s = 0.0
        for c in range(8):
            a, b, d = c & 1, c >> 1 & 1, c >> 2
            h = ((i + a) * 73856093) ^ ((j + b) * 19349663) ^ ((k + d) * 83492791)
            h = (h ^ (h >> 13)) * 1274126177 & 0x7FFFFFFF
            h ^= h >> 16
            s += (h & 0xFFFF) / 65535.0 * (fx if a else 1 - fx) * (fy if b else 1 - fy) * (fz if d else 1 - fz)
        out[m] = s
    return out


pos, nor, hit = raster(uv, FU, P[vmap], N[vmap], TEX)
p, n = pos[hit].astype(float), unit(nor[hit].astype(float))


def flow(p, n):
    """Which way the fur lies: away from the nose, then down and back."""
    face = unit(p - A(0, 0.36, 0.42))
    down = np.tile(A(0, -1, -0.25), (len(p), 1))
    ears = np.tile(A(0, 1, 0), (len(p), 1)) + np.sign(p[:, :1]) * A(0.45, 0, 0)
    way = np.where((p[:, 1] > 0.12)[:, None], face, down)
    way = np.where(((ear_shape(p) < 0.012) & (p[:, 1] > 0.68))[:, None], ears, way)
    tail = (p[:, 2] < -0.2) & (p[:, 1] < 0.1)
    if tail.any():
        pts = np.array(TAIL)
        i = np.stack([seg(p, a, b)[0] for a, b in zip(pts, pts[1:])], 1).argmin(1)
        way = np.where(tail[:, None], unit(np.diff(pts, axis=0))[i], way)
    way = way + (np.stack([noise(p * 9 + 3), noise(p * 9 + 17), noise(p * 9 + 31)], -1) - 0.5) * 0.9
    return unit(way - n * (way * n).sum(1, keepdims=True))


def strands(p, way, fine=230.0, reach=0.03):
    """Noise that is drawn out along the fur."""
    s = np.zeros(len(p))
    for k in np.linspace(-1, 1, 25):
        q = p + way * k * reach
        s += noise(q * fine) * 0.65 + noise(q * fine * 0.42 + 9) * 0.55
    s /= 25
    return np.clip((s - 0.6) * 4.2 + 0.5, 0, 1)


way = field(lambda q: flow(q[:, :3], q[:, 3:]), np.hstack([p, n]))
across = np.cross(n, way)
fur = strands(p, way)
tilt = strands(p + across * 0.0011, way) - strands(p - across * 0.0011, way)

# Colours, worked out for every spot of the texture.
hexa = lambda c: np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)]) / 255
CREAM, SNOW, SMOKE, INK, PINK, ROSE = map(hexa, ("#e9dcc8", "#fbf6ec", "#75646a", "#2b2229", "#d98f8c", "#b4535a"))
FUR, BARE, METAL, HIDE = 0, 1, 2, 3


def paint(p, n):
    patchy = (noise(p * 7) - 0.5) * 0.09 + (noise(p * 23) - 0.5) * 0.05
    x, y, z = np.abs(p[:, 0]), p[:, 1] + patchy, p[:, 2]
    c = np.tile(CREAM, (len(p), 1))
    put = lambda col, k: c * (1 - k[:, None]) + col * k[:, None]
    c = put(SNOW, smooth(0.06, 0.2, z) * (y < 0.12))  # belly
    c = put(SNOW, smooth(0.12, 0.26, z) * smooth(0.42, 0.3, y) * (y > 0.1))  # muzzle
    c = put(SMOKE, smooth(0.02, -0.18, z) * 0.75 * (y < 0.75))  # back
    # a mask round the eyes, with tears running down from it
    e = np.min([np.linalg.norm((p - q) * [1, 1, 0.6], axis=1) for q in EYES], 0) + patchy * 0.4
    c = put(SMOKE, smooth(0.165, 0.125, e) * 0.85)
    c = put(INK, smooth(0.128, 0.114, e) * 0.9)
    c = put(SMOKE, smooth(0.05, 0.0, x + patchy * 0.6) * smooth(0.48, 0.56, y) * smooth(-0.3, 0.1, z) * 0.7)
    # dark ends: ears, hands, feet and tail
    ears = (ear_shape(p) < 0.02) & (p[:, 1] > 0.66)
    c = put(INK, np.where(ears, smooth(0.86, 1.08, y), 0))
    for a in "LR":
        s = 1 if a == "L" else -1
        c = put(INK, smooth(-0.17, -0.27, y) * smooth(0.27, 0.33, p[:, 0] * s) * 0.95)
    c = put(INK, smooth(-0.68, -0.79, y) * (x < 0.26) * (z > -0.2))
    t = np.min([seg(p, a, b)[0] for a, b in zip(TAIL[2:], TAIL[3:])], 0) < 0.2
    rings = smooth(-0.2, 0.5, np.sin((y * 2.2 - z * 1.6) * 13))
    c = put(SMOKE * 0.8, np.where(t & (z < -0.3) & (y < 0.25), rings * 0.9, 0))
    c = put(INK, np.where(t & (z < -0.4), smooth(-0.14, -0.04, y), 0))
    kind = np.zeros(len(p), int)
    # nose, the inside of the ears, and the palms are bare
    nose = np.linalg.norm((p - A(0, 0.34, 0.385)) / [0.04, 0.028, 0.045], axis=1) < 1
    inside = ears & (n[:, 2] > 0.25) & (ear_shape(p - n * 0.0) > -0.02) & (np.abs(dish(p)) < 0.012)
    lips = (np.abs(p[:, 1] - line_y(p[:, 0])) < 0.024) & (head_shape(p) < 0.004) & (x < HALF + 0.01) & (z > 0.05)
    c[nose] = ROSE * 0.8
    c = np.where(inside[:, None], PINK * (0.75 + 0.4 * smooth(0.7, 1.15, p[:, 1:2])), c)
    c = np.where(lips[:, None], ROSE * 0.55, c)
    kind[nose | inside | lips] = BARE
    return c, kind


def dish(p):
    m = np.abs(p) * [1, 0, 0] + p * [0, 1, 1]
    a, b = EAR[0], EAR[-1]
    way = unit(b - a)
    out = unit(np.cross(way, A(0.25, 0, 1)))
    front = np.cross(out, way) * np.sign(np.cross(out, way)[2])
    long = np.linalg.norm(b - a)
    q = m - a
    u, v, w = q @ way / long, q @ out, q @ front
    r = 0.155 * np.sin(np.clip(u * 0.86 + 0.2, 0, 1.06) * np.pi / 1.06) ** 0.8 + 0.004
    return np.where((u > 0.08) & (u < 1), (np.hypot(v, (w + 0.05 * u * u - 0.052) / 0.36) - (r - 0.03)) * 0.42, 9)


colour, kind = paint(p, n)
hairy = kind == FUR
colour = np.where(hairy[:, None], colour * (0.42 + 0.72 * fur[:, None]), colour * (0.9 + 0.2 * noise(p * 60)[:, None]))
normal = unit(n - across * (tilt * np.where(hairy, 1.15, 0.05))[:, None])
# how closed in each spot is, from the shape itself
shut = np.ones(len(p))
for step, much in ((0.02, 3.2), (0.05, 2.2), (0.1, 1.3)):
    shut -= np.clip(step - field(shape, p + n * step), 0, None) / step * much * 0.16
shut = np.clip(shut, 0.12, 1) * np.where(hairy, 0.62 + 0.38 * fur, 1)
rough_ = np.where(hairy, 0.72 - 0.1 * fur, 0.42)
nose = np.linalg.norm((p - A(0, 0.34, 0.385)) / [0.045, 0.03, 0.05], axis=1) < 1
rough_ = np.where(nose, 0.2, rough_)

maps = {k: np.zeros((TEX, TEX, 3)) for k in ("base", "normal", "orm", "kind")}
maps["base"][hit], maps["normal"][hit] = colour, normal * 0.5 + 0.5
maps["orm"][hit] = np.stack([shut, rough_, np.zeros(len(p))], -1)
maps["kind"][hit] = np.stack([kind == BARE, kind == FUR, np.zeros(len(p))], -1)
fill = tuple(nd.distance_transform_edt(~hit, return_distances=False, return_indices=True))
for k in maps:
    maps[k] = maps[k][fill]
# plain patches for claws, the collar, and its bell
PATCH = {}
for i, (name, col, r, m, k) in enumerate((("claw", "#d8cdb4", 0.28, 0, (0, 0, 0)), ("strap", "#8c1420", 0.5, 0, (0, 0, 1 / 3)), ("brass", "#d9a13a", 0.24, 1, (0, 0, 0)), ("iron", "#b9bcc6", 0.3, 1, (0, 0, 0)), ("lid", "#4a3c42", 0.6, 0, (1, 0, 0)), ("rim", "#1c1418", 0.35, 0, (1, 0, 0)))):
    a = slice(int(TEX * 0.955), int(TEX * 0.995)), slice(int(TEX * (0.02 + i * 0.05)), int(TEX * (0.06 + i * 0.05)))
    maps["base"][a], maps["orm"][a], maps["kind"][a], maps["normal"][a] = hexa(col), (1, r, m), k, (0.5, 0.5, 1)
    PATCH[name] = A(0.04 + i * 0.05, 0.975)

# Put it together: skin, then everything made by hand.
out = {k: [] for k in ("P", "N", "UV", "V", "PART", "AT", "BY")}
solid, solid_far, loose, loose_far = [], [], [], []
count = 0


def add(p, n, uv, v, part, f, at=None, by=None, into=None, far=None):
    global count
    m = len(p)
    for k, a in zip(out, (p, n, np.broadcast_to(uv, (m, 2)), v, np.broadcast_to(part, (m, 3)), np.zeros((m, 4), int) if at is None else at, np.zeros((m, 4)) if by is None else by)):
        out[k].append(np.asarray(a))
    f = np.asarray(f).reshape(-1, 3) + count
    if into is not None:
        into.append(f)
        (solid_far if into is solid else loose_far).append(f if far is None else np.asarray(far).reshape(-1, 3) + count)
    count += m
    return f


def bones(m, **k):
    v = np.zeros((m, 70))
    for b, w in k.items():
        v[:, ID[b]] = w
    return v


def round_(f):
    """Smooth directions for a shape."""
    def do(p, f):
        t = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
        n = np.zeros_like(p)
        for k in range(3):
            np.add.at(n, f[:, k], t)
        return unit(n)
    return do


normals = round_(None)
# lips and lining don't share points, or one would bleed into the other
tris = FU[~lined]
own = np.unique(tris)
to = np.zeros(len(vmap), int)
to[own] = np.arange(len(own))
worth = (P[vmap][own].astype(np.float32), uv[own], to[tris], np.where(P[vmap][own][:, 1] > 0.1, 1.7, 1.0) + (V[vmap][own][:, [i for i, q in enumerate(NAMES) if q[:4] in ("hand", "thum", "inde", "midd", "ring", "litt")]].sum(1) > 0.5))
near = simplify(*worth, 36000).astype(int)
light = simplify(*worth, 14000)
print("LIGHT", len(light))
add(P[vmap][own], N[vmap][own], uv[own], V[vmap][own], (SKIN, 0, 0), near, AT[vmap][own], BY[vmap][own], solid, light.astype(int))
tris = F[lined]
own, tris = np.unique(tris, return_inverse=True)
part = np.column_stack([np.full(len(own), LINING), np.zeros(len(own)), deep[own]])
add(P[own], N[own], PATCH["lid"], V[own], part, tris.reshape(-1, 3), into=solid)


def globe(r, t0, t1, rings=14, seg_=32):
    """Part of a ball about the front (z)."""
    a, t = np.linspace(t0, t1, rings), np.arange(seg_) / seg_ * 2 * np.pi
    p = np.array([[np.sin(i) * np.cos(j), np.sin(i) * np.sin(j), np.cos(i)] for i in a for j in t]) * r
    f = [[m * seg_ + s, m * seg_ + (s + 1) % seg_, (m + 1) * seg_ + (s + 1) % seg_] for m in range(rings - 1) for s in range(seg_)]
    f += [[m * seg_ + s, (m + 1) * seg_ + (s + 1) % seg_, (m + 1) * seg_ + s] for m in range(rings - 1) for s in range(seg_)]
    return p, np.array(f)[:, ::-1]


OPEN_TOP, OPEN_LOW = np.radians(46), np.radians(-50)
for i, (e, name) in enumerate(zip(EYES, "RL")):
    q, f = globe(EYE_R, 0.001, 1.75)
    turn = np.radians(9) * (-1 if i == 0 else 1)
    r = np.array([[np.cos(turn), 0, np.sin(turn)], [0, 1, 0], [-np.sin(turn), 0, np.cos(turn)]])
    add(q @ r.T + e, unit(q) @ r.T, q[:, :2] / (2 * EYE_R) + 0.5, bones(len(q), **{"eye" + name: 1}), (EYE, i, 0), f, into=solid)
    for top in (True, False):
        # a shell that turns about the middle of the eye
        u, v = np.linspace(-1.35, 1.35, 25), np.linspace(0, 1, 9)
        g = []
        for t in v:
            lift = OPEN_TOP + t * 1.45 if top else OPEN_LOW - t * 1.3
            for s in u:
                k = lift * np.cos(s * 0.62) ** 0.5  # the corners meet
                g.append([np.sin(s) * np.cos(k), np.sin(k), np.cos(s) * np.cos(k)])
        g = np.array(g)
        w = len(u)
        f = np.array([[a * w + b, a * w + b + 1, a * w + b + w] for a in range(8) for b in range(w - 1)] + [[a * w + b + 1, a * w + b + w + 1, a * w + b + w] for a in range(8) for b in range(w - 1)])
        if not top:
            f = f[:, ::-1]
        lash = np.repeat(np.clip(1 - v * 7, 0, 1), w)
        add(g * (EYE_R + 0.0045 + 0.0025 * np.repeat(np.sqrt(v), w))[:, None] + e, g, PATCH["lid"], bones(len(g), **{("lidTop" if top else "lidLow") + name: 1}),
            np.column_stack([np.full(len(g), LID), np.zeros(len(g)), lash]), f, into=solid)


# a dark rim, where the skin meets the eye
for e in EYES:
    a, t = np.arange(40) / 40 * 2 * np.pi, np.linspace(0.3, 1.9, 320)
    way = np.stack([np.sin(t)[None] * np.cos(a)[:, None], np.sin(t)[None] * np.sin(a)[:, None], np.repeat(np.cos(t)[None], 40, 0)], -1)
    under = head_shape((e + way * (EYE_R + 0.004)).reshape(-1, 3)).reshape(40, -1) < 0
    edge = nd.gaussian_filter1d(t[np.where(under.any(1), under.argmax(1), 319)], 1.6, mode="wrap") - 0.02
    c = e + np.stack([np.sin(edge) * np.cos(a), np.sin(edge) * np.sin(a), np.cos(edge)], -1) * (EYE_R + 0.002)
    along = unit(np.roll(c, -1, 0) - np.roll(c, 1, 0))
    off = unit(c - e)
    side = np.cross(along, off)
    q = np.concatenate([c + (off * np.cos(k) + side * np.sin(k)) * 0.0135 for k in np.arange(8) / 8 * 2 * np.pi])
    nn = np.concatenate([off * np.cos(k) + side * np.sin(k) for k in np.arange(8) / 8 * 2 * np.pi])
    f = np.array([[k * 40 + s, k * 40 + (s + 1) % 40, (k + 1) % 8 * 40 + (s + 1) % 40] for k in range(8) for s in range(40)] + [[k * 40 + s, (k + 1) % 8 * 40 + (s + 1) % 40, (k + 1) % 8 * 40 + s] for k in range(8) for s in range(40)])
    if (np.cross(q[f[:, 1]] - q[f[:, 0]], q[f[:, 2]] - q[f[:, 0]]) * nn[f[:, 0]]).sum() < 0:
        f = f[:, ::-1]
    add(q, nn, PATCH["rim"], bones(len(q), head=1), (UNDER, 0, 0), f, into=loose)
    # and a strip under the fur, which ends unevenly there and would show the eye behind it
    wide = np.linspace(-0.02, 0.34, 5)
    q = np.concatenate([np.stack([np.sin(edge + k) * np.cos(a), np.sin(edge + k) * np.sin(a), np.cos(edge + k)], -1) for k in wide])
    f = np.array([[k * 40 + s, (k + 1) * 40 + s, (k + 1) * 40 + (s + 1) % 40] for k in range(4) for s in range(40)] + [[k * 40 + s, (k + 1) * 40 + (s + 1) % 40, k * 40 + (s + 1) % 40] for k in range(4) for s in range(40)])
    add(q * (EYE_R + 0.0078) + e, q, PATCH["rim"], bones(len(q), head=1), (UNDER, 0, 0), f, into=loose)


def spike(a, tip, r, bend=A(0, 0, 0), sides=8, rings=5, flat=1.0):
    """A pointed thing: a tooth or a claw."""
    way = tip - a
    x = unit(np.cross(way, A(0.31, 0.2, 0.93)))
    y = unit(np.cross(way, x))
    q = []
    for k in range(rings):
        t = k / (rings - 1)
        c = a + way * t + bend * np.sin(t * np.pi / 2) * t
        rr = r * (1 - t) ** 0.75 + 0.0006
        q += [c + (x * np.cos(s) + y * np.sin(s) * flat) * rr for s in np.arange(sides) / sides * 2 * np.pi]
    f = []
    for k in range(rings - 1):
        for s in range(sides):
            m, n2 = k * sides + s, k * sides + (s + 1) % sides
            f += [[m, n2, n2 + sides], [m, n2 + sides, m + sides]]
    q, f = np.array(q), np.array(f)
    nn = normals(q, f)
    if ((q - np.repeat([a + way * k / (rings - 1) for k in range(rings)], sides, 0)) * nn).sum() < 0:
        f, nn = f[:, ::-1], -nn
    return q, nn, f, np.repeat(np.linspace(0, 1, rings), sides)


def front(x, y):
    """How far forward the face comes there."""
    z = np.linspace(0, 0.5, 400)
    return z[(head_shape(np.column_stack([np.full(400, x), np.full(400, y), z])) < 0).nonzero()[0].max()]


for top in (True, False):
    for row in (0, 1):  # two rows: that is the joke
        xs = np.linspace(-0.2, 0.2, 17 if top else 16) * (1 - row * 0.24)
        for i, x in enumerate(xs):
            y, k = line_y(x), 1 - (abs(x) / 0.26) ** 2
            z = front(x, y) - 0.034 - row * 0.05
            fang = 1.55 if row == 0 and abs(abs(x) - 0.1) < 0.014 else 1.0
            long = (0.066 if row == 0 else 0.05) * (0.55 + 0.45 * k) * fang * rng.uniform(0.85, 1.12)
            s = 1 if top else -1
            a = A(x, y + s * (0.046 * k + 0.012), z)
            tip = A(x * 0.98 + rng.normal(0, 0.003), a[1] - s * long, z + 0.006 - row * 0.012)
            q, nn, f, t = spike(a, tip, 0.0112 * (1.25 if fang > 1 else 1), bend=A(0, 0, -0.008))
            add(q, nn, PATCH["claw"], bones(len(q), **({"head": 1} if top else {"jaw": drop(x), "head": 1 - drop(x)})), np.column_stack([np.full(len(q), TOOTH), np.zeros(len(q)), 1 - t]), f, into=solid)
q, f = globe(1, 0.001, np.pi - 0.001, 16, 22)
t = q * [0.105, 0.02, 0.15]
t[:, 1] += -0.012 * np.cos(q[:, 0] * 3) - 0.02 * q[:, 2] ** 2
t += [0, MOUTH_Y - 0.03, 0.15]
add(t, normals(t, f), PATCH["lid"], bones(len(t), jaw=1), np.column_stack([np.full(len(t), TONGUE), np.zeros(len(t)), np.clip((0.26 - t[:, 2]) / 0.3, 0, 1)]), f, into=solid)

# From here on nothing closes up the body: claws, collar, whiskers and tufts.
for n in "LR":
    s = 1 if n == "L" else -1
    for i, d in enumerate(HANDS[n]):
        w = unit(d[3] - d[2])
        q, nn, f, _ = spike(d[3] - w * 0.004, d[3] + w * 0.05, 0.0098, bend=A(-0.016 * s, -0.012, 0.004), sides=7)
        add(q, nn, PATCH["claw"], bones(len(q), **{f"{FINGERS[i]}3{n}": 1}), (UNDER, 0, 0), f, into=loose)
    for t in (-1, 0, 1):
        a = A((0.145 + t * 0.044) * s, -0.915, 0.182 - abs(t) * 0.014)
        q, nn, f, _ = spike(a, a + A(t * 0.006 * s, -0.014, 0.046), 0.011, bend=A(0, -0.014, 0), sides=7)
        add(q, nn, PATCH["claw"], bones(len(q), **{"foot" + n: 1}), (UNDER, 0, 0), f, into=loose)


def ring_(c, rx, rz, h, thick, seg_=48, lean=0.0):
    g, k = np.arange(seg_) / seg_ * 2 * np.pi, [(-1, 0), (-0.8, 1), (0.8, 1), (1, 0)]
    q = np.array([[np.sin(a) * (rx + thick * o), h * v + lean * np.cos(a), np.cos(a) * (rz + thick * o)] for v, o in k for a in g]) + c
    f = [[m * seg_ + s, m * seg_ + (s + 1) % seg_, (m + 1) * seg_ + (s + 1) % seg_] for m in range(3) for s in range(seg_)]
    f += [[m * seg_ + s, (m + 1) * seg_ + (s + 1) % seg_, (m + 1) * seg_ + s] for m in range(3) for s in range(seg_)]
    f = np.array(f)
    nn = normals(q, f)
    if (nn[seg_ : 2 * seg_] * (q[seg_ : 2 * seg_] - c)).sum() < 0:
        f, nn = f[:, ::-1], -nn
    return q, nn, f


neck = A(0, 0.035, 0.005)
q, nn, f = ring_(neck, 0.176, 0.153, 0.024, 0.014, lean=-0.02)
add(q, nn, PATCH["strap"], bones(len(q), neck=0.6, chest=0.4), (UNDER, 0, 0), f, into=loose)
for a in np.arange(13) / 13 * 2 * np.pi:
    if abs(np.sin(a / 2)) < 0.2:
        continue
    c = neck + A(np.sin(a) * 0.186, -0.02 * np.cos(a), np.cos(a) * 0.163)
    q, nn, f, _ = spike(c, c + A(np.sin(a), 0, np.cos(a)) * 0.05, 0.015)
    add(q, nn, PATCH["iron"], bones(len(q), neck=0.6, chest=0.4), (UNDER, 0, 0), f, into=loose)
q, f = globe(0.036, 0.001, np.pi - 0.001, 14, 20)
q = q * [1, 1, 1] + [0, -0.035, 0.196]
add(q, unit(q - [0, -0.035, 0.196]), PATCH["brass"], bones(len(q), neck=0.6, chest=0.4), (UNDER, 0, 0), f, into=loose)

# Fur that stands out from the body, in tufts.
c = P[F]
area = np.linalg.norm(np.cross(c[:, 1] - c[:, 0], c[:, 2] - c[:, 0]), axis=1) * ~lined
TUFTS = 2500
f = rng.choice(len(F), TUFTS * 2, p=area / area.sum())
b = rng.dirichlet((1, 1, 1), len(f))
root, rn = (c[f] * b[..., None]).sum(1), unit((N[F[f]] * b[..., None]).sum(1))
_, k = paint(root, rn)
e = np.min([np.linalg.norm(root - q, axis=1) for q in EYES], 0)
x, y, z = np.abs(root[:, 0]), root[:, 1], root[:, 2]
ok = (k == FUR) & (e > 0.135) & ~((np.abs(y - line_y(root[:, 0])) < 0.03) & (z > 0.05) & (x < 0.28)) & (y > -0.86) & ~((x > 0.41) & (y < -0.3))
ok &= ~((z > 0.27) & (x < 0.09) & (y > 0.25) & (y < 0.42)) & ~((np.abs(y - 0.035) < 0.04) & (x < 0.2) & (np.abs(z) < 0.2))
root, rn, f = root[ok][:TUFTS], rn[ok][:TUFTS], f[ok][:TUFTS]
x, y, z = np.abs(root[:, 0]), root[:, 1], root[:, 2]
long = np.full(len(root), 0.034)
long = np.where((x > 0.27) & (y > 0.12) & (y < 0.45), 0.075, long)  # cheeks
long = np.where((y > 0.6) & (x < 0.13) & (z > -0.1), 0.07, long)  # a quiff
long = np.where((z > 0.05) & (y < 0.02) & (y > -0.24), 0.062, long)  # chest
long = np.where((z < -0.25) & (y < 0.2), 0.1, long)  # tail
long = np.where((y > 0.7) & (ear_shape(root) < 0.015), 0.045, long)
long = np.where((z > 0.22) & (y > 0.12) & (y < 0.6), 0.022, long)  # short on the face
long *= rng.uniform(0.7, 1.25, len(root))
way = flow(root, rn)
way = unit(way * 0.8 + rn * rng.uniform(0.3, 0.62, len(root))[:, None])
side = unit(np.cross(way, rn))
long *= 1.12
fat = long * 0.1 + 0.0032
mid = root + way * long[:, None] * 0.5
tip = root + unit(way + A(0, -0.35, 0))[:] * long[:, None]
low = root - rn * 0.004
q = np.stack([low - side * fat[:, None], low + side * fat[:, None], low + rn * fat[:, None], mid - side * fat[:, None] * 0.7, mid + side * fat[:, None] * 0.7, mid + rn * fat[:, None] * 0.6, tip], 1)
nn = unit(np.stack([rn - side * 0.7, rn + side * 0.7, rn, rn - side * 0.6, rn + side * 0.6, rn, rn + way * 0.3], 1))
one = np.array([[0, 2, 5], [0, 5, 3], [2, 1, 4], [2, 4, 5], [1, 0, 3], [1, 3, 4], [3, 5, 6], [5, 4, 6], [4, 3, 6]])
few = np.array([[0, 2, 6], [2, 1, 6], [1, 0, 6]])
# each from where its triangle is on the texture
flat = {}
_, corner = cKDTree(P[vmap]).query(root)
w = V[np.array(vmap)[corner]]
base_ = np.arange(len(root))[:, None, None] * 7
t = one[None] + base_
nt = np.cross(q.reshape(-1, 3)[t[:, 0, 1]] - q.reshape(-1, 3)[t[:, 0, 0]], q.reshape(-1, 3)[t[:, 0, 2]] - q.reshape(-1, 3)[t[:, 0, 0]])
if (nt * (rn - side)).sum() < 0:
    one, few = one[:, ::-1], few[:, ::-1]
far = few[None] + base_
at_, by = hang(root)
r7 = lambda a: np.repeat(a, 7, 0)
add(q.reshape(-1, 3), nn.reshape(-1, 3), r7(uv[corner]), r7(w), (SKIN, 0, 0), one[None] + base_, r7(at_), r7(by), loose, far)

mesh = {k: np.concatenate(v) for k, v in out.items()}
near_, far_ = (np.concatenate([*a, *b]).astype(np.uint32) for a, b in ((solid, loose), (solid_far, loose_far)))
used = np.unique(np.concatenate([near_, far_]))  # simplifying left points that nothing needs
moved = np.zeros(len(mesh["P"]), np.uint32)
moved[used] = np.arange(len(used))
mesh, near_, far_ = {k: v[used] for k, v in mesh.items()}, moved[near_], moved[far_]
print("ALL", len(mesh["P"]), "points", len(near_), "and", len(far_), "triangles")

# Write it down.
views, accessors, packed = [], [], bytearray()


def put(data, **more):
    packed.extend(b"\0" * (-len(packed) % 4))
    views.append({"buffer": 0, "byteOffset": len(packed), "byteLength": len(data), **more})
    packed.extend(data)
    return len(views) - 1


def store(a, kind, target=None, **more):
    code = {np.uint8: 5121, np.uint32: 5125, np.float32: 5126, np.int8: 5120, np.uint16: 5123}[a.dtype.type]
    v = put(np.ascontiguousarray(a).tobytes(), **({"target": target} if target else {}))
    accessors.append({"bufferView": v, "componentType": code, "count": a.size if kind == "SCALAR" else len(a), "type": kind, **more})
    return len(accessors) - 1


w = mesh["V"].copy()
order = np.argsort(-w, axis=1)[:, :4]
share = np.take_along_axis(w, order, 1)
share /= share.sum(1, keepdims=True)
order[share < 1e-4] = 0
f32 = lambda a: a.astype(np.float32)
pf = f32(mesh["P"])
attributes = {
    "POSITION": store(pf, "VEC3", 34962, min=pf.min(0).tolist(), max=pf.max(0).tolist()),
    "NORMAL": store(f32(mesh["N"]), "VEC3", 34962),
    "TEXCOORD_0": store(f32(mesh["UV"]), "VEC2", 34962),
    "JOINTS_0": store(order.astype(np.uint8), "VEC4", 34962),
    "WEIGHTS_0": store(f32(share), "VEC4", 34962),
    "_SHADE": store(np.ones((len(pf), 1), np.float32), "SCALAR", 34962),
    "_PART": store(f32(mesh["PART"]), "VEC3", 34962),
    "_LOOSEAT": store(mesh["AT"].astype(np.uint8), "VEC4", 34962),
    "_LOOSEBY": store(np.round(mesh["BY"] * 255).astype(np.uint8), "VEC4", 34962, normalized=True),
}
prims = [store(a.ravel(), "SCALAR", 34963) for a in (near_, far_)]
binds = np.tile(np.eye(4, dtype=np.float32), (70, 1, 1))
binds[:, 3, :3] = [-q for _, q in S]
bind = store(binds.reshape(-1, 16), "MAT4")
images = []
for k in ("normal", "base", "orm", "kind"):
    b = io.BytesIO()
    im = Image.fromarray((np.clip(maps[k], 0, 1) * 255 + 0.5).astype(np.uint8))
    im.save(b, "JPEG", quality={"kind": 85, "orm": 85}.get(k, 86), subsampling=0)
    images.append({"bufferView": put(b.getvalue()), "mimeType": "image/jpeg"})
tips = {n: [np.round(d[3], 5).tolist() for d in HANDS[n]] for n in "LR"}
fighter = {
    "eyes": [{"colour": "#e08a12", "size": 0.33}] * 2, "shut": [float(OPEN_TOP - OPEN_LOW)] * 2, "brow": 0.6, "chin": 0.09,
    "mouth": [0, MOUTH_Y, HALF, -CURVE], "tips": tips, "fur": [0, 0.36, 0.42, 0.12], "gape": 46, "ajar": 4.6,
}
cloth = {"solid": [sum(map(len, solid)) * 3, sum(map(len, solid_far)) * 3], "chains": chains}
nodes = [{"name": a, "translation": q.tolist()} for a, q in S]
nodes += [{"name": "body", "mesh": 0, "skin": 0, "extras": {"fighter": json.dumps(fighter), "cloth": json.dumps(cloth)}}, {"name": "far", "mesh": 1, "skin": 0}]
packed.extend(b"\0" * (-len(packed) % 4))
tex = lambda i: {"index": i}
gltf = {
    "asset": {"version": "2.0", "generator": "tools/build-nibbles.py"}, "scene": 0, "scenes": [{"nodes": list(range(72))}], "nodes": nodes,
    "meshes": [{"name": m, "primitives": [{"attributes": attributes, "indices": i, "material": 0}]} for m, i in zip(("body", "far"), prims)],
    "materials": [{"name": "nibbles", "normalTexture": tex(0), "pbrMetallicRoughness": {"baseColorTexture": tex(1), "metallicRoughnessTexture": tex(2)}, "emissiveTexture": tex(3), "emissiveFactor": [1, 1, 1]}],
    "textures": [{"sampler": 0, "source": i} for i in range(4)], "samplers": [{"magFilter": 9729, "minFilter": 9987}], "images": images,
    "skins": [{"joints": list(range(70)), "inverseBindMatrices": bind}], "accessors": accessors, "bufferViews": views, "buffers": [{"byteLength": len(packed)}],
}
text = json.dumps(gltf, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
with open(OUT, "wb") as f:
    f.write(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(text) + len(packed), len(text), b"JSON") + text)
    f.write(struct.pack("<I4s", len(packed), b"BIN\0") + packed)
print("WROTE", OUT, (28 + len(text) + len(packed)) >> 10, "kB")
if CHECK:
    Image.fromarray((np.clip(np.hstack([maps["base"], maps["normal"]]), 0, 1) * 255).astype(np.uint8)).resize((2048, 1024)).save(CHECK)
