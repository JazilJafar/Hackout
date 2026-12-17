import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { requireRole } from '@/lib/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Shop items | HACKOUT' };

export default async function Items({ searchParams }) {
  const user = await requireRole('admin');
  const sp = await searchParams;
  const sql = await db();
  const items = await sql`select * from items order by active desc, price, name`;

  return (
    <>
      <Header user={user} on="/admin/items" />
      <main className="page">
        <div className="head">
          <div><p className="kicker">Stock room</p><h1>Shop items</h1><p>What's in the shop, its price in reps and how many are left.</p></div>
          <Link className="btn" href="/admin/items/new">Add item</Link>
        </div>
        {sp?.saved && <div className="notice" role="status">Item saved.</div>}
        <div style={{ overflowX: 'auto' }}>
          <table className="t">
            <thead><tr><th>Item</th><th>Price</th><th>Stock</th><th>In shop</th><th></th></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td><b>{i.name}</b><br /><span className="muted">{i.description}</span></td>
                  <td><Reps n={i.price} size={16} /></td>
                  <td>{i.stock <= 5 ? <b className="out">{i.stock}</b> : i.stock}</td>
                  <td>{i.active ? 'Yes' : <span className="muted">Hidden</span>}</td>
                  <td><Link className="btn btn--sm btn--quiet" href={`/admin/items/${i.id}`}>Edit</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </>
  );
}
