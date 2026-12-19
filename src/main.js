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
import { HERO_ASSETS, GENERATOR_URL, heroImage, heroPosition } from './khet/assets.js';

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const audio = new JungleAudio();
const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || false;
const DIR_NAMES = { N: 'север', E: 'восток', S: 'юг', W: 'запад' };
const DIR_SHORT = { N: 'С', E: 'В', S: 'Ю', W: 'З' };
const CLASS_ICONS = { mantis: '⚡', badger: '◇', butterfly: '⇢' };
const CLASS_MARKS = { mantis: 'M', badger: 'B', butterfly: 'F' };
const TYPE_BADGES = { pharaoh: 'F', anubis: 'A', pyramid: 'P', scarab: 'S', sphinx: 'X', echo: 'E' };
const ROTATION = { N: 0, E: 90, S: 180, W: 270 };
const MIRROR_ANGLE = { N: -45, E: 45, S: 135, W: -135 };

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

function classMeta(owner) {
  return CLASS_META[state.classes[owner]];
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
  return PIECE_META[piece.type]?.description || '';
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
    const hero = HERO_ASSETS[classId];
    const avatar = $(`#${owner}Avatar`);
    avatar.src = hero.preview;
    avatar.alt = meta.name;
    avatar.style.objectPosition = hero.position;
    $(`#${owner}Name`).textContent = meta.name;
    $(`#${owner}Class`).textContent = meta.title;
    $(`#${owner}Pieces`).textContent = countPieces(state.board, owner);
    const cooldown = $(`#${owner}Cooldown`);
    cooldown.textContent = cooldownText(owner);
    cooldown.classList.toggle('is-cooling', state.cooldowns[owner] > 0);
    const panel = $(`#${owner}Panel`);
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
  return action?.to ?? action?.at ?? null;
}

function uiActions() {
  if (busy || !isHumanTurn() || state.winner || manualDraw) return [];
  let actions = getBaseActions(state);
  if (abilityMode === 'deploy') {
    return actions.filter((action) => action.kind === 'deploy' && action.dir === deployDir);
  }
  actions = actions.filter((action) => action.kind !== 'deploy');
  if (abilityMode === 'fly') {
    actions = actions.filter((action) => action.kind === 'fly');
  } else {
    actions = actions.filter((action) => action.kind !== 'fly');
  }
  if (selected === null) return [];
  return actions.filter((action) => actionOrigin(action) === selected);
}

function makePieceElement(piece, at, action, laser) {
  const element = document.createElement('span');
  element.className = `piece piece--${piece.owner} piece--${piece.type}`;
  element.dataset.pieceId = piece.id;
  element.style.setProperty('--rotation', `${ROTATION[piece.dir] || 0}deg`);
  element.style.setProperty('--mirror-angle', `${MIRROR_ANGLE[piece.dir] || 0}deg`);
  element.title = `${pieceLabel(piece)} · ${DIR_NAMES[piece.dir]}`;
  if (action && (actionTarget(action) === at || (action.kind === 'rotate' && action.at === at))) {
    element.classList.add('is-just-moved');
  }
  if (animationView?.abilityPieceId === piece.id) element.classList.add('is-ability');

  if (piece.type !== 'sphinx' && piece.type !== 'echo') {
    const image = document.createElement('img');
    image.className = 'piece__portrait';
    image.src = heroImage(piece.hero);
    image.alt = '';
    image.style.objectPosition = heroPosition(piece.hero);
    image.draggable = false;
    element.append(image);
  }
  const shade = document.createElement('span');
  shade.className = 'piece__shade';
  element.append(shade);
  const mirror = document.createElement('span');
  mirror.className = 'piece__mirror';
  element.append(mirror);
  const facing = document.createElement('span');
  facing.className = 'piece__facing';
  element.append(facing);
  const symbol = document.createElement('span');
  symbol.className = 'piece__symbol';
  symbol.textContent = PIECE_META[piece.type]?.symbol || '·';
  element.append(symbol);
  const badge = document.createElement('span');
  badge.className = 'piece__type-badge';
  badge.textContent = TYPE_BADGES[piece.type] || '?';
  element.append(badge);
  const dir = document.createElement('span');
  dir.className = 'piece__dir-label';
  dir.textContent = dirArrow(piece.dir);
  element.append(dir);

  if (laser?.hits.some((hit) => hit.at === at && ['destroyed', 'echo', 'pharaoh'].includes(hit.effect))) {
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
  const hitCells = new Set((laser?.hits || []).filter((hit) => ['destroyed', 'echo', 'pharaoh'].includes(hit.effect)).map((hit) => hit.at));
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
      if (action && actionOrigin(action) === at && action.kind !== 'rotate' && action.kind !== 'deploy') cell.classList.add('is-last-from');
      if (action && actionTarget(action) === at) cell.classList.add('is-last-to');
      if (hitCells.has(at)) cell.classList.add('is-hit');
      const targetAction = targets.get(at);
      if (targetAction) {
        cell.classList.add('is-legal');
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
}

function renderSelection() {
  const piece = selected === null ? null : state.board[selected];
  const actions = uiActions();
  if (!piece) {
    $('#selectionIcon').textContent = '⌖';
    $('#selectionName').textContent = abilityMode === 'deploy' ? 'Установка эхо-зеркала' : abilityMode === 'fly' ? 'Режим полёта' : 'Фигура не выбрана';
    $('#selectionDescription').textContent = abilityMode === 'deploy'
      ? 'Выбери подсвеченную свободную клетку. Зеркало появится сразу, затем последует выстрел.'
      : abilityMode === 'fly'
        ? 'Выбери свою фигуру; фиолетовые клетки показывают полёт ровно на две клетки.'
        : 'Нажми на свою фигуру, чтобы увидеть доступные действия.';
    $('#selectionDir').textContent = '—';
  } else {
    $('#selectionIcon').textContent = PIECE_META[piece.type]?.symbol || '·';
    $('#selectionName').textContent = `${pieceLabel(piece)} · ${squareName(selected)}`;
    $('#selectionDescription').textContent = pieceDescription(piece);
    $('#selectionDir').textContent = `${dirArrow(piece.dir)} ${DIR_SHORT[piece.dir]}`;
  }
  const left = actions.some((action) => action.kind === 'rotate' && action.side === -1);
  const right = actions.some((action) => action.kind === 'rotate' && action.side === 1);
  $('#rotateLeft').disabled = !left;
  $('#rotateRight').disabled = !right;
  $('#cancelSelection').disabled = selected === null && !abilityMode && !piercingArmed;
  if (abilityMode === 'deploy') $('#actionHint').textContent = 'Установка заменяет обычное действие. Выбранный угол можно изменить до клика по клетке.';
  else if (abilityMode === 'fly') $('#actionHint').textContent = 'Полёт заменяет обычное действие. Можно перелететь через фигуру, но нельзя приземлиться на неё.';
  else if (piercingArmed) $('#actionHint').textContent = 'Пробивной лазер вооружён. Следующее действие завершится усиленным выстрелом; КД начнётся после него.';
  else $('#actionHint').textContent = 'Ход выполняется сразу, после него автоматически стреляет твой сфинкс. Предпросмотр трассы отключён по правилам Khet.';
}

function renderAbility() {
  const owner = state.current;
  const classId = state.classes[owner];
  const meta = CLASS_META[classId];
  const cooldown = state.cooldowns[owner];
  const max = meta.cooldown;
  $('#abilityClassMark').textContent = CLASS_MARKS[classId];
  $('#abilityIcon').textContent = CLASS_ICONS[classId];
  $('#abilityName').textContent = meta.title;
  $('#abilityOwner').textContent = `${meta.name} · ${ownerName(owner).toLowerCase()}`;
  $('#abilityDescription').textContent = meta.description;
  $('#abilityCooldown').textContent = cooldown === 0 ? 'ГОТОВО К ПРИМЕНЕНИЮ' : `ВОССТАНОВЛЕНИЕ · ${ownerLabel(owner)}`;
  $('#abilityCooldownNumber').textContent = `${cooldown} / ${max}`;
  $('#cooldownBar').style.width = `${cooldown === 0 ? 100 : Math.max(0, (max - cooldown) / max * 100)}%`;
  const button = $('#abilityButton');
  button.classList.toggle('is-armed', classId === 'mantis' && piercingArmed);
  const unavailable = busy || !isHumanTurn() || Boolean(state.winner) || manualDraw || cooldown > 0;
  if (classId === 'mantis') {
    button.querySelector('span').textContent = piercingArmed ? 'Отменить вооружение' : 'Вооружить лазер';
    button.querySelector('b').textContent = '⚡';
    button.disabled = unavailable;
    $('#abilityModeHint').textContent = piercingArmed ? 'Лазер вооружён. Отмени или выполни обычное действие.' : 'Активация бесплатная: затем сделай обычный ход или поворот.';
  } else if (classId === 'badger') {
    button.querySelector('span').textContent = abilityMode === 'deploy' ? 'Отменить установку' : 'Поставить эхо-зеркало';
    button.querySelector('b').textContent = '◇';
    button.disabled = busy || !isHumanTurn() || Boolean(state.winner) || manualDraw || (cooldown > 0 && abilityMode !== 'deploy');
    $('#abilityModeHint').textContent = abilityMode === 'deploy' ? 'Режим установки активен. Действие заменит обычный ход.' : 'Установка заменяет обычное действие и сразу завершается выстрелом.';
  } else {
    button.querySelector('span').textContent = abilityMode === 'fly' ? 'Отменить полёт' : 'Активировать полёт';
    button.querySelector('b').textContent = '⇢';
    button.disabled = busy || !isHumanTurn() || Boolean(state.winner) || manualDraw || (cooldown > 0 && abilityMode !== 'fly');
    $('#abilityModeHint').textContent = abilityMode === 'fly' ? 'Выбери фигуру и фиолетовую клетку приземления.' : 'Полёт заменяет обычное действие и сразу завершается выстрелом.';
  }
  $('#deployDirections').classList.toggle('hidden', !(classId === 'badger' && abilityMode === 'deploy'));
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
    result.textContent = laserOutcomeText(entry.laser);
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

function updateSetup() {
  const local = $('#modeSelect').value === 'local';
  $('#humanSideRow').classList.toggle('hidden', local);
  for (const owner of ['silver', 'red']) {
    const classId = $(`#setup${owner === 'silver' ? 'Silver' : 'Red'}Class`).value;
    const meta = CLASS_META[classId];
    const hero = HERO_ASSETS[classId];
    const image = $(`#setup${owner === 'silver' ? 'Silver' : 'Red'}Preview`);
    image.src = hero.preview;
    image.style.objectPosition = hero.position;
    $(`#setup${owner === 'silver' ? 'Silver' : 'Red'}Name`).textContent = `${meta.name}: ${meta.description}`;
  }
}

function chooseBoardAction(actions) {
  if (actions.length === 1) return actions[0];
  const priority = abilityMode === 'fly' ? ['fly', 'move', 'swap'] : ['swap', 'move', 'fly', 'deploy'];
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
  if (abilityMode === 'deploy') {
    showBoardToast('Выбери подсвеченную свободную клетку или отмени установку.');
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
  history.push({ ply: state.ply, owner: shooter, action: actualAction, laser: result.laser });
  const key = positionKey(state);
  positionCounts.set(key, (positionCounts.get(key) || 0) + 1);
  currentAiResult = ai ? currentAiResult : null;

  audio.play(actualAction.kind === 'rotate' ? 'rotate' : actualAction.kind === 'deploy' ? 'deploy' : actualAction.kind === 'fly' ? 'fly' : 'move');
  setTimeout(() => {
    if (serial === actionSerial && session === sessionSerial) audio.play(actualAction.piercing ? 'piercing' : 'laser');
  }, reducedMotion ? 0 : 150);
  if (result.laser.hits.length) {
    setTimeout(() => {
      if (serial === actionSerial && session === sessionSerial) audio.play('hit');
    }, reducedMotion ? 0 : 650);
  }
  refresh();
  showBoardToast(laserOutcomeText(result.laser), reducedMotion ? 800 : 2200);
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
  const action = uiActions().find((item) => item.kind === 'rotate' && item.side === side);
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
  if (state.cooldowns[owner] > 0 && !abilityMode) {
    audio.play('error');
    showToast(`Способность восстановится через ${state.cooldowns[owner]} своих ходов.`);
    return;
  }
  if (classId === 'mantis') {
    piercingArmed = !piercingArmed;
    abilityMode = null;
    selected = null;
    audio.play('ui');
  } else if (classId === 'badger') {
    abilityMode = abilityMode === 'deploy' ? null : 'deploy';
    piercingArmed = false;
    selected = null;
    audio.play('deploy');
  } else {
    abilityMode = abilityMode === 'fly' ? null : 'fly';
    piercingArmed = false;
    selected = null;
    audio.play('fly');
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
  $('#generatorLink').href = GENERATOR_URL;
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

function bindEvents() {
  $('#board').addEventListener('click', onBoardClick);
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
};

bindEvents();
renderModels();
positionCounts.set(positionKey(state), 1);
updateSetup();
refresh();
if (isAiTurn()) scheduleAi();
