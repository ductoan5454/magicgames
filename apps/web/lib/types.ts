export interface GameCard {
  slug: string; title: string; shortDescription: string; thumbnailUrl: string | null; accentColor: string | null;
  isNew: boolean; isOriginal: boolean; mobileFriendly: boolean; multiplayer: boolean; playCount: number;
  rating: { average: number; count: number } | null; lastPlayedAt?: string;
}
export interface GameDetail extends GameCard {
  id: string; contentLocale?: string; locales?: string[]; description: string; howToPlay: string[]; controls: Record<string, string>; tips: string[]; features: string[];
  engine: string; ageRating: string; orientation: 'ANY' | 'PORTRAIT' | 'LANDSCAPE'; status: string; version: string | null;
  playUrl: string | null; gameOrigin: string; developer: { slug: string; name: string } | null; copyrightOwner: string | null;
  attribution: string | null;
  sdkIntegrated: boolean;
  credits: { sourceUrl: string | null; codeLicense: LicenseRef | null; assetLicense: LicenseRef | null } | null;
  categories: Array<{ slug: string; name: string; isPrimary: boolean }>; tags: Array<{ slug: string; name: string }>;
  publishedAt: string | null; updatedAt: string;
}
export interface Category { slug: string; name: string; gameCount: number; description?: string | null }
export interface HomeData {
  totalGames: number; gameOfTheDay: GameCard | null; featured: GameCard[]; trending: GameCard[]; mostPlayed: GameCard[];
  newReleases: GameCard[]; originals: GameCard[]; topMobile: GameCard[]; popularCategories: Category[];
}
export interface Paged<T> { items: T[]; nextCursor: string | null }
export interface LicenseRef { spdx: string; name: string; url: string }
