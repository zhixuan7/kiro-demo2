import { useState } from 'react';
import { closePoll } from '../api';
import { QrPanel } from '../components/QrPanel';
import { ResultBars } from '../components/ResultBars';
import { usePoll } from '../usePoll';

const KEY = 'startup-pulse:presenter-key';

export function PresenterPage() {
  const { poll, error, setPoll } = usePoll(2000);
  const [presenterKey, setPresenterKey] = useState(() => sessionStorage.getItem(KEY) ?? '');
  const [draft, setDraft] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [closeError, setCloseError] = useState<string | null>(null);
  const joinUrl = `${window.location.origin}/`;

  async function close() {
    setCloseError(null);
    try {
      setPoll(await closePoll(presenterKey));
      setConfirming(false);
    } catch (e) {
      setCloseError((e as Error).message);
      if ((e as { status?: number }).status === 403) { sessionStorage.removeItem(KEY); setPresenterKey(''); }
    }
  }

  if (!presenterKey) {
    return (
      <main className="page">
        <section className="card">
          <h1>Presenter access</h1>
          <form onSubmit={(e) => { e.preventDefault(); if (draft) { sessionStorage.setItem(KEY, draft); setPresenterKey(draft); } }}>
            <label htmlFor="key">Presenter key</label>
            <input id="key" type="password" value={draft} onChange={(e) => setDraft(e.target.value)} autoComplete="off" />
            {closeError && <p role="alert" className="error">{closeError}</p>}
            <button className="primary" type="submit">Continue</button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="stage">
      <section className="stage-left">
        <QrPanel url={joinUrl} />
      </section>
      <section className="stage-right">
        <header className="brand"><span className="logo" aria-hidden>●</span> Startup Pulse</header>
        {error && !poll && <p role="alert" className="error">{error}</p>}
        {poll && (
          <>
            <h1 className="stage-question">{poll.question}</h1>
            <div className="stats" aria-live="polite">
              <div className="stat"><span className="stat-num">{poll.participants}</span><span>participants</span></div>
              <div className="stat"><span className="stat-num">{poll.totalVotes}</span><span>votes</span></div>
              <div className={`pill ${poll.status}`}>{poll.status === 'open' ? 'Voting open' : 'Voting closed'}</div>
            </div>
            <ResultBars poll={poll} />
            {poll.status === 'open' && (
              <div className="actions">
                {!confirming ? (
                  <button className="secondary" onClick={() => setConfirming(true)}>Close voting</button>
                ) : (
                  <div role="alertdialog" aria-label="Confirm close voting" className="confirm-row">
                    <span>Close voting for everyone? This cannot be undone.</span>
                    <button className="primary" onClick={close}>Yes, close voting</button>
                    <button className="secondary" onClick={() => setConfirming(false)}>Cancel</button>
                  </div>
                )}
                {closeError && <p role="alert" className="error">{closeError}</p>}
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
