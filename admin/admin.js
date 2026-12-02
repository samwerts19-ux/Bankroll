import { dateKey, pickPromptIds, repeatWindow } from '/src/core/daily.js';
import { applyChanges, removalStatus } from '/src/core/removals.js';

const OWNER = 'samwerts19-ux';
const REPO = 'bankroll';
const BRANCH = 'main';
const FILE = 'content/removed.json';
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const TOKEN_KEY = 'bankroll-admin-token';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};

const storage = {
  get() { try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; } },
  set(v) { try { localStorage.setItem(TOKEN_KEY, v); } catch { /* private mode */ } },
  clear() { try { localStorage.removeItem(TOKEN_KEY); } catch { /* private mode */ } },
};

const now = new Date();
const TODAY = dateKey(now);
const TOMORROW = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
const fmt = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

let prompts = [];
let removed = [];
let todayIds = new Set();
const changes = new Map(); // id -> 'remove' | 'restore'

/* ---------- GitHub ---------- */

async function gh(path, opts = {}) {
  const token = storage.get();
  const r = await fetch(`${API}${path}`, {
    ...opts,
    cache: 'no-store',
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) {
    const err = new Error(body.message || `GitHub said ${r.status}`);
    err.status = r.status;
    throw err;
  }
  return body;
}

const b64decode = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const b64encode = (s) => {
  let bin = '';
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin);
};

async function readRemovedFromGitHub() {
  try {
    const f = await gh(`/contents/${FILE}?ref=${BRANCH}`);
    return { list: JSON.parse(b64decode(f.content)).removed ?? [], sha: f.sha };
  } catch (e) {
    if (e.status === 404) return { list: [], sha: null }; // file not on main yet
    throw e;
  }
}

async function checkConnection() {
  const token = storage.get();
  $('token').value = token ? '••••••••••' : '';
  if (!token) {
    $('conn-label').textContent = 'Connect GitHub to publish changes';
    $('conn-status').textContent = '';
    return false;
  }
  try {
    const repo = await gh('');
    const ok = repo.permissions?.push;
    $('conn-label').textContent = ok ? 'GitHub connected' : 'GitHub token can’t write to the repo';
    $('conn-status').textContent = ok
      ? `This token can write to ${OWNER}/${REPO}. Changes go to ${BRANCH}, and Vercel deploys them.`
      : 'This token can read the repo but not write to it. Give it Contents: Read and write.';
    $('connect').classList.toggle('ok', !!ok);
    return !!ok;
  } catch (e) {
    $('conn-label').textContent = 'GitHub token not working';
    $('conn-status').textContent = `${e.message}. Check the token, or make a new one.`;
    $('connect').open = true;
    return false;
  }
}

/* ---------- Data ---------- */

async function load() {
  const lib = await (await fetch('/content/prompts.json', { cache: 'no-cache' })).json();
  prompts = lib.prompts;
  let fromGitHub = null;
  if (storage.get()) {
    try { fromGitHub = await readRemovedFromGitHub(); } catch { /* fall back to the deployed copy */ }
  }
  if (fromGitHub) {
    removed = fromGitHub.list;
  } else {
    const r = await fetch('/content/removed.json', { cache: 'no-cache' });
    removed = r.ok ? (await r.json()).removed ?? [] : [];
  }
  refreshToday();
  buildTopics();
}

function refreshToday() {
  todayIds = new Set(pickPromptIds(TODAY, prompts.map((p) => p.id), removed));
}

function stateOf(p) {
  const s = removalStatus(removed, p.id, TODAY);
  const out = s.state === 'removed' || s.state === 'leaving';
  const pending = changes.get(p.id) ?? null;
  return { ...s, out, pending, willBeOut: pending ? pending === 'remove' : out };
}

/* ---------- Render ---------- */

function buildTopics() {
  const counts = new Map();
  for (const p of prompts) counts.set(p.topic ?? 'Other', (counts.get(p.topic ?? 'Other') ?? 0) + 1);
  const sel = $('topic');
  sel.replaceChildren(new Option(`All topics (${prompts.length})`, ''));
  for (const [t, n] of [...counts].sort((a, b) => a[0].localeCompare(b[0]))) sel.append(new Option(`${t} (${n})`, t));
}

const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

function matches(p, q, topic, status) {
  if (topic && (p.topic ?? 'Other') !== topic) return false;
  const st = stateOf(p);
  if (status === 'live' && st.willBeOut) return false;
  if (status === 'removed' && !st.willBeOut) return false;
  if (status === 'today' && !todayIds.has(p.id)) return false;
  if (status === 'pending' && !st.pending) return false;
  if (!q) return true;
  const hay = fold([p.text, p.id, ...p.answers.flatMap((a) => [a.a, ...(a.alt ?? [])])].join(' '));
  return q.split(/\s+/).every((w) => hay.includes(w));
}

function liveCount() {
  return prompts.filter((p) => !stateOf(p).willBeOut).length;
}

function renderSummary() {
  const live = prompts.filter((p) => !stateOf(p).out).length;
  const after = liveCount();
  let text = `${prompts.length} prompts · ${live} in rotation · prompts rest ${repeatWindow(live)} days before returning`;
  if (after !== live) {
    text += ` · ${after} in rotation after your changes`;
    if (repeatWindow(after) !== repeatWindow(live)) text += `, resting ${repeatWindow(after)} days`;
  }
  $('summary').textContent = text;
}

function badge(text, cls) { return el('span', `badge ${cls}`, text); }

function card(p) {
  const st = stateOf(p);
  const li = el('li', 'card');
  li.classList.toggle('out', st.willBeOut);
  li.classList.toggle('pending', !!st.pending);

  const head = el('div', 'card-head');
  const title = el('div', 'card-title');
  title.append(el('h2', null, p.text));
  const meta = el('p', 'meta');
  meta.append(el('span', null, `${p.answers.length} answers`), el('span', null, p.topic ?? 'Other'), el('code', null, p.id));
  if (todayIds.has(p.id)) meta.append(badge('In today’s puzzle', 'today'));
  if (st.state === 'removed') meta.append(badge(`Removed ${fmt(st.date)}`, 'gone'));
  if (st.state === 'leaving') meta.append(badge(`Leaves rotation ${fmt(st.date)}`, 'gone'));
  if (st.state === 'returning') meta.append(badge(`Returns ${fmt(st.date)}`, 'back'));
  if (st.pending) meta.append(badge(st.pending === 'remove' ? 'Will be removed' : 'Will be restored', 'pend'));
  title.append(meta);

  const btn = el('button', 'btn small');
  if (st.pending) {
    btn.textContent = 'Undo';
    btn.classList.add('ghost');
    btn.onclick = () => { changes.delete(p.id); render(); };
  } else if (st.out) {
    btn.textContent = 'Restore';
    btn.classList.add('ghost');
    btn.onclick = () => { changes.set(p.id, 'restore'); render(); };
  } else {
    btn.textContent = st.state === 'returning' ? 'Keep removed' : 'Remove';
    btn.classList.add('danger');
    btn.onclick = () => { changes.set(p.id, 'remove'); render(); };
  }
  head.append(title, btn);

  const answers = el('ul', 'answers');
  for (const a of p.answers) {
    const chip = el('li', null, a.a);
    if (a.alt?.length) chip.append(el('span', 'alt', ` (${a.alt.join(', ')})`));
    answers.append(chip);
  }
  const more = el('details', 'more');
  more.append(el('summary', null, 'Answers'), answers);
  li.append(head, more);
  return li;
}

function render() {
  const q = fold($('q').value.trim());
  const topic = $('topic').value;
  const status = $('status').value;
  const shown = prompts.filter((p) => matches(p, q, topic, status));
  const openAll = q.length > 0 || $('show-answers').checked;
  $('list').replaceChildren(...shown.map((p) => {
    const c = card(p);
    if (openAll) c.querySelector('details').open = true;
    return c;
  }));
  $('count').textContent = shown.length === prompts.length ? `Showing all ${shown.length}` : `Showing ${shown.length} of ${prompts.length}`;
  renderSummary();
  const n = changes.size;
  $('bar').hidden = n === 0;
  document.body.classList.toggle('has-bar', n > 0);
  const removes = [...changes.values()].filter((v) => v === 'remove').length;
  const parts = [];
  if (removes) parts.push(`${removes} to remove`);
  if (n - removes) parts.push(`${n - removes} to restore`);
  $('bar-count').textContent = parts.join(', ');
}

function toast(msg, ms = 6000) {
  const t = $('toast');
  t.replaceChildren();
  if (typeof msg === 'string') t.textContent = msg; else t.append(...msg);
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}

/* ---------- Publish ---------- */

async function publish() {
  if (!(await checkConnection())) {
    $('connect').open = true;
    $('connect').scrollIntoView({ behavior: 'smooth' });
    toast('Connect a GitHub token first. Your changes are kept on this page.');
    return;
  }
  const btn = $('publish');
  btn.disabled = true;
  btn.textContent = 'Publishing…';
  const texts = Object.fromEntries(prompts.map((p) => [p.id, p.text]));
  const pullToday = $('pull-today').checked;
  try {
    let result = null;
    for (let attempt = 0; attempt < 2 && !result; attempt++) {
      const fresh = await readRemovedFromGitHub(); // build on what's on main right now
      const next = applyChanges(fresh.list, changes, { today: TODAY, tomorrow: TOMORROW, pullToday, texts, at: new Date().toISOString() });
      const ids = [...changes.keys()];
      const verb = [...changes.values()].every((v) => v === 'remove') ? 'Remove' : 'Update';
      const message = `${verb} ${ids.length === 1 ? `prompt ${ids[0]}` : `${ids.length} prompts`} via admin\n\n${ids.map((id) => `- ${changes.get(id)} ${id}`).join('\n')}`;
      try {
        result = await gh(`/contents/${FILE}`, {
          method: 'PUT',
          body: JSON.stringify({
            message,
            branch: BRANCH,
            content: b64encode(JSON.stringify({ removed: next }, null, 1) + '\n'),
            ...(fresh.sha ? { sha: fresh.sha } : {}),
          }),
        });
        removed = next;
      } catch (e) {
        if ((e.status === 409 || e.status === 422) && attempt === 0) continue; // file changed meanwhile; retry once
        throw e;
      }
    }
    if (!result) throw new Error('The file kept changing on GitHub. Try again.');
    changes.clear();
    $('pull-today').checked = false;
    refreshToday();
    render();
    const link = el('a', null, 'See the commit');
    link.href = result.commit?.html_url ?? `https://github.com/${OWNER}/${REPO}/commits/${BRANCH}`;
    link.target = '_blank';
    link.rel = 'noopener';
    toast([document.createTextNode('Published. The game updates when Vercel finishes deploying, usually within a minute. '), link], 12000);
  } catch (e) {
    toast(`Couldn’t publish: ${e.message}. Nothing was changed.`, 10000);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Publish to the game';
  }
}

/* ---------- Wire up ---------- */

$('token-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const v = $('token').value.trim();
  if (!v || v.startsWith('••')) return;
  storage.set(v);
  if (await checkConnection()) {
    $('connect').open = false;
    const fresh = await readRemovedFromGitHub().catch(() => null);
    if (fresh) { removed = fresh.list; refreshToday(); }
    render();
  }
});
$('forget').addEventListener('click', () => {
  storage.clear();
  location.href = '/admin/logout'; // also signs this browser out of the admin pages
});
$('token').addEventListener('focus', () => { if ($('token').value.startsWith('••')) $('token').value = ''; });
for (const id of ['q', 'topic', 'status', 'show-answers']) $(id).addEventListener('input', render);
$('discard').addEventListener('click', () => { changes.clear(); render(); });
$('publish').addEventListener('click', publish);
window.addEventListener('beforeunload', (e) => { if (changes.size) e.preventDefault(); });

try {
  await load();
  render();
  checkConnection();
} catch (e) {
  $('summary').textContent = `Couldn’t load prompts: ${e.message}`;
}
