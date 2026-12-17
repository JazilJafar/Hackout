import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import ItemImage from '@/components/ItemImage';
import Timer from '@/components/Timer';
import { currentUser } from '@/lib/auth';
import { db, wallet, REPS_PER_HOUR } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Shop | HACKOUT' };

export default async function Shop() {
  const user = await currentUser();
  const sql = await db();
  const items = await sql`select * from items where active order by price, name`;
  const balance = user ? (await wallet(user.id)).balance : 0;

  return (
    <>
      {user ? <Header user={user} on="/shop" /> : (
        <header className="bar"><div className="bar__in">
          <Link className="bar__mark" href="/">HACKOUT</Link>
          <span style={{ marginLeft: 'auto' }}><a className="btn btn--sm" href="/api/auth/login">Log in</a></span>
        </div></header>
      )}
      <main className="page">
        <div className="head">
          <div>
            <p className="kicker">Gear wall</p>
            <h1>Shop</h1>
            <p>Real gear, mailed to you. Every approved hour = {REPS_PER_HOUR} reps.</p>
          </div>
          {user && <Timer value={balance} size="big" />}
        </div>

        {items.length === 0 ? <p className="empty">The shop is being stocked. Check back soon.</p> : (
          <div className="pegboard"><div className="shelf">
            {items.map((i) => (
              <article key={i.id} className="hangtag item">
                <ItemImage item={i} />
                <div className="item__body">
                  <h3>{i.name}</h3>
                  <p>{i.description}</p>
                  <div className="item__foot">
                    <Reps n={i.price} />
                    {i.stock <= 0 ? <span className="out">Out of stock</span>
                      : !user ? <a className="btn btn--sm btn--quiet" href="/api/auth/login">Log in</a>
                      : balance >= i.price ? <Link className="btn btn--sm" href={`/shop/${i.id}`}>Get it</Link>
                      : <span className="muted">{i.price - balance} to go</span>}
                  </div>
                </div>
              </article>
            ))}
          </div></div>
        )}
      </main>
    </>
  );
}
