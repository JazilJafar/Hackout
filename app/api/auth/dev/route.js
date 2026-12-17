import { NextResponse } from 'next/server';
import { upsertUser, startSession } from '@/lib/auth';

// Local testing only: log in without Hack Club Auth. Off on Vercel and on any non-localhost address.
// /api/auth/dev?as=admin logs in as admin@dev.local (put that email in ADMINS in .env.local).
export async function GET(req) {
  const host = req.headers.get('host') || '';
  if (process.env.DEV_LOGIN !== '1' || process.env.VERCEL || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    return new NextResponse('Not found', { status: 404 });
  }
  const who = new URL(req.url).searchParams.get('as') === 'admin' ? 'admin' : 'builder';
  const user = await upsertUser({
    sub: `dev!${who}`, name: who === 'admin' ? 'Dev Admin' : 'Dev Builder', email: `${who}@dev.local`,
    slack_id: who === 'admin' ? 'UDEVADMIN1' : 'UDEVBUILD1', verification_status: 'verified', ysws_eligible: true,
  });
  const c = await startSession(user.id);
  const res = NextResponse.redirect(new URL('/dashboard', req.url));
  res.cookies.set(c.name, c.value, c.options);
  return res;
}
