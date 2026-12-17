'use client';

import { useEffect, useState } from 'react';

// The landing page's locker bank. One door open at a time; Esc closes it.
export default function Lockers({ lockers }) {
  const [open, setOpen] = useState(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || open === null) return;
      document.getElementById(`door-${open}`)?.focus();
      setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="bank" role="group" aria-label="Lockers">
      {lockers.map((l) => (
        <section key={l.id} className={`locker${open === l.id ? ' is-open' : ''}`}>
          <button id={`door-${l.id}`} className="door" type="button" aria-expanded={open === l.id} aria-controls={`in-${l.id}`}
            onClick={() => setOpen(open === l.id ? null : l.id)}>
            <span className="door__front">
              <span className="vents" />
              <span className="label">{l.label}</span>
              <span className="handle" />
              <span className="vents vents--low" />
            </span>
            <span className="door__back" />
          </button>
          <div className="inside" id={`in-${l.id}`}>
            <div className="note">{l.content}</div>
          </div>
        </section>
      ))}
    </div>
  );
}
