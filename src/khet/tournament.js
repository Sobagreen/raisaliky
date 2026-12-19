import JSZip from 'jszip';
import {
  normalizeSimulationConfig,
  runSimulation,
  formatSummaryText,
} from './simulation.js';
import {
  createGameReporter,
  formatGamesCsv,
  formatMatchupsCsv,
  formatSummaryCsv,
  formatTournamentSummaryText,
} from './simulation-report.js';

function normalizeMatchups(matchups) {
  if (!Array.isArray(matchups) || !matchups.length) {
    throw new Error('Добавьте хотя бы один матч');
  }
  const names = new Set();
  return matchups.map((matchup, index) => {
    const name = String(matchup?.name || `match-${index + 1}`);
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(name)) {
      throw new Error(`Некорректное имя матча: ${name}`);
    }
    if (names.has(name)) throw new Error(`Повторяющееся имя матча: ${name}`);
    names.add(name);
    return { name, config: normalizeSimulationConfig(matchup.options || {}) };
  });
}

/**
 * Run one or more headless matchups and build a downloadable report archive.
 * This module is deliberately DOM-free so the same code runs in a browser
 * worker and in Node tests.
 */
export async function runTournament(matchups, { onProgress } = {}) {
  const normalized = normalizeMatchups(matchups);
  const totalGames = normalized.reduce((sum, matchup) => sum + matchup.config.games, 0);
  const started = performance.now();
  const zip = new JSZip();
  const results = [];
  let completedGames = 0;

  for (let matchupIndex = 0; matchupIndex < normalized.length; matchupIndex++) {
    const { name, config } = normalized[matchupIndex];
    const matchupStarted = performance.now();
    const reporter = createGameReporter();
    const reports = [];
    const result = runSimulation(config, {
      onGameStart(context) {
        reporter.onGameStart(context);
      },
      onPly(entry) {
        reporter.onPly(entry);
      },
      onGameEnd(game) {
        const report = reporter.onGameEnd(game);
        reports.push(report);
        completedGames++;
        onProgress?.({
          phase: 'playing',
          completedGames,
          totalGames,
          matchupIndex,
          matchupCount: normalized.length,
          matchupName: name,
          gameNumber: game.gameNumber,
          game,
        });
      },
    });
    const wallMs = performance.now() - matchupStarted;
    const summaryText = formatSummaryText(result.summary, result.config);
    const folder = zip.folder(name);
    folder.file('summary.txt', `${summaryText}\n`);
    folder.file('summary.json', `${JSON.stringify({
      config: result.config,
      summary: result.summary,
      wallMs,
      files: reports.map((report) => report.file),
      games: result.games,
    }, null, 2)}\n`);
    folder.file('summary.csv', formatSummaryCsv(result.summary));
    folder.file('games.csv', formatGamesCsv(result.games));
    for (const report of reports) {
      folder.file(report.logName, report.logText);
      folder.file(report.jsonName, report.jsonText);
    }
    results.push({
      name,
      config: result.config,
      summary: result.summary,
      games: result.games,
      summaryText,
      wallMs,
    });
  }

  const simulationMs = performance.now() - started;
  const summaryText = formatTournamentSummaryText(results, totalGames, simulationMs);
  const csv = formatMatchupsCsv(results);
  zip.file('summary.txt', `${summaryText}\n`);
  zip.file('summary.json', `${JSON.stringify({
    createdAt: new Date().toISOString(),
    totalGames,
    wallMs: simulationMs,
    matchups: results.map(({ name, config, summary, wallMs }) => ({ name, config, summary, wallMs })),
  }, null, 2)}\n`);
  zip.file('all-results.csv', csv);

  onProgress?.({ phase: 'packing', completedGames, totalGames, matchupCount: normalized.length });
  const archive = await zip.generateAsync({
    type: 'arraybuffer',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });
  const wallMs = performance.now() - started;
  return { matchups: results, totalGames, simulationMs, wallMs, summaryText, csv, archive };
}
