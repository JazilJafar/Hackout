// One-time Airtable setup for HACKOUT.
//
// Creates the Users, Projects, Shop Items and Orders tables (and any missing fields)
// exactly as server.js expects them, then fills an empty shop with starter items.
// Safe to run again: it only adds what's missing and never deletes anything.
//
//   1. Make an Airtable base (empty is fine) and copy its ID (starts with "app") into .env
//   2. Make a personal access token with these scopes, for that base:
//        schema.bases:read, schema.bases:write, data.records:read, data.records:write
//      and put it in .env as AIRTABLE_API_KEY
//   3. Run:  node setup-airtable.js
//
// Needs Node.js 18 or newer.

'use strict';

const fs = require('fs');
const path = require('path');

loadEnvFile(path.join(__dirname, '.env'));

const KEY = (process.env.AIRTABLE_API_KEY || '').trim();
const BASE = (process.env.AIRTABLE_BASE_ID || '').trim();
const NAMES = {
  users: process.env.AIRTABLE_USERS_TABLE || 'Users',
  projects: process.env.AIRTABLE_PROJECTS_TABLE || 'Projects',
  items: process.env.AIRTABLE_SHOP_TABLE || 'Shop Items',
  orders: process.env.AIRTABLE_ORDERS_TABLE || 'Orders',
};
// Where the starter shop pictures live (the HACKOUT site on GitHub Pages).
const SITE = (process.env.SITE_URL || 'https://theabdullahsaleem.github.io/Hackout').replace(/\/+$/, '');

const text = (name) => ({ name, type: 'singleLineText' });
const long = (name) => ({ name, type: 'multilineText' });
const url = (name) => ({ name, type: 'url' });
const email = (name) => ({ name, type: 'email' });
const number = (name, precision = 0) => ({ name, type: 'number', options: { precision } });
const checkbox = (name) => ({ name, type: 'checkbox', options: { icon: 'check', color: 'greenBright' } });
const date = (name) => ({ name, type: 'dateTime', options: { dateFormat: { name: 'iso' }, timeFormat: { name: '24hour' }, timeZone: 'utc' } });
const select = (name, choices) => ({ name, type: 'singleSelect', options: { choices: choices.map((c) => ({ name: c })) } });
const files = (name) => ({ name, type: 'multipleAttachments' });

// The first field of each table is its primary field.
const SCHEMA = [
  {
    name: NAMES.users,
    fields: [
      text('Slack ID'), text('Name'), email('Email'), url('Avatar'), long('Checklist'),
      checkbox('Banned'), long('Ban Reason'), text('Banned By'), date('Banned At'),
      text('HCA ID'), text('Verification Status'), checkbox('YSWS Eligible'),
    ],
  },
  {
    name: NAMES.projects,
    fields: [
      text('Name'), long('Description'), url('Repo URL'), url('Demo URL'),
      files('Screenshot'), text('Hackatime Project'), number('Hours', 2),
      select('Status', ['draft', 'in_review', 'changes_requested', 'approved', 'rejected']),
      number('Plates Awarded'), long('Review Note'), long('Technical Features'), long('Technical Justification'),
      number('Tracked Hours', 2), text('Reviewed By'), checkbox('Reviewer Visible'), date('Reviewed At'), checkbox('Agreed To Rules'),
      text('Slack ID'), text('Slack Handle'), date('Created'), date('Updated'), date('Submitted'),
    ],
  },
  {
    name: NAMES.items,
    fields: [
      text('Name'), long('Description'), number('Price'),
      select('Category', ['Cardio', 'Strength', 'Everyday', 'Recovery', 'Sports']),
      files('Image'), url('Image URL'), number('Stock'), checkbox('Active'),
    ],
  },
  {
    name: NAMES.orders,
    fields: [
      text('Item Name'), text('Item ID'), number('Price'),
      select('Status', ['pending', 'shipped', 'cancelled']),
      text('Slack ID'), text('Slack Handle'), date('Created'),
    ],
  },
];

// Starter shop. Change, add or remove items in Airtable any time; the portal reads them live.
const img = (file) => `${SITE}/assets/orpheus/${file}`;
const STARTER_ITEMS = [
  ['Grip trainer', 'Adjustable hand grip for stronger forearms.', 25, 'Strength', 'Furtsy_muscular_but_small_legged.png', 40],
  ['HACKOUT water bottle', 'Steel bottle that keeps water cold all day.', 35, 'Everyday', 'ahujaesh_drinking_dino.png', 50],
  ['Speed jump rope', 'Adjustable rope with ball-bearing handles.', 40, 'Cardio', 'rad_skater_dino.png', 30],
  ['Swim goggles', 'Anti-fog goggles for the pool.', 45, 'Sports', 'Gautam_flash_Swimming_dino.png', 15],
  ['Ball for your sport', 'Football, basketball, cricket or tennis. You pick.', 55, 'Sports', 'dino_playing_cricket.png', 20],
  ['Resistance band set', 'Five bands from light to extra heavy.', 60, 'Strength', 'citricacid2_buffdino.png', 25],
  ['Foam roller', 'For sore legs after a long run.', 70, 'Recovery', 'peepwamic_dino_sleeps.png', 10],
  ['Yoga mat', 'Thick, grippy mat for stretching and floor work.', 90, 'Recovery', 'leaping_dino.png', 20],
  ['Reaction light kit', 'Light-up pads for reaction drills.', 150, 'Sports', 'orpheus-playing-hockey.png', 5],
  ['Adjustable dumbbells', 'A pair you can set from 2 to 10 kg.', 180, 'Strength', 'MohammedMMC_Strong_Dino.png', 6],
].map(([name, description, price, category, picture, stock]) => ({
  Name: name, Description: description, Price: price, Category: category, 'Image URL': img(picture), Stock: stock, Active: true,
}));

// ---------------------------------------------------------------- helpers

function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

async function call(method, urlPath, body) {
  const res = await fetch(`https://api.airtable.com/v0/${urlPath}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const why = data.error ? `${data.error.type || ''} ${data.error.message || ''}`.trim() : res.statusText;
    throw new Error(`${method} ${urlPath} failed (${res.status}): ${why}`);
  }
  return data;
}

// ---------------------------------------------------------------- main

async function main() {
  if (!KEY || !BASE) {
    console.error('Add AIRTABLE_API_KEY and AIRTABLE_BASE_ID to portal/server/.env first.');
    process.exit(1);
  }

  const { tables } = await call('GET', `meta/bases/${BASE}/tables`);
  const byName = new Map(tables.map((t) => [t.name, t]));

  for (const table of SCHEMA) {
    const existing = byName.get(table.name);
    if (!existing) {
      await call('POST', `meta/bases/${BASE}/tables`, { name: table.name, fields: table.fields });
      console.log(`+ created table "${table.name}" with ${table.fields.length} fields`);
      continue;
    }
    const have = new Set(existing.fields.map((f) => f.name));
    const missing = table.fields.filter((f) => !have.has(f.name));
    for (const field of missing) {
      await call('POST', `meta/bases/${BASE}/tables/${existing.id}/fields`, field);
      console.log(`+ added field "${field.name}" to "${table.name}"`);
    }
    if (!missing.length) console.log(`= "${table.name}" already has every field`);
  }

  const shop = await call('GET', `${BASE}/${encodeURIComponent(NAMES.items)}?maxRecords=1`);
  if (shop.records.length) {
    console.log(`= "${NAMES.items}" already has items, so no starter items were added`);
  } else {
    for (let i = 0; i < STARTER_ITEMS.length; i += 10) {
      await call('POST', `${BASE}/${encodeURIComponent(NAMES.items)}`, {
        records: STARTER_ITEMS.slice(i, i + 10).map((fields) => ({ fields })),
        typecast: true,
      });
    }
    console.log(`+ added ${STARTER_ITEMS.length} starter items to "${NAMES.items}"`);
  }

  console.log('\nAirtable is ready. Start the API with:  node server.js');
}

main().catch((err) => {
  console.error('\nSetup stopped:', err.message);
  console.error('Check that your token has the schema.bases:read/write and data.records:read/write scopes for this base.');
  process.exit(1);
});
