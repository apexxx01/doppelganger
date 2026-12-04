import { test, expect } from '@playwright/test';

const html = '<!doctype html><html lang="en"><head><title>Example</title></head><body><main><h1>Example</h1></main></body></html>';

for (const width of [1280, 390]) {
  test(`Reveal works while the paste editor is expanded at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    const paste = page.getByLabel("Or paste your page's HTML");
    const reveal = page.getByRole('button', { name: 'Reveal the twin' });
    await paste.fill('<html></html>');
    await reveal.click();
    await expect(page.getByRole('alert')).toHaveText(/Nothing was left/);
    await paste.fill(html);
    await expect(paste).toBeFocused();
    await reveal.click();
    await expect(page.getByRole('status').filter({ hasText: /No detectable barriers/ })).toBeVisible();
  });
}
