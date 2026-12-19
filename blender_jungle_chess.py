"""
JUNGLE CHESS / FOUR PROCEDURAL CHARACTERS
=========================================
Creates four editable, full-body Blender chess characters with identical
jungle pedestals, procedural PBR materials, studio lights, two cameras and
four switchable animation clips per character:

  0 Idle     - subtle breathing and secondary motion
  1 Victory  - triumphant signature pose
  2 Defeat   - slumped body and swaying head
  3 Special  - model-specific action (attack / mirror / flight / guard)

Models: praying mantis, honey badger with backpack mirror, mirror-wing
butterfly, and a cracked-belly turtle supporting itself on its front legs.

No external models, textures, fonts, add-ons, handlers or downloads are used.
Blender 4.5+ is recommended. The script replaces the current scene.

Run from a terminal:
  blender --background --python blender_jungle_chess.py -- \
    --output-dir "C:\\temp\\jungle_chess" --samples 64 --resolution 1000

Options after Blender's `--` separator:
  --models all|mantis|honeybadger|butterfly|turtle[,...] (default: all)
  --output-dir PATH   Output directory (default: jungle_chess_output beside script)
  --samples N         Cycles samples (default: 64)
  --resolution N      Square PNG size (default: 1000)
  --frame N           Preview frame, 1-120 (default: 61)
  --clip N            0 Idle, 1 Victory, 2 Defeat, 3 Special; -1 uses model default
  --no-render         Build and save .blend files without rendering PNGs
  --no-save           Build/render without saving .blend files

Animation: select `CTRL | Animation clip` and change its integer `clip`
custom property (0-3). Simple drivers mute the other NLA strips. Every clip
is also preserved as a named, fake-user Action on frames 1-121; the scene
playback range is 1-120 at 24 fps. No Python auto-run is required.
"""

import argparse
import math
import os
import random
import sys

import bpy
from mathutils import Vector, Euler

PI = math.pi
TAU = 2.0 * PI
SEED = 731904
MODEL_NAMES = ("mantis", "honeybadger", "butterfly", "turtle")
CLIP_NAMES = ("Idle", "Victory", "Defeat", "Special")
CLIP_LABELS = {
    "mantis": ("Idle", "Victory - raptorial salute", "Defeat - head sway", "Special - striking attack"),
    "honeybadger": ("Idle", "Victory - challenge", "Defeat - slumped sway", "Special - mirror flash"),
    "butterfly": ("Idle", "Victory - wing flourish", "Defeat - drooping wings", "Special - flight"),
    "turtle": ("Idle", "Victory - head high", "Defeat - shell sway", "Special - shell guard"),
}


def script_directory():
    try:
        return os.path.dirname(os.path.abspath(__file__))
    except NameError:
        return bpy.path.abspath("//")


def parse_arguments():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", default="all")
    parser.add_argument("--output-dir", default=os.path.join(script_directory(), "jungle_chess_output"))
    parser.add_argument("--samples", type=int, default=64)
    parser.add_argument("--resolution", type=int, default=1000)
    parser.add_argument("--frame", type=int, default=61)
    parser.add_argument("--clip", type=int, default=-1)
    parser.add_argument("--no-render", action="store_true")
    parser.add_argument("--no-save", action="store_true")
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = parser.parse_args(argv)
    if args.models == "all":
        args.models = list(MODEL_NAMES)
    else:
        args.models = [name.strip().lower() for name in args.models.split(",") if name.strip()]
        unknown = set(args.models) - set(MODEL_NAMES)
        if unknown:
            parser.error("Unknown models: " + ", ".join(sorted(unknown)))
    if not args.models:
        parser.error("Select at least one model")
    return args


def attach(obj, parent):
    """Rigidly parent while preserving the authored world-space rest pose."""
    if parent is not None:
        obj.parent = parent
        obj.matrix_parent_inverse = parent.matrix_world.inverted()
    return obj


def move_to(obj, coll, material=None, parent=None):
    for old_collection in list(obj.users_collection):
        old_collection.objects.unlink(obj)
    coll.objects.link(obj)
    if material is not None and hasattr(obj.data, "materials"):
        obj.data.materials.append(material)
    attach(obj, parent)
    return obj


def mesh_object(name, vertices, faces, mat, coll, parent=None,
                smooth_faces=True, solidify=0.0, subdivision=0):
    mesh = bpy.data.meshes.new(name + " | mesh")
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if mat is not None:
        mesh.materials.append(mat)
    attach(obj, parent)
    if smooth_faces:
        smooth(obj)
    if solidify:
        modifier = obj.modifiers.new("Thin crafted shell", "SOLIDIFY")
        modifier.thickness = solidify
    if subdivision:
        modifier = obj.modifiers.new("Organic surface refinement", "SUBSURF")
        modifier.levels = subdivision
        modifier.render_levels = subdivision
    return obj


def make_rig(ctx, name, loc, role, parent=None):
    obj = bpy.data.objects.new(name, None)
    ctx["rig_coll"].objects.link(obj)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.18
    obj.location = loc
    obj["role"] = role
    bpy.context.view_layer.update()
    attach(obj, parent if parent is not None else ctx["root"])
    bpy.context.view_layer.update()
    ctx["rigs"].append(obj)
    return obj


def set_input(node, names, value):
    """Set the first available socket name across Blender versions."""
    if isinstance(names, str):
        names = (names,)
    for name in names:
        socket = node.inputs.get(name)
        if socket is not None:
            socket.default_value = value
            return True
    return False

def collection(name):
    result = bpy.data.collections.get(name)
    if result is None:
        result = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(result)
    return result

def active_only(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

def apply_scale(obj):
    active_only(obj)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.select_set(False)

def smooth(obj):
    if hasattr(obj.data, "polygons"):
        for polygon in obj.data.polygons:
            polygon.use_smooth = True
    return obj

def bevel(obj, width=0.04, segments=3, weighted=True):
    if width > 0:
        modifier = obj.modifiers.new("Soft machined edges", "BEVEL")
        modifier.width = width
        modifier.segments = segments
        modifier.limit_method = "ANGLE"
    if weighted and obj.type == "MESH":
        try:
            modifier = obj.modifiers.new("Weighted corner normals", "WEIGHTED_NORMAL")
            modifier.keep_sharp = True
            modifier.weight = 40
        except Exception:
            pass
    return obj

def material_principled(name, color, metallic=0.0, roughness=0.4,
                        transmission=0.0, emission=None, emission_strength=0.0,
                        alpha=1.0, coat=0.0, noise_scale=None,
                        bump_strength=0.0, bump_distance=0.02):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = (*color[:3], alpha)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    set_input(bsdf, "Base Color", (*color[:3], 1.0))
    set_input(bsdf, "Metallic", metallic)
    set_input(bsdf, "Roughness", roughness)
    set_input(bsdf, ("Transmission Weight", "Transmission"), transmission)
    set_input(bsdf, "IOR", 1.46)
    set_input(bsdf, "Alpha", alpha)
    set_input(bsdf, ("Coat Weight", "Clearcoat"), coat)
    set_input(bsdf, ("Coat Roughness", "Clearcoat Roughness"), 0.18)
    if emission is not None:
        set_input(bsdf, ("Emission Color", "Emission"), (*emission[:3], 1.0))
        set_input(bsdf, "Emission Strength", emission_strength)
    if noise_scale is not None and bump_strength > 0:
        tex = nodes.new("ShaderNodeTexNoise")
        tex.name = "Microscopic surface variation"
        tex.inputs["Scale"].default_value = noise_scale
        tex.inputs["Detail"].default_value = 3.0
        tex.inputs["Roughness"].default_value = 0.72
        bump = nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = bump_distance
        links.new(tex.outputs["Fac"], bump.inputs["Height"])
        links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    if alpha < 1.0:
        try:
            mat.surface_render_method = "DITHERED"
        except Exception:
            try:
                mat.blend_method = "BLEND"
            except Exception:
                pass
    return mat

def emission_material(name, color, strength=4.0):
    return material_principled(name, color, metallic=0.05, roughness=0.22,
                               emission=color, emission_strength=strength)

def cube(name, loc, dims, mat, coll, bevel_width=0.04, parent=None, rotation=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = dims
    if rotation is not None:
        obj.rotation_euler = rotation
    apply_scale(obj)
    move_to(obj, coll, mat, parent)
    bevel(obj, bevel_width, 3)
    smooth(obj)
    return obj

def sphere(name, loc, scale, mat, coll, parent=None, segments=48, rings=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings,
                                        radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale if hasattr(scale, "__len__") else (scale,) * 3
    apply_scale(obj)
    move_to(obj, coll, mat, parent)
    smooth(obj)
    return obj

def ico(name, loc, scale, mat, coll, parent=None, subdivisions=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdivisions, radius=1.0, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale if hasattr(scale, "__len__") else (scale,) * 3
    apply_scale(obj)
    move_to(obj, coll, mat, parent)
    smooth(obj)
    return obj

def cylinder(name, loc, radius, depth, mat, coll, parent=None,
             rotation=None, vertices=64, bevel_width=0.025):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius,
                                       depth=depth, end_fill_type="NGON", location=loc)
    obj = bpy.context.object
    obj.name = name
    if rotation is not None:
        obj.rotation_euler = rotation
    move_to(obj, coll, mat, parent)
    bevel(obj, bevel_width, 3)
    smooth(obj)
    return obj

def cone(name, loc, radius1, radius2, depth, mat, coll, parent=None,
         rotation=None, vertices=64, bevel_width=0.015, cap="NGON"):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1,
                                   radius2=radius2, depth=depth,
                                   end_fill_type=cap, location=loc)
    obj = bpy.context.object
    obj.name = name
    if rotation is not None:
        obj.rotation_euler = rotation
    move_to(obj, coll, mat, parent)
    bevel(obj, bevel_width, 2)
    smooth(obj)
    return obj

def torus(name, loc, major, minor, mat, coll, parent=None,
          rotation=None, major_segments=96, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_segments=major_segments,
                                    minor_segments=minor_segments,
                                    location=loc, major_radius=major,
                                    minor_radius=minor)
    obj = bpy.context.object
    obj.name = name
    if rotation is not None:
        obj.rotation_euler = rotation
    move_to(obj, coll, mat, parent)
    smooth(obj)
    return obj

def tube(name, points, radius, mat, coll, parent=None, cyclic=False,
         bezier=True, resolution=16):
    data = bpy.data.curves.new(name + " | path", "CURVE")
    data.dimensions = "3D"
    data.resolution_u = resolution
    data.bevel_depth = radius
    data.bevel_resolution = 3
    data.use_fill_caps = True
    if bezier:
        spline = data.splines.new("BEZIER")
        spline.bezier_points.add(len(points) - 1)
        for point, co in zip(spline.bezier_points, points):
            point.co = co
            point.handle_left_type = "AUTO"
            point.handle_right_type = "AUTO"
    else:
        spline = data.splines.new("POLY")
        spline.points.add(len(points) - 1)
        for point, co in zip(spline.points, points):
            point.co = (*co, 1.0)
    spline.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, data)
    coll.objects.link(obj)
    attach(obj, parent)
    data.materials.append(mat)
    return obj

def segment(name, start, end, radius1, radius2, mat, coll, parent=None,
            bevel_width=0.025, vertices=48):
    a, b = Vector(start), Vector(end)
    direction = b - a
    length = direction.length
    obj = cone(name, (a + b) * 0.5, radius1, radius2, length, mat, coll,
               parent=parent, vertices=vertices, bevel_width=bevel_width)
    obj.rotation_euler = Vector((0, 0, 1)).rotation_difference(direction.normalized()).to_euler()
    return obj

def joint(name, loc, radius, mat, coll, parent=None, scale=None):
    return sphere(name, loc, scale or (radius,) * 3, mat, coll,
                  parent=parent, segments=32, rings=16)

def ring_on_segment(name, center, normal, radius, minor, mat, coll, parent=None):
    rotation = Vector((0, 0, 1)).rotation_difference(Vector(normal).normalized()).to_euler()
    return torus(name, center, radius, minor, mat, coll, parent=parent, rotation=rotation,
                 major_segments=64, minor_segments=10)

def bolt(name, loc, radius, mat, coll, parent=None, normal=(0, 0, 1)):
    normal = Vector(normal).normalized()
    rotation = Vector((0, 0, 1)).rotation_difference(normal).to_euler()
    obj = cylinder(name, loc, radius, radius * 0.38, mat, coll, parent=parent,
                   rotation=rotation, vertices=24, bevel_width=radius * 0.12)
    # A small dark slot makes the fastener readable at close range.
    slot = cube(name + " | slot", Vector(loc) + normal * radius * 0.21,
                (radius * 1.25, radius * 0.18, radius * 0.08),
                mat, coll, bevel_width=radius * 0.05, parent=parent, rotation=rotation)
    return obj, slot

def area_light(name, loc, energy, color, size, target, coll):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    coll.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()
    return obj

def point_light(name, loc, energy, color, radius, coll, parent=None):
    data = bpy.data.lights.new(name, "POINT")
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    coll.objects.link(obj)
    obj.location = loc
    attach(obj, parent)
    return obj

# -----------------------------------------------------------------------------
# Procedural materials and the shared jungle pedestal
# -----------------------------------------------------------------------------

GROUND = 0.30


def build_materials():
    m = {}
    m["chitin"] = material_principled("Mantis | jade chitin", (0.12, 0.34, 0.055), metallic=0.18, roughness=0.28, coat=0.38, noise_scale=5.0, bump_strength=0.16, bump_distance=0.025)
    m["chitin_light"] = material_principled("Mantis | lime edges", (0.38, 0.62, 0.09), metallic=0.12, roughness=0.30, coat=0.30, noise_scale=7.0, bump_strength=0.12, bump_distance=0.018)
    m["chitin_dark"] = material_principled("Mantis | deep green joints", (0.025, 0.095, 0.018), metallic=0.15, roughness=0.34, noise_scale=9.0, bump_strength=0.18, bump_distance=0.02)
    m["wing"] = material_principled("Mantis | translucent olive wings", (0.20, 0.38, 0.075), metallic=0.12, roughness=0.30, transmission=0.18, alpha=0.82, coat=0.25)
    m["leaf"] = material_principled("Jungle | broadleaf green", (0.055, 0.26, 0.035), roughness=0.43, noise_scale=8.0, bump_strength=0.18, bump_distance=0.025)
    m["leaf_light"] = material_principled("Jungle | young lime leaves", (0.20, 0.46, 0.055), roughness=0.40, noise_scale=10.0, bump_strength=0.15, bump_distance=0.018)
    m["leaf_dark"] = material_principled("Jungle | deep fern leaves", (0.018, 0.11, 0.028), roughness=0.48, noise_scale=9.0, bump_strength=0.20, bump_distance=0.02)
    for key in ("leaf", "leaf_light", "leaf_dark"):
        set_input(m[key].node_tree.nodes.get("Principled BSDF"), "Subsurface Weight", 0.07)
    m["bark"] = material_principled("Jungle | rough mahogany bark", (0.12, 0.052, 0.022), roughness=0.78, noise_scale=5.5, bump_strength=0.42, bump_distance=0.07)
    m["bark_light"] = material_principled("Jungle | exposed root fibres", (0.28, 0.13, 0.045), roughness=0.72, noise_scale=12.0, bump_strength=0.30, bump_distance=0.035)
    m["wood"] = material_principled("Jungle | cut heartwood", (0.52, 0.29, 0.11), roughness=0.58, noise_scale=7.0, bump_strength=0.18, bump_distance=0.025)
    m["soil"] = material_principled("Jungle | damp soil", (0.035, 0.026, 0.018), roughness=0.92, noise_scale=18.0, bump_strength=0.50, bump_distance=0.055)
    m["moss"] = material_principled("Jungle | velvet moss", (0.065, 0.22, 0.028), roughness=0.88, noise_scale=28.0, bump_strength=0.42, bump_distance=0.035)
    m["stone"] = material_principled("Jungle | wet river stone", (0.12, 0.16, 0.14), metallic=0.08, roughness=0.36, noise_scale=5.0, bump_strength=0.28, bump_distance=0.04)
    m["mushroom"] = material_principled("Jungle | copper mushroom caps", (0.58, 0.14, 0.035), roughness=0.38, coat=0.20, noise_scale=9.0, bump_strength=0.12, bump_distance=0.015)
    m["mushroom_stem"] = material_principled("Jungle | mushroom stems", (0.66, 0.56, 0.36), roughness=0.62, noise_scale=14.0, bump_strength=0.15, bump_distance=0.02)
    m["brass"] = material_principled("Ornament | aged jungle brass", (0.56, 0.34, 0.095), metallic=0.84, roughness=0.25, noise_scale=8.0, bump_strength=0.08, bump_distance=0.012)
    m["dark_metal"] = material_principled("Ornament | dark bronze", (0.055, 0.045, 0.028), metallic=0.78, roughness=0.30)
    m["mirror"] = material_principled("Mirror | polished silver", (0.72, 0.82, 0.88), metallic=1.0, roughness=0.12, coat=0.35)
    m["mirror_blue"] = material_principled("Mirror | blue silver facets", (0.25, 0.45, 0.62), metallic=1.0, roughness=0.16, coat=0.30)
    m["mirror_violet"] = material_principled("Mirror | violet silver facets", (0.42, 0.28, 0.58), metallic=0.96, roughness=0.15, coat=0.30)
    m["fur_dark"] = material_principled("Honey badger | dense black fur", (0.022, 0.020, 0.018), roughness=0.82, noise_scale=38.0, bump_strength=0.32, bump_distance=0.028)
    m["fur_gray"] = material_principled("Honey badger | silver mantle", (0.43, 0.46, 0.43), roughness=0.78, noise_scale=42.0, bump_strength=0.34, bump_distance=0.03)
    m["fur_light"] = material_principled("Honey badger | pale guard hairs", (0.70, 0.72, 0.67), roughness=0.76, noise_scale=48.0, bump_strength=0.25, bump_distance=0.022)
    m["leather"] = material_principled("Mirror pack | worn leather", (0.12, 0.045, 0.020), roughness=0.68, noise_scale=16.0, bump_strength=0.24, bump_distance=0.025)
    m["nose"] = material_principled("Faces | soft black nose", (0.012, 0.010, 0.009), roughness=0.22, coat=0.30)
    m["eye"] = material_principled("Eyes | glossy black compound eyes", (0.006, 0.012, 0.008), metallic=0.28, roughness=0.12, coat=0.55, noise_scale=55.0, bump_strength=0.12, bump_distance=0.008)
    m["eye_amber"] = material_principled("Eyes | amber irises", (0.62, 0.25, 0.018), metallic=0.20, roughness=0.18, emission=(0.62, 0.25, 0.018), emission_strength=0.25, coat=0.45)
    m["claw"] = material_principled("Claws | warm ivory keratin", (0.68, 0.60, 0.43), roughness=0.30, coat=0.20, noise_scale=12.0, bump_strength=0.10, bump_distance=0.012)
    m["shell"] = material_principled("Turtle | deep olive shell", (0.12, 0.20, 0.055), roughness=0.48, coat=0.18, noise_scale=7.0, bump_strength=0.24, bump_distance=0.035)
    m["shell_light"] = material_principled("Turtle | raised scutes", (0.34, 0.40, 0.12), roughness=0.42, coat=0.22, noise_scale=10.0, bump_strength=0.20, bump_distance=0.025)
    m["shell_dark"] = material_principled("Turtle | shell seams", (0.035, 0.065, 0.020), roughness=0.62, noise_scale=12.0, bump_strength=0.20, bump_distance=0.02)
    m["skin"] = material_principled("Turtle | textured green skin", (0.20, 0.31, 0.085), roughness=0.55, noise_scale=22.0, bump_strength=0.30, bump_distance=0.028)
    m["belly"] = material_principled("Turtle | cracked ochre plastron", (0.46, 0.33, 0.16), roughness=0.68, noise_scale=8.0, bump_strength=0.30, bump_distance=0.04)
    m["crack"] = material_principled("Turtle | deep crack interiors", (0.018, 0.010, 0.006), roughness=0.90)
    m["crack_edge"] = material_principled("Turtle | exposed crack edges", (0.72, 0.48, 0.20), roughness=0.62)
    m["flower"] = emission_material("Jungle | tiny amber flowers", (1.0, 0.42, 0.08), 1.8)
    m["firefly"] = emission_material("Jungle | firefly glow", (0.65, 1.0, 0.20), 5.0)
    m["floor"] = material_principled("Studio | deep forest floor", (0.012, 0.026, 0.022), roughness=0.84, noise_scale=3.0, bump_strength=0.12, bump_distance=0.03)
    return m


def leaf(name, start, end, width, mat, coll, parent=None,
         normal=(0, 0, 1), vein_mat=None, vein=True):
    a, b = Vector(start), Vector(end)
    direction = b - a
    n = Vector(normal).normalized()
    side = direction.cross(n)
    if side.length < 0.0001:
        side = direction.cross(Vector((0, 1, 0)))
    side.normalize()
    middle = a + direction * 0.48
    ridge = middle + n * width * 0.20
    vertices = [a, middle + side * width, b, middle - side * width, ridge]
    obj = mesh_object(name, vertices, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)],
                      mat, coll, parent, solidify=0.006, subdivision=1)
    if vein:
        tube(name + " | midrib", [a, ridge + n * 0.008, b], 0.005,
             vein_mat or mat, coll, parent=parent, bezier=False)
    return obj


def build_pedestal(ctx):
    # Resetting the seed makes this collection geometrically identical in all files.
    random.seed(SEED + 100)
    coll, m = ctx["base_coll"], ctx["m"]
    cylinder("Pedestal | solid bark foundation", (0, 0, -0.02), 1.55, 0.28,
             m["bark"], coll, vertices=128, bevel_width=0.055)
    cylinder("Pedestal | damp soil crown", (0, 0, 0.14), 1.43, 0.16,
             m["soil"], coll, vertices=128, bevel_width=0.035)
    torus("Pedestal | lower root rim", (0, 0, -0.08), 1.48, 0.075,
          m["bark_light"], coll, major_segments=128)
    torus("Pedestal | mossy upper rim", (0, 0, 0.22), 1.37, 0.045,
          m["moss"], coll, major_segments=128)
    cylinder("Pedestal | central moss island", (0, 0, 0.225), 1.05, 0.05,
             m["moss"], coll, vertices=96, bevel_width=0.025)

    for i in range(10):
        a = TAU * i / 10 + 0.12
        points = [(1.48 * math.cos(a), 1.48 * math.sin(a), -0.04),
                  (1.28 * math.cos(a + 0.08), 1.28 * math.sin(a + 0.08), 0.12),
                  (1.02 * math.cos(a + 0.14), 1.02 * math.sin(a + 0.14), 0.27),
                  (0.72 * math.cos(a + 0.18), 0.72 * math.sin(a + 0.18), 0.25)]
        tube("Pedestal | buttress root %02d" % i, points, 0.055,
             m["bark"], coll, bezier=True)
        tube("Pedestal | root fibre %02d" % i,
             [Vector(p) + Vector((0, 0, 0.045)) for p in points], 0.012,
             m["bark_light"], coll, bezier=True)

    for i, (degrees, height, radius) in enumerate(((35, 0.48, 0.16), (155, 0.62, 0.18), (265, 0.40, 0.14))):
        a = math.radians(degrees)
        x, y = 1.17 * math.cos(a), 1.17 * math.sin(a)
        cylinder("Pedestal | old stump %d" % i, (x, y, 0.20 + height / 2), radius, height,
                 m["bark"], coll, vertices=48, bevel_width=0.025)
        cylinder("Pedestal | stump cut %d" % i, (x, y, 0.21 + height), radius * 0.88, 0.035,
                 m["wood"], coll, vertices=48, bevel_width=0.012)
        for j, fraction in enumerate((0.28, 0.55, 0.78)):
            torus("Pedestal | growth ring %d.%d" % (i, j), (x, y, 0.23 + height),
                  radius * fraction, 0.006, m["bark_light"], coll,
                  major_segments=48, minor_segments=6)
        segment("Pedestal | stump branch %d" % i, (x, y, 0.36 + height * 0.45),
                (x + 0.20 * math.cos(a), y + 0.20 * math.sin(a), 0.48 + height * 0.45),
                radius * 0.42, radius * 0.25, m["bark"], coll, bevel_width=0.015, vertices=24)

    for vine_index in range(2):
        points = []
        for j in range(41):
            a = TAU * 1.35 * j / 40 + vine_index * PI
            radius = 1.46 + 0.025 * math.sin(a * 3)
            points.append((radius * math.cos(a), radius * math.sin(a), 0.01 + j * 0.010))
        tube("Pedestal | climbing liana %d" % vine_index, points, 0.022,
             m["leaf_dark"], coll, bezier=False)
        for j in range(3, 40, 4):
            p = Vector(points[j])
            outward = Vector((p.x, p.y, 0)).normalized()
            end = p + outward * 0.18 + Vector((0, 0, 0.10 + 0.03 * (j % 3)))
            leaf("Pedestal | liana leaf %d.%d" % (vine_index, j), p, end, 0.065,
                 m["leaf_light"] if j % 8 else m["leaf"], coll,
                 normal=outward + Vector((0, 0, 0.5)), vein_mat=m["leaf_dark"], vein=False)

    for cluster in range(6):
        a = TAU * cluster / 6 + 0.30
        root = Vector((1.12 * math.cos(a), 1.12 * math.sin(a), 0.25))
        outward = Vector((math.cos(a), math.sin(a), 0))
        side = Vector((-math.sin(a), math.cos(a), 0))
        for frond in range(4):
            angle = (frond - 1.5) * 0.32
            direction = (outward * math.cos(angle) + side * math.sin(angle)).normalized()
            tip = root + direction * (0.42 + 0.05 * (frond % 2)) + Vector((0, 0, 0.34))
            middle = root.lerp(tip, 0.52) + Vector((0, 0, 0.10))
            tube("Pedestal | fern stem %d.%d" % (cluster, frond), [root, middle, tip], 0.009,
                 m["leaf_light"], coll)
            for j in range(1, 5):
                t = j / 5
                center = root.lerp(tip, t) + Vector((0, 0, 0.07 * math.sin(t * PI)))
                length = 0.15 * (1.0 - t * 0.55)
                for sign in (-1, 1):
                    end = center + side * sign * length + direction * 0.07 + Vector((0, 0, 0.025))
                    leaf("Pedestal | fern leaflet %d.%d.%d.%d" % (cluster, frond, j, sign),
                         center, end, 0.035, m["leaf"] if j % 2 else m["leaf_light"], coll,
                         normal=(0, 0, 1), vein=False)

    for cluster in range(9):
        a = TAU * cluster / 9 + 0.10
        if math.sin(a) < -0.75:
            continue
        for j in range(2):
            angle = a + (j - 0.5) * 0.20
            outward = Vector((math.cos(angle), math.sin(angle), 0))
            start = outward * 1.04 + Vector((0, 0, 0.26))
            end = outward * (1.40 + 0.05 * j) + Vector((0, 0, 0.50 + 0.10 * j))
            leaf("Pedestal | broad tropical leaf %d.%d" % (cluster, j), start, end, 0.11,
                 m["leaf"] if j else m["leaf_dark"], coll,
                 normal=outward * 0.35 + Vector((0, 0, 1)), vein_mat=m["leaf_light"])

    for i in range(9):
        a = random.uniform(0, TAU)
        radius = random.uniform(0.82, 1.30)
        loc = (radius * math.cos(a), radius * math.sin(a), 0.27)
        scale = (random.uniform(0.09, 0.17), random.uniform(0.07, 0.14), random.uniform(0.05, 0.10))
        ico("Pedestal | river stone %02d" % i, loc, scale, m["stone"], coll, subdivisions=2)
    for i in range(7):
        a = TAU * i / 7 + 0.55
        radius = 0.92 + 0.15 * (i % 2)
        x, y = radius * math.cos(a), radius * math.sin(a)
        h = 0.12 + 0.035 * (i % 3)
        cylinder("Pedestal | mushroom stem %d" % i, (x, y, 0.25 + h / 2), 0.025, h,
                 m["mushroom_stem"], coll, vertices=24, bevel_width=0.008)
        sphere("Pedestal | mushroom cap %d" % i, (x, y, 0.25 + h), (0.11, 0.11, 0.045),
               m["mushroom"], coll, segments=32, rings=16)
        for j in range(4):
            b = TAU * j / 4
            sphere("Pedestal | mushroom spot %d.%d" % (i, j),
                   (x + 0.055 * math.cos(b), y + 0.055 * math.sin(b), 0.285 + h),
                   0.012, m["mushroom_stem"], coll, segments=16, rings=8)
    for i in range(12):
        a = random.uniform(0, TAU)
        radius = random.uniform(1.15, 1.65)
        loc = (radius * math.cos(a), radius * math.sin(a), random.uniform(0.45, 1.15))
        sphere("Pedestal | firefly %02d" % i, loc, 0.018, m["firefly"], coll, segments=16, rings=8)
    for i, loc in enumerate(((1.3, -0.4, 0.75), (-1.1, 0.6, 0.85))):
        point_light("Pedestal | firefly bounce %d" % i, loc, 4.0, (0.55, 1.0, 0.18), 0.20, coll)

    cube("Pedestal | brass plaque", (0, -1.43, 0.015), (0.88, 0.10, 0.24),
         m["brass"], coll, bevel_width=0.035)
    cube("Pedestal | plaque inset", (0, -1.487, 0.015), (0.74, 0.025, 0.15),
         m["dark_metal"], coll, bevel_width=0.020)
    leaf("Pedestal | plaque leaf emblem", (-0.20, -1.505, 0.015), (0.20, -1.505, 0.015),
         0.055, m["brass"], coll, normal=(0, -1, 0), vein_mat=m["wood"])


# -----------------------------------------------------------------------------
# Character construction helpers and the praying mantis
# -----------------------------------------------------------------------------


def new_context(model):
    ctx = {"model": model, "rigs": []}
    ctx["control_coll"] = collection("00 | CONTROLS AND RIGS")
    ctx["rig_coll"] = ctx["control_coll"]
    ctx["base_coll"] = collection("01 | SHARED JUNGLE PEDESTAL")
    ctx["coll"] = collection("02 | FULL BODY CHARACTER")
    ctx["detail_coll"] = collection("03 | CHARACTER DETAILS")
    ctx["stage_coll"] = collection("04 | STUDIO STAGE")
    ctx["light_coll"] = collection("05 | LIGHTS AND CAMERAS")
    root = bpy.data.objects.new(model.upper() + " | master root", None)
    ctx["control_coll"].objects.link(root)
    root.empty_display_type = "CIRCLE"
    root.empty_display_size = 0.65
    root["role"] = "root"
    root["model"] = model
    ctx["root"] = root
    ctx["rigs"].append(root)
    return ctx


def side_rig(ctx, name, loc, role, parent, side):
    obj = make_rig(ctx, name, loc, role, parent)
    obj["side"] = side
    return obj


def claw_fan(prefix, center, direction, count, spacing, length, mat, coll, parent):
    center = Vector(center)
    direction = Vector(direction).normalized()
    side = direction.cross(Vector((0, 0, 1)))
    if side.length < 0.001:
        side = Vector((1, 0, 0))
    side.normalize()
    for i in range(count):
        offset = (i - (count - 1) * 0.5) * spacing
        start = center + side * offset
        end = start + direction * length + Vector((0, 0, -0.035 * (i % 2)))
        segment(prefix + " | claw %d" % i, start, end, 0.027, 0.003,
                mat, coll, parent=parent, bevel_width=0.006, vertices=20)


def build_mantis(ctx):
    random.seed(SEED + 1)
    c, m, root = ctx["coll"], ctx["m"], ctx["root"]
    body = make_rig(ctx, "Mantis | abdomen and body", (0, 0.10, 1.80), "body", root)
    for i in range(7):
        z = 1.02 + i * 0.25
        width = 0.34 + 0.12 * math.sin((i + 1) * PI / 8)
        sphere("Mantis | overlapping abdominal segment %02d" % i,
               (0, 0.13 + 0.025 * i, z), (width, 0.34 - i * 0.012, 0.25),
               m["chitin"] if i % 2 else m["chitin_light"], c, parent=body, segments=48, rings=24)
        torus("Mantis | abdominal seam %02d" % i, (0, 0.13 + 0.025 * i, z - 0.10),
              width * 0.82, 0.018, m["chitin_dark"], c, parent=body,
              major_segments=64, minor_segments=8)
    for side in (-1, 1):
        for i in range(5):
            sphere("Mantis | abdominal speckle %d.%d" % (side, i),
                   (side * (0.25 + 0.02 * (i % 2)), -0.12, 1.20 + i * 0.27),
                   (0.035, 0.018, 0.045), m["chitin_dark"], c, parent=body, segments=20, rings=10)

    thorax = make_rig(ctx, "Mantis | prothorax", (0, 0, 2.65), "thorax", body)
    segment("Mantis | long prothorax", (0, 0.08, 2.30), (0, -0.04, 3.60),
            0.23, 0.15, m["chitin_light"], c, parent=thorax, bevel_width=0.035, vertices=48)
    segment("Mantis | ventral thorax keel", (0, -0.18, 2.42), (0, -0.20, 3.48),
            0.075, 0.055, m["chitin_dark"], c, parent=thorax, bevel_width=0.015, vertices=32)
    for z in (2.55, 2.85, 3.15, 3.42):
        torus("Mantis | thorax growth ring %.2f" % z, (0, -0.01, z), 0.19, 0.015,
              m["brass"], c, parent=thorax, major_segments=48, minor_segments=8)

    head = make_rig(ctx, "Mantis | triangular head", (0, -0.04, 3.55), "head", thorax)
    sphere("Mantis | head capsule", (0, -0.10, 3.93), (0.40, 0.29, 0.32),
           m["chitin_light"], c, parent=head, segments=64, rings=32)
    face_vertices = [(-0.34, -0.28, 4.13), (0.34, -0.28, 4.13), (0.26, -0.40, 3.83),
                     (0, -0.46, 3.68), (-0.26, -0.40, 3.83), (0, -0.43, 4.02)]
    mesh_object("Mantis | shield-shaped face", face_vertices,
                [(0, 1, 5), (1, 2, 5), (2, 3, 5), (3, 4, 5), (4, 0, 5)],
                m["chitin"], c, parent=head, solidify=0.025, subdivision=2)
    for side in (-1, 1):
        sphere("Mantis | compound eye %d" % side, (side * 0.32, -0.24, 4.06),
               (0.18, 0.16, 0.22), m["eye"], c, parent=head, segments=48, rings=24)
        sphere("Mantis | eye glint %d" % side, (side * 0.35, -0.385, 4.13),
               (0.045, 0.018, 0.055), m["mirror"], c, parent=head, segments=24, rings=12)
        segment("Mantis | mandible %d" % side, (side * 0.17, -0.37, 3.79),
                (side * 0.07, -0.48, 3.67), 0.045, 0.018,
                m["chitin_dark"], c, parent=head, bevel_width=0.008, vertices=24)
        antenna = side_rig(ctx, "Mantis | antenna %d" % side,
                           (side * 0.17, -0.08, 4.16), "antenna", head, side)
        tube("Mantis | antenna filament %d" % side,
             [(side * 0.17, -0.08, 4.16), (side * 0.28, -0.20, 4.55),
              (side * 0.46, -0.20, 4.90), (side * 0.58, -0.05, 5.18)],
             0.018, m["chitin_dark"], c, parent=antenna)
        for j in range(6):
            t = j / 6
            sphere("Mantis | antenna sensor %d.%d" % (side, j),
                   (side * (0.20 + 0.34 * t), -0.15 - 0.05 * math.sin(t * PI), 4.25 + 0.82 * t),
                   0.022, m["brass"], c, parent=antenna, segments=16, rings=8)
    for i, x in enumerate((-0.09, 0, 0.09)):
        sphere("Mantis | dorsal ocellus %d" % i, (x, -0.39, 4.20 + 0.025 * (i == 1)),
               0.035, m["eye_amber"], c, parent=head, segments=24, rings=12)
    cylinder("Mantis | royal crown band", (0, -0.02, 4.29), 0.20, 0.09,
             m["brass"], c, parent=head, vertices=64, bevel_width=0.015)
    for z in (4.25, 4.34):
        torus("Mantis | crown edge %.2f" % z, (0, -0.02, z), 0.20, 0.016,
              m["dark_metal"], c, parent=head, major_segments=64, minor_segments=8)
    for i in range(5):
        a = TAU * i / 5
        base = (0.17 * math.cos(a), -0.02 + 0.17 * math.sin(a), 4.34)
        tip = (0.20 * math.cos(a), -0.02 + 0.20 * math.sin(a), 4.56 + 0.035 * (i % 2))
        segment("Mantis | crown point %d" % i, base, tip, 0.030, 0.008,
                m["brass"], c, parent=head, bevel_width=0.005, vertices=20)
        sphere("Mantis | crown jewel %d" % i, tip, 0.027,
               m["eye_amber"], c, parent=head, segments=20, rings=10)
    sphere("Mantis | crown front jewel", (0, -0.225, 4.30), (0.055, 0.025, 0.065),
           m["mirror_violet"], c, parent=head, segments=32, rings=16)
    tube("Mantis | mouth seam", [(-0.13, -0.45, 3.75), (0, -0.48, 3.71), (0.13, -0.45, 3.75)],
         0.012, m["chitin_dark"], c, parent=head)

    for side in (-1, 1):
        shoulder = Vector((side * 0.20, -0.02, 3.38))
        elbow = Vector((side * 0.72, -0.48, 3.72))
        wrist = Vector((side * 0.52, -1.00, 3.18))
        tip = Vector((side * 0.30, -1.18, 3.64))
        upper = side_rig(ctx, "Mantis | raptorial upper %d" % side, shoulder, "fore_upper", thorax, side)
        segment("Mantis | raptorial coxa %d" % side, shoulder, elbow, 0.10, 0.075,
                m["chitin_light"], c, parent=upper, bevel_width=0.018)
        joint("Mantis | shoulder socket %d" % side, shoulder, 0.13, m["chitin_dark"], c, parent=upper)
        lower = side_rig(ctx, "Mantis | raptorial forearm %d" % side, elbow, "fore_lower", upper, side)
        joint("Mantis | elbow hinge %d" % side, elbow, 0.10, m["brass"], c, parent=lower)
        segment("Mantis | serrated femur %d" % side, elbow, wrist, 0.085, 0.060,
                m["chitin"], c, parent=lower, bevel_width=0.014)
        tibia = side_rig(ctx, "Mantis | raptorial tibia %d" % side, wrist, "fore_tibia", lower, side)
        joint("Mantis | wrist hinge %d" % side, wrist, 0.075, m["chitin_dark"], c, parent=tibia)
        segment("Mantis | hooked tibia %d" % side, wrist, tip, 0.060, 0.018,
                m["chitin_light"], c, parent=tibia, bevel_width=0.010)
        for j in range(7):
            t = (j + 1) / 8
            p = elbow.lerp(wrist, t)
            spine_end = p + Vector((-side * 0.10, -0.015, 0.11))
            segment("Mantis | femur spine %d.%d" % (side, j), p, spine_end,
                    0.025, 0.002, m["claw"], c, parent=lower, bevel_width=0.003, vertices=16)
        for j in range(5):
            t = (j + 1) / 6
            p = wrist.lerp(tip, t)
            segment("Mantis | tibia tooth %d.%d" % (side, j), p,
                    p + Vector((-side * 0.08, 0.02, -0.07)), 0.020, 0.002,
                    m["claw"], c, parent=tibia, bevel_width=0.002, vertices=16)

        wing = side_rig(ctx, "Mantis | folded wing %d" % side,
                        (side * 0.16, 0.28, 3.28), "wing", thorax, side)
        leaf("Mantis | folded wing membrane %d" % side,
             (side * 0.16, 0.28, 3.28), (side * 0.38, 0.40, 1.10), 0.24,
             m["wing"], c, parent=wing, normal=(0, -1, 0), vein_mat=m["chitin_light"])
        for j in range(3):
            tube("Mantis | wing vein %d.%d" % (side, j),
                 [(side * (0.15 + j * 0.025), 0.26, 3.20),
                  (side * (0.25 + j * 0.035), 0.31, 2.35),
                  (side * (0.34 + j * 0.025), 0.38, 1.25 + j * 0.12)],
                 0.009, m["chitin_light"], c, parent=wing)

        for pair, hip, knee, ankle, foot in (
            (0, (side * 0.20, 0.00, 2.75), (side * 0.82, -0.05, 2.05),
             (side * 1.08, -0.28, 1.05), (side * 0.96, -0.55, GROUND)),
            (1, (side * 0.26, 0.18, 1.95), (side * 0.82, 0.62, 1.42),
             (side * 1.02, 0.72, 0.72), (side * 0.82, 0.38, GROUND))):
            hip, knee, ankle, foot = (Vector(value) for value in (hip, knee, ankle, foot))
            leg = side_rig(ctx, "Mantis | walking leg %d.%d" % (pair, side), hip, "walk_leg", body, side)
            leg["pair"] = pair
            joint("Mantis | walking hip %d.%d" % (pair, side), hip, 0.11,
                  m["chitin_dark"], c, parent=leg)
            segment("Mantis | walking femur %d.%d" % (pair, side), hip, knee, 0.085, 0.065,
                    m["chitin"], c, parent=leg, bevel_width=0.014)
            joint("Mantis | walking knee %d.%d" % (pair, side), knee, 0.075,
                  m["brass"], c, parent=leg)
            segment("Mantis | walking tibia %d.%d" % (pair, side), knee, ankle, 0.065, 0.040,
                    m["chitin_light"], c, parent=leg, bevel_width=0.010)
            segment("Mantis | walking tarsus %d.%d" % (pair, side), ankle, foot, 0.040, 0.022,
                    m["chitin_dark"], c, parent=leg, bevel_width=0.006, vertices=24)
            for j in range(4):
                p = knee.lerp(ankle, (j + 1) / 5)
                segment("Mantis | walking spine %d.%d.%d" % (pair, side, j), p,
                        p + Vector((side * 0.08, 0, 0.07)), 0.018, 0.002,
                        m["claw"], c, parent=leg, bevel_width=0.002, vertices=16)
            claw_fan("Mantis | foot %d.%d" % (pair, side), foot,
                     (side * 0.15, -1, -0.15), 3, 0.045, 0.16,
                     m["chitin_dark"], c, leg)
    return {"body": body, "head": head, "thorax": thorax}


# -----------------------------------------------------------------------------
# Honey badger with an articulated mirror backpack
# -----------------------------------------------------------------------------


def build_honeybadger(ctx):
    random.seed(SEED + 2)
    c, m, root = ctx["coll"], ctx["m"], ctx["root"]
    body = make_rig(ctx, "Honey badger | seated torso", (0, 0, 1.35), "body", root)
    sphere("Honey badger | upright torso", (0, 0.02, 1.82), (0.70, 0.52, 1.00),
           m["fur_dark"], c, parent=body, segments=64, rings=32)
    sphere("Honey badger | silver dorsal mantle", (0, 0.30, 2.02), (0.72, 0.34, 0.88),
           m["fur_gray"], c, parent=body, segments=64, rings=32)
    sphere("Honey badger | black belly patch", (0, -0.40, 1.72), (0.53, 0.16, 0.72),
           m["fur_dark"], c, parent=body, segments=48, rings=24)
    for side in (-1, 1):
        haunch = side_rig(ctx, "Honey badger | seated haunch %d" % side,
                          (side * 0.43, 0.12, 0.92), "hindleg", body, side)
        sphere("Honey badger | haunch muscle %d" % side, (side * 0.48, 0.10, 0.83),
               (0.40, 0.48, 0.50), m["fur_dark"], c, parent=haunch, segments=48, rings=24)
        sphere("Honey badger | folded hind foot %d" % side, (side * 0.50, -0.34, 0.43),
               (0.28, 0.46, 0.14), m["fur_dark"], c, parent=haunch, segments=40, rings=20)
        claw_fan("Honey badger | hind toes %d" % side, (side * 0.50, -0.55, 0.43),
                 (0, -1, -0.10), 5, 0.075, 0.20, m["claw"], c, haunch)

        shoulder = Vector((side * 0.54, -0.04, 2.35))
        elbow = Vector((side * 0.76, -0.30, 1.78))
        wrist = Vector((side * 0.66, -0.62, 1.43))
        arm = side_rig(ctx, "Honey badger | foreleg %d" % side, shoulder, "foreleg", body, side)
        sphere("Honey badger | shoulder %d" % side, shoulder, (0.25, 0.26, 0.30),
               m["fur_gray"], c, parent=arm, segments=40, rings=20)
        segment("Honey badger | upper foreleg %d" % side, shoulder, elbow, 0.18, 0.14,
                m["fur_dark"], c, parent=arm, bevel_width=0.035)
        joint("Honey badger | elbow %d" % side, elbow, 0.14, m["fur_dark"], c, parent=arm)
        segment("Honey badger | lower foreleg %d" % side, elbow, wrist, 0.14, 0.11,
                m["fur_dark"], c, parent=arm, bevel_width=0.025)
        sphere("Honey badger | front paw %d" % side, wrist, (0.18, 0.24, 0.13),
               m["fur_dark"], c, parent=arm, segments=40, rings=20)
        claw_fan("Honey badger | digging claws %d" % side, wrist + Vector((0, -0.15, 0)),
                 (side * 0.08, -1, -0.20), 5, 0.060, 0.28, m["claw"], c, arm)

    tail = make_rig(ctx, "Honey badger | thick tail", (0, 0.38, 1.05), "tail", body)
    tube("Honey badger | tail core", [(0, 0.38, 1.05), (0, 0.78, 0.72), (0.20, 1.02, 0.43)],
         0.16, m["fur_dark"], c, parent=tail)
    sphere("Honey badger | silver tail tip", (0.20, 1.02, 0.43), (0.17, 0.22, 0.14),
           m["fur_gray"], c, parent=tail, segments=40, rings=20)

    head = make_rig(ctx, "Honey badger | head", (0, -0.10, 2.62), "head", body)
    sphere("Honey badger | broad head", (0, -0.16, 2.98), (0.52, 0.45, 0.42),
           m["fur_dark"], c, parent=head, segments=64, rings=32)
    sphere("Honey badger | silver crown", (0, -0.08, 3.25), (0.53, 0.43, 0.17),
           m["fur_gray"], c, parent=head, segments=48, rings=24)
    jaw = make_rig(ctx, "Honey badger | muzzle and jaw", (0, -0.42, 2.88), "jaw", head)
    sphere("Honey badger | long muzzle", (0, -0.60, 2.88), (0.34, 0.38, 0.24),
           m["fur_light"], c, parent=jaw, segments=48, rings=24)
    sphere("Honey badger | black nose", (0, -0.94, 2.93), (0.18, 0.12, 0.13),
           m["nose"], c, parent=jaw, segments=40, rings=20)
    tube("Honey badger | mouth", [(-0.20, -0.82, 2.76), (0, -0.91, 2.72), (0.20, -0.82, 2.76)],
         0.014, m["nose"], c, parent=jaw)
    for side in (-1, 1):
        sphere("Honey badger | ear %d" % side, (side * 0.38, -0.03, 3.30),
               (0.16, 0.11, 0.18), m["fur_dark"], c, parent=head, segments=40, rings=20)
        sphere("Honey badger | inner ear %d" % side, (side * 0.38, -0.12, 3.31),
               (0.09, 0.035, 0.11), m["fur_gray"], c, parent=head, segments=32, rings=16)
        sphere("Honey badger | eye %d" % side, (side * 0.22, -0.50, 3.08),
               (0.075, 0.045, 0.065), m["eye_amber"], c, parent=head, segments=32, rings=16)
        sphere("Honey badger | pupil %d" % side, (side * 0.22, -0.54, 3.08),
               (0.032, 0.018, 0.045), m["eye"], c, parent=head, segments=24, rings=12)
        sphere("Honey badger | eye glint %d" % side, (side * 0.205, -0.557, 3.11),
               0.012, m["mirror"], c, parent=head, segments=16, rings=8)
        for j in range(4):
            tube("Honey badger | whisker %d.%d" % (side, j),
                 [(side * 0.20, -0.82, 2.87 - j * 0.035),
                  (side * 0.48, -0.98, 2.90 - j * 0.045),
                  (side * 0.70, -0.90, 2.94 - j * 0.055)],
                 0.005, m["fur_light"], c, parent=jaw)

    for i in range(72):
        side = -1 if i % 2 else 1
        z = random.uniform(1.10, 2.62)
        x = side * random.uniform(0.50, 0.68)
        y = random.uniform(-0.10, 0.40)
        length = random.uniform(0.07, 0.14)
        segment("Honey badger | guard hair %02d" % i, (x, y, z),
                (x + side * length * 0.55, y + 0.025, z - length),
                0.014, 0.002, m["fur_gray"] if y > 0.12 else m["fur_dark"],
                c, parent=body, bevel_width=0.002, vertices=12)
    for side in (-1, 1):
        for j in range(9):
            z = 2.78 + j * 0.035
            segment("Honey badger | cheek tuft %d.%d" % (side, j),
                    (side * 0.43, -0.20, z), (side * 0.60, -0.16, z - 0.07),
                    0.020, 0.002, m["fur_light"] if j % 3 == 0 else m["fur_gray"],
                    c, parent=head, bevel_width=0.002, vertices=12)

    for side in (-1, 1):
        tube("Honey badger | backpack shoulder strap %d" % side,
             [(side * 0.40, -0.42, 2.48), (side * 0.58, -0.10, 2.55),
              (side * 0.55, 0.38, 2.35), (side * 0.38, 0.58, 1.95)],
             0.055, m["leather"], c, parent=body)
        cube("Honey badger | strap buckle %d" % side, (side * 0.43, -0.47, 2.15),
             (0.16, 0.055, 0.18), m["brass"], c, parent=body, bevel_width=0.025)
        segment("Honey badger | mirror support strut %d" % side,
                (side * 0.34, 0.40, 1.75), (side * 0.40, 0.67, 2.10),
                0.045, 0.035, m["dark_metal"], c, parent=body, bevel_width=0.008)
    tube("Honey badger | backpack waist strap", [(-0.62, -0.20, 1.55), (0, -0.50, 1.48), (0.62, -0.20, 1.55)],
         0.05, m["leather"], c, parent=body)

    mirror = make_rig(ctx, "Honey badger | swivel mirror backpack", (0, 0.62, 2.15), "mirror", body)
    center = Vector((0, 0.70, 2.15))
    cylinder("Mirror pack | silver reflective disk", center, 0.61, 0.035,
             m["mirror"], c, parent=mirror, rotation=(-PI / 2, 0, 0), vertices=128, bevel_width=0.012)
    torus("Mirror pack | heavy outer frame", center, 0.70, 0.075,
          m["brass"], c, parent=mirror, rotation=(-PI / 2, 0, 0), major_segments=128)
    torus("Mirror pack | inner dark reveal", center + Vector((0, 0.025, 0)), 0.625, 0.025,
          m["dark_metal"], c, parent=mirror, rotation=(-PI / 2, 0, 0), major_segments=128)
    torus("Mirror pack | outer beaded rim", center, 0.79, 0.022,
          m["dark_metal"], c, parent=mirror, rotation=(-PI / 2, 0, 0), major_segments=128)
    for i in range(12):
        a = TAU * i / 12
        radial = Vector((math.cos(a), 0, math.sin(a)))
        p = center + radial * 0.70 + Vector((0, 0.065, 0))
        leaf("Mirror pack | frame leaf %02d" % i, p - radial * 0.07, p + radial * 0.07,
             0.045, m["brass"], c, parent=mirror, normal=(0, 1, 0), vein=False)
        bolt("Mirror pack | rim bolt %02d" % i, center + radial * 0.79 + Vector((0, 0.035, 0)),
             0.025, m["brass"], c, parent=mirror, normal=(0, 1, 0))
    for i in range(3):
        points = []
        for j in range(15):
            a = 0.25 + j * 0.035 + i * 0.32
            points.append(center + Vector((0.48 * math.cos(a), 0.035, 0.48 * math.sin(a))))
        tube("Mirror pack | engraved glint %d" % i, points, 0.008,
             m["mirror_blue"] if i % 2 else m["mirror_violet"], c, parent=mirror, bezier=False)
    mirror.rotation_euler.z = math.radians(25)
    bpy.context.view_layer.update()
    return {"body": body, "head": head, "jaw": jaw, "mirror": mirror, "tail": tail}


# -----------------------------------------------------------------------------
# Giant butterfly with four articulated mirror wings
# -----------------------------------------------------------------------------


def butterfly_wing(ctx, side, fore):
    c, m = ctx["coll"], ctx["m"]
    root = Vector((side * 0.14, 0.02, 3.48 if fore else 3.12))
    role = "wing_fore" if fore else "wing_hind"
    rig = side_rig(ctx, "Butterfly | %s wing %d" % (role, side), root, role, ctx["parts"]["thorax"], side)
    if fore:
        outline = [(0.00, 0.00), (0.65, 0.75), (1.55, 1.25), (2.55, 1.15),
                   (3.00, 0.65), (2.85, 0.15), (2.95, -0.25), (2.55, -0.35),
                   (2.65, -0.75), (2.20, -0.72), (2.15, -1.10), (1.65, -0.90),
                   (1.45, -1.25), (0.85, -0.85), (0.25, -0.45)]
    else:
        outline = [(0.00, 0.00), (0.75, 0.25), (1.65, 0.15), (2.25, -0.25),
                   (2.35, -0.75), (2.00, -1.00), (2.10, -1.45), (1.55, -1.35),
                   (1.35, -1.75), (0.85, -1.45), (0.55, -1.65), (0.20, -0.95)]
    vertices = [(root.x + side * x, root.y + 0.07 * math.sin(i * 1.7), root.z + z)
                for i, (x, z) in enumerate(outline)]
    center_index = len(vertices)
    vertices.append((root.x + side * (1.05 if fore else 0.85), root.y - 0.13,
                     root.z + (0.05 if fore else -0.55)))
    faces = [(i, (i + 1) % len(outline), center_index) for i in range(len(outline))]
    label = "fore" if fore else "hind"
    wing = mesh_object("Butterfly | %s mirror wing %d" % (label, side), vertices, faces,
                       m["mirror"], c, parent=rig, smooth_faces=False, solidify=0.018, subdivision=0)
    bevel(wing, 0.012, 2, weighted=False)
    tube("Butterfly | %s continuous outer rim %d" % (label, side),
         [Vector(vertices[i]) for i in range(len(outline))], 0.022,
         m["brass"], c, parent=rig, cyclic=True, bezier=False)
    wing.data.materials.append(m["mirror_blue"])
    wing.data.materials.append(m["mirror_violet"])
    wing.data.materials.append(m["dark_metal"])
    for polygon in wing.data.polygons:
        polygon.material_index = (polygon.index * 7 + (0 if side > 0 else 2)) % 11
        if polygon.material_index > 2:
            polygon.material_index = 0
        elif polygon.material_index == 2 and polygon.index % 3:
            polygon.material_index = 1
    for i, (x, z) in enumerate(outline):
        if i % 2 == 0:
            end = Vector(vertices[i])
            tube("Butterfly | %s radial vein %d.%d" % (label, side, i),
                 [root, root.lerp(end, 0.52) + Vector((0, -0.08, 0)), end],
                 0.010 if i % 4 else 0.014, m["brass"], c, parent=rig)
        if i % 3 == 0:
            p = root.lerp(Vector(vertices[i]), 0.72) + Vector((0, -0.10, 0))
            sphere("Butterfly | %s mirror jewel %d.%d" % (label, side, i), p,
                   (0.14, 0.035, 0.14), m["mirror_violet"] if i % 2 else m["mirror_blue"],
                   c, parent=rig, segments=32, rings=16)
    for ring_index, t in enumerate((0.38, 0.68, 0.84)):
        points = []
        for i, (x, z) in enumerate(outline):
            p = root.lerp(Vector(vertices[i]), t)
            points.append(p + Vector((0, -0.09, 0)))
        tube("Butterfly | %s concentric vein %d.%d" % (label, side, ring_index), points,
             0.007, m["dark_metal"], c, parent=rig, cyclic=True, bezier=False)
    return rig


def build_butterfly(ctx):
    random.seed(SEED + 3)
    c, m, root = ctx["coll"], ctx["m"], ctx["root"]
    body = make_rig(ctx, "Butterfly | abdomen", (0, 0.08, 2.10), "body", root)
    for i in range(8):
        z = 1.18 + i * 0.23
        width = 0.16 + 0.08 * math.sin((i + 1) * PI / 9)
        sphere("Butterfly | abdominal segment %02d" % i, (0, 0.10 + i * 0.012, z),
               (width, width * 0.82, 0.18), m["chitin_dark"] if i % 2 else m["mirror_blue"],
               c, parent=body, segments=40, rings=20)
        torus("Butterfly | abdomen ring %02d" % i, (0, 0.10 + i * 0.012, z - 0.07),
              width * 0.82, 0.012, m["brass"], c, parent=body, major_segments=48, minor_segments=8)
    thorax = make_rig(ctx, "Butterfly | thorax", (0, 0, 3.10), "thorax", body)
    sphere("Butterfly | armored thorax", (0, 0, 3.28), (0.28, 0.30, 0.52),
           m["chitin_dark"], c, parent=thorax, segments=56, rings=28)
    sphere("Butterfly | thorax silver shield", (0, -0.23, 3.35), (0.22, 0.10, 0.36),
           m["mirror_blue"], c, parent=thorax, segments=48, rings=24)
    for z in (3.02, 3.28, 3.52):
        torus("Butterfly | thorax brass ring %.2f" % z, (0, 0, z), 0.26, 0.018,
              m["brass"], c, parent=thorax, major_segments=64, minor_segments=8)
    ctx["parts"] = {"body": body, "thorax": thorax}

    head = make_rig(ctx, "Butterfly | head", (0, -0.02, 3.72), "head", thorax)
    sphere("Butterfly | head capsule", (0, -0.03, 3.93), (0.28, 0.25, 0.27),
           m["chitin_dark"], c, parent=head, segments=48, rings=24)
    for side in (-1, 1):
        sphere("Butterfly | compound eye %d" % side, (side * 0.21, -0.17, 4.00),
               (0.13, 0.11, 0.15), m["eye"], c, parent=head, segments=40, rings=20)
        sphere("Butterfly | eye facet glint %d" % side, (side * 0.23, -0.27, 4.05),
               (0.035, 0.018, 0.045), m["mirror_blue"], c, parent=head, segments=24, rings=12)
        antenna = side_rig(ctx, "Butterfly | antenna %d" % side,
                           (side * 0.12, -0.02, 4.12), "antenna", head, side)
        tube("Butterfly | antenna curve %d" % side,
             [(side * 0.12, -0.02, 4.12), (side * 0.25, -0.10, 4.48),
              (side * 0.45, -0.08, 4.78), (side * 0.58, 0.02, 4.92)],
             0.015, m["brass"], c, parent=antenna)
        sphere("Butterfly | antenna club %d" % side, (side * 0.58, 0.02, 4.92),
               (0.055, 0.045, 0.09), m["mirror_violet"], c, parent=antenna, segments=32, rings=16)
    tube("Butterfly | coiled proboscis", [(0, -0.25, 3.83), (0.10, -0.34, 3.72),
                                         (0.02, -0.37, 3.62), (-0.08, -0.32, 3.70)],
         0.018, m["brass"], c, parent=head)
    ctx["parts"]["head"] = head

    for side in (-1, 1):
        for pair, hip, knee, foot in (
            (0, (side * 0.18, -0.08, 3.15), (side * 0.55, -0.48, 2.15), (side * 0.68, -0.78, GROUND)),
            (1, (side * 0.20, 0.02, 2.78), (side * 0.76, -0.10, 1.55), (side * 0.88, -0.28, GROUND)),
            (2, (side * 0.17, 0.12, 2.40), (side * 0.66, 0.52, 1.40), (side * 0.78, 0.72, GROUND))):
            leg = side_rig(ctx, "Butterfly | leg %d.%d" % (pair, side), hip, "walk_leg", body, side)
            leg["pair"] = pair
            segment("Butterfly | femur %d.%d" % (pair, side), hip, knee, 0.045, 0.032,
                    m["chitin_dark"], c, parent=leg, bevel_width=0.008, vertices=24)
            joint("Butterfly | knee %d.%d" % (pair, side), knee, 0.05,
                  m["brass"], c, parent=leg)
            segment("Butterfly | tibia %d.%d" % (pair, side), knee, foot, 0.032, 0.015,
                    m["brass"], c, parent=leg, bevel_width=0.005, vertices=20)
            claw_fan("Butterfly | tarsal claw %d.%d" % (pair, side), foot,
                     (side * 0.10, -1, -0.10), 2, 0.04, 0.12, m["chitin_dark"], c, leg)
        butterfly_wing(ctx, side, True)
        butterfly_wing(ctx, side, False)
    return ctx["parts"]


# -----------------------------------------------------------------------------
# Front-leg-supported turtle with a cracked plastron and individual scutes
# -----------------------------------------------------------------------------


def ribbon_xz(name, points, width, y, mat, coll, parent):
    vertices = []
    for i, point in enumerate(points):
        p = Vector(point)
        before = Vector(points[max(0, i - 1)])
        after = Vector(points[min(len(points) - 1, i + 1)])
        tangent = after - before
        side = Vector((-tangent.z, 0, tangent.x)).normalized() * width * 0.5
        vertices.extend((p - side, p + side))
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(points) - 1)]
    for vertex in vertices:
        vertex.y = y(vertex.x, vertex.z) if callable(y) else y
    return mesh_object(name, vertices, faces, mat, coll, parent, smooth_faces=False, solidify=0.003)


def turtle_scute(ctx, shell, center, normal, radius, index):
    c, m = ctx["coll"], ctx["m"]
    n = Vector(normal).normalized()
    loc = Vector(center) + n * 0.025
    obj = cylinder("Turtle | individual hex scute %02d" % index, loc, radius, 0.035,
                   m["shell_light"] if index % 3 else m["shell"], c, parent=shell,
                   vertices=6, bevel_width=0.018)
    obj.rotation_euler = Vector((0, 0, 1)).rotation_difference(n).to_euler()
    u = n.cross(Vector((0, 0, 1)))
    if u.length < 0.01:
        u = Vector((1, 0, 0))
    u.normalize()
    v = n.cross(u).normalized()
    points = [loc + radius * 1.04 * (u * math.cos(TAU * j / 6) + v * math.sin(TAU * j / 6)) + n * 0.022
              for j in range(6)]
    tube("Turtle | scute growth outline %02d" % index, points, 0.012,
         m["shell_dark"], c, parent=shell, cyclic=True, bezier=False)
    inner = [loc + radius * 0.63 * (u * math.cos(TAU * j / 6) + v * math.sin(TAU * j / 6)) + n * 0.035
             for j in range(6)]
    tube("Turtle | scute inner ring %02d" % index, inner, 0.007,
         m["wood"], c, parent=shell, cyclic=True, bezier=False)


def build_turtle(ctx):
    random.seed(SEED + 4)
    c, m, root = ctx["coll"], ctx["m"], ctx["root"]
    body = make_rig(ctx, "Turtle | front-supported body", (0, 0, 1.20), "body", root)
    shell = make_rig(ctx, "Turtle | domed shell and plastron", (0, 0.15, 1.85), "shell", body)
    center = Vector((0, 0.15, 2.00))
    sphere("Turtle | dark shell substrate", center, (1.15, 0.95, 0.68),
           m["shell_dark"], c, parent=shell, segments=64, rings=32)
    sphere("Turtle | domed olive carapace", center + Vector((0, 0, 0.035)), (1.12, 0.92, 0.66),
           m["shell"], c, parent=shell, segments=64, rings=32)
    rim = torus("Turtle | thick shell rim", (0, 0.15, 1.92), 1.0, 0.085,
                m["shell_dark"], c, parent=shell, major_segments=128, minor_segments=12)
    rim.scale = (1.15, 0.95, 0.72)

    index = 0
    a, b, d = 1.15, 0.95, 0.68
    for row, (phi, count) in enumerate(((0.55, 6), (1.00, 8), (1.42, 10))):
        for j in range(count):
            theta = TAU * j / count + row * 0.19
            pos = Vector((a * math.sin(phi) * math.cos(theta),
                          b * math.sin(phi) * math.sin(theta), d * math.cos(phi)))
            normal = Vector((pos.x / (a * a), pos.y / (b * b), pos.z / (d * d))).normalized()
            turtle_scute(ctx, shell, center + pos, normal, 0.21 if row == 0 else 0.25, index)
            index += 1

    sphere("Turtle | ochre belly plastron", (0, -0.72, 1.65), (0.82, 0.28, 0.58),
           m["belly"], c, parent=shell, segments=64, rings=32)

    def belly_y(x, z):
        remainder = max(0.02, 1.0 - (x / 0.82) ** 2 - ((z - 1.65) / 0.58) ** 2)
        return -0.72 - 0.28 * math.sqrt(remainder)

    for i, z in enumerate((1.28, 1.48, 1.68, 1.88, 2.06)):
        points = []
        for j in range(9):
            x = -0.68 + j * 0.17
            point_z = z + 0.025 * math.cos(j * PI / 8)
            y = belly_y(x, point_z) - 0.004
            points.append((x, y, point_z))
        tube("Turtle | plastron horizontal seam %d" % i, points, 0.012,
             m["shell_dark"], c, parent=shell, bezier=False)
    tube("Turtle | plastron central seam",
         [(0, belly_y(0, z) - 0.004, z) for z in (1.15, 1.38, 1.60, 1.88, 2.15)],
         0.010, m["shell_dark"], c, parent=shell)

    cracks = [
        [(-0.58, 0, 2.02), (-0.38, 0, 1.86), (-0.45, 0, 1.70), (-0.20, 0, 1.55),
         (-0.28, 0, 1.36), (-0.04, 0, 1.18)],
        [(-0.38, 0, 1.86), (-0.10, 0, 1.91), (0.08, 0, 1.80), (0.32, 0, 1.86)],
        [(-0.20, 0, 1.55), (0.05, 0, 1.62), (0.26, 0, 1.48), (0.52, 0, 1.53)],
        [(-0.28, 0, 1.36), (-0.52, 0, 1.28), (-0.62, 0, 1.10)],
        [(0.08, 0, 1.80), (0.20, 0, 2.02), (0.42, 0, 2.12)],
        [(0.26, 0, 1.48), (0.38, 0, 1.25), (0.62, 0, 1.16)],
    ]
    for i, points in enumerate(cracks):
        ribbon_xz("Turtle | exposed crack edge %d" % i, points, 0.034,
                  lambda x, z: belly_y(x, z) - 0.005, m["crack_edge"], c, shell)
        ribbon_xz("Turtle | deep branching crack %d" % i, points, 0.016,
                  lambda x, z: belly_y(x, z) - 0.011, m["crack"], c, shell)
        for j in range(1, len(points) - 1, 2):
            p = Vector(points[j])
            chip_x, chip_z = p.x + 0.035, p.z + 0.025
            sphere("Turtle | crack chip %d.%d" % (i, j), (chip_x, belly_y(chip_x, chip_z) - 0.014, chip_z),
                   (0.020, 0.009, 0.014), m["belly"], c, parent=shell, segments=16, rings=8)

    head = make_rig(ctx, "Turtle | head and neck", (0, -0.72, 1.85), "head", body)
    tube("Turtle | flexible neck", [(0, -0.55, 1.82), (0, -0.90, 1.95), (0, -1.18, 2.08)],
         0.22, m["skin"], c, parent=head)
    sphere("Turtle | head", (0, -1.28, 2.12), (0.38, 0.42, 0.30),
           m["skin"], c, parent=head, segments=56, rings=28)
    sphere("Turtle | beak", (0, -1.60, 2.02), (0.20, 0.14, 0.11),
           m["shell_dark"], c, parent=head, segments=40, rings=20)
    tube("Turtle | mouth line", [(-0.20, -1.56, 1.98), (0, -1.72, 1.95), (0.20, -1.56, 1.98)],
         0.012, m["crack"], c, parent=head)
    for side in (-1, 1):
        sphere("Turtle | eye socket %d" % side, (side * 0.24, -1.47, 2.24),
               (0.11, 0.08, 0.10), m["shell_dark"], c, parent=head, segments=32, rings=16)
        sphere("Turtle | amber eye %d" % side, (side * 0.25, -1.53, 2.25),
               (0.065, 0.040, 0.065), m["eye_amber"], c, parent=head, segments=32, rings=16)
        sphere("Turtle | pupil %d" % side, (side * 0.25, -1.565, 2.25),
               (0.025, 0.015, 0.045), m["eye"], c, parent=head, segments=24, rings=12)
        for j in range(5):
            sphere("Turtle | head scale %d.%d" % (side, j),
                   (side * (0.12 + 0.035 * (j % 2)), -1.20 - j * 0.07, 2.36 - j * 0.025),
                   (0.055, 0.045, 0.025), m["shell_light"], c, parent=head, segments=20, rings=10)

    for side in (-1, 1):
        shoulder = Vector((side * 0.64, -0.45, 1.46))
        elbow = Vector((side * 0.82, -0.66, 0.93))
        foot = Vector((side * 0.88, -0.88, GROUND + 0.07))
        front = side_rig(ctx, "Turtle | supporting front leg %d" % side, shoulder, "frontleg", body, side)
        sphere("Turtle | front shoulder %d" % side, shoulder, (0.25, 0.28, 0.30),
               m["skin"], c, parent=front, segments=40, rings=20)
        segment("Turtle | front upper leg %d" % side, shoulder, elbow, 0.20, 0.15,
                m["skin"], c, parent=front, bevel_width=0.035)
        joint("Turtle | front elbow %d" % side, elbow, 0.15, m["shell_light"], c, parent=front)
        segment("Turtle | front supporting shin %d" % side, elbow, foot, 0.15, 0.11,
                m["skin"], c, parent=front, bevel_width=0.025)
        sphere("Turtle | planted front foot %d" % side, foot, (0.27, 0.36, 0.12),
               m["skin"], c, parent=front, segments=40, rings=20)
        claw_fan("Turtle | front claws %d" % side, foot + Vector((0, -0.26, 0)),
                 (side * 0.08, -1, -0.08), 4, 0.10, 0.18, m["claw"], c, front)
        for j in range(4):
            p = shoulder.lerp(elbow, (j + 1) / 5)
            ring_on_segment("Turtle | front leg scale ring %d.%d" % (side, j), p,
                            elbow - shoulder, 0.17 - j * 0.009, 0.012,
                            m["shell_light"], c, parent=front)

        hip = Vector((side * 0.66, 0.55, 1.58))
        knee = Vector((side * 0.92, 0.86, 1.35))
        hind_foot = Vector((side * 0.88, 1.16, 1.06))
        hind = side_rig(ctx, "Turtle | raised hind leg %d" % side, hip, "hindleg", body, side)
        segment("Turtle | raised hind thigh %d" % side, hip, knee, 0.22, 0.16,
                m["skin"], c, parent=hind, bevel_width=0.035)
        joint("Turtle | raised hind knee %d" % side, knee, 0.15, m["shell_light"], c, parent=hind)
        segment("Turtle | raised hind shin %d" % side, knee, hind_foot, 0.15, 0.09,
                m["skin"], c, parent=hind, bevel_width=0.025)
        sphere("Turtle | lifted hind foot %d" % side, hind_foot, (0.22, 0.30, 0.11),
               m["skin"], c, parent=hind, segments=40, rings=20)
        claw_fan("Turtle | hind claws %d" % side, hind_foot + Vector((0, 0.20, 0)),
                 (side * 0.08, 1, 0.10), 4, 0.085, 0.16, m["claw"], c, hind)

    tail = make_rig(ctx, "Turtle | tail", (0, 0.86, 1.55), "tail", body)
    segment("Turtle | tapered tail", (0, 0.86, 1.55), (0, 1.48, 1.32), 0.13, 0.025,
            m["skin"], c, parent=tail, bevel_width=0.018, vertices=32)
    shell.rotation_euler.x = math.radians(12)
    bpy.context.view_layer.update()
    return {"body": body, "shell": shell, "head": head, "tail": tail}



# -----------------------------------------------------------------------------
# Shared multi-object Actions, NLA clips and a single animation controller
# -----------------------------------------------------------------------------

FILE_STEMS = {
    "mantis": "mantis_king",
    "honeybadger": "honeybadger_mirror",
    "butterfly": "butterfly_mirror_wings",
    "turtle": "turtle_cracked_belly",
}
DEFAULT_CLIPS = {"mantis": 1, "honeybadger": 3, "butterfly": 1, "turtle": 1}


def animation_offset(model, clip, rig, t):
    role = rig.get("role", "")
    side = int(rig.get("side", 0))
    pair = int(rig.get("pair", 0))
    wave = math.sin(TAU * t)
    pulse = math.sin(PI * t) ** 2
    envelope = max(0.0, math.sin(PI * t))
    loc = Vector((0, 0, 0))
    rot = Vector((0, 0, 0))
    scale = Vector((1, 1, 1))

    if clip == 0:
        if role == "body":
            loc.z = 0.022 * wave
            scale.z = 1.0 + 0.012 * math.sin(TAU * t + 0.4)
        elif role in ("thorax", "shell"):
            rot.x = 0.018 * math.sin(TAU * t + 0.5)
        elif role == "head":
            rot.y = 0.055 * math.sin(TAU * t + 0.7)
            rot.z = 0.075 * math.sin(TAU * t)
        elif role == "jaw":
            rot.x = 0.035 * (1 + math.sin(TAU * t * 2))
        elif role == "antenna":
            rot.x = 0.07 * math.sin(TAU * t + side * 0.8)
            rot.z = side * 0.055 * math.sin(TAU * t + 0.3)
        elif role in ("wing", "wing_fore", "wing_hind"):
            amount = 0.08 if role == "wing" else 0.12
            rot.y = -side * amount * math.sin(TAU * t + (0.5 if role == "wing_hind" else 0))
        elif role == "tail":
            rot.z = 0.13 * math.sin(TAU * t + 0.6)
        elif role == "mirror":
            rot.y = 0.035 * math.sin(TAU * t)
        elif role == "walk_leg":
            rot.x = 0.025 * math.sin(TAU * t + pair * PI + side)

    elif clip == 1:
        if role == "root" and model in ("mantis", "butterfly"):
            loc.z = (0.16 if model == "mantis" else 0.30) * pulse
        elif role == "body" and model != "turtle":
            loc.z = 0.07 * pulse
            rot.x = -0.08 * pulse
        elif role in ("thorax", "shell"):
            rot.x = -0.10 * pulse
        elif role == "head":
            rot.x = -0.30 * pulse
            rot.z = 0.07 * math.sin(TAU * t) * pulse
        elif role == "antenna":
            rot.x = -0.16 * pulse
            rot.z = side * 0.12 * pulse
        elif role == "tail":
            rot.z = 0.24 * math.sin(TAU * t) * pulse
        if model == "mantis":
            if role == "fore_upper":
                rot.x = -1.15 * pulse
                rot.z = side * 0.22 * pulse
            elif role == "fore_lower":
                rot.x = -0.45 * pulse
            elif role == "fore_tibia":
                rot.x = 0.35 * pulse
            elif role == "wing":
                rot.y = -side * 0.75 * pulse
        elif model == "honeybadger":
            if role == "foreleg":
                rot.x = -1.35 * pulse
                rot.z = side * 0.25 * pulse
            elif role == "mirror":
                rot.y = 0.10 * math.sin(TAU * t) * pulse
        elif model == "butterfly":
            if role == "wing_fore":
                rot.y = -side * 0.18 * pulse
                rot.z = side * 0.12 * pulse
            elif role == "wing_hind":
                rot.y = -side * (0.25 * pulse + 0.12 * math.sin(TAU * t + 0.5))
        elif model == "turtle":
            if role == "head":
                rot.x = -0.38 * pulse
            elif role == "hindleg":
                rot.x = -0.35 * pulse
            elif role == "tail":
                rot.z = 0.30 * math.sin(TAU * t) * pulse

    elif clip == 2:
        if role == "root" and model != "turtle":
            loc.z = -0.10 * envelope
        elif role == "body":
            if model != "turtle":
                loc.z = -0.07 * envelope
            rot.x = 0.14 * envelope
            rot.z = 0.045 * math.sin(TAU * t) * envelope
        elif role in ("thorax", "shell"):
            rot.x = 0.10 * envelope
            rot.z = 0.06 * math.sin(TAU * t) * envelope
        elif role == "head":
            rot.x = 0.25 * envelope
            rot.y = 0.34 * math.sin(3 * PI * t) * envelope
            rot.z = 0.18 * math.sin(TAU * t) * envelope
        elif role == "antenna":
            rot.x = 0.24 * envelope
            rot.z = side * 0.12 * math.sin(TAU * t + 0.5) * envelope
        elif role == "tail":
            rot.z = -0.20 * envelope
        elif role == "mirror":
            rot.z = 0.15 * math.sin(TAU * t) * envelope
        if model == "mantis":
            if role == "fore_upper":
                rot.x = 0.45 * envelope
            elif role == "fore_lower":
                rot.x = 0.25 * envelope
            elif role == "wing":
                rot.y = side * 0.15 * envelope
        elif model == "honeybadger" and role == "foreleg":
            rot.x = 0.25 * envelope
        elif model == "butterfly":
            if role == "wing_fore":
                rot.y = side * 0.55 * envelope
            elif role == "wing_hind":
                rot.y = side * 0.40 * envelope
        elif model == "turtle" and role == "hindleg":
            rot.x = 0.15 * envelope

    else:
        if model == "mantis":
            strike = math.exp(-((t - 0.38) / 0.12) ** 2) + 0.8 * math.exp(-((t - 0.72) / 0.10) ** 2)
            if role == "fore_upper":
                rot.x = -0.90 * strike
                rot.z = side * 0.15 * strike
            elif role == "fore_lower":
                rot.x = 0.65 * strike
            elif role == "fore_tibia":
                rot.x = -0.50 * strike
            elif role == "body":
                loc.y = -0.22 * strike
            elif role == "thorax":
                rot.x = -0.15 * strike
            elif role == "head":
                rot.x = -0.12 * strike
            elif role == "walk_leg":
                rot.x = 0.12 * math.sin(4 * PI * t + pair * PI + side)
        elif model == "honeybadger":
            if role == "mirror":
                rot.y = 0.55 * pulse
                rot.z = 0.35 * math.sin(TAU * t)
                scale = Vector((1 + 0.025 * pulse, 1 + 0.025 * pulse, 1 + 0.025 * pulse))
            elif role == "body":
                rot.z = 0.18 * math.sin(PI * t)
            elif role == "head":
                rot.z = -0.20 * math.sin(PI * t)
            elif role == "foreleg":
                rot.x = -side * 0.35 * pulse
            elif role == "tail":
                rot.z = 0.35 * math.sin(TAU * t)
        elif model == "butterfly":
            if role == "root":
                loc.z = 0.55 * pulse + 0.08 * math.sin(4 * PI * t) * envelope
            elif role == "wing_fore":
                rot.y = -side * (0.75 * math.sin(4 * PI * t) + 0.25 * pulse)
            elif role == "wing_hind":
                rot.y = -side * (0.65 * math.sin(4 * PI * t - 0.6) + 0.20 * pulse)
            elif role == "body":
                rot.x = 0.12 * math.sin(TAU * t)
            elif role == "antenna":
                rot.x = 0.15 * pulse
            elif role == "walk_leg":
                rot.x = 0.35 * pulse
        elif model == "turtle":
            if role == "head":
                loc.y = 0.28 * pulse
                rot.x = 0.35 * pulse
            elif role == "shell":
                rot.x = 0.12 * pulse
                rot.z = 0.08 * math.sin(TAU * t) * pulse
            elif role == "hindleg":
                rot.x = 0.45 * pulse
                loc.z = -0.12 * pulse
            elif role == "tail":
                loc.y = -0.15 * pulse
    return loc, rot, scale


def action_fcurves(action):
    curves = []
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                curves.extend(bag.fcurves)
    return curves


def build_animation(ctx, default_clip, preview_frame):
    scene = bpy.context.scene
    scene.frame_set(1)
    bpy.context.view_layer.update()
    rest = {rig.name: (rig.location.copy(), rig.rotation_euler.copy(), rig.scale.copy())
            for rig in ctx["rigs"]}
    frames = list(range(1, 122, 10))
    actions = []
    slots = {}
    for clip in range(4):
        action = bpy.data.actions.new(ctx["model"].upper() + " | " + CLIP_NAMES[clip])
        action.use_fake_user = True
        actions.append(action)
        for rig in ctx["rigs"]:
            rig.animation_data_create()
            rig.animation_data.action = action
            rest_loc, rest_rot, rest_scale = rest[rig.name]
            for frame in frames:
                t = (frame - 1) / 120.0
                loc, rot, scale = animation_offset(ctx["model"], clip, rig, t)
                rig.location = rest_loc + loc
                rig.rotation_euler = tuple(rest_rot[i] + rot[i] for i in range(3))
                rig.scale = tuple(rest_scale[i] * scale[i] for i in range(3))
                rig.keyframe_insert(data_path="location", frame=frame, group=rig.name)
                rig.keyframe_insert(data_path="rotation_euler", frame=frame, group=rig.name)
                rig.keyframe_insert(data_path="scale", frame=frame, group=rig.name)
            slots[(clip, rig.name)] = rig.animation_data.action_slot
        for fcurve in action_fcurves(action):
            for key in fcurve.keyframe_points:
                key.interpolation = "BEZIER"
                key.handle_left_type = "AUTO_CLAMPED"
                key.handle_right_type = "AUTO_CLAMPED"

    controller = bpy.data.objects.new("CTRL | Animation clip", None)
    ctx["control_coll"].objects.link(controller)
    controller.empty_display_type = "CUBE"
    controller.empty_display_size = 0.25
    controller.location = (0, 0, -0.55)
    controller["clip"] = int(default_clip)
    controller.id_properties_ui("clip").update(
        min=0, max=3,
        description="0 Idle | 1 Victory | 2 Defeat | 3 Special. Change this integer to switch the whole character.")
    controller["clip_names"] = " | ".join("%d=%s" % (i, CLIP_LABELS[ctx["model"]][i]) for i in range(4))
    controller["instructions"] = "Change clip (0-3), then play frames 1-120. All motion is stored in ordinary Actions and NLA strips."
    ctx["controller"] = controller

    for rig in ctx["rigs"]:
        animation_data = rig.animation_data
        animation_data.action = None
        for clip, action in enumerate(actions):
            track = animation_data.nla_tracks.new()
            track.name = "%d | %s" % (clip, CLIP_NAMES[clip])
            track.mute = False
            strip = track.strips.new(CLIP_NAMES[clip], 1, action)
            strip.name = "%d | %s" % (clip, CLIP_NAMES[clip])
            strip.action_slot = slots[(clip, rig.name)]
            strip.blend_type = "REPLACE"
            strip.extrapolation = "NOTHING"
            driver = strip.driver_add("mute").driver
            driver.type = "SCRIPTED"
            variable = driver.variables.new()
            variable.name = "clip"
            variable.type = "SINGLE_PROP"
            variable.targets[0].id = controller
            variable.targets[0].data_path = '["clip"]'
            driver.expression = "clip != %d" % clip
    controller.update_tag()
    for rig in ctx["rigs"]:
        rig.update_tag()
    scene.frame_set(max(1, preview_frame - 1))
    bpy.context.view_layer.update()
    scene.frame_set(preview_frame)
    bpy.context.view_layer.update()
    return actions


# -----------------------------------------------------------------------------
# Studio, cameras, rendering and file output
# -----------------------------------------------------------------------------


def build_stage_and_lighting(ctx):
    scene = bpy.context.scene
    m = ctx["m"]
    cube("Stage | endless forest floor", (0, 0, -0.25), (200, 200, 0.12),
         m["floor"], ctx["stage_coll"], bevel_width=0)
    world = bpy.data.worlds.new("World | deep jungle studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.012, 0.026, 0.030, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.32
    scene.world = world
    coll = ctx["light_coll"]
    area_light("Light | warm canopy key", (4.5, -6.0, 7.0), 1050, (1.0, 0.83, 0.64), 4.0,
               (0, 0, 2.0), coll)
    area_light("Light | cool jungle fill", (-4.0, -2.5, 5.0), 780, (0.46, 0.70, 1.0), 3.5,
               (0, 0, 2.0), coll)
    area_light("Light | green canopy rim", (2.5, 4.0, 6.0), 1200, (0.36, 0.82, 0.52), 3.0,
               (0, 0.3, 2.4), coll)
    area_light("Light | mirror softbox", (-3.5, 1.0, 4.5), 650, (0.82, 0.90, 1.0), 2.5,
               (0, 0.3, 2.4), coll)
    area_light("Light | overhead silk", (0, 0.5, 8.0), 500, (1.0, 0.94, 0.80), 3.0,
               (0, 0, 1.5), coll)

    configs = {
        "mantis": ((6.0, -11.0, 5.6), (0, -0.10, 2.65), 52, (4.0, -6.0, 4.8), (0, -0.30, 3.85), 65),
        "honeybadger": ((-6.0, 8.0, 4.6), (0, 0.15, 1.95), 58, (-3.5, -4.5, 3.5), (0, 0.10, 2.45), 68),
        "butterfly": ((5.0, -12.0, 5.6), (0, 0, 2.75), 48, (3.0, -6.0, 4.6), (0, 0, 3.45), 60),
        "turtle": ((5.0, -8.5, 4.0), (0, -0.25, 1.50), 60, (3.0, -5.0, 2.8), (0, -0.70, 1.65), 68),
    }
    loc, target, lens, detail_loc, detail_target, detail_lens = configs[ctx["model"]]
    data = bpy.data.cameras.new("Camera | full body hero")
    camera = bpy.data.objects.new("Camera | full body hero", data)
    coll.objects.link(camera)
    camera.location = loc
    target = Vector(target)
    camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
    data.lens = lens
    data.sensor_width = 36
    data.dof.use_dof = True
    data.dof.focus_distance = (target - camera.location).length
    data.dof.aperture_fstop = 11.0
    scene.camera = camera
    detail_data = bpy.data.cameras.new("Camera | anatomy and material detail")
    detail = bpy.data.objects.new("Camera | anatomy and material detail", detail_data)
    coll.objects.link(detail)
    detail.location = detail_loc
    detail.rotation_euler = (Vector(detail_target) - detail.location).to_track_quat("-Z", "Y").to_euler()
    detail_data.lens = detail_lens
    ctx["camera"] = camera


def configure_render(ctx, args):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = max(1, args.samples)
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 5
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8
    scene.render.resolution_x = max(64, args.resolution)
    scene.render.resolution_y = max(64, args.resolution)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.film_transparent = False
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 120
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.0
    try:
        scene.use_nodes = True
        nodes = scene.node_tree.nodes
        links = scene.node_tree.links
        nodes.clear()
        render_layers = nodes.new("CompositorNodeRLayers")
        glare = nodes.new("CompositorNodeGlare")
        glare.glare_type = "FOG_GLOW"
        glare.quality = "HIGH"
        if glare.inputs.get("Threshold") is not None:
            set_input(glare, "Threshold", 1.8)
            set_input(glare, "Strength", 0.25)
            set_input(glare, "Size", 0.25)
        else:
            glare.threshold = 1.8
            glare.size = 7
        composite = nodes.new("CompositorNodeComposite")
        links.new(render_layers.outputs["Image"], glare.inputs["Image"])
        links.new(glare.outputs["Image"], composite.inputs["Image"])
    except Exception:
        scene.use_nodes = False
    stem = FILE_STEMS[ctx["model"]]
    scene.render.filepath = os.path.join(os.path.abspath(args.output_dir), stem + "_preview.png")


def embed_readme(ctx):
    model = ctx["model"]
    text = bpy.data.texts.new("READ ME | " + model.upper())
    lines = [
        "JUNGLE CHESS / " + model.upper(),
        "",
        "Full-body procedural character on the shared detailed jungle pedestal.",
        "All geometry and PBR materials are editable; no external assets are required.",
        "Two cameras: full body hero and anatomy/material detail.",
        "",
        "ANIMATION CONTROLLER",
        "Select `CTRL | Animation clip` in collection 00 and edit custom property `clip`:",
    ]
    lines += ["  %d = %s" % (i, CLIP_LABELS[model][i]) for i in range(4)]
    lines += [
        "",
        "Play frames 1-120 at 24 fps. Frame 121 duplicates frame 1 for clean looping.",
        "Each clip is a shared multi-object Action with one slot per rig.",
        "NLA strip mute drivers use simple expressions; Python auto-run is not needed.",
        "If you change the controller outside the UI, update the dependency graph twice.",
        "",
        "Turtle pose is intentionally supported on the front legs, with raised hind legs",
        "and a forward-facing cracked plastron, matching the requested literal pose.",
    ]
    text.write("\n".join(lines))


def build_model(model, args):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = model.upper() + " | JUNGLE CHESS"
    ctx = new_context(model)
    ctx["m"] = build_materials()
    build_pedestal(ctx)
    builders = {
        "mantis": build_mantis,
        "honeybadger": build_honeybadger,
        "butterfly": build_butterfly,
        "turtle": build_turtle,
    }
    ctx["parts"] = builders[model](ctx) or ctx.get("parts", {})
    build_stage_and_lighting(ctx)
    configure_render(ctx, args)
    default_clip = args.clip if 0 <= args.clip <= 3 else DEFAULT_CLIPS[model]
    frame = max(1, min(120, args.frame))
    actions = build_animation(ctx, default_clip, frame)
    embed_readme(ctx)
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    ctx["controller"].select_set(True)
    bpy.context.view_layer.objects.active = ctx["controller"]
    try:
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type == "VIEW_3D":
                    area.spaces.active.region_3d.view_perspective = "CAMERA"
                    area.spaces.active.shading.type = "MATERIAL"
    except Exception:
        pass
    assert len(actions) == 4
    assert all(len(rig.animation_data.nla_tracks) == 4 for rig in ctx["rigs"])
    assert not [image for image in bpy.data.images if image.source == "FILE" and image.filepath]
    stem = FILE_STEMS[model]
    blend_path = os.path.join(os.path.abspath(args.output_dir), stem + ".blend")
    if not args.no_save:
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        print("SAVED_BLEND:", blend_path)
    if not args.no_render:
        bpy.ops.render.render(write_still=True)
        print("SAVED_PREVIEW:", scene.render.filepath)
    print("MODEL:", model, "OBJECTS:", len(scene.objects), "MATERIALS:", len(bpy.data.materials),
          "RIGS:", len(ctx["rigs"]), "ACTIONS:", len(actions), "CLIP:", default_clip, "FRAME:", frame)


def main():
    args = parse_arguments()
    os.makedirs(os.path.abspath(args.output_dir), exist_ok=True)
    for model in args.models:
        build_model(model, args)
    print("DONE:", ", ".join(args.models))


if __name__ == "__main__":
    main()
