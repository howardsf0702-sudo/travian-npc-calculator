import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/preview',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  outputDir: './artifacts/playwright-results',
  use: {
    baseURL: 'http://127.0.0.1:4173/travian-toolkit/',
    browserName: 'chromium',
    viewport: { width: 1280, height: 800 },
    storageState: { cookies: [], origins: [] },
    serviceWorkers: 'block',
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  webServer: {
    command: 'pnpm exec node ./tools/preview/server.mjs',
    url: 'http://127.0.0.1:4173/travian-toolkit/version.json',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
