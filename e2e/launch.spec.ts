import { test, expect } from './fixtures';

test('opens on the dashboard with sample data, and every section shows data', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
  await expect(page.getByText('Expected revenue').first()).toBeVisible();

  const nav = page.getByRole('navigation', { name: 'Main' });
  const sections = [
    { link: 'Pipeline', heading: 'Pipeline', sample: 'Summit Foods ERP' },
    { link: 'Deals', heading: 'Deals', sample: 'Bluepeak loyalty app' },
    { link: 'Contacts', heading: 'Contacts', sample: 'Priya Raman' },
    { link: 'Orgs', heading: 'Organizations', sample: 'Kestrel Bank' },
    { link: 'Dashboard', heading: 'Dashboard', sample: 'Revenue won' },
  ];
  for (const section of sections) {
    await nav.getByRole('link', { name: section.link }).click();
    await expect(page.getByRole('heading', { name: section.heading, level: 1 })).toBeVisible();
    await expect(page.getByText(section.sample).first()).toBeVisible();
  }
});
