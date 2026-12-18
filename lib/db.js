import postgres from 'postgres';

// One small connection pool per server instance. Vercel adds DATABASE_URL (or POSTGRES_URL)
// when you connect a Neon Postgres database to the project.
const g = globalThis;

function client() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('The database is not set up: add DATABASE_URL in the Vercel project settings.');
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return postgres(url, { ssl: local ? false : 'require', max: 3, idle_timeout: 20, prepare: false, onnotice: () => {} });
}

const SCHEMA = `
create table if not exists users (
  id serial primary key,
  hca_id text unique not null,
  name text not null default '',
  email text not null default '',
  slack_id text not null default '',
  verification_status text not null default '',
  ysws_eligible boolean not null default false,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists sessions (
  token_hash text primary key,
  user_id int not null references users(id) on delete cascade,
  expires_at timestamptz not null
);
create table if not exists projects (
  id serial primary key,
  user_id int not null references users(id),
  name text not null default '',
  description text not null default '',
  repo_url text not null default '',
  demo_url text not null default '',
  hackatime_projects text not null default '',
  status text not null default 'draft',
  hackatime_seconds int,
  approved_hours numeric(6,1),
  reps int not null default 0 check (reps >= 0),
  feedback text not null default '',
  internal_note text not null default '',
  reviewed_by int references users(id),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists items (
  id serial primary key,
  name text not null,
  description text not null default '',
  price int not null check (price >= 0),
  image_url text not null default '',
  stock int not null default 0 check (stock >= 0),
  active boolean not null default true
);
create table if not exists orders (
  id serial primary key,
  user_id int not null references users(id),
  item_id int not null references items(id),
  item_name text not null,
  price int not null check (price >= 0),
  address text not null,
  status text not null default 'pending' check (status in ('pending','shipped','delivered','cancelled')),
  tracking text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists order_events (
  id serial primary key,
  order_id int not null references orders(id) on delete cascade,
  status text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists hackatime_links (
  user_id int primary key references users(id) on delete cascade,
  hackatime_id text unique not null,
  trust_level text not null default '',
  access_token text not null,
  refresh_token text not null default '',
  expires_at timestamptz,
  connected_at timestamptz not null default now()
);
-- Review pipeline: first review -> fraud check -> final check & payout.
alter table projects drop constraint if exists projects_status_check;
alter table projects add constraint projects_status_check
  check (status in ('draft','submitted','changes','fraud_check','final_check','approved','rejected'));
alter table projects add column if not exists fraud_by int references users(id);
alter table projects add column if not exists fraud_at timestamptz;
alter table projects add column if not exists fraud_note text not null default '';
alter table projects add column if not exists final_by int references users(id);
alter table projects add column if not exists final_at timestamptz;
create index if not exists projects_user on projects(user_id);
create index if not exists projects_status on projects(status);
create index if not exists orders_user on orders(user_id);
create index if not exists sessions_user on sessions(user_id);
`;

// Starter shop, added once when the items table is empty. Edit it on /admin/items.
const art = (f) => `/assets/orpheus/${f}`;
const STARTER = [
  ['Grip trainer', 'Adjustable hand grip for stronger forearms.', 25, 40, art('Furtsy_muscular_but_small_legged.png')],
  ['Water bottle', 'Steel bottle that keeps water cold all day.', 35, 50, art('ahujaesh_drinking_dino.png')],
  ['Jump rope', 'Speed rope with ball-bearing handles.', 40, 30, art('rad_skater_dino.png')],
  ['Swim goggles', 'Anti-fog goggles for the pool.', 45, 15, art('Gautam_flash_Swimming_dino.png')],
  ['A ball for your sport', 'Football, basketball, cricket or tennis. You pick.', 55, 20, art('dino_playing_cricket.png')],
  ['Resistance bands', 'Five bands from light to extra heavy.', 60, 25, art('citricacid2_buffdino.png')],
  ['Yoga mat', 'Thick, grippy mat for stretching and floor work.', 90, 20, art('leaping_dino.png')],
  ['Dumbbells', 'An adjustable pair, 2 to 10 kg.', 180, 6, art('MohammedMMC_Strong_Dino.png')],
];

async function init(sql) {
  await sql.unsafe(SCHEMA);
  const [{ n }] = await sql`select count(*)::int as n from items`;
  if (n === 0) {
    for (const [name, description, price, stock, image_url] of STARTER) {
      await sql`insert into items (name, description, price, stock, image_url) values (${name}, ${description}, ${price}, ${stock}, ${image_url})`;
    }
  }
  await sql`delete from sessions where expires_at < now()`;
  return sql;
}

export function db() {
  if (!g.__hoSql) g.__hoSql = client();
  if (!g.__hoReady) g.__hoReady = init(g.__hoSql).catch((e) => { g.__hoReady = null; throw e; });
  return g.__hoReady;
}

export const REPS_PER_HOUR = 10;

// Reps earned from approved projects, minus reps spent on orders that weren't cancelled.
export async function wallet(userId, sql) {
  sql = sql || (await db());
  const [e] = await sql`select coalesce(sum(reps),0)::int as earned, coalesce(sum(approved_hours),0)::float as hours
                        from projects where user_id=${userId} and status='approved'`;
  const [s] = await sql`select coalesce(sum(price),0)::int as spent from orders where user_id=${userId} and status<>'cancelled'`;
  return { earned: e.earned, hours: e.hours, spent: s.spent, balance: e.earned - s.spent };
}
