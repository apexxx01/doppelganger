import { test, expect } from '@playwright/test';

test('the 3D scene moves, stops in Calm mode, and opens the real demo from the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/');
  const canvas = page.locator('main canvas');
  const snapshot = () => canvas.evaluate((element) => (element as HTMLCanvasElement).toDataURL());
  const firstFrame = await snapshot();
  await expect.poll(snapshot).not.toBe(firstFrame);

  await page.getByRole('button', { name: 'Calm mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-frame-loop', 'stopped');
  const staticFrame = await snapshot();
  await page.waitForTimeout(200);
  expect(await snapshot()).toBe(staticFrame);

  await page.getByRole('button', { name: 'Try Foxglove Bakery' }).press('Enter');
  await expect(page.getByRole('region', { name: 'Mirror showing Foxglove Bakery' })).toBeFocused();
  await expect(page.getByRole('status').filter({ hasText: /barriers hold this page/ })).toBeVisible();
});
