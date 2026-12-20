import test from 'node:test';
import assert from 'node:assert/strict';
import { KhetThreeGame, CLASS_PALETTE } from '../src/khet/three-game.js';
import { opticalProfile } from '../src/khet/piece-icons.js';

const renderer = new KhetThreeGame(null);
const rotate = (side, steps) => ['N', 'E', 'S', 'W'][(['N', 'E', 'S', 'W'].indexOf(side) + steps) % 4];

test('3D mirrors mark the same reflecting and vulnerable faces as engine optics in all rotations', () => {
  for (const type of ['pyramid', 'scarab', 'echo']) {
    const { visual } = renderer.createProceduralPiece({ type, owner: 'silver' }, 'mantis');
    const markers = visual.children.filter((child) => child.name.startsWith('optical-'));
    assert.equal(markers.length, 4, type);
    assert.ok(visual.getObjectByName('mirror-reflective-front'));
    assert.equal(Boolean(visual.getObjectByName('mirror-reflective-back')), type !== 'pyramid');
    assert.equal(Boolean(visual.getObjectByName('mirror-vulnerable-back')), type === 'pyramid');
    for (const [steps, dir] of ['N', 'E', 'S', 'W'].entries()) {
      const profile = opticalProfile({ type, dir });
      for (const marker of markers) {
        const [, localSide, kind] = marker.name.split('-');
        const absolute = rotate(localSide, steps);
        assert.ok(profile[kind].includes(absolute), `${type} ${dir} ${absolute}`);
      }
    }
  }
});

test('class palettes distinguish green Mantis and red Phoenix', () => {
  const channels = (color) => [(color >> 16) & 255, (color >> 8) & 255, color & 255];
  const [mr, mg, mb] = channels(CLASS_PALETTE.mantis);
  const [pr, pg, pb] = channels(CLASS_PALETTE.phoenix);
  assert.ok(mg > mr && mg > mb);
  assert.ok(pr > pg && pr > pb);
  assert.equal(Object.keys(CLASS_PALETTE).length, 10);
});
