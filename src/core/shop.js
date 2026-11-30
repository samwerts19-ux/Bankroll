// bonus: the percent each owned item adds to every day's bankroll deposit.
// Only tile skins boost; Diamond, accent colors and sounds are purely cosmetic.
// Owning every skin adds +95%. Items count when owned, equipped or not.
export const SHOP_ITEMS = [
  { id: 'ivory', kind: 'tiles', name: 'Ivory', price: 0, bonus: 0 },
  { id: 'mintnote', kind: 'tiles', name: 'Mint Note', price: 4000, bonus: 3 },
  { id: 'copper', kind: 'tiles', name: 'Copper Penny', price: 7000, bonus: 5 },
  { id: 'neon', kind: 'tiles', name: 'Neon Ticker', price: 16500, bonus: 11 },
  { id: 'obsidian', kind: 'tiles', name: 'Obsidian', price: 25000, bonus: 17 },
  { id: 'gold', kind: 'tiles', name: 'Gold Bullion', price: 36000, bonus: 25 },
  { id: 'platinum', kind: 'tiles', name: 'Platinum', price: 50000, bonus: 34 },
  { id: 'diamond', kind: 'tiles', name: 'Diamond', price: 100000, bonus: 0 },
  { id: 'mint', kind: 'accent', name: 'Mint', price: 0, bonus: 0 },
  { id: 'cobalt', kind: 'accent', name: 'Cobalt', price: 4000, bonus: 0 },
  { id: 'ruby', kind: 'accent', name: 'Ruby', price: 6500, bonus: 0 },
  { id: 'saffron', kind: 'accent', name: 'Saffron', price: 6500, bonus: 0 },
  { id: 'pinstripe', kind: 'accent', name: 'Pinstripe', price: 10000, bonus: 0 },
  { id: 'violet', kind: 'accent', name: 'Royal Violet', price: 12500, bonus: 0 },
  { id: 'chaching', kind: 'sound', name: 'Cha-ching', price: 0, bonus: 0 },
  { id: 'typewriter', kind: 'sound', name: 'Typewriter', price: 6500, bonus: 0 },
  { id: 'arcade', kind: 'sound', name: 'Arcade', price: 8000, bonus: 0 },
  { id: 'coins', kind: 'sound', name: 'Coin Drop', price: 12500, bonus: 0 },
  { id: 'ticker', kind: 'sound', name: 'Ticker Tape', price: 20000, bonus: 0 },
  { id: 'bell', kind: 'sound', name: 'Opening Bell', price: 33000, bonus: 0 },
];

// Items taken out of the shop, with what they cost. Anyone who bought one gets the cash back.
export const RETIRED_ITEMS = { penny: 5000, bull: 15000, whale: 40000, tycoon: 60000, marble: 10000 };

// What a player falls back to when the item they had equipped leaves the shop.
const DEFAULT_EQUIPPED = { tiles: 'ivory', accent: 'mint', sound: 'chaching' };

/** Remove retired items from a save and refund them. Returns the amount refunded. */
export function retireItems(data) {
  let refund = 0;
  data.owned = data.owned.filter((id) => {
    if (!(id in RETIRED_ITEMS)) return true;
    refund += RETIRED_ITEMS[id];
    return false;
  });
  for (const [kind, id] of Object.entries(data.equipped)) {
    if (id in RETIRED_ITEMS && kind in DEFAULT_EQUIPPED) data.equipped[kind] = DEFAULT_EQUIPPED[kind];
  }
  if ('badge' in data.equipped) {
    const { badge, ...rest } = data.equipped;
    data.equipped = rest;
  }
  data.balance += refund;
  return refund;
}

const byId = new Map(SHOP_ITEMS.map((i) => [i.id, i]));
export const itemById = (id) => byId.get(id);

/** Total bankroll bonus, in percent, from the items a player owns. */
export function portfolioBonus(owned = []) {
  return owned.reduce((sum, id) => sum + (byId.get(id)?.bonus ?? 0), 0);
}

/** What a day's total puts into the bankroll once the portfolio bonus is added. */
export function deposit(total, bonusPct) {
  const bonus = Math.round((total * bonusPct) / 100);
  return { bonusPct, bonus, deposit: total + bonus };
}

export function buy(data, id) {
  const item = byId.get(id);
  if (!item) return { ok: false, reason: 'missing' };
  if (data.owned.includes(id)) return { ok: false, reason: 'owned' };
  if (data.balance < item.price) return { ok: false, reason: 'funds' };
  data.balance -= item.price;
  data.owned.push(id);
  return { ok: true };
}

export function equip(data, id) {
  const item = byId.get(id);
  if (!item || !data.owned.includes(id)) return false;
  data.equipped[item.kind] = id;
  return true;
}
