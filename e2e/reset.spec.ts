import { test, expect, row } from './fixtures';
import { execSync } from 'node:child_process';
import { E2E_DB_PATH } from './paths';

test('the seed command brings back the sample data while the app runs', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'Delete Kestrel Bank' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Kestrel Bank?' });
  await dialog.getByText('Delete Kestrel Bank and everything linked to it').click();
  await dialog.getByRole('button', { name: 'Delete organization' }).click();
  await expect(row(page, 'Kestrel Bank')).toHaveCount(0);

  // The documented command, against the test database.
  execSync('npm run seed', { env: { ...process.env, ACCOUNTABLE_DB_PATH: E2E_DB_PATH }, stdio: 'pipe' });

  await page.reload();
  await expect(row(page, 'Kestrel Bank')).toBeVisible();
  await expect(page.getByText('12 organizations')).toBeVisible();
  await page.goto('/contacts');
  await expect(page.getByText('40 contacts')).toBeVisible();
});
