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
    <div className="lockers">
      <div className="bank" role="group" aria-label="Lockers">
        {lockers.map((l, i) => {
          const isOpen = open === l.id;
          return (
            <section key={l.id} className={`locker${isOpen ? ' is-open' : ''}`}>
              <div className="inside" id={`in-${l.id}`} aria-hidden={!isOpen}>
                <div className="inside__scroll">{l.content}</div>
              </div>
              <button id={`door-${l.id}`} className="door" type="button" aria-expanded={isOpen} aria-controls={`in-${l.id}`}
                onClick={() => setOpen(isOpen ? null : l.id)}>
                <span className="door__front">
                  <span className="door__no">{String(i + 1).padStart(2, '0')}</span>
                  <span className="door__vents" />
                  <span className="door__card">{l.label}</span>
                  <span className="door__latch" />
                  <span className="door__vents door__vents--low" />
                </span>
                <span className="door__back" />
              </button>
            </section>
          );
        })}
      </div>
      <div className="bench" aria-hidden="true">
        <img className="bench__dino" src="/assets/orpheus/MohammedMMC_Strong_Dino.png" alt="" width="140" height="140" />
        <span className="bench__seat" /><span className="bench__leg" /><span className="bench__leg bench__leg--r" />
      </div>
    </div>
  );
}
