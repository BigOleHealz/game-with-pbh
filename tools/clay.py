"""A figure made of soft shapes for the scripts that sculpt a fighter out of code, for bodies that need their own bones or a
much bigger head than a person has. The shapes and the noise come from tools/sculpt.py. tools/sculpt-swine.py uses it, and
tools/sculpt-gozan.py came first and still carries its own copy.

A shape is (distance, middle, reach). x is to the side, f to the front and z up.
"""
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import bpy
import numpy as np
import openvdb

from sculpt import A, COTTON, DENIM, FELT, HAIR, LEATHER, METAL, SILK, SKIN, SUEDE, around, ball, curve, hexed, lerp, loft, melt, noise, path, rod, smooth

pool = ThreadPoolExecutor(5)


def leaf(pts, across, wide, thick, cup=0.0, n=5):
    """A flat thing along a bent line: an ear, a feather. `across` is the way its width goes, `cup` rolls its sides forward."""
    q = A(pts, float)
    t = np.linspace(0, len(q) - 1, (len(q) - 1) * n + 1)
    pad = np.vstack([2 * q[0] - q[1], q, 2 * q[-1] - q[-2]])
    line = []
    for v in t:
        i = min(int(v), len(q) - 2)
        u = v - i
        a, b, c, d = pad[i : i + 4]
        line.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u**3))
    line, half = A(line), np.interp(t, np.arange(len(q)), wide)
    across = A(across, float)

    def d(p):
        out = np.full(len(p), 9.0)
        for a, b, wa, wb in zip(line, line[1:], half, half[1:]):
            w = b - a
            k = np.clip((p - a) @ w / (w @ w), 0, 1)
            s = across - w * (across @ w) / (w @ w)
            s /= np.linalg.norm(s)
            v = p - a - k[:, None] * w
            u = v @ s
            up = np.cross(w, s)
            up /= np.linalg.norm(up)
            h = wa + (wb - wa) * k
            # what is left along the leaf counts, so that it ends where it should. Not where it bends, or the bend has gaps
            on = np.maximum(abs(v @ (w / np.linalg.norm(w))) - 0.3 * abs(u), 0)
            r = np.hypot(u / h, (v @ up - cup * u * u / h) / thick)
            out = np.minimum(out, np.hypot(np.maximum((r - 1) * thick, 0), on) + np.minimum((r - 1) * thick, 0))
        return out

    mid = (line.min(0) + line.max(0)) / 2
    return d, mid, np.linalg.norm(line - mid, axis=1).max() + half.max() + thick


class Figure:
    """Groups of shapes that melt into one another, and stay apart from the other groups."""

    def __init__(self, name, colours, low, high, floor=-0.95, head=(0.5, 0.6, 1.0), voxel=0.003, rough=0.007, views=(), weights=None):
        self.name, self.colours, self.low, self.high, self.floor = name, colours, low, high, floor
        self.head, self.rough, self.views, self.weights = head, rough, views, weights
        self.voxel = float(os.environ.get("VOXEL", voxel))  # 0.006 is enough to try the steps that follow
        self.G = []

    def group(self, name, shapes=(), k=0.015, cut=(), more=None, own=None, at=None, one=False):
        """`own` is a distance of its own and `at` where that is, `more` is extra depth, and `one` is not on both sides."""
        shapes = list(shapes)
        self.G.append((name, shapes, k, list(cut), more, own, at or [(c, r) for _, c, r in shapes], one))

    @property
    def names(self):
        return [g[0] for g in self.G]

    def body(self, p, wide=0.05):
        """Distance to the figure, and which group is nearest."""
        q = np.column_stack([abs(p[:, 0]), p[:, 1], p[:, 2]])
        best, who = np.full(len(p), 0.2), np.zeros(len(p), int)
        where = []
        for w in (q, p):
            c = (w.min(0) + w.max(0)) / 2
            where.append((w, c, np.linalg.norm(w - c, axis=1).max()))
        for i, (_, shapes, k, cut, more, own, at, one) in enumerate(self.G):
            s, c, reach = where[one]
            if all(np.linalg.norm(A(m) - c) > r + reach + wide for m, r in at):
                continue
            if own:
                d = own(s)
            else:
                d = np.full(len(p), 0.3)
                for f, m, r in shapes:
                    if np.linalg.norm(m - c) < r + reach + max(wide, k):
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
        return np.maximum(best, self.floor - p[:, 2]), who  # flat on the floor

    def by_block(self, P, go, wide=0.05):
        key = np.floor((P + 3) / wide).astype(np.int64)
        order = np.lexsort(key.T)
        cuts = np.flatnonzero((np.diff(key[order], axis=0) != 0).any(1)) + 1
        list(pool.map(go, np.split(order, cuts)))

    def paint(self, maps, out):
        """What is on every spot of the texture that rig-model.py laid out and bake-surface.py measured."""
        maps = np.load(maps)
        hit = maps["hit"]
        T = maps["pos"][hit].astype(float) * [1, -1, 1]
        col, kind = np.zeros((len(T), 3)), np.zeros(len(T), np.uint8)

        def go(i):
            col[i], kind[i] = self.colours(T[i])

        self.by_block(T, go)
        picture, kinds = np.zeros(hit.shape + (3,), np.uint8), np.zeros(hit.shape, np.uint8)
        picture[hit], kinds[hit] = col * 255 + 0.5, kind
        np.savez_compressed(out, colour=(picture / 255).astype(np.float16), kind=kinds)
        print("PAINTED", len(T), flush=True)

    def solid(self, quick):
        """Points and triangles of its surface. The head is worked on bigger, for more triangles and more of the texture."""
        voxel, B = self.rough if quick else self.voxel, 16
        z0, z1, big = self.head
        zs = np.linspace(-1.2, 2.6, 7601)
        grow = 1 / (1 + (big - 1) * smooth(z0, z1, zs))
        # height in the big version -> real height, and how much smaller things are there
        real = np.r_[0, np.cumsum((grow[1:] + grow[:-1]) / 2 * np.diff(zs))] - 1.2
        small = lambda u: np.column_stack([u[:, :2] * np.interp(u[:, 2], zs, grow)[:, None], np.interp(u[:, 2], zs, real)])
        size, step = B * voxel, 3 * voxel
        lo = A(self.low, float)
        hi = A([self.high[0] * big, self.high[1] * big, np.interp(self.high[2], real, zs)])
        lo[:2] *= big
        n = np.ceil((hi - lo) / size).astype(int)
        # most of the room is empty: four at a time first
        cells = np.stack(np.meshgrid(*[np.arange(k) for k in n], indexing="ij"), -1).reshape(-1, 3)
        grid = openvdb.FloatGrid(step)
        off = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing="ij"), -1).reshape(-1, 3) * voxel
        todo, near = [], {}
        for c in cells:
            four = tuple(c // 4)
            if four not in near:
                near[four] = self.body(small((lo + (A(four) * 4 + 2) * size)[None]), 0.2)[0][0] < 3.6 * size
            if not near[four]:
                continue
            base = lo + c * size
            d = self.body(small((base + size / 2)[None]), 0.1)[0][0]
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
            return job[0], np.clip(self.body(small(u))[0] / s, -step, step).reshape(B, B, B).astype(np.float32)

        for at, block in pool.map(fill, todo):
            grid.copyFromArray(block, ijk=at)
        V, Q = grid.convertToQuads(isovalue=0)
        U = lo + V.astype(float) * voxel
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
        if not quick:
            F = F[group_of[F[:, 0]] == ids[count.argmax()]]
        used, back = np.unique(F, return_inverse=True)
        P, F = small(U[used]), back.reshape(-1, 3)
        # exactly on to the surface
        for _ in range(0 if quick else 2):
            new = P.copy()

            def snap(i):
                p, h = P[i], 0.0004
                d = self.body(p)[0]
                g = np.stack([self.body(p + e)[0] - self.body(p - e)[0] for e in np.eye(3) * h], 1)
                g /= np.linalg.norm(g, axis=1)[:, None] + 1e-9
                new[i] = p - g * np.clip(d, -0.0012, 0.0012)[:, None] * 0.7

            self.by_block(P, snap)
            P = new
        a, b, c = (P[F[:, k]] for k in range(3))
        if np.einsum("ij,ij->i", np.cross(b - a, c - a), a).sum() < 0:
            F = F[:, ::-1]
        return P, F[:, ::-1]  # front is minus in Blender, which mirrors it

    def mesh(self, P, F):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        me = bpy.data.meshes.new(self.name)
        me.from_pydata((P * [1, -1, 1]).tolist(), [], F.tolist())
        me.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
        o = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(o)
        return o

    def look(self, picture):
        """A rough one in a few pictures, in half a minute."""
        from mathutils import Vector

        P, F = self.solid(True)
        col = np.ones((len(P), 4))

        def tint(i):
            col[i, :3] = self.colours(P[i])[0] ** 2.2

        self.by_block(P, tint)
        o = self.mesh(P, F)
        o.data.color_attributes.new("c", "FLOAT_COLOR", "POINT").data.foreach_set("color", col.ravel().astype(np.float32))
        scene = bpy.context.scene
        scene.render.engine = "BLENDER_WORKBENCH"
        shading = scene.display.shading
        shading.light, shading.color_type, shading.show_cavity = "STUDIO", "VERTEX", True
        scene.view_settings.view_transform = "Standard"
        cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
        scene.collection.objects.link(cam)
        scene.camera = cam
        cam.data.type = "ORTHO"
        for name, way, at, wide, size in self.views:
            cam.location = Vector(at) + Vector(way).normalized() * 5
            cam.rotation_euler = (-Vector(way)).to_track_quat("-Z", "Y").to_euler()
            cam.data.ortho_scale = wide
            scene.render.resolution_x = scene.render.resolution_y = size
            scene.render.filepath = picture.replace(".png", f"-{name}.png")
            bpy.ops.render.render(write_still=True)
        print("LOOK", P.min(0).round(3), P.max(0).round(3))

    def save(self, out, kinds):
        """The figure without a texture, and what it is made of and which bones move it where."""
        P, F = self.solid(False)
        print("KINDS", flush=True)
        some = np.arange(0, len(P), 4)
        S, kind = P[some], np.zeros(len(some), np.uint8)
        self.by_block(S, lambda i: kind.__setitem__(i, self.colours(S[i])[1]))
        extra = {}
        if self.weights:
            bones, by = self.weights
            W = np.zeros((len(S), len(bones)))
            self.by_block(S, lambda i: W.__setitem__(i, by(S[i], self.body(S[i])[1])))
            extra = {"bones": A(bones), "weights": W.astype(np.float32)}
        np.savez_compressed(kinds, points=(S * [1, -1, 1]).astype(np.float32), kind=kind, **extra)
        o = self.mesh(P, F)
        o.data.uv_layers.new(name="uv")
        mat = bpy.data.materials.new(self.name)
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
        bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, use_selection=True)
        print("DONE", P.min(0).round(3), P.max(0).round(3))

    def run(self):
        """-- raw.glb kinds.npz, or maps.npz paint.npz paint, or anything anything look.png"""
        first, second, *third = sys.argv[sys.argv.index("--") + 1 :][:3]
        if third == ["paint"]:
            self.paint(first, second)
        elif third:
            self.look(third[0])
        else:
            self.save(first, second)
