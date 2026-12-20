import test from 'node:test';
import assert from 'node:assert/strict';
import {
  actionNotation,
  applyAction,
  createEmptyState,
  getBaseActions,
  putPiece,
  squareIndex,
  squareName,
  toIndex,
} from '../src/khet/engine.js';
import {
  analyzeForcedMate,
  applyPuzzleAction,
  createPuzzleState,
  getPuzzleActions,
  hydratePuzzleAction,
  solveForcedWin,
} from '../src/khet/puzzle-engine.js';
import { PUZZLES } from '../src/khet/puzzles.js';

const matePuzzles = PUZZLES.filter((puzzle) => puzzle.category === 'mate');
const reflectionPuzzles = PUZZLES.filter((puzzle) => puzzle.category === 'reflection');

function playMainLine(puzzle) {
  let state = createPuzzleState(puzzle);
  const plies = [];
  for (const spec of puzzle.solution) {
    const action = hydratePuzzleAction(spec);
    assert.ok(getPuzzleActions(state).some((legal) => actionNotation(legal) === actionNotation(action)), `${puzzle.id}: illegal ${actionNotation(action)}`);
    const applied = applyPuzzleAction(state, action);
    plies.push({ owner: state.current, action, laser: applied.laser, state: applied.state });
    state = applied.state;
  }
  return { state, plies };
}

// Deliberately independent of puzzle-engine.js: build from the authored piece
// list and use the production engine's normal validated action application.
function directClassicState(puzzle) {
  const state = createEmptyState({ silverClass: 'mantis', redClass: 'mantis', current: 'silver' });
  for (const piece of puzzle.pieces) putPiece(state, piece.square, piece.owner, piece.type, piece.dir);
  return state;
}

function directActions(state) {
  return getBaseActions(state).filter((action) => (
    ['move', 'swap', 'rotate'].includes(action.kind) && !action.ability && !action.piercing
  ));
}

function directApply(state, action) {
  return applyAction(state, action, { recordLaser: false, collectPoints: false }).state;
}

function independentForcedWin(state, solverMovesLeft, stats, ply = 0) {
  assert.ok(ply <= 5, 'mate in three may not exceed five plies');
  if (state.winner) return state.winner === 'silver';
  if (solverMovesLeft <= 0) return false;
  const actions = directActions(state);
  if (state.current === 'silver') {
    return actions.some((action) => {
      const next = directApply(state, action);
      if (next.winner === 'silver') return true;
      if (next.winner || solverMovesLeft === 1) return false;
      return independentForcedWin(next, solverMovesLeft - 1, stats, ply + 1);
    });
  }

  // AND node: a single legal defense that avoids loss refutes the claim.
  for (const action of actions) {
    stats.defenses++;
    const next = directApply(state, action);
    if (next.winner === 'silver') continue;
    if (next.winner) return false;
    if (!independentForcedWin(next, solverMovesLeft, stats, ply + 1)) return false;
  }
  return true;
}

test('puzzle library has unique, complete classic definitions', () => {
  assert.equal(PUZZLES.length, 6);
  assert.equal(matePuzzles.length, 3);
  assert.equal(reflectionPuzzles.length, 3);
  assert.equal(new Set(PUZZLES.map((puzzle) => puzzle.id)).size, PUZZLES.length);
  for (const puzzle of PUZZLES) {
    assert.equal(puzzle.solver, 'silver');
    assert.equal(puzzle.current, 'silver');
    assert.equal(puzzle.hints.length, 3, puzzle.id);
    assert.equal(puzzle.steps.length, puzzle.solution.length, puzzle.id);
    assert.ok(puzzle.goal.length > 30);
    assert.ok(puzzle.idea.length > 30);
    const state = createPuzzleState(puzzle);
    assert.equal(state.winner, null);
    assert.ok(state.board.every((piece) => !piece || (
      !piece.temporary && !piece.stun && !piece.shielded && piece.type !== 'echo'
    )));
    assert.ok(getPuzzleActions(state).every((action) => !action.ability && !action.piercing));
    assert.ok(getBaseActions(state).every((action) => !action.ability));
  }
});

test('every authored main line is legal and reaches its stated goal', () => {
  for (const puzzle of PUZZLES) {
    const { state, plies } = playMainLine(puzzle);
    assert.equal(state.winner, 'silver', puzzle.id);
    assert.equal(plies.filter((ply) => ply.owner === 'silver').length, puzzle.maxSolverMoves, puzzle.id);
    assert.ok(plies.every((ply) => !ply.action.ability && !ply.action.piercing), puzzle.id);
    if (puzzle.id === 'scarab-swap') {
      const shield = plies[0].laser.hits.find((hit) => hit.at === squareIndex('J7'));
      assert.equal(shield?.effect, 'absorbed', 'the first beam must use intrinsic frontal Anubis immunity');
    }
    if (puzzle.category === 'reflection') {
      const laser = plies.at(-1).laser;
      assert.equal(laser.reflections.length, puzzle.expectedReflections, puzzle.id);
      const first = laser.points[0];
      const pharaoh = laser.hits.find((hit) => hit.effect === 'pharaoh');
      const actualPath = [
        squareName(toIndex(first.r, first.c)),
        ...laser.reflections.map((reflection) => squareName(reflection.at)),
        squareName(pharaoh.at),
      ].join(' → ');
      assert.equal(actualPath, puzzle.reflectionPath, puzzle.id);
    }
  }
});

test('all three mate puzzles are forced at exactly three solver moves', () => {
  for (const puzzle of matePuzzles) {
    const state = createPuzzleState(puzzle);
    const analysis = analyzeForcedMate(state, { maxSolverMoves: 3, solver: 'silver', nodeLimit: 500000 });
    assert.equal(analysis.aborted, false, puzzle.id);
    assert.equal(analysis.status, 'win', puzzle.id);
    assert.equal(analysis.forced, true, puzzle.id);
    assert.equal(analysis.minimalMoves, puzzle.expectedMinimalMoves, puzzle.id);
    assert.ok(analysis.nodes > 0);
    assert.ok(analysis.responses > 0);
  }
});

test('independent engine-only AND/OR replay certifies every mate and all defenses', () => {
  for (const puzzle of matePuzzles) {
    const initial = directClassicState(puzzle);
    assert.equal(independentForcedWin(initial, 2, { defenses: 0 }), false, `${puzzle.id}: mate in two must not exist`);
    const stats = { defenses: 0 };
    assert.equal(independentForcedWin(initial, 3, stats), true, puzzle.id);
    assert.ok(stats.defenses > 0, puzzle.id);

    const winningRoots = directActions(initial).filter((action) => {
      const next = directApply(initial, action);
      return next.winner === 'silver' || (!next.winner && independentForcedWin(next, 2, { defenses: 0 }, 1));
    });
    assert.equal(winningRoots.length, puzzle.expectedRootWinningActions, puzzle.id);
    assert.equal(actionNotation(winningRoots[0]), actionNotation(hydratePuzzleAction(puzzle.solution[0])), puzzle.id);
  }
});

test('main-line hints match the independent winning-action count at every Silver ply', () => {
  for (const puzzle of matePuzzles) {
    let state = directClassicState(puzzle);
    for (let index = 0; index < puzzle.solution.length; index++) {
      if (index % 2 === 0) {
        const solverMove = index / 2;
        const left = 3 - solverMove;
        const wins = directActions(state).filter((action) => {
          const next = directApply(state, action);
          return next.winner === 'silver' || (
            !next.winner && left > 1 && independentForcedWin(next, left - 1, { defenses: 0 }, index + 1)
          );
        });
        assert.equal(wins.length, puzzle.expectedMainLineWinningActions[solverMove], `${puzzle.id}: Silver ply ${solverMove + 1}`);
        assert.ok(wins.some((action) => actionNotation(action) === actionNotation(hydratePuzzleAction(puzzle.solution[index]))), puzzle.id);

        if (puzzle.id === 'third-horizontal' && index === 4) {
          const pharaohActions = directActions(state).filter((action) => actionNotation(action).startsWith('C5 '));
          assert.equal(pharaohActions.length, 10);
          assert.ok(pharaohActions.every((action) => directApply(state, action).winner === 'silver'), 'hint says every legal C5 action wins');
        }
      }
      state = directApply(state, hydratePuzzleAction(puzzle.solution[index]));
    }
    assert.equal(state.winner, 'silver', puzzle.id);
  }
});

test('each puzzle has the documented number of winning first actions', () => {
  for (const puzzle of PUZZLES) {
    const state = createPuzzleState(puzzle);
    let winning = 0;
    for (const action of getPuzzleActions(state)) {
      const next = applyPuzzleAction(state, action, { recordLaser: false, collectPoints: false }).state;
      if (next.winner === 'silver') {
        winning++;
        continue;
      }
      if (next.winner || puzzle.category !== 'mate') continue;
      const defense = solveForcedWin(next, { maxSolverMoves: 2, solver: 'silver', nodeLimit: 500000 });
      assert.equal(defense.aborted, false, `${puzzle.id}: ${actionNotation(action)}`);
      if (defense.win) winning++;
    }
    assert.equal(winning, puzzle.expectedRootWinningActions, puzzle.id);
  }
});

test('reflection puzzles have one immediate win with the exact authored reflection count', () => {
  for (const puzzle of reflectionPuzzles) {
    const state = createPuzzleState(puzzle);
    const wins = [];
    for (const action of getPuzzleActions(state)) {
      const applied = applyPuzzleAction(state, action);
      if (applied.state.winner === 'silver') wins.push({ action, laser: applied.laser });
    }
    assert.equal(wins.length, 1, puzzle.id);
    assert.equal(wins[0].laser.reflections.length, puzzle.expectedReflections, puzzle.id);
    assert.equal(actionNotation(wins[0].action), actionNotation(hydratePuzzleAction(puzzle.solution[0])), puzzle.id);
  }
});

test('classic puzzle adapter rejects abilities, piercing and illegal actions', () => {
  const puzzle = PUZZLES[0];
  const state = createPuzzleState(puzzle);
  assert.throws(() => applyPuzzleAction(state, { kind: 'rotate', at: 23, side: 1, ability: true }), /not legal/);
  assert.throws(() => applyPuzzleAction(state, { kind: 'rotate', at: 23, side: 1, piercing: true }), /not legal/);
  assert.throws(() => applyPuzzleAction(state, { kind: 'move', from: 0, to: 79 }), /not legal/);
});

test('solver distinguishes an interrupted proof from a proven loss', () => {
  const state = createPuzzleState(matePuzzles[0]);
  const interrupted = solveForcedWin(state, { maxSolverMoves: 3, nodeLimit: 0 });
  assert.equal(interrupted.unknown, true);
  assert.equal(interrupted.aborted, true);
  const analysis = analyzeForcedMate(state, { maxSolverMoves: 3, nodeLimit: 0 });
  assert.equal(analysis.status, 'unknown');
  assert.equal(analysis.forced, null);
});
