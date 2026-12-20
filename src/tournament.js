import { CLASS_IDS, CLASS_META } from './khet/classes.js';
import { normalizeSimulationConfig } from './khet/simulation.js';
import { buildTournamentMatchups } from './khet/tournament-config.js';

const $ = (selector) => document.querySelector(selector);
const form = $('#tournamentForm');
const modeSelect = $('#tournamentMode');
const runButton = $('#tournamentRun');
const cancelButton = $('#tournamentCancel');
let activeWorker = null;
let runSerial = 0;
let running = false;
let latest = null;
let lastProgress = null;

function className(classId) {
  return CLASS_META[classId]?.name || classId;
}

function fillClassSelect(select, selected) {
  select.replaceChildren();
  for (const classId of CLASS_IDS) {
    const meta = CLASS_META[classId];
    const option = document.createElement('option');
    option.value = classId;
    option.textContent = `${meta.icon} ${meta.name} — ${meta.title}`;
    select.append(option);
  }
  select.value = selected;
}

fillClassSelect($('#tournamentP1Class'), 'fox');
fillClassSelect($('#tournamentP2Class'), 'mantis');
fillClassSelect($('#tournamentFocusClass'), 'fox');

function numeric(selector) {
  return Number($(selector).value);
}

function readBaseConfig() {
  const shared = modeSelect.value !== 'single';
  const p1Depth = shared ? '#tournamentSharedP1Depth' : '#tournamentP1Depth';
  const p1Time = shared ? '#tournamentSharedP1Time' : '#tournamentP1Time';
  const p2Depth = shared ? '#tournamentSharedP2Depth' : '#tournamentP2Depth';
  const p2Time = shared ? '#tournamentSharedP2Time' : '#tournamentP2Time';
  return normalizeSimulationConfig({
    games: numeric('#tournamentGames'),
    seed: numeric('#tournamentSeed'),
    opening: numeric('#tournamentOpening'),
    maxPlies: numeric('#tournamentMaxPlies'),
    alternateSides: $('#tournamentAlternateSides').checked,
    rootLimit: numeric('#tournamentRootLimit'),
    player1: {
      classId: $('#tournamentP1Class').value,
      depth: numeric(p1Depth),
      timeMs: numeric(p1Time),
    },
    player2: {
      classId: $('#tournamentP2Class').value,
      depth: numeric(p2Depth),
      timeMs: numeric(p2Time),
    },
  });
}

function buildMatchups() {
  return buildTournamentMatchups(
    modeSelect.value,
    readBaseConfig(),
    $('#tournamentFocusClass').value,
  );
}

function matchupCount() {
  if (modeSelect.value === 'single') return 1;
  if (modeSelect.value === 'focus') return CLASS_IDS.length;
  return CLASS_IDS.length * CLASS_IDS.length;
}

function plural(number, forms) {
  const absolute = Math.abs(number) % 100;
  const last = absolute % 10;
  if (absolute > 10 && absolute < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

function updateEstimate() {
  const count = matchupCount();
  const games = numeric('#tournamentGames');
  const total = count * (Number.isFinite(games) ? games : 0);
  const estimate = $('#tournamentEstimate');
  const large = total > 500;
  estimate.textContent = `${count} ${plural(count, ['матч', 'матча', 'матчей'])} · ${total} ${plural(total, ['партия', 'партии', 'партий'])} всего`;
  estimate.classList.toggle('is-warning', large);
  const warning = $('#tournamentWarning');
  warning.classList.toggle('hidden', !large);
  warning.textContent = large
    ? 'Большой прогон: расчёт и ZIP могут занять много времени и памяти. Не закрывайте вкладку. Перед запуском появится подтверждение.'
    : '';
}

function setSectionEnabled(selector, enabled) {
  for (const element of $(selector).querySelectorAll('input, select')) {
    element.disabled = running || !enabled;
  }
}

function updateMode() {
  const mode = modeSelect.value;
  $('#singleMatchup').classList.toggle('hidden', mode !== 'single');
  $('#focusMatchup').classList.toggle('hidden', mode !== 'focus');
  $('#allMatchupNote').classList.toggle('hidden', mode !== 'all');
  $('#sharedPlayerSettings').classList.toggle('hidden', mode === 'single');
  // Disabled controls are excluded from constraint validation. Without this,
  // an invalid value in a hidden mode could block an otherwise valid run.
  setSectionEnabled('#singleMatchup', mode === 'single');
  setSectionEnabled('#sharedPlayerSettings', mode !== 'single');
  $('#tournamentFocusClass').disabled = running || mode !== 'focus';
  updateEstimate();
}

function setFormDisabled(disabled) {
  for (const element of form.querySelectorAll('input, select')) element.disabled = disabled;
  runButton.disabled = disabled;
  cancelButton.disabled = !disabled;
  updateMode();
}

function terminateWorker() {
  if (activeWorker) {
    activeWorker.terminate();
    activeWorker = null;
  }
}

function clearReport() {
  latest = null;
  lastProgress = null;
  $('#tournamentReport').classList.add('hidden');
  $('#tournamentError').classList.add('hidden');
  $('#tournamentTableBody').replaceChildren();
  for (const id of ['downloadZip', 'downloadCsv', 'downloadJson', 'downloadTxt']) $(`#${id}`).disabled = true;
}

function showError(message) {
  const element = $('#tournamentError');
  element.textContent = message;
  element.classList.remove('hidden');
}

function setProgress(progress) {
  lastProgress = progress;
  const percent = progress.totalGames
    ? Math.min(100, Math.round(progress.completedGames / progress.totalGames * 100))
    : 0;
  $('#tournamentProgressBar').style.width = `${progress.phase === 'packing' ? 100 : percent}%`;
  $('#tournamentProgressPercent').textContent = progress.phase === 'packing' ? 'ZIP' : `${percent}%`;
  if (progress.phase === 'packing') {
    $('#tournamentProgressText').textContent = 'Партии завершены. Упаковываю полный отчёт…';
    $('#tournamentProgressDetail').textContent = 'Сжимаю логи, JSON и CSV в один ZIP-файл.';
    return;
  }
  $('#tournamentProgressText').textContent = `Матч ${progress.matchupIndex + 1}/${progress.matchupCount}: ${progress.matchupName} · партия ${progress.gameNumber}`;
  $('#tournamentProgressDetail').textContent = `Всего завершено ${progress.completedGames}/${progress.totalGames}. Последний результат: ${progress.game.outcome} (${progress.game.reason}), ${progress.game.plies} полуходов.`;
}

function finishWithError(runId, message) {
  if (runId !== runSerial) return;
  terminateWorker();
  running = false;
  setFormDisabled(false);
  $('#tournamentProgressText').textContent = 'Прогон остановлен с ошибкой';
  $('#tournamentProgressDetail').textContent = 'Можно изменить параметры и попробовать ещё раз.';
  showError(message);
}

function renderReport(report) {
  const totals = report.matchups.reduce((accumulator, matchup) => {
    accumulator.p1 += matchup.summary.player1Wins;
    accumulator.p2 += matchup.summary.player2Wins;
    accumulator.draws += matchup.summary.draws;
    accumulator.plies += matchup.summary.totalPlies;
    accumulator.shortfalls += matchup.summary.depthShortfalls;
    return accumulator;
  }, { p1: 0, p2: 0, draws: 0, plies: 0, shortfalls: 0 });
  $('#summaryGames').textContent = report.totalGames;
  $('#summaryP1Wins').textContent = totals.p1;
  $('#summaryP2Wins').textContent = totals.p2;
  $('#summaryDraws').textContent = totals.draws;
  $('#summaryAverage').textContent = report.totalGames ? (totals.plies / report.totalGames).toFixed(1) : '0';
  $('#summaryShortfalls').textContent = totals.shortfalls;

  const body = $('#tournamentTableBody');
  body.replaceChildren();
  for (const matchup of report.matchups) {
    const row = document.createElement('tr');
    const values = [
      matchup.name,
      `${className(matchup.config.player1.classId)} vs ${className(matchup.config.player2.classId)}`,
      matchup.summary.games,
      matchup.summary.player1Wins,
      matchup.summary.player2Wins,
      matchup.summary.draws,
      matchup.summary.averagePlies,
      matchup.summary.depthShortfalls,
    ];
    for (const value of values) {
      const cell = document.createElement('td');
      cell.textContent = value;
      row.append(cell);
    }
    body.append(row);
  }
  $('#tournamentSummaryText').textContent = report.summaryText;
  $('#tournamentReport').classList.remove('hidden');
  $('#tournamentIdle').classList.add('hidden');
  for (const id of ['downloadZip', 'downloadCsv', 'downloadJson', 'downloadTxt']) $(`#${id}`).disabled = false;
}

function handleMessage(event) {
  const data = event.data || {};
  if (data.runId !== runSerial) return;
  if (data.type === 'progress') {
    setProgress(data.progress);
    return;
  }
  if (data.type === 'error') {
    finishWithError(data.runId, data.error || 'Неизвестная ошибка worker');
    return;
  }
  if (data.type !== 'complete') return;
  terminateWorker();
  running = false;
  setFormDisabled(false);
  latest = { report: data.report, archive: data.archive };
  $('#tournamentProgressText').textContent = `Готово: ${data.report.totalGames} партий за ${(data.report.wallMs / 1000).toFixed(2)} s`;
  $('#tournamentProgressDetail').textContent = 'Отчёт готов. Его можно скачать в ZIP, CSV, JSON или TXT.';
  $('#tournamentProgressBar').style.width = '100%';
  $('#tournamentProgressPercent').textContent = '100%';
  renderReport(data.report);
}

function startTournament(event) {
  event.preventDefault();
  if (running || !form.reportValidity()) return;
  let matchups;
  try {
    matchups = buildMatchups();
  } catch (error) {
    showError(error instanceof Error ? error.message : String(error));
    return;
  }
  const totalGames = matchups.reduce((sum, matchup) => sum + matchup.options.games, 0);
  if (totalGames > 500 && !window.confirm(`Запустить ${matchups.length} матчей и ${totalGames} партий? Это может занять много времени и памяти.`)) return;

  terminateWorker();
  const id = ++runSerial;
  running = true;
  clearReport();
  setFormDisabled(true);
  $('#tournamentIdle').classList.add('hidden');
  $('#tournamentProgress').classList.remove('hidden');
  $('#tournamentProgressText').textContent = 'Запускаю worker…';
  $('#tournamentProgressDetail').textContent = 'Поле не отрисовывается; рассчитываются только правила и AI.';
  $('#tournamentProgressBar').style.width = '0%';
  $('#tournamentProgressPercent').textContent = '0%';

  try {
    activeWorker = new Worker(new URL('./khet/tournament.worker.js', import.meta.url), { type: 'module' });
    activeWorker.onmessage = handleMessage;
    activeWorker.onerror = (error) => finishWithError(id, error.message || 'Ошибка загрузки tournament worker');
    activeWorker.postMessage({ runId: id, matchups });
  } catch (error) {
    finishWithError(id, error instanceof Error ? error.message : String(error));
  }
}

function cancelTournament() {
  if (!running) return;
  terminateWorker();
  runSerial++;
  running = false;
  setFormDisabled(false);
  $('#tournamentProgressText').textContent = 'Прогон остановлен пользователем';
  $('#tournamentProgressDetail').textContent = 'Частичный отчёт не сохраняется. Можно запустить новый прогон.';
  $('#tournamentProgressPercent').textContent = '—';
}

function fileStamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadReport(kind) {
  if (!latest) return;
  const { report, archive } = latest;
  const stamp = fileStamp();
  if (kind === 'zip') {
    downloadBlob(new Blob([archive], { type: 'application/zip' }), `khet-tournament-${stamp}.zip`);
  } else if (kind === 'csv') {
    downloadBlob(new Blob([report.csv], { type: 'text/csv;charset=utf-8' }), `khet-tournament-${stamp}.csv`);
  } else if (kind === 'txt') {
    downloadBlob(new Blob([`${report.summaryText}\n`], { type: 'text/plain;charset=utf-8' }), `khet-tournament-${stamp}.txt`);
  } else if (kind === 'json') {
    const payload = {
      createdAt: new Date().toISOString(),
      totalGames: report.totalGames,
      wallMs: report.wallMs,
      matchups: report.matchups.map(({ name, config, summary, wallMs }) => ({ name, config, summary, wallMs })),
    };
    downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' }), `khet-tournament-${stamp}.json`);
  }
}

form.addEventListener('submit', startTournament);
form.addEventListener('input', updateEstimate);
modeSelect.addEventListener('change', updateMode);
cancelButton.addEventListener('click', cancelTournament);
for (const [id, kind] of [['downloadZip', 'zip'], ['downloadCsv', 'csv'], ['downloadJson', 'json'], ['downloadTxt', 'txt']]) {
  $(`#${id}`).addEventListener('click', () => downloadReport(kind));
}
window.addEventListener('beforeunload', terminateWorker);

// Read-only hooks make the browser runner auditable without exposing the worker.
window.KhetTournament = {
  getState: () => ({ running, runId: runSerial, hasReport: Boolean(latest), progress: lastProgress }),
  getMatchups: () => buildMatchups().map(({ name, options }) => ({ name, options })),
  getReport: () => latest?.report || null,
};

updateMode();
clearReport();
