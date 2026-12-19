import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  normalizeSimulationConfig,
  runSimulation,
  formatSummaryText,
} from '../src/khet/simulation.js';
import { parseSimulationArgs } from '../scripts/simulate.js';

const root = fileURLToPath(new URL('..', import.meta.url));

function fastConfig(overrides = {}) {
  return {
    games: 1,
    seed: 42,
    opening: 0,
    maxPlies: 6,
    alternateSides: false,
    rootLimit: 16,
    player1: { classId: 'owl', depth: 1, timeMs: 0 },
    player2: { classId: 'scorpion', depth: 1, timeMs: 0 },
    ...overrides,
  };
}

function compactResult(result) {
  const stats = (value) => Object.fromEntries([1, 2].map((number) => {
    const { plies, nodes, depthSum, shortfalls, earlyExits, aborted, requestedDepth } = value[number];
    return [number, { plies, nodes, depthSum, shortfalls, earlyExits, aborted, requestedDepth }];
  }));
  return {
    config: result.config,
    games: result.games.map((game) => ({
      gameNumber: game.gameNumber,
      seed: game.seed,
      outcome: game.outcome,
      reason: game.reason,
      plies: game.plies,
      openingPlies: game.openingPlies,
      sideAssignments: game.sideAssignments,
      players: game.players,
      playerStats: stats(game.playerStats),
    })),
    summary: {
      player1Wins: result.summary.player1Wins,
      player2Wins: result.summary.player2Wins,
      draws: result.summary.draws,
      totalPlies: result.summary.totalPlies,
      averagePlies: result.summary.averagePlies,
      reasons: result.summary.reasons,
      sideWins: result.summary.sideWins,
      depthShortfalls: result.summary.depthShortfalls,
      earlyExits: result.summary.earlyExits,
    },
  };
}

test('CLI parser accepts matchup, depth, budget, side and output options', () => {
  const parsed = parseSimulationArgs([
    '--games=3', '--p1', 'owl', '--p1-depth', '4', '--p2-class', 'phoenix', '--p2-depth=2',
    '--time-ms', '0', '--fixed-sides', '--opening', '2', '--max-plies', '20', '--out', 'simulations/test',
  ]);
  assert.equal(parsed.options.games, 3);
  assert.equal(parsed.options.player1.classId, 'owl');
  assert.equal(parsed.options.player1.depth, 4);
  assert.equal(parsed.options.player2.classId, 'phoenix');
  assert.equal(parsed.options.player2.depth, 2);
  assert.equal(parsed.options.player1.timeMs, 0);
  assert.equal(parsed.options.player2.timeMs, 0);
  assert.equal(parsed.options.alternateSides, false);
  assert.equal(parsed.outDir, 'simulations/test');
  const config = normalizeSimulationConfig(parsed.options);
  assert.equal(config.opening, 2);
  assert.throws(() => normalizeSimulationConfig(fastConfig({ player1: { classId: 'unknown', depth: 1, timeMs: 0 } })), /unknown class/);
  assert.throws(() => normalizeSimulationConfig(fastConfig({ games: 0 })), /games/);
  assert.throws(() => normalizeSimulationConfig(fastConfig({ opening: 10, maxPlies: 2 })), /opening/);
});

test('seeded self-play is reproducible and alternates player sides', () => {
  const config = fastConfig({
    games: 2,
    seed: 77,
    opening: 2,
    maxPlies: 10,
    alternateSides: true,
    player1: { classId: 'owl', depth: 1, timeMs: 0 },
    player2: { classId: 'scorpion', depth: 1, timeMs: 0 },
  });
  const eventsA = [];
  const eventsB = [];
  const collect = (target) => (entry, context) => target.push({
    game: context.gameNumber,
    ply: entry.ply,
    notation: entry.notation,
    opening: entry.opening,
    playerNumber: entry.playerNumber,
  });
  const first = runSimulation(config, { onPly: collect(eventsA) });
  const second = runSimulation(config, { onPly: collect(eventsB) });
  assert.deepEqual(compactResult(first), compactResult(second));
  assert.deepEqual(eventsA, eventsB);
  assert.deepEqual(first.games[0].sideAssignments, { silver: 1, red: 2 });
  assert.deepEqual(first.games[1].sideAssignments, { silver: 2, red: 1 });
  assert.ok(first.games.every((game) => game.openingPlies === 2));
  assert.equal(eventsA.length, first.summary.totalPlies);
});

test('different seeds vary the opening and unlimited budget honors requested depth', () => {
  const openingEvents = (seed) => {
    const events = [];
    runSimulation(fastConfig({ seed, opening: 4, maxPlies: 4 }), { onPly: (entry) => events.push(entry.notation) });
    return events;
  };
  assert.notDeepEqual(openingEvents(1), openingEvents(2));

  const exact = runSimulation(fastConfig({
    maxPlies: 1,
    player1: { classId: 'mantis', depth: 2, timeMs: 0 },
    player2: { classId: 'badger', depth: 1, timeMs: 0 },
  }));
  assert.equal(exact.games[0].playerStats[1].depthSum, 2);
  assert.equal(exact.games[0].playerStats[1].shortfalls, 0);
  assert.equal(exact.summary.depthShortfalls, 0);
});

test('move cap produces a draw and summary contains requested aggregates', () => {
  const result = runSimulation(fastConfig({ maxPlies: 1 }));
  assert.equal(result.games[0].plies, 1);
  assert.equal(result.games[0].outcome, 'draw');
  assert.equal(result.games[0].reason, 'move-cap');
  assert.equal(result.summary.draws, 1);
  assert.equal(result.summary.player1Wins + result.summary.player2Wins + result.summary.draws, 1);
  assert.equal(result.summary.averagePlies, 1);
  assert.equal(result.summary.averageTurns, 0.5);
  const text = formatSummaryText(result.summary, result.config);
  assert.match(text, /Победил игрок номер 1: 0 раз/);
  assert.match(text, /Победил игрок номер 2: 0 раз/);
  assert.match(text, /Ничьих: 1/);
  assert.match(text, /Средняя длина партии: 1 полуходов \/ 0.5 ходов/);
});

test('real CLI writes full per-game logs and summary exports', () => {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'khet-simulation-'));
  const output = path.join(temporary, 'run');
  try {
    const stdout = execFileSync(process.execPath, [
      'scripts/simulate.js', '--games', '2', '--p1-class', 'owl', '--p1-depth', '1',
      '--p2-class', 'phoenix', '--p2-depth', '1', '--time-ms', '0', '--opening', '1',
      '--max-plies', '4', '--seed', '9', '--out', output,
    ], { cwd: root, encoding: 'utf8', timeout: 120000 });
    assert.match(stdout, /Full logs and summaries:/);
    for (const name of ['summary.txt', 'summary.json', 'summary.csv', 'games.csv', 'game-0001.log', 'game-0001.json', 'game-0002.log', 'game-0002.json']) {
      assert.ok(fs.existsSync(path.join(output, name)), `Missing ${name}`);
    }
    const summary = JSON.parse(fs.readFileSync(path.join(output, 'summary.json'), 'utf8'));
    assert.equal(summary.config.games, 2);
    assert.equal(summary.summary.games, 2);
    assert.equal(summary.summary.player1Wins + summary.summary.player2Wins + summary.summary.draws, 2);
    assert.equal(summary.files.length, 2);
    assert.equal(summary.games.length, 2);
    const log = fs.readFileSync(path.join(output, 'game-0001.log'), 'utf8');
    for (const marker of ['PLY 001', 'ACTION', 'LASER', 'PATH', 'HITS', 'BOARD', 'POSITION_KEY', '=== RESULT ===']) {
      assert.ok(log.includes(marker), `Log missing ${marker}`);
    }
    const game = JSON.parse(fs.readFileSync(path.join(output, 'game-0001.json'), 'utf8'));
    assert.equal(game.plies.length, game.result.plies);
    assert.equal(game.config.player1.classId, 'owl');
    assert.equal(game.config.player2.classId, 'phoenix');
    assert.match(fs.readFileSync(path.join(output, 'summary.txt'), 'utf8'), /Средняя длина партии/);
  } finally {
    fs.rmSync(temporary, { recursive: true, force: true });
  }
});
