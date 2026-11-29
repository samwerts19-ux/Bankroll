/**
 * Bankroll's match server (Multiplayer): a Cloudflare Worker with one Durable
 * Object per room, built the same way as Topple's race server.
 *
 *   GET /room/<CODE>                (WebSocket upgrade) → that room's DuelRoom
 *   GET /result/<CODE>/<MATCH_ID>   a finished match's result, so a device that was
 *                                   away can settle its wager later
 *
 * The room's logic is pure and lives in src/duel/rules.js (shared with the tests);
 * this file only moves messages between sockets, storage and alarms. Sockets use
 * the hibernation API, so an idle room costs nothing between messages.
 */
import { DurableObject } from 'cloudflare:workers';
import { parseClientMsg } from '../src/duel/protocol.js';
import { alarm, closed, hello, isRoomCode, message, view, wakeAt } from '../src/duel/rules.js';
import { makeContent } from '../src/duel/content.js';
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

const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const res = /^\/result\/([A-Z]+)\/([a-z0-9]+)$/.exec(url.pathname);
    if (res) {
      if (!isRoomCode(res[1])) return json({ error: 'bad code' }, 400);
      return env.ROOMS.get(env.ROOMS.idFromName(res[1])).result(res[2]).then((r) => json(r));
    }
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
