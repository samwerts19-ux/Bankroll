import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordValue, dayTotal } from '../src/core/score.js';

test('word values', () => {
  assert.deepEqual([3, 4, 5, 6, 7, 8, 10].map(wordValue), [100, 200, 400, 700, 1100, 1600, 2600]);
  assert.equal(wordValue(2), 0);
});

test('day total adds interest per banked tile, no all-tiles bonus', () => {
  assert.deepEqual(dayTotal({ words: ['cat', 'strange'], tilesBanked: 12 }), { wordsTotal: 1200, interest: 300, total: 1500 });
  assert.deepEqual(dayTotal({ words: [], tilesBanked: 0 }), { wordsTotal: 0, interest: 0, total: 0 });
});
