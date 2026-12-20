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

## Khet rules implemented

- Classic Khet 2.0 arrangement: 13 pieces per side including the Sphinx; silver moves first.
- One action per turn: move one square in any of eight directions **or** rotate 90°. The laser then fires automatically; there is no pre-move laser preview.
- Pyramid reflection/vulnerability, double-sided indestructible Scarab, frontal Anubis immunity, stationary rotatable Sphinx, and Pharaoh loss on any unshielded hit—including friendly fire.
- Scarab swaps with an adjacent Pyramid or Anubis of either color, without rotating either piece. Both restricted-zone checks are applied to a swap.
- Silver Ankh and red Eye of Horus restricted squares.
- Threefold repetition can be claimed by the player to move in the UI. The position key includes orientations, classes, cooldowns, stun/shield statuses, temporary mirrors, graveyard order, and the player to move.
- A cyclic laser is stopped by a safety loop detector rather than hanging the browser.

This is a fan implementation, not an official ThinkFun/Innovention product. Online multiplayer and the Eye of Horus/Tower of Kadesh expansions are not included.

## Classic puzzle lab

Open **`/puzzles.html`** or choose **ЗАДАЧИ** in the main menu. The six authored compositions use only classic moves, 90° rotations, ordinary Scarab swaps and the mandatory laser. Class abilities, piercing shots, cooldowns, temporary mirrors and status effects are excluded; intrinsic rules such as frontal Anubis immunity still apply.

- **Three forced mates:** “mate in 3” means at most **three Silver actions**, with every legal Red defense considered between them—at most **five plies**, not three total turns. The AND/OR worker proves the result; a separate engine-only test replay independently checks that mate in two is impossible and that every defense on the winning root loses.
- **Three reflection studies:** one-action laser combinations with exactly **5, 6, and 6 reflections**. These are labelled as reflection challenges, not forced mates. Each has one winning first action, verified against the complete legal root list.
- Three staged hints per puzzle, legal-target highlighting, undo/reset, automatic defender replies, step-through and pausable author-line playback, move/laser notation, copyable text, and local browser progress. Playback does **not** mark a puzzle as solved.
- Pieces are abstract CSS geometry only: owner color, a simple hatch texture, type letter, mirror line (double line for Scarab), and a direction/shield marker. The puzzle page imports no animal models, portraits, PNGs, Blender files, or `assets.js`.

The compositions live in `src/khet/puzzles.js`; the classic adapter and AND/OR search are in `src/khet/puzzle-engine.js`, with browser analysis in `src/khet/puzzle.worker.js`. A node-limit interruption is reported as **unknown**, never as a proven win or loss.

## Hero classes

Cooldowns are measured in **that player's own turns**. After use, the cooldown starts decreasing at the beginning of that player's subsequent turns. Unless noted otherwise, an ability replaces the normal action and is followed by the mandatory laser shot.

| Class | Ability | Cooldown | Model |
|---|---|---:|---|
| **Mantis / Богомол** | Arm the next laser before a normal action. It destroys vulnerable pieces and continues through them; a frontal Anubis, Sphinx, shielded Pharaoh, or Pharaoh stops it. | 5 | Original mantis |
| **Honey badger / Медоед** | Deploy an echo mirror on an empty legal square. It reflects one incoming laser by 90°, then removes itself. | 7 | Original badger |
| **Butterfly / Бабочка** | Fly exactly two squares orthogonally or diagonally over an occupied midpoint; the destination must be empty and legal. | 6 | Original butterfly |
| **Owl / Сова** | Rotate any own non-Sphinx piece by 90° at any distance, then fire. | 4 | Cyan test tint |
| **Scorpion / Скорпион** | Sting an adjacent enemy non-Sphinx/non-echo. It cannot move, rotate, or swap during its next turn; its laser properties still work. | 5 | Violet test tint |
| **Crocodile / Крокодил** | Shield your Pharaoh. The shield absorbs one laser of either color instead of a loss, then disappears. It persists until hit and cannot be stacked. | 7 | Green test tint |
| **Fox / Лиса** | Move one empty square orthogonally and automatically face the movement direction. No diagonal feint. | 5 | Orange test tint |
| **Rhino / Носорог** | Charge an adjacent enemy Pyramid or Anubis, destroy it, and occupy its square when that square is legal for you. | 6 | Red test tint |
| **Elephant / Слон** | Push an adjacent enemy non-Sphinx/non-echo one square farther along the same line. The destination must be empty and legal for the target's owner; you stay put. | 5 | Blue test tint |
| **Phoenix / Феникс** | Revive your latest destroyed non-Pharaoh/non-Sphinx piece on an empty legal square with its previous facing. Loss order matters. | 8 | Gold test tint |

The seven newest classes deliberately reuse **colour-coded test previews** of the four existing renders. They are labelled `ТЕСТ` in class selection and help; no fictitious extra `.blend` downloads are claimed.

## Controls

- Click/tap your piece, then a highlighted destination.
- Use **↺ / ↻** for rotation; `L` / `R` are keyboard alternatives.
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

The four original deliverables remain in [`jungle_chess_output/`](jungle_chess_output/) and are connected to the UI through `src/khet/assets.js`.

| Hero | Scene | Preview |
|---|---|---|
| Mantis | [mantis_king.blend](jungle_chess_output/mantis_king.blend) | [PNG](jungle_chess_output/mantis_king_preview.png) |
| Honey badger | [honeybadger_mirror.blend](jungle_chess_output/honeybadger_mirror.blend) | [PNG](jungle_chess_output/honeybadger_mirror_preview.png) |
| Butterfly | [butterfly_mirror_wings.blend](jungle_chess_output/butterfly_mirror_wings.blend) | [PNG](jungle_chess_output/butterfly_mirror_wings_preview.png) |
| Turtle | [turtle_cracked_belly.blend](jungle_chess_output/turtle_cracked_belly.blend) | [PNG](jungle_chess_output/turtle_cracked_belly_preview.png) |

The **Модели** dialog offers every original `.blend`, PNG, and the shared [`blender_jungle_chess.py`](blender_jungle_chess.py) generator. Browser pieces use the real rendered PNGs; the browser does **not** claim to execute Blender rigs. Each downloadable scene retains its four Actions, NLA controllers, two cameras, and identical 378-object jungle pedestal. See the [asset guide](jungle_chess_output/README.md) for `CTRL | Animation clip` → `clip` = 0…3 and regeneration commands.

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
- `src/khet/assets.js` — bundled model/preview/download URLs and test-class color mapping.
- `tests/` — Node test suites for rules, all classes, AI, independent puzzle/defense replay, simulation/CLI, matchup generation, and tournament ZIP exports.
- `simulations/` — generated self-play logs, ignored by Git.
- `archive/raisaliky-match3/` — previous Match‑3 source and images, still buildable.
- `jungle_chess_output/`, `blender_jungle_chess.py` — original Blender deliverables.

## Verification

- `npm test`: **53 passing tests** covering Classic rules, all ten classes, statuses, graveyard, cooldowns, AI legality/evaluation, seeded reproducibility, side alternation, exact-depth budget behavior, draw caps, summary aggregates, real CLI file exports, 10-class focus/100-pair grid generation, tournament progress, and readable ZIP logs/JSON/CSV. Nine puzzle tests cover legal authored lines, exact reflection paths, frontal Anubis immunity, unique roots, per-ply hint claims, solver interruption, and an independent engine-only replay of every defense.
- `npm run build`: production build succeeds for Khet, the puzzle lab/worker, the graphical tournament/worker, and the archived Match‑3 (46 modules).
- Production Chromium puzzle checks solved all six compositions through actual controls, verified three five-ply mates and 5/6/6 reflections, hints, refutation/undo, notation clipboard, filters, local progress, step/auto playback without progress credit, pause/resume, and keyboard navigation. Puzzle mode made zero image/model requests and produced no console errors.
- Final responsive checks found no horizontal overflow on the puzzle lab, main game, or tournament at 13 viewport widths from 320 through 1440 px, including the 401/480/701/820 px navigation breakpoints.
- Headless Chromium checks covered all ten classes through actual UI controls, including a real loss followed by Phoenix revival, human/AI turns, model downloads, the archive, and mobile layouts without console errors.
- Production-browser tournament checks ran a real ten-match worker tournament, downloaded and unpacked its ZIP, verified cancellation and all grid counts, and found no console errors or horizontal overflow at 320 px. These were short functional runs, not the 1,000-game Fox or 10,000-game full-grid balance results.
- Browser asset checks previously downloaded all four original `.blend` files and verified their byte sizes and `BLENDER-v405` headers.
- Real CLI runs verified full per-game logs and TXT/JSON/CSV summaries. Speed depends on depth and game length; depth‑4 is compute-bound rather than instantaneous.

## Rules references

- [Khet game overview and piece rules](https://en.wikipedia.org/wiki/Khet_(game))
- [Khet rules and starting configurations](https://www.ultraboardgames.com/khet-the-laser-game/game-rules.php)
- [Classic setup reference used for coordinate verification](https://github.com/jhidding/haskhet/blob/master/src/Game.hs)
- [Khet 2.0 rules overview](https://officialgamerules.org/game-rules/khet-rules/)
