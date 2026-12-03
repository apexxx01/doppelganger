import { test, expect } from '@playwright/test';

test('revealing a demo surfaces monster marks and a bestiary (R2.7, R6.10)', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Pick a demo page').selectOption('bakery');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  await expect(page.locator('.mark').first()).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole('status').filter({ hasText: /barriers? holds? this page/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /The Blind Eye/ })).toBeVisible();

  // Possession (R6.1, R6.3, R6.5, R8.6, R10.1). Sound is not asserted: headless browsers may have no voice,
  // in which case the timer fallback keeps the captions going.
  const possession = page.getByRole('group', { name: 'Possession' });
  await expect(possession).toBeVisible();
  await expect(possession.getByText(/An approximation of a screen reader/)).toBeVisible();
  await possession.getByRole('button', { name: 'Hear it', exact: true }).click();
  const caption = page.getByTestId('caption-line');
  await expect(caption).toHaveText(/\S/, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Stop', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Stop', exact: true })).toHaveCount(0);
  await expect(possession.getByText(/An approximation of a screen reader/)).toBeVisible();
});

test('the crack slider is keyboard operable (R6.4–R6.7)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  const slider = page.getByRole('slider', { name: 'Mirror reveal' });
  await expect(slider).toBeVisible({ timeout: 10_000 });
  // The slider renders while the audit loads but only moves once the page is audited.
  await expect(page.getByText('Automated checks find only some barriers.', { exact: false })).toBeVisible({ timeout: 10_000 });
  await slider.focus();
  await page.keyboard.press('End');
  await expect(slider).toHaveAttribute('aria-valuenow', '100');
  await page.keyboard.press('Home');
  await expect(slider).toHaveAttribute('aria-valuenow', '0');
});
