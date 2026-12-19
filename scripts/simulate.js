#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  CLASS_META,
  PIECE_META,
  actionNotation,
  inside,
  laserOutcomeText,
  positionKey,
  squareName,
  toIndex,
} from '../src/khet/engine.js';
import {
  normalizeSimulationConfig,
  runSimulation,
  formatSummaryText,
} from '../src/khet/simulation.js';

const HELP = `Khet headless bot self-play

Usage:
  npm run simulate -- [options]

Required matchup options (defaults shown in parentheses):
  --games N                 Number of games (2)
  --p1-class ID             Player 1 class (mantis)
  --p2-class ID             Player 2 class (badger)
  --p1-depth N              Player 1 requested depth, 1..12 (2)
  --p2-depth N              Player 2 requested depth, 1..12 (2)

Search and reproducibility:
  --time-ms N               Shared search budget per ply; 0 = unlimited (500)
  --p1-time-ms N            Override player 1 budget
  --p2-time-ms N            Override player 2 budget
  --root-limit N            Maximum root candidates after tactical sweep (40)
  --seed N                  Reproducible random seed (20261219)
  --opening N               Random normal-action opening plies, 0..40 (4)
  --sides alternate|fixed   Alternate player sides or keep player 1 silver
  --fixed-sides             Alias for --sides fixed
  --alternate-sides         Alias for --sides alternate
  --max-plies N             Draw cap including opening plies (240)
  --out DIR                 Output directory; must be empty if it exists
  --help                    Show this help

Class IDs: ${Object.keys(CLASS_META).join(', ')}
Aliases: --p1 ID = --p1-class ID; --p2 ID = --p2-class ID.

Example:
  npm run simulate -- --games 20 --p1-class mantis --p1-depth 4 --p2-class owl --p2-depth 3 --time-ms 1000 --seed 42

Exact-depth example (can be slow):
  npm run simulate -- --games 2 --p1-class phoenix --p1-depth 4 --p2-class elephant --p2-depth 4 --time-ms 0 --opening 2

Outputs: full game-XXXX.log/.json, summary.txt/.json/.csv and games.csv.
Generated simulations/ directories are gitignored.`;

function takeValue(argv, index, inline, flag) {
  if (inline !== undefined) return { value: inline, index };
  if (index + 1 >= argv.length) throw new Error(`${flag} requires a value`);
  return { value: argv[index + 1], index: index + 1 };
}

function numberValue(value, flag) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new Error(`${flag} expects a finite number, got: ${value}`);
  return number;
}

export function parseSimulationArgs(argv) {
  const options = { player1: {}, player2: {} };
  let outDir = null;
  let help = false;
  for (let index = 0; index < argv.length; index++) {
    const argument = argv[index];
    const equal = argument.indexOf('=');
    const flag = equal >= 0 ? argument.slice(0, equal) : argument;
    const inline = equal >= 0 ? argument.slice(equal + 1) : undefined;
    if (flag === '--help' || flag === '-h') { help = true; continue; }
    if (flag === '--fixed-sides') { options.alternateSides = false; continue; }
    if (flag === '--alternate-sides') { options.alternateSides = true; continue; }
    const taken = takeValue(argv, index, inline, flag);
    const value = taken.value;
    index = taken.index;
    switch (flag) {
      case '--games': options.games = numberValue(value, flag); break;
      case '--p1-class': case '--p1': options.player1.classId = value; break;
      case '--p2-class': case '--p2': options.player2.classId = value; break;
      case '--p1-depth': options.player1.depth = numberValue(value, flag); break;
      case '--p2-depth': options.player2.depth = numberValue(value, flag); break;
      case '--depth':
        options.player1.depth = numberValue(value, flag);
        options.player2.depth = numberValue(value, flag);
        break;
      case '--time-ms':
        options.player1.timeMs = numberValue(value, flag);
        options.player2.timeMs = numberValue(value, flag);
        break;
      case '--p1-time-ms': options.player1.timeMs = numberValue(value, flag); break;
      case '--p2-time-ms': options.player2.timeMs = numberValue(value, flag); break;
      case '--root-limit': options.rootLimit = numberValue(value, flag); break;
      case '--seed': options.seed = numberValue(value, flag); break;
      case '--opening': case '--random-opening': options.opening = numberValue(value, flag); break;
      case '--max-plies': options.maxPlies = numberValue(value, flag); break;
      case '--sides':
        if (!['alternate', 'fixed'].includes(value)) throw new Error('--sides expects alternate or fixed');
        options.alternateSides = value === 'alternate';
        break;
      case '--out': outDir = value; break;
      default: throw new Error(`Unknown option: ${flag}\n\n${HELP}`);
    }
  }
  return { options, outDir, help };
}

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

function resultText(result) {
  return [
    '',
    '=== RESULT ===',
    `outcome=${result.outcome} winnerPlayer=${result.winnerPlayer || '-'} winnerSide=${result.winnerSide || '-'} reason=${result.reason}`,
    `plies=${result.plies} turns=${result.turns} openingPlies=${result.openingPlies} botPlies=${result.botPlies}`,
    `elapsedMs=${result.elapsedMs.toFixed(3)} aiMs=${result.aiMs.toFixed(3)}`,
    `playerStats=${JSON.stringify(result.playerStats)}`,
  ].join('\n');
}

function prepareOutputDirectory(root, requested) {
  if (requested) {
    const destination = path.resolve(root, requested);
    if (fs.existsSync(destination) && fs.readdirSync(destination).length) {
      throw new Error(`Output directory is not empty: ${destination}`);
    }
    fs.mkdirSync(destination, { recursive: true });
    return destination;
  }
  const base = path.join(root, 'simulations');
  fs.mkdirSync(base, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  for (let suffix = 0; ; suffix++) {
    const destination = path.join(base, `run-${stamp}-${process.pid}${suffix ? `-${suffix}` : ''}`);
    if (!fs.existsSync(destination)) {
      fs.mkdirSync(destination, { recursive: true });
      return destination;
    }
  }
}

function writeCsvFiles(destination, games, summary) {
  const metrics = [
    ['games', summary.games], ['player1_wins', summary.player1Wins], ['player2_wins', summary.player2Wins],
    ['draws', summary.draws], ['player1_win_rate_percent', summary.player1WinRate],
    ['player2_win_rate_percent', summary.player2WinRate], ['average_plies', summary.averagePlies],
    ['average_turns', summary.averageTurns], ['median_plies', summary.medianPlies],
    ['depth_shortfalls', summary.depthShortfalls], ['terminal_early_exits', summary.earlyExits], ['total_ai_ms', summary.totalAiMs],
  ];
  fs.writeFileSync(path.join(destination, 'summary.csv'), `metric,value\n${metrics.map((row) => row.join(',')).join('\n')}\n`);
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
  fs.writeFileSync(path.join(destination, 'games.csv'), `${header.join(',')}\n${rows.map((row) => row.join(',')).join('\n')}\n`);
}

export function main(argv = process.argv.slice(2)) {
  const { options, outDir, help } = parseSimulationArgs(argv);
  if (help) { console.log(HELP); return null; }
  const config = normalizeSimulationConfig(options);
  const destination = prepareOutputDirectory(process.cwd(), outDir);
  let current = null;
  const files = [];
  const hooks = {
    onGameStart(context) {
      current = {
        gameNumber: context.gameNumber,
        seed: context.seed,
        config,
        players: context.players,
        sideAssignments: context.sideAssignments,
        initialState: context.state,
        lastState: context.state,
        plies: [],
        lines: [
          `KHET HEADLESS GAME ${context.gameNumber}`,
          `CONFIG ${JSON.stringify(config)}`,
          `GAME_SEED ${context.seed}`,
          `SIDE_ASSIGNMENTS ${JSON.stringify(context.sideAssignments)}`,
          `PLAYERS ${JSON.stringify(context.players)}`,
          'INITIAL_BOARD', formatBoard(context.state),
          `INITIAL_POSITION_KEY ${positionKey(context.state)}`,
        ],
      };
    },
    onPly(entry) {
      current.lastState = entry.state;
      current.plies.push(entry);
      current.lines.push(formatPly(entry));
    },
    onGameEnd(result) {
      current.lines.push(resultText(result), 'FINAL_BOARD', formatBoard(current.lastState));
      const base = `game-${String(result.gameNumber).padStart(4, '0')}`;
      const logName = `${base}.log`;
      const jsonName = `${base}.json`;
      fs.writeFileSync(path.join(destination, logName), `${current.lines.join('\n')}\n`);
      fs.writeFileSync(path.join(destination, jsonName), `${JSON.stringify({ ...current, lines: undefined, finalState: current.lastState, result }, null, 2)}\n`);
      files.push({ game: result.gameNumber, log: logName, json: jsonName });
      console.log(`[${result.gameNumber}/${config.games}] ${result.outcome} (${result.reason}) · ${result.plies} plies · ${result.elapsedMs.toFixed(0)} ms · ${logName}`);
      current = null;
    },
  };

  const wallStarted = performance.now();
  const { games, summary } = runSimulation(config, hooks);
  const wallMs = performance.now() - wallStarted;
  const summaryText = formatSummaryText(summary, config);
  fs.writeFileSync(path.join(destination, 'summary.txt'), `${summaryText}\n`);
  fs.writeFileSync(path.join(destination, 'summary.json'), `${JSON.stringify({ config, summary, wallMs, files, games }, null, 2)}\n`);
  writeCsvFiles(destination, games, summary);
  console.log(`\n${summaryText}`);
  console.log(`\nWall time including log I/O: ${wallMs.toFixed(1)} ms`);
  console.log(`Full logs and summaries: ${destination}`);
  return { destination, summary, games };
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === invokedPath) {
  try { main(); } catch (error) {
    console.error(`Simulation failed: ${error.message}`);
    process.exitCode = 1;
  }
}
