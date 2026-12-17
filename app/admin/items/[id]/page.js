import Link from 'next/link';
import { notFound } from 'next/navigation';
import Header from '@/components/Header';
import { ActionForm, Submit } from '@/components/Form';
import { requireRole } from '@/lib/auth';
import { db } from '@/lib/db';
import { toId } from '@/lib/util';
import { saveItem } from '@/app/actions';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Edit item | HACKOUT' };

export default async function EditItem({ params }) {
  const user = await requireRole('admin');
  const { id } = await params;
  let item = { id: 0, name: '', description: '', price: '', stock: '', image_url: '', active: true };
  if (id !== 'new') {
    const sql = await db();
    [item] = await sql`select * from items where id=${toId(id)}`;
    if (!item) notFound();
  }

  return (
    <>
      <Header user={user} on="/admin/items" />
      <main className="page">
        <Link className="back" href="/admin/items">&larr; Shop items</Link>
        <div className="head"><div><h1>{item.id ? item.name : 'New item'}</h1></div></div>
        <div className="card" style={{ maxWidth: 640 }}>
          <ActionForm action={saveItem} className="f">
            <input type="hidden" name="id" value={item.id || ''} />
            <label>Name<input name="name" maxLength={120} required defaultValue={item.name} /></label>
            <label>Description<textarea name="description" maxLength={600} defaultValue={item.description} style={{ minHeight: 80 }} /></label>
            <div className="grid2">
              <label>Price in reps<input name="price" type="number" min="0" step="1" required defaultValue={item.price} /></label>
              <label>Stock<input name="stock" type="number" min="0" step="1" required defaultValue={item.stock} /></label>
            </div>
            <label>Picture<small>An https:// image link, or a file in /assets/.</small>
              <input name="image_url" maxLength={500} defaultValue={item.image_url} /></label>
            <label className="check"><input type="checkbox" name="active" defaultChecked={item.active} /> Show it in the shop</label>
            <div className="row"><Submit>Save item</Submit></div>
          </ActionForm>
        </div>
      </main>
    </>
  );
}
