export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function shareText({ number, total, tilesBanked, words, longest, bonusFound = null, url }) {
  const lines = [
    `Bankroll #${number} 💵 ${money(total)}`,
    `🏦 ${plural(tilesBanked, 'tile')} · ${plural(words.length, 'word')}`,
  ];
  if (longest) lines.push(`Longest: ${longest.toUpperCase()} (${longest.length})`);
  // Says whether the word of the day was found, never which word it was.
  if (bonusFound !== null) lines.push(`Word of the day: ${bonusFound ? 'found ✅' : 'missed'}`);
  lines.push(url);
  return lines.join('\n');
}
