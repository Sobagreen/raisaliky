# Khet — Jungle Protocol

Main browser game in this repository: a playable **Khet 2.0 / laser chess** implementation with the Classic 10×8 setup, **ten hero classes**, animated laser traces, local two-player mode, a threat-aware AI bot, **graphical and CLI headless bot-vs-bot tournaments**, and a standalone **classic puzzle lab**. The previous Raisaliky Match‑3 application is preserved in [`archive/raisaliky-match3/`](archive/raisaliky-match3/).

## Run

```bash
npm install
npm run dev -- --port 5173
```

Open the Vite URL. The root page is Khet; the graphical tournament is at `/tournament.html` and the puzzle lab is at `/puzzles.html`; both are linked from the main menu. The archive is available at `/archive/raisaliky-match3/` and through the in-game link.

```bash
npm test                 # rules, classes, AI, puzzles, simulation and tournament/ZIP tests
npm run test:tournament  # matchup generation, progress, side alternation and ZIP exports
npm run test:puzzles     # authored lines, exact reflections and independent forced-mate replay
npm run build            # production build, including puzzles, tournament, workers and archive
npm run preview -- --port 4173
npm run simulate -- --help
```

The Vite development and preview servers bind to `0.0.0.0` and allow Arena `.e2b.app` preview hosts.

## Interactive 3D board

The main game and Puzzle Lab use interactive Three.js boards. Click a figure or highlighted cell to play, drag to orbit, zoom, and choose a camera preset; the main-game ability control is overlaid on the board. Cyan mirror facets and edge markers indicate reflective faces, red markers indicate vulnerable faces, and gold indicates the Anubis shield. Figure colours follow the player's hero class (including green Mantis and red Phoenix); light and amber base rings distinguish the sides in mirror matches. Animated GLB Pharaohs use the selected heroes; the other figures are procedural. The laser follows the authoritative engine path. WebGL is required.

The 11 browser assets are in `public/models/`. `scripts/export-hero-glb.py` rebuilds one from a native Blender scene by baking its multi-object NLA clips without saving changes to the `.blend`; run it using Blender's Python environment with the scene stem after `--`. Clips are sampled every five frames and grouped as Idle, Victory, Defeat and Special. Full native scenes and downloads retain their original animation data.

## Khet rules implemented

- Classic Khet 2.0 arrangement: 13 pieces per side including the Sphinx; silver moves first.
- One action per turn: move one square in any of eight directions **or** rotate 90°. The laser then fires automatically; there is no pre-move laser preview.
- Pyramid reflection/vulnerability, double-sided indestructible Scarab, frontal Anubis immunity, stationary rotatable Sphinx, and Pharaoh loss on any unshielded hit—including friendly fire.
- Project house rule: a Scarab swaps only with an adjacent **friendly** Pyramid or Anubis, without rotating either piece. Mixed-owner swaps are rejected; both restricted-zone checks are applied.
- Silver Ankh and red Eye of Horus restricted squares.
- Threefold repetition can be claimed by the player to move in the UI. The position key includes orientations, classes, cooldowns, stun/shield statuses, temporary mirrors, graveyard order, and the player to move.
- A cyclic laser is stopped by a safety loop detector rather than hanging the browser.

This is a fan implementation, not an official ThinkFun/Innovention product. Online multiplayer and the Eye of Horus/Tower of Kadesh expansions are not included.

## Classic puzzle lab

Open **`/puzzles.html`** or choose **ЗАДАЧИ** in the main menu. The lab contains **33 authored studies across seven categories** (five in each of the original six, plus three independently certified mate-in-four studies). Every study includes Russian goals, three staged hints, notation, step explanations and an idea/spoiler section. Only classic moves, 90° rotations, friendly Scarab swaps and the mandatory laser are allowed: class abilities, piercing shots, cooldowns, temporary mirrors, status effects and mixed-owner swaps are excluded.

| Category | Count | Certified goal |
|---|---:|---|
| Forced mate | 5 | Exact mate in three Silver actions; every legal Red defense is considered and mate in two is refuted. |
| Sacrifice | 5 | A real own-piece laser loss on the first action, followed by an exact forced mate in three. |
| Reflection | 5 | One unique immediate winning action with an exact **5 or 6 reflections** and a verified complete laser path. |
| Defense | 5 | Initially threatened, then exactly one safe action that leaves Red without an immediate win; mate is not required. |
| Double threat | 5 | The root creates at least two immediate threats; every Red defense still allows an immediate Silver win, forcing mate in two. |
| Classic mechanism | 5 | Forced mate in two or three demonstrating friendly swaps, frontal Anubis absorption, Sphinx tempo or restricted zones. |
| Master | 3 | Exact mate in four Silver actions; shorter forced mates are refuted and every legal defense is considered. |

The 23 forced claims are checked by an independent engine-only AND/OR replay, including exact minimal depth and shorter-depth refutation—not merely by agreement with the solver's principal variation. Reflection roots, defense uniqueness, sacrifices, double threats and illegal actions are also enumerated directly through `getBaseActions` + `applyAction`.

The UI provides category filters, legal-target highlighting, one-ply undo/reset, manual control of both sides, step-through and pausable author-line playback, copyable notation, laser outcomes and local progress. Playback does **not** award solved credit. In solo play the player enters both sides; solving a particular line is not itself a proof against every defense, which is checked separately by the solver and tests. The 3D puzzle board uses the same optical markers and renderer as the main game, while retaining classic rules without class abilities.

The compositions live in `src/khet/puzzles.js`; the classic adapter and AND/OR search are in `src/khet/puzzle-engine.js`, with browser analysis in `src/khet/puzzle.worker.js`. A node-limit interruption is reported as **unknown**, never as a proven win or loss. On desktop the 33-study library scrolls inside its panel; on mobile it becomes a horizontal card strip so the board remains reachable.

## Hero classes

Cooldowns are measured in **that player's own turns**. After use, the cooldown starts decreasing at the beginning of that player's subsequent turns. Unless noted otherwise, an ability replaces the normal action and is followed by the mandatory laser shot.

| Class | Ability | Cooldown | Model |
|---|---|---:|---|
| **Mantis / Богомол** | Arm the next laser before a normal action. It destroys vulnerable pieces and continues through them; a frontal Anubis, Sphinx, shielded Pharaoh, or Pharaoh stops it. | 5 | Dedicated mantis |
| **Honey badger / Медоед** | Deploy an echo mirror on an empty legal square. It reflects one incoming laser by 90°, then removes itself. | 7 | Dedicated badger |
| **Butterfly / Бабочка** | Fly exactly two squares orthogonally or diagonally over an occupied midpoint; the destination must be empty and legal. | 6 | Dedicated butterfly |
| **Owl / Сова** | Reverse any own non-Sphinx piece by **180°** at any distance, then fire. Ordinary 90° rotations remain available to every class. | 4 | Dedicated owl |
| **Scorpion / Скорпион** | Sting an adjacent enemy non-Sphinx/non-echo. It cannot move, rotate, or swap during its next turn; its laser properties still work. | 5 | Dedicated scorpion |
| **Crocodile / Крокодил** | Shield your Pharaoh. The shield absorbs one laser of either color instead of a loss, then disappears. It persists until hit and cannot be stacked. | 7 | Dedicated crocodile |
| **Fox / Лиса** | Move one empty square orthogonally and automatically face the movement direction. No diagonal feint. | 5 | Dedicated fox |
| **Rhino / Носорог** | Charge an adjacent enemy Pyramid or Anubis, destroy it, and occupy its square when that square is legal for you. | 6 | Dedicated rhino |
| **Elephant / Слон** | Push an adjacent enemy non-Sphinx/non-echo one square farther along the same line. The destination must be empty and legal for the target's owner; you stay put. | 5 | Dedicated elephant |
| **Phoenix / Феникс** | Revive your latest destroyed non-Pharaoh/non-Sphinx piece on an empty legal square with its previous facing. Loss order matters. | 8 | Dedicated phoenix |

Every class now has its **own native `.blend` scene and real PNG render**. The former colour-coded test substitutes and `ТЕСТ` labels have been removed. A class portrait is also used for that side's Pharaoh; other piece types retain their intrinsic portrait roles, while optical faces are drawn separately as SVG diagrams.

## Controls

- Click/tap your piece, then a highlighted destination.
- Use **↺ / ↻** for rotation; `L` / `R` are keyboard alternatives. In Owl targeting mode the right control becomes **180°**.
- Select the Sphinx to rotate its inward firing direction.
- The class panel arms Mantis or enters the current class's targeting mode. Global abilities (Badger, Crocodile, Phoenix) highlight targets immediately; other abilities first require an origin piece.
- `H` — rules, `N` — new game, `M` — music, `S` — sound effects, `Esc` — cancel/close.
- Arrow keys move focus around the board; Enter activates a focused cell.
- **Новая партия** chooses local hotseat or AI, the human side, and both classes.

## AI engine

`src/khet/ai.js` is independent of the DOM and runs in `src/khet/ai.worker.js` during browser play.

- Iterative deepening up to **4 plies** in the browser (two actions per side), with the completed depth shown in the UI.
- Alpha–beta pruning, transposition table, stable move ordering, and a full tactical sweep of root actions.
- Deeper nodes use threat-aware candidate prioritization; this is selective search, not an exhaustive proof of every branch.
- Evaluation includes material, mobility, Pharaoh safety, normal and piercing laser traces for both sides, developing beam proximity threats, friendly-fire penalties, stun, shields, and Phoenix graveyard potential.
- Immediate wins are prioritized and immediate self-losses are removed when a safe alternative exists. A Crocodile shield is evaluated as protection, not as a Pharaoh win.
- The worker has a 3.5-second iterative budget; a completed shallower iteration is used if the budget expires.

## Graphical bot-vs-bot tournament

After starting the app once with the commands above, open **`/tournament.html`** or click **ТУРНИР** in the game. No command line is needed to configure, run, stop, or export a tournament.

| Mode | Matchups | Total games |
|---|---:|---:|
| Один матч | 1 chosen pairing | `games` |
| Выбранный класс против всех | 10; the selected class is always player 1 and plays every class, including itself | `10 × games` |
| Все классы против всех | 100 ordered pairings, including mirror matches | `100 × games` |

For **Fox against all ten classes, 100 games per opponent**, choose **Выбранный класс против всех → Лиса**, set **Партий на матч = 100**, and leave **Чередовать стороны** enabled. This creates 10 matches / 1,000 games; Fox remains player 1 while silver/red sides alternate. The full grid at 100 games per pairing creates 10,000 games.

Depth and time can be set independently for player slots 1 and 2. Seed, random opening, root limit, move cap, and side alternation are shared. Runs use the same simulation engine and AI as the CLI in a dedicated browser worker, with live progress and cancellation; the board is not animated. Requested depth is still a maximum, so inspect **depth shortfalls** when using a finite time budget.

After completion, download the aggregate **CSV, JSON, or TXT**, or the full **ZIP**. The ZIP contains one folder per matchup, every `game-XXXX.log/.json`, per-match `summary.txt/.json/.csv` and `games.csv`, plus root `summary.txt/.json` and `all-results.csv`.

Runs above 500 games show a warning and require confirmation. Results and the ZIP are held in browser memory, so very large full-log runs can exhaust memory or take a long time; use the CLI for those series and keep the tournament tab open until the download is ready.

## Headless bot-vs-bot self-play

The simulator uses the **same rules and AI** as the browser, but no DOM, rendering, animation, audio, or worker UI. It runs directly in Node:

```bash
npm run simulate -- \
  --games 20 \
  --p1-class mantis --p1-depth 4 \
  --p2-class owl --p2-depth 3 \
  --time-ms 1000 \
  --seed 42 \
  --out simulations/mantis4-vs-owl3
```

Player classes and depths follow the **player number**, not the color. By default sides alternate: player 1 is silver in odd games and red in even games. Use `--fixed-sides` to keep player 1 silver throughout. This reduces first-player bias when comparing win rates.

### Useful options

| Option | Default | Meaning |
|---|---:|---|
| `--games N` | 2 | Number of games, 1–10000. |
| `--p1-class ID`, `--p2-class ID` | `mantis`, `badger` | Any of the ten class IDs; `--p1 ID` / `--p2 ID` are aliases. |
| `--p1-depth N`, `--p2-depth N` | 2, 2 | Requested maximum search depth in plies, 1–12. |
| `--time-ms N` | 500 | Search budget per AI action. `0` means no time budget. Separate `--p1-time-ms` / `--p2-time-ms` overrides exist. |
| `--root-limit N` | 40 | Root candidate limit after the full tactical sweep. |
| `--seed N` | 20261219 | Reproducible random seed. |
| `--opening N` | 4 | Seeded random **normal-action** opening plies. Terminal opening actions are rejected. Use `0` for no random opening. |
| `--sides alternate\|fixed` | alternate | Side assignment policy; `--alternate-sides` and `--fixed-sides` are aliases. |
| `--max-plies N` | 240 | Draw cap, including opening plies. |
| `--out DIR` | unique `simulations/run-…` | Output directory. A custom directory must be empty if it already exists. |

Run `npm run simulate -- --help` for the complete command reference and exact-depth examples.

### Reproducibility and draws

- The same config and seed produce the same actions and results. Different seeds vary the opening so a series does not merely repeat one deterministic game.
- Random openings use normal moves/rotations only, never class abilities or piercing shots, and cannot directly end the game.
- The simulator automatically records a draw on threefold repetition, at `--max-plies`, or when no legal action exists. Reasons are separated in the summary.
- Requested depth is a maximum. A finite budget can produce a lower **completed depth**. These are counted as `shortfalls`/`aborted`.
- Immediate wins and proven terminal scores can legitimately stop earlier; these are counted separately as `earlyExits`, not as budget failures.
- `--time-ms 0` removes the time budget but does not make selective depth‑4 search instantaneous. Long games and large series can still take minutes.

### Output files

Each run directory contains:

- `game-0001.log`, `game-0002.log`, … — full human-readable logs: config, side assignments, initial/final boards, every action, requested/completed depth, nodes, search time and score, laser path/reflections/hits, cooldowns, stun/shield statuses, graveyard, repetition count, board, and position key after every ply.
- `game-0001.json`, … — the same structured per-game data for custom analysis.
- `summary.txt` — the requested aggregate, including **player 1 wins, player 2 wins, draws, and average game length in plies and turns**.
- `summary.json` — config, aggregate statistics, per-game compact results, depth shortfalls/early exits, side splits, reasons, and timings.
- `summary.csv` — aggregate metrics.
- `games.csv` — one row per game for spreadsheets and win-rate comparisons.

Example summary lines:

```text
Победил игрок номер 1: 12 раз (60%)
Победил игрок номер 2: 6 раз (30%)
Ничьих: 2 (10%)
Средняя длина партии: 84.6 полуходов / 42.3 ходов
```

Generated `simulations/` directories are **gitignored**; logs stay in the project workspace without bloating the PR. For a quick smoke test use depth 1–2 and a small `--max-plies`. Depth‑4 computation dominates runtime; removing rendering helps, but does not eliminate search cost.

### Measured sample (sandbox, 19 December 2026 UTC)

```bash
npm run simulate -- --games 20 --p1-class owl --p1-depth 2 --p2-class scorpion --p2-depth 2 --time-ms 300 --opening 4 --max-plies 160 --seed 42 --out simulations/owl2-vs-scorpion2-sample20
```

- Output: `simulations/owl2-vs-scorpion2-sample20/` — 20 full `.log` files, 20 structured `.json` files, `summary.txt/.json/.csv`, and `games.csv`.
- Wall time including log I/O: **4.17 s**. Player 1 / player 2 / draws: **8 / 3 / 9** (40% / 15% / 45%).
- Average length: **24.8 plies / 12.4 turns**; 11 Pharaoh results and 9 repetition draws.
- Budget depth shortfalls: **0**; proven terminal early exits: **11**. Every export was parsed and checked against its game's ply count; the first six action sequences reproduced an earlier six-game run exactly.
- This is a functional sample, **not statistically significant evidence** that Owl is stronger. Use more seeds/games and identical depths when measuring a balance patch.

A separate compute-bound check (`owl` depth 4 vs `scorpion` depth 4, one game capped at 6 plies, 1000 ms per action) took **4.63 s** and reported **3 budget shortfalls**. Thus headless depth‑2 series can be very fast, while requested depth‑4 play is not guaranteed to be instant.

## Blender heroes and other assets

There are **11 native deliverables** in [`jungle_chess_output/`](jungle_chess_output/): ten class heroes plus the Turtle/Anubis portrait. They are connected to the UI through `src/khet/assets.js`.

| Hero | Scene | Preview |
|---|---|---|
| Mantis | [mantis_king.blend](jungle_chess_output/mantis_king.blend) | [PNG](jungle_chess_output/mantis_king_preview.png) |
| Honey badger | [honeybadger_mirror.blend](jungle_chess_output/honeybadger_mirror.blend) | [PNG](jungle_chess_output/honeybadger_mirror_preview.png) |
| Butterfly | [butterfly_mirror_wings.blend](jungle_chess_output/butterfly_mirror_wings.blend) | [PNG](jungle_chess_output/butterfly_mirror_wings_preview.png) |
| Turtle | [turtle_cracked_belly.blend](jungle_chess_output/turtle_cracked_belly.blend) | [PNG](jungle_chess_output/turtle_cracked_belly_preview.png) |
| Owl | [owl_nightwing.blend](jungle_chess_output/owl_nightwing.blend) | [PNG](jungle_chess_output/owl_nightwing_preview.png) |
| Scorpion | [scorpion_cinder_tail.blend](jungle_chess_output/scorpion_cinder_tail.blend) | [PNG](jungle_chess_output/scorpion_cinder_tail_preview.png) |
| Crocodile | [crocodile_jade_guard.blend](jungle_chess_output/crocodile_jade_guard.blend) | [PNG](jungle_chess_output/crocodile_jade_guard_preview.png) |
| Fox | [fox_ember_step.blend](jungle_chess_output/fox_ember_step.blend) | [PNG](jungle_chess_output/fox_ember_step_preview.png) |
| Rhino | [rhino_iron_horn.blend](jungle_chess_output/rhino_iron_horn.blend) | [PNG](jungle_chess_output/rhino_iron_horn_preview.png) |
| Elephant | [elephant_moss_trunk.blend](jungle_chess_output/elephant_moss_trunk.blend) | [PNG](jungle_chess_output/elephant_moss_trunk_preview.png) |
| Phoenix | [phoenix_sunplume.blend](jungle_chess_output/phoenix_sunplume.blend) | [PNG](jungle_chess_output/phoenix_sunplume_preview.png) |

The **Модели** dialog offers every `.blend`, PNG and both generators: [`blender_jungle_chess.py`](blender_jungle_chess.py) for the original four and [`blender_class_heroes.py`](blender_class_heroes.py) for the seven additional classes. Browser pieces use the real rendered PNGs; the browser does **not** execute Blender rigs. Each downloadable scene retains four Actions, NLA controllers, two cameras and the deterministic 378-object jungle pedestal. See the [asset guide](jungle_chess_output/README.md) for `CTRL | Animation clip` → `clip` = 0…3, regeneration commands and the Zstandard-compression note for the seven newer scenes.

## Music and sound

`src/khet/audio.js` synthesizes an original generative jungle score with WebAudio: minor pads, plucked melodies, bass, hand drums, shakers, filtered noise, and bird-like chirps. It also synthesizes selection, movement, rotation, deployment, flight, piercing/normal laser, impact, victory, and defeat effects. There are no external audio requests or sampled melodies. Audio starts after a user gesture because of browser autoplay policy; music and effects have separate toggles.

## Project layout

- `index.html`, `src/main.js`, `src/style.css` — main game and responsive ten-class UI.
- `src/khet/classes.js` — shared class metadata, colors, icons, descriptions, and cooldowns.
- `src/khet/engine.js` — pure rules, lasers, all class actions, statuses, graveyard, notation, and position keys.
- `src/khet/ai.js`, `src/khet/ai.worker.js` — search and evaluation.
- `src/khet/simulation.js` — reproducible headless games, hooks, aggregates, and summary formatting.
- `src/khet/simulation-report.js` — shared DOM-free full-game logs and CSV/TXT formatters.
- `tournament.html`, `src/tournament.js`, `src/tournament.css` — graphical tournament form, progress, results, and downloads.
- `puzzles.html`, `src/puzzles.js`, `src/puzzles.css` — standalone geometric puzzle UI, hints, notation, playback, and progress.
- `src/khet/puzzles.js`, `src/khet/puzzle-engine.js`, `src/khet/puzzle.worker.js` — authored classic compositions, rules adapter/forced-win search, and browser analysis worker.
- `src/khet/tournament-config.js`, `src/khet/tournament.js`, `src/khet/tournament.worker.js` — matchup generation, DOM-free ZIP runner, and browser worker.
- `scripts/simulate.js` — Node CLI parser and filesystem exports.
- `src/khet/audio.js` — procedural music and effects.
- `src/khet/assets.js` — bundled model/preview/download URLs and one real visual per class.
- `src/khet/three-game.js`, `public/models/`, `scripts/export-hero-glb.py` — optional interactive WebGL presentation, baked hero assets and exporter.
- `src/khet/piece-icons.js` — shared engine-derived SVG optics for the main game and Puzzle Lab.
- `tests/` — Node test suites for rules, all classes, AI, SVG profiles, independent puzzle/defense replay, simulation/CLI, matchup generation and tournament ZIP exports.
- `simulations/` — generated self-play logs, ignored by Git.
- `archive/raisaliky-match3/` — previous Match‑3 source and images, still buildable.
- `jungle_chess_output/`, `blender_jungle_chess.py`, `blender_class_heroes.py` — all 11 Blender deliverables and their generators.

## Historical verification (before the 3D and solo-mode changes)

- `npm test`: **56/56 passing**. This covers Classic rules, all ten classes, statuses, graveyard, cooldowns, AI, simulation/CLI, tournaments/ZIP, four SVG-optic suites and eight puzzle-certification suites. The puzzle tests independently replay every authored line, prove all 20 forced claims at exact minimal depth with shorter-depth refutation, enumerate reflection/defense roots, verify sacrifices and double threats, and reject abilities, piercing, mixed-owner swaps and illegal actions.
- `npm run build`: successful production build, **62 modules**, for root Khet, Puzzle Lab/worker, graphical tournament/worker and archived Match‑3. JavaScript syntax checks and `git diff --check` also pass.
- Production Chromium replayed **all 30 authored lines** through the step controls and exercised all six filters. Defense and reflection goals were also solved through ordinary board clicks; the final release audit repeated both after the last cleanup. No console errors or failed requests were reported.
- Browser checks exercised Owl's real **180°** control and four-turn cooldown, verified every class setup preview and class-specific Pharaoh portrait, and loaded all 11 model renders. Final desktop **1440×1000** and mobile **390×844** checks found no horizontal overflow; the desktop library scrolls internally and the mobile library is a single horizontal strip.
- All **11 browser-downloaded `.blend` files were byte-identical** to their workspace sources. All 11 scenes reopened in `bpy 4.5.18` with meshes, two cameras, four Actions, NLA rigs, clip controllers and no external image dependencies. The seven new scenes additionally passed unique-pose, valid-driver and camera-containment checks for all **28 clips** at frames 1, 31, 61, 91 and 120. Native Blender GUI and hardware-GPU rendering were not tested.
- Earlier production-browser tournament checks completed a real ten-match worker series, downloaded and unpacked its ZIP, and verified cancellation/grid counts. These were short functional runs: **the 1,000-game Fox series and 10,000-game full grid were not executed** and are not balance evidence.
- Real CLI runs verified full per-game logs and TXT/JSON/CSV summaries; the measured sample above is functional rather than statistically significant. Speed depends on depth and game length, and depth‑4 remains compute-bound.

## Rules references

- [Khet game overview and piece rules](https://en.wikipedia.org/wiki/Khet_(game))
- [Khet rules and starting configurations](https://www.ultraboardgames.com/khet-the-laser-game/game-rules.php)
- [Classic setup reference used for coordinate verification](https://github.com/jhidding/haskhet/blob/master/src/Game.hs)
- [Khet 2.0 rules overview](https://officialgamerules.org/game-rules/khet-rules/)

## Portable Windows build

`npm run build:windows` (Node.js 22 LTS) creates `release/Khet-Windows-x64.exe`, a single, unsigned Windows x64 executable. It embeds the game and its resources; users need neither Node.js nor an internet connection. Run the EXE and the system's default WebGL-capable browser opens the game at a local-only `127.0.0.1` address. Leave the console window open while playing; close it or press Ctrl+C to stop the local server. If the browser does not open automatically, copy the URL printed in that window. Windows SmartScreen may warn about the unsigned file. This is a browser-based Windows build, not a native standalone game window.

The build script runs Vite, downloads the official Windows Node.js runtime matching the builder's Node 22 patch version from the npm registry, and injects the compressed game as a Node single-executable application. `release/` contains generated artifacts and is ignored by Git. Building and running on Linux can verify the shared server and browser assets, but Windows startup and SmartScreen behavior still require a Windows machine.

## Android test APK

`npm run build:android` produces `release/Khet-Android-debug.apk`. The build requires an Android SDK with platform 34 and build-tools 34.0.0, a JDK, and the standard `zip`/`unzip` tools; set `ANDROID_SDK_ROOT` and, if needed, `JAVA_HOME`. `ANDROID_BUILD_TOOLS` can select another compatible tools directory, and `ECJ_JAR` can provide the Eclipse Java compiler instead of `javac`. The command builds the web assets and packages them with a small native WebView host, which serves only bundled files over `127.0.0.1`. The app requires Android 8+ and an up-to-date Android System WebView with WebGL 2; gameplay does not need internet.

This is a **test APK**, signed with a new temporary key for each build, not a Play Store release. Install it manually after allowing installation from the chosen source. A later test APK made with a different key cannot update the existing app: uninstalling the older test version first also deletes its local saved progress. Never use this temporary signing approach for production; keep a stable release key securely outside the repository. The native wrapper and APK signature can be verified on the build host, but Android device/emulator testing is still needed, particularly for WebView graphics, sound, and file downloads (including tournament exports). Downloads are not currently integrated with Android's file picker and may not work in the APK.
