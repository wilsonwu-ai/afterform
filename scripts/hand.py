"""Prepare a hand and partial forearm from the MakeHuman CC0 mesh and weights."""

from pathlib import Path
import gzip, json
import numpy as np

root = Path(__file__).resolve().parents[1]
data = root / ".tools/extensions/blender_org/mpfb/data"
groups, coords = {}, []
for line in (data / "3dobjs/base.obj").read_text().splitlines():
    if line.startswith("v "):
        coords.append([float(x) for x in line.split()[1:]])
    if line.startswith("g "):
        group = groups.setdefault(line[2:], [])
    if line.startswith("f "):
        group.append([int(x.split("/")[0]) - 1 for x in line.split()[1:]])
verts = np.array(coords)
for name, scale in [
    ("macrodetails/caucasian-female-young", 0.5),
    ("macrodetails/asian-female-young", 0.5),
    ("hands/l-hand-fingers-length-incr", 0.22),
    ("hands/l-hand-fingers-diameter-decr", 0.18),
]:
    with gzip.open(data / ("targets/" + name + ".target.gz"), "rt") as lines:
        for line in lines:
            if not line[0].isdigit():
                continue
            i, *delta = line.split()
            verts[int(i)] += np.array(delta, float) * scale


def unit(a):
    return a / np.linalg.norm(a)


def joint(name):
    return verts[np.unique(groups["joint-l-" + name])].mean(axis=0)


wrist = joint("hand")
fingers = np.array(
    [[joint(f"finger-{d}-{b}") for b in range(1, 5)] for d in range(1, 6)]
)
y = unit(wrist - fingers[2, 0])
z = unit(np.cross(fingers[4, 0] - fingers[1, 0], y))
x = np.cross(y, z)
mat = np.array([x, y, z]).T
P = (verts - wrist) @ mat
bones = json.loads((data / "rigs/standard/weights.mixamo.json").read_text())["weights"]
names = ["ForeArm", "Hand"] + [
    "Hand" + finger + str(i)
    for finger in ("Thumb", "Index", "Middle", "Ring", "Pinky")
    for i in range(1, 4)
]
weights = np.zeros((len(verts), 17))
for col, name in enumerate(names):
    for i, value in bones["mixamorig:Left" + name]:
        weights[i, col] = value
faces = [f for f in groups["body"] if np.all(weights[f].sum(axis=1) > 0.01)]
used, inv = np.unique(faces, return_inverse=True)
joints = (fingers - wrist) @ mat
V = P[used]
W = weights[used]
W /= W.sum(axis=1, keepdims=True)
# Slightly lengthen the fingertips and shape a tapered nail on the dorsal surface.
nail = np.zeros(len(V))
for i, (a, b) in enumerate(joints[:, 2:]):
    down = unit(b - a)
    side = unit(np.cross([-0.92, 0, 0.35] if i == 0 else [0, 0, 1], down))
    up = np.cross(down, side)
    coords = (V - b) @ np.array([side, down, up]).T
    digit = W[:, 4 + i * 3] > 0.5
    u, v, h = coords.T
    mid = np.mean(u[digit & (v > -0.06)])
    edge = np.max(h[digit & (v > -0.08)])
    on_nail = digit & (v > -0.138) & (h > edge - 0.024) & (np.abs(u - mid) < 0.052)
    extension = np.maximum(0, (v + 0.115) * 0.9) * on_nail
    V += np.outer(extension, down) - np.outer(extension * (u - mid) * 5, side)
    nail[on_nail] = 1


# Catmull-Clark subdivision carries skin weights and the nail mask with the surface.
def refine(points, quads):
    vertex_faces = [[] for _ in points]
    edge_faces = {}
    centers = points[quads].mean(axis=1)
    for j, face in enumerate(quads):
        for a, b in zip(face, np.roll(face, -1)):
            edge_faces.setdefault(tuple(sorted((a, b))), []).append(j)
            vertex_faces[a].append(j)
    edges = list(edge_faces)
    midpoint = points[edges].mean(axis=1)
    edgepoints = midpoint.copy()
    vertex_edges = [[] for _ in points]
    edge_indices = {}
    for i, (a, b) in enumerate(edges):
        edge_indices[(a, b)] = edge_indices[(b, a)] = i + len(points)
        incident = edge_faces[(a, b)]
        if len(incident) == 2:
            edgepoints[i] = 0.5 * (midpoint[i] + centers[incident].mean(axis=0))
        vertex_edges[a].append(i)
        vertex_edges[b].append(i)
    moved = points.copy()
    for i, inc in enumerate(vertex_faces):
        n = len(inc)
        if n == len(vertex_edges[i]):
            moved[i] = (
                centers[inc].mean(axis=0)
                + 2 * midpoint[vertex_edges[i]].mean(axis=0)
                + (n - 3) * points[i]
            ) / n
    faces = []
    for j, f in enumerate(quads):
        c = j + len(points) + len(edges)
        for i, a in enumerate(f):
            faces.append(
                [a, edge_indices[a, f[(i + 1) % 4]], c, edge_indices[f[i - 1], a]]
            )
    return np.vstack((moved, edgepoints, centers)), np.array(faces)


points, quads = np.column_stack((V, W, nail)), inv.reshape(-1, 4)
for _ in range(2):
    points, quads = refine(points, quads)
skin = points[:, 3:20]
indices = np.argsort(-skin, axis=1)[:, :4]
values = np.take_along_axis(skin, indices, axis=1)
values /= values.sum(axis=1, keepdims=True)
tris = quads[:, [0, 1, 2, 0, 2, 3]].reshape(-1)
assert len(points) < 65536
with open(root / "public/hand.bin", "wb") as out:
    np.array([len(points), len(tris)], "<u4").tofile(out)
    joints.astype("<f4").tofile(out)
    np.column_stack((points[:, :3], points[:, 20])).astype("<f4").tofile(out)
    indices.astype("u1").tofile(out)
    np.round(values * 65535).astype("<u2").tofile(out)
    tris.astype("<u2").tofile(out)
print(len(points), "vertices and", len(tris) // 3, "triangles")
