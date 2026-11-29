// Display order for banked tiles: vowels first, then consonants, each A to Z.
const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

export const isVowel = (ch) => VOWELS.has(String(ch).toUpperCase());

export function compareTiles(a, b) {
  const va = isVowel(a), vb = isVowel(b);
  if (va !== vb) return va ? -1 : 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export const sortTiles = (letters) => [...letters].sort(compareTiles);

/** Index of the character in a typed answer whose letter gets banked, or -1. Mirrors bankLetter(). */
export function bankedIndex(text) {
  const s = String(text ?? '');
  const the = s.match(/^\s*the\s+(?=\S)/i);
  const from = the ? the[0].length : 0;
  for (let i = from; i < s.length; i++) {
    if (/[a-z]/i.test(s[i].normalize('NFD')[0])) return i;
    if (/[0-9]/.test(s[i])) return -1; // "49ers" banks another name's letter
  }
  return -1;
}
