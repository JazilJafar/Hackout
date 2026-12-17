// HACKOUT API server.
//
// Keeps the secret keys off the website. The portal (portal/*.html) calls this server,
// and this server talks to:
//   - Slack (Sign in with Slack / OpenID Connect) for accounts
//   - Hackatime for coding hours
//   - Airtable for users, projects, shop items and orders
//
// No dependencies: needs Node.js 18 or newer (for the built-in fetch).
// Copy .env.example to .env, fill in the keys, then run:  node server.js
// Any integration whose keys are missing answers with a clear 503 instead of crashing.

'use strict';

const http = require('http');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------- config

loadEnvFile(path.join(__dirname, '.env'));

const env = (name, fallback = '') => (process.env[name] || fallback).trim();

const config = {
  port: Number(env('PORT', '8787')),
  publicUrl: env('PUBLIC_URL', 'http://localhost:8787').replace(/\/+$/, ''),
  frontendOrigins: env('FRONTEND_ORIGINS', 'http://localhost:5500').split(',').map((s) => s.trim()).filter(Boolean),
  sessionSecret: env('SESSION_SECRET'),
  cookieSameSite: env('COOKIE_SAMESITE', 'None'),
  // Every approved hour earns this many plates.
  platesPerHour: Number(env('PLATES_PER_HOUR', '10')),
  // Slack user IDs of organizers who can use the organizer dashboard (comma separated).
  // Staff roles. Admins can do everything; reviewers review projects; fulfillers ship orders.
  adminIds: env('ADMIN_SLACK_IDS').split(',').map((s) => s.trim()).filter(Boolean),
  reviewerIds: env('REVIEWER_SLACK_IDS').split(',').map((s) => s.trim()).filter(Boolean),
  fulfillerIds: env('FULFILLER_SLACK_IDS').split(',').map((s) => s.trim()).filter(Boolean),
  slack: {
    clientId: env('SLACK_CLIENT_ID'),
    clientSecret: env('SLACK_CLIENT_SECRET'),
    teamId: env('SLACK_TEAM_ID'),
  },
  // Hack Club Auth (auth.hackclub.com). Register an app at https://auth.hackclub.com/developer/apps
  hackclubAuth: {
    baseUrl: env('HACKCLUB_AUTH_URL', 'https://auth.hackclub.com').replace(/\/+$/, ''),
    clientId: env('HACKCLUB_AUTH_CLIENT_ID'),
    clientSecret: env('HACKCLUB_AUTH_CLIENT_SECRET'),
  },
  hackatime: {
    baseUrl: env('HACKATIME_BASE_URL', 'https://hackatime.hackclub.com').replace(/\/+$/, ''),
    apiKey: env('HACKATIME_API_KEY'),
  },
  airtable: {
    apiKey: env('AIRTABLE_API_KEY'),
    baseId: env('AIRTABLE_BASE_ID'),
    users: env('AIRTABLE_USERS_TABLE', 'Users'),
    projects: env('AIRTABLE_PROJECTS_TABLE', 'Projects'),
    items: env('AIRTABLE_SHOP_TABLE', 'Shop Items'),
    orders: env('AIRTABLE_ORDERS_TABLE', 'Orders'),
  },
};

const SESSION_COOKIE = 'ho_session';
const STATE_COOKIE = 'ho_oauth_state';
const SESSION_DAYS = 30;

// ---------------------------------------------------------------- small helpers

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

function requireConfig(names) {
  const missing = names.filter((n) => !env(n));
  if (missing.length) throw new HttpError(503, `Not set up yet: add ${missing.join(', ')} to the server's .env file.`);
}

function sign(value) {
  return crypto.createHmac('sha256', config.sessionSecret).update(value).digest('base64url');
}

function seal(data) {
  const body = Buffer.from(JSON.stringify(data)).toString('base64url');
  return `${body}.${sign(body)}`;
}

function unseal(token) {
  if (!token || !config.sessionSecret) return null;
  const [body, mac] = token.split('.');
  if (!body || !mac) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString());
    return data.exp && data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

function cookie(name, value, maxAgeSeconds) {
  const secure = config.publicUrl.startsWith('https://');
  const sameSite = secure ? config.cookieSameSite : 'Lax';
  return [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
    secure ? 'Secure' : '',
    `Max-Age=${maxAgeSeconds}`,
  ].filter(Boolean).join('; ');
}

function send(res, status, data, headers = {}) {
  const body = data === null ? '' : JSON.stringify(data);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...headers });
  res.end(body);
}

function redirect(res, location, headers = {}) {
  res.writeHead(302, { Location: location, ...headers });
  res.end();
}

async function readJson(req, limit = 100 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'That request is too big.');
    chunks.push(chunk);
  }
  if (!chunks.length) return {};
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'The request body is not valid JSON.');
  }
}

const isHttpUrl = (v) => /^https?:\/\/[^\s]+\.[^\s]+$/.test(v);

// Check the first bytes so only real images get stored.
function looksLikeImage(bytes, type) {
  const hex = bytes.subarray(0, 12).toString('hex');
  if (type === 'image/png') return hex.startsWith('89504e47');
  if (type === 'image/jpeg') return hex.startsWith('ffd8ff');
  if (type === 'image/gif') return hex.startsWith('47494638');
  if (type === 'image/webp') return hex.startsWith('52494646') && bytes.subarray(8, 12).toString() === 'WEBP';
  return false;
}

function cleanProject(input) {
  const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const p = {
    name: str(input.name, 80),
    description: str(input.description, 600),
    repoUrl: str(input.repoUrl, 300),
    demoUrl: str(input.demoUrl, 300),
    hackatimeProject: str(input.hackatimeProject, 100),
  };
  if (!p.name) throw new HttpError(400, 'Your project needs a name.');
  for (const key of ['repoUrl', 'demoUrl']) {
    if (p[key] && !isHttpUrl(p[key])) throw new HttpError(400, `${key} must be a link starting with https://`);
  }
  return p;
}

// very small per-IP rate limit for write requests
const hits = new Map();
function rateLimit(req) {
  const ip = req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress;
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  recent.push(now);
  hits.set(ip, recent);
  if (recent.length > 30) throw new HttpError(429, 'Slow down a little and try again in a minute.');
}

// ---------------------------------------------------------------- Airtable

const airtableEscape = (v) => String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

async function airtable(method, table, { id, query, fields } = {}) {
  requireConfig(['AIRTABLE_API_KEY', 'AIRTABLE_BASE_ID']);
  let url = `https://api.airtable.com/v0/${config.airtable.baseId}/${encodeURIComponent(table)}`;
  if (id) url += `/${id}`;
  if (query) url += `?${new URLSearchParams(query)}`;
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${config.airtable.apiKey}`, 'Content-Type': 'application/json' },
    body: fields ? JSON.stringify({ fields, typecast: true }) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error('Airtable error', res.status, data);
    throw new HttpError(502, 'Our database had a problem. Please try again.');
  }
  return data;
}

async function airtableAll(table, formula, sort) {
  const records = [];
  let offset;
  do {
    const query = {};
    if (formula) query.filterByFormula = formula;
    if (sort) {
      query['sort[0][field]'] = sort.field;
      query['sort[0][direction]'] = sort.direction || 'desc';
    }
    if (offset) query.offset = offset;
    const page = await airtable('GET', table, { query });
    records.push(...page.records);
    offset = page.offset;
  } while (offset);
  return records;
}

// Airtable records -> the shapes the portal expects

const projectFromRecord = (r) => ({
  id: r.id,
  name: r.fields['Name'] || '',
  description: r.fields['Description'] || '',
  repoUrl: r.fields['Repo URL'] || '',
  demoUrl: r.fields['Demo URL'] || '',
  image: r.fields['Screenshot']?.[0]?.thumbnails?.large?.url || r.fields['Screenshot']?.[0]?.url || '',
  hackatimeProject: r.fields['Hackatime Project'] || '',
  hours: Number(r.fields['Hours'] || 0),
  status: r.fields['Status'] || 'draft',
  // Reviewers can set Plates Awarded by hand; if they leave it empty, approved projects
  // earn hours x PLATES_PER_HOUR.
  platesAwarded: r.fields['Plates Awarded'] != null && r.fields['Plates Awarded'] !== ''
    ? Number(r.fields['Plates Awarded'])
    : r.fields['Status'] === 'approved' ? Math.round(Number(r.fields['Hours'] || 0) * config.platesPerHour) : 0,
  reviewNote: r.fields['Review Note'] || '',
  author: r.fields['Slack Handle'] || '',
  slackId: r.fields['Slack ID'] || '',
  submittedAt: r.fields['Submitted'] || '',
  // Builders only see the reviewer's name if the reviewer chose to show it.
  reviewedBy: r.fields['Reviewer Visible'] ? (r.fields['Reviewed By'] || '') : '',
  reviewedAt: r.fields['Reviewed At'] || '',
  createdAt: r.fields['Created'] || r.createdTime,
  updatedAt: r.fields['Updated'] || r.fields['Created'] || r.createdTime,
});

// Organizers also see the internal review notes, the original tracked hours and the real reviewer.
const projectForAdmin = (r) => ({
  ...projectFromRecord(r),
  reviewedBy: r.fields['Reviewed By'] || '',
  reviewerVisible: !!r.fields['Reviewer Visible'],
  technicalFeatures: r.fields['Technical Features'] || '',
  technicalJustification: r.fields['Technical Justification'] || '',
  trackedHours: r.fields['Tracked Hours'] != null ? Number(r.fields['Tracked Hours']) : null,
});

const projectToFields = (p) => ({
  Name: p.name,
  Description: p.description,
  'Repo URL': p.repoUrl,
  'Demo URL': p.demoUrl,
  'Hackatime Project': p.hackatimeProject,
});

// ---------------------------------------------------------------- submission rules
// Same rules as portal/js/rules.js. Checked here too so they can't be skipped.

const RULES = {
  minDescription: 50,
  maxScreenshotBytes: 5 * 1024 * 1024,
  imageTypes: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
  confirmations: ['own', 'theme', 'readme', 'unique'],
};

function missingRequirements(p) {
  const missing = [];
  if ((p.description || '').trim().length < RULES.minDescription) missing.push(`a description of at least ${RULES.minDescription} characters`);
  if (!isHttpUrl(p.repoUrl || '')) missing.push('a link to your public code');
  if (!isHttpUrl(p.demoUrl || '')) missing.push('a demo link people can try');
  if (!p.image) missing.push('a screenshot');
  if (!(p.hackatimeProject || '').trim()) missing.push('your Hackatime project name');
  return missing;
}

const itemFromRecord = (r) => ({
  id: r.id,
  name: r.fields['Name'] || '',
  description: r.fields['Description'] || '',
  price: Number(r.fields['Price'] || 0),
  category: r.fields['Category'] || 'Other',
  image: r.fields['Image']?.[0]?.url || r.fields['Image URL'] || '',
  stock: Number(r.fields['Stock'] ?? 0),
});

const orderFromRecord = (r) => ({
  id: r.id,
  itemId: r.fields['Item ID'] || '',
  itemName: r.fields['Item Name'] || '',
  price: Number(r.fields['Price'] || 0),
  status: r.fields['Status'] || 'pending',
  createdAt: r.fields['Created'] || r.createdTime,
});

// ---------------------------------------------------------------- users + balance

async function findUser(slackId) {
  const [record] = await airtableAll(config.airtable.users, `{Slack ID}='${airtableEscape(slackId)}'`);
  return record || null;
}

// Banned builders can still sign in and see their account, but can't create, submit or order.
async function assertNotBanned(slackId) {
  const record = await findUser(slackId);
  if (record?.fields['Banned']) throw new HttpError(403, 'Your account is banned from HACKOUT.');
}

async function bannedIds() {
  const records = await airtableAll(config.airtable.users, '{Banned}=1');
  return new Map(records.map((r) => [r.fields['Slack ID'], r.fields['Ban Reason'] || '']));
}

async function upsertUser(profile) {
  const existing = await findUser(profile.slackId);
  const fields = { 'Slack ID': profile.slackId, Name: profile.name, Email: profile.email };
  // Hack Club Auth has no profile picture, so keep the one from Slack if there is one.
  if (profile.avatar) fields.Avatar = profile.avatar;
  if (profile.hcaId) {
    fields['HCA ID'] = profile.hcaId;
    fields['Verification Status'] = profile.verificationStatus || '';
    fields['YSWS Eligible'] = !!profile.yswsEligible;
  }
  if (existing) return airtable('PATCH', config.airtable.users, { id: existing.id, fields });
  return airtable('POST', config.airtable.users, { fields });
}

async function userProjects(slackId) {
  const records = await airtableAll(config.airtable.projects, `{Slack ID}='${airtableEscape(slackId)}'`, { field: 'Created' });
  return records.map(projectFromRecord);
}

async function userOrders(slackId) {
  const records = await airtableAll(config.airtable.orders, `{Slack ID}='${airtableEscape(slackId)}'`, { field: 'Created' });
  return records.map(orderFromRecord);
}

async function balanceFor(slackId) {
  const [projects, orders] = await Promise.all([userProjects(slackId), userOrders(slackId)]);
  const earned = projects.reduce((sum, p) => sum + (p.status === 'approved' ? p.platesAwarded : 0), 0);
  const spent = orders.reduce((sum, o) => sum + (o.status === 'cancelled' ? 0 : o.price), 0);
  return { earned, spent, balance: earned - spent };
}

async function ownedProject(slackId, id) {
  if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new HttpError(404, 'Project not found.');
  const record = await airtable('GET', config.airtable.projects, { id });
  if (record.fields['Slack ID'] !== slackId) throw new HttpError(404, 'Project not found.');
  return record;
}

// ---------------------------------------------------------------- Hackatime

// Hackatime is WakaTime-compatible. Check its docs when the key arrives and adjust
// the paths or field names here if needed; the rest of the server won't change.
async function hackatimeStats(slackId, startDate, endDate) {
  requireConfig(['HACKATIME_API_KEY']);
  const query = new URLSearchParams({ features: 'projects' });
  if (startDate) query.set('start_date', startDate);
  if (endDate) query.set('end_date', endDate);
  const res = await fetch(`${config.hackatime.baseUrl}/api/v1/users/${encodeURIComponent(slackId)}/stats?${query}`, {
    headers: { Authorization: `Bearer ${config.hackatime.apiKey}` },
  });
  if (res.status === 404) return { total_seconds: 0, projects: [], connected: false };
  if (!res.ok) throw new HttpError(502, "Couldn't load your hours from Hackatime right now.");
  const body = await res.json();
  const data = body.data || body;
  return { total_seconds: data.total_seconds || 0, projects: data.projects || [], connected: true };
}

const day = (offset) => new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);

async function hoursFor(slackId) {
  const [total, ...days] = await Promise.all([
    hackatimeStats(slackId),
    ...[6, 5, 4, 3, 2, 1, 0].map((d) => hackatimeStats(slackId, day(d), day(d))),
  ]);
  const daily = days.map((d, i) => ({ date: day(6 - i), hours: d.total_seconds / 3600 }));
  return {
    connected: total.connected,
    total: total.total_seconds / 3600,
    week: daily.reduce((sum, d) => sum + d.hours, 0),
    today: daily[6].hours,
    daily,
    projects: total.projects.map((p) => ({ name: p.name, hours: (p.total_seconds || 0) / 3600 })),
  };
}

// ---------------------------------------------------------------- Slack sign-in

function loginStart(req, res, url) {
  requireConfig(['SLACK_CLIENT_ID', 'SLACK_CLIENT_SECRET', 'SESSION_SECRET']);
  const returnTo = safeReturnTo(url.searchParams.get('return_to'));
  const state = crypto.randomBytes(16).toString('hex');
  const params = new URLSearchParams({
    response_type: 'code',
    scope: 'openid profile email',
    client_id: config.slack.clientId,
    redirect_uri: `${config.publicUrl}/api/auth/callback`,
    state,
  });
  if (config.slack.teamId) params.set('team', config.slack.teamId);
  redirect(res, `https://slack.com/openid/connect/authorize?${params}`, {
    'Set-Cookie': cookie(STATE_COOKIE, seal({ state, returnTo, exp: Date.now() + 10 * 60_000 }), 600),
  });
}

async function loginCallback(req, res, url) {
  requireConfig(['SLACK_CLIENT_ID', 'SLACK_CLIENT_SECRET', 'SESSION_SECRET']);
  const saved = unseal(parseCookies(req)[STATE_COOKIE]);
  if (!saved || saved.state !== url.searchParams.get('state')) throw new HttpError(400, 'Sign-in expired. Please try again.');
  const code = url.searchParams.get('code');
  if (!code) throw new HttpError(400, 'Slack sign-in was cancelled.');

  const tokenRes = await fetch('https://slack.com/api/openid.connect.token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: config.slack.clientId,
      client_secret: config.slack.clientSecret,
      code,
      redirect_uri: `${config.publicUrl}/api/auth/callback`,
    }),
  }).then((r) => r.json());
  if (!tokenRes.ok) throw new HttpError(400, 'Slack sign-in failed. Please try again.');

  const info = await fetch('https://slack.com/api/openid.connect.userInfo', {
    headers: { Authorization: `Bearer ${tokenRes.access_token}` },
  }).then((r) => r.json());
  if (!info.ok) throw new HttpError(400, 'Could not read your Slack profile.');
  if (config.slack.teamId && info['https://slack.com/team_id'] !== config.slack.teamId) {
    throw new HttpError(403, 'Please sign in with your Hack Club Slack account.');
  }

  const profile = {
    slackId: info['https://slack.com/user_id'] || info.sub,
    name: info.name || info.given_name || 'Hack Clubber',
    email: info.email || '',
    avatar: info.picture || '',
  };
  await finishLogin(res, saved.returnTo, profile);
}

async function finishLogin(res, returnTo, profile) {
  await upsertUser(profile);
  const session = seal({ slackId: profile.slackId, name: profile.name, email: profile.email, avatar: profile.avatar, exp: Date.now() + SESSION_DAYS * 86400000 });
  res.writeHead(302, {
    Location: returnTo,
    'Set-Cookie': [cookie(SESSION_COOKIE, session, SESSION_DAYS * 86400), cookie(STATE_COOKIE, '', 0)],
  });
  res.end();
}

// ---------------------------------------------------------------- Hack Club Auth sign-in
// OAuth with auth.hackclub.com. People are matched by their Slack ID, so signing in with
// Slack or with Hack Club Auth opens the same account (and the same staff role).

const HCA_SCOPES = 'openid profile email name slack_id verification_status';

function hcaLoginStart(req, res, url) {
  requireConfig(['HACKCLUB_AUTH_CLIENT_ID', 'HACKCLUB_AUTH_CLIENT_SECRET', 'SESSION_SECRET']);
  const returnTo = safeReturnTo(url.searchParams.get('return_to'));
  const state = crypto.randomBytes(16).toString('hex');
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.hackclubAuth.clientId,
    redirect_uri: `${config.publicUrl}/api/auth/hackclub/callback`,
    scope: HCA_SCOPES,
    state,
  });
  redirect(res, `${config.hackclubAuth.baseUrl}/oauth/authorize?${params}`, {
    'Set-Cookie': cookie(STATE_COOKIE, seal({ state, returnTo, exp: Date.now() + 10 * 60_000 }), 600),
  });
}

async function hcaLoginCallback(req, res, url) {
  requireConfig(['HACKCLUB_AUTH_CLIENT_ID', 'HACKCLUB_AUTH_CLIENT_SECRET', 'SESSION_SECRET']);
  const saved = unseal(parseCookies(req)[STATE_COOKIE]);
  if (!saved || saved.state !== url.searchParams.get('state')) throw new HttpError(400, 'Sign-in expired. Please try again.');
  const code = url.searchParams.get('code');
  if (!code) throw new HttpError(400, 'Hack Club sign-in was cancelled.');

  const tokenRes = await fetch(`${config.hackclubAuth.baseUrl}/oauth/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: config.hackclubAuth.clientId,
      client_secret: config.hackclubAuth.clientSecret,
      redirect_uri: `${config.publicUrl}/api/auth/hackclub/callback`,
      code,
      grant_type: 'authorization_code',
    }),
  });
  const token = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok || !token.access_token) throw new HttpError(400, 'Hack Club sign-in failed. Please try again.');

  const meRes = await fetch(`${config.hackclubAuth.baseUrl}/api/v1/me`, {
    headers: { Authorization: `Bearer ${token.access_token}`, Accept: 'application/json' },
  });
  const me = await meRes.json().catch(() => ({}));
  const id = me.identity;
  if (!meRes.ok || !id?.id) throw new HttpError(400, 'Could not read your Hack Club account.');
  if (!id.slack_id) {
    throw new HttpError(403, 'Your Hack Club account is not linked to Slack yet. Link it at auth.hackclub.com, or sign in with Slack.');
  }

  await finishLogin(res, saved.returnTo, {
    slackId: id.slack_id,
    name: [id.first_name, id.last_name].filter(Boolean).join(' ') || 'Hack Clubber',
    email: id.primary_email || '',
    avatar: '',
    hcaId: id.id,
    verificationStatus: id.verification_status || '',
    yswsEligible: !!id.ysws_eligible,
  });
}

function safeReturnTo(value) {
  try {
    const u = new URL(value);
    if (config.frontendOrigins.includes(u.origin)) return u.href;
  } catch {}
  return `${config.frontendOrigins[0] || config.publicUrl}/`;
}

// 'admin' | 'reviewer' | 'fulfiller' | null. If someone is on more than one list, the highest role wins.
function roleOf(user) {
  if (!user) return null;
  if (config.adminIds.includes(user.slackId)) return 'admin';
  if (config.reviewerIds.includes(user.slackId)) return 'reviewer';
  if (config.fulfillerIds.includes(user.slackId)) return 'fulfiller';
  return null;
}

// Signed-in staff member with one of the given roles. Admins always pass.
function requireRole(req, ...roles) {
  const user = currentUser(req);
  const role = roleOf(user);
  if (!role) throw new HttpError(403, 'This is for HACKOUT staff only.');
  if (role !== 'admin' && !roles.includes(role)) throw new HttpError(403, 'Your role does not allow this.');
  return { ...user, role };
}

// Hackatime hours per project for one person, e.g. { 'squat-jumper': 22.5 }. Empty if unavailable.
async function hackatimeProjectHours(slackId) {
  if (!config.hackatime.apiKey) return {};
  try {
    const stats = await hackatimeStats(slackId);
    return Object.fromEntries(stats.projects.map((p) => [String(p.name).toLowerCase(), (p.total_seconds || 0) / 3600]));
  } catch {
    return {};
  }
}

function currentUser(req) {
  const session = unseal(parseCookies(req)[SESSION_COOKIE]);
  if (!session) throw new HttpError(401, 'Please sign in.');
  return session;
}

// ---------------------------------------------------------------- routes

const routes = [
  ['GET', /^\/api\/health$/, async () => ({
    ok: true,
    configured: {
      sessions: !!config.sessionSecret,
      slack: !!(config.slack.clientId && config.slack.clientSecret),
      hackclubAuth: !!(config.hackclubAuth.clientId && config.hackclubAuth.clientSecret),
      hackatime: !!config.hackatime.apiKey,
      airtable: !!(config.airtable.apiKey && config.airtable.baseId),
    },
  })],

  ['GET', /^\/api\/auth\/login$/, (req, res, url) => loginStart(req, res, url)],
  ['GET', /^\/api\/auth\/callback$/, (req, res, url) => loginCallback(req, res, url)],
  ['GET', /^\/api\/auth\/hackclub\/login$/, (req, res, url) => hcaLoginStart(req, res, url)],
  ['GET', /^\/api\/auth\/hackclub\/callback$/, (req, res, url) => hcaLoginCallback(req, res, url)],
  ['POST', /^\/api\/auth\/logout$/, (req, res) => {
    send(res, 200, { ok: true }, { 'Set-Cookie': cookie(SESSION_COOKIE, '', 0) });
  }],

  ['GET', /^\/api\/me$/, async (req) => {
    const user = currentUser(req);
    const [record, money, hackatime] = await Promise.all([
      findUser(user.slackId),
      balanceFor(user.slackId),
      config.hackatime.apiKey ? hackatimeStats(user.slackId).catch(() => ({ connected: false })) : { connected: false },
    ]);
    let checklist = {};
    try { checklist = JSON.parse(record?.fields['Checklist'] || '{}'); } catch {}
    return {
      user: { id: user.slackId, name: user.name, avatar: user.avatar, hackatimeConnected: !!hackatime.connected, role: roleOf(user), isAdmin: roleOf(user) === 'admin', banned: !!record?.fields['Banned'],
        verificationStatus: record?.fields['Verification Status'] || '' },
      checklist,
      ...money,
    };
  }],

  ['POST', /^\/api\/me\/checklist$/, async (req) => {
    const user = currentUser(req);
    const { key, value } = await readJson(req);
    if (!['rsvp', 'slack'].includes(key)) throw new HttpError(400, 'Unknown checklist item.');
    const record = await findUser(user.slackId);
    if (!record) throw new HttpError(404, 'Account not found. Try signing in again.');
    let checklist = {};
    try { checklist = JSON.parse(record.fields['Checklist'] || '{}'); } catch {}
    checklist[key] = !!value;
    await airtable('PATCH', config.airtable.users, { id: record.id, fields: { Checklist: JSON.stringify(checklist) } });
    return checklist;
  }],

  ['GET', /^\/api\/hours$/, async (req) => hoursFor(currentUser(req).slackId)],

  ['GET', /^\/api\/projects$/, async (req) => userProjects(currentUser(req).slackId)],

  ['POST', /^\/api\/projects$/, async (req) => {
    const user = currentUser(req);
    await assertNotBanned(user.slackId);
    const p = cleanProject(await readJson(req));
    const now = new Date().toISOString();
    const record = await airtable('POST', config.airtable.projects, {
      fields: { ...projectToFields(p), 'Slack ID': user.slackId, 'Slack Handle': user.name, Status: 'draft', Created: now, Updated: now },
    });
    return projectFromRecord(record);
  }],

  ['PATCH', /^\/api\/projects\/([^/]+)$/, async (req, res, url, [, id]) => {
    const user = currentUser(req);
    await assertNotBanned(user.slackId);
    const record = await ownedProject(user.slackId, id);
    if (!['draft', 'changes_requested'].includes(record.fields['Status'] || 'draft')) {
      throw new HttpError(409, 'This project is locked while it is being reviewed or after approval.');
    }
    const p = cleanProject(await readJson(req));
    const updated = await airtable('PATCH', config.airtable.projects, {
      id, fields: { ...projectToFields(p), Updated: new Date().toISOString() },
    });
    return projectFromRecord(updated);
  }],

  ['POST', /^\/api\/projects\/([^/]+)\/submit$/, async (req, res, url, [, id]) => {
    const user = currentUser(req);
    await assertNotBanned(user.slackId);
    const record = await ownedProject(user.slackId, id);
    const p = projectFromRecord(record);
    if (!['draft', 'changes_requested'].includes(p.status)) throw new HttpError(409, 'This project was already submitted.');
    const missing = missingRequirements(p);
    if (missing.length) throw new HttpError(400, `Before submitting, add: ${missing.join('; ')}.`);
    const { confirm } = await readJson(req);
    if (!RULES.confirmations.every((key) => confirm && confirm[key] === true)) {
      throw new HttpError(400, 'Please tick every box to confirm your project follows the rules.');
    }
    const updated = await airtable('PATCH', config.airtable.projects, {
      id,
      fields: { Status: 'in_review', 'Review Note': '', 'Agreed To Rules': true, Submitted: new Date().toISOString(), Updated: new Date().toISOString() },
    });
    return projectFromRecord(updated);
  }],

  ['POST', /^\/api\/projects\/([^/]+)\/screenshot$/, async (req, res, url, [, id]) => {
    const user = currentUser(req);
    await assertNotBanned(user.slackId);
    const record = await ownedProject(user.slackId, id);
    if (!['draft', 'changes_requested'].includes(record.fields['Status'] || 'draft')) {
      throw new HttpError(409, 'This project is locked while it is being reviewed or after approval.');
    }
    const { filename, contentType, data } = await readJson(req, 7.5 * 1024 * 1024);
    if (!RULES.imageTypes.includes(contentType)) throw new HttpError(400, 'Screenshots must be PNG, JPG, WEBP or GIF.');
    if (typeof data !== 'string' || !/^[A-Za-z0-9+/=]+$/.test(data)) throw new HttpError(400, "That screenshot couldn't be read.");
    const bytes = Buffer.from(data, 'base64');
    if (!bytes.length || bytes.length > RULES.maxScreenshotBytes) throw new HttpError(400, 'Screenshots must be under 5 MB.');
    if (!looksLikeImage(bytes, contentType)) throw new HttpError(400, "That file isn't a real image.");

    // Replace any old screenshot, then upload the new one straight into Airtable.
    await airtable('PATCH', config.airtable.projects, { id, fields: { Screenshot: [] } });
    const safeName = String(filename || 'screenshot').replace(/[^\w.-]+/g, '_').slice(0, 80) || 'screenshot';
    const upload = await fetch(`https://content.airtable.com/v0/${config.airtable.baseId}/${id}/Screenshot/uploadAttachment`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.airtable.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contentType, file: data, filename: safeName }),
    });
    if (!upload.ok) {
      console.error('Airtable upload error', upload.status, await upload.text().catch(() => ''));
      throw new HttpError(502, "Your screenshot didn't upload. Please try again.");
    }
    const updated = await airtable('PATCH', config.airtable.projects, { id, fields: { Updated: new Date().toISOString() } });
    return projectFromRecord(updated);
  }],

  ['DELETE', /^\/api\/projects\/([^/]+)$/, async (req, res, url, [, id]) => {
    const user = currentUser(req);
    const record = await ownedProject(user.slackId, id);
    if ((record.fields['Status'] || 'draft') !== 'draft') throw new HttpError(409, 'Only drafts can be deleted.');
    await airtable('DELETE', config.airtable.projects, { id });
    return { ok: true };
  }],

  ['GET', /^\/api\/explore$/, async () => {
    const records = await airtableAll(config.airtable.projects, `{Status}='approved'`, { field: 'Updated' });
    return records.slice(0, 60).map((r) => {
      const p = projectFromRecord(r);
      return { id: p.id, name: p.name, description: p.description, author: p.author, hours: p.hours, status: p.status, image: p.image, repoUrl: p.repoUrl, demoUrl: p.demoUrl };
    });
  }],

  // ---------- organizer dashboard ----------

  ['GET', /^\/api\/admin\/overview$/, async (req) => {
    requireRole(req, 'reviewer', 'fulfiller');
    const [projectRecords, orderRecords, itemRecords, bans] = await Promise.all([
      airtableAll(config.airtable.projects),
      airtableAll(config.airtable.orders),
      airtableAll(config.airtable.items, '{Active}=1'),
      bannedIds(),
    ]);
    const projects = projectRecords.map(projectFromRecord);
    const orders = orderRecords.map(orderFromRecord);
    const count = (status) => projects.filter((p) => p.status === status).length;
    const approved = projects.filter((p) => p.status === 'approved');
    return {
      projects: { total: projects.length, draft: count('draft'), in_review: count('in_review'), changes_requested: count('changes_requested'), approved: count('approved'), rejected: count('rejected') },
      people: new Set(projects.map((p) => p.slackId)).size,
      hoursApproved: approved.reduce((n, p) => n + p.hours, 0),
      platesIssued: approved.reduce((n, p) => n + p.platesAwarded, 0),
      platesSpent: orders.reduce((n, o) => (o.status === 'cancelled' ? n : n + o.price), 0),
      orders: { pending: orders.filter((o) => o.status === 'pending').length, shipped: orders.filter((o) => o.status === 'shipped').length },
      banned: bans.size,
      lowStock: itemRecords.map(itemFromRecord).filter((i) => i.stock <= 5).map((i) => ({ name: i.name, stock: i.stock })),
    };
  }],

  ['GET', /^\/api\/admin\/projects$/, async (req, res, url) => {
    requireRole(req, 'reviewer');
    const status = url.searchParams.get('status') || 'in_review';
    const allowed = ['all', 'in_review', 'changes_requested', 'approved', 'rejected'];
    if (!allowed.includes(status)) throw new HttpError(400, 'Unknown status filter.');
    const formula = status === 'all' ? `{Status}!='draft'` : `{Status}='${status}'`;
    const [records, bans] = await Promise.all([airtableAll(config.airtable.projects, formula), bannedIds()]);
    const projects = records.map((r) => {
      const p = projectForAdmin(r);
      return { ...p, banned: bans.has(p.slackId), banReason: bans.get(p.slackId) || '' };
    });
    if (status === 'in_review') {
      // Oldest first, and show each project's current Hackatime hours to the reviewer.
      projects.sort((a, b) => new Date(a.submittedAt || a.updatedAt) - new Date(b.submittedAt || b.updatedAt));
      const people = [...new Set(projects.map((p) => p.slackId))].slice(0, 50);
      const hours = Object.fromEntries(await Promise.all(people.map(async (id) => [id, await hackatimeProjectHours(id)])));
      for (const p of projects) {
        const tracked = hours[p.slackId]?.[p.hackatimeProject.toLowerCase()];
        if (tracked !== undefined) p.hours = Math.round(tracked * 100) / 100;
      }
    } else {
      projects.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    }
    return projects;
  }],

  ['POST', /^\/api\/admin\/projects\/([^/]+)\/review$/, async (req, res, url, [, id]) => {
    const admin = requireRole(req, 'reviewer');
    if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new HttpError(404, 'Project not found.');
    const record = await airtable('GET', config.airtable.projects, { id });
    if ((record.fields['Status'] || 'draft') !== 'in_review') throw new HttpError(409, 'Only projects waiting for review can be reviewed.');
    const body = await readJson(req);
    const { action, hours, plates } = body;
    const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const features = text(body.features, 2000);
    const justification = text(body.justification, 2000);
    const feedback = text(body.feedback, 1000);
    const now = new Date().toISOString();
    // Technical Features and Technical Justification are internal. Only Review Note reaches the builder.
    const fields = {
      'Technical Features': features,
      'Technical Justification': justification,
      'Review Note': feedback,
      'Reviewer Visible': !!body.showReviewer,
      'Reviewed By': admin.name,
      'Reviewed At': now,
      Updated: now,
    };
    let ban = null;
    if (action === 'approve') {
      const h = Number(hours);
      if (!(h > 0) || h > 500) throw new HttpError(400, 'Enter the approved hours (more than 0).');
      if (!features) throw new HttpError(400, 'Write the technical features you checked.');
      if (!justification) throw new HttpError(400, 'Write a technical justification.');
      const awarded = plates === '' || plates == null ? Math.round(h * config.platesPerHour) : Math.round(Number(plates));
      if (!(awarded >= 0)) throw new HttpError(400, 'Plates must be 0 or more.');
      // Keep what Hackatime tracked so deflated hours stay visible later.
      const hoursNow = await hackatimeProjectHours(record.fields['Slack ID']);
      const tracked = hoursNow[String(record.fields['Hackatime Project'] || '').toLowerCase()];
      Object.assign(fields, {
        Status: 'approved', Hours: h, 'Plates Awarded': awarded,
        'Tracked Hours': Math.round((tracked ?? Number(record.fields['Hours'] || h)) * 100) / 100,
      });
    } else if (action === 'changes') {
      if (!feedback) throw new HttpError(400, 'Tell the builder what to fix.');
      Object.assign(fields, { Status: 'changes_requested', 'Plates Awarded': 0 });
    } else if (action === 'reject') {
      if (!justification) throw new HttpError(400, 'Write a technical justification.');
      if (!feedback) throw new HttpError(400, 'Tell the builder why it was not approved.');
      if (body.ban) {
        if (admin.role !== 'admin') throw new HttpError(403, 'Only admins can ban. Reject it and tell an admin.');
        const reason = text(body.banReason, 1000);
        if (!reason) throw new HttpError(400, 'Write the ban reason.');
        ban = reason;
      }
      Object.assign(fields, { Status: 'rejected', 'Plates Awarded': 0 });
    } else {
      throw new HttpError(400, 'Unknown review action.');
    }
    const updated = await airtable('PATCH', config.airtable.projects, { id, fields });

    if (ban) {
      // Permanent ban: flag the account and reject anything else they have waiting.
      const slackId = record.fields['Slack ID'];
      const user = await findUser(slackId);
      if (user) {
        await airtable('PATCH', config.airtable.users, {
          id: user.id, fields: { Banned: true, 'Ban Reason': ban, 'Banned By': admin.name, 'Banned At': now },
        });
      }
      const waiting = await airtableAll(config.airtable.projects, `AND({Slack ID}='${airtableEscape(slackId)}', {Status}='in_review')`);
      for (const r of waiting) {
        await airtable('PATCH', config.airtable.projects, {
          id: r.id, fields: { Status: 'rejected', 'Plates Awarded': 0, 'Review Note': 'This account was banned.', 'Reviewed By': admin.name, 'Reviewed At': now, Updated: now },
        });
      }
    }
    return projectForAdmin(updated);
  }],

  ['GET', /^\/api\/admin\/orders$/, async (req) => {
    requireRole(req, 'fulfiller');
    const orders = (await airtableAll(config.airtable.orders)).map((r) => ({ ...orderFromRecord(r), author: r.fields['Slack Handle'] || '' }));
    orders.sort((a, b) => ((a.status === 'pending') !== (b.status === 'pending') ? (a.status === 'pending' ? -1 : 1) : new Date(b.createdAt) - new Date(a.createdAt)));
    return orders;
  }],

  ['PATCH', /^\/api\/admin\/orders\/([^/]+)$/, async (req, res, url, [, id]) => {
    requireRole(req, 'fulfiller');
    if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new HttpError(404, 'Order not found.');
    const { status } = await readJson(req);
    if (!['pending', 'shipped', 'cancelled'].includes(status)) throw new HttpError(400, 'Unknown order status.');
    const record = await airtable('GET', config.airtable.orders, { id });
    const before = record.fields['Status'] || 'pending';
    const updated = await airtable('PATCH', config.airtable.orders, { id, fields: { Status: status } });
    // Cancelling puts the item back in stock (the plates come back automatically, since
    // cancelled orders don't count against the balance). Un-cancelling takes it out again.
    const itemId = record.fields['Item ID'];
    if (itemId && /^rec[A-Za-z0-9]{14}$/.test(itemId) && (before === 'cancelled') !== (status === 'cancelled')) {
      const item = await airtable('GET', config.airtable.items, { id: itemId }).catch(() => null);
      if (item) {
        const stock = Number(item.fields['Stock'] || 0) + (status === 'cancelled' ? 1 : -1);
        await airtable('PATCH', config.airtable.items, { id: itemId, fields: { Stock: Math.max(0, stock) } });
      }
    }
    return { ...orderFromRecord(updated), author: updated.fields['Slack Handle'] || '' };
  }],

  // ---------- bans (admins only) ----------

  ['GET', /^\/api\/admin\/bans$/, async (req) => {
    requireRole(req);
    const records = await airtableAll(config.airtable.users, '{Banned}=1');
    return records.map((r) => ({
      id: r.id, slackId: r.fields['Slack ID'] || '', name: r.fields['Name'] || '',
      reason: r.fields['Ban Reason'] || '', by: r.fields['Banned By'] || '', at: r.fields['Banned At'] || '',
    }));
  }],

  ['DELETE', /^\/api\/admin\/bans\/([^/]+)$/, async (req, res, url, [, id]) => {
    requireRole(req);
    if (!/^rec[A-Za-z0-9]{14}$/.test(id)) throw new HttpError(404, 'Ban not found.');
    await airtable('PATCH', config.airtable.users, { id, fields: { Banned: false } });
    return { ok: true };
  }],

  ['GET', /^\/api\/shop$/, async () => {
    const records = await airtableAll(config.airtable.items, '{Active}=1', { field: 'Price', direction: 'asc' });
    return records.map(itemFromRecord);
  }],

  ['GET', /^\/api\/orders$/, async (req) => userOrders(currentUser(req).slackId)],

  ['POST', /^\/api\/orders$/, async (req) => {
    const user = currentUser(req);
    await assertNotBanned(user.slackId);
    const { itemId } = await readJson(req);
    if (typeof itemId !== 'string' || !/^rec[A-Za-z0-9]{14}$/.test(itemId)) throw new HttpError(400, 'That item is not in the shop.');

    const itemRecord = await airtable('GET', config.airtable.items, { id: itemId });
    const item = itemFromRecord(itemRecord);
    if (!itemRecord.fields['Active']) throw new HttpError(404, 'That item is not in the shop.');
    if (item.stock <= 0) throw new HttpError(409, 'Sorry, that item is out of stock.');

    // The balance is always worked out here on the server, never trusted from the browser.
    const { balance } = await balanceFor(user.slackId);
    if (balance < item.price) throw new HttpError(402, 'You need more plates for this one. Keep building!');

    // Note: Airtable has no transactions. Two orders at the exact same moment could both pass
    // the checks above; reviewers should glance at orders before shipping.
    const now = new Date().toISOString();
    const order = await airtable('POST', config.airtable.orders, {
      fields: { 'Slack ID': user.slackId, 'Slack Handle': user.name, 'Item ID': item.id, 'Item Name': item.name, Price: item.price, Status: 'pending', Created: now },
    });
    await airtable('PATCH', config.airtable.items, { id: item.id, fields: { Stock: item.stock - 1 } });
    return orderFromRecord(order);
  }],
];

// ---------------------------------------------------------------- server

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, config.publicUrl);
  const origin = req.headers.origin;

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  if (origin && config.frontendOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  }
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '600',
    });
    return res.end();
  }

  try {
    // Block cross-site write requests from origins we don't know about.
    if (req.method !== 'GET' && origin && !config.frontendOrigins.includes(origin)) {
      throw new HttpError(403, 'Requests from this site are not allowed.');
    }
    if (req.method !== 'GET') rateLimit(req);

    for (const [method, pattern, handler] of routes) {
      if (method !== req.method) continue;
      const match = url.pathname.match(pattern);
      if (!match) continue;
      const result = await handler(req, res, url, match);
      if (!res.headersSent) send(res, 200, result);
      return;
    }
    throw new HttpError(404, 'Not found.');
  } catch (err) {
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    if (!res.headersSent) send(res, status, { error: status === 500 ? 'Something went wrong on our side.' : err.message });
  }
});

if (!config.sessionSecret) {
  console.warn('SESSION_SECRET is not set. Sign-in stays off until you add it to .env.');
}

server.listen(config.port, () => {
  console.log(`HACKOUT API listening on ${config.publicUrl} (port ${config.port})`);
});
