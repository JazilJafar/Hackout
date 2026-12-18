'use client';

import { useEffect, useRef, useState } from 'react';

const SLACK = 'https://hackclub.enterprise.slack.com/archives/C0CMYGR0AL9';
const KEY = 'hackout-coach';

// Orpheus walks you through HACKOUT in a little chat. Optional: say no, close it,
// or open it again later from the dino button. Each step is what Orpheus says,
// then the replies you can tap. A reply with `say` gets an extra answer first.
const SCRIPT = [
  { me: ['hey! i\'m orpheus.', 'first time here? want a quick tour? it takes like a minute.'],
    you: [{ t: 'sure' }, { t: 'nah, i\'m good', stop: true }] },
  { me: ['ok so. you build something about health, fitness or sports.', 'a game, an app, a site, a gadget. tiny is totally fine.'],
    you: [{ t: 'like what?', say: ['a workout timer. a step counter for you and your friends. a scoreboard for pickup games.', 'honestly, whatever you\'d actually use.'] }, { t: 'got it' }] },
  { me: ['before you start coding, turn on hackatime in your editor.', 'it counts your hours for you.'],
    you: [{ t: 'what\'s hackatime?', say: ['a small plugin from hack club. it sees how long you code.', 'that\'s how we know the hours are real. connect it from your locker.'] }, { t: 'done that' }] },
  { me: ['when it works, put the code on github with a readme.', 'add a demo people can try: a link, a download or a video. then hit submit.'],
    you: [{ t: 'then what?' }] },
  { me: ['a reviewer tries it. then we double check your hours.', `every approved hour = 10 reps.`],
    you: [{ t: 'what are reps for?' }] },
  { me: ['the shop! real gym gear, mailed to you.', 'grip trainer, jump rope, dumbbells, that kind of stuff.'],
    you: [{ t: 'nice' }] },
  { me: ['that\'s it really.', 'stuck on anything? ask in #hackout on slack. people there are nice.'],
    you: [{ t: 'let\'s go', stop: true, end: true }] },
];

export default function Coach() {
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState([]); // [{ who: 'me' | 'you', t }]
  const [step, setStep] = useState(0);
  const [typing, setTyping] = useState(false);
  const box = useRef(null);
  const timers = useRef([]);

  // Say hi once, on the first visit. After that it waits to be asked.
  useEffect(() => {
    let seen = null;
    try { seen = localStorage.getItem(KEY); } catch { /* private mode */ }
    if (!seen) start();
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [log, typing]);

  const remember = (v) => { try { localStorage.setItem(KEY, v); } catch { /* fine */ } };

  // Orpheus "types" each line, one after another.
  function speak(lines, then) {
    const fast = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTyping(true);
    lines.forEach((t, i) => {
      timers.current.push(setTimeout(() => {
        setLog((l) => [...l, { who: 'me', t }]);
        if (i === lines.length - 1) { setTyping(false); then?.(); }
      }, fast ? 0 : 550 + i * 750));
    });
  }

  function start() {
    timers.current.forEach(clearTimeout);
    setLog([]); setStep(0); setOpen(true);
    speak(SCRIPT[0].me);
  }

  function close(v = 'closed') {
    timers.current.forEach(clearTimeout);
    setTyping(false); setOpen(false); remember(v);
  }

  function reply(r) {
    setLog((l) => [...l, { who: 'you', t: r.t }]);
    if (r.say) return speak(r.say, () => next(true));
    if (r.stop) {
      return speak(r.end ? ['go build something cool. i\'ll be down here if you need me.'] : ['no worries! tap me down here if you change your mind.'],
        () => timers.current.push(setTimeout(() => close(r.end ? 'done' : 'no'), 1600)));
    }
    next();
  }

  function next() {
    const n = step + 1;
    setStep(n);
    speak(SCRIPT[n].me);
  }

  const options = !typing && log.length && log[log.length - 1].who === 'me' ? SCRIPT[step]?.you : null;

  return (
    <div className={`coach${open ? ' is-open' : ''}`}>
      {open && (
        <section className="coach__chat" aria-label="Tour with Orpheus" aria-live="polite">
          <header className="coach__top">
            <b><img src="/assets/orpheus/MohammedMMC_Strong_Dino.png" alt="" width="30" height="30" />Orpheus</b>
            <button type="button" className="coach__x" onClick={() => close('closed')} aria-label="Close the tour">✕</button>
          </header>
          <div className="coach__log" ref={box}>
            {log.map((m, i) => <p key={i} className={`coach__msg coach__msg--${m.who}`}>{m.t}</p>)}
            {typing && <p className="coach__msg coach__msg--me coach__dots" aria-label="Orpheus is typing"><i /><i /><i /></p>}
          </div>
          {options && (
            <div className="coach__you">
              {options.map((r) => <button key={r.t} type="button" onClick={() => reply(r)}>{r.t}</button>)}
              {step > 0 && !options.some((r) => r.stop) && <button type="button" className="coach__skip" onClick={() => reply({ t: 'skip the tour', stop: true })}>skip</button>}
            </div>
          )}
          {step === SCRIPT.length - 1 && !typing && (
            <a className="coach__link" href={SLACK} target="_blank" rel="noopener noreferrer">#hackout on Slack</a>
          )}
        </section>
      )}
      <button type="button" className="coach__dino" onClick={() => (open ? close('closed') : start())}
        aria-label={open ? 'Close the tour' : 'Ask Orpheus how HACKOUT works'} aria-expanded={open}>
        <img src="/assets/orpheus/MohammedMMC_Strong_Dino.png" alt="" width="88" height="88" />
        {!open && <span className="coach__hint">how does this work?</span>}
      </button>
    </div>
  );
}
