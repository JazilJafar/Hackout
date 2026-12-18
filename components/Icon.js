// Small one-colour icons for the sidebar and step cards. Drawn on a 24px grid.
const P = {
  locker: 'M6 3h12v18H6zM12 3v18M9 8h1M14 8h1M9 11h1M14 11h1',
  shop: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 20h.01M17 20h.01',
  review: 'M9 11l2 2 4-4M5 4h14v16H5z',
  fraud: 'M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM12 9v4M12 16h.01',
  payout: 'M4 7h16v10H4zM12 10a2 2 0 100 4 2 2 0 000-4zM7 10v4M17 10v4',
  ship: 'M3 7h11v9H3zM14 10h4l3 3v3h-7M7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM17 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z',
  items: 'M4 8l8-4 8 4-8 4zM4 8v8l8 4 8-4V8M12 12v8',
  out: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12l5 5 9-10',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  clock: 'M12 3a9 9 0 110 18 9 9 0 010-18zM12 7v5l3 2',
  code: 'M9 8l-4 4 4 4M15 8l4 4-4 4',
  play: 'M7 4l12 8-12 8z',
  pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  book: 'M5 4h6a2 2 0 012 2v14a2 2 0 00-2-2H5zM19 4h-6a2 2 0 00-2 2v14a2 2 0 012-2h6z',
  box: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8',
  id: 'M3 6h18v12H3zM8 11a2 2 0 100-4 2 2 0 000 4zM5 16c.5-2 1.7-3 3-3s2.5 1 3 3M14 10h4M14 13h3',
};

export default function Icon({ name, size = 22 }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || P.locker} />
    </svg>
  );
}
