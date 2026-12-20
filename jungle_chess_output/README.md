# Jungle Chess — eleven procedural Blender heroes

Eleven editable, full-body characters on a shared jungle pedestal. Every scene contains procedural PBR materials, studio lighting, two cameras, rigid-part rigs and four switchable animation clips. The game uses these renders as class/portrait artwork; board optics remain directionally accurate SVG diagrams rather than textures baked onto the animals.

## Files

| Character | Blender scene | Rendered preview | Role / signature feature |
|---|---|---|---|
| Praying mantis | [mantis_king.blend](mantis_king.blend) | [PNG](mantis_king_preview.png) | Mantis class; royal crest and raptorial legs |
| Honey badger | [honeybadger_mirror.blend](honeybadger_mirror.blend) | [PNG](honeybadger_mirror_preview.png) | Badger class; seated pose and articulated mirror backpack |
| Giant butterfly | [butterfly_mirror_wings.blend](butterfly_mirror_wings.blend) | [PNG](butterfly_mirror_wings_preview.png) | Butterfly class; broad mirror wings with metal veins |
| Turtle | [turtle_cracked_belly.blend](turtle_cracked_belly.blend) | [PNG](turtle_cracked_belly_preview.png) | Anubis portrait; raised hind legs and branching belly cracks |
| Owl | [owl_nightwing.blend](owl_nightwing.blend) | [PNG](owl_nightwing_preview.png) | Owl class; facial discs, ear tufts and expressive head rig |
| Scorpion | [scorpion_cinder_tail.blend](scorpion_cinder_tail.blend) | [PNG](scorpion_cinder_tail_preview.png) | Scorpion class; eight legs, pincers and raised stinger |
| Crocodile | [crocodile_jade_guard.blend](crocodile_jade_guard.blend) | [PNG](crocodile_jade_guard_preview.png) | Crocodile class; long snout, articulated jaw and dorsal scutes |
| Fox | [fox_ember_step.blend](fox_ember_step.blend) | [PNG](fox_ember_step_preview.png) | Fox class; pointed ears and bright brush tail |
| Rhino | [rhino_iron_horn.blend](rhino_iron_horn.blend) | [PNG](rhino_iron_horn_preview.png) | Rhino class; heavy armor, two horns and charging pose |
| Elephant | [elephant_moss_trunk.blend](elephant_moss_trunk.blend) | [PNG](elephant_moss_trunk_preview.png) | Elephant class; broad ears, curved trunk and ivory tusks |
| Phoenix | [phoenix_sunplume.blend](phoenix_sunplume.blend) | [PNG](phoenix_sunplume_preview.png) | Phoenix class; emissive crest and layered wing/tail feathers |

The turtle intentionally supports itself on its front legs with its hind legs raised and cracked plastron facing the camera.

## Shared pedestal and animation

All scenes use the deterministic pedestal generator: bark foundation, buttress roots, cut stumps with growth rings, climbing lianas, ferns, tropical leaves, moss, mushrooms, stones, fireflies and a brass plaque.

Open a `.blend`, select **`CTRL | Animation clip`** in collection **00 | CONTROLS AND RIGS**, and change its integer custom property **`clip`**:

| `clip` | Clip | Motion |
|---:|---|---|
| 0 | Idle | Breathing and small role-specific movements |
| 1 | Victory | Raised posture and a class-specific salute/flourish |
| 2 | Defeat | Slump and role-specific head/body sway |
| 3 | Special | Owl head/wings, Scorpion tail/pincers, Crocodile jaw/tail, Fox leap/tail, Rhino charge, Elephant trunk/ears, or Phoenix flight/wings |

Play **frames 1–120 at 24 fps**. Frame 121 duplicates frame 1 for a clean loop. Each clip is preserved as a named fake-user Action with slots for individual rig objects. NLA strip mute drivers use simple expressions; Python auto-run, handlers and add-ons are not required. If changing the property through a script rather than the UI, update the dependency graph twice.

Each file also contains `Camera | full body hero`, `Camera | anatomy and material detail`, and an embedded `READ ME` text block.

## Regenerate

Run from the repository root with Blender 4.5+ on `PATH`. Keep `blender_class_heroes.py` and `blender_jungle_chess.py` together: the seven-class generator imports shared geometry, materials, pedestal and animation helpers from the base generator.

Original four scenes:

```bash
blender --background --python blender_jungle_chess.py -- \
  --models all --output-dir jungle_chess_output --samples 64 --resolution 1000 --frame 61
```

Seven additional class heroes:

```bash
blender --background --python blender_class_heroes.py -- \
  --models all --output-dir jungle_chess_output --samples 64 --resolution 1000 --frame 61
```

Generate one character by replacing `all` with its model key (`mantis`, `honeybadger`, `butterfly`, `turtle`, `owl`, `scorpion`, `crocodile`, `fox`, `rhino`, `elephant`, or `phoenix`). Other options include `--clip 0..3` for the base generator, `--no-render`, and `--no-save`. The scripts need no external models, textures, fonts, add-ons or downloads and replace the current Blender scene.

The seven-class generator saves with Blender's `compress=True` option. Blender 4.5+ opens these files normally; their raw bytes begin with a Zstandard frame header rather than the uncompressed ASCII `BLENDER` header.

## Verification

Generated and checked with `bpy 4.5.18` using headless Cycles CPU rendering:

- All 11 scenes were reopened successfully and checked for meshes, two cameras, four Actions, four-track NLA rigs, the clip controller, frames 1–120, embedded documentation and absence of external image dependencies.
- The original four scenes previously passed pose-uniqueness, driver, controller-switching and camera-containment checks for all 16 clips.
- The seven additional scenes passed the same pose/driver/camera checks for all 28 clips at frames 1, 31, 61, 91 and 120; their pedestal geometry signatures are identical.
- Browser production checks load every PNG and download the native scenes. Puzzle and rules certification is separate from these visual-asset checks.

Native Blender GUI and hardware-GPU rendering were not tested in the sandbox.
