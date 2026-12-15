import type { PollView } from './types';

export const POLL_ID = 'startup-pulse';
const BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}/polls/${POLL_ID}${path}`, {
      ...init, headers: { 'content-type': 'application/json', ...init?.headers },
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Network error. Check your connection and try again.');
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body?.error?.code ?? 'ERROR', body?.error?.message ?? 'Request failed');
  return body as T;
}

export const getPoll = () => request<PollView>('');
export const join = (sessionId: string) =>
  request<{ ok: true }>('/participants', { method: 'POST', body: JSON.stringify({ sessionId }) });
export const castVote = (sessionId: string, optionId: string) =>
  request<{ ok: true; optionId: string }>('/votes', { method: 'POST', body: JSON.stringify({ sessionId, optionId }) });
export const getMyVote = (sessionId: string) => request<{ optionId: string }>(`/votes/${sessionId}`);
export const closePoll = (key: string) =>
  request<PollView>('/close', { method: 'POST', headers: { 'x-presenter-key': key } });
