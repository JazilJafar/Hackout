import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import { requireRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { ago, hours } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fraud check | HACKOUT' };

export default async function FraudQueue({ searchParams }) {
  const user = await requireRole('fraud');
  const sp = await searchParams;
  const show = sp?.show === 'done' ? 'done' : 'queue';
  const sql = await db();
  const rows = show === 'queue'
    ? await sql`select p.*, u.name as maker, h.trust_level from projects p join users u on u.id=p.user_id
                left join hackatime_links h on h.user_id=p.user_id
                where p.status='fraud_check' order by p.reviewed_at asc limit 200`
    : await sql`select p.*, u.name as maker, h.trust_level from projects p join users u on u.id=p.user_id
                left join hackatime_links h on h.user_id=p.user_id
                where p.fraud_by is not null order by p.fraud_at desc limit 200`;

  return (
    <>
      <Header user={user} on="/fraud" />
      <main className="page">
        <div className="head">
          <div>
            <p className="kicker">Step 2 of 3</p>
            <h1>Fraud check</h1>
            <p>Make sure the hours are real before anything is paid.</p>
          </div>
          <div className="row">
            <Link className={`btn btn--sm${show === 'queue' ? '' : ' btn--quiet'}`} href="/fraud">Waiting</Link>
            <Link className={`btn btn--sm${show === 'done' ? '' : ' btn--quiet'}`} href="/fraud?show=done">Checked</Link>
          </div>
        </div>
        {sp?.done && <div className="notice notice--good" role="status">Fraud check saved.</div>}
        {rows.length === 0 ? <p className="empty">{show === 'queue' ? 'Nothing to check.' : 'No checks yet.'}</p> : (
          <div className="list">
            {rows.map((p) => (
              <Link key={p.id} className="card list__row" href={`/fraud/${p.id}`}>
                <div>
                  <h3>{p.name || 'Untitled'}</h3>
                  <span className="muted">
                    by {p.maker} &middot; {p.approved_hours != null ? `${Number(p.approved_hours)} h proposed` : `${hours(p.hackatime_seconds) ?? '?'} h`}
                    {p.trust_level && <> &middot; trust <b className={p.trust_level === 'red' ? 'out' : undefined}>{p.trust_level}</b></>}
                    {' '}&middot; {show === 'queue' ? `approved ${ago(p.reviewed_at)}` : `checked ${ago(p.fraud_at)}`}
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
