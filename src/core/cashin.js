import { CASH_SECONDS } from './config.js';
import { wordValue } from './score.js';

/** Re-attach the dictionary after restoring a saved state (functions don't serialize). */
export function attachDictionary(s, isWord) {
  Object.defineProperty(s, 'isWord', { value: isWord, enumerable: false, configurable: true, writable: true });
  return s;
}

export function createCashIn(letters, isWord, startMs) {
  const s = {
    tiles: letters.map((ch, id) => ({ id, ch: ch.toUpperCase(), spent: false })),
    words: [], // {word, tileIds, value}
    startMs,
    done: false,
  };
  return attachDictionary(s, isWord);
}

export function available(s) {
  return s.tiles.filter((t) => !t.spent);
}

export function cashTimeLeftMs(s, nowMs) {
  return Math.max(0, CASH_SECONDS * 1000 - (nowMs - s.startMs));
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
  tiles.forEach((t) => { t.spent = true; });
  s.words.push({ word, tileIds: [...tileIds], value });
  return { ok: true, word, value };
}

export function refund(s, wordIndex) {
  const w = s.words[wordIndex];
  if (!w) return null;
  for (const id of w.tileIds) s.tiles.find((t) => t.id === id).spent = false;
  s.words.splice(wordIndex, 1);
  return w;
}
