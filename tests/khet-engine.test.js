import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLASS_META,
  createEmptyState,
  createInitialState,
  countPieces,
  getBaseActions,
  getLegalActions,
  applyAction,
  traceLaser,
  putPiece,
  squareIndex,
  squareName,
  pyramidReflect,
  scarabReflect,
  positionKey,
  actionNotation,
  cloneState,
} from '../src/khet/engine.js';

function hasAction(actions, expected) {
  return actions.some((action) => Object.entries(expected).every(([key, value]) => action[key] === value));
}

function safeState(options = {}) {
  const state = createEmptyState(options);
  putPiece(state, 'J1', 'silver', 'sphinx', 'N');
  putPiece(state, 'A8', 'red', 'sphinx', 'S');
  putPiece(state, 'E1', 'silver', 'pharaoh', 'N');
  putPiece(state, 'F8', 'red', 'pharaoh', 'S');
  return state;
}

test('classic Khet 2.0 setup has the correct pieces and silver moves first', () => {
  const state = createInitialState();
  assert.equal(state.current, 'silver');
  assert.equal(state.board.filter(Boolean).length, 26);
  for (const owner of ['silver', 'red']) {
    assert.equal(countPieces(state.board, owner), 13);
    assert.equal(countPieces(state.board, owner, 'pyramid'), 7);
    assert.equal(countPieces(state.board, owner, 'scarab'), 2);
    assert.equal(countPieces(state.board, owner, 'anubis'), 2);
    assert.equal(countPieces(state.board, owner, 'pharaoh'), 1);
    assert.equal(countPieces(state.board, owner, 'sphinx'), 1);
  }
  assert.equal(state.board[squareIndex('H5')].type, 'pyramid');
  assert.equal(state.board[squareIndex('G8')].type, 'anubis');
});

test('classic pieces use their intended hero portrait keys', () => {
  const state = createInitialState();
  const expected = { pharaoh: 'mantis', anubis: 'turtle', pyramid: 'butterfly', scarab: 'badger' };
  for (const [type, hero] of Object.entries(expected)) {
    const pieces = state.board.filter((piece) => piece?.type === type);
    assert.ok(pieces.length > 0);
    assert.ok(pieces.every((piece) => piece.hero === hero), `${type} must use the ${hero} portrait`);
  }
});

test('pieces move one square in eight directions but cannot occupy another piece', () => {
  const state = createInitialState();
  const actions = getBaseActions(state);
  const from = squareIndex('C1');
  assert.ok(hasAction(actions, { kind: 'move', from, to: squareIndex('D2') }));
  assert.ok(hasAction(actions, { kind: 'move', from, to: squareIndex('C2') }));
  assert.ok(!hasAction(actions, { kind: 'move', from, to: squareIndex('D1') }));
  assert.ok(!hasAction(actions, { kind: 'move', from, to: squareIndex('E3') }));
});

test('restricted ankh and Eye of Horus squares reject the opposing color', () => {
  const state = safeState();
  putPiece(state, 'B2', 'silver', 'pyramid', 'N');
  const actions = getBaseActions(state);
  const from = squareIndex('B2');
  for (const target of ['A1', 'A2', 'A3']) {
    assert.ok(!hasAction(actions, { kind: 'move', from, to: squareIndex(target) }), target);
  }
  assert.ok(hasAction(actions, { kind: 'move', from, to: squareIndex('B1') }));
  assert.ok(hasAction(actions, { kind: 'move', from, to: squareIndex('C3') }));
});

test('sphinx only rotates to an inward firing direction', () => {
  const state = createInitialState();
  const actions = getBaseActions(state).filter((action) => action.kind === 'rotate' && action.at === squareIndex('J1'));
  assert.equal(actions.length, 1);
  assert.equal(actions[0].side, -1);
  const { state: next } = applyAction(state, actions[0]);
  assert.equal(next.board[squareIndex('J1')].dir, 'W');
});

test('scarab swaps only with a friendly pyramid or Anubis without rotating either', () => {
  const state = safeState();
  putPiece(state, 'C3', 'silver', 'scarab', 'W');
  putPiece(state, 'D3', 'silver', 'pyramid', 'E');
  const from = squareIndex('C3');
  const to = squareIndex('D3');
  assert.ok(hasAction(getBaseActions(state), { kind: 'swap', from, to }));
  const { state: next } = applyAction(state, { kind: 'swap', from, to });
  assert.equal(next.board[from].type, 'pyramid');
  assert.equal(next.board[from].dir, 'E');
  assert.equal(next.board[to].type, 'scarab');
  assert.equal(next.board[to].dir, 'W');

  const enemy = safeState();
  putPiece(enemy, 'C3', 'silver', 'scarab', 'W');
  putPiece(enemy, 'D3', 'red', 'pyramid', 'E');
  assert.ok(!hasAction(getBaseActions(enemy), { kind: 'swap', from, to }));
  assert.throws(() => applyAction(enemy, { kind: 'swap', from, to }), /Illegal swap/);
});

test('scarab cannot swap with pharaoh, scarab, echo, or into an illegal zone for either piece', () => {
  const state = safeState();
  putPiece(state, 'C3', 'silver', 'scarab', 'N');
  putPiece(state, 'D3', 'red', 'pharaoh', 'S');
  putPiece(state, 'C4', 'red', 'scarab', 'E');
  putPiece(state, 'B3', 'silver', 'echo', 'N', { temporary: true });
  let actions = getBaseActions(state);
  const from = squareIndex('C3');
  assert.ok(!hasAction(actions, { kind: 'swap', from, to: squareIndex('D3') }));
  assert.ok(!hasAction(actions, { kind: 'swap', from, to: squareIndex('C4') }));
  assert.ok(!hasAction(actions, { kind: 'swap', from, to: squareIndex('B3') }));

  const zones = safeState();
  putPiece(zones, 'B1', 'silver', 'scarab', 'N');
  putPiece(zones, 'C2', 'red', 'pyramid', 'N');
  actions = getBaseActions(zones);
  assert.ok(!hasAction(actions, { kind: 'swap', from: squareIndex('B1'), to: squareIndex('C2') }));
});

test('pyramid reflection map covers two mirrored faces and two vulnerable faces per orientation', () => {
  assert.deepEqual(
    ['N', 'E', 'S', 'W'].map((dir) => pyramidReflect('N', dir)),
    [null, null, 'E', 'N'],
  );
  assert.deepEqual(
    ['N', 'E', 'S', 'W'].map((dir) => pyramidReflect('W', dir)),
    [null, 'N', 'W', null],
  );
  assert.deepEqual(
    ['N', 'E', 'S', 'W'].map((dir) => pyramidReflect('S', dir)),
    ['W', 'S', null, null],
  );
  assert.deepEqual(
    ['N', 'E', 'S', 'W'].map((dir) => pyramidReflect('E', dir)),
    ['E', null, null, 'S'],
  );

  const board = Array(80).fill(null);
  const state = createEmptyState();
  state.board = board;
  putPiece(state, 'A1', 'silver', 'sphinx', 'E');
  putPiece(state, 'C1', 'silver', 'pyramid', 'W');
  const reflected = traceLaser(state.board, 'silver');
  assert.equal(reflected.hits.length, 0);
  assert.equal(reflected.reflections[0].to, 'N');

  const vulnerable = cloneState(state);
  vulnerable.board[squareIndex('C1')].dir = 'N';
  const destroyed = traceLaser(vulnerable.board, 'silver', { destroy: true });
  assert.equal(destroyed.effect, 'destroyed');
  assert.equal(destroyed.hits[0].type, 'pyramid');
  assert.equal(vulnerable.board[squareIndex('C1')], null);
});

test('scarab always reflects and cannot be destroyed', () => {
  assert.equal(scarabReflect('N', 'N'), 'W');
  assert.equal(scarabReflect('N', 'S'), 'E');
  assert.equal(scarabReflect('N', 'E'), 'S');
  assert.equal(scarabReflect('N', 'W'), 'N');
  const state = createEmptyState();
  putPiece(state, 'A1', 'silver', 'sphinx', 'E');
  putPiece(state, 'C1', 'red', 'scarab', 'N');
  const laser = traceLaser(state.board, 'silver', { destroy: true });
  assert.equal(laser.hits.length, 0);
  assert.equal(laser.reflections[0].to, 'S');
  assert.ok(state.board[squareIndex('C1')]);
});

test('Anubis absorbs a frontal hit but dies from side or rear', () => {
  const frontal = createEmptyState();
  putPiece(frontal, 'A1', 'silver', 'sphinx', 'E');
  putPiece(frontal, 'C1', 'red', 'anubis', 'W');
  const absorbed = traceLaser(frontal.board, 'silver', { piercing: true, destroy: true });
  assert.equal(absorbed.effect, 'absorbed');
  assert.ok(frontal.board[squareIndex('C1')]);

  const side = cloneState(frontal);
  side.board[squareIndex('C1')].dir = 'N';
  const destroyed = traceLaser(side.board, 'silver', { piercing: true, destroy: true });
  assert.equal(destroyed.hits[0].effect, 'destroyed');
  assert.equal(side.board[squareIndex('C1')], null);
});

test('piercing laser destroys multiple pieces and continues, while normal laser stops', () => {
  const state = createEmptyState();
  putPiece(state, 'A1', 'silver', 'sphinx', 'E');
  putPiece(state, 'C1', 'silver', 'pyramid', 'N');
  putPiece(state, 'E1', 'red', 'anubis', 'N');
  putPiece(state, 'G1', 'red', 'pharaoh', 'S');

  const normalBoard = state.board.map((piece) => (piece ? { ...piece } : null));
  const normal = traceLaser(normalBoard, 'silver', { destroy: true });
  assert.equal(normal.hits.length, 1);
  assert.equal(normal.hits[0].at, squareIndex('C1'));

  const piercing = traceLaser(state.board, 'silver', { piercing: true, destroy: true });
  assert.deepEqual(piercing.hits.map((hit) => hit.effect), ['destroyed', 'destroyed', 'pharaoh']);
  assert.equal(piercing.loser, 'red');
  assert.equal(state.board[squareIndex('C1')], null);
  assert.equal(state.board[squareIndex('E1')], null);
  assert.ok(state.board[squareIndex('G1')]);
});

test('piercing laser still stops at a frontal Anubis shield', () => {
  const state = createEmptyState();
  putPiece(state, 'A1', 'silver', 'sphinx', 'E');
  putPiece(state, 'C1', 'red', 'anubis', 'W');
  putPiece(state, 'E1', 'red', 'pharaoh', 'S');
  const laser = traceLaser(state.board, 'silver', { piercing: true, destroy: true });
  assert.equal(laser.effect, 'absorbed');
  assert.equal(laser.loser, null);
  assert.ok(state.board[squareIndex('E1')]);
});

test('hitting either pharaoh makes its owner lose, including friendly fire', () => {
  const friendly = createEmptyState();
  putPiece(friendly, 'A1', 'silver', 'sphinx', 'E');
  putPiece(friendly, 'C1', 'silver', 'pharaoh', 'N');
  putPiece(friendly, 'J3', 'silver', 'pyramid', 'N');
  const self = applyAction(friendly, { kind: 'rotate', at: squareIndex('J3'), side: 1 });
  assert.equal(self.state.winner, 'red');
  assert.equal(self.state.winReason, 'self');

  const enemy = createEmptyState();
  putPiece(enemy, 'A1', 'silver', 'sphinx', 'E');
  putPiece(enemy, 'C1', 'red', 'pharaoh', 'S');
  putPiece(enemy, 'J3', 'silver', 'pyramid', 'N');
  const win = applyAction(enemy, { kind: 'rotate', at: squareIndex('J3'), side: 1 });
  assert.equal(win.state.winner, 'silver');
  assert.equal(win.state.winReason, 'pharaoh');
});

test('mantis piercing costs five own turns and has legal armed action variants', () => {
  const state = safeState({ silverClass: 'mantis', redClass: 'badger' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  putPiece(state, 'C7', 'red', 'pyramid', 'S');
  const armed = getLegalActions(state, { includePiercing: true }).filter((action) => action.piercing);
  assert.ok(armed.length > 0);
  const action = { kind: 'rotate', at: squareIndex('C3'), side: 1, piercing: true };
  const first = applyAction(state, action).state;
  assert.equal(first.cooldowns.silver, CLASS_META.mantis.cooldown);
  assert.equal(first.current, 'red');
  const second = applyAction(first, { kind: 'rotate', at: squareIndex('C7'), side: 1 }).state;
  assert.equal(second.current, 'silver');
  assert.equal(second.cooldowns.silver, CLASS_META.mantis.cooldown - 1);
  assert.equal(getLegalActions(second, { includePiercing: true }).some((item) => item.piercing), false);
});

test('badger deploys only on empty legal cells, pays seven turns, and echo reflects once then vanishes', () => {
  const state = safeState({ silverClass: 'badger', redClass: 'mantis' });
  const actions = getBaseActions(state);
  assert.ok(hasAction(actions, { kind: 'deploy', at: squareIndex('C3'), dir: 'N' }));
  assert.ok(!hasAction(actions, { kind: 'deploy', at: squareIndex('A1'), dir: 'N' }));
  assert.ok(!hasAction(actions, { kind: 'deploy', at: squareIndex('E1'), dir: 'N' }));
  const deployed = applyAction(state, { kind: 'deploy', at: squareIndex('C3'), dir: 'N' }).state;
  assert.equal(deployed.cooldowns.silver, CLASS_META.badger.cooldown);
  assert.equal(deployed.board[squareIndex('C3')].type, 'echo');
  assert.equal(getBaseActions(deployed).some((action) => action.kind === 'deploy'), false);

  const physics = createEmptyState();
  putPiece(physics, 'A1', 'silver', 'sphinx', 'E');
  putPiece(physics, 'C1', 'silver', 'echo', 'E', { temporary: true });
  putPiece(physics, 'C4', 'red', 'pharaoh', 'S');
  const laser = traceLaser(physics.board, 'silver', { destroy: true });
  assert.equal(laser.hits[0].effect, 'echo');
  assert.equal(laser.hits[1].effect, 'pharaoh');
  assert.equal(physics.board[squareIndex('C1')], null);
});

test('butterfly flies exactly two squares over an occupied midpoint but not onto an occupied destination', () => {
  const state = safeState({ silverClass: 'butterfly', redClass: 'mantis' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  putPiece(state, 'D4', 'red', 'scarab', 'E');
  const from = squareIndex('C3');
  const to = squareIndex('E5');
  assert.ok(hasAction(getBaseActions(state), { kind: 'fly', from, to }));
  assert.ok(!hasAction(getBaseActions(state), { kind: 'move', from, to }));
  const flown = applyAction(state, { kind: 'fly', from, to }).state;
  assert.equal(flown.board[to].type, 'pyramid');
  assert.equal(flown.board[from], null);
  assert.equal(flown.cooldowns.silver, CLASS_META.butterfly.cooldown);

  const blocked = safeState({ silverClass: 'butterfly', redClass: 'mantis' });
  putPiece(blocked, 'C3', 'silver', 'pyramid', 'N');
  putPiece(blocked, 'E5', 'red', 'anubis', 'S');
  assert.ok(!hasAction(getBaseActions(blocked), { kind: 'fly', from, to }));
});

test('cooldowns become ready again after the full number of own turns', () => {
  let state = safeState({ silverClass: 'mantis', redClass: 'badger' });
  putPiece(state, 'C3', 'silver', 'pyramid', 'N');
  putPiece(state, 'C7', 'red', 'pyramid', 'S');
  state = applyAction(state, { kind: 'rotate', at: squareIndex('C3'), side: 1, piercing: true }).state;
  for (const expected of [4, 3, 2, 1, 0]) {
    state = applyAction(state, { kind: 'rotate', at: squareIndex('C7'), side: 1 }).state;
    assert.equal(state.current, 'silver');
    assert.equal(state.cooldowns.silver, expected);
    if (expected > 0) state = applyAction(state, { kind: 'rotate', at: squareIndex('C3'), side: 1 }).state;
  }
  assert.equal(state.cooldowns.silver, 0);
  assert.ok(getLegalActions(state, { includePiercing: true }).some((action) => action.piercing));
});

test('position key includes sides, orientations, classes, cooldowns and player to move', () => {
  const state = createInitialState();
  const key = positionKey(state);
  const rotated = cloneState(state);
  rotated.board[squareIndex('C1')].dir = 'N';
  assert.notEqual(positionKey(rotated), key);
  const cooldown = cloneState(state);
  cooldown.cooldowns.silver = 2;
  assert.notEqual(positionKey(cooldown), key);
  const turn = cloneState(state);
  turn.current = 'red';
  assert.notEqual(positionKey(turn), key);
});

test('action notation identifies every class action', () => {
  assert.equal(actionNotation({ kind: 'move', from: squareIndex('C1'), to: squareIndex('D2') }), 'C1 → D2');
  assert.equal(actionNotation({ kind: 'fly', from: squareIndex('C1'), to: squareIndex('E3') }), 'C1 ⇢ E3');
  assert.equal(actionNotation({ kind: 'deploy', at: squareIndex('D4'), dir: 'N' }), '◇ D4 ↑');
  assert.equal(actionNotation({ kind: 'rotate', at: squareIndex('D4'), side: 1, piercing: true }), '⚡ D4 ↻');
  assert.equal(squareName(squareIndex('J8')), 'J8');
});
