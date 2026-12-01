import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBook, memoryDb, cleanProfile, cleanName, normalizeCode, isFriendCode, randomFriendCode, MAX_FRIENDS, CODE_ALPHABET, ONLINE_MS, INVITE_MS } from '../src/friends/book.js';
import { friendProfile } from '../src/friends/profile.js';
import { defaultData, recordDay } from '../src/core/store.js';

const KEY_A = 'a'.repeat(64);
const KEY_B = 'b'.repeat(64);
const KEY_C = 'c'.repeat(64);

function setup() {
  let n = 0;
  const codes = ['AAAAAA', 'BBBBBB', 'CCCCCC', 'DDDDDD', 'EEEEEE'];
  let t = 1000;
  return makeBook(memoryDb(), { now: () => ++t, newCode: () => codes[n++ % codes.length] });
}

test('friend codes avoid look-alike characters', () => {
  for (const ch of 'IO01') assert.ok(!CODE_ALPHABET.includes(ch));
  for (let i = 0; i < 50; i++) assert.ok(isFriendCode(randomFriendCode()));
  assert.equal(normalizeCode(' k7q-m2p '), 'K7QM2P');
  assert.ok(!isFriendCode('K7QM2'));
  assert.ok(!isFriendCode('K7QM2O'));
});

test('names are trimmed, single-spaced and capped', () => {
  assert.equal(cleanName('  Sam   W  '), 'Sam W');
  assert.equal(cleanName('a\u0000b'), 'ab');
  assert.equal(cleanName('   '), null);
  assert.equal(cleanName(42), null);
  assert.equal(cleanName('x'.repeat(40)).length, 20);
});

test('profiles keep only sane numbers', () => {
  assert.deepEqual(cleanProfile({ name: 'Sam', balance: 1234.6, earned: -5, streak: 'x', day: '2026-11-29', dayTotal: 800 }),
    { name: 'Sam', balance: 1235, earned: 0, day: '2026-11-29', dayTotal: 800 });
  assert.deepEqual(cleanProfile({ balance: Infinity, day: 'today' }), {});
  assert.deepEqual(cleanProfile({ day: null }), { day: null, dayTotal: null });
  assert.equal(cleanProfile({ balance: 1e20 }).balance, 1e12);
  assert.deepEqual(cleanProfile(null), {});
});

test('a new player needs a name and gets a code', () => {
  const book = setup();
  assert.deepEqual(book.sync(KEY_A, { profile: { balance: 5 } }), { error: 'name' });
  assert.deepEqual(book.sync(KEY_A, { profile: { name: 'Sam', balance: 5 } }), { code: 'AAAAAA', invites: [] });
  // Same key, same player: the code never changes, and the name can be left out.
  assert.deepEqual(book.sync(KEY_A, { profile: { balance: 9 } }), { code: 'AAAAAA', invites: [] });
  assert.equal(book.list(KEY_A).me.balance, 9);
  assert.equal(book.list(KEY_A).me.name, 'Sam');
});

test('a short or missing key is refused', () => {
  const book = setup();
  assert.deepEqual(book.sync('short', { profile: { name: 'Sam' } }), { error: 'auth' });
  assert.deepEqual(book.list(undefined), { error: 'auth' });
});

test('codes that are taken are skipped', () => {
  const codes = ['AAAAAA', 'AAAAAA', 'BBBBBB'];
  let i = 0;
  const book = makeBook(memoryDb(), { newCode: () => codes[i++] });
  assert.equal(book.sync(KEY_A, { profile: { name: 'A' } }).code, 'AAAAAA');
  assert.equal(book.sync(KEY_B, { profile: { name: 'B' } }).code, 'BBBBBB');
});

test('adding a friend is mutual and shows their live numbers', () => {
  const book = setup();
  book.sync(KEY_A, { profile: { name: 'Sam', balance: 100, earned: 100 } });
  book.sync(KEY_B, { profile: { name: 'Jo', balance: 5000, earned: 7000, streak: 3, day: '2026-11-29', dayTotal: 1200 } });
  const r = book.add(KEY_A, { code: 'bbb-bbb' });
  assert.equal(r.added.name, 'Jo');
  assert.equal(r.already, false);
  assert.deepEqual(r.friends.map((f) => f.name), ['Jo']);
  assert.equal(r.friends[0].earned, 7000);
  assert.equal(r.friends[0].dayTotal, 1200);
  assert.equal(r.friends[0].key, undefined, 'the secret hash is never shared');
  // Jo sees Sam without accepting anything.
  assert.deepEqual(book.list(KEY_B).friends.map((f) => f.name), ['Sam']);
  // Live: Jo's next sync is what Sam sees next.
  book.sync(KEY_B, { profile: { balance: 6500 } });
  assert.equal(book.list(KEY_A).friends[0].balance, 6500);
  // Adding again is harmless.
  assert.equal(book.add(KEY_A, { code: 'BBBBBB' }).already, true);
  assert.equal(book.list(KEY_A).friends.length, 1);
});

test('friends are listed richest first', () => {
  const book = setup();
  book.sync(KEY_A, { profile: { name: 'Sam' } });
  book.sync(KEY_B, { profile: { name: 'Jo', balance: 10 } });
  book.sync(KEY_C, { profile: { name: 'Al', balance: 900 } });
  book.add(KEY_A, { code: 'BBBBBB' });
  assert.deepEqual(book.add(KEY_A, { code: 'CCCCCC' }).friends.map((f) => f.name), ['Al', 'Jo']);
});

test('bad adds explain themselves', () => {
  const book = setup();
  book.sync(KEY_A, { profile: { name: 'Sam' } });
  assert.deepEqual(book.add(KEY_A, { code: 'nope' }), { error: 'code' });
  assert.deepEqual(book.add(KEY_A, { code: 'AAAAAA' }), { error: 'self' });
  assert.deepEqual(book.add(KEY_A, { code: 'ZZZZZZ' }), { error: 'unknown' });
  assert.deepEqual(book.add(KEY_B, { code: 'AAAAAA' }), { error: 'name' }, 'a stranger must pick a name first');
});

test('removing a friend removes it for both', () => {
  const book = setup();
  book.sync(KEY_A, { profile: { name: 'Sam' } });
  book.sync(KEY_B, { profile: { name: 'Jo' } });
  book.add(KEY_A, { code: 'BBBBBB' });
  assert.deepEqual(book.remove(KEY_B, { code: 'AAAAAA' }).friends, []);
  assert.deepEqual(book.list(KEY_A).friends, []);
});

test('friend lists are capped', () => {
  let i = 0;
  const newCode = () => { let n = i++, s = ''; for (let k = 0; k < 6; k++) { s += CODE_ALPHABET[n % 32]; n = Math.floor(n / 32); } return s; };
  const book = makeBook(memoryDb(), { newCode });
  const keys = Array.from({ length: MAX_FRIENDS + 2 }, (_, n) => String(n).padStart(32, 'k'));
  const codes = keys.map((k, n) => book.sync(k, { profile: { name: `P${n}` } }).code);
  for (let n = 1; n <= MAX_FRIENDS; n++) assert.ok(!book.add(keys[0], { code: codes[n] }).error);
  assert.deepEqual(book.add(keys[0], { code: codes[MAX_FRIENDS + 1] }), { error: 'full' });
});

test('the device shares its bankroll, daily earnings, streak and latest day', () => {
  let data = { ...defaultData(), settings: { muted: false, name: 'Sam' } };
  assert.deepEqual(friendProfile(data, '2026-11-29'), { name: 'Sam', balance: 0, earned: 0, streak: 0, day: null, dayTotal: null });
  data = recordDay(data, '2026-11-28', { total: 1000, words: 3, tilesBanked: 8 });
  data = recordDay(data, '2026-11-29', { total: 500, words: 2, tilesBanked: 5 });
  data.balance -= 200; // spent in the shop: the bankroll drops, lifetime earnings don't
  const p = friendProfile(data, '2026-11-29');
  assert.equal(p.balance, 1300);
  assert.equal(p.earned, 1500);
  data = recordDay(data, '2026-11-30', { total: 1200, words: 3, tilesBanked: 8, detail: { bonusWord: 'landlord', bonusFound: true } });
  assert.equal(friendProfile(data, '2026-11-30').earned, 2100); // the +$600 word bonus isn't counted
  assert.equal(p.streak, 2);
  assert.equal(p.day, '2026-11-29');
  assert.equal(p.dayTotal, 500);
});

test('friend calls tell a network failure, a refusal and a server crash apart', async () => {
  const { friendsCall, friendError } = await import('../src/friends/client.js');
  const opts = (fetchFn) => ({ fetchFn, server: () => 'http://x', secret: () => 's'.repeat(32) });
  const quiet = console.warn;
  console.warn = () => {};
  try {
    const down = await friendsCall('list', {}, opts(async () => { throw new TypeError('Failed to fetch'); }));
    assert.equal(down, null);
    assert.match(friendError(down), /Can't reach the server/);

    const refused = await friendsCall('add', {}, opts(async () => ({ status: 400, json: async () => ({ error: 'unknown' }) })));
    assert.equal(friendError(refused), 'No player has that code');

    const crashed = await friendsCall('list', {}, opts(async () => ({ status: 500, json: async () => { throw new SyntaxError('html'); } })));
    assert.deepEqual(crashed, { error: 'http', status: 500 });
    assert.match(friendError(crashed), /friends server had a problem \(http 500\)/);

    let sent = null;
    const ok = await friendsCall('sync', { profile: { name: 'Sam' } }, opts(async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return { status: 200, json: async () => ({ code: 'AAAAAA' }) }; }));
    assert.deepEqual(ok, { code: 'AAAAAA' });
    assert.equal(sent.url, 'http://x/friends/sync');
    assert.equal(sent.body.secret.length, 32);
    assert.equal(sent.body.profile.name, 'Sam');
  } finally {
    console.warn = quiet;
  }
});

test('a friend is online while their page checks in', () => {
  let t = 1_000_000;
  let n = 0;
  const book = makeBook(memoryDb(), { now: () => t, newCode: () => ['AAAAAA', 'BBBBBB'][n++] });
  book.sync(KEY_A, { profile: { name: 'Sam' } });
  book.sync(KEY_B, { profile: { name: 'Jo' } });
  book.add(KEY_A, { code: 'BBBBBB' });
  assert.equal(book.list(KEY_A).friends[0].online, true);
  t += ONLINE_MS + 1;
  book.sync(KEY_A, {}); // only Sam checks in
  assert.equal(book.list(KEY_A).friends[0].online, false);
  assert.equal(book.list(KEY_B).friends[0].online, true);
});

test('friends can invite each other into a match room', () => {
  let t = 5_000_000;
  let n = 0;
  const book = makeBook(memoryDb(), { now: () => t, newCode: () => ['AAAAAA', 'BBBBBB', 'CCCCCC'][n++] });
  book.sync(KEY_A, { profile: { name: 'Sam' } });
  book.sync(KEY_B, { profile: { name: 'Jo' } });
  book.sync(KEY_C, { profile: { name: 'Al' } });
  book.add(KEY_A, { code: 'BBBBBB' });
  assert.deepEqual(book.invite(KEY_A, { code: 'CCCCCC', room: 'WXYZ' }), { error: 'notfriend' });
  assert.deepEqual(book.invite(KEY_A, { code: 'BBBBBB', room: 'no' }), { error: 'room' });
  assert.deepEqual(book.invite(KEY_A, { code: 'BBBBBB', room: 'WXYZ' }), { ok: true });
  assert.deepEqual(book.sync(KEY_B, {}).invites, [{ from: 'AAAAAA', name: 'Sam', room: 'WXYZ', at: t }]);
  assert.equal(book.list(KEY_B).invites.length, 1);
  assert.deepEqual(book.list(KEY_A).invites, [], 'the sender has none');
  // A newer invite from the same friend replaces the old one.
  t += 1000;
  book.invite(KEY_A, { code: 'BBBBBB', room: 'QRST' });
  assert.deepEqual(book.sync(KEY_B, {}).invites.map((i) => i.room), ['QRST']);
  // Dismissing clears it; so does time.
  book.dismiss(KEY_B, { code: 'AAAAAA' });
  assert.deepEqual(book.sync(KEY_B, {}).invites, []);
  book.invite(KEY_A, { code: 'BBBBBB', room: 'QRST' });
  t += INVITE_MS + 1;
  assert.deepEqual(book.sync(KEY_B, {}).invites, []);
});

test('the statement is titled with the player name', async () => {
  const { statementTitle } = await import('../src/ui/screens.js');
  assert.equal(statementTitle('Steph'), "Steph's Statement");
  assert.equal(statementTitle('James'), "James' Statement");
  assert.equal(statementTitle('  '), 'Statement');
  assert.equal(statementTitle(undefined), 'Statement');
});
