export const SIZE = 8;
export const TYPES = [1, 2, 3, 4, 5, 6];
export const SCORE_PER_TILE = 20;
export const STAR_REFILL_CHANCE = 0.028;
export const BASE_MOVES = 24;
export const BASE_TARGET = 1200;

export const TYPE_META = {
  1: { name: 'Непоседа', role: 'ENERGY', color: 0x62a8ff, css: '#62a8ff' },
  2: { name: 'Мечтатель', role: 'FOCUS', color: 0x62f5d2, css: '#62f5d2' },
  3: { name: 'Ворчун', role: 'POWER', color: 0xffbd66, css: '#ffbd66' },
  4: { name: 'Хохотун', role: 'JOY', color: 0xff7b9f, css: '#ff7b9f' },
  5: { name: 'Удивление', role: 'WONDER', color: 0xae8cff, css: '#ae8cff' },
  6: { name: 'Мудрец', role: 'WISDOM', color: 0x62d9ff, css: '#62d9ff' },
};

export const SPECIAL_META = {
  row: { name: 'Горизонтальный лазер', symbol: '↔', color: 0x62f5d2, css: '#62f5d2' },
  col: { name: 'Вертикальный лазер', symbol: '↕', color: 0x62d9ff, css: '#62d9ff' },
  bomb: { name: 'Неоновая бомба', symbol: '✦', color: 0xae8cff, css: '#ae8cff' },
  star: { name: 'Звезда', symbol: '★', color: 0xffd36a, css: '#ffd36a' },
};

export const LEVEL_NAMES = [
  'Неоновый приют',
  'Квантовый двор',
  'Орбита добрых лап',
  'Кристальный парк',
  'Ядро синергии',
];

export function levelConfig(level) {
  return {
    name: LEVEL_NAMES[(level - 1) % LEVEL_NAMES.length],
    target: BASE_TARGET + (level - 1) * 650,
    moves: BASE_MOVES + Math.min(6, Math.floor((level - 1) / 2)),
  };
}
