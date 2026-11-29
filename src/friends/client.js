/**
 * Friends, on the page: talks to the match server's /friends routes. The device is
 * known by the same secret Multiplayer uses to rejoin a room (duelSecret), so one
 * device is one player everywhere.
 */
import { duelSecret, httpServer } from '../duel/client.js';

/** → the server's answer ({ error } for a refusal), or null when the server can't be reached. */
export async function friendsCall(route, body = {}) {
  try {
    const r = await fetch(`${httpServer()}/friends/${route}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: duelSecret(), ...body }),
      cache: 'no-store',
    });
    return await r.json();
  } catch {
    return null;
  }
}

export const friendLink = (code) => `${location.origin}${location.pathname}?friend=${code}`;

/** Messages for the server's refusals. */
export const FRIEND_ERRORS = {
  code: 'Friend codes are 6 letters and numbers',
  self: "That's your own code",
  unknown: 'No player has that code',
  full: 'That friend list is full',
  name: 'Pick a name first',
};
