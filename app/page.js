import Link from 'next/link';
import { Reps } from '@/components/Reps';
import RepsCalc from '@/components/RepsCalc';
import ItemImage from '@/components/ItemImage';
import { currentUser } from '@/lib/auth';
import { db, REPS_PER_HOUR } from '@/lib/db';
import { START_LABEL } from '@/lib/hackatime';

export const dynamic = 'force-dynamic';

const SLACK = 'https://hackclub.enterprise.slack.com/archives/C0CMYGR0AL9';
const Slack = () => <a href={SLACK} target="_blank" rel="noopener noreferrer">#hackout</a>;

// The landing page works even before the database is connected.
async function load() {
  try {
    const sql = await db();
    const items = await sql`select id, name, description, price, image_url from items where active order by price, name`;
    return { user: await currentUser(), items };
  } catch {
    return { user: null, items: [] };
  }
}

const IDEAS = [
  'A workout timer that counts you in',
  'A step leaderboard for your friends',
  'A score keeper for pickup games',
  'A game you play with jumping jacks',
  'A gym log that is quick to fill in',
  'A water reminder that is actually fun',
  'A stretch routine picker',
  'A site for your school team',
];

const STEPS = [
  ['Build', 'Anything about health, fitness or sports. Small is fine.', '/assets/workout/orpheus-pushups.png', 'pushups'],
  ['Track', 'Turn on Hackatime in your editor. It counts your hours.', '/assets/workout/orpheus-jump-rope.png', 'rope'],
  ['Ship', 'Put it on GitHub with a README and a demo, then submit it here.', '/assets/workout/orpheus-running.png', 'run'],
  ['Get gear', 'A reviewer tries it, we check the hours, and the reps land in your locker.', '/assets/orpheus/MohammedMMC_Strong_Dino.png', 'still'],
];

const FAQ = [
  ['Do I have to be sporty?', 'No. Plenty of good projects come from people who hate running.'],
  ['Never coded before?', 'Start small. A workout timer is a great first project.'],
  ['Who can join?', 'Teens aged 13 to 18 with a verified Hack Club account.'],
  ['Does it cost anything?', 'No. The gear and the shipping are free.'],
  ['Can it give medical advice?', 'Please don\'t. Tracking, training and motivating are all great.'],
  ['Where do I ask things?', <>In <Slack /> on the Hack Club Slack.</>],
];

export default async function Home() {
  const { user, items } = await load();
  const cta = user
    ? <Link className="btn btn--big" href="/dashboard">Open my locker</Link>
    : <a className="btn btn--big" href="/api/auth/login">Log in with Hack Club</a>;

  // The worked example: 6 hours, and the priciest gear that fits in those reps.
  const exHours = 6;
  const exReps = exHours * REPS_PER_HOUR;
  const exPick = items.filter((i) => i.price <= exReps).at(-1);

  return (
    <div className="land">
      <header className="lnav">
        <Link className="lnav__mark" href="/">
          <img src="https://assets.hackclub.com/flag-standalone.svg" alt="Hack Club" width="68" height="24" />
          HACKOUT
        </Link>
        <nav className="lnav__links" aria-label="Sections">
          <a href="#how">How it works</a>
          <a href="#gear">Gear</a>
          <a href="#faq">FAQ</a>
        </nav>
        {user
          ? <Link className="btn btn--sm" href="/dashboard">My locker</Link>
          : <a className="btn btn--sm" href="/api/auth/login">Log in</a>}
      </header>

      <main>
        <section className="hero">
          <div className="hero__copy">
            <h1>Build a fun project about health, fitness or sports.</h1>
            <p className="hero__sub">Ship it and we mail you gym gear. Every approved hour of coding is {REPS_PER_HOUR} reps to spend in the shop.</p>
            <div className="hero__go">
              {cta}
              <span className="hero__small">Free, for teens 13 to 18.</span>
            </div>
          </div>
          <div className="lane" aria-hidden="true">
            <span className="lane__runner" />
          </div>
        </section>

        <section className="ex" aria-labelledby="ex-title">
          <div className="ex__head">
            <h2 id="ex-title">One project, start to finish</h2>
            <p className="ex__tag">Made-up example</p>
          </div>
          <div className="ex__flow">
            <article className="ex__card">
              <h3>Rep Counter</h3>
              <p>A web app that counts your push-ups through the webcam and keeps a streak.</p>
              <p className="ex__meta">Public repo, README, live demo</p>
            </article>
            <div className="ex__step"><b>{exHours} hours</b><span>on Hackatime, approved</span></div>
            <div className="ex__step ex__step--reps"><Reps n={exReps} size={30} /><span>in your locker</span></div>
            <div className="ex__step ex__step--gear">
              {exPick ? <><b>{exPick.name}</b><span>{exPick.price} reps, mailed to you</span></> : <><b>Gear</b><span>from the shop</span></>}
            </div>
          </div>
        </section>

        <section className="rate" aria-labelledby="rate-title">
          <h2 id="rate-title" className="rate__big">1 hour <span>=</span> {REPS_PER_HOUR} reps</h2>
          <p>Hackatime counts the time while you code. A reviewer approves the hours, and the reps are yours.</p>
        </section>

        <section className="try" aria-labelledby="try-title">
          <div className="try__head">
            <h2 id="try-title">What could you get?</h2>
            <p>Slide it. These are the real shop prices.</p>
          </div>
          <RepsCalc items={items.map(({ name, price }) => ({ name, price }))} perHour={REPS_PER_HOUR} />
        </section>

        <section className="ideas" aria-labelledby="ideas-title">
          <div className="ideas__head">
            <h2 id="ideas-title">Stuck for an idea?</h2>
            <p>Take one of these. Games, apps, sites and gadgets all count.</p>
          </div>
          <ul className="ideas__list">
            {IDEAS.map((i) => <li key={i}>{i}</li>)}
          </ul>
          <p className="ideas__no">Not a fit: anything that gives medical advice.</p>
        </section>

        <section className="how" id="how" aria-labelledby="how-title">
          <h2 id="how-title">How it works</h2>
          <ol className="how__track">
            {STEPS.map(([name, what, img, kind]) => (
              <li key={name} className="how__lane">
                {kind === 'still'
                  ? <img className="how__pic" src={img} alt="" width="120" height="120" />
                  : <span className={`how__pic sprite sprite--${kind}`} aria-hidden="true" />}
                <h3>{name}</h3>
                <p>{what}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="rules" aria-labelledby="rules-title">
          <h2 id="rules-title">The rules</h2>
          <ul>
            <li>You&apos;re 13 to 18 and your Hack Club account is verified.</li>
            <li>The code is public on GitHub, with a README.</li>
            <li>There&apos;s a demo people can try: a site, a download or a video.</li>
            <li>Hackatime was on while you coded. Time since {START_LABEL} counts.</li>
            <li>It&apos;s your own work. We check the hours before anything is paid.</li>
          </ul>
        </section>

        <section className="gear" id="gear" aria-labelledby="gear-title">
          <div className="gear__head">
            <h2 id="gear-title">The gear</h2>
            <Link href="/shop">Open the shop</Link>
          </div>
          {items.length > 0 ? (
            <ul className="gear__grid">
              {items.map((i) => (
                <li key={i.id} className="tile">
                  <ItemImage item={i} />
                  <span className="tile__name">{i.name}</span>
                  <Reps n={i.price} size={18} />
                </li>
              ))}
            </ul>
          ) : <p className="empty">The shop is being stocked.</p>}
        </section>

        <section className="faq" id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title">Questions</h2>
          <div className="faq__list">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="end" aria-labelledby="end-title">
          <img src="/assets/orpheus/leaping_dino.png" alt="" width="160" height="160" />
          <h2 id="end-title">Your first project can be small.</h2>
          <p>A timer. A tracker. A tiny game. Ship it and start earning.</p>
          {cta}
        </section>
      </main>

      <footer className="lfoot">
        <p>HACKOUT is a <a href="https://hackclub.com/">Hack Club</a> YSWS.</p>
        <p>Questions? Ask in <Slack />.</p>
      </footer>
    </div>
  );
}
