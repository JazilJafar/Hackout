import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page" style={{ textAlign: 'center' }}>
      <div className="head" style={{ justifyContent: 'center' }}><h1>Wrong locker</h1></div>
      <p className="muted">This page doesn't exist.</p>
      <Link className="btn" href="/">Back to HACKOUT</Link>
    </main>
  );
}
