import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { requireUser } from '@/lib/auth';
import { db, wallet } from '@/lib/db';
import { createProject } from '@/app/actions';
import HtNotice from '@/components/HtNotice';
import ItemImage from '@/components/ItemImage';
import Icon from '@/components/Icon';
import { htReady } from '@/lib/hackatime';
import { hours, ago, todo } from '@/lib/util';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'My locker | HACKOUT' };

const EDITABLE = ['draft', 'changes'];
const STAGES = ['Build', 'Review', 'Fraud check', 'Payout'];
// How far along the four stages a project is (number of stages reached).
const REACHED = { draft: 1, changes: 1, submitted: 2, fraud_check: 3, final_check: 4, approved: 4 };
const STAGE_TEXT = {
  draft: 'Draft', changes: 'Needs changes', submitted: 'In review', fraud_check: 'Fraud check',
  final_check: 'Payout check', approved: 'Paid', rejected: 'Not approved',
};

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
      list,
      action: open.status === 'changes' ? 'Make the changes' : left ? 'Keep going' : 'Submit it',
    };
  }
  const waiting = projects.find((p) => ['submitted', 'fraud_check', 'final_check'].includes(p.status));
  if (waiting) {
    return {
      p: waiting,
      title: `${waiting.name || 'Your project'} is ${{ submitted: 'in review', fraud_check: 'in the fraud check', final_check: 'almost paid' }[waiting.status]}`,
      line: 'Nothing to do. Start the next one while you wait.',
      stage: REACHED[waiting.status],
      action: null,
    };
  }
  return {
    p: null,
    title: projects.length ? 'Start your next project' : 'Start your first project',
    line: 'Anything about health, fitness or sports. Code it with Hackatime on.',
    action: null,
  };
}

// Each thing left before a project can ship, as a step card.
const STEP = {
  'Name': ['pen', 'Give it a name.'],
  'Description': ['pen', 'Say what it does. 30+ characters.'],
  'Code link': ['code', 'Public GitHub repo with a README.'],
  'Demo link': ['play', 'Something people can try.'],
  'Hackatime project': ['clock', 'Pick the hours that count.'],
  'Hackatime connected': ['clock', 'Link Hackatime so we can see your hours.'],
  'Verified account': ['id', 'Verify your age on Hack Club.'],
};
const TAG = {
  draft: ['Draft', ''], changes: ['Needs changes', 'red'], submitted: ['In review', 'yellow'], fraud_check: ['Checking hours', 'yellow'],
  final_check: ['Almost paid', 'blue'], approved: ['Paid', 'green'], rejected: ['Not approved', 'grey'],
};
const ORDER = { pending: ['Packing', 'yellow'], shipped: ['Shipped', 'blue'], delivered: ['Delivered', 'green'], cancelled: ['Cancelled', 'grey'] };

export default async function Dashboard({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const sql = await db();
  const projects = await sql`select * from projects where user_id=${user.id} order by updated_at desc`;
  const orders = await sql`select * from orders where user_id=${user.id} order by created_at desc limit 50`;
  const items = await sql`select id, name, price, image_url from items where active and stock > 0 order by price, name`;
  const last = orders.length
    ? await sql`select distinct on (order_id) order_id, note, created_at from order_events
                where order_id in ${sql(orders.map((o) => o.id))} order by order_id, created_at desc`
    : [];
  const w = await wallet(user.id);
  const first = user.name.split(' ')[0];
  const needHackatime = htReady();
  const next = upNext(projects, user, needHackatime);

  // The next piece of gear to aim for.
  const goal = items.find((i) => i.price > w.balance);
  const canBuy = items.filter((i) => i.price <= w.balance);

  const stepHref = (label) => label === 'Hackatime connected' ? '/api/hackatime/connect'
    : label === 'Verified account' ? 'https://auth.hackclub.com' : `/projects/${next.p.id}`;
  const done = next.list ? next.list.filter(([, ok]) => ok).length : 0;

  return (
    <>
      <Header user={user} on="/dashboard" />
      <main className="page dash">
        <h1 className="banner">Hey{first ? `, ${first}` : ''}!</h1>

        {user.banned && <div className="notice notice--bad">You&apos;re banned from HACKOUT. Ask in #hackout if that&apos;s wrong.</div>}
        {sp?.ordered && <div className="notice notice--good" role="status">Order placed. Track it below.</div>}
        <HtNotice v={sp?.hackatime} />

        <div className="dash__top">
          <section className="box warm" aria-labelledby="next-title">
            <span className="sticker">Up next</span>
            <h2 id="next-title" className="warm__title">{next.title}</h2>
            {next.list ? (
              <div className="meter" aria-label={`${done} of ${next.list.length} done`}>
                <span className="meter__n">{done} of {next.list.length}</span>
                <span className="meter__bar"><i style={{ width: `${(done / next.list.length) * 100}%` }} /></span>
              </div>
            ) : next.line && <p className="warm__line">{next.line}</p>}
            {next.p?.status === 'changes' && next.line && <p className="warm__fb"><b>Reviewer:</b> {next.line}</p>}

            {next.list && (
              <ul className="steps">
                {next.list.map(([label, ok]) => {
                  const [icon, hint] = STEP[label] || ['check', ''];
                  const ext = label === 'Verified account';
                  return (
                    <li key={label} className={`step ${ok ? 'step--done' : 'step--todo'}`}>
                      <span className="step__tag">{ok ? 'Done' : 'Todo'}<Icon name={ok ? 'check' : icon} size={16} /></span>
                      <b className="step__name">{label}</b>
                      {!ok && <span className="step__hint">{hint}</span>}
                      {!ok && (ext
                        ? <a className="step__go" href={stepHref(label)} target="_blank" rel="noopener noreferrer">Do it <Icon name="arrow" size={16} /></a>
                        : <a className="step__go" href={stepHref(label)}>Do it <Icon name="arrow" size={16} /></a>)}
                    </li>
                  );
                })}
              </ul>
            )}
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
            {canBuy.length > 0 && goal && <p className="score__can">You can already get {canBuy.length === 1 ? canBuy[0].name : `${canBuy.length} items`}.</p>}
            <Link className="btn btn--sm score__shop" href="/shop"><Icon name="shop" size={18} />Shop</Link>
            <p className="score__sum">{w.earned} earned &middot; {w.spent} spent &middot; {w.hours} h approved</p>
          </section>
        </div>

        <section className="sec" aria-labelledby="proj-title">
          <h2 id="proj-title" className="sec__title">Projects <span className="count">{projects.length}</span></h2>
          <ul className="pcards">
            {projects.map((p) => {
              const [t, c] = TAG[p.status] || [p.status, ''];
              return (
                <li key={p.id}>
                  <Link className="pcard" href={`/projects/${p.id}`}>
                    <span className={`sticker sticker--${c}`}>{t}</span>
                    <b className="pcard__name">{p.name || 'Untitled'}</b>
                    <span className="pcard__desc">{p.description || 'No description yet.'}</span>
                    <span className="pcard__foot">
                      <span className="chip"><Icon name="clock" size={15} />{p.hackatime_seconds != null ? `${hours(p.hackatime_seconds)} h` : '0 h'}</span>
                      {p.status === 'approved' && <span className="chip chip--green">+<Reps n={p.reps} size={14} /></span>}
                      <span className="pcard__go">{EDITABLE.includes(p.status) ? 'Edit' : 'View'}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
            {!user.banned && (
              <li>
                <form action={createProject} className="pcard-new">
                  <button type="submit"><Icon name="plus" size={30} />New project</button>
                </form>
              </li>
            )}
          </ul>
        </section>

        <section className="sec" aria-labelledby="orders">
          <h2 id="orders" className="sec__title">Orders</h2>
          {orders.length === 0 ? (
            <p className="empty">Gear you order shows up here, with tracking.</p>
          ) : (
            <ul className="ocards">
              {orders.map((o) => {
                const ev = last.find((e) => e.order_id === o.id);
                const [t, c] = ORDER[o.status] || [o.status, ''];
                return (
                  <li key={o.id} className="ocard">
                    <span className={`sticker sticker--${c}`}>{t}</span>
                    <b>{o.item_name}</b>
                    {(ev?.note || o.tracking) && <span className="ocard__note">{ev?.note}{o.tracking && <> &middot; {o.tracking}</>}</span>}
                    <time dateTime={new Date(o.created_at).toISOString()}>{ago(o.created_at)}</time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </main>
    </>
  );
}
