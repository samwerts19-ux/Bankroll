/**
 * Who counts as the admin: whoever holds a GitHub token that belongs to the
 * repo's owner AND can push to the repo. Shared by the site's gate
 * (middleware.js on Vercel) and the match server's /admin/scores route, so the
 * page and its data use the same rule. No browser code imports this.
 */

export const ADMIN_LOGIN = 'samwerts19-ux';
export const ADMIN_REPO = 'samwerts19-ux/bankroll';
const CACHE_MS = 10 * 60_000;

const looksLikeToken = (t) => typeof t === 'string' && t.length >= 20 && t.length <= 300 && /^[A-Za-z0-9_]+$/.test(t);

async function sha256(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * makeAdminCheck({ fetch, login, repo, now }) → async (token) => boolean.
 * Good answers are cached by the token's hash for 10 minutes; bad answers and
 * GitHub errors are never cached, and any error means "no" (fails closed).
 */
export function makeAdminCheck({ fetch: f = globalThis.fetch, login = ADMIN_LOGIN, repo = ADMIN_REPO, now = Date.now } = {}) {
  const ok = new Map();
  const gh = (path, token) => f(`https://api.github.com${path}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'bankroll-admin', 'X-GitHub-Api-Version': '2022-11-28' },
  });
  return async function isAdmin(token) {
    if (!looksLikeToken(token)) return false;
    const h = await sha256(token);
    if ((ok.get(h) ?? 0) > now()) return true;
    try {
      const [u, r] = await Promise.all([gh('/user', token), gh(`/repos/${repo}`, token)]);
      if (!u.ok || !r.ok) return false;
      const user = await u.json();
      const info = await r.json();
      if (String(user?.login ?? '').toLowerCase() !== login.toLowerCase()) return false;
      if (info?.permissions?.push !== true) return false;
    } catch {
      return false;
    }
    if (ok.size > 50) ok.clear();
    ok.set(h, now() + CACHE_MS);
    return true;
  };
}
