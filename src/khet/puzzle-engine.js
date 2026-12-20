import {
  DIRECTIONS,
  applyAction,
  canEnter,
  cloneState,
  createEmptyState,
  getBaseActions,
  opponent,
  positionKey,
  putPiece,
  squareIndex,
  squareName,
  toCoords,
  toIndex,
} from './engine.js';

const NORMAL_KINDS = new Set(['move', 'swap', 'rotate']);
const PUZZLE_TYPES = new Set(['pharaoh', 'anubis', 'pyramid', 'scarab', 'sphinx']);
const ACTION_SQUARE_FIELDS = ['at', 'from', 'to', 'target'];

/** Classic actions only: no class abilities, echoes, or piercing lasers. */
export function getPuzzleActions(state) {
  return getBaseActions(state).filter((action) => (
    NORMAL_KINDS.has(action.kind) && !action.ability && !action.piercing
  ));
}

function actionKey(action) {
  return [
    action?.kind, action?.from, action?.to, action?.at,
    action?.side, action?.dir, Boolean(action?.ability), Boolean(action?.piercing),
  ].join(':');
}

/** Apply only an action returned by getPuzzleActions for the current position. */
export function applyPuzzleAction(state, action, options = {}) {
  const legal = getPuzzleActions(state).find((candidate) => actionKey(candidate) === actionKey(action));
  if (!legal) throw new Error('Action is not legal in classic puzzle mode');
  return applyAction(state, legal, {
    recordLaser: true,
    collectPoints: true,
    ...options,
  });
}

/** Convert editable square-name action specs to the engine's numeric indexes. */
export function hydratePuzzleAction(action) {
  const hydrated = { ...action };
  for (const field of ACTION_SQUARE_FIELDS) {
    if (typeof hydrated[field] === 'string') hydrated[field] = squareIndex(hydrated[field]);
  }
  return hydrated;
}

/**
 * Build a composed classic position and reject pieces/statuses that could not
 * belong to a standard no-ability Khet set.
 */
export function createPuzzleState(definition) {
  if (!definition || !Array.isArray(definition.pieces) || !definition.pieces.length) {
    throw new Error('Puzzle requires a non-empty pieces array');
  }
  const current = definition.current || 'silver';
  if (!['silver', 'red'].includes(current)) throw new Error(`Unknown puzzle side: ${current}`);
  const state = createEmptyState({ silverClass: 'mantis', redClass: 'mantis', current });
  const occupied = new Set();
  const counts = {
    silver: { pharaoh: 0, sphinx: 0, scarab: 0, anubis: 0, pyramid: 0, total: 0 },
    red: { pharaoh: 0, sphinx: 0, scarab: 0, anubis: 0, pyramid: 0, total: 0 },
  };

  for (const piece of definition.pieces) {
    const { square, owner, type, dir } = piece;
    if (!['silver', 'red'].includes(owner)) throw new Error(`Unknown piece owner: ${owner}`);
    if (!PUZZLE_TYPES.has(type)) throw new Error(`Piece type is not allowed in classic puzzles: ${type}`);
    if (!DIRECTIONS.includes(dir)) throw new Error(`Unknown piece direction: ${dir}`);
    const at = squareIndex(square);
    if (occupied.has(at)) throw new Error(`Two pieces occupy ${square}`);
    const { r, c } = toCoords(at);
    if (!canEnter(owner, r, c)) throw new Error(`${owner} ${type} starts in a restricted square: ${square}`);
    occupied.add(at);
    counts[owner][type]++;
    counts[owner].total++;
    putPiece(state, square, owner, type, dir);
  }

  for (const owner of ['silver', 'red']) {
    const count = counts[owner];
    if (count.pharaoh !== 1 || count.sphinx !== 1) {
      throw new Error(`${owner} needs exactly one Pharaoh and one Sphinx`);
    }
    if (count.scarab > 2 || count.anubis > 2 || count.pyramid > 7 || count.total > 13) {
      throw new Error(`${owner} exceeds the classic piece set`);
    }
  }
  return state;
}

function rankedActions(state, solver) {
  const ranked = getPuzzleActions(state).map((action) => {
    // Actions came directly from the legal-action generator, so revalidating
    // the whole list for every child would only duplicate expensive work.
    const applied = applyAction(state, action, {
      validated: true,
      recordLaser: false,
      collectPoints: false,
    });
    const next = applied.state;
    let score = applied.laser.reflections.length * 10;
    if (action.kind === 'rotate') score++;
    if (next.winner === solver) score += 10000;
    else if (next.winner) score -= 10000;
    return { action, next, score };
  });
  ranked.sort((a, b) => state.current === solver ? b.score - a.score : a.score - b.score);
  return ranked;
}

/**
 * AND/OR search for a forced Pharaoh hit. Solver nodes are OR; every legal
 * defender action at AND nodes must lose. `left` counts solver actions, not
 * plies, so mate in three has at most five plies including two defenses.
 */
export function solveForcedWin(state, { maxSolverMoves = 3, solver = 'silver', nodeLimit = 250000 } = {}) {
  if (!Number.isInteger(maxSolverMoves) || maxSolverMoves < 1 || maxSolverMoves > 12) {
    throw new Error('maxSolverMoves must be an integer from 1 to 12');
  }
  if (!['silver', 'red'].includes(solver)) throw new Error(`Unknown solver: ${solver}`);
  const memo = new Map();
  let nodes = 0;
  let responses = 0;
  let aborted = false;

  function visit(current, left) {
    if (current.winner) {
      return { win: current.winner === solver, unknown: false, line: [], refutation: [] };
    }
    if (left <= 0) return { win: false, unknown: false, line: [], refutation: [] };
    const key = `${positionKey(current)};${left}`;
    const cached = memo.get(key);
    if (cached) return cached;
    if (++nodes > nodeLimit) {
      aborted = true;
      return { win: false, unknown: true, line: [], refutation: [] };
    }

    const candidates = rankedActions(current, solver);
    if (!candidates.length) {
      const result = { win: false, unknown: false, line: [], refutation: [] };
      memo.set(key, result);
      return result;
    }

    if (current.current === solver) {
      for (const candidate of candidates) {
        const { action, next } = candidate;
        if (next.winner === solver) {
          const result = { win: true, unknown: false, line: [action], refutation: [] };
          memo.set(key, result);
          return result;
        }
        if (next.winner || left === 1) continue;
        const child = visit(next, left - 1);
        if (child.unknown) return child;
        if (child.win) {
          const result = { win: true, unknown: false, line: [action, ...child.line], refutation: [] };
          memo.set(key, result);
          return result;
        }
      }
      const result = { win: false, unknown: false, line: [], refutation: [] };
      memo.set(key, result);
      return result;
    }

    let mainDefense = null;
    for (const candidate of candidates) {
      responses++;
      const { action, next } = candidate;
      if (next.winner && next.winner !== solver) {
        const result = { win: false, unknown: false, line: [], refutation: [action] };
        memo.set(key, result);
        return result;
      }
      const child = next.winner === solver
        ? { win: true, unknown: false, line: [], refutation: [] }
        : visit(next, left);
      if (child.unknown) return child;
      if (!child.win) {
        const result = {
          win: false,
          unknown: false,
          line: [],
          refutation: [action, ...(child.refutation || []), ...(child.line || [])],
        };
        memo.set(key, result);
        return result;
      }
      // Prefer a non-trivial main defense over an immediate self-destruct.
      if (!mainDefense || child.line.length > mainDefense.child.line.length) {
        mainDefense = { action, child };
      }
    }
    const result = mainDefense
      ? { win: true, unknown: false, line: [mainDefense.action, ...mainDefense.child.line], refutation: [] }
      : { win: false, unknown: false, line: [], refutation: [] };
    memo.set(key, result);
    return result;
  }

  const result = visit(state, maxSolverMoves);
  return { ...result, nodes, responses, aborted };
}

/** Find the minimum forced mate depth, rather than merely a win within a cap. */
export function analyzeForcedMate(state, { maxSolverMoves = 3, solver = 'silver', nodeLimit = 250000 } = {}) {
  let nodes = 0;
  let responses = 0;
  for (let depth = 1; depth <= maxSolverMoves; depth++) {
    const result = solveForcedWin(state, { maxSolverMoves: depth, solver, nodeLimit });
    nodes += result.nodes;
    responses += result.responses;
    if (result.unknown) {
      return { status: 'unknown', forced: null, minimalMoves: null, line: [], nodes, responses, aborted: true };
    }
    if (result.win) {
      return { status: 'win', forced: true, minimalMoves: depth, line: result.line, nodes, responses, aborted: false };
    }
  }
  return { status: 'loss', forced: false, minimalMoves: null, line: [], nodes, responses, aborted: false };
}

/** Return every immediate win for one side without changing the supplied state. */
export function analyzeImmediateWins(state, { solver = 'silver' } = {}) {
  if (!['silver', 'red'].includes(solver)) throw new Error(`Unknown solver: ${solver}`);
  const position = cloneState(state);
  position.current = solver;
  const wins = [];
  const actions = getPuzzleActions(position);
  for (const action of actions) {
    // Actions came from this exact position; avoid repeatedly revalidating the
    // complete action list while retaining the production laser/rules engine.
    const applied = applyAction(position, action, {
      validated: true,
      recordLaser: true,
      collectPoints: true,
    });
    if (applied.state.winner === solver) wins.push({ action, laser: applied.laser });
  }
  return { status: wins.length ? 'win' : 'loss', wins, rootActions: actions.length };
}

/**
 * Analyze the non-mate defense goal. A safe action must not end the game and
 * must leave the defender without any immediate winning reply. The initial
 * threat count is measured by giving the defender the move in a cloned state.
 */
export function analyzeDefense(state, { solver = 'silver' } = {}) {
  if (!['silver', 'red'].includes(solver)) throw new Error(`Unknown solver: ${solver}`);
  const defender = opponent(solver);
  const initialThreats = analyzeImmediateWins(state, { solver: defender }).wins.length;
  const actions = getPuzzleActions(state);
  const safeActions = [];
  for (const action of actions) {
    const applied = applyAction(state, action, {
      validated: true,
      recordLaser: false,
      collectPoints: false,
    });
    if (applied.state.winner) continue;
    const replies = analyzeImmediateWins(applied.state, { solver: defender }).wins;
    if (!replies.length) safeActions.push(action);
  }
  const win = initialThreats > 0 && safeActions.length === 1;
  return {
    status: win ? 'win' : 'loss',
    win,
    safeActions,
    initialThreats,
    rootActions: actions.length,
    nodes: actions.length,
    responses: initialThreats,
  };
}

/** Format the reflecting squares and final Pharaoh hit for explanations/tests. */
export function laserReflectionPath(laser) {
  const first = laser?.points?.[0];
  const pharaoh = laser?.hits?.find((hit) => hit.effect === 'pharaoh');
  if (!first || !pharaoh) return '';
  return [
    squareName(toIndex(first.r, first.c)),
    ...(laser.reflections || []).map((reflection) => squareName(reflection.at)),
    squareName(pharaoh.at),
  ].join(' → ');
}
