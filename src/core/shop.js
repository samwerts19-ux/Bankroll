export const SHOP_ITEMS = [
  { id: 'ivory', kind: 'tiles', name: 'Ivory', price: 0 },
  { id: 'mintnote', kind: 'tiles', name: 'Mint Note', price: 5000 },
  { id: 'marble', kind: 'tiles', name: 'Marble', price: 12000 },
  { id: 'neon', kind: 'tiles', name: 'Neon Ticker', price: 20000 },
  { id: 'obsidian', kind: 'tiles', name: 'Obsidian', price: 30000 },
  { id: 'gold', kind: 'tiles', name: 'Gold Bullion', price: 60000 },
  { id: 'mint', kind: 'accent', name: 'Mint', price: 0 },
  { id: 'cobalt', kind: 'accent', name: 'Cobalt', price: 5000 },
  { id: 'ruby', kind: 'accent', name: 'Ruby', price: 8000 },
  { id: 'saffron', kind: 'accent', name: 'Saffron', price: 8000 },
  { id: 'pinstripe', kind: 'accent', name: 'Pinstripe', price: 12000 },
  { id: 'violet', kind: 'accent', name: 'Royal Violet', price: 15000 },
  { id: 'chaching', kind: 'sound', name: 'Cha-ching', price: 0 },
  { id: 'typewriter', kind: 'sound', name: 'Typewriter', price: 7500 },
  { id: 'arcade', kind: 'sound', name: 'Arcade', price: 10000 },
  { id: 'coins', kind: 'sound', name: 'Coin Drop', price: 15000 },
  { id: 'ticker', kind: 'sound', name: 'Ticker Tape', price: 25000 },
  { id: 'bell', kind: 'sound', name: 'Opening Bell', price: 40000 },
];

// Items taken out of the shop, with what they cost. Anyone who bought one gets the cash back.
export const RETIRED_ITEMS = { penny: 5000, bull: 15000, whale: 40000, tycoon: 60000 };

/** Remove retired items from a save and refund them. Returns the amount refunded. */
export function retireItems(data) {
  let refund = 0;
  data.owned = data.owned.filter((id) => {
    if (!(id in RETIRED_ITEMS)) return true;
    refund += RETIRED_ITEMS[id];
    return false;
  });
  if ('badge' in data.equipped) {
    const { badge, ...rest } = data.equipped;
    data.equipped = rest;
  }
  data.balance += refund;
  return refund;
}

const byId = new Map(SHOP_ITEMS.map((i) => [i.id, i]));
export const itemById = (id) => byId.get(id);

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
