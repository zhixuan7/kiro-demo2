import { timingSafeEqual } from 'node:crypto';
import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { POLL } from './poll';
import type { PollRepository } from './repository';

export interface HandlerConfig { presenterKey: string; allowedOrigin: string }

const SESSION_RE = /^[A-Za-z0-9-]{8,64}$/;

export function createHandler(repo: PollRepository, config: HandlerConfig) {
  const headers = {
    'content-type': 'application/json',
    'access-control-allow-origin': config.allowedOrigin,
    'access-control-allow-headers': 'content-type,x-presenter-key',
    'access-control-allow-methods': 'GET,POST,OPTIONS',
  };
  const json = (statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 =>
    ({ statusCode, headers, body: JSON.stringify(body) });
  const fail = (statusCode: number, code: string, message: string) =>
    json(statusCode, { error: { code, message } });

  async function pollView(pollId: string) {
    const s = await repo.getSummary(pollId);
    const options = POLL.options.map((o) => ({ ...o, votes: s.counts[o.id] ?? 0 }));
    return {
      id: POLL.id, question: POLL.question, status: s.status, options,
      totalVotes: options.reduce((n, o) => n + o.votes, 0), participants: s.participants,
    };
  }

  function keyValid(provided: string | undefined): boolean {
    if (!provided || !config.presenterKey) return false;
    const a = Buffer.from(provided), b = Buffer.from(config.presenterKey);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  function parseBody(event: APIGatewayProxyEventV2): Record<string, unknown> | null {
    try {
      const raw = event.isBase64Encoded && event.body
        ? Buffer.from(event.body, 'base64').toString() : event.body;
      const v = JSON.parse(raw ?? '');
      return v && typeof v === 'object' ? v : null;
    } catch { return null; }
  }

  return async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> => {
    try {
      const method = event.requestContext.http.method;
      if (method === 'OPTIONS') return { statusCode: 204, headers };
      const parts = event.rawPath.split('/').filter(Boolean);
      if (parts[0] !== 'polls' || !parts[1]) return fail(404, 'NOT_FOUND', 'Not found');
      const pollId = parts[1];
      if (pollId !== POLL.id) return fail(404, 'POLL_NOT_FOUND', 'Poll not found');
      const [, , resource, extra] = parts;

      if (method === 'GET' && !resource) return json(200, await pollView(pollId));

      if (method === 'GET' && resource === 'votes' && extra) {
        if (!SESSION_RE.test(extra)) return fail(400, 'INVALID_SESSION', 'Invalid session id');
        const optionId = await repo.getVote(pollId, extra);
        return optionId ? json(200, { optionId }) : fail(404, 'NO_VOTE', 'No vote for session');
      }

      if (method === 'POST' && resource === 'participants') {
        const body = parseBody(event);
        if (!body || typeof body.sessionId !== 'string' || !SESSION_RE.test(body.sessionId))
          return fail(400, 'INVALID_SESSION', 'Invalid session id');
        await repo.join(pollId, body.sessionId);
        return json(200, { ok: true });
      }

      if (method === 'POST' && resource === 'votes') {
        const body = parseBody(event);
        if (!body || typeof body.sessionId !== 'string' || !SESSION_RE.test(body.sessionId))
          return fail(400, 'INVALID_SESSION', 'Invalid session id');
        if (typeof body.optionId !== 'string' || !POLL.options.some((o) => o.id === body.optionId))
          return fail(400, 'INVALID_OPTION', 'Invalid option');
        const result = await repo.vote(pollId, body.sessionId, body.optionId);
        if (result === 'already_voted') return fail(409, 'ALREADY_VOTED', 'You have already voted');
        if (result === 'closed') return fail(409, 'POLL_CLOSED', 'Voting is closed');
        return json(200, { ok: true, optionId: body.optionId });
      }

      if (method === 'POST' && resource === 'close') {
        const provided = event.headers?.['x-presenter-key'];
        if (!keyValid(provided)) return fail(403, 'FORBIDDEN', 'Invalid presenter key');
        await repo.close(pollId);
        return json(200, await pollView(pollId));
      }

      return fail(404, 'NOT_FOUND', 'Not found');
    } catch (err) {
      console.error('Unhandled error', err instanceof Error ? err.message : 'unknown');
      return fail(500, 'INTERNAL', 'Something went wrong');
    }
  };
}
