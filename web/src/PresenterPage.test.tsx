import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PresenterPage } from './pages/PresenterPage';
import type { PollView } from './types';

const poll = (over: Partial<PollView> = {}): PollView => ({
  id: 'startup-pulse', question: 'Which experiment would you run first?', status: 'open',
  options: [
    { id: 'A', label: 'Display estimated delivery dates at checkout', votes: 6 },
    { id: 'B', label: 'Send automated order tracking emails', votes: 3 },
    { id: 'C', label: 'Introduce an AI customer service assistant', votes: 1 },
  ], totalVotes: 10, participants: 14, ...over,
});
const res = (status: number, body: unknown) => Promise.resolve(new Response(JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe('PresenterPage', () => {
  it('asks for the presenter key once, then remembers it for the session', async () => {
    vi.stubGlobal('fetch', vi.fn(() => res(200, poll())));
    const { unmount } = render(<PresenterPage />);
    await userEvent.type(screen.getByLabelText('Presenter key'), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Which experiment would you run first?')).toBeInTheDocument();
    unmount();
    render(<PresenterPage />);
    expect(await screen.findByText('Which experiment would you run first?')).toBeInTheDocument();
  });

  describe('with a key', () => {
    it('shows QR, totals and bars sized by vote share', async () => {
      sessionStorage.setItem('startup-pulse:presenter-key', 'secret');
      vi.stubGlobal('fetch', vi.fn(() => res(200, poll())));
      render(<PresenterPage />);
      expect(await screen.findByTestId('qr')).toBeInTheDocument();
      expect(screen.getByText('participants').previousElementSibling).toHaveTextContent('14');
      expect(screen.getByText('Voting open')).toBeInTheDocument();
      expect(screen.getByTestId('bar-A')).toHaveStyle({ width: '60%' });
      expect(screen.getByTestId('bar-B')).toHaveStyle({ width: '30%' });
      expect(screen.getByTestId('bar-C')).toHaveStyle({ width: '10%' });
      expect(screen.getAllByRole('progressbar')).toHaveLength(3);
    });

    it('shows empty bars with no votes', async () => {
      sessionStorage.setItem('startup-pulse:presenter-key', 'secret');
      vi.stubGlobal('fetch', vi.fn(() => res(200, poll({ totalVotes: 0, options: poll().options.map((o) => ({ ...o, votes: 0 })) }))));
      render(<PresenterPage />);
      expect(await screen.findByTestId('bar-A')).toHaveStyle({ width: '0%' });
    });

    it('requires confirmation, sends the key, and shows closed state', async () => {
      sessionStorage.setItem('startup-pulse:presenter-key', 'secret');
      const f = vi.fn((url: string, init?: RequestInit) =>
        init?.method === 'POST' ? res(200, poll({ status: 'closed' })) : res(200, poll()));
      vi.stubGlobal('fetch', f);
      render(<PresenterPage />);
      await userEvent.click(await screen.findByRole('button', { name: 'Close voting' }));
      expect(f.mock.calls.some(([, i]) => i?.method === 'POST')).toBe(false);
      await userEvent.click(screen.getByRole('button', { name: 'Yes, close voting' }));
      expect(await screen.findByText('Voting closed')).toBeInTheDocument();
      const post = f.mock.calls.find(([, i]) => i?.method === 'POST')!;
      expect((post[1]!.headers as Record<string, string>)['x-presenter-key']).toBe('secret');
      expect(screen.queryByRole('button', { name: 'Close voting' })).not.toBeInTheDocument();
    });

    it('asks for the key again when the server rejects it', async () => {
      sessionStorage.setItem('startup-pulse:presenter-key', 'wrong');
      vi.stubGlobal('fetch', vi.fn((_u: string, init?: RequestInit) =>
        init?.method === 'POST' ? res(403, { error: { code: 'FORBIDDEN', message: 'Invalid presenter key' } }) : res(200, poll())));
      render(<PresenterPage />);
      await userEvent.click(await screen.findByRole('button', { name: 'Close voting' }));
      await userEvent.click(screen.getByRole('button', { name: 'Yes, close voting' }));
      await waitFor(() => expect(screen.getByLabelText('Presenter key')).toBeInTheDocument());
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid presenter key');
    });
  });
});
