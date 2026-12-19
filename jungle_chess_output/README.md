# Jungle Chess — four procedural Blender characters

Four editable, full-body chess characters with the same detailed jungle pedestal. Every model includes procedural PBR materials, studio lighting, two cameras, a rigid-part rig and four switchable animation clips.

## Files

| Character | Blender scene | Rendered preview | Signature feature |
|---|---|---|---|
| Praying mantis — king analogue | [mantis_king.blend](mantis_king.blend) | [PNG](mantis_king_preview.png) | Royal crest, raptorial legs, victory salute and defeat head sway |
| Honey badger — second character skin | [honeybadger_mirror.blend](honeybadger_mirror.blend) | [PNG](honeybadger_mirror_preview.png) | Seated pose and large articulated mirror backpack |
| Giant butterfly | [butterfly_mirror_wings.blend](butterfly_mirror_wings.blend) | [PNG](butterfly_mirror_wings_preview.png) | Four broad mirror wings with metal veins and colored facets |
| Turtle | [turtle_cracked_belly.blend](turtle_cracked_belly.blend) | [PNG](turtle_cracked_belly_preview.png) | Front-leg support, raised hind legs and branching belly cracks |

The turtle intentionally follows the requested literal pose: it supports itself on its front legs, its hind legs are raised, and the cracked plastron faces the camera.

## Shared pedestal

All four scenes use the same deterministic pedestal geometry: bark foundation, buttress roots, three cut stumps with growth rings, climbing lianas, ferns, broad tropical leaves, moss, mushrooms, stones, fireflies and a brass plaque. The pedestal contains 378 objects and is generated with the same seed in every file.

## Animation clips

Open a `.blend`, select **`CTRL | Animation clip`** in collection **00 | CONTROLS AND RIGS**, and change its integer custom property **`clip`**:

| `clip` | Shared name | Mantis | Honey badger | Butterfly | Turtle |
|---:|---|---|---|---|---|
| 0 | Idle | Breathing and antenna motion | Breathing and tail motion | Slow wing motion | Breathing and head scan |
| 1 | Victory | Raptorial legs raised in salute | Raised forepaws / challenge | Wing flourish and small hover | Head high and hind-leg flourish |
| 2 | Defeat | Slump and praying-head sway | Slump and mirror sway | Drooping wings | Shell and head sway |
| 3 | Special | Two-strike attack | Swiveling mirror flash | Fast flight and wing beats | Retracted-head shell guard |

Play **frames 1–120 at 24 fps**. Frame 121 duplicates frame 1 for a clean loop. Each clip is preserved as a named fake-user Action with slots for the individual rig objects. NLA strip mute drivers use simple expressions; Python auto-run, handlers and add-ons are not required. If changing the property through a script rather than the UI, update the dependency graph twice.

Each file also contains:

- `Camera | full body hero`
- `Camera | anatomy and material detail`
- An embedded `READ ME` text block with the same controller instructions

## Regenerate

From the repository root, with Blender 4.5+ on `PATH`:

```bash
blender --background --python blender_jungle_chess.py -- \
  --models all --output-dir jungle_chess_output --samples 64 --resolution 1000 --frame 61
```

Generate only one character:

```bash
blender --background --python blender_jungle_chess.py -- \
  --models mantis --output-dir jungle_chess_output --samples 64 --resolution 1000
```

Other options: `--clip 0..3`, `--no-render`, and `--no-save`. The script is self-contained and needs no external models, textures, fonts, add-ons or downloads. It replaces the current Blender scene.

## Verification

The scenes and previews were generated with `bpy 4.5.18` using headless Cycles CPU rendering in the sandbox. All 16 clips were reloaded and checked for unique poses, valid drivers, working controller switching and camera containment. Pedestal geometry signatures were compared across the four files. Native Blender GUI and hardware-GPU rendering were not tested in the sandbox.
