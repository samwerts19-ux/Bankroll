import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dateKey, puzzleNumber, pickPromptIds, mulberry32, loadDailyPuzzle, loadRandomPuzzle, repeatWindow, isRemoved } from '../src/core/daily.js';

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

test('a removal leaves earlier days untouched and keeps the prompt out from its date', () => {
  const before = Array.from({ length: 10 }, (_, i) => pickPromptIds(addDays('2026-11-28', i), ids));
  const victim = before[9][0];
  const removed = [{ id: victim, from: addDays('2026-11-28', 10) }];
  for (let i = 0; i < 10; i++) assert.deepEqual(pickPromptIds(addDays('2026-11-28', i), ids, removed), before[i]);
  for (let i = 10; i < 60; i++) {
    const pick = pickPromptIds(addDays('2026-11-28', i), ids, removed);
    assert.equal(pick.length, 30);
    assert.equal(new Set(pick).size, 30);
    assert.ok(!pick.includes(victim), `removed prompt back on day ${i}`);
  }
});

test('a restored prompt can return from its back date', () => {
  const removed = [{ id: 'p5', from: '2026-12-01', back: '2026-12-05' }];
  const check = (k) => pickPromptIds(k, ids, removed);
  for (let i = 0; i < 4; i++) assert.ok(!check(addDays('2026-12-01', i)).includes('p5'));
  const later = Array.from({ length: 30 }, (_, i) => check(addDays('2026-12-05', i))).flat();
  assert.ok(later.includes('p5'));
  assert.equal(isRemoved('p5', '2026-12-04', removed), true);
  assert.equal(isRemoved('p5', '2026-12-05', removed), false);
  assert.equal(isRemoved('p5', '2026-11-30', removed), false);
});

test('rest days shrink with the live library after removals', () => {
  const lib = Array.from({ length: 150 }, (_, i) => `r${i}`); // window 4
  const removed = lib.slice(0, 60).map((id) => ({ id, from: '2026-11-28' })); // 90 live -> window 2
  assert.equal(repeatWindow(90), 2);
  const seen = new Map();
  for (let i = 0; i < 3; i++) {
    for (const id of pickPromptIds(addDays('2026-12-01', i), lib, removed)) {
      assert.ok(id >= 'r' && !removed.some((r) => r.id === id));
      assert.ok(!seen.has(id), `${id} repeated`);
      seen.set(id, i);
    }
  }
});

test('daily and unlimited loads skip removed prompts listed in content/removed.json', async () => {
  const lib = { prompts: ids.map((id) => ({ id, text: id, answers: [] })) };
  const removed = { removed: ids.slice(0, 150).map((id) => ({ id, from: '2026-11-28' })) };
  const fetchJson = async (p) => (p === 'content/prompts.json' ? lib : p === 'content/removed.json' ? removed : null);
  const gone = new Set(removed.removed.map((r) => r.id));
  const daily = await loadDailyPuzzle('2026-12-03', fetchJson);
  assert.equal(daily.prompts.length, 30);
  assert.ok(daily.prompts.every((p) => !gone.has(p.id)));
  const dev = await loadRandomPuzzle('2026-12-03', fetchJson, mulberry32(3));
  assert.ok(dev.prompts.every((p) => !gone.has(p.id)));
  const missing = async (p) => (p === 'content/prompts.json' ? lib : null);
  assert.equal((await loadDailyPuzzle('2026-12-03', missing)).prompts.length, 30);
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

test('returning prompts come back in a new order, not with the same group', () => {
  const lib = Array.from({ length: 329 }, (_, i) => `q${i}`);
  const days = Array.from({ length: 120 }, (_, i) => pickPromptIds(addDays('2026-11-28', i), lib));
  let kept = 0, pairs = 0, overlap = 0, overlapDays = 0;
  for (let a = 0; a < days.length; a++) {
    for (let b = a + 1; b < days.length; b++) {
      const later = new Map(days[b].map((id, i) => [id, i]));
      const shared = days[a].filter((id) => later.has(id));
      for (let i = 0; i < shared.length; i++) for (let j = i + 1; j < shared.length; j++) {
        pairs++;
        if (later.get(shared[i]) < later.get(shared[j])) kept++;
      }
      assert.ok(shared.length <= 16, `days ${a} and ${b} share ${shared.length} prompts`);
      if (b - a === 10) { overlap += shared.length; overlapDays++; }
    }
  }
  assert.ok(Math.abs(kept / pairs - 0.5) < 0.05, `order kept ${kept}/${pairs}`);
  // A prompt is rarely followed by the same prompt as last time.
  const next = new Set();
  let repeats = 0, adj = 0;
  for (const d of days) for (let i = 1; i < d.length; i++) {
    adj++;
    if (next.has(`${d[i - 1]}>${d[i]}`)) repeats++;
    next.add(`${d[i - 1]}>${d[i]}`);
  }
  assert.ok(repeats / adj < 0.06, `${repeats} of ${adj} back-to-back pairs repeated`);
  assert.ok(overlap / overlapDays <= 12, `avg ${overlap / overlapDays} prompts return together`);
});
