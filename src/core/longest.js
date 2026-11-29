const counts = (s) => {
  const m = new Map();
  for (const ch of s) m.set(ch, (m.get(ch) ?? 0) + 1);
  return m;
};

/**
 * The longest dictionary word (3+ letters) that can be spelled from the banked
 * tiles, each tile used at most once. Ties go to the alphabetically first word.
 * Returns null when nothing can be spelled.
 */
export function longestPossible(letters, words) {
  const have = counts(letters.join('').toLowerCase());
  const max = letters.length;
  let best = null;
  for (const w of words) {
    if (w.length < 3 || w.length > max) continue;
    if (best && (w.length < best.length || (w.length === best.length && w >= best))) continue;
    const need = counts(w);
    let ok = true;
    for (const [ch, n] of need) if ((have.get(ch) ?? 0) < n) { ok = false; break; }
    if (ok) best = w;
  }
  return best;
}

/**
 * What the receipt says about the longest word. If the player's own longest word
 * is as long as the best possible one, they found it (theirs is shown).
 */
export function longestSummary(playerLongest, best) {
  if (!best) return null;
  const found = !!playerLongest && playerLongest.length >= best.length;
  return { word: found ? playerLongest : best, length: found ? playerLongest.length : best.length, found };
}
