import tile1 from './1.png';
import tile2 from './2.png';
import tile3 from './3.png';
import tile4 from './4.png';
import tile5 from './5.png';
import tile6 from './6.png';
import starImage from './bonus.png';
import { BoardScene } from './scene.js';
import { SoundEngine } from './audio.js';
import {
  SIZE, TYPES, TYPE_META, SPECIAL_META, SCORE_PER_TILE, STAR_REFILL_CHANCE,
  BASE_MOVES, BASE_TARGET, levelConfig,
} from './config.js';

const $ = (selector) => document.querySelector(selector);
const boardEl = $('#board');
const scoreEl = $('#score');
const movesEl = $('#moves');
const comboEl = $('#combo');
const starCountEl = $('#starCount');
const starButton = $('#starPower');
const rewindButton = $('#rewind');
const shuffleButton = $('#shuffleButton');
const hintButton = $('#hintButton');
const newGameButton = $('#newGame');
const toastEl = $('#toast');
const boardToastEl = $('#boardToast');
const boardStatusEl = $('#boardStatus');
const statusTextEl = $('#statusText');
const loadingEl = $('#loading');
const resultModal = $('#resultModal');
const helpModal = $('#helpModal');
const numberFormat = new Intl.NumberFormat('ru-RU');
const textureUrls = { 1: tile1, 2: tile2, 3: tile3, 4: tile4, 5: tile5, 6: tile6, star: starImage };
const sound = new SoundEngine();

let scene;
let grid = [];
let nextId = 1;
let score = 0;
let moves = BASE_MOVES;
let level = 1;
let target = BASE_TARGET;
let stars = 0;
let selected = null;
let starArmed = false;
let busy = true;
let gameOver = false;
let history = null;
let combo = 1;
let lastChain = 1;
let bestCombo = 1;
let hintTimer = null;
let toastTimer = null;
let boardToastTimer = null;
let resultPrimaryAction = 'restart';
let resultSecondaryAction = 'new';
let bestScore = readNumber('raisaliky-best', 0);

const TIPS = [
  'Обмен без матча откатится автоматически — хода он не стоит.',
  'Спецплитка активируется при обмене даже без обычного матча.',
  'Каскад после падения плиток увеличивает множитель очков.',
  'Звёздный удар не тратит ход. Сохрани его для трудной ситуации.',
  'Клавиша H покажет полезный обмен, если вы зашли в тупик.',
];

function readNumber(key, fallback) {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) ? value : fallback;
  } catch { return fallback; }
}

function writeNumber(key, value) {
  try { localStorage.setItem(key, String(value)); } catch { /* private mode */ }
}

function format(value) { return numberFormat.format(value); }
function inBounds(r, c) { return r >= 0 && c >= 0 && r < SIZE && c < SIZE; }
function inBoundsPos(p) { return p && inBounds(p.r, p.c); }
function keyOf(p) { return `${p.r},${p.c}`; }
function neighbors(a, b) {
  return (a.r === b.r && Math.abs(a.c - b.c) === 1)
    || (a.c === b.c && Math.abs(a.r - b.r) === 1);
}
function randomItem(list) { return list[Math.floor(Math.random() * list.length)]; }
function tileAt(p) { return inBoundsPos(p) ? grid[p.r][p.c] : null; }
function allTiles() { return grid.flat().filter(Boolean); }
function locate(id) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c]?.id === id) return { r, c, tile: grid[r][c] };
    }
  }
  return null;
}
function makeTile(type, special = null) { return { id: nextId++, type, special }; }
function randomTile(allowStar = true) {
  const type = randomItem(TYPES);
  const special = allowStar && Math.random() < STAR_REFILL_CHANCE ? 'star' : null;
  return makeTile(type, special);
}
function matchable(a, b) {
  return Boolean(a && b && a.special !== 'star' && b.special !== 'star' && a.type === b.type);
}
function swapPositions(a, b) {
  const temporary = grid[a.r][a.c];
  grid[a.r][a.c] = grid[b.r][b.c];
  grid[b.r][b.c] = temporary;
}
function copyTile(tile) { return tile ? { ...tile } : null; }

function captureSnapshot() {
  return JSON.parse(JSON.stringify({
    grid, score, moves, stars, level, target, bestCombo, nextId,
  }));
}

function findMatches() {
  const groups = [];
  // Horizontal runs.
  for (let r = 0; r < SIZE; r++) {
    let run = 1;
    for (let c = 1; c <= SIZE; c++) {
      const previous = grid[r][c - 1];
      const current = c < SIZE ? grid[r][c] : null;
      if (matchable(previous, current)) run++;
      else {
        if (run >= 3 && previous) {
          const positions = Array.from({ length: run }, (_, i) => ({ r, c: c - run + i }));
          groups.push({ positions, type: previous.type, orientation: 'row', length: run });
        }
        run = 1;
      }
    }
  }
  // Vertical runs.
  for (let c = 0; c < SIZE; c++) {
    let run = 1;
    for (let r = 1; r <= SIZE; r++) {
      const previous = grid[r - 1][c];
      const current = r < SIZE ? grid[r][c] : null;
      if (matchable(previous, current)) run++;
      else {
        if (run >= 3 && previous) {
          const positions = Array.from({ length: run }, (_, i) => ({ r: r - run + i, c }));
          groups.push({ positions, type: previous.type, orientation: 'col', length: run });
        }
        run = 1;
      }
    }
  }
  return groups;
}

function findValidMoves() {
  const valid = [];
  const directions = [{ r: 0, c: 1 }, { r: 1, c: 0 }];
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const a = { r, c };
      const tileA = grid[r][c];
      if (!tileA || tileA.special === 'star') continue;
      for (const direction of directions) {
        const b = { r: r + direction.r, c: c + direction.c };
        if (!inBoundsPos(b)) continue;
        const tileB = tileAt(b);
        if (!tileB || tileB.special === 'star') continue;
        // A special token is a valid tactical move even without a color match.
        if ((tileA.special && tileA.special !== 'star') || (tileB.special && tileB.special !== 'star')) {
          valid.push({ a, b });
          continue;
        }
        swapPositions(a, b);
        const works = findMatches().length > 0;
        swapPositions(a, b);
        if (works) valid.push({ a, b });
      }
    }
  }
  return valid;
}

function generateGrid() {
  // Generate directly without starting matches, then verify that the board is
  // actually playable. This avoids the old shuffle-until-lucky startup loop.
  for (let attempt = 0; attempt < 160; attempt++) {
    const candidate = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const forbidden = new Set();
        if (c >= 2 && candidate[r][c - 1]?.type === candidate[r][c - 2]?.type) forbidden.add(candidate[r][c - 1].type);
        if (r >= 2 && candidate[r - 1][c]?.type === candidate[r - 2][c]?.type) forbidden.add(candidate[r - 1][c].type);
        const choices = TYPES.filter((type) => !forbidden.has(type));
        candidate[r][c] = makeTile(randomItem(choices));
      }
    }
    grid = candidate;
    if (findMatches().length || !findValidMoves().length) continue;
    // Two visible collectibles make the star mechanic discoverable immediately.
    const positions = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) positions.push({ r, c });
    for (let i = positions.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }
    for (const p of positions.slice(0, 2)) grid[p.r][p.c].special = 'star';
    if (findValidMoves().length) return grid;
  }
  // Extremely unlikely fallback: a fresh board without collectibles is still
  // preferable to leaving the player with an impossible position.
  for (const tile of allTiles()) tile.special = null;
  return grid;
}

function collapseAndRefill() {
  const newIds = [];
  let visibleStars = allTiles().filter((tile) => tile.special === 'star').length;
  for (let c = 0; c < SIZE; c++) {
    const surviving = [];
    for (let r = SIZE - 1; r >= 0; r--) {
      const tile = grid[r][c];
      if (tile) surviving.push(tile);
      grid[r][c] = null;
    }
    let write = SIZE - 1;
    for (const tile of surviving) {
      grid[write][c] = tile;
      write--;
    }
    for (let r = write; r >= 0; r--) {
      const tile = randomTile(visibleStars < 3);
      if (tile.special === 'star') visibleStars++;
      grid[r][c] = tile;
      newIds.push(tile.id);
    }
  }
  return newIds;
}

function shuffleGrid() {
  const tiles = allTiles();
  for (let attempt = 0; attempt < 100; attempt++) {
    const shuffled = [...tiles];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    let index = 0;
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) grid[r][c] = shuffled[index++];
    if (!findMatches().length && findValidMoves().length) return;
  }
  generateGrid();
}

function effectPositions(position, kind) {
  const positions = [];
  if (kind === 'row') {
    for (let c = 0; c < SIZE; c++) positions.push({ r: position.r, c });
  } else if (kind === 'col') {
    for (let r = 0; r < SIZE; r++) positions.push({ r, c: position.c });
  } else if (kind === 'bomb') {
    for (let r = position.r - 1; r <= position.r + 1; r++) {
      for (let c = position.c - 1; c <= position.c + 1; c++) {
        if (inBounds(r, c)) positions.push({ r, c });
      }
    }
  }
  return positions;
}

function setStatus(text, mode = '') {
  statusTextEl.textContent = text;
  boardStatusEl.classList.toggle('busy', mode === 'busy');
  boardStatusEl.classList.toggle('danger', mode === 'danger');
}

function notify(message, duration = 1900) {
  clearTimeout(toastTimer);
  toastEl.textContent = message;
  toastEl.classList.add('show');
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}

function boardNotify(message, duration = 1500) {
  clearTimeout(boardToastTimer);
  boardToastEl.textContent = message;
  boardToastEl.classList.add('show');
  boardToastTimer = setTimeout(() => boardToastEl.classList.remove('show'), duration);
}

function scorePopup(points) {
  const delta = $('#scoreDelta');
  delta.textContent = `+${format(points)}`;
  delta.classList.remove('show');
  void delta.offsetWidth;
  delta.classList.add('show');
  scoreEl.classList.remove('bump');
  void scoreEl.offsetWidth;
  scoreEl.classList.add('bump');
}

function updateHUD() {
  if (score > bestScore) {
    bestScore = score;
    writeNumber('raisaliky-best', bestScore);
  }
  scoreEl.textContent = format(score);
  movesEl.textContent = String(moves);
  comboEl.textContent = `×${Math.max(1, combo)}`;
  starCountEl.textContent = String(stars);
  $('#bestScore').textContent = format(bestScore);
  $('#sectorLabel').textContent = String(level).padStart(2, '0');
  const config = levelConfig(level);
  $('#levelName').textContent = config.name;
  $('#goalText').textContent = `${format(score)} / ${format(target)}`;
  $('#goalHint').textContent = `Набери ${format(target)} очков за ${config.moves} хода`;
  const progress = Math.min(100, target > 0 ? (score / target) * 100 : 0);
  $('#progressBar').style.width = `${progress}%`;
  $('#progressTrack').setAttribute('aria-valuemax', String(target));
  $('#progressTrack').setAttribute('aria-valuenow', String(Math.min(score, target)));
  $('#comboOrbValue').textContent = `×${Math.max(1, combo)}`;
  $('#comboOrb').classList.toggle('hot', combo > 1);
  $('#comboTitle').textContent = combo >= 4 ? 'НЕОНОВЫЙ ПОТОК' : combo >= 2 ? 'Синергия усиливается' : 'Вход в синергию';
  $('#comboMessage').textContent = combo >= 4
    ? 'Невероятная цепочка! Каждый каскад добавляет +50% к базовым очкам.'
    : combo >= 2 ? `Текущая цепочка даёт ×${(1 + (combo - 1) * 0.5).toFixed(1)} к очкам. Продолжай!`
      : 'Каскады увеличивают множитель очков. Строй цепочки!';
  [...$('#comboPips').children].forEach((pip, index) => pip.classList.toggle('active', index < Math.min(5, combo)));
  starButton.classList.toggle('active', starArmed);
  starButton.classList.toggle('empty', stars <= 0);
  starButton.setAttribute('aria-pressed', String(starArmed));
  starButton.disabled = busy || gameOver;
  hintButton.disabled = busy || gameOver;
  shuffleButton.disabled = busy || gameOver || moves <= 0;
  rewindButton.disabled = busy || !history;
  newGameButton.disabled = busy && !gameOver;
  $('#rewindState').textContent = history ? '1 шаг' : 'недоступен';
}

function setBusy(value, label = '') {
  busy = value;
  if (label) setStatus(label, value ? 'busy' : '');
  updateHUD();
}

function setSelected(position) {
  selected = position ? { r: position.r, c: position.c } : null;
  const tile = selected ? tileAt(selected) : null;
  scene?.setSelected(tile?.id || null);
}

function clearHint() {
  clearTimeout(hintTimer);
  hintTimer = null;
  scene?.setHint([]);
}

function setStarArmed(value) {
  starArmed = value;
  scene?.setArmed(value);
  if (value) setSelected(null);
  updateHUD();
}

async function resolveBoard(initialMatches, options = {}) {
  let matches = initialMatches;
  let forcedSpecialIds = new Set(options.forcedSpecialIds || []);
  let extraClearIds = new Set(options.extraClearIds || []);
  const allowCreation = options.allowCreation !== false;
  const awardStars = options.awardStars !== false;
  const scoreMultiplier = options.scoreMultiplier || 1;
  const preferredPositions = options.swapPositions || [];
  let chain = 0;
  let totalCleared = 0;

  while ((matches.length || forcedSpecialIds.size || extraClearIds.size) && chain < 24) {
    chain++;
    combo = chain;
    lastChain = chain;
    bestCombo = Math.max(bestCombo, chain);
    setStatus(chain > 1 ? `КАСКАД ×${chain}` : 'СИНЕРГИЯ АКТИВНА', 'busy');
    updateHUD();

    const matched = new Map();
    for (const group of matches) {
      for (const p of group.positions) {
        const tile = tileAt(p);
        if (tile) matched.set(keyOf(p), tile);
      }
    }
    const clearMap = new Map(matched);
    const effectMap = new Map();
    const effects = [];
    const queue = [...forcedSpecialIds];

    // Extra clears are used by the star power. They can detonate specials too.
    for (const id of extraClearIds) {
      const location = locate(id);
      if (!location) continue;
      clearMap.set(keyOf(location), location.tile);
      if (location.tile.special && location.tile.special !== 'star') queue.push(id);
    }
    for (const tile of matched.values()) {
      if (tile.special && tile.special !== 'star') queue.push(tile.id);
    }

    // Breadth-first detonation lets one special trigger another special.
    const processed = new Set();
    while (queue.length) {
      const id = queue.shift();
      if (processed.has(id)) continue;
      processed.add(id);
      const location = locate(id);
      if (!location) continue;
      const tile = location.tile;
      if (!tile.special || tile.special === 'star') continue;
      const kind = tile.special;
      const meta = SPECIAL_META[kind];
      const affected = effectPositions(location, kind);
      effects.push({ kind, position: { r: location.r, c: location.c }, color: meta.color });
      for (const p of affected) {
        const affectedTile = tileAt(p);
        if (!affectedTile) continue;
        effectMap.set(keyOf(p), affectedTile);
        clearMap.set(keyOf(p), affectedTile);
        if (affectedTile.special && affectedTile.special !== 'star' && !processed.has(affectedTile.id)) queue.push(affectedTile.id);
      }
    }

    // A 4+ match leaves one upgraded token instead of deleting the whole run.
    const creations = new Map();
    if (allowCreation) {
      for (const group of matches) {
        if (group.length < 4) continue;
        const preferred = chain === 1
          ? preferredPositions.filter((p) => group.positions.some((gp) => gp.r === p.r && gp.c === p.c))
          : [];
        const ordered = [...preferred, ...group.positions];
        const chosen = ordered
          .map((p) => ({ p, tile: tileAt(p) }))
          .find(({ p, tile }) => tile
            && matched.get(keyOf(p)) === tile
            && !tile.special
            && !effectMap.has(keyOf(p))
            && !extraClearIds.has(tile.id));
        if (!chosen) continue;
        const special = group.length >= 5 ? 'bomb' : (group.orientation === 'row' ? 'row' : 'col');
        const key = keyOf(chosen.p);
        const previous = creations.get(key);
        if (!previous || special === 'bomb') creations.set(key, { ...chosen, special });
      }
    }
    for (const key of creations.keys()) clearMap.delete(key);

    const clearTiles = [...new Map(clearMap.values().map((tile) => [tile.id, tile])).values()];
    let earnedStars = 0;
    if (awardStars) {
      for (const group of matches) {
        if (group.length === 4) earnedStars++;
        else if (group.length >= 5) earnedStars += 2;
      }
    }
    const collectedStars = clearTiles.filter((tile) => tile.special === 'star').length;
    const chainMultiplier = 1 + (chain - 1) * 0.5;
    const points = Math.round(clearTiles.length * SCORE_PER_TILE * scoreMultiplier * chainMultiplier);
    let textPosition = { r: Math.floor(SIZE / 2), c: Math.floor(SIZE / 2) };
    if (clearTiles.length) {
      const firstLocation = locate(clearTiles[0].id);
      if (firstLocation) textPosition = { r: firstLocation.r, c: firstLocation.c };
    }

    for (const creation of creations.values()) {
      creation.tile.special = creation.special;
      const visual = scene.visuals.get(creation.tile.id);
      if (visual) scene.updateVisual(visual, creation.tile);
    }

    sound.play(effects.length ? 'special' : 'match', chain);
    await Promise.all([
      scene.animateEffects(effects),
      scene.animateClear(clearTiles),
    ]);

    for (const tile of clearTiles) {
      const location = locate(tile.id);
      if (location) grid[location.r][location.c] = null;
    }
    score += points;
    stars += earnedStars + collectedStars;
    totalCleared += clearTiles.length;
    if (points > 0) {
      scene.floatText(`+${format(points)}`, textPosition, chain > 1 ? '#62f5d2' : '#f3f5ff');
      scorePopup(points);
    }
    if (earnedStars > 0) {
      sound.play('star');
      boardNotify(`★ +${earnedStars} ${earnedStars === 1 ? 'ЗВЕЗДА' : 'ЗВЕЗДЫ'} · матч из ${Math.max(...matches.map((group) => group.length))}`);
    } else if (effects.length) {
      boardNotify(`${effects.length > 1 ? 'ЦЕПЬ СПЕЦПЛИТОК' : SPECIAL_META[effects[0].kind].name.toUpperCase()}`);
    } else if (chain > 1) {
      boardNotify(`КАСКАД ×${chain} · МНОЖИТЕЛЬ ${(chainMultiplier).toFixed(1)}`);
    }
    updateHUD();

    collapseAndRefill();
    await scene.syncGrid(grid, { duration: chain === 1 ? 370 : 310 });
    matches = findMatches();
    forcedSpecialIds = new Set();
    extraClearIds = new Set();
  }

  if (chain >= 24) {
    boardNotify('Стабилизируем поле...');
    shuffleGrid();
    await scene.syncGrid(grid, { duration: 420, shuffle: true });
  }
  combo = Math.max(1, lastChain);
  updateHUD();
  return { chain: lastChain, totalCleared };
}

async function finishTurn() {
  if (score >= target) {
    endGame(true);
    return;
  }
  if (moves <= 0) {
    endGame(false);
    return;
  }
  if (!findValidMoves().length) {
    boardNotify('НЕТ ХОДОВ · АВТОМАТИЧЕСКОЕ ПЕРЕМЕШИВАНИЕ', 2200);
    sound.play('shuffle');
    shuffleGrid();
    await scene.syncGrid(grid, { duration: 480, shuffle: true });
  }
}

async function attemptSwap(a, b) {
  if (busy || gameOver || !neighbors(a, b)) return;
  const tileA = tileAt(a);
  const tileB = tileAt(b);
  if (!tileA || !tileB) return;
  if (starArmed) {
    if (tileA.special !== 'star') await useStarOnType(tileA.type);
    return;
  }
  if (tileA.special === 'star' || tileB.special === 'star') {
    await collectStar(tileA.special === 'star' ? a : b);
    return;
  }

  const before = captureSnapshot();
  const forcedSpecialIds = [tileA, tileB]
    .filter((tile) => tile.special && tile.special !== 'star')
    .map((tile) => tile.id);
  setBusy(true, 'ОБМЕН ПЛИТОК');
  clearHint();
  setSelected(null);
  combo = 1;
  lastChain = 1;
  sound.play('swap');

  try {
    swapPositions(a, b);
    await scene.syncGrid(grid, { duration: 190 });
    let matches = findMatches();
    if (!matches.length && !forcedSpecialIds.length) {
      swapPositions(a, b);
      await scene.syncGrid(grid, { duration: 190 });
      scene.shake(0.1);
      sound.play('invalid');
      setStatus('НЕТ МАТЧА · ХОД СОХРАНЁН', 'danger');
      boardNotify('Такой обмен не даёт матч · ход не потрачен');
      return;
    }

    history = before;
    moves = Math.max(0, moves - 1);
    updateHUD();
    await resolveBoard(matches, {
      forcedSpecialIds,
      swapPositions: [a, b],
      awardStars: true,
      allowCreation: true,
    });
    await finishTurn();
  } catch (error) {
    console.error('Swap resolution failed', error);
    notify('Движок восстановил поле. Попробуй ещё раз.');
  } finally {
    busy = false;
    if (!gameOver) setStatus('ВЫБЕРИ ПЛИТКУ');
    updateHUD();
  }
}

async function collectStar(position) {
  if (busy || gameOver) return;
  const tile = tileAt(position);
  if (!tile || tile.special !== 'star') return;
  const before = captureSnapshot();
  setBusy(true, 'СБОР ЗВЕЗДЫ');
  clearHint();
  setSelected(null);
  setStarArmed(false);
  history = before;
  stars++;
  grid[position.r][position.c] = null;
  sound.play('star');
  boardNotify('★ ЗВЕЗДА ДОБАВЛЕНА В ИНВЕНТАРЬ');
  updateHUD();
  try {
    await scene.animateClear([tile]);
    collapseAndRefill();
    await scene.syncGrid(grid, { duration: 360 });
    await resolveBoard(findMatches(), { awardStars: false, allowCreation: true });
    await finishTurn();
  } catch (error) {
    console.error('Star collection failed', error);
  } finally {
    busy = false;
    if (!gameOver) setStatus('ВЫБЕРИ ПЛИТКУ');
    updateHUD();
  }
}

async function useStarOnType(type) {
  if (busy || gameOver) return;
  if (stars <= 0) {
    notify('Нет звёзд — собери матч из 4 или подбери звезду на поле');
    return;
  }
  const ids = allTiles()
    .filter((tile) => tile.type === type && tile.special !== 'star')
    .map((tile) => tile.id);
  if (!ids.length) {
    notify('На поле нет подходящих плиток');
    return;
  }
  const before = captureSnapshot();
  setBusy(true, 'ЗВЁЗДНЫЙ УДАР');
  clearHint();
  setSelected(null);
  setStarArmed(false);
  history = before;
  stars--;
  combo = 1;
  lastChain = 1;
  sound.play('special');
  boardNotify(`ЗВЁЗДНЫЙ УДАР · ТИП ${type} · ×2 ОЧКА`);
  updateHUD();
  try {
    await resolveBoard([], {
      extraClearIds: ids,
      awardStars: false,
      allowCreation: false,
      scoreMultiplier: 2,
    });
    await finishTurn();
  } catch (error) {
    console.error('Star power failed', error);
  } finally {
    busy = false;
    if (!gameOver) setStatus('ВЫБЕРИ ПЛИТКУ');
    updateHUD();
  }
}

async function rewind() {
  if (busy || !history) {
    if (!history) notify('Пока нечего откатывать');
    return;
  }
  const snapshot = history;
  history = null;
  setBusy(true, 'ВОЗВРАТ К ПРЕДЫДУЩЕМУ ХОДУ');
  gameOver = false;
  resultModal.classList.add('hidden');
  clearHint();
  setSelected(null);
  setStarArmed(false);
  grid = snapshot.grid;
  score = snapshot.score;
  moves = snapshot.moves;
  stars = snapshot.stars;
  level = snapshot.level;
  target = snapshot.target;
  bestCombo = snapshot.bestCombo;
  nextId = snapshot.nextId;
  combo = 1;
  lastChain = 1;
  sound.play('rewind');
  try {
    await scene.syncGrid(grid, { duration: 430, shuffle: true });
    boardNotify('↶ СОСТОЯНИЕ ВОССТАНОВЛЕНО');
  } catch (error) {
    console.error('Rewind failed', error);
  } finally {
    busy = false;
    setStatus('ВЫБЕРИ ПЛИТКУ');
    updateHUD();
  }
}

async function manualShuffle() {
  if (busy || gameOver || moves <= 0) return;
  const before = captureSnapshot();
  setBusy(true, 'ПЕРЕМЕШИВАНИЕ ПОЛЯ');
  clearHint();
  setSelected(null);
  history = before;
  moves--;
  combo = 1;
  lastChain = 1;
  sound.play('shuffle');
  updateHUD();
  try {
    shuffleGrid();
    await scene.syncGrid(grid, { duration: 500, shuffle: true });
    await finishTurn();
  } catch (error) {
    console.error('Shuffle failed', error);
  } finally {
    busy = false;
    if (!gameOver) setStatus('ВЫБЕРИ ПЛИТКУ');
    updateHUD();
  }
}

function showHint() {
  if (busy || gameOver) return;
  clearHint();
  const valid = findValidMoves();
  if (!valid.length) {
    notify('Доступных обменов нет — перемешай поле');
    return;
  }
  const move = randomItem(valid);
  const ids = [tileAt(move.a)?.id, tileAt(move.b)?.id].filter(Boolean);
  scene.setHint(ids);
  setSelected(null);
  setStatus('ПОДСКАЗКА · ПОПРОБУЙ ЭТУ ПАРУ');
  sound.play('select');
  hintTimer = setTimeout(() => {
    scene.setHint([]);
    hintTimer = null;
    if (!busy && !gameOver) setStatus('ВЫБЕРИ ПЛИТКУ');
  }, 2200);
}

function endGame(won) {
  gameOver = true;
  busy = false;
  setStarArmed(false);
  clearHint();
  setSelected(null);
  sound.play(won ? 'win' : 'lose');
  $('#resultIcon').textContent = won ? '✦' : '↻';
  $('#resultIcon').style.color = won ? 'var(--cyan)' : 'var(--danger)';
  $('#resultEyebrow').textContent = won ? 'СЕКТОР ПРОЙДЕН' : 'ЛИМИТ ХОДОВ ИСЧЕРПАН';
  $('#resultEyebrow').style.color = won ? 'var(--cyan)' : 'var(--danger)';
  $('#resultTitle').textContent = won ? 'Отличная работа!' : 'Почти получилось!';
  $('#resultMessage').textContent = won
    ? `Ты набрал ${format(score)} очков и открыл следующий сектор. Команда становится сильнее!`
    : `Цель сектора — ${format(target)} очков. Используй каскады и спецплитки, чтобы набрать нужный темп.`;
  $('#resultScore').textContent = format(score);
  $('#resultCombo').textContent = `×${bestCombo}`;
  resultPrimaryAction = won ? 'next' : 'restart';
  resultSecondaryAction = !won && history ? 'rewind' : 'new';
  $('#resultPrimary').innerHTML = won ? 'Следующий сектор <b>↗</b>' : 'Попробовать снова <b>↗</b>';
  $('#resultSecondary').textContent = resultSecondaryAction === 'rewind' ? 'Отмотать последний ход' : 'Начать с первого сектора';
  resultModal.classList.remove('hidden');
  setStatus(won ? 'СЕКТОР ПРОЙДЕН' : 'МИССИЯ ЗАВЕРШЕНА', won ? '' : 'danger');
  updateHUD();
}

async function resetBoard({ advance = false, resetLevel = false } = {}) {
  if (busy && !gameOver) return;
  busy = true;
  gameOver = false;
  resultModal.classList.add('hidden');
  clearHint();
  setSelected(null);
  setStarArmed(false);
  if (resetLevel) level = 1;
  else if (advance) level++;
  const config = levelConfig(level);
  target = config.target;
  moves = config.moves;
  score = 0;
  stars = 0;
  history = null;
  combo = 1;
  lastChain = 1;
  bestCombo = 1;
  nextId = 1;
  grid = generateGrid();
  scene.clearVisuals();
  $('#tipText').textContent = randomItem(TIPS);
  setStatus('ИНИЦИАЛИЗАЦИЯ ПОЛЯ', 'busy');
  updateHUD();
  try {
    await scene.syncGrid(grid, { duration: 620, initial: true });
    setStatus('ВЫБЕРИ ПЛИТКУ');
    boardNotify(`СЕКТОР ${String(level).padStart(2, '0')} · ${config.name.toUpperCase()}`, 2200);
  } catch (error) {
    console.error('Board initialization failed', error);
    notify('Не удалось инициализировать поле');
  } finally {
    busy = false;
    updateHUD();
  }
}

function handleTileClick(position) {
  if (busy || gameOver) return;
  const tile = tileAt(position);
  if (!tile) return;
  sound.ensure();
  clearHint();
  if (starArmed) {
    if (tile.special === 'star') {
      notify('Выбери обычную плитку для звёздного удара');
      return;
    }
    useStarOnType(tile.type);
    return;
  }
  if (tile.special === 'star') {
    collectStar(position);
    return;
  }
  if (!selected) {
    setSelected(position);
    sound.play('select');
    setStatus('ВЫБЕРИ СОСЕДНЮЮ ПЛИТКУ');
    return;
  }
  if (selected.r === position.r && selected.c === position.c) {
    setSelected(null);
    setStatus('ВЫБЕРИ ПЛИТКУ');
    return;
  }
  if (neighbors(selected, position)) {
    const first = selected;
    setSelected(null);
    attemptSwap(first, position);
  } else {
    setSelected(position);
    sound.play('select');
    setStatus('ВЫБЕРИ СОСЕДНЮЮ ПЛИТКУ');
  }
}

function buildLegend() {
  $('#legend').innerHTML = TYPES.map((type) => {
    const meta = TYPE_META[type];
    return `<div class="legend-item" style="--item-color:${meta.css}" title="${meta.name} · ${meta.role}">
      <img src="${textureUrls[type]}" alt="${meta.name}" />
      <span><b>${meta.name}</b><small>${meta.role}</small></span><i></i>
    </div>`;
  }).join('');
}

function updateSoundButton() {
  const button = $('#soundToggle');
  button.classList.toggle('muted', !sound.enabled);
  button.setAttribute('aria-label', sound.enabled ? 'Выключить звук' : 'Включить звук');
}

function bindUI() {
  scene.onTileClick = handleTileClick;
  scene.onSwap = attemptSwap;
  scene.onPointerDown = () => sound.ensure();
  scene.onInteract = () => sound.ensure();
  scene.onFps = (fps) => {
    const label = $('.sync-note b');
    if (label) label.textContent = `${Math.min(99, fps)} FPS`;
  };

  newGameButton.addEventListener('click', () => { sound.ensure(); resetBoard({ resetLevel: true }); });
  rewindButton.addEventListener('click', rewind);
  shuffleButton.addEventListener('click', manualShuffle);
  hintButton.addEventListener('click', showHint);
  starButton.addEventListener('click', () => {
    sound.ensure();
    if (busy || gameOver) return;
    if (starArmed) {
      setStarArmed(false);
      setStatus('ВЫБЕРИ ПЛИТКУ');
      return;
    }
    if (stars <= 0) {
      notify('Нет звёзд — сделай матч из 4+ или подбери ★ на поле');
      return;
    }
    setStarArmed(true);
    setStatus('ЗВЁЗДНЫЙ УДАР · ВЫБЕРИ ТИП', 'busy');
    boardNotify('Выбери любую плитку · будут удалены все её типа');
    sound.play('star');
  });
  $('#soundToggle').addEventListener('click', () => {
    sound.setEnabled(!sound.enabled);
    updateSoundButton();
    if (sound.enabled) sound.play('select');
  });
  $('#helpButton').addEventListener('click', () => helpModal.classList.remove('hidden'));
  document.querySelectorAll('[data-close]').forEach((button) => {
    button.addEventListener('click', () => $( `#${button.dataset.close}` ).classList.add('hidden'));
  });
  [helpModal, resultModal].forEach((modal) => modal.addEventListener('click', (event) => {
    if (event.target === modal && modal === helpModal) modal.classList.add('hidden');
  }));
  $('#resultPrimary').addEventListener('click', () => {
    if (resultPrimaryAction === 'next') resetBoard({ advance: true });
    else resetBoard();
  });
  $('#resultSecondary').addEventListener('click', () => {
    if (resultSecondaryAction === 'rewind') rewind();
    else resetBoard({ resetLevel: true });
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      helpModal.classList.add('hidden');
      if (starArmed) setStarArmed(false);
      setSelected(null);
      if (!busy && !gameOver) setStatus('ВЫБЕРИ ПЛИТКУ');
      return;
    }
    if (!helpModal.classList.contains('hidden') || !resultModal.classList.contains('hidden')) return;
    const key = event.key.toLowerCase();
    if (key === 'h') { event.preventDefault(); showHint(); }
    if (key === 'r') { event.preventDefault(); rewind(); }
    if (key === 'm') { event.preventDefault(); sound.setEnabled(!sound.enabled); updateSoundButton(); }
    if (key === 'n') { event.preventDefault(); resetBoard({ resetLevel: true }); }
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      event.preventDefault();
      if (busy || gameOver) return;
      const current = selected || { r: Math.floor(SIZE / 2), c: Math.floor(SIZE / 2) };
      const delta = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[key];
      const next = { r: Math.max(0, Math.min(SIZE - 1, current.r + delta[0])), c: Math.max(0, Math.min(SIZE - 1, current.c + delta[1])) };
      setSelected(next);
      sound.play('select');
    }
    if ((key === 'enter' || key === ' ') && selected && !busy && !gameOver) {
      event.preventDefault();
      const first = selected;
      const next = { r: first.r, c: Math.min(SIZE - 1, first.c + 1) };
      if (next.c === first.c) next.c = Math.max(0, first.c - 1);
      setSelected(null);
      attemptSwap(first, next);
    }
  });
}

async function boot() {
  buildLegend();
  updateSoundButton();
  updateHUD();
  try {
    scene = new BoardScene(boardEl, { size: SIZE });
    bindUI();
    await scene.init(textureUrls);
    loadingEl.classList.add('done');
    busy = false;
    await resetBoard({ resetLevel: true });
  } catch (error) {
    console.error('Could not start Raisaliky 3D', error);
    loadingEl.classList.remove('done');
    loadingEl.innerHTML = '<div class="loader-paw">!</div><strong>WEBGL НЕДОСТУПЕН</strong><span>Обнови браузер или включи аппаратное ускорение.</span>';
  }
}

boot();
