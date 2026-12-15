import { POLL, type PollSummary } from './poll';
import type { PollRepository, VoteResult } from './repository';

export class MemoryPollRepository implements PollRepository {
  private status: 'open' | 'closed' = 'open';
  private votes = new Map<string, string>();
  private participants = new Set<string>();

  async getSummary(): Promise<PollSummary> {
    const counts: Record<string, number> = {};
    for (const o of POLL.options) counts[o.id] = 0;
    for (const opt of this.votes.values()) counts[opt] += 1;
    return { status: this.status, counts, participants: this.participants.size };
  }
  async join(_p: string, sessionId: string) { this.participants.add(sessionId); }
  async vote(_p: string, sessionId: string, optionId: string): Promise<VoteResult> {
    if (this.votes.has(sessionId)) return 'already_voted';
    if (this.status === 'closed') return 'closed';
    this.votes.set(sessionId, optionId);
    return 'ok';
  }
  async getVote(_p: string, sessionId: string) { return this.votes.get(sessionId) ?? null; }
  async close() { this.status = 'closed'; }
}
