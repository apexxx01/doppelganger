import { test, expect } from '@playwright/test';

test('the full HTML editor opens as a native modal and preserves edits on Escape', async ({ page }) => {
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Open full HTML editor' });
  await trigger.click();
  const editor = page.getByRole('dialog', { name: 'Paste HTML' });
  await expect(editor).toBeVisible();
  expect(await editor.evaluate((node) => node.matches(':modal'))).toBe(true);
  const html = '<main><h1>My audit</h1></main>';
  await editor.getByLabel('HTML to audit').fill(html);
  await page.keyboard.press('Escape');
  await expect(editor).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(page.getByLabel("Or paste your page's HTML")).toHaveValue(html);
});
