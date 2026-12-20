import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASS_IDS,
  CLASS_META,
  ORIGINAL_CLASS_IDS,
  createEmptyState,
  putPiece,
  squareIndex,
  getBaseActions,
  applyAction,
  actionNotation,
  positionKey,
} from '../src/khet/engine.js';

function safeState(options = {}) {
  const state = createEmptyState(options);
  putPiece(state, 'J1', 'silver', 'sphinx', 'N');
  putPiece(state, 'A8', 'red', 'sphinx', 'S');
  putPiece(state, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(state, 'F8', 'red', 'pharaoh', 'S');
  return state;
}

function ability(state, kind, predicate = () => true) {
  const action = getBaseActions(state).find((item) => item.ability && item.kind === kind && predicate(item));
  assert.ok(action, `Expected legal ${kind} ability`);
  return action;
}

test('class registry contains ten distinct classes with real hero assets', () => {
  assert.equal(CLASS_IDS.length, 10);
  assert.equal(new Set(CLASS_IDS).size, 10);
  assert.deepEqual(CLASS_IDS.slice(0, 3), ORIGINAL_CLASS_IDS);
  for (const classId of CLASS_IDS) {
    assert.notEqual(CLASS_META[classId].testModel, true);
    assert.ok(CLASS_META[classId].cooldown > 0);
    assert.ok(CLASS_META[classId].description.length > 60);
    assert.ok(CLASS_META[classId].color.startsWith('#'));
  }
});

test('owl reverses a distant own non-sphinx piece by 180 degrees and pays four turns', () => {
  const state = safeState({ silverClass: 'owl', redClass: 'badger' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  const action = ability(state, 'rotate', (item) => item.at === squareIndex('C3') && item.side === 2);
  const next = applyAction(state, action).state;
  assert.equal(next.board[squareIndex('C3')].dir, 'S');
  assert.match(actionNotation(action), /C3 180°/);
  // The clicked distant target changes; unrelated own pieces are not an origin
  // and must remain exactly as they were.
  assert.equal(next.board[squareIndex('E1')].dir, state.board[squareIndex('E1')].dir);
  assert.equal(next.board[squareIndex('J1')].dir, state.board[squareIndex('J1')].dir);
  assert.equal(next.cooldowns.silver, 4);
  assert.equal(next.current, 'red');
  assert.ok(!getBaseActions(state).some((item) => item.ability && item.at === squareIndex('J1')));
});

test('scorpion stun removes exactly one target turn while preserving other actions', () => {
  const state = safeState({ silverClass: 'scorpion', redClass: 'badger' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  putPiece(state, 'D3', 'red', 'pyramid', 'E');
  const target = squareIndex('D3');
  const next = applyAction(state, ability(state, 'sting', (item) => item.at === target)).state;
  assert.equal(next.board[target].stun, 1);
  assert.equal(next.cooldowns.silver, 5);
  assert.equal(next.current, 'red');
  assert.ok(!getBaseActions(next).some((item) => !item.ability && (item.from === target || item.at === target)));

  const redRotation = getBaseActions(next).find((item) => !item.ability && item.kind === 'rotate' && item.at === squareIndex('F8'));
  const recovered = applyAction(next, redRotation).state;
  assert.equal(recovered.board[target].stun, 0);
  assert.equal(recovered.current, 'silver');
});

test('crocodile shield absorbs one pharaoh hit and the next hit wins', () => {
  const state = createEmptyState({ silverClass: 'crocodile', redClass: 'badger' });
  putPiece(state, 'J1', 'silver', 'sphinx', 'N');
  putPiece(state, 'E8', 'red', 'sphinx', 'S');
  putPiece(state, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(state, 'F8', 'red', 'pharaoh', 'S');
  const pharaoh = squareIndex('E1');
  const guarded = applyAction(state, ability(state, 'guard', (item) => item.at === pharaoh)).state;
  assert.equal(guarded.board[pharaoh].shielded, true);
  assert.equal(guarded.cooldowns.silver, 7);
  assert.ok(!getBaseActions({ ...guarded, current: 'silver', cooldowns: { ...guarded.cooldowns, silver: 0 } }).some((item) => item.kind === 'guard'));

  const redRotation = getBaseActions(guarded).find((item) => !item.ability && item.kind === 'rotate' && item.at === squareIndex('F8'));
  const absorbed = applyAction(guarded, redRotation);
  assert.equal(absorbed.state.winner, null);
  assert.equal(absorbed.state.board[pharaoh].shielded, false);
  assert.equal(absorbed.laser.effect, 'shielded');
  assert.equal(absorbed.laser.hits.at(-1).effect, 'shielded');

  const silverRotation = getBaseActions(absorbed.state).find((item) => !item.ability && item.kind === 'rotate' && item.at === pharaoh);
  const silverTurn = applyAction(absorbed.state, silverRotation).state;
  const secondRedRotation = getBaseActions(silverTurn).find((item) => !item.ability && item.kind === 'rotate' && item.at === squareIndex('F8'));
  const lethal = applyAction(silverTurn, secondRedRotation).state;
  assert.equal(lethal.winner, 'red');
});

test('fox feint moves orthogonally and faces the movement direction', () => {
  const state = safeState({ silverClass: 'fox', redClass: 'badger' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  const from = squareIndex('C3');
  const to = squareIndex('D3');
  assert.ok(!getBaseActions(state).some((item) => item.kind === 'feint' && item.from === from && item.to === squareIndex('D4')));
  const next = applyAction(state, ability(state, 'feint', (item) => item.from === from && item.to === to)).state;
  assert.equal(next.board[from], null);
  assert.equal(next.board[to].dir, 'E');
  assert.equal(next.cooldowns.silver, 5);
});

test('rhino charge destroys a legal target, occupies its square and records the loss', () => {
  const state = safeState({ silverClass: 'rhino', redClass: 'phoenix' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  putPiece(state, 'D3', 'red', 'anubis', 'S');
  const from = squareIndex('C3');
  const to = squareIndex('D3');
  const next = applyAction(state, ability(state, 'charge', (item) => item.from === from && item.to === to)).state;
  assert.equal(next.board[from], null);
  assert.equal(next.board[to].owner, 'silver');
  assert.equal(next.board[to].type, 'pyramid');
  assert.equal(next.graveyard.red.length, 1);
  assert.equal(next.graveyard.red[0].type, 'anubis');
  assert.equal(next.cooldowns.silver, 6);
});

test('elephant pushes an adjacent enemy one square while the origin stays put', () => {
  const state = safeState({ silverClass: 'elephant', redClass: 'badger' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  putPiece(state, 'D3', 'red', 'pyramid', 'E');
  const from = squareIndex('C3');
  const target = squareIndex('D3');
  const destination = squareIndex('E3');
  const next = applyAction(state, ability(state, 'push', (item) => item.from === from && item.at === target)).state;
  assert.equal(next.board[from].owner, 'silver');
  assert.equal(next.board[target], null);
  assert.equal(next.board[destination].owner, 'red');
  assert.equal(next.board[destination].dir, 'E');
  assert.equal(next.cooldowns.silver, 5);

  const blocked = safeState({ silverClass: 'elephant', redClass: 'badger' });
  putPiece(blocked, 'C3', 'silver', 'pyramid', 'N');
  putPiece(blocked, 'D3', 'red', 'pyramid', 'E');
  putPiece(blocked, 'E3', 'red', 'scarab', 'N');
  assert.ok(!getBaseActions(blocked).some((item) => item.kind === 'push' && item.from === from && item.at === target));
});

test('phoenix revives the latest laser loss on a legal empty square', () => {
  const state = createEmptyState({ silverClass: 'phoenix', redClass: 'badger', current: 'red' });
  putPiece(state, 'J1', 'silver', 'sphinx', 'N');
  putPiece(state, 'C8', 'red', 'sphinx', 'S');
  putPiece(state, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(state, 'F8', 'red', 'pharaoh', 'S');
  putPiece(state, 'C3', 'silver', 'pyramid', 'E');
  const redRotation = getBaseActions(state).find((item) => !item.ability && item.kind === 'rotate' && item.at === squareIndex('F8'));
  const lost = applyAction(state, redRotation);
  assert.equal(lost.state.board[squareIndex('C3')], null);
  assert.equal(lost.state.graveyard.silver.length, 1);
  assert.equal(lost.state.graveyard.silver[0].type, 'pyramid');

  const destination = squareIndex('D4');
  const revived = applyAction(lost.state, ability(lost.state, 'revive', (item) => item.at === destination)).state;
  assert.equal(revived.board[destination].type, 'pyramid');
  assert.equal(revived.board[destination].dir, 'E');
  assert.equal(revived.graveyard.silver.length, 0);
  assert.equal(revived.cooldowns.silver, 8);
});

test('position keys and notation include new statuses, graveyard and ability actions', () => {
  const state = safeState({ silverClass: 'scorpion', redClass: 'phoenix' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  putPiece(state, 'D3', 'red', 'pyramid', 'E');
  const baseKey = positionKey(state);
  const next = applyAction(state, ability(state, 'sting')).state;
  assert.notEqual(positionKey(next), baseKey);
  assert.match(actionNotation(next.lastAction), /C3.*D3/);
  assert.match(actionNotation({ kind: 'guard', at: squareIndex('E1'), ability: true, classId: 'crocodile' }), /E1/);
  assert.match(actionNotation({ kind: 'revive', at: squareIndex('D4'), ability: true, classId: 'phoenix' }), /D4/);
});
