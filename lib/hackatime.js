// Hackatime: builders connect their account with OAuth (scopes "profile read"), so we can list
// their projects and count the exact hours on the ones they pick. Tokens are stored encrypted.
// Without HACKATIME_CLIENT_ID / _SECRET it falls back to public stats looked up by Slack ID.

import crypto from 'node:crypto';
import { db } from './db';

export const HT = (process.env.HACKATIME_URL || 'https://hackatime.hackclub.com').replace(/\/$/, '');
export const HT_SCOPES = 'profile read';
export const HT_STATE = 'hackout_ht';
// Where to land after connecting: only our own pages.
export const safeNext = (v) => (/^\/(dashboard|projects\/\d{1,9})$/.test(v || '') ? v : '/dashboard');
export const htReady = () => Boolean(process.env.HACKATIME_CLIENT_ID && process.env.HACKATIME_CLIENT_SECRET);

// Only time from this day on counts (YYYY-MM-DD, UTC).
export const START = /^\d{4}-\d{2}-\d{2}$/.test(process.env.HACKOUT_START || '') ? process.env.HACKOUT_START : '2026-12-01';
export const START_LABEL = new Date(`${START}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/* ---------- token encryption (AES-256-GCM, key derived from the client secret) ---------- */

const key = () => crypto.createHash('sha256').update(`hackout-hackatime:${process.env.HACKATIME_CLIENT_SECRET || ''}`).digest();

function seal(plain) {
  if (!plain) return '';
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const ct = Buffer.concat([c.update(String(plain), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), ct].map((b) => b.toString('base64url')).join('.');
}

function unseal(box) {
  try {
    const [iv, tag, ct] = String(box || '').split('.').map((s) => Buffer.from(s, 'base64url'));
    const d = crypto.createDecipheriv('aes-256-gcm', key(), iv);
    d.setAuthTag(tag);
    return Buffer.concat([d.update(ct), d.final()]).toString('utf8');
  } catch {
    return null; // wrong key (secret rotated) or tampered: the builder reconnects
  }
}

/* ---------- OAuth ---------- */

async function tokenRequest(params) {
  const r = await fetch(`${HT}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ client_id: process.env.HACKATIME_CLIENT_ID, client_secret: process.env.HACKATIME_CLIENT_SECRET, ...params }),
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  }).catch(() => null);
  if (!r?.ok) return null;
  const j = await r.json().catch(() => null);
  return j?.access_token ? j : null;
}

export const exchangeCode = (code, redirectUri) => tokenRequest({ grant_type: 'authorization_code', code, redirect_uri: redirectUri });

async function api(path, accessToken) {
  const r = await fetch(`${HT}${path}`, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!r) return { error: 'Hackatime did not answer in time.' };
  if (r.status === 401) return { error: 'Hackatime connection expired. Connect it again.', expired: true };
  if (!r.ok) return { error: `Hackatime answered ${r.status}.` };
  return { data: await r.json().catch(() => ({})) };
}

export const fetchMe = (accessToken) => api('/api/v1/authenticated/me', accessToken);

const expiry = (t) => (t.expires_in ? new Date(Date.now() + (Number(t.expires_in) - 60) * 1000) : null);

// Save a fresh connection. One Hackatime account can only belong to one HACKOUT account.
export async function saveLink(userId, tok, me) {
  const sql = await db();
  const htId = String(me.id ?? '');
  if (!htId) return { error: 'Hackatime sent no account id.' };
  const [other] = await sql`select user_id from hackatime_links where hackatime_id=${htId} and user_id<>${userId}`;
  if (other) return { error: 'This Hackatime account is already connected to another HACKOUT account.' };
  const row = {
    user_id: userId,
    hackatime_id: htId,
    trust_level: String(me.trust_factor?.trust_level || '').slice(0, 20),
    access_token: seal(tok.access_token),
    refresh_token: seal(tok.refresh_token || ''),
    expires_at: expiry(tok),
  };
  await sql`insert into hackatime_links ${sql(row)} on conflict (user_id) do update set
    hackatime_id=excluded.hackatime_id, trust_level=excluded.trust_level, access_token=excluded.access_token,
    refresh_token=excluded.refresh_token, expires_at=excluded.expires_at, connected_at=now()`;
  return { ok: true };
}

export async function unlink(userId) {
  const sql = await db();
  await sql`delete from hackatime_links where user_id=${userId}`;
}

// A working access token for this builder, refreshing it when it has expired. null = not connected.
async function accessToken(userId) {
  if (!htReady()) return null;
  const sql = await db();
  const [l] = await sql`select * from hackatime_links where user_id=${userId}`;
  if (!l) return null;
  const fresh = !l.expires_at || new Date(l.expires_at) > new Date();
  const at = unseal(l.access_token);
  if (fresh && at) return at;
  const rt = unseal(l.refresh_token);
  const t = rt ? await tokenRequest({ grant_type: 'refresh_token', refresh_token: rt }) : null;
  if (!t) return null;
  await sql`update hackatime_links set access_token=${seal(t.access_token)},
    refresh_token=${seal(t.refresh_token || rt)}, expires_at=${expiry(t)} where user_id=${userId}`;
  return t.access_token;
}

/* ---------- data ---------- */

// The builder's Hackatime projects with time since START, most recent first.
export async function hackatimeProjects(userId) {
  const at = await accessToken(userId);
  if (!at) return { error: 'Connect Hackatime to see your projects.', expired: true };
  const q = new URLSearchParams({ start: `${START}T00:00:00Z` });
  const r = await api(`/api/v1/authenticated/projects?${q}`, at);
  if (r.error) return r;
  const list = (r.data.projects || [])
    .filter((p) => p && typeof p.name === 'string' && p.name && !p.archived)
    .map((p) => ({ name: p.name.slice(0, 100), seconds: Math.max(0, Math.round(Number(p.total_seconds) || 0)), last: p.most_recent_heartbeat || null }))
    .sort((a, b) => String(b.last || '').localeCompare(String(a.last || '')));
  return { projects: list };
}

const today = () => new Date().toISOString().slice(0, 10);

// Seconds on these Hackatime projects since START, or { error } with a readable reason.
export async function hackatimeSeconds(userId, slackId, projectNames) {
  if (!projectNames.length) return { error: 'No Hackatime project picked.' };
  const at = await accessToken(userId);
  if (at) {
    const q = new URLSearchParams({ projects: projectNames.join(','), start_date: START, end_date: today() });
    const r = await api(`/api/v1/authenticated/project_time?${q}`, at);
    if (r.error) return r;
    const secs = Math.round(Number(r.data.total_seconds) || 0);
    return { seconds: Math.max(0, secs) };
  }
  if (htReady()) return { error: 'Hackatime is not connected for this builder.' };
  return publicSeconds(slackId, projectNames);
}

// Fallback without OAuth: public stats by Slack ID (the builder's stats must be public).
async function publicSeconds(slackId, projectNames) {
  if (!/^[A-Z0-9]{5,20}$/.test(slackId || '')) return { error: 'This account has no Slack ID linked.' };
  const u = new URL(`${HT}/api/v1/users/${slackId}/stats`);
  u.searchParams.set('total_seconds', 'true');
  u.searchParams.set('filter_by_project', projectNames.join(','));
  u.searchParams.set('start_date', `${START}T00:00:00Z`);
  try {
    const r = await fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return { error: 'Hackatime could not find this person.' };
    if (r.status === 403) return { error: 'Their Hackatime stats are private.' };
    if (!r.ok) return { error: `Hackatime answered ${r.status}.` };
    const j = await r.json();
    const secs = Math.round(Number(j.total_seconds ?? j.data?.total_seconds ?? 0));
    return { seconds: Number.isFinite(secs) && secs >= 0 ? secs : 0 };
  } catch {
    return { error: 'Hackatime did not answer in time.' };
  }
}

// For fraud reviewers: live trust level plus total / AI / Lapse seconds on these projects.
export async function hackatimeSignals(userId, projectNames) {
  const at = await accessToken(userId);
  if (!at) return { error: 'Hackatime is not connected for this builder.' };
  const out = {};
  const me = await fetchMe(at);
  if (me.data) {
    out.trust = String(me.data.trust_factor?.trust_level || '');
    out.hackatimeId = String(me.data.id ?? '');
    out.github = me.data.github_username || '';
    const sql = await db();
    await sql`update hackatime_links set trust_level=${out.trust.slice(0, 20)} where user_id=${userId}`;
  }
  if (projectNames.length) {
    const q = new URLSearchParams({ projects: projectNames.join(','), start_date: START, end_date: today() });
    const r = await api(`/api/v1/authenticated/project_time?${q}`, at);
    if (r.error) out.error = r.error;
    else {
      out.total = Math.max(0, Math.round(Number(r.data.total_seconds) || 0));
      out.ai = Math.max(0, Math.round(Number(r.data.ai_seconds) || 0));
      out.lapse = Math.max(0, Math.round(Number(r.data.lapse_seconds) || 0));
      out.banned = r.data.banned === true;
    }
  }
  return out;
}
