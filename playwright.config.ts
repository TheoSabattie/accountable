import { defineConfig } from '@playwright/test';
import { E2E_DB_PATH } from './e2e/paths';

// End-to-end tests use their own ports and their own database, so they can run
// while `npm run dev` is running and never touch the user's data.
const BACKEND_PORT = 8100;
const FRONTEND_PORT = 5273;

process.env.ACCOUNTABLE_DB_PATH = E2E_DB_PATH;
// A database URL would win over the path above: drop it for every command the
// tests start, so they never reach the user's database.
delete process.env.ACCOUNTABLE_DATABASE_URL;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  // In CI, an HTML report too, uploaded when the run fails.
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: [
    {
      command: `uv run uvicorn accountable.main:app --host 127.0.0.1 --port ${BACKEND_PORT}`,
      url: `http://127.0.0.1:${BACKEND_PORT}/api/meta`,
      env: { ACCOUNTABLE_DB_PATH: E2E_DB_PATH, ACCOUNTABLE_DATABASE_URL: '' },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // Its own Vite cache and no lock, so it runs next to `npm run dev`.
      command: 'npm run dev --workspace frontend -- --bypass-lock',
      url: `http://localhost:${FRONTEND_PORT}`,
      env: {
        ACCOUNTABLE_BACKEND_PORT: String(BACKEND_PORT),
        ACCOUNTABLE_FRONTEND_PORT: String(FRONTEND_PORT),
        ACCOUNTABLE_VITE_CACHE: 'node_modules/.vite-e2e',
      },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
