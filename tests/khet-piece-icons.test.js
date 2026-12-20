import test from 'node:test';
import assert from 'node:assert/strict';
import { DIRECTIONS } from '../src/khet/engine.js';
import { opticalProfile, pieceIconSvg } from '../src/khet/piece-icons.js';

const PYRAMID_FACES = {
  // A face is named by where the incoming ray strikes the piece. For example,
  // a ray entering the north face travels south, not north.
  N: { reflecting: ['N', 'E'], vulnerable: ['S', 'W'] },
  E: { reflecting: ['E', 'S'], vulnerable: ['N', 'W'] },
  S: { reflecting: ['S', 'W'], vulnerable: ['N', 'E'] },
  W: { reflecting: ['N', 'W'], vulnerable: ['E', 'S'] },
};

test('pyramid SVG profiles match every explicit engine reflection orientation', () => {
  for (const dir of DIRECTIONS) {
    const profile = opticalProfile({ type: 'pyramid', dir });
    assert.deepEqual(profile.reflecting, PYRAMID_FACES[dir].reflecting, `${dir} reflecting faces`);
    assert.deepEqual(profile.vulnerable, PYRAMID_FACES[dir].vulnerable, `${dir} vulnerable faces`);
    assert.equal(profile.reflecting.length, 2);
    assert.equal(profile.vulnerable.length, 2);
    const svg = pieceIconSvg({ type: 'pyramid', dir });
    assert.match(svg, new RegExp(`data-direction="${dir}"`));
    assert.match(svg, new RegExp(`data-reflecting-sides="${PYRAMID_FACES[dir].reflecting.join(' ')}"`));
    assert.match(svg, new RegExp(`data-vulnerable-sides="${PYRAMID_FACES[dir].vulnerable.join(' ')}"`));
    assert.equal((svg.match(/class="optics-facet /g) || []).length, 4);
  }
});

test('Anubis has exactly one absorbing frontal face and three vulnerable faces', () => {
  for (const dir of DIRECTIONS) {
    const profile = opticalProfile({ type: 'anubis', dir });
    assert.equal(profile.frontal, dir);
    assert.deepEqual(profile.absorbing, [dir]);
    assert.deepEqual(profile.reflecting, []);
    assert.deepEqual(profile.vulnerable, DIRECTIONS.filter((side) => side !== dir));
    const svg = pieceIconSvg({ type: 'anubis', dir });
    assert.match(svg, new RegExp(`data-frontal-side="${dir}"`));
    assert.match(svg, /class="optics-frontal"/);
    assert.equal((svg.match(/optics-absorbing/g) || []).length, 1);
    assert.equal((svg.match(/optics-vulnerable/g) || []).length, 3);
  }
});

test('Scarab and one-shot Echo expose all four reflecting faces', () => {
  for (const type of ['scarab', 'echo']) {
    for (const dir of DIRECTIONS) {
      const profile = opticalProfile({ type, dir });
      assert.deepEqual(profile.reflecting, DIRECTIONS);
      assert.deepEqual(profile.vulnerable, []);
      assert.equal(profile.doubleSided, true);
      assert.equal(profile.temporary, type === 'echo');
      const svg = pieceIconSvg({ type, dir });
      assert.match(svg, /data-reflecting-sides="N E S W"/);
      assert.match(svg, /data-vulnerable-sides=""/);
      assert.equal(svg.includes('optics-one-shot'), type === 'echo');
    }
  }
});

test('Sphinx emitter and Pharaoh shield follow authoritative piece state', () => {
  for (const dir of DIRECTIONS) {
    const sphinx = opticalProfile({ type: 'sphinx', dir });
    assert.equal(sphinx.emitter, dir);
    assert.deepEqual(sphinx.reflecting, []);
    assert.match(pieceIconSvg({ type: 'sphinx', dir }), new RegExp(`data-emitter-side="${dir}"`));

    const pharaoh = opticalProfile({ type: 'pharaoh', dir });
    assert.deepEqual(pharaoh.reflecting, []);
    assert.deepEqual(pharaoh.vulnerable, []);
    assert.equal(pieceIconSvg({ type: 'pharaoh', dir }).includes('optics-pharaoh-shield'), false);
    assert.equal(pieceIconSvg({ type: 'pharaoh', dir, shielded: true }).includes('optics-pharaoh-shield'), true);
  }
});
