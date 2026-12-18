import Link from 'next/link';
import { wallet } from '@/lib/db';
import { Reps } from './Reps';

// Top bar for every page except the front page. Works logged out too.
export default async function Header({ user, on }) {
  const w = user ? await wallet(user.id) : null;
  const links = user ? [
    ['/dashboard', 'My locker'],
    ['/shop', 'Shop'],
    user.roles.reviewer && ['/review', 'Review'],
    user.roles.fraud && ['/fraud', 'Fraud'],
    user.roles.final && ['/final', 'Payouts'],
    user.roles.shipper && ['/ship', 'Shipping'],
    user.roles.admin && ['/admin/items', 'Items'],
  ].filter(Boolean) : [['/shop', 'Shop']];
  return (
    <header className="bar">
      <div className="bar__in">
        <Link className="bar__mark" href="/">HACKOUT</Link>
        <nav className="bar__nav" aria-label="Main">
          {links.map(([href, label]) => (
            <Link key={href} href={href} aria-current={on === href ? 'page' : undefined}>{label}</Link>
          ))}
        </nav>
        <div className="bar__right">
          {user ? (
            <>
              <Link className="bar__reps" href="/shop" title="Your reps"><Reps n={w.balance} size={18} /></Link>
              <form action="/api/auth/logout" method="post">
                <button className="bar__out" type="submit">Log out</button>
              </form>
            </>
          ) : (
            <a className="btn btn--sm" href="/api/auth/login">Log in</a>
          )}
        </div>
      </div>
    </header>
  );
}
