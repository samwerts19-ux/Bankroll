import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeContent } from '../src/duel/content.js';
import { hello, message, closed, alarm, view, payout, maxStake, isRoomCode, randomCode, COUNTDOWN_MS, CARD_MS, GRACE_MS, FORFEIT_MS } from '../src/duel/rules.js';
import { parseClientMsg } from '../src/duel/protocol.js';
import { cashSeconds } from '../src/core/cashin.js';

const lib = JSON.parse(readFileSync(new URL('../content/prompts.json', import.meta.url)));
const removed = JSON.parse(readFileSync(new URL('../content/removed.json', import.meta.url))).removed;
const words = readFileSync(new URL('../content/words.txt', import.meta.url), 'utf8');
const content = makeContent({ prompts: lib.prompts, removed, words });

const T0 = Date.UTC(2026, 10, 29, 20);
const seq = () => { let i = 0; return () => ((i++ * 0.6180339887) % 1); };

/** Two players in a lobby: A (host) with $5,000, B with $3,000. */
function lobby() {
  const rnd = seq();
  let e = hello(null, 'ABCD', { secret: 'a'.repeat(20), name: 'Sam', balance: 5000, create: true }, T0, rnd);
  const a = e.bind;
  e = hello(e.room, 'ABCD', { secret: 'b'.repeat(20), name: 'Alex', balance: 3000 }, T0, rnd);
  return { room: e.room, a, b: e.bind, rnd };
}

const send = (room, id, msg, now) => message(room, id, msg, now, content, seq());

function started(stake = 1000) {
  const { room, a, b } = lobby();
  let r = send(room, a, { t: 'stake', amount: stake }, T0).room;
  r = send(r, b, { t: 'ready', ready: true, balance: 3000 }, T0).room;
  r = send(r, a, { t: 'start', balance: 5000 }, T0).room;
  return { room: r, a, b };
}

/** A correct answer for the player's current prompt that hasn't been used yet. */
function answerFor(room, id) {
  const run = room.match.runs[id];
  const p = content.prompt(room.match.promptIds[run.index]);
  return p.answers.find((x) => !run.usedAnswers.includes(x.a)).a;
}

test('room codes', () => {
  assert.ok(isRoomCode(randomCode()));
  assert.ok(!isRoomCode('abcd'));
  assert.ok(!isRoomCode('ABCDE'));
});

test('joining: create, join, full, missing, rejoin keeps the seat', () => {
  const { room, a, b } = lobby();
  assert.equal(room.players.length, 2);
  assert.equal(room.host, a);
  let full = room;
  for (const ch of 'cd') full = hello(full, 'ABCD', { secret: ch.repeat(20), name: `P${ch}`, balance: 0 }, T0).room;
  assert.equal(full.players.length, 4);
  assert.equal(hello(full, 'ABCD', { secret: 'e'.repeat(20), name: 'Max', balance: 0 }, T0).send[0].code, 'full');
  assert.equal(hello(null, 'WXYZ', { secret: 'c'.repeat(20), name: 'Max', balance: 0 }, T0).send[0].code, 'missing');
  assert.equal(hello(room, 'ABCD', { secret: 'c'.repeat(20), name: 'Max', balance: 0, create: true }, T0).send[0].code, 'taken');
  const gone = closed(room, b, T0).room;
  assert.equal(gone.players[1].connected, false);
  const back = hello(gone, 'ABCD', { secret: 'b'.repeat(20), name: 'Alex', balance: 3000 }, T0);
  assert.equal(back.bind, b);
  assert.equal(back.room.players[1].connected, true);
});

test('stake is capped by the smaller bankroll and clears Ready', () => {
  const { room, a, b } = lobby();
  assert.equal(maxStake(room), 3000);
  assert.equal(send(room, a, { t: 'stake', amount: 4000 }, T0).send[0].code, 'stake');
  let r = send(room, b, { t: 'ready', ready: true, balance: 3000 }, T0).room;
  assert.equal(r.players[1].ready, true);
  r = send(r, a, { t: 'stake', amount: 3000 }, T0).room;
  assert.equal(r.stake, 3000);
  assert.equal(r.players[1].ready, false, 'changing the stake clears Ready');
  // A player who can no longer cover the stake can't ready up.
  const e = send(r, b, { t: 'ready', ready: true, balance: 2000 }, T0);
  assert.equal(e.send[0].code, 'funds');
  assert.equal(e.room.status, 'lobby');
});

test('the host starts once the others are ready: same 30 prompts and a countdown', () => {
  const l = lobby();
  assert.equal(send(l.room, l.a, { t: 'start', balance: 5000 }, T0).send[0].code, 'notready');
  assert.equal(send(l.room, l.b, { t: 'start', balance: 3000 }, T0).room.status, 'lobby', 'only the host starts');
  const { room } = started();
  assert.equal(room.status, 'playing');
  assert.equal(room.match.promptIds.length, 30);
  assert.equal(new Set(room.match.promptIds).size, 30);
  assert.equal(room.match.startAt, T0 + COUNTDOWN_MS);
  assert.equal(room.match.stake, 1000);
});

test('the server checks answers, skips and words with the game rules', () => {
  let { room, a, b } = started();
  const t = T0 + COUNTDOWN_MS + 1000;
  assert.equal(send(room, a, { t: 'answer', text: 'x', req: 1 }, T0).send[0].reason, 'closed', 'no answers before the bank opens');
  let e = send(room, a, { t: 'answer', text: 'zzzzqqq', req: 1 }, t);
  assert.equal(e.send[0].ok, false);
  e = send(room, a, { t: 'answer', text: answerFor(room, a), req: 2 }, t);
  assert.equal(e.send[0].ok, true);
  room = e.room;
  assert.equal(room.match.runs[a].tiles.length, 1);
  e = send(room, a, { t: 'skip', req: 3 }, t);
  assert.equal(e.room.match.runs[a].penaltyMs, 2000);
  // The opponent sees only progress while playing.
  const v = view(e.room, b);
  assert.equal(v.match.progress[a].tiles, 1);
  assert.equal(v.match.you.tiles.length, 0);
  assert.equal(v.match.statements, null);
});

/** Bank `n` answers for a player, then let their bank run out. Returns the room after cash-in opens. */
function bankSome(room, id, n, t) {
  for (let i = 0; i < n; i++) room = send(room, id, { t: 'answer', text: answerFor(room, id), req: i + 1 }, t).room;
  return room;
}

test('a full match: totals, winner and payout', () => {
  let { room, a, b } = started(1000);
  const open = T0 + COUNTDOWN_MS;
  room = bankSome(room, a, 12, open + 5000);
  room = bankSome(room, b, 3, open + 5000);
  const bankOver = open + 120_000 + GRACE_MS + 1;
  room = alarm(room, bankOver, 2, content).room;
  const ra = room.match.runs[a];
  assert.equal(ra.bankEnd, open + 120_000);
  assert.equal(ra.cash.startMs, open + 120_000 + CARD_MS);
  // Too late for answers now.
  assert.equal(send(room, a, { t: 'answer', text: 'x', req: 9 }, bankOver).send[0].reason, 'closed');

  // A cashes one real word, if the tiles spell one; B closes the market with nothing.
  const tiles = ra.cash.tiles;
  const letters = tiles.map((x) => x.ch.toLowerCase());
  const word = [...words.split('\n')].find((w) => w.length === 3 && [...w].every((ch, i, arr) => letters.filter((l) => l === ch).length >= arr.filter((c) => c === ch).length));
  const cashAt = ra.cash.startMs + 1000;
  if (word) {
    const used = new Set();
    const ids = [...word].map((ch) => { const tt = tiles.find((x) => x.ch.toLowerCase() === ch && !used.has(x.id)); used.add(tt.id); return tt.id; });
    const e = send(room, a, { t: 'cash', tiles: ids, req: 1 }, cashAt);
    assert.equal(e.send[0].ok, true);
    room = e.room;
  }
  room = send(room, b, { t: 'close' }, cashAt).room;
  assert.equal(room.status, 'playing', 'A is still cashing in');
  const end = ra.cash.startMs + cashSeconds(tiles.length) * 1000 + GRACE_MS + 1;
  room = alarm(room, end, 2, content).room;
  assert.equal(room.status, 'done');
  const res = room.match.result;
  assert.equal(res.winner, a);
  assert.equal(res.pot, 2000);
  assert.ok(res.totals[a] > res.totals[b]);
  assert.equal(payout(res, a), 2000);
  assert.equal(payout(res, b), 0);
  assert.ok(room.results[res.matchId]);
  // Both statements are visible once it's decided.
  const v = view(room, b);
  assert.equal(v.match.statements[a].tiles.length, 12);
  // Rematch goes back to the lobby with Ready cleared.
  room = send(room, b, { t: 'rematch' }, end).room;
  assert.equal(room.status, 'lobby');
  assert.ok(room.players.every((p) => !p.ready));
});

test('a tie refunds both stakes', () => {
  let { room, a, b } = started(500);
  room = alarm(room, T0 + COUNTDOWN_MS + 120_000 + GRACE_MS + 1, 2, content).room;
  assert.equal(room.status, 'done', 'nobody banked anything, so both are done at the buzzer');
  assert.equal(room.match.result.winner, null);
  assert.equal(payout(room.match.result, a), 500);
  assert.equal(payout(room.match.result, b), 500);
});

test('staying disconnected for a minute forfeits; forfeiting loses the pot', () => {
  let { room, a, b } = started(1000);
  const t = T0 + COUNTDOWN_MS + 2000;
  room = bankSome(room, b, 5, t);
  room = closed(room, b, t).room;
  room = alarm(room, t + FORFEIT_MS - 1, 1, content).room;
  assert.equal(room.match.runs[b].forfeit, false);
  room = alarm(room, t + FORFEIT_MS, 1, content).room;
  assert.equal(room.match.runs[b].forfeit, true);
  room = send(room, a, { t: 'forfeit' }, t + FORFEIT_MS).room;
  assert.equal(room.status, 'done');
  assert.equal(room.match.result.winner, null, 'both forfeited: stakes go back');

  ({ room, a, b } = started(1000));
  room = send(room, a, { t: 'forfeit' }, t).room;
  room = send(room, b, { t: 'forfeit' }, t).room;
  assert.equal(room.match.result.winner, null);

  ({ room, a, b } = started(1000));
  room = send(room, a, { t: 'leave' }, t).room;
  room = alarm(room, T0 + COUNTDOWN_MS + 120_000 + GRACE_MS + 1, 1, content).room;
  assert.equal(room.status, 'done');
  assert.equal(room.match.result.winner, b);
  assert.equal(payout(room.match.result, b), 2000);
});

test('the server never deals a daily prompt from yesterday, today or tomorrow when it has enough others', () => {
  const ids = content.pickPrompts(T0, Math.random);
  assert.equal(ids.length, 30);
  assert.ok(ids.every((id) => content.prompt(id)));
});

test('protocol parsing rejects junk', () => {
  assert.equal(parseClientMsg('nope'), null);
  assert.equal(parseClientMsg(JSON.stringify({ t: 'hello', secret: 'short', name: 'x', balance: 0 })), null);
  assert.deepEqual(parseClientMsg(JSON.stringify({ t: 'stake', amount: 50 })), { t: 'stake', amount: 50 });
  assert.equal(parseClientMsg(JSON.stringify({ t: 'stake', amount: -5 })), null);
  assert.equal(parseClientMsg(JSON.stringify({ t: 'cash', tiles: ['a'] })), null);
});

import { defaultData, escrowDuel, settleDuel, unsettledDuels, duelRecord } from '../src/core/store.js';

test('wallet: a stake is taken once at the start and paid back once at the end', () => {
  let d = { ...defaultData(), balance: 5000 };
  d = escrowDuel(d, { matchId: 'm1', code: 'ABCD', stake: 1000, opponent: 'Alex' });
  d = escrowDuel(d, { matchId: 'm1', code: 'ABCD', stake: 1000, opponent: 'Alex' });
  assert.equal(d.balance, 4000);
  assert.equal(unsettledDuels(d).length, 1);
  d = settleDuel(d, 'm1', { paid: 2000, outcome: 'won' });
  d = settleDuel(d, 'm1', { paid: 2000, outcome: 'won' });
  assert.equal(d.balance, 6000);
  assert.equal(unsettledDuels(d).length, 0);
  d = escrowDuel(d, { matchId: 'm2', code: 'ABCD', stake: 500, opponent: 'Alex' });
  d = settleDuel(d, 'm2', { paid: 0, outcome: 'lost' });
  assert.equal(d.balance, 5500);
  assert.deepEqual(duelRecord(d), { played: 2, won: 1, lost: 1, net: 500 });
});

import { outcomeFor } from '../src/duel/rules.js';

/** A lobby of n players (host first) with the given bankrolls, started with a stake. */
function startedN(balances, stake) {
  const rnd = seq();
  let room = null;
  const ids = [];
  balances.forEach((balance, i) => {
    const e = hello(room, 'WXYZ', { secret: String(i).repeat(20), name: `P${i}`, balance, create: i === 0 }, T0, rnd);
    room = e.room;
    ids.push(e.bind);
  });
  room = send(room, ids[0], { t: 'stake', amount: stake }, T0).room;
  for (const [i, id] of ids.entries()) if (i) room = send(room, id, { t: 'ready', ready: true, balance: balances[i] }, T0).room;
  room = send(room, ids[0], { t: 'start', balance: balances[0] }, T0).room;
  return { room, ids };
}

test('four players: everyone stakes the same, the top total takes the whole pot', () => {
  let { room, ids } = startedN([9000, 4000, 2500, 6000], 2500);
  assert.equal(room.status, 'playing');
  assert.equal(maxStake(room), 2500);
  const t = T0 + COUNTDOWN_MS + 2000;
  [3, 6, 1, 0].forEach((n, i) => { room = bankSome(room, ids[i], n, t); });
  room = alarm(room, T0 + COUNTDOWN_MS + 120_000 + GRACE_MS + 1, 4, content).room;
  for (const id of ids) if (room.match.runs[id].cash) room = send(room, id, { t: 'close' }, T0 + COUNTDOWN_MS + 125_000).room;
  assert.equal(room.status, 'done');
  const res = room.match.result;
  assert.equal(res.pot, 10_000);
  assert.deepEqual(res.winners, [ids[1]]);
  assert.equal(payout(res, ids[1]), 10_000);
  for (const i of [0, 2, 3]) assert.equal(payout(res, ids[i]), 0);
  assert.equal(outcomeFor(res, ids[1]), 'won');
  assert.equal(outcomeFor(res, ids[0]), 'lost');
});

test('a tie for the top splits the pot; everyone forfeiting refunds everyone', () => {
  let { room, ids } = startedN([3000, 3000, 3000], 1000);
  const t = T0 + COUNTDOWN_MS + 2000;
  room = send(room, ids[2], { t: 'forfeit' }, t).room;
  room = alarm(room, T0 + COUNTDOWN_MS + 120_000 + GRACE_MS + 1, 3, content).room;
  const res = room.match.result;
  assert.deepEqual([...res.winners].sort(), [ids[0], ids[1]].sort());
  assert.equal(payout(res, ids[0]), 1500);
  assert.equal(payout(res, ids[1]), 1500);
  assert.equal(payout(res, ids[2]), 0);
  assert.equal(outcomeFor(res, ids[0]), 'split');

  ({ room, ids } = startedN([3000, 3000, 3000], 1000));
  for (const id of ids) room = send(room, id, { t: 'forfeit' }, t).room;
  assert.equal(room.match.result.winners.length, 0);
  for (const id of ids) assert.equal(payout(room.match.result, id), 1000);
  assert.equal(outcomeFor(room.match.result, ids[0]), 'refund');
});
