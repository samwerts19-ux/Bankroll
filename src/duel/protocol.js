/**
 * Match messages: JSON over one WebSocket per player.
 *
 * The client says hello first with its rejoin secret (kept in localStorage, so a
 * reload or a dropped connection gets the same seat back) and its current bankroll.
 * The server answers `welcome`, then sends the room after every change. Actions
 * that need an answer carry `req`, echoed back in `result`. Every server message
 * carries the server's clock (`now`) so both players' timers line up.
 *
 * Client → server:
 *   hello   { secret, name, balance, create? }
 *   stake   { amount }               propose a wager (clears both players' Ready)
 *   ready   { ready, balance }       accept the current stake and get ready
 *   start   { balance }              host only: start once 2–4 players are in and the others are ready
 *   answer  { text, req }            bank phase
 *   skip    { req }
 *   cash    { tiles: [ids], req }    cash-in phase
 *   refund  { index, req }
 *   close   {}                       close the market early
 *   forfeit {}  rematch {}  leave {}  ping { c }
 *
 * Server → client:
 *   welcome { you }   state { room }   result { req, ok, ... }
 *   error { code: missing|taken|full|started }   notice { code: stake|funds|notready }   pong { c, s }
 */

const MAX_MSG = 4096;

export function parseClientMsg(raw) {
  if (typeof raw !== 'string' || raw.length > MAX_MSG) return null;
  let m;
  try { m = JSON.parse(raw); } catch { return null; }
  if (!m || typeof m !== 'object') return null;
  const str = (v, max) => typeof v === 'string' && v.length <= max;
  const int = (v) => Number.isInteger(v);
  const num = (v) => typeof v === 'number' && Number.isFinite(v);
  const req = int(m.req) ? m.req : 0;
  switch (m.t) {
    case 'hello':
      return str(m.secret, 64) && m.secret.length >= 16 && str(m.name, 64) && num(m.balance)
        ? { t: 'hello', secret: m.secret, name: m.name, balance: m.balance, create: m.create === true }
        : null;
    case 'stake':
      return int(m.amount) && m.amount >= 0 && m.amount <= 1e12 ? { t: 'stake', amount: m.amount } : null;
    case 'ready':
      return num(m.balance) ? { t: 'ready', ready: m.ready === true, balance: m.balance } : null;
    case 'start':
      return num(m.balance) ? { t: 'start', balance: m.balance } : null;
    case 'answer':
      return str(m.text, 200) ? { t: 'answer', text: m.text, req } : null;
    case 'skip':
      return { t: 'skip', req };
    case 'cash':
      return Array.isArray(m.tiles) && m.tiles.length <= 64 && m.tiles.every(int) ? { t: 'cash', tiles: m.tiles, req } : null;
    case 'refund':
      return int(m.index) ? { t: 'refund', index: m.index, req } : null;
    case 'close':
    case 'forfeit':
    case 'rematch':
    case 'leave':
      return { t: m.t };
    case 'ping':
      return num(m.c) ? { t: 'ping', c: m.c } : null;
    default:
      return null;
  }
}
