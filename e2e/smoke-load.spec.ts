import { test, expect } from '@playwright/test';

test('loads with a titled page and named controls (R1.10, R9.1, R9.8)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Doppelgänger' })).toBeVisible();
  await expect(page.getByLabel("Or paste your page's HTML")).toBeVisible();
  await expect(page.getByLabel('Pick a demo page')).toBeVisible();
});
