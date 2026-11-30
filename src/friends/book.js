/**
 * Friends: who is friends with whom, and the numbers each player shares with them.
 * Pure logic shared by the server (server/index.js, backed by SQLite) and the tests
 * (backed by memory). There are no accounts: a device proves who it is with its
 * secret, which the server only ever sees hashed (the `key`). Friends find each
 * other by a public 6-character friend code.
 *
 * db: {
 *   byKey(key), byCode(code)             → player row or null
 *   insert(row), update(key, fields)
 *   link(a, b), unlink(a, b)              → friendship both ways, by code
 *   friendsOf(code)                       → player rows
 *   countFriends(code)                    → number
 *   putInvite(to, from, room, at), dropInvite(to, from)
 *   invitesFor(to)                        → [{ from, room, at }]
 * }
 */
import { isRoomCode } from '../duel/rules.js';

// No I, O, 0 or 1, so a code read aloud or off a screen can't be misread.
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LEN = 6;
export const MAX_FRIENDS = 100;
export const MAX_NAME = 20;
const MAX_MONEY = 1e12;
/** A device that checked in this recently counts as online (pages check in every 20s while open). */
export const ONLINE_MS = 90_000;
/** A match invite is shown for this long. */
export const INVITE_MS = 10 * 60_000;

const CODE_RE = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LEN}}$`);
export const isFriendCode = (c) => typeof c === 'string' && CODE_RE.test(c);

/** What a player typed or pasted, as a code: upper case, no spaces or dashes. */
export const normalizeCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);

export function randomFriendCode(rand = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n) {
  let s = '';
  for (let i = 0; i < CODE_LEN; i++) s += CODE_ALPHABET[rand(CODE_ALPHABET.length)];
  return s;
}

export function cleanName(name) {
  if (typeof name !== 'string') return null;
  // eslint-disable-next-line no-control-regex
  const s = name.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
  return s || null;
}

const wholeIn = (n, max) => (Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : undefined);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * The shared numbers, checked and clamped. Only fields that were sent and make
 * sense come back, so a partial profile updates just those fields.
 * Bankrolls are self-reported by each device (the same trust as wagers).
 */
export function cleanProfile(p) {
  if (!p || typeof p !== 'object') return {};
  const out = {};
  const name = cleanName(p.name);
  if (name) out.name = name;
  const balance = wholeIn(p.balance, MAX_MONEY);
  if (balance !== undefined) out.balance = balance;
  const earned = wholeIn(p.earned, MAX_MONEY);
  if (earned !== undefined) out.earned = earned;
  const streak = wholeIn(p.streak, 100000);
  if (streak !== undefined) out.streak = streak;
  if (p.day === null || (typeof p.day === 'string' && DAY_RE.test(p.day))) {
    out.day = p.day;
    out.dayTotal = p.day === null ? null : (wholeIn(p.dayTotal, MAX_MONEY) ?? 0);
  }
  return out;
}

/** What a friend sees of a player. Never the key. */
export const publicView = (r, now = Date.now()) => ({
  code: r.code,
  name: r.name,
  balance: r.balance ?? 0,
  earned: r.earned ?? 0,
  streak: r.streak ?? 0,
  day: r.day ?? null,
  dayTotal: r.dayTotal ?? null,
  seen: r.seen ?? null,
  online: r.seen != null && now - r.seen < ONLINE_MS,
});

const byBalance = (a, b) => b.balance - a.balance || a.name.localeCompare(b.name);

export function makeBook(db, { now = Date.now, newCode = randomFriendCode } = {}) {
  /** Find (or, given a name, create) the caller and store what they sent. */
  function ensure(key, profile) {
    if (typeof key !== 'string' || key.length < 16) return { error: 'auth' };
    const p = cleanProfile(profile);
    const me = db.byKey(key);
    if (!me) {
      if (!p.name) return { error: 'name' };
      let code = null;
      for (let i = 0; i < 50 && !code; i++) {
        const c = newCode();
        if (!db.byCode(c)) code = c;
      }
      if (!code) return { error: 'busy' };
      const row = { balance: 0, earned: 0, streak: 0, day: null, dayTotal: null, ...p, key, code, seen: now() };
      db.insert(row);
      return { me: row };
    }
    const fields = { ...p, seen: now() };
    db.update(key, fields);
    return { me: { ...me, ...fields } };
  }

  /** Live match invites to this player, newest first, with who sent them. */
  function invites(me) {
    const t = now();
    return db.invitesFor(me.code)
      .filter((i) => t - i.at < INVITE_MS)
      .map((i) => ({ from: i.from, name: db.byCode(i.from)?.name ?? 'A friend', room: i.room, at: i.at }))
      .sort((a, b) => b.at - a.at);
  }

  const listFor = (me) => {
    const t = now();
    return {
      me: publicView(me, t),
      friends: db.friendsOf(me.code).map((f) => publicView(f, t)).sort(byBalance),
      invites: invites(me),
    };
  };

  return {
    /** Store this device's numbers. → { code } */
    sync(key, { profile } = {}) {
      const e = ensure(key, profile);
      return e.error ? e : { code: e.me.code, invites: invites(e.me) };
    },

    /** → { me, friends } */
    list(key, { profile } = {}) {
      const e = ensure(key, profile);
      return e.error ? e : listFor(e.me);
    },

    /** Add a friend by code. Both players see each other straight away. → { me, friends, added } */
    add(key, { profile, code } = {}) {
      const e = ensure(key, profile);
      if (e.error) return e;
      const c = normalizeCode(code);
      if (!isFriendCode(c)) return { error: 'code' };
      if (c === e.me.code) return { error: 'self' };
      const other = db.byCode(c);
      if (!other) return { error: 'unknown' };
      const already = db.friendsOf(e.me.code).some((f) => f.code === c);
      if (!already) {
        if (db.countFriends(e.me.code) >= MAX_FRIENDS || db.countFriends(c) >= MAX_FRIENDS) return { error: 'full' };
        db.link(e.me.code, c);
      }
      return { ...listFor(e.me), added: publicView(other, now()), already };
    },

    /** Invite a friend into a match room. Only friends can invite each other. → { ok } */
    invite(key, { profile, code, room } = {}) {
      const e = ensure(key, profile);
      if (e.error) return e;
      const c = normalizeCode(code);
      if (!isRoomCode(room)) return { error: 'room' };
      if (!db.friendsOf(e.me.code).some((f) => f.code === c)) return { error: 'notfriend' };
      db.putInvite(c, e.me.code, room, now());
      return { ok: true };
    },

    /** Clear an invite this player was sent (joined or dismissed). → { ok } */
    dismiss(key, { profile, code } = {}) {
      const e = ensure(key, profile);
      if (e.error) return e;
      db.dropInvite(e.me.code, normalizeCode(code));
      return { ok: true };
    },

    /** Remove a friend, for both players. → { me, friends } */
    remove(key, { profile, code } = {}) {
      const e = ensure(key, profile);
      if (e.error) return e;
      const c = normalizeCode(code);
      if (isFriendCode(c)) { db.unlink(e.me.code, c); db.dropInvite(e.me.code, c); db.dropInvite(c, e.me.code); }
      return listFor(e.me);
    },
  };
}

/** An in-memory db, for the tests and for anything that wants the book without SQLite. */
export function memoryDb() {
  const players = new Map();
  const links = new Set();
  const invites = new Map();
  const pair = (a, b) => `${a}>${b}`;
  const byCode = (code) => [...players.values()].find((p) => p.code === code) ?? null;
  return {
    byKey: (key) => (players.has(key) ? { ...players.get(key) } : null),
    byCode: (code) => { const p = byCode(code); return p ? { ...p } : null; },
    insert: (row) => { players.set(row.key, { ...row }); },
    update: (key, fields) => { players.set(key, { ...players.get(key), ...fields }); },
    link: (a, b) => { links.add(pair(a, b)); links.add(pair(b, a)); },
    unlink: (a, b) => { links.delete(pair(a, b)); links.delete(pair(b, a)); },
    friendsOf: (code) => [...links].filter((l) => l.startsWith(`${code}>`)).map((l) => ({ ...byCode(l.slice(code.length + 1)) })),
    countFriends: (code) => [...links].filter((l) => l.startsWith(`${code}>`)).length,
    putInvite: (to, from, room, at) => { invites.set(pair(to, from), { to, from, room, at }); },
    dropInvite: (to, from) => { invites.delete(pair(to, from)); },
    invitesFor: (to) => [...invites.values()].filter((i) => i.to === to).map(({ from, room, at }) => ({ from, room, at })),
  };
}
