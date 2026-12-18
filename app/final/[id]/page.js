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
import { finalReview } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Final check | HACKOUT' };

export default async function FinalOne({ params }) {
  const user = await requireRole('final');
  const { id } = await params;
  const p = await loadProject(id);
  if (!p || p.status === 'draft') notFound();
  const own = p.user_id === user.id;

  return (
    <>
      <Header user={user} on="/final" />
      <main className="page">
        <Link className="back" href="/final">&larr; Final check</Link>
        <div className="head">
          <div>
            <p className="kicker">Step 3 &middot; Final check &amp; payout</p>
            <h1>{p.name || 'Untitled'}</h1>
            <p>by {p.maker} &middot; <Status s={p.status} /></p>
          </div>
        </div>
        <Pipeline p={p} staff />

        <div className="split">
          <ProjectFacts p={p} />
          <div className="card decide">
            <h3>Payout</h3>
            {own ? <p className="muted">This is your project. Someone else has to pay it out.</p>
              : p.status !== 'final_check' ? <p className="muted">Not waiting for the final check.</p>
              : p.fraud_by === user.id ? <p className="muted">You did the fraud check, so someone else has to do the final check.</p> : (
              <ActionForm action={finalReview} className="f">
                <input type="hidden" name="id" value={p.id} />
                <label>Decision
                  <select name="decision" defaultValue="pay">
                    <option value="pay">Approve and pay out</option>
                    <option value="back">Send back to fraud check</option>
                    <option value="rejected">Reject</option>
                  </select>
                </label>
                <div className="grid2">
                  <label>Final hours
                    <input name="approved_hours" type="number" step="0.1" min="0" max="300" defaultValue={p.approved_hours != null ? Number(p.approved_hours) : ''} /></label>
                  <label>Reps to pay<small>{REPS_PER_HOUR} per hour by default.</small>
                    <input name="reps" type="number" step="1" min="0" defaultValue={p.reps} /></label>
                </div>
                <label>Message to the builder<small>Optional when paying. Needed to reject.</small>
                  <textarea name="feedback" maxLength={2000} style={{ minHeight: 80 }} /></label>
                <div className="row"><Submit>Save</Submit></div>
              </ActionForm>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
