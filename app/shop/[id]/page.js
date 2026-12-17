import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { Reps } from '@/components/Reps';
import ItemImage from '@/components/ItemImage';
import { requireUser } from '@/lib/auth';
import { db, wallet } from '@/lib/db';
import { toId } from '@/lib/util';
import { placeOrder } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Order | HACKOUT' };

export default async function Order({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const sql = await db();
  const [item] = await sql`select * from items where id=${toId(id)} and active`;
  if (!item) notFound();
  const { balance } = await wallet(user.id);
  const left = balance - item.price;

  return (
    <>
      <Header user={user} on="/shop" />
      <main className="page">
        <Link className="back" href="/shop">&larr; Gear wall</Link>
        <div className="head">
          <div>
            <span className="kicker">Checkout</span>
            <h1>{item.name}</h1>
          </div>
        </div>
        <div className="split">
          <div className="card item hangtag hangtag--solo">
            <ItemImage item={item} />
            <div className="item__body">
              <h3>{item.name}</h3>
              <p>{item.description}</p>
              <dl className="facts" style={{ marginTop: 10 }}>
                <dt>Price</dt><dd><Reps n={item.price} /></dd>
                <dt>You have</dt><dd><Reps n={balance} /></dd>
                <dt>Left after</dt><dd>{left >= 0 ? <Reps n={left} /> : <span className="out">{-left} reps short</span>}</dd>
              </dl>
            </div>
          </div>
          <div className="parcel parcel--form">
           <div className="parcel__label">
            <span className="parcel__from">HACKOUT gear &middot; ship to</span>
            <h3>Where should we send it?</h3>
            <ActionForm action={placeOrder} className="f">
              <input type="hidden" name="item" value={item.id} />
              <label>Shipping address
                <small>Only the HACKOUT team that ships orders can see this.</small>
                <textarea name="address" maxLength={600} required placeholder={'Name\nStreet and number\nCity, state, postcode\nCountry'} />
              </label>
              <div className="row">
                <Submit>Order for {item.price} reps</Submit>
              </div>
            </ActionForm>
           </div>
          </div>
        </div>
      </main>
    </>
  );
}
