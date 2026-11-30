import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cashPile, pyramidRows } from '../src/ui/cash.js';

test('cash pile counts $100 bills, strapping every 100 into a brick', () => {
  assert.deepEqual(cashPile(0), { bricks: 0, loose: 0 });
  assert.deepEqual(cashPile(99), { bricks: 0, loose: 0 });
  assert.deepEqual(cashPile(850), { bricks: 0, loose: 8 });
  assert.deepEqual(cashPile(37_500), { bricks: 3, loose: 75 });
  assert.deepEqual(cashPile(99_999), { bricks: 9, loose: 99 });
});

test('cash pile tops out at $100,000', () => {
  assert.deepEqual(cashPile(100_000), { bricks: 10, loose: 0 });
  assert.deepEqual(cashPile(2_500_000), { bricks: 10, loose: 0 });
  assert.deepEqual(cashPile(-50), { bricks: 0, loose: 0 });
});

test('stacks form a centred pyramid, widest row at the bottom', () => {
  assert.deepEqual(pyramidRows(1), [1]);
  assert.deepEqual(pyramidRows(3), [2, 1]);
  assert.deepEqual(pyramidRows(5), [3, 2]);
  assert.deepEqual(pyramidRows(7), [4, 3]);
  assert.deepEqual(pyramidRows(10), [4, 3, 2, 1]);
});
