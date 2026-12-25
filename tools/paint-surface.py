"""Second half of giving a rigged fighter real surfaces: skin, hair, cloth, leather and metal.

    python tools/paint-surface.py models/nova.glb nova.npz models/nova.surface.json [check.png]

Needs numpy, scipy and pillow. The .npz comes from tools/bake-surface.py. The .json says what the fighter wears, and
docs/adding-a-fighter.md explains it. Run it on a model straight from tools/rig-model.py, not on one already painted.
check.png gets the front and back, coloured by material.
"""
import io
import json
import struct
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree

from simplify import simplify

GLB, MAPS, RULES = sys.argv[1:4]
CHECK = sys.argv[4] if len(sys.argv) > 4 else None
FAR = 34000  # triangles of the lighter version that the game shows when the camera is not close

# name: roughness, metal, close-up pattern (0 none, 1 leather, 2 plain weave, 3 denim), colour in check.png
KINDS = {
    "skin": (0.62, 0, 0, (255, 170, 140)),
    "hair": (0.68, 0, 0, (120, 60, 200)),
    "cotton": (0.88, 0, 2, (240, 240, 220)),
    "denim": (0.8, 0, 3, (40, 80, 220)),
    "suede": (0.86, 0, 1, (120, 70, 30)),
    "leather": (0.44, 0, 1, (60, 30, 10)),
    "metal": (0.3, 1, 0, (255, 230, 0)),
    "felt": (0.9, 0, 0, (200, 150, 80)),
    "silk": (0.46, 0, 0, (220, 20, 20)),
    "fire": (0.7, 0, 0, (255, 120, 0)),  # glows by itself. Only for sculpted fighters
}
NAMES = list(KINDS)
SKIN, HAIR, LEATHER, FIRE = (NAMES.index(n) for n in ("skin", "hair", "leather", "fire"))
RGB_XYZ = np.array([[0.4124, 0.2126, 0.0193], [0.3576, 0.7152, 0.1192], [0.1805, 0.0722, 0.9505]])
WHITE = np.array([0.9505, 1, 1.089])


def lab(c):
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92) @ RGB_XYZ / WHITE
    f = np.where(c > 0.008856, np.cbrt(c), 7.787 * c + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


def rgb(c):
    y = (c[..., 0] + 16) / 116
    f = np.stack([y + c[..., 1] / 500, y, y - c[..., 2] / 200], -1)
    c = np.where(f > 0.206893, f**3, (f - 16 / 116) / 7.787) * WHITE @ np.linalg.inv(RGB_XYZ)
    c = np.clip(c, 0, 1)
    return np.where(c > 0.0031308, 1.055 * c ** (1 / 2.4) - 0.055, 12.92 * c)


def blur(a, r):
    return nd.gaussian_filter(a.astype(float), (r, r) + (0,) * (a.ndim - 2))


def bytes_(a):
    return (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)


raw = open(GLB, "rb").read()
size = struct.unpack("<I", raw[12:16])[0]
gltf = json.loads(raw[20 : 20 + size])
blob = bytearray(raw[28 + size : 28 + size + struct.unpack("<I", raw[20 + size : 24 + size])[0]])
material = gltf["materials"][0]
pbr = material["pbrMetallicRoughness"]
if "metallicRoughnessTexture" in pbr:
    sys.exit(f"{GLB} is already painted: make it again with tools/rig-model.py first")
base = gltf["images"][gltf["textures"][pbr["baseColorTexture"]["index"]]["source"]]
view = gltf["bufferViews"][base["bufferView"]]
start = view.get("byteOffset", 0)

maps = np.load(MAPS)
hit, pos = maps["hit"], maps["pos"]
picture = Image.open(io.BytesIO(blob[start : start + view["byteLength"]])).convert("RGB").resize(hit.shape[::-1])
colour = np.asarray(picture) / 255
rules = json.load(open(RULES))
own = np.load(rules["kinds"]) if "kinds" in rules else {}
if "colour" in own:
    colour = own["colour"].astype(float)
look = lab(colour)
side, front, up = abs(pos[..., 0]), -pos[..., 1], pos[..., 2]

# Each texel is whichever allowed material has the nearest colour, then takes the majority of its neighbours.
best = np.full(hit.shape, np.inf)
kind = np.zeros(hit.shape, int)
for rule in rules["parts"]:
    inside = hit.copy()
    for axis, name in ((up, "up"), (side, "side"), (front, "front")):
        low, high = rule.get(name, (-9, 9))
        inside &= (axis >= low) & (axis <= high)
    for c in rule["colours"]:
        want = lab(np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)]) / 255)
        far = ((look - want) ** 2 * [0.35, 1, 1]).sum(-1)
        nearer = inside & (far < best)
        best[nearer] = far[nearer]
        kind[nearer] = NAMES.index(rule["kind"])
# a fighter sculpted by a script already knows what everything is made of
if "kinds" in rules:
    kind = own["kind"].astype(int)
    kind = kind[np.ix_(*(np.arange(n) * kind.shape[i] // n for i, n in enumerate(hit.shape)))]
kind = np.stack([nd.uniform_filter(((kind == i) & hit).astype(np.float32), 7) for i in range(len(NAMES))], -1).argmax(-1)
skin, hair = hit & (kind == SKIN), hit & (kind == HAIR)
eye_side, eye_up = rules["eyes"]
eyes = hit & (front > 0.03) & (((side - eye_side) / 0.0135) ** 2 + ((up - eye_up) / 0.0055) ** 2 < 1)
around = hit & (front > 0.03) & (((side - eye_side) / 0.024) ** 2 + ((up - eye_up) / 0.013) ** 2 < 1)
face = skin & (up > rules["chin"])

# What light does.
ao, cavity = (blur(np.where(hit, maps[n], 1), 0.8) for n in ("ao", "cavity"))
bright = look[..., 0] / 100
fine = bright - blur(bright, 6)
rough = np.array([k[0] for k in KINDS.values()])[kind]
oily = np.exp(-((side / 0.035) ** 2) - ((up - eye_up + 0.04) / 0.07) ** 2)  # forehead, nose and lips
powder = rules.get("powder", 0)  # 1 for a face that hardly shines
rough = np.where(skin & (front > 0), rough - 0.1 * oily * (1 - powder) + 0.14 * powder, rough)
rough = np.clip(rough - fine * np.where(kind == LEATHER, 1.6, 0.9) + (1 - cavity) * 0.12, 0.12, 1)
metal = np.array([k[1] for k in KINDS.values()])[kind]
weave = np.array([k[2] for k in KINDS.values()])[kind]

# Colour. Meshy paints stubble as grey smears, which look like dirt under real light: give them the warmth of skin.
warm = look.copy()
least = 9 + 0.13 * look[..., 0]
warm[..., 1] = np.maximum(look[..., 1], least * 0.9)
warm[..., 2] = np.maximum(look[..., 2], least * 1.15)
soft = blur(face & ~eyes, 2)[..., None] * ("kinds" not in rules)  # greasepaint stays white
colour = colour * (1 - soft) + rgb(warm) * soft
# Crisper, most of all around the eyes.
colour = colour[tuple(nd.distance_transform_edt(~hit, return_distances=False, return_indices=True))]
crisp = blur(np.where(around, 1.5, np.where(face, 0.8, 0.45)), 2)[..., None]
colour = np.clip(colour + crisp * (colour - blur(colour, 1.6)), 0, 1)
# Light painted into the hair goes, and the gaps between locks get darker.
# Skin painted among the hair on top of the head by mistake is dyed like the hair.
if hair.any() and "kinds" not in rules:
    locks = [lab(np.array([int(c[i : i + 2], 16) for i in (1, 3, 5)]) / 255) for r in rules["parts"] if r["kind"] == "hair" for c in r["colours"]]
    locks = np.array(locks)
    stray = look - locks.mean(0)
    stray = hair & (up > eye_up + 0.05) & (np.hypot(stray[..., 1], stray[..., 2]) > np.hypot(*np.ptp(locks, 0)[1:]) + 9)
    dyed = np.concatenate([np.minimum(look[..., :1], locks[:, 0].max()), np.broadcast_to(locks.mean(0)[1:], look.shape[:2] + (2,))], -1)
    soft = blur(stray, 1.5)[..., None]
    colour = colour * (1 - soft) + rgb(dyed) * soft
soft = blur(hair, 1)[..., None]
bright = colour @ [0.3, 0.59, 0.11]
top = 0.42 if "kinds" not in rules else 0.8
dim = np.where(bright > top, top + (bright - top) * 0.45, bright) / np.maximum(bright, 0.02)
colour = colour * (1 - soft) + colour * (dim * (0.45 + 0.55 * cavity))[..., None] * soft


def spread(*channels):
    """Fill the gaps between the texture's pieces, so that no seam shows."""
    nearest = tuple(nd.distance_transform_edt(~hit, return_distances=False, return_indices=True))
    return np.stack([bytes_(c)[nearest] for c in channels], -1)


def store(picture, quality):
    out = io.BytesIO()
    Image.fromarray(picture).save(out, "JPEG", quality=quality, subsampling=0)
    blob.extend(b"\0" * (-len(blob) % 4))
    gltf["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": out.tell()})
    blob.extend(out.getvalue())
    return {"bufferView": len(gltf["bufferViews"]) - 1, "mimeType": "image/jpeg"}


def texture(picture):
    gltf["images"].append(store(picture, 93))
    gltf["textures"].append({**gltf["textures"][0], "source": len(gltf["images"]) - 1})
    return {"index": len(gltf["textures"]) - 1}


base.update(store(bytes_(colour), 95))
pbr.update(metallicRoughnessTexture=texture(spread(ao * (0.55 + 0.45 * cavity), rough, metal)), metallicFactor=1, roughnessFactor=1)
# glTF has no place for "what is this made of", so it travels as the glow texture, which src/puppet.ts never lights up.
# Both skin and hair at once is what burns.
material.update(emissiveTexture=texture(spread(skin | (kind == FIRE), hair | (kind == FIRE), weave / 3)), emissiveFactor=[1, 1, 1])


def numbers(i):
    a = gltf["accessors"][i]
    v = gltf["bufferViews"][a["bufferView"]]
    kind = {5121: np.uint8, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a["componentType"]]
    wide = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
    at = v.get("byteOffset", 0) + a.get("byteOffset", 0)
    return np.frombuffer(bytes(blob), kind, a["count"] * wide, at).reshape(-1, wide)


# New eyelids lie on the old skin. Where they end they take over its direction, or the light would show the seam.
has = gltf["meshes"][0]["primitives"][0]["attributes"]
points, ways, spots, part = (numbers(has[n]) for n in ("POSITION", "NORMAL", "TEXCOORD_0", "_PART"))
part = part[:, 0].round()
seen = gltf["images"][gltf["textures"][material["normalTexture"]["index"]]["source"]]
seen = gltf["bufferViews"][seen["bufferView"]]
seen = np.asarray(Image.open(io.BytesIO(blob[seen.get("byteOffset", 0) :][: seen["byteLength"]])).convert("RGB")) / 127.5 - 1
lids, old = np.flatnonzero(part == 5), np.flatnonzero((part == 0) & (points[:, 2] > 0.02))
if len(lids) and len(old):
    far_, near_ = cKDTree(points[old]).query(points[lids], k=6)
    uv = spots[old[near_]] % 1
    there = seen[(uv[..., 1] * seen.shape[0]).astype(int), (uv[..., 0] * seen.shape[1]).astype(int)].mean(1)
    there /= np.linalg.norm(there, axis=1)[:, None]
    k = np.clip((0.0075 - far_[:, 0]) / 0.0055, 0, 1)[:, None]
    k = k * k * (3 - 2 * k)
    new = ways.copy()
    new[lids] = ways[lids] * (1 - k) + there * k
    new[lids] /= np.linalg.norm(new[lids], axis=1)[:, None]
    a = gltf["accessors"][has["NORMAL"]]
    at = gltf["bufferViews"][a["bufferView"]].get("byteOffset", 0) + a.get("byteOffset", 0)
    blob[at : at + new.nbytes] = new.astype(np.float32).tobytes()

# A second list of triangles over the same points. Heads and hands keep more of theirs.
shape = gltf["meshes"][0]["primitives"][0]
has = shape["attributes"]
bones = [gltf["nodes"][i]["name"] for i in gltf["skins"][0]["joints"]]
most = np.take_along_axis(numbers(has["JOINTS_0"]), numbers(has["WEIGHTS_0"]).argmax(1)[:, None], 1).ravel()
fine_ = np.array([n.startswith(("head", "jaw", "eye", "lid", "hand", "thumb", "index", "middle", "ring", "little")) for n in bones])
keep = np.where(fine_[most], 2.0, 1.0)
keep[np.isin(numbers(has["_PART"])[:, 0].round(), (1, 5))] = 6  # an eye whose lids have holes is seen from any distance
light = simplify(numbers(has["POSITION"]), numbers(has["TEXCOORD_0"]), numbers(shape["indices"]).reshape(-1, 3).astype(int), keep, FAR)
print("LIGHT", len(light), "triangles")
blob.extend(b"\0" * (-len(blob) % 4))
gltf["bufferViews"].append({"buffer": 0, "byteOffset": len(blob), "byteLength": light.nbytes, "target": 34963})
blob.extend(light.tobytes())
gltf["accessors"].append({"bufferView": len(gltf["bufferViews"]) - 1, "componentType": 5125, "count": light.size, "type": "SCALAR"})
gltf["meshes"].append({"name": "far", "primitives": [{**shape, "indices": len(gltf["accessors"]) - 1}]})
body = next(n for n in gltf["nodes"] if "mesh" in n)
gltf["nodes"].append({"name": "far", "mesh": len(gltf["meshes"]) - 1, "skin": body["skin"]})
gltf["scenes"][0]["nodes"].append(len(gltf["nodes"]) - 1)

# The old colour picture is still in the file: leave out every part that nothing points to any more.
used = {v for a in gltf["accessors"] if (v := a.get("bufferView")) is not None} | {i["bufferView"] for i in gltf["images"]}
packed, views, moved = bytearray(), [], {}
for i, v in enumerate(gltf["bufferViews"]):
    if i not in used:
        continue
    moved[i] = len(views)
    packed.extend(b"\0" * (-len(packed) % 4))
    at = v.get("byteOffset", 0)
    views.append({**v, "byteOffset": len(packed)})
    packed.extend(blob[at : at + v["byteLength"]])
for thing in gltf["accessors"] + gltf["images"]:
    if "bufferView" in thing:
        thing["bufferView"] = moved[thing["bufferView"]]
packed.extend(b"\0" * (-len(packed) % 4))
gltf["bufferViews"] = views
gltf["buffers"][0]["byteLength"] = len(packed)
text = json.dumps(gltf, separators=(",", ":")).encode()
text += b" " * (-len(text) % 4)
with open(GLB, "wb") as f:
    f.write(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(text) + len(packed), len(text), b"JSON") + text)
    f.write(struct.pack("<I4s", len(packed), b"BIN\0") + packed)

for i, n in enumerate(NAMES):
    share = ((kind == i) & hit).sum() / hit.sum()
    if share:
        print(f"{n:8} {share:6.1%}")
if CHECK:
    tint = np.array([k[3] for k in KINDS.values()], np.uint8)[kind]
    tint[eyes] = (0, 255, 0)
    H = 1400
    sheets = []
    for way in (1, -1):
        sheet = np.full((H, H // 2, 3), 60, np.uint8)
        order = np.argsort(front[hit] * way)
        col = ((pos[..., 0][hit] * way + 0.5) * (H // 2 - 2)).astype(int)[order]
        row = ((0.96 - up[hit]) / 1.92 * (H - 2)).astype(int)[order]
        ok = (col >= 0) & (col < H // 2 - 1) & (row >= 0) & (row < H - 1)
        for a in (0, 1):
            for b in (0, 1):
                sheet[row[ok] + a, col[ok] + b] = tint[hit][order][ok]
        sheets.append(sheet)
    Image.fromarray(np.hstack(sheets)).save(CHECK)
