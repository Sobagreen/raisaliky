import {
  inside,
  laserOutcomeText,
  positionKey,
  squareName,
  toIndex,
} from './engine.js';

const TYPE_CODE = { pharaoh: 'F', anubis: 'A', pyramid: 'P', scarab: 'S', sphinx: 'X', echo: 'E' };

export function formatBoard(state) {
  const lines = ['     A    B    C    D    E    F    G    H    I    J'];
  for (let r = 7; r >= 0; r--) {
    const cells = [];
    for (let c = 0; c < 10; c++) {
      const piece = state.board[toIndex(r, c)];
      if (!piece) { cells.push('  .  '); continue; }
      const status = piece.shielded ? 'H' : piece.stun > 0 ? '!' : '';
      cells.push(`${piece.owner === 'silver' ? 's' : 'r'}${TYPE_CODE[piece.type] || '?'}${piece.dir}${status}`.padEnd(5, ' '));
    }
    lines.push(`${r + 1}  ${cells.join(' ')}`);
  }
  lines.push('Legend: s/r = silver/red; F pharaoh, A anubis, P pyramid, S scarab, X sphinx, E echo; !=stun, H=shield');
  return lines.join('\n');
}

function pointName(point) {
  return inside(point.r, point.c) ? squareName(toIndex(point.r, point.c)) : `OUT(${point.r},${point.c})`;
}

function abilityText(entry) {
  const { action, state } = entry;
  if (!action.ability) return '';
  switch (action.kind) {
    case 'rotate': return `Remote rotation at ${squareName(action.at)}`;
    case 'fly': return `Flight ${squareName(action.from)} -> ${squareName(action.to)}`;
    case 'deploy': return `Echo deployed at ${squareName(action.at)}`;
    case 'feint': return `Feint to ${squareName(action.to)} facing ${action.dir}`;
    case 'charge': return `Charge destroyed the target at ${squareName(action.to)}`;
    case 'push': return `Push ${squareName(action.at)} -> ${squareName(action.to)}`;
    case 'sting': return `Stun applied at ${squareName(action.at)}`;
    case 'guard': return `Pharaoh shield activated at ${squareName(action.at)}`;
    case 'revive': return `Revived ${state.board[action.at]?.type || 'piece'} at ${squareName(action.at)}`;
    default: return `Ability ${action.kind}`;
  }
}

export function formatPly(entry) {
  const { state, laser, ai } = entry;
  const lines = [
    '',
    `--- PLY ${String(entry.ply).padStart(3, '0')} | PLAYER ${entry.playerNumber} | ${entry.owner} | ${entry.classId} | ${entry.opening ? 'RANDOM OPENING' : 'BOT'} ---`,
    `ACTION ${entry.notation}`,
  ];
  const effect = abilityText(entry);
  if (effect) lines.push(`ABILITY ${effect}`);
  if (ai) {
    lines.push(`AI requestedDepth=${ai.requestedDepth} completedDepth=${ai.depth} nodes=${ai.nodes} elapsedMs=${ai.elapsedMs.toFixed(3)} score=${ai.score} aborted=${ai.aborted} immediate=${ai.immediate} terminatedEarly=${ai.terminatedEarly}`);
  }
  lines.push(`LASER effect=${laser.effect} piercing=${Boolean(laser.piercing)} loser=${laser.loser || '-'} outcome=${laserOutcomeText(laser)}`);
  lines.push(`PATH ${laser.points.map(pointName).join(' -> ') || '-'}`);
  lines.push(`HITS ${laser.hits.map((hit) => `${squareName(hit.at)}:${hit.owner}:${hit.type}:${hit.effect}:${hit.pieceId}`).join(' | ') || '-'}`);
  lines.push(`REFLECTIONS ${laser.reflections.map((item) => `${squareName(item.at)}:${item.from}->${item.to}`).join(' | ') || '-'}`);
  lines.push(`COOLDOWNS silver=${state.cooldowns.silver} red=${state.cooldowns.red}`);
  lines.push(`GRAVEYARD silver=[${state.graveyard.silver.map((piece) => `${piece.type}:${piece.dir}`).join(', ')}] red=[${state.graveyard.red.map((piece) => `${piece.type}:${piece.dir}`).join(', ')}]`);
  const statuses = [];
  state.board.forEach((piece, at) => {
    if (piece?.stun > 0) statuses.push(`${squareName(at)}:stun=${piece.stun}`);
    if (piece?.shielded) statuses.push(`${squareName(at)}:shielded`);
  });
  lines.push(`STATUSES ${statuses.join(' | ') || '-'}`);
  lines.push(`REPETITION ${entry.repetition}/3`);
  lines.push('BOARD', formatBoard(state));
  lines.push(`POSITION_KEY ${positionKey(state)}`);
  return lines.join('\n');
}

export function formatResult(result) {
  return [
    '',
    '=== RESULT ===',
    `outcome=${result.outcome} winnerPlayer=${result.winnerPlayer || '-'} winnerSide=${result.winnerSide || '-'} reason=${result.reason}`,
    `plies=${result.plies} turns=${result.turns} openingPlies=${result.openingPlies} botPlies=${result.botPlies}`,
    `elapsedMs=${result.elapsedMs.toFixed(3)} aiMs=${result.aiMs.toFixed(3)}`,
    `playerStats=${JSON.stringify(result.playerStats)}`,
  ].join('\n');
}

/**
 * Collect exactly the same human-readable and structured game reports in
 * Node and in the browser worker. No filesystem or DOM APIs live here.
 */
export function createGameReporter() {
  let current = null;

  return {
    onGameStart(context) {
      current = {
        gameNumber: context.gameNumber,
        seed: context.seed,
        config: context.config,
        players: context.players,
        sideAssignments: context.sideAssignments,
        initialState: context.state,
        lastState: context.state,
        plies: [],
        lines: [
          `KHET HEADLESS GAME ${context.gameNumber}`,
          `CONFIG ${JSON.stringify(context.config)}`,
          `GAME_SEED ${context.seed}`,
          `SIDE_ASSIGNMENTS ${JSON.stringify(context.sideAssignments)}`,
          `PLAYERS ${JSON.stringify(context.players)}`,
          'INITIAL_BOARD', formatBoard(context.state),
          `INITIAL_POSITION_KEY ${positionKey(context.state)}`,
        ],
      };
    },

    onPly(entry) {
      if (!current) throw new Error('Game ply received before game start');
      current.lastState = entry.state;
      current.plies.push(entry);
      current.lines.push(formatPly(entry));
    },

    onGameEnd(result) {
      if (!current) throw new Error('Game result received before game start');
      current.lines.push(formatResult(result), 'FINAL_BOARD', formatBoard(current.lastState));
      const base = `game-${String(result.gameNumber).padStart(4, '0')}`;
      const logName = `${base}.log`;
      const jsonName = `${base}.json`;
      const report = {
        game: result.gameNumber,
        logName,
        jsonName,
        logText: `${current.lines.join('\n')}\n`,
        jsonText: `${JSON.stringify({ ...current, lines: undefined, finalState: current.lastState, result }, null, 2)}\n`,
        file: { game: result.gameNumber, log: logName, json: jsonName },
      };
      current = null;
      return report;
    },
  };
}

export function formatSummaryCsv(summary) {
  const metrics = [
    ['games', summary.games], ['player1_wins', summary.player1Wins], ['player2_wins', summary.player2Wins],
    ['draws', summary.draws], ['player1_win_rate_percent', summary.player1WinRate],
    ['player2_win_rate_percent', summary.player2WinRate], ['average_plies', summary.averagePlies],
    ['average_turns', summary.averageTurns], ['median_plies', summary.medianPlies],
    ['depth_shortfalls', summary.depthShortfalls], ['terminal_early_exits', summary.earlyExits], ['total_ai_ms', summary.totalAiMs],
  ];
  return `metric,value\n${metrics.map((row) => row.join(',')).join('\n')}\n`;
}

export function formatGamesCsv(games) {
  const header = ['game', 'outcome', 'winner_player', 'winner_side', 'reason', 'plies', 'turns', 'seed', 'p1_class', 'p1_depth', 'p1_side', 'p2_class', 'p2_depth', 'p2_side', 'elapsed_ms', 'ai_ms', 'p1_avg_depth', 'p2_avg_depth', 'p1_shortfalls', 'p2_shortfalls', 'p1_early_exits', 'p2_early_exits'];
  const rows = games.map((game) => [
    game.gameNumber, game.outcome, game.winnerPlayer || '', game.winnerSide || '', game.reason, game.plies, game.turns, game.seed,
    game.players[1].classId, game.players[1].depth, game.players[1].side,
    game.players[2].classId, game.players[2].depth, game.players[2].side,
    game.elapsedMs.toFixed(3), game.aiMs.toFixed(3),
    (game.playerStats[1].plies ? game.playerStats[1].depthSum / game.playerStats[1].plies : 0).toFixed(2),
    (game.playerStats[2].plies ? game.playerStats[2].depthSum / game.playerStats[2].plies : 0).toFixed(2),
    game.playerStats[1].shortfalls, game.playerStats[2].shortfalls,
    game.playerStats[1].earlyExits, game.playerStats[2].earlyExits,
  ]);
  return `${header.join(',')}\n${rows.map((row) => row.join(',')).join('\n')}\n`;
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function formatMatchupsCsv(matchups) {
  const header = ['matchup', 'games', 'p1_class', 'p1_depth', 'p2_class', 'p2_depth', 'player1_wins', 'player2_wins', 'draws', 'player1_win_rate_percent', 'player2_win_rate_percent', 'draw_rate_percent', 'average_plies', 'average_turns', 'depth_shortfalls', 'early_exits', 'wall_ms'];
  const rows = matchups.map(({ name, config, summary, wallMs }) => [
    name, summary.games, config.player1.classId, config.player1.depth, config.player2.classId, config.player2.depth,
    summary.player1Wins, summary.player2Wins, summary.draws, summary.player1WinRate, summary.player2WinRate,
    summary.drawRate, summary.averagePlies, summary.averageTurns, summary.depthShortfalls, summary.earlyExits, wallMs.toFixed(1),
  ]);
  return `${header.join(',')}\n${rows.map((row) => row.map(csvCell).join(',')).join('\n')}\n`;
}

export function formatTournamentSummaryText(matchups, totalGames, wallMs) {
  const totals = matchups.reduce((accumulator, matchup) => {
    const summary = matchup.summary;
    accumulator.player1Wins += summary.player1Wins;
    accumulator.player2Wins += summary.player2Wins;
    accumulator.draws += summary.draws;
    accumulator.totalPlies += summary.totalPlies;
    accumulator.depthShortfalls += summary.depthShortfalls;
    accumulator.earlyExits += summary.earlyExits;
    return accumulator;
  }, { player1Wins: 0, player2Wins: 0, draws: 0, totalPlies: 0, depthShortfalls: 0, earlyExits: 0 });
  const averagePlies = totalGames ? totals.totalPlies / totalGames : 0;
  return [
    'KHET HEADLESS TOURNAMENT — ИТОГ',
    `Матчей: ${matchups.length}; партий: ${totalGames}`,
    `Победы в слотах игрока 1: ${totals.player1Wins}`,
    `Победы в слотах игрока 2: ${totals.player2Wins}`,
    `Ничьих: ${totals.draws}`,
    `Средняя длина: ${averagePlies.toFixed(1)} полуходов / ${(averagePlies / 2).toFixed(1)} ходов`,
    `Depth shortfalls: ${totals.depthShortfalls}; terminal early exits: ${totals.earlyExits}`,
    `Wall time: ${(wallMs / 1000).toFixed(2)} s`,
    '',
    'Подробные результаты по матчам: all-results.csv',
    'Полные логи: папки матчей и game-XXXX.log/.json',
  ].join('\n');
}
