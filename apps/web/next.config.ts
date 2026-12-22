import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  // Fonts for the generated share images are read at runtime (app/og).
  outputFileTracingIncludes: { '/og/\\[locale\\]/\\[file\\]': ['./assets/og/*'] },
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@magic-games/game-sdk'],
  outputFileTracingRoot: new URL('../../', import.meta.url).pathname,
  // Per-worker memory cache with cross-worker tag invalidation (see cache-handler.cjs, ADR 0006).
  cacheHandler: new URL('./cache-handler.cjs', import.meta.url).pathname,
  cacheMaxMemorySize: 0,
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
      ],
    }];
  },
};
export default config;
