# Raisaliky — Neon Match 3D

A responsive Match-3 game rendered with **Three.js**. The original dog expressions are used as textures on rounded 3D tokens; the interface, lighting, particles and animation layer are built around them.

## Run

```bash
npm install
npm run dev -- --port 5173
```

Open the Vite URL. For a production check:

```bash
npm run build
npm run preview -- --port 4173
```

## Controls

- Click two adjacent tokens, or drag/swipe one token toward its neighbor.
- Arrow keys move the selection; `Enter` tries an adjacent exchange.
- `H` — hint, `R` — rewind, `M` — sound, `N` — new game, `Esc` — cancel selection/star targeting.
- Collect a visible ★ by clicking it. Matches of 4+ award stars; activate **Звёздный удар** and choose a token type to clear that type without spending a move.

## Mechanics

- Invalid exchanges animate back and do not consume a move.
- Cascades increase the score multiplier by 50% per chain step.
- A match of 4 leaves a row/column laser; 5+ leaves a neon bomb. Swap a special token to detonate it, including chain reactions.
- The mission has a score target and a move limit. Rewind restores the complete pre-turn state; hint and automatic shuffle help avoid dead boards.
- Sound is synthesized with WebAudio, so there are no external audio requests.

## Modules

- `game.js` — grid model, match detection, turns, specials, scoring, input and UI state.
- `scene.js` — Three.js renderer, rounded meshes, raycasting, tweens, particles and adaptive quality.
- `audio.js` — small WebAudio synthesizer.
- `config.js` — board, scoring, token and level configuration.
- `styles.css` / `index.html` — responsive glass/neon interface and accessible controls.

The dev server allows Arena's `.e2b.app` preview hosts in `vite.config.js`; unknown hosts remain blocked.
