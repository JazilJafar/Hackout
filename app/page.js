import Link from 'next/link';
import { Reps } from '@/components/Reps';
import Lockers from '@/components/Lockers';
import { currentUser } from '@/lib/auth';
import { db, REPS_PER_HOUR } from '@/lib/db';
import { START_LABEL } from '@/lib/hackatime';

export const dynamic = 'force-dynamic';

const SLACK = 'https://hackclub.enterprise.slack.com/archives/C0CMYGR0AL9';

// The landing page works even before the database is connected.
async function load() {
  try {
    const sql = await db();
    const items = await sql`select name, price from items where active order by price limit 6`;
    return { user: await currentUser(), items };
  } catch {
    return { user: null, items: [] };
  }
}

const PROGRAM = [
  ['Build', 'A game, an app, a site, a gadget. Anything about health, fitness or sports.'],
  ['Track', 'Code with Hackatime on. It counts your hours for you.'],
  ['Ship', 'Put it on GitHub with a README and a demo. Submit it here.'],
  ['Get gear', `A reviewer tries it. Every approved hour is ${REPS_PER_HOUR} reps to spend in the shop.`],
];

const FAQ = [
  ['Do I have to be sporty?', 'No. Plenty of good projects come from people who hate running.'],
  ['Never coded before?', 'Start small. A step counter or a workout timer is a great first project.'],
  ['Who can join?', 'Anyone 18 or under with a Hack Club account.'],
  ['Does it cost anything?', 'No. The gear and the shipping are free.'],
  ['Can it give medical advice?', 'Please don\'t. Tracking, training and motivating are all great.'],
  ['Where do I ask things?', <>In <a href={SLACK} target="_blank" rel="noopener noreferrer">#hackout</a> on Slack.</>],
];

export default async function Home() {
  const { user, items } = await load();

  return (
    <>
      <header className="nav">
        <div className="wrap nav__in">
          <Link className="nav__mark" href="/">HACKOUT</Link>
          <nav className="nav__links">
            <Link href="/shop">Shop</Link>
            {user
              ? <Link className="btn btn--sm" href="/dashboard">My locker</Link>
              : <a className="btn btn--sm" href="/api/auth/login">Log in</a>}
          </nav>
        </div>
      </header>

      <main>
        <section className="hero wrap">
          <div>
            <p className="eyebrow">Hack Club YSWS &middot; from {START_LABEL}</p>
            <h1 className="hero__title">Build a fun project about health, fitness or sports.</h1>
          </div>
          <div className="hero__side">
            <p className="hero__sub">Ship it, and we&apos;ll mail you real gym gear for it. Free, for teens.</p>
            {user
              ? <Link className="btn" href="/dashboard">Open my locker &rarr;</Link>
              : <a className="btn" href="/api/auth/login">Log in with Hack Club &rarr;</a>}
          </div>
        </section>

        <section className="wrap" id="program">
          <Lockers lockers={[
            {
              id: 'join', label: 'Join',
              content: (
                <>
                  <h2>Join</h2>
                  {user ? (
                    <>
                      <p>You&apos;re in, {user.name.split(' ')[0] || 'friend'}.</p>
                      <Link className="btn btn--sm" href="/dashboard">Open my locker &rarr;</Link>
                    </>
                  ) : (
                    <>
                      <p>Log in with your Hack Club account to start a project.</p>
                      <a className="btn btn--sm" href="/api/auth/login">Log in with Hack Club</a>
                    </>
                  )}
                  <p className="small muted">Free. 18 and under. Questions go in <a href={SLACK} target="_blank" rel="noopener noreferrer">#hackout</a>.</p>
                </>
              ),
            },
            {
              id: 'how', label: 'How it works',
              content: (
                <>
                  <h2>How it works</h2>
                  <ol className="steps">
                    {PROGRAM.map(([name, what]) => <li key={name}><b>{name}.</b> {what}</li>)}
                  </ol>
                </>
              ),
            },
            {
              id: 'gear', label: 'Gear',
              content: (
                <>
                  <h2>Gear</h2>
                  <p className="small muted">Every approved hour = {REPS_PER_HOUR} reps.</p>
                  {items.length > 0 ? (
                    <ul className="menu menu--tight">
                      {items.map((i) => <li key={i.name}><span>{i.name}</span><i aria-hidden="true" /><Reps n={i.price} size={16} /></li>)}
                    </ul>
                  ) : <p className="muted">Being stocked.</p>}
                  <Link className="more" href="/shop">Whole shop &rarr;</Link>
                </>
              ),
            },
            {
              id: 'faq', label: 'FAQ',
              content: (
                <>
                  <h2>FAQ</h2>
                  <dl className="qa">
                    {FAQ.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}
                  </dl>
                </>
              ),
            },
          ]} />
        </section>
      </main>

      <footer className="foot">
        <div className="wrap foot__in">
          <span>HACKOUT is a <a href="https://hackclub.com/">Hack Club</a> YSWS.</span>
        </div>
      </footer>
    </>
  );
}
