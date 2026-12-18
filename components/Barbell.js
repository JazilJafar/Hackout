// Project progress as a barbell: plates go on as it moves from draft to approved.
const LOAD = { draft: 0, changes: 1, submitted: 1, fraud_check: 2, final_check: 2, approved: 3, rejected: 0 };
const SIZES = [16, 12, 9]; // heaviest plate sits closest to the middle

export default function Barbell({ status }) {
  const n = LOAD[status] ?? 0;
  const plates = SIZES.slice(0, n);
  const side = (dir) => plates.map((h, i) => {
    const x = dir < 0 ? 30 - (i + 1) * 6 : 70 + i * 6;
    return <rect key={`${dir}${i}`} x={x} y={14 - h} width="5" height={h * 2} rx="1.2" />;
  });
  return (
    <svg className={`barbell barbell--${status}`} viewBox="0 0 100 28" aria-hidden="true">
      <path className="barbell__bar" d="M4 14h92" />
      <path className="barbell__collar" d="M30 8v12M70 8v12" />
      {side(-1)}{side(1)}
    </svg>
  );
}
