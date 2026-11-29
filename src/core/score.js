import { BONUS_WORD_VALUE } from './bonus.js';

const TABLE = { 3: 150, 4: 250, 5: 400, 6: 550, 7: 750 };
export const INTEREST_PER_TILE = 25;

export function wordValue(len) {
  if (len < 3) return 0;
  if (len <= 7) return TABLE[len];
  return 750 + (len - 7) * 200;
}

export function dayTotal({ words, tilesBanked, bonusWord = null }) {
  const wordsTotal = words.reduce((sum, w) => sum + wordValue(w.length), 0);
  const interest = tilesBanked * INTEREST_PER_TILE;
  const bonusFound = !!bonusWord && words.includes(bonusWord);
  const bonus = bonusFound ? BONUS_WORD_VALUE : 0;
  return { wordsTotal, interest, bonus, bonusFound, total: wordsTotal + interest + bonus };
}
