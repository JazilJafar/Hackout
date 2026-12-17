'use client';

import { createContext, useContext, useActionState, startTransition } from 'react';

const Pending = createContext(false);

// A form that runs a server action and shows the message it returns.
// It submits by hand so React doesn't clear what someone typed when the save fails.
export function ActionForm({ action, children, className }) {
  const [state, run, pending] = useActionState(action, null);
  const onSubmit = (e) => {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget, e.nativeEvent.submitter);
    startTransition(() => run(fd));
  };
  return (
    <form onSubmit={onSubmit} className={className} aria-busy={pending}>
      <Pending.Provider value={pending}>{children}</Pending.Provider>
      {state?.error && <p className="msg msg--bad" role="alert">{state.error}</p>}
      {state?.ok && <p className="msg msg--good" role="status">{state.ok}</p>}
    </form>
  );
}

export function Submit({ children, className = 'btn', name, value }) {
  const pending = useContext(Pending);
  return (
    <button className={className} type="submit" name={name} value={value} disabled={pending}>
      {children}
    </button>
  );
}
