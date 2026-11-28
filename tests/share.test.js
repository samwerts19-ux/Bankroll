import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shareText, money } from '../src/core/share.js';

test('money formats dollars', () => {
  assert.equal(money(3450), '$3,450');
  assert.equal(money(0), '$0');
});

test('share text matches the spec', () => {
  const t = shareText({ number: 12, total: 3450, tilesBanked: 14, words: ['a', 'b', 'c', 'd'], longest: 'strange', url: 'bankroll.example' });
  assert.equal(t, 'Bankroll #12 💵 $3,450\n🏦 14 tiles · 4 words\nLongest: STRANGE (7)\nbankroll.example');
});

test('share text with no words or a single word', () => {
  assert.equal(shareText({ number: 1, total: 0, tilesBanked: 0, words: [], longest: null, url: 'x' }), 'Bankroll #1 💵 $0\n🏦 0 tiles · 0 words\nx');
  assert.match(shareText({ number: 2, total: 125, tilesBanked: 1, words: ['cat'], longest: 'cat', url: 'x' }), /1 tile · 1 word\n/);
});
