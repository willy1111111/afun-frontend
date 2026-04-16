import { test, expect } from '@playwright/test';

test.describe('Navigation', () => {
  const bottomNavItems = [
    { label: /home/i, route: '/' },
    { label: /casino/i, route: '/casino' },
    { label: /sports/i, route: '/sports' },
    { label: /promo/i, route: '/promo' },
    { label: /account/i, route: '/account' },
  ];

  for (const { label, route } of bottomNavItems) {
    test(`bottom nav: ${route}`, async ({ page }) => {
      await page.goto('/');
      await page.getByRole('navigation').getByRole('link', { name: label }).click();
      await expect(page).toHaveURL(new RegExp(route === '/' ? '^/$' : route));
    });
  }

  test('header search icon navigates to /search', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('link', { name: /search/i }).click();
    await expect(page).toHaveURL(/\/search/);
  });

  test('header logo navigates to /', async ({ page }) => {
    await page.goto('/casino');
    await page.getByRole('link', { name: /logo|home/i }).first().click();
    await expect(page).toHaveURL('/');
  });

  test('404 page for unknown route', async ({ page }) => {
    await page.goto('/nonexistent');
    await expect(page.getByText(/404|not found/i)).toBeVisible();
  });
});
