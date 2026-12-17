import Link from 'next/link';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import { requireRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { ago } from '@/lib/util';
import { updateOrder } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Shipping | HACKOUT' };

const TABS = [['pending', 'To pack'], ['shipped', 'On the way'], ['delivered', 'Delivered'], ['cancelled', 'Cancelled']];

export default async function Ship({ searchParams }) {
  const user = await requireRole('shipper');
  const sp = await searchParams;
  const tab = TABS.some(([k]) => k === sp?.s) ? sp.s : 'pending';
  const sql = await db();
  const orders = await sql`select o.*, u.name as maker, u.email from orders o join users u on u.id=o.user_id
    where o.status=${tab} order by o.created_at ${tab === 'pending' ? sql`asc` : sql`desc`} limit 200`;
  const events = orders.length ? await sql`select * from order_events where order_id in ${sql(orders.map((o) => o.id))} order by created_at` : [];
  const [counts] = await sql`select count(*) filter (where status='pending')::int as pending, count(*) filter (where status='shipped')::int as shipped from orders`;

  return (
    <>
      <Header user={user} on="/ship" />
      <main className="page">
        <div className="head">
          <div>
            <p className="kicker">Loading dock</p>
            <h1>Shipping</h1>
            <p>{counts.pending} to pack &middot; {counts.shipped} on the way. Every update shows up on the builder's page.</p>
          </div>
          <div className="row">
            {TABS.map(([k, label]) => <Link key={k} className={`btn btn--sm${k === tab ? '' : ' btn--quiet'}`} href={`/ship?s=${k}`}>{label}</Link>)}
          </div>
        </div>

        {sp?.updated && <div className="notice" role="status">Order #{Number(sp.updated) || ''} updated. The builder can see it now.</div>}
        {orders.length === 0 ? <p className="empty">No orders here.</p> : (
          <div className="list">
            {orders.map((o) => (
              <article key={o.id} className="card ship ship--parcel">
                <div>
                  <h3>#{o.id} {o.item_name}</h3>
                  <p className="muted" style={{ margin: '0 0 10px' }}>{o.maker} &middot; {o.email} &middot; <Reps n={o.price} size={16} /> &middot; {ago(o.created_at)}</p>
                  <div className="address">{o.address}</div>
                  <ol className="timeline">
                    {events.filter((e) => e.order_id === o.id).map((e) => <li key={e.id}><b>{e.note}</b><time>{ago(e.created_at)}</time></li>)}
                  </ol>
                </div>
                <ActionForm action={updateOrder} className="f">
                  <input type="hidden" name="id" value={o.id} />
                  <p style={{ margin: 0 }}>Now: <Status s={o.status} /></p>
                  {o.status !== 'cancelled' && <>
                    <label>Move to
                      <select name="status" defaultValue={{ pending: 'shipped', shipped: 'delivered' }[o.status] || o.status}>
                        <option value={o.status}>Keep as is (just add a note)</option>
                        {{ pending: ['shipped', 'cancelled'], shipped: ['delivered', 'pending'], delivered: ['shipped'] }[o.status].map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </label>
                    <label>Tracking<small>Number or link. The builder sees it.</small>
                      <input name="tracking" maxLength={200} defaultValue={o.tracking} /></label>
                    <label>Update for the builder<small>Optional, e.g. "Packed today, ships Monday".</small>
                      <input name="note" maxLength={500} /></label>
                    <div className="row"><Submit>Save update</Submit></div>
                  </>}
                </ActionForm>
              </article>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
