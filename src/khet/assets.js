import mantisPreview from '../../jungle_chess_output/mantis_king_preview.png';
import badgerPreview from '../../jungle_chess_output/honeybadger_mirror_preview.png';
import butterflyPreview from '../../jungle_chess_output/butterfly_mirror_wings_preview.png';
import turtlePreview from '../../jungle_chess_output/turtle_cracked_belly_preview.png';
import mantisBlend from '../../jungle_chess_output/mantis_king.blend?url';
import badgerBlend from '../../jungle_chess_output/honeybadger_mirror.blend?url';
import butterflyBlend from '../../jungle_chess_output/butterfly_mirror_wings.blend?url';
import turtleBlend from '../../jungle_chess_output/turtle_cracked_belly.blend?url';
import generatorUrl from '../../blender_jungle_chess.py?url';
import { CLASS_META } from './classes.js';

export const HERO_ASSETS = {
  mantis: {
    name: 'Богомол',
    role: 'Фараон · класс пробивного луча',
    preview: mantisPreview,
    blend: mantisBlend,
    position: 'center 36%',
  },
  badger: {
    name: 'Медоед',
    role: 'Скарабей · класс одноразового зеркала',
    preview: badgerPreview,
    blend: badgerBlend,
    position: 'center 42%',
  },
  butterfly: {
    name: 'Бабочка',
    role: 'Пирамида · класс полёта',
    preview: butterflyPreview,
    blend: butterflyBlend,
    position: 'center 40%',
  },
  turtle: {
    name: 'Черепаха',
    role: 'Анубис · щит и трещины на панцире',
    preview: turtlePreview,
    blend: turtleBlend,
    position: 'center 43%',
  },
};

export const GENERATOR_URL = generatorUrl;

// The seven additional classes intentionally reuse the existing renders as
// clearly labelled, colour-coded test models. No fake extra .blend downloads
// are introduced; the asset vault still contains the four real native scenes.
export const CLASS_VISUALS = {
  mantis: { hero: 'mantis', hue: 0 },
  badger: { hero: 'badger', hue: 0 },
  butterfly: { hero: 'butterfly', hue: 0 },
  owl: { hero: 'turtle', hue: 165 },
  scorpion: { hero: 'mantis', hue: 285 },
  crocodile: { hero: 'turtle', hue: 75 },
  fox: { hero: 'badger', hue: 135 },
  rhino: { hero: 'mantis', hue: 325 },
  elephant: { hero: 'badger', hue: 215 },
  phoenix: { hero: 'butterfly', hue: 65 },
};

export function classVisual(classId) {
  const visual = CLASS_VISUALS[classId] || CLASS_VISUALS.mantis;
  const hero = HERO_ASSETS[visual.hero];
  return {
    ...hero,
    hue: visual.hue,
    color: CLASS_META[classId]?.color || '#b7f36b',
    testModel: Boolean(CLASS_META[classId]?.testModel),
  };
}

export function heroImage(hero) {
  return HERO_ASSETS[hero]?.preview || HERO_ASSETS.butterfly.preview;
}

export function heroPosition(hero) {
  return HERO_ASSETS[hero]?.position || 'center';
}
