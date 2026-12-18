import Link from 'next/link';
import Header from '@/components/Header';
import { OrderCards } from '@/components/Cards';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Orders | HACKOUT' };

export default async function Orders({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const sql = await db();
  const orders = await sql`select * from orders where user_id=${user.id} order by created_at desc limit 50`;
  const last = orders.length
    ? await sql`select distinct on (order_id) order_id, note, created_at from order_events
                where order_id in ${sql(orders.map((o) => o.id))} order by order_id, created_at desc`
    : [];
  return (
    <>
      <Header user={user} on="/orders" />
      <main className="page">
        <div className="head"><h1>Orders</h1></div>
        {sp?.ordered && <div className="notice notice--good" role="status">Order placed. We&apos;ll update it here when it ships.</div>}
        {orders.length === 0
          ? <p className="empty">Nothing ordered yet. <Link href="/shop">Go to the shop</Link>.</p>
          : <OrderCards orders={orders} last={last} />}
      </main>
    </>
  );
}
