"""Last step of preparing a 3D fighter: let the hair and clothes come loose, so that the game can swing them.

    python tools/loosen.py painted.glb models/nova.cloth.json models/nova.glb

Needs numpy, scipy and pillow. The .json says what hangs loose, and docs/adding-a-fighter.md explains it. Run it on a model
straight from tools/paint-surface.py, and keep that one: a loosened model can't be loosened again.

There are three kinds of loose part. A `shell` is cut free along its hem and gets a lining, with a body under it. A `soft` part
stays joined to what is around it and only sways. A `cord` is made anew, hanging free, and the one painted on the
clothes is wiped away. The game moves chains of joints (src/cloth.ts), and every loose point follows up to four of them.
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image
from scipy import sparse
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

SRC, RULES, OUT = sys.argv[1:4]
UNDER, LINING = 7, 8  # what src/puppet.ts calls them

raw = open(SRC, "rb").read()
size = struct.unpack("<I", raw[12:16])[0]
gltf = json.loads(raw[20 : 20 + size])
blob = bytearray(raw[28 + size : 28 + size + struct.unpack("<I", raw[20 + size : 24 + size])[0]])
body = next((n for n in gltf["nodes"] if "mesh" in n and "fighter" in {**n.get("extras", {}), **gltf["meshes"][n["mesh"]].get("extras", {})}), None)
if not body or len(gltf["meshes"]) != 2:
    sys.exit(f"{SRC} has no lighter version yet: run tools/paint-surface.py first")
extras = body["extras"] if "fighter" in body.get("extras", {}) else gltf["meshes"][body["mesh"]]["extras"]
if "cloth" in extras:
    sys.exit(f"{SRC} is loose already: start from the file that tools/paint-surface.py made")
near, light = (gltf["meshes"][i]["primitives"][0] for i in (0, 1))
KIND = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}


def numbers(i):
    a = gltf["accessors"][i]
    v = gltf["bufferViews"][a["bufferView"]]
    at = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    n = a["count"] * WIDE[a["type"]]
    return np.frombuffer(bytes(blob[at : at + n * np.dtype(KIND[a["componentType"]]).itemsize]), KIND[a["componentType"]]).reshape(-1, WIDE[a["type"]])


mesh = {k: numbers(i) for k, i in near["attributes"].items()}
P, N, UV = (mesh[k].astype(float) for k in ("POSITION", "NORMAL", "TEXCOORD_0"))
F, FAR = (numbers(p["indices"]).reshape(-1, 3).astype(int) for p in (near, light))
JOINTS, WEIGHTS, PART = mesh["JOINTS_0"], mesh["WEIGHTS_0"], mesh["_PART"]
material = gltf["materials"][near["material"]]
pbr = material["pbrMetallicRoughness"]
slots = {"base": pbr["baseColorTexture"], "normal": material["normalTexture"], "orm": pbr["metallicRoughnessTexture"], "kind": material["emissiveTexture"]}
source = {k: gltf["images"][gltf["textures"][s["index"]]["source"]] for k, s in slots.items()}


def picture(k):
    v = gltf["bufferViews"][source[k]["bufferView"]]
    at = v.get("byteOffset", 0)
    return np.array(Image.open(io.BytesIO(bytes(blob[at : at + v["byteLength"]]))).convert("RGB"))


pictures = {k: picture(k) for k in slots}
S = len(pictures["base"])
texel = lambda uv, k="base": pictures[k][np.clip((uv[:, 1] * S).astype(int), 0, S - 1), np.clip((uv[:, 0] * S).astype(int), 0, S - 1)]
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def lab(c):
    c = np.asarray(c, float) / 255
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    c = c @ np.array([[0.4124, 0.2126, 0.0193], [0.3576, 0.7152, 0.1192], [0.1805, 0.0722, 0.9505]]) / [0.9505, 1, 1.089]
    f = np.where(c > 0.008856, np.cbrt(c), 7.787 * c + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


hexes = lambda list_: lab([[int(c[i : i + 2], 16) for i in (1, 3, 5)] for c in list_])

# Points that are in the same place, on two pieces of the texture, count as one.
_, same = np.unique(np.round(P, 6), axis=0, return_inverse=True)
same = same.ravel()
skin = PART[F[:, 0], 0] < 0.5
W = same[F]
count = len(P)
rows = np.concatenate([W[:, [0, 1]], W[:, [1, 2]], W[:, [2, 0]]])
sides, who = np.unique(np.sort(rows, 1), axis=0, return_inverse=True)
order = np.argsort(who.ravel(), kind="stable")
two = np.flatnonzero(np.diff(who.ravel()[order]) == 0)
pairs = np.column_stack([order[two], order[two + 1]]) % len(F)
beside = sparse.coo_matrix((np.ones(len(pairs) * 2), (np.r_[pairs[:, 0], pairs[:, 1]], np.r_[pairs[:, 1], pairs[:, 0]])), (len(F), len(F))).tocsr()
joined = sparse.coo_matrix((np.ones(len(sides) * 2), (np.r_[sides[:, 0], sides[:, 1]], np.r_[sides[:, 1], sides[:, 0]])), (same.max() + 1,) * 2).tocsr()
joined.data[:] = 1
joined = sparse.diags(1 / np.maximum(np.asarray(joined.sum(1)).ravel(), 1)) @ joined
middle = P[F].mean(1)

# What the skeleton and the game need to know about each chain, and which chains each point follows.
chains, joints = [], 0
AT, BY = np.zeros((count, 4), int), np.zeros((count, 4))
extra = {k: [] for k in mesh}
extra_at, extra_by, extra_near, extra_far = [], [], [], []
grown = count
split = [None, None]


def grow(copy, at, by, **changes):
    """New points like old ones, except for what is given. Returns where they start."""
    global grown
    for k in mesh:
        extra[k].append(np.asarray(changes.get(k, mesh[k][copy]), mesh[k].dtype))
    extra_at.append(at)
    extra_by.append(by)
    grown += len(copy)
    return grown - len(copy)


def patch(point):
    """A spot on the texture, found by a place on the body, to colour something with."""
    ok = np.flatnonzero(skin)
    return UV[F[ok[np.linalg.norm(middle[ok] - point, axis=1).argmin()]]].mean(0)


def on_front(path, turn):
    """Places seen from the front, given as x and y, on the surface there."""
    path = np.array(path, float) * turn[:2]
    long = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    fine = np.linspace(0, long[-1], max(2, int(long[-1] / 0.012)))
    out = []
    for x, y in np.column_stack([np.interp(fine, long, path[:, i]) for i in (0, 1)]):
        close = np.flatnonzero((PART[:, 0] < 0.5) & (np.hypot(P[:, 0] - x, P[:, 1] - y) < 0.01))
        out.append([x, y, P[close, 2].max()])
    out = np.array(out)
    for _ in range(4):
        out[1:-1, 2] = np.maximum(out[1:-1, 2], (out[:-2, 2] + out[2:, 2]) / 2)
    return out


def wipe(path, r, gap):
    """Paint over something thin along a path with the cloth on both sides of it, and take its thickness away."""
    path = np.array(path, float)
    line = np.concatenate([np.linspace(a, b, 12) for a, b in zip(path, path[1:])])
    tree = cKDTree(line)
    zone = np.flatnonzero(skin & (tree.query(middle)[0] < r + gap * 2.2))
    places, spots = [], []
    for f in zone:
        t = UV[F[f]] * S - 0.5
        lo, hi = np.floor(t.min(0) - 1).astype(int), np.ceil(t.max(0) + 1).astype(int)
        x, y = np.meshgrid(np.arange(lo[0], hi[0] + 1), np.arange(lo[1], hi[1] + 1))
        q = np.column_stack([x.ravel(), y.ravel()])
        way = np.array([t[1] - t[0], t[2] - t[0]])
        if abs(np.linalg.det(way)) < 1e-6:
            continue
        uv = (q - t[0]) @ np.linalg.inv(way)
        inside = (uv > -0.3).all(1) & (uv.sum(1) < 1.3)
        a = P[F[f]]
        places.append(q[inside])
        spots.append(a[0] + uv[inside] @ np.array([a[1] - a[0], a[2] - a[0]]))
    places, spots = np.concatenate(places), np.concatenate(spots)
    _, one = np.unique(places, axis=0, return_index=True)
    places, spots = np.clip(places[one], 0, S - 1), spots[one]
    far, which = tree.query(spots)
    side = np.sign(spots[:, 0] - line[which, 0])
    bad, good = far < r, far > r * 1.1
    clean = cKDTree(spots[good])
    fade = np.clip(0.5 + (spots[bad, 0] - line[which[bad], 0]) / (2 * r), 0, 1)[:, None]
    fill = {k: 0 for k in pictures}
    for s, share in ((-1, 1 - fade), (1, fade)):
        want = spots[bad] * [0, 1, 1] + np.column_stack([line[which[bad], 0] + s * (r + gap) + (spots[bad, 0] - line[which[bad], 0]) * 0.8, *np.zeros((2, bad.sum()))])
        src = places[good][clean.query(want)[1]]
        for k in pictures:
            fill[k] = fill[k] + pictures[k][src[:, 1], src[:, 0]] * share
    for k in pictures:
        pictures[k][places[bad][:, 1], places[bad][:, 0]] = np.clip(fill[k] + 0.5, 0, 255).astype(np.uint8)
    # the ridge goes too
    far, which = tree.query(P)
    front = (PART[:, 0] < 0.5) & (abs(P[:, 0] - line[which, 0]) < 0.1) & (P[:, 2] > line[which, 2] - 0.05)
    calm = front & (far > r) & (far < r + gap * 2)
    ridge = np.flatnonzero(front & (far < r))
    tree = cKDTree(P[calm][:, :2])
    apart, close = tree.query(P[ridge][:, :2], 24)
    w = 1 / (apart + 0.004) ** 2
    P[ridge, 2] = np.minimum(P[ridge, 2], (P[calm][close, 2] * w).sum(1) / w.sum(1))
    print("  wiped", int(bad.sum()), "texels,", len(ridge), "points")


def frame(axis):
    a, b = np.array(axis, float)
    w = unit(b - a)
    front = np.array([0, 0, 1.0]) if abs(w[2]) < 0.8 else np.array([0, 1.0, 0])
    u = unit(front - w * (front @ w))
    return a, w, u, np.cross(u, w), np.linalg.norm(b - a)


def bone_named(name):
    return next(i for i, n in enumerate(gltf["skins"][0]["joints"]) if gltf["nodes"][n]["name"] == name)


def chain(part, line, out, bones, beside=None):
    """Note down a chain of joints. Returns the number of its first link."""
    global joints
    first = joints
    chains.append({
        "part": part["name"],
        "at": np.round(line, 5).tolist(),
        "out": np.round(out, 4).tolist(),
        "bones": bones,
        **({} if beside is None else {"beside": beside}),
        **({"behind": bone_named(part["behind"])} if "behind" in part else {}),
        **{k: part[k] for k in ("stiff", "drag", "limit", "slack", "weight") if k in part},
    })
    joints += len(line) - 1
    return first


def held_by(at, among):
    """The bones that move a place on the body, and by how much."""
    apart = np.linalg.norm(P[among] - at, axis=1)
    some = among[np.argsort(apart)[:60]]
    total = np.zeros(int(JOINTS.max()) + 1)
    np.add.at(total, JOINTS[some].ravel().astype(int), WEIGHTS[some].ravel())
    top = np.argsort(-total)[:4]
    top = top[total[top] > total.sum() * 0.02]
    return [[int(b), round(float(total[b] / total[top].sum()), 4)] for b in top]


def region(part, box):
    """Triangles that belong to a part, and those that have any of its colour."""
    ok, some_of_it = skin.copy(), np.zeros(len(F), bool)
    if "group" in part:
        ok &= group_of == part["group"]
    for i, k in enumerate(("side", "up", "front")):
        lo, hi = box.get(k, (-9, 9))
        ok &= (middle[:, i] >= lo) & (middle[:, i] <= hi)
    if "cloth" in part:
        t = UV[F]
        want, no = hexes(part["cloth"]), hexes(part["not"])
        votes = 0
        for w in ((1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4)):
            look = lab(texel(np.tensordot(t, np.array(w) / sum(w), (1, 0))))
            far = lambda list_: (((look[:, None] - list_) ** 2) * [0.35, 1, 1]).sum(-1).min(1)
            votes = votes + (far(want) < far(no))
        mine, some_of_it = (votes / 4).astype(float), votes > 0
        for _ in range(6):
            mine = 0.4 * mine + 0.6 * (beside @ mine) / np.maximum(np.asarray(beside.sum(1)).ravel(), 1)
        inside = ok & (mine > 0.5)
    else:
        inside = ok
    # no scraps, and no holes such as buttons
    some = np.flatnonzero(inside)
    piece = connected_components(beside[some][:, some])[1]
    big = np.bincount(piece)
    inside[some[big[piece] < max(100, big.max() * 0.2)]] = False
    some = np.flatnonzero(~inside & skin)
    piece = connected_components(beside[some][:, some])[1]
    out = np.bincount(piece, ~ok[some]) > 0
    inside[some[(np.bincount(piece)[piece] < 400) & ~out[piece]]] = True
    return inside, some_of_it


def loose(part, flip):
    """A part of the body that swings: `shell` or `soft`."""
    global split
    turn = np.array([-1 if flip else 1, 1, 1])
    box = dict(part.get("box", {}))
    if flip and "side" in box:
        box["side"] = [-box["side"][1], -box["side"][0]]
    a, w, u, v, long = frame(np.array(part["axis"]) * turn)
    mine, coloured = region(part, box)
    along = lambda p: ((p - a) @ w) / long
    around = lambda p: np.degrees(np.arctan2((p - a) @ v, (p - a) @ u)) * (-1 if flip else 1)
    if part["kind"] == "shell":
        mine &= along(middle) > -0.04
    if "hem" in part:
        low = np.array(part["hem"])
        mine &= middle[:, 1] > np.interp(around(middle), low[:, 0], low[:, 1], period=360)
    if "crease" in part:
        # cloth of the same colour goes on below it, but the underside of a hem faces down
        lo, hi = part["crease"]
        n = unit(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]))
        lip = np.flatnonzero(mine & (n @ w > 0.55) & (middle[:, 1] > lo) & (middle[:, 1] < hi))
        g, bins = around(middle), np.arange(-180, 180, 10)
        hem = np.array([np.median(q) if len(q := middle[lip[abs((g[lip] - b + 180) % 360 - 180) < 9], 1]) else np.nan for b in bins])
        hem = np.interp(bins, bins[~np.isnan(hem)], hem[~np.isnan(hem)], period=360)
        hem = np.median([np.roll(hem, k) for k in (-1, 0, 1)], 0)
        if "drawn" in part:
            # between these angles, `hem` says exactly where it is
            hem = np.where((abs(bins) >= part["drawn"][0]) & (abs(bins) <= part["drawn"][1]), -9, hem)
        mine &= middle[:, 1] > np.interp(g, bins, hem, period=360) - part.get("under_hem", 0.004)
    verts = np.unique(F[mine])
    angles = np.array(part.get("columns", [0]), float)
    closed = part.get("closed", False)
    t, turned = along(P[verts]), around(P[verts])
    reach = np.linalg.norm(np.cross(P[verts] - a, w), axis=1)
    # how far down each column goes
    wide = part.get("bin", 360 / max(len(angles), 6) / 2)
    ends = []
    for g in angles:
        near_ = (abs((turned - g + 180) % 360 - 180) < wide) if len(angles) > 1 else np.ones(len(verts), bool)
        ends.append(np.percentile(t[near_], 99) if near_.any() else 1.0)
    links = part.get("links", 2)
    first, start = [], len(chains)
    for i, (g, end) in enumerate(zip(angles, ends)):
        # the next one round, to which cloth joins it
        other = start + (i + 1) % len(angles) if len(angles) > 1 and (closed or i + 1 < len(angles)) else None
        line = []
        for k in np.linspace(0, 1, links + 1):
            where = (abs(t - k * end) < 0.12) & ((abs((turned - g + 180) % 360 - 180) < wide) if len(angles) > 1 else True)
            r = np.percentile(reach[where], 80) if where.any() and len(angles) > 1 else 0
            spin = np.radians(g * (-1 if flip else 1))
            out = u * np.cos(spin) + v * np.sin(spin)
            line.append(a + w * k * end * long + out * r)
            if len(angles) == 1 and where.any():
                line[-1] = P[verts[where]].mean(0)
        first.append(chain(part, line, out if len(angles) > 1 else np.array(part.get("out", [0, 0, 0])) * turn, held_by(line[0], verts), other))
    # which two columns a point is between
    if len(angles) == 1:
        one, two_, mix = (np.zeros(len(verts), int),) * 2 + (np.zeros(len(verts)),)
    else:
        ring = np.r_[angles, angles[0] + 360] if closed else angles
        g = (turned - angles[0]) % 360 + angles[0]
        if not closed:
            # what is beyond the ends goes along with the nearest one
            over = g > ring[-1]
            g = np.where(over & (g - ring[-1] > angles[0] + 360 - g), ring[0], np.minimum(g, ring[-1]))
        one = np.clip(np.searchsorted(ring, g, "right") - 1, 0, len(ring) - 2)
        mix = smooth(0, 1, (g - ring[one]) / (ring[one + 1] - ring[one]))
        two_ = (one + 1) % len(angles)
    ends, first = np.array(ends), np.array(first)
    down = np.clip(t / (ends[one] * (1 - mix) + ends[two_] * mix), 0, 1)
    much = smooth(0, part.get("free", 0.3), down)
    # the edge of the part that has to stay joined to the rest
    outer = np.unique(W[mine])
    edge = outer[np.isin(outer, np.unique(W[~mine & skin]))]
    whose = np.isin(same[verts], edge)
    if part["kind"] == "soft":
        spots = np.unique(np.round(P[verts[whose]], 6), axis=0)
        if len(spots):
            much *= smooth(0, part.get("fade", 0.02), cKDTree(spots).query(P[verts])[0])
        full = np.zeros(same.max() + 1)
        full[same[verts]] = much
        for _ in range(4):
            full = np.where(np.isin(np.arange(len(full)), edge), 0, 0.5 * full + 0.5 * (joined @ full))
        inside_ = np.zeros(len(full), bool)
        inside_[same[verts]] = True
        much = np.where(inside_[same[verts]], full[same[verts]], 0)
    elif closed and (whose & (down < 0.5)).any():
        # it goes all the way round, so only its hem is free, and its upper edge holds on to the rest
        much *= smooth(0, part.get("fade", 0.03), cKDTree(P[verts[whose & (down < 0.5)]]).query(P[verts])[0])
    much *= part.get("much", 1)
    # which links: each takes over from the one before around the joint between them
    k = down * links
    low = np.clip(np.floor(k - 0.5), 0, links - 1).astype(int)
    high = np.minimum(low + 1, links - 1)
    over = np.where(k < 0.5, 0, smooth(0, 1, np.clip(k - 0.5 - low, 0, 1)))
    at = np.column_stack([first[one] + low, first[one] + high, first[two_] + low, first[two_] + high])
    by = np.column_stack([(1 - mix) * (1 - over), (1 - mix) * over, mix * (1 - over), mix * over]) * much[:, None]
    print(f"  {part['name']}: {int(mine.sum())} triangles, {len(verts)} points, columns end at", np.round(ends * long, 3).tolist(), "of", round(float(long), 3))
    if part["kind"] == "soft":
        AT[verts], BY[verts] = at, by
        return
    # A shell. Its edge follows single triangles, so even that out first.
    rim = np.isin(sides, edge).all(1) & (np.bincount(who.ravel(), np.tile(mine, 3), len(sides)) == 1)
    line = sides[rim]
    n = same.max() + 1
    spot = np.zeros((n, 3))
    spot[same] = P
    was = spot.copy()
    next_ = sparse.coo_matrix((np.ones(len(line) * 2), (np.r_[line[:, 0], line[:, 1]], np.r_[line[:, 1], line[:, 0]])), (n, n)).tocsr()
    ways = np.asarray(next_.sum(1)).ravel()
    free = np.zeros(n)
    free[same[verts]] = much > 0.02
    moves = (ways == 2) & (free > 0)
    for _ in range(part.get("even", 14)):
        spot[moves] = 0.5 * spot[moves] + 0.5 * (next_ @ spot)[moves] / 2
    step = spot - was
    far = np.linalg.norm(step, axis=1)
    P[:] = P + (step * np.minimum(1, 0.014 / np.maximum(far, 1e-9))[:, None])[same]
    mesh["POSITION"] = P.astype(np.float32)
    # Whatever is around it keeps points of its own.
    _, nearest = cKDTree(middle).query(P[FAR].mean(1))
    in_shell = np.zeros(count, bool)
    in_shell[verts] = True
    mine_far = mine[nearest] & in_shell[FAR].all(1)
    place = np.full(count, -1)
    place[verts] = np.arange(len(verts))
    swings = np.zeros(count, bool)
    swings[verts[much > 1e-4]] = True
    others = [split[0][~mine], split[1][~mine_far]]
    shared = np.unique(np.concatenate([o[(o < count) & swings[np.minimum(o, count - 1)]] for o in others]))
    still = np.zeros((len(shared), 4))
    start = grow(shared, still.astype(int), still)
    to = np.arange(count)
    to[shared] = start + np.arange(len(shared))
    for i, m in enumerate((mine, mine_far)):
        o = split[i][~m]
        split[i][~m] = np.where(o < count, to[np.minimum(o, count - 1)], o)
    AT[verts], BY[verts] = at, by
    paint = patch(np.array(part["under"]) * turn)
    if "clean" in part:
        # shreds of its colour stay behind around the edge: make them look like what is under it
        close = cKDTree(P[verts[whose & (down > 0.5)]]).query(middle)[0] < part["clean"]
        shreds = ~mine & skin & coloured & close
        back = np.arange(grown)
        back[start : start + len(shared)] = shared
        for i, m in enumerate((shreds, shreds[nearest] & ~mine_far)):
            o = split[i][m]
            if len(o) and back[o].max() < count:
                old_, new_ = np.unique(back[o], return_inverse=True)
                none = np.zeros((len(old_), 4))
                split[i][m] = new_.reshape(-1, 3) + grow(old_, none.astype(int), none, _PART=np.tile([UNDER, 0, 0], (len(old_), 1)), TEXCOORD_0=np.tile(paint, (len(old_), 1)))
    # What is under it, and the inside of the cloth. The hem hardly moves, because what goes on below starts there.
    hem = whose & (down > 0.02)
    spin = P[verts] - a
    inward = -unit(spin - np.outer(spin @ w, w)) if len(angles) > 1 else np.tile(-u, (len(verts), 1))
    height = -((P[verts] - a) * inward).sum(1)
    # smooth, and behind every fold and pocket, whatever the cloth over it looks like
    _, close = cKDTree(P[verts]).query(P[verts], 160)
    broad = [cKDTree(P[verts]).query_ball_point(P[verts], part.get("wide", 0.022))][0]
    low = np.array([height[q].min() for q in broad])
    for _ in range(3):
        low = low[close].mean(1)
    deep = np.maximum(height - np.minimum(low, height) + part.get("deep", 0.008), 0) * np.where(hem, 0, 1) + 0.005 * hem
    info = np.tile([UNDER, 0, 0], (len(verts), 1))
    paint = np.tile(paint, (len(verts), 1))
    flat = np.zeros((len(verts), 4))
    beneath = grow(verts, flat.astype(int), flat, POSITION=P[verts] + inward * deep[:, None], _PART=info, TEXCOORD_0=paint)
    info = np.tile([LINING, 0, 0], (len(verts), 1))
    lined = grow(verts, at, by, POSITION=P[verts] - N[verts] * part.get("thick", 0.0025), NORMAL=-N[verts], _PART=info)
    for f, m, out in ((F, mine, extra_near), (FAR, mine_far, extra_far)):
        tri = place[f[m]]
        moves = (down[tri] > part.get("bare", 0.2)).all(1)
        out.append(beneath + tri[moves])
        out.append(lined + tri[(down[tri] > 0.12).all(1)][:, ::-1])


def cord(part, flip):
    turn = np.array([-1 if flip else 1, 1, 1])
    path = on_front(part["path"], turn)
    if part.get("wipe", True):
        wipe(path[path[:, 1] < part.get("from", 9)], part.get("wide", 0.012), part.get("gap", 0.012))
    if part.get("lift"):
        path[:, 2] += part["lift"]
    step = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
    links, r = part.get("links", 4), part["radius"]
    spot = lambda s: np.column_stack([np.interp(s * step[-1], step, path[:, i]) for i in range(3)])
    first = chain(part, spot(np.linspace(0, 1, links + 1)), np.array([0, 0, 1]), held_by(path[0], np.flatnonzero(PART[:, 0] < 0.5)))
    rings, round_ = part.get("rings", 18), part.get("sides", 8)
    s = np.linspace(0, 1, rings)
    mid = spot(s)
    ways = unit(np.gradient(mid, axis=0))
    across = unit(np.cross(ways, [0, 0, 1.0]))
    front = np.cross(across, ways)
    # a knot at the end, and closed off below it
    tip = part.get("tip", 0.0)
    fat = r * np.where(s > 1 - tip, 1.45, 1.0)
    fat[-1] = r * 0.3
    g = np.arange(round_) / round_ * 2 * np.pi
    normal = (across[:, None] * np.cos(g)[None, :, None] + front[:, None] * np.sin(g)[None, :, None]).reshape(-1, 3)
    p = (np.repeat(mid, round_, 0) + normal * np.repeat(fat, round_)[:, None]).astype(float)
    k = np.repeat(s, round_) * links
    low = np.clip(np.floor(k - 0.5), 0, links - 1).astype(int)
    high = np.minimum(low + 1, links - 1)
    over = np.where(k < 0.5, 0, np.clip(k - 0.5 - low, 0, 1))
    held = smooth(0, 0.3, k)
    zero = np.zeros(len(p))
    top = np.flatnonzero(PART[:, 0] < 0.5)
    like = np.full(len(p), top[np.linalg.norm(P[top] - path[0], axis=1).argmin()])
    start = grow(like, np.column_stack([first + low, first + high, zero, zero]).astype(int), np.column_stack([(1 - over) * held, over * held, zero, zero]),
                 POSITION=p, NORMAL=normal, _PART=np.tile([UNDER, 0, 0], (len(p), 1)), _SHADE=np.ones((len(p), 1)),
                 TEXCOORD_0=np.tile(patch(np.array(part["like"]) * turn) if "like" in part else paint_of(part["path"], turn), (len(p), 1)))
    i, j = np.meshgrid(np.arange(rings - 1), np.arange(round_), indexing="ij")
    a, b = (i * round_ + j).ravel(), (i * round_ + (j + 1) % round_).ravel()
    tri = np.vstack([np.column_stack([a, b, a + round_]), np.column_stack([b, b + round_, a + round_])])
    n = np.cross(p[tri[:, 1]] - p[tri[:, 0]], p[tri[:, 2]] - p[tri[:, 0]])
    if (n * normal[tri[:, 0]]).sum() < 0:
        tri = tri[:, ::-1]
    extra_near.append(start + tri)
    extra_far.append(start + tri)
    print(f"  {part['name']}: a cord of {len(tri)} triangles")


rules = json.load(open(RULES))
if "groups" in rules:
    # what each spot is, as tools/sculpt.py wrote it down in Blender's axes
    figure = np.load(rules["groups"])
    group_of = figure["names"][figure["who"][cKDTree(figure["at"][:, [0, 2, 1]] * [1, 1, -1]).query(middle)[1]]]
split = [F.copy(), FAR.copy()]
# a cord's colour comes from the painted one, so find it before that is gone
spare = {}
for part in rules["parts"]:
    if part["kind"] == "cord" and "like" not in part:
        for flip in (False, True) if part.get("mirror") else (False,):
            path = on_front(part["path"], np.array([-1 if flip else 1, 1, 1]))
            spare[json.dumps(part["path"]) + str(flip)] = patch((path[0] + path[-1]) / 2)
paint_of = lambda path, turn: spare[json.dumps(path) + str(turn[0] < 0)]
keep_colour = {}
for k, uv in spare.items():
    keep_colour[k] = {p: texel(uv[None], p)[0].copy() for p in pictures}
for part in sorted(rules["parts"], key=lambda q: q["kind"] != "cord"):
    for flip in (False, True) if part.get("mirror") else (False,):
        (cord if part["kind"] == "cord" else loose)(part, flip)
        mesh["POSITION"] = P.astype(np.float32)
        middle = P[F].mean(1)
# Colours for cords go in a corner of the texture that no triangle uses.
if spare:
    used = np.zeros((S, S), bool)
    for w in ((1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4), (1, 0, 0), (0, 1, 0), (0, 0, 1)):
        q = np.clip((np.tensordot(UV[F], np.array(w) / sum(w), (1, 0)) * S).astype(int), 0, S - 1)
        used[q[:, 1], q[:, 0]] = True
    B = 24
    room = [(y, x) for y in range(0, S - B, B) for x in range(0, S - B, B) if not used[max(0, y - B) : y + B * 2, max(0, x - B) : x + B * 2].any()]
    moved = {}
    for (k, uv), (y, x) in zip(spare.items(), room):
        for p in pictures:
            pictures[p][y : y + B, x : x + B] = keep_colour[k][p]
        moved[tuple(np.asarray(uv, np.float32))] = ((x + B / 2) / S, (y + B / 2) / S)
    for i, uv in enumerate(extra["TEXCOORD_0"]):
        to = moved.get(tuple(uv[0])) if len(uv) and extra["_PART"][i][0, 0] == UNDER else None
        if to:
            extra["TEXCOORD_0"][i] = np.tile(np.float32(to), (len(uv), 1))

names = list(mesh)
whole = {k: np.concatenate([mesh[k], *extra[k]]) for k in names}
AT, BY = np.concatenate([AT, *extra_at]), np.concatenate([BY, *extra_by])
AT[BY < 1 / 512] = 0
whole["_LOOSEAT"] = AT.astype(np.uint8)
whole["_LOOSEBY"] = np.round(np.clip(BY, 0, 1) * 255).astype(np.uint8)
new = [np.concatenate([split[0], *extra_near]), np.concatenate([split[1], *extra_far])]
if joints > 80:
    sys.exit(f"{joints} links, and the game has room for 80 (LINKS in src/cloth.ts)")
print("TRIANGLES", len(F), "to", len(new[0]), "and", len(FAR), "to", len(new[1]), "| POINTS", count, "to", len(AT), "| LINKS", joints)

# Write it all down again, leaving out what was replaced.
views, packed = [], bytearray()


def put(data, **more):
    packed.extend(b"\0" * (-len(packed) % 4))
    views.append({"buffer": 0, "byteOffset": len(packed), "byteLength": len(data), **more})
    packed.extend(data)
    return len(views) - 1


old_views = gltf["bufferViews"]
accessors = []


def store(a, kind, target=None, **more):
    code = next(c for c, t in KIND.items() if t == a.dtype.type)
    v = put(a.tobytes(), **({"target": target} if target else {}))
    accessors.append({"bufferView": v, "componentType": code, "count": len(a) if kind != "SCALAR" else a.size, "type": kind, **more})
    return len(accessors) - 1


binds = numbers(gltf["skins"][0]["inverseBindMatrices"])
gltf["skins"][0]["inverseBindMatrices"] = store(binds, "MAT4")
kinds = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4"}
attributes = {}
for k, a in whole.items():
    more = {"min": a.min(0).tolist(), "max": a.max(0).tolist()} if k == "POSITION" else {"normalized": True} if k == "_LOOSEBY" else {}
    attributes[k] = store(a, kinds[a.shape[1]], 34962, **more)
near["attributes"] = light["attributes"] = attributes
near["indices"], light["indices"] = (store(f.astype(np.uint32), "SCALAR", 34963) for f in new)
wiped = any(p["kind"] == "cord" for p in rules["parts"])
for k, im in source.items():
    v = old_views[im["bufferView"]]
    at = v.get("byteOffset", 0)
    data = bytes(blob[at : at + v["byteLength"]])
    if wiped:
        out = io.BytesIO()
        Image.fromarray(pictures[k]).save(out, "JPEG", quality=95, subsampling=0)
        data = out.getvalue()
    im["bufferView"] = put(data)
packed.extend(b"\0" * (-len(packed) % 4))
gltf["accessors"], gltf["bufferViews"] = accessors, views
gltf["buffers"][0]["byteLength"] = len(packed)
# `solid` triangles come first, and close up the body as it was
extras["cloth"] = json.dumps({"solid": [len(F) * 3, len(FAR) * 3], "chains": chains}, separators=(",", ":"))
text = json.dumps(gltf, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
with open(OUT, "wb") as f:
    f.write(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(text) + len(packed), len(text), b"JSON") + text)
    f.write(struct.pack("<I4s", len(packed), b"BIN\0") + packed)
