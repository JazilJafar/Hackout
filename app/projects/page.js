import Header from '@/components/Header';
import { ProjectCards } from '@/components/Cards';
import { requireUser } from '@/lib/auth';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Projects | HACKOUT' };

export default async function Projects() {
  const user = await requireUser();
  const sql = await db();
  const projects = await sql`select * from projects where user_id=${user.id} order by updated_at desc`;
  return (
    <>
      <Header user={user} on="/projects" />
      <main className="page">
        <div className="head"><h1>Projects</h1></div>
        <ProjectCards projects={projects} canCreate={!user.banned} />
      </main>
    </>
  );
}
