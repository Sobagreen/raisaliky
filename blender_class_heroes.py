"""JUNGLE CHESS / SEVEN ADDITIONAL PROCEDURAL CLASS HEROES

Creates editable full-body Blender models for Owl, Scorpion, Crocodile, Fox,
Rhino, Elephant and Phoenix. Every model has a shared jungle pedestal, two
cameras, procedural PBR materials, rigid-part animation rigs and four ordinary
Actions/NLA clips: Idle, Victory, Defeat and Special. No external assets,
textures, add-ons, handlers or downloads are required.

The board's mirrors and shields are deliberately NOT modelled here: the game
uses directionally accurate SVG icons for those pieces. These are class heroes.

Run with Blender 4.5+:
  blender --background --python blender_class_heroes.py -- \
    --models all --output-dir jungle_chess_output --samples 20 --resolution 800

The sandbox's bpy module can run the same file with Python. Use --models to
build one or a comma-separated subset, and --no-render to save only .blend files.
"""

import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Vector

import blender_jungle_chess as base

PI = math.pi
TAU = 2 * PI
MODELS = ("owl", "scorpion", "crocodile", "fox", "rhino", "elephant", "phoenix")
STEMS = {
    "owl": "owl_nightwing",
    "scorpion": "scorpion_cinder_tail",
    "crocodile": "crocodile_jade_guard",
    "fox": "fox_ember_step",
    "rhino": "rhino_iron_horn",
    "elephant": "elephant_moss_trunk",
    "phoenix": "phoenix_sunplume",
}
DESCRIPTIONS = {
    "owl": "Nightwing Owl — facial discs, ear tufts and an expressive head rig.",
    "scorpion": "Cinder Scorpion — eight legs, pincer claws and a raised stinger.",
    "crocodile": "Jade Crocodile — long snout, articulated jaw, scutes and tail.",
    "fox": "Ember Fox — pointed ears, white muzzle and a bright brush tail.",
    "rhino": "Ironhorn Rhino — heavy armor, two horns and a charging pose.",
    "elephant": "Moss Trunk Elephant — broad ears, curved trunk and ivory tusks.",
    "phoenix": "Sunplume Phoenix — emissive crest, layered wings and tail feathers.",
}
CLIP_LABELS = {model: ("Idle", "Victory", "Defeat", "Special - " + DESCRIPTIONS[model].split("—")[-1].strip()) for model in MODELS}
for model in MODELS:
    base.FILE_STEMS[model] = STEMS[model]
    base.DEFAULT_CLIPS[model] = 3 if model in ("owl", "phoenix") else 1
    base.CLIP_LABELS[model] = CLIP_LABELS[model]


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--models", default="all")
    parser.add_argument("--output-dir", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "jungle_chess_output"))
    parser.add_argument("--samples", type=int, default=20)
    parser.add_argument("--resolution", type=int, default=800)
    parser.add_argument("--frame", type=int, default=61)
    parser.add_argument("--no-render", action="store_true")
    parser.add_argument("--no-save", action="store_true")
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = parser.parse_args(argv)
    args.models = list(MODELS) if args.models == "all" else [value.strip() for value in args.models.split(",") if value.strip()]
    unknown = set(args.models) - set(MODELS)
    if unknown:
        parser.error("Unknown models: " + ", ".join(sorted(unknown)))
    return args


def palette(ctx, colors):
    ctx["m"] = base.build_materials()
    for key, value in colors.items():
        color, metallic, roughness = value[:3]
        emission = value[3] if len(value) > 3 else None
        ctx["m"][key] = base.material_principled(
            ctx["model"].upper() + " | " + key,
            color,
            metallic=metallic,
            roughness=roughness,
            noise_scale=18.0,
            bump_strength=0.12,
            bump_distance=0.018,
            emission=emission,
            emission_strength=0.8 if emission else 0.0,
            coat=0.22,
        )
    ctx["m"]["ivory"] = base.material_principled(ctx["model"].upper() + " | ivory", (0.83, 0.73, 0.52), roughness=0.28, coat=0.25)
    ctx["m"]["black"] = base.material_principled(ctx["model"].upper() + " | pupils and nose", (0.006, 0.008, 0.009), roughness=0.16, coat=0.5)
    ctx["m"]["eye_white"] = base.material_principled(ctx["model"].upper() + " | eye whites", (0.88, 0.91, 0.78), roughness=0.22, coat=0.4)
    ctx["m"]["iris"] = base.emission_material(ctx["model"].upper() + " | luminous irises", colors.get("iris", ((0.95, 0.55, 0.08), 0.1, 0.2))[0], 1.1)
    ctx["m"]["glint"] = base.material_principled(ctx["model"].upper() + " | eye glints", (0.95, 1.0, 1.0), metallic=0.25, roughness=0.08)


def rig(ctx, name, loc, role, parent=None, side=0, pair=0):
    obj = base.make_rig(ctx, name, loc, role, parent if parent is not None else ctx["root"])
    obj["side"] = side
    obj["pair"] = pair
    return obj


def sphere(name, loc, scale, mat, ctx, parent, segments=32, rings=16):
    return base.sphere(name, loc, scale, mat, ctx["coll"], parent=parent, segments=segments, rings=rings)


def segment(name, start, end, r1, r2, mat, ctx, parent):
    return base.segment(name, start, end, r1, r2, mat, ctx["coll"], parent=parent, bevel_width=0.012, vertices=24)


def cone(name, loc, r1, r2, depth, mat, ctx, parent, rotation=None):
    return base.cone(name, loc, r1, r2, depth, mat, ctx["coll"], parent=parent, rotation=rotation, vertices=32, bevel_width=0.01)


def eyes(ctx, parent, positions, size=1.0):
    m = ctx["m"]
    for index, (x, y, z) in enumerate(positions):
        sphere("Eye white %d" % index, (x, y, z), (0.17 * size, 0.09 * size, 0.17 * size), m["eye_white"], ctx, parent, 24, 12)
        sphere("Iris %d" % index, (x, y - 0.075 * size, z), (0.095 * size, 0.035 * size, 0.095 * size), m["iris"], ctx, parent, 24, 12)
        sphere("Pupil %d" % index, (x, y - 0.105 * size, z), (0.042 * size, 0.018 * size, 0.055 * size), m["black"], ctx, parent, 20, 10)
        sphere("Glint %d" % index, (x - 0.025 * size, y - 0.122 * size, z + 0.035 * size), (0.018 * size, 0.009 * size, 0.018 * size), m["glint"], ctx, parent, 16, 8)


def leg(ctx, body, name, hip, knee, foot, radius, mat, side, pair):
    obj = rig(ctx, name, hip, "walk_leg", body, side, pair)
    segment(name + " | upper", hip, knee, radius, radius * 0.78, mat, ctx, obj)
    sphere(name + " | joint", knee, (radius * 1.05,) * 3, mat, ctx, obj, 20, 10)
    segment(name + " | lower", knee, foot, radius * 0.78, radius * 0.55, mat, ctx, obj)
    sphere(name + " | foot", (foot[0], foot[1] - 0.08, foot[2]), (radius * 1.25, radius * 1.75, radius * 0.55), mat, ctx, obj, 20, 10)
    return obj


def four_legs(ctx, body, mat, xs, ys, hip_z, knee_z, foot_z, radius, spread=1.25):
    for side in (-1, 1):
        for index, y in enumerate(ys):
            x = side * xs
            leg(ctx, body, "Leg %d.%d" % (side, index), (x, y, hip_z),
                (side * spread * xs, y + 0.08, knee_z),
                (side * spread * xs, y - 0.10, foot_z), radius, mat, side, index)


def feather(name, start, end, width, mat, ctx, parent, normal=(0, -1, 0)):
    return base.leaf(name, start, end, width, mat, ctx["coll"], parent=parent, normal=normal, vein_mat=ctx["m"].get("ivory"), vein=True)


def build_owl(ctx):
    palette(ctx, {
        "feather": ((0.20, 0.105, 0.055), 0.05, 0.72),
        "feather_light": ((0.52, 0.31, 0.14), 0.04, 0.68),
        "cream": ((0.82, 0.70, 0.46), 0.0, 0.76),
        "iris": ((0.10, 0.75, 1.0), 0.1, 0.2),
    })
    m, root = ctx["m"], ctx["root"]
    body = rig(ctx, "Owl | body", (0, 0.12, 1.40), "body", root)
    sphere("Owl | compact body", (0, 0.12, 1.43), (0.70, 0.54, 0.92), m["feather"], ctx, body, 48, 24)
    sphere("Owl | cream breast", (0, -0.35, 1.40), (0.47, 0.18, 0.68), m["cream"], ctx, body, 40, 20)
    for side in (-1, 1):
        for index in range(5):
            sphere("Owl | breast feather %d.%d" % (side, index), (side * (0.10 + 0.055 * (index % 2)), -0.51, 1.05 + index * 0.18), (0.07, 0.025, 0.11), m["feather_light"], ctx, body, 16, 8)
    head = rig(ctx, "Owl | rotational head", (0, -0.06, 2.30), "head", body)
    sphere("Owl | broad head", (0, -0.08, 2.43), (0.77, 0.56, 0.61), m["feather_light"], ctx, head, 48, 24)
    for side in (-1, 1):
        sphere("Owl | facial disc %d" % side, (side * 0.32, -0.53, 2.47), (0.37, 0.12, 0.39), m["cream"], ctx, head, 40, 20)
        cone("Owl | ear tuft %d" % side, (side * 0.50, -0.02, 2.98), 0.18, 0.0, 0.58, m["feather"], ctx, head, (0, side * 0.24, 0))
        wing = rig(ctx, "Owl | wing %d" % side, (side * 0.52, 0.10, 1.78), "wing", body, side)
        sphere("Owl | folded wing %d" % side, (side * 0.60, 0.08, 1.40), (0.22, 0.46, 0.72), m["feather"], ctx, wing, 32, 16)
        for index in range(5):
            segment("Owl | wing feather %d.%d" % (side, index), (side * (0.58 + index * 0.025), -0.20, 1.75 - index * 0.10), (side * (0.68 + index * 0.025), -0.26, 0.88 + index * 0.04), 0.035, 0.012, m["feather_light"], ctx, wing)
        leg(ctx, body, "Owl | taloned leg %d" % side, (side * 0.27, -0.02, 0.72), (side * 0.30, -0.10, 0.48), (side * 0.30, -0.18, 0.34), 0.07, m["feather_light"], side, 0)
        for toe in (-1, 0, 1):
            segment("Owl | talon %d.%d" % (side, toe), (side * 0.30, -0.18, 0.35), (side * 0.30 + toe * 0.10, -0.48, 0.31), 0.035, 0.008, m["ivory"], ctx, body)
    eyes(ctx, head, [(-0.32, -0.66, 2.50), (0.32, -0.66, 2.50)], 1.35)
    cone("Owl | hooked beak", (0, -0.76, 2.28), 0.14, 0.0, 0.38, m["ivory"], ctx, head, (PI / 2, 0, 0))
    tail = rig(ctx, "Owl | tail fan", (0, 0.48, 0.88), "tail", body)
    for index in range(-2, 3):
        feather("Owl | tail feather %d" % index, (0, 0.38, 1.00), (index * 0.16, 0.82, 0.42 + abs(index) * 0.05), 0.13, m["feather_light"], ctx, tail, (0, 0, 1))


def build_scorpion(ctx):
    palette(ctx, {
        "shell": ((0.12, 0.055, 0.16), 0.28, 0.32),
        "shell_light": ((0.38, 0.12, 0.20), 0.22, 0.36),
        "iris": ((1.0, 0.32, 0.06), 0.1, 0.2),
        "stinger": ((0.95, 0.20, 0.035), 0.25, 0.25),
    })
    m, root = ctx["m"], ctx["root"]
    body = rig(ctx, "Scorpion | body", (0, 0, 0.95), "body", root)
    for index in range(4):
        sphere("Scorpion | abdomen segment %d" % index, (0, 0.48 - index * 0.34, 0.98), (0.52 - index * 0.035, 0.38, 0.29), m["shell"] if index % 2 else m["shell_light"], ctx, body, 32, 16)
    sphere("Scorpion | cephalothorax", (0, -0.83, 1.00), (0.46, 0.42, 0.27), m["shell_light"], ctx, body, 32, 16)
    eyes(ctx, body, [(-0.17, -1.19, 1.15), (0.17, -1.19, 1.15)], 0.48)
    for side in (-1, 1):
        for index in range(4):
            y = -0.48 + index * 0.34
            leg(ctx, body, "Scorpion | leg %d.%d" % (side, index), (side * 0.38, y, 0.92), (side * 0.88, y + 0.12, 0.70), (side * 1.18, y - 0.10, 0.34), 0.055, m["shell_light"], side, index)
        claw = rig(ctx, "Scorpion | pincer arm %d" % side, (side * 0.38, -0.78, 1.02), "fore_upper", body, side)
        segment("Scorpion | claw upper %d" % side, (side * 0.38, -0.78, 1.02), (side * 0.78, -1.28, 1.18), 0.11, 0.09, m["shell"], ctx, claw)
        sphere("Scorpion | pincer palm %d" % side, (side * 0.80, -1.38, 1.18), (0.25, 0.32, 0.18), m["shell_light"], ctx, claw, 24, 12)
        segment("Scorpion | fixed pincer %d" % side, (side * 0.80, -1.48, 1.20), (side * 0.62, -1.93, 1.22), 0.09, 0.025, m["shell_light"], ctx, claw)
        segment("Scorpion | moving pincer %d" % side, (side * 0.92, -1.47, 1.17), (side * 1.02, -1.88, 1.20), 0.08, 0.022, m["shell_light"], ctx, claw)
    tail = rig(ctx, "Scorpion | raised tail", (0, 0.60, 1.08), "tail", body)
    points = [(0, 0.55, 1.08), (0, 0.95, 1.42), (0, 1.18, 1.92), (0, 1.10, 2.40), (0, 0.78, 2.75), (0, 0.35, 2.88)]
    for index in range(len(points) - 1):
        segment("Scorpion | tail segment %d" % index, points[index], points[index + 1], 0.18 - index * 0.018, 0.16 - index * 0.018, m["shell"] if index % 2 else m["shell_light"], ctx, tail)
        sphere("Scorpion | tail joint %d" % index, points[index + 1], (0.17 - index * 0.015,) * 3, m["shell_light"], ctx, tail, 20, 10)
    segment("Scorpion | venom stinger", points[-1], (0, 0.02, 2.60), 0.13, 0.005, m["stinger"], ctx, tail)


def build_crocodile(ctx):
    palette(ctx, {
        "skin": ((0.075, 0.25, 0.12), 0.05, 0.58),
        "skin_light": ((0.25, 0.43, 0.16), 0.04, 0.55),
        "belly": ((0.55, 0.52, 0.25), 0.0, 0.68),
        "iris": ((0.95, 0.72, 0.08), 0.1, 0.2),
    })
    m, root = ctx["m"], ctx["root"]
    body = rig(ctx, "Crocodile | body", (0, 0.25, 0.95), "body", root)
    sphere("Crocodile | long body", (0, 0.30, 0.98), (0.64, 1.22, 0.40), m["skin"], ctx, body, 48, 24)
    sphere("Crocodile | pale belly", (0, 0.18, 0.72), (0.48, 1.00, 0.16), m["belly"], ctx, body, 32, 16)
    for side in (-1, 1):
        for index, y in enumerate((-0.48, 0.72)):
            leg(ctx, body, "Crocodile | leg %d.%d" % (side, index), (side * 0.48, y, 0.88), (side * 0.90, y + 0.10, 0.58), (side * 1.05, y - 0.20, 0.34), 0.12, m["skin_light"], side, index)
    for index in range(9):
        cone("Crocodile | dorsal scute %d" % index, (0, -0.55 + index * 0.23, 1.36), 0.12, 0.0, 0.28, m["skin_light"], ctx, body)
    head = rig(ctx, "Crocodile | head", (0, -0.84, 1.10), "head", body)
    sphere("Crocodile | skull", (0, -0.92, 1.17), (0.48, 0.58, 0.32), m["skin_light"], ctx, head, 32, 16)
    base.cube("Crocodile | upper snout", (0, -1.55, 1.08), (0.72, 0.94, 0.26), m["skin_light"], ctx["coll"], bevel_width=0.10, parent=head)
    eyes(ctx, head, [(-0.28, -1.10, 1.48), (0.28, -1.10, 1.48)], 0.72)
    jaw = rig(ctx, "Crocodile | articulated jaw", (0, -1.12, 0.93), "jaw", head)
    base.cube("Crocodile | lower jaw", (0, -1.55, 0.87), (0.66, 0.90, 0.16), m["belly"], ctx["coll"], bevel_width=0.07, parent=jaw)
    for side in (-1, 1):
        for index in range(6):
            cone("Crocodile | tooth %d.%d" % (side, index), (side * 0.30, -1.20 - index * 0.14, 0.99), 0.035, 0.0, 0.14, m["ivory"], ctx, head, (PI, 0, 0))
    tail = rig(ctx, "Crocodile | tail", (0, 1.30, 0.92), "tail", body)
    points = [(0, 1.20, 0.96), (0, 1.75, 0.82), (0, 2.25, 0.65), (0, 2.75, 0.48), (0, 3.15, 0.38)]
    for index in range(4):
        segment("Crocodile | tail segment %d" % index, points[index], points[index + 1], 0.38 - index * 0.075, 0.30 - index * 0.07, m["skin"], ctx, tail)


def build_fox(ctx):
    palette(ctx, {
        "fur": ((0.72, 0.19, 0.045), 0.0, 0.72),
        "fur_light": ((0.95, 0.43, 0.10), 0.0, 0.68),
        "cream": ((0.88, 0.82, 0.66), 0.0, 0.76),
        "dark": ((0.075, 0.045, 0.035), 0.0, 0.78),
        "iris": ((0.55, 0.85, 0.20), 0.1, 0.2),
    })
    m, root = ctx["m"], ctx["root"]
    body = rig(ctx, "Fox | body", (0, 0.15, 1.20), "body", root)
    sphere("Fox | torso", (0, 0.15, 1.25), (0.53, 0.82, 0.52), m["fur"], ctx, body, 40, 20)
    sphere("Fox | white chest", (0, -0.52, 1.30), (0.34, 0.18, 0.43), m["cream"], ctx, body, 32, 16)
    four_legs(ctx, body, m["dark"], 0.36, (-0.42, 0.55), 1.05, 0.65, 0.34, 0.085, 1.10)
    head = rig(ctx, "Fox | head", (0, -0.62, 1.75), "head", body)
    sphere("Fox | head", (0, -0.72, 1.83), (0.47, 0.43, 0.43), m["fur_light"], ctx, head, 40, 20)
    sphere("Fox | muzzle", (0, -1.10, 1.68), (0.28, 0.40, 0.20), m["cream"], ctx, head, 32, 16)
    sphere("Fox | nose", (0, -1.46, 1.72), (0.11, 0.08, 0.08), m["black"], ctx, head, 20, 10)
    eyes(ctx, head, [(-0.22, -1.07, 1.94), (0.22, -1.07, 1.94)], 0.62)
    for side in (-1, 1):
        ear = base.mesh_object("Fox | pointed ear %d" % side,
            [(side * 0.16, -0.72, 2.10), (side * 0.48, -0.67, 2.08), (side * 0.36, -0.60, 2.78)],
            [(0, 1, 2)], m["fur"], ctx["coll"], parent=head, solidify=0.07, subdivision=1)
        base.mesh_object("Fox | inner ear %d" % side,
            [(side * 0.23, -0.75, 2.18), (side * 0.41, -0.71, 2.17), (side * 0.35, -0.66, 2.57)],
            [(0, 1, 2)], m["cream"], ctx["coll"], parent=head, solidify=0.025, subdivision=1)
    tail = rig(ctx, "Fox | brush tail", (0, 0.78, 1.25), "tail", body)
    sphere("Fox | tail base", (0, 1.15, 1.30), (0.34, 0.62, 0.34), m["fur"], ctx, tail, 32, 16)
    sphere("Fox | tail brush", (0, 1.72, 1.58), (0.40, 0.65, 0.40), m["fur_light"], ctx, tail, 32, 16)
    sphere("Fox | white tail tip", (0, 2.20, 1.88), (0.30, 0.42, 0.30), m["cream"], ctx, tail, 32, 16)


def build_rhino(ctx):
    palette(ctx, {
        "hide": ((0.25, 0.29, 0.30), 0.10, 0.62),
        "armor": ((0.38, 0.43, 0.43), 0.32, 0.38),
        "armor_dark": ((0.12, 0.16, 0.18), 0.28, 0.45),
        "iris": ((0.95, 0.32, 0.12), 0.1, 0.2),
    })
    m, root = ctx["m"], ctx["root"]
    body = rig(ctx, "Rhino | body", (0, 0.20, 1.30), "body", root)
    sphere("Rhino | massive torso", (0, 0.20, 1.38), (0.84, 1.12, 0.66), m["hide"], ctx, body, 48, 24)
    sphere("Rhino | shoulder armor", (0, -0.42, 1.52), (0.88, 0.58, 0.62), m["armor"], ctx, body, 40, 20)
    for side in (-1, 1):
        for index, y in enumerate((-0.48, 0.68)):
            leg(ctx, body, "Rhino | column leg %d.%d" % (side, index), (side * 0.55, y, 1.10), (side * 0.60, y, 0.68), (side * 0.62, y - 0.06, 0.34), 0.20, m["armor_dark"], side, index)
    head = rig(ctx, "Rhino | armored head", (0, -0.86, 1.35), "head", body)
    sphere("Rhino | head", (0, -0.95, 1.38), (0.60, 0.68, 0.53), m["armor"], ctx, head, 40, 20)
    sphere("Rhino | muzzle", (0, -1.48, 1.15), (0.47, 0.52, 0.32), m["hide"], ctx, head, 32, 16)
    eyes(ctx, head, [(-0.38, -1.36, 1.60), (0.38, -1.36, 1.60)], 0.55)
    segment("Rhino | great horn", (0, -1.70, 1.38), (0, -2.02, 2.18), 0.20, 0.008, m["ivory"], ctx, head)
    segment("Rhino | second horn", (0, -1.34, 1.73), (0, -1.52, 2.10), 0.13, 0.008, m["ivory"], ctx, head)
    for side in (-1, 1):
        cone("Rhino | ear %d" % side, (side * 0.46, -0.72, 1.92), 0.16, 0.0, 0.42, m["hide"], ctx, head, (0, side * 0.45, 0))
    tail = rig(ctx, "Rhino | tail", (0, 1.18, 1.40), "tail", body)
    segment("Rhino | tail cord", (0, 1.15, 1.42), (0, 1.65, 0.72), 0.055, 0.025, m["armor_dark"], ctx, tail)
    sphere("Rhino | tail tuft", (0, 1.67, 0.66), (0.11, 0.10, 0.18), m["black"], ctx, tail, 20, 10)


def build_elephant(ctx):
    palette(ctx, {
        "skin": ((0.30, 0.34, 0.33), 0.04, 0.68),
        "skin_light": ((0.43, 0.47, 0.43), 0.03, 0.64),
        "moss": ((0.12, 0.28, 0.10), 0.0, 0.82),
        "iris": ((0.20, 0.65, 0.95), 0.1, 0.2),
    })
    m, root = ctx["m"], ctx["root"]
    body = rig(ctx, "Elephant | body", (0, 0.25, 1.50), "body", root)
    sphere("Elephant | torso", (0, 0.25, 1.55), (0.92, 1.08, 0.82), m["skin"], ctx, body, 48, 24)
    for side in (-1, 1):
        for index, y in enumerate((-0.42, 0.70)):
            leg(ctx, body, "Elephant | pillar leg %d.%d" % (side, index), (side * 0.58, y, 1.18), (side * 0.60, y, 0.70), (side * 0.62, y - 0.04, 0.34), 0.23, m["skin_light"], side, index)
    head = rig(ctx, "Elephant | head", (0, -0.78, 1.72), "head", body)
    sphere("Elephant | head", (0, -0.86, 1.78), (0.64, 0.60, 0.64), m["skin_light"], ctx, head, 40, 20)
    eyes(ctx, head, [(-0.34, -1.36, 1.93), (0.34, -1.36, 1.93)], 0.55)
    for side in (-1, 1):
        ear = rig(ctx, "Elephant | ear %d" % side, (side * 0.50, -0.72, 1.88), "wing", head, side)
        sphere("Elephant | broad ear %d" % side, (side * 0.88, -0.69, 1.82), (0.52, 0.16, 0.72), m["skin"], ctx, ear, 40, 20)
        sphere("Elephant | inner ear %d" % side, (side * 0.91, -0.83, 1.82), (0.38, 0.035, 0.54), m["moss"], ctx, ear, 32, 16)
        segment("Elephant | tusk %d" % side, (side * 0.32, -1.30, 1.42), (side * 0.68, -1.88, 0.88), 0.09, 0.015, m["ivory"], ctx, head)
    trunk = rig(ctx, "Elephant | articulated trunk", (0, -1.30, 1.60), "trunk", head)
    points = [(0, -1.30, 1.62), (0, -1.55, 1.25), (0, -1.68, 0.88), (0, -1.62, 0.55), (0, -1.40, 0.38)]
    for index in range(4):
        segment("Elephant | trunk segment %d" % index, points[index], points[index + 1], 0.18 - index * 0.025, 0.155 - index * 0.025, m["skin_light"], ctx, trunk)
    tail = rig(ctx, "Elephant | tail", (0, 1.20, 1.55), "tail", body)
    segment("Elephant | tail", (0, 1.18, 1.55), (0, 1.52, 0.72), 0.045, 0.022, m["skin"], ctx, tail)


def build_phoenix(ctx):
    palette(ctx, {
        "gold": ((0.95, 0.48, 0.055), 0.32, 0.28),
        "red": ((0.65, 0.055, 0.025), 0.18, 0.36),
        "cream": ((0.95, 0.80, 0.36), 0.15, 0.38),
        "fire": ((1.0, 0.20, 0.015), 0.10, 0.25),
        "iris": ((0.20, 0.85, 1.0), 0.1, 0.2),
    })
    m, root = ctx["m"], ctx["root"]
    m["fire"] = base.emission_material("Phoenix | emissive flame feathers", (1.0, 0.16, 0.015), 2.2)
    body = rig(ctx, "Phoenix | body", (0, 0, 1.50), "body", root)
    sphere("Phoenix | body", (0, 0, 1.55), (0.46, 0.62, 0.70), m["gold"], ctx, body, 40, 20)
    sphere("Phoenix | flame breast", (0, -0.46, 1.52), (0.30, 0.16, 0.48), m["fire"], ctx, body, 32, 16)
    head = rig(ctx, "Phoenix | head", (0, -0.40, 2.22), "head", body)
    sphere("Phoenix | head", (0, -0.45, 2.34), (0.35, 0.36, 0.36), m["cream"], ctx, head, 32, 16)
    eyes(ctx, head, [(-0.18, -0.75, 2.42), (0.18, -0.75, 2.42)], 0.52)
    cone("Phoenix | beak", (0, -0.88, 2.28), 0.12, 0.0, 0.36, m["gold"], ctx, head, (PI / 2, 0, 0))
    for index in range(-2, 3):
        feather("Phoenix | crest %d" % index, (index * 0.07, -0.35, 2.60), (index * 0.18, -0.22, 3.20 + (2 - abs(index)) * 0.12), 0.11, m["fire"] if index % 2 else m["gold"], ctx, head, (0, -1, 0))
    for side in (-1, 1):
        wing = rig(ctx, "Phoenix | wing %d" % side, (side * 0.34, 0, 1.88), "wing_fore", body, side)
        for index in range(7):
            start = (side * 0.30, -0.10 + index * 0.07, 1.92 - index * 0.05)
            end = (side * (0.95 + index * 0.13), 0.10 + index * 0.10, 1.55 - index * 0.14)
            feather("Phoenix | primary feather %d.%d" % (side, index), start, end, 0.16, m["fire"] if index % 3 == 0 else m["gold"] if index % 2 else m["red"], ctx, wing)
        for index in range(4):
            feather("Phoenix | covert feather %d.%d" % (side, index), (side * 0.28, -0.22, 1.95 - index * 0.13), (side * (0.70 + index * 0.10), -0.30, 1.55 - index * 0.12), 0.14, m["cream"], ctx, wing)
        leg(ctx, body, "Phoenix | leg %d" % side, (side * 0.20, 0.02, 0.98), (side * 0.23, -0.04, 0.62), (side * 0.24, -0.12, 0.34), 0.045, m["gold"], side, 0)
        for toe in (-1, 0, 1):
            segment("Phoenix | talon %d.%d" % (side, toe), (side * 0.24, -0.12, 0.35), (side * 0.24 + toe * 0.10, -0.42, 0.30), 0.025, 0.006, m["ivory"], ctx, body)
    tail = rig(ctx, "Phoenix | flame tail", (0, 0.42, 1.18), "tail", body)
    for index in range(-3, 4):
        feather("Phoenix | tail plume %d" % index, (0, 0.38, 1.25), (index * 0.20, 1.75 + abs(index) * 0.08, 0.48 + (3 - abs(index)) * 0.20), 0.15, m["fire"] if index % 2 else m["gold"], ctx, tail, (0, 0, 1))


BUILDERS = {
    "owl": build_owl,
    "scorpion": build_scorpion,
    "crocodile": build_crocodile,
    "fox": build_fox,
    "rhino": build_rhino,
    "elephant": build_elephant,
    "phoenix": build_phoenix,
}


_original_animation_offset = base.animation_offset


def animation_offset(model, clip, obj, t):
    loc, rot, scale = _original_animation_offset(model, clip, obj, t)
    if model not in MODELS:
        return loc, rot, scale
    role = obj.get("role", "")
    side = int(obj.get("side", 0))
    pulse = math.sin(PI * t) ** 2
    wave = math.sin(TAU * t)
    if clip == 1 and role == "root":
        loc.z += 0.10 * pulse
    if clip != 3:
        return loc, rot, scale
    if model == "owl":
        if role == "head":
            rot.z += 0.85 * math.sin(TAU * t) * pulse
        elif role == "wing":
            rot.y += -side * 0.42 * pulse
    elif model == "scorpion":
        if role == "tail":
            rot.x -= 0.42 * pulse
            rot.z += 0.18 * wave * pulse
        elif role == "fore_upper":
            rot.z += side * 0.38 * pulse
    elif model == "crocodile":
        if role == "jaw":
            rot.x += 0.48 * pulse
        elif role == "tail":
            rot.z += 0.32 * wave * pulse
    elif model == "fox":
        if role == "root":
            loc.y -= 0.52 * pulse
            loc.z += 0.16 * pulse
        elif role == "tail":
            rot.z += 0.38 * wave * pulse
    elif model == "rhino":
        if role == "root":
            loc.y -= 0.68 * pulse
        elif role == "head":
            rot.x -= 0.20 * pulse
    elif model == "elephant":
        if role == "trunk":
            rot.x -= 0.85 * pulse
        elif role == "wing":
            rot.y += -side * 0.32 * pulse
    elif model == "phoenix":
        if role == "root":
            loc.z += 0.72 * pulse
        elif role in ("wing", "wing_fore"):
            rot.y += -side * (0.70 * math.sin(4 * PI * t) + 0.20 * pulse)
        elif role == "tail":
            rot.x += 0.18 * wave * pulse
    return loc, rot, scale


base.animation_offset = animation_offset


def build_stage(ctx):
    scene = bpy.context.scene
    m = ctx["m"]
    base.cube("Stage | endless forest floor", (0, 0, -0.25), (200, 200, 0.12), m["floor"], ctx["stage_coll"], bevel_width=0)
    world = bpy.data.worlds.new("World | class hero studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.012, 0.025, 0.032, 1)
    world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.34
    scene.world = world
    coll = ctx["light_coll"]
    base.area_light("Light | warm key", (4.5, -6.0, 7.0), 1150, (1.0, 0.82, 0.60), 4.0, (0, 0, 1.5), coll)
    base.area_light("Light | cool fill", (-4.0, -2.5, 5.0), 850, (0.43, 0.68, 1.0), 3.5, (0, 0, 1.5), coll)
    base.area_light("Light | jungle rim", (2.5, 4.0, 6.0), 1250, (0.36, 0.82, 0.52), 3.0, (0, 0.4, 1.8), coll)
    base.area_light("Light | overhead", (0, 0.5, 8.0), 550, (1.0, 0.94, 0.80), 3.0, (0, 0, 1.2), coll)
    configs = {
        "owl": ((5.0, -8.5, 4.0), (0, 0.0, 1.55), 62, (3.4, -5.0, 3.2), (0, -0.45, 2.15), 68),
        "scorpion": ((5.0, -8.5, 3.8), (0, 0.15, 1.40), 58, (3.5, -5.0, 3.0), (0, -0.65, 1.35), 66),
        "crocodile": ((5.5, -10.0, 4.0), (0, 0.45, 1.05), 55, (3.5, -5.5, 2.8), (0, -1.0, 1.15), 66),
        "fox": ((5.0, -9.0, 4.0), (0, 0.35, 1.45), 58, (3.4, -5.2, 3.2), (0, -0.75, 1.85), 66),
        "rhino": ((5.0, -8.5, 3.8), (0, -0.25, 1.30), 60, (3.5, -5.0, 3.0), (0, -1.0, 1.45), 66),
        "elephant": ((5.0, -9.0, 4.0), (0, 0.0, 1.45), 58, (3.5, -5.2, 3.2), (0, -0.85, 1.75), 66),
        "phoenix": ((5.0, -10.0, 4.8), (0, 0.30, 1.65), 55, (3.5, -5.5, 3.5), (0, -0.45, 2.10), 66),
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
    scene.cycles.max_bounces = 6
    scene.render.resolution_x = max(64, args.resolution)
    scene.render.resolution_y = max(64, args.resolution)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 120
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.render.filepath = os.path.join(os.path.abspath(args.output_dir), STEMS[ctx["model"]] + "_preview.png")


def embed_readme(ctx):
    model = ctx["model"]
    text = bpy.data.texts.new("READ ME | " + model.upper())
    text.write("\n".join([
        "JUNGLE CHESS / " + model.upper(),
        "",
        DESCRIPTIONS[model],
        "Editable procedural geometry and PBR materials; no external assets.",
        "Board mirrors and shields are intentionally represented by directional SVG icons in the game, not modelled on this hero.",
        "Two cameras: full body hero and anatomy/material detail.",
        "",
        "Select CTRL | Animation clip and edit custom property clip:",
        "0 = Idle | 1 = Victory | 2 = Defeat | 3 = Special",
        "Play frames 1-120 at 24 fps. Four named Actions and NLA tracks are preserved.",
        "Simple NLA mute drivers do not require Python auto-run.",
    ]))


def produce(model, args):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = model.upper() + " | JUNGLE CHESS"
    ctx = base.new_context(model)
    # The builder installs shared and class-specific materials before any
    # geometry is created; the shared pedestal then reuses the same palette.
    BUILDERS[model](ctx)
    base.build_pedestal(ctx)
    build_stage(ctx)
    configure_render(ctx, args)
    frame = max(1, min(120, args.frame))
    actions = base.build_animation(ctx, base.DEFAULT_CLIPS[model], frame)
    embed_readme(ctx)
    scene.frame_set(frame)
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action="DESELECT")
    ctx["controller"].select_set(True)
    bpy.context.view_layer.objects.active = ctx["controller"]
    assert len(actions) == 4
    assert all(len(obj.animation_data.nla_tracks) == 4 for obj in ctx["rigs"])
    assert len([obj for obj in scene.objects if obj.type == "CAMERA"]) == 2
    assert len([obj for obj in scene.objects if obj.type == "MESH"]) >= 40
    assert not [image for image in bpy.data.images if image.source == "FILE" and image.filepath]
    stem = STEMS[model]
    blend_path = os.path.join(os.path.abspath(args.output_dir), stem + ".blend")
    if not args.no_save:
        bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
        print("SAVED_BLEND", blend_path, flush=True)
    if not args.no_render:
        bpy.ops.render.render(write_still=True)
        print("SAVED_PREVIEW", scene.render.filepath, flush=True)
    info = {
        "model": model,
        "blend": blend_path,
        "preview": scene.render.filepath,
        "objects": len(scene.objects),
        "meshes": len([obj for obj in scene.objects if obj.type == "MESH"]),
        "rigs": len(ctx["rigs"]),
        "actions": len(actions),
        "cameras": 2,
        "blendBytes": os.path.getsize(blend_path) if os.path.exists(blend_path) else 0,
        "previewBytes": os.path.getsize(scene.render.filepath) if os.path.exists(scene.render.filepath) else 0,
    }
    print("MODEL_INFO " + json.dumps(info), flush=True)


def main():
    args = parse_args()
    os.makedirs(os.path.abspath(args.output_dir), exist_ok=True)
    for model in args.models:
        produce(model, args)
    print("DONE", ",".join(args.models), flush=True)


if __name__ == "__main__":
    main()
