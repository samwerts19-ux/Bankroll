import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortTiles, isVowel, bankedIndex } from '../src/core/tiles.js';
import { bankLetter } from '../src/core/match.js';

test('tiles sort vowels first, then consonants, A to Z', () => {
  assert.deepEqual(sortTiles(['T', 'O', 'B', 'A', 'Y', 'E', 'A', 'C']), ['A', 'A', 'E', 'O', 'B', 'C', 'T', 'Y']);
  assert.equal(isVowel('y'), false);
  assert.equal(isVowel('u'), true);
});

test('bankedIndex points at the letter that gets banked', () => {
  assert.equal(bankedIndex(''), -1);
  assert.equal(bankedIndex('Peru'), 0);
  assert.equal(bankedIndex('  chad'), 2);
  assert.equal(bankedIndex('The'), 0);
  assert.equal(bankedIndex('The '), 0);
  assert.equal(bankedIndex('The Bahamas'), 4);
  assert.equal(bankedIndex('Theodore'), 0);
  assert.equal(bankedIndex('Éire'), 0);
  assert.equal(bankedIndex('49ers'), -1);
  for (const s of ['The Bahamas', 'Peru', 'Éire', '  chad']) {
    assert.equal(s[bankedIndex(s)].normalize('NFD')[0].toUpperCase(), bankLetter(s), s);
  }
});
