import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import Barbell from '@/components/Barbell';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { toId, hours } from '@/lib/util';
import { saveProject, unsubmitProject, deleteProject } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Project | HACKOUT' };

export default async function Project({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const sql = await db();
  const [p] = await sql`select * from projects where id=${toId(id)} and user_id=${user.id}`;
  if (!p) notFound();
  const editable = ['draft', 'changes'].includes(p.status) && !user.banned;

  return (
    <>
      <Header user={user} on="/dashboard" />
      <main className="page">
        <Link className="back" href="/dashboard">&larr; My locker</Link>
        <div className="head">
          <div>
            <span className="kicker">Training log &middot; #{p.id}</span>
            <h1>{p.name || 'New project'}</h1>
            <p className="loadout"><Barbell status={p.status} /><Status s={p.status} /></p>
          </div>
        </div>

        {p.status === 'approved' && (
          <div className="card result result--approved">
            <h3>Approved</h3>
            <p>{Number(p.approved_hours)} hours approved. You earned <Reps n={p.reps} size={18} />.</p>
            {p.feedback && <p>{p.feedback}</p>}
          </div>
        )}
        {p.status === 'changes' && (
          <div className="card result result--changes">
            <h3>A reviewer asked for changes</h3>
            <p>{p.feedback}</p>
          </div>
        )}
        {p.status === 'rejected' && (
          <div className="card result result--rejected">
            <h3>Not approved</h3>
            <p>{p.feedback}</p>
          </div>
        )}
        {p.status === 'submitted' && (
          <div className="card result">
            <h3>In review</h3>
            <p>A reviewer will try it soon. Want to change something first? Pull it back to draft.</p>
            <ActionForm action={unsubmitProject}>
              <input type="hidden" name="id" value={p.id} />
              <div className="row" style={{ marginTop: 12 }}><Submit className="btn btn--quiet btn--sm">Back to draft</Submit></div>
            </ActionForm>
          </div>
        )}

        <div className="split">
          <div className="card log">
            <ActionForm action={saveProject} className="f">
              <input type="hidden" name="id" value={p.id} />
              <fieldset disabled={!editable} style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 16 }}>
                <label>Name<input name="name" maxLength={80} defaultValue={p.name} placeholder="Rep Counter" /></label>
                <label>What does it do?<small>Who is it for, and how do you use it? 30+ characters.</small>
                  <textarea name="description" maxLength={1500} defaultValue={p.description} /></label>
                <label>Code<small>Public GitHub link, with a README.</small>
                  <input name="repo_url" type="url" maxLength={500} defaultValue={p.repo_url} placeholder="https://github.com/you/project" /></label>
                <label>Demo<small>A link people can try: a website, a download or a video.</small>
                  <input name="demo_url" type="url" maxLength={500} defaultValue={p.demo_url} placeholder="https://" /></label>
                <label>Hackatime project<small>The name Hackatime shows for this project. Several? Separate them with commas.</small>
                  <input name="hackatime_projects" maxLength={300} defaultValue={p.hackatime_projects} placeholder="rep-counter" /></label>
              </fieldset>
              {editable && (
                <div className="row">
                  <Submit className="btn btn--quiet" name="intent" value="save">Save</Submit>
                  <Submit name="intent" value="submit">Submit for review</Submit>
                </div>
              )}
            </ActionForm>
          </div>

          <aside className="card">
            <h3>Before you submit</h3>
            <dl className="facts">
              <dt>Hackatime</dt><dd>{p.hackatime_seconds != null ? `${hours(p.hackatime_seconds)} hours` : 'Checked when you submit'}</dd>
              <dt>Account</dt><dd>{user.ysws_eligible ? 'Verified' : <a href="https://auth.hackclub.com" target="_blank" rel="noopener noreferrer">Verify it first</a>}</dd>
            </dl>
            <p className="muted">Make your Hackatime stats public so reviewers can see your hours.</p>
            {p.status === 'draft' && (
              <ActionForm action={deleteProject}>
                <input type="hidden" name="id" value={p.id} />
                <Submit className="btn btn--quiet btn--sm">Delete draft</Submit>
              </ActionForm>
            )}
          </aside>
        </div>
      </main>
    </>
  );
}
