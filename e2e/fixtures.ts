import { test as base, expect, type Page, type Locator } from '@playwright/test';
import { execSync } from 'node:child_process';
import { E2E_DB_PATH } from './paths';

export { expect };

/** Fills the test database with fresh sample data. */
export function reseed() {
  execSync('uv run python -m accountable.seed', {
    env: { ...process.env, ACCOUNTABLE_DB_PATH: E2E_DB_PATH },
    stdio: 'pipe',
  });
}

/**
 * Every test starts from freshly seeded data, and fails on any console error
 * or any request that leaves this computer.
 */
export const test = base.extend<{ problems: string[] }>({
  problems: async ({}, use) => {
    await use([]);
  },
  page: async ({ page, problems }, use) => {
    reseed();
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`Console error: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`Page error: ${error.message}`));
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(url.hostname)) {
        problems.push(`Request left localhost: ${request.url()}`);
      }
    });
    await use(page);
    expect(problems, 'no console errors and no outside requests').toEqual([]);
  },
});

/** Today's date on this computer, as YYYY/MM/DD and as YYYY-MM-DD. */
export function today() {
  const d = new Date();
  const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { iso, shown: iso.replaceAll('-', '/') };
}

/** The row of a table that contains this text. */
export function row(page: Page, text: string): Locator {
  return page.getByRole('row').filter({ hasText: text });
}

/** Reads the backend's API through the frontend's proxy. */
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(`/api${path}`);
  expect(response.ok()).toBeTruthy();
  return response.json();
}
