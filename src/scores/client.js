/**
 * Sends this device's finished daily games to the match server, so the admin page
 * can show everyone's daily scores. Only days not yet sent go out; the first time,
 * that's the last 30 days played. Failures are quiet: the next save tries again.
 */
import { duelSecret, httpServer } from '../duel/client.js';
import { scoreReport } from './board.js';

const SENT_KEY = 'bankroll:scores-sent';

const lastSent = () => { try { return localStorage.getItem(SENT_KEY) || null; } catch { return null; } };
const markSent = (day) => { try { localStorage.setItem(SENT_KEY, day); } catch { /* private mode */ } };

let sending = false;
export async function reportScores(data, { fetchFn = globalThis.fetch, server = httpServer, secret = duelSecret } = {}) {
  if (sending) return;
  const report = scoreReport(data, lastSent());
  if (!report.scores.length) return;
  sending = true;
  try {
    const r = await fetchFn(`${server()}/scores`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: secret(), ...report }),
      cache: 'no-store',
    });
    if (r.ok) markSent(report.scores.at(-1).day);
  } catch { /* offline: try again next time */ } finally {
    sending = false;
  }
}
