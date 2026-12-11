import { describe, expect, it } from 'vitest';
import { SecretBox, base32Decode, base32Encode, normalizeRecoveryCode, totpAt, verifyTotp } from '../src/auth/totp';

// RFC 6238 Appendix B, SHA-1 seed "12345678901234567890" (last 6 of the 8-digit values).
const SEED = base32Encode(Buffer.from('12345678901234567890'));
const VECTORS: Array<[number, string]> = [[59, '287082'], [1111111109, '081804'], [1111111111, '050471'], [1234567890, '005924'], [2000000000, '279037']];

describe('totp', () => {
  it('matches the RFC 6238 test vectors', () => {
    for (const [t, code] of VECTORS) expect(totpAt(SEED, Math.floor(t / 30))).toBe(code);
  });
  it('base32 round-trips', () => {
    const b = Buffer.from([0, 1, 2, 250, 251, 255, 7]);
    expect(base32Decode(base32Encode(b))).toEqual(b);
  });
  it('accepts ±1 step, rejects older steps and replays', () => {
    const now = 1_111_111_111_000, step = Math.floor(now / 30_000);
    expect(verifyTotp(SEED, totpAt(SEED, step - 1), null, now)).toBe(step - 1);
    expect(verifyTotp(SEED, totpAt(SEED, step + 1), null, now)).toBe(step + 1);
    expect(verifyTotp(SEED, totpAt(SEED, step - 2), null, now)).toBeNull();
    expect(verifyTotp(SEED, totpAt(SEED, step), step, now)).toBeNull();
    expect(verifyTotp(SEED, '12345', null, now)).toBeNull();
  });
  it('seals secrets with authenticated encryption', () => {
    const box = new SecretBox('k'.repeat(40));
    const sealed = box.seal('SECRET');
    expect(sealed).not.toContain('SECRET');
    expect(box.open(sealed)).toBe('SECRET');
    const parts = sealed.split('.'); parts[3] = Buffer.from('tampered').toString('base64url');
    expect(() => box.open(parts.join('.'))).toThrow();
    expect(() => new SecretBox('other-key-xxxxxxxxxxxxxxxxxxxxxxxxxxx').open(sealed)).toThrow();
  });
  it('normalizes recovery codes', () => {
    expect(normalizeRecoveryCode(' ABCD-EF23 ')).toBe('abcd-ef23');
    expect(normalizeRecoveryCode('abcdef23')).toBe('abcd-ef23');
    expect(normalizeRecoveryCode('abc')).toBe('');
  });
});
