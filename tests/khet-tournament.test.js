import test from 'node:test';
import assert from 'node:assert/strict';
import JSZip from 'jszip';
import { CLASS_IDS } from '../src/khet/classes.js';
import { buildTournamentMatchups } from '../src/khet/tournament-config.js';
import { runTournament } from '../src/khet/tournament.js';

function fastConfig(overrides = {}) {
  return {
    games: 2,
    seed: 42,
    opening: 1,
    maxPlies: 3,
    alternateSides: true,
    rootLimit: 8,
    player1: { classId: 'fox', depth: 1, timeMs: 0 },
    player2: { classId: 'owl', depth: 1, timeMs: 0 },
    ...overrides,
  };
}

test('tournament builder keeps one match and independent player settings', () => {
  const options = fastConfig({
    player1: { classId: 'fox', depth: 7, timeMs: 125 },
    player2: { classId: 'phoenix', depth: 3, timeMs: 250 },
  });
  const matchups = buildTournamentMatchups('single', options);
  assert.equal(matchups.length, 1);
  assert.equal(matchups[0].name, 'fox-vs-phoenix');
  assert.equal(matchups[0].options.player1.depth, 7);
  assert.equal(matchups[0].options.player1.timeMs, 125);
  assert.equal(matchups[0].options.player2.depth, 3);
  assert.equal(matchups[0].options.player2.timeMs, 250);
  assert.throws(() => buildTournamentMatchups('unknown', options), /Unknown tournament mode/);
});

test('focus mode builds Fox against all ten classes as player 1', () => {
  const matchups = buildTournamentMatchups('focus', fastConfig({
    games: 100,
    player1: { classId: 'mantis', depth: 6, timeMs: 111 },
    player2: { classId: 'badger', depth: 3, timeMs: 222 },
  }), 'fox');
  assert.equal(matchups.length, 10);
  assert.deepEqual(matchups.map((matchup) => matchup.name), CLASS_IDS.map((classId) => `fox-vs-${classId}`));
  assert.equal(new Set(matchups.map((matchup) => matchup.name)).size, 10);
  assert.ok(matchups.some((matchup) => matchup.name === 'fox-vs-fox'));
  matchups.forEach((matchup, index) => {
    assert.equal(matchup.options.games, 100);
    assert.equal(matchup.options.alternateSides, true);
    assert.equal(matchup.options.player1.classId, 'fox');
    assert.equal(matchup.options.player1.depth, 6);
    assert.equal(matchup.options.player1.timeMs, 111);
    assert.equal(matchup.options.player2.classId, CLASS_IDS[index]);
    assert.equal(matchup.options.player2.depth, 3);
    assert.equal(matchup.options.player2.timeMs, 222);
  });
  assert.throws(() => buildTournamentMatchups('focus', fastConfig(), 'unknown'), /Unknown focus class/);
});

test('full grid builds every ordered pair exactly once, including mirrors', () => {
  const matchups = buildTournamentMatchups('all', fastConfig());
  assert.equal(matchups.length, 100);
  assert.equal(new Set(matchups.map((matchup) => matchup.name)).size, 100);
  assert.equal(matchups[0].name, 'mantis-vs-mantis');
  assert.equal(matchups.at(-1).name, 'phoenix-vs-phoenix');
  for (const player1 of CLASS_IDS) {
    for (const player2 of CLASS_IDS) {
      const name = `${player1}-vs-${player2}`;
      assert.equal(matchups.filter((matchup) => matchup.name === name).length, 1, name);
    }
  }
  assert.notStrictEqual(matchups[0].options, matchups[1].options);
  assert.notStrictEqual(matchups[0].options.player1, matchups[1].options.player1);
});

test('tournament runner reports progress and creates a complete readable ZIP', async () => {
  const allFoxMatchups = buildTournamentMatchups('focus', fastConfig(), 'fox');
  const selected = allFoxMatchups.filter(({ name }) => ['fox-vs-owl', 'fox-vs-fox'].includes(name));
  const progress = [];
  const result = await runTournament(selected, { onProgress: (event) => progress.push(event) });

  assert.equal(result.totalGames, 4);
  assert.deepEqual(result.matchups.map((matchup) => matchup.name), ['fox-vs-owl', 'fox-vs-fox']);
  assert.ok(result.matchups.every((matchup) => matchup.summary.games === 2));
  assert.ok(result.archive instanceof ArrayBuffer);
  assert.deepEqual(progress.filter((event) => event.phase === 'playing').map((event) => event.completedGames), [1, 2, 3, 4]);
  assert.deepEqual(progress.filter((event) => event.phase === 'playing').map((event) => event.gameNumber), [1, 2, 1, 2]);
  assert.equal(progress.at(-1).phase, 'packing');
  assert.equal(progress.at(-1).completedGames, 4);

  const zip = await JSZip.loadAsync(result.archive);
  for (const name of ['summary.txt', 'summary.json', 'all-results.csv']) {
    assert.ok(zip.file(name), `Missing root ${name}`);
  }
  assert.equal(await zip.file('summary.txt').async('string'), `${result.summaryText}\n`);
  assert.equal(await zip.file('all-results.csv').async('string'), result.csv);
  assert.equal(result.csv.trim().split('\n').length, 3);
  const rootSummary = JSON.parse(await zip.file('summary.json').async('string'));
  assert.equal(rootSummary.totalGames, 4);
  assert.equal(rootSummary.matchups.length, 2);

  for (const { name } of selected) {
    for (const file of ['summary.txt', 'summary.json', 'summary.csv', 'games.csv']) {
      assert.ok(zip.file(`${name}/${file}`), `Missing ${name}/${file}`);
    }
    assert.equal((await zip.file(`${name}/games.csv`).async('string')).trim().split('\n').length, 3);
    const matchupSummary = JSON.parse(await zip.file(`${name}/summary.json`).async('string'));
    assert.equal(matchupSummary.config.games, 2);
    assert.equal(matchupSummary.games.length, 2);
    assert.equal(matchupSummary.files.length, 2);
    assert.equal(matchupSummary.config.player1.classId, 'fox');

    for (const gameNumber of [1, 2]) {
      const base = `${name}/game-${String(gameNumber).padStart(4, '0')}`;
      const log = await zip.file(`${base}.log`).async('string');
      for (const marker of ['CONFIG', 'SIDE_ASSIGNMENTS', 'PLY 001', 'ACTION', 'LASER', 'PATH', 'HITS', 'BOARD', 'POSITION_KEY', '=== RESULT ===', 'FINAL_BOARD']) {
        assert.ok(log.includes(marker), `${base}.log missing ${marker}`);
      }
      const game = JSON.parse(await zip.file(`${base}.json`).async('string'));
      assert.equal(game.result.gameNumber, gameNumber);
      assert.equal(game.plies.length, game.result.plies);
      assert.equal(game.config.player1.classId, 'fox');
      assert.equal(game.players[1].side, gameNumber === 1 ? 'silver' : 'red');
      assert.deepEqual(game.sideAssignments, gameNumber === 1
        ? { silver: 1, red: 2 }
        : { silver: 2, red: 1 });
    }
  }
});

test('tournament runner rejects empty, duplicate and unsafe matchups', async () => {
  const [valid] = buildTournamentMatchups('single', fastConfig());
  await assert.rejects(runTournament([]), /хотя бы один матч/);
  await assert.rejects(runTournament([valid, valid]), /Повторяющееся имя матча/);
  await assert.rejects(runTournament([{ ...valid, name: '../escape' }]), /Некорректное имя матча/);
  await assert.rejects(runTournament([{
    name: 'invalid-class',
    options: fastConfig({ player1: { classId: 'unknown', depth: 1, timeMs: 0 } }),
  }]), /unknown class/);
});
