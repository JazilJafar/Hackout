import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { Status } from '@/components/Status';
import Pipeline from '@/components/Pipeline';
import ProjectFacts from '@/components/ProjectFacts';
import { requireRole } from '@/lib/auth';
import { REPS_PER_HOUR } from '@/lib/db';
import { loadProject } from '@/lib/review';
import { hours } from '@/lib/util';
import { reviewProject, setBan } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Review | HACKOUT' };

export default async function ReviewOne({ params }) {
  const user = await requireRole('reviewer');
  const { id } = await params;
  const p = await loadProject(id);
  if (!p || p.status === 'draft') notFound();
  const own = p.user_id === user.id;
  const h = hours(p.hackatime_seconds);

  return (
    <>
      <Header user={user} on="/review" />
      <main className="page">
        <Link className="back" href="/review">&larr; First review</Link>
        <div className="head">
          <div>
            <p className="kicker">Step 1 &middot; First review</p>
            <h1>{p.name || 'Untitled'}</h1>
            <p>by {p.maker} &middot; <Status s={p.status} /></p>
          </div>
        </div>
        <Pipeline p={p} staff />

        <div className="split">
          <ProjectFacts p={p}>
            {user.roles.admin && !own && (
              <ActionForm action={setBan}>
                <input type="hidden" name="user" value={p.user_id} />
                <input type="hidden" name="ban" value={p.banned ? '0' : '1'} />
                <div className="row" style={{ marginTop: 10 }}>
                  <Submit className="btn btn--quiet btn--sm">{p.banned ? 'Lift ban' : 'Ban this builder'}</Submit>
                </div>
              </ActionForm>
            )}
          </ProjectFacts>

          <div className="card decide">
            <h3>Decision</h3>
            {own ? <p className="muted">This is your project. Another reviewer has to review it.</p>
              : p.status !== 'submitted' ? <p className="muted">Already past this step.</p> : (
              <ActionForm action={reviewProject} className="f">
                <input type="hidden" name="id" value={p.id} />
                <label>Decision
                  <select name="decision" defaultValue="approved">
                    <option value="approved">Approve: send to fraud check</option>
                    <option value="changes">Ask for changes</option>
                    <option value="rejected">Reject</option>
                  </select>
                </label>
                <div className="grid2">
                  <label>Hours<small>Lower it if some time doesn't look real.</small>
                    <input name="approved_hours" type="number" step="0.1" min="0" max="300" defaultValue={h ?? ''} /></label>
                  <label>Reps<small>Empty = hours &times; {REPS_PER_HOUR}.</small>
                    <input name="reps" type="number" step="1" min="0" /></label>
                </div>
                <p className="small muted" style={{ margin: 0 }}>Nothing is paid yet. The final check pays out after the fraud check.</p>
                <label>Feedback to the builder<small>They see this. Needed for changes or reject.</small>
                  <textarea name="feedback" maxLength={2000} /></label>
                <label>Internal note<small>Only staff see this.</small>
                  <textarea name="internal_note" maxLength={2000} style={{ minHeight: 70 }} /></label>
                <div className="row"><Submit>Save review</Submit></div>
              </ActionForm>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
