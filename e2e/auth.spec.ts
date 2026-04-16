import { test, expect } from '@playwright/test';

test.describe('Auth flows', () => {
  test('register form submits and redirects to login', async ({ page }) => {
    await page.goto('/register');
    await page.getByPlaceholder(/username/i).fill('testuser_e2e');
    await page.getByPlaceholder(/password/i).first().fill('Test@12345');
    await page.getByPlaceholder(/confirm/i).fill('Test@12345');
    await page.getByRole('button', { name: /register|sign up/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });

  test('login and verify header account button', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/account|username/i).fill('testuser_e2e');
    await page.getByPlaceholder(/password/i).fill('Test@12345');
    await page.getByRole('button', { name: /login|sign in/i }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('button', { name: /my account|account/i })).toBeVisible();
  });

  test('logout redirects to login', async ({ page }) => {
    await page.goto('/login');
    await page.getByPlaceholder(/account|username/i).fill('testuser_e2e');
    await page.getByPlaceholder(/password/i).fill('Test@12345');
    await page.getByRole('button', { name: /login|sign in/i }).click();
    await expect(page).toHaveURL('/');
    await page.getByRole('button', { name: /my account|account/i }).click();
    await page.getByRole('button', { name: /logout|sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);
  });
});
