import { test, expect } from '@playwright/test';

test('Bind with Kiro downloads a spec bundle', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Download Kiro spec/ }).click({ timeout: 10_000 });
  expect((await download).suggestedFilename()).toMatch(/-a11y-spec\.zip$/);
});
