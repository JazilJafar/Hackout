import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { Reps } from '@/components/Reps';
import { Status } from '@/components/Status';
import Pipeline from '@/components/Pipeline';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';
import { toId, hours, names, todo } from '@/lib/util';
import { hackatimeProjects, htReady, START_LABEL } from '@/lib/hackatime';
import HtNotice from '@/components/HtNotice';
import { saveProject, unsubmitProject, deleteProject } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Project | HACKOUT' };

export default async function Project({ params, searchParams }) {
  const user = await requireUser();
  const { id } = await params;
  const sql = await db();
  const [p] = await sql`select * from projects where id=${toId(id)} and user_id=${user.id}`;
  if (!p) notFound();
  const editable = ['draft', 'changes'].includes(p.status) && !user.banned;
  const sp = await searchParams;

  // Hackatime picker: the builder's projects, minus ones another HACKOUT project already uses.
  const oauth = htReady();
  const picked = names(p.hackatime_projects);
  let ht = null;
  if (oauth && user.hackatime) {
    ht = await hackatimeProjects(user.id);
    const others = await sql`select name, hackatime_projects from projects where user_id=${user.id} and id<>${p.id}`;
    const usedBy = new Map(others.flatMap((o) => names(o.hackatime_projects).map((n) => [n, o.name || 'another project'])));
    if (ht.projects) {
      const seen = new Set(ht.projects.map((x) => x.name));
      ht.list = [...picked.filter((n) => !seen.has(n)).map((n) => ({ name: n, seconds: null })), ...ht.projects]
        .map((x) => ({ ...x, usedBy: usedBy.get(x.name) || null, on: picked.includes(x.name) }));
    }
  }

  return (
    <>
      <Header user={user} on="/dashboard" />
      <main className="page">
        <Link className="back" href="/dashboard">&larr; My locker</Link>
        <div className="head">
          <div>
            <h1>{p.name || 'New project'}</h1>
            <p><Status s={p.status} /></p>
          </div>
        </div>

        <HtNotice v={sp?.hackatime} />
        {p.status === 'approved' && (
          <div className="card result result--approved">
            <h3>Approved</h3>
            <p>{Number(p.approved_hours)} hours approved. You earned <Reps n={p.reps} size={18} />.</p>
            {p.feedback && <p>{p.feedback}</p>}
          </div>
        )}
        {p.status === 'changes' && (
          <div className="card result result--changes">
            <h3>Needs changes</h3>
            <p>{p.feedback}</p>
          </div>
        )}
        {p.status === 'rejected' && (
          <div className="card result result--rejected">
            <h3>Not approved</h3>
            <p>{p.feedback}</p>
          </div>
        )}
        <Pipeline p={p} />
        {['fraud_check', 'final_check'].includes(p.status) && (
          <div className="card result">
            <h3>{p.status === 'fraud_check' ? 'Passed review' : 'Almost there'}</h3>
            <p>{p.status === 'fraud_check'
              ? 'Next we check the hours.'
              : 'Last look, then you get your reps.'}</p>
            {p.feedback && <p><b>Reviewer:</b> {p.feedback}</p>}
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
          <div className="card">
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
                {!oauth && (
                  <label>Hackatime project<small>The name Hackatime shows for this project. Several? Separate them with commas.</small>
                    <input name="hackatime_projects" maxLength={300} defaultValue={p.hackatime_projects} placeholder="rep-counter" /></label>
                )}
                {oauth && (
                  <div className="htpick">
                    <span className="htpick__label">Hackatime project<small>Pick the time you spent on this. Up to 5.</small></span>
                    {!ht?.list && p.hackatime_projects && <input type="hidden" name="hackatime_projects" value={p.hackatime_projects} />}
                    {!user.hackatime && (
                      <div className="htpick__empty">
                        <span>Connect Hackatime to load your projects.</span>
                        <a className="btn btn--sm" href={`/api/hackatime/connect?next=/projects/${p.id}`}>Connect Hackatime</a>
                      </div>
                    )}
                    {user.hackatime && ht?.error && (
                      <div className="htpick__empty">
                        <span>{ht.error}</span>
                        <a className="btn btn--sm btn--quiet" href={`/api/hackatime/connect?next=/projects/${p.id}`}>Reconnect</a>
                      </div>
                    )}
                    {ht?.list && ht.list.length === 0 && (
                      <div className="htpick__empty"><span>No time on Hackatime since {START_LABEL}. Install it in your editor, code a bit, then reload.</span></div>
                    )}
                    {ht?.list?.length > 0 && (
                      <ul className="htpick__list">
                        {ht.list.map((x) => (
                          <li key={x.name}>
                            <label className={`htrow${x.usedBy ? ' htrow--used' : ''}`}>
                              <input type="checkbox" name="hackatime_projects" value={x.name} defaultChecked={x.on} disabled={Boolean(x.usedBy)} />
                              <span className="htrow__name">{x.name}</span>
                              <span className="htrow__time">{x.usedBy ? `in ${x.usedBy}` : x.seconds == null ? 'picked' : `${hours(x.seconds)} h`}</span>
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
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
            <h3>{editable ? 'Ready to ship?' : 'Checklist'}</h3>
            <ul className="ready">
              {todo(p, user, oauth).map(([label, ok]) => (
                <li key={label} className={ok ? 'is-done' : undefined}>
                  <span className="tick" aria-hidden="true">{ok ? '✓' : ''}</span><span>{label}</span>
                  <span className="sr">{ok ? ' done' : ' to do'}</span>
                </li>
              ))}
            </ul>
            <dl className="facts">
              <dt>Hours</dt><dd>{oauth && !user.hackatime ? 'Connect Hackatime' : p.hackatime_seconds != null ? `${hours(p.hackatime_seconds)} on Hackatime` : 'Counted when you submit'}</dd>
              {!user.ysws_eligible && <><dt>Account</dt><dd><a href="https://auth.hackclub.com" target="_blank" rel="noopener noreferrer">Verify it first</a></dd></>}
            </dl>
            <p className="muted small">{oauth ? `Time since ${START_LABEL} counts.` : 'Make your Hackatime stats public.'}</p>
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
