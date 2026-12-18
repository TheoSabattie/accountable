import { test, expect, row, today } from './fixtures';

test('add, find, sort, edit and delete a deal; changes survive a reload', async ({ page }) => {
  await page.goto('/deals');
  const drawer = page.getByRole('dialog');

  // Required fields only: name, stage (New by default) and value.
  await page.getByRole('button', { name: 'New deal' }).click();
  await drawer.getByLabel('Name').fill('Tiny pilot');
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(drawer.getByText('Required').filter({ has: page.locator('.field-error') }).or(drawer.locator('.field-error'))).toHaveCount(1);
  await drawer.getByLabel('Value').fill('1500');
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(drawer).toBeHidden();
  await expect(row(page, 'Tiny pilot')).toContainText('$1,500');
  await expect(row(page, 'Tiny pilot')).toContainText('5%');
  await expect(row(page, 'Tiny pilot')).toContainText('No date');

  // Every field.
  await page.getByRole('button', { name: 'New deal' }).click();
  await drawer.getByLabel('Name').fill('Aurora data platform');
  await drawer.getByRole('combobox', { name: 'Main contact' }).fill('Priya');
  await drawer.getByRole('option', { name: /Priya Raman/ }).click();
  // Picking a contact fills the empty organization.
  await expect(drawer.getByRole('combobox', { name: 'Organization' })).toHaveValue('Kestrel Bank');
  await drawer.getByLabel('Stage').selectOption('proposal');
  await expect(drawer.getByLabel('Probability')).toHaveValue('40');
  await drawer.getByLabel('Probability').fill('45');
  await drawer.getByLabel('Value').fill('12 500,50');
  await drawer.getByLabel('Close date').fill('2031/3/7');
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(drawer).toBeHidden();
  const aurora = row(page, 'Aurora data platform');
  await expect(aurora).toContainText('Kestrel Bank');
  await expect(aurora).toContainText('Priya Raman');
  await expect(aurora).toContainText('Proposal');
  await expect(aurora).toContainText('$12,500.50');
  await expect(aurora).toContainText('45%');
  await expect(aurora).toContainText('$5,625.23');
  await expect(aurora).toContainText('2031/03/07');

  // Search by name, organization and contact.
  const search = page.getByRole('searchbox');
  await search.fill('AURORA');
  await expect(page.getByText('1 of 47 deals')).toBeVisible();
  await search.fill('priya raman');
  await expect(page.getByText('3 of 47 deals')).toBeVisible();
  await search.fill('');

  // Default order: open deals first, soonest close date first, so late ones lead.
  await expect(page.getByRole('row').nth(1)).toContainText('Late');
  // Sort by amount and by date.
  const firstName = () => page.getByRole('row').nth(1).getByRole('cell').first();
  await page.getByRole('button', { name: 'Value' }).click();
  await expect(firstName()).toHaveText('Tiny pilot');
  await page.getByRole('button', { name: 'Value' }).click();
  await expect(firstName()).toHaveText('Summit Foods ERP');
  await page.getByRole('button', { name: 'Close date' }).click();
  await page.getByRole('button', { name: 'Close date' }).click();
  await expect(firstName()).toHaveText('Aurora data platform');

  // Edit: moving to Won by the form sets the close date to today.
  await page.getByRole('button', { name: 'Edit Aurora data platform' }).click();
  await drawer.getByLabel('Stage').selectOption('won');
  await expect(drawer.getByLabel('Probability')).toHaveValue('100');
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(page.getByText(`Aurora data platform moved to Won. Close date set to ${today().shown}.`)).toBeVisible();
  await page.reload();
  await expect(row(page, 'Aurora data platform')).toContainText(today().shown);
  await expect(row(page, 'Aurora data platform')).toContainText('Won');

  // Delete.
  await page.getByRole('button', { name: 'Delete Tiny pilot' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Tiny pilot?' });
  await expect(dialog).toContainText('Its 0 activities and its stage history are deleted too.');
  await dialog.getByRole('button', { name: 'Delete deal' }).click();
  await expect(row(page, 'Tiny pilot')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('46 deals')).toBeVisible();
});

test('a save that fails for a reason other than a field says so', async ({ page, problems }) => {
  await page.goto('/deals');
  await page.getByRole('button', { name: 'Edit Sourcing tool' }).click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByLabel('Name')).toHaveValue('Sourcing tool');

  // The deal is deleted elsewhere while its form is open.
  const deals = await (await page.request.get('/api/deals')).json();
  const id = deals.find((d: { name: string }) => d.name === 'Sourcing tool').id;
  expect((await page.request.delete(`/api/deals/${id}`)).status()).toBe(204);

  await drawer.getByLabel('Name').fill('Sourcing tool v2');
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(page.getByRole('status').getByText('This record no longer exists.')).toBeVisible();
  await expect(drawer).toBeVisible();

  // The browser logs the 404 it got; that one is expected.
  const expected = problems.filter((p) => p.includes('404'));
  expect(expected.length).toBeGreaterThan(0);
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes('404')));
});
