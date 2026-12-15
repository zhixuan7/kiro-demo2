import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VotePage } from './pages/VotePage';
import type { PollView } from './types';

const poll = (over: Partial<PollView> = {}): PollView => ({
  id: 'startup-pulse', question: 'Which experiment would you run first?', status: 'open',
  options: [
    { id: 'A', label: 'Display estimated delivery dates at checkout', votes: 0 },
    { id: 'B', label: 'Send automated order tracking emails', votes: 0 },
    { id: 'C', label: 'Introduce an AI customer service assistant', votes: 0 },
  ], totalVotes: 0, participants: 0, ...over,
});
const res = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

function mockApi(opts: { poll?: PollView; myVote?: string | null; voteResponse?: () => Promise<Response> } = {}) {
  const fetchMock = vi.fn((url: string, init?: RequestInit) => {
    if (url.endsWith('/participants')) return res(200, { ok: true });
    if (url.includes('/votes/')) return opts.myVote ? res(200, { optionId: opts.myVote }) : res(404, { error: { code: 'NO_VOTE', message: 'none' } });
    if (url.endsWith('/votes') && init?.method === 'POST') return (opts.voteResponse ?? (() => res(200, { ok: true, optionId: 'B' })))();
    return res(200, opts.poll ?? poll());
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => vi.stubGlobal('crypto', { randomUUID: () => 'test-session-uuid-1234' }));
afterEach(() => vi.unstubAllGlobals());

describe('VotePage', () => {
  it('shows the question and options, and registers the participant', async () => {
    const f = mockApi();
    render(<VotePage />);
    expect(await screen.findByText('Which experiment would you run first?')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(3);
    expect(f.mock.calls.some(([u]) => String(u).endsWith('/participants'))).toBe(true);
  });

  it('confirms after voting and hides the options', async () => {
    mockApi();
    render(<VotePage />);
    await userEvent.click(await screen.findByRole('button', { name: /order tracking emails/ }));
    expect(await screen.findByText('Thanks, your vote is in!')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('shows the confirmation on reload when the session already voted', async () => {
    mockApi({ myVote: 'C' });
    render(<VotePage />);
    expect(await screen.findByText('Thanks, your vote is in!')).toBeInTheDocument();
    expect(screen.getByText(/Introduce an AI customer service assistant/)).toBeInTheDocument();
  });

  it('disables voting when the poll is closed', async () => {
    mockApi({ poll: poll({ status: 'closed' }) });
    render(<VotePage />);
    expect(await screen.findByText('Voting is closed')).toBeInTheDocument();
    screen.getAllByRole('button').forEach((b) => expect(b).toBeDisabled());
  });

  it('shows an error and lets the user retry', async () => {
    let n = 0;
    mockApi({ voteResponse: () => (n++ === 0 ? res(500, { error: { code: 'INTERNAL', message: 'Something went wrong' } }) : res(200, { ok: true })) });
    render(<VotePage />);
    await userEvent.click(await screen.findByRole('button', { name: /delivery dates/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    await userEvent.click(screen.getByRole('button', { name: /delivery dates/ }));
    await waitFor(() => expect(screen.getByText('Thanks, your vote is in!')).toBeInTheDocument());
  });
});
