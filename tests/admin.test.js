import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeAdminCheck } from '../src/admin/auth.js';
import { COOKIE, gate, safeNext } from '../src/admin/gate.js';

const GOOD = 'github_pat_' + 'a'.repeat(40);
const OTHER = 'github_pat_' + 'b'.repeat(40); // someone else's account
const READONLY = 'github_pat_' + 'c'.repeat(40); // Sam's, but can't push

function fakeGitHub() {
  const calls = [];
  const f = async (url, opts) => {
    const token = opts.headers.Authorization.replace('Bearer ', '');
    calls.push(url);
    const login = { [GOOD]: 'samwerts19-ux', [OTHER]: 'someone-else', [READONLY]: 'samwerts19-ux' }[token];
    if (!login) return new Response('{"message":"Bad credentials"}', { status: 401 });
    if (url.endsWith('/user')) return Response.json({ login });
    return Response.json({ permissions: { push: token !== READONLY } });
  };
  return { f, calls };
}

test('only the owner’s token with push access counts as admin', async () => {
  const { f } = fakeGitHub();
  const isAdmin = makeAdminCheck({ fetch: f });
  assert.equal(await isAdmin(GOOD), true);
  assert.equal(await isAdmin(OTHER), false);
  assert.equal(await isAdmin(READONLY), false);
  assert.equal(await isAdmin('github_pat_' + 'z'.repeat(40)), false);
  for (const bad of ['', 'short', null, undefined, 42, 'x'.repeat(400), 'has spaces in it ok?????']) assert.equal(await isAdmin(bad), false);
});

test('good answers are cached for 10 minutes; GitHub errors fail closed', async () => {
  const { f, calls } = fakeGitHub();
  let t = 0;
  const isAdmin = makeAdminCheck({ fetch: f, now: () => t });
  await isAdmin(GOOD);
  await isAdmin(GOOD);
  assert.equal(calls.length, 2);
  t = 11 * 60_000;
  await isAdmin(GOOD);
  assert.equal(calls.length, 4);
  const down = makeAdminCheck({ fetch: async () => { throw new Error('network'); } });
  assert.equal(await down(GOOD), false);
  const flaky = makeAdminCheck({ fetch: async () => new Response('oops', { status: 502 }) });
  assert.equal(await flaky(GOOD), false);
});

const yes = async (t) => t === GOOD;
const req = (path, init = {}) => new Request(`https://bankrolldaily.com${path}`, init);

test('pages and their files are blocked without the cookie', async () => {
  for (const p of ['/admin', '/admin/', '/admin/scores/', '/admin/index.html']) {
    const r = await gate(req(p), yes);
    assert.equal(r.status, 401, p);
    assert.match(await r.text(), /Sign in/);
  }
  for (const p of ['/admin/admin.js', '/admin/scores.js', '/admin/admin.css']) {
    const r = await gate(req(p), yes);
    assert.equal(r.status, 401, p);
    assert.equal(await r.text(), 'Not signed in');
  }
  const forged = await gate(req('/admin/', { headers: { cookie: `${COOKIE}=${OTHER}` } }), yes);
  assert.equal(forged.status, 401);
});

test('a good cookie lets the request through', async () => {
  const r = await gate(req('/admin/scores/', { headers: { cookie: `x=1; ${COOKIE}=${GOOD}` } }), yes);
  assert.equal(r, null);
});

test('signing in sets an HttpOnly cookie and sends you back; a bad token does not', async () => {
  const body = new URLSearchParams({ token: GOOD, next: '/admin/scores/?day=2026-12-01' });
  const r = await gate(req('/admin/login', { method: 'POST', body }), yes);
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/admin/scores/?day=2026-12-01');
  const c = r.headers.get('set-cookie');
  assert.match(c, new RegExp(`^${COOKIE}=github_pat_a+;`));
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/admin']) assert.ok(c.includes(flag), flag);

  const bad = await gate(req('/admin/login', { method: 'POST', body: new URLSearchParams({ token: OTHER }) }), yes);
  assert.equal(bad.status, 401);
  assert.equal(bad.headers.get('set-cookie'), null);
});

test('sign out clears the cookie', async () => {
  const r = await gate(req('/admin/logout'), yes);
  assert.equal(r.status, 303);
  assert.match(r.headers.get('set-cookie'), /Max-Age=0/);
});

test('next only ever points at an admin page on this site', () => {
  assert.equal(safeNext('/admin/scores/'), '/admin/scores/');
  for (const bad of ['https://evil.example/admin/', '//evil.example', '/admin/../index.html', '/admin/logout', '/', 'javascript:alert(1)', '/admin/"><script>']) {
    assert.equal(safeNext(bad), '/admin/', bad);
  }
});
