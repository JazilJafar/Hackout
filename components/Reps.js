// The reps icon: a small hand-sketched dumbbell, in the same ink line as the Orpheus drawings.
export function Dumbbell({ size = 22 }) {
  return (
    <svg className="dumbbell" width={size} height={Math.round(size * 0.62)} viewBox="0 0 34 21" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10.6 10.7c4.2-.5 8.6-.4 12.9.1" />
      <path d="M7.2 3.1c1-.3 2.2-.2 3 .3.4 4.6.4 9.6-.1 14.3-.9.5-2.2.6-3.1.1-.5-4.9-.4-9.8.2-14.7z" />
      <path d="M26.7 3.3c.9-.4 2.1-.4 3 .1.6 4.7.5 9.5 0 14.3-.8.5-2.1.6-3 .1-.6-4.8-.6-9.7 0-14.5z" />
      <path d="M4.4 6.4c-.4 2.9-.3 5.7.1 8.4" />
      <path d="M32.6 6.6c.4 2.7.4 5.4 0 8.1" />
      <path d="M1.6 10.4h1.9M32.7 10.6h-.1" />
    </svg>
  );
}

export function Reps({ n, size }) {
  return (
    <span className="reps">
      <Dumbbell size={size} />
      <span>{Number(n || 0).toLocaleString('en-US')}</span>
      <span className="sr">reps</span>
    </span>
  );
}
