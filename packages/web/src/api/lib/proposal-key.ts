import { createHash } from 'node:crypto';

export const proposalKeyDigest = (key: string) => `#${createHash('sha256').update(key).digest('hex')}`;
