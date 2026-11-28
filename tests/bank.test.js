import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBank, submit, skip, timeLeftMs, isOver, skipCost } from '../src/core/bank.js';

const p = (id, ...names) => ({ id, text: id, answers: names.map((a) => ({ a })) });
const puzzle = { key: '2026-12-01', number: 4, prompts: [
  p('states', 'Ohio', 'Utah', 'Texas'), p('countries', 'Oman', 'Peru', 'Ohio'), p('gods', 'Zeus', 'Ares'),
] };
const T0 = 1_000_000;

test('correct answer banks a letter and advances', () => {
  const s = createBank(puzzle, T0);
  assert.deepEqual(submit(s, 'ohio', T0 + 1000), { ok: true, letter: 'O', answer: 'Ohio' });
  assert.deepEqual(s.tiles, ['O']);
  assert.equal(s.index, 1);
});

test('wrong answer keeps the prompt', () => {
  const s = createBank(puzzle, T0);
  assert.deepEqual(submit(s, 'paris', T0), { ok: false, reason: 'wrong' });
  assert.equal(s.index, 0);
});

test('an answer is used once per day across prompts', () => {
  const s = createBank(puzzle, T0);
  submit(s, 'Ohio', T0);
  assert.deepEqual(submit(s, 'ohio', T0), { ok: false, reason: 'used' });
  assert.equal(submit(s, 'Peru', T0).letter, 'P');
});

test('skips cost 2, 4, 8, 16 seconds', () => {
  assert.deepEqual([0, 1, 2, 3].map(skipCost), [2, 4, 8, 16]);
  const big = { ...puzzle, prompts: Array.from({ length: 10 }, (_, i) => p(`x${i}`, 'Ohio')) };
  const s = createBank(big, T0);
  const costs = [skip(s, T0), skip(s, T0), skip(s, T0), skip(s, T0)].map((r) => r.costSec);
  assert.deepEqual(costs, [2, 4, 8, 16]);
  assert.equal(timeLeftMs(s, T0), 120000 - 30000);
});

test('a skip that costs more than the time left ends the phase', () => {
  const big = { ...puzzle, prompts: Array.from({ length: 10 }, (_, i) => p(`x${i}`, 'Ohio')) };
  const s = createBank(big, T0);
  const now = T0 + 119000;
  skip(s, now);
  assert.equal(isOver(s, now), true);
  assert.equal(timeLeftMs(s, now), 0);
  assert.deepEqual(submit(s, 'ohio', now), { ok: false, reason: 'over' });
});

test('running out of prompts or time ends the phase', () => {
  const s = createBank(puzzle, T0);
  submit(s, 'ohio', T0); submit(s, 'peru', T0); submit(s, 'zeus', T0);
  assert.equal(isOver(s, T0), true);
  const t = createBank(puzzle, T0);
  assert.equal(isOver(t, T0 + 119999), false);
  assert.equal(isOver(t, T0 + 120000), true);
});

test('roundKeepsStartDate', () => {
  const s = createBank(puzzle, T0);
  submit(s, 'ohio', T0 + 86400000);
  assert.equal(s.dateKey, '2026-12-01');
});

test('state is JSON-serializable', () => {
  const s = createBank(puzzle, T0);
  submit(s, 'ohio', T0);
  const back = JSON.parse(JSON.stringify(s));
  assert.equal(submit(back, 'peru', T0).letter, 'P');
});

test('submit passes along a spelling correction', () => {
  const s = createBank({ key: 'k', number: 1, prompts: [{ id: 'p', text: 'State', answers: [{ a: 'Illinois' }] }] }, 0);
  assert.deepEqual(submit(s, 'Ililnois', 1000), { ok: true, answer: 'Illinois', letter: 'I', corrected: true, spelled: 'Illinois' });
});
