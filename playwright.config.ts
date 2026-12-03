import { defineConfig } from '@playwright/test';

const external = process.env['BASE_URL'];

export default defineConfig({
  testDir: './e2e',
  testMatch: ['**/*.spec.ts'],
  timeout: 30000,
  use: {
    baseURL: external ?? 'http://localhost:4173',
    headless: true,
  },
  projects: [{ name: 'chromium' }],
  // Test the production build, the same bundle that ships
  ...(external
    ? {}
    : {
        webServer: {
          command: 'npm run build && npx vite preview --port 4173 --strictPort',
          url: 'http://localhost:4173',
          reuseExistingServer: !process.env['CI'],
          timeout: 120000,
        },
      }),
});
