"""What the scripts that sculpt a fighter share: shapes that melt together, and the way from those to a painted model.

A script describes its figure as groups of shapes and gives a function that colours them. x is to the side, f to the front and
z up, on a body 1.9 tall whose middle is at 0. Everything is the same on both sides, except for groups that are `signed`.
"""
import os
import pickle
import tempfile
import time

import bpy
import numpy as np
import openvdb

A = np.array
SKIN, HAIR, COTTON, DENIM, SUEDE, LEATHER, METAL, FELT, SILK = range(9)  # as in paint-surface.py
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t
hexed = lambda s: A([int(s[i : i + 2], 16) for i in (1, 3, 5)]) / 255
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]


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


def around(p, a, b):
    """How far along a limb, the angle round it and the distance from its middle."""
    w = (b - a) / np.linalg.norm(b - a)
    q = p - a
    h = q @ w
    u = np.cross(w, [0, 1.0, 0])
    u /= np.linalg.norm(u)
    v = np.cross(w, u)
    return h, np.arctan2(q @ u, q @ v), np.linalg.norm(q - h[:, None] * w, axis=1)


def folds(at, a, b, spread, deep):
    """Creases across a sleeve or a trouser leg, near a joint."""

    def d(p):
        h, ang, _ = around(p, a, b)
        near = np.exp(-(((h - at) / spread) ** 2))
        wob = noise(p, 0.05, 3) * 1.6
        return -deep * near * np.sin(h * 210 + 2.2 * np.sin(ang + 0.6) + wob * 2) * (0.6 + 0.4 * np.sin(ang * 2 + 1))

    return d


class Figure:
    """Groups of shapes. Wherever two groups meet, the nearer one is what shows."""

    def __init__(self):
        self.groups, self.names = [], []

    def add(self, name, shapes=(), k=0.015, cut=(), more=None, own=None, at=None, signed=False):
        """`shapes` melt together over a distance `k`, `cut` is carved out of them, and `more` adds to the distance. Or `own`
        is the whole distance, near the places in `at`."""
        shapes = list(shapes)
        self.groups.append((shapes, k, list(cut), more, own, at or [(c, r) for _, c, r in shapes], signed))
        self.names.append(name)

    def body(self, p, wide=0.05):
        """Distance to the figure, and which group is nearest."""
        q = np.column_stack([abs(p[:, 0]), p[:, 1], p[:, 2]])
        best, who = np.full(len(p), 0.2), np.zeros(len(p), int)
        for sides, x in ((False, q), (True, p)):
            c = (x.min(0) + x.max(0)) / 2
            reach = np.linalg.norm(x - c, axis=1).max()
            for i, (shapes, k, cut, more, own, at, signed) in enumerate(self.groups):
                if signed != sides or all(np.linalg.norm(A(m) - c) > r + reach + wide for m, r in at):
                    continue
                if own:
                    d = own(x)
                else:
                    d = np.full(len(p), 0.3)
                    for f, m, r in shapes:
                        if np.linalg.norm(m - c) < r + reach + wide:
                            d = melt(d, f(x), k)
                    for (f, m, r), soft in cut:
                        if np.linalg.norm(m - c) < r + reach + 0.03:
                            d = -melt(-d, f(x), soft)
                    if more:
                        d = np.where(d < 0.03, d + more(x), d)
                near = d < best
                best, who = np.where(near, d, best), np.where(near, i, who)
        return np.maximum(best, -0.95 - p[:, 2]), who  # flat on the floor


def spread(jobs, go, workers=6):
    """Every job's answer, in order. Copies of this process share the work: with threads they would wait for each other."""
    jobs = list(jobs)
    paths, kids = [], []
    for w in range(workers):
        fd, name = tempfile.mkstemp()
        os.close(fd)
        paths.append(name)
        kid = os.fork()
        if kid == 0:
            try:
                with open(name, "wb") as out:
                    pickle.dump([go(j) for j in jobs[w::workers]], out, protocol=5)
                os._exit(0)
            except BaseException as e:
                print("FAILED", repr(e), flush=True)
                os._exit(1)
        kids.append(kid)
    codes = [os.waitpid(k, 0)[1] for k in kids]
    out = [None] * len(jobs)
    for w, name in enumerate(paths):
        if not any(codes):
            with open(name, "rb") as f:
                out[w::workers] = pickle.load(f)
        os.remove(name)
    if any(codes):
        raise SystemExit("a worker failed")
    return out


def by_block(P, go, wide=0.05):
    """`go` for all places, a small region at a time. It returns one or more arrays."""
    key = np.floor((P + 3) / wide).astype(np.int64)
    order = np.lexsort(key.T)
    cuts = np.flatnonzero((np.diff(key[order], axis=0) != 0).any(1)) + 1
    # large regions in pieces, and neighbours to different workers
    parts = [q for part in np.split(order, cuts) for q in np.array_split(part, len(part) // 6000 + 1)]
    done = spread([P[i] for i in parts], go)
    many = isinstance(done[0], tuple)
    out = []
    for k in range(len(done[0]) if many else 1):
        first = done[0][k] if many else done[0]
        a = np.empty((len(P), *first.shape[1:]), first.dtype)
        a[order] = np.concatenate([d[k] if many else d for d in done])
        out.append(a)
    return tuple(out) if many else out[0]


T0 = time.time()
said = lambda *a: print(f"{time.time() - T0:5.0f}s", *a, flush=True)


def surface(figure, voxel, big, room):
    """A mesh of the figure. The head is worked on at `big` times the size, from the first of two heights to the second, so
    that it gets more triangles and more of the texture. Returns the big version, the real one and the triangles."""
    B, body = 16, figure.body
    z0, z1, much = big
    zs = np.linspace(-1.2, 2.2, 6801)
    grow = 1 / (1 + (much - 1) * smooth(z0, z1, zs))
    # height in the big version -> real height, and how much smaller things are there
    real = np.r_[0, np.cumsum((grow[1:] + grow[:-1]) / 2 * np.diff(zs))]
    real += -1.2 - real[0]
    small = lambda u: np.column_stack([u[:, 0] * np.interp(u[:, 2], zs, grow), u[:, 1] * np.interp(u[:, 2], zs, grow), np.interp(u[:, 2], zs, real)])
    size, step = B * voxel, 3 * voxel
    lo, hi = A(room[0], float), A([*room[1][:2], np.interp(room[1][2], real, zs)])
    n = np.ceil((hi - lo) / size).astype(int)
    # most of the room is empty: four at a time first
    cells = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing="ij"), -1).reshape(-1, 3)
    grid = openvdb.FloatGrid(step)
    off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing="ij"), -1).reshape(-1, 3) * voxel
    fours = np.unique(cells // 4, axis=0)
    near = {tuple(c) for c, n in zip(fours, spread(fours, lambda c: body(small((lo + (c * 4 + 2) * size)[None]), 0.17)[0][0] < 3.5 * size + 0.04)) if n}
    cells = [c for c in cells if tuple(c // 4) in near]
    middle = dict(zip(map(tuple, cells), spread(cells, lambda c: body(small((lo + (c + 0.5) * size)[None]))[0][0])))
    todo = []
    for c in cells:
        base = lo + c * size
        d = middle[tuple(c)]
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

    for at, block in spread(todo, fill):
        grid.copyFromArray(block, ijk=at)
    V, Q = grid.convertToQuads(isovalue=0)
    U = lo + V.astype(float) * voxel
    F = np.vstack([Q[:, [0, 1, 2]], Q[:, [0, 2, 3]]]).astype(np.int64)
    said("BLOCKS", len(todo), "of", len(cells), "POINTS", len(U), "TRIANGLES", len(F))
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
    for i in ids[np.argsort(-count)][1:8]:
        lost = small(U[group_of == i])
        print("  left out", (group_of == i).sum(), "points of", figure.names[body(lost[:1])[1][0]], "at", lost.mean(0).round(3))
    F = F[group_of[F[:, 0]] == ids[count.argmax()]]
    used, back = np.unique(F, return_inverse=True)
    U, F = U[used], back.reshape(-1, 3)
    P = small(U)
    # exactly on to the surface
    for _ in range(2):
        def snap(p):
            h = 0.0004
            d = body(p)[0]
            g = np.stack([body(p + e)[0] - body(p - e)[0] for e in np.eye(3) * h], 1)
            g /= np.linalg.norm(g, axis=1)[:, None] + 1e-9
            return p - g * np.clip(d, -0.0012, 0.0012)[:, None] * 0.7

        P = by_block(P, snap)
    a, b, c = (P[F[:, k]] for k in range(3))
    if np.einsum("ij,ij->i", np.cross(b - a, c - a), a).sum() * -1 < 0:  # front is minus in Blender, which mirrors it once more
        F = F[:, ::-1]
    return U, P, F


def mesh(name, co, F):
    me = bpy.data.meshes.new(name)
    me.from_pydata((co * [1, -1, 1]).tolist(), [], F.tolist())
    me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def look(name, P, F, colour, views, out):
    """A quick picture instead of a model. `views` are (turn, middle, height of the picture), one beside the other."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = mesh(name, P, F)
    at = o.data.color_attributes.new("c", "FLOAT_COLOR", "POINT")
    linear = np.where(colour > 0.04045, ((colour + 0.055) / 1.055) ** 2.4, colour / 12.92)
    at.data.foreach_set("color", np.column_stack([linear, np.ones(len(P))]).astype(np.float32).ravel())
    m = bpy.data.materials.new("m")
    m.use_nodes = True
    n = m.node_tree.nodes
    c = n.new("ShaderNodeVertexColor")
    c.layer_name = "c"
    skin = next(x for x in n if x.type == "BSDF_PRINCIPLED")
    skin.inputs["Roughness"].default_value = 0.6
    m.node_tree.links.new(c.outputs[0], skin.inputs["Base Color"])
    o.data.materials.append(m)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.view_settings.view_transform = "Standard"
    scene.world = bpy.data.worlds.new("w")
    scene.world.use_nodes = True
    next(x for x in scene.world.node_tree.nodes if x.type == "BACKGROUND").inputs[0].default_value = (0.32, 0.34, 0.4, 1)
    for way, power in (((0.9, 0.3, 0.6), 3.0), ((-0.6, -0.2, 2.4), 1.6)):
        s = bpy.data.objects.new("s", bpy.data.lights.new("s", "SUN"))
        s.data.energy, s.rotation_euler, s.data.angle = power, way, 0.1
        scene.collection.objects.link(s)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    cam.data.type = "ORTHO"
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.resolution_x, scene.render.resolution_y = 620, 1000
    for i, (turn, mid, high) in enumerate(views):
        t = np.radians(turn)
        cam.location = (mid[0] + np.sin(t) * 4, -mid[1] - np.cos(t) * 4, mid[2])
        cam.rotation_euler = (np.pi / 2, 0, t)
        cam.data.ortho_scale = high
        scene.render.filepath = f"{out}-{i}.png"
        bpy.ops.render.render(write_still=True)


def make(name, figure, paint, out, groups, voxel=float(os.environ.get("VOXEL", 0.0021)), big=(0.585, 0.665, 2.0), room=((-0.58, -0.45, -1.0), (0.58, 0.36, 0.97)), preview=None):
    """Write a figure in the A-pose, ready for tools/rig-model.py, and which group each spot of it belongs to.
    `paint(p)` gives colours and materials of places on the surface."""
    if preview and preview[0][2] < 1:  # only what is in the picture
        room = ((*room[0][:2], preview[0][1][2] - 0.26), room[1])
    U, P, F = surface(figure, voxel * ((1.9 if room[0][2] < -0.9 else 1.3) if preview else 1), big, room)
    lo, hi = P.min(0), P.max(0)

    def go(p):
        c, kind = paint(p)
        return np.clip(c, 0, 1), kind

    painted = lambda T: by_block(T, go)
    said("REACH", lo.round(3), hi.round(3), "scale", 1.9 / (hi[2] - lo[2]))
    if preview:
        return look(name, P, F, painted(P)[0], preview, out)
    # Nothing is painted yet: tools/rig-model.py cuts it down and lays it out flat first, and then `colour` below paints it.
    bpy.ops.wm.read_factory_settings(use_empty=True)
    o = mesh(name, P, F)
    o.data.uv_layers.new(name="uv")
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    o.data.materials.append(mat)
    picture = bpy.data.images.new("colour", 8, 8)
    picture.pack()
    target = nodes.new("ShaderNodeTexImage")
    target.image = picture
    links.new(target.outputs["Color"], next(x for x in nodes if x.type == "BSDF_PRINCIPLED").inputs["Base Color"])
    # which group every place belongs to, on the body as tools/rig-model.py will stand it up. In Blender's axes
    who = by_block(P, lambda p: figure.body(p)[1].astype(np.uint8))
    stood = (P - [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]) * (1.9 / (hi[2] - lo[2])) * [1, -1, 1]
    np.savez_compressed(groups, at=stood.astype(np.float32), who=who, names=A(figure.names))
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_image_format="JPEG", use_selection=True)
    said("DONE")


def colour(paint, maps, out):
    """Paint the figure where tools/bake-surface.py says every spot of the finished model's texture is."""
    maps = np.load(maps)
    hit, spot = maps["hit"], maps["spot"][maps["hit"]].astype(float)
    c, k = by_block(spot / maps["size"] * [1, -1, 1] + maps["shift"], lambda p: (lambda c, k: (np.clip(c, 0, 1).astype(np.float32), k))(*paint(p)))
    full, kind = np.zeros((*hit.shape, 3), np.float32), np.zeros(hit.shape, np.uint8)
    full[hit], kind[hit] = c, k
    np.savez(out, colour=full, kind=kind)
    said("PAINTED", len(c))
