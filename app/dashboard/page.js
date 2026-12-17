import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import Barbell from '@/components/Barbell';
import { requireUser } from '@/lib/auth';
import { db, wallet, REPS_PER_HOUR } from '@/lib/db';
import { createProject, disconnectHackatime } from '@/app/actions';
import { ActionForm, Submit } from '@/components/Form';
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
          <div>
            <p className="kicker">Locker {String(user.id).padStart(3, '0')}</p>
            <h1>Hey{first ? `, ${first}` : ''}.</h1>
            <p>Every approved hour of building = {REPS_PER_HOUR} reps.</p>
          </div>
          <dl className="stats">
            <div><dt>Reps</dt><dd><Reps n={w.balance} size={22} /></dd></div>
            <div><dt>Hours approved</dt><dd className="num">{w.hours}</dd></div>
            <div><dt>Spent</dt><dd className="num">{w.spent}</dd></div>
          </dl>
        </div>

        {user.banned && <div className="notice notice--bad">Your account is banned from HACKOUT. If you think that's a mistake, message the organizers in #hackout.</div>}
        {!user.ysws_eligible && !user.banned && (
          <div className="notice">
            <span>Verify your Hack Club account before you submit. You can start building now.</span>
            <a className="btn btn--sm btn--quiet" href="https://auth.hackclub.com" target="_blank" rel="noopener noreferrer">Verify</a>
          </div>
        )}
        {sp?.ordered && <div className="notice" role="status">Order placed! Follow it below.</div>}
        <HtNotice v={sp?.hackatime} />
        {htReady() && !user.hackatime && !user.banned && (
          <div className="checkin">
            <div className="checkin__step">Step 1</div>
            <div className="checkin__body">
              <h3>Connect Hackatime</h3>
              <p>It counts the time you spend coding. That's how your projects earn reps.</p>
            </div>
            <a className="btn" href="/api/hackatime/connect">Connect Hackatime</a>
          </div>
        )}
        {htReady() && user.hackatime && (
          <div className="htline">
            <span className="htline__dot" aria-hidden="true" /> Hackatime connected
            <ActionForm action={disconnectHackatime}><Submit className="linkbtn">Disconnect</Submit></ActionForm>
          </div>
        )}

        <h2 className="sec">Projects</h2>
        <div className="plist">
          {projects.length === 0 && <p className="empty">No projects yet. Start one, even if it&apos;s just an idea.</p>}
          {projects.map((p) => (
            <Link key={p.id} className="prow" href={`/projects/${p.id}`}>
              <span className="prow__id num">#{p.id}</span>
              <span className="prow__name">{p.name || 'Untitled'}</span>
              <Barbell status={p.status} />
              <Status s={p.status} />
              <span className="prow__meta">
                {p.status === 'approved' ? <>+<Reps n={p.reps} size={16} /></> : p.hackatime_seconds != null ? `${hours(p.hackatime_seconds)} h` : ago(p.updated_at)}
              </span>
            </Link>
          ))}
          {!user.banned && (
            <form action={createProject} className="plist__new">
              <button className="btn btn--quiet" type="submit">+ New project</button>
            </form>
          )}
        </div>

        <h2 className="sec" id="orders">Orders</h2>
        {orders.length === 0 ? (
          <p className="empty">Nothing yet. <Link href="/shop">Visit the shop</Link> when you have reps.</p>
        ) : (
          <div className="orders">
            {orders.map((o) => (
              <article key={o.id} className="parcel">
                <div className="parcel__label">
                  <span className="parcel__from">HACKOUT gear &middot; order #{o.id}</span>
                  <h3>{o.item_name}</h3>
                  <span className="muted">Ordered {ago(o.created_at)} &middot; <Reps n={o.price} size={16} /></span>
                  {o.tracking && <p className="tracking">Tracking <b>{o.tracking}</b></p>}
                </div>
                <span className="parcel__status"><Status s={o.status} /></span>
                <ol className="timeline">
                  {events.filter((e) => e.order_id === o.id).map((e) => (
                    <li key={e.id}><b>{e.note}</b><time dateTime={new Date(e.created_at).toISOString()}>{ago(e.created_at)}</time></li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
