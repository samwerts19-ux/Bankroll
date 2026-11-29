/**
 * A player's connection to a match room, ported from Topple's race client. It says
 * hello with this device's rejoin secret, reconnects on its own after a drop (same
 * seat), and keeps an estimate of the server's clock so both players' timers line up.
 */

/** The match server. Set after `npm run server:deploy` prints the address. */
const LIVE_SERVER = 'wss://bankroll-duel.toppletop.workers.dev';

export function duelServer() {
  if (/^(localhost|127\.|192\.168\.|10\.)/.test(location.hostname)) return `ws://${location.hostname}:8787`;
  return LIVE_SERVER;
}

export const httpServer = (ws = duelServer()) => ws.replace(/^ws/, 'http');

const SECRET_KEY = 'bankroll:duel-secret';

/** This device's rejoin secret (random, kept in localStorage). */
export function duelSecret() {
  const fresh = () => [...crypto.getRandomValues(new Uint8Array(18))].map((b) => b.toString(16).padStart(2, '0')).join('');
  try {
    let s = localStorage.getItem(SECRET_KEY);
    if (!s || s.length < 16) { s = fresh(); localStorage.setItem(SECRET_KEY, s); }
    return s;
  } catch {
    return fresh();
  }
}

export class DuelClient {
  ws = null;
  tries = 0;
  retryTimer = 0;
  pingTimer = 0;
  stopped = false;
  welcomed = false;
  /** Server clock minus ours (ms), from the fastest ping round trip seen. */
  offset = 0;
  bestRtt = Infinity;
  req = 0;
  pending = new Map();

  /**
   * on: { welcome(you), state(room), error(code), notice(code), status('connecting'|'open'|'reconnecting'|'closed') }
   * hello: { name, balance: () => number, create }
   */
  constructor(url, code, hello, on) {
    this.url = url;
    this.code = code;
    this.hello = hello;
    this.on = on;
    this.wake = () => {
      if (this.stopped || document.visibilityState === 'hidden') return;
      if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
        clearTimeout(this.retryTimer);
        this.connect();
      }
    };
    addEventListener('online', this.wake);
    document.addEventListener('visibilitychange', this.wake);
    this.connect();
  }

  /** Server time now (ms). */
  now() { return Date.now() + this.offset; }
  /** A server time as a time on this device's clock. */
  local(serverMs) { return serverMs - this.offset; }

  get open() { return this.ws?.readyState === WebSocket.OPEN && this.welcomed; }

  send(msg) {
    if (!this.open) return false;
    this.ws.send(JSON.stringify(msg));
    return true;
  }

  /** Send an action that the server answers; resolves to its result, or null when offline. */
  ask(msg) {
    const req = ++this.req;
    if (!this.send({ ...msg, req })) return Promise.resolve(null);
    return new Promise((resolve) => {
      this.pending.set(req, resolve);
      setTimeout(() => { if (this.pending.delete(req)) resolve(null); }, 8000);
    });
  }

  close() {
    this.stopped = true;
    clearTimeout(this.retryTimer);
    clearInterval(this.pingTimer);
    removeEventListener('online', this.wake);
    document.removeEventListener('visibilitychange', this.wake);
    this.ws?.close(1000);
    this.ws = null;
  }

  connect() {
    if (this.stopped) return;
    this.on.status(this.tries ? 'reconnecting' : 'connecting');
    const ws = new WebSocket(`${this.url.replace(/\/$/, '')}/room/${this.code}`);
    this.ws = ws;
    this.welcomed = false;
    ws.onopen = () => {
      // Only the first connection creates the room; a reconnect rejoins it.
      ws.send(JSON.stringify({ t: 'hello', secret: duelSecret(), name: this.hello.name, balance: this.hello.balance(), create: this.hello.create && !this.tries }));
    };
    ws.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(String(e.data)); } catch { return; }
      this.handle(msg);
    };
    ws.onclose = () => {
      if (this.ws !== ws) return;
      clearInterval(this.pingTimer);
      this.ws = null;
      if (this.stopped) return;
      this.tries++;
      this.on.status('reconnecting');
      // 0.5s, 1s, 2s … up to 8s.
      this.retryTimer = setTimeout(() => this.connect(), Math.min(8000, 500 * 2 ** Math.min(this.tries - 1, 4)));
    };
  }

  handle(msg) {
    switch (msg.t) {
      case 'welcome':
        this.welcomed = true;
        this.tries = 0;
        this.sync(msg.now, 0);
        this.on.status('open');
        this.on.welcome(msg.you);
        this.ping();
        clearInterval(this.pingTimer);
        this.pingTimer = setInterval(() => this.ping(), 10_000);
        return;
      case 'state':
        this.on.state(msg.room);
        return;
      case 'result': {
        const resolve = this.pending.get(msg.req);
        this.pending.delete(msg.req);
        resolve?.(msg);
        return;
      }
      case 'error':
        this.stopped = true;
        this.on.status('closed');
        this.on.error(msg.code);
        return;
      case 'notice':
        this.on.notice(msg.code);
        return;
      case 'pong': {
        const rtt = Date.now() - msg.c;
        this.sync(msg.s + rtt / 2, rtt);
      }
    }
  }

  sync(serverNow, rtt) {
    // Keep the estimate from the quickest round trip (the least delayed).
    if (rtt <= this.bestRtt || this.bestRtt === Infinity) {
      if (rtt > 0) this.bestRtt = rtt;
      this.offset = serverNow - Date.now();
    }
  }

  ping() { this.send({ t: 'ping', c: Date.now() }); }
}

/** Ask the server how a match ended (for wagers left unsettled while away). */
export async function fetchResult(code, matchId) {
  try {
    const r = await fetch(`${httpServer()}/result/${code}/${matchId}`, { cache: 'no-store' });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}
