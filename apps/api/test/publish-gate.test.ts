import { describe, expect, it } from 'vitest';
import { publishGate } from '../src/admin/publish-gate';
import { hasPermission } from '../src/auth/permissions';
import { normalizeQuery } from '../src/search/search.service';
import { redact } from '../src/common/logger';
import { loadConfig } from '../src/config';

const ok = {
  license: { distributionAllowed: true, verifiedAt: new Date(), expiresAt: null },
  hasActiveVersion: true, description: 'x'.repeat(250), shortDescription: 'y'.repeat(60), howToPlay: ['a'], categoryCount: 1, openBrokenReports: 0,
};

describe('publish gate', () => {
  it('passes a complete, licensed game', () => expect(publishGate(ok)).toEqual([]));
  it('blocks unlicensed, unverified, expired or incomplete games', () => {
    expect(publishGate({ ...ok, license: null })).toContain('license_missing');
    expect(publishGate({ ...ok, license: { ...ok.license, verifiedAt: null } })).toContain('license_not_verified');
    expect(publishGate({ ...ok, license: { ...ok.license, distributionAllowed: false } })).toContain('distribution_not_allowed');
    expect(publishGate({ ...ok, license: { ...ok.license, expiresAt: new Date(Date.now() - 1000) } })).toContain('license_expired');
    expect(publishGate({ ...ok, hasActiveVersion: false, description: 'short', howToPlay: [], categoryCount: 0, openBrokenReports: 2 }))
      .toEqual(['no_active_build', 'description_too_short', 'how_to_play_missing', 'no_category', 'open_broken_reports']);
  });
});

describe('rbac', () => {
  it('maps roles to permissions', () => {
    expect(hasPermission(['PLAYER'], 'games:publish')).toBe(false);
    expect(hasPermission(['CONTENT_EDITOR'], 'games:publish')).toBe(false);
    expect(hasPermission(['GAME_MANAGER'], 'games:publish')).toBe(true);
    expect(hasPermission(['PLAYER', 'SUPER_ADMIN'], 'audit:read')).toBe(true);
  });
});

describe('utils', () => {
  it('normalizes search queries', () => expect(normalizeQuery('  Glow<script> SERPENT!! ')).toBe('glow script serpent'));
  it('redacts secrets in logs', () => expect(redact({ password: 'x', nested: { apiKey: 'k', ok: 1 } })).toEqual({ password: '[REDACTED]', nested: { apiKey: '[REDACTED]', ok: 1 } }));
  it('requires HASH_SALT in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://a:b@c/d' })).toThrow(/HASH_SALT/);
    expect(loadConfig({ DATABASE_URL: 'postgresql://a:b@c/d', WEB_ORIGINS: 'https://a.test, https://b.test' }).WEB_ORIGINS).toEqual(['https://a.test', 'https://b.test']);
  });
});
