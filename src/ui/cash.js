/**
 * The cash on the home screen: the bankroll drawn as $100 bills.
 * Every 100 bills ($10,000) is a strapped brick, the way banks band them, and
 * the bills left over sit in a loose stack whose height follows the count.
 * The pile tops out at 10 bricks ($100,000); a bigger bankroll looks the same.
 */
const NS = 'http://www.w3.org/2000/svg';

export const BILL = 100;
export const BRICK = 100 * BILL;
export const MAX_BRICKS = 10;

const W = 92;   // bill width on screen
const D = 30;   // depth of a bill's face seen from above
const T = 22;   // thickness of a full brick (100 bills)
const GAP = 6;
const PAD = 8;
const VIEW_W = 4 * W + 3 * GAP + 2 * PAD;
const VIEW_H = 4 * T + D + 2 * PAD + 6;

/** Bricks and loose bills for a bankroll. */
export function cashPile(balance) {
  const bal = Math.max(0, Math.floor(balance || 0));
  if (bal >= MAX_BRICKS * BRICK) return { bricks: MAX_BRICKS, loose: 0 };
  return { bricks: Math.floor(bal / BRICK), loose: Math.floor((bal % BRICK) / BILL) };
}

/** Row sizes from the bottom up for n items stacked as a centred pyramid (n ≤ 10). */
export function pyramidRows(n) {
  let k = 1;
  while ((k * (k + 1)) / 2 < n) k++;
  const rows = [];
  for (let size = k, left = n; left > 0; size--) {
    rows.push(Math.min(size, left));
    left -= size;
  }
  return rows;
}

function el(name, attrs = {}, ...kids) {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...kids);
  return node;
}

/** The face of a $100 bill, seen from above, with its top-left corner at (x, y). */
function billFace(x, y, { strap = false, tilt = 0 } = {}) {
  const g = el('g', { class: 'bill', transform: `translate(${x} ${y})${tilt ? ` rotate(${tilt} ${W / 2} ${D / 2})` : ''}` },
    el('rect', { class: 'bill-paper', width: W, height: D, rx: 1.5 }),
    el('rect', { class: 'bill-frame', x: 3, y: 2.5, width: W - 6, height: D - 5, rx: 1 }),
    el('ellipse', { class: 'bill-oval', cx: W / 2, cy: D / 2, rx: 9, ry: D / 2 - 6 }),
    el('text', { class: 'bill-num', x: 7, y: 11 }, '100'),
    el('text', { class: 'bill-num', x: W - 7, y: D - 5, 'text-anchor': 'end' }, '100'),
  );
  if (strap) g.append(el('rect', { class: 'bill-strap', x: W / 2 - 10, y: 0, width: 20, height: D }));
  return g;
}

/** One stack: `bills` bills (100 makes a strapped brick) standing on y = base. */
function stack(x, base, bills, index) {
  const strap = bills >= 100;
  const t = strap ? T : Math.max(2, (bills / 100) * T);
  const g = el('g', { class: 'stack', style: `--i:${index}` });
  g.append(el('rect', { class: 'stack-edge', x, y: base - t, width: W, height: t, rx: 1.5 }));
  if (t > 3) g.append(el('rect', { class: 'stack-lines', x: x + 1, y: base - t + 1, width: W - 2, height: t - 2, fill: 'url(#bill-edges)' }));
  if (strap) g.append(el('rect', { class: 'bill-strap', x: x + W / 2 - 10, y: base - t, width: 20, height: t }));
  g.append(billFace(x, base - t - D, { strap }));
  // A loose stack's top few bills sit a little askew so a handful still reads as bills.
  if (!strap) {
    const shown = Math.min(bills, 3) - 1;
    for (let i = 0; i < shown; i++) {
      const lift = (i + 1) * 1.2;
      g.append(billFace(x + (i % 2 ? -4 : 5), base - t - D - lift, { tilt: i % 2 ? 2.5 : -3 }));
    }
  }
  return g;
}

/** The pile as an inline SVG. Decorative: the balance is already written beside it. */
export function cashStack(balance) {
  const { bricks, loose } = cashPile(balance);
  const svg = el('svg', { class: 'cash-pile', viewBox: `0 0 ${VIEW_W} ${VIEW_H}`, 'aria-hidden': 'true', focusable: 'false' });
  svg.append(el('defs', {},
    el('pattern', { id: 'bill-edges', width: 4, height: 2, patternUnits: 'userSpaceOnUse' },
      el('rect', { width: 4, height: 1, class: 'edge-line' }),
    ),
  ));
  const ground = VIEW_H - PAD;
  const items = [...Array(bricks).fill(100), ...(loose ? [loose] : [])];
  if (!items.length) {
    svg.append(el('rect', { class: 'cash-empty', x: (VIEW_W - W) / 2, y: ground - D, width: W, height: D, rx: 3 }));
    return svg;
  }
  svg.append(el('ellipse', { class: 'cash-shadow', cx: VIEW_W / 2, cy: ground, rx: Math.min(4, pyramidRows(items.length)[0]) * (W + GAP) / 2 + 4, ry: 5 }));
  let i = 0;
  pyramidRows(items.length).forEach((size, row) => {
    const rowW = size * W + (size - 1) * GAP;
    const left = (VIEW_W - rowW) / 2;
    for (let j = 0; j < size; j++, i++) svg.append(stack(left + j * (W + GAP), ground - row * T, items[i], i));
  });
  return svg;
}
