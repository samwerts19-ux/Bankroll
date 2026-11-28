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
  { id: 'violet', kind: 'accent', name: 'Royal Violet', price: 15000 },
  { id: 'chaching', kind: 'sound', name: 'Cha-ching', price: 0 },
  { id: 'typewriter', kind: 'sound', name: 'Typewriter', price: 7500 },
  { id: 'arcade', kind: 'sound', name: 'Arcade', price: 10000 },
  { id: 'penny', kind: 'badge', name: '🪙 Penny Pincher', price: 5000 },
  { id: 'bull', kind: 'badge', name: '🐂 Bull Market', price: 15000 },
  { id: 'whale', kind: 'badge', name: '🐋 Whale', price: 40000 },
  { id: 'tycoon', kind: 'badge', name: '🎩 Tycoon', price: 60000 },
];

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
