// Small helpers for reading form input safely.

export const text = (v, max) => String(v ?? '').trim().slice(0, max);

// A web link, or '' when empty. Returns null when it's not a valid http(s) link.
export function link(v) {
  const t = text(v, 500);
  if (!t) return '';
  try {
    const u = new URL(t);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : null;
  } catch {
    return null;
  }
}

export function toId(v) {
  const n = Number(v);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}

export const hours = (secs) => (secs == null ? null : Math.round(secs / 360) / 10);

export function ago(date) {
  const s = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

// Hackatime project names, from "a, b, c".
export const names = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);

// What's still missing before a project can be submitted: [label, done].
export function todo(p, user, needHackatime) {
  return [
    ['Name', Boolean(p.name)],
    ['Description', (p.description || '').length >= 30],
    ['Code link', Boolean(p.repo_url)],
    ['Demo link', Boolean(p.demo_url)],
    ['Hackatime project', Boolean(p.hackatime_projects)],
    ...(needHackatime ? [['Hackatime connected', Boolean(user.hackatime)]] : []),
    ['Verified account', Boolean(user.ysws_eligible)],
  ];
}
