import { CASH_SECONDS, CASH_SECONDS_PER_TILE } from './config.js';
import { wordValue } from './score.js';
import { BONUS_WORD_VALUE } from './bonus.js';

/** Re-attach the dictionary after restoring a saved state (functions don't serialize). */
export function attachDictionary(s, isWord) {
  Object.defineProperty(s, 'isWord', { value: isWord, enumerable: false, configurable: true, writable: true });
  return s;
}

export function createCashIn(letters, isWord, startMs, bonusWord = null) {
  const s = {
    tiles: letters.map((ch, id) => ({ id, ch: ch.toUpperCase(), spent: false })),
    words: [], // {word, tileIds, value, bonus?}
    bonusWord,
    startMs,
    done: false,
  };
  return attachDictionary(s, isWord);
}

export function available(s) {
  return s.tiles.filter((t) => !t.spent);
}

/** Cash-in length: 60s base plus 2s for each banked tile. */
export function cashSeconds(tileCount) {
  return CASH_SECONDS + CASH_SECONDS_PER_TILE * tileCount;
}

export function cashTotalMs(s) {
  return cashSeconds(s.tiles.length) * 1000;
}

export function cashTimeLeftMs(s, nowMs) {
  return Math.max(0, cashTotalMs(s) - (nowMs - s.startMs));
}

export function tryCash(s, tileIds) {
  if (new Set(tileIds).size !== tileIds.length) return { ok: false, reason: 'tiles' };
  const tiles = tileIds.map((id) => s.tiles.find((t) => t.id === id));
  if (tiles.some((t) => !t || t.spent)) return { ok: false, reason: 'tiles' };
  const word = tiles.map((t) => t.ch).join('').toLowerCase();
  if (word.length < 3) return { ok: false, reason: 'short' };
  if (s.words.some((w) => w.word === word)) return { ok: false, reason: 'dupe' };
  if (!s.isWord(word)) return { ok: false, reason: 'notword' };
  const value = wordValue(word.length);
  const bonus = s.bonusWord && word === s.bonusWord ? BONUS_WORD_VALUE : 0;
  tiles.forEach((t) => { t.spent = true; });
  s.words.push(bonus ? { word, tileIds: [...tileIds], value, bonus } : { word, tileIds: [...tileIds], value });
  return bonus ? { ok: true, word, value, bonus } : { ok: true, word, value };
}

/** Everything cashed so far, word of the day bonus included. */
export function cashedTotal(s) {
  return s.words.reduce((sum, w) => sum + w.value + (w.bonus ?? 0), 0);
}

export function refund(s, wordIndex) {
  const w = s.words[wordIndex];
  if (!w) return null;
  for (const id of w.tileIds) s.tiles.find((t) => t.id === id).spent = false;
  s.words.splice(wordIndex, 1);
  return w;
}
