import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import ItemImage from '@/components/ItemImage';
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
      <Header user={user} on="/shop" />
      <main className="page">
        <div className="shophead">
          <div>
            <h1>Shop</h1>
            <p>Spend your reps on gear. We mail it to you.</p>
          </div>
          {user ? (
            <div className="shophead__me">
              <p className="wallet"><Reps n={balance} size={30} /> <span>reps</span></p>
              <Link href="/dashboard">Earn more: {REPS_PER_HOUR} reps per approved hour</Link>
            </div>
          ) : (
            <div className="shophead__me">
              <a className="btn" href="/api/auth/login">Log in to start earning</a>
            </div>
          )}
        </div>

        {items.length === 0 ? <p className="empty">The shop is being stocked. Check back soon.</p> : (
          <ul className="items">
            {items.map((i) => {
              const gap = i.price - balance;
              return (
                <li key={i.id} className="item">
                  <ItemImage item={i} />
                  <div className="item__body">
                    <div className="item__top">
                      <h2>{i.name}</h2>
                      <Reps n={i.price} size={18} />
                    </div>
                    <p>{i.description}</p>
                    <div className="item__foot">
                      {i.stock <= 0 ? <span className="out">Out of stock</span>
                        : !user ? <span className="muted">{Math.ceil(i.price / REPS_PER_HOUR)} approved hours</span>
                        : gap <= 0 ? <Link className="btn btn--sm" href={`/shop/${i.id}`}>Get it</Link>
                        : (
                          <div className="togo">
                            <span className="togo__bar"><i style={{ width: `${Math.round((balance / i.price) * 100)}%` }} /></span>
                            <span className="togo__n">{gap} reps to go</span>
                          </div>
                        )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}
