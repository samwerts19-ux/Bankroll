/**
 * Multiplayer (head-to-head) match rules, shared by the match server (server/)
 * and the tests. Everything here is pure: a room comes in with a message and the
 * clock, and the next room plus what to send goes out. No sockets, no storage.
 *
 * The server replays every action with the same game code the page uses
 * (src/core/bank.js, cashin.js, score.js), against its own copy of the prompts and
 * dictionary, so its totals are the ones that count and decide the wager.
 */
import { BANK_SECONDS } from '../core/config.js';
import { submit, skip } from '../core/bank.js';
import { createCashIn, attachDictionary, tryCash, refund, cashSeconds } from '../core/cashin.js';
import { dayTotal } from '../core/score.js';

export const CODE_LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const CODE_LENGTH = 4;
export const MAX_PLAYERS = 4;
export const MIN_PLAYERS = 2;
export const MAX_NAME = 20;
/** The 3-2-1 before the bank opens. */
export const COUNTDOWN_MS = 4000;
/** The "Market open" card between Bank and Cash in. Cash-in time starts after it. */
export const CARD_MS = 2000;
/** Slack for network delay on every deadline. */
export const GRACE_MS = 2000;
/** A player who stays disconnected this long during a match forfeits it. */
export const FORFEIT_MS = 60_000;
/** A lobby nobody has touched is forgotten after this long. */
export const ROOM_IDLE_MS = 30 * 60_000;
/** A room with finished matches is kept this long, so a device that was away can still settle its wager. */
export const RESULT_KEEP_MS = 7 * 24 * 3600_000;
const KEEP_RESULTS = 10;
const BANK_MS = BANK_SECONDS * 1000;

export const isRoomCode = (s) => new RegExp(`^[${CODE_LETTERS}]{${CODE_LENGTH}}$`).test(String(s));

export function randomCode(random = Math.random) {
  let code = '';
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)];
  return code;
}

const randomId = (random) =>
  Array.from({ length: 10 }, () => 'abcdefghijkmnpqrstuvwxyz23456789'[Math.floor(random() * 32)]).join('');

export function cleanName(raw) {
  const s = String(raw ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  return s || 'Player';
}

const cleanBalance = (n) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

/** The largest stake every player can cover. */
export function maxStake(room) {
  if (!room.players.length) return 0;
  return Math.min(...room.players.map((p) => cleanBalance(p.balance)));
}

export function newRoom(code, now) {
  return { code, host: null, players: [], stake: 0, stakeBy: null, status: 'lobby', match: null, results: {}, secrets: {}, touched: now };
}

function newRun() {
  return { index: 0, tiles: [], banked: [], usedAnswers: [], skips: 0, skipped: [], penaltyMs: 0, bankEnd: null, cash: null, endedAt: null, forfeit: false };
}

/** When a player's bank closes on its own (120s minus their skip penalties). */
export const bankDeadline = (match, run) => match.startAt + BANK_MS - run.penaltyMs;
export const cashDeadline = (run) => run.cash.startMs + cashSeconds(run.cash.tiles.length) * 1000;

const ok = (room) => ({ room, send: [], broadcast: false });

/* ---------------------------------------------------------------- joining */

/** The first message on a socket: create the room, join it, or rejoin with the same seat. */
export function hello(room, code, msg, now, random = Math.random) {
  const fail = (c) => ({ room, send: [{ t: 'error', code: c }], broadcast: false, close: true });
  const known = room?.secrets[msg.secret];
  const active = room != null && room.players.length > 0;
  if (msg.create && active && !known) return fail('taken');
  if (!msg.create && !active && !known) return fail('missing');
  const r = structuredClone(room && active ? room : newRoom(code, now));
  r.touched = now;
  if (known) {
    const p = r.players.find((x) => x.id === known);
    if (p) {
      p.connected = true;
      p.goneAt = null;
      if (r.status === 'lobby') p.balance = cleanBalance(msg.balance);
      return { room: r, send: [{ t: 'welcome', you: known }], broadcast: true, bind: known };
    }
  }
  if (r.players.length >= MAX_PLAYERS) return fail('full');
  if (r.status === 'playing') return fail('started');
  const id = randomId(random);
  let name = cleanName(msg.name);
  if (r.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) name = cleanName(`${name.slice(0, MAX_NAME - 2)} 2`);
  r.players.push({ id, name, balance: cleanBalance(msg.balance), ready: false, connected: true, goneAt: null });
  r.secrets[msg.secret] = id;
  r.host ??= id;
  if (r.status === 'done') { r.status = 'lobby'; r.match = null; }
  return { room: r, send: [{ t: 'welcome', you: id }], broadcast: true, bind: id };
}

/* ---------------------------------------------------------------- the clock */

/**
 * Apply every deadline that has passed: banks close, cash-ins open and close,
 * long disconnections forfeit, and a match with both players finished is decided.
 * Mutates `r` (a clone) and reports whether anything changed.
 */
function advance(r, now, content) {
  if (r.status !== 'playing') return false;
  const m = r.match;
  let changed = false;
  for (const p of r.players) {
    const run = m.runs[p.id];
    if (!run || run.endedAt != null) continue;
    if (!p.connected && p.goneAt != null && now - p.goneAt >= FORFEIT_MS) {
      run.forfeit = true;
      run.endedAt = now;
      changed = true;
      continue;
    }
    if (run.bankEnd == null && now > bankDeadline(m, run) + GRACE_MS) {
      closeBank(run, bankDeadline(m, run), content);
      changed = true;
    }
    if (run.cash && run.endedAt == null && now > cashDeadline(run) + GRACE_MS) {
      run.endedAt = cashDeadline(run);
      changed = true;
    }
  }
  if (m.result == null && Object.values(m.runs).every((run) => run.endedAt != null)) {
    decide(r, now);
    changed = true;
  }
  return changed;
}

function closeBank(run, at, content) {
  run.bankEnd = at;
  if (!run.tiles.length) {
    run.endedAt = at;
    return;
  }
  const cash = createCashIn(run.tiles, content.isWord, at + CARD_MS);
  run.cash = { tiles: cash.tiles, words: cash.words, startMs: cash.startMs };
}

export function runTotal(run) {
  const words = run.cash ? run.cash.words.map((w) => w.word) : [];
  return dayTotal({ words, tilesBanked: run.tiles.length });
}

/**
 * Everyone is done: total up and settle the pot. Every player put the same stake in;
 * the highest total among those who didn't forfeit takes all of it. Players tied for
 * the top split it. If everyone forfeited, everyone gets their stake back.
 */
function decide(r, now) {
  const m = r.match;
  const ids = Object.keys(m.runs);
  const totals = {};
  for (const id of ids) totals[id] = runTotal(m.runs[id]).total;
  const standing = ids.filter((id) => !m.runs[id].forfeit);
  const best = Math.max(...standing.map((id) => totals[id]));
  const winners = standing.filter((id) => totals[id] === best);
  const pot = m.stake * ids.length;
  const payouts = {};
  for (const id of ids) {
    if (!winners.length) payouts[id] = m.stake;
    else payouts[id] = winners.includes(id) ? Math.floor(pot / winners.length) : 0;
  }
  const result = {
    matchId: m.id,
    stake: m.stake,
    pot,
    winners,
    payouts,
    // The one winner, or null for a shared pot or a refund.
    winner: winners.length === 1 ? winners[0] : null,
    totals,
    forfeits: r.players.filter((p) => m.runs[p.id].forfeit).map((p) => p.id),
    names: Object.fromEntries(ids.map((id) => [id, r.players.find((p) => p.id === id)?.name ?? m.names?.[id] ?? 'Player'])),
    at: now,
  };
  m.result = result;
  r.status = 'done';
  r.results[m.id] = result;
  const kept = Object.keys(r.results);
  if (kept.length > KEEP_RESULTS) {
    kept.sort((x, y) => r.results[x].at - r.results[y].at);
    for (const id of kept.slice(0, kept.length - KEEP_RESULTS)) delete r.results[id];
  }
  for (const p of r.players) p.ready = false;
}

/** What a player is owed once a match is decided: the amount to add back to their bankroll. */
export function payout(result, playerId) {
  if (!result) return 0;
  if (result.payouts) return result.payouts[playerId] ?? 0;
  if (result.winner == null) return result.stake;
  return result.winner === playerId ? result.pot : 0;
}

/** 'won' (took the pot alone), 'split' (shared it), 'refund' (everyone forfeited) or 'lost'. */
export function outcomeFor(result, playerId) {
  const winners = result.winners ?? (result.winner ? [result.winner] : []);
  if (!winners.length) return 'refund';
  if (!winners.includes(playerId)) return 'lost';
  return winners.length === 1 ? 'won' : 'split';
}

/* ---------------------------------------------------------------- messages */

/** Whether the host can start: 2–4 players, all connected, and everyone but the host ready. */
export function canStart(room) {
  return room.status === 'lobby' && room.players.length >= MIN_PLAYERS
    && room.players.every((p) => p.connected && (p.ready || p.id === room.host))
    && room.stake <= maxStake(room);
}

function start(r, now, content, random) {
  const runs = {};
  for (const p of r.players) runs[p.id] = newRun();
  r.match = {
    id: randomId(random), promptIds: content.pickPrompts(now, random), startAt: now + COUNTDOWN_MS, stake: r.stake, runs, result: null,
    names: Object.fromEntries(r.players.map((p) => [p.id, p.name])),
  };
  r.status = 'playing';
}

function bankFor(match, run, content) {
  return { ...run, prompts: match.promptIds.map((id) => content.prompt(id)), startMs: match.startAt, done: false };
}

const BANK_FIELDS = ['index', 'tiles', 'banked', 'usedAnswers', 'skips', 'skipped', 'penaltyMs'];

/** Every message after hello, from the socket bound to player `id`. */
export function message(room, id, msg, now, content, random = Math.random) {
  const r = structuredClone(room);
  const ticked = advance(r, now, content);
  const me = r.players.find((p) => p.id === id);
  if (!me) return { room, send: [], broadcast: false, close: true };
  const done = (changed, send = []) => ({ room: changed || ticked ? { ...r, touched: now } : room, send, broadcast: changed || ticked });

  switch (msg.t) {
    case 'ping':
      return done(false, [{ t: 'pong', c: msg.c, s: now }]);

    case 'stake': {
      if (r.status !== 'lobby') return done(false);
      const amount = Math.floor(msg.amount);
      if (amount < 0 || amount > maxStake(r)) return done(false, [{ t: 'notice', code: 'stake' }]);
      if (amount === r.stake) return done(false);
      r.stake = amount;
      r.stakeBy = id;
      for (const p of r.players) p.ready = false;
      return done(true);
    }

    case 'ready': {
      if (r.status !== 'lobby') return done(false);
      me.balance = cleanBalance(msg.balance);
      if (msg.ready && r.stake > me.balance) {
        me.ready = false;
        return done(true, [{ t: 'notice', code: 'funds' }]);
      }
      me.ready = !!msg.ready;
      return done(true);
    }

    case 'start': {
      if (r.status !== 'lobby' || r.host !== id) return done(false);
      me.balance = cleanBalance(msg.balance);
      if (r.stake > me.balance) return done(true, [{ t: 'notice', code: 'funds' }]);
      me.ready = true;
      if (!canStart(r)) return done(true, [{ t: 'notice', code: 'notready' }]);
      start(r, now, content, random);
      return done(true);
    }

    case 'answer':
    case 'skip': {
      const m = r.match;
      const run = m?.runs[id];
      if (r.status !== 'playing' || !run || run.bankEnd != null || now < m.startAt) return done(false, reply(msg, { ok: false, reason: 'closed' }));
      const deadline = bankDeadline(m, run);
      if (now > deadline + GRACE_MS) return done(false, reply(msg, { ok: false, reason: 'over' }));
      // A message sent before the buzzer that arrives just after it still counts.
      const at = Math.min(now, deadline - 1);
      const bank = bankFor(m, run, content);
      let res;
      if (msg.t === 'answer') res = submit(bank, msg.text, at);
      else { const s = skip(bank, at); res = { ok: true, costSec: s.costSec }; }
      for (const f of BANK_FIELDS) run[f] = bank[f];
      const out = res.ok ? { ok: true, letter: res.letter, answer: res.answer } : { ok: false, reason: res.reason };
      if (bank.index >= m.promptIds.length || bankDeadline(m, run) <= at) closeBank(run, Math.min(now, bankDeadline(m, run)), content);
      advance(r, now, content);
      return done(res.ok, reply(msg, out));
    }

    case 'cash':
    case 'refund': {
      const run = r.match?.runs[id];
      if (r.status !== 'playing' || !run?.cash || run.endedAt != null) return done(false, reply(msg, { ok: false, reason: 'closed' }));
      if (now > cashDeadline(run) + GRACE_MS) return done(false, reply(msg, { ok: false, reason: 'over' }));
      const cash = attachDictionary({ ...run.cash, tiles: run.cash.tiles.map((t) => ({ ...t })), words: [...run.cash.words] }, content.isWord);
      let out;
      if (msg.t === 'cash') {
        const res = tryCash(cash, msg.tiles);
        out = res.ok ? { ok: true, word: res.word, value: res.value } : { ok: false, reason: res.reason };
      } else {
        const back = refund(cash, msg.index);
        out = back ? { ok: true, word: back.word } : { ok: false, reason: 'missing' };
      }
      run.cash = { tiles: cash.tiles, words: cash.words, startMs: cash.startMs };
      return done(out.ok, reply(msg, out));
    }

    case 'close': {
      const run = r.match?.runs[id];
      if (r.status !== 'playing' || !run || run.endedAt != null || !run.cash) return done(false);
      run.endedAt = Math.min(now, cashDeadline(run));
      advance(r, now, content);
      return done(true);
    }

    case 'forfeit': {
      const run = r.match?.runs[id];
      if (r.status !== 'playing' || !run || run.endedAt != null) return done(false);
      run.forfeit = true;
      run.endedAt = now;
      advance(r, now, content);
      return done(true);
    }

    case 'rematch': {
      if (r.status !== 'done') return done(false);
      r.status = 'lobby';
      r.match = null;
      for (const p of r.players) p.ready = false;
      // Someone who left after the match makes room for a new opponent.
      return done(true);
    }

    case 'leave': {
      if (r.status === 'playing') {
        const run = r.match.runs[id];
        if (run.endedAt == null) { run.forfeit = true; run.endedAt = now; }
        me.connected = false;
        me.goneAt = now;
        advance(r, now, content);
        return { ...done(true), close: true };
      }
      r.players = r.players.filter((p) => p.id !== id);
      for (const [s, pid] of Object.entries(r.secrets)) if (pid === id) delete r.secrets[s];
      if (r.host === id) r.host = r.players[0]?.id ?? null;
      for (const p of r.players) p.ready = false;
      if (r.status === 'done') { r.status = 'lobby'; r.match = null; }
      return { ...done(true), close: true };
    }
  }
  return done(false);
}

const reply = (msg, body) => (msg.req ? [{ t: 'result', req: msg.req, ...body }] : []);

/** A player's last socket closed. */
export function closed(room, id, now) {
  const r = structuredClone(room);
  const p = r.players.find((x) => x.id === id);
  if (!p || !p.connected) return { room, send: [], broadcast: false };
  p.connected = false;
  p.goneAt = now;
  if (r.status === 'lobby') p.ready = false;
  r.touched = now;
  return { room: r, send: [], broadcast: true };
}

/** The room's alarm: runs the clock, and forgets an abandoned room. `next` is when to wake again. */
export function alarm(room, now, connected, content) {
  const r = structuredClone(room);
  const changed = advance(r, now, content);
  if (changed) r.touched = now;
  const keep = Object.keys(r.results).length ? RESULT_KEEP_MS : ROOM_IDLE_MS;
  if (!changed && r.status !== 'playing' && connected === 0 && now - r.touched >= keep) return { room: null, broadcast: false, next: null };
  return { room: changed ? r : room, broadcast: changed, next: wakeAt(changed ? r : room, now) };
}

/** When the room next needs its alarm: the nearest deadline in a match, else the clean-up check. */
export function wakeAt(room, now) {
  if (room.status === 'playing') {
    const m = room.match;
    const times = [];
    for (const p of room.players) {
      const run = m.runs[p.id];
      if (!run || run.endedAt != null) continue;
      if (run.bankEnd == null) times.push(bankDeadline(m, run) + GRACE_MS + 1);
      else if (run.cash) times.push(cashDeadline(run) + GRACE_MS + 1);
      if (!p.connected && p.goneAt != null) times.push(p.goneAt + FORFEIT_MS);
    }
    return Math.max(now + 100, Math.min(...times, now + 60_000));
  }
  const keep = Object.keys(room.results).length ? RESULT_KEEP_MS : ROOM_IDLE_MS;
  return Math.max(now + 60_000, room.touched + keep);
}

/* ---------------------------------------------------------------- what players see */

function progress(run) {
  const { total } = runTotal(run);
  return {
    tiles: run.tiles.length,
    bankDone: run.bankEnd != null,
    words: run.cash ? run.cash.words.length : 0,
    cashed: run.cash ? run.cash.words.reduce((s, w) => s + w.value, 0) : 0,
    total,
    ended: run.endedAt != null,
    forfeit: run.forfeit,
  };
}

/** A finished run, for the side-by-side receipt. */
function statement(run) {
  const t = runTotal(run);
  return {
    tiles: [...run.tiles],
    words: run.cash ? run.cash.words.map(({ word, value }) => ({ word, value })) : [],
    banked: run.banked,
    interest: t.interest,
    total: t.total,
    forfeit: run.forfeit,
  };
}

/**
 * The room as player `forId` sees it. Their own run comes in full (so a reload can
 * resume); the opponent's is only a progress line until the match is decided.
 */
export function view(room, forId) {
  const m = room.match;
  return {
    code: room.code,
    host: room.host,
    status: room.status,
    stake: room.stake,
    stakeBy: room.stakeBy,
    maxStake: maxStake(room),
    players: room.players.map(({ id, name, balance, ready, connected }) => ({ id, name, balance, ready, connected })),
    match: m && {
      id: m.id,
      promptIds: m.promptIds,
      startAt: m.startAt,
      stake: m.stake,
      names: m.names,
      progress: Object.fromEntries(Object.entries(m.runs).map(([pid, run]) => [pid, progress(run)])),
      you: m.runs[forId] ?? null,
      result: m.result,
      statements: m.result ? Object.fromEntries(Object.entries(m.runs).map(([pid, run]) => [pid, statement(run)])) : null,
    },
  };
}
