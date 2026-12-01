import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBoard, memoryScores, cleanScore, scoreReport, anonLabel, MAX_REPORT_DAYS } from '../src/scores/board.js';
import { defaultData, recordDay } from '../src/core/store.js';

const KEY_A = 'a'.repeat(64);
const KEY_B = 'b'.repeat(64);
const KEY_C = 'c'.repeat(64);

test('scores are checked and clamped', () => {
  assert.equal(cleanScore({ day: 'today', total: 5 }), null);
  assert.equal(cleanScore({ day: '2026-12-01' }), null);
  assert.deepEqual(cleanScore({ day: '2026-12-01', total: 1234.4, words: 5, tiles: -3, longest: 'Bankers', bonus: true }),
    { day: '2026-12-01', total: 1234, words: 5, tiles: 0, longest: 'bankers', bonus: true });
  assert.equal(cleanScore({ day: '2026-12-01', total: 1, longest: '<script>' }).longest, null);
  assert.equal(cleanScore({ day: '2026-12-01', total: 1, bonus: 'yes' }).bonus, null);
});

test('a day lists everyone best first, with names, codes and anonymous players', () => {
  const players = new Map([[KEY_B, { code: 'BBBBBB' }]]);
  let t = 0;
  const board = makeBoard(memoryScores(players), { now: () => ++t });
  board.report(KEY_A, { name: null, scores: [{ day: '2026-12-01', total: 2000, words: 6, tiles: 14, longest: 'stone', bonus: false }] });
  board.report(KEY_B, { name: 'Sam', scores: [{ day: '2026-12-01', total: 3500, words: 8, tiles: 16, longest: 'planets', bonus: true }, { day: '2026-11-30', total: 900 }] });
  board.report(KEY_C, { name: 'Ana', scores: [{ day: '2026-12-01', total: 2000 }] });
  const r = board.day('2026-12-01');
  assert.deepEqual(r.rows.map((x) => x.player), ['Sam', anonLabel(KEY_A), 'Ana']); // ties: first to report first
  assert.equal(r.rows[0].code, 'BBBBBB');
  assert.equal(r.rows[0].bonus, true);
  assert.equal(r.rows[1].named, false);
  assert.deepEqual(r.days, [{ day: '2026-12-01', players: 3 }, { day: '2026-11-30', players: 1 }]);
  assert.deepEqual(board.day('2026-11-29').rows, []);
  assert.equal(board.day('nope').error, 'day');
});

test('reporting the same day again replaces it, and a name change shows up', () => {
  const board = makeBoard(memoryScores());
  board.report(KEY_A, { scores: [{ day: '2026-12-01', total: 100 }] });
  board.report(KEY_A, { name: 'Sam', scores: [{ day: '2026-12-01', total: 100 }] });
  const rows = board.day('2026-12-01').rows;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].player, 'Sam');
});

test('bad reports are refused or skipped', () => {
  const board = makeBoard(memoryScores());
  assert.equal(board.report('short', { scores: [] }).error, 'auth');
  assert.equal(board.report(KEY_A, { scores: 'x' }).error, 'scores');
  const many = Array.from({ length: 50 }, (_, i) => ({ day: `2026-10-${String((i % 28) + 1).padStart(2, '0')}`, total: i }));
  assert.ok(board.report(KEY_A, { scores: [...many, { day: 'bad' }] }).saved <= MAX_REPORT_DAYS);
});

test('a device reports its daily games, only the ones after the last report', () => {
  let data = defaultData();
  data.settings.name = 'Sam';
  data = recordDay(data, '2026-11-30', { total: 1200, words: ['cat', 'stone'], tilesBanked: 12, longest: 'stone', detail: { bonusWord: 'planters', bonusFound: false } });
  data = recordDay(data, '2026-12-01', { total: 2400, words: ['planters'], tilesBanked: 15, longest: 'planters', detail: { bonusWord: 'planters', bonusFound: true } });
  const all = scoreReport(data);
  assert.equal(all.name, 'Sam');
  assert.deepEqual(all.scores.map((s) => [s.day, s.total, s.words, s.tiles, s.bonus]), [['2026-11-30', 1200, 2, 12, false], ['2026-12-01', 2400, 1, 15, true]]);
  assert.deepEqual(scoreReport(data, '2026-11-30').scores.map((s) => s.day), ['2026-12-01']);
  assert.deepEqual(scoreReport(data, '2026-12-01').scores, []);
});
