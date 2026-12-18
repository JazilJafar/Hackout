import Link from 'next/link';
import { wallet } from '@/lib/db';
import { Reps } from './Reps';
import Icon from './Icon';

// The sidebar on every page except the front page. A top bar on phones. Works logged out too.
export default async function Header({ user, on }) {
  const w = user ? await wallet(user.id) : null;
  const links = user ? [
    ['/dashboard', 'My locker', 'locker'],
    ['/projects', 'Projects', 'code'],
    ['/shop', 'Shop', 'shop'],
    ['/orders', 'Orders', 'box'],
    ['/guide', 'Guide', 'book'],
    user.roles.reviewer && ['/review', 'Review', 'review'],
    user.roles.fraud && ['/fraud', 'Fraud', 'fraud'],
    user.roles.final && ['/final', 'Payouts', 'payout'],
    user.roles.shipper && ['/ship', 'Shipping', 'ship'],
    user.roles.admin && ['/admin/items', 'Items', 'items'],
  ].filter(Boolean) : [['/shop', 'Shop', 'shop'], ['/guide', 'Guide', 'book']];
  return (
    <header className="bar">
      <Link className="bar__mark" href="/">HACKOUT</Link>
      <nav className="bar__nav" aria-label="Main">
        {links.map(([href, label, icon]) => (
          <Link key={href} href={href} aria-current={on === href ? 'page' : undefined}>
            <Icon name={icon} />{label}
          </Link>
        ))}
      </nav>
      <div className="bar__me">
        {user ? (
          <>
            <span className="bar__name">{user.name.split(' ')[0] || 'You'}</span>
            <Link className="bar__reps" href="/shop" title="Your reps"><Reps n={w.balance} size={18} /></Link>
            <form action="/api/auth/logout" method="post">
              <button className="bar__out" type="submit" title="Log out"><Icon name="out" size={18} /><span className="sr">Log out</span></button>
            </form>
          </>
        ) : (
          <a className="btn btn--sm" href="/api/auth/login">Log in</a>
        )}
      </div>
    </header>
  );
}
