import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import { requireRole } from '@/lib/auth';
import { db, REPS_PER_HOUR } from '@/lib/db';
import { toId, hours, ago } from '@/lib/util';
import { reviewProject, refreshHours, setBan } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Review | HACKOUT' };

const Ext = ({ href }) => (href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow">{href}</a> : <span className="muted">none</span>);

export default async function ReviewOne({ params }) {
  const user = await requireRole('reviewer');
  const { id } = await params;
  const sql = await db();
  const [p] = await sql`select p.*, u.name as maker, u.email, u.slack_id, u.ysws_eligible, u.banned, r.name as reviewer,
    h.user_id is not null as ht_linked, h.trust_level
    from projects p join users u on u.id=p.user_id left join users r on r.id=p.reviewed_by left join hackatime_links h on h.user_id=p.user_id where p.id=${toId(id)}`;
  if (!p || p.status === 'draft') notFound();
  const own = p.user_id === user.id;
  const h = hours(p.hackatime_seconds);

  return (
    <>
      <Header user={user} on="/review" />
      <main className="page">
        <Link className="back" href="/review">&larr; Review queue</Link>
        <div className="head">
          <div>
            <h1>{p.name || 'Untitled'}</h1>
            <p>by {p.maker} &middot; <Status s={p.status} /></p>
          </div>
        </div>

        <div className="split">
          <div className="card">
            <p style={{ marginTop: 0, whiteSpace: 'pre-line' }}>{p.description}</p>
            <dl className="facts">
              <dt>Code</dt><dd><Ext href={p.repo_url} /></dd>
              <dt>Demo</dt><dd><Ext href={p.demo_url} /></dd>
              <dt>Hackatime</dt><dd>{p.hackatime_projects || 'none'} &middot; <b>{h ?? '?'} hours</b></dd>
              <dt>Account</dt><dd>{p.ht_linked ? <>Hackatime connected{p.trust_level && <> &middot; trust <b className={p.trust_level === 'red' ? 'out' : undefined}>{p.trust_level}</b></>}</> : <span className="muted">Hackatime not connected</span>}</dd>
              <dt>Builder</dt><dd>{p.email || 'no email'}{p.slack_id && <> &middot; Slack {p.slack_id}</>} &middot; {p.ysws_eligible ? 'verified' : <b className="out">not verified</b>}{p.banned && <> &middot; <b className="out">banned</b></>}</dd>
              <dt>Submitted</dt><dd>{p.submitted_at ? ago(p.submitted_at) : '-'}</dd>
              {p.reviewer && <><dt>Reviewed</dt><dd>by {p.reviewer}, {ago(p.reviewed_at)}</dd></>}
            </dl>
            <ActionForm action={refreshHours}>
              <input type="hidden" name="id" value={p.id} />
              <div className="row" style={{ marginTop: 14 }}><Submit className="btn btn--quiet btn--sm">Refresh Hackatime hours</Submit></div>
            </ActionForm>
            {p.status !== 'submitted' && (
              <div style={{ marginTop: 18 }}>
                {p.status === 'approved' && <p><b>Approved:</b> {Number(p.approved_hours)} h, <Reps n={p.reps} size={16} /></p>}
                {p.feedback && <p><b>Feedback:</b> {p.feedback}</p>}
                {p.internal_note && <p><b>Internal note:</b> {p.internal_note}</p>}
              </div>
            )}
            {user.roles.admin && !own && (
              <ActionForm action={setBan}>
                <input type="hidden" name="user" value={p.user_id} />
                <input type="hidden" name="ban" value={p.banned ? '0' : '1'} />
                <div className="row" style={{ marginTop: 14 }}>
                  <Submit className="btn btn--quiet btn--sm">{p.banned ? 'Lift ban' : 'Ban this builder'}</Submit>
                </div>
              </ActionForm>
            )}
          </div>

          <div className="clipboard">
            <span className="clipboard__clip" aria-hidden="true" />
            <div className="clipboard__paper">
            <h3>Decision</h3>
            {own ? <p className="muted">This is your project. Another reviewer has to review it.</p>
              : p.status !== 'submitted' ? <p className="muted">Already reviewed. The builder can resubmit after changes.</p> : (
              <ActionForm action={reviewProject} className="f">
                <input type="hidden" name="id" value={p.id} />
                <label>Decision
                  <select name="decision" defaultValue="approved">
                    <option value="approved">Approve</option>
                    <option value="changes">Ask for changes</option>
                    <option value="rejected">Reject</option>
                  </select>
                </label>
                <div className="grid2">
                  <label>Approved hours<small>Lower it if some time doesn't look real.</small>
                    <input name="approved_hours" type="number" step="0.1" min="0" max="300" defaultValue={h ?? ''} /></label>
                  <label>Reps<small>Empty = hours &times; {REPS_PER_HOUR}.</small>
                    <input name="reps" type="number" step="1" min="0" /></label>
                </div>
                <label>Feedback to the builder<small>They see this. Needed for changes or reject.</small>
                  <textarea name="feedback" maxLength={2000} /></label>
                <label>Internal note<small>Only reviewers see this.</small>
                  <textarea name="internal_note" maxLength={2000} style={{ minHeight: 70 }} /></label>
                <div className="row"><Submit>Save review</Submit></div>
              </ActionForm>
            )}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
