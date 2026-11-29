import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCashIn, tryCash, refund, available, cashTimeLeftMs, cashSeconds } from '../src/core/cashin.js';

const words = new Set(['tee', 'tea', 'eat', 'ate', 'cat', 'act', 'strange']);
const isWord = (w) => words.has(w);
const ids = (s, letters) => {
  const pool = available(s).slice();
  return [...letters.toUpperCase()].map((ch) => {
    const i = pool.findIndex((t) => t.ch === ch);
    if (i < 0) return -1;
    return pool.splice(i, 1)[0].id;
  });
};

test('needs a tile for every repeated letter', () => {
  const s = createCashIn(['T', 'E'], isWord, 0);
  const tiles = available(s);
  assert.equal(tryCash(s, [tiles[0].id, tiles[1].id, tiles[1].id]).reason, 'tiles');
  const s2 = createCashIn(['T', 'E', 'E'], isWord, 0);
  assert.deepEqual(tryCash(s2, ids(s2, 'tee')), { ok: true, word: 'tee', value: 150 });
  assert.equal(available(s2).length, 0);
});

test('rejects short, unknown and duplicate words', () => {
  const s = createCashIn(['T', 'E', 'A', 'T', 'E', 'A', 'X'], isWord, 0);
  assert.equal(tryCash(s, ids(s, 'te')).reason, 'short');
  assert.equal(tryCash(s, ids(s, 'tax')).reason, 'notword');
  assert.equal(tryCash(s, ids(s, 'tea')).ok, true);
  assert.equal(tryCash(s, ids(s, 'tea')).reason, 'dupe');
  assert.equal(tryCash(s, [999, 998, 997]).reason, 'tiles');
});

test('spent tiles cannot be reused; refund returns them', () => {
  const s = createCashIn(['C', 'A', 'T'], isWord, 0);
  const pick = ids(s, 'cat');
  tryCash(s, pick);
  assert.equal(tryCash(s, pick).reason, 'tiles');
  refund(s, 0);
  assert.equal(s.words.length, 0);
  assert.equal(tryCash(s, ids(s, 'act')).ok, true);
});

test('timer is 60 seconds plus 10 per banked tile', () => {
  assert.equal(cashSeconds(0), 60);
  assert.equal(cashSeconds(12), 180);
  const s = createCashIn(['A'], isWord, 1000);
  assert.equal(cashTimeLeftMs(s, 1000), 70000);
  assert.equal(cashTimeLeftMs(s, 71000), 0);
  const s5 = createCashIn([...'ABCDE'], isWord, 0);
  assert.equal(cashTimeLeftMs(s5, 0), 110000);
  assert.equal(cashTimeLeftMs(s5, 109000), 1000);
});
