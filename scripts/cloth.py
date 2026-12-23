"""Load AC9 for this Blender session. Simulate a two-panel skirt with Blender Cloth on macOS."""

import argparse
from pathlib import Path
from math import sin, cos, pi, dist
import sys
import bpy

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / ".tools/ac9_cloth_sim"))
import ac9_cloth_sim as ac9
from ac9_cloth_sim.core import bom_to_spec, dxf_in
from ac9_cloth_sim import store

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument(
    "pattern", nargs="?", type=Path, default=root / "examples/skirt.dxf"
)
parser.add_argument("--check", action="store_true")
parser.add_argument(
    "--save", type=Path, help="Write a new .blend file, refusing to replace one"
)
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
ac9.register()
scene = bpy.context.scene
# The launcher starts a separate factory scene. Keep any existing user sessions intact.
for obj in list(scene.objects):
    if obj.name in {"Cube", "Camera", "Light"}:
        bpy.data.objects.remove(obj, do_unlink=True)
spec, report = (
    dxf_in.read if args.pattern.suffix.lower() == ".dxf" else bom_to_spec.convert
)(str(args.pattern.resolve()))
store.write(bpy.context, spec)
print("AC9 loaded", len(spec["pieces"]), "panels")


def add_mesh(name, vertices, edges, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, edges, faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def make_skirt():
    # The native preview uses the measured widths and length of paired trapezoids.
    # Other shapes remain available in AC9 for manual editing and placement.
    dims = []
    for piece in spec["pieces"]:
        if len(piece["edges"]) != 4:
            return
        corners = [edge["pts"][0] for edge in piece["edges"]]
        bottom, top = (
            sorted(corners, key=lambda q: q[1])[:2],
            sorted(corners, key=lambda q: q[1])[2:],
        )
        if max(abs(side[0][1] - side[1][1]) for side in (top, bottom)) > 0.01:
            return
        dims.append(
            (dist(*top) / 1000, dist(*bottom) / 1000, (top[0][1] - bottom[0][1]) / 1000)
        )
    if len(dims) != 2 or dims[0] != dims[1]:
        return
    waist, hem, length = dims[0]
    vertices, edges, faces, pins = [], [], [], []
    cols, rows = 32, 28
    stride = (cols + 1) * (rows + 1)
    for side in range(2):
        for j in range(rows + 1):
            t = j / rows
            radius = (waist * (1 - t) + hem * t) / pi
            for i in range(cols + 1):
                a = pi * (side + i / cols) + (0.5 - i / cols) * 0.04
                r = radius + 0.004 * sin(a * 16) * t
                k = len(vertices)
                vertices.append((r * cos(a), r * sin(a), 1.05 - length * t))
                if j == 0:
                    pins.append(k)
                if i and j:
                    faces.append((k - cols - 2, k - 1, k, k - cols - 1))
    for j in range(rows + 1):
        a = j * (cols + 1)
        # Loose edges provide Blender's sewing springs down both side seams.
        edges.extend([(a, stride + a + cols), (a + cols, stride + a)])
    skirt = add_mesh("Afterform | Front + back", vertices, edges, faces)
    group = skirt.vertex_groups.new(name="Waist")
    group.add(pins, 1, "REPLACE")
    cloth = skirt.modifiers.new("Sewn panels", "CLOTH")
    cloth.settings.vertex_group_mass = group.name
    cloth.settings.use_sewing_springs = True
    cloth.settings.sewing_force_max = 4
    cloth.settings.quality = 8
    cloth.settings.bending_stiffness = 0.45
    cloth.collision_settings.distance_min = 0.004
    cloth.collision_settings.use_self_collision = True
    cloth.collision_settings.self_distance_min = 0.004
    sub = skirt.modifiers.new("Smooth", "SUBSURF")
    sub.levels = 1
    skirt.modifiers.new("Fabric thickness", "SOLIDIFY").thickness = 0.0016
    for face in skirt.data.polygons:
        face.use_smooth = True
    # Neutral collision form. Front, waist and flared hip contours in metres.
    rings = [
        (0.21, 0.11),
        (0.67, 0.143),
        (0.88, 0.159),
        (0.97, 0.135),
        (1.05, 0.118),
        (1.24, 0.112),
    ]
    form = add_mesh(
        "Dress form",
        [
            (r * cos(i * pi / 24), r * 0.82 * sin(i * pi / 24), z)
            for z, r in rings
            for i in range(48)
        ],
        [],
        [
            (
                j * 48 + i,
                j * 48 + (i + 1) % 48,
                (j + 1) * 48 + (i + 1) % 48,
                (j + 1) * 48 + i,
            )
            for j in range(len(rings) - 1)
            for i in range(48)
        ],
    )
    form.modifiers.new("Avatar collision", "COLLISION")
    form.collision.thickness_outer = 0.003
    bpy.context.view_layer.objects.active = skirt
    skirt.select_set(True)
    scene.frame_start = 1
    scene.frame_end = 120
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            area.spaces.active.region_3d.view_location = (0, 0, 0.82)
            area.spaces.active.region_3d.view_distance = 1.6
    return skirt


skirt = make_skirt()
if args.check:
    assert skirt is not None and len(store.get(bpy.context)[0]["pieces"]) == 2

    def coords():
        obj = skirt.evaluated_get(bpy.context.evaluated_depsgraph_get())
        return [tuple(v.co) for v in obj.data.vertices]

    scene.frame_set(1)
    start = coords()
    for f in range(2, 10):
        scene.frame_set(f)
    end = coords()
    displacement = max(dist(a, b) for a, b in zip(start, end))
    assert 0.001 < displacement < 0.5, displacement
    print("Cloth test passed. Maximum displacement in metres", round(displacement, 5))
    scene.frame_set(1)
if args.save:
    if args.save.exists():
        raise FileExistsError(args.save)
    args.save.parent.mkdir(exist_ok=True, parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(args.save.resolve()))
if bpy.app.background:
    ac9.unregister()
