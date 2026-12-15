import type { PollView } from '../types';
import { useAnimatedNumber } from '../useAnimatedNumber';

function Bar({ id, label, votes, total }: { id: string; label: string; votes: number; total: number }) {
  const pct = total === 0 ? 0 : Math.round((votes / total) * 100);
  const shownVotes = useAnimatedNumber(votes);
  const shownPct = useAnimatedNumber(pct);
  return (
    <li className="bar-row">
      <div className="bar-head">
        <span className="bar-label"><span className="badge">{id}</span>{label}</span>
        <span className="bar-figures"><strong>{shownPct}%</strong> · {shownVotes} {shownVotes === 1 ? 'vote' : 'votes'}</span>
      </div>
      <div className="bar-track" role="progressbar" aria-label={`Option ${id}: ${label}`}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <div className="bar-fill" data-testid={`bar-${id}`} style={{ width: `${pct}%` }} />
      </div>
    </li>
  );
}

export function ResultBars({ poll }: { poll: PollView }) {
  return (
    <ul className="bars">
      {poll.options.map((o) => <Bar key={o.id} id={o.id} label={o.label} votes={o.votes} total={poll.totalVotes} />)}
    </ul>
  );
}
