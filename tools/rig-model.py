"""Turn a Meshy character (GLB, about a million triangles, no skeleton) into a fighter the game can pose.

    blender -b --factory-startup -P tools/rig-model.py -- in.glb out.glb face.json [triangles] [texture size]

The character must stand upright facing the viewer, arms out in an A shape, feet apart: Meshy's "A-pose". face.json says
where the eyes and mouth are, as docs/adding-a-fighter.md explains.

Every fighter gets the same skeleton: a body, arms and legs with extra joints that share out bending and twisting, five
fingers of three joints on each hand, a jaw, eyes and eyelids. Fingers that grew together are cut apart (rig_hands.py), and
the head gets a mouth, teeth, a tongue and eyeballs (rig_face.py).
"""
import json
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from rig_face import CAP, EYE, LID, LINING, SKIN, TONGUE, TOOTH, Face, smooth  # noqa: E402
from rig_hands import FINGERS, Hand, Hoof, pieces  # noqa: E402

args = sys.argv[sys.argv.index("--") + 1 :]
SRC, OUT, FACE = args[:3]
TRIS = int(args[3]) if len(args) > 3 else 92000
TEX = int(args[4]) if len(args) > 4 else 2048

rules = json.load(open(FACE))
# Everything below is measured for a person's head. For someone whose head is `big` times that, the whole figure is worked on
# that much smaller, and made its own size again at the end.
BIG = rules.get("big", 1)
if BIG != 1:
    less = lambda v: [less(x) for x in v] if isinstance(v, list) else v / BIG
    for e in rules["eyes"]:
        e.update({k: less(e[k]) for k in ("left", "right", "top", "low", "iris")})
    rules["tusk"] = {k: less(v) for k, v in rules["tusk"].items()} if "tusk" in rules else None
    rules.update({k: less(rules[k]) for k in ("brow", "chin", "mouth", "hooves") if k in rules})
    rules["joints"] = {k: less(v) for k, v in rules["joints"].items()}
# a fighter sculpted by a script may be the right size already, with every joint given, and say how big the hands are
BUILT, HAND = rules["joints"] if rules.get("asis") else None, rules.get("hand", 1)
# how far out a point has to be to belong to a forearm or an upper arm, how far out legs go, and where the head starts
OUT_ARM, OUT_UPPER, OUT_LEG, HEAD_UP, HEAD_OUT = (rules.get("limits", {}).get(n, v) for n, v in (("forearm", 0.235), ("arm", 0.1), ("leg", 0.3), ("head", 0.74), ("headSide", 9)))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
full = next(o for o in bpy.data.objects if o.type == "MESH")
for o in list(bpy.data.objects):
    if o is not full:
        bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = full
full.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def points(mesh):
    co = np.empty(len(mesh.vertices) * 3, np.float32)
    mesh.vertices.foreach_get("co", co)
    return co.reshape(-1, 3).astype(float)


def triangles(mesh):
    """Corners of every triangle, and where each corner is on the texture."""
    mesh.calc_loop_triangles()
    n = len(mesh.loop_triangles)
    F, L = np.empty(n * 3, np.int32), np.empty(n * 3, np.int32)
    mesh.loop_triangles.foreach_get("vertices", F)
    mesh.loop_triangles.foreach_get("loops", L)
    uv = np.empty(len(mesh.loops) * 2, np.float32)
    mesh.uv_layers.active.data.foreach_get("uv", uv)
    return F.reshape(-1, 3), uv.reshape(-1, 2)[L].reshape(-1, 3, 2)


def build(name, P, F, UV, material):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(P, [], F)
    mesh.uv_layers.new(name="uv").data.foreach_set("uv", UV.astype(np.float32).ravel())
    mesh.materials.append(material)
    mesh.polygons.foreach_set("use_smooth", np.ones(len(F), bool))
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    return o


# Stand on the ground, 1.9 units tall, whatever size it came in. A sculpted one with joints is the right size already.
co = points(full.data)
if BIG != 1:
    full.data.vertices.foreach_set("co", (co / BIG).ravel().astype(np.float32))
if not BUILT:
    lo, hi = co.min(0), co.max(0)
    k = 1.9 / (hi[2] - lo[2])
    co = (co - [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]) * k
    full.data.vertices.foreach_set("co", co.ravel().astype(np.float32))

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=1e-5)
bpy.ops.mesh.delete_loose()
bpy.ops.object.mode_set(mode="OBJECT")
full.select_set(False)
co = points(full.data)

# Where the joints are. Heights come from the standard A-pose, the rest from the mesh itself.
def middle(z, side, inner, outer=9.0, band=0.02):
    """Middle of whatever the mesh has at height z between two distances from the centre line."""
    x = co[:, 0] * side
    q = co[(abs(co[:, 2] - z) < band) & (x > inner) & (x < outer)]
    a, b = np.percentile(q, 2, axis=0), np.percentile(q, 98, axis=0)
    return Vector(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z))

def arm(z, side):
    """The outermost island of the slice at height z, which is the arm."""
    x = np.sort((co[:, 0] * side)[(abs(co[:, 2] - z) < 0.02) & (co[:, 0] * side > 0.12)])
    gaps = np.flatnonzero(np.diff(x) > 0.012)
    return middle(z, side, x[gaps[-1] + 1] - 1e-4 if len(gaps) else 0.27)

def torso(z):
    q = co[(abs(co[:, 2] - z) < 0.02) & (abs(co[:, 0]) < 0.1)]
    return Vector((0, (np.percentile(q[:, 1], 2) + np.percentile(q[:, 1], 98)) / 2, z))

if BUILT:
    # given as side, front and up, for the left of the body
    J = {}
    for name, (x, f, z) in BUILT.items():
        for s, n in ((1, "L"), (-1, "R")) if x else ((1, ""),):
            J[name + n] = Vector((x * s, -f, z))
else:
    J = {"pelvis": torso(0.0), "spine": torso(0.14), "chest": torso(0.34), "neck": torso(0.6)}
    J["pelvis"].y = J["spine"].y = J["chest"].y = (J["pelvis"].y + J["spine"].y + J["chest"].y) / 3
    J["neck"].y = J["chest"].y * 0.5 + 0.0
    skull = co[(co[:, 2] > 0.72) & (co[:, 2] < 0.78) & (abs(co[:, 0]) < 0.09)]
    J["head"] = Vector((0, float(np.median(skull[:, 1])) * 0.6, 0.69))
    J["crown"] = Vector((0, J["head"].y, 0.95))
    for s, n in ((1, "L"), (-1, "R")):
        J["shoulder" + n] = Vector((0.185 * s, middle(0.47, s, 0.22, 0.32).y, 0.53))
        J["elbow" + n] = arm(0.27, s)
        J["wrist" + n] = arm(0.045, s)
        J["tip" + n] = arm(-0.105, s)
        J["hip" + n] = Vector((0.1 * s, J["pelvis"].y, -0.04))
        J["knee" + n] = middle(-0.45, s, 0.02)
        J["ankle" + n] = middle(-0.86, s, 0.02)
        J["ankle" + n].y = middle(-0.8, s, 0.02).y
        q = co[(co[:, 2] < -0.88) & (co[:, 0] * s > 0)]
        J["toe" + n] = Vector((J["ankle" + n].x * 1.02, q[:, 1].min(), -0.92))
    # Whoever sculpted the figure may know better: to the side, to the front and up, for the left side of the body.
    for name, (x, front, z) in json.load(open(FACE)).get("joints", {}).items():
        if name in J:
            J[name] = Vector((x, -front, z))
        else:
            J[name + "L"], J[name + "R"] = Vector((x, -front, z)), Vector((-x, -front, z))
    J["crown"] = Vector((0, J["head"].y, 0.95))

BONES = [("pelvis", "pelvis", "spine", None), ("spine", "spine", "chest", "pelvis"), ("chest", "chest", "neck", "spine"),
         ("neck", "neck", "head", "chest"), ("head", "head", "crown", "neck")]
for n in "LR":
    BONES += [(f"uarm{n}", f"shoulder{n}", f"elbow{n}", "chest"), (f"farm{n}", f"elbow{n}", f"wrist{n}", f"uarm{n}"),
              (f"hand{n}", f"wrist{n}", f"tip{n}", f"farm{n}"), (f"thigh{n}", f"hip{n}", f"knee{n}", "pelvis"),
              (f"shin{n}", f"knee{n}", f"ankle{n}", f"thigh{n}"), (f"foot{n}", f"ankle{n}", f"toe{n}", f"shin{n}")]
    # Fingers move as one mitten with two hinges, enough to make a fist. They get their weights by hand below.
    J["knuckle" + n], J["mid" + n] = (J["wrist" + n].lerp(J["tip" + n], t) for t in (0.6, 0.88))
    BONES += [(f"fing{n}", f"knuckle{n}", f"mid{n}", f"hand{n}"), (f"fend{n}", f"mid{n}", f"tip{n}", f"fing{n}")]

# Cut what has to come apart: the fingers, the lips, and holes for the eyes.
P = co
F, UV = triangles(full.data)
face = Face(rules, P)
hands = {n: Hoof(P, s, np.array(J["wrist" + n]), np.array(J["tip" + n]), rules["hooves"]) if "hooves" in rules else Hand(P, F, s, np.array(J["wrist" + n]), HAND) for n, s in (("L", 1), ("R", -1))}
c = P[F].mean(1)
# the lids are made anew on the shape of the face that was there
some = np.flatnonzero((c[:, 2] > face.chin) & face.at_front(c, 0.08))
hair = np.zeros(len(F), bool)
if "groups" in rules:
    # what hangs in front of a sculpted face is no part of it. tools/sculpt.py wrote down which is which
    told = np.load(rules["groups"])
    near_ = told["at"][:, 2] > face.chin
    known = KDTree(int(near_.sum()))
    for i, p in enumerate(told["at"][near_]):
        known.insert(p, i)
    known.balance()
    who = told["names"][told["who"][near_]]
    hair[some] = [who[known.find(p)[1]] != "face" for p in c[some]]
    some = some[~hair[some]]
elif "weights" in rules:
    # brows hang in front of the eyes. The sculptor wrote down what is hair, which is kind 1
    told = np.load(rules["weights"])
    at = told["points"] / BIG
    near_ = np.flatnonzero(at[:, 2] > face.chin)
    known = KDTree(len(near_))
    for i in near_:
        known.insert(at[i], int(i))
    known.balance()
    hair[some] = [told["kind"][known.find(p)[1]] == 1 for p in c[some]]
    some = some[~hair[some]]
skin = BVHTree.FromPolygons(P.tolist(), F[some].tolist())


def seen(x, z):
    hit = skin.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))
    return hit if hit[0] is not None else skin.find_nearest(Vector((x, -face.front + 0.03, z)))


for e in face.eyes:
    e.made = e.socket(lambda x, z: -seen(x, z)[0].y)
    p, f = e.made[:2]
    uv = np.zeros((len(f), 3, 2))
    for i, t in enumerate(p[f][:, :, [0, 2]]):
        # carry on the texture of whichever triangle was in the middle of this one
        j = some[seen(*t.mean(0))[2]]
        a, b, d = P[F[j]][:, [0, 2]]
        way = np.array([b - a, d - a])
        if abs(np.linalg.det(way)) > 1e-9:
            uv[i] = UV[j][0] + (t - a) @ np.linalg.inv(way) @ (UV[j][1:] - UV[j][0])
        if abs(uv[i] - UV[j].mean(0)).max() > 0.004 or not uv[i].any():
            uv[i] = UV[j].mean(0)
    e.uv = uv
label = np.full(len(F), -1)  # 10 to 14 and 20 to 24 are fingers, 1 and 2 lips
head = np.flatnonzero(c[:, 2] > face.chin)
label[head] = face.lip_label(c[head])
for n, h in hands.items():
    mine = np.zeros(len(P), bool)
    mine[np.unique(h.F)] = True
    f = np.flatnonzero(mine[F].all(1) & (c[:, 0] * h.s > 0.2))
    lab = h.cut_label(c[f] * [h.s, 1, 1])
    label[f] = np.where(lab < 0, -1, lab + (10 if n == "L" else 20))
keep = ~face.eye_holes(c) | hair
F, UV, label = F[keep], UV[keep], label[keep]
# a corner shared by two labels becomes two corners, unless something that stays whole meets there too
corners = np.column_stack([F.ravel(), np.repeat(label, 3)])
kinds = np.unique(corners, axis=0)
v, count = np.unique(kinds[:, 0], return_counts=True)
whole = np.zeros(len(P), bool)
whole[kinds[kinds[:, 1] < 0, 0]] = True
many = np.zeros(len(P), bool)
many[v[count > 1]] = True
extra = kinds[many[kinds[:, 0]] & ~whole[kinds[:, 0]]]
fresh = {(int(a), int(b)): len(P) + i for i, (a, b) in enumerate(extra)}
F = np.array([fresh.get((int(a), int(b)), int(a)) for a, b in corners]).reshape(-1, 3) if fresh else F
P = np.vstack([P, P[extra[:, 0]]])
tag = np.full(len(P), -1)
tag[F.ravel()] = np.repeat(label, 3)
tag[np.flatnonzero(whole)[tag[np.flatnonzero(whole)] >= 10]] = -1  # the webs between fingers belong to none of them
print("CUT", len(extra), "corners")

# Fewer triangles, except where a camera comes close or a joint bends sharply.
body = build("body", P, F, UV, full.data.materials[0])
near = (P[:, 2] > face.chin - 0.02) & (-P[:, 1] > face.front - 0.075) & (P[:, 2] < face.brow + 0.03)
fingers = np.isin(tag, np.r_[10:15, 20:25])
for h in hands.values():
    fingers |= (P[:, 0] * h.s > 0.3) & (P[:, 2] < h.wrist[2] - 0.02)
weight = body.vertex_groups.new(name="coarse")
for group, much in ((~(near | fingers), 1.0), (near, 0.02), (fingers & ~near, 0.6)):
    weight.add(np.flatnonzero(group).tolist(), much, "REPLACE")
for t in np.unique(tag[tag >= 0]):
    body.vertex_groups.new(name=f"t{t}").add(np.flatnonzero(tag == t).tolist(), 1.0, "REPLACE")
bpy.context.view_layer.objects.active = body
d = body.modifiers.new("d", "DECIMATE")
d.ratio = min(1, TRIS / len(F))
d.vertex_group = "coarse"
d.vertex_group_factor = 0.003
d.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier="d")

P = points(body.data)
F, UV = triangles(body.data)
if rules.get("unwrap"):
    # The texture gets a new layout, made for these triangles: the old one has seams that they run across. The lids come
    # along, and the head is laid out at twice the size, so that it gets more of the picture.
    n = len(F)
    allp, allf = [P], [F]
    for e in face.eyes:
        allf.append(np.asarray(e.made[1], int) + sum(len(p) for p in allp))
        allp.append(np.asarray(e.made[0], float))
    q, f = np.concatenate(allp), np.concatenate(allf)
    # evened out first: every bump would become a piece of its own
    ends = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
    ends = np.unique(np.sort(ends, axis=1), axis=0)
    share = np.maximum(np.bincount(ends.ravel(), minlength=len(q)), 1)[:, None]
    for _ in range(6):
        total = np.zeros_like(q)
        np.add.at(total, ends[:, 0], q[ends[:, 1]])
        np.add.at(total, ends[:, 1], q[ends[:, 0]])
        q = 0.4 * q + 0.6 * total / share
    height = np.linspace(-2, 2, 4001)
    grown = 1 + smooth(face.chin - 0.07, face.chin + 0.01, height)
    q *= np.column_stack([np.interp(q[:, 2], height, grown)] * 2 + [np.ones(len(q))])
    q[:, 2] = np.interp(q[:, 2], height, np.cumsum(grown) * 0.001)
    flat = build("flat", q, f, np.zeros((len(f), 3, 2)), full.data.materials[0])
    bpy.ops.object.select_all(action="DESELECT")
    flat.select_set(True)
    bpy.context.view_layer.objects.active = flat
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.3, island_margin=0.001, area_weight=0.6)
    bpy.ops.object.mode_set(mode="OBJECT")
    new_uv = triangles(flat.data)[1]
    bpy.data.objects.remove(flat)
    UV = new_uv[:n]
    for e in face.eyes:
        e.uv, n = new_uv[n : n + len(e.made[1])], n + len(e.made[1])
    corner = np.empty(len(F) * 3, np.int32)
    body.data.loop_triangles.foreach_get("loops", corner)
    laid = np.zeros((len(body.data.loops), 2), np.float32)
    laid[corner] = UV.reshape(-1, 2)
    body.data.uv_layers.active.data.foreach_set("uv", laid.ravel())
    body.data.update()
    print("UNWRAPPED", len(F))
tags = np.zeros((len(P), 30))
of = {g.index: int(g.name[1:]) for g in body.vertex_groups if g.name[0] == "t"}
for vert in body.data.vertices:
    for g in vert.groups:
        if g.group in of:
            tags[vert.index, of[g.group]] = g.weight
label = tags[F].sum(1).argmax(1)
label[tags[F].sum(1).max(1) < 0.5] = -1
finger = np.where(tags[:, 10:].max(1) > 0.5, tags.argmax(1), -1)  # of every vertex
c = P[F].mean(1)
print("TRIANGLES", len(F), "face", int(((c[:, 2] > face.chin - 0.02) & (-c[:, 1] > face.front - 0.075) & (c[:, 2] < face.brow + 0.03)).sum()),
      "hands", int(((abs(c[:, 0]) > 0.3) & (c[:, 2] < 0.03)).sum()))

# Cutting fingers apart leaves crumbs behind.
group = np.arange(len(P))
while True:
    least = group[F].min(1)
    then = group.copy()
    np.minimum.at(then, F.ravel(), np.repeat(least, 3))
    then = then[then]
    if (then == group).all():
        break
    group = then
size = np.bincount(group[F[:, 0]], minlength=len(P))[group[F[:, 0]]]
crumb = (label >= 0) & (label != 1) & (label != 2) & (size < 60)
print("CRUMBS", int(crumb.sum()))
F, UV, label, c = F[~crumb], UV[~crumb], label[~crumb], c[~crumb]

# Every edge that only one triangle has is the edge of a cut.
sides = np.sort(np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1)
order = np.concatenate([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
_, first, count = np.unique(sides, axis=0, return_index=True, return_counts=True)
rim = first[count == 1]
owner = label[rim % len(F)]
rim = order[rim]


def chains(edges):
    """Edges joined end to end. Each has a direction already."""
    after = {}
    for a, b in edges:
        after.setdefault(int(a), []).append(int(b))
    ends = {int(b) for _, b in edges}
    out = []
    while any(after.values()):
        start = next((a for a in after if after[a] and a not in ends), None)
        if start is None:
            start = next(a for a in after if after[a])
        line = [start]
        while after.get(line[-1]):
            line.append(after[line[-1]].pop())
            if line[-1] == start:
                break
        out.append(line)
    return out


lip_rims = {}
for way, lab in (("top", 1), ("low", 2)):
    line = max(chains(rim[(owner == lab) & (abs(P[rim].mean(1)[:, 2] - face.line(P[rim].mean(1)[:, 0])) < 0.006)]), key=len)
    line = np.array(line if P[line[0], 0] < P[line[-1], 0] else line[::-1])
    lip_rims[way] = line
print("LIPS", {k: len(v) for k, v in lip_rims.items()}, "ends meet", lip_rims["top"][0] == lip_rims["low"][0], lip_rims["top"][-1] == lip_rims["low"][-1])
face.fit_lips(P, np.unique(np.concatenate(list(lip_rims.values()))))
lower = np.zeros(len(P), int)
lower[lip_rims["top"]] = 1
lower[lip_rims["low"]] = 2
ends = [lip_rims["top"][0], lip_rims["top"][-1]]
lower[ends] = 0

# Rounded sides for the fingers where they were cut apart.
def loops(edges):
    """Closed rounds of edges that never touch themselves."""
    after = {}
    for a, b in edges:
        after.setdefault(int(a), []).append(int(b))
    out = []
    for start in list(after):
        while after[start]:
            line = [start]
            while after.get(line[-1]):
                # where two rounds meet, stay with the same finger
                ways = after[line[-1]]
                b = ways.pop(next((i for i, w in enumerate(ways) if finger[w] == finger[line[-1]]), -1))
                if b in line:
                    k = line.index(b)
                    out.append(line[k:])
                    line = line[: k + 1]
                    if k == 0:
                        break
                else:
                    line.append(b)
            out.append(line)
    return [line for line in out if len(line) > 2]


def by_finger(line):
    """A cut goes down one finger and back up the next. Gives a round for each of them, and one for what is left at the web."""
    own = finger[line]
    turns = np.flatnonzero(own != np.roll(own, 1))
    if not len(turns):
        return [(line, int(own[0]))]
    line = line[turns[0] :] + line[: turns[0]]
    turns = [*(turns - turns[0]), len(line)]
    out, web = [], []
    for a, b in zip(turns, turns[1:]):
        t, run = int(finger[line[a]]), line[a:b]
        if t < 0:
            web += run
            continue
        # it starts and ends at the web, which is not cut
        if finger[line[a - 1]] < 0:
            run = [line[a - 1], *run]
        if finger[line[b % len(line)]] < 0 and line[b % len(line)] != run[0]:
            run = [*run, line[b % len(line)]]
        out.append((run, t))
        web += [run[0], run[-1]]
    web = [v for i, v in enumerate(web) if v != web[i - 1]]
    return [r for r in [*out, (web, -1)] if len(r[0]) > 2]


def lid(flat):
    """Triangles that close a round of points with the least area. It never leaves an edge out, even if the round crosses itself."""
    n = len(flat)
    cost, best = np.zeros((n, n)), np.zeros((n, n), int)
    for wide in range(2, n):
        for a in range(n - wide):
            b, k = a + wide, np.arange(a + 1, a + wide)
            u, v = flat[k] - flat[a], flat[b] - flat[a]
            total = cost[a, k] + cost[k, b] + abs(u[:, 0] * v[1] - u[:, 1] * v[0])
            i = int(total.argmin())
            cost[a, b], best[a, b] = total[i], k[i]
    out, todo = [], [(0, n - 1)]
    while todo:
        a, b = todo.pop()
        if b - a > 1:
            k = int(best[a, b])
            out.append((a, k, b))
            todo += [(a, k), (k, b)]
    return np.array(out)


new = []  # (points, triangles, part, lip, extra, skin vertex to copy weights and texture from, or weights)
mids = P[rim].mean(1)
at_hand = np.zeros(len(rim), bool)
for h in hands.values():
    at_hand |= (mids[:, 0] * h.s > h.wrist[0] * h.s - 0.075 * HAND) & (mids[:, 2] < h.wrist[2] + 0.02) & (mids[:, 2] > h.wrist[2] - 0.26 * HAND)
rounds = [r for line in loops(rim[at_hand & (owner != 1) & (owner != 2)]) if (finger[line] >= 0).any() for r in by_finger(line)]
times = np.bincount(np.concatenate([line for line, _ in rounds] or [[0]]).astype(int), minlength=len(P))
for line, t in rounds:
    # the cut follows single triangles, so even it out, and leave a little air between two fingers
    if t < 0:
        continue
    q, m = P[line].copy(), (finger[line] < 0) | (times[line] > 1)
    for i in range(40):
        to = (np.roll(q, 1, 0) + np.roll(q, -1, 0)) / 2
        q = q + (to - q) * (~m)[:, None] * [0.5 if i < 10 else 0, 0.5, 0.5 if i < 10 else 0]
    own = P[F[label == t]].reshape(-1, 3)
    away = -np.sign(np.median(own[:, 1]) - q[:, 1].mean())
    q[:, 1] -= away * 0.0006 * smooth(0, 0.008, q[:, 2].max() - q[:, 2]) * (times[line] < 2)
    P[line] = q
for line, t in rounds:
    q, own = P[line], P[F[label == t]].reshape(-1, 3) if t >= 0 else P[line] + [0, 0, 1]
    # The side of a finger is round, so the lid over the cut has a narrower ring standing out from the finger.
    # Work in the plane of the cut, with `out` pointing away from the finger.
    n, mean = len(q), q.mean(0)
    out = np.cross(q - mean, np.roll(q, -1, 0) - mean).sum(0)
    out /= np.linalg.norm(out) + 1e-12
    if out @ (np.median(own, 0) - mean) > 0:
        out = -out
    ax = np.cross(out, [0, 0, 1.0])
    ax /= np.linalg.norm(ax)
    flat = (q - mean) @ np.column_stack([ax, np.cross(out, ax)])
    step = np.linalg.norm(np.roll(flat, -1, 0) - flat, axis=1)
    run, whole = np.r_[0, np.cumsum(step)[:-1]], step.sum()
    apart = abs(run[:, None] - run[None])
    apart = np.minimum(apart, whole - apart)
    gap = np.linalg.norm(flat[:, None] - flat[None], axis=2)
    room = np.where(apart > np.minimum(0.012, whole * 0.3), gap, 0.02).min(1)
    along = np.roll(flat, -1, 0) - np.roll(flat, 1, 0)
    turn = np.sign((flat[:, 0] * np.roll(flat[:, 1], -1) - np.roll(flat[:, 0], -1) * flat[:, 1]).sum())
    inward = np.column_stack([-along[:, 1], along[:, 0]]) * turn
    inset = np.minimum(room * 0.27, 0.0042)
    for i in range(8):
        inward = np.roll(inward, 1, 0) + inward * 2 + np.roll(inward, -1, 0)
        inward /= np.linalg.norm(inward, axis=1)[:, None] + 1e-12
        inset = np.minimum(inset, (np.roll(inset, 1) + inset * 2 + np.roll(inset, -1)) / 4)
    # the ring may cross itself in a tight corner, so the plain cut says which points go together
    tri = lid(flat)
    if t < 0:
        new.append((q, tri, CAP, None, None, np.array(line)))
        continue
    i = np.arange(n)
    j = (i + 1) % n
    ring = q + (inward * inset[:, None]) @ np.array([ax, np.cross(out, ax)]) + out * (inset * 0.5)[:, None]
    both = np.vstack([q, ring])
    tri = np.vstack([tri + n, np.column_stack([i, j, j + n]), np.column_stack([i, j + n, i + n])])
    faces = np.cross(both[tri[:, 1]] - both[tri[:, 0]], both[tri[:, 2]] - both[tri[:, 0]]) @ out
    tri = np.where((faces < 0)[:, None], tri[:, ::-1], tri)
    new.append((both, tri, CAP, None, None, np.r_[line, line]))
print("CAPS", len(new), "longest", max((len(line) for line, _ in rounds), default=0))

body.vertex_groups.clear()
body.data.vertices.foreach_set("co", P.ravel().astype(np.float32))
body.data.update()

# Every vertex as a row of weights, one column per bone.
names = [b[0] for b in BONES]
col = {n: i for i, n in enumerate(names)}
nv = len(P)
W = np.zeros((nv, len(names)))


def nearest(at, much):
    """Weights from those of the closest three places."""
    tree = KDTree(len(at))
    for i, p in enumerate(at):
        tree.insert(p, i)
    tree.balance()
    for i, p in enumerate(P):
        for _, j, far in tree.find_n(p, 3):
            W[i] += much[j] / (far + 1e-4)


if "weights" in rules:
    # whoever sculpted the figure wrote down which bone moves what
    told = np.load(rules["weights"])
    much = np.zeros((len(told["points"]), len(names)))
    much[:, [col[n] for n in told["bones"]]] = told["weights"]
    nearest(told["points"] / BIG, much)
else:
    # The skeleton for a first guess at which bone moves what. Fingers and faces get theirs by hand further down.
    rig = bpy.data.objects.new("rig", bpy.data.armatures.new("rig"))
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for name, a, b, parent in BONES:
        e = rig.data.edit_bones.new(name)
        e.head, e.tail = J[a], J[b]
        if parent:
            e.parent = rig.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    # Blender's bone heat gives up on a mesh with holes and cuts, so a whole and simpler copy gets it and passes it on.
    # Clothes in thin layers defeat it too, and then it gets a copy that has them all melted together.
    for melted in (True,) if "hangs" in rules else (False, True):
        whole = full.copy()
        whole.data = full.data.copy()
        bpy.context.scene.collection.objects.link(whole)
        bpy.context.view_layer.objects.active = whole
        if melted:
            m = whole.modifiers.new("m", "REMESH")
            m.mode, m.voxel_size = "VOXEL", 0.011
            bpy.ops.object.modifier_apply(modifier="m")
            # the heat finds no answer at all if some loose piece has no bone in it, so only the body itself gets it
            whole.data.calc_loop_triangles()
            part_of = pieces(len(whole.data.vertices), np.array([t.vertices for t in whole.data.loop_triangles]))
            most = np.bincount(part_of).argmax()
            edit = bmesh.new()
            edit.from_mesh(whole.data)
            bmesh.ops.delete(edit, geom=[v for v in edit.verts if part_of[v.index] != most], context="VERTS")
            edit.to_mesh(whole.data)
            edit.free()
        d = whole.modifiers.new("d", "DECIMATE")
        d.ratio = min(1, 60000 / len(whole.data.polygons))
        bpy.ops.object.modifier_apply(modifier="d")
        bpy.ops.object.select_all(action="DESELECT")
        whole.select_set(True)
        rig.select_set(True)
        bpy.context.view_layer.objects.active = rig
        bpy.ops.object.parent_set(type="ARMATURE_AUTO")
        if melted or any(g.weight > 0.01 for v in whole.data.vertices for g in v.groups):
            break
        bpy.data.objects.remove(whole)
    heat = np.zeros((len(whole.data.vertices), len(names)))
    for v in whole.data.vertices:
        for g in v.groups:
            heat[v.index, col[whole.vertex_groups[g.group].name]] = g.weight
    nearest([v.co for v in whole.data.vertices], heat)
    bpy.data.objects.remove(whole)
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
print("WEIGHTS missing", int((W.sum(1) < 1e-4).sum()), "of", nv)
edges = np.array([e.vertices for e in body.data.edges])

if "weights" not in rules:
    # A sleeve or hem can catch weight from a limb it only hangs next to.
    side = P[:, 0]
    for n, s in (("L", 1), ("R", -1)):
        for b in ("uarm", "farm", "hand", "thigh", "shin", "foot"):
            W[(side * s) < -0.02, col[b + n]] = 0
        for b in ("thigh", "shin", "foot"):
            W[(P[:, 2] > 0.14) | (abs(P[:, 0]) > OUT_LEG), col[b + n]] = 0
        for b in ("farm", "hand"):
            W[side * s < OUT_ARM, col[b + n]] = 0
        W[side * s < OUT_UPPER, col["uarm" + n]] = 0
    skull = (P[:, 2] > HEAD_UP) & (abs(P[:, 0]) < HEAD_OUT)
    W[skull, :] = 0
    W[skull, col["head"]] = 1

# Things that hang next to one bone and belong to another. tools/sculpt.py wrote down what each spot of the figure is.
if "hangs" in rules:
    figure = np.load(rules["groups"])
    tree = KDTree(len(figure["at"]))
    for i, p in enumerate(figure["at"]):
        tree.insert(p, i)
    tree.balance()
    group = figure["names"][figure["who"][[tree.find(p)[1] for p in P]]]
    for name, bones in rules["hangs"].items():
        m = group == name
        W[m] = 0
        for bone, much in bones.items():
            if isinstance(much, dict):  # more and more of it from one height to another, and not the same in front and behind
                much = smooth(-much["from"], -much["to"], -P[m, 2]) * np.interp(-P[m, 1], [-0.03, 0.03], [much["back"], much["front"]])
            if bone in col:
                W[m, col[bone]] = much
            else:
                W[m, col[bone + "L"]], W[m, col[bone + "R"]] = much * (P[m, 0] > 0), much * (P[m, 0] <= 0)
        if next(iter(bones)) in col:
            W[m, col[next(iter(bones))]] += np.maximum(1 - W[m].sum(1), 0)
        print("HANGS", name, int(m.sum()))

for n in "LR":
    for b in ("fing", "fend"):
        W[:, col["hand" + n]] += W[:, col[b + n]]
        W[:, col[b + n]] = 0

# Fill gaps from the neighbours, then soften the creases a little.
def spread(W):
    out = np.zeros_like(W)
    np.add.at(out, edges[:, 0], W[edges[:, 1]])
    np.add.at(out, edges[:, 1], W[edges[:, 0]])
    return out / np.maximum(out.sum(1, keepdims=True), 1e-9)
for _ in range(200):
    empty = W.sum(1) < 1e-4
    if not empty.any():
        break
    W[empty] = spread(W)[empty]
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
for _ in range(8):
    W = 0.5 * W + 0.5 * spread(W)

# The front of the head is stiff, down to the chin and round under it.
stiff = smooth(face.hinge[1] * -1 - 0.01, face.hinge[1] * -1 + 0.04, -P[:, 1]) * smooth(face.chin - 0.012, face.chin + 0.004, P[:, 2])
stiff = np.maximum(stiff, face.under(P))
W *= (1 - stiff)[:, None]
W[:, col["head"]] += stiff

# From that guess to the real skeleton. Bones are listed with the joint they turn about and the bone they hang from.
at = {n: np.array(v) for n, v in J.items()}
SKELETON = [("pelvis", at["pelvis"], None), ("spine", at["spine"], "pelvis"), ("chest", at["chest"], "spine"),
            ("neck", at["neck"], "chest"), ("head", at["head"], "neck"), ("jaw", face.hinge, "head")]
for e, n in zip(face.eyes, "RL"):
    middle_ = np.array([e.c[0], -e.depth, e.c[1]])
    SKELETON += [(b + n, middle_, "head") for b in ("eye", "lidTop", "lidLow")]
part = lambda a, b, t: at[a] + (at[b] - at[a]) * t
for n in "LR":
    a, b, c_, k_, h_, f_ = (x + n for x in ("shoulder", "elbow", "wrist", "knee", "hip", "ankle"))
    SKELETON += [
        # the plain name is the bone at its full turn, 0 has the swing alone, and 1 is half way
        ("uarm0" + n, at[a], "chest"), ("uarm1" + n, at[a], "uarm0" + n), ("uarm" + n, at[a], "uarm0" + n),
        ("elbow" + n, at[b], "uarm" + n), ("farm" + n, at[b], "uarm" + n), ("farm1" + n, at[b], "farm" + n),
        ("farm2" + n, at[b], "farm" + n), ("hand" + n, at[c_], "farm2" + n),
        ("thigh0" + n, at[h_], "pelvis"), ("thigh1" + n, at[h_], "thigh0" + n), ("thigh" + n, at[h_], "thigh0" + n),
        ("knee" + n, at[k_], "thigh" + n), ("shin" + n, at[k_], "thigh" + n), ("foot" + n, at[f_], "shin" + n),
    ]
    for i, finger in enumerate(FINGERS):
        for j in range(3):
            SKELETON.append((f"{finger}{j + 1}{n}", hands[n].J[i][j] * [hands[n].s, 1, 1], f"{finger}{j}{n}" if j else "hand" + n))
NAMES = [b[0] for b in SKELETON]
at_ = {n: i for i, n in enumerate(NAMES)}
V = np.zeros((nv, len(NAMES)))
for n in ("pelvis", "spine", "chest", "neck", "head"):
    V[:, at_[n]] = W[:, col[n]]


def along(a, b):
    """How far each point is along a limb, from 0 to 1."""
    way = at[b] - at[a]
    return ((P - at[a]) @ way) / (way @ way)


def share(weight, t, bones, stops):
    """Hand a limb's weight to the bones along it."""
    for i, b in enumerate(bones):
        hat = np.interp(t, stops, np.eye(len(stops))[i])
        V[:, at_[b]] += weight * hat


for n, h in hands.items():
    for top, low, mid, joints, reach in (("uarm", "farm", "elbow", ("shoulder", "elbow", "wrist"), 0.034),
                                         ("thigh", "shin", "knee", ("hip", "knee", "ankle"), 0.05)):
        a, b, c_ = (x + n for x in joints)
        up, down = W[:, col[top + n]].copy(), W[:, col[low + n]].copy()
        t, r = along(a, b), along(b, c_)
        # half the bend goes to a joint of its own, or the inside of an elbow folds flat
        far = np.where(up > down, (1 - t) * np.linalg.norm(at[b] - at[a]), r * np.linalg.norm(at[c_] - at[b]))
        bend = np.clip(1 - abs(far) / reach, 0, 1) ** 1.2 * 0.85 * (up + down > 0.6)
        V[:, at_[mid + n]] = (up + down) * bend
        up, down = up * (1 - bend), down * (1 - bend)
        share(up, t, (top + "0" + n, top + "1" + n, top + n), (0.12, 0.45, 0.78))
        if low == "farm":
            share(down, r, ("farm" + n, "farm1" + n, "farm2" + n), (0.15, 0.52, 0.9))
        else:
            V[:, at_["shin" + n]] += down
    V[:, at_["foot" + n]] = W[:, col["foot" + n]]

    # Fingers
    if "hooves" in rules:
        V[:, at_["hand" + n]] = W[:, col["hand" + n]]
        continue
    hand = W[:, col["hand" + n]] + W[:, col["fing" + n]] + W[:, col["fend" + n]]
    mine = np.flatnonzero(hand > 0.004)
    q = P[mine] * [h.s, 1, 1]
    lab, cut = h.label(q), h.cut_label(q)
    label_of = np.full(len(P), -1)
    m = label // 10 == (1 if n == "L" else 2)
    label_of[F[m].ravel()] = np.repeat(label[m] % 10, 3)
    lab = np.where(label_of[mine] >= 0, label_of[mine], lab)
    G = np.zeros((len(mine), 16))  # the hand, then three for each finger
    step = lambda p, a, b, soft: smooth(-soft * HAND, soft * HAND, (q - p) @ ((b - a) / np.linalg.norm(b - a)))
    for i in range(1, 5):
        k0, k1, k2, tip = h.J[i]
        w1 = step(k0, k0, k1, 0.012)
        w2, w3 = step(k1, k0, k2, 0.0065), step(k2, k1, tip, 0.005)
        m = lab == i
        for j, w in enumerate((w1 * (1 - w2), w1 * w2 * (1 - w3), w1 * w2 * w3)):
            G[m, 1 + i * 3 + j] = w[m]
    root, k1, k2, tip = h.J[0]
    seg = lambda a, b: np.linalg.norm(q - (a + np.clip(((q - a) @ (b - a)) / ((b - a) @ (b - a)), 0, 1)[:, None] * (b - a)), axis=1)
    palm = np.minimum(seg(h.wrist * [h.s, 1, 1], h.J[1][0]), seg(h.wrist * [h.s, 1, 1], h.J[2][0]))
    own = np.where(label_of[mine] == 0, 1, np.where(label_of[mine] > 0, 0, smooth(-0.012 * HAND, 0.014 * HAND, palm - seg(root, k1))))
    w1 = own * smooth(-0.004 * HAND, 0.026 * HAND, (q - root) @ ((k1 - root) / np.linalg.norm(k1 - root)))
    w2, w3 = step(k1, root, k2, 0.009), step(k2, k1, tip, 0.006)
    G *= (1 - w1)[:, None]
    G[:, 1], G[:, 2], G[:, 3] = w1 * (1 - w2), w1 * w2 * (1 - w3), w1 * w2 * w3
    G[:, 0] = 1 - G[:, 1:].sum(1)
    # the skin between the fingers gives a little
    H = np.zeros((nv, 16))
    H[:, 0] = 1
    H[mine] = G
    loose = np.zeros(nv, bool)
    loose[mine[(cut < 0) & (label_of[mine] < 0)]] = True
    for _ in range(7):
        H[loose] = 0.4 * H[loose] + 0.6 * spread(H)[loose]
    H /= H.sum(1, keepdims=True)
    V[:, at_["hand" + n]] = hand * H[:, 0]
    for i, finger in enumerate(FINGERS):
        for j in range(3):
            V[:, at_[f"{finger}{j + 1}{n}"]] = hand * H[:, 1 + i * 3 + j]

# Armour that must not bend goes with one bone: whatever is of these kinds inside a box.
for plate in rules.get("rigid", []):
    made_of = np.load(rules["kinds"])
    spots = KDTree(len(made_of["points"]))
    for i, p in enumerate(made_of["points"]):
        spots.insert(p, i)
    spots.balance()
    kind = made_of["kind"][[spots.find(p)[1] for p in P]]
    stiff = np.isin(kind, plate["kinds"])
    for axis, n in ((P[:, 0], "side"), (-P[:, 1], "front"), (P[:, 2], "up")):
        low, high = plate["box"].get(n, (-9, 9))
        stiff &= (axis >= low) & (axis <= high)
    print("RIGID", plate["bone"], int(stiff.sum()))
    V[stiff] = 0
    V[stiff, at_[plate["bone"]]] = 1

# The face
jaw = face.jaw(P, lower) * V[:, at_["head"]]
V[:, at_["jaw"]] = jaw
V[:, at_["head"]] -= jaw
d = face.line(P[:, 0]) - P[:, 2]
u = np.clip(abs(P[:, 0] - face.mid) / face.half, 0, 1)
lip = np.where(lower == 1, 1, np.where(lower == 2, -1, -np.sign(d))) * np.exp(-((d / 0.0075) ** 2)) * np.sqrt(1 - u**2) * face.at_front(P, 0.04)

# A sculpted figure comes without a texture. Lay it out flat, with twice the room for the head, and a strip for the eyelids.
if "groups" in rules:
    much = 1 + smooth(face.chin - 0.09, face.chin, P[:, 2])
    flat = build("flat", P * much[:, None], F, UV, body.data.materials[0])
    bpy.ops.object.select_all(action="DESELECT")
    flat.select_set(True)
    bpy.context.view_layer.objects.active = flat
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=1.15, island_margin=0.0015, area_weight=0.6)
    bpy.ops.object.mode_set(mode="OBJECT")
    UV = triangles(flat.data)[1] * [1, 0.94]
    bpy.data.objects.remove(flat)
    material_ = body.data.materials[0]
    bpy.data.objects.remove(body)
    body = build("body", P, F, UV, material_)
    for i, e in enumerate(face.eyes):
        p, f = e.made[:2]
        q = p[f][:, :, [0, 2]]
        lo, hi = q.min((0, 1)), q.max((0, 1))
        print("LIDS", lo.round(4), hi.round(4))
        e.uv = (0.04 + 0.92 * (q - lo) / (hi - lo)) * [0.055 * (hi - lo)[0] / (hi - lo)[1], 0.055] + [0.002 + 0.2 * i, 0.9425]

# Everything that is not skin
corner_uv = np.zeros((nv, 2))
corner_uv[F.ravel()] = UV.reshape(-1, 2)
allP, allF, allUV, info, allV = [P], [F], [UV], [np.column_stack([np.full(nv, SKIN), lip, np.zeros(nv)])], [V]


def add(p, f, uv, about, weights):
    f = np.asarray(f, int)
    allF.append(f + sum(len(x) for x in allP))
    allP.append(np.asarray(p, float))
    allUV.append(uv)
    info.append(about)
    allV.append(weights)


for p, f, kind, _, _, src in new:
    uv = np.repeat(corner_uv[src[f[:, 0]]][:, None], 3, axis=1)
    add(p, f, uv, np.column_stack([np.full(len(p), CAP), np.zeros(len(p)), np.zeros(len(p))]), V[src])
for e, n in zip(face.eyes, "RL"):
    p, f, own, lash, weights = e.made
    w = np.zeros((len(p), len(NAMES)))
    for b, v in weights.items():
        w[:, at_[b if b == "head" else b + n]] = v
    add(p, f, e.uv, np.column_stack([np.full(len(p), LID), own, lash]), w)
top, low = P[lip_rims["top"]], P[lip_rims["low"]]
# nothing in the mouth may come out through the skin in front of it
skin_ = BVHTree.FromPolygons([Vector(p) for p in P], F.tolist())


def behind(p, first=0, corners=0.0):
    for i in range(first, len(p)):
        hit = skin_.ray_cast(Vector((p[i, 0], -1.0, p[i, 2])), Vector((0, 1, 0)))[0]
        if hit is not None:
            # towards the corners the lips go back with the jaw, and the upper teeth do not
            side = min(abs(p[i, 0] - face.mid) / face.half, 1)
            p[i, 1] = max(p[i, 1], hit.y + 0.0028 + corners * side**2)
    return p


for p, f, kind, l, x, weights, *flat in [*face.eyeballs(), *face.lining(top, low), *face.teeth(low), *face.tusks(), *face.tongue(low)]:
    tusk = kind == TOOTH and l[0] > 0
    if kind != EYE and not tusk:
        # the first ring of the lining is the edge of the lips itself
        behind(p, len(p) // 3 if kind == LINING else 0, 0.011 if kind == TOOTH else 0)
    w = np.zeros((len(p), len(NAMES)))
    for b, v in weights.items():
        w[:, at_[b]] = v
    # turn every triangle to face outwards, or into the mouth for its lining
    m, n_ = p[f].mean(1), np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    if kind == LINING or len(p) == 23 * 4:
        if len(p) == 23 * 4:
            want = np.tile([0, -1, 0], (len(f), 1)) + (m - [face.mid, m[:, 1].max(), 0]) * [30, 0, 0]
        else:
            want = [face.mid, -(face.front - 0.024), face.line(face.mid)] - m
    else:
        want = m - p.mean(0)
    wrong = (n_ * want).sum(1) < 0
    if tusk:
        wrong[:] = False
    if kind == LINING:
        # its folds would fool a test of single triangles, but the palate faces down and the floor of the mouth up
        wrong[:] = n_[np.asarray(x)[f].min(1) > 0.55, 2].sum() * np.sum(l) > 0
    f = np.where(wrong[:, None], f[:, ::-1], f)
    add(p, f, flat[0][f] if flat else np.zeros((len(f), 3, 2)), np.column_stack([np.full(len(p), kind), l, x]), w)

img = next(i for i in bpy.data.images if i.size[0])
print("TEXTURE", tuple(img.size))
if img.size[0] > TEX:
    img.scale(TEX, TEX)

# Put back the detail lost in the cut: bake the original's surface directions into a texture. They are stored in the
# model's own space, already turned the way glTF points its axes, so the game can use them without tangents.
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 1
if "weights" not in rules:
    bpy.data.objects.remove(rig)
body.modifiers.clear()
detail = bpy.data.images.new("detail", TEX, TEX, is_data=True)
nodes = body.data.materials[0].node_tree.nodes
links = body.data.materials[0].node_tree.links
target = nodes.new("ShaderNodeTexImage")
target.image = detail
nodes.active = target
material = body.data.materials[0]
full.data.materials.clear()
full.data.materials.append(bpy.data.materials.new("plain"))
full.data.polygons.foreach_set("use_smooth", np.ones(len(full.data.polygons), dtype=bool))
for o in bpy.data.objects:
    o.select_set(o in (full, body))
bpy.context.view_layer.objects.active = body
bpy.ops.object.bake(type="NORMAL", normal_space="OBJECT", normal_r="POS_X", normal_g="POS_Z", normal_b="NEG_Y",
                    use_selected_to_active=True, cage_extrusion=0.006, max_ray_distance=0.015, margin=6)
detail.pack()
tangent = nodes.new("ShaderNodeNormalMap")  # only so that the exporter includes the picture
links.new(target.outputs["Color"], tangent.inputs["Color"])
links.new(tangent.outputs["Normal"], next(n for n in nodes if n.type == "BSDF_PRINCIPLED").inputs["Normal"])

# Put it all together, on the final skeleton.
bpy.data.objects.remove(full)
bpy.data.objects.remove(body)
P, F, UV, info, V = (np.concatenate(x) for x in (allP, allF, allUV, info, allV))
P = P * BIG
SKELETON = [(n, np.multiply(p, BIG), parent) for n, p, parent in SKELETON]
sides = np.sort(F, axis=1)
good = np.zeros(len(F), bool)
good[np.unique(sides, axis=0, return_index=True)[1]] = True  # none twice
good &= (sides[:, 0] != sides[:, 1]) & (sides[:, 1] != sides[:, 2])
F, UV = F[good], UV[good]
body = build("body", P, F, UV, material)
top = np.argsort(-V, axis=1)[:, 4:]
np.put_along_axis(V, top, 0, 1)
V /= np.maximum(V.sum(1, keepdims=True), 1e-9)
for i, n in enumerate(NAMES):
    g = body.vertex_groups.new(name=n)
    for v in np.flatnonzero(V[:, i] > 0.004):
        g.add([int(v)], float(V[v, i]), "REPLACE")
rig = bpy.data.objects.new("rig", bpy.data.armatures.new("rig"))
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
for name, where, parent in SKELETON:
    e = rig.data.edit_bones.new(name)
    e.head, e.tail = where, np.add(where, (0, 0, 0.02))
    if parent:
        e.parent = rig.data.edit_bones[parent]
bpy.ops.object.mode_set(mode="OBJECT")
body.parent = rig
body.modifiers.new("rig", "ARMATURE").object = rig

# What the game has to know about this face and these hands, in its own axes: y up and z to the front.
turn = lambda p: [round(float(x) * BIG, 5) for x in (p[0], p[2], -p[1])]
body["fighter"] = json.dumps({
    "eyes": [{"colour": e["colour"], "size": e.get("size", 0.0056) / (2 * face.eyes[0].R)} for e in rules["eyes"]],
    # how far each lid turns to meet the other
    "shut": [round(float(np.arcsin((e.top[1] - e.c[1]) / e.R) - np.arcsin((e.low[1] - e.c[1]) / e.R)), 4) for e in face.eyes],
    "brow": face.brow * BIG,
    **({"big": BIG} if BIG != 1 else {}),
    **({"sleek": rules["sleek"]} if "sleek" in rules else {}),
    "chin": face.chin * BIG,
    "mouth": [round(float(x), 5) for x in (face.mid * BIG, face.line(face.mid) * BIG, face.half * BIG, (face.line(face.mid) - face.lip[[0, -1], 1].mean()) / face.half**2 / BIG)],
    "tips": {n: [turn(h.J[i][3] * [h.s, 1, 1]) for i in range(5)] for n, h in hands.items()},
})

# Soft shade where surfaces crowd together: under a hat brim, inside a hood, between the fingers.
scene.cycles.samples = 48
scene.world = bpy.data.worlds.new("w")
scene.world.light_settings.distance = 0.18
shade = body.data.color_attributes.new("shade", "FLOAT_COLOR", "POINT")
body.data.color_attributes.active_color = shade
bpy.ops.object.select_all(action="DESELECT")
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
ao = np.empty(len(body.data.vertices) * 4, dtype=np.float32)
shade.data.foreach_get("color", ao)
ao = np.where(info[:, 0] == SKIN, ao[::4], 1).astype(np.float32)
body.data.attributes.new("_SHADE", "FLOAT", "POINT").data.foreach_set("value", ao)
# what it is part of, how it goes with the lips, and how deep in the mouth or near the lashes
body.data.attributes.new("_PART", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", info.astype(np.float32).ravel())
body.data.color_attributes.remove(body.data.color_attributes["shade"])
for o in bpy.data.objects:
    o.select_set(o in (rig, body))
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_animations=False, export_image_format="JPEG",
                          export_jpeg_quality=93, export_tangents=False, export_skins=True, export_def_bones=False,
                          export_attributes=True, export_extras=True)
print("DONE", len(F), "triangles,", len(NAMES), "bones")
