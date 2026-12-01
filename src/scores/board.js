/**
 * Daily scores: every device reports its finished daily games to the match server,
 * so the admin page can list everyone's score for a day. Pure logic shared by the
 * server (server/index.js, backed by SQLite) and the tests (backed by memory).
 *
 * A device is known by the SHA-256 of its secret (the same `key` Friends uses), so
 * players need no account and no name. Scores are self-reported, like bankrolls.
 *
 * db: {
 *   put(key, row)            → store (or replace) one day's score for that device
 *   forDay(day)              → [{ key, name, code, total, words, tiles, longest, bonus, at }]
 *   days(limit)              → [{ day, players }] newest first
 * }
 */
import { cleanName } from '../friends/book.js';

/** How many days one report may carry (a device sends what it hasn't sent yet). */
export const MAX_REPORT_DAYS = 30;
const MAX_SCORE = 1e7;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const WORD_RE = /^[a-z]{1,30}$/;

const whole = (n, max) => (Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : null);

/** One day's score as a device sent it, checked; null when it makes no sense. */
export function cleanScore(s) {
  if (!s || typeof s !== 'object' || typeof s.day !== 'string' || !DAY_RE.test(s.day)) return null;
  const total = whole(s.total, MAX_SCORE);
  if (total === null) return null;
  const longest = typeof s.longest === 'string' && WORD_RE.test(s.longest.toLowerCase()) ? s.longest.toLowerCase() : null;
  return {
    day: s.day,
    total,
    words: whole(s.words, 1000) ?? 0,
    tiles: whole(s.tiles, 1000) ?? 0,
    longest,
    bonus: typeof s.bonus === 'boolean' ? s.bonus : null,
  };
}

/** What a device sends: its name (if it has one) and its recent finished daily games. */
export function scoreReport(data, sinceDay = null) {
  const days = Object.keys(data.days).sort().filter((k) => !sinceDay || k > sinceDay).slice(-MAX_REPORT_DAYS);
  return {
    name: data.settings?.name || null,
    scores: days.map((k) => {
      const d = data.days[k];
      return {
        day: k,
        total: d.total,
        words: Array.isArray(d.words) ? d.words.length : 0,
        tiles: d.tilesBanked ?? 0,
        longest: d.longest ?? null,
        bonus: d.detail?.bonusWord ? !!d.detail.bonusFound : null,
      };
    }),
  };
}

/** A short, stable label for a player with no name: the start of their key. */
export const anonLabel = (key) => `Player ${String(key).slice(0, 4).toUpperCase()}`;

export function makeBoard(db, { now = Date.now } = {}) {
  return {
    /** Store a device's scores. → { ok, saved } */
    report(key, { name, scores } = {}) {
      if (typeof key !== 'string' || key.length < 16) return { error: 'auth' };
      if (!Array.isArray(scores)) return { error: 'scores' };
      const who = cleanName(name);
      const t = now();
      let saved = 0;
      for (const s of scores.slice(0, MAX_REPORT_DAYS)) {
        const c = cleanScore(s);
        if (!c) continue;
        db.put(key, { ...c, name: who, at: t });
        saved++;
      }
      return { ok: true, saved };
    },

    /** Everyone's score for one day, best first, plus recent days and how many played. */
    day(day, { recent = 30 } = {}) {
      if (typeof day !== 'string' || !DAY_RE.test(day)) return { error: 'day' };
      const rows = db.forDay(day)
        .map((r) => ({
          player: r.name || anonLabel(r.key),
          named: !!r.name,
          code: r.code ?? null,
          total: r.total,
          words: r.words,
          tiles: r.tiles,
          longest: r.longest,
          bonus: r.bonus,
          at: r.at,
        }))
        .sort((a, b) => b.total - a.total || a.at - b.at);
      return { day, rows, days: db.days(recent) };
    },
  };
}

/** An in-memory db, for the tests. */
export function memoryScores(players = new Map()) {
  const rows = new Map();
  return {
    put: (key, row) => { rows.set(`${key}|${row.day}`, { key, ...row }); },
    forDay: (day) => [...rows.values()].filter((r) => r.day === day).map((r) => ({ ...r, code: players.get(r.key)?.code ?? null })),
    days: (limit) => {
      const n = new Map();
      for (const r of rows.values()) n.set(r.day, (n.get(r.day) ?? 0) + 1);
      return [...n].sort((a, b) => b[0].localeCompare(a[0])).slice(0, limit).map(([day, players]) => ({ day, players }));
    },
  };
}
