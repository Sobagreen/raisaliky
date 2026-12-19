import {
  CLASS_IDS,
  CLASS_META,
  createInitialState,
  cloneState,
  getLegalActions,
  applyAction,
  positionKey,
  actionNotation,
} from './engine.js';
import { findBestAction } from './ai.js';

export const DEFAULT_SIMULATION_CONFIG = Object.freeze({
  games: 2,
  seed: 20261219,
  opening: 4,
  maxPlies: 240,
  alternateSides: true,
  rootLimit: 40,
  player1: Object.freeze({ classId: 'mantis', depth: 2, timeMs: 500 }),
  player2: Object.freeze({ classId: 'badger', depth: 2, timeMs: 500 }),
});

function integer(value, fallback, min, max, label) {
  const result = value === undefined ? fallback : Number(value);
  if (!Number.isInteger(result) || result < min || result > max) {
    throw new Error(`${label} must be an integer from ${min} to ${max}`);
  }
  return result;
}

function playerConfig(value, fallback, label, rootLimit) {
  const input = value || {};
  const classId = input.classId || fallback.classId;
  if (!CLASS_IDS.includes(classId)) throw new Error(`${label} has unknown class: ${classId}`);
  const timeMs = input.timeMs === undefined ? fallback.timeMs : Number(input.timeMs);
  if (!Number.isFinite(timeMs) || timeMs < 0 || timeMs > 600000) {
    throw new Error(`${label}.timeMs must be from 0 to 600000; 0 means unlimited`);
  }
  return {
    classId,
    depth: integer(input.depth, fallback.depth, 1, 12, `${label}.depth`),
    timeMs,
    rootLimit: integer(input.rootLimit, rootLimit, 1, 512, `${label}.rootLimit`),
  };
}

export function normalizeSimulationConfig(options = {}) {
  const rootLimit = integer(options.rootLimit, DEFAULT_SIMULATION_CONFIG.rootLimit, 1, 512, 'rootLimit');
  const maxPlies = integer(options.maxPlies, DEFAULT_SIMULATION_CONFIG.maxPlies, 1, 2000, 'maxPlies');
  const opening = integer(options.opening, DEFAULT_SIMULATION_CONFIG.opening, 0, 40, 'opening');
  if (opening > maxPlies) throw new Error('opening cannot exceed maxPlies');
  return {
    games: integer(options.games, DEFAULT_SIMULATION_CONFIG.games, 1, 10000, 'games'),
    seed: integer(options.seed, DEFAULT_SIMULATION_CONFIG.seed, 0, 4294967295, 'seed'),
    opening,
    maxPlies,
    alternateSides: options.alternateSides === undefined ? DEFAULT_SIMULATION_CONFIG.alternateSides : Boolean(options.alternateSides),
    rootLimit,
    player1: playerConfig(options.player1, DEFAULT_SIMULATION_CONFIG.player1, 'player1', rootLimit),
    player2: playerConfig(options.player2, DEFAULT_SIMULATION_CONFIG.player2, 'player2', rootLimit),
  };
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6D2B79F5) >>> 0;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function emptyPlayerStats(player) {
  return {
    requestedDepth: player.depth,
    plies: 0,
    aiMs: 0,
    nodes: 0,
    depthSum: 0,
    shortfalls: 0,
    earlyExits: 0,
    aborted: 0,
  };
}

function gameContext(config, gameNumber) {
  const swap = config.alternateSides && gameNumber % 2 === 0;
  const sideAssignments = swap ? { silver: 2, red: 1 } : { silver: 1, red: 2 };
  const players = {
    1: { ...config.player1, number: 1, side: swap ? 'red' : 'silver' },
    2: { ...config.player2, number: 2, side: swap ? 'silver' : 'red' },
  };
  const silverPlayer = players[sideAssignments.silver];
  const redPlayer = players[sideAssignments.red];
  const initialState = createInitialState({ silverClass: silverPlayer.classId, redClass: redPlayer.classId });
  return {
    gameNumber,
    seed: (config.seed + Math.imul(gameNumber, 0x9E3779B9)) >>> 0,
    sideAssignments,
    players,
    initialState,
  };
}

function playNormalizedGame(config, gameNumber, hooks) {
  const started = now();
  const context = gameContext(config, gameNumber);
  const random = seededRandom(context.seed);
  let state = context.initialState;
  const positionCounts = new Map([[positionKey(state), 1]]);
  const playerStats = { 1: emptyPlayerStats(config.player1), 2: emptyPlayerStats(config.player2) };
  let aiMs = 0;
  let openingPlies = 0;
  let endReason = null;

  hooks.onGameStart?.({
    ...context,
    config,
    state: cloneState(state, true),
  });

  const recordPly = (owner, action, laser, ai, opening) => {
    const playerNumber = context.sideAssignments[owner];
    const key = positionKey(state);
    const repetition = positionCounts.get(key) || 0;
    const entry = {
      ply: state.ply,
      owner,
      playerNumber,
      classId: state.classes[owner],
      opening,
      action: { ...action },
      notation: actionNotation(action),
      laser,
      ai,
      repetition,
      state: cloneState(state, true),
    };
    hooks.onPly?.(entry, context);
  };

  // Seeded normal-action openings create different, reproducible positions.
  // Terminal actions are rejected so a random opening cannot decide the game.
  while (openingPlies < config.opening && !state.winner) {
    const owner = state.current;
    const candidates = [];
    for (const action of getLegalActions(state, { includePiercing: false })) {
      if (action.ability || action.piercing) continue;
      const applied = applyAction(state, action, { recordLaser: true, collectPoints: true });
      if (applied.state.winner) continue;
      const key = positionKey(applied.state);
      if ((positionCounts.get(key) || 0) >= 2) continue;
      candidates.push({ action, applied });
    }
    if (!candidates.length) break;
    const chosen = candidates[Math.floor(random() * candidates.length)];
    state = chosen.applied.state;
    openingPlies++;
    const key = positionKey(state);
    positionCounts.set(key, (positionCounts.get(key) || 0) + 1);
    recordPly(owner, chosen.action, chosen.applied.laser, null, true);
  }

  while (!state.winner && !endReason) {
    const key = positionKey(state);
    if ((positionCounts.get(key) || 0) >= 3) {
      endReason = 'repetition';
      break;
    }
    if (state.ply >= config.maxPlies) {
      endReason = 'move-cap';
      break;
    }
    const legal = getLegalActions(state, { includePiercing: true });
    if (!legal.length) {
      endReason = 'no-actions';
      break;
    }

    const owner = state.current;
    const playerNumber = context.sideAssignments[owner];
    const player = context.players[playerNumber];
    const searchStarted = now();
    const ai = findBestAction(state, {
      maxDepth: player.depth,
      timeMs: player.timeMs,
      rootLimit: player.rootLimit,
    });
    const elapsedAi = now() - searchStarted;
    if (!ai.action) throw new Error(`Game ${gameNumber}: AI returned no action with ${legal.length} legal actions`);

    // Revalidate the chosen action through the public rules path before logging.
    const applied = applyAction(state, ai.action, { recordLaser: true, collectPoints: true });
    state = applied.state;
    aiMs += elapsedAi;
    const stats = playerStats[playerNumber];
    stats.plies++;
    stats.aiMs += elapsedAi;
    stats.nodes += ai.nodes || 0;
    stats.depthSum += ai.depth || 0;
    if ((ai.depth || 0) < player.depth) {
      if (ai.immediate || ai.terminatedEarly) stats.earlyExits++;
      else stats.shortfalls++;
    }
    if (ai.aborted) stats.aborted++;
    const nextKey = positionKey(state);
    positionCounts.set(nextKey, (positionCounts.get(nextKey) || 0) + 1);
    recordPly(owner, ai.action, applied.laser, {
      requestedDepth: player.depth,
      depth: ai.depth,
      nodes: ai.nodes,
      elapsedMs: elapsedAi,
      score: ai.score,
      aborted: Boolean(ai.aborted),
      immediate: Boolean(ai.immediate),
      terminatedEarly: Boolean(ai.terminatedEarly),
    }, false);
  }

  const draw = !state.winner;
  const winnerSide = state.winner || null;
  const winnerPlayer = winnerSide ? context.sideAssignments[winnerSide] : null;
  const result = {
    gameNumber,
    seed: context.seed,
    outcome: draw ? 'draw' : `player${winnerPlayer}`,
    winnerPlayer,
    winnerSide,
    reason: draw ? endReason : state.winReason,
    plies: state.ply,
    turns: state.ply / 2,
    openingPlies,
    botPlies: state.ply - openingPlies,
    elapsedMs: now() - started,
    aiMs,
    sideAssignments: context.sideAssignments,
    players: context.players,
    playerStats,
  };
  hooks.onGameEnd?.(result, context);
  return result;
}

export function playGame(options, gameNumber = 1, hooks = {}) {
  const config = normalizeSimulationConfig(options);
  return playNormalizedGame(config, gameNumber, hooks);
}

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function mean(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

export function summarizeGames(games) {
  const player1Wins = games.filter((game) => game.winnerPlayer === 1).length;
  const player2Wins = games.filter((game) => game.winnerPlayer === 2).length;
  const draws = games.filter((game) => !game.winnerPlayer).length;
  const total = games.length;
  const reasons = {};
  const sideWins = { silver: 0, red: 0, draws: 0 };
  const players = {
    1: { wins: 0, plies: 0, aiMs: 0, nodes: 0, depthSum: 0, botPlies: 0, shortfalls: 0, earlyExits: 0, aborted: 0, silverGames: 0, silverWins: 0, redGames: 0, redWins: 0 },
    2: { wins: 0, plies: 0, aiMs: 0, nodes: 0, depthSum: 0, botPlies: 0, shortfalls: 0, earlyExits: 0, aborted: 0, silverGames: 0, silverWins: 0, redGames: 0, redWins: 0 },
  };

  for (const game of games) {
    reasons[game.reason] = (reasons[game.reason] || 0) + 1;
    if (game.winnerSide) sideWins[game.winnerSide]++;
    else sideWins.draws++;
    for (const number of [1, 2]) {
      const aggregate = players[number];
      const stats = game.playerStats[number];
      const side = game.players[number].side;
      if (game.winnerPlayer === number) aggregate.wins++;
      aggregate.plies += stats.plies;
      aggregate.aiMs += stats.aiMs;
      aggregate.nodes += stats.nodes;
      aggregate.depthSum += stats.depthSum;
      aggregate.botPlies += stats.plies;
      aggregate.shortfalls += stats.shortfalls;
      aggregate.earlyExits += stats.earlyExits;
      aggregate.aborted += stats.aborted;
      aggregate[`${side}Games`]++;
      if (game.winnerPlayer === number) aggregate[`${side}Wins`]++;
    }
  }

  const sortedPlies = games.map((game) => game.plies).sort((a, b) => a - b);
  const middle = Math.floor(sortedPlies.length / 2);
  const medianPlies = sortedPlies.length
    ? sortedPlies.length % 2 ? sortedPlies[middle] : (sortedPlies[middle - 1] + sortedPlies[middle]) / 2
    : 0;
  const averagePlies = mean(games.map((game) => game.plies));
  const summary = {
    games: total,
    player1Wins,
    player2Wins,
    draws,
    player1WinRate: round(total ? player1Wins / total * 100 : 0),
    player2WinRate: round(total ? player2Wins / total * 100 : 0),
    drawRate: round(total ? draws / total * 100 : 0),
    totalPlies: games.reduce((sum, game) => sum + game.plies, 0),
    averagePlies: round(averagePlies),
    averageTurns: round(averagePlies / 2),
    medianPlies,
    totalElapsedMs: round(games.reduce((sum, game) => sum + game.elapsedMs, 0)),
    totalAiMs: round(games.reduce((sum, game) => sum + game.aiMs, 0)),
    averageGameMs: round(mean(games.map((game) => game.elapsedMs))),
    reasons,
    sideWins,
    depthShortfalls: players[1].shortfalls + players[2].shortfalls,
    earlyExits: players[1].earlyExits + players[2].earlyExits,
    players,
  };
  for (const number of [1, 2]) {
    const player = summary.players[number];
    player.winRate = round(total ? player.wins / total * 100 : 0);
    player.averageCompletedDepth = round(player.botPlies ? player.depthSum / player.botPlies : 0, 2);
    player.averageAiMs = round(player.botPlies ? player.aiMs / player.botPlies : 0);
  }
  return summary;
}

export function runSimulation(options = {}, hooks = {}) {
  const config = normalizeSimulationConfig(options);
  const games = [];
  for (let gameNumber = 1; gameNumber <= config.games; gameNumber++) {
    games.push(playNormalizedGame(config, gameNumber, hooks));
  }
  return { config, games, summary: summarizeGames(games) };
}

export function formatSummaryText(summary, config) {
  const lines = [
    'KHET HEADLESS SELF-PLAY — ИТОГ',
    `Игроков/партий: ${summary.games}`,
    `Игрок 1: ${CLASS_META[config.player1.classId].name} (${config.player1.classId}), глубина ${config.player1.depth}, timeMs ${config.player1.timeMs}`,
    `Игрок 2: ${CLASS_META[config.player2.classId].name} (${config.player2.classId}), глубина ${config.player2.depth}, timeMs ${config.player2.timeMs}`,
    `Seed: ${config.seed}; random opening: ${config.opening}; стороны: ${config.alternateSides ? 'чередуются' : 'фиксированы'}; maxPlies: ${config.maxPlies}`,
    '',
    `Победил игрок номер 1: ${summary.player1Wins} раз (${summary.player1WinRate}%)`,
    `Победил игрок номер 2: ${summary.player2Wins} раз (${summary.player2WinRate}%)`,
    `Ничьих: ${summary.draws} (${summary.drawRate}%)`,
    `Средняя длина партии: ${summary.averagePlies} полуходов / ${summary.averageTurns} ходов`,
    `Медиана длины: ${summary.medianPlies} полуходов`,
    `Всего полуходов: ${summary.totalPlies}`,
    `Среднее время партии: ${summary.averageGameMs} мс; общее AI-время: ${summary.totalAiMs} мс`,
    `Depth shortfalls: ${summary.depthShortfalls} (бюджет/лимит); terminal early exits: ${summary.earlyExits} (доказанный результат)`,
    `Победы сторон: серебро ${summary.sideWins.silver}, красные ${summary.sideWins.red}, ничьи ${summary.sideWins.draws}`,
    '',
    'ПРИЧИНЫ ЗАВЕРШЕНИЯ',
    ...Object.entries(summary.reasons).map(([reason, count]) => `${reason}: ${count}`),
    '',
    'ТОЧНОСТЬ ГЛУБИНЫ',
  ];
  for (const number of [1, 2]) {
    const player = summary.players[number];
    lines.push(`Игрок ${number}: средняя completed depth ${player.averageCompletedDepth}; shortfalls ${player.shortfalls}; early exits ${player.earlyExits}; aborted ${player.aborted}; средний AI ${player.averageAiMs} мс/ход`);
    lines.push(`  за серебро: ${player.silverWins}/${player.silverGames} побед; за красных: ${player.redWins}/${player.redGames} побед`);
  }
  return lines.join('\n');
}
