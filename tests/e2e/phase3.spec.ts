import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createHmac } from 'node:crypto';

/** RFC 6238 TOTP for the test, independent of the app's implementation. */
function totpAtStep(secret: string, step: number): string {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, value = 0; const bytes: number[] = [];
  for (const ch of secret) { value = (value << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { bytes.push((value >>> (bits - 8)) & 255); bits -= 8; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', Buffer.from(bytes)).update(msg).digest();
  const o = h[h.length - 1]! & 15;
  return String((((h[o]! & 127) << 24) | (h[o + 1]! << 16) | (h[o + 2]! << 8) | h[o + 3]!) % 1_000_000).padStart(6, '0');
}
/** The server accepts steps now±1, each only once: use a step newer than the last one used, waiting if needed. */
let lastStep = 0;
async function freshCode(secret: string): Promise<string> {
  const step = Math.max(lastStep + 1, Math.floor(Date.now() / 30_000) - 1);
  const waitMs = (step - 1) * 30_000 - Date.now() + 500;
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
  lastStep = step;
  return totpAtStep(secret, step);
}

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

async function signIn(page: Page, email: string, password: string, totpSecret?: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();
  if (totpSecret) {
    await expect(page.getByTestId('mfa-step')).toBeVisible();
    await page.getByTestId('mfa-input').fill(await freshCode(totpSecret));
    await page.getByTestId('mfa-submit').click();
  }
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

let adminSecret = '';
test.describe.serial('admin', () => {
  test.setTimeout(120_000);
  test.skip(!ADMIN_EMAIL || !ADMIN_PASSWORD, 'set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (see docs/TEST-CASES.md)');

  test('admin must enrol two-step sign-in; sign-in then asks for a code', async ({ page }) => {
    // The test stack runs create-admin with ADMIN_RESET_MFA=true before the suite (see docs/TEST-CASES.md).
    await signIn(page, ADMIN_EMAIL!, ADMIN_PASSWORD!);
    await page.goto('/admin');
    await expect(page.getByTestId('admin-mfa-required')).toBeVisible();
    await page.getByRole('link', { name: 'Go to account' }).click();
    await page.getByTestId('mfa-setup').click();
    const secret = (await page.getByTestId('mfa-secret').textContent())!.trim();
    await page.getByTestId('mfa-code').fill('000000');
    await page.getByTestId('mfa-confirm').click();
    await expect(page.getByTestId('mfa-settings').getByRole('alert')).toContainText('not valid');
    await page.getByTestId('mfa-code').fill(await freshCode(secret));
    await page.getByTestId('mfa-confirm').click();
    await expect(page.getByTestId('mfa-recovery').locator('li')).toHaveCount(10);
    await page.getByRole('button', { name: 'I saved them' }).click();
    await expect(page.getByTestId('mfa-on')).toContainText('Recovery codes left: 10');
    await page.goto('/admin');
    await expect(page.getByTestId('admin-overview')).toBeVisible();

    await page.getByTestId('user-menu').click();
    await page.getByTestId('signout').click();
    await page.goto('/login');
    await page.getByLabel('Email').fill(ADMIN_EMAIL!);
    await page.getByLabel('Password').fill(ADMIN_PASSWORD!);
    await page.getByTestId('auth-submit').click();
    await expect(page.getByTestId('mfa-step')).toBeVisible();
    await page.getByTestId('mfa-input').fill(await freshCode(secret)); // a newer step: the enrolment code cannot be replayed
    await page.getByTestId('mfa-submit').click();
    await expect(page.getByTestId('user-menu')).toBeVisible();
    adminSecret = secret;
  });

  test('overview, unpublish and republish a game, audit trail, scores and users', async ({ page }) => {
    test.skip(!adminSecret, 'needs the enrolment test above');
    await signIn(page, ADMIN_EMAIL!, ADMIN_PASSWORD!, adminSecret);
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
