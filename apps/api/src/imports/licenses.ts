/**
 * License policy for importing third-party games (see docs/IMPORTING-GAMES.md).
 *
 * Only licenses that allow commercial redistribution with ads, without asking the author, are accepted.
 * Non-commercial (NC), no-derivatives (ND), network-copyleft (AGPL) and unknown/custom licenses are refused.
 * This is a technical guard-rail, not legal advice: the owner still verifies every license before publishing.
 */
export interface LicenseRule {
  spdx: string;
  name: string;
  url: string;
  /** The author's notice / credit must be shown (on the game page) and kept in the package. */
  attribution: boolean;
  /** Changes to the work must be shared under the same license. */
  shareAlike: boolean;
  /** Code licenses ship their text in the package (LICENSE / COPYING file required). */
  requiresLicenseFile: boolean;
  /** Where the license may be used: code, assets (art, audio, fonts) or both. */
  scope: 'code' | 'assets' | 'both';
}

const r = (spdx: string, name: string, url: string, o: Partial<LicenseRule> = {}): LicenseRule =>
  ({ spdx, name, url, attribution: true, shareAlike: false, requiresLicenseFile: false, scope: 'both', ...o });

export const ALLOWED_LICENSES: readonly LicenseRule[] = [
  r('MIT', 'MIT License', 'https://opensource.org/license/mit', { requiresLicenseFile: true }),
  r('BSD-2-Clause', 'BSD 2-Clause License', 'https://opensource.org/license/bsd-2-clause', { requiresLicenseFile: true }),
  r('BSD-3-Clause', 'BSD 3-Clause License', 'https://opensource.org/license/bsd-3-clause', { requiresLicenseFile: true }),
  r('Apache-2.0', 'Apache License 2.0', 'https://www.apache.org/licenses/LICENSE-2.0', { requiresLicenseFile: true }),
  r('ISC', 'ISC License', 'https://opensource.org/license/isc-license-txt', { requiresLicenseFile: true }),
  r('Zlib', 'zlib License', 'https://opensource.org/license/zlib', { requiresLicenseFile: true }),
  r('MPL-2.0', 'Mozilla Public License 2.0', 'https://www.mozilla.org/MPL/2.0/', { requiresLicenseFile: true, shareAlike: true, scope: 'code' }),
  r('Unlicense', 'The Unlicense', 'https://unlicense.org/', { attribution: false }),
  r('CC0-1.0', 'Creative Commons Zero 1.0', 'https://creativecommons.org/publicdomain/zero/1.0/', { attribution: false }),
  r('CC-BY-3.0', 'Creative Commons Attribution 3.0', 'https://creativecommons.org/licenses/by/3.0/'),
  r('CC-BY-4.0', 'Creative Commons Attribution 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
  r('CC-BY-SA-3.0', 'Creative Commons Attribution-ShareAlike 3.0', 'https://creativecommons.org/licenses/by-sa/3.0/', { shareAlike: true }),
  r('CC-BY-SA-4.0', 'Creative Commons Attribution-ShareAlike 4.0', 'https://creativecommons.org/licenses/by-sa/4.0/', { shareAlike: true }),
  r('OFL-1.1', 'SIL Open Font License 1.1', 'https://openfontlicense.org/', { scope: 'assets' }),
];

/** Reasons a license is refused, matched against what the importer typed. */
const BLOCKED: Array<[RegExp, string]> = [
  [/\bNC\b|non-?commercial/i, 'license_non_commercial'],
  [/\bND\b|no-?deriv/i, 'license_no_derivatives'],
  [/AGPL/i, 'license_network_copyleft'],
  [/GPL/i, 'license_gpl_not_supported'],
  [/proprietary|all rights reserved|freeware|custom/i, 'license_not_open'],
];

export function findLicense(spdx: string): LicenseRule | undefined {
  return ALLOWED_LICENSES.find((l) => l.spdx.toLowerCase() === spdx.trim().toLowerCase());
}

/** Returns an error code when `spdx` cannot be used for `role`, or null when it is allowed. */
export function checkLicense(spdx: string, role: 'code' | 'assets'): string | null {
  const rule = findLicense(spdx);
  if (!rule) return BLOCKED.find(([re]) => re.test(spdx))?.[1] ?? 'license_not_allowed';
  if (rule.scope !== 'both' && rule.scope !== role) return role === 'code' ? 'license_not_for_code' : 'license_not_for_assets';
  return null;
}

/** File names accepted as the license text inside a package. */
export const LICENSE_FILE = /^(?:[^/]+\/)*(LICEN[CS]E|COPYING|NOTICE)(?:[-_.][A-Za-z0-9-]+)?(?:\.(?:md|txt))?$/i;
