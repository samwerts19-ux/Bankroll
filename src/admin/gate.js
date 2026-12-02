/**
 * The admin pages' server-side gate (pure, so it can be tested in Node).
 * middleware.js runs it on Vercel for every request under /admin.
 *
 *   GET  /admin/...       signed-in cookie → page; otherwise a sign-in page (401)
 *   POST /admin/login     form { token, next } → checks the token with GitHub,
 *                         sets an HttpOnly cookie, sends you on to `next`
 *   GET  /admin/logout    clears the cookie
 *
 * Returns a Response to send, or null to let the request through to the file.
 */

export const COOKIE = '__Secure-bankroll-admin';
const MAX_AGE = 30 * 24 * 3600;

function readCookie(req, name) {
  const raw = req.headers.get('cookie') ?? '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return ''; }
    }
  }
  return '';
}

/** Only ever send people on to another admin page on this site. */
export function safeNext(v) {
  return typeof v === 'string' && /^\/admin(\/[A-Za-z0-9_\-./]*)?(\?[A-Za-z0-9_\-=&%.]*)?$/.test(v) && !v.includes('..') && !v.startsWith('/admin/log')
    ? v
    : '/admin/';
}

const NO_STORE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };
const cookie = (value, maxAge) => `${COOKIE}=${value}; Path=/admin; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;

export async function gate(req, isAdmin) {
  const url = new URL(req.url);
  const path = url.pathname;

  if (path === '/admin/logout') {
    return new Response(null, { status: 303, headers: { ...NO_STORE, Location: '/admin/?signedout=1', 'Set-Cookie': cookie('', 0) } });
  }

  if (path === '/admin/login') {
    if (req.method !== 'POST') return new Response(null, { status: 303, headers: { ...NO_STORE, Location: '/admin/' } });
    let token = '';
    let next = '/admin/';
    try {
      const form = await req.formData();
      token = String(form.get('token') ?? '').trim();
      next = safeNext(String(form.get('next') ?? ''));
    } catch { /* bad form: treated as a wrong token */ }
    if (await isAdmin(token)) {
      return new Response(null, { status: 303, headers: { ...NO_STORE, Location: next, 'Set-Cookie': cookie(encodeURIComponent(token), MAX_AGE) } });
    }
    return loginPage(next, 'That token isn’t Sam’s, or it can’t write to the bankroll repo.');
  }

  if (await isAdmin(readCookie(req, COOKIE))) return null;

  // Scripts, styles and anything else that isn't a page get a bare 401.
  const isPage = path === '/admin' || path.endsWith('/') || path.endsWith('.html');
  if (!isPage) return new Response('Not signed in', { status: 401, headers: { ...NO_STORE, 'Content-Type': 'text/plain' } });
  return loginPage(safeNext(path + url.search), url.searchParams.has('signedout') ? 'Signed out.' : '', url.searchParams.has('signedout'));
}

const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function loginPage(next, message = '', signedOut = false) {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Bankroll admin</title>
<style>
  :root { color-scheme: light dark; --bg: #fbfbf7; --ink: #15301f; --muted: #5b6b60; --line: #d9ddd3; --accent: #15301f; --on: #fbfbf7; }
  @media (prefers-color-scheme: dark) { :root { --bg: #111a14; --ink: #e9efe7; --muted: #9fb0a3; --line: #2b3a30; --accent: #e9efe7; --on: #111a14; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--bg); color: var(--ink); font: 16px/1.5 system-ui, sans-serif; padding: 16px; }
  main { width: 100%; max-width: 380px; }
  h1 { font-size: 22px; margin: 0 0 6px; }
  p { margin: 0 0 16px; color: var(--muted); }
  .msg { color: var(--ink); font-weight: 600; }
  input { width: 100%; padding: 12px; border: 1px solid var(--line); border-radius: 8px; font: inherit; background: transparent; color: inherit; }
  button { margin-top: 10px; width: 100%; padding: 12px; border: 0; border-radius: 8px; background: var(--accent); color: var(--on); font: inherit; font-weight: 700; cursor: pointer; }
</style>
</head>
<body>
<main>
  <h1>Bankroll admin</h1>
  ${message ? `<p class="msg" role="alert">${esc(message)}</p>` : ''}
  <p>Sign in with your GitHub token for the bankroll repo.</p>
  <form id="f" method="post" action="/admin/login">
    <input type="hidden" name="next" value="${esc(next)}">
    <input id="t" name="token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…" aria-label="GitHub token" required>
    <button type="submit">Sign in</button>
  </form>
</main>
<script>
  // The admin pages also keep the token in this browser for Publish, so sign in with it automatically.
  (function () {
    var KEY = 'bankroll-admin-token';
    var f = document.getElementById('f'), t = document.getElementById('t');
    f.addEventListener('submit', function () { try { localStorage.setItem(KEY, t.value.trim()); } catch (e) {} });
    try {
      if (${signedOut ? 'true' : 'false'}) { localStorage.removeItem(KEY); return; }
      var saved = localStorage.getItem(KEY);
      if (saved && ${message ? 'false' : 'true'}) { t.value = saved; f.submit(); }
    } catch (e) {}
  })();
</script>
</body>
</html>`;
  return new Response(html, { status: 401, headers: { ...NO_STORE, 'Content-Type': 'text/html; charset=utf-8' } });
}
