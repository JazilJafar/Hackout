import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { HCA, SCOPES, STATE_COOKIE, appUrl } from '@/lib/hca';

export async function GET(req) {
  if (!process.env.HCA_CLIENT_ID || !process.env.HCA_CLIENT_SECRET) {
    if (process.env.DEV_LOGIN === '1' && !process.env.VERCEL) return NextResponse.redirect(new URL('/api/auth/dev', req.url));
    return new NextResponse('Log in is not set up yet: add HCA_CLIENT_ID and HCA_CLIENT_SECRET.', { status: 503 });
  }
  const state = crypto.randomBytes(24).toString('base64url');
  const u = new URL(`${HCA}/oauth/authorize`);
  u.searchParams.set('client_id', process.env.HCA_CLIENT_ID);
  u.searchParams.set('redirect_uri', `${appUrl(req)}/api/auth/callback`);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('scope', SCOPES);
  u.searchParams.set('state', state);
  const res = NextResponse.redirect(u);
  res.cookies.set(STATE_COOKIE, state, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/auth', maxAge: 600 });
  return res;
}
