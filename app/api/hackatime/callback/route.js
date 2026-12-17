import { NextResponse } from 'next/server';
import crypto from 'node:crypto';
import { currentUser } from '@/lib/auth';
import { appUrl } from '@/lib/hca';
import { HT_STATE, htReady, exchangeCode, fetchMe, saveLink, safeNext } from '@/lib/hackatime';

const same = (a, b) => typeof a === 'string' && typeof b === 'string' && a.length === b.length
  && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function GET(req) {
  const base = appUrl(req);
  const url = new URL(req.url);
  const [state, nextRaw] = (req.cookies.get(HT_STATE)?.value || '').split('|');
  const next = safeNext(nextRaw);
  const back = (msg) => {
    const to = new URL(next, base);
    to.searchParams.set('hackatime', msg);
    const res = NextResponse.redirect(to);
    res.cookies.set(HT_STATE, '', { path: '/api/hackatime', maxAge: 0 });
    return res;
  };

  const user = await currentUser();
  if (!user) return NextResponse.redirect(new URL('/api/auth/login', base));
  if (!htReady()) return back('off');
  if (url.searchParams.get('error')) return back('cancelled');
  const code = url.searchParams.get('code');
  if (!code || !same(url.searchParams.get('state'), state)) return back('expired');

  const tok = await exchangeCode(code, `${base}/api/hackatime/callback`);
  if (!tok) return back('failed');
  const me = await fetchMe(tok.access_token);
  if (me.error) return back('failed');
  const saved = await saveLink(user.id, tok, me.data);
  if (saved.error) return back('taken');
  return back('connected');
}
