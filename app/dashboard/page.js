import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import { requireUser } from '@/lib/auth';
import { db, wallet } from '@/lib/db';
import { createProject } from '@/app/actions';
import HtNotice from '@/components/HtNotice';
import { htReady } from '@/lib/hackatime';
import { hours, ago } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My locker | HACKOUT' };

export default async function Dashboard({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const sql = await db();
  const projects = await sql`select * from projects where user_id=${user.id} order by updated_at desc`;
  const orders = await sql`select * from orders where user_id=${user.id} order by created_at desc limit 50`;
  const events = orders.length
    ? await sql`select * from order_events where order_id in ${sql(orders.map((o) => o.id))} order by created_at`
    : [];
  const w = await wallet(user.id);
  const first = user.name.split(' ')[0];

  return (
    <>
      <Header user={user} on="/dashboard" />
      <main className="page">
        <div className="head">
          <h1>Hey{first ? `, ${first}` : ''}.</h1>
          <p className="wallet"><Reps n={w.balance} size={30} /> <span>reps</span></p>
        </div>

        {user.banned && <div className="notice notice--bad">You&apos;re banned from HACKOUT. Ask in #hackout if that&apos;s wrong.</div>}
        {!user.ysws_eligible && !user.banned && (
          <div className="notice">
            <span>Verify your Hack Club account to submit.</span>
            <a className="btn btn--sm btn--quiet" href="https://auth.hackclub.com" target="_blank" rel="noopener noreferrer">Verify</a>
          </div>
        )}
        {sp?.ordered && <div className="notice notice--good" role="status">Order placed.</div>}
        <HtNotice v={sp?.hackatime} />
        {htReady() && !user.hackatime && !user.banned && (
          <div className="notice">
            <span>Connect Hackatime so we can count your hours.</span>
            <a className="btn btn--sm" href="/api/hackatime/connect">Connect</a>
          </div>
        )}

        <h2 className="sec">Projects</h2>
        <div className="doors">
          {projects.map((p) => (
            <Link key={p.id} className="dooring" href={`/projects/${p.id}`}>
              <span className="dooring__name">{p.name || 'Untitled'}</span>
              <Status s={p.status} />
              <span className="dooring__meta">
                {p.status === 'approved' ? <>+<Reps n={p.reps} size={14} /></> : p.hackatime_seconds != null ? `${hours(p.hackatime_seconds)} h` : null}
              </span>
              <span className="dooring__handle" aria-hidden="true" />
            </Link>
          ))}
          {!user.banned && (
            <form action={createProject} className="dooring dooring--new">
              <button type="submit"><span>+</span>New project</button>
            </form>
          )}
          {Array.from({ length: (6 - ((projects.length + (user.banned ? 0 : 1)) % 6)) % 6 }, (_, i) => (
            <span key={`blank${i}`} className="dooring dooring--blank" aria-hidden="true"><span className="dooring__handle" /></span>
          ))}
        </div>

        <h2 className="sec" id="orders">Orders</h2>
        {orders.length === 0 ? (
          <p className="empty">No orders yet. <Link href="/shop">Shop</Link></p>
        ) : (
          <div className="panel">
            {orders.map((o) => {
              const ev = events.filter((e) => e.order_id === o.id);
              return (
                <article key={o.id} className="orow">
                  <div className="orow__main">
                    <h3>{o.item_name}</h3>
                    <span className="muted">{ago(o.created_at)}{o.tracking && <> &middot; tracking {o.tracking}</>}</span>
                  </div>
                  <Status s={o.status} />
                  {ev.length > 1 && (
                    <ol className="timeline">
                      {ev.map((e) => <li key={e.id}>{e.note} <time dateTime={new Date(e.created_at).toISOString()}>{ago(e.created_at)}</time></li>)}
                    </ol>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
