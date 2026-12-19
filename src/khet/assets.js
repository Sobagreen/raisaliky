import mantisPreview from '../../jungle_chess_output/mantis_king_preview.png';
import badgerPreview from '../../jungle_chess_output/honeybadger_mirror_preview.png';
import butterflyPreview from '../../jungle_chess_output/butterfly_mirror_wings_preview.png';
import turtlePreview from '../../jungle_chess_output/turtle_cracked_belly_preview.png';
import mantisBlend from '../../jungle_chess_output/mantis_king.blend?url';
import badgerBlend from '../../jungle_chess_output/honeybadger_mirror.blend?url';
import butterflyBlend from '../../jungle_chess_output/butterfly_mirror_wings.blend?url';
import turtleBlend from '../../jungle_chess_output/turtle_cracked_belly.blend?url';
import generatorUrl from '../../blender_jungle_chess.py?url';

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

export function heroImage(hero) {
  return HERO_ASSETS[hero]?.preview || HERO_ASSETS.butterfly.preview;
}

export function heroPosition(hero) {
  return HERO_ASSETS[hero]?.position || 'center';
}
