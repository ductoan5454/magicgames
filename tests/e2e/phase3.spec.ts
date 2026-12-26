import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createHmac } from 'node:crypto';
import { crc32 } from 'node:zlib';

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

/** Minimal ZIP writer (stored, no compression) so the test needs no extra dependency. */
function makeZip(files: Record<string, string>): Buffer {
  const locals: Buffer[] = [], centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = Buffer.from(text), n = Buffer.from(name), crc = crc32(data);
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt32LE(crc, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(n.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, n, data); centrals.push(central, n);
    offset += 30 + n.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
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

    await page.getByRole('link', { name: 'Statistics' }).click();
    await expect(page.getByTestId('stats-now')).toContainText('On the site');
    await expect(page.getByTestId('stats-two')).toBeVisible();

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
      await page.addInitScript((m) => localStorage.setItem('mg:theme', m), scheme);
      await page.goto('/admin/games');
      await expect(page.getByTestId('admin-game-mana-sweeper')).toBeVisible();
      const r = await new AxeBuilder({ page }).analyze();
      const bad = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(bad.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    }
  });

  test('Import Center: upload an open-source game, verify its license, publish it with credits', async ({ page }) => {
    test.skip(!adminSecret, 'needs the enrolment test above');
    const slug = `e2e-import-${uniq()}`;
    const zip = makeZip({
      'pkg/index.html': '<!doctype html><html><head><title>Box</title></head><body><canvas id="c" width="200" height="100"></canvas><script src="game.js"></script></body></html>',
      'pkg/game.js': 'const x = document.getElementById("c").getContext("2d"); x.fillStyle = "#0f0"; x.fillRect(10, 10, 50, 50); document.title = "box-ready";',
      'pkg/LICENSE': 'MIT License\n\nCopyright (c) 2025 Test Author\n\nPermission is hereby granted, free of charge, to any person obtaining a copy...',
      'pkg/thumb.svg': '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#0f0"/></svg>',
    });
    await signIn(page, ADMIN_EMAIL!, ADMIN_PASSWORD!, adminSecret);
    await page.goto('/admin/import');
    await page.locator('input[name=zip]').setInputFiles({ name: 'box.zip', mimeType: 'application/zip', buffer: zip });
    await page.getByRole('button', { name: 'Check package' }).click();
    await expect(page.getByTestId('import-report')).toContainText('passed the safety checks (4 files');
    await expect(page.getByTestId('import-report')).toContainText('License files found: LICENSE');
    const f = page.getByTestId('import-form');
    await f.locator('[name=title]').fill('E2E Box');
    await f.locator('[name=slug]').fill(slug);
    await f.locator('[name=thumbnail]').selectOption('thumb.svg');
    await f.locator('[name=shortDescription]').fill('A tiny MIT-licensed test game used to check the Magic Games Import Center.');
    await f.locator('[name=description]').fill('This is a deliberately small open-source game used by the end-to-end test suite. '.repeat(4));
    await f.locator('[name=howToPlay]').fill('Look at the green box.\nThat is all.');
    await f.getByText('Arcade', { exact: true }).click();
    await f.getByText('Casual', { exact: true }).click();
    await f.locator('[name=developerName]').fill('Test Author');
    await f.locator('[name=sourceUrl]').fill('https://example.com/box-game');
    await f.locator('[name=codeLicense]').selectOption('MIT');
    await f.locator('[name=assetLicense]').selectOption('CC0-1.0');
    await f.locator('[name=copyrightOwner]').fill('Test Author');
    await f.locator('[name=attribution]').fill('Box by Test Author, MIT License');
    for (const scheme of ['light', 'dark'] as const) {
      await page.addInitScript((m) => localStorage.setItem('mg:theme', m), scheme);
      const r = await new AxeBuilder({ page }).include('[data-testid=admin-import]').analyze();
      expect(r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
    }
    await f.locator('[name=confirmRights]').check();
    await f.getByRole('button', { name: 'Import game' }).click();
    await expect(page.getByRole('status')).toContainText('was imported as IMPORTED');

    await page.goto('/admin/games');
    const row = page.getByTestId(`admin-game-${slug}`);
    await expect(row.getByTestId('status')).toHaveText('IMPORTED');
    expect((await page.request.get(`/game/${slug}`)).status()).toBe(404);
    for (const next of ['PENDING_REVIEW', 'APPROVED']) {
      await row.getByLabel('Change status: E2E Box').selectOption(next);
      await row.getByRole('button', { name: 'Apply' }).click();
      await expect(row.getByTestId('status')).toHaveText(next);
    }
    await row.getByLabel('Change status: E2E Box').selectOption('PUBLISHED');
    await row.getByRole('button', { name: 'Apply' }).click();
    await expect(page.getByRole('status')).toContainText('license_not_verified');
    await row.getByRole('button', { name: 'Verify' }).click();
    await expect(row).toContainText('verified');
    await row.getByLabel('Change status: E2E Box').selectOption('PUBLISHED');
    await row.getByRole('button', { name: 'Apply' }).click();
    await expect(row.getByTestId('status')).toHaveText('PUBLISHED');

    await page.goto(`/game/${slug}`);
    const credits = page.getByTestId('credits');
    await expect(credits).toContainText('Box by Test Author, MIT License');
    await expect(credits.getByRole('link', { name: 'MIT License' })).toHaveAttribute('href', 'https://opensource.org/license/mit');
    await expect(credits.getByRole('link', { name: 'Creative Commons Zero 1.0' })).toBeVisible();
    await page.getByTestId('play-button').click();
    const frame = page.frameLocator('[data-testid=game-frame]');
    await expect(frame.locator('canvas#c')).toBeVisible();
    // No SDK in this game: the player treats the loaded page as started (no load-timeout error, no pause button).
    await expect(page.getByRole('toolbar', { name: 'Game controls' })).toBeVisible();
    await expect(page.getByTestId('pause-button')).toHaveCount(0);
    // The imported build is served from the isolated game origin, from the imported-games volume.
    const src = await page.locator('[data-testid=game-frame]').getAttribute('src');
    expect(src).toContain(`/g/${slug}/1.0.0/index.html`);
    expect(new URL(src!).origin).not.toBe(new URL(page.url()).origin);

    await page.goto('/admin/games');
    await row.getByLabel('Change status: E2E Box').selectOption('UNPUBLISHED');
    await row.getByRole('button', { name: 'Apply' }).click();
    await expect(row.getByTestId('status')).toHaveText('UNPUBLISHED');
  });
});
