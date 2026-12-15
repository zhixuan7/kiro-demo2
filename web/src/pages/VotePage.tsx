import { useEffect, useState } from 'react';
import { ApiError, castVote, getMyVote, join } from '../api';
import { getSessionId } from '../session';
import { usePoll } from '../usePoll';

export function VotePage() {
  const sessionId = getSessionId();
  const { poll, error: loadError } = usePoll(5000);
  const [myVote, setMyVote] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    join(sessionId).catch(() => undefined);
    getMyVote(sessionId).then((v) => setMyVote(v.optionId)).catch(() => undefined).finally(() => setChecked(true));
  }, [sessionId]);

  async function vote(optionId: string) {
    setBusy(true); setError(null);
    try {
      await castVote(sessionId, optionId);
      setMyVote(optionId);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'ALREADY_VOTED') {
        getMyVote(sessionId).then((v) => setMyVote(v.optionId)).catch(() => setMyVote(optionId));
      } else setError((e as Error).message);
    } finally { setBusy(false); }
  }

  const chosen = poll?.options.find((o) => o.id === myVote);
  const closed = poll?.status === 'closed';

  return (
    <main className="page">
      <header className="brand"><span className="logo" aria-hidden>●</span> Startup Pulse</header>
      <section className="card">
        {!poll || !checked ? (
          loadError ? <p role="alert" className="error">{loadError}</p> : <p className="muted">Loading…</p>
        ) : myVote ? (
          <div className="confirm" role="status">
            <div className="check" aria-hidden>✓</div>
            <h1>Thanks, your vote is in!</h1>
            <p>You chose <strong>{myVote}. {chosen?.label}</strong></p>
            {closed && <p className="muted">Voting is closed.</p>}
          </div>
        ) : (
          <>
            <h1>{poll.question}</h1>
            {closed ? <p role="status" className="notice">Voting is closed</p> : <p className="muted">Pick one. You can vote once.</p>}
            <div className="options">
              {poll.options.map((o) => (
                <button key={o.id} className="option" disabled={busy || closed} onClick={() => vote(o.id)}>
                  <span className="badge">{o.id}</span><span>{o.label}</span>
                </button>
              ))}
            </div>
            {error && <p role="alert" className="error">{error} Please try again.</p>}
          </>
        )}
      </section>
    </main>
  );
}
