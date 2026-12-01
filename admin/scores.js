import { dateKey, puzzleNumber } from '/src/core/daily.js';
import { httpServer } from '/src/duel/client.js';

const TOKEN_KEY = 'bankroll-admin-token'; // shared with the Prompts page
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const token = {
  get() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } },
  set(v) { try { localStorage.setItem(TOKEN_KEY, v); } catch { /* private mode */ } },
};

const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
const shift = (key, by) => {
  const [y, m, d] = key.split('-').map(Number);
  return dateKey(new Date(y, m - 1, d + by));
};
const longDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
};
const shortDate = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

const TODAY = dateKey(new Date());
const params = new URLSearchParams(location.search);
let day = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day') : TODAY;
let loading = 0;

async function fetchDay(key) {
  const r = await fetch(`${httpServer()}/admin/scores`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token: token.get(), day: key }),
    cache: 'no-store',
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(body.error === 'auth' ? 'auth' : `The match server said ${r.status}${body.error ? ` (${body.error})` : ''}`);
    e.auth = body.error === 'auth';
    throw e;
  }
  return body;
}

function showConnect(msg) {
  $('connect').hidden = false;
  $('conn-status').textContent = msg ?? '';
}

function setDay(key) {
  day = key > TODAY ? TODAY : key;
  const url = new URL(location.href);
  if (day === TODAY) url.searchParams.delete('day'); else url.searchParams.set('day', day);
  history.replaceState(null, '', url);
  load();
}

function renderRecent(days, shown) {
  const box = $('recent');
  box.replaceChildren(...days.slice(0, 14).map((d) => {
    const b = el('button', `chip${d.day === day ? ' on' : ''}`);
    const n = d.day === day ? shown : d.players; // the open day also counts Friends players' totals
    b.append(el('b', null, d.day === TODAY ? 'Today' : shortDate(d.day)), el('span', null, String(n)));
    b.title = `${n} ${n === 1 ? 'player' : 'players'}`;
    b.onclick = () => setDay(d.day);
    return b;
  }));
}

function renderStats(rows) {
  const s = $('stats');
  if (!rows.length) { s.replaceChildren(); return; }
  const totals = rows.map((r) => r.total);
  const avg = totals.reduce((a, b) => a + b, 0) / totals.length;
  const sorted = [...totals].sort((a, b) => a - b);
  const mid = sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
  const withBonus = rows.filter((r) => r.bonus !== null && r.bonus !== undefined);
  const found = withBonus.filter((r) => r.bonus).length;
  const items = [
    ['Players', String(rows.length)],
    ['Top score', money(sorted.at(-1))],
    ['Average', money(avg)],
    ['Median', money(mid)],
  ];
  if (withBonus.length) items.push(['Found the word', `${found} of ${withBonus.length}`]);
  s.replaceChildren(...items.map(([k, v]) => {
    const d = el('div', 'stat');
    d.append(el('span', null, k), el('b', null, v));
    return d;
  }));
}

function renderRows(rows) {
  $('rows').replaceChildren(...rows.map((r, i) => {
    const tr = el('tr');
    const who = el('td');
    const inner = el('span', 'who');
    who.append(inner);
    inner.append(el('span', r.named ? 'name' : 'name anon', r.player));
    if (r.code) inner.append(el('code', null, r.code));
    const dash = '–';
    tr.append(
      el('td', 'num rank', String(i + 1)),
      who,
      el('td', 'num money', money(r.total)),
      el('td', 'num', r.words ?? dash),
      el('td', 'num', r.tiles ?? dash),
      el('td', 'word', r.longest ? r.longest.toUpperCase() : dash),
      el('td', r.bonus ? 'yes' : 'no', r.bonus === true ? 'Found' : r.bonus === false ? 'Missed' : dash),
    );
    return tr;
  }));
  $('table').hidden = rows.length === 0;
}

async function load() {
  $('day').value = day;
  $('day').max = TODAY;
  $('next').disabled = day >= TODAY;
  const n = puzzleNumber(day);
  const label = `${longDate(day)}${n >= 1 ? ` · puzzle #${n}` : ''}`;
  if (!token.get()) {
    $('summary').textContent = label;
    showConnect();
    return;
  }
  const mine = ++loading;
  $('summary').textContent = `${label} · loading…`;
  try {
    const r = await fetchDay(day);
    if (mine !== loading) return;
    $('connect').hidden = true;
    $('summary').textContent = `${label} · ${r.rows.length} ${r.rows.length === 1 ? 'player' : 'players'}`;
    renderRecent(r.days ?? [], r.rows.length);
    renderStats(r.rows);
    renderRows(r.rows);
    $('empty').hidden = r.rows.length > 0;
    $('empty').textContent = 'No scores for this day yet.';
  } catch (e) {
    if (mine !== loading) return;
    $('summary').textContent = label;
    if (e.auth) showConnect('That token can’t write to samwerts19-ux/bankroll, so the server won’t show scores. Paste one that can.');
    else toast(`Couldn’t load scores: ${e.message === 'Failed to fetch' ? 'can’t reach the match server' : e.message}`);
  }
}

function toast(msg, ms = 6000) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}

$('prev').onclick = () => setDay(shift(day, -1));
$('next').onclick = () => setDay(shift(day, 1));
$('today').onclick = () => setDay(TODAY);
$('refresh').onclick = () => load();
$('day').addEventListener('change', () => { if ($('day').value) setDay($('day').value); });
$('token-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('token').value.trim();
  if (!v) return;
  token.set(v);
  $('token').value = '';
  load();
});

load();
