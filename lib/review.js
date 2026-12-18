import { db } from './db';
import { toId } from './util';

// One project with everything any review step needs to see.
export async function loadProject(id) {
  const sql = await db();
  const [p] = await sql`
    select p.*, u.name as maker, u.email, u.slack_id, u.ysws_eligible, u.banned, u.created_at as joined_at,
      r.name as reviewer, f.name as fraud_reviewer, x.name as final_reviewer,
      h.user_id is not null as ht_linked, h.trust_level
    from projects p join users u on u.id=p.user_id
    left join users r on r.id=p.reviewed_by
    left join users f on f.id=p.fraud_by
    left join users x on x.id=p.final_by
    left join hackatime_links h on h.user_id=p.user_id
    where p.id=${toId(id)}`;
  return p || null;
}

// Normalise a repo link so github.com/A/B, github.com/a/b/ and ...b.git compare equal.
export const repoKey = (url) => String(url || '').toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\.git$/, '').replace(/\/+$/, '');
