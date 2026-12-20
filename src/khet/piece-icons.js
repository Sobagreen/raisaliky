import {
  DIRECTIONS,
  oppositeDir,
  pyramidReflect,
} from './engine.js';

const ROTATION = { N: 0, E: 90, S: 180, W: 270 };
const SIDE_PATH = {
  N: 'M18 13 H46',
  E: 'M51 18 V46',
  S: 'M46 51 H18',
  W: 'M13 46 V18',
};
const TYPE_NAMES = {
  pharaoh: 'Фараон',
  anubis: 'Анубис',
  pyramid: 'Пирамида',
  scarab: 'Скарабей',
  sphinx: 'Сфинкс',
  echo: 'Эхо-зеркало',
};

function shiftDir(dir, steps) {
  return DIRECTIONS[(DIRECTIONS.indexOf(dir) + steps + 4) % 4];
}

/**
 * Return the optical faces in board coordinates. This is derived from the
 * same reflection tables as the engine, rather than from a decorative angle.
 * `frontal` is the Anubis absorbing face; `emitter` is the Sphinx beam face.
 */
export function opticalProfile(piece) {
  const { type, dir } = piece;
  if (type === 'pyramid') {
    const reflecting = DIRECTIONS.filter((side) => pyramidReflect(dir, oppositeDir(side)));
    return {
      reflecting,
      vulnerable: DIRECTIONS.filter((side) => !reflecting.includes(side)),
      frontal: null,
      absorbing: [],
      emitter: null,
      doubleSided: false,
      temporary: false,
    };
  }
  if (type === 'scarab' || type === 'echo') {
    return {
      reflecting: [...DIRECTIONS],
      vulnerable: [],
      frontal: null,
      absorbing: [],
      emitter: null,
      doubleSided: true,
      temporary: type === 'echo',
    };
  }
  if (type === 'anubis') {
    return {
      reflecting: [],
      vulnerable: DIRECTIONS.filter((side) => side !== dir),
      frontal: dir,
      absorbing: [dir],
      emitter: null,
      doubleSided: false,
      temporary: false,
    };
  }
  return {
    reflecting: [],
    vulnerable: [],
    frontal: null,
    absorbing: [],
    emitter: type === 'sphinx' ? dir : null,
    doubleSided: false,
    temporary: false,
  };
}

function facetMarkup(piece, profile) {
  if (!['pyramid', 'anubis'].includes(piece.type)) return '';
  const steps = DIRECTIONS.indexOf(piece.dir);
  return DIRECTIONS.map((absoluteSide) => {
    const localSide = shiftDir(absoluteSide, -steps);
    const reflecting = profile.reflecting.includes(absoluteSide);
    const absorbing = profile.absorbing.includes(absoluteSide);
    const vulnerable = profile.vulnerable.includes(absoluteSide);
    const className = absorbing ? 'optics-absorbing' : reflecting ? 'optics-reflecting' : vulnerable ? 'optics-vulnerable' : 'optics-neutral';
    return `<path class="optics-facet ${className}" data-side="${absoluteSide}" d="${SIDE_PATH[localSide]}"/>`;
  }).join('');
}

function bodyMarkup(piece, profile) {
  const status = piece.shielded ? '<path class="optics-pharaoh-shield" d="M32 3 L55 13 V31 C55 46 45 56 32 61 C19 56 9 46 9 31 V13 Z"/>' : '';
  switch (piece.type) {
    case 'pharaoh':
      return `${status}<path class="optics-body" d="M14 45 L18 20 L27 30 L32 12 L37 30 L46 20 L50 45 Z"/><path class="optics-detail" d="M18 49 H46 M22 54 H42"/><path class="optics-direction" d="M32 3 L27 11 H37 Z"/>`;
    case 'sphinx':
      return '<path class="optics-body" d="M12 47 L32 10 L52 47 L32 39 Z"/><path class="optics-emitter" d="M32 35 V5 M25 13 L32 5 L39 13"/><circle class="optics-core" cx="32" cy="35" r="4"/>';
    case 'anubis':
      return '<path class="optics-body" d="M32 7 L54 19 V39 L32 57 L10 39 V19 Z"/><path class="optics-frontal" d="M19 18 Q32 4 45 18 L41 25 Q32 16 23 25 Z"/><path class="optics-detail" d="M23 36 L32 44 L41 36"/>';
    case 'pyramid':
      return '<path class="optics-body" d="M32 6 L58 32 L32 58 L6 32 Z"/><path class="optics-mirror" d="M15 15 L49 49"/><path class="optics-mirror-glint" d="M20 15 L49 44"/><circle class="optics-core" cx="32" cy="32" r="3"/>';
    case 'scarab':
    case 'echo':
      return `<path class="optics-body" d="M32 6 L58 32 L32 58 L6 32 Z"/><path class="optics-mirror" d="M13 20 L44 51 M20 13 L51 44"/><path class="optics-mirror-glint" d="M13 44 L44 13 M20 51 L51 20"/><path class="optics-direction" d="M32 2 L27 10 H37 Z M32 62 L27 54 H37 Z"/>${profile.temporary ? '<circle class="optics-one-shot" cx="32" cy="32" r="5"/><path class="optics-one-shot-mark" d="M32 28 V32 L35 34"/>' : '<circle class="optics-core" cx="32" cy="32" r="3"/>'}`;
    default:
      return '<circle class="optics-body" cx="32" cy="32" r="24"/>';
  }
}

/**
 * A small, resolution-independent optical diagram. The group rotates with the
 * piece, while data-* attributes describe absolute board faces for audits.
 * No animal artwork is used here, so the same module is safe in Puzzle Lab.
 */
export function pieceIconSvg(piece, { className = 'piece__optics' } = {}) {
  const profile = opticalProfile(piece);
  const angle = ROTATION[piece.dir] || 0;
  const label = `${TYPE_NAMES[piece.type] || piece.type}, направление ${piece.dir}`;
  const data = [
    `data-piece-type="${piece.type}"`,
    `data-direction="${piece.dir}"`,
    `data-reflecting-sides="${profile.reflecting.join(' ')}"`,
    `data-vulnerable-sides="${profile.vulnerable.join(' ')}"`,
    `data-frontal-side="${profile.frontal || ''}"`,
    `data-absorbing-sides="${profile.absorbing.join(' ')}"`,
    `data-emitter-side="${profile.emitter || ''}"`,
    `data-double-sided="${profile.doubleSided}"`,
    `data-temporary="${profile.temporary}"`,
  ].join(' ');
  return `<svg class="${className}" viewBox="0 0 64 64" ${data} role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg"><g transform="rotate(${angle} 32 32)">${bodyMarkup(piece, profile)}${facetMarkup(piece, profile)}</g></svg>`;
}
