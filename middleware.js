// Vercel Routing Middleware: runs on Vercel's servers before any file under
// /admin is sent, so the admin pages (and their scripts) never reach anyone who
// isn't signed in. The rule lives in src/admin/gate.js and src/admin/auth.js.
import { gate } from './src/admin/gate.js';
import { makeAdminCheck } from './src/admin/auth.js';

export const config = { matcher: ['/admin', '/admin/:path*'] };

const isAdmin = makeAdminCheck();

export default async function middleware(request) {
  const res = await gate(request, isAdmin);
  // No response = let Vercel serve the file (what next() from @vercel/functions does).
  return res ?? new Response(null, { headers: { 'x-middleware-next': '1' } });
}
