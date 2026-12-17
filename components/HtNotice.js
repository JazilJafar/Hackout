// The message shown after coming back from connecting Hackatime (?hackatime=...).
const MSG = {
  connected: ['good', 'Hackatime connected. Your projects load when you edit a project.'],
  cancelled: ['', 'Hackatime was not connected. You can connect it any time.'],
  expired: ['bad', 'That Hackatime link expired. Try again.'],
  failed: ['bad', 'Hackatime did not accept the connection. Try again.'],
  taken: ['bad', 'That Hackatime account is already connected to another HACKOUT account.'],
  off: ['bad', 'Hackatime is not set up on this site yet.'],
};

export default function HtNotice({ v }) {
  const m = MSG[v];
  if (!m) return null;
  return <div className={`notice${m[0] ? ` notice--${m[0]}` : ''}`} role="status">{m[1]}</div>;
}
