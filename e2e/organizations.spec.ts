import { test, expect, row } from './fixtures';

test('add, find, sort, edit and delete an organization; changes survive a reload', async ({ page }) => {
  await page.goto('/organizations');
  const drawer = page.getByRole('dialog');

  // Only the required field.
  await page.getByRole('button', { name: 'New organization' }).click();
  await drawer.getByRole('button', { name: 'Save organization' }).click();
  await expect(drawer.getByText('Required').last()).toBeVisible();
  await drawer.getByLabel('Name').fill('Zenith Robotics');
  await drawer.getByRole('button', { name: 'Save organization' }).click();
  await expect(drawer).toBeHidden();
  await expect(page.getByText('Zenith Robotics saved')).toBeVisible();
  await expect(page.getByText('13 organizations')).toBeVisible();

  // Every field.
  await page.getByRole('button', { name: 'New organization' }).click();
  await drawer.getByLabel('Name').fill('Alder Analytics');
  await drawer.getByLabel('Website').fill('alder.example');
  await drawer.getByLabel('Industry').fill('Software');
  await drawer.getByLabel('Notes').fill('Met at the fair.\nCall back in spring.');
  await drawer.getByRole('button', { name: 'Save organization' }).click();
  await expect(drawer).toBeHidden();

  // Search.
  const search = page.getByRole('searchbox');
  await search.fill('alder.EX');
  await expect(page.getByText('1 of 14 organizations')).toBeVisible();
  await expect(row(page, 'Alder Analytics')).toBeVisible();
  await search.fill('software');
  await expect(page.getByText('3 of 14 organizations')).toBeVisible();
  await search.fill('');

  // Sort by text and by number, then back to the default order.
  const firstName = () => page.getByRole('row').nth(1).getByRole('cell').first();
  await page.getByRole('button', { name: 'Name' }).click();
  await expect(firstName()).toHaveText('Alder Analytics');
  await page.getByRole('button', { name: 'Name' }).click();
  await expect(firstName()).toHaveText('Zenith Robotics');
  await page.getByRole('button', { name: 'Open pipeline value' }).click();
  // Ascending: an organization with no open deals comes first.
  const firstValue = () => page.getByRole('row').nth(1).getByRole('cell').nth(5);
  await expect(firstValue()).toHaveText('$0');
  await page.getByRole('button', { name: 'Open pipeline value' }).click();
  await expect(firstName()).toHaveText('Summit Foods');

  // Edit.
  await page.getByRole('button', { name: 'Edit Zenith Robotics' }).click();
  await expect(drawer.getByLabel('Name')).toHaveValue('Zenith Robotics');
  await drawer.getByLabel('Industry').fill('Manufacturing');
  await drawer.getByRole('button', { name: 'Save organization' }).click();
  await expect(row(page, 'Zenith Robotics')).toContainText('Manufacturing');

  await page.reload();
  await expect(row(page, 'Zenith Robotics')).toContainText('Manufacturing');
  await expect(row(page, 'Alder Analytics')).toContainText('alder.example');

  // Delete: asks first.
  await page.getByRole('button', { name: 'Delete Zenith Robotics' }).click();
  const dialog = page.getByRole('dialog', { name: 'Delete Zenith Robotics?' });
  await expect(dialog).toContainText('This can’t be undone.');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(row(page, 'Zenith Robotics')).toBeVisible();
  await page.getByRole('button', { name: 'Delete Zenith Robotics' }).click();
  await dialog.getByRole('button', { name: 'Delete organization' }).click();
  await expect(page.getByText('Zenith Robotics deleted')).toBeVisible();
  await expect(row(page, 'Zenith Robotics')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('13 organizations')).toBeVisible();
  await expect(row(page, 'Zenith Robotics')).toHaveCount(0);
});

test('closing a form with unsaved changes asks first', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('button', { name: 'New organization' }).click();
  const drawer = page.getByRole('dialog', { name: 'New organization' });
  await drawer.getByLabel('Name').fill('Half typed');
  await page.keyboard.press('Escape');
  const discard = page.getByRole('dialog', { name: 'Discard changes?' });
  await discard.getByRole('button', { name: 'Keep editing' }).click();
  await expect(drawer.getByLabel('Name')).toHaveValue('Half typed');
  await drawer.getByRole('button', { name: 'Cancel' }).click();
  await discard.getByRole('button', { name: 'Discard changes' }).click();
  await expect(drawer).toBeHidden();
  await expect(row(page, 'Half typed')).toHaveCount(0);
});
