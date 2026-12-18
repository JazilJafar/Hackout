import Link from 'next/link';
import Header from '@/components/Header';
import { Status } from '@/components/Status';
import { requireRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { ago, hours } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Review | HACKOUT' };

export default async function Queue({ searchParams }) {
  const user = await requireRole('reviewer');
  const sp = await searchParams;
  const show = sp?.show === 'done' ? 'done' : 'queue';
  const sql = await db();
  const rows = show === 'queue'
    ? await sql`select p.*, u.name as maker from projects p join users u on u.id=p.user_id
                where p.status='submitted' order by p.submitted_at asc limit 200`
    : await sql`select p.*, u.name as maker from projects p join users u on u.id=p.user_id
                where p.reviewed_by is not null and p.status<>'submitted' order by p.reviewed_at desc limit 200`;

  return (
    <>
      <Header user={user} on="/review" />
      <main className="page">
        <div className="head">
          <div>
            <p className="kicker">Step 1 of 3</p>
            <h1>First review</h1>
            <p>Try the project. Approved ones go to the fraud check next.</p>
          </div>
          <div className="row">
            <Link className={`btn btn--sm${show === 'queue' ? '' : ' btn--quiet'}`} href="/review">Waiting</Link>
            <Link className={`btn btn--sm${show === 'done' ? '' : ' btn--quiet'}`} href="/review?show=done">Reviewed</Link>
          </div>
        </div>
        {sp?.done && <div className="notice" role="status">Review saved.</div>}
        {rows.length === 0 ? <p className="empty">{show === 'queue' ? 'Nothing waiting. Nice.' : 'No reviews yet.'}</p> : (
          <div className="list">
            {rows.map((p) => (
              <Link key={p.id} className="card list__row" href={`/review/${p.id}`}>
                <div>
                  <h3>{p.name || 'Untitled'}</h3>
                  <span className="muted">
                    by {p.maker || 'someone'} &middot; {show === 'queue' ? `submitted ${ago(p.submitted_at)}` : `reviewed ${ago(p.reviewed_at)}`}
                    {p.hackatime_seconds != null && <> &middot; {hours(p.hackatime_seconds)} h on Hackatime</>}
                  </span>
                </div>
                <Status s={p.status} />
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
