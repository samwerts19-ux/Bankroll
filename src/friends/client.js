/**
 * Friends, on the page: talks to the match server's /friends routes. The device is
 * known by the same secret Multiplayer uses to rejoin a room (duelSecret), so one
 * device is one player everywhere.
 */
import { duelSecret, httpServer } from '../duel/client.js';

/**
 * → the server's answer ({ error } for a refusal), or null when the server can't be
 * reached at all. An answer that isn't JSON comes back as { error: 'http', status }.
 * Failures are logged to the console so they can be told apart.
 */
export async function friendsCall(route, body = {}, { fetchFn = globalThis.fetch, server = httpServer, secret = duelSecret } = {}) {
  const url = `${server()}/friends/${route}`;
  let r;
  try {
    r = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: secret(), ...body }),
      cache: 'no-store',
    });
  } catch (e) {
    console.warn('[friends] could not reach', url, e);
    return null;
  }
  let out = null;
  try { out = await r.json(); } catch { /* not JSON */ }
  if (!out || typeof out !== 'object') out = { error: 'http', status: r.status };
  if (out.error) console.warn('[friends]', route, r.status, out);
  return out;
}

/** The toast for a failed call: offline, a refusal we can explain, or a server problem with its code. */
export function friendError(r) {
  if (!r) return "Can't reach the server. Try again in a moment";
  if (FRIEND_ERRORS[r.error]) return FRIEND_ERRORS[r.error];
  return `The friends server had a problem (${r.error}${r.status ? ` ${r.status}` : ''}). Try again soon`;
}

export const friendLink = (code) => `${location.origin}${location.pathname}?friend=${code}`;

/** Messages for the server's refusals. */
export const FRIEND_ERRORS = {
  code: 'Friend codes are 6 letters and numbers',
  self: "That's your own code",
  unknown: 'No player has that code',
  full: 'That friend list is full',
  name: 'Pick a name first',
  notfriend: 'You can only invite friends',
  room: "That match code isn't right",
};
