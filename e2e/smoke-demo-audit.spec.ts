import { test, expect } from '@playwright/test';

test('revealing a demo surfaces monster marks and a bestiary (R2.7, R6.10)', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Pick a demo page').selectOption('bakery');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  await expect(page.locator('.mark').first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('status').filter({ hasText: /barriers? holds? this page/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /The Blind Eye/ })).toBeVisible();
});

test('the crack slider is keyboard operable (R6.4–R6.7)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  const slider = page.getByRole('slider', { name: 'Mirror reveal' });
  await expect(slider).toBeVisible({ timeout: 10_000 });
  await slider.focus();
  await page.keyboard.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '100');
  await page.keyboard.press('Home');
  await expect(slider).toHaveAttribute('aria-valuenow', '0');
});
