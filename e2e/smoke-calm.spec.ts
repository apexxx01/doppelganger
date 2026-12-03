import { test, expect } from '@playwright/test';

// Calm_Mode turns every effect off and shows static poses. This does not prove the page is accessible or compliant.
test('Calm_Mode: no running CSS animation, Frame_Loop stopped, every Monster visible (R13.7, R9.3, R9.4, R9.5, R9.6)', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Pick a demo page').selectOption('bakery');
  await page.getByRole('button', { name: 'Calm mode' }).click();
  await expect(page.getByRole('button', { name: 'Calm mode' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  await expect(page.getByRole('status').filter({ hasText: /barriers? holds? this page/ })).toBeVisible({ timeout: 10_000 });

  // Test_Seam from task 2.1: the loop mirrors isRunning() onto <html>.
  await expect(page.locator('html')).toHaveAttribute('data-frame-loop', 'stopped');

  // Let any 0.01s opacity/colour transition finish, then look for animations still playing.
  const running = await page.evaluate(async () => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    return document
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .map((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target as Element | null;
        return `${a.constructor.name} ${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty ?? ''} on ${target?.tagName ?? '?'}.${target?.className ?? ''}`;
      });
  });
  expect(running).toEqual([]);

  const marks = page.locator('.mark');
  const count = await marks.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i += 1) {
    await expect(marks.nth(i)).toBeVisible();
  }
});
