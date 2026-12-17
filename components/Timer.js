import Led from './Led';

// The wall-mounted interval timer that shows your reps.
export default function Timer({ value, label = 'reps', size }) {
  return (
    <span className={`timer${size ? ` timer--${size}` : ''}`}>
      <Led value={value} digits={size === 'big' ? 4 : 4} label={`${value} ${label}`} />
      <span className="timer__label" aria-hidden="true">{label}</span>
    </span>
  );
}
