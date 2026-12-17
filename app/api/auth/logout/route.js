import { NextResponse } from 'next/server';
import { endSession } from '@/lib/auth';
import { appUrl } from '@/lib/hca';

// POST only, so a link on another site can't log you out.
export async function POST(req) {
  const origin = req.headers.get('origin');
  if (origin && origin !== appUrl(req)) return new NextResponse('Forbidden', { status: 403 });
  await endSession();
  return NextResponse.redirect(new URL('/', appUrl(req)), 303);
}
