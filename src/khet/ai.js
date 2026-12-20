import {
  OWNERS,
  CLASS_META,
  DIR_VECTORS,
  opponent,
  toCoords,
  toIndex,
  inside,
  findPiece,
  getLegalActions,
  applyAction,
  traceLaser,
  positionKey,
  actionNotation,
  squareName,
} from './engine.js';

export const WIN_SCORE = 1_000_000;
export const DEFAULT_AI_DEPTH = 4;

const PIECE_VALUES = {
  pyramid: 120,
  anubis: 145,
  scarab: 280,
  echo: 95,
  pharaoh: 0,
  sphinx: 0,
};

const ACTION_VALUES = {
  move: 20,
  swap: 85,
  rotate: 35,
  fly: 95,
  deploy: 75,
  feint: 90,
  charge: 190,
  sting: 115,
  guard: 145,
  push: 100,
  revive: 170,
};

class SearchTimeout extends Error {}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function pieceValue(piece) {
  return piece ? PIECE_VALUES[piece.type] || 40 : 0;
}

function distance(a, b) {
  const pa = toCoords(a);
  const pb = toCoords(b);
  return Math.max(Math.abs(pa.r - pb.r), Math.abs(pa.c - pb.c));
}

function pathDistance(points, at) {
  if (!points.length || at < 0) return 99;
  const target = toCoords(at);
  let best = 99;
  for (const point of points) {
    if (!inside(point.r, point.c)) continue;
    best = Math.min(best, Math.max(Math.abs(point.r - target.r), Math.abs(point.c - target.c)));
    if (best === 0) break;
  }
  return best;
}

function laserThreatScore(laser, shooter) {
  const enemy = opponent(shooter);
  if (laser.loser) return laser.loser === enemy ? 180_000 : -220_000;
  let score = 0;
  for (const hit of laser.hits) {
    if (hit.effect === 'destroyed') score += hit.owner === enemy ? 420 : -620;
    if (hit.effect === 'echo') score += hit.owner === enemy ? 45 : -70;
    if (hit.effect === 'absorbed') score += hit.owner === enemy ? 25 : -35;
    // A shielded pharaoh is not a win: an enemy shield is a major obstacle,
    // while our own shield absorbing a stray beam is valuable protection.
    if (hit.effect === 'shielded') score += hit.owner === enemy ? -900 : 500;
  }

  // A beam passing next to a pharaoh is a developing threat, even when a
  // blocker currently stops it before contact.
  const board = laser.boardRef;
  if (board) {
    const ownPharaoh = findPiece(board, shooter, 'pharaoh');
    const enemyPharaoh = findPiece(board, enemy, 'pharaoh');
    if (enemyPharaoh) {
      const d = pathDistance(laser.points, enemyPharaoh.at);
      if (d <= 2) score += d === 0 ? 12_000 : d === 1 ? 2_400 : 500;
    }
    if (ownPharaoh) {
      const d = pathDistance(laser.points, ownPharaoh.at);
      if (d <= 2) score -= d === 0 ? 15_000 : d === 1 ? 3_000 : 650;
    }
  }
  if (laser.effect === 'loop') score -= 80;
  return score;
}

function traceForEvaluation(state, owner, piercing) {
  const laser = traceLaser(state.board, owner, {
    piercing,
    destroy: false,
    collectPoints: true,
  });
  // traceLaser deliberately has no state dependency; attach a non-enumerable
  // reference only for this local evaluation call.
  Object.defineProperty(laser, 'boardRef', { value: state.board, enumerable: false });
  return laser;
}

function pharaohSafety(state, owner) {
  const pharaoh = findPiece(state.board, owner, 'pharaoh');
  if (!pharaoh) return -50_000;
  const { r, c } = toCoords(pharaoh.at);
  let score = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const tr = r + dr;
      const tc = c + dc;
      if (!inside(tr, tc)) {
        score += 12; // The board edge limits some attack lanes.
        continue;
      }
      const piece = state.board[toIndex(tr, tc)];
      if (!piece) score -= 5;
      else if (piece.owner === owner) score += piece.type === 'anubis' ? 42 : 24;
      else score -= piece.type === 'scarab' || piece.type === 'pyramid' ? 32 : 14;
    }
  }
  return score;
}

function cheapMobility(state, owner) {
  let score = 0;
  for (let at = 0; at < state.board.length; at++) {
    const piece = state.board[at];
    if (!piece || piece.owner !== owner || piece.type === 'sphinx' || piece.type === 'echo') continue;
    const { r, c } = toCoords(at);
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if ((!dr && !dc) || !inside(r + dr, c + dc)) continue;
        if (!state.board[toIndex(r + dr, c + dc)]) score += 2;
      }
    }
  }
  return score;
}

/** Static evaluation from `perspective`, with explicit threat and friendly-fire terms. */
export function evaluateState(state, perspective) {
  if (state.winner) return state.winner === perspective ? WIN_SCORE : -WIN_SCORE;
  const enemy = opponent(perspective);
  let score = 0;

  for (const piece of state.board) {
    if (!piece) continue;
    const sign = piece.owner === perspective ? 1 : -1;
    score += sign * pieceValue(piece);
    if (piece.stun > 0) score -= sign * pieceValue(piece) * 0.45;
    if (piece.shielded) score += sign * 220;
  }

  for (const owner of OWNERS) {
    const sign = owner === perspective ? 1 : -1;
    const losses = state.graveyard?.[owner] || [];
    if (losses.length) score += sign * Math.min(100, losses.length * 18);
    if (state.classes[owner] === 'phoenix' && losses.length && state.cooldowns[owner] === 0) score += sign * 45;
    const normal = traceForEvaluation(state, owner, false);
    let threat = laserThreatScore(normal, owner);
    if (state.classes[owner] === 'mantis' && state.cooldowns[owner] === 0) {
      const piercing = traceForEvaluation(state, owner, true);
      threat += laserThreatScore(piercing, owner) * 0.72;
      score += sign * 24;
    } else {
      score += sign * Math.max(0, 12 - state.cooldowns[owner] * 2);
    }
    score += sign * threat;
    score += sign * pharaohSafety(state, owner);
    score += sign * cheapMobility(state, owner);
  }

  // Small tempo term; material and laser threats dominate it.
  score += state.current === perspective ? 8 : -8;
  return Math.round(score);
}

function actionPiece(state, action) {
  const at = action.from ?? action.at;
  return Number.isInteger(at) ? state.board[at] : null;
}

function actionContext(state) {
  const owner = state.current;
  const normal = traceLaser(state.board, owner, { destroy: false, collectPoints: true });
  const piercing = state.classes[owner] === 'mantis' && state.cooldowns[owner] === 0
    ? traceLaser(state.board, owner, { piercing: true, destroy: false, collectPoints: true })
    : null;
  const path = new Set();
  const nearPath = new Set();
  for (const laser of [normal, piercing]) {
    if (!laser) continue;
    for (const point of laser.points) {
      if (!inside(point.r, point.c)) continue;
      const at = toIndex(point.r, point.c);
      path.add(at);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (inside(point.r + dr, point.c + dc)) nearPath.add(toIndex(point.r + dr, point.c + dc));
        }
      }
    }
  }
  return { path, nearPath, enemyPharaoh: findPiece(state.board, opponent(owner), 'pharaoh') };
}

function cheapActionScore(state, action, context) {
  const owner = state.current;
  const piece = actionPiece(state, action);
  const targetPiece = Number.isInteger(action.target) ? state.board[action.target] : null;
  const from = action.from ?? action.at;
  const to = action.to ?? action.at;
  let score = ACTION_VALUES[action.kind] || 0;
  score += pieceValue(piece) * 0.08;

  if (context.path.has(from)) score += 260;
  else if (context.nearPath.has(from)) score += 65;
  if (context.path.has(to)) score += 190;
  else if (context.nearPath.has(to)) score += 45;

  if (action.kind === 'rotate') {
    if (piece?.type === 'sphinx') score += 240;
    else if (piece?.type === 'scarab' || piece?.type === 'pyramid') score += 170;
    else if (piece?.type === 'anubis') score += 65;
  }
  if (action.kind === 'swap') score += 120;
  if (action.kind === 'fly') score += 90;
  if (action.kind === 'deploy') {
    const { r, c } = toCoords(action.at);
    score += 80 - (Math.abs(r - 3.5) + Math.abs(c - 4.5)) * 5;
    if (action.dir === 'N') score += 2;
  }
  if (action.piercing) score += 135;
  if (action.ability) {
    score += 65 - (CLASS_META[action.classId]?.cooldown || 0) * 3;
    if (action.kind === 'rotate') score += 95;
    if (action.kind === 'guard') score += 100;
    if (targetPiece) {
      const weight = action.kind === 'charge' ? 0.55 : action.kind === 'sting' ? 0.25 : 0.12;
      score += pieceValue(targetPiece) * weight;
      if (action.kind === 'sting' && targetPiece.type === 'pharaoh') score += 80;
    }
    if (action.kind === 'revive') {
      const lost = state.graveyard?.[owner]?.at(-1);
      score += pieceValue(lost) * 0.65;
    }
  }

  if ((action.kind === 'move' || action.kind === 'fly' || action.kind === 'feint') && piece) {
    const a = toCoords(action.from);
    const b = toCoords(action.to);
    const progress = owner === 'silver' ? b.r - a.r : a.r - b.r;
    score += progress * 18;
    if (context.enemyPharaoh) {
      const before = distance(action.from, context.enemyPharaoh.at);
      const after = distance(action.to, context.enemyPharaoh.at);
      score += (before - after) * 14;
    }
  }

  // Stable tiny tie-breaker, not random: search remains reproducible.
  const tie = ((from || 0) * 31 + (to || 0) * 17 + (action.side || 0) * 13 + (action.dir?.charCodeAt(0) || 0)) % 23;
  return score + tie / 100;
}

function selectCandidates(state, actions, limit) {
  if (actions.length <= limit) return actions;
  const context = actionContext(state);
  const ranked = actions
    .map((action) => ({ action, score: cheapActionScore(state, action, context) }))
    .sort((a, b) => b.score - a.score);

  const selected = [];
  const selectedKeys = new Set();
  const bestPerPiece = new Set();
  const actionKey = (action) => `${action.kind}:${action.from ?? action.at}:${action.to ?? ''}:${action.at ?? ''}:${action.target ?? ''}:${action.side ?? ''}:${action.dir ?? ''}:${action.piercing ? 1 : 0}:${action.ability ? 1 : 0}:${action.classId ?? ''}`;

  // First preserve the best option for every piece (and both deploy angles),
  // then fill by global tactical rank. This avoids a board full of only deploys.
  for (const item of ranked) {
    const action = item.action;
    const group = ['deploy', 'revive', 'guard'].includes(action.kind)
      ? `${action.kind}:${action.dir || ''}`
      : String(action.from ?? action.at);
    if (bestPerPiece.has(group)) continue;
    bestPerPiece.add(group);
    selected.push(action);
    selectedKeys.add(actionKey(action));
    if (selected.length >= limit) return selected;
  }
  for (const item of ranked) {
    const key = actionKey(item.action);
    if (selectedKeys.has(key)) continue;
    selected.push(item.action);
    selectedKeys.add(key);
    if (selected.length >= limit) break;
  }
  return selected;
}

function quickChildScore(state, action, child, laser) {
  const shooter = state.current;
  if (child.winner) return child.winner === shooter ? WIN_SCORE * 10 : -WIN_SCORE * 10;
  let score = ACTION_VALUES[action.kind] || 0;
  if (action.piercing) score += 45;
  if (action.ability) {
    score -= (CLASS_META[action.classId]?.cooldown || 0) * 2;
    if (action.kind === 'charge') score += 220 + pieceValue(state.board[action.to]) * 0.8;
    if (action.kind === 'sting') score += 90 + pieceValue(state.board[action.at]) * 0.2;
    if (action.kind === 'guard') score += 120;
    if (action.kind === 'revive') score += pieceValue(child.board[action.at]) * 0.5;
  }
  for (const hit of laser.hits) {
    const sign = hit.owner === shooter ? -1 : 1;
    if (hit.effect === 'destroyed') score += sign * (hit.type === 'scarab' ? 500 : 260);
    if (hit.effect === 'echo') score += sign * 55;
    if (hit.effect === 'absorbed') score += sign * 25;
    if (hit.effect === 'shielded') score += hit.owner === shooter ? 180 : -240;
  }
  return score;
}

function expandChildren(state, limit, rootPlayer = null, fullEvaluation = false) {
  const actions = getLegalActions(state, { includePiercing: true });
  const candidates = selectCandidates(state, actions, limit);
  const children = [];
  for (const action of candidates) {
    const { state: child, laser } = applyAction(state, action, {
      recordLaser: false,
      collectPoints: false,
      validated: true,
    });
    const quick = quickChildScore(state, action, child, laser);
    const orderScore = fullEvaluation
      ? quick + evaluateState(child, rootPlayer || state.current) * 0.02
      : quick;
    children.push({ action, state: child, laser, quick, orderScore });
  }

  // A side to move never chooses an immediate self-loss when another legal
  // action exists. Immediate wins dominate every non-terminal continuation.
  const wins = children.filter((child) => child.state.winner === state.current);
  if (wins.length) return wins;
  const nonLosses = children.filter((child) => !child.state.winner);
  const viable = nonLosses.length ? nonLosses : children;
  return viable.sort((a, b) => b.orderScore - a.orderScore);
}

function prepareRoot(state, rootPlayer, rootLimit) {
  // Full tactical sweep at the root: no immediate win or friendly-fire trap is
  // hidden by the selective deeper search.
  const children = expandChildren(state, Number.MAX_SAFE_INTEGER, rootPlayer, true);
  const wins = children.filter((child) => child.state.winner === rootPlayer);
  if (wins.length) return { children: wins, immediateWin: wins[0] };
  return {
    children: children.slice(0, rootLimit),
    immediateWin: null,
  };
}

/**
 * Selective iterative-deepening minimax with alpha-beta pruning.
 * Depth counts plies, so depth=4 means two moves by each side.
 */
export function findBestAction(state, options = {}) {
  const {
    maxDepth = DEFAULT_AI_DEPTH,
    timeMs = 3500,
    rootLimit = 56,
  } = options;
  const rootPlayer = state.current;
  const started = now();
  const depthLimit = Math.max(1, Math.min(12, Math.floor(maxDepth) || 1));
  // Simulation callers can pass timeMs=0 for an exact, unbudgeted depth.
  const deadline = timeMs === 0 ? Infinity : started + Math.max(50, timeMs);
  const table = new Map();
  let nodes = 0;
  let completedDepth = 0;
  let bestResult = null;
  let aborted = false;
  let terminatedEarly = false;

  if (state.winner) {
    return { action: null, score: state.winner === rootPlayer ? WIN_SCORE : -WIN_SCORE, depth: 0, nodes: 0, elapsedMs: 0, line: [] };
  }

  const root = prepareRoot(state, rootPlayer, rootLimit);
  nodes += root.children.length;
  if (root.immediateWin) {
    return {
      action: root.immediateWin.action,
      score: WIN_SCORE,
      depth: 1,
      nodes,
      elapsedMs: now() - started,
      line: [actionNotation(root.immediateWin.action)],
      immediate: true,
    };
  }
  if (!root.children.length) {
    return { action: null, score: evaluateState(state, rootPlayer), depth: 0, nodes: 0, elapsedMs: now() - started, line: [] };
  }

  function tick(allowTimeout) {
    nodes++;
    if (allowTimeout && nodes % 256 === 0 && now() > deadline) throw new SearchTimeout();
  }

  function minimax(current, depth, alpha, beta, allowTimeout) {
    tick(allowTimeout);
    if (current.winner) {
      return current.winner === rootPlayer ? WIN_SCORE + depth : -WIN_SCORE - depth;
    }
    if (depth === 0) return evaluateState(current, rootPlayer);

    const key = `${positionKey(current)}|${depth}`;
    const cached = table.get(key);
    if (cached && cached.depth >= depth) {
      if (cached.flag === 'exact') return cached.score;
      if (cached.flag === 'lower') alpha = Math.max(alpha, cached.score);
      if (cached.flag === 'upper') beta = Math.min(beta, cached.score);
      if (alpha >= beta) return cached.score;
    }

    const originalAlpha = alpha;
    const originalBeta = beta;
    const maximizing = current.current === rootPlayer;
    const limit = depth >= 3 ? 34 : depth === 2 ? 26 : 20;
    const children = expandChildren(current, limit);
    let bestScore = maximizing ? -Infinity : Infinity;
    let bestAction = children[0]?.action || null;

    if (!children.length) return evaluateState(current, rootPlayer);

    for (const child of children) {
      const score = minimax(child.state, depth - 1, alpha, beta, allowTimeout);
      if (maximizing) {
        if (score > bestScore) {
          bestScore = score;
          bestAction = child.action;
        }
        alpha = Math.max(alpha, bestScore);
      } else {
        if (score < bestScore) {
          bestScore = score;
          bestAction = child.action;
        }
        beta = Math.min(beta, bestScore);
      }
      if (alpha >= beta) break;
    }

    let flag = 'exact';
    if (bestScore <= originalAlpha) flag = 'upper';
    else if (bestScore >= originalBeta) flag = 'lower';
    table.set(key, { depth, score: bestScore, flag, bestAction });
    return bestScore;
  }

  function searchRoot(depth, allowTimeout) {
    let alpha = -Infinity;
    const beta = Infinity;
    let bestScore = -Infinity;
    let bestChild = root.children[0];
    const ordered = [...root.children].sort((a, b) => {
      if (bestResult && actionNotation(a.action) === actionNotation(bestResult.action)) return -1;
      if (bestResult && actionNotation(b.action) === actionNotation(bestResult.action)) return 1;
      return b.orderScore - a.orderScore;
    });

    for (const child of ordered) {
      const score = minimax(child.state, depth - 1, alpha, beta, allowTimeout);
      if (score > bestScore) {
        bestScore = score;
        bestChild = child;
      }
      alpha = Math.max(alpha, bestScore);
    }
    return { action: bestChild.action, score: bestScore, child: bestChild };
  }

  for (let depth = 1; depth <= depthLimit; depth++) {
    try {
      // Always finish a shallow fallback; later iterations may yield to the budget.
      const result = searchRoot(depth, completedDepth > 0);
      bestResult = result;
      completedDepth = depth;
      if (Math.abs(result.score) >= WIN_SCORE * 0.9) {
        terminatedEarly = depth < depthLimit;
        break;
      }
      if (now() > deadline) break;
    } catch (error) {
      if (!(error instanceof SearchTimeout)) throw error;
      aborted = true;
      break;
    }
  }

  const elapsedMs = now() - started;
  if (!bestResult) {
    // Defensive fallback for extremely small time budgets.
    bestResult = { action: root.children[0].action, score: root.children[0].orderScore };
  }
  return {
    action: bestResult.action,
    score: Math.round(bestResult.score),
    depth: completedDepth,
    nodes,
    elapsedMs,
    aborted,
    terminatedEarly,
    line: [actionNotation(bestResult.action)],
    rootPlayer,
  };
}

export function describeAiAction(result) {
  if (!result?.action) return 'Нет доступного хода';
  return `${actionNotation(result.action)} · глубина ${result.depth} · ${Number(result.score).toLocaleString('ru-RU')}`;
}

export function actionSquareLabel(action) {
  if (!action) return '';
  return action.to !== undefined ? squareName(action.to) : squareName(action.at ?? action.from);
}

export { DIR_VECTORS, CLASS_META };
