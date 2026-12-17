import Link from 'next/link';
import Lockers from '@/components/Lockers';
import { Reps } from '@/components/Reps';
import { currentUser } from '@/lib/auth';
import { db, REPS_PER_HOUR } from '@/lib/db';

export const dynamic = 'force-dynamic';

const SLACK = 'https://hackclub.enterprise.slack.com/archives/C0CMYGR0AL9';

// The landing page works even before the database is connected.
async function load() {
  try {
    const sql = await db();
    const items = await sql`select name, price from items where active order by price limit 5`;
    return { user: await currentUser(), items };
  } catch {
    return { user: null, items: [] };
  }
}

export default async function Home() {
  const { user, items } = await load();
  const enter = user ? '/dashboard' : '/api/auth/login';

  const lockers = [
    {
      id: 'join', label: 'join',
      content: (
        <>
          <h2>join</h2>
          {user ? (
            <>
              <p>You're in, {user.name.split(' ')[0] || 'friend'}. Your locker is waiting.</p>
              <Link className="btn" href="/dashboard">Open my locker</Link>
            </>
          ) : (
            <>
              <p>Log in with your Hack Club account to start a project.</p>
              <a className="btn" href="/api/auth/login">Log in with Hack Club</a>
            </>
          )}
          <p className="small">Questions? Ask in <a href={SLACK} target="_blank" rel="noopener noreferrer">#hackout</a>.</p>
          <p className="small">Free. 18 and under.</p>
        </>
      ),
    },
    {
      id: 'how', label: 'how it works',
      content: (
        <>
          <h2>how it works</h2>
          <ol>
            <li>Build a fun project about health, fitness or sports. A game, an app, a site.</li>
            <li>Put it on GitHub with a README.</li>
            <li>Submit it here. A reviewer tries it out.</li>
            <li>Earn reps. Spend them on gear we mail to you.</li>
          </ol>
        </>
      ),
    },
    {
      id: 'gear', label: 'gear',
      content: (
        <>
          <h2>gear</h2>
          <p>Every approved hour = <b>{REPS_PER_HOUR} reps</b>.</p>
          {items.length > 0 && (
            <ul className="prices">
              {items.map((i) => <li key={i.name}>{i.name.toLowerCase()} <Reps n={i.price} size={18} /></li>)}
            </ul>
          )}
          <Link className="more" href="/shop">the whole shop &rarr;</Link>
        </>
      ),
    },
    {
      id: 'faq', label: 'faq',
      content: (
        <>
          <h2>faq</h2>
          <dl>
            <dt>do I have to be sporty?</dt><dd>Nope.</dd>
            <dt>never coded before?</dt><dd>Start small. Ask in #hackout.</dd>
            <dt>does it cost anything?</dt><dd>No, it's free.</dd>
            <dt>can it give medical advice?</dt><dd>No. Tracking and motivating is great.</dd>
            <dt>deadline?</dt><dd>Dates drop in #hackout first.</dd>
          </dl>
        </>
      ),
    },
  ];

  return (
    <>
      <header className="top">
        <a className="flag" href="https://hackclub.com/">
          <img src="https://assets.hackclub.com/flag-orpheus-top.svg" alt="Hack Club" width="112" height="63" />
        </a>
        <nav className="top__nav">
          <Link className="top__link" href="/shop">shop</Link>
          <a className="top__login" href={enter}>{user ? 'my locker' : 'log in'}</a>
        </nav>
      </header>

      <main className="gym">
        <div className="wall">
          <h1 className="mark">HACKOUT</h1>
          <p className="tag">Build a fun project about health, fitness or sports.</p>
        </div>
        <Lockers lockers={lockers} />
        <div className="floor" aria-hidden="true">
          <img className="stretch" src="/assets/orpheus/leaping_dino.png" alt="" width="569" height="421" />
        </div>
      </main>

      <footer className="foot">
        <p>a <a href="https://hackclub.com/">hack club</a> ysws</p>
      </footer>
    </>
  );
}
