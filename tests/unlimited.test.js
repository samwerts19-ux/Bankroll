import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, defaultData, recordDay, recordUnlimited, stats } from '../src/core/store.js';

test('recordUnlimited counts rounds and keeps the best total', () => {
  let d = defaultData();
  d = recordUnlimited(d, 1200);
  d = recordUnlimited(d, 800);
  assert.deepEqual(d.unlimited, { played: 2, best: 1200 });
});

test('unlimited rounds never touch the bankroll, days or streak', () => {
  let d = recordDay(defaultData(), '2026-12-01', { total: 500, words: ['cat'], tilesBanked: 4 });
  const before = { balance: d.balance, days: d.days, statsNow: stats(d, '2026-12-01') };
  d = recordUnlimited(d, 9000);
  assert.equal(d.balance, before.balance);
  assert.deepEqual(d.days, before.days);
  assert.deepEqual(stats(d, '2026-12-01'), before.statsNow);
});

test('the unlimited record survives a save and load', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const store = createStore(storage);
  store.save(recordUnlimited(defaultData(), 700));
  assert.deepEqual(store.load().unlimited, { played: 1, best: 700 });
});
