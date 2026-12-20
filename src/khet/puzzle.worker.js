import { analyzeForcedMate, solveForcedWin } from './puzzle-engine.js';

self.onmessage = (event) => {
  const { id, state, maxSolverMoves = 3, solver = 'silver', mode = 'exact', nodeLimit = 250000 } = event.data || {};
  try {
    const result = mode === 'minimal'
      ? analyzeForcedMate(state, { maxSolverMoves, solver, nodeLimit })
      : solveForcedWin(state, { maxSolverMoves, solver, nodeLimit });
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
