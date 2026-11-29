import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateKey, puzzleNumber, pickPromptIds, mulberry32, loadDailyPuzzle, loadRandomPuzzle, repeatWindow } from '../src/core/daily.js';

const ids = Array.from({ length: 200 }, (_, i) => `p${i}`);
function addDays(key, n) {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + n));
}

test('puzzleNumber counts from launch day', () => {
  assert.equal(puzzleNumber('2026-11-28'), 1);
  assert.equal(puzzleNumber('2026-12-08'), 11);
});

test('dateKey uses local time', () => {
  assert.equal(dateKey(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('mulberry32 is deterministic', () => {
  const a = mulberry32(42), b = mulberry32(42);
  assert.equal(a(), b());
});

test('pickPromptIds is deterministic and day-specific', () => {
  const a = pickPromptIds('2026-12-01', ids);
  assert.equal(a.length, 30);
  assert.deepEqual(a, pickPromptIds('2026-12-01', ids));
  assert.notDeepEqual(a, pickPromptIds('2026-12-02', ids));
});

function assertNoRepeat(lib, days, start) {
  const seen = new Map();
  for (let i = 0; i < days; i++) {
    const key = addDays(start, i);
    for (const id of pickPromptIds(key, lib)) {
      assert.ok(!seen.has(id), `${id} repeated on ${key} (first ${seen.get(id)})`);
      seen.set(id, key);
    }
  }
}

test('no prompt repeats within 30 days for a large library', () => {
  const big = Array.from({ length: 930 }, (_, i) => `b${i}`);
  assertNoRepeat(big, 30, '2026-11-28');
});

test('small libraries rest prompts for floor(N/30)-1 days', () => {
  assert.equal(repeatWindow(200), 5);
  assert.equal(repeatWindow(120), 3);
  assertNoRepeat(ids, 6, '2027-03-10');
  for (let i = 0; i < 40; i++) assert.equal(new Set(pickPromptIds(addDays('2026-11-28', i), ids)).size, 30);
});

test('only requests override files listed in days/index.json', async () => {
  const lib = { prompts: ids.map((id) => ({ id, text: id, answers: [{ a: 'Ohio' }] })) };
  const requested = [];
  const fetchJson = async (path) => {
    requested.push(path);
    if (path === 'content/days/index.json') return ['2026-12-01'];
    if (path === 'content/days/2026-12-01.json') return { prompts: [{ id: 'x', text: 'custom', answers: [{ a: 'Iowa' }] }] };
    if (path.includes('days/')) throw new Error(`unexpected request ${path}`);
    return lib;
  };
  assert.equal((await loadDailyPuzzle('2026-12-01', fetchJson)).prompts[0].text, 'custom');
  assert.equal((await loadDailyPuzzle('2026-12-02', fetchJson)).prompts.length, 30);
  assert.ok(!requested.includes('content/days/2026-12-02.json'));
});

test('loadRandomPuzzle draws 30 distinct library prompts and changes between draws', async () => {
  const lib = { prompts: ids.map((id) => ({ id, text: id, answers: [] })) };
  const fetchJson = async (p) => (p === 'content/prompts.json' ? lib : null);
  const a = await loadRandomPuzzle('2026-12-01', fetchJson, mulberry32(1));
  const b = await loadRandomPuzzle('2026-12-01', fetchJson, mulberry32(2));
  assert.equal(a.prompts.length, 30);
  assert.equal(new Set(a.prompts.map((p) => p.id)).size, 30);
  assert.equal(a.unlimited, true);
  assert.notDeepEqual(a.prompts.map((p) => p.id), b.prompts.map((p) => p.id));
});

test('loadRandomPuzzle leaves out today\'s daily prompts', async () => {
  const lib = { prompts: ids.map((id) => ({ id, text: id, answers: [] })) };
  const fetchJson = async (p) => (p === 'content/prompts.json' ? lib : null);
  const todays = new Set(pickPromptIds('2026-12-01', ids));
  for (let seed = 1; seed <= 20; seed++) {
    const r = await loadRandomPuzzle('2026-12-01', fetchJson, mulberry32(seed));
    assert.ok(r.prompts.every((p) => !todays.has(p.id)));
  }
});

test('loading throws a clear error when the prompt library is unreachable', async () => {
  const offline = async () => null;
  await assert.rejects(loadDailyPuzzle('2026-12-01', offline), /prompt library/);
  await assert.rejects(loadRandomPuzzle('2026-12-01', offline), /prompt library/);
});
