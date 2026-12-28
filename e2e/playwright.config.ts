import { defineConfig, devices } from '@playwright/test';
import path from 'node:path';

const PORT = 4199;
const root = path.resolve(__dirname, '..');

export default defineConfig({
  testDir: __dirname,
  testMatch: /.*\.spec\.ts/,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  retries: 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never', outputFolder: path.join(root, 'e2e-report') }]],
  outputDir: path.join(root, 'e2e-results'),
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices['Pixel 7'],
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'ro-RO',
    timezoneId: 'Europe/Bucharest',
  },
  webServer: {
    // Production bundle served by the API against the test database (seeded with a short history).
    command: `node e2e/prepare-db.mjs && NODE_ENV=test PORT=${PORT} node apps/api/dist/server.js`,
    cwd: root,
    url: `http://127.0.0.1:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { PUBLIC_URL: `http://127.0.0.1:${PORT}` },
  },
});
