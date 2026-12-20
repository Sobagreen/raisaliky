import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const models = ['mantis_king', 'honeybadger_mirror', 'butterfly_mirror_wings', 'turtle_cracked_belly', 'owl_nightwing', 'scorpion_cinder_tail', 'crocodile_jade_guard', 'fox_ember_step', 'rhino_iron_horn', 'elephant_moss_trunk', 'phoenix_sunplume'];

test('all browser hero GLBs contain four nonempty named animation clips', () => {
  for (const name of models) {
    const data = readFileSync(new URL(`../public/models/${name}.glb`, import.meta.url));
    assert.equal(data.toString('ascii', 0, 4), 'glTF', name);
    assert.equal(data.readUInt32LE(4), 2, name);
    assert.equal(data.readUInt32LE(8), data.length, name);
    const jsonLength = data.readUInt32LE(12);
    assert.equal(data.toString('ascii', 16, 20), 'JSON', name);
    const gltf = JSON.parse(data.toString('utf8', 20, 20 + jsonLength));
    assert.ok(gltf.meshes?.length, name);
    assert.equal(gltf.animations?.length, 4, name);
    for (const clip of ['Idle', 'Victory', 'Defeat', 'Special']) {
      assert.ok(gltf.animations.some((animation) => animation.name.includes(clip) && animation.channels.length > 0), `${name}: ${clip}`);
    }
  }
});
