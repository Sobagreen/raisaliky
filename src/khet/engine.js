import { CLASS_IDS, CLASS_META } from './classes.js';

export { CLASS_IDS, CLASS_META, ORIGINAL_CLASS_IDS } from './classes.js';

export const ROWS = 8;
export const COLS = 10;
export const OWNERS = ['silver', 'red'];
export const DIRECTIONS = ['N', 'E', 'S', 'W'];

export const PIECE_META = {
  pharaoh: { name: 'Фараон', hero: 'mantis', symbol: '♔', description: 'Если луч касается фараона, его владелец проигрывает — даже при дружественном огне.' },
  anubis: { name: 'Анубис', hero: 'turtle', symbol: '⬟', description: 'Фронт поглощает лазер. Бок или тыл уничтожают Анубиса.' },
  pyramid: { name: 'Пирамида', hero: 'butterfly', symbol: '◩', description: 'Одно диагональное зеркало: две стороны отражают, две другие уязвимы.' },
  scarab: { name: 'Скарабей', hero: 'badger', symbol: '∞', description: 'Два зеркала, неуничтожим лучом. Может меняться местами только с соседней своей пирамидой или своим Анубисом.' },
  sphinx: { name: 'Сфинкс', hero: 'sphinx', symbol: '➤', description: 'Неподвижный источник лазера. За ход можно только повернуть его внутрь поля.' },
  echo: { name: 'Эхо-зеркало', hero: 'echo', symbol: '◇', description: 'Фигура класса медоеда. Отражает любой луч один раз и самоуничтожается. Ей нельзя ходить или меняться местами.' },
};

export const DIR_VECTORS = {
  N: [1, 0],
  E: [0, 1],
  S: [-1, 0],
  W: [0, -1],
};

const STEP_VECTORS = [
  [1, 0], [1, 1], [0, 1], [-1, 1],
  [-1, 0], [-1, -1], [0, -1], [1, -1],
];

const LEFT_TURN = { N: 'W', W: 'S', S: 'E', E: 'N' };
const RIGHT_TURN = { N: 'E', E: 'S', S: 'W', W: 'N' };
const DIR_ARROWS = { N: '↑', E: '→', S: '↓', W: '←' };

// Key: pyramid facing; nested key: laser travel direction; value: outgoing direction.
// Directions absent from this map strike a vulnerable face.
export const PYRAMID_REFLECTIONS = {
  N: { S: 'E', W: 'N' },
  W: { E: 'N', S: 'W' },
  S: { E: 'S', N: 'W' },
  E: { W: 'S', N: 'E' },
};

export function opponent(owner) {
  return owner === 'silver' ? 'red' : 'silver';
}

export function otherOwner(owner) {
  return opponent(owner);
}

export function inside(r, c) {
  return r >= 0 && r < ROWS && c >= 0 && c < COLS;
}

export function toIndex(r, c) {
  return r * COLS + c;
}

export function toCoords(at) {
  return { r: Math.floor(at / COLS), c: at % COLS };
}

export function squareName(at) {
  const { r, c } = toCoords(at);
  return `${String.fromCharCode(65 + c)}${r + 1}`;
}

export function squareIndex(name) {
  const match = /^([A-J])([1-8])$/.exec(name);
  if (!match) throw new Error(`Unknown square: ${name}`);
  return toIndex(Number(match[2]) - 1, match[1].charCodeAt(0) - 65);
}

export function oppositeDir(dir) {
  return DIRECTIONS[(DIRECTIONS.indexOf(dir) + 2) % 4];
}

export function rotateDir(dir, side) {
  return DIRECTIONS[(DIRECTIONS.indexOf(dir) + side + 4) % 4];
}

export function dirArrow(dir) {
  return DIR_ARROWS[dir] || '·';
}

export function zoneAt(r, c) {
  if (!inside(r, c)) return null;
  // Khet 2.0: silver ankh squares and red Eye of Horus squares.
  if (c === 9 || (c === 1 && (r === 0 || r === 7))) return 'silver';
  if (c === 0 || (c === 8 && (r === 0 || r === 7))) return 'red';
  return null;
}

export function canEnter(owner, r, c) {
  if (!inside(r, c)) return false;
  const zone = zoneAt(r, c);
  return !zone || zone === owner;
}

export function scarabReflect(facing, travelDir) {
  return travelDir === facing || travelDir === oppositeDir(facing)
    ? LEFT_TURN[travelDir]
    : RIGHT_TURN[travelDir];
}

export function pyramidReflect(facing, travelDir) {
  return PYRAMID_REFLECTIONS[facing]?.[travelDir] || null;
}

function validateClass(classId) {
  if (!CLASS_IDS.includes(classId)) throw new Error(`Unknown class: ${classId}`);
  return classId;
}

function baseState(classes, current = 'silver') {
  return {
    board: Array(ROWS * COLS).fill(null),
    current,
    classes: {
      silver: validateClass(classes.silver),
      red: validateClass(classes.red),
    },
    cooldowns: { silver: 0, red: 0 },
    graveyard: { silver: [], red: [] },
    ply: 0,
    winner: null,
    winReason: '',
    lastAction: null,
    lastLaser: null,
  };
}

const CLASSIC_SETUP = [
  ['C1', 'silver', 'pyramid', 'W'],
  ['D1', 'silver', 'anubis', 'N'],
  ['E1', 'silver', 'pharaoh', 'N'],
  ['F1', 'silver', 'anubis', 'N'],
  ['J1', 'silver', 'sphinx', 'N'],
  ['H2', 'silver', 'pyramid', 'N'],
  ['G3', 'red', 'pyramid', 'E'],
  ['A4', 'red', 'pyramid', 'E'],
  ['C4', 'silver', 'pyramid', 'W'],
  ['E4', 'silver', 'scarab', 'W'],
  ['F4', 'silver', 'scarab', 'S'],
  ['H4', 'red', 'pyramid', 'N'],
  ['J4', 'silver', 'pyramid', 'S'],
  ['A5', 'red', 'pyramid', 'N'],
  ['C5', 'silver', 'pyramid', 'S'],
  ['E5', 'red', 'scarab', 'N'],
  ['F5', 'red', 'scarab', 'E'],
  ['H5', 'red', 'pyramid', 'E'],
  ['J5', 'silver', 'pyramid', 'W'],
  ['D6', 'silver', 'pyramid', 'W'],
  ['C7', 'red', 'pyramid', 'S'],
  ['A8', 'red', 'sphinx', 'S'],
  ['E8', 'red', 'anubis', 'S'],
  ['F8', 'red', 'pharaoh', 'S'],
  ['G8', 'red', 'anubis', 'S'],
  ['H8', 'red', 'pyramid', 'E'],
];

export function createInitialState({ silverClass = 'mantis', redClass = 'badger' } = {}) {
  const state = baseState({ silver: silverClass, red: redClass });
  for (const [square, owner, type, dir] of CLASSIC_SETUP) {
    const at = squareIndex(square);
    state.board[at] = {
      id: `${owner}-${type}-${square}`,
      owner,
      type,
      dir,
      hero: PIECE_META[type].hero,
      temporary: false,
      stun: 0,
      shielded: false,
    };
  }
  return state;
}

// Useful for scenarios, tests and future scenario editor.
export function createEmptyState({ silverClass = 'mantis', redClass = 'badger', current = 'silver' } = {}) {
  return baseState({ silver: silverClass, red: redClass }, current);
}

export function putPiece(state, square, owner, type, dir = 'N', options = {}) {
  const at = typeof square === 'number' ? square : squareIndex(square);
  state.board[at] = {
    id: options.id || `${owner}-${type}-${squareName(at)}${options.suffix || ''}`,
    owner,
    type,
    dir,
    hero: options.hero || PIECE_META[type]?.hero || type,
    temporary: Boolean(options.temporary),
    stun: Math.max(0, Number(options.stun) || 0),
    shielded: Boolean(options.shielded),
  };
  return state.board[at];
}

export function cloneState(state, includeTransient = false) {
  return {
    ...state,
    board: state.board.map((piece) => (piece ? { ...piece } : null)),
    classes: { ...state.classes },
    cooldowns: { ...state.cooldowns },
    graveyard: {
      silver: (state.graveyard?.silver || []).map((piece) => ({ ...piece })),
      red: (state.graveyard?.red || []).map((piece) => ({ ...piece })),
    },
    lastAction: includeTransient && state.lastAction ? { ...state.lastAction } : null,
    lastLaser: includeTransient ? state.lastLaser : null,
  };
}

export function findPiece(board, owner, type) {
  const at = board.findIndex((piece) => piece && piece.owner === owner && piece.type === type);
  return at >= 0 ? { at, piece: board[at] } : null;
}

export function countPieces(board, owner, type = null) {
  return board.reduce((count, piece) => count + (piece && piece.owner === owner && (!type || piece.type === type) ? 1 : 0), 0);
}

function actionMatches(a, b) {
  return a.kind === b.kind
    && a.from === b.from
    && a.to === b.to
    && a.at === b.at
    && a.side === b.side
    && a.dir === b.dir
    && Boolean(a.ability) === Boolean(b.ability);
}

const ABILITY_KINDS = new Set(['fly', 'deploy', 'feint', 'charge', 'sting', 'guard', 'push', 'revive']);

function normalizeAction(state, action) {
  if (!action || !ABILITY_KINDS.has(action.kind) || action.ability !== undefined) return action;
  return { ...action, ability: true, classId: state.classes[state.current] };
}

function rememberLoss(state, piece) {
  if (!piece || piece.temporary || ['echo', 'pharaoh', 'sphinx'].includes(piece.type)) return;
  const graveyard = state.graveyard[piece.owner];
  if (!graveyard.some((lost) => lost.id === piece.id)) {
    graveyard.push({ ...piece, stun: 0, shielded: false, temporary: false });
  }
}

export function getBaseActions(state) {
  if (state.winner) return [];
  const owner = state.current;
  const classId = state.classes[owner];
  const ready = state.cooldowns[owner] === 0;
  const actions = [];
  const { board } = state;

  for (let from = 0; from < board.length; from++) {
    const piece = board[from];
    if (!piece || piece.owner !== owner || piece.type === 'echo' || piece.stun > 0) continue;
    const { r, c } = toCoords(from);

    if (piece.type === 'sphinx') {
      for (const side of [-1, 1]) {
        const dir = rotateDir(piece.dir, side);
        const [dr, dc] = DIR_VECTORS[dir];
        if (inside(r + dr, c + dc)) actions.push({ kind: 'rotate', at: from, side });
      }
      continue;
    }

    actions.push({ kind: 'rotate', at: from, side: -1 });
    actions.push({ kind: 'rotate', at: from, side: 1 });

    if (ready && classId === 'owl') {
      // Normal play already rotates any own piece by 90°. Owl's distinct
      // tempo ability reverses the facing by 180° in one action instead.
      actions.push({ kind: 'rotate', at: from, side: 2, ability: true });
    }

    for (const [dr, dc] of STEP_VECTORS) {
      const tr = r + dr;
      const tc = c + dc;
      if (!inside(tr, tc)) continue;
      const to = toIndex(tr, tc);
      const target = board[to];

      if (canEnter(owner, tr, tc)) {
        if (!target) {
          actions.push({ kind: 'move', from, to });
        } else if (
          piece.type === 'scarab'
          && target.owner === owner
          && (target.type === 'pyramid' || target.type === 'anubis')
          && canEnter(target.owner, r, c)
        ) {
          // House rule: only friendly Pyramids/Anubis may swap with a Scarab.
          // Both pieces change squares, so both restricted-zone checks apply.
          actions.push({ kind: 'swap', from, to });
        }
      }

      if (!ready) continue;
      if (classId === 'fox' && !target && (dr === 0 || dc === 0) && canEnter(owner, tr, tc)) {
        const dir = dr === 1 ? 'N' : dr === -1 ? 'S' : dc === 1 ? 'E' : 'W';
        actions.push({ kind: 'feint', from, to, dir, ability: true });
      }
      if (classId === 'rhino' && target?.owner !== owner && target && ['pyramid', 'anubis'].includes(target.type) && canEnter(owner, tr, tc)) {
        actions.push({ kind: 'charge', from, to, target: to, ability: true });
      }
      if (classId === 'scorpion' && target?.owner !== owner && target && !['sphinx', 'echo'].includes(target.type) && !target.stun) {
        actions.push({ kind: 'sting', from, at: to, target: to, ability: true });
      }
      if (classId === 'elephant' && target?.owner !== owner && target && !['sphinx', 'echo'].includes(target.type)) {
        const pr = r + dr * 2;
        const pc = c + dc * 2;
        if (inside(pr, pc) && !board[toIndex(pr, pc)] && canEnter(target.owner, pr, pc)) {
          actions.push({ kind: 'push', from, at: to, to: toIndex(pr, pc), target: to, ability: true });
        }
      }
    }

    if (ready && classId === 'butterfly') {
      for (const [dr, dc] of STEP_VECTORS) {
        const tr = r + dr * 2;
        const tc = c + dc * 2;
        if (!canEnter(owner, tr, tc)) continue;
        const to = toIndex(tr, tc);
        if (!board[to]) actions.push({ kind: 'fly', from, to, ability: true });
      }
    }
  }

  if (ready && classId === 'badger') {
    // N/S and E/W have identical double-mirror physics; two choices cover all paths.
    for (let at = 0; at < board.length; at++) {
      if (board[at]) continue;
      const { r, c } = toCoords(at);
      if (!canEnter(owner, r, c)) continue;
      for (const dir of ['N', 'E']) actions.push({ kind: 'deploy', at, target: at, dir, ability: true });
    }
  }

  if (ready && classId === 'crocodile') {
    const pharaoh = findPiece(board, owner, 'pharaoh');
    if (pharaoh && !pharaoh.piece.shielded) {
      actions.push({ kind: 'guard', at: pharaoh.at, target: pharaoh.at, ability: true });
    }
  }

  if (ready && classId === 'phoenix' && state.graveyard?.[owner]?.length) {
    for (let at = 0; at < board.length; at++) {
      if (board[at]) continue;
      const { r, c } = toCoords(at);
      if (canEnter(owner, r, c)) actions.push({ kind: 'revive', at, target: at, ability: true });
    }
  }

  return actions.map((action) => action.ability ? { ...action, classId } : action);
}

export function getLegalActions(state, { includePiercing = false } = {}) {
  const actions = getBaseActions(state);
  const owner = state.current;
  if (!includePiercing || state.classes[owner] !== 'mantis' || state.cooldowns[owner] !== 0) {
    return actions;
  }
  return actions.flatMap((action) => [
    { ...action, piercing: false },
    { ...action, piercing: true },
  ]);
}

function assertAction(state, action, validated) {
  if (!action || typeof action.kind !== 'string') throw new Error('Action is required');
  if (!validated && !getBaseActions(state).some((candidate) => actionMatches(candidate, action))) {
    throw new Error(`Illegal ${action.kind} action`);
  }
  if (action.piercing) {
    const owner = state.current;
    if (state.classes[owner] !== 'mantis' || state.cooldowns[owner] !== 0) {
      throw new Error('Piercing laser is not ready');
    }
  }
}

export function applyAction(state, action, options = {}) {
  const { recordLaser = true, collectPoints = true, validated = false } = options;
  if (state.winner) throw new Error('The game is already over');
  action = normalizeAction(state, action);
  assertAction(state, action, validated);

  const next = cloneState(state);
  const shooter = state.current;
  const piercing = Boolean(action.piercing);

  switch (action.kind) {
    case 'move': {
      const piece = next.board[action.from];
      next.board[action.to] = piece;
      next.board[action.from] = null;
      break;
    }
    case 'swap': {
      const piece = next.board[action.from];
      next.board[action.from] = next.board[action.to];
      next.board[action.to] = piece;
      break;
    }
    case 'rotate': {
      const piece = next.board[action.at];
      piece.dir = rotateDir(piece.dir, action.side);
      break;
    }
    case 'fly': {
      const piece = next.board[action.from];
      next.board[action.to] = piece;
      next.board[action.from] = null;
      break;
    }
    case 'feint': {
      const piece = next.board[action.from];
      piece.dir = action.dir;
      next.board[action.to] = piece;
      next.board[action.from] = null;
      break;
    }
    case 'charge': {
      const piece = next.board[action.from];
      const target = next.board[action.to];
      rememberLoss(next, target);
      next.board[action.to] = piece;
      next.board[action.from] = null;
      break;
    }
    case 'push': {
      const target = next.board[action.at];
      next.board[action.to] = target;
      next.board[action.at] = null;
      break;
    }
    case 'sting': {
      next.board[action.at].stun = 1;
      break;
    }
    case 'guard': {
      next.board[action.at].shielded = true;
      break;
    }
    case 'revive': {
      const lost = next.graveyard[shooter].pop();
      if (!lost) throw new Error('No lost piece is available to revive');
      next.board[action.at] = { ...lost, stun: 0, shielded: false, temporary: false };
      break;
    }
    case 'deploy': {
      next.board[action.at] = {
        id: `${shooter}-echo-${state.ply + 1}-${action.at}`,
        owner: shooter,
        type: 'echo',
        dir: action.dir,
        hero: 'echo',
        temporary: true,
        stun: 0,
        shielded: false,
      };
      break;
    }
    default:
      throw new Error(`Unknown action: ${action.kind}`);
  }

  if (action.ability) next.cooldowns[shooter] = CLASS_META[state.classes[shooter]].cooldown;
  if (piercing) next.cooldowns[shooter] = CLASS_META.mantis.cooldown;

  const laser = traceLaser(next.board, shooter, { piercing, destroy: true, collectPoints });
  for (const hit of laser.hits) {
    if (hit.effect === 'destroyed') rememberLoss(next, hit.piece);
  }
  const pharaohHit = laser.hits.find((hit) => hit.effect === 'pharaoh');
  next.ply = state.ply + 1;
  next.lastAction = { ...action };
  next.lastLaser = recordLaser ? laser : null;

  if (pharaohHit) {
    next.winner = opponent(pharaohHit.owner);
    next.winReason = pharaohHit.owner === shooter ? 'self' : 'pharaoh';
    next.current = shooter;
  } else {
    // A stunned piece misses exactly one of its owner's turns. Statuses tick
    // after that owner acts, not when the opponent applies the stun.
    for (const piece of next.board) {
      if (piece?.owner === shooter && piece.stun > 0) piece.stun--;
    }
    next.current = opponent(shooter);
    if (next.cooldowns[next.current] > 0) next.cooldowns[next.current]--;
  }

  return { state: next, laser };
}

/**
 * Trace one laser. With destroy=false the board is not mutated, but local
 * removals are still simulated so piercing and one-shot mirrors are accurate.
 */
export function traceLaser(board, shooter, { piercing = false, destroy = false, collectPoints = true } = {}) {
  const sphinx = findPiece(board, shooter, 'sphinx');
  if (!sphinx) {
    return { shooter, piercing, points: [], hits: [], reflections: [], effect: 'no-sphinx', loser: null };
  }

  let { r, c } = toCoords(sphinx.at);
  let dir = sphinx.piece.dir;
  const points = collectPoints ? [{ r, c }] : [];
  const hits = [];
  const reflections = [];
  const removed = new Set();
  const visited = new Set();
  let version = 0;
  let effect = 'exit';
  let steps = 0;

  const recordHit = (at, piece, hitEffect) => {
    hits.push({
      at,
      r: toCoords(at).r,
      c: toCoords(at).c,
      owner: piece.owner,
      type: piece.type,
      pieceId: piece.id,
      piece: { ...piece },
      effect: hitEffect,
    });
  };

  const destroyAndContinue = (at, piece) => {
    recordHit(at, piece, 'destroyed');
    removed.add(at);
    version++;
    if (destroy) board[at] = null;
  };

  while (steps++ < 512) {
    const [dr, dc] = DIR_VECTORS[dir];
    r += dr;
    c += dc;
    if (!inside(r, c)) {
      if (collectPoints) points.push({ r, c });
      effect = 'exit';
      break;
    }

    const at = toIndex(r, c);
    if (collectPoints) points.push({ r, c });
    const visitKey = `${at}:${dir}:${version}`;
    if (visited.has(visitKey)) {
      effect = 'loop';
      break;
    }
    visited.add(visitKey);

    const piece = removed.has(at) ? null : board[at];
    if (!piece) continue;

    if (piece.type === 'pharaoh') {
      if (piece.shielded) {
        recordHit(at, piece, 'shielded');
        effect = 'shielded';
        if (destroy) board[at].shielded = false;
      } else {
        recordHit(at, piece, 'pharaoh');
        effect = 'pharaoh';
      }
      break;
    }
    if (piece.type === 'sphinx') {
      recordHit(at, piece, 'sphinx');
      effect = 'sphinx';
      break;
    }
    if (piece.type === 'anubis' && dir === oppositeDir(piece.dir)) {
      recordHit(at, piece, 'absorbed');
      effect = 'absorbed';
      break;
    }
    if (piece.type === 'anubis') {
      destroyAndContinue(at, piece);
      if (piercing) continue;
      effect = 'destroyed';
      break;
    }
    if (piece.type === 'pyramid') {
      const outgoing = pyramidReflect(piece.dir, dir);
      if (outgoing) {
        reflections.push({ at, pieceId: piece.id, from: dir, to: outgoing });
        dir = outgoing;
        continue;
      }
      destroyAndContinue(at, piece);
      if (piercing) continue;
      effect = 'destroyed';
      break;
    }
    if (piece.type === 'scarab') {
      const outgoing = scarabReflect(piece.dir, dir);
      reflections.push({ at, pieceId: piece.id, from: dir, to: outgoing });
      dir = outgoing;
      continue;
    }
    if (piece.type === 'echo') {
      const outgoing = scarabReflect(piece.dir, dir);
      reflections.push({ at, pieceId: piece.id, from: dir, to: outgoing });
      recordHit(at, piece, 'echo');
      removed.add(at);
      version++;
      if (destroy) board[at] = null;
      dir = outgoing;
      continue;
    }

    effect = 'blocked';
    break;
  }

  if (steps >= 512 && effect === 'exit') effect = 'loop';
  const pharaohHit = hits.find((hit) => hit.effect === 'pharaoh');
  return {
    shooter,
    piercing,
    points,
    hits,
    reflections,
    effect,
    loser: pharaohHit ? pharaohHit.owner : null,
  };
}

export function actionNotation(action) {
  if (!action) return '—';
  const abilityIcon = CLASS_META[action.classId]?.icon || '✦';
  const prefix = action.piercing ? '⚡ ' : action.ability && !['deploy', 'fly'].includes(action.kind) ? `${abilityIcon} ` : '';
  switch (action.kind) {
    case 'move': return `${prefix}${squareName(action.from)} → ${squareName(action.to)}`;
    case 'swap': return `${prefix}${squareName(action.from)} ⇄ ${squareName(action.to)}`;
    case 'fly': return `${prefix}${squareName(action.from)} ⇢ ${squareName(action.to)}`;
    case 'feint': return `${prefix}${squareName(action.from)} → ${squareName(action.to)} ${dirArrow(action.dir)}`;
    case 'charge': return `${prefix}${squareName(action.from)} ⇒ ${squareName(action.to)}`;
    case 'push': return `${prefix}${squareName(action.from)} ⇒ ${squareName(action.at)} → ${squareName(action.to)}`;
    case 'sting': return `${prefix}${squareName(action.from)} → ${squareName(action.at)}`;
    case 'guard': return `${prefix}${squareName(action.at)}`;
    case 'revive': return `${prefix}${squareName(action.at)}`;
    case 'rotate': return `${prefix}${squareName(action.at)} ${action.ability && action.classId === 'owl' && action.side === 2 ? '180°' : action.side > 0 ? '↻' : '↺'}`;
    case 'deploy': return `${prefix}◇ ${squareName(action.at)} ${dirArrow(action.dir)}`;
    default: return `${prefix}${action.kind}`;
  }
}

export function positionKey(state) {
  const pieces = state.board.map((piece) => (
    piece ? `${piece.owner}:${piece.type}:${piece.dir}:${piece.temporary ? 1 : 0}:${piece.stun || 0}:${piece.shielded ? 1 : 0}` : '.'
  )).join('|');
  const graveyard = OWNERS.map((owner) => (state.graveyard?.[owner] || [])
    .map((piece) => `${piece.type}:${piece.dir}`).join(',')).join(';');
  return [
    state.current,
    state.classes.silver,
    state.classes.red,
    state.cooldowns.silver,
    state.cooldowns.red,
    pieces,
    graveyard,
  ].join(';');
}

export function laserOutcomeText(laser) {
  if (!laser) return '';
  const destroyed = laser.hits.filter((hit) => hit.effect === 'destroyed' || hit.effect === 'echo');
  const pharaoh = laser.hits.find((hit) => hit.effect === 'pharaoh');
  if (pharaoh) return `Фараон ${pharaoh.owner === 'silver' ? 'серебра' : 'красных'} поражён`;
  const shielded = laser.hits.find((hit) => hit.effect === 'shielded');
  if (shielded) return `Щит фараона поглотил лазер · ${squareName(shielded.at)}`;
  if (destroyed.length) {
    return `Уничтожено: ${destroyed.length} · ${destroyed.map((hit) => squareName(hit.at)).join(', ')}`;
  }
  const absorbed = laser.hits.find((hit) => hit.effect === 'absorbed');
  if (absorbed) return `Щит Анубиса держит · ${squareName(absorbed.at)}`;
  if (laser.effect === 'sphinx') return 'Луч вернулся в сфинкса';
  if (laser.effect === 'loop') return 'Замкнутый контур · луч остановлен';
  return 'Луч ушёл за пределы поля';
}
