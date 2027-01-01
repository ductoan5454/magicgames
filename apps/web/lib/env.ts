/** Server-only runtime configuration (read per request, so Docker images stay environment-agnostic). */
export function serverEnv() {
  const siteUrl = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  return {
    siteUrl,
    apiInternalUrl: (process.env.API_INTERNAL_URL ?? 'http://localhost:4000').replace(/\/$/, ''),
    gameHostUrl: (process.env.GAME_HOST_URL ?? 'http://localhost:4100').replace(/\/$/, ''),
    /** Same files as gameHostUrl, reachable from this server without leaving the internal network. */
    gameHostInternalUrl: (process.env.GAME_HOST_INTERNAL_URL || process.env.GAME_HOST_URL || 'http://localhost:4100').replace(/\/$/, ''),
    /** Public address of the online RPG. Empty hides its banner on the home page. */
    onlineRpgUrl: /^https?:\/\//.test(process.env.ONLINE_RPG_URL ?? '') ? process.env.ONLINE_RPG_URL! : undefined,
    /** Ownership tokens from Google Search Console and Bing Webmaster Tools (optional meta tags). */
    googleVerification: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    bingVerification: process.env.BING_SITE_VERIFICATION || undefined,
    /** Search engines may index only when explicitly enabled (avoid indexing staging). */
    allowIndexing: process.env.ALLOW_INDEXING === 'true',
    /** Sent only on server-side API calls (never exposed to the browser). */
    internalToken: process.env.INTERNAL_API_TOKEN,
    /** Largest game ZIP the Import Center accepts (must match the API's IMPORT_MAX_ZIP_MB). */
    importMaxZipBytes: Math.min(500, Math.max(1, Number(process.env.IMPORT_MAX_ZIP_MB ?? 50) || 50)) * 1024 * 1024,
  };
}
