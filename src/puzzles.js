import {
  PIECE_META,
  actionNotation,
  cloneState,
  dirArrow,
  laserOutcomeText,
  squareName,
  toCoords,
  toIndex,
  zoneAt,
} from './khet/engine.js';
import {
  applyPuzzleAction,
  createPuzzleState,
  getPuzzleActions,
  hydratePuzzleAction,
  laserReflectionPath,
} from './khet/puzzle-engine.js';
import { PUZZLES, PUZZLE_CATEGORIES, getPuzzleById } from './khet/puzzles.js';
import { pieceIconSvg } from './khet/piece-icons.js';

const $ = (selector) => document.querySelector(selector);
const board = $('#puzzleBoard');
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
const TYPE_BADGES = { pharaoh: 'F', anubis: 'A', pyramid: 'P', scarab: 'S', sphinx: 'X' };
const DIR_NAMES = { N: 'север', E: 'восток', S: 'юг', W: 'запад' };
const DIR_SHORT = { N: 'С', E: 'В', S: 'Ю', W: 'З' };
const STORAGE_KEY = 'khet-puzzle-lab-solved-v1';

let puzzle = PUZZLES[0];
let initialState = createPuzzleState(puzzle);
let state = initialState;
let selected = null;
let focusedCell = 0;
let history = [];
let mode = 'solve';
let filter = 'all';
let hintLevel = 0;
let busy = false;
let failed = false;
let autoPlaying = false;
let autoTimer = null;
let runSerial = 0;
let requestSerial = 0;
let worker = null;
const pending = new Map();
let solved = loadSolved();
let rootDefenseActions = [];
let defenseSolved = false;
let threePuzzle = null;

function loadSolved() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return new Set(Array.isArray(value) ? value.filter((id) => getPuzzleById(id)) : []);
  } catch {
    return new Set();
  }
}

function saveSolved() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify([...solved])); } catch { /* Progress is optional. */ }
}

function ownerName(owner) {
  return owner === 'silver' ? 'Серебро' : 'Красные';
}

function ownerLabel(owner) {
  return owner === 'silver' ? 'СЕРЕБΡΟ' : 'КРАСНЫЕ';
}

function pieceLabel(piece) {
  return `${PIECE_META[piece.type]?.name || piece.type} · ${ownerName(piece.owner).toLowerCase()}`;
}

function plural(number, forms) {
  const mod100 = Math.abs(number) % 100;
  const mod10 = mod100 % 10;
  if (mod100 > 10 && mod100 < 20) return forms[2];
  if (mod10 > 1 && mod10 < 5) return forms[1];
  if (mod10 === 1) return forms[0];
  return forms[2];
}

function actionOrigin(action) {
  return action?.from ?? action?.at ?? null;
}

function actionTarget(action) {
  return action?.to ?? action?.at ?? null;
}

function solverMoves() {
  return history.filter((entry) => entry.owner === puzzle.solver).length;
}

function canInteract() {
  return mode === 'solve' && !busy && !failed && !autoPlaying && !defenseSolved && !state.winner;
}

function setStatus(kind, title, text) {
  $('#puzzleStatus').className = `puzzle-status${kind ? ` is-${kind}` : ''}`;
  $('#puzzleStatusIcon').textContent = kind === 'success' ? '✓' : kind === 'error' ? '×' : kind === 'busy' ? '⟳' : '⌁';
  $('#puzzleStatusTitle').textContent = title;
  $('#puzzleStatusText').textContent = text;
}

function setDefaultStatus() {
  if (mode === 'playback') {
    setStatus('', 'Режим разбора', 'Доска доступна только для просмотра. Используйте «Ход разбора» или вернитесь к решению через «Заново».');
    return;
  }
  if (defenseSolved) {
    setStatus('success', 'Защита найдена', 'После вашего действия у красных не осталось мата в один ход.');
    return;
  }
  const left = Math.max(0, puzzle.maxSolverMoves - solverMoves());
  if (puzzle.goalType === 'defense') {
    setStatus('', 'Найдите единственную защиту', `У красных есть немедленные угрозы. Сделайте один ход, после которого не останется мата в 1; собственный выигрыш не засчитывается.`);
    return;
  }
  if (puzzle.goalType === 'reflection') {
    setStatus('', 'Постройте длинный луч', `Нужен один ход и ${puzzle.expectedReflections} отражений до фараона. После действия сфинкс стреляет автоматически.`);
    return;
  }
  setStatus('', `Ваш ход · ${ownerName(state.current).toLowerCase()}`,
    `Соло-режим: все полуходы делаете вы. Сейчас ходит ${ownerName(state.current).toLowerCase()}; до лимита серебра: ${left} ${plural(left, ['ход', 'хода', 'ходов'])}. После каждого действия сфинкс стреляет автоматически.`);
}

function setAnalysis(text, kind = '') {
  const element = $('#puzzleAnalysis');
  element.textContent = text;
  element.className = `puzzle-analysis${kind ? ` is-${kind}` : ''}`;
}

function stopAuto() {
  clearTimeout(autoTimer);
  autoTimer = null;
  autoPlaying = false;
}

function cancelWorker() {
  requestSerial++;
  pending.clear();
  if (worker) {
    worker.terminate();
    worker = null;
  }
}

function ensureWorker() {
  if (worker) return;
  worker = new Worker(new URL('./khet/puzzle.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (event) => {
    const { id, result, error } = event.data || {};
    const callback = pending.get(id);
    pending.delete(id);
    callback?.(result || null, error || null);
  };
  worker.onerror = (event) => {
    const message = event.message || 'Ошибка загрузки puzzle worker';
    const callbacks = [...pending.values()];
    pending.clear();
    worker?.terminate();
    worker = null;
    for (const callback of callbacks) callback(null, message);
  };
}

function requestAnalysis(position, maxSolverMoves, analysisMode, callback) {
  ensureWorker();
  const id = ++requestSerial;
  pending.set(id, callback);
  worker.postMessage({
    id,
    state: cloneState(position),
    maxSolverMoves,
    solver: puzzle.solver,
    mode: analysisMode,
    nodeLimit: 250000,
  });
}

function analyzeRoot() {
  cancelWorker();
  rootDefenseActions = [];
  defenseSolved = false;
  const token = runSerial;
  const rootMode = puzzle.goalType === 'defense' ? 'defense' : puzzle.goalType === 'reflection' ? 'reflection' : 'minimal';
  setAnalysis(rootMode === 'defense' ? 'Считаю немедленные угрозы красных и все безопасные ответы…' : rootMode === 'reflection' ? 'Проверяю каждый первый ход и точную лазерную трассу…' : 'Решатель проверяет позицию и все легальные защиты…');
  requestAnalysis(state, puzzle.maxSolverMoves, rootMode, (result, error) => {
    if (token !== runSerial) return;
    if (error || !result) {
      setAnalysis(`Ошибка анализа: ${error || 'нет ответа worker'}`, 'error');
      return;
    }
    if (rootMode === 'defense') {
      if (!result.win || result.safeActions?.length !== 1) {
        setAnalysis(`Позиция не проходит проверку: угроз ${result.initialThreats || 0}, безопасных ходов ${result.safeActions?.length || 0}.`, 'error');
        return;
      }
      rootDefenseActions = result.safeActions;
      setAnalysis(`✓ Единственная защита подтверждена · немедленных угроз красных: ${result.initialThreats}. Мат здесь не требуется.`, 'verified');
      return;
    }
    if (rootMode === 'reflection') {
      const wins = result.wins || [];
      const exact = wins.filter((win) => win.laser.reflections.length === puzzle.expectedReflections);
      const path = exact[0] ? laserReflectionPath(exact[0].laser) : '';
      if (wins.length !== 1 || exact.length !== 1 || path !== puzzle.reflectionPath) {
        setAnalysis(`Позиция не проходит проверку: выигрышных ходов ${wins.length}, подходящих трасс ${exact.length}.`, 'error');
        return;
      }
      setAnalysis(`✓ Единственный выигрышный ход · ${puzzle.expectedReflections} отражений · точная трасса подтверждена.`, 'verified');
      return;
    }
    if (result.status === 'unknown') {
      setAnalysis('Перебор достиг лимита. Позиция не выдается за проверенную.', 'error');
      return;
    }
    if (result.status !== 'win' || result.minimalMoves !== puzzle.expectedMinimalMoves) {
      setAnalysis('Решатель не подтвердил заявленную глубину форсированного мата.', 'error');
      return;
    }
    const details = `${result.nodes} ${plural(result.nodes, ['узел', 'узла', 'узлов'])} · ${result.responses} ${plural(result.responses, ['проверенный ответ', 'проверенных ответа', 'проверенных ответов'])}`;
    setAnalysis(`✓ Форсированный мат в ${result.minimalMoves} · ${details}. Все легальные защиты включены в проверку.`, 'verified');
  });
}

function visiblePuzzles() {
  return PUZZLES.filter((item) => filter === 'all' || item.category === filter);
}

function renderFilters() {
  const container = $('#puzzleFilters');
  container.replaceChildren();
  for (const category of [{ id: 'all', short: 'Все' }, ...PUZZLE_CATEGORIES]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.filter = category.id;
    button.textContent = category.short;
    button.className = filter === category.id ? 'is-active' : '';
    button.setAttribute('aria-pressed', String(filter === category.id));
    container.append(button);
  }
}

function renderLibrary() {
  const list = $('#puzzleList');
  list.replaceChildren();
  for (const item of visiblePuzzles()) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `puzzle-card${item.id === puzzle.id ? ' is-active' : ''}`;
    button.dataset.puzzleId = item.id;
    button.setAttribute('aria-pressed', String(item.id === puzzle.id));
    const top = document.createElement('span');
    top.className = 'puzzle-card__top';
    const number = document.createElement('span');
    number.className = 'puzzle-card__number';
    number.textContent = `ЭТЮД ${String(PUZZLES.indexOf(item) + 1).padStart(2, '0')}`;
    const mark = document.createElement('span');
    mark.className = solved.has(item.id) ? 'puzzle-card__solved' : '';
    mark.textContent = solved.has(item.id) ? '✓ РЕШЕНО' : item.goalType === 'defense' ? 'DEFENSE' : item.goalType === 'reflection' ? 'LASER' : item.category === 'mechanism' ? 'MECHANIC' : 'FORCED';
    top.append(number, mark);
    const title = document.createElement('strong');
    title.textContent = item.title;
    const goal = document.createElement('small');
    goal.textContent = item.shortGoal;
    const dots = document.createElement('span');
    dots.className = 'puzzle-card__dots';
    dots.textContent = `${'●'.repeat(item.difficulty)}${'○'.repeat(5 - item.difficulty)}  УР.${item.difficulty}`;
    button.append(top, title, goal, dots);
    button.addEventListener('click', () => selectPuzzle(item.id));
    list.append(button);
  }
  $('#puzzleProgressText').textContent = `${solved.size} / ${PUZZLES.length}`;
  $('#puzzleProgressBar').style.width = `${solved.size / PUZZLES.length * 100}%`;
}

function renderMeta() {
  const index = PUZZLES.indexOf(puzzle);
  $('#puzzleCategory').textContent = `${puzzle.categoryLabel} · ЭТЮД ${String(index + 1).padStart(2, '0')}`;
  $('#puzzleTitle').textContent = puzzle.title;
  $('#puzzleGoal').textContent = puzzle.goal;
  $('#puzzleDifficulty').textContent = `УРОВЕНЬ ${puzzle.difficulty}/5`;
  $('#puzzleIdeaText').textContent = puzzle.idea;
  $('#puzzleIdea').open = false;
  const steps = $('#puzzleSteps');
  steps.replaceChildren();
  puzzle.steps.forEach((text, stepIndex) => {
    const item = document.createElement('li');
    item.textContent = text;
    item.value = stepIndex + 1;
    steps.append(item);
  });
  $('#puzzleReflectionPath').textContent = puzzle.reflectionPath || '';
  $('#puzzleReflectionPath').classList.toggle('hidden', !puzzle.reflectionPath);
  document.title = `${puzzle.title} — Khet Puzzle Lab`;
}

function renderHints() {
  const list = $('#puzzleHintList');
  list.replaceChildren();
  if (!hintLevel) {
    const empty = document.createElement('li');
    empty.className = 'is-empty';
    empty.textContent = 'Подсказки пока скрыты.';
    list.append(empty);
  } else {
    puzzle.hints.slice(0, hintLevel).forEach((text) => {
      const item = document.createElement('li');
      item.textContent = text;
      list.append(item);
    });
  }
  $('#puzzleHintCount').textContent = `${hintLevel}/3`;
}

function makeGeometricPiece(piece) {
  const element = document.createElement('span');
  element.className = `puzzle-piece puzzle-piece--${piece.owner} puzzle-piece--${piece.type}`;
  element.dataset.pieceType = piece.type;
  element.dataset.owner = piece.owner;
  const symbol = document.createElement('span');
  symbol.className = 'puzzle-piece__symbol';
  symbol.textContent = TYPE_BADGES[piece.type] || '?';
  // Puzzle Lab deliberately uses only geometric SVG optics: no portraits or
  // animal models. Reflecting/vulnerable faces come from opticalProfile().
  element.insertAdjacentHTML('beforeend', pieceIconSvg(piece, { className: 'puzzle-piece__optics' }));
  const direction = document.createElement('span');
  direction.className = 'puzzle-piece__dir';
  direction.textContent = dirArrow(piece.dir);
  element.append(symbol, direction);
  return element;
}

function renderLaser(laser) {
  const svg = $('#puzzleLaserLayer');
  svg.replaceChildren();
  if (!laser?.points?.length) return;
  const namespace = 'http://www.w3.org/2000/svg';
  const points = laser.points.map((point) => `${point.c + 0.5},${7 - point.r + 0.5}`).join(' ');
  for (const className of [`laser-line laser-line--${laser.shooter}`, 'laser-core']) {
    const line = document.createElementNS(namespace, 'polyline');
    line.setAttribute('points', points);
    line.setAttribute('pathLength', '1');
    line.setAttribute('class', className);
    svg.append(line);
  }
  laser.hits.forEach((hit) => {
    const circle = document.createElementNS(namespace, 'circle');
    circle.setAttribute('cx', hit.c + 0.5);
    circle.setAttribute('cy', 7 - hit.r + 0.5);
    circle.setAttribute('r', hit.effect === 'pharaoh' ? '0.28' : '0.18');
    circle.setAttribute('class', `laser-hit laser-hit--${hit.effect}`);
    svg.append(circle);
  });
}

function renderBoard() {
  const interactive = canInteract();
  const actions = interactive ? getPuzzleActions(state) : [];
  const selectedActions = selected === null ? [] : actions.filter((action) => actionOrigin(action) === selected);
  const targets = new Map();
  for (const action of selectedActions) {
    if (action.kind === 'rotate') continue;
    const target = actionTarget(action);
    if (target !== null && !targets.has(target)) targets.set(target, action);
  }
  // The authored line is not necessarily legal after a different defense.
  const onAuthoredLine = history.every((entry, index) => puzzle.solution[index] && sameAction(entry.action, hydratePuzzleAction(puzzle.solution[index])));
  const hintAction = hintLevel >= 3 && mode === 'solve' && onAuthoredLine && puzzle.solution[history.length]
    ? hydratePuzzleAction(puzzle.solution[history.length])
    : null;
  const lastAction = state.lastAction;
  const laser = state.lastLaser;
  const hitCells = new Set((laser?.hits || []).filter((hit) => ['destroyed', 'pharaoh', 'shielded'].includes(hit.effect)).map((hit) => hit.at));
  const fragment = document.createDocumentFragment();

  for (let r = 7; r >= 0; r--) {
    for (let c = 0; c < 10; c++) {
      const at = toIndex(r, c);
      const piece = state.board[at];
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'board-cell';
      cell.dataset.index = at;
      cell.tabIndex = at === focusedCell ? 0 : -1;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-disabled', String(!interactive));
      cell.setAttribute('aria-label', `${squareName(at)}${piece ? `, ${pieceLabel(piece)}, направление ${DIR_NAMES[piece.dir]}` : ', пусто'}`);
      if (!interactive) cell.classList.add('is-locked');
      if ((r + c) % 2 === 1) cell.classList.add('board-cell--alt');
      const zone = zoneAt(r, c);
      if (zone) cell.classList.add(`zone-${zone}`);
      if (selected === at) cell.classList.add('is-selected');
      if (targets.has(at)) cell.classList.add('is-legal');
      if (hitCells.has(at)) cell.classList.add('is-hit');
      if (lastAction && actionOrigin(lastAction) === at && actionOrigin(lastAction) !== actionTarget(lastAction) && lastAction.kind !== 'rotate') cell.classList.add('is-last-from');
      if (lastAction && actionTarget(lastAction) === at) cell.classList.add('is-last-to');
      if (hintAction && (actionOrigin(hintAction) === at || actionTarget(hintAction) === at)) cell.classList.add('is-hint');
      if (c === 0) {
        const coordinate = document.createElement('span');
        coordinate.className = 'cell-coord';
        coordinate.textContent = String(r + 1);
        cell.append(coordinate);
      }
      if (r === 0) {
        const coordinate = document.createElement('span');
        coordinate.className = 'cell-coord cell-coord--file';
        coordinate.textContent = String.fromCharCode(65 + c);
        cell.append(coordinate);
      }
      if (zone) {
        const mark = document.createElement('span');
        mark.className = 'cell-zone-mark';
        mark.textContent = zone === 'silver' ? '✦' : '◈';
        cell.append(mark);
      }
      if (piece) cell.append(makeGeometricPiece(piece));
      fragment.append(cell);
    }
  }
  board.replaceChildren(fragment);
  renderLaser(laser);

  $('#puzzleTurnLabel').textContent = state.winner ? 'ПАРТИЯ ЗАВЕРШЕНА' : busy ? 'АНАЛИЗ ПОЗИЦИИ' : mode === 'playback' ? `РАЗБОР · ${ownerLabel(state.current)}` : `ХОД ${ownerLabel(state.current)}`;
  $('#puzzlePlyLabel').textContent = `PLY ${String(state.ply).padStart(2, '0')}`;
  $('#puzzleModeLabel').textContent = mode === 'playback' ? 'РЕЖИМ: РАЗБОР' : 'СОЛО · ВСЕ ХОДЫ ВАШИ';
}

function renderSelection() {
  const piece = selected === null ? null : state.board[selected];
  const interactive = canInteract();
  const actions = interactive && selected !== null
    ? getPuzzleActions(state).filter((action) => actionOrigin(action) === selected)
    : [];
  if (!piece) {
    $('#puzzleSelectionIcon').textContent = '⌖';
    $('#puzzleSelectionName').textContent = 'Фигура не выбрана';
    $('#puzzleSelectionDescription').textContent = mode === 'playback' ? 'Режим просмотра: доска показывает авторский главный вариант.' : `Нажмите на фигуру ${ownerName(state.current).toLowerCase()}, затем на подсвеченную клетку или кнопку поворота.`;
    $('#puzzleDirection').textContent = '—';
  } else {
    $('#puzzleSelectionIcon').textContent = TYPE_BADGES[piece.type] || '?';
    $('#puzzleSelectionName').textContent = `${pieceLabel(piece)} · ${squareName(selected)}`;
    $('#puzzleSelectionDescription').textContent = PIECE_META[piece.type]?.description || '';
    $('#puzzleDirection').textContent = `${dirArrow(piece.dir)} ${DIR_SHORT[piece.dir]}`;
  }
  $('#puzzleRotateLeft').disabled = !actions.some((action) => action.kind === 'rotate' && action.side === -1);
  $('#puzzleRotateRight').disabled = !actions.some((action) => action.kind === 'rotate' && action.side === 1);
  $('#puzzleCancelSelection').disabled = selected === null || !interactive;
}

function notationText() {
  return history.map((entry, index) => {
    const reflections = entry.laser.reflections.length;
    return `${String(index + 1).padStart(2, '0')}. ${entry.owner === 'silver' ? 'S' : 'R'} ${actionNotation(entry.action)} | ${laserOutcomeText(entry.laser)} | reflections=${reflections}`;
  }).join('\n');
}

function renderLog() {
  const log = $('#puzzleLog');
  log.replaceChildren();
  if (!history.length) {
    const empty = document.createElement('p');
    empty.className = 'is-empty';
    empty.textContent = 'Здесь появятся действия и результаты выстрелов.';
    log.append(empty);
  } else {
    history.forEach((entry, index) => {
      const item = document.createElement('div');
      item.className = `puzzle-log__entry puzzle-log__entry--${entry.owner}`;
      const top = document.createElement('div');
      top.className = 'puzzle-log__top';
      const owner = document.createElement('span');
      owner.textContent = `${String(index + 1).padStart(2, '0')} · ${ownerLabel(entry.owner)}`;
      const action = document.createElement('b');
      action.textContent = actionNotation(entry.action);
      top.append(owner, action);
      const result = document.createElement('p');
      result.textContent = `${laserOutcomeText(entry.laser)} · ${entry.laser.reflections.length} ${plural(entry.laser.reflections.length, ['отражение', 'отражения', 'отражений'])}`;
      item.append(top, result);
      log.append(item);
    });
    log.scrollTop = log.scrollHeight;
  }
  $('#puzzleNotation').value = notationText();
}

function pointName(point) {
  return point.r >= 0 && point.r < 8 && point.c >= 0 && point.c < 10
    ? squareName(toIndex(point.r, point.c))
    : `OUT(${point.r},${point.c})`;
}

function renderLaserReadout() {
  const laser = state.lastLaser;
  const count = laser?.reflections.length || 0;
  $('#puzzleReflectionCount').textContent = `${count} ${plural(count, ['ОТРАЖЕНИЕ', 'ОТРАЖЕНИЯ', 'ОТРАЖЕНИЙ'])}`;
  $('#puzzleLaserOutcome').textContent = laser ? laserOutcomeText(laser) : 'Сделайте действие, чтобы увидеть трассу.';
  $('#puzzleLaserPath').textContent = laser?.points?.length ? laser.points.map(pointName).join(' → ') : '—';
}

function renderControls() {
  $('#puzzleHintButton').disabled = mode === 'playback' || hintLevel >= 3;
  $('#puzzleUndoButton').disabled = history.length === 0;
  $('#puzzleCopyButton').disabled = history.length === 0;
  $('#puzzleStepButton').disabled = autoPlaying || (mode === 'playback' && history.length >= puzzle.solution.length);
  $('#puzzleAutoButton').textContent = autoPlaying ? 'Пауза' : 'Авто разбор';
  $('#puzzleAutoButton').classList.toggle('is-active', autoPlaying);
}

function render() {
  renderBoard();
  renderSelection();
  renderLog();
  renderLaserReadout();
  renderControls();
  const actions = canInteract() && selected !== null
    ? getPuzzleActions(state).filter((action) => actionOrigin(action) === selected) : [];
  const onLine = history.every((entry, index) => puzzle.solution[index] && sameAction(entry.action, hydratePuzzleAction(puzzle.solution[index])));
  const hint = hintLevel >= 3 && mode === 'solve' && onLine && puzzle.solution[history.length] ? hydratePuzzleAction(puzzle.solution[history.length]) : null;
  const hintSquares = hint ? [actionOrigin(hint), actionTarget(hint)].filter((at) => at !== null) : [];
  threePuzzle?.update({ state, classes: { silver: 'mantis', red: 'phoenix' }, selected, actions, hintSquares, laser: state.lastLaser, action: state.lastAction });
}

function markSolved() {
  solved.add(puzzle.id);
  saveSolved();
  renderLibrary();
}

function defensePositionSafe(position) {
  if (position.winner) return false;
  const defender = position.current;
  return !getPuzzleActions(position).some((action) => (
    applyPuzzleAction(position, action).state.winner === defender
  ));
}

function sameAction(a, b) {
  return actionNotation(a) === actionNotation(b);
}

function handleTerminal() {
  const reflections = state.lastLaser?.reflections.length || 0;
  const won = state.winner === puzzle.solver && (puzzle.goalType === 'defense' || state.lastLaser?.shooter === puzzle.solver);
  if (mode === 'playback') {
    const valid = puzzle.goalType === 'forced'
      ? won
      : puzzle.goalType === 'reflection'
        ? won && reflections === puzzle.expectedReflections
        : false;
    failed = !valid;
    if (valid) {
      setStatus('', 'Разбор завершён', `${actionNotation(state.lastAction)} · авторский вариант достиг заявленной цели. Прогресс засчитывается только при самостоятельном решении.`);
    } else {
      setStatus('error', 'Ошибка авторской линии', 'Главный вариант завершился не в пользу серебра или с неправильной трассой. Проверьте данные задачи.');
    }
    return;
  }
  if (puzzle.goalType === 'defense') {
    failed = true;
    setStatus('error', 'Это не защита', 'В этом этюде нужно предотвратить мат в 1, а не закончить партию собственным выигрышем. Отмените ход.');
    return;
  }
  const enoughReflections = puzzle.goalType !== 'reflection' || reflections === puzzle.expectedReflections;
  if (won && enoughReflections) {
    failed = false;
    markSolved();
    const detail = puzzle.goalType === 'reflection'
      ? `ровно ${reflections} отражений`
      : `за ${solverMoves()} ${plural(solverMoves(), ['ход', 'хода', 'ходов'])}`;
    setStatus('success', 'Задача решена', `${actionNotation(state.lastAction)} · цель достигнута ${detail}. Прогресс сохранён в браузере.`);
    return;
  }
  failed = true;
  if (won && !enoughReflections) {
    setStatus('error', 'Неверная трасса', `Фараон поражён, но в финальном луче ${reflections} вместо требуемых ${puzzle.expectedReflections} отражений. Отмените ход.`);
  } else if (state.winner === puzzle.solver && state.lastLaser?.shooter !== puzzle.solver) {
    setStatus('error', 'Самопоражение красных', 'Здесь требуется мат лазером серебра: самопоражение красных не засчитывается. Отмените ход и проверьте трассу.');
  } else if (state.winReason === 'self' && state.winner !== puzzle.solver) {
    setStatus('error', 'Дружественный огонь', 'Лазер серебра поразил собственного фараона. Отмените ход и проверьте трассу.');
  } else {
    setStatus('error', 'Фараон серебра поражён', 'Эта линия проигрывает. Отмените ход или откройте авторский разбор.');
  }
}

function commitAction(action, { automatic = false } = {}) {
  runSerial++;
  cancelWorker();
  clearTimeout(autoTimer);
  busy = true;
  selected = null;
  let applied;
  try {
    applied = applyPuzzleAction(state, action);
  } catch (error) {
    busy = false;
    failed = true;
    setStatus('error', 'Ход отклонён', error instanceof Error ? error.message : String(error));
    render();
    return;
  }
  const before = state;
  const owner = state.current;
  state = applied.state;
  history.push({ before, after: state, owner, action, laser: applied.laser, automatic });

  if (state.winner) {
    busy = false;
    autoPlaying = false;
    handleTerminal();
    render();
    return;
  }

  if (mode === 'playback') {
    busy = false;
    if (history.length >= puzzle.solution.length) {
      autoPlaying = false;
      const validDefense = puzzle.goalType === 'defense' && owner === puzzle.solver && defensePositionSafe(state);
      if (validDefense) {
        defenseSolved = true;
        failed = false;
        setStatus('', 'Разбор завершён', `${actionNotation(action)} · единственная защита подтверждена: у красных нет мата в один ход.`);
      } else {
        failed = true;
        setStatus('error', 'Разбор не достиг цели', 'Авторская линия завершена без требуемого результата. Это ошибка данных, сообщите о ней.');
      }
    } else {
      setStatus('', `Разбор · ${history.length}/${puzzle.solution.length}`, `${ownerLabel(owner)}: ${actionNotation(action)}. ${laserOutcomeText(applied.laser)}`);
      if (autoPlaying) autoTimer = setTimeout(() => stepSolution(true), reducedMotion ? 180 : 1050);
    }
    render();
    return;
  }

  if (puzzle.goalType === 'defense') {
    busy = false;
    autoPlaying = false;
    const safe = owner === puzzle.solver && defensePositionSafe(state);
    const expected = rootDefenseActions.length
      ? rootDefenseActions.some((candidate) => sameAction(candidate, action))
      : sameAction(action, hydratePuzzleAction(puzzle.solution[0]));
    if (safe && expected) {
      defenseSolved = true;
      failed = false;
      markSolved();
      setStatus('success', 'Единственная защита найдена', `${actionNotation(action)} · после этого хода у красных нет мата в один ход. Прогресс сохранён.`);
      setAnalysis('✓ Цель защиты достигнута. Мат не требовался; все немедленные ответы красных проверены.', 'verified');
    } else {
      failed = true;
      setStatus('error', safe ? 'Не единственный вариант' : 'Угроза осталась', safe
        ? 'Этот ход не совпадает с единственной защитой, подтверждённой анализом начальной позиции. Отмените ход.'
        : 'После вашего хода у красных ещё есть немедленный мат в 1. Отмените ход и проверьте все их ответы.');
      setAnalysis('Защита не подтверждена. Вернитесь к начальной позиции и сравните немедленные угрозы.', 'error');
    }
    render();
    return;
  }

  // Solo puzzle mode: every ply is entered by the player. In particular, do
  // not ask the worker for a defense and do not schedule an automatic reply.
  // Playback returned above and remains an explicit, optional demonstration.
  if (puzzle.goalType === 'reflection') {
    busy = false;
    failed = true;
    autoPlaying = false;
    const reflections = applied.laser.reflections.length;
    setStatus('error', 'Комбинация не сработала', `Нужен мат ровно с ${puzzle.expectedReflections} отражениями в одном ходе; получено ${reflections}. Отмените ход и попробуйте другой маршрут.`);
    render();
    return;
  }

  const maxPlies = puzzle.maxSolverMoves * 2 - 1;
  if (history.length >= maxPlies) {
    busy = false;
    failed = true;
    autoPlaying = false;
    setStatus('error', 'Лимит полуходов исчерпан', `${maxPlies} полуходов использованы без мата. Отмените последний ход и попробуйте другую линию.`);
    render();
    return;
  }

  busy = false;
  setDefaultStatus();
  setAnalysis(`Соло-режим · ${history.length} ${plural(history.length, ['полуход', 'полухода', 'полуходов'])}. Все действия делаете вы; автоматических ответов соперника нет.`);
  render();
}

function resetPosition(nextMode = 'solve') {
  stopAuto();
  runSerial++;
  cancelWorker();
  state = initialState;
  history = [];
  selected = null;
  mode = nextMode;
  busy = false;
  failed = false;
  defenseSolved = false;
  rootDefenseActions = [];
  hintLevel = 0;
  focusedCell = 0;
  renderHints();
  setDefaultStatus();
  render();
}

function selectPuzzle(id) {
  const next = getPuzzleById(id);
  if (!next) return;
  stopAuto();
  runSerial++;
  cancelWorker();
  puzzle = next;
  initialState = createPuzzleState(puzzle);
  state = initialState;
  history = [];
  selected = null;
  mode = 'solve';
  busy = false;
  failed = false;
  defenseSolved = false;
  rootDefenseActions = [];
  hintLevel = 0;
  focusedCell = 0;
  renderMeta();
  renderHints();
  renderLibrary();
  setDefaultStatus();
  render();
  analyzeRoot();
}

function undo() {
  if (!history.length) return;
  stopAuto();
  runSerial++;
  cancelWorker();
  history.pop();
  state = history.length ? history.at(-1).after : initialState;
  selected = null;
  busy = false;
  failed = false;
  defenseSolved = false;
  setDefaultStatus();
  setAnalysis(history.length ? 'Отменён один ваш полуход. Продолжайте в соло-режиме.' : 'Вернулись к начальной позиции.');
  render();
  if (!history.length && mode === 'solve') analyzeRoot();
}

function preparePlayback() {
  resetPosition('playback');
  setAnalysis(puzzle.goalType === 'forced' ? 'Авторский главный вариант. Форсированность мата проверена решателем отдельно.' : puzzle.goalType === 'defense' ? 'Авторский вариант единственной защиты. Немедленные ответы красных проверены отдельно.' : 'Авторский вариант с точной лазерной трассой. Это не форсированный мат в несколько ходов.');
}

function stepSolution(fromAuto = false) {
  if (!fromAuto) stopAuto();
  if (mode !== 'playback') preparePlayback();
  if (history.length >= puzzle.solution.length) {
    autoPlaying = false;
    renderControls();
    return;
  }
  const action = hydratePuzzleAction(puzzle.solution[history.length]);
  commitAction(action, { automatic: true });
}

function chooseBoardAction(actions) {
  return actions.find((action) => action.kind === 'swap')
    || actions.find((action) => action.kind === 'move')
    || actions[0];
}

function onBoardClick(event) {
  const cell = event.target.closest('.board-cell');
  if (!cell || !canInteract()) return;
  const at = Number(cell.dataset.index);
  focusedCell = at;
  const actions = getPuzzleActions(state);
  const selectedActions = selected === null ? [] : actions.filter((action) => actionOrigin(action) === selected);
  const targets = selectedActions.filter((action) => action.kind !== 'rotate' && actionTarget(action) === at);
  if (targets.length) {
    stopAuto();
    commitAction(chooseBoardAction(targets));
    return;
  }
  const piece = state.board[at];
  if (piece?.owner === state.current) {
    selected = selected === at ? null : at;
  } else {
    selected = null;
  }
  render();
}

function rotateSelected(side) {
  if (!canInteract() || selected === null) return;
  const action = getPuzzleActions(state).find((candidate) => (
    candidate.kind === 'rotate' && actionOrigin(candidate) === selected && candidate.side === side
  ));
  if (action) {
    stopAuto();
    commitAction(action);
  }
}

function onBoardKeyDown(event) {
  const cell = event.target.closest?.('.board-cell');
  if (!cell) return;
  const at = Number(cell.dataset.index);
  const { r, c } = toCoords(at);
  let next = null;
  if (event.key === 'ArrowUp' && r < 7) next = toIndex(r + 1, c);
  if (event.key === 'ArrowDown' && r > 0) next = toIndex(r - 1, c);
  if (event.key === 'ArrowLeft' && c > 0) next = toIndex(r, c - 1);
  if (event.key === 'ArrowRight' && c < 9) next = toIndex(r, c + 1);
  if (next === null) return;
  event.preventDefault();
  focusedCell = next;
  for (const item of board.querySelectorAll('.board-cell')) item.tabIndex = Number(item.dataset.index) === next ? 0 : -1;
  board.querySelector(`.board-cell[data-index="${next}"]`)?.focus();
}

async function copyNotation() {
  const text = $('#puzzleNotation').value;
  if (!text) return;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = $('#puzzleNotation');
      textarea.focus();
      textarea.select();
      if (!document.execCommand('copy')) throw new Error('Copy command failed');
    }
    setStatus('', 'Нотация скопирована', `${history.length} ${plural(history.length, ['полуход', 'полухода', 'полуходов'])} и результаты лазеров готовы для вставки.`);
  } catch {
    $('#puzzleNotation').focus();
    $('#puzzleNotation').select();
    setStatus('error', 'Не удалось скопировать', 'Текст выделен в поле нотации — нажмите Ctrl+C.');
  }
}

board.addEventListener('click', onBoardClick);
board.addEventListener('keydown', onBoardKeyDown);
board.addEventListener('focusin', (event) => {
  const cell = event.target.closest?.('.board-cell');
  if (!cell) return;
  focusedCell = Number(cell.dataset.index);
  for (const item of board.querySelectorAll('.board-cell')) item.tabIndex = item === cell ? 0 : -1;
});
board.tabIndex = -1;
$('#puzzleRotateLeft').addEventListener('click', () => rotateSelected(-1));
$('#puzzleRotateRight').addEventListener('click', () => rotateSelected(1));
$('#puzzleCancelSelection').addEventListener('click', () => { selected = null; render(); });
$('#puzzleHintButton').addEventListener('click', () => {
  if (mode === 'playback' || hintLevel >= 3) return;
  hintLevel++;
  renderHints();
  render();
});
$('#puzzleUndoButton').addEventListener('click', undo);
$('#puzzleResetButton').addEventListener('click', () => { resetPosition('solve'); analyzeRoot(); });
$('#puzzleStepButton').addEventListener('click', () => stepSolution(false));
$('#puzzleAutoButton').addEventListener('click', () => {
  if (autoPlaying) {
    stopAuto();
    setStatus('', 'Разбор на паузе', 'Продолжите кнопкой «Авто разбор» или сделайте один «Ход разбора».');
    render();
    return;
  }
  if (mode !== 'playback') preparePlayback();
  autoPlaying = true;
  setStatus('busy', 'Автоматический разбор', 'Главный вариант проигрывается пошагово. Можно поставить паузу в любой момент.');
  render();
  autoTimer = setTimeout(() => stepSolution(true), reducedMotion ? 80 : 400);
});
$('#puzzleCopyButton').addEventListener('click', copyNotation);
$('#puzzleFilters').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;
  filter = button.dataset.filter;
  for (const item of $('#puzzleFilters').querySelectorAll('button')) {
    const active = item === button;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-pressed', String(active));
  }
  if (!visiblePuzzles().some((item) => item.id === puzzle.id)) selectPuzzle(visiblePuzzles()[0].id);
  else renderLibrary();
});
window.addEventListener('beforeunload', () => { stopAuto(); cancelWorker(); });

// Read-only hooks for browser verification; solo moves still go through the UI.
window.KhetPuzzles = {
  getState: () => ({
    puzzleId: puzzle.id,
    category: puzzle.category,
    goalType: puzzle.goalType,
    mechanic: puzzle.mechanic,
    mode,
    busy,
    failed,
    defenseSolved,
    autoPlaying,
    manualSolo: mode === 'solve',
    hintLevel,
    ply: state.ply,
    current: state.current,
    winner: state.winner,
    historyLength: history.length,
    solverMoves: solverMoves(),
    lastReflections: state.lastLaser?.reflections.length || 0,
    solved: [...solved],
    analysis: $('#puzzleAnalysis').textContent,
  }),
  getPuzzles: () => PUZZLES.map(({ id, title, category, goalType, mechanic, difficulty, maxSolverMoves, expectedReflections }) => ({ id, title, category, goalType, mechanic, difficulty, maxSolverMoves, expectedReflections })),
  getHistory: () => history.map((entry) => ({ owner: entry.owner, notation: actionNotation(entry.action), reflections: entry.laser.reflections.length, outcome: laserOutcomeText(entry.laser), automatic: entry.automatic })),
  getNotation: () => $('#puzzleNotation').value,
  getThreeStatus: () => threePuzzle?.getStatus() || null,
  projectSquare: (at) => threePuzzle?.projectSquare(at) || null,
};

renderMeta();
renderHints();
renderFilters();
renderLibrary();
setDefaultStatus();
render();
analyzeRoot();

async function startPuzzle3d() {
  try {
    const { KhetThreeGame } = await import('./khet/three-game.js');
    const instance = new KhetThreeGame($('#puzzleThreeMount'), {
      reducedMotion,
      onSquare: (at) => $(`#puzzleBoard .board-cell[data-index="${at}"]`)?.click(),
      onStatus: (message) => { $('#puzzleThreeStatus').textContent = message; },
    });
    instance.init();
    threePuzzle = instance;
    instance.setEnabled(true);
    $('#puzzleThreeStatus').textContent = '3D · перетащи для вращения';
    render();
  } catch (error) {
    console.error('3D puzzle board unavailable:', error);
    $('#puzzleThreeStatus').textContent = '3D недоступен. Включите WebGL и обновите страницу.';
    $('#puzzleThreeMount').textContent = 'Для игры требуется WebGL. Проверьте настройки браузера и обновите страницу.';
  }
}
$('#puzzleCamera').addEventListener('change', (event) => threePuzzle?.setView(event.target.value));
startPuzzle3d();
