import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASS_IDS,
  createEmptyState,
  createInitialState,
  putPiece,
  squareIndex,
  applyAction,
  getLegalActions,
  positionKey,
} from '../src/khet/engine.js';
import { findBestAction, evaluateState, WIN_SCORE } from '../src/khet/ai.js';

function sameAction(a, b) {
  return a && b && ['kind', 'from', 'to', 'at', 'target', 'side', 'dir', 'piercing', 'ability', 'classId']
    .every((key) => a[key] === b[key]);
}

test('AI tactical root sweep finds an immediate pharaoh win', () => {
  const state = createEmptyState({ silverClass: 'mantis', redClass: 'badger' });
  putPiece(state, 'J1', 'silver', 'sphinx', 'W');
  putPiece(state, 'A8', 'red', 'sphinx', 'S');
  putPiece(state, 'E8', 'silver', 'pharaoh', 'N');
  putPiece(state, 'E1', 'red', 'pharaoh', 'S');
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  const result = findBestAction(state, { maxDepth: 4, timeMs: 1500 });
  assert.ok(result.action);
  assert.equal(result.immediate, true);
  const applied = applyAction(state, result.action, { validated: true });
  assert.equal(applied.state.winner, 'silver');
});

test('AI uses piercing when every immediate winning line requires it', () => {
  const state = createEmptyState({ silverClass: 'mantis', redClass: 'badger' });
  putPiece(state, 'J1', 'silver', 'sphinx', 'W');
  putPiece(state, 'J8', 'red', 'sphinx', 'W');
  putPiece(state, 'A8', 'silver', 'pharaoh', 'N');
  putPiece(state, 'E1', 'red', 'pharaoh', 'S');
  // Enemy blocker cannot be moved by silver. Normal fire stops here;
  // piercing destroys it and continues to the red pharaoh.
  putPiece(state, 'H1', 'red', 'pyramid', 'S');
  const result = findBestAction(state, { maxDepth: 4, timeMs: 1500 });
  assert.ok(result.action);
  assert.equal(result.action.piercing, true);
  const applied = applyAction(state, result.action, { validated: true });
  assert.equal(applied.state.winner, 'silver');
  assert.ok(applied.laser.hits.some((hit) => hit.at === squareIndex('H1') && hit.effect === 'destroyed'));
});

test('AI rejects immediate friendly fire when a safe legal action exists', () => {
  const state = createEmptyState({ silverClass: 'mantis', redClass: 'badger' });
  putPiece(state, 'J1', 'silver', 'sphinx', 'W');
  putPiece(state, 'A8', 'red', 'sphinx', 'S');
  putPiece(state, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(state, 'F8', 'red', 'pharaoh', 'S');
  const result = findBestAction(state, { maxDepth: 4, timeMs: 1500 });
  assert.ok(result.action);
  const applied = applyAction(state, result.action, { validated: true });
  assert.notEqual(applied.state.winner, 'red');
});

test('AI returns a legal action and never exceeds depth four on the classic board', () => {
  const state = createInitialState({ silverClass: 'badger', redClass: 'butterfly' });
  const legal = getLegalActions(state, { includePiercing: true });
  const result = findBestAction(state, { maxDepth: 4, timeMs: 900, rootLimit: 32 });
  assert.ok(result.action);
  assert.ok(result.depth >= 1 && result.depth <= 4);
  assert.ok(result.nodes > 0);
  assert.ok(legal.some((action) => sameAction(action, result.action)));
  assert.equal(positionKey(state).length > 0, true);
});

test('AI returns a legal action for every one of the ten classes', () => {
  for (const classId of CLASS_IDS) {
    const state = createInitialState({ silverClass: classId, redClass: 'mantis' });
    const legal = getLegalActions(state, { includePiercing: true });
    const result = findBestAction(state, { maxDepth: 2, timeMs: 180, rootLimit: 20 });
    assert.ok(result.action, `${classId} returned no action`);
    assert.ok(legal.some((action) => sameAction(action, result.action)), `${classId} returned an illegal action`);
    assert.ok(result.depth >= 1 && result.depth <= 2);
  }
});

test('static evaluation rewards enemy pharaoh threats and penalizes own exposure', () => {
  const safe = createEmptyState({ silverClass: 'badger', redClass: 'badger' });
  putPiece(safe, 'J1', 'silver', 'sphinx', 'N');
  putPiece(safe, 'A8', 'red', 'sphinx', 'S');
  putPiece(safe, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(safe, 'F8', 'red', 'pharaoh', 'S');
  const safeScore = evaluateState(safe, 'silver');

  const threatened = createEmptyState({ silverClass: 'badger', redClass: 'badger' });
  putPiece(threatened, 'J1', 'silver', 'sphinx', 'W');
  putPiece(threatened, 'A8', 'red', 'sphinx', 'S');
  putPiece(threatened, 'E8', 'silver', 'pharaoh', 'N');
  putPiece(threatened, 'E1', 'red', 'pharaoh', 'S');
  const threatScore = evaluateState(threatened, 'silver');
  assert.ok(threatScore > safeScore + 1000);

  const friendly = createEmptyState({ silverClass: 'badger', redClass: 'badger' });
  putPiece(friendly, 'J1', 'silver', 'sphinx', 'W');
  putPiece(friendly, 'A8', 'red', 'sphinx', 'S');
  putPiece(friendly, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(friendly, 'F8', 'red', 'pharaoh', 'S');
  assert.ok(evaluateState(friendly, 'silver') < safeScore - 1000);
  assert.ok(WIN_SCORE > 100000);
});
