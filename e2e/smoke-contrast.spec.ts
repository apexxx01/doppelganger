import { test, expect } from '@playwright/test';

// jsdom cannot measure colour contrast; the real browser can (R2.3, R2.7)
for (const demo of ['bakery', 'newsletter', 'events'] as const) {
  test(`${demo}: The Fading (color-contrast) is found in a real browser`, async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Pick a demo page').selectOption(demo);
    await page.getByRole('button', { name: 'Reveal the twin' }).click();
    await expect(page.getByRole('button', { name: /The Fading/ })).toBeVisible({ timeout: 10_000 });
  });
}
