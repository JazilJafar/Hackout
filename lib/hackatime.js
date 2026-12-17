// Coding hours from Hackatime's public stats, looked up by Slack ID. No API key needed,
// but the builder's Hackatime stats must be public. Reviewers can always set hours by hand.

const BASE = (process.env.HACKATIME_URL || 'https://hackatime.hackclub.com').replace(/\/$/, '');
// Only time from this day on counts (YYYY-MM-DD, UTC).
export const START = /^\d{4}-\d{2}-\d{2}$/.test(process.env.HACKOUT_START || '') ? process.env.HACKOUT_START : '2026-12-01';

// Seconds on these Hackatime projects since START, or { error } with a readable reason.
export async function hackatimeSeconds(slackId, projectNames) {
  if (!projectNames.length) return { error: 'No Hackatime project name.' };
  if (!/^[A-Z0-9]{5,20}$/.test(slackId || '')) return { error: 'This account has no Slack ID linked.' };
  const u = new URL(`${BASE}/api/v1/users/${slackId}/stats`);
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
