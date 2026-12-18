import { ActionForm, Submit } from './Form';
import { Reps } from './Reps';
import { refreshHours } from '@/app/actions';
import { hours, ago } from '@/lib/util';

const Ext = ({ href }) => (href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow">{href}</a> : <span className="muted">none</span>);

// What every reviewer sees about a project, whichever step they're on.
export default function ProjectFacts({ p, children }) {
  const h = hours(p.hackatime_seconds);
  return (
    <div className="card">
      <p style={{ marginTop: 0, whiteSpace: 'pre-line' }}>{p.description}</p>
      <dl className="facts">
        <dt>Code</dt><dd><Ext href={p.repo_url} /></dd>
        <dt>Demo</dt><dd><Ext href={p.demo_url} /></dd>
        <dt>Hackatime</dt><dd>{p.hackatime_projects || 'none'} &middot; <b>{h ?? '?'} hours</b></dd>
        <dt>Account</dt><dd>{p.ht_linked ? <>Hackatime connected{p.trust_level && <> &middot; trust <b className={p.trust_level === 'red' ? 'out' : undefined}>{p.trust_level}</b></>}</> : <span className="muted">Hackatime not connected</span>}</dd>
        <dt>Builder</dt><dd>{p.maker} &middot; {p.email || 'no email'}{p.slack_id && <> &middot; Slack {p.slack_id}</>} &middot; {p.ysws_eligible ? 'verified' : <b className="out">not verified</b>}{p.banned && <> &middot; <b className="out">banned</b></>}</dd>
        <dt>Submitted</dt><dd>{p.submitted_at ? ago(p.submitted_at) : '-'}</dd>
        {p.reviewer && <><dt>1. Review</dt><dd>{p.reviewer}, {ago(p.reviewed_at)}{p.approved_hours != null && <> &middot; proposed {Number(p.approved_hours)} h, <Reps n={p.reps} size={14} /></>}</dd></>}
        {p.internal_note && <><dt>Review note</dt><dd>{p.internal_note}</dd></>}
        {p.fraud_reviewer && <><dt>2. Fraud</dt><dd>{p.fraud_reviewer}, {ago(p.fraud_at)}</dd></>}
        {p.fraud_note && <><dt>Fraud note</dt><dd>{p.fraud_note}</dd></>}
        {p.final_reviewer && <><dt>3. Final</dt><dd>{p.final_reviewer}, {ago(p.final_at)}</dd></>}
        {p.feedback && <><dt>To builder</dt><dd>{p.feedback}</dd></>}
      </dl>
      <ActionForm action={refreshHours}>
        <input type="hidden" name="id" value={p.id} />
        <div className="row" style={{ marginTop: 14 }}><Submit className="btn btn--quiet btn--sm">Refresh Hackatime hours</Submit></div>
      </ActionForm>
      {children}
    </div>
  );
}
