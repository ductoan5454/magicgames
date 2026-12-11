/** SEO/legal quality gate: a game may be published only when every check passes. */
export interface GateInput {
  license: { distributionAllowed: boolean; verifiedAt: Date | null; expiresAt: Date | null } | null;
  hasActiveVersion: boolean;
  description: string;
  shortDescription: string;
  howToPlay: string[];
  categoryCount: number;
  openBrokenReports: number;
}
export function publishGate(g: GateInput, now = new Date()): string[] {
  const failures: string[] = [];
  if (!g.license) failures.push('license_missing');
  else {
    if (!g.license.verifiedAt) failures.push('license_not_verified');
    if (!g.license.distributionAllowed) failures.push('distribution_not_allowed');
    if (g.license.expiresAt && g.license.expiresAt <= now) failures.push('license_expired');
  }
  if (!g.hasActiveVersion) failures.push('no_active_build');
  if (g.description.trim().length < 200) failures.push('description_too_short');
  if (g.shortDescription.trim().length < 50) failures.push('short_description_too_short');
  if (g.howToPlay.length === 0) failures.push('how_to_play_missing');
  if (g.categoryCount === 0) failures.push('no_category');
  if (g.openBrokenReports > 0) failures.push('open_broken_reports');
  return failures;
}
