import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BONUS_WORDS } from '../src/core/bonuswords.js';
import { BONUS_WORD_VALUE, BONUS_REACH, BONUS_REST_DAYS, promptLetters, spellable, scramble, pickBonusWord } from '../src/core/bonus.js';
import { dateKey, loadDailyPuzzle, loadRandomPuzzle } from '../src/core/daily.js';
import { dayTotal } from '../src/core/score.js';
import { createCashIn, tryCash, refund, cashedTotal } from '../src/core/cashin.js';
import { shareText } from '../src/core/share.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const dict = new Set(read('content/words.txt').split(/\s+/).filter(Boolean));
const fetchJson = async (p) => { try { return JSON.parse(read(p)); } catch { return null; } };
const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dateKey(new Date(y, m - 1, d + n)); };

test('bonus words are unique 8-letter dictionary words', () => {
  assert.ok(BONUS_WORDS.length >= 300, `only ${BONUS_WORDS.length}`);
  assert.equal(new Set(BONUS_WORDS).size, BONUS_WORDS.length);
  for (const w of BONUS_WORDS) {
    assert.match(w, /^[a-z]{8}$/, w);
    assert.ok(dict.has(w), `${w} is not in the dictionary`);
  }
});

test('promptLetters counts a letter only when two answers bank it', () => {
  const p = { answers: [{ a: 'Apple' }, { a: 'Avocado' }, { a: 'Banana' }, { a: 'The Cherry' }, { a: 'Clementine' }, { a: '7up', alt: ['Seven Up'] }] };
  assert.deepEqual([...promptLetters(p)].sort(), ['A', 'C']);
});

test('spellable needs a different prompt for every letter, with one to spare', () => {
  const p = (...ls) => ({ answers: ls.flatMap((l) => [{ a: `${l}one` }, { a: `${l}two` }]) });
  const eight = [...'abcdefgh'].map((l) => p(l));
  assert.equal(spellable('abcdefgh', eight), false, 'missing any one prompt breaks it');
  assert.equal(spellable('abcdefgh', [...eight, p('a', 'b', 'c', 'd', 'e', 'f', 'g', 'h')]), true);
  // Prompts past the reach don't count.
  const late = [...Array(BONUS_REACH).fill(p('z')), ...eight, ...eight];
  assert.equal(spellable('abcdefgh', late), false);
});

test('scramble keeps the letters and never shows the word', () => {
  for (const w of BONUS_WORDS) {
    const s = scramble(w);
    assert.notEqual(s, w.toUpperCase());
    assert.equal([...s].sort().join(''), [...w.toUpperCase()].sort().join(''));
  }
});

test('daily word: same for everyone, spellable, and rests before returning', async () => {
  const seen = new Map();
  for (let i = 0; i < 200; i++) {
    const key = addDays('2026-11-28', i);
    const puzzle = await loadDailyPuzzle(key, fetchJson);
    const w = puzzle.bonusWord;
    assert.ok(BONUS_WORDS.includes(w), `${key}: ${w}`);
    assert.equal((await loadDailyPuzzle(key, fetchJson)).bonusWord, w);
    assert.ok(spellable(w, puzzle.prompts), `${key}: ${w} not spellable`);
    if (seen.has(w)) assert.ok(i - seen.get(w) > BONUS_REST_DAYS, `${w} back after ${i - seen.get(w)} days`);
    seen.set(w, i);
  }
});

test('a hand-written day only changes its own word', () => {
  const p = (...ls) => ({ answers: ls.flatMap((l) => [{ a: `${l}one` }, { a: `${l}two` }]) });
  const everything = Array(BONUS_REACH).fill(p(...'abcdefghijklmnopqrstuvwxyz'));
  const on = () => everything;
  const a = pickBonusWord('2026-12-10', on, { launch: '2026-11-28' });
  const b = pickBonusWord('2026-12-11', on, { launch: '2026-11-28' });
  const custom = pickBonusWord('2026-12-10', on, { launch: '2026-11-28', todays: [...'printing'].map((l) => p(l)).concat(p(...'printing')) });
  assert.equal(custom, 'printing');
  assert.equal(pickBonusWord('2026-12-11', on, { launch: '2026-11-28' }), b);
  assert.ok(a);
});

test('unlimited rounds have no word of the day', async () => {
  assert.equal((await loadRandomPuzzle('2026-12-01', fetchJson)).bonusWord, undefined);
});

test('cashing the word of the day pays $600 on top of the word', () => {
  assert.equal(BONUS_WORD_VALUE, 600);
  const s = createCashIn([...'SANDWICH'], () => true, 0, 'sandwich');
  const r = tryCash(s, [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(r.bonus, 600);
  assert.equal(cashedTotal(s), 950 + 600);
  refund(s, 0);
  assert.equal(cashedTotal(s), 0);
  const t = dayTotal({ words: ['sandwich'], tilesBanked: 8, bonusWord: 'sandwich' });
  assert.deepEqual([t.bonus, t.total], [600, 950 + 200 + 600]);
  assert.equal(dayTotal({ words: ['sand'], tilesBanked: 8, bonusWord: 'sandwich' }).bonus, 0);
  assert.equal(dayTotal({ words: ['sandwich'], tilesBanked: 8 }).bonus, 0);
});

test('share text says whether the word was found, never which word', () => {
  const base = { number: 3, total: 1750, tilesBanked: 8, words: ['sandwich'], longest: 'sandwich', url: 'x' };
  assert.match(shareText({ ...base, bonusFound: true }), /Word of the day: found/);
  assert.match(shareText({ ...base, bonusFound: false }), /Word of the day: missed/);
  assert.doesNotMatch(shareText(base), /Word of the day/);
  assert.doesNotMatch(shareText({ ...base, longest: 'wand', bonusFound: false }), /SANDWICH/);
});
