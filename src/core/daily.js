import { LAUNCH_DATE, PROMPTS_PER_DAY, NO_REPEAT_DAYS } from './config.js';
import { pickBonusWord } from './bonus.js';

export function dateKey(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function keyToDayIndex(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

function dayIndexToKey(day) {
  const d = new Date(day * 86400000);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

export function puzzleNumber(key) {
  return keyToDayIndex(key) - keyToDayIndex(LAUNCH_DATE) + 1;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffled(ids, seed) {
  const rand = mulberry32(seed);
  const out = [...ids];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Days a prompt must rest before reuse; shrinks for small libraries. */
export function repeatWindow(libSize) {
  return Math.max(1, Math.min(NO_REPEAT_DAYS, Math.floor(libSize / PROMPTS_PER_DAY) - 1));
}

/**
 * Removed prompts come from content/removed.json: [{ id, from, back? }]. A prompt is
 * out of the rotation on every day with from <= day < back (no back = for good).
 * The schedule is still simulated over the whole library, so days before a removal
 * keep exactly the prompts they always had and saved rounds stay valid.
 */
export function removalCheck(removed = []) {
  const spans = new Map();
  for (const r of removed ?? []) {
    if (!r || typeof r.id !== 'string' || typeof r.from !== 'string') continue;
    const span = [keyToDayIndex(r.from), r.back ? keyToDayIndex(r.back) : Infinity];
    spans.set(r.id, [...(spans.get(r.id) ?? []), span]);
  }
  return (id, day) => (spans.get(id) ?? []).some(([a, b]) => day >= a && day < b);
}

export function isRemoved(id, key, removed) {
  return removalCheck(removed)(id, keyToDayIndex(key));
}

/**
 * At most this many returning prompts may come from the same earlier day, so a day's
 * prompts don't come back together as a group. New prompts (never used) aren't limited,
 * so the first pass through the library is unaffected.
 */
export const MAX_FROM_ONE_DAY = 10;

function spreadPick(fresh, lastUsed) {
  const pick = [];
  const chosen = new Set();
  const perDay = new Map();
  for (const id of fresh) {
    if (pick.length === PROMPTS_PER_DAY) break;
    const last = lastUsed.get(id);
    if (last !== undefined) {
      if ((perDay.get(last) ?? 0) >= MAX_FROM_ONE_DAY) continue;
      perDay.set(last, (perDay.get(last) ?? 0) + 1);
    }
    pick.push(id);
    chosen.add(id);
  }
  // Too few distinct days to spread across: top up from the rest of the fresh list.
  for (const id of fresh) {
    if (pick.length === PROMPTS_PER_DAY) break;
    if (!chosen.has(id)) pick.push(id);
  }
  return pick;
}

const cache = new Map();

export function pickPromptIds(key, allIds, removed = []) {
  const ids = [...allIds].sort();
  const cacheKey = ids.join('|') + '#' + JSON.stringify(removed ?? []);
  let entry = cache.get(cacheKey);
  if (!entry) {
    entry = { day: keyToDayIndex(LAUNCH_DATE) - 1, lastUsed: new Map(), picks: new Map() };
    cache.set(cacheKey, entry);
  }
  const out = removalCheck(removed);
  const target = keyToDayIndex(key);
  if (target < keyToDayIndex(LAUNCH_DATE)) {
    return shuffled(ids, hashString(key)).filter((id) => !out(id, target)).slice(0, PROMPTS_PER_DAY);
  }
  while (entry.day < target) {
    entry.day += 1;
    const day = entry.day;
    const order = shuffled(ids, hashString(`bankroll:${day}`)).filter((id) => !out(id, day));
    const window = repeatWindow(order.length);
    const fresh = order.filter((id) => {
      const last = entry.lastUsed.get(id);
      return last === undefined || day - last > window;
    });
    let pick = spreadPick(fresh, entry.lastUsed);
    if (pick.length < PROMPTS_PER_DAY) {
      const chosen = new Set(pick);
      const lru = order
        .filter((id) => !chosen.has(id))
        .sort((a, b) => (entry.lastUsed.get(a) ?? -1e9) - (entry.lastUsed.get(b) ?? -1e9));
      pick = pick.concat(lru.slice(0, PROMPTS_PER_DAY - pick.length));
    }
    for (const id of pick) entry.lastUsed.set(id, day);
    entry.picks.set(day, pick);
  }
  return entry.picks.get(target);
}

const removedList = (json) => (Array.isArray(json?.removed) ? json.removed : []);

function requireLibrary(lib) {
  if (!Array.isArray(lib?.prompts) || !lib.prompts.length) throw new Error('Could not load the prompt library');
  return lib;
}

// One prompts-by-day lookup per library, so the bonus word schedule is worked out once.
const bonusSources = new Map();
function promptsByDay(lib, removed) {
  const cacheKey = lib.prompts.map((p) => p.id).join('|') + '#' + JSON.stringify(removed);
  let fn = bonusSources.get(cacheKey);
  if (!fn) {
    const byId = new Map(lib.prompts.map((p) => [p.id, p]));
    fn = (day) => pickPromptIds(dayIndexToKey(day), [...byId.keys()], removed).map((id) => byId.get(id));
    bonusSources.set(cacheKey, fn);
  }
  return fn;
}

/** The day's 8-letter bonus word (see bonus.js). A hand-written day may set its own. */
export function dailyBonusWord(key, lib, removed = [], todays = null) {
  return pickBonusWord(key, promptsByDay(lib, removed), { launch: LAUNCH_DATE, todays });
}

/** fetchJson(path) resolves to parsed JSON, or null when the file is missing or unreachable.
 *  Throws when the prompt library can't be loaded (e.g. offline). */
export async function loadDailyPuzzle(key, fetchJson) {
  const number = puzzleNumber(key);
  const index = await fetchJson('content/days/index.json');
  const listed = Array.isArray(index) && index.includes(key);
  const [override, rawLib, removedJson] = await Promise.all([
    listed ? fetchJson(`content/days/${key}.json`) : null,
    fetchJson('content/prompts.json'),
    fetchJson('content/removed.json'),
  ]);
  const removed = removedList(removedJson);
  if (override && Array.isArray(override.prompts) && override.prompts.length) {
    const own = typeof override.bonusWord === 'string' ? override.bonusWord.toLowerCase() : null;
    let bonusWord = own;
    if (!bonusWord && rawLib?.prompts?.length) bonusWord = dailyBonusWord(key, rawLib, removed, override.prompts);
    return { key, number, prompts: override.prompts, bonusWord: bonusWord ?? null };
  }
  const lib = requireLibrary(rawLib);
  const byId = new Map(lib.prompts.map((p) => [p.id, p]));
  const prompts = pickPromptIds(key, [...byId.keys()], removed).map((id) => byId.get(id));
  return { key, number, prompts, bonusWord: dailyBonusWord(key, lib, removed) };
}

/**
 * Unlimited: a random draw from the library. Today's daily prompts are left out so an
 * unlimited round can't preview the daily game. Resolves to null if the library won't load.
 */
export async function loadRandomPuzzle(key, fetchJson, rand = Math.random) {
  const [rawLib, removedJson] = await Promise.all([fetchJson('content/prompts.json'), fetchJson('content/removed.json')]);
  const lib = requireLibrary(rawLib);
  const removed = removedList(removedJson);
  const gone = removalCheck(removed);
  const day = keyToDayIndex(key);
  const live = lib.prompts.filter((p) => !gone(p.id, day));
  const todays = new Set(pickPromptIds(key, lib.prompts.map((p) => p.id), removed));
  const rest = live.filter((p) => !todays.has(p.id));
  const out = rest.length >= PROMPTS_PER_DAY ? rest : [...live];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return { key, number: 0, unlimited: true, prompts: out.slice(0, PROMPTS_PER_DAY) };
}
