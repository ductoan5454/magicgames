/**
 * Next.js data/response cache for one container running several worker processes (cluster.cjs).
 * Entries live in each worker's memory (bounded LRU); tag invalidations are broadcast through the
 * cluster primary so `revalidateTag` on any worker expires the entry in every worker at once.
 * Across several hosts/containers this is not enough: swap in a shared store (Redis), see docs/adr/0006.
 */
const MAX_ENTRIES = Number(process.env.WEB_CACHE_MAX_ENTRIES || 5000);
const MSG = 'mg:revalidate-tags';

/** tag -> epoch ms after which entries written before it are expired */
const tagExpiry = new Map();
/** key -> { value, lastModified, tags } in LRU order (Map keeps insertion order) */
const entries = new Map();

function now() { return Math.floor(performance.timeOrigin + performance.now()); }

function applyExpiry(tags, expireAt) {
  for (const t of tags) if ((tagExpiry.get(t) ?? 0) < expireAt) tagExpiry.set(t, expireAt);
}

if (typeof process.send === 'function') {
  process.on('message', (m) => {
    if (m && m.type === MSG && Array.isArray(m.tags) && typeof m.expireAt === 'number') applyExpiry(m.tags, m.expireAt);
  });
}

function tagsOf(value, ctxTags) {
  const out = new Set(ctxTags || []);
  const h = value && value.headers && value.headers['x-next-cache-tags'];
  if (typeof h === 'string') for (const t of h.split(',')) if (t) out.add(t);
  if (value && Array.isArray(value.tags)) for (const t of value.tags) out.add(t);
  return [...out];
}

function isExpired(entry, extraTags) {
  const t = now();
  for (const tag of [...entry.tags, ...(extraTags || [])]) {
    const at = tagExpiry.get(tag);
    if (at !== undefined && at <= t && at > entry.lastModified) return true;
  }
  return false;
}

class CacheHandler {
  constructor() {}

  async get(key, ctx) {
    const entry = entries.get(key);
    if (!entry) return null;
    if (isExpired(entry, [...((ctx && ctx.tags) || []), ...((ctx && ctx.softTags) || [])])) {
      entries.delete(key);
      return null;
    }
    entries.delete(key); entries.set(key, entry); // LRU touch
    return { value: entry.value, lastModified: entry.lastModified };
  }

  async set(key, data, ctx) {
    if (data === null) { entries.delete(key); return; }
    entries.delete(key);
    entries.set(key, { value: data, lastModified: now(), tags: tagsOf(data, ctx && ctx.tags) });
    while (entries.size > MAX_ENTRIES) entries.delete(entries.keys().next().value);
  }

  async revalidateTag(tags, durations) {
    const list = typeof tags === 'string' ? [tags] : [...tags];
    if (list.length === 0) return;
    const expireAt = now() + Math.max(0, (durations && durations.expire) || 0) * 1000;
    applyExpiry(list, expireAt);
    if (typeof process.send === 'function') process.send({ type: MSG, tags: list, expireAt });
  }

  resetRequestCache() {}
}

module.exports = CacheHandler;
module.exports.__test = { entries, tagExpiry, MSG };
