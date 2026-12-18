# HACKOUT

A Hack Club YSWS. Build a fun project about health, fitness or sports, log the hours with Hackatime, and earn **reps** to spend on gym gear we mail to you.

Next.js (App Router) + Postgres. Runs on the Vercel free plan with a free Neon database.

## Deploy on Vercel

1. Import this repo into Vercel.
2. **Storage → Create → Neon Postgres** and connect it to the project. This sets `DATABASE_URL` for you. Tables and starter shop items are created on the first request.
3. Create an app at [auth.hackclub.com](https://auth.hackclub.com) with this redirect URI:
   `https://YOUR-DOMAIN/api/auth/callback`
4. Create an OAuth app on [Hackatime](https://hackatime.hackclub.com) with the redirect URI
   `https://YOUR-DOMAIN/api/hackatime/callback` and the scopes `profile read`.
5. Add the environment variables below, then redeploy.

| Variable | What it is |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (Neon sets it) |
| `APP_URL` | Your site, e.g. `https://hackout.vercel.app` |
| `HCA_CLIENT_ID` / `HCA_CLIENT_SECRET` | From your Hack Club Auth app |
| `HACKATIME_CLIENT_ID` / `HACKATIME_CLIENT_SECRET` | From your Hackatime OAuth app |
| `ADMINS` | Slack IDs or emails, comma separated. Admins can do everything |
| `REVIEWERS` | Step 1: first review (try the project) |
| `FRAUD_REVIEWERS` | Step 2: fraud check (are the hours real?) |
| `FINAL_REVIEWERS` | Step 3: final check and payout |
| `SHIPPERS` | Can update orders |
| `HACKOUT_START` | Hackatime hours count from this date (`YYYY-MM-DD`) |

Never set `DEV_LOGIN` on Vercel. It is ignored there anyway.

## How it works

- **Log in** with Hack Club Auth. Only YSWS-verified accounts can submit.
- **Hackatime:** right after logging in, builders connect Hackatime. On a project they pick their Hackatime projects from a list, and hours are counted exactly from the start date. Each Hackatime project counts for one HACKOUT project, and each Hackatime account links to one HACKOUT account. Tokens are stored encrypted.
- **Projects** go draft → first review → fraud check → final check & payout. Each step must be done by a different person, and reps only land in the builder's wallet at the last step. Builders see which step they're on.
- **Projects** can also come back as needs changes or not approved. Hours come from the builder's connected Hackatime.
- **Reps:** 10 per approved hour. Reviewers can adjust.
- **Shop:** orders take reps and stock in one transaction. Shippers move orders through packing, shipped and delivered, and every update shows on the builder's page.
- **Staff pages:** `/review`, `/fraud`, `/final`, `/ship`, `/admin/items`.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in DATABASE_URL, APP_URL
npm run dev
```

Without Hack Club Auth keys you can set `DEV_LOGIN=1` in `.env.local` and use `/api/auth/dev` (builder) or `/api/auth/dev?as=admin`. It only works on localhost.

## Security

- Sessions are random tokens stored hashed in the database, in an httpOnly cookie.
- Every action checks login, ownership and role on the server. Reviewers can't review their own projects.
- OAuth state is checked, logout is POST-only with an Origin check.
- Strict security headers and a Content Security Policy are set in `next.config.mjs`.
- Hackatime tokens are encrypted (AES-256-GCM) in the database.
- No secrets in code: everything comes from environment variables.

Orpheus art from [rawr.hackclub.com](https://rawr.hackclub.com) (MIT).
