import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import { requireRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { ago } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Final check | HACKOUT' };

const DONE = { pay: 'Paid out. The reps are in their wallet.', rejected: 'Rejected.', back: 'Sent back to the fraud check.' };

export default async function FinalQueue({ searchParams }) {
  const user = await requireRole('final');
  const sp = await searchParams;
  const show = sp?.show === 'done' ? 'done' : 'queue';
  const sql = await db();
  const rows = show === 'queue'
    ? await sql`select p.*, u.name as maker from projects p join users u on u.id=p.user_id
                where p.status='final_check' order by p.fraud_at asc limit 200`
    : await sql`select p.*, u.name as maker from projects p join users u on u.id=p.user_id
                where p.final_by is not null order by p.final_at desc limit 200`;
  const [{ paid }] = await sql`select coalesce(sum(reps),0)::int as paid from projects where status='approved'`;

  return (
    <>
      <Header user={user} on="/final" />
      <main className="page">
        <div className="head">
          <div>
            <p className="kicker">Step 3 of 3</p>
            <h1>Final check &amp; payout</h1>
            <p>Last look, then the reps go to the builder. <span className="num">{paid}</span> reps paid out so far.</p>
          </div>
          <div className="row">
            <Link className={`btn btn--sm${show === 'queue' ? '' : ' btn--quiet'}`} href="/final">Waiting</Link>
            <Link className={`btn btn--sm${show === 'done' ? '' : ' btn--quiet'}`} href="/final?show=done">Done</Link>
          </div>
        </div>
        {DONE[sp?.done] && <div className="notice notice--good" role="status">{DONE[sp.done]}</div>}
        {rows.length === 0 ? <p className="empty">{show === 'queue' ? 'Nothing to pay out.' : 'Nothing yet.'}</p> : (
          <div className="list">
            {rows.map((p) => (
              <Link key={p.id} className="card list__row" href={`/final/${p.id}`}>
                <div>
                  <h3>{p.name || 'Untitled'}</h3>
                  <span className="muted">
                    by {p.maker} &middot; {Number(p.approved_hours ?? 0)} h &middot; {show === 'queue' ? `cleared ${ago(p.fraud_at)}` : `done ${ago(p.final_at)}`}
                  </span>
                </div>
                {show === 'queue' ? <Reps n={p.reps} size={16} /> : <Status s={p.status} />}
              </Link>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
