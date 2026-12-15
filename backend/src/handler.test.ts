import { describe, expect, it, beforeEach } from 'vitest';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { createHandler } from './handler';
import { MemoryPollRepository } from './memoryRepository';

const SID = 'session-0001';
const call = (h: ReturnType<typeof createHandler>, method: string, path: string, body?: unknown, headers: Record<string, string> = {}) =>
  h({
    rawPath: path, headers, body: body === undefined ? undefined : JSON.stringify(body),
    requestContext: { http: { method } },
  } as unknown as APIGatewayProxyEventV2) as Promise<{ statusCode: number; body: string }>;
const parse = (r: { body: string }) => JSON.parse(r.body);

let h: ReturnType<typeof createHandler>;
beforeEach(() => { h = createHandler(new MemoryPollRepository(), { presenterKey: 'secret', allowedOrigin: '*' }); });

describe('GET /polls/startup-pulse', () => {
  it('returns the poll with zero counts', async () => {
    const r = await call(h, 'GET', '/polls/startup-pulse');
    expect(r.statusCode).toBe(200);
    const b = parse(r);
    expect(b.question).toBe('Which experiment would you run first?');
    expect(b.options.map((o: { id: string }) => o.id)).toEqual(['A', 'B', 'C']);
    expect(b).toMatchObject({ status: 'open', totalVotes: 0, participants: 0 });
  });
  it('404s for unknown poll', async () => {
    expect((await call(h, 'GET', '/polls/other')).statusCode).toBe(404);
  });
});

describe('participants', () => {
  it('counts a session once', async () => {
    await call(h, 'POST', '/polls/startup-pulse/participants', { sessionId: SID });
    await call(h, 'POST', '/polls/startup-pulse/participants', { sessionId: SID });
    await call(h, 'POST', '/polls/startup-pulse/participants', { sessionId: 'session-0002' });
    expect(parse(await call(h, 'GET', '/polls/startup-pulse')).participants).toBe(2);
  });
  it('rejects invalid session ids', async () => {
    expect((await call(h, 'POST', '/polls/startup-pulse/participants', { sessionId: 'x' })).statusCode).toBe(400);
  });
});

describe('votes', () => {
  it('records a vote and updates totals', async () => {
    const r = await call(h, 'POST', '/polls/startup-pulse/votes', { sessionId: SID, optionId: 'B' });
    expect(r.statusCode).toBe(200);
    const b = parse(await call(h, 'GET', '/polls/startup-pulse'));
    expect(b.totalVotes).toBe(1);
    expect(b.options.find((o: { id: string }) => o.id === 'B').votes).toBe(1);
  });
  it('rejects a second vote from the same session', async () => {
    await call(h, 'POST', '/polls/startup-pulse/votes', { sessionId: SID, optionId: 'B' });
    const r = await call(h, 'POST', '/polls/startup-pulse/votes', { sessionId: SID, optionId: 'C' });
    expect(r.statusCode).toBe(409);
    expect(parse(r).error.code).toBe('ALREADY_VOTED');
    expect(parse(await call(h, 'GET', '/polls/startup-pulse')).totalVotes).toBe(1);
  });
  it('rejects invalid option and malformed body', async () => {
    expect((await call(h, 'POST', '/polls/startup-pulse/votes', { sessionId: SID, optionId: 'Z' })).statusCode).toBe(400);
    const bad = await h({ rawPath: '/polls/startup-pulse/votes', headers: {}, body: '{nope', requestContext: { http: { method: 'POST' } } } as unknown as APIGatewayProxyEventV2);
    expect((bad as { statusCode: number }).statusCode).toBe(400);
  });
  it('returns the stored vote for a session', async () => {
    expect((await call(h, 'GET', `/polls/startup-pulse/votes/${SID}`)).statusCode).toBe(404);
    await call(h, 'POST', '/polls/startup-pulse/votes', { sessionId: SID, optionId: 'A' });
    expect(parse(await call(h, 'GET', `/polls/startup-pulse/votes/${SID}`))).toEqual({ optionId: 'A' });
  });
});

describe('close', () => {
  it('rejects a missing or wrong key', async () => {
    expect((await call(h, 'POST', '/polls/startup-pulse/close')).statusCode).toBe(403);
    expect((await call(h, 'POST', '/polls/startup-pulse/close', undefined, { 'x-presenter-key': 'nope' })).statusCode).toBe(403);
    expect(parse(await call(h, 'GET', '/polls/startup-pulse')).status).toBe('open');
  });
  it('closes with the key, preserves results, and blocks new votes', async () => {
    await call(h, 'POST', '/polls/startup-pulse/votes', { sessionId: SID, optionId: 'A' });
    const r = await call(h, 'POST', '/polls/startup-pulse/close', undefined, { 'x-presenter-key': 'secret' });
    expect(r.statusCode).toBe(200);
    expect(parse(r)).toMatchObject({ status: 'closed', totalVotes: 1 });
    const v = await call(h, 'POST', '/polls/startup-pulse/votes', { sessionId: 'session-0002', optionId: 'A' });
    expect(v.statusCode).toBe(409);
    expect(parse(v).error.code).toBe('POLL_CLOSED');
  });
  it('rejects every key when none is configured', async () => {
    const h2 = createHandler(new MemoryPollRepository(), { presenterKey: '', allowedOrigin: '*' });
    expect((await call(h2, 'POST', '/polls/startup-pulse/close', undefined, { 'x-presenter-key': '' })).statusCode).toBe(403);
  });
});

it('answers CORS preflight', async () => {
  expect((await call(h, 'OPTIONS', '/polls/startup-pulse/votes')).statusCode).toBe(204);
});
