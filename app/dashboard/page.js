import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { requireUser } from '@/lib/auth';
import { db, wallet } from '@/lib/db';
import { createProject } from '@/app/actions';
import HtNotice from '@/components/HtNotice';
import ItemImage from '@/components/ItemImage';
import Icon from '@/components/Icon';
import Coach from '@/components/Coach';
import { ProjectCards } from '@/components/Cards';
import { htReady } from '@/lib/hackatime';
import { todo } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My locker | HACKOUT' };

const STAGES = ['Build', 'Review', 'Fraud check', 'Payout'];
// How far along the four stages a project is (number of stages reached).
const REACHED = { draft: 1, changes: 1, submitted: 2, fraud_check: 3, final_check: 4, approved: 4 };

// The one thing to do next, with the evidence for it.
function upNext(projects, user, needHackatime) {
  const open = projects.find((p) => p.status === 'changes') || projects.find((p) => p.status === 'draft');
  if (open) {
    const list = todo(open, user, needHackatime);
    const left = list.filter(([, ok]) => !ok).length;
    return {
      p: open,
      title: open.status === 'changes' ? `Fix ${open.name || 'your project'}` : left ? `Finish ${open.name || 'your project'}` : `Submit ${open.name}`,
      line: open.status === 'changes' ? open.feedback : left ? `${list.length - left} of ${list.length} done` : 'Everything is in. Send it to review.',
      missing: list.filter(([, ok]) => !ok).map(([label]) => label.toLowerCase()),
      action: open.status === 'changes' ? 'Make the changes' : left ? 'Keep going' : 'Submit it',
    };
  }
  const waiting = projects.find((p) => ['submitted', 'fraud_check', 'final_check'].includes(p.status));
  if (waiting) {
    return {
      p: waiting,
      title: `${waiting.name || 'Your project'} is ${{ submitted: 'in review', fraud_check: 'in the fraud check', final_check: 'almost paid' }[waiting.status]}`,
      line: 'Start the next one while you wait.',
      stage: REACHED[waiting.status],
      action: null,
    };
  }
  return {
    p: null,
    title: projects.length ? 'Start your next project' : 'Start your first project',
    line: 'Anything about health, fitness or sports.',
    action: null,
  };
}


export default async function Dashboard({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const sql = await db();
  const projects = await sql`select * from projects where user_id=${user.id} order by updated_at desc`;
  const items = await sql`select id, name, price, image_url from items where active and stock > 0 order by price, name`;
  const w = await wallet(user.id);
  const first = user.name.split(' ')[0];
  const needHackatime = htReady();
  const next = upNext(projects, user, needHackatime);

  // The next piece of gear to aim for.
  const goal = items.find((i) => i.price > w.balance);
  

  return (
    <>
      <Header user={user} on="/dashboard" />
      <main className="page dash">
        <h1 className="banner">Hey{first ? `, ${first}` : ''}!</h1>

        {user.banned && <div className="notice notice--bad">You&apos;re banned from HACKOUT. Ask in #hackout if that&apos;s wrong.</div>}
        <HtNotice v={sp?.hackatime} />

        <div className="dash__top">
          <section className="box warm" aria-labelledby="next-title">
            <span className="sticker">Up next</span>
            <h2 id="next-title" className="warm__title">{next.title}</h2>
            {next.missing?.length > 0 && <p className="warm__line">Still missing: {next.missing.join(', ')}.</p>}
            {next.p?.status === 'changes' && next.line && <p className="warm__fb"><b>Reviewer:</b> {next.line}</p>}
            {!next.missing?.length && next.line && next.p?.status !== 'changes' && <p className="warm__line">{next.line}</p>}

            {next.stage && (
              <ol className="stages">
                {STAGES.map((s, i) => <li key={s} className={i < next.stage - 1 ? 'is-done' : i === next.stage - 1 ? 'is-now' : undefined}>{i < next.stage - 1 && <Icon name="check" size={16} />}{s}</li>)}
              </ol>
            )}

            <div className="warm__actions">
              {needHackatime && !user.hackatime && !user.banned && (
                <a className="btn btn--go" href="/api/hackatime/connect">Connect Hackatime</a>
              )}
              {next.action ? (
                <Link className={`btn ${needHackatime && !user.hackatime ? '' : 'btn--go'}`} href={`/projects/${next.p.id}`}>{next.action}</Link>
              ) : !user.banned && (
                <form action={createProject}><button className={`btn ${needHackatime && !user.hackatime ? '' : 'btn--go'}`} type="submit"><Icon name="plus" size={18} />New project</button></form>
              )}
            </div>
          </section>

          <section className="box score" aria-labelledby="purse-title">
            <h2 id="purse-title" className="score__label">Your reps</h2>
            <p className="score__n"><Reps n={w.balance} size={40} /></p>
            {goal ? (
              <div className="goal">
                <ItemImage item={goal} />
                <div className="goal__txt">
                  <span>Saving for</span>
                  <b>{goal.name}</b>
                  <span className="meter__bar"><i style={{ width: `${Math.round((w.balance / goal.price) * 100)}%` }} /></span>
                  <span>{goal.price - w.balance} reps to go</span>
                </div>
              </div>
            ) : <p className="score__can">{items.length ? 'You can get anything in the shop!' : 'The shop is being stocked.'}</p>}
            <Link className="btn btn--sm score__shop" href="/shop"><Icon name="shop" size={18} />Shop</Link>
          </section>
        </div>

        {projects.length > 0 && (
          <section className="sec" aria-labelledby="proj-title">
            <div className="sec__head">
              <h2 id="proj-title" className="sec__title">Latest projects</h2>
              <Link href="/projects">All {projects.length} &rarr;</Link>
            </div>
            <ProjectCards projects={projects.slice(0, 3)} />
          </section>
        )}
      </main>
      <Coach />
    </>
  );
}
