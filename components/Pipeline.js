import { ago } from '@/lib/util';

// The three review steps. Builders see where their project is; staff also see who did each step.
const STEPS = [
  ['First review', 'A reviewer tries your project.'],
  ['Fraud check', 'We check the hours are real.'],
  ['Final check & payout', 'Reps land in your wallet.'],
];
const AT = { submitted: 0, fraud_check: 1, final_check: 2, approved: 3 };

export default function Pipeline({ p, staff = false }) {
  const at = AT[p.status];
  if (at === undefined) return null;
  const who = [
    p.reviewer && [p.reviewer, p.reviewed_at],
    p.fraud_reviewer && [p.fraud_reviewer, p.fraud_at],
    p.final_reviewer && [p.final_reviewer, p.final_at],
  ];
  return (
    <ol className="pipe" aria-label="Review steps">
      {STEPS.map(([name, hint], i) => {
        const state = i < at ? 'done' : i === at ? 'now' : 'next';
        return (
          <li key={name} className={`pipe__step pipe__step--${state}`} aria-current={state === 'now' ? 'step' : undefined}>
            <span className="pipe__no">{state === 'done' ? '✓' : i + 1}</span>
            <span className="pipe__text">
              <b>{name}</b>
              <small>{staff && who[i] && state === 'done' ? `${who[i][0]}, ${ago(who[i][1])}` : hint}</small>
            </span>
          </li>
        );
      })}
    </ol>
  );
}
