import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { HCA, STATE_COOKIE, appUrl } from '@/lib/hca';
import { upsertUser, startSession } from '@/lib/auth';
import { db } from '@/lib/db';
import { htReady } from '@/lib/hackatime';

const fail = (msg) => new NextResponse(`Log in failed: ${msg}\n\nGo back and try again.`, { status: 400, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

const sameState = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length
  && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req) {
  const url = new URL(req.url);
  if (url.searchParams.get('error')) return fail('you cancelled, or Hack Club Auth said no.');
  const code = url.searchParams.get('code');
  if (!code || !sameState(url.searchParams.get('state'), req.cookies.get(STATE_COOKIE)?.value)) return fail('the log in link expired.');

  const tok = await fetch(`${HCA}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: process.env.HCA_CLIENT_ID,
      client_secret: process.env.HCA_CLIENT_SECRET,
      redirect_uri: `${appUrl(req)}/api/auth/callback`,
      code,
      grant_type: 'authorization_code',
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!tok?.ok) return fail('Hack Club Auth did not accept the code.');
  const { access_token } = await tok.json();
  if (!access_token) return fail('Hack Club Auth sent no token.');

  const ui = await fetch(`${HCA}/oauth/userinfo`, {
    headers: { Authorization: `Bearer ${access_token}` }, cache: 'no-store', signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!ui?.ok) return fail('could not read your Hack Club account.');
  const info = await ui.json();
  if (!info.sub) return fail('no account id returned.');

  const user = await upsertUser(info);
  const c = await startSession(user.id);
  // First stop after logging in: connect Hackatime, if it isn't yet.
  let to = '/dashboard';
  if (htReady() && !user.banned) {
    const sql = await db();
    const [l] = await sql`select 1 from hackatime_links where user_id=${user.id}`;
    if (!l) to = '/api/hackatime/connect';
  }
  const res = NextResponse.redirect(new URL(to, appUrl(req)));
  res.cookies.set(c.name, c.value, c.options);
  res.cookies.set(STATE_COOKIE, '', { path: '/api/auth', maxAge: 0 });
  return res;
}
