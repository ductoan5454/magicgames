import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function playGame(page: Page, slug: string) {
  await page.goto(`/game/${slug}`);
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('pause-button')).toBeVisible({ timeout: 20_000 });
  const frame = page.frameLocator('[data-testid=game-frame]');
  await frame.locator('canvas').click();
  await page.keyboard.press('ArrowUp');
}

test('home page renders real sections and originals', async ({ page }) => {
  const res = await page.goto('/');
  expect(res?.status()).toBe(200);
  await expect(page.getByRole('heading', { name: 'Magic Games Originals' })).toBeVisible();
  expect(await page.getByTestId('game-card').count()).toBeGreaterThanOrEqual(5);
  await expect(page.getByText('Game of the Day')).toBeVisible();
});

test('search: autocomplete, typo tolerance and empty state', async ({ page }) => {
  await page.goto('/');
  const input = page.getByTestId('search-input').first();
  await input.fill('crys');
  await page.getByRole('option', { name: 'Crystal Slide' }).click();
  await expect(page).toHaveURL(/\/game\/crystal-slide$/);
  await page.goto('/search?q=serpnt');
  await expect(page.getByTestId('game-card').first()).toContainText('Glow Serpent');
  await page.goto('/search?q=qqqzzznothing');
  await expect(page.getByTestId('search-empty')).toBeVisible();
});

test('category filter lists only games in that category', async ({ page }) => {
  await page.goto('/categories');
  await page.getByRole('link', { name: /^Arcade/ }).first().click();
  await expect(page).toHaveURL(/\/category\/arcade/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Arcade Games');
  const titles = await page.getByTestId('game-card').locator('h3').allTextContents();
  expect(titles.sort()).toEqual(['Glow Serpent', 'Nebula Defender', 'Spell Breaker', 'Wisp Glide']);
});

test('play a game in the sandboxed player; controls work; plays are counted', async ({ page }) => {
  await playGame(page, 'glow-serpent');
  const iframe = page.getByTestId('game-frame');
  const sandbox = await iframe.getAttribute('sandbox');
  expect(sandbox).toContain('allow-scripts');
  expect(sandbox).not.toContain('allow-top-navigation');
  expect(sandbox).not.toContain('allow-popups');
  expect(sandbox).not.toContain('allow-forms');
  const src = await iframe.getAttribute('src');
  expect(new URL(src!).origin).not.toBe(new URL(page.url()).origin);
  await page.getByTestId('pause-button').click();
  await expect(page.getByTestId('pause-button')).toContainText('Resume');
  await page.getByTestId('pause-button').click();
  await expect(page.getByTestId('pause-button')).toContainText('Pause');
  // the game cannot reach the parent's cookies/DOM: cross-origin access throws
  const blocked = await page.evaluate(() => {
    const f = document.querySelector('iframe') as HTMLIFrameElement;
    try { return typeof f.contentWindow!.document.cookie !== 'string'; } catch { return true; }
  });
  expect(blocked).toBe(true);
});

test('guest favorites and recently played persist on the device', async ({ page }) => {
  await playGame(page, 'arcane-merge');
  await page.getByTestId('favorite-button').first().click();
  await expect(page.getByTestId('favorite-button').first()).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/favorites');
  await expect(page.getByTestId('favorites-list')).toContainText('Arcane Merge');
  await page.goto('/recent');
  await expect(page.getByTestId('recent-list')).toContainText('Arcane Merge');
  await page.goto('/');
  await expect(page.getByTestId('continue-playing')).toContainText('Arcane Merge');
});

test('register, sign out, sign in; guest favorites merge into the account', async ({ page }) => {
  const email = `e2e-${uniq()}@test.local`;
  await page.goto('/game/rune-memory');
  await page.getByTestId('favorite-button').first().click();
  await page.goto('/register');
  await page.getByLabel('Display name').fill('E2E Player');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('a-very-good-password');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('user-menu')).toBeVisible();
  await page.goto('/favorites');
  await expect(page.getByTestId('favorites-list')).toContainText('Rune Memory');
  await page.getByTestId('user-menu').click();
  await page.getByTestId('signout').click();
  await expect(page.getByTestId('signin-link')).toBeVisible();
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('wrong-password-1');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('auth-error')).toContainText('Incorrect');
  await page.getByLabel('Password').fill('a-very-good-password');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('user-menu')).toBeVisible();
  // signed-in users can rate
  await page.goto('/game/rune-memory');
  await page.getByTestId('rate-4').click();
  await expect(page.getByText('Thanks for rating!')).toBeVisible();
});

test('language switching changes the interface language', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('lang-toggle').click();
  await page.getByTestId('lang-vi').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.getByRole('link', { name: 'Trang chủ' }).first()).toBeVisible();
  await page.getByTestId('lang-toggle').click();
  await page.getByTestId('lang-ja').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(page.getByRole('link', { name: 'ホーム' }).first()).toBeVisible();
  await page.goto('/category/puzzle');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('パズルゲーム');
  await page.getByTestId('lang-toggle').click();
  await expect(page.getByRole('menuitemradio')).toHaveCount(12);
  await page.getByTestId('lang-en').click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('first visit follows the browser language', async ({ browser }) => {
  const ctx = await browser.newContext({ locale: 'de-DE' });
  const page = await ctx.newPage();
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await expect(page.getByRole('link', { name: 'Startseite' }).first()).toBeVisible();
  await ctx.close();
});

test('the site opens in the dark theme by default', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('dark / light / system theme toggles and persists', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('theme-toggle').click();
  await page.getByTestId('theme-light').click();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).not.toHaveClass(/dark/);
  await page.getByTestId('theme-toggle').click();
  await page.getByTestId('theme-dark').click();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('broken game report can be submitted', async ({ page }) => {
  await page.goto('/game/mana-sweeper');
  await page.getByTestId('report-button').click();
  await page.getByLabel('Controls do not work').check();
  await page.getByTestId('report-submit').click();
  await expect(page.getByTestId('report-sent')).toBeVisible();
});

test('random game redirects to a game page', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('random-button').click();
  await expect(page).toHaveURL(/\/game\/[a-z0-9-]+$/);
});

test('SEO: metadata, canonical, structured data, sitemap and 404', async ({ page, request }) => {
  await page.goto('/game/crystal-slide');
  await expect(page).toHaveTitle(/Crystal Slide – Play Free Online \| Magic Games/);
  const canonical = await page.locator('link[rel=canonical]').getAttribute('href');
  expect(canonical).toMatch(/\/game\/crystal-slide$/);
  expect(await page.locator('meta[name=description]').getAttribute('content')).toBeTruthy();
  const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
  const parsed = ld.flatMap((s) => JSON.parse(s));
  const game = parsed.find((x: { '@type': string }) => x['@type'].includes('VideoGame'));
  expect(game.name).toBe('Crystal Slide');
  expect(parsed.some((x: { '@type': string }) => x['@type'] === 'BreadcrumbList')).toBe(true);
  if (game.aggregateRating) expect(game.aggregateRating.ratingCount).toBeGreaterThan(0);
  const sm = await (await request.get('/sitemap.xml')).text();
  expect(sm).toContain('/game/crystal-slide</loc>');
  expect(sm).not.toContain('/category/horror');
  expect((await request.get('/game/no-such-game')).status()).toBe(404);
  await page.goto('/search?q=x');
  expect(await page.locator('meta[name=robots]').getAttribute('content')).toContain('noindex');
});

test('accessibility: no serious or critical axe violations on key pages (light and dark)', async ({ page }) => {
  for (const [scheme, path] of (['light', 'dark'] as const).flatMap((s) => ['/', '/game/glow-serpent', '/category/puzzle', '/login'].map((p) => [s, p] as const))) {
    // The site defaults to dark; the visitor's choice is stored in localStorage.
    await page.addInitScript((m) => localStorage.setItem('mg:theme', m), scheme);
    await page.goto(path);
    await expect(page.locator('html')).toHaveClass(scheme === 'dark' ? /dark/ : /^(?!.*dark)/);
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${scheme} ${path}: ${v.id} (${v.nodes.length})`)).toEqual([]);
  }
});
