import Link from 'next/link';
import { Reps } from './Reps';
import Icon from './Icon';
import { createProject } from '@/app/actions';
import { hours, ago } from '@/lib/util';

const TAG = {
  draft: ['Draft', ''], changes: ['Needs changes', 'red'], submitted: ['In review', 'steel'], fraud_check: ['Checking hours', 'steel'],
  final_check: ['Almost paid', 'steel'], approved: ['Paid', 'ink'], rejected: ['Not approved', 'steel'],
};
const ORDER = { pending: ['Packing', 'steel'], shipped: ['Shipped', 'ink'], delivered: ['Delivered', 'ink'], cancelled: ['Cancelled', 'steel'] };
const EDITABLE = ['draft', 'changes'];

// Project cards with a status sticker, and a "new project" card at the end.
export function ProjectCards({ projects, canCreate }) {
  return (
    <ul className="pcards">
      {projects.map((p) => {
        const [t, c] = TAG[p.status] || [p.status, ''];
        return (
          <li key={p.id}>
            <Link className="pcard" href={`/projects/${p.id}`}>
              <span className={`sticker sticker--${c}`}>{t}</span>
              <b className="pcard__name">{p.name || 'Untitled'}</b>
              <span className="pcard__foot">
                <span className="chip"><Icon name="clock" size={15} />{p.hackatime_seconds != null ? `${hours(p.hackatime_seconds)} h` : '0 h'}</span>
                {p.status === 'approved' && <span className="chip chip--ink">+<Reps n={p.reps} size={14} /></span>}
                <span className="pcard__go">{EDITABLE.includes(p.status) ? 'Edit' : 'View'}</span>
              </span>
            </Link>
          </li>
        );
      })}
      {canCreate && (
        <li>
          <form action={createProject} className="pcard-new">
            <button type="submit"><Icon name="plus" size={30} />New project</button>
          </form>
        </li>
      )}
    </ul>
  );
}

// Order cards with a status sticker and the latest shipping note.
export function OrderCards({ orders, last }) {
  return (
    <ul className="ocards">
      {orders.map((o) => {
        const ev = last.find((e) => e.order_id === o.id);
        const [t, c] = ORDER[o.status] || [o.status, ''];
        return (
          <li key={o.id} className="ocard">
            <span className={`sticker sticker--${c}`}>{t}</span>
            <b>{o.item_name}</b>
            {(ev?.note || o.tracking) && <span className="ocard__note">{ev?.note}{o.tracking && <> &middot; {o.tracking}</>}</span>}
            <time dateTime={new Date(o.created_at).toISOString()}>{ago(o.created_at)}</time>
          </li>
        );
      })}
    </ul>
  );
}
