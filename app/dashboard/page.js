import Link from 'next/link';
import Header from '@/components/Header';
import { Reps } from '@/components/Reps';
import { requireUser } from '@/lib/auth';
import { db, wallet } from '@/lib/db';
import { createProject } from '@/app/actions';
import HtNotice from '@/components/HtNotice';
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

// Your reps as a loaded barbell: classic bumper plates go on as you get closer to the next item.
const PLATES = [['red', 25, 74], ['blue', 20, 64], ['yellow', 15, 54], ['green', 10, 44]];
function Bar({ frac }) {
  const n = Math.round(Math.min(1, Math.max(0, frac)) * 4);
  const side = (dir) => PLATES.map(([c, kg, h], i) => {
    const x = dir < 0 ? 118 - (i + 1) * 17 : 282 + i * 17;
    const on = i < n;
    return (
      <g key={`${dir}${i}`} className={on ? `plate plate--${c}` : 'plate'}>
        <rect x={x} y={55 - h / 2} width="15" height={h} rx="3" />
        {on && h > 50 && <text x={x + 7.5} y={58} textAnchor="middle">{kg}</text>}
      </g>
    );
  });
  return (
    <svg className="loadbar" viewBox="0 0 400 110" role="img" aria-label={`${n} of 4 plates loaded`}>
      <rect className="loadbar__bar" x="10" y="51" width="380" height="8" rx="4" />
      <rect className="loadbar__sleeve" x="30" y="47" width="90" height="16" rx="3" />
      <rect className="loadbar__sleeve" x="280" y="47" width="90" height="16" rx="3" />
      <rect className="loadbar__collar" x="118" y="38" width="8" height="34" rx="2" />
      <rect className="loadbar__collar" x="274" y="38" width="8" height="34" rx="2" />
      {side(-1)}{side(1)}
    </svg>
  );
}

export default async function Dashboard({ searchParams }) {
  const user = await requireUser();
  const sp = await searchParams;
  const sql = await db();
  const projects = await sql`select * from projects where user_id=${user.id} order by updated_at desc`;
  const orders = await sql`select * from orders where user_id=${user.id} order by created_at desc limit 50`;
  const items = await sql`select id, name, price from items where active and stock > 0 order by price, name`;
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

  return (
    <>
      <Header user={user} on="/dashboard" />
      <div className="gym">
      <main className="page dash">
        <h1 className="dash__hi">Hey{first ? `, ${first}` : ''}.</h1>

        {user.banned && <div className="notice notice--bad">You&apos;re banned from HACKOUT. Ask in #hackout if that&apos;s wrong.</div>}
        {sp?.ordered && <div className="notice notice--good" role="status">Order placed. Track it below.</div>}
        <HtNotice v={sp?.hackatime} />

        <div className="dash__top">
          <section className="board" aria-labelledby="next-title">
            <div className="board__face">
              <p className="board__label">Up next</p>
              <h2 id="next-title" className="board__title">{next.title}</h2>
              {next.line && <p className="board__line">{next.line}</p>}

              {next.list && (
                <ul className="board__todo">
                  {next.list.map(([label, ok]) => (
                    <li key={label} className={ok ? 'is-done' : undefined}>
                      <span className="box" aria-hidden="true">{ok ? '✓' : ''}</span>{label}
                      <span className="sr">{ok ? ' done' : ' to do'}</span>
                    </li>
                  ))}
                </ul>
              )}
              {next.stage && (
                <ol className="board__stages">
                  {STAGES.map((s, i) => <li key={s} className={i < next.stage - 1 ? 'is-done' : i === next.stage - 1 ? 'is-now' : undefined}>{s}</li>)}
                </ol>
              )}

              <div className="board__actions">
                {needHackatime && !user.hackatime && !user.banned && (
                  <a className="btn btn--go" href="/api/hackatime/connect">Connect Hackatime</a>
                )}
                {next.action ? (
                  <Link className={`btn ${needHackatime && !user.hackatime ? 'btn--quiet' : 'btn--go'}`} href={`/projects/${next.p.id}`}>{next.action} &rarr;</Link>
                ) : !user.banned && (
                  <form action={createProject}><button className={`btn ${needHackatime && !user.hackatime ? 'btn--quiet' : 'btn--go'}`} type="submit">New project</button></form>
                )}
                {!user.ysws_eligible && (
                  <a className="btn btn--quiet" href="https://auth.hackclub.com" target="_blank" rel="noopener noreferrer">Verify account</a>
                )}
              </div>
            </div>
            <div className="board__tray" aria-hidden="true"><i /><i /><i /></div>
          </section>

          <section className="rack" aria-labelledby="purse-title">
            <h2 id="purse-title" className="rack__label">Your reps</h2>
            <p className="rack__n"><Reps n={w.balance} size={34} /></p>
            <Bar frac={goal ? w.balance / goal.price : 1} />
            <p className="rack__goal">
              {goal
                ? <><b>{goal.name}</b> is {goal.price - w.balance} reps away.</>
                : items.length ? 'You can get anything in the shop.' : 'The shop is being stocked.'}
            </p>
            {canBuy.length > 0 && <p className="rack__can">You can get {canBuy.length === 1 ? canBuy[0].name : `${canBuy.length} items`} now.</p>}
            <Link className="rack__shop" href="/shop">Open the shop &rarr;</Link>
            <p className="rack__sum">{w.earned} earned &middot; {w.spent} spent &middot; {w.hours} h approved</p>
          </section>
        </div>

        <section className="clip" aria-labelledby="proj-title">
          <div className="clip__sheet">
            <div className="clip__head">
              <h2 id="proj-title">Training log</h2>
              {!user.banned && projects.length > 0 && (
                <form action={createProject}><button className="btn btn--sm" type="submit">+ New project</button></form>
              )}
            </div>
            {projects.length === 0 ? (
              <p className="empty">Your projects get logged here.</p>
            ) : (
              <>
                <div className="logrow logrow--head" aria-hidden="true">
                  <span>Project</span><span>Hours</span><span>Stage</span><span>Reps</span><span />
                </div>
                <ul className="log">
                  {projects.map((p) => (
                    <li key={p.id}>
                      <Link className="logrow" href={`/projects/${p.id}`}>
                        <span className="logrow__name">{p.name || 'Untitled'}</span>
                        <span className="logrow__hrs">{p.hackatime_seconds != null ? `${hours(p.hackatime_seconds)} h` : '–'}</span>
                        {p.status === 'rejected'
                          ? <span className="logrow__stage logrow__stage--off">Not approved</span>
                          : (
                            <span className="logrow__stage" aria-label={`${STAGE_TEXT[p.status]}, stage ${REACHED[p.status]} of 4`}>
                              <span className="sets">
                                {STAGES.map((s, i) => <i key={s} className={i < REACHED[p.status] ? (p.status === 'approved' || i < REACHED[p.status] - 1 ? 'done' : 'now') : undefined} />)}
                              </span>
                              <em>{STAGE_TEXT[p.status]}</em>
                            </span>
                          )}
                        <span className="logrow__reps">{p.status === 'approved' ? <>+<Reps n={p.reps} size={14} /></> : ''}</span>
                        <span className="logrow__go">{EDITABLE.includes(p.status) ? 'Edit' : 'View'}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </section>

        <section className="clip clip--orders" aria-labelledby="orders">
          <div className="clip__sheet">
            <div className="clip__head"><h2 id="orders">Gear orders</h2></div>
            {orders.length === 0 ? (
              <p className="empty">Gear you order shows up here, with tracking.</p>
            ) : (
              <ul className="log">
                {orders.map((o) => {
                  const ev = last.find((e) => e.order_id === o.id);
                  return (
                    <li key={o.id} className="ord">
                      <span className="ord__name">{o.item_name}</span>
                      <span className={`ord__state ord__state--${o.status}`}>{{ pending: 'Packing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled' }[o.status]}</span>
                      <span className="ord__note">{ev?.note}{o.tracking && <> &middot; {o.tracking}</>}</span>
                      <time className="ord__when" dateTime={new Date(o.created_at).toISOString()}>{ago(o.created_at)}</time>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </main>
      </div>
    </>
  );
}
