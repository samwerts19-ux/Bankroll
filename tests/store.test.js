import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, defaultData, recordDay, stats } from '../src/core/store.js';
import { SHOP_ITEMS, buy, equip, retireItems } from '../src/core/shop.js';

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}
const result = (total, words = ['cat'], tilesBanked = 4) => ({ total, words, tilesBanked, longest: words[0] });

test('corruptStorageResets', () => {
  const store = createStore(memoryStorage({ bankroll: '{not json' }));
  assert.deepEqual(store.load(), defaultData());
  const old = createStore(memoryStorage({ bankroll: JSON.stringify({ v: 0, balance: 'lots' }) }));
  assert.deepEqual(old.load(), defaultData());
});

test('save and load round-trip', () => {
  const storage = memoryStorage();
  const store = createStore(storage);
  const d = defaultData();
  d.balance = 1234;
  store.save(d);
  assert.equal(createStore(storage).load().balance, 1234);
});

test('resumesInProgressRound', () => {
  const storage = memoryStorage();
  const d = defaultData();
  d.inProgress = { dateKey: '2026-12-01', phase: 'bank', bank: { tiles: ['O'], startMs: 5 }, cash: null };
  createStore(storage).save(d);
  assert.deepEqual(createStore(storage).load().inProgress, d.inProgress);
});

test('recording a day adds cash once', () => {
  let d = defaultData();
  d = recordDay(d, '2026-12-01', result(1500));
  d = recordDay(d, '2026-12-01', result(9999));
  assert.equal(d.balance, 1500);
  assert.equal(d.days['2026-12-01'].total, 1500);
  assert.equal(d.inProgress, null);
});

test('streak counts consecutive days ending today or yesterday', () => {
  let d = defaultData();
  for (const k of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-05', '2026-12-06']) d = recordDay(d, k, result(100, ['strange']));
  assert.equal(stats(d, '2026-12-06').streak, 2);
  assert.equal(stats(d, '2026-12-07').streak, 2);
  assert.equal(stats(d, '2026-12-08').streak, 0);
  const s = stats(d, '2026-12-06');
  assert.equal(s.bestStreak, 3);
  assert.equal(s.played, 5);
  assert.equal(s.totalEarned, 500);
  assert.equal(s.longestWord, 'strange');
});

test('shop: prices in range, free defaults owned, buy and equip', () => {
  for (const it of SHOP_ITEMS) if (it.price) assert.ok(it.price >= 4000 && (it.price <= 50000 || it.id === 'diamond'), it.id);
  const d = defaultData();
  for (const id of ['ivory', 'mint', 'chaching']) assert.ok(d.owned.includes(id));
  const gold = SHOP_ITEMS.find((i) => i.id === 'gold');
  assert.deepEqual(buy(d, 'gold'), { ok: false, reason: 'funds' });
  d.balance = gold.price + 1;
  assert.deepEqual(buy(d, 'gold'), { ok: true });
  assert.equal(d.balance, 1);
  assert.deepEqual(buy(d, 'gold'), { ok: false, reason: 'owned' });
  equip(d, 'gold');
  assert.equal(d.equipped.tiles, 'gold');
  assert.equal(equip(d, 'neon'), false, 'cannot equip unowned');
});

test('recordDay keeps receipt detail for the day', () => {
  const detail = { number: 4, wordValues: [{ word: 'cat', value: 100 }], banked: [{ prompt: 'p', answer: 'Ohio', letter: 'O' }], interest: 100 };
  const d = recordDay(defaultData(), '2026-12-01', { ...result(200), detail });
  assert.deepEqual(d.days['2026-12-01'].detail, detail);
});

test('shop: eight tile skins, six accents and six sounds, no badges', () => {
  const counts = { tiles: 8, accent: 6, sound: 6 };
  for (const kind of Object.keys(counts)) {
    assert.equal(SHOP_ITEMS.filter((i) => i.kind === kind).length, counts[kind], kind);
  }
  assert.deepEqual([...new Set(SHOP_ITEMS.map((i) => i.kind))].sort(), ['accent', 'sound', 'tiles']);
  assert.equal(new Set(SHOP_ITEMS.map((i) => i.id)).size, SHOP_ITEMS.length, 'ids are unique');
});

test('retired badges are refunded and unequipped', () => {
  const d = { ...defaultData(), balance: 100, owned: ['ivory', 'mint', 'chaching', 'penny', 'whale'], equipped: { tiles: 'ivory', accent: 'mint', sound: 'chaching', badge: 'whale' } };
  assert.equal(retireItems(d), 45000);
  assert.equal(d.balance, 45100);
  assert.deepEqual(d.owned, ['ivory', 'mint', 'chaching']);
  assert.deepEqual(d.equipped, { tiles: 'ivory', accent: 'mint', sound: 'chaching' });
  assert.equal(retireItems(d), 0, 'a second pass refunds nothing');
  assert.equal(d.balance, 45100);
});

test('owning every item adds +95% to bankroll deposits, all from tile skins', async () => {
  const { portfolioBonus } = await import('../src/core/shop.js');
  assert.equal(portfolioBonus(SHOP_ITEMS.map((i) => i.id)), 95);
  assert.equal(portfolioBonus(defaultData().owned), 0);
  const cosmetic = new Set(['diamond']);
  for (const i of SHOP_ITEMS) {
    const boosts = i.kind === 'tiles' && i.price > 0 && !cosmetic.has(i.id);
    assert.equal(i.bonus > 0, boosts, `${i.id} bonus`);
  }
});

test('shop tiers: Platinum above Gold, Diamond at $100,000 and purely cosmetic', () => {
  const tiles = SHOP_ITEMS.filter((i) => i.kind === 'tiles').map((i) => i.id);
  assert.deepEqual(tiles.slice(-3), ['gold', 'platinum', 'diamond']);
  const get = (id) => SHOP_ITEMS.find((i) => i.id === id);
  assert.deepEqual([get('gold').price, get('gold').bonus], [36000, 25]);
  assert.deepEqual([get('platinum').price, get('platinum').bonus], [50000, 34]);
  assert.deepEqual([get('diamond').price, get('diamond').bonus], [100000, 0]);
  assert.equal(get('marble'), undefined);
});

test('Marble is refunded and an equipped Marble falls back to Ivory', () => {
  const d = { ...defaultData(), balance: 0, owned: ['ivory', 'mint', 'chaching', 'marble', 'neon'], equipped: { tiles: 'marble', accent: 'mint', sound: 'chaching' } };
  assert.equal(retireItems(d), 10000);
  assert.equal(d.balance, 10000);
  assert.deepEqual(d.owned, ['ivory', 'mint', 'chaching', 'neon']);
  assert.equal(d.equipped.tiles, 'ivory');
  assert.equal(retireItems(d), 0);
});

test('portfolio bonus boosts the bankroll, not the day score', () => {
  let d = defaultData();
  d.owned.push('platinum', 'cobalt'); // +34%, accents add nothing
  d = recordDay(d, '2026-12-01', result(1000));
  const day = d.days['2026-12-01'];
  assert.equal(day.total, 1000);
  assert.equal(day.bonusPct, 34);
  assert.equal(day.bonus, 340);
  assert.equal(day.deposit, 1340);
  assert.equal(d.balance, 1340);
  const s = stats(d, '2026-12-01');
  assert.equal(s.bestDay, 1000);
  assert.equal(s.totalEarned, 1340);
});

test('bonus counts owned items whether or not they are equipped', () => {
  let d = defaultData();
  d.owned.push('obsidian');
  assert.equal(d.equipped.tiles, 'ivory');
  d = recordDay(d, '2026-12-01', result(500));
  assert.equal(d.balance, 585);
});

test('all-time earnings leave out the word-of-the-day and portfolio bonuses', () => {
  let d = defaultData();
  d.owned.push('platinum'); // +34% on deposits
  d = recordDay(d, '2026-12-01', { total: 1600, words: [], tilesBanked: 8, detail: { bonusWord: 'landlord', bonusFound: true } });
  d = recordDay(d, '2026-12-02', { total: 900, words: [], tilesBanked: 6, detail: { bonusWord: 'latitude', bonusFound: false } });
  d = recordDay(d, '2026-12-03', { total: 500, words: [], tilesBanked: 4 }); // a day from before the word of the day
  d.balance -= 1000; // shop spending doesn't touch it
  const s = stats(d, '2026-12-03');
  assert.equal(s.allTime, 1000 + 900 + 500);
  assert.ok(s.totalEarned > s.allTime);
});

test('all-time earnings take out what the word paid that day ($600 before 2026-12-01, $800 after)', () => {
  let d = defaultData();
  d = recordDay(d, '2026-11-30', { total: 1600, words: [], tilesBanked: 8, detail: { bonusWord: 'landlord', bonusFound: true } });
  d = recordDay(d, '2026-12-01', { total: 1800, words: [], tilesBanked: 8, detail: { bonusWord: 'latitude', bonusFound: true, bonusValue: 800 } });
  assert.equal(stats(d, '2026-12-01').allTime, 1000 + 1000);
});
