import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { db } from './db';

// Sessions live in the database. The browser only holds a random token; we store its SHA-256,
// so a leaked database can't be used to log in. Logging out deletes the row.
const DAYS = 30;
const prod = process.env.NODE_ENV === 'production';
export const SESSION_COOKIE = prod ? '__Host-hackout' : 'hackout';

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');

export async function startSession(userId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const sql = await db();
  await sql`insert into sessions (token_hash, user_id, expires_at) values (${hash(token)}, ${userId}, now() + ${DAYS + ' days'}::interval)`;
  return { name: SESSION_COOKIE, value: token, options: { httpOnly: true, secure: prod, sameSite: 'lax', path: '/', maxAge: DAYS * 86400 } };
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    const sql = await db();
    await sql`delete from sessions where token_hash=${hash(token)}`;
  }
  jar.delete(SESSION_COOKIE);
}

export async function currentUser() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const sql = await db();
  const [u] = await sql`select u.*, h.user_id is not null as hackatime, coalesce(h.trust_level, '') as hackatime_trust
                        from sessions s join users u on u.id=s.user_id left join hackatime_links h on h.user_id=u.id
                        where s.token_hash=${hash(token)} and s.expires_at > now()`;
  if (!u) return null;
  return { ...u, roles: rolesOf(u) };
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect('/api/auth/login');
  return u;
}

// Staff roles come from environment variables (Slack IDs or emails, comma separated),
// so nobody can give themselves a role through the site.
const list = (name) => (process.env[name] || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

function rolesOf(u) {
  const me = [u.slack_id, u.email].filter(Boolean).map((s) => s.toLowerCase());
  const has = (name) => list(name).some((x) => me.includes(x));
  const admin = has('ADMINS');
  return {
    admin,
    reviewer: admin || has('REVIEWERS'),       // step 1: first review
    fraud: admin || has('FRAUD_REVIEWERS'),    // step 2: fraud check
    final: admin || has('FINAL_REVIEWERS'),    // step 3: final check & payout
    shipper: admin || has('SHIPPERS'),
  };
}

// Use in pages and actions: the user must have this role, or they're sent away.
export async function requireRole(role) {
  const u = await requireUser();
  if (!u.roles[role]) redirect('/dashboard');
  return u;
}

export async function upsertUser(info) {
  const sql = await db();
  const row = {
    hca_id: String(info.sub),
    name: String(info.name || [info.given_name, info.family_name].filter(Boolean).join(' ') || '').slice(0, 120),
    email: String(info.email || '').slice(0, 200),
    slack_id: String(info.slack_id || '').slice(0, 40),
    verification_status: String(info.verification_status || '').slice(0, 40),
    ysws_eligible: info.ysws_eligible === true,
  };
  const [u] = await sql`
    insert into users ${sql(row)}
    on conflict (hca_id) do update set name=excluded.name, email=excluded.email, slack_id=excluded.slack_id,
      verification_status=excluded.verification_status, ysws_eligible=excluded.ysws_eligible
    returning *`;
  return u;
}
