import { NextResponse } from 'next/server';
import { upsertUser, startSession } from '@/lib/auth';

// Local testing only: log in without Hack Club Auth. Off on Vercel and on any non-localhost address.

export async function GET(req) {
  const host = req.headers.get('host') || '';
  if (process.env.DEV_LOGIN !== '1' || process.env.VERCEL || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    return new NextResponse('Not found', { status: 404 });
  }
  // ?as=admin | fraud | final | builder (default). Give them roles in .env.local, e.g. FRAUD_REVIEWERS=fraud@dev.local
  const DEV = { admin: ['Dev Admin', 'UDEVADMIN1'], fraud: ['Dev Fraud', 'UDEVFRAUD1'], final: ['Dev Final', 'UDEVFINAL1'], builder: ['Dev Builder', 'UDEVBUILD1'] };
  const as = new URL(req.url).searchParams.get('as');
  const who = Object.hasOwn(DEV, as) ? as : 'builder';
  const user = await upsertUser({
    sub: `dev!${who}`, name: DEV[who][0], email: `${who}@dev.local`,
    slack_id: DEV[who][1], verification_status: 'verified', ysws_eligible: true,
  });
  const c = await startSession(user.id);
  const res = NextResponse.redirect(new URL('/dashboard', req.url));
  res.cookies.set(c.name, c.value, c.options);
  return res;
}
