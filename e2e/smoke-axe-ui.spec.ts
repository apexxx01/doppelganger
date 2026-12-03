import { createRequire } from 'node:module';
import { test, expect } from '@playwright/test';

// The package is ESM, so build `require` explicitly. axe-core is read from node_modules at test time:
// the app makes no network call and no dependency is added.
const require = createRequire(import.meta.url);

interface AxeResult {
  violations: Array<{ id: string; impact?: string | null; nodes: Array<{ target: unknown; html: string }> }>;
}

// Passing axe does NOT mean the page is accessible or compliant. Automated checks find only some barriers.
// This checks the app's own UI chrome only: the sandboxed twin iframes and decorative canvases are excluded.
test('app UI chrome has no detectable axe violations (not proof of accessibility or compliance) (R13.6)', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('Pick a demo page').selectOption('bakery');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  await expect(page.getByRole('status').filter({ hasText: /barriers? holds? this page/ })).toBeVisible({ timeout: 10_000 });

  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const results = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: unknown) => Promise<unknown> } }).axe;
    return axe.run({ exclude: [['iframe'], ['canvas[aria-hidden="true"]']] });
  });

  const violations = (results as AxeResult).violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    nodes: v.nodes.map((n) => ({ target: n.target, html: n.html.slice(0, 160) })),
  }));
  expect(violations).toEqual([]);
});

async function runAxeOnChrome(page: import('@playwright/test').Page): Promise<unknown[]> {
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const results = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: unknown) => Promise<unknown> } }).axe;
    return axe.run({ exclude: [['iframe'], ['canvas[aria-hidden="true"]']] });
  });
  return (results as AxeResult).violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    nodes: v.nodes.map((n) => ({ target: n.target, html: n.html.slice(0, 160) })),
  }));
}

// Same caveat: passing axe is not proof of accessibility or compliance.
test('app UI chrome during the Intro has no detectable axe violations (R13.6)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('intro')).toHaveAttribute('data-intro', 'playing');
  expect(await runAxeOnChrome(page)).toEqual([]);
});

test('app UI chrome in Calm_Mode has no detectable axe violations (R13.6)', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Calm mode' }).click();
  await page.getByLabel('Pick a demo page').selectOption('bakery');
  await page.getByRole('button', { name: 'Reveal the twin' }).click();
  await expect(page.getByRole('status').filter({ hasText: /barriers? holds? this page/ })).toBeVisible({ timeout: 10_000 });
  expect(await runAxeOnChrome(page)).toEqual([]);
});
