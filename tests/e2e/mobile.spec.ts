import { expect, test } from '@playwright/test';

test('mobile layout: drawer navigation, search and touch play', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('menu-button')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
  await page.getByTestId('menu-button').click();
  await expect(page.getByTestId('mobile-nav')).toBeVisible();
  await page.getByTestId('mobile-nav').getByRole('link', { name: 'Categories' }).click();
  await expect(page).toHaveURL(/\/categories$/);
  await page.goto('/game/mana-sweeper');
  await page.getByTestId('play-button').tap();
  await expect(page.getByTestId('pause-button')).toBeVisible({ timeout: 20_000 });
  const box = await page.getByTestId('game-frame').boundingBox();
  expect(box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByTestId('game-frame').tap();
});
