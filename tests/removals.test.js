import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyChanges, removalStatus } from '../src/core/removals.js';

const days = { today: '2026-12-01', tomorrow: '2026-12-02', at: 't' };

test('remove starts tomorrow by default, today when asked', () => {
  const a = applyChanges([], new Map([['x', 'remove']]), { ...days, texts: { x: 'X' } });
  assert.deepEqual(a, [{ id: 'x', text: 'X', from: '2026-12-02', at: 't' }]);
  assert.equal(removalStatus(a, 'x', days.today).state, 'leaving');
  const b = applyChanges([], new Map([['x', 'remove']]), { ...days, pullToday: true });
  assert.equal(b[0].from, '2026-12-01');
  assert.equal(removalStatus(b, 'x', days.today).state, 'removed');
});

test('restoring a removal that has not started deletes it', () => {
  const list = [{ id: 'x', from: '2026-12-02' }];
  assert.deepEqual(applyChanges(list, new Map([['x', 'restore']]), days), []);
});

test('restoring an active removal brings the prompt back tomorrow and keeps history', () => {
  const list = [{ id: 'x', from: '2026-11-29' }];
  const out = applyChanges(list, new Map([['x', 'restore']]), days);
  assert.deepEqual(out, [{ id: 'x', from: '2026-11-29', back: '2026-12-02' }]);
  assert.equal(removalStatus(out, 'x', days.today).state, 'returning');
  assert.equal(removalStatus(out, 'x', '2026-12-02').state, 'live');
  assert.deepEqual(list, [{ id: 'x', from: '2026-11-29' }], 'input not mutated');
});

test('removing again cancels a scheduled return; finished spans stay as history', () => {
  const list = [{ id: 'x', from: '2026-11-20', back: '2026-11-25' }, { id: 'y', from: '2026-11-29', back: '2026-12-02' }];
  const out = applyChanges(list, new Map([['x', 'remove'], ['y', 'remove']]), days);
  assert.equal(out.length, 3);
  assert.deepEqual(out[0], list[0]);
  assert.deepEqual(out[1], { id: 'y', from: '2026-11-29' });
  assert.equal(out[2].id, 'x');
  assert.equal(out[2].from, '2026-12-02');
});

test('changes that are already in effect do nothing', () => {
  const list = [{ id: 'x', from: '2026-11-29' }];
  assert.deepEqual(applyChanges(list, new Map([['x', 'remove'], ['z', 'restore']]), days), list);
});
