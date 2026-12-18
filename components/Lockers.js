'use client';

import { useEffect, useRef, useState } from 'react';

// The landing page's four lockers. One door open at a time; Esc closes it.
// A door that's shutting keeps an "is-closing" class long enough to swing shut and rattle.
export default function Lockers({ lockers }) {
  const [open, setOpen] = useState(null);
  const [closing, setClosing] = useState(null);
  const timer = useRef(null);

  const shut = (id) => {
    clearTimeout(timer.current);
    setClosing(id);
    timer.current = setTimeout(() => setClosing(null), 750);
  };

  const toggle = (id) => {
    if (open === id) { shut(id); setOpen(null); return; }
    if (open !== null) shut(open);
    setOpen(id);
  };

  useEffect(() => {
    if (open === null) return;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      document.getElementById(`door-${open}`)?.focus();
      shut(open);
      setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className="bank" role="group" aria-label="Lockers">
      {lockers.map((l) => {
        const isOpen = open === l.id;
        return (
          <section key={l.id} className={`locker${isOpen ? ' is-open' : ''}${closing === l.id ? ' is-closing' : ''}`}>
            <div className="inside" id={`in-${l.id}`}>
              <div className="inside__scroll">{l.content}</div>
            </div>
            <button id={`door-${l.id}`} className="door" type="button" aria-expanded={isOpen} aria-controls={`in-${l.id}`}
              onClick={() => toggle(l.id)}>
              <span className="door__front">
                <span className="door__label">{l.label}</span>
                <span className="door__handle" aria-hidden="true" />
              </span>
              <span className="door__edge" aria-hidden="true" />
              <span className="door__back" />
            </button>
          </section>
        );
      })}
    </div>
  );
}
