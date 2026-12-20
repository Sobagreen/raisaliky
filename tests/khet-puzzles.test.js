import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actionNotation,
  applyAction,
  cloneState,
  createEmptyState,
  getBaseActions,
  positionKey,
  putPiece,
  squareIndex,
  squareName,
  toIndex,
  traceLaser,
  zoneAt,
  toCoords,
} from '../src/khet/engine.js';
import {
  analyzeDefense,
  analyzeForcedMate,
  analyzeImmediateWins,
  applyPuzzleAction,
  createPuzzleState,
  getPuzzleActions,
  hydratePuzzleAction,
  laserReflectionPath,
  solveForcedWin,
} from '../src/khet/puzzle-engine.js';
import { PUZZLES, PUZZLE_CATEGORIES } from '../src/khet/puzzles.js';

const forcedPuzzles = PUZZLES.filter((puzzle) => puzzle.goalType === 'forced');
const reflectionPuzzles = PUZZLES.filter((puzzle) => puzzle.goalType === 'reflection');
const defensePuzzles = PUZZLES.filter((puzzle) => puzzle.goalType === 'defense');

// This deliberately uses only the production rules engine, not the puzzle
// solver or adapter, for independent certification of authored claims.
function directClassicState(puzzle) {
  const state = createEmptyState({ silverClass: 'mantis', redClass: 'mantis', current: puzzle.current });
  for (const piece of puzzle.pieces) putPiece(state, piece.square, piece.owner, piece.type, piece.dir);
  return state;
}

function directActions(state) {
  return getBaseActions(state).filter((action) => (
    ['move', 'swap', 'rotate'].includes(action.kind) && !action.ability && !action.piercing
  ));
}

function directApply(state, action, withLaser = false) {
  return applyAction(state, action, {
    recordLaser: withLaser,
    collectPoints: withLaser,
  });
}

function directImmediateWins(state, owner, withLaser = false) {
  const position = cloneState(state);
  position.current = owner;
  const wins = [];
  for (const action of directActions(position)) {
    const applied = directApply(position, action, withLaser);
    if (applied.state.winner === owner) wins.push({ action, laser: applied.laser, state: applied.state });
  }
  return wins;
}

function independentForcedWin(state, solverMovesLeft, stats, ply = 0) {
  const maxPlies = stats.maxSolverMoves * 2 - 1;
  assert.ok(ply <= maxPlies, `forced line exceeds ${maxPlies} plies`);
  if (state.winner) return state.winner === 'silver';
  if (solverMovesLeft <= 0) return false;
  const key = `${positionKey(state)};${solverMovesLeft}`;
  if (stats.memo.has(key)) return stats.memo.get(key);
  const actions = directActions(state);
  const preferred = stats.preferred.get(positionKey(state));
  if (preferred && state.current === 'silver') {
    actions.sort((a, b) => Number(actionNotation(b) === preferred) - Number(actionNotation(a) === preferred));
  }
  if (!actions.length) {
    stats.memo.set(key, false);
    return false;
  }
  let result = false;
  if (state.current === 'silver') {
    for (const action of actions) {
      const next = directApply(state, action).state;
      if (next.winner === 'silver') { result = true; break; }
      if (next.winner || solverMovesLeft === 1) continue;
      if (independentForcedWin(next, solverMovesLeft - 1, stats, ply + 1)) { result = true; break; }
    }
  } else {
    // AND node: one legal defense that avoids loss refutes the claim.
    result = true;
    for (const action of actions) {
      stats.defenses++;
      const next = directApply(state, action).state;
      if (next.winner === 'silver') continue;
      if (next.winner) { result = false; break; }
      if (!independentForcedWin(next, solverMovesLeft, stats, ply + 1)) { result = false; break; }
    }
  }
  stats.memo.set(key, result);
  return result;
}

function independentAnalysis(puzzle, depth) {
  // Move ordering is only an optimization: AND/OR still explores every
  // necessary defense and independently refutes every shorter claim.
  const preferred = new Map();
  let position = directClassicState(puzzle);
  for (const spec of puzzle.solution) {
    const wanted = hydratePuzzleAction(spec);
    const action = directActions(position).find((item) => actionNotation(item) === actionNotation(wanted));
    assert.ok(action, `${puzzle.id}: illegal authored action`);
    if (position.current === 'silver') preferred.set(positionKey(position), actionNotation(action));
    position = directApply(position, action).state;
  }
  const stats = { memo: new Map(), defenses: 0, maxSolverMoves: depth, preferred };
  const win = independentForcedWin(directClassicState(puzzle), depth, stats);
  return { win, defenses: stats.defenses };
}

function playMainLine(puzzle) {
  let state = directClassicState(puzzle);
  const plies = [];
  puzzle.solution.forEach((spec, index) => {
    const requested = hydratePuzzleAction(spec);
    const action = directActions(state).find((legal) => actionNotation(legal) === actionNotation(requested));
    assert.ok(action, `${puzzle.id}: illegal ${actionNotation(requested)}`);
    assert.equal(actionNotation(action), puzzle.notation[index], `${puzzle.id}: notation mismatch`);
    const applied = directApply(state, action, true);
    plies.push({ owner: state.current, action, laser: applied.laser, state: applied.state });
    state = applied.state;
  });
  return { state, plies };
}

function assertClassicActions(state, puzzle) {
  for (const action of directActions(state)) {
    assert.ok(!action.ability && !action.piercing, puzzle.id);
    if (action.kind === 'swap') {
      const from = state.board[action.from];
      const to = state.board[action.to];
      assert.ok(from && to && from.owner === to.owner, `${puzzle.id}: mixed-owner swap ${actionNotation(action)}`);
      assert.equal(from.owner, state.current, puzzle.id);
      assert.ok(['pyramid', 'anubis'].includes(to.type), puzzle.id);
    }
  }
}

test('library contains 33 unique legal classic studies in seven categories', () => {
  assert.equal(PUZZLES.length, 33);
  assert.equal(PUZZLE_CATEGORIES.length, 7);
  assert.equal(new Set(PUZZLES.map((puzzle) => puzzle.id)).size, 33);
  for (const category of PUZZLE_CATEGORIES) {
    assert.equal(PUZZLES.filter((puzzle) => puzzle.category === category.id).length, category.id === 'master' ? 3 : 5, category.id);
  }
  for (const puzzle of PUZZLES) {
    assert.equal(puzzle.solver, 'silver');
    assert.equal(puzzle.current, 'silver');
    assert.equal(puzzle.hints.length, 3, puzzle.id);
    assert.equal(puzzle.steps.length, puzzle.solution.length, puzzle.id);
    assert.equal(puzzle.notation.length, puzzle.solution.length, puzzle.id);
    assert.ok(puzzle.goal.length > 30 && puzzle.idea.length > 30, puzzle.id);
    assert.ok(!['third-horizontal', 'edge-net', 'scarab-swap', 'five-reflections', 'double-swap', 'grand-perimeter'].includes(puzzle.id));
    const state = createPuzzleState(puzzle);
    assert.equal(state.winner, null, puzzle.id);
    assert.ok(state.board.every((piece) => !piece || (!piece.temporary && !piece.stun && !piece.shielded && piece.type !== 'echo')), puzzle.id);
    assertClassicActions(state, puzzle);
    for (const owner of ['silver', 'red']) {
      const laser = traceLaser(state.board, owner, { destroy: false, collectPoints: false });
      assert.equal(laser.hits.some((hit) => hit.effect === 'pharaoh'), false, `${puzzle.id}: unstable initial ${owner} laser`);
    }
  }
});

test('every authored line replays legally through the independent production-engine path', () => {
  for (const puzzle of PUZZLES) {
    const { state, plies } = playMainLine(puzzle);
    assert.ok(plies.every((ply) => !ply.action.ability && !ply.action.piercing), puzzle.id);
    if (puzzle.goalType === 'forced') {
      assert.equal(state.winner, 'silver', puzzle.id);
      assert.equal(plies.filter((ply) => ply.owner === 'silver').length, puzzle.maxSolverMoves, puzzle.id);
      assert.equal(plies.length, puzzle.maxSolverMoves * 2 - 1, puzzle.id);
    } else if (puzzle.goalType === 'reflection') {
      assert.equal(state.winner, 'silver', puzzle.id);
      assert.equal(plies.length, 1, puzzle.id);
      assert.equal(plies[0].laser.reflections.length, puzzle.expectedReflections, puzzle.id);
      assert.equal(laserReflectionPath(plies[0].laser), puzzle.reflectionPath, puzzle.id);
    } else {
      assert.equal(state.winner, null, puzzle.id);
      assert.equal(plies.length, 1, puzzle.id);
      assert.equal(state.current, 'red', puzzle.id);
      assert.equal(directImmediateWins(state, 'red').length, 0, puzzle.id);
    }
    if (puzzle.category === 'sacrifice') {
      const loss = plies[0].laser.hits.find((hit) => hit.effect === 'destroyed' && hit.owner === 'silver' && !['pharaoh', 'sphinx'].includes(hit.type));
      assert.ok(loss, `${puzzle.id}: no real attacking sacrifice`);
      assert.equal(squareName(loss.at), puzzle.sacrificed.square, puzzle.id);
      assert.equal(loss.type, puzzle.sacrificed.type, puzzle.id);
    }
    if (puzzle.category === 'mechanism') {
      const silverPlies = plies.filter((ply) => ply.owner === 'silver');
      if (puzzle.mechanic === 'swap') assert.ok(silverPlies.some((ply) => ply.action.kind === 'swap'), puzzle.id);
      if (puzzle.mechanic === 'anubis') assert.ok(silverPlies.some((ply) => ply.laser.hits.some((hit) => hit.effect === 'absorbed' && hit.owner === 'silver' && hit.type === 'anubis')), puzzle.id);
      if (puzzle.mechanic === 'sphinx') {
        const initial = directClassicState(puzzle);
        const sphinxAt = initial.board.findIndex((piece) => piece?.owner === 'silver' && piece.type === 'sphinx');
        assert.ok(silverPlies.some((ply) => ply.action.kind === 'rotate' && ply.action.at === sphinxAt), puzzle.id);
      }
      if (puzzle.mechanic === 'zone') assert.ok(silverPlies.some((ply) => {
        if (ply.action.kind !== 'move') return false;
        const { r, c } = toCoords(ply.action.to);
        return zoneAt(r, c) === 'silver';
      }), puzzle.id);
    }
  }
});

test('all 23 forced claims have exact minimal depth under independent AND/OR replay', () => {
  assert.equal(forcedPuzzles.length, 23);
  for (const puzzle of forcedPuzzles) {
    const exact = independentAnalysis(puzzle, puzzle.expectedMinimalMoves);
    assert.equal(exact.win, true, `${puzzle.id}: forced line refuted`);
    assert.ok(exact.defenses > 0, `${puzzle.id}: no defenses examined`);
    if (puzzle.expectedMinimalMoves > 1) {
      const shorter = independentAnalysis(puzzle, puzzle.expectedMinimalMoves - 1);
      assert.equal(shorter.win, false, `${puzzle.id}: shorter forced mate exists`);
    }
    const solved = analyzeForcedMate(createPuzzleState(puzzle), {
      maxSolverMoves: puzzle.expectedMinimalMoves,
      solver: 'silver',
      nodeLimit: 500000,
    });
    assert.equal(solved.aborted, false, puzzle.id);
    assert.equal(solved.status, 'win', puzzle.id);
    assert.equal(solved.minimalMoves, puzzle.expectedMinimalMoves, puzzle.id);
  }
});

test('reflection studies have one immediate win and the exact authored path', () => {
  assert.equal(reflectionPuzzles.length, 5);
  for (const puzzle of reflectionPuzzles) {
    const initial = directClassicState(puzzle);
    const wins = directImmediateWins(initial, 'silver', true);
    assert.equal(wins.length, 1, puzzle.id);
    assert.equal(wins[0].laser.reflections.length, puzzle.expectedReflections, puzzle.id);
    assert.equal(laserReflectionPath(wins[0].laser), puzzle.reflectionPath, puzzle.id);
    assert.equal(actionNotation(wins[0].action), puzzle.notation[0], puzzle.id);
    const adapted = analyzeImmediateWins(createPuzzleState(puzzle), { solver: 'silver' });
    assert.equal(adapted.wins.length, 1, puzzle.id);
  }
});

test('defense studies have threats initially and exactly one safe action', () => {
  assert.equal(defensePuzzles.length, 5);
  for (const puzzle of defensePuzzles) {
    const initial = directClassicState(puzzle);
    assert.equal(directImmediateWins(initial, 'red').length, puzzle.initialThreats, puzzle.id);
    const safe = [];
    for (const action of directActions(initial)) {
      const next = directApply(initial, action).state;
      if (next.winner) continue;
      if (directImmediateWins(next, 'red').length === 0) safe.push(action);
    }
    assert.equal(safe.length, 1, puzzle.id);
    assert.equal(actionNotation(safe[0]), puzzle.notation[0], puzzle.id);
    const adapted = analyzeDefense(createPuzzleState(puzzle), { solver: 'silver' });
    assert.equal(adapted.win, true, puzzle.id);
    assert.equal(adapted.safeActions.length, 1, puzzle.id);
    assert.equal(adapted.initialThreats, puzzle.initialThreats, puzzle.id);
  }
});

test('double-threat studies really create multiple threats and no defense escapes', () => {
  for (const puzzle of PUZZLES.filter((item) => item.category === 'double')) {
    const { plies } = playMainLine(puzzle);
    const afterRoot = plies[0].state;
    assert.ok(directImmediateWins(afterRoot, 'silver').length >= 2, puzzle.id);
    assert.equal(directImmediateWins(afterRoot, 'silver').length, puzzle.expectedThreats, puzzle.id);
    for (const defense of directActions(afterRoot)) {
      const next = directApply(afterRoot, defense).state;
      if (next.winner === 'silver') continue;
      assert.equal(next.winner, null, puzzle.id);
      assert.ok(directImmediateWins(next, 'silver').length > 0, `${puzzle.id}: ${actionNotation(defense)} escapes`);
    }
  }
});

test('classic adapter rejects abilities, piercing, mixed swaps and illegal actions', () => {
  const puzzle = PUZZLES[0];
  const state = createPuzzleState(puzzle);
  assert.throws(() => applyPuzzleAction(state, { kind: 'rotate', at: squareIndex('J1'), side: 1, ability: true }), /not legal/);
  assert.throws(() => applyPuzzleAction(state, { kind: 'rotate', at: squareIndex('J1'), side: 1, piercing: true }), /not legal/);
  assert.throws(() => applyPuzzleAction(state, { kind: 'move', from: 0, to: 79 }), /not legal/);
  const mixed = createEmptyState({ silverClass: 'mantis', redClass: 'mantis' });
  putPiece(mixed, 'J1', 'silver', 'sphinx', 'N');
  putPiece(mixed, 'A8', 'red', 'sphinx', 'S');
  putPiece(mixed, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(mixed, 'F8', 'red', 'pharaoh', 'S');
  putPiece(mixed, 'C3', 'silver', 'scarab', 'N');
  putPiece(mixed, 'D3', 'red', 'pyramid', 'E');
  assert.equal(getBaseActions(mixed).some((action) => action.kind === 'swap'), false);
});

test('solver distinguishes an interrupted proof from a proven loss', () => {
  const state = createPuzzleState(forcedPuzzles[0]);
  const interrupted = solveForcedWin(state, { maxSolverMoves: 3, nodeLimit: 0 });
  assert.equal(interrupted.unknown, true);
  assert.equal(interrupted.aborted, true);
  const analysis = analyzeForcedMate(state, { maxSolverMoves: 3, nodeLimit: 0 });
  assert.equal(analysis.status, 'unknown');
  assert.equal(analysis.forced, null);
});
