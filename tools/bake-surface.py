"""First half of giving a rigged fighter real surfaces: where each texel is on the body, and how closed in it is.

    blender -b --factory-startup -P tools/bake-surface.py -- meshy-original.glb models/nova.glb nova.npz [as it is]

The second half is tools/paint-surface.py.
"""
import sys

import bmesh
import bpy
import numpy as np

RAW, GLB, OUT, *AS_IS = sys.argv[sys.argv.index("--") + 1 :][:4]
N = 2048

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
body = next(o for o in bpy.data.objects if o.type == "MESH" and len(o.data.vertices) > 1000)
for o in bpy.data.objects:
    if o.type == "ARMATURE":
        o.data.pose_position = "REST"

# Eyes, teeth and whatever else rig-model.py made have no place of their own in the texture. Eyelids do.
parts = np.empty(len(body.data.vertices) * 3, np.float32)
body.data.attributes["_PART"].data.foreach_get("vector", parts)
made = np.isin(np.round(parts[::3]), (1, 2, 3, 4, 6))
b = bmesh.new()
b.from_mesh(body.data)
bmesh.ops.delete(b, geom=[v for v in b.verts if made[v.index]], context="VERTS")
b.to_mesh(body.data)
b.free()

# The original, at the size and place that rig-model.py gives a fighter. One whose joints were given stays as it is.
bpy.ops.import_scene.gltf(filepath=RAW)
full = next(o for o in bpy.context.selected_objects if o.type == "MESH")
bpy.context.view_layer.objects.active = full
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
co = np.empty(len(full.data.vertices) * 3, np.float32)
full.data.vertices.foreach_get("co", co)
co = co.reshape(-1, 3)
lo, hi = co.min(0), co.max(0)
if not AS_IS:
    co = (co - [(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]) * (1.9 / (hi[2] - lo[2]))
full.data.vertices.foreach_set("co", co.ravel().astype(np.float32))
full.data.update()

# On the processor: Blender's Metal kernels can hang when it runs without a window.
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.world = bpy.data.worlds.new("w")
paint = bpy.data.materials.new("bake")
paint.use_nodes = True
nodes, links = paint.node_tree.nodes, paint.node_tree.links
for o in (body, full):
    o.data.materials.clear()
body.data.materials.append(paint)
plain = bpy.data.materials.new("full")
full.data.materials.append(plain)
target = nodes.new("ShaderNodeTexImage")
nodes.active = target


def bake(name, **how):
    image = bpy.data.images.new(name, N, N, alpha=True, float_buffer=True, is_data=True)
    target.image = image
    for o in bpy.data.objects:
        o.select_set(o is body or (o is full and "use_selected_to_active" in how))
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.bake(margin=8, **how)
    px = np.empty(N * N * 4, np.float32)
    image.pixels.foreach_get(px)
    return px.reshape(N, N, 4)[::-1]


where, add, glow = (nodes.new(t) for t in ("ShaderNodeNewGeometry", "ShaderNodeVectorMath", "ShaderNodeEmission"))
add.inputs[1].default_value = (2, 2, 2)  # keeps every position above 0, so that 0 means nothing was baked there
links.new(where.outputs["Position"], add.inputs[0])
links.new(add.outputs[0], glow.inputs[0])
links.new(glow.outputs[0], next(n for n in nodes if n.type == "OUTPUT_MATERIAL").inputs[0])
full.hide_render = True
scene.cycles.samples = 1
pos = bake("pos", type="EMIT")

full.hide_render = False
# the same on the original, for those that are painted by their place on it
glow_ = paint.copy()
full.data.materials[0] = glow_
spot = bake("spot", type="EMIT", use_selected_to_active=True, cage_extrusion=0.006, max_ray_distance=0.015)
# but not on whatever hangs in front of it or lies behind
near = (spot[..., :1] > 0.5) & (np.linalg.norm(spot - pos, axis=-1, keepdims=True) < 0.004)
spot = np.where(near, spot[..., :3], pos[..., :3]) - 2
full.data.materials[0] = plain
scene.cycles.samples = 32
shade = {}
for name, reach in (("ao", 0.2), ("cavity", 0.02)):
    scene.world.light_settings.distance = reach
    shade[name] = bake(name, type="AO", use_selected_to_active=True, cage_extrusion=0.006, max_ray_distance=0.015)[..., 0]
# `shift` and `size` lead from there back to where the original stood
np.savez(OUT, pos=pos[..., :3] - 2, hit=pos[..., 0] > 0.5, spot=spot, shift=np.array([(lo[0] + hi[0]) / 2, 0, (lo[2] + hi[2]) / 2]), size=1.9 / (hi[2] - lo[2]), **shade)
