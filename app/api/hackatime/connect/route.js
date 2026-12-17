import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { currentUser } from '@/lib/auth';
import { appUrl } from '@/lib/hca';
import { HT, HT_SCOPES, HT_STATE, htReady, safeNext } from '@/lib/hackatime';


export async function GET(req) {
  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL('/api/auth/login', appUrl(req)));
  if (!htReady()) return new NextResponse('Hackatime is not set up yet: add HACKATIME_CLIENT_ID and HACKATIME_CLIENT_SECRET.', { status: 503 });

  const state = crypto.randomBytes(24).toString('base64url');
  const next = safeNext(new URL(req.url).searchParams.get('next'));
  const u = new URL(`${HT}/oauth/authorize`);
  u.searchParams.set('client_id', process.env.HACKATIME_CLIENT_ID);
  u.searchParams.set('redirect_uri', `${appUrl(req)}/api/hackatime/callback`);
  u.searchParams.set('response_type', 'code');
  u.searchParams.set('scope', HT_SCOPES);
  u.searchParams.set('state', state);
  const res = NextResponse.redirect(u);
  res.cookies.set(HT_STATE, `${state}|${next}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/hackatime', maxAge: 600 });
  return res;
}
