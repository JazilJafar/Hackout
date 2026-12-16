# HACKOUT portal

The signed-in part of HACKOUT: **Dashboard**, **Projects** and **Shop**.
It uses the same look as the landing page (charcoal, safety orange, Bowlby One, Orpheus drawings).

```
portal/
  index.html        Dashboard
  projects.html     Projects (yours + Explore)
  shop.html         Shop + your orders
  admin.html        Organizer dashboard (review queue, all projects, orders)
  css/portal.css    Styles (dark charcoal by default, light mode via the sun/moon button)
  js/config.js      Settings: API address, links, currency name
  js/api.js         Every data call goes through here
  js/rules.js       Submission rules (required fields, screenshot limits, confirmations)
  js/mock.js        Demo API with sample data (used while there are no keys)
  js/app.js         Shared header, sign-in, toasts, modals, helpers
  js/dashboard.js, js/projects.js, js/shop.js, js/admin.js   One file per page
  server/           API server that holds the secret keys
```

## Links on GitHub Pages

The portal is published from the `main` branch with the rest of the site:

| Short link | Goes to |
| --- | --- |
| https://theabdullahsaleem.github.io/Hackout/app/ | Dashboard |
| https://theabdullahsaleem.github.io/Hackout/dashboard/ | Dashboard |
| https://theabdullahsaleem.github.io/Hackout/projects/ | Projects |
| https://theabdullahsaleem.github.io/Hackout/shop/ | Shop |
| https://theabdullahsaleem.github.io/Hackout/admin/ | Organizer dashboard |

The short links are tiny redirect pages in `app/`, `dashboard/`, `projects/` and `shop/` at the repo root.
Any unknown address shows `404.html` (it uses `<base href="/Hackout/">`, so update that if the repo is renamed).

## Resetting

- **Reset demo data** (in the demo banner) restores the sample projects and orders.
- **Reset everything on this device** (in the account menu, top right) clears everything HACKOUT saved in
  the browser, including the theme choice, and starts fresh. With a real account it also signs you out;
  projects and orders on the account are not touched.

## Demo mode (today)

`js/config.js` has `apiBase: ''`, so the portal runs on sample data saved in your browser.
Everything works: create, edit, submit and delete projects; buy things in the shop; tick off the checklist.
A banner at the top says it's a demo, with a button to reset the sample data.

Open it through any local web server (opening the file directly works too):

```
cd Hackout
python -m http.server 5500
# then visit http://localhost:5500/portal/
```

## Going live (when the keys arrive)

Everything is built. Going live is only keys and settings:

1. **Slack app** at https://api.slack.com/apps: turn on *Sign in with Slack* (OpenID Connect) and add the
   redirect URL `https://YOUR-API-DOMAIN/api/auth/callback`. Copy the client ID and secret.
2. **Hackatime** API key.
3. **Airtable**: make an empty base and a personal access token with the scopes
   `schema.bases:read`, `schema.bases:write`, `data.records:read`, `data.records:write`.
4. In `portal/server`, copy `.env.example` to `.env` and paste in the keys, plus a random `SESSION_SECRET`.
   Never commit `.env` (it's already in `.gitignore`).
5. Build the Airtable tables and stock the shop with one command:
   ```
   cd portal/server
   node setup-airtable.js
   ```
6. Host the server (Node 18+, or use the included `Dockerfile` on Railway, Render or Fly.io).
   Set the same `.env` values on the host, with `PUBLIC_URL` = the server's address and
   `FRONTEND_ORIGINS=https://theabdullahsaleem.github.io`.
   Check `https://YOUR-API-DOMAIN/api/health`: every part should say `true`.
7. In `portal/js/config.js`, set `apiBase: 'https://YOUR-API-DOMAIN'`, then commit and push.
   Demo mode switches off by itself.

Until a key is added, that part of the API answers with a clear "not set up yet" message instead of crashing.
Hackatime is WakaTime-compatible; if its API paths differ from what `hackatimeStats()` in `server.js` uses,
that one function is the only place to adjust.

## Airtable tables

Field names must match exactly (or change them in `server.js`).

**Users**: `Slack ID` (text), `Name` (text), `Email` (email), `Avatar` (URL), `Checklist` (long text)

**Projects**: `Name` (text), `Description` (long text),
`Repo URL` (URL), `Demo URL` (URL), `Screenshot` (attachment), `Hackatime Project` (text),
`Hours` (number), `Status` (single select: `draft`, `in_review`, `changes_requested`, `approved`, `rejected`),
`Plates Awarded` (number), `Review Note` (long text), `Reviewed By` (text), `Reviewed At` (date), `Agreed To Rules` (checkbox),
`Slack ID` (text), `Slack Handle` (text), `Created` (date), `Updated` (date), `Submitted` (date)

**Shop Items**: `Name` (text), `Description` (long text), `Price` (number), `Category` (single select),
`Image` (attachment) or `Image URL` (URL), `Stock` (number), `Active` (checkbox)

**Orders**: `Slack ID` (text), `Slack Handle` (text), `Item ID` (text), `Item Name` (text),
`Price` (number), `Status` (single select: `pending`, `shipped`, `cancelled`), `Created` (date)

## Organizer dashboard

`admin.html` (or `/Hackout/admin/`) is for organizers. Add your Slack member IDs to `ADMIN_SLACK_IDS` in
`server/.env`; the Admin tab only appears for them, and the server checks every organizer request.

- **Review queue:** submitted projects, oldest first, with screenshot, links, current Hackatime hours and a
  checklist of the submission rules. Approve (hours and plates are filled in for you: hours x 10, editable
  for bonuses), request changes, or reject. Changes and rejections need a note, which the builder sees.
  Every review saves who did it and when.
- **All projects:** every submitted project with its status, hours, plates and reviewer.
- **Orders:** mark orders shipped or cancel them. Cancelling refunds the plates and puts the item back in stock.
- **Overview:** what's waiting, approved hours, plates given out and spent, orders to ship, and low-stock items.

In demo mode you are an organizer, so you can try all of it with the sample data.

## Submission rules

People can save drafts any time, but can only submit a project for review when it has
(following the usual Hack Club YSWS requirements):

- a description of at least 50 characters
- a link to public code (GitHub, GitLab...) with a README
- a demo link people can try
- an uploaded screenshot (PNG, JPG, WEBP or GIF, up to 5 MB; big images are shrunk before upload)
- a Hackatime project name, so hours count

They also tick four boxes: it's their own work, it fits the theme, the README explains it, and it hasn't
been submitted to another YSWS. The rules live in `js/rules.js` for the pages and are checked again in
`server/server.js`, so they can't be skipped. Screenshots are uploaded straight into the `Screenshot`
attachment field in Airtable.

## How plates work

- **Earning:** every approved hour of work earns **10 plates**. When a reviewer sets a project to
  `approved` in Airtable, the server uses `Hours x 10` unless they type a different number into
  `Plates Awarded` (for bonuses or adjustments).
- **Spending:** each shop item has a price in plates, set in the `Price` field in Airtable.
  The starter items already have prices.
- **Balance** = plates from approved projects minus plates spent on orders that aren't cancelled.
  The server always works it out itself before accepting an order, so it can't be faked from the browser.
- The rates live in `js/config.js` (`economy`) for what the pages show, and `PLATES_PER_HOUR` in
  `server/.env` for what the server awards. Keep them the same if you ever change them.

## API

| Method | Path | What it does |
| --- | --- | --- |
| GET | /api/health | Which integrations are set up |
| GET | /api/auth/login | Start Sign in with Slack |
| GET | /api/auth/callback | Slack sends people back here |
| POST | /api/auth/logout | Sign out |
| GET | /api/me | You, your plates and checklist |
| POST | /api/me/checklist | Tick a checklist item |
| GET | /api/hours | Your Hackatime hours (total, this week, per day) |
| GET | /api/projects | Your projects |
| POST | /api/projects | New project |
| PATCH | /api/projects/:id | Edit a draft or a project that needs changes |
| POST | /api/projects/:id/screenshot | Upload or replace the screenshot |
| POST | /api/projects/:id/submit | Send it for review (rules + confirmations checked) |
| DELETE | /api/projects/:id | Delete a draft |
| GET | /api/explore | Approved projects from everyone |
| GET | /api/admin/overview | Organizer stats (organizers only) |
| GET | /api/admin/projects?status= | Review queue or all projects (organizers only) |
| POST | /api/admin/projects/:id/review | Approve, request changes or reject (organizers only) |
| GET | /api/admin/orders | All orders (organizers only) |
| PATCH | /api/admin/orders/:id | Mark shipped, cancel or reopen (organizers only) |
| GET | /api/shop | Items for sale |
| GET | /api/orders | Your orders |
| POST | /api/orders | Buy an item |
