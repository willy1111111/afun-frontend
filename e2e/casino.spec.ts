import { test, expect } from '@playwright/test';

test.describe('Casino page', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/casino');
  });

  test('category tabs are visible', async ({ page }) => {
    for (const tab of ['All', 'Slots', 'Live Casino']) {
      await expect(page.getByRole('tab', { name: new RegExp(tab, 'i') })).toBeVisible();
    }
  });

  test('clicking Slots tab reloads games', async ({ page }) => {
    const slotsTab = page.getByRole('tab', { name: /slots/i });
    await slotsTab.click();
    await expect(slotsTab).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-testid="game-card"]').first()).toBeVisible();
  });

  test('clicking a game card opens new tab', async ({ page, context }) => {
    const [newPage] = await Promise.all([
      context.waitForEvent('page'),
      page.locator('[data-testid="game-card"]').first().click(),
    ]);
    await newPage.waitForLoadState();
    expect(newPage.url()).toBeTruthy();
  });

  test('search filters game results', async ({ page }) => {
    const searchInput = page.getByPlaceholder(/search/i);
    await searchInput.fill('fortune');
    await searchInput.press('Enter');
    await expect(page.locator('[data-testid="game-card"]').first()).toBeVisible();
  });
});
