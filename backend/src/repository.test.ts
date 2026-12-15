import { describe, expect, it, beforeEach } from 'vitest';
import { mockClient } from 'aws-sdk-client-mock';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, TransactWriteCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { DynamoPollRepository } from './repository';

const ddb = mockClient(DynamoDBDocumentClient);
const repo = () => new DynamoPollRepository(DynamoDBDocumentClient.from(new DynamoDBClient({})), 'T');
const cancelled = (...codes: string[]) =>
  Object.assign(new Error('cancelled'), { name: 'TransactionCanceledException', CancellationReasons: codes.map((Code) => ({ Code })) });

beforeEach(() => ddb.reset());

describe('DynamoPollRepository', () => {
  it('maps META item to a summary, defaulting to open with zero counts', async () => {
    ddb.on(GetCommand).resolves({ Item: { votes_A: 2, votes_C: 1, participants: 5 } });
    expect(await repo().getSummary('startup-pulse')).toEqual({
      status: 'open', counts: { A: 2, B: 0, C: 1 }, participants: 5,
    });
    ddb.on(GetCommand).resolves({});
    expect((await repo().getSummary('startup-pulse')).participants).toBe(0);
    ddb.on(GetCommand).resolves({ Item: { status: 'closed' } });
    expect((await repo().getSummary('startup-pulse')).status).toBe('closed');
  });

  it('votes in one transaction with a one-vote and open-poll condition', async () => {
    ddb.on(TransactWriteCommand).resolves({});
    expect(await repo().vote('startup-pulse', 'session-0001', 'B')).toBe('ok');
    const input = ddb.commandCalls(TransactWriteCommand)[0].args[0].input;
    const [put, upd] = input.TransactItems!;
    expect(put.Put!.Item).toMatchObject({ PK: 'POLL#startup-pulse', SK: 'VOTE#session-0001', optionId: 'B' });
    expect(put.Put!.ConditionExpression).toBe('attribute_not_exists(PK)');
    expect(upd.Update!.UpdateExpression).toBe('ADD votes_B :one');
    expect(upd.Update!.ConditionExpression).toContain('#status = :open');
  });

  it('maps cancellation reasons to already_voted and closed', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('ConditionalCheckFailed', 'None'));
    expect(await repo().vote('startup-pulse', 'session-0001', 'A')).toBe('already_voted');
    ddb.on(TransactWriteCommand).rejects(cancelled('None', 'ConditionalCheckFailed'));
    expect(await repo().vote('startup-pulse', 'session-0001', 'A')).toBe('closed');
  });

  it('rethrows unexpected errors', async () => {
    ddb.on(TransactWriteCommand).rejects(new Error('boom'));
    await expect(repo().vote('startup-pulse', 'session-0001', 'A')).rejects.toThrow('boom');
  });

  it('treats a repeated join as success', async () => {
    ddb.on(TransactWriteCommand).rejects(cancelled('ConditionalCheckFailed', 'None'));
    await expect(repo().join('startup-pulse', 'session-0001')).resolves.toBeUndefined();
  });

  it('reads a vote and closes the poll', async () => {
    ddb.on(GetCommand).resolves({ Item: { optionId: 'C' } });
    expect(await repo().getVote('startup-pulse', 'session-0001')).toBe('C');
    ddb.on(GetCommand).resolves({});
    expect(await repo().getVote('startup-pulse', 'session-0001')).toBeNull();
    ddb.on(UpdateCommand).resolves({});
    await repo().close('startup-pulse');
    expect(ddb.commandCalls(UpdateCommand)[0].args[0].input.ExpressionAttributeValues).toEqual({ ':closed': 'closed' });
  });
});
