import {
  analyzeDefense,
  analyzeForcedMate,
  analyzeImmediateWins,
  solveForcedWin,
} from './puzzle-engine.js';

self.onmessage = (event) => {
  const { id, state, maxSolverMoves = 3, solver = 'silver', mode = 'exact', nodeLimit = 250000 } = event.data || {};
  try {
    let result;
    if (mode === 'minimal') {
      result = analyzeForcedMate(state, { maxSolverMoves, solver, nodeLimit });
    } else if (mode === 'defense') {
      result = analyzeDefense(state, { solver });
    } else if (mode === 'reflection') {
      result = analyzeImmediateWins(state, { solver });
    } else {
      result = solveForcedWin(state, { maxSolverMoves, solver, nodeLimit });
    }
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
