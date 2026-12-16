import { test, expect } from './fixtures';

test('each record page shows the records it is linked to', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('link', { name: 'Northgate Logistics' }).click();
  await expect(page.getByRole('heading', { name: 'Northgate Logistics', level: 1 })).toBeVisible();
  const contacts = page.getByRole('region', { name: 'Contacts' });
  const deals = page.getByRole('region', { name: 'Deals' });
  for (const name of ['Rafael Brooks', 'Emma Novak', 'Victor Hale']) await expect(contacts.getByText(name)).toBeVisible();
  for (const name of ['Northgate route planning', 'Northgate fleet tracking', 'Northgate Logistics quote']) {
    await expect(deals.getByText(name)).toBeVisible();
  }
  await expect(deals.getByRole('link', { name: /Northgate Logistics quote/ })).toContainText('Late');

  // Contact page: organization link and deals.
  await contacts.getByRole('link', { name: /Victor Hale/ }).click();
  await expect(page.getByRole('heading', { name: 'Victor Hale', level: 1 })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Details' }).getByRole('link', { name: 'Northgate Logistics' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Deals as main contact' }).getByText('Northgate driver app')).toBeVisible();

  // Deal page: organization and main contact.
  await page.getByRole('region', { name: 'Deals as main contact' }).getByRole('link', { name: /Northgate Logistics quote/ }).click();
  await expect(page.getByRole('heading', { name: 'Northgate Logistics quote', level: 1 })).toBeVisible();
  const details = page.getByRole('region', { name: 'Details' }).last();
  await expect(details.getByRole('link', { name: 'Victor Hale' })).toBeVisible();
  await expect(details.getByRole('link', { name: 'Northgate Logistics' })).toBeVisible();
});

test('"Add" from an organization fills in the organization', async ({ page }) => {
  await page.goto('/organizations');
  await page.getByRole('link', { name: 'Copperline Tools' }).click();
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('No deals with this organization yet.');

  await page.getByRole('button', { name: 'New deal' }).click();
  const drawer = page.getByRole('dialog', { name: 'New deal' });
  await expect(drawer.getByRole('combobox', { name: 'Organization' })).toHaveValue('Copperline Tools');
  await drawer.getByLabel('Name').fill('Copperline tooling audit');
  await drawer.getByLabel('Value').fill('8000');
  await drawer.getByRole('button', { name: 'Save deal' }).click();
  await expect(page.getByRole('region', { name: 'Deals' }).getByText('Copperline tooling audit')).toBeVisible();

  await page.getByRole('button', { name: 'New contact' }).click();
  const contactDrawer = page.getByRole('dialog', { name: 'New contact' });
  await expect(contactDrawer.getByRole('combobox', { name: 'Organization' })).toHaveValue('Copperline Tools');
  await contactDrawer.getByLabel('Name').fill('Nina Ortiz');
  await contactDrawer.getByRole('button', { name: 'Save contact' }).click();
  await expect(page.getByRole('region', { name: 'Contacts' }).getByText('Nina Ortiz')).toBeVisible();
});
