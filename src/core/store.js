import { deposit, portfolioBonus } from './shop.js';

const KEY = 'bankroll';
const VERSION = 1;

export function defaultData() {
  return {
    v: VERSION,
    balance: 0,
    owned: ['ivory', 'mint', 'chaching'],
    equipped: { tiles: 'ivory', accent: 'mint', sound: 'chaching' },
    days: {},
    inProgress: null,
    settings: { muted: false },
  };
}

function valid(d) {
  return d && d.v === VERSION && Number.isFinite(d.balance) && Array.isArray(d.owned)
    && d.equipped && typeof d.days === 'object' && d.settings;
}

export function createStore(storage = globalThis.localStorage) {
  return {
    load() {
      try {
        const raw = storage?.getItem(KEY);
        if (!raw) return defaultData();
        const d = JSON.parse(raw);
        return valid(d) ? { ...defaultData(), ...d } : defaultData();
      } catch {
        return defaultData();
      }
    },
    save(data) {
      try { storage?.setItem(KEY, JSON.stringify(data)); } catch { /* storage full or blocked */ }
    },
  };
}

/**
 * Record a finished day. A day can only pay out once.
 * The day's total (its score) stays as is; the bankroll gets the total plus the portfolio bonus.
 */
export function recordDay(data, key, result) {
  if (data.days[key]) return { ...data, inProgress: null };
  const paid = deposit(result.total, portfolioBonus(data.owned));
  return {
    ...data,
    balance: data.balance + paid.deposit,
    days: { ...data.days, [key]: { total: result.total, bonusPct: paid.bonusPct, bonus: paid.bonus, deposit: paid.deposit, words: result.words, tilesBanked: result.tilesBanked, longest: result.longest ?? null, detail: result.detail ?? null } },
    inProgress: null,
  };
}

const dayIndex = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

export function stats(data, todayKey) {
  const keys = Object.keys(data.days).sort();
  const idx = new Set(keys.map(dayIndex));
  let best = 0, run = 0, prev = null;
  for (const k of keys) {
    const i = dayIndex(k);
    run = prev !== null && i === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = i;
  }
  const today = dayIndex(todayKey);
  let streak = 0;
  let cursor = idx.has(today) ? today : idx.has(today - 1) ? today - 1 : null;
  while (cursor !== null && idx.has(cursor)) { streak += 1; cursor -= 1; }
  const days = keys.map((k) => data.days[k]);
  const longestWord = days.map((d) => d.longest).filter(Boolean).sort((a, b) => b.length - a.length)[0] ?? null;
  return {
    streak,
    bestStreak: best,
    played: keys.length,
    totalEarned: days.reduce((s, d) => s + (d.deposit ?? d.total), 0),
    bestDay: days.reduce((m, d) => Math.max(m, d.total), 0),
    longestWord,
  };
}

/** Record a finished unlimited round. It never touches the bankroll, days or streak. */
export function recordUnlimited(data, total) {
  const prev = data.unlimited ?? { played: 0, best: 0 };
  return { ...data, unlimited: { played: prev.played + 1, best: Math.max(prev.best, total) } };
}
