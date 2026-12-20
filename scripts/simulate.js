#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CLASS_META } from '../src/khet/engine.js';
import {
  normalizeSimulationConfig,
  runSimulation,
  formatSummaryText,
} from '../src/khet/simulation.js';
import {
  createGameReporter,
  formatGamesCsv,
  formatSummaryCsv,
} from '../src/khet/simulation-report.js';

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

function writeCsvFiles(destination, games, summary) {
  fs.writeFileSync(path.join(destination, 'summary.csv'), formatSummaryCsv(summary));
  fs.writeFileSync(path.join(destination, 'games.csv'), formatGamesCsv(games));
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

export function main(argv = process.argv.slice(2)) {
  const { options, outDir, help } = parseSimulationArgs(argv);
  if (help) { console.log(HELP); return null; }
  const config = normalizeSimulationConfig(options);
  const destination = prepareOutputDirectory(process.cwd(), outDir);
  const reporter = createGameReporter();
  const files = [];
  const hooks = {
    onGameStart(context) {
      reporter.onGameStart(context);
    },
    onPly(entry) {
      reporter.onPly(entry);
    },
    onGameEnd(result) {
      const report = reporter.onGameEnd(result);
      fs.writeFileSync(path.join(destination, report.logName), report.logText);
      fs.writeFileSync(path.join(destination, report.jsonName), report.jsonText);
      files.push(report.file);
      console.log(`[${result.gameNumber}/${config.games}] ${result.outcome} (${result.reason}) · ${result.plies} plies · ${result.elapsedMs.toFixed(0)} ms · ${report.logName}`);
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
