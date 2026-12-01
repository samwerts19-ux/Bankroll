import { deposit, portfolioBonus } from './shop.js';
import { BONUS_WORD_VALUE } from './bonus.js';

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
    duels: {},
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

/**
 * What a day's game itself earned: its score without the word-of-the-day bonus
 * and without the portfolio bonus. Shop spending and wagers never touch it.
 */
export const rawEarned = (d) => Math.max(0, d.total - (d.detail?.bonusFound ? BONUS_WORD_VALUE : 0));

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
    allTime: days.reduce((s, d) => s + rawEarned(d), 0),
    bestDay: days.reduce((m, d) => Math.max(m, d.total), 0),
    longestWord,
  };
}

/** Record a finished unlimited round. It never touches the bankroll, days or streak. */
export function recordUnlimited(data, total) {
  const prev = data.unlimited ?? { played: 0, best: 0 };
  return { ...data, unlimited: { played: prev.played + 1, best: Math.max(prev.best, total) } };
}

/* ---------- Multiplayer wagers ---------- */

/**
 * A match has started: take its stake out of the bankroll, once per match.
 * Every match is recorded (stake or not) so the statement can count wins.
 */
export function escrowDuel(data, { matchId, code, stake, opponent, you = null }, now = Date.now()) {
  const duels = data.duels ?? {};
  if (duels[matchId]) return data;
  return {
    ...data,
    balance: data.balance - stake,
    duels: { ...duels, [matchId]: { code, stake, opponent, you, at: now, settled: false } },
  };
}

/**
 * A match is decided (or gone): pay back what the server says this player is owed,
 * once. outcome is 'won' | 'split' | 'lost' | 'refund' | 'void' ('tie' in older saves).
 */
export function settleDuel(data, matchId, { paid, outcome, total = null, opponentTotal = null }) {
  const d = data.duels?.[matchId];
  if (!d || d.settled) return data;
  return {
    ...data,
    balance: data.balance + paid,
    duels: { ...data.duels, [matchId]: { ...d, settled: true, paid, outcome, total, opponentTotal } },
  };
}

/** Matches whose wager hasn't been settled yet (the device was away when they ended). */
export const unsettledDuels = (data) => Object.entries(data.duels ?? {}).filter(([, d]) => !d.settled).map(([id, d]) => ({ matchId: id, ...d }));

export function duelRecord(data) {
  const all = Object.values(data.duels ?? {}).filter((d) => d.settled && d.outcome !== 'void' && d.outcome !== 'refund');
  return {
    played: all.length,
    won: all.filter((d) => d.outcome === 'won' || d.outcome === 'split').length,
    lost: all.filter((d) => d.outcome === 'lost').length,
    net: all.reduce((s, d) => s + (d.paid ?? 0) - d.stake, 0),
  };
}
