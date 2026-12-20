import mantisPreview from '../../jungle_chess_output/mantis_king_preview.png';
import badgerPreview from '../../jungle_chess_output/honeybadger_mirror_preview.png';
import butterflyPreview from '../../jungle_chess_output/butterfly_mirror_wings_preview.png';
import turtlePreview from '../../jungle_chess_output/turtle_cracked_belly_preview.png';
import owlPreview from '../../jungle_chess_output/owl_nightwing_preview.png';
import scorpionPreview from '../../jungle_chess_output/scorpion_cinder_tail_preview.png';
import crocodilePreview from '../../jungle_chess_output/crocodile_jade_guard_preview.png';
import foxPreview from '../../jungle_chess_output/fox_ember_step_preview.png';
import rhinoPreview from '../../jungle_chess_output/rhino_iron_horn_preview.png';
import elephantPreview from '../../jungle_chess_output/elephant_moss_trunk_preview.png';
import phoenixPreview from '../../jungle_chess_output/phoenix_sunplume_preview.png';
import mantisBlend from '../../jungle_chess_output/mantis_king.blend?url';
import badgerBlend from '../../jungle_chess_output/honeybadger_mirror.blend?url';
import butterflyBlend from '../../jungle_chess_output/butterfly_mirror_wings.blend?url';
import turtleBlend from '../../jungle_chess_output/turtle_cracked_belly.blend?url';
import owlBlend from '../../jungle_chess_output/owl_nightwing.blend?url';
import scorpionBlend from '../../jungle_chess_output/scorpion_cinder_tail.blend?url';
import crocodileBlend from '../../jungle_chess_output/crocodile_jade_guard.blend?url';
import foxBlend from '../../jungle_chess_output/fox_ember_step.blend?url';
import rhinoBlend from '../../jungle_chess_output/rhino_iron_horn.blend?url';
import elephantBlend from '../../jungle_chess_output/elephant_moss_trunk.blend?url';
import phoenixBlend from '../../jungle_chess_output/phoenix_sunplume.blend?url';
import generatorUrl from '../../blender_jungle_chess.py?url';
import classGeneratorUrl from '../../blender_class_heroes.py?url';
import { CLASS_META } from './classes.js';

export const HERO_ASSETS = {
  mantis: { name: 'Богомол', role: 'Фараон · класс пробивного луча', preview: mantisPreview, blend: mantisBlend, position: 'center 36%' },
  badger: { name: 'Медоед', role: 'Скарабей · класс одноразового зеркала', preview: badgerPreview, blend: badgerBlend, position: 'center 42%' },
  butterfly: { name: 'Бабочка', role: 'Пирамида · класс полёта', preview: butterflyPreview, blend: butterflyBlend, position: 'center 40%' },
  turtle: { name: 'Черепаха', role: 'Анубис · щит и трещины на панцире', preview: turtlePreview, blend: turtleBlend, position: 'center 43%' },
  owl: { name: 'Сова', role: 'Главный герой · ночной разворот на 180°', preview: owlPreview, blend: owlBlend, position: 'center 42%' },
  scorpion: { name: 'Скорпион', role: 'Главный герой · парализующее жало', preview: scorpionPreview, blend: scorpionBlend, position: 'center 45%' },
  crocodile: { name: 'Крокодил', role: 'Главный герой · щит фараона', preview: crocodilePreview, blend: crocodileBlend, position: 'center 48%' },
  fox: { name: 'Лиса', role: 'Главный герой · стремительный разворот', preview: foxPreview, blend: foxBlend, position: 'center 44%' },
  rhino: { name: 'Носорог', role: 'Главный герой · таранный захват', preview: rhinoPreview, blend: rhinoBlend, position: 'center 44%' },
  elephant: { name: 'Слон', role: 'Главный герой · силовой толчок', preview: elephantPreview, blend: elephantBlend, position: 'center 44%' },
  phoenix: { name: 'Феникс', role: 'Главный герой · последнее возрождение', preview: phoenixPreview, blend: phoenixBlend, position: 'center 40%' },
};

export const GENERATOR_URL = generatorUrl;
export const CLASS_GENERATOR_URL = classGeneratorUrl;

// Every class has its own native scene and render. No hue-shifted substitute
// is presented as a new animal model.
export const CLASS_VISUALS = Object.fromEntries(Object.keys(HERO_ASSETS).map((hero) => [hero, { hero, hue: 0 }]));

export function classVisual(classId) {
  const visual = CLASS_VISUALS[classId] || CLASS_VISUALS.mantis;
  const hero = HERO_ASSETS[visual.hero];
  return {
    ...hero,
    hue: 0,
    color: CLASS_META[classId]?.color || '#b7f36b',
    testModel: false,
  };
}

export function heroImage(hero) {
  return HERO_ASSETS[hero]?.preview || HERO_ASSETS.butterfly.preview;
}

export function heroPosition(hero) {
  return HERO_ASSETS[hero]?.position || 'center';
}
