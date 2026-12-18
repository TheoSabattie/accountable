import { test, expect, row } from './fixtures';

test('add, find, sort, edit and delete a contact; changes survive a reload', async ({ page }) => {
  await page.goto('/contacts');
  const drawer = page.getByRole('dialog');

  // Only the required field: saved as a lead with no organization.
  await page.getByRole('button', { name: 'New contact' }).click();
  await drawer.getByLabel('Name').fill('Yara Quinn');
  await drawer.getByRole('button', { name: 'Save contact' }).click();
  await expect(drawer).toBeHidden();
  await expect(row(page, 'Yara Quinn')).toContainText('Lead');

  // Every field, with a bad email first.
  await page.getByRole('button', { name: 'New contact' }).click();
  await drawer.getByLabel('Name').fill('Aaron Blake');
  await drawer.getByLabel('Email').fill('aaron-at-example');
  await drawer.getByLabel('Phone').fill('+1 555 010 2020');
  await drawer.getByLabel('Job title').fill('Head of sales');
  await drawer.getByRole('combobox', { name: 'Organization' }).fill('kestrel');
  await drawer.getByRole('option', { name: /Kestrel Bank/ }).click();
  await drawer.getByText('Qualified', { exact: true }).click();
  await drawer.getByRole('button', { name: 'Save contact' }).click();
  await expect(drawer.getByText('Enter an email address like jane@example.com.')).toBeVisible();
  await drawer.getByLabel('Email').fill('aaron@kestrelbank.example');
  await drawer.getByRole('button', { name: 'Save contact' }).click();
  await expect(drawer).toBeHidden();
  await expect(row(page, 'Aaron Blake')).toContainText('Kestrel Bank');
  await expect(row(page, 'Aaron Blake')).toContainText('Qualified');

  // Search by organization, job title, email and phone.
  const search = page.getByRole('searchbox');
  for (const text of ['head of SALES', 'aaron@kestrel', '010 2020']) {
    await search.fill(text);
    await expect(page.getByText('1 of 42 contacts')).toBeVisible();
  }
  await search.fill('kestrel bank');
  await expect(page.getByText('5 of 42 contacts')).toBeVisible();
  await search.fill('');

  // Sort.
  const firstName = () => page.getByRole('row').nth(1).getByRole('cell').first();
  await page.getByRole('button', { name: 'Name' }).click();
  await expect(firstName()).toHaveText('Aaron Blake');
  await page.getByRole('button', { name: 'Name' }).click();
  await expect(firstName()).toHaveText('Zoe Carter');

  // Edit.
  await page.getByRole('button', { name: 'Edit Yara Quinn' }).click();
  await drawer.getByText('Customer', { exact: true }).click();
  await drawer.getByRole('button', { name: 'Save contact' }).click();
  await expect(row(page, 'Yara Quinn')).toContainText('Customer');
  await page.reload();
  await expect(row(page, 'Yara Quinn')).toContainText('Customer');
  await expect(row(page, 'Aaron Blake')).toContainText('aaron@kestrelbank.example');

  // Delete.
  await page.getByRole('button', { name: 'Delete Yara Quinn' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Yara Quinn?' });
  await expect(dialog).toContainText('No activities are linked only to them.');
  await dialog.getByRole('button', { name: 'Delete contact' }).click();
  await expect(row(page, 'Yara Quinn')).toHaveCount(0);
  await page.reload();
  await expect(row(page, 'Yara Quinn')).toHaveCount(0);
});

test('the status filter and its counts', async ({ page }) => {
  await page.goto('/contacts');
  const filter = page.getByRole('radiogroup', { name: 'Filter by status' });
  await expect(filter.getByText('All')).toBeVisible();
  const option = (name: string) => filter.locator('label').filter({ hasText: name });
  await expect(option('All')).toContainText('40');
  await expect(option('Leads')).toContainText('15');
  await expect(option('Qualified')).toContainText('10');
  await expect(option('Customers')).toContainText('15');

  await option('Leads').click();
  await expect(page.getByText('15 contacts')).toBeVisible();
  const statuses = page.getByRole('row').locator('.status-pill');
  await expect(statuses).toHaveCount(15);
  for (const pill of await statuses.all()) await expect(pill).toHaveText('Lead');

  await option('Customers').click();
  await expect(page.getByText('15 contacts')).toBeVisible();
  await page.getByRole('searchbox').fill('priya');
  await expect(page.getByText('1 of 15 contacts')).toBeVisible();

  await page.reload();
  await expect(option('Customers').locator('input')).toBeChecked();
});

test('a status with no contacts says so, not "no contacts yet"', async ({ page }) => {
  // Only leads: the Customers filter matches nothing.
  await page.route('**/api/contacts', async (route) => {
    const contacts = (await (await route.fetch()).json()) as { status: string }[];
    await route.fulfill({ json: contacts.filter((c) => c.status === 'lead') });
  });
  await page.goto('/contacts?status=customer');
  await expect(page.getByText('No contacts with this status.')).toBeVisible();
  await expect(page.getByText('No contacts yet.')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show all contacts' }).click();
  await expect(page.getByText('15 contacts')).toBeVisible();
});
