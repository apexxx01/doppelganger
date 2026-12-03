import { test, expect } from '@playwright/test';

test('the honesty note is visible after every audit (R8.2, R8.3)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  await expect(page.getByText('Automated checks find only some barriers. A clean mirror is not a certificate.', { exact: true })).toBeVisible({ timeout: 10_000 });
});
