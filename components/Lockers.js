'use client';

import { useEffect, useState } from 'react';

// The landing page's four lockers. One door open at a time; Esc closes it.
export default function Lockers({ lockers }) {
  const [open, setOpen] = useState(null);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      document.getElementById(`door-${open}`)?.focus();
      setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="bank" role="group" aria-label="Lockers">
      {lockers.map((l) => {
        const isOpen = open === l.id;
        return (
          <section key={l.id} className={`locker${isOpen ? ' is-open' : ''}`}>
            <div className="inside" id={`in-${l.id}`}>
              <div className="inside__scroll">{l.content}</div>
            </div>
            <button id={`door-${l.id}`} className="door" type="button" aria-expanded={isOpen} aria-controls={`in-${l.id}`}
              onClick={() => setOpen(isOpen ? null : l.id)}>
              <span className="door__front">
                <span className="door__label">{l.label}</span>
                <span className="door__handle" aria-hidden="true" />
              </span>
              <span className="door__back" />
            </button>
          </section>
        );
      })}
    </div>
  );
}
