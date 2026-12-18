'use client';

import { useState } from 'react';
import { Reps } from './Reps';

// Slide the hours, see the reps and which gear that covers. Uses the real shop prices.
export default function RepsCalc({ items, perHour }) {
  const [h, setH] = useState(8);
  const reps = h * perHour;
  return (
    <div className="calc">
      <div className="calc__in">
        <label className="calc__label" htmlFor="calc-h">
          <span><b>{h}</b> {h === 1 ? 'hour' : 'hours'} approved</span>
          <span className="calc__eq">=</span>
          <span className="calc__reps"><Reps n={reps} size={30} /></span>
        </label>
        <input id="calc-h" type="range" min="1" max="30" step="1" value={h}
          onChange={(e) => setH(Number(e.target.value))} aria-valuetext={`${h} hours, ${reps} reps`} />
      </div>
      {items.length > 0 && (
        <ul className="calc__items" aria-live="polite">
          {items.map((i) => {
            const ok = i.price <= reps;
            return (
              <li key={i.name} className={ok ? 'is-ok' : undefined}>
                <span>{i.name}</span>
                <span className="calc__price">{ok ? 'in reach' : `${i.price - reps} to go`}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
