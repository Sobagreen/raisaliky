import {
  CLASS_META,
  PIECE_META,
  DIRECTIONS,
  createInitialState,
  cloneState,
  getBaseActions,
  applyAction,
  positionKey,
  actionNotation,
  laserOutcomeText,
  squareName,
  toIndex,
  toCoords,
  zoneAt,
  countPieces,
  dirArrow,
  opponent,
} from './khet/engine.js';
import { JungleAudio } from './khet/audio.js';
import { HERO_ASSETS, GENERATOR_URL, CLASS_GENERATOR_URL, heroImage, heroPosition, classVisual } from './khet/assets.js';
import { pieceIconSvg } from './khet/piece-icons.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const audio = new JungleAudio();
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
const DIR_NAMES = { N: 'север', E: 'восток', S: 'юг', W: 'запад' };
const DIR_SHORT = { N: 'С', E: 'В', S: 'Ю', W: 'З' };
const TYPE_BADGES = { pharaoh: 'F', anubis: 'A', pyramid: 'P', scarab: 'S', sphinx: 'X', echo: 'E' };

let state = createInitialState({ silverClass: 'mantis', redClass: 'badger' });
let mode = 'ai';
let humanSide = 'silver';
let aiSide = 'red';
let selected = null;
let busy = false;
let piercingArmed = false;
let abilityMode = null;
let deployDir = 'N';
let animationView = null;
let threeGame = null;
let threeLoading = false;
let desiredBoardView = '2d';
let history = [];
let positionCounts = new Map();
let manualDraw = false;
let currentAiResult = null;
let sessionSerial = 0;
let aiRequestSerial = 0;
let actionSerial = 0;
let worker = null;
const pendingAi = new Map();
let toastTimer = null;
let boardToastTimer = null;

function ownerLabel(owner) {
  return owner === 'silver' ? 'СЕРЕБРО' : 'КРАСНЫЕ';
}

function ownerName(owner) {
  return owner === 'silver' ? 'Серебро' : 'Красные';
}

function formatTurns(number) {
  const mod100 = number % 100;
  const mod10 = number % 10;
  const word = mod100 >= 11 && mod100 <= 14 ? 'ходов' : mod10 === 1 ? 'ход' : mod10 >= 2 && mod10 <= 4 ? 'хода' : 'ходов';
  return `${number} ${word}`;
}

function applyClassVisual(image, classId) {
  const visual = classVisual(classId);
  image.src = visual.preview;
  image.style.objectPosition = visual.position;
  image.style.filter = visual.hue ? `hue-rotate(${visual.hue}deg) saturate(1.35)` : '';
  image.dataset.realModel = 'true';
  return visual;
}

function isHumanTurn() {
  return !state.winner && !manualDraw && (mode === 'local' || state.current === humanSide);
}

function isAiTurn() {
  return mode === 'ai' && !state.winner && !manualDraw && state.current === aiSide;
}

function currentClassId() {
  return state.classes[state.current];
}

function pieceDescription(piece) {
  const base = PIECE_META[piece.type]?.description || '';
  const status = [piece.stun > 0 ? `Парализована: пропустит ${formatTurns(piece.stun)}.` : '', piece.shielded ? 'Щит поглотит одно попадание в фараона.' : ''].filter(Boolean).join(' ');
  return [base, status].filter(Boolean).join(' ');
}

function pieceLabel(piece) {
  return `${PIECE_META[piece.type]?.name || piece.type} · ${ownerName(piece.owner)}`;
}

function showToast(message) {
  const element = $('#toast');
  element.textContent = message;
  element.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove('is-visible'), 3300);
}

function showBoardToast(message, duration = 2400) {
  const element = $('#boardToast');
  element.textContent = message;
  element.classList.add('is-visible');
  clearTimeout(boardToastTimer);
  boardToastTimer = setTimeout(() => element.classList.remove('is-visible'), duration);
}

function openModal(id) {
  $(`#${id}`).classList.remove('hidden');
}

function closeModal(id) {
  $(`#${id}`).classList.add('hidden');
}

function anyModalOpen() {
  return $$('.modal-backdrop:not(.hidden)').length > 0;
}

function cooldownText(owner) {
  const cooldown = state.cooldowns[owner];
  return cooldown === 0 ? 'ГОТОВО' : `КД ${cooldown}`;
}

function renderPlayers() {
  for (const owner of ['red', 'silver']) {
    const classId = state.classes[owner];
    const meta = CLASS_META[classId];
    const avatar = $(`#${owner}Avatar`);
    const visual = applyClassVisual(avatar, classId);
    avatar.alt = `${meta.name}`;
    $(`#${owner}Name`).textContent = meta.name;
    $(`#${owner}Class`).textContent = meta.title;
    $(`#${owner}Pieces`).textContent = countPieces(state.board, owner);
    const cooldown = $(`#${owner}Cooldown`);
    cooldown.textContent = cooldownText(owner);
    cooldown.classList.toggle('is-cooling', state.cooldowns[owner] > 0);
    const panel = $(`#${owner}Panel`);
    panel.style.setProperty('--class-color', visual.color);
    const active = state.current === owner && !state.winner && !manualDraw;
    panel.classList.toggle('is-active', active);
    const status = $(`#${owner}Status`);
    if (state.winner) status.textContent = state.winner === owner ? 'ПОБЕДА' : 'ПОРАЖЕНИЕ';
    else if (manualDraw) status.textContent = 'НИЧЬЯ';
    else if (active && busy && isAiTurn()) status.textContent = 'БОТ ДУМАЕТ';
    else if (active) status.textContent = mode === 'ai' && owner === humanSide ? 'ТВОЙ ХОД' : 'ХОД ИГРОКА';
    else status.textContent = 'ОЖИДАНИЕ';
  }
}

function renderTurn() {
  const badge = $('#turnBadge');
  const title = $('#turnTitle');
  const subtitle = $('#turnSubtitle');
  $('#plyCount').textContent = String(state.ply).padStart(2, '0');
  if (state.winner) {
    badge.innerHTML = '<span></span> ПАРТИЯ ЗАВЕРШЕНА';
    title.textContent = state.winner === 'silver' ? 'Серебро побеждает' : 'Красные побеждают';
    subtitle.textContent = state.winReason === 'self' ? 'Фараон попал под дружественный лазер.' : 'Фараон соперника освещён лазером.';
  } else if (manualDraw) {
    badge.innerHTML = '<span></span> НИЧЬЯ ЗАЯВЛЕНА';
    title.textContent = 'Позиция повторена трижды';
    subtitle.textContent = 'Оба протокола останавливаются без победителя.';
  } else if (busy && animationView) {
    badge.innerHTML = '<span></span> ЛАЗЕР АКТИВЕН';
    title.textContent = animationView.laser?.piercing ? 'Пробивной контур' : 'Трасса луча';
    subtitle.textContent = 'Действие зафиксировано. Смотрим, куда поведут зеркала.';
  } else if (busy && isAiTurn()) {
    badge.innerHTML = '<span></span> AI PROTOCOL';
    title.textContent = 'Бот просчитывает угрозы';
    subtitle.textContent = 'Iterative deepening до 4 полуходов · alpha–beta · transposition table';
  } else {
    badge.innerHTML = `<span></span> ХОД ${state.current === 'silver' ? 'СЕРЕБРА' : 'КРАСНЫХ'}`;
    title.textContent = selected === null ? 'Выбери фигуру' : 'Выбери действие';
    subtitle.textContent = mode === 'ai' && state.current === humanSide
      ? 'Твой ход · одно действие, затем обязательный выстрел'
      : 'Горячая смена · одно действие, затем обязательный выстрел';
  }
  $('#aiStatus').textContent = mode === 'local' ? 'ЛОКАЛЬНЫЙ РЕЖИМ' : isAiTurn() ? 'БОТ В СЕТИ' : 'ТВОЙ ХОД';
  $('#boardModeLabel').textContent = mode === 'local' ? '2 ИГРОКА · KHET 2.0' : 'ИИ · ГЛУБИНА 4';
}

function actionOrigin(action) {
  return action?.from ?? action?.at ?? null;
}

function actionTarget(action) {
  return action?.target ?? action?.to ?? action?.at ?? null;
}

function actionDestination(action) {
  return action?.kind === 'push' ? action.to : actionTarget(action);
}

function uiActions() {
  if (busy || !isHumanTurn() || state.winner || manualDraw) return [];
  const classId = currentClassId();
  const meta = CLASS_META[classId];
  let actions = getBaseActions(state);
  const abilityActive = meta.activation !== 'arm' && abilityMode === classId;

  if (abilityActive) {
    actions = actions.filter((action) => action.ability);
    if (classId === 'badger') actions = actions.filter((action) => action.kind === 'deploy' && action.dir === deployDir);
  } else {
    actions = actions.filter((action) => !action.ability);
  }

  if (abilityActive && meta.global) return actions;
  if (selected === null) return [];
  return actions.filter((action) => actionOrigin(action) === selected);
}

function makePieceElement(piece, at, action, laser) {
  const element = document.createElement('span');
  element.className = `piece piece--${piece.owner} piece--${piece.type}`;
  element.dataset.pieceId = piece.id;
  const statusText = [piece.stun > 0 ? 'парализована' : '', piece.shielded ? 'щит фараона' : ''].filter(Boolean).join(' · ');
  element.title = `${pieceLabel(piece)} · ${DIR_NAMES[piece.dir]}${statusText ? ` · ${statusText}` : ''}`;
  element.classList.toggle('is-stunned', piece.stun > 0);
  element.classList.toggle('is-shielded', Boolean(piece.shielded));
  if (action && (actionDestination(action) === at || (action.kind === 'rotate' && action.at === at))) {
    element.classList.add('is-just-moved');
  }
  if (animationView?.abilityPieceId === piece.id) element.classList.add('is-ability');

  if (piece.type !== 'sphinx' && piece.type !== 'echo') {
    const image = document.createElement('img');
    image.className = 'piece__portrait';
    const hero = piece.type === 'pharaoh' ? state.classes[piece.owner] : piece.hero;
    image.src = heroImage(hero);
    image.alt = '';
    image.style.objectPosition = heroPosition(hero);
    image.draggable = false;
    element.append(image);
  }
  const shade = document.createElement('span');
  shade.className = 'piece__shade';
  element.append(shade);
  // Optical faces are diagrams derived from the engine's reflection tables,
  // not decorative CSS lines. Portraits remain only in the main game.
  element.insertAdjacentHTML('beforeend', pieceIconSvg(piece));
  const symbol = document.createElement('span');
  symbol.className = 'piece__symbol';
  symbol.textContent = piece.type === 'sphinx' ? dirArrow(piece.dir) : PIECE_META[piece.type]?.symbol || '·';
  element.append(symbol);
  const badge = document.createElement('span');
  badge.className = 'piece__type-badge';
  badge.textContent = TYPE_BADGES[piece.type] || '?';
  element.append(badge);
  const dir = document.createElement('span');
  dir.className = 'piece__dir-label';
  dir.textContent = dirArrow(piece.dir);
  element.append(dir);
  if (statusText) {
    const status = document.createElement('span');
    status.className = 'piece__status';
    status.textContent = piece.shielded ? '⬡' : '✹';
    element.append(status);
  }

  if (laser?.hits.some((hit) => hit.at === at && ['destroyed', 'echo', 'pharaoh', 'shielded'].includes(hit.effect))) {
    element.classList.add('is-ability');
  }
  return element;
}

function renderLaser(laser) {
  const svg = $('#laserLayer');
  svg.replaceChildren();
  if (!laser || !laser.points?.length) return;
  const namespace = 'http://www.w3.org/2000/svg';
  const points = laser.points.map((point) => `${point.c + 0.5},${7 - point.r + 0.5}`).join(' ');
  const lineClass = `laser-line laser-line--${laser.shooter}${laser.piercing ? ' laser-line--piercing' : ''}`;
  const glow = document.createElementNS(namespace, 'polyline');
  glow.setAttribute('points', points);
  glow.setAttribute('pathLength', '1');
  glow.setAttribute('class', lineClass);
  svg.append(glow);
  const core = document.createElementNS(namespace, 'polyline');
  core.setAttribute('points', points);
  core.setAttribute('pathLength', '1');
  core.setAttribute('class', 'laser-core');
  svg.append(core);
  laser.hits.forEach((hit, index) => {
    const circle = document.createElementNS(namespace, 'circle');
    circle.setAttribute('cx', hit.c + 0.5);
    circle.setAttribute('cy', 7 - hit.r + 0.5);
    circle.setAttribute('r', hit.effect === 'pharaoh' ? '0.28' : '0.19');
    circle.setAttribute('class', `laser-hit laser-hit--${hit.effect}`);
    circle.style.animationDelay = `${Math.min(650, index * 130 + 280)}ms`;
    svg.append(circle);
  });
}

function renderBoard() {
  const board = $('#board');
  board.style.setProperty('--class-color', CLASS_META[currentClassId()].color);
  const viewState = animationView?.state || state;
  const action = animationView?.action || state.lastAction;
  const laser = animationView?.laser || null;
  const actions = uiActions();
  const targets = new Map();
  for (const item of actions) {
    if (item.kind === 'rotate') continue;
    const target = actionTarget(item);
    if (target === null || target === undefined) continue;
    if (!targets.has(target)) targets.set(target, item);
  }
  const hitCells = new Set((laser?.hits || []).filter((hit) => ['destroyed', 'echo', 'pharaoh', 'shielded'].includes(hit.effect)).map((hit) => hit.at));
  const fragment = document.createDocumentFragment();

  for (let r = 7; r >= 0; r--) {
    for (let c = 0; c < 10; c++) {
      const at = toIndex(r, c);
      const piece = viewState.board[at];
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'board-cell';
      cell.dataset.index = at;
      cell.setAttribute('role', 'gridcell');
      cell.setAttribute('aria-label', `${squareName(at)}${piece ? `, ${pieceLabel(piece)}, направление ${DIR_NAMES[piece.dir]}` : ', пусто'}`);
      const zone = zoneAt(r, c);
      if ((r + c) % 2 === 1) cell.classList.add('board-cell--alt');
      if (zone) cell.classList.add(`zone-${zone}`);
      if (selected === at && !animationView) cell.classList.add('is-selected');
      if (action && actionOrigin(action) === at && actionOrigin(action) !== actionDestination(action) && action.kind !== 'rotate' && action.kind !== 'deploy') cell.classList.add('is-last-from');
      if (action && actionDestination(action) === at) cell.classList.add('is-last-to');
      if (hitCells.has(at)) cell.classList.add('is-hit');
      const targetAction = targets.get(at);
      if (targetAction) {
        cell.classList.add('is-legal');
        if (targetAction.ability) cell.classList.add('is-class-ability');
        if (targetAction.kind === 'fly') cell.classList.add('is-fly');
        if (targetAction.kind === 'deploy') cell.classList.add('is-deploy');
      }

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
      if (piece) cell.append(makePieceElement(piece, at, action, laser));
      fragment.append(cell);
    }
  }
  board.replaceChildren(fragment);
  renderLaser(laser);
  threeGame?.update({ state: viewState, classes: viewState.classes, selected: animationView ? null : selected, actions, laser, action });
}

function renderSelection() {
  const piece = selected === null ? null : state.board[selected];
  const actions = uiActions();
  const activeMeta = abilityMode ? CLASS_META[abilityMode] : null;
  if (!piece) {
    $('#selectionIcon').textContent = activeMeta?.icon || '⌖';
    $('#selectionName').textContent = activeMeta?.title || 'Фигура не выбрана';
    $('#selectionDescription').textContent = activeMeta?.hint || 'Нажми на свою фигуру, чтобы увидеть доступные действия.';
    $('#selectionDir').textContent = '—';
  } else {
    $('#selectionIcon').textContent = PIECE_META[piece.type]?.symbol || '·';
    $('#selectionName').textContent = `${pieceLabel(piece)} · ${squareName(selected)}`;
    $('#selectionDescription').textContent = pieceDescription(piece);
    $('#selectionDir').textContent = `${dirArrow(piece.dir)} ${DIR_SHORT[piece.dir]}`;
  }
  const owlTurn = abilityMode === 'owl' && actions.some((action) => action.ability && action.kind === 'rotate' && action.side === 2);
  const left = !owlTurn && actions.some((action) => action.kind === 'rotate' && action.side === -1);
  const right = owlTurn || actions.some((action) => action.kind === 'rotate' && action.side === 1);
  $('#rotateLeft').disabled = !left;
  $('#rotateRight').disabled = !right;
  $('#rotateLeft').textContent = '↺';
  $('#rotateRight').textContent = owlTurn ? '180°' : '↻';
  $('#rotateRight').title = owlTurn ? 'Ночной разворот на 180°' : 'Повернуть по часовой';
  $('#cancelSelection').disabled = selected === null && !abilityMode && !piercingArmed;
  if (activeMeta) $('#actionHint').textContent = activeMeta.hint;
  else if (piercingArmed) $('#actionHint').textContent = 'Пробивной лазер вооружён. Следующее действие завершится усиленным выстрелом; КД начнётся после него.';
  else $('#actionHint').textContent = 'Ход выполняется сразу, после него автоматически стреляет твой сфинкс. Предпросмотр трассы отключён по правилам Khet.';
}

function renderAbility() {
  const owner = state.current;
  const classId = state.classes[owner];
  const meta = CLASS_META[classId];
  const cooldown = state.cooldowns[owner];
  const max = meta.cooldown;
  const active = meta.activation !== 'arm' && abilityMode === classId;
  const actions = getBaseActions(state);
  const hasAbility = meta.activation === 'arm'
    ? actions.some((action) => !action.ability)
    : actions.some((action) => action.ability);
  $('#abilityClassMark').textContent = meta.mark;
  $('#abilityIcon').textContent = meta.icon;
  $('#abilityName').textContent = meta.title;
  $('#abilityOwner').textContent = `${meta.name} · ${ownerName(owner).toLowerCase()}`;
  $('#abilityDescription').textContent = meta.description;
  $('#abilityCooldown').textContent = cooldown === 0 ? 'ГОТОВО К ПРИМЕНЕНИЮ' : `ВОССТАНОВЛЕНИЕ · ${ownerLabel(owner)}`;
  $('#abilityCooldownNumber').textContent = `${cooldown} / ${max}`;
  $('#cooldownBar').style.width = `${cooldown === 0 ? 100 : Math.max(0, (max - cooldown) / max * 100)}%`;
  $('.ability-panel').style.setProperty('--class-color', meta.color);
  const button = $('#abilityButton');
  button.classList.toggle('is-armed', (classId === 'mantis' && piercingArmed) || active);
  button.querySelector('span').textContent = classId === 'mantis' && piercingArmed
    ? 'Отменить вооружение'
    : active ? 'Отменить способность' : meta.button;
  button.querySelector('b').textContent = meta.icon;
  const unavailable = busy || !isHumanTurn() || Boolean(state.winner) || manualDraw || cooldown > 0;
  button.disabled = unavailable || (!hasAbility && !active);
  if (cooldown > 0) $('#abilityModeHint').textContent = `Способность восстановится через ${formatTurns(cooldown)}.`;
  else if (!hasAbility && classId === 'phoenix') $('#abilityModeHint').textContent = 'Пока нет потерянных фигур: возрождать некого.';
  else if (!hasAbility && classId === 'crocodile') $('#abilityModeHint').textContent = 'Щит уже активен и ждёт попадания.';
  else if (!hasAbility) $('#abilityModeHint').textContent = 'Сейчас нет легальных целей для этой способности.';
  else $('#abilityModeHint').textContent = `${meta.hint} Кулдаун: ${formatTurns(max)}.`;
  $('#deployDirections').classList.toggle('hidden', !(classId === 'badger' && active));
  $('#deployN').classList.toggle('is-selected', deployDir === 'N');
  $('#deployE').classList.toggle('is-selected', deployDir === 'E');
}

function renderLog() {
  const list = $('#logList');
  list.replaceChildren();
  $('#logEmpty').classList.toggle('hidden', history.length > 0);
  for (const entry of [...history].slice(-14).reverse()) {
    const item = document.createElement('div');
    item.className = `log-entry log-entry--${entry.owner}`;
    const index = document.createElement('span');
    index.className = 'log-entry__index';
    index.textContent = String(entry.ply).padStart(2, '0');
    const body = document.createElement('div');
    body.className = 'log-entry__body';
    const top = document.createElement('div');
    top.className = 'log-entry__top';
    const player = document.createElement('span');
    player.className = 'log-entry__player';
    player.textContent = ownerLabel(entry.owner);
    const action = document.createElement('span');
    action.className = 'log-entry__action';
    action.textContent = actionNotation(entry.action);
    top.append(player, action);
    const result = document.createElement('span');
    result.className = 'log-entry__result';
    result.textContent = [entry.note, laserOutcomeText(entry.laser)].filter(Boolean).join(' · ');
    body.append(top, result);
    item.append(index, body);
    list.append(item);
  }
}

function renderBot() {
  const readout = $('#botReadout');
  if (mode === 'local') {
    readout.querySelector('span').textContent = 'СТАТУС';
    readout.querySelector('b').textContent = 'ЛОКАЛЬНЫЙ РЕЖИМ';
    return;
  }
  readout.querySelector('span').textContent = currentAiResult ? `ГЛУБИНА ${currentAiResult.depth} · ${currentAiResult.nodes} УЗЛОВ` : 'СТАТУС';
  readout.querySelector('b').textContent = busy && isAiTurn()
    ? 'ПРОСЧЁТ УГРОЗ…'
    : currentAiResult
      ? `${actionNotation(currentAiResult.action)} · ${currentAiResult.score}`
      : isAiTurn() ? 'БОТ ВЫБИРАЕТ ХОД' : 'ОЖИДАНИЕ ХОДА';
}

function renderDraw() {
  const count = positionCounts.get(positionKey(state)) || 0;
  const button = $('#drawButton');
  button.disabled = busy || !isHumanTurn() || Boolean(state.winner) || manualDraw || count < 3;
  button.textContent = count >= 3 ? `Заявить ничью · повторение ${count}/3` : `Ничья по повторению · ${count}/3`;
}

function renderSound() {
  const music = $('#musicToggle');
  const sound = $('#soundToggle');
  music.classList.toggle('is-off', !audio.musicEnabled);
  sound.classList.toggle('is-off', !audio.soundEnabled);
  music.setAttribute('aria-label', audio.musicEnabled ? 'Выключить музыку' : 'Включить музыку');
  sound.setAttribute('aria-label', audio.soundEnabled ? 'Выключить эффекты' : 'Включить эффекты');
}

function refresh() {
  renderPlayers();
  renderTurn();
  renderBoard();
  renderSelection();
  renderAbility();
  renderLog();
  renderBot();
  renderDraw();
  renderSound();
}

function resetTransient() {
  selected = null;
  piercingArmed = false;
  abilityMode = null;
  deployDir = 'N';
  animationView = null;
  manualDraw = false;
  currentAiResult = null;
}

function cancelAi() {
  aiRequestSerial++;
  for (const { reject } of pendingAi.values()) reject(new Error('AI request cancelled'));
  pendingAi.clear();
  if (worker) {
    worker.terminate();
    worker = null;
  }
}

function newGame() {
  sessionSerial++;
  actionSerial++;
  cancelAi();
  const nextMode = $('#modeSelect').value;
  const nextHuman = $('#humanSide').value;
  mode = nextMode;
  humanSide = nextHuman;
  aiSide = opponent(humanSide);
  state = createInitialState({ silverClass: $('#setupSilverClass').value, redClass: $('#setupRedClass').value });
  history = [];
  positionCounts = new Map([[positionKey(state), 1]]);
  busy = false;
  resetTransient();
  closeModal('setupModal');
  closeModal('resultModal');
  refresh();
  showToast(mode === 'ai' ? `Партия против AI. Ты играешь за ${ownerName(humanSide).toLowerCase()}.` : 'Локальная партия для двух игроков началась.');
  if (isAiTurn()) scheduleAi();
}

function openSetup() {
  closeModal('resultModal');
  $('#modeSelect').value = mode;
  $('#humanSide').value = humanSide;
  $('#setupSilverClass').value = state.classes.silver;
  $('#setupRedClass').value = state.classes.red;
  updateSetup();
  openModal('setupModal');
}

function renderClassOptions() {
  for (const owner of ['silver', 'red']) {
    const select = $(`#setup${owner === 'silver' ? 'Silver' : 'Red'}Class`);
    select.replaceChildren();
    for (const [classId, meta] of Object.entries(CLASS_META)) {
      const option = document.createElement('option');
      option.value = classId;
      option.textContent = `${meta.name} · ${meta.title}`;
      select.append(option);
    }
    select.value = owner === 'silver' ? 'mantis' : 'badger';
  }
}

function renderClassHelp() {
  const grid = $('#classHelpGrid');
  grid.replaceChildren();
  for (const meta of Object.values(CLASS_META)) {
    const item = document.createElement('div');
    item.style.setProperty('--class-color', meta.color);
    const title = document.createElement('b');
    title.textContent = `${meta.icon} ${meta.name} · ${formatTurns(meta.cooldown)}`;
    const description = document.createElement('p');
    description.textContent = meta.description;
    item.append(title, description);
    grid.append(item);
  }
}

function updateSetup() {
  const local = $('#modeSelect').value === 'local';
  $('#humanSideRow').classList.toggle('hidden', local);
  for (const owner of ['silver', 'red']) {
    const classId = $(`#setup${owner === 'silver' ? 'Silver' : 'Red'}Class`).value;
    const meta = CLASS_META[classId];
    const image = $(`#setup${owner === 'silver' ? 'Silver' : 'Red'}Preview`);
    const visual = applyClassVisual(image, classId);
    image.alt = `${meta.name}`;
    $(`#setup${owner === 'silver' ? 'Silver' : 'Red'}Name`).textContent = `${meta.name}: ${meta.description}`;
  }
}

function chooseBoardAction(actions) {
  if (actions.length === 1) return actions[0];
  if (actions[0]?.ability) return actions[0];
  const priority = ['swap', 'move'];
  for (const kind of priority) {
    const found = actions.find((action) => action.kind === kind);
    if (found) return found;
  }
  return actions[0];
}

function onBoardClick(event) {
  const cell = event.target.closest('.board-cell');
  if (!cell) return;
  audio.ensure();
  if (busy || !isHumanTurn() || state.winner || manualDraw) return;
  const at = Number(cell.dataset.index);
  const actions = uiActions();
  const targetActions = actions.filter((action) => action.kind !== 'rotate' && actionTarget(action) === at);
  if (targetActions.length) {
    performAction(chooseBoardAction(targetActions));
    return;
  }
  if (abilityMode && CLASS_META[abilityMode]?.global) {
    showBoardToast(CLASS_META[abilityMode]?.hint || 'Выбери подсвеченную цель или отмени способность.');
    audio.play('error');
    return;
  }
  const piece = state.board[at];
  if (piece && piece.owner === state.current && piece.type !== 'echo') {
    selected = selected === at ? null : at;
    audio.play('select');
    refresh();
    return;
  }
  if (piece) {
    showBoardToast(`${pieceLabel(piece)}: ${pieceDescription(piece)}`, 3400);
    audio.play('select');
  } else {
    selected = null;
    refresh();
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function actionEffectText(action, nextState) {
  if (!action.ability) return '';
  switch (action.kind) {
    case 'rotate': return action.classId === 'owl' && action.side === 2
      ? `Ночной разворот 180° · ${squareName(action.at)}`
      : `Поворот способности · ${squareName(action.at)}`;
    case 'fly': return `Полёт · ${squareName(action.from)} → ${squareName(action.to)}`;
    case 'deploy': return `Эхо-зеркало установлено · ${squareName(action.at)}`;
    case 'feint': return `Рывок с разворотом · ${squareName(action.to)} ${dirArrow(action.dir)}`;
    case 'charge': return `Таран уничтожил цель · ${squareName(action.to)}`;
    case 'push': return `Толчок · ${squareName(action.at)} → ${squareName(action.to)}`;
    case 'sting': return `Паралич на один ход · ${squareName(action.at)}`;
    case 'guard': return `Щит фараона активирован · ${squareName(action.at)}`;
    case 'revive': {
      const piece = nextState.board[action.at];
      return `Возрождение · ${piece ? PIECE_META[piece.type]?.name : 'фигура'} на ${squareName(action.at)}`;
    }
    default: return CLASS_META[action.classId]?.title || 'Способность применена';
  }
}

async function performAction(action, { ai = false } = {}) {
  if ((busy && !ai) || state.winner || manualDraw) return;
  const previous = state;
  const shooter = state.current;
  const actualAction = { ...action, piercing: Boolean(action.piercing) || piercingArmed };
  const serial = ++actionSerial;
  const session = sessionSerial;
  busy = true;
  selected = null;
  abilityMode = null;
  piercingArmed = false;
  let result;
  try {
    result = applyAction(previous, actualAction, { recordLaser: true, collectPoints: true });
  } catch (error) {
    busy = false;
    audio.play('error');
    showToast(`Ход отклонён: ${error.message}`);
    refresh();
    return;
  }

  const next = result.state;
  const display = cloneState(next, true);
  // Keep destroyed pieces visible until the beam reaches them, then reveal the
  // authoritative final board. Pharaohs are never removed by the engine.
  for (const hit of result.laser.hits) {
    if (['destroyed', 'echo'].includes(hit.effect) && !display.board[hit.at]) {
      display.board[hit.at] = { ...hit.piece };
    }
  }
  animationView = { state: display, laser: result.laser, action: actualAction, abilityPieceId: actualAction.piercing ? result.laser.hits[0]?.pieceId : null };
  state = next;
  const note = actionEffectText(actualAction, next);
  history.push({ ply: state.ply, owner: shooter, action: actualAction, laser: result.laser, note });
  const key = positionKey(state);
  positionCounts.set(key, (positionCounts.get(key) || 0) + 1);
  currentAiResult = ai ? currentAiResult : null;

  const actionSound = actualAction.ability
    ? actualAction.kind === 'rotate' ? 'rotate' : ['fly', 'feint'].includes(actualAction.kind) ? 'fly' : 'deploy'
    : actualAction.kind === 'rotate' ? 'rotate' : 'move';
  audio.play(actionSound);
  setTimeout(() => {
    if (serial === actionSerial && session === sessionSerial) audio.play(actualAction.piercing ? 'piercing' : 'laser');
  }, reducedMotion ? 0 : 150);
  if (result.laser.hits.length) {
    setTimeout(() => {
      if (serial === actionSerial && session === sessionSerial) audio.play('hit');
    }, reducedMotion ? 0 : 650);
  }
  refresh();
  showBoardToast([note, laserOutcomeText(result.laser)].filter(Boolean).join(' · '), reducedMotion ? 800 : 2200);
  await wait(reducedMotion ? 40 : 1120);
  if (serial !== actionSerial || session !== sessionSerial) return;
  animationView = null;
  busy = false;
  refresh();

  if (state.winner) {
    audio.play(state.winner === humanSide || mode === 'local' ? 'win' : 'lose');
    showResult();
  } else if (isAiTurn()) {
    scheduleAi();
  }
}

function showResult() {
  const draw = manualDraw;
  const winner = state.winner;
  $('#resultIcon').textContent = draw ? '＝' : winner === humanSide || mode === 'local' ? '✦' : '×';
  $('#resultEyebrow').textContent = draw ? 'ТРОЕКРАТНОЕ ПОВТОРЕНИЕ' : 'ПРОТОКОЛ ЗАВЕРШЁН';
  $('#resultTitle').textContent = draw ? 'Ничья' : winner === 'silver' ? 'Серебро побеждает' : 'Красные побеждают';
  $('#resultMessage').textContent = draw
    ? 'Полная позиция, включая ориентации и кулдауны, повторилась трижды. Игрок следующего хода заявил ничью.'
    : state.winReason === 'self'
      ? `${ownerName(opponent(winner))} поразили собственного фараона. По правилам Khet побеждает ${ownerName(winner).toLowerCase()}.`
      : `Лазер достиг фараона ${ownerName(opponent(winner)).toLowerCase()}. ${ownerName(winner)} контролируют поле.`;
  $('#resultPlies').textContent = state.ply;
  $('#resultPieces').textContent = draw ? '—' : countPieces(state.board, winner);
  openModal('resultModal');
}

function claimDraw() {
  const count = positionCounts.get(positionKey(state)) || 0;
  if (count < 3 || state.winner || busy) return;
  manualDraw = true;
  selected = null;
  abilityMode = null;
  piercingArmed = false;
  refresh();
  showResult();
}

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./khet/ai.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = (event) => {
    const { requestId, result, error } = event.data || {};
    const pending = pendingAi.get(requestId);
    if (!pending) return;
    pendingAi.delete(requestId);
    if (error) pending.reject(new Error(error));
    else pending.resolve(result);
  };
  worker.onerror = (event) => {
    for (const { reject } of pendingAi.values()) reject(new Error(event.message || 'AI worker error'));
    pendingAi.clear();
    worker = null;
  };
  return worker;
}

function requestAi(snapshot, requestId) {
  if (typeof Worker === 'undefined') {
    return import('./khet/ai.js').then(({ findBestAction }) => findBestAction(snapshot, { maxDepth: 4, timeMs: 1800 }));
  }
  return new Promise((resolve, reject) => {
    pendingAi.set(requestId, { resolve, reject });
    try {
      getWorker().postMessage({ state: snapshot, requestId, options: { maxDepth: 4, timeMs: 3500, rootLimit: 56 } });
    } catch (error) {
      pendingAi.delete(requestId);
      reject(error);
    }
  });
}

async function scheduleAi() {
  if (!isAiTurn() || busy) return;
  const snapshot = state;
  const requestId = ++aiRequestSerial;
  const session = sessionSerial;
  busy = true;
  selected = null;
  abilityMode = null;
  piercingArmed = false;
  currentAiResult = null;
  refresh();
  try {
    const result = await requestAi(snapshot, requestId);
    if (session !== sessionSerial || requestId !== aiRequestSerial || state !== snapshot) return;
    if (!result?.action) throw new Error('Бот не нашёл законный ход');
    currentAiResult = result;
    busy = false;
    await performAction(result.action, { ai: true });
  } catch (error) {
    if (session !== sessionSerial || requestId !== aiRequestSerial) return;
    busy = false;
    showToast(`AI остановлен: ${error.message}. Можно начать новую партию.`);
    refresh();
  }
}

function rotateSelected(side) {
  const owlTurn = abilityMode === 'owl';
  if (owlTurn && side === -1) return;
  const action = uiActions().find((item) => item.kind === 'rotate' && item.side === (owlTurn ? 2 : side));
  if (action) performAction(action);
}

function cancelSelection() {
  selected = null;
  abilityMode = null;
  piercingArmed = false;
  refresh();
}

function toggleAbility() {
  if (busy || !isHumanTurn() || state.winner || manualDraw) return;
  const owner = state.current;
  const classId = state.classes[owner];
  const meta = CLASS_META[classId];
  if (state.cooldowns[owner] > 0 && !abilityMode) {
    audio.play('error');
    showToast(`Способность восстановится через ${formatTurns(state.cooldowns[owner])}.`);
    return;
  }
  selected = null;
  if (meta.activation === 'arm') {
    piercingArmed = !piercingArmed;
    abilityMode = null;
    audio.play('ui');
  } else {
    const hasAbility = getBaseActions(state).some((action) => action.ability);
    if (!hasAbility && abilityMode !== classId) {
      showToast(classId === 'phoenix' ? 'Сначала потеряйте фигуру: возрождать пока некого.' : 'Сейчас нет легальных целей для способности.');
      audio.play('error');
      refresh();
      return;
    }
    abilityMode = abilityMode === classId ? null : classId;
    piercingArmed = false;
    audio.play(['butterfly', 'fox'].includes(classId) ? 'fly' : classId === 'badger' ? 'deploy' : 'ui');
  }
  refresh();
}

function renderModels() {
  const grid = $('#modelGrid');
  grid.replaceChildren();
  for (const [key, hero] of Object.entries(HERO_ASSETS)) {
    const card = document.createElement('article');
    card.className = 'model-card';
    const image = document.createElement('img');
    image.className = 'model-card__image';
    image.src = hero.preview;
    image.alt = `${hero.name} — реальный Blender-рендер`;
    image.style.objectPosition = hero.position;
    const body = document.createElement('div');
    body.className = 'model-card__body';
    const title = document.createElement('h3');
    title.textContent = hero.name;
    const role = document.createElement('p');
    role.textContent = hero.role;
    const links = document.createElement('div');
    links.className = 'model-card__links';
    const blend = document.createElement('a');
    blend.href = hero.blend;
    blend.download = `${key}.blend`;
    blend.textContent = '.BLEND ↓';
    const png = document.createElement('a');
    png.href = hero.preview;
    png.target = '_blank';
    png.rel = 'noopener';
    png.textContent = 'PNG ↗';
    links.append(blend, png);
    body.append(title, role, links);
    card.append(image, body);
    grid.append(card);
  }
  $('#generatorLink').href = CLASS_GENERATOR_URL;
  $('#generatorLink').textContent = 'Скачать генератор семи классов ↓';
  if ($('#baseGeneratorLink')) $('#baseGeneratorLink').href = GENERATOR_URL;
}

function onKeyDown(event) {
  if (event.key === 'Escape') {
    const open = $$('.modal-backdrop:not(.hidden)').pop();
    if (open) closeModal(open.id);
    else cancelSelection();
    return;
  }
  if (anyModalOpen()) return;
  if (event.key.toLowerCase() === 'h') openModal('helpModal');
  if (event.key.toLowerCase() === 'n') openSetup();
  if (event.key.toLowerCase() === 'm') { audio.setMusicEnabled(!audio.musicEnabled); refresh(); }
  if (event.key.toLowerCase() === 's') { audio.setSoundEnabled(!audio.soundEnabled); refresh(); }
  if (event.key.toLowerCase() === 'r') rotateSelected(1);
  if (event.key.toLowerCase() === 'l') rotateSelected(-1);
}

function onBoardKeyDown(event) {
  const directions = { ArrowUp: [1, 0], ArrowDown: [-1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
  const vector = directions[event.key];
  if (!vector) return;
  const current = document.activeElement?.closest?.('.board-cell');
  if (!current) return;
  event.preventDefault();
  const { r, c } = toCoords(Number(current.dataset.index));
  const nr = Math.max(0, Math.min(7, r + vector[0]));
  const nc = Math.max(0, Math.min(9, c + vector[1]));
  $(`.board-cell[data-index="${toIndex(nr, nc)}"]`)?.focus();
}

async function setBoardView(view) {
  desiredBoardView = view;
  if (view === '3d' && !threeGame && !threeLoading) {
    threeLoading = true;
    $('#threeStatus').textContent = 'Загрузка 3D…';
    try {
      const { KhetThreeGame } = await import('./khet/three-game.js');
      const instance = new KhetThreeGame($('#threeMount'), {
        reducedMotion,
        onSquare: (at) => $(`#board .board-cell[data-index="${at}"]`)?.click(),
        onStatus: (message) => { $('#threeStatus').textContent = message; },
      });
      instance.init();
      threeGame = instance;
    } catch (error) {
      console.warn('3D unavailable', error);
      $('#threeStatus').textContent = '3D недоступен · используется 2D';
      view = '2d';
      desiredBoardView = '2d';
    } finally {
      threeLoading = false;
    }
  } else if (view === '3d' && !threeGame) return;
  const enabled = desiredBoardView === '3d' && view === '3d' && !!threeGame;
  $('#boardWrap').classList.toggle('has-three', enabled);
  $('#threeMount').setAttribute('aria-hidden', String(!enabled));
  $('#board').setAttribute('aria-hidden', String(enabled));
  $('#view2d').setAttribute('aria-pressed', String(!enabled));
  $('#view3d').setAttribute('aria-pressed', String(enabled));
  $('#cameraView').disabled = !enabled;
  threeGame?.setEnabled(enabled);
  if (!enabled && !$('#threeStatus').textContent.includes('недоступен')) $('#threeStatus').textContent = '2D · доступна клавиатура';
  if (enabled) $('#threeStatus').textContent = '3D · перетащи для вращения';
  refresh();
}

function bindEvents() {
  $('#board').addEventListener('click', onBoardClick);
  $('#view2d').addEventListener('click', () => setBoardView('2d'));
  $('#view3d').addEventListener('click', () => setBoardView('3d'));
  $('#cameraView').addEventListener('change', (event) => threeGame?.setView(event.target.value));
  window.addEventListener('khet-three-fallback', () => setBoardView('2d'));
  $('#board').addEventListener('keydown', onBoardKeyDown);
  $('#rotateLeft').addEventListener('click', () => rotateSelected(-1));
  $('#rotateRight').addEventListener('click', () => rotateSelected(1));
  $('#cancelSelection').addEventListener('click', cancelSelection);
  $('#abilityButton').addEventListener('click', toggleAbility);
  $('#deployN').addEventListener('click', () => { deployDir = 'N'; refresh(); });
  $('#deployE').addEventListener('click', () => { deployDir = 'E'; refresh(); });
  $('#deployCancel').addEventListener('click', cancelSelection);
  $('#newGameButton').addEventListener('click', openSetup);
  $('#drawButton').addEventListener('click', claimDraw);
  $('#helpButton').addEventListener('click', () => openModal('helpModal'));
  $('#modelsButton').addEventListener('click', () => openModal('modelsModal'));
  $('#musicToggle').addEventListener('click', () => { audio.setMusicEnabled(!audio.musicEnabled); refresh(); });
  $('#soundToggle').addEventListener('click', () => { audio.setSoundEnabled(!audio.soundEnabled); refresh(); });
  $('#modeSelect').addEventListener('change', updateSetup);
  $('#setupSilverClass').addEventListener('change', updateSetup);
  $('#setupRedClass').addEventListener('change', updateSetup);
  $('#startGame').addEventListener('click', newGame);
  $('#resultPrimary').addEventListener('click', openSetup);
  $('#resultSecondary').addEventListener('click', () => closeModal('resultModal'));
  $$('[data-close]').forEach((button) => button.addEventListener('click', () => closeModal(button.dataset.close)));
  $$('.modal-backdrop').forEach((backdrop) => backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) closeModal(backdrop.id);
  }));
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('pointerdown', () => audio.ensure(), { once: true });
  document.addEventListener('keydown', () => audio.ensure(), { once: true });
}

// A small read-only hook is useful for browser smoke tests and for players who
// want to inspect the current position in devtools.
window.KhetGame = {
  getState: () => cloneState(state, true),
  getMode: () => ({ mode, humanSide, aiSide, busy, selected, abilityMode, piercingArmed }),
  getHistory: () => history.map((entry) => ({ ...entry })),
  getThreeStatus: () => threeGame?.getStatus() || null,
  projectSquare: (at) => threeGame?.projectSquare(at) || null,
};

bindEvents();
renderModels();
renderClassOptions();
renderClassHelp();
positionCounts.set(positionKey(state), 1);
updateSetup();
refresh();
if (isAiTurn()) scheduleAi();
