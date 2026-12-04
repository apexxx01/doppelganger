import { test, expect } from '@playwright/test';

test('the entrance occupies the first screen and hands keyboard focus to the audit', async ({ page }) => {
  await page.goto('/');
  const arrival = page.getByTestId('intro');
  const look = page.getByRole('button', { name: 'Look into the mirror' });
  await expect(look).toBeInViewport();
  await expect(page.getByRole('button', { name: 'Reveal the twin' })).not.toBeInViewport();
  await page.keyboard.press('Space');
  await expect(arrival).toHaveAttribute('data-intro', 'done');
  await look.press('Enter');
  await expect(arrival).toBeHidden();
  await expect(page.getByRole('region', { name: 'Audit workspace' })).toBeFocused();
});
