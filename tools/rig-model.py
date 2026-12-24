"""Turn a Meshy character (GLB, about a million triangles, no skeleton) into a fighter the game can pose.

    blender -b --factory-startup -P tools/rig-model.py -- in.glb out.glb [triangles] [texture size]

The character must stand upright facing the viewer, arms out in an A shape, feet apart: Meshy's "A-pose".
"""
import sys

import bpy
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1 :]
SRC, OUT = args[0], args[1]
TRIS = int(args[2]) if len(args) > 2 else 26000
TEX = int(args[3]) if len(args) > 3 else 2048

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
body = next(o for o in bpy.data.objects if o.type == "MESH")
for o in list(bpy.data.objects):
    if o is not body:
        bpy.data.objects.remove(o)
bpy.context.view_layer.objects.active = body
body.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
body.name = body.data.name = "body"

# Stand on the ground, 1.9 units tall, whatever size it came in.
co = np.empty(len(body.data.vertices) * 3, dtype=np.float32)
body.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
lo, hi = co.min(0), co.max(0)
k = 1.9 / (hi[2] - lo[2])
co = (co - [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]) * k
body.data.vertices.foreach_set("co", co.ravel().astype(np.float32))

bpy.ops.object.mode_set(mode="EDIT")
bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.mesh.remove_doubles(threshold=1e-5)
bpy.ops.mesh.delete_loose()
bpy.ops.object.mode_set(mode="OBJECT")
d = body.modifiers.new("d", "DECIMATE")
d.ratio = min(1, TRIS / sum(len(p.vertices) - 2 for p in body.data.polygons))
d.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier="d")
bpy.ops.object.shade_smooth()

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

BONES = [("pelvis", "pelvis", "spine", None), ("spine", "spine", "chest", "pelvis"), ("chest", "chest", "neck", "spine"),
         ("neck", "neck", "head", "chest"), ("head", "head", "crown", "neck")]
for n in "LR":
    BONES += [(f"uarm{n}", f"shoulder{n}", f"elbow{n}", "chest"), (f"farm{n}", f"elbow{n}", f"wrist{n}", f"uarm{n}"),
              (f"hand{n}", f"wrist{n}", f"tip{n}", f"farm{n}"), (f"thigh{n}", f"hip{n}", f"knee{n}", "pelvis"),
              (f"shin{n}", f"knee{n}", f"ankle{n}", f"thigh{n}"), (f"foot{n}", f"ankle{n}", f"toe{n}", f"shin{n}")]
    # Fingers move as one mitten with two hinges, enough to make a fist. They get their weights by hand below.
    J["knuckle" + n], J["mid" + n] = (J["wrist" + n].lerp(J["tip" + n], t) for t in (0.6, 0.88))
    BONES += [(f"fing{n}", f"knuckle{n}", f"mid{n}", f"hand{n}"), (f"fend{n}", f"mid{n}", f"tip{n}", f"fing{n}")]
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
body.select_set(True)
rig.select_set(True)
bpy.ops.object.parent_set(type="ARMATURE_AUTO")

# Every vertex as a row of weights, one column per bone.
names = [b[0] for b in BONES]
col = {n: i for i, n in enumerate(names)}
nv = len(body.data.vertices)
W = np.zeros((nv, len(names)))
for v in body.data.vertices:
    for g in v.groups:
        W[v.index, col[body.vertex_groups[g.group].name]] = g.weight
P = np.array([v.co for v in body.data.vertices])
print("WEIGHTS missing", int((W.sum(1) < 1e-4).sum()), "of", nv)
edges = np.array([e.vertices for e in body.data.edges])

# A sleeve or hem can catch weight from a limb it only hangs next to.
side = P[:, 0]
for n, s in (("L", 1), ("R", -1)):
    for b in ("uarm", "farm", "hand", "thigh", "shin", "foot"):
        W[(side * s) < -0.02, col[b + n]] = 0
    for b in ("thigh", "shin", "foot"):
        W[(P[:, 2] > 0.14) | (abs(P[:, 0]) > 0.3), col[b + n]] = 0
    for b in ("farm", "hand"):
        W[side * s < 0.235, col[b + n]] = 0
    W[side * s < 0.1, col["uarm" + n]] = 0
W[P[:, 2] > 0.74, :] = 0
W[P[:, 2] > 0.74, col["head"]] = 1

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
for _ in range(3):
    W = 0.5 * W + 0.5 * spread(W)
for n, s in (("L", 1), ("R", -1)):
    thumb = side * s < J["tip" + n].x * s - 0.032
    hand = W[:, col["hand" + n]].copy()
    past = lambda j: np.where(thumb, 0, np.clip((J[j + n].z + 0.009 - P[:, 2]) / 0.018, 0, 1))
    a, b = past("knuckle"), past("mid")
    W[:, col["hand" + n]] = hand * (1 - a)
    W[:, col["fing" + n]] = hand * a * (1 - b)
    W[:, col["fend" + n]] = hand * a * b
top = np.argsort(-W, axis=1)[:, 4:]
np.put_along_axis(W, top, 0, 1)
W /= np.maximum(W.sum(1, keepdims=True), 1e-9)
body.vertex_groups.clear()
for n in names:
    g = body.vertex_groups.new(name=n)
    for i in np.flatnonzero(W[:, col[n]] > 0.004):
        g.add([int(i)], float(W[i, col[n]]), "REPLACE")

img = next(i for i in bpy.data.images if i.size[0])
print("TEXTURE", tuple(img.size))
if img.size[0] > TEX:
    img.scale(TEX, TEX)

def flatten(px, r):
    """Kuwahara filter: smooths photo grain into flat patches but keeps edges sharp, like paint on a cel."""
    h, w = px.shape[:2]
    pad = np.pad(px.astype(np.float64), ((r, r), (r, r), (0, 0)), mode="edge")
    def box(a):  # mean of every (r+1) square, by its top left corner
        c = np.pad(a.cumsum(0).cumsum(1), ((1, 0), (1, 0), (0, 0)))
        n = r + 1
        return (c[n:, n:] - c[:-n, n:] - c[n:, :-n] + c[:-n, :-n]) / n**2
    mean = box(pad)
    var = (box(pad**2) - mean**2).sum(2)
    corners = [(0, 0), (0, r), (r, 0), (r, r)]
    best = np.argmin([var[y : y + h, x : x + w] for y, x in corners], axis=0)
    out = np.empty_like(px)
    for i, (y, x) in enumerate(corners):
        out[best == i] = mean[y : y + h, x : x + w][best == i]
    return out

px = np.empty(img.size[0] * img.size[1] * 4, dtype=np.float32)
img.pixels.foreach_get(px)
px = px.reshape(img.size[1], img.size[0], 4)
px[..., :3] = flatten(px[..., :3], max(1, TEX // 512))
img.pixels.foreach_set(px.ravel())
img.update()
img.pack()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_animations=False, export_image_format="JPEG",
                          export_jpeg_quality=88, export_tangents=False, export_skins=True, export_def_bones=False)
print("DONE tris", len(body.data.polygons), {k: tuple(round(c, 3) for c in v) for k, v in J.items()})
