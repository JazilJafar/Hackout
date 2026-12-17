// Hack Club Auth (auth.hackclub.com). Create an app at https://auth.hackclub.com/developer/apps
// with the redirect URL <APP_URL>/api/auth/callback.
export const HCA = (process.env.HCA_URL || 'https://auth.hackclub.com').replace(/\/$/, '');
export const SCOPES = 'openid profile email name slack_id verification_status';
export const STATE_COOKIE = 'hackout_state';

// APP_URL is the site's public address (set it on Vercel). Falls back to the request's own origin.
export const appUrl = (req) => (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, '');
