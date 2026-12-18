import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { Status } from '@/components/Status';
import Pipeline from '@/components/Pipeline';
import ProjectFacts from '@/components/ProjectFacts';
import { requireRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { loadProject, repoKey } from '@/lib/review';
import { hackatimeSignals } from '@/lib/hackatime';
import { hours, ago, names } from '@/lib/util';
import { fraudReview } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Fraud check | HACKOUT' };

const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

export default async function FraudOne({ params }) {
  const user = await requireRole('fraud');
  const { id } = await params;
  const p = await loadProject(id);
  if (!p || ['draft'].includes(p.status)) notFound();
  const own = p.user_id === user.id;
  const sql = await db();

  // Signals. Each one is [label, value, warn?].
  const ht = p.ht_linked ? await hackatimeSignals(p.user_id, names(p.hackatime_projects)) : { error: 'Hackatime not connected.' };
  const key = repoKey(p.repo_url);
  const sameRepo = key
    ? (await sql`select p.id, p.name, u.name as maker, p.repo_url from projects p join users u on u.id=p.user_id
                 where p.id<>${p.id} and p.repo_url<>'' and p.user_id<>${p.user_id} and p.status<>'draft'`)
        .filter((o) => repoKey(o.repo_url) === key)
    : [];
  const sameDemo = p.demo_url
    ? await sql`select p.id, p.name, u.name as maker from projects p join users u on u.id=p.user_id
                where p.id<>${p.id} and p.user_id<>${p.user_id} and lower(p.demo_url)=lower(${p.demo_url}) and p.status<>'draft'`
    : [];
  const others = await sql`select id, name, status, reps from projects where user_id=${p.user_id} and id<>${p.id} order by id`;
  const daysOld = Math.floor((Date.now() - new Date(p.joined_at).getTime()) / 86400000);
  const claimed = Number(p.approved_hours ?? 0);
  const logged = ht.total != null ? ht.total : p.hackatime_seconds;

  const signals = [
    ['Hackatime trust', ht.trust || p.trust_level || 'unknown', ['red', 'yellow'].includes(ht.trust || p.trust_level) || !p.ht_linked],
    ['Banned on Hackatime', ht.banned ? 'yes' : 'no', ht.banned === true],
    ['Logged on these projects', logged != null ? `${hours(logged)} h` : (ht.error || 'unknown'), logged == null],
    ['Proposed by first review', `${claimed} h`, logged != null && claimed > hours(logged) + 0.1],
    ['AI-written time', ht.total ? `${hours(ht.ai)} h (${pct(ht.ai, ht.total)}%)` : 'unknown', ht.total ? pct(ht.ai, ht.total) >= 50 : false],
    ['Lapse time', ht.total ? `${hours(ht.lapse)} h` : 'unknown', false],
    ['Same repo as someone else', sameRepo.length ? sameRepo.map((o) => `#${o.id} ${o.name} (${o.maker})`).join(', ') : 'no', sameRepo.length > 0],
    ['Same demo as someone else', sameDemo.length ? sameDemo.map((o) => `#${o.id} ${o.name} (${o.maker})`).join(', ') : 'no', sameDemo.length > 0],
    ['Account age', `${daysOld} days`, daysOld < 2],
    ['Other projects', others.length ? others.map((o) => `#${o.id} ${o.name || 'Untitled'} (${o.status})`).join(', ') : 'none', false],
  ];

  return (
    <>
      <Header user={user} on="/fraud" />
      <main className="page">
        <Link className="back" href="/fraud">&larr; Fraud check</Link>
        <div className="head">
          <div>
            <p className="kicker">Step 2 &middot; Fraud check</p>
            <h1>{p.name || 'Untitled'}</h1>
            <p>by {p.maker} &middot; <Status s={p.status} /></p>
          </div>
        </div>
        <Pipeline p={p} staff />

        <div className="split">
          <div style={{ display: 'grid', gap: 20 }}>
            <div className="card">
              <h3>Signals</h3>
              <dl className="signals">
                {signals.map(([k, v, warn]) => (
                  <div key={k} className={warn ? 'is-warn' : undefined}><dt>{k}</dt><dd>{warn && <span aria-label="warning">⚠ </span>}{v}</dd></div>
                ))}
              </dl>
              <p className="small muted" style={{ margin: '10px 0 0' }}>Checked live from Hackatime {ago(new Date())}. A warning isn&apos;t proof. Look at the repo history too.</p>
            </div>
            <ProjectFacts p={p} />
          </div>

          <div className="card decide">
            <h3>Decision</h3>
            {own ? <p className="muted">This is your project. Someone else has to check it.</p>
              : p.status !== 'fraud_check' ? <p className="muted">Not waiting for a fraud check.</p>
              : p.reviewed_by === user.id ? <p className="muted">You did the first review, so someone else has to do the fraud check.</p> : (
              <ActionForm action={fraudReview} className="f">
                <input type="hidden" name="id" value={p.id} />
                <label>Decision
                  <select name="decision" defaultValue="pass">
                    <option value="pass">Looks real: send to final check</option>
                    <option value="back">Unsure: send back to first review</option>
                    <option value="fraud">Fraud: reject</option>
                  </select>
                </label>
                <label>What you checked<small>Only staff see this. Required.</small>
                  <textarea name="fraud_note" maxLength={2000} style={{ minHeight: 90 }} placeholder="Commits spread over 3 weeks, Hackatime matches, demo works." /></label>
                <label>Message to the builder<small>Only used for fraud. Leave empty for the standard message.</small>
                  <textarea name="feedback" maxLength={2000} style={{ minHeight: 70 }} /></label>
                <label className="check"><input type="checkbox" name="ban" value="1" /> Also ban this builder (fraud only)</label>
                <div className="row"><Submit>Save fraud check</Submit></div>
              </ActionForm>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
