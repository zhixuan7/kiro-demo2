export interface PollOptionView { id: string; label: string; votes: number }
export interface PollView {
  id: string; question: string; status: 'open' | 'closed';
  options: PollOptionView[]; totalVotes: number; participants: number;
}
