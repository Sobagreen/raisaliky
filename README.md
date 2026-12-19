# Khet — Jungle Protocol

Main browser game in this repository: a playable **Khet 2.0 / laser chess** implementation with the Classic 10×8 setup, three additional hero classes, animated laser traces, local two-player mode, and a threat-aware AI bot. The previous Raisaliky Match‑3 application is preserved in [`archive/raisaliky-match3/`](archive/raisaliky-match3/).

## Run

```bash
npm install
npm run dev -- --port 5173
```

Open the Vite URL. The root page is Khet; the archive is available at `/archive/raisaliky-match3/` and through the in-game link.

```bash
npm test                 # rules + AI tests
npm run build            # production build, including the archive
npm run preview -- --port 4173
```

The Vite development and preview servers bind to `0.0.0.0` and allow Arena `.e2b.app` preview hosts.

## Khet rules implemented

- Classic Khet 2.0 arrangement: 13 pieces per side including the Sphinx; silver moves first.
- One action per turn: move one square in any of eight directions **or** rotate 90°. The laser then fires automatically; there is no pre-move laser preview.
- Pyramid reflection/vulnerability, double-sided indestructible Scarab, frontal Anubis immunity, stationary rotatable Sphinx, and Pharaoh loss on any hit—including friendly fire.
- Scarab swaps with an adjacent Pyramid or Anubis of either color, without rotating either piece. Both restricted-zone checks are applied to a swap.
- Silver Ankh and red Eye of Horus restricted squares.
- Threefold repetition can be claimed by the player to move. The position key includes orientations, classes, cooldowns, temporary mirrors, and the player to move.
- A cyclic laser is stopped by a safety loop detector rather than hanging the browser.

This is a fan implementation, not an official ThinkFun/Innovention product. Online multiplayer and the Eye of Horus/Tower of Kadesh expansions are not included.

## Hero classes

Cooldowns are measured in **that player's own turns**. All three are ready on the first turn; after use, the cooldown starts decreasing at the beginning of that player's subsequent turns.

| Class | Ability | Cost | Cooldown |
|---|---|---|---:|
| **Mantis / Богомол** | Arm the next laser before a normal action. It destroys vulnerable pieces and continues through them. A frontal Anubis, Sphinx, or Pharaoh still stops it. | Free arming + normal action | 5 |
| **Honey badger / Медоед** | Deploy an echo mirror on any empty legal square. It reflects every incoming laser by 90°, then removes itself immediately after that reflection. | Replaces normal action | 7 |
| **Butterfly / Бабочка** | Fly exactly two squares orthogonally or diagonally. The midpoint may be occupied; the destination must be empty and legal. | Replaces normal action | 6 |

The third ability was designed for this project. Echo mirrors cannot move, rotate, or be swapped by a Scarab. Multiple echo mirrors may exist if an earlier one has not yet been hit.

## Controls

- Click/tap your piece, then a highlighted destination.
- Use **↺ / ↻** for rotation; `L` / `R` are keyboard alternatives.
- Select the Sphinx to rotate its inward firing direction.
- The class panel arms Mantis, enters Badger deployment mode, or enters Butterfly flight mode.
- `H` — rules, `N` — new game, `M` — music, `S` — sound effects, `Esc` — cancel/close.
- Arrow keys move focus around the board; Enter activates a focused cell.
- **Новая партия** chooses local hotseat or AI, the human side, and both classes.

## AI engine

`src/khet/ai.js` is independent of the DOM and runs in `src/khet/ai.worker.js` during browser play.

- Iterative deepening up to **4 plies** (two actions per side), with the completed depth shown in the UI.
- Alpha–beta pruning, transposition table, stable move ordering, and a full tactical sweep of root actions.
- Deeper nodes use threat-aware candidate prioritization; this is selective search, not an exhaustive proof of every branch.
- Evaluation includes material, mobility, Pharaoh safety, normal and piercing laser traces for both sides, developing beam proximity threats, and friendly-fire penalties.
- Immediate wins are prioritized and immediate self-losses are removed when a safe alternative exists.
- The worker has a 3.5-second iterative budget; a completed shallower iteration is used if the budget expires.

## Blender heroes and other assets

The four original deliverables remain in [`jungle_chess_output/`](jungle_chess_output/) and are connected to the UI through `src/khet/assets.js`.

| Hero | Scene | Preview |
|---|---|---|
| Mantis | [mantis_king.blend](jungle_chess_output/mantis_king.blend) | [PNG](jungle_chess_output/mantis_king_preview.png) |
| Honey badger | [honeybadger_mirror.blend](jungle_chess_output/honeybadger_mirror.blend) | [PNG](jungle_chess_output/honeybadger_mirror_preview.png) |
| Butterfly | [butterfly_mirror_wings.blend](jungle_chess_output/butterfly_mirror_wings.blend) | [PNG](jungle_chess_output/butterfly_mirror_wings_preview.png) |
| Turtle | [turtle_cracked_belly.blend](jungle_chess_output/turtle_cracked_belly.blend) | [PNG](jungle_chess_output/turtle_cracked_belly_preview.png) |

The **Модели** dialog offers every `.blend`, PNG, and the shared [`blender_jungle_chess.py`](blender_jungle_chess.py) generator. Browser pieces use the real rendered PNGs; the browser does **not** claim to execute Blender rigs. Each downloadable scene retains its four Actions, NLA controllers, two cameras, and identical 378-object jungle pedestal. See the [asset guide](jungle_chess_output/README.md) for `CTRL | Animation clip` → `clip` = 0…3 and regeneration commands.

## Music and sound

`src/khet/audio.js` synthesizes an original generative jungle score with WebAudio: minor pads, plucked melodies, bass, hand drums, shakers, filtered noise, and bird-like chirps. It also synthesizes selection, movement, rotation, deployment, flight, piercing/normal laser, impact, victory, and defeat effects. There are no external audio requests or sampled melodies. Audio starts after a user gesture because of browser autoplay policy; music and effects have separate toggles.

The same synthesis approach can be adapted to chiptune, lo-fi, orchestral-style themes, menu loops, or short stingers. Spoken voiceover is separate from music and is not singing.

## Project layout

- `index.html`, `src/main.js`, `src/style.css` — main game and responsive UI.
- `src/khet/engine.js` — pure rules, laser tracing, classes, notation, position keys.
- `src/khet/ai.js`, `src/khet/ai.worker.js` — search and evaluation.
- `src/khet/audio.js` — procedural music and effects.
- `src/khet/assets.js` — bundled model/preview/download URLs.
- `tests/` — Node test suites for rules and AI.
- `archive/raisaliky-match3/` — previous Match‑3 source and images, still buildable.
- `jungle_chess_output/`, `blender_jungle_chess.py` — original Blender deliverables.

## Verification

- `npm test`: 24 passing tests covering setup, portrait mapping, movement, zones, swaps, all piece interactions, piercing, echo mirrors, flight, cooldown recovery, friendly fire, position keys, AI tactics, and evaluation.
- `npm run build`: production build succeeds for Khet and the archived Match‑3.
- Headless Chromium smoke checks covered 80 cells/26 pieces, a human move, an AI worker response, all three class abilities through the UI, the archive, and production rendering without console errors or warnings.
- Browser asset checks downloaded all four `.blend` files and verified their byte sizes and `BLENDER-v405` headers. All four piece-portrait mappings loaded their intended 1000×1000 renders.
- WebAudio checks verified the separate music/effects toggles, a `running` audio context, and scheduled music/SFX nodes. Responsive checks passed at 390px and 320px without horizontal overflow; the model-download dialog remains accessible on mobile.

## Rules references

- [Khet game overview and piece rules](https://en.wikipedia.org/wiki/Khet_(game))
- [Khet rules and starting configurations](https://www.ultraboardgames.com/khet-the-laser-game/game-rules.php)
- [Classic setup reference used for coordinate verification](https://github.com/jhidding/haskhet/blob/master/src/Game.hs)
- [Khet 2.0 rules overview](https://officialgamerules.org/game-rules/khet-rules/)
