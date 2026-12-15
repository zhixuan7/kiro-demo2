import { createHandler } from './handler';
import { DynamoPollRepository } from './repository';

export const handler = createHandler(
  new DynamoPollRepository(undefined, process.env.TABLE_NAME ?? ''),
  { presenterKey: process.env.PRESENTER_KEY ?? '', allowedOrigin: process.env.ALLOWED_ORIGIN ?? '*' },
);
