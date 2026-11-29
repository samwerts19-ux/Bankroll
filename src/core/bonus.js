import { BONUS_WORDS } from './bonuswords.js';
import { bankLetter } from './match.js';
import { mulberry32 } from './daily.js';

/** Extra pay for cashing the word of the day. */
export const BONUS_WORD_VALUE = 600;
/**
 * The word must be spellable from the prompts a player typically reaches: most players
 * get through 10 to 20 prompts in two minutes, so only the first BONUS_REACH prompts
 * count, a letter needs two or more answers that bank it (so it isn't one obscure
 * name), and the word must stay spellable even if the player misses any one prompt.
 */
export const BONUS_REACH = 14;
/** A prompt only counts toward a letter when at least this many of its answers bank it. */
export const MIN_ANSWERS = 2;

const dayIndex = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

const startsWithLetter = (raw) => /^[a-z]/i.test(String(raw).normalize('NFD').trim().replace(/^the\s+/i, ''));
const lettersCache = new WeakMap();

/**
 * Every letter a prompt can bank, counting each accepted name (aliases included).
 * Mirrors matchAnswer(): a name starting with a digit banks the entry's first lettered name.
 */
export function promptLetters(prompt) {
  if (lettersCache.has(prompt)) return lettersCache.get(prompt);
  const answersFor = new Map(); // letter -> how many different answers bank it
  for (const e of prompt.answers ?? []) {
    const all = [e.a, ...(e.alt ?? [])];
    const mine = new Set();
    for (const f of all) {
      const raw = startsWithLetter(f) ? f : all.find(startsWithLetter);
      const letter = raw && bankLetter(raw);
      if (letter) mine.add(letter);
    }
    for (const l of mine) answersFor.set(l, (answersFor.get(l) ?? 0) + 1);
  }
  const out = new Set([...answersFor].filter(([, n]) => n >= MIN_ANSWERS).map(([l]) => l));
  lettersCache.set(prompt, out);
  return out;
}

/** Can each letter of `word` come from a different prompt? (bipartite matching) */
function matchable(word, letterSets) {
  const letters = [...word.toUpperCase()];
  const owner = new Array(letterSets.length).fill(-1); // prompt -> letter index
  const tryLetter = (i, seen) => {
    for (let p = 0; p < letterSets.length; p++) {
      if (seen[p] || !letterSets[p].has(letters[i])) continue;
      seen[p] = true;
      if (owner[p] < 0 || tryLetter(owner[p], seen)) { owner[p] = i; return true; }
    }
    return false;
  };
  return letters.every((_, i) => tryLetter(i, []));
}

/** Spellable from the first `reach` prompts, even with any single one of them missed. */
export function spellable(word, prompts, reach = BONUS_REACH) {
  const sets = prompts.slice(0, reach).map(promptLetters);
  if (!matchable(word, sets)) return false;
  return sets.every((_, skip) => matchable(word, sets.filter((__, i) => i !== skip)));
}

/** A word doesn't come back within this many days. */
export const BONUS_REST_DAYS = 90;

// One fixed order of the word list, and a fixed jump around it from day to day.
let order = null;
const getOrder = () => (order ??= (() => {
  const rand = mulberry32(0xb0b5);
  const out = [...BONUS_WORDS];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
})());
const STRIDE = 7919; // coprime with the list length, so every slot gets a turn

function choose(day, prompts, recent) {
  const ORDER = getOrder();
  const n = ORDER.length;
  const start = (((day * STRIDE) % n) + n) % n;
  let fallback = null;
  for (let k = 0; k < n; k++) {
    const w = ORDER[(start + k) % n];
    if (!spellable(w, prompts)) continue;
    if (!recent.has(w)) return w;
    fallback ??= w;
  }
  return fallback;
}

const schedules = new WeakMap();

/**
 * The day's bonus word, the same for everyone. promptsOn(dayIndex) gives the prompts of
 * any day (the automatic pick); `todays` overrides the target day's prompts (a
 * hand-written day). Days are walked from launch so a word rests BONUS_REST_DAYS before
 * it returns; a hand-written day only changes its own word, never later ones.
 */
export function pickBonusWord(key, promptsOn, { launch, todays = null } = {}) {
  const target = dayIndex(key);
  const first = dayIndex(launch ?? key);
  if (target < first) return choose(target, todays ?? promptsOn(target), new Set());
  let s = schedules.get(promptsOn);
  if (!s) schedules.set(promptsOn, (s = { day: first - 1, words: new Map() }));
  while (s.day < target) {
    s.day += 1;
    const recent = new Set();
    for (let d = s.day - BONUS_REST_DAYS; d < s.day; d++) if (s.words.has(d)) recent.add(s.words.get(d));
    s.words.set(s.day, choose(s.day, promptsOn(s.day), recent));
  }
  if (!todays) return s.words.get(target);
  const recent = new Set();
  for (let d = target - BONUS_REST_DAYS; d < target; d++) if (s.words.has(d)) recent.add(s.words.get(d));
  return choose(target, todays, recent);
}

/** The word's letters in a fixed scrambled order (never the word itself), for the hint. */
export function scramble(word) {
  const letters = [...word.toUpperCase()];
  let seed = 0;
  for (const ch of word) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = mulberry32(seed);
  for (let tries = 0; tries < 10; tries++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    if (letters.join('') !== word.toUpperCase()) break;
  }
  return letters.join('');
}

export const foundBonus = (words, bonusWord) => !!bonusWord && words.includes(bonusWord);
