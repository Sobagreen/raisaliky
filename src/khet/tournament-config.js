import { CLASS_IDS } from './classes.js';
import { normalizeSimulationConfig } from './simulation.js';

function withClasses(base, player1Class, player2Class) {
  return normalizeSimulationConfig({
    ...base,
    player1: { ...base.player1, classId: player1Class },
    player2: { ...base.player2, classId: player2Class },
  });
}

/**
 * Build ordered player-slot matchups without touching the DOM.
 * Focus mode keeps the selected class in player 1; side alternation is
 * handled independently by the simulation config for every game.
 */
export function buildTournamentMatchups(mode, options = {}, focusClass) {
  if (!['single', 'focus', 'all'].includes(mode)) {
    throw new Error(`Unknown tournament mode: ${mode}`);
  }
  const base = normalizeSimulationConfig(options);
  if (mode === 'single') {
    return [{
      name: `${base.player1.classId}-vs-${base.player2.classId}`,
      options: base,
    }];
  }
  if (mode === 'focus') {
    const focus = focusClass === undefined ? base.player1.classId : focusClass;
    if (!CLASS_IDS.includes(focus)) throw new Error(`Unknown focus class: ${focus}`);
    return CLASS_IDS.map((opponent) => ({
      name: `${focus}-vs-${opponent}`,
      options: withClasses(base, focus, opponent),
    }));
  }
  const matchups = [];
  for (const player1 of CLASS_IDS) {
    for (const player2 of CLASS_IDS) {
      matchups.push({
        name: `${player1}-vs-${player2}`,
        options: withClasses(base, player1, player2),
      });
    }
  }
  return matchups;
}
