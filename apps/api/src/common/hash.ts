import { createHash, randomBytes } from 'node:crypto';
export const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');
export const newToken = (): string => randomBytes(32).toString('base64url');
export const saltedHash = (salt: string, s: string): string => sha256(`${salt}:${s}`).slice(0, 32);
