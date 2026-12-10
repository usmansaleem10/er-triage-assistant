import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.E2E_PORT ?? 4318);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${String(PORT)}`,
    trace: 'retain-on-failure',
    // Google Chrome is preinstalled on GitHub runners and on most dev machines.
    channel: process.env.PW_CHANNEL ?? 'chrome',
  },
  projects: [
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        channel: process.env.PW_CHANNEL ?? 'chrome',
        viewport: { width: 1360, height: 860 },
      },
    },
  ],
  webServer: {
    // Mock provider (no API key), production build served by the same Node server as the API.
    command: 'pnpm build && tsx --conditions=source server/node.ts',
    url: `http://localhost:${String(PORT)}/api/health`,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: { PORT: String(PORT), SERVE_STATIC: '1', STREAM_DELAY_MS: '2', OPENAI_API_KEY: '' },
  },
});
