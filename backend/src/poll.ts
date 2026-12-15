export interface PollOption { id: string; label: string }
export interface PollDefinition { id: string; question: string; options: PollOption[] }

export const POLL: PollDefinition = {
  id: 'startup-pulse',
  question: 'Which experiment would you run first?',
  options: [
    { id: 'A', label: 'Display estimated delivery dates at checkout' },
    { id: 'B', label: 'Send automated order tracking emails' },
    { id: 'C', label: 'Introduce an AI customer service assistant' },
  ],
};

export type PollStatus = 'open' | 'closed';

export interface PollSummary {
  status: PollStatus;
  counts: Record<string, number>;
  participants: number;
}
