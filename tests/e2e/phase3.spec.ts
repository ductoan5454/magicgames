import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const uniq = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL;
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD;

async function register(page: Page, name: string) {
  await page.goto('/register');
  await page.getByLabel('Display name').fill(name);
  await page.getByLabel('Email').fill(`e2e-${uniq()}@test.local`);
  await page.getByLabel('Password').fill('a-very-good-password');
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('user-menu')).toBeVisible();
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('user-menu')).toBeVisible();
}

/** Sends SDK messages from inside the real game iframe, exactly as a game would. */
async function fromGame(page: Page, msgs: Array<Record<string, unknown>>) {
  const frame = await (await page.locator('[data-testid=game-frame]').elementHandle())!.contentFrame();
  await frame!.evaluate((list) => {
    for (const msg of list) window.parent.postMessage({ protocol: 'magic-games-sdk', v: 1, msg }, '*');
  }, msgs);
}

// Registration is rate-limited per IP (5/min), so the whole file shares one player account.
const PLAYER = `Ace ${uniq().slice(-4)}`;
let playerState: Awaited<ReturnType<import('@playwright/test').BrowserContext['storageState']>>;
test.beforeAll(async ({ browser }) => {
  const ctx = await browser.newContext();
  await register(await ctx.newPage(), PLAYER);
  playerState = await ctx.storageState();
  await ctx.close();
});

test('a signed-in player’s final score reaches the leaderboard', async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: playerState });
  const page = await ctx.newPage();
  const name = PLAYER;
  await page.goto('/game/rune-memory');
  await expect(page.getByTestId('leaderboard')).toBeVisible();
  await page.getByTestId('play-button').click();
  await expect(page.getByTestId('pause-button')).toBeVisible({ timeout: 20_000 });
  await fromGame(page, [{ type: 'gameStart' }]);
  await page.waitForTimeout(800);
  await fromGame(page, [{ type: 'gameOver', score: 4321 }]);
  await expect(page.getByTestId('board-note')).toContainText('4,321');
  await expect(page.getByTestId('board-entries')).toContainText(name);
  await expect(page.getByText(/Your best: [\d,]+/)).toBeVisible();
  await ctx.close();
});

test('guests see the leaderboard with a sign-in prompt', async ({ page }) => {
  await page.goto('/game/glow-serpent');
  await expect(page.getByTestId('leaderboard')).toContainText('Sign in to save your scores');
});

test('players cannot open the admin area', async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: playerState });
  const page = await ctx.newPage();
  await page.goto('/admin');
  await expect(page.getByTestId('admin-denied')).toBeVisible();
  await ctx.close();
});

test.describe('admin', () => {
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (see docs/TEST-CASES.md)');

  test('overview, unpublish and republish a game, audit trail, scores and users', async ({ page }) => {
    await signIn(page, ADMIN_EMAIL!, ADMIN_PASSWORD!);
    await page.getByTestId('user-menu').click();
    await page.getByTestId('admin-link').click();
    await expect(page.getByTestId('admin-overview')).toContainText('PUBLISHED');

    await page.getByRole('link', { name: 'Games', exact: true }).click();
    // Warm the page cache in every web worker (WEB_WORKERS) before changing anything.
    const statuses = async () => Promise.all(Array.from({ length: 8 }, async () => (await page.request.get('/game/mana-sweeper')).status()));
    expect(new Set(await statuses())).toEqual(new Set([200]));
    const row = page.getByTestId('admin-game-mana-sweeper');
    await expect(row.getByTestId('status')).toHaveText('PUBLISHED');
    await row.getByLabel('Change status: Mana Sweeper').selectOption('UNPUBLISHED');
    await row.getByRole('button', { name: 'Apply' }).click();
    await expect(row.getByTestId('status')).toHaveText('UNPUBLISHED');
    expect(new Set(await statuses())).toEqual(new Set([404])); // cache expired immediately in every worker

    await row.getByLabel('Change status: Mana Sweeper').selectOption('PUBLISHED');
    await row.getByRole('button', { name: 'Apply' }).click();
    await expect(row.getByTestId('status')).toHaveText('PUBLISHED');
    expect(new Set(await statuses())).toEqual(new Set([200]));

    await page.getByRole('link', { name: 'Audit log' }).click();
    await expect(page.getByRole('table')).toContainText('game.status_change');
    await page.getByRole('link', { name: 'Scores' }).click();
    await expect(page.getByText('not verified')).toBeVisible();
    await page.getByRole('link', { name: 'Users' }).click();
    await expect(page.getByRole('table')).toContainText(ADMIN_EMAIL!);

    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto('/admin/games');
      await expect(page.getByTestId('admin-game-mana-sweeper')).toBeVisible();
      const r = await new AxeBuilder({ page }).analyze();
      const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    }
  });
});
