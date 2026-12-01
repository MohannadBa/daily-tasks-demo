import { defineConfig, devices } from '@playwright/test';

// Runs against the static export (`pnpm build` first). Uses the locally installed Chrome.
export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  use: { baseURL: 'http://localhost:3006', channel: 'chrome', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/serve.mjs', env: { PORT: '3006' }, url: 'http://localhost:3006/login/', reuseExistingServer: false },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 860 } }, grepInvert: /@mobile/ },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome', viewport: { width: 390, height: 844 } }, grep: /@mobile/ },
  ],
});
