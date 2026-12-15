import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient, GetCommand, TransactWriteCommand, UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import { POLL, type PollSummary } from './poll';

export type VoteResult = 'ok' | 'already_voted' | 'closed';

export interface PollRepository {
  getSummary(pollId: string): Promise<PollSummary>;
  join(pollId: string, sessionId: string): Promise<void>;
  vote(pollId: string, sessionId: string, optionId: string): Promise<VoteResult>;
  getVote(pollId: string, sessionId: string): Promise<string | null>;
  close(pollId: string): Promise<void>;
}

const pk = (pollId: string) => `POLL#${pollId}`;

export class DynamoPollRepository implements PollRepository {
  constructor(
    private readonly doc: DynamoDBDocumentClient = DynamoDBDocumentClient.from(new DynamoDBClient({})),
    private readonly table: string,
  ) {}

  async getSummary(pollId: string): Promise<PollSummary> {
    const res = await this.doc.send(new GetCommand({
      TableName: this.table, Key: { PK: pk(pollId), SK: 'META' }, ConsistentRead: true,
    }));
    const item = res.Item ?? {};
    const counts: Record<string, number> = {};
    for (const o of POLL.options) counts[o.id] = Number(item[`votes_${o.id}`] ?? 0);
    return {
      status: item.status === 'closed' ? 'closed' : 'open',
      counts,
      participants: Number(item.participants ?? 0),
    };
  }

  async join(pollId: string, sessionId: string): Promise<void> {
    try {
      await this.doc.send(new TransactWriteCommand({
        TransactItems: [
          { Put: {
            TableName: this.table,
            Item: { PK: pk(pollId), SK: `PARTICIPANT#${sessionId}`, createdAt: new Date().toISOString() },
            ConditionExpression: 'attribute_not_exists(PK)',
          } },
          { Update: {
            TableName: this.table, Key: { PK: pk(pollId), SK: 'META' },
            UpdateExpression: 'ADD participants :one', ExpressionAttributeValues: { ':one': 1 },
          } },
        ],
      }));
    } catch (err) {
      if (isCancelled(err)) return; // already joined
      throw err;
    }
  }

  async vote(pollId: string, sessionId: string, optionId: string): Promise<VoteResult> {
    try {
      await this.doc.send(new TransactWriteCommand({
        TransactItems: [
          { Put: {
            TableName: this.table,
            Item: { PK: pk(pollId), SK: `VOTE#${sessionId}`, optionId, createdAt: new Date().toISOString() },
            ConditionExpression: 'attribute_not_exists(PK)',
          } },
          { Update: {
            TableName: this.table, Key: { PK: pk(pollId), SK: 'META' },
            UpdateExpression: `ADD ${'votes_' + optionId} :one`,
            ConditionExpression: 'attribute_not_exists(#status) OR #status = :open',
            ExpressionAttributeNames: { '#status': 'status' },
            ExpressionAttributeValues: { ':one': 1, ':open': 'open' },
          } },
        ],
      }));
      return 'ok';
    } catch (err) {
      if (isCancelled(err)) {
        const reasons = (err as { CancellationReasons?: { Code?: string }[] }).CancellationReasons ?? [];
        if (reasons[0]?.Code === 'ConditionalCheckFailed') return 'already_voted';
        if (reasons[1]?.Code === 'ConditionalCheckFailed') return 'closed';
      }
      throw err;
    }
  }

  async getVote(pollId: string, sessionId: string): Promise<string | null> {
    const res = await this.doc.send(new GetCommand({
      TableName: this.table, Key: { PK: pk(pollId), SK: `VOTE#${sessionId}` }, ConsistentRead: true,
    }));
    return res.Item ? String(res.Item.optionId) : null;
  }

  async close(pollId: string): Promise<void> {
    await this.doc.send(new UpdateCommand({
      TableName: this.table, Key: { PK: pk(pollId), SK: 'META' },
      UpdateExpression: 'SET #status = :closed',
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: { ':closed': 'closed' },
    }));
  }
}

function isCancelled(err: unknown): boolean {
  return (err as { name?: string })?.name === 'TransactionCanceledException';
}

