'use server';

// Every change on the site goes through these server actions. Each one checks who is asking,
// and what they own or are allowed to do, before it touches the database.
// Forms call them with useActionState, so they return { error } or { ok } (or redirect).

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { db, wallet, REPS_PER_HOUR } from '@/lib/db';
import { requireUser, requireRole } from '@/lib/auth';
import { hackatimeSeconds, htReady, unlink } from '@/lib/hackatime';
import { text, link, toId, names } from '@/lib/util';

const EDITABLE = ['draft', 'changes'];

async function ownProject(user, id) {
  const sql = await db();
  const [p] = await sql`select * from projects where id=${toId(id)} and user_id=${user.id}`;
  if (!p) redirect('/dashboard');
  return p;
}

/* ---------------- projects ---------------- */

export async function createProject() {
  const user = await requireUser();
  if (user.banned) redirect('/dashboard');
  const sql = await db();
  const [{ n }] = await sql`select count(*)::int as n from projects where user_id=${user.id}`;
  if (n >= 30) redirect('/dashboard');
  const [p] = await sql`insert into projects (user_id) values (${user.id}) returning id`;
  redirect(`/projects/${p.id}`);
}

export async function saveProject(prev, fd) {
  const user = await requireUser();
  if (user.banned) return { error: 'Your account is banned from HACKOUT.' };
  const p = await ownProject(user, fd.get('id'));
  if (!EDITABLE.includes(p.status)) return { error: 'This project is locked while it is reviewed.' };

  const repo = link(fd.get('repo_url'));
  const demo = link(fd.get('demo_url'));
  if (repo === null) return { error: 'The code link must start with https://' };
  if (demo === null) return { error: 'The demo link must start with https://' };
  // Checkboxes (picked from Hackatime) or one comma-separated text box (fallback).
  const hackatime = [...new Set(fd.getAll('hackatime_projects').flatMap((v) => names(text(v, 300))).map((n) => n.slice(0, 100)))].slice(0, 5);

  const sql = await db();
  const clash = await sql`select name from projects where user_id=${user.id} and id<>${p.id}
    and string_to_array(replace(hackatime_projects, ' ', ''), ',') && ${hackatime.map((n) => n.replace(/ /g, ''))}::text[]`;
  if (clash.length) return { error: `A Hackatime project can only count once. "${clash[0].name || 'Another project'}" already uses it.` };

  await sql`update projects set name=${text(fd.get('name'), 80)}, description=${text(fd.get('description'), 1500)},
    repo_url=${repo}, demo_url=${demo}, hackatime_projects=${hackatime.join(', ')}, updated_at=now()
    where id=${p.id} and user_id=${user.id}`;
  revalidatePath(`/projects/${p.id}`);

  if (fd.get('intent') !== 'submit') return { ok: 'Saved.' };
  return submit(user, p.id);
}

async function submit(user, id) {
  const sql = await db();
  const [p] = await sql`select * from projects where id=${id} and user_id=${user.id}`;
  const missing = [];
  if (!p.name) missing.push('a name');
  if (p.description.length < 30) missing.push('a description (30+ characters)');
  if (!p.repo_url) missing.push('a link to your code');
  if (!p.demo_url) missing.push('a demo link people can try');
  if (!p.hackatime_projects) missing.push('your Hackatime project');
  if (missing.length) return { error: `Saved. Before you submit, add ${missing.join(', ')}.` };
  if (!user.ysws_eligible) return { error: 'Saved. To submit, verify your Hack Club account at auth.hackclub.com, then log out and back in.' };
  if (htReady() && !user.hackatime) return { error: 'Saved. Connect Hackatime first, so we can count your hours.' };

  const ht = await hackatimeSeconds(user.id, user.slack_id, names(p.hackatime_projects));
  await sql`update projects set status='submitted', submitted_at=now(), updated_at=now(),
    hackatime_seconds=${ht.seconds ?? null} where id=${p.id} and user_id=${user.id} and status in ('draft','changes')`;
  revalidatePath('/dashboard');
  return { ok: 'Submitted! A reviewer will look at it soon.' };
}

export async function unsubmitProject(prev, fd) {
  const user = await requireUser();
  const p = await ownProject(user, fd.get('id'));
  const sql = await db();
  await sql`update projects set status='draft', updated_at=now() where id=${p.id} and user_id=${user.id} and status='submitted'`;
  revalidatePath(`/projects/${p.id}`);
  return { ok: 'Back to draft. You can edit it again.' };
}

export async function deleteProject(prev, fd) {
  const user = await requireUser();
  const p = await ownProject(user, fd.get('id'));
  if (p.status !== 'draft') return { error: 'Only drafts can be deleted.' };
  const sql = await db();
  await sql`delete from projects where id=${p.id} and user_id=${user.id} and status='draft'`;
  redirect('/dashboard');
}

/* ---------------- shop ---------------- */

export async function placeOrder(prev, fd) {
  const user = await requireUser();
  if (user.banned) return { error: 'Your account is banned from HACKOUT.' };
  const itemId = toId(fd.get('item'));
  const address = text(fd.get('address'), 600);

  const sql = await db();
  let error = null;
  await sql.begin(async (tx) => {
    // One order at a time per person, so two quick clicks can't spend the same reps twice.
    await tx`select pg_advisory_xact_lock(${user.id})`;
    const [item] = await tx`select * from items where id=${itemId} and active`;
    if (!item) { error = 'That item is not in the shop.'; return; }
    const { balance } = await wallet(user.id, tx);
    if (balance < item.price) { error = `You need ${item.price - balance} more reps.`; return; }
    if (address.length < 15) { error = 'Add your full shipping address so we can mail it to you.'; return; }
    const [taken] = await tx`update items set stock=stock-1 where id=${item.id} and stock>0 returning id`;
    if (!taken) { error = 'Sorry, that one is out of stock.'; return; }
    const [o] = await tx`insert into orders (user_id, item_id, item_name, price, address)
      values (${user.id}, ${item.id}, ${item.name}, ${item.price}, ${address}) returning id`;
    await tx`insert into order_events (order_id, status, note) values (${o.id}, 'pending', 'Order placed.')`;
  });
  if (error) return { error };
  revalidatePath('/dashboard');
  redirect('/dashboard?ordered=1#orders');
}

/* ---------------- review (reviewers) ---------------- */

export async function reviewProject(prev, fd) {
  const reviewer = await requireRole('reviewer');
  const sql = await db();
  const [p] = await sql`select * from projects where id=${toId(fd.get('id'))}`;
  if (!p) return { error: 'That project does not exist.' };
  if (p.user_id === reviewer.id) return { error: "You can't review your own project. Ask another reviewer." };
  if (p.status !== 'submitted') return { error: 'This project is not waiting for review.' };

  const decision = String(fd.get('decision'));
  const feedback = text(fd.get('feedback'), 2000);
  const note = text(fd.get('internal_note'), 2000);

  if (decision === 'approved') {
    const h = Number(fd.get('approved_hours'));
    if (!(h > 0 && h <= 300)) return { error: 'Approved hours must be between 0 and 300.' };
    const hours = Math.round(h * 10) / 10;
    const extra = fd.get('reps') === '' || fd.get('reps') == null ? null : Number(fd.get('reps'));
    if (extra !== null && !(Number.isInteger(extra) && extra >= 0 && extra <= 10000)) return { error: 'Reps must be a whole number.' };
    const reps = extra ?? Math.round(hours * REPS_PER_HOUR);
    // Not paid yet: it goes to the fraud check, then the final check pays it out.
    await sql`update projects set status='fraud_check', approved_hours=${hours}, reps=${reps}, feedback=${feedback},
      internal_note=${note}, reviewed_by=${reviewer.id}, reviewed_at=now(), updated_at=now()
      where id=${p.id} and status='submitted'`;
  } else if (decision === 'changes' || decision === 'rejected') {
    if (!feedback) return { error: 'Write feedback so the builder knows what to do.' };
    await sql`update projects set status=${decision}, approved_hours=null, reps=0, feedback=${feedback},
      internal_note=${note}, reviewed_by=${reviewer.id}, reviewed_at=now(), updated_at=now()
      where id=${p.id} and status='submitted'`;
  } else {
    return { error: 'Pick a decision.' };
  }
  revalidatePath('/review');
  redirect('/review?done=1');
}

/* ---------------- step 2: fraud check ---------------- */

const DEFAULT_FRAUD_FEEDBACK = "This project didn't pass our checks. If you think that's a mistake, ask in #hackout.";

export async function fraudReview(prev, fd) {
  const me = await requireRole('fraud');
  const sql = await db();
  const [p] = await sql`select * from projects where id=${toId(fd.get('id'))}`;
  if (!p) return { error: 'That project does not exist.' };
  if (p.user_id === me.id) return { error: "You can't check your own project." };
  if (p.status !== 'fraud_check') return { error: 'This project is not waiting for a fraud check.' };
  if (p.reviewed_by === me.id) return { error: 'You did the first review. Someone else has to do the fraud check.' };

  const decision = String(fd.get('decision'));
  const note = text(fd.get('fraud_note'), 2000);
  if (!note) return { error: 'Write what you checked. Other reviewers will read it.' };

  if (decision === 'pass') {
    await sql`update projects set status='final_check', fraud_by=${me.id}, fraud_at=now(), fraud_note=${note}, updated_at=now()
      where id=${p.id} and status='fraud_check'`;
  } else if (decision === 'back') {
    await sql`update projects set status='submitted', fraud_by=${me.id}, fraud_at=now(), fraud_note=${note}, updated_at=now()
      where id=${p.id} and status='fraud_check'`;
  } else if (decision === 'fraud') {
    const feedback = text(fd.get('feedback'), 2000) || DEFAULT_FRAUD_FEEDBACK;
    const ban = fd.get('ban') === '1';
    await sql.begin(async (tx) => {
      await tx`update projects set status='rejected', approved_hours=null, reps=0, feedback=${feedback},
        fraud_by=${me.id}, fraud_at=now(), fraud_note=${note}, updated_at=now() where id=${p.id} and status='fraud_check'`;
      if (ban) {
        await tx`update users set banned=true where id=${p.user_id}`;
        await tx`delete from sessions where user_id=${p.user_id}`;
      }
    });
  } else {
    return { error: 'Pick a decision.' };
  }
  revalidatePath('/fraud');
  redirect('/fraud?done=1');
}

/* ---------------- step 3: final check & payout ---------------- */

export async function finalReview(prev, fd) {
  const me = await requireRole('final');
  const sql = await db();
  const [p] = await sql`select * from projects where id=${toId(fd.get('id'))}`;
  if (!p) return { error: 'That project does not exist.' };
  if (p.user_id === me.id) return { error: "You can't pay out your own project." };
  if (p.status !== 'final_check') return { error: 'This project is not waiting for the final check.' };
  if (p.fraud_by === me.id) return { error: 'You did the fraud check. Someone else has to do the final check.' };

  const decision = String(fd.get('decision'));
  const feedback = text(fd.get('feedback'), 2000);

  if (decision === 'pay') {
    const h = Number(fd.get('approved_hours'));
    if (!(h > 0 && h <= 300)) return { error: 'Hours must be between 0 and 300.' };
    const hrs = Math.round(h * 10) / 10;
    const r = Number(fd.get('reps'));
    if (!(Number.isInteger(r) && r >= 0 && r <= 10000)) return { error: 'Reps must be a whole number.' };
    // From here the reps count in the builder's wallet.
    await sql`update projects set status='approved', approved_hours=${hrs}, reps=${r},
      feedback=${feedback || p.feedback}, final_by=${me.id}, final_at=now(), updated_at=now()
      where id=${p.id} and status='final_check'`;
  } else if (decision === 'rejected') {
    if (!feedback) return { error: 'Write feedback so the builder knows why.' };
    await sql`update projects set status='rejected', approved_hours=null, reps=0, feedback=${feedback},
      final_by=${me.id}, final_at=now(), updated_at=now() where id=${p.id} and status='final_check'`;
  } else if (decision === 'back') {
    await sql`update projects set status='fraud_check', updated_at=now() where id=${p.id} and status='final_check'`;
  } else {
    return { error: 'Pick a decision.' };
  }
  revalidatePath('/final');
  redirect(`/final?done=${decision}`);
}

export async function refreshHours(prev, fd) {
  const me = await requireUser();
  if (!me.roles.reviewer && !me.roles.fraud && !me.roles.final) redirect('/dashboard');
  const sql = await db();
  const [p] = await sql`select p.id, p.user_id, p.hackatime_projects, u.slack_id from projects p join users u on u.id=p.user_id where p.id=${toId(fd.get('id'))}`;
  if (!p) return { error: 'That project does not exist.' };
  const ht = await hackatimeSeconds(p.user_id, p.slack_id, names(p.hackatime_projects));
  if (ht.error) return { error: ht.error };
  await sql`update projects set hackatime_seconds=${ht.seconds} where id=${p.id}`;
  revalidatePath(`/review/${p.id}`);
  revalidatePath(`/fraud/${p.id}`);
  revalidatePath(`/final/${p.id}`);
  return { ok: 'Hours updated.' };
}

export async function setBan(prev, fd) {
  const admin = await requireRole('admin');
  const userId = toId(fd.get('user'));
  if (userId === admin.id) return { error: "You can't ban yourself." };
  const ban = fd.get('ban') === '1';
  const sql = await db();
  await sql`update users set banned=${ban} where id=${userId}`;
  if (ban) await sql`delete from sessions where user_id=${userId}`;
  revalidatePath('/review');
  return { ok: ban ? 'Builder banned.' : 'Ban lifted.' };
}

/* ---------------- shipping (shippers) ---------------- */

const NEXT_STATUS = { pending: ['shipped', 'cancelled'], shipped: ['delivered', 'pending'], delivered: ['shipped'], cancelled: [] };

export async function updateOrder(prev, fd) {
  await requireRole('shipper');
  const sql = await db();
  const id = toId(fd.get('id'));
  const status = String(fd.get('status'));
  const tracking = text(fd.get('tracking'), 200);
  const note = text(fd.get('note'), 500);
  let error = null;
  await sql.begin(async (tx) => {
    const [o] = await tx`select * from orders where id=${id} for update`;
    if (!o) { error = 'That order does not exist.'; return; }
    if (status === o.status) {
      // Same status: just save tracking or add a note.
      await tx`update orders set tracking=${tracking}, updated_at=now() where id=${id}`;
      if (note) await tx`insert into order_events (order_id, status, note) values (${id}, ${o.status}, ${note})`;
      return;
    }
    if (!NEXT_STATUS[o.status]?.includes(status)) { error = `Can't go from ${o.status} to ${status}.`; return; }
    await tx`update orders set status=${status}, tracking=${tracking}, updated_at=now() where id=${id}`;
    // Cancelling refunds the reps (cancelled orders don't count) and puts the item back.
    if (status === 'cancelled') await tx`update items set stock=stock+1 where id=${o.item_id}`;
    const fallback = { shipped: 'On its way.', delivered: 'Delivered.', cancelled: 'Cancelled. Your reps are back.', pending: 'Back to processing.' }[status];
    await tx`insert into order_events (order_id, status, note) values (${id}, ${status}, ${note || fallback})`;
  });
  if (error) return { error };
  revalidatePath('/ship');
  redirect(`/ship?s=${status}&updated=${id}`);
}

/* ---------------- shop items (admins) ---------------- */

export async function saveItem(prev, fd) {
  await requireRole('admin');
  const name = text(fd.get('name'), 120);
  if (!name) return { error: 'The item needs a name.' };
  const price = Number(fd.get('price'));
  const stock = Number(fd.get('stock'));
  if (!(Number.isInteger(price) && price >= 0 && price <= 100000)) return { error: 'Price must be a whole number of reps.' };
  if (!(Number.isInteger(stock) && stock >= 0 && stock <= 100000)) return { error: 'Stock must be a whole number.' };
  const rawImage = text(fd.get('image_url'), 500);
  const image = /^\/assets\/[\w\-./]+$/.test(rawImage) && !rawImage.includes('..') ? rawImage : link(rawImage);
  if (image === null || (image && !image.startsWith('https://') && !image.startsWith('/assets/'))) return { error: 'The image must be an https:// link.' };
  const row = { name, description: text(fd.get('description'), 600), price, stock, image_url: image || '', active: fd.get('active') === 'on' };

  const sql = await db();
  const id = toId(fd.get('id'));
  if (id) await sql`update items set ${sql(row)} where id=${id}`;
  else await sql`insert into items ${sql(row)}`;
  revalidatePath('/shop');
  redirect('/admin/items?saved=1');
}

/* ---------------- hackatime ---------------- */

export async function disconnectHackatime() {
  const user = await requireUser();
  await unlink(user.id);
  revalidatePath('/dashboard');
  return { ok: 'Hackatime disconnected.' };
}
