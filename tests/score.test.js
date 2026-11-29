import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordValue, dayTotal } from '../src/core/score.js';

test('word values', () => {
  assert.deepEqual([3, 4, 5, 6, 7, 8, 10].map(wordValue), [150, 250, 400, 550, 750, 950, 1350]);
  assert.equal(wordValue(2), 0);
});

test('day total adds interest per banked tile, no all-tiles bonus', () => {
  assert.deepEqual(dayTotal({ words: ['cat', 'strange'], tilesBanked: 12 }), { wordsTotal: 900, interest: 300, bonus: 0, bonusFound: false, total: 1200 });
  assert.deepEqual(dayTotal({ words: [], tilesBanked: 0 }), { wordsTotal: 0, interest: 0, bonus: 0, bonusFound: false, total: 0 });
});
