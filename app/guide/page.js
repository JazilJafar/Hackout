import Header from '@/components/Header';
import { currentUser } from '@/lib/auth';
import { REPS_PER_HOUR } from '@/lib/db';
import { START_LABEL } from '@/lib/hackatime';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Guide | HACKOUT' };

const SLACK = 'https://hackclub.enterprise.slack.com/archives/C0CMYGR0AL9';

const STEPS = [
  ['Build', 'Anything about health, fitness or sports. Small is fine.'],
  ['Track', 'Turn on Hackatime in your editor. It counts your hours.'],
  ['Ship', 'Put it on GitHub with a README and a demo. Submit it here.'],
  ['Get gear', `Every approved hour is ${REPS_PER_HOUR} reps to spend in the shop.`],
];

const RULES = [
  'You are 13 to 18 and your Hack Club account is verified.',
  'The code is public on GitHub, with a README.',
  'There is a demo people can try: a site, a download or a video.',
  `Hackatime was on while you coded. Time since ${START_LABEL} counts.`,
  'It is your own work. We check the hours before anything is paid.',
];

export default async function Guide() {
  const user = await currentUser();
  return (
    <>
      <Header user={user} on="/guide" />
      <main className="page guide">
        <div className="head"><h1>Guide</h1></div>

        <ol className="gsteps">
          {STEPS.map(([name, what]) => <li key={name}><b>{name}</b><span>{what}</span></li>)}
        </ol>

        <section className="card gblock">
          <h2>Rules</h2>
          <ul>{RULES.map((r) => <li key={r}>{r}</li>)}</ul>
        </section>

        <section className="card gblock">
          <h2>Stuck?</h2>
          <p>Ask in <a href={SLACK} target="_blank" rel="noopener noreferrer">#hackout</a> on the Hack Club Slack. Real people answer.</p>
        </section>
      </main>
    </>
  );
}
