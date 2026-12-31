/** Places always filled by closeness and popularity. */
const CLOSEST = 5;
/** The other places first go to related games that fewer than this many games link to. */
const MIN_INBOUND = 5;

export interface RelatedInput { slug: string; categories: readonly string[]; tags: readonly string[] }

/**
 * Related games for the whole catalogue. `games` come most played first.
 * Each game starts with its closest matches (shared categories count double, then shared tags, then popularity). The
 * remaining places go to related games that few games link to so far, and to the next closest once there are none: by popularity alone, new games would have almost no
 * links, so neither players nor search engines would find them. The result depends only on the input, so links stay stable.
 */
export function relatedSlugs(games: readonly RelatedInput[], limit = 8): Map<string, string[]> {
  const inbound = new Map(games.map((g) => [g.slug, 0]));
  const plans = games.map((g) => {
    const cats = new Set(g.categories), tags = new Set(g.tags);
    const ranked = games.map((c, rank) => ({
      slug: c.slug, rank, category: c.categories.some((x) => cats.has(x)),
      score: c.categories.filter((x) => cats.has(x)).length * 2 + c.tags.filter((x) => tags.has(x)).length,
    })).filter((c) => c.slug !== g.slug).sort((a, b) => b.score - a.score || a.rank - b.rank);
    const picks = ranked.slice(0, Math.min(CLOSEST, limit)).map((c) => c.slug);
    for (const s of picks) inbound.set(s, inbound.get(s)! + 1);
    return { slug: g.slug, picks, others: ranked.slice(picks.length) };
  });
  // One place at a time over all games, so early games do not use up the choices.
  for (let place = Math.min(CLOSEST, limit); place < limit; place++) {
    for (const p of plans) {
      const open = p.others.filter((c) => !p.picks.includes(c.slug));
      const peers = open.filter((c) => c.category);
      const pool = peers.length ? peers : open;
      const best = pool.filter((c) => inbound.get(c.slug)! < MIN_INBOUND)
        .sort((a, b) => inbound.get(a.slug)! - inbound.get(b.slug)! || b.score - a.score || a.rank - b.rank)[0] ?? pool[0];
      if (!best) continue;
      p.picks.push(best.slug);
      inbound.set(best.slug, inbound.get(best.slug)! + 1);
    }
  }
  return new Map(plans.map((p) => [p.slug, p.picks]));
}
