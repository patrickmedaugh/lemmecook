import { defineConfig } from '@playwright/test';
import { E2E_PASSCODE, E2E_PORT as PORT } from './e2e/env';

// Always runs against the Vite dev server in fake-AI mode: readers and the
// recipe writer answer from fixtures, never Google. See docs/TESTING.md.

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'phone',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
    },
    {
      name: 'desktop',
      use: { viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: `npm run dev -w @lemmecook/web -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      VITE_FAKE_AI: '1',
      LEMMECOOK_FAKE_AI: '1',
      APP_PASSCODE: E2E_PASSCODE,
      RATE_LIMIT_PER_VISITOR: '1000',
      GEMINI_API_KEY: '',
    },
  },
});
