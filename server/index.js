/**
 * Bankroll's match server (Multiplayer): a Cloudflare Worker with one Durable
 * Object per room, built the same way as Topple's race server.
 *
 *   GET /room/<CODE>                (WebSocket upgrade) → that room's DuelRoom
 *   GET /result/<CODE>/<MATCH_ID>   a finished match's result, so a device that was
 *                                   away can settle its wager later
 *   POST /friends/<sync|list|add|remove|invite|dismiss>
 *                                   Friends: { secret, profile, code? } → the Players object
 *   POST /scores                    a device's finished daily games: { secret, name, scores }
 *   POST /admin/scores              everyone's scores for a day, for the admin page:
 *                                   { token, day } where token is a GitHub token that can
 *                                   write to the game's repo (the one the admin page uses)
 *
 * The room's logic is pure and lives in src/duel/rules.js (shared with the tests);
 * this file only moves messages between sockets, storage and alarms. Sockets use
 * the hibernation API, so an idle room costs nothing between messages.
 */
import { DurableObject } from 'cloudflare:workers';
import { parseClientMsg } from '../src/duel/protocol.js';
import { alarm, closed, hello, isRoomCode, message, view, wakeAt } from '../src/duel/rules.js';
import { makeContent } from '../src/duel/content.js';
import { makeBook } from '../src/friends/book.js';
import { makeBoard } from '../src/scores/board.js';
import prompts from '../content/prompts.json';
import removed from '../content/removed.json';
import words from '../content/words.txt';

let contentCache = null;
const content = () => (contentCache ??= makeContent({ prompts: prompts.prompts, removed: removed.removed ?? [], words }));

const MAX_PER_SEC = 20;

function originAllowed(origin, allowed) {
  const list = (allowed ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (list.includes('*')) return true;
  if (!origin) return false;
  return list.some((rule) => (rule.includes('*')
    ? new RegExp(`^${rule.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[a-z0-9-]+')}$`).test(origin)
    : rule === origin));
}

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const MAX_BODY = 4096;

/** SHA-256 of the device secret: the server stores and compares only this. */
async function keyOf(secret) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function friendsRoute(req, env, route) {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  // No origin gate here: the device secret is what proves who is asking, and the
  // answer only ever goes back to the device that holds it (CORS is open, like /result).
  const text = await req.text();
  if (text.length > MAX_BODY) return json({ error: 'size' }, 413);
  let body;
  try { body = JSON.parse(text); } catch { return json({ error: 'json' }, 400); }
  if (typeof body?.secret !== 'string' || body.secret.length < 16 || body.secret.length > 200) return json({ error: 'auth' }, 401);
  // Every player lives in one Players object: small rows, and friend lookups need them all in one place.
  try {
    const stub = env.PLAYERS.get(env.PLAYERS.idFromName('all'));
    const out = await stub.handle(route, await keyOf(body.secret), { profile: body.profile, code: body.code, room: body.room });
    return json(out, out.error ? 400 : 200);
  } catch (e) {
    // Shows up in the worker's logs (observability is on), and the page can read it.
    console.error('friends', route, e?.stack ?? e);
    return json({ error: 'server', detail: String(e?.message ?? e).slice(0, 200) }, 500);
  }
}

const players = (env) => env.PLAYERS.get(env.PLAYERS.idFromName('all'));

async function readJson(req, max) {
  const text = await req.text();
  if (text.length > max) return { error: json({ error: 'size' }, 413) };
  try { return { body: JSON.parse(text) }; } catch { return { error: json({ error: 'json' }, 400) }; }
}

/** A device reports its finished daily games (any device, named or not). */
async function scoresRoute(req, env) {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const { body, error } = await readJson(req, 16384);
  if (error) return error;
  if (typeof body?.secret !== 'string' || body.secret.length < 16 || body.secret.length > 200) return json({ error: 'auth' }, 401);
  try {
    const out = await players(env).report(await keyOf(body.secret), { name: body.name, scores: body.scores });
    return json(out, out.error ? 400 : 200);
  } catch (e) {
    console.error('scores', e?.stack ?? e);
    return json({ error: 'server' }, 500);
  }
}

// GitHub tokens that were checked recently (by hash), so each admin page load doesn't ask GitHub again.
const adminOk = new Map();
const ADMIN_CACHE_MS = 10 * 60_000;

/** True when this GitHub token can push to the game's repo: the same test the admin page's Publish uses. */
async function isAdmin(token, env) {
  if (typeof token !== 'string' || token.length < 20 || token.length > 300) return false;
  if (env.ADMIN_DEV_TOKEN && token === env.ADMIN_DEV_TOKEN) return true; // local `server:dev` only (server/.dev.vars)
  const h = await keyOf(token);
  if ((adminOk.get(h) ?? 0) > Date.now()) return true;
  const r = await fetch(`https://api.github.com/repos/${env.ADMIN_REPO ?? 'samwerts19-ux/bankroll'}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'bankroll-match-server', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (!r.ok) return false;
  const repo = await r.json().catch(() => null);
  if (!repo?.permissions?.push) return false;
  adminOk.set(h, Date.now() + ADMIN_CACHE_MS);
  return true;
}

async function adminScoresRoute(req, env) {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const { body, error } = await readJson(req, 1024);
  if (error) return error;
  try {
    if (!(await isAdmin(body?.token, env))) return json({ error: 'auth' }, 401);
    const out = await players(env).scoresFor(body.day);
    return json(out, out.error ? 400 : 200);
  } catch (e) {
    console.error('admin scores', e?.stack ?? e);
    return json({ error: 'server', detail: String(e?.message ?? e).slice(0, 200) }, 500);
  }
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const res = /^\/result\/([A-Z]+)\/([a-z0-9]+)$/.exec(url.pathname);
    if (res) {
      if (!isRoomCode(res[1])) return json({ error: 'bad code' }, 400);
      return env.ROOMS.get(env.ROOMS.idFromName(res[1])).result(res[2]).then((r) => json(r));
    }
    const fr = /^\/friends\/(sync|list|add|remove|invite|dismiss)$/.exec(url.pathname);
    if (fr) return friendsRoute(req, env, fr[1]);
    if (url.pathname === '/scores') return scoresRoute(req, env);
    if (url.pathname === '/admin/scores') return adminScoresRoute(req, env);
    const m = /^\/room\/([A-Z]+)$/.exec(url.pathname);
    if (!m) return new Response('Bankroll match server', { status: url.pathname === '/' ? 200 : 404 });
    if (!isRoomCode(m[1])) return new Response('Bad room code', { status: 400 });
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (!originAllowed(req.headers.get('Origin'), env.ALLOWED_ORIGINS)) return new Response('Forbidden', { status: 403 });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(m[1]));
    return stub.fetch(new Request(req.url, { headers: { Upgrade: 'websocket', 'X-Room': m[1] } }));
  },
};

export class DuelRoom extends DurableObject {
  /** undefined = not read from storage yet; null = no room. */
  room = undefined;

  async load() {
    if (this.room === undefined) this.room = (await this.ctx.storage.get('room')) ?? null;
    return this.room;
  }

  async store(room) {
    this.room = room;
    if (room) {
      await this.ctx.storage.put('room', room);
      const at = wakeAt(room, Date.now());
      const current = await this.ctx.storage.getAlarm();
      if (current == null || current > at || current < Date.now()) await this.ctx.storage.setAlarm(at);
    } else {
      await this.ctx.storage.deleteAll();
    }
  }

  /** A finished match's result: { status: 'done', result } | { status: 'playing' } | { status: 'gone' }. */
  async result(matchId) {
    const room = await this.load();
    const r = room?.results?.[matchId];
    if (r) return { status: 'done', result: r };
    if (room?.match?.id === matchId) return { status: 'playing' };
    return { status: 'gone' };
  }

  async fetch(req) {
    const code = req.headers.get('X-Room') ?? '';
    const pair = new WebSocketPair();
    const [client, server] = [pair[0], pair[1]];
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ code, id: null, n: 0, sec: 0 });
    return new Response(null, { status: 101, webSocket: client });
  }

  send(ws, msg) {
    try { ws.send(JSON.stringify({ ...msg, now: Date.now() })); } catch { /* closing */ }
  }

  broadcast(room) {
    const now = Date.now();
    for (const ws of this.ctx.getWebSockets()) {
      const id = ws.deserializeAttachment()?.id;
      if (!id) continue;
      try { ws.send(JSON.stringify({ t: 'state', room: view(room, id), now })); } catch { /* closing */ }
    }
  }

  socketsFor(id, except) {
    return this.ctx.getWebSockets().filter((ws) => ws !== except && ws.deserializeAttachment()?.id === id).length;
  }

  async webSocketMessage(ws, data) {
    const tag = ws.deserializeAttachment();
    const now = Date.now();
    const sec = Math.floor(now / 1000);
    tag.n = tag.sec === sec ? tag.n + 1 : 1;
    tag.sec = sec;
    ws.serializeAttachment(tag);
    if (tag.n > MAX_PER_SEC) return;

    const msg = parseClientMsg(typeof data === 'string' ? data : null);
    if (!msg) return;
    const room = await this.load();

    if (!tag.id) {
      if (msg.t !== 'hello') return;
      const e = hello(room, tag.code, msg, now);
      for (const m of e.send) this.send(ws, m);
      if (e.close) { ws.close(4000, 'refused'); return; }
      tag.id = e.bind ?? null;
      ws.serializeAttachment(tag);
      if (e.room !== room) await this.store(e.room);
      if (e.broadcast && e.room) this.broadcast(e.room);
      return;
    }

    if (!room) { ws.close(4001, 'gone'); return; }
    const e = message(room, tag.id, msg, now, content());
    for (const m of e.send) this.send(ws, m);
    if (e.room !== room) await this.store(e.room);
    if (e.broadcast && e.room) this.broadcast(e.room);
    if (e.close) {
      tag.id = null;
      ws.serializeAttachment(tag);
      ws.close(1000, 'left');
    }
  }

  async webSocketClose(ws, code) {
    await this.dropped(ws);
    try { ws.close(code === 1005 ? 1000 : code, 'bye'); } catch { /* already closed */ }
  }

  async webSocketError(ws) {
    await this.dropped(ws);
  }

  async dropped(ws) {
    const tag = ws.deserializeAttachment();
    if (!tag?.id) return;
    const id = tag.id;
    ws.serializeAttachment({ ...tag, id: null });
    const room = await this.load();
    if (!room || this.socketsFor(id, ws) > 0) return; // still open in another tab
    const e = closed(room, id, Date.now());
    if (e.room !== room) await this.store(e.room);
    if (e.broadcast && e.room) this.broadcast(e.room);
  }

  async alarm() {
    const room = await this.load();
    if (!room) return;
    const connected = this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()?.id).length;
    const a = alarm(room, Date.now(), connected, content());
    if (!a.room) { await this.store(null); return; }
    this.room = a.room;
    await this.ctx.storage.put('room', a.room);
    if (a.next != null) await this.ctx.storage.setAlarm(a.next);
    if (a.broadcast) this.broadcast(a.room);
  }
}

/**
 * Friends: every player's shared numbers and who is friends with whom, in SQLite.
 * The rules live in src/friends/book.js; this class only maps them to tables.
 */
export class Players extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`CREATE TABLE IF NOT EXISTS players (
      key TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      balance INTEGER NOT NULL DEFAULT 0, earned INTEGER NOT NULL DEFAULT 0, streak INTEGER NOT NULL DEFAULT 0,
      day TEXT, day_total INTEGER, seen INTEGER)`);
    this.sql.exec('CREATE TABLE IF NOT EXISTS friends (a TEXT NOT NULL, b TEXT NOT NULL, PRIMARY KEY (a, b))');
    this.sql.exec('CREATE TABLE IF NOT EXISTS invites (to_code TEXT NOT NULL, from_code TEXT NOT NULL, room TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (to_code, from_code))');
    const COLS = { name: 'name', balance: 'balance', earned: 'earned', streak: 'streak', day: 'day', dayTotal: 'day_total', seen: 'seen' };
    const row = (r) => (r ? { key: r.key, code: r.code, name: r.name, balance: r.balance, earned: r.earned, streak: r.streak, day: r.day, dayTotal: r.day_total, seen: r.seen } : null);
    const one = (q, ...args) => row(this.sql.exec(q, ...args).toArray()[0]);
    this.book = makeBook({
      byKey: (key) => one('SELECT * FROM players WHERE key = ?', key),
      byCode: (code) => one('SELECT * FROM players WHERE code = ?', code),
      insert: (r) => this.sql.exec(
        'INSERT INTO players (key, code, name, balance, earned, streak, day, day_total, seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        r.key, r.code, r.name, r.balance, r.earned, r.streak, r.day, r.dayTotal, r.seen,
      ),
      update: (key, fields) => {
        const names = Object.keys(fields).filter((f) => COLS[f]);
        if (!names.length) return;
        this.sql.exec(`UPDATE players SET ${names.map((f) => `${COLS[f]} = ?`).join(', ')} WHERE key = ?`, ...names.map((f) => fields[f]), key);
      },
      link: (a, b) => this.sql.exec('INSERT OR IGNORE INTO friends (a, b) VALUES (?, ?), (?, ?)', a, b, b, a),
      unlink: (a, b) => this.sql.exec('DELETE FROM friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)', a, b, b, a),
      friendsOf: (code) => this.sql.exec('SELECT p.* FROM friends f JOIN players p ON p.code = f.b WHERE f.a = ?', code).toArray().map(row),
      countFriends: (code) => this.sql.exec('SELECT COUNT(*) AS n FROM friends WHERE a = ?', code).one().n,
      putInvite: (to, from, room, at) => this.sql.exec('INSERT OR REPLACE INTO invites (to_code, from_code, room, at) VALUES (?, ?, ?, ?)', to, from, room, at),
      dropInvite: (to, from) => this.sql.exec('DELETE FROM invites WHERE to_code = ? AND from_code = ?', to, from),
      invitesFor: (to) => {
        this.sql.exec('DELETE FROM invites WHERE at < ?', Date.now() - 24 * 3600_000); // tidy up old ones
        return this.sql.exec('SELECT from_code, room, at FROM invites WHERE to_code = ?', to).toArray().map((r) => ({ from: r.from_code, room: r.room, at: r.at }));
      },
    });
    // Daily scores, one row per device per day. A device with a friend code shows it.
    this.sql.exec(`CREATE TABLE IF NOT EXISTS scores (
      key TEXT NOT NULL, day TEXT NOT NULL, name TEXT, total INTEGER NOT NULL,
      words INTEGER NOT NULL DEFAULT 0, tiles INTEGER NOT NULL DEFAULT 0, longest TEXT, bonus INTEGER, at INTEGER NOT NULL,
      PRIMARY KEY (key, day))`);
    this.sql.exec('CREATE INDEX IF NOT EXISTS scores_day ON scores (day)');
    this.board = makeBoard({
      put: (key, r) => this.sql.exec(
        `INSERT INTO scores (key, day, name, total, words, tiles, longest, bonus, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (key, day) DO UPDATE SET name = excluded.name, total = excluded.total, words = excluded.words,
           tiles = excluded.tiles, longest = excluded.longest, bonus = excluded.bonus`,
        key, r.day, r.name, r.total, r.words, r.tiles, r.longest, r.bonus === null ? null : (r.bonus ? 1 : 0), r.at,
      ),
      forDay: (day) => this.sql.exec(
        'SELECT s.*, p.code AS code, p.name AS pname FROM scores s LEFT JOIN players p ON p.key = s.key WHERE s.day = ?', day,
      ).toArray().map((r) => ({
        key: r.key, name: r.name ?? r.pname ?? null, code: r.code ?? null, total: r.total, words: r.words, tiles: r.tiles,
        longest: r.longest, bonus: r.bonus === null ? null : !!r.bonus, at: r.at,
      })).concat(
        // Friends players already share their latest day's total; that covers days before scores were reported.
        this.sql.exec(
          'SELECT p.* FROM players p WHERE p.day = ? AND p.day_total IS NOT NULL AND NOT EXISTS (SELECT 1 FROM scores s WHERE s.key = p.key AND s.day = ?)', day, day,
        ).toArray().map((r) => ({ key: r.key, name: r.name, code: r.code, total: r.day_total, words: null, tiles: null, longest: null, bonus: null, at: r.seen ?? 0 })),
      ),
      days: (limit) => this.sql.exec('SELECT day, COUNT(*) AS players FROM scores GROUP BY day ORDER BY day DESC LIMIT ?', limit)
        .toArray().map((r) => ({ day: r.day, players: r.players })),
    });
  }

  /** A device's daily scores. */
  report(key, body) {
    return this.board.report(key, body);
  }

  /** Everyone's scores for one day (the admin page). */
  scoresFor(day) {
    return this.board.day(day);
  }

  /** One friends request. Runs inside the object, so requests never interleave. */
  handle(route, key, body) {
    return this.book[route](key, body);
  }
}
