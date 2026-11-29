import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { longestPossible, longestSummary } from '../src/core/longest.js';
import { loadDictionary } from '../src/core/dict.js';

const words = ['cat', 'act', 'tact', 'tea', 'tee', 'strange', 'garnets', 'at'];

test('finds the longest word, each tile used once', () => {
  assert.equal(longestPossible([...'CATX'], words), 'act');
  assert.equal(longestPossible([...'TACT'], words), 'tact');
  assert.equal(longestPossible([...'TE'], words), null, 'needs 3+ letters');
  assert.equal(longestPossible([...'TEA'], words), 'tea');
  assert.equal(longestPossible([...'TE'].concat('E'), words), 'tee');
  assert.equal(longestPossible([...'TEA'].concat('E').slice(0, 3), ['tee']), null, 'two Es need two tiles');
});

test('ties go to the alphabetically first word', () => {
  assert.equal(longestPossible([...'STRANGE'], words), 'garnets');
});

test('works on the real dictionary', async () => {
  const set = await loadDictionary((p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8'));
  const best = longestPossible([...'STRANGEQ'], set);
  assert.equal(best.length, 7);
  assert.equal(longestPossible([...'QXZ'], set), null);
});

test('summary says whether the player found the longest', () => {
  assert.deepEqual(longestSummary('cat', 'tact'), { word: 'tact', length: 4, found: false });
  assert.deepEqual(longestSummary('tact', 'tact'), { word: 'tact', length: 4, found: true });
  assert.deepEqual(longestSummary('strange', 'garnets'), { word: 'strange', length: 7, found: true });
  assert.deepEqual(longestSummary(null, 'tea'), { word: 'tea', length: 3, found: false });
  assert.equal(longestSummary('cat', null), null);
});
