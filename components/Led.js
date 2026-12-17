// A red seven-segment display, like the interval timer on every gym wall.
// Unlit segments stay faintly visible, the way they do on a real timer.

const SEGS = {
  a: 'M3 1h10l-2 2H5z',
  b: 'M14 2v10l-2-1.5V4z',
  c: 'M14 14v10l-2-2v-6.5z',
  d: 'M3 25h10l-2-2H5z',
  e: 'M2 14v10l2-2v-6.5z',
  f: 'M2 2v10l2-1.5V4z',
  g: 'M3 13h10l-1.5 1.2h-7z',
};
const ON = {
  0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '',
};

function Digit({ ch, x }) {
  const lit = ON[ch] ?? '';
  return (
    <g transform={`translate(${x} 0)`}>
      {Object.entries(SEGS).map(([k, d]) => (
        <path key={k} d={d} className={lit.includes(k) ? 'led__on' : 'led__off'} />
      ))}
    </g>
  );
}

// value: a number or a short string of digits. width: how many digits to show (padded with unlit 8s).
export default function Led({ value, digits = 4, label }) {
  const s = String(value ?? '').slice(-digits).padStart(digits, ' ');
  return (
    <span className="led" role="img" aria-label={label || String(value)}>
      <svg viewBox={`0 0 ${digits * 18 - 2} 26`} aria-hidden="true">
        {[...s].map((ch, i) => <Digit key={i} ch={ch} x={i * 18} />)}
      </svg>
    </span>
  );
}
